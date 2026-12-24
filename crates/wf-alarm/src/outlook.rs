//! A spot's coming hours: what its page shows, from the forecasts stored for the place; where
//! those are missing or old, from the wind map's fields. Never asks Open-Meteo.

use sqlx::SqlitePool;
use wf_core::geo::GridPoint;
use wf_core::outlook::{self, OutlookHour};
use wf_core::ranking::{self, RANKING_MAX_KM};
use wf_core::station;
use wf_ingest::forecasts::Forecasts;
use wf_map::index::MapIndex;
use wf_map::series::MapSeries;
use wf_map::service::MapData;

use crate::Error;

/// Stored forecasts count while the newest is at most this old: a place opened lately gets every
/// run, the global ones four times a day; one nobody opened for a week gets none.
const FRESH_S: i64 = 12 * 3_600;

/// A saved spot, or any place
#[derive(Debug, Clone, Copy)]
pub struct Place<'a> {
    /// The station's slug, when it is one
    pub slug: Option<&'a str>,
    pub lat: f64,
    pub lon: f64,
    /// The model its page opens with, when the user set one
    pub model: Option<&'a str>,
}

/// Where the hours come from
#[derive(Clone, Copy)]
pub struct Sources<'a> {
    pub db: &'a SqlitePool,
    pub forecasts: Option<&'a Forecasts>,
    pub map: Option<(&'a MapData, &'a MapIndex)>,
}

/// The place's hours, ascending; empty without any forecast.
pub async fn outlook(
    sources: &Sources<'_>,
    place: &Place<'_>,
    now: i64,
) -> Result<Vec<OutlookHour>, Error> {
    let from = now - now.rem_euclid(3_600);
    if let Some(f) = sources.forecasts {
        let hours = stored(sources.db, f, place, from, now).await?;
        if !hours.is_empty() {
            return Ok(hours);
        }
    }
    let Some((map, index)) = sources.map else {
        return Ok(vec![]);
    };
    let series = wf_map::series::series(map.root(), index, place.lat, place.lon).await;
    Ok(on_map(&series))
}

/// The hours its page shows, from the stored forecasts; empty when there are none or old ones.
async fn stored(
    db: &SqlitePool,
    forecasts: &Forecasts,
    place: &Place<'_>,
    from: i64,
    now: i64,
) -> Result<Vec<OutlookHour>, Error> {
    let Some(p) = GridPoint::new(place.lat, place.lon) else {
        return Ok(vec![]);
    };
    let fc = forecasts.load(p, None).await.map_err(Error::Forecast)?;
    if !fc.series.iter().any(|s| s.fetched_at >= now - FRESH_S) {
        return Ok(vec![]);
    }
    let id = match place.slug {
        Some(slug) => station::id_of(db, slug).await?,
        None => match station::nearest(db, place.lat, place.lon, RANKING_MAX_KM).await? {
            Some((s, _)) => station::id_of(db, &s.slug).await?,
            None => None,
        },
    };
    let verified = match id {
        Some(id) => Some(ranking::verified(db, id, &fc.models, now).await?),
        None => None,
    };
    let weights = verified.as_ref().map(|v| v.weights.clone());
    let fc = ranking::with_mix(&fc, &weights.unwrap_or_default(), now);
    let ranking = verified.as_ref().map(|v| &v.ranking);
    Ok(outlook::hours(&fc, ranking, place.model, from))
}

/// The hours as the map draws them (`web/src/lib/spot-series.ts`): each model while it has
/// hours there, the finer before the coarser (ICON-D2, ICON global, ECMWF).
pub fn on_map(series: &MapSeries) -> Vec<OutlookHour> {
    let mut covered: Vec<(i64, i64)> = Vec::new();
    let mut out: Vec<OutlookHour> = Vec::new();
    for model in wf_map::MODELS {
        let Some(layer) = series.layers.iter().find(|l| l.model == *model) else {
            continue;
        };
        let (Some(first), Some(last)) = (layer.points.first(), layer.points.last()) else {
            continue;
        };
        out.extend(
            layer
                .points
                .iter()
                .filter(|p| !covered.iter().any(|&(a, b)| (a..=b).contains(&p.valid_at)))
                .map(|p| OutlookHour {
                    valid_at: p.valid_at,
                    wind: p.wind,
                    gust: p.gust,
                    dir: p.dir,
                    model: layer.model.clone(),
                }),
        );
        covered.push((first.valid_at, last.valid_at));
    }
    out.sort_by_key(|h| h.valid_at);
    out
}

#[cfg(test)]
mod tests {
    use wf_map::series::{SeriesLayer, SeriesPoint};

    use super::*;
    use wf_core::forecast::{self, SeriesData};
    use wf_ingest::openmeteo::{Config, OpenMeteo};

    const H: i64 = 3_600;

    /// Forecasts of a point fetched at `fetched_at`: ICON-D2 with 12 kn, AROME with 20 kn
    async fn stored_point(dir: &std::path::Path, fetched_at: i64) -> (SqlitePool, Forecasts) {
        let db = wf_core::db::connect(&dir.join("t.db")).await.unwrap();
        wf_core::db::migrate(&db).await.unwrap();
        let p = GridPoint::new(48.9, 8.2).unwrap();
        forecast::touch_place(&db, p, false, fetched_at)
            .await
            .unwrap();
        for (model, wind) in [("icon_d2", 12.0), ("meteofrance_arome_france_hd", 20.0)] {
            let (run, _) = forecast::add_run(&db, model, 0, false).await.unwrap();
            let data = SeriesData {
                start: 0,
                step_s: H,
                wind: vec![Some(wind); 30],
                gust: vec![Some(25.0); 30],
                dir: vec![Some(240.0); 30],
                temp: vec![None; 30],
                rain: vec![None; 30],
                cloud: vec![None; 30],
            };
            forecast::store_series(&db, p, model, run.id, &data, fetched_at)
                .await
                .unwrap();
        }
        let models = wf_core::model::active(&db, None).await.unwrap();
        let om = OpenMeteo::new(reqwest::Client::new(), Config::default());
        (db.clone(), Forecasts::new(db, om, models))
    }

    #[tokio::test]
    async fn speaks_with_the_model_the_page_opens_with() {
        let dir = tempfile::tempdir().unwrap();
        let (db, f) = stored_point(dir.path(), 6 * H).await;
        let sources = Sources {
            db: &db,
            forecasts: Some(&f),
            map: None,
        };
        let ask = async |model: Option<&str>, now: i64| {
            let place = Place {
                slug: None,
                lat: 48.9,
                lon: 8.2,
                model,
            };
            outlook(&sources, &place, now).await.unwrap()
        };
        let auto = ask(None, 8 * H + 600).await;
        assert_eq!((auto[0].valid_at, auto.len()), (8 * H, 22));
        assert!(auto.iter().all(|h| h.model == "icon_d2" && h.wind == 12.0));
        // The spot's own starting model
        let own = ask(Some("meteofrance_arome_france_hd"), 8 * H).await;
        assert_eq!(
            (own[0].model.as_str(), own[0].wind),
            ("meteofrance_arome_france_hd", 20.0)
        );
        // Nobody opened the place for a while: its forecasts are old, the map speaks
        assert!(ask(None, 19 * H).await.is_empty());
    }

    fn layer(model: &str, hours: impl Iterator<Item = i64>) -> SeriesLayer {
        SeriesLayer {
            model: model.into(),
            points: hours
                .map(|h| SeriesPoint {
                    valid_at: h * 3_600,
                    run_at: 0,
                    wind: 10.0,
                    gust: None,
                    dir: 0.0,
                })
                .collect(),
        }
    }

    #[test]
    fn the_finest_model_while_it_lasts() {
        let series = MapSeries {
            layers: vec![
                layer("icon_d2", 2..=4),
                layer("icon_global", 0..=6),
                layer("ecmwf_ifs025", (0..=12).step_by(3)),
            ],
        };
        let hours = on_map(&series);
        let got: Vec<(i64, &str)> = hours
            .iter()
            .map(|h| (h.valid_at / 3_600, h.model.as_str()))
            .collect();
        let (d2, global, ecmwf) = ("icon_d2", "icon_global", "ecmwf_ifs025");
        assert_eq!(
            got,
            [
                (0, global),
                (1, global),
                (2, d2),
                (3, d2),
                (4, d2),
                (5, global),
                (6, global),
                (9, ecmwf),
                (12, ecmwf)
            ]
        );
    }
}
