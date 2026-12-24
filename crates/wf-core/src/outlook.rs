//! A place's coming hours as its page opens with them, one series from several models: the
//! chosen model while it has values, then the ones that take over. The alarms and the spots on
//! the start page go by it, so they say what the page says.

use chrono::{DateTime, Timelike};
use chrono_tz::Tz;
use serde::Serialize;
use ts_rs::TS;

use crate::forecast::{Forecast, ModelSeries};
use crate::model::ModelClass;
use crate::ranking::{Ranking, TABLE_H};
use crate::verification::MIX;

/// One hour at a place, from the model that speaks for it.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct OutlookHour {
    #[ts(type = "number")]
    pub valid_at: i64,
    /// kn
    pub wind: f32,
    /// kn
    pub gust: Option<f32>,
    /// Where the wind comes from, degrees (0 = north)
    pub dir: f32,
    pub model: String,
}

/// The models a place's page builds its days from (`initialModel` and `buildDays` in
/// `web/src/lib/forecast.ts`).
struct Choice<'a> {
    /// The spot's own starting model, else the mix where it beat every model, else the best
    /// regional one, else the best global one
    chosen: Option<&'a str>,
    /// With a regional one chosen: the other regional ones
    fine: Vec<&'a str>,
    /// The global one that reaches the ten days, then what is left
    globals: Vec<&'a str>,
}

fn choice<'a>(
    fc: &'a Forecast,
    ranking: Option<&'a Ranking>,
    preferred: Option<&'a str>,
) -> Choice<'a> {
    let has = |id: &&str| fc.series.iter().any(|s| s.model == **id);
    let of = |class: ModelClass| fc.models.iter().filter(move |m| m.class == class);
    let supers = || of(ModelClass::Super).map(|m| m.id.as_str()).filter(has);
    let by_reach = || {
        of(ModelClass::Global)
            .filter(|m| m.max_lead_h >= TABLE_H)
            .chain(of(ModelClass::Global).filter(|m| m.max_lead_h < TABLE_H))
            .map(|m| m.id.as_str())
            .filter(has)
    };
    let best_super = ranking
        .and_then(|r| r.best_super.as_deref())
        .filter(has)
        .or_else(|| supers().next());
    let best_global = ranking
        .and_then(|r| r.best_global.as_deref())
        .filter(has)
        .or_else(|| by_reach().next());
    let mix = ranking.filter(|r| r.mix_first).map(|_| MIX).filter(has);
    let chosen = preferred.filter(has).or(mix).or(best_super).or(best_global);
    let is_fine = chosen.is_some_and(|c| supers().any(|s| s == c));
    Choice {
        chosen,
        fine: supers().filter(|s| is_fine && Some(*s) != chosen).collect(),
        globals: best_global
            .into_iter()
            .chain(by_reach().filter(|g| Some(*g) != best_global))
            .collect(),
    }
}

/// The hours of a day the page shows: hour by hour from 7 to 19 today and tomorrow with a regional
/// model, else every three hours.
fn shown(hour: u32, day: i64, fine: bool) -> bool {
    if day < 2 && fine {
        (7..=19).contains(&hour)
    } else {
        hour % 3 == 2
    }
}

fn index(s: &ModelSeries, t: i64) -> Option<usize> {
    let d = t - s.start;
    (d >= 0 && s.step > 0 && d % s.step == 0).then(|| (d / s.step) as usize)
}

fn has_wind(s: &ModelSeries, t: i64) -> bool {
    index(s, t).is_some_and(|i| s.wind.get(i).copied().flatten().is_some())
}

fn hour(s: &ModelSeries, t: i64) -> Option<OutlookHour> {
    let i = index(s, t)?;
    let at = |v: &Vec<Option<f32>>| v.get(i).copied().flatten();
    Some(OutlookHour {
        valid_at: t,
        wind: at(&s.wind)?,
        gust: at(&s.gust),
        dir: at(&s.dir)?,
        model: s.model.clone(),
    })
}

/// The place's hours from `from` on, ascending; hours no model has are left out. Each local day
/// comes whole from one model as on the page: the chosen one where it has every hour shown, else
/// (today and tomorrow) the next regional one that has, else the global one. The others only fill
/// what that one lacks.
pub fn hours(
    fc: &Forecast,
    ranking: Option<&Ranking>,
    preferred: Option<&str>,
    from: i64,
) -> Vec<OutlookHour> {
    let c = choice(fc, ranking, preferred);
    let of = |id: &str| fc.series.iter().find(|s| s.model == id);
    let chosen = c.chosen.and_then(of);
    let fine: Vec<&ModelSeries> = c.fine.iter().copied().filter_map(of).collect();
    let globals: Vec<&ModelSeries> = c.globals.iter().copied().filter_map(of).collect();
    let is_fine = fc
        .models
        .iter()
        .any(|m| m.class == ModelClass::Super && Some(m.id.as_str()) == c.chosen);
    let Some(end) = chosen
        .iter()
        .chain(&fine)
        .chain(&globals)
        .map(|s| s.start + s.step * s.wind.len() as i64)
        .max()
    else {
        return Vec::new();
    };
    let tz: Tz = fc
        .timezone
        .as_deref()
        .and_then(|tz| tz.parse().ok())
        .unwrap_or(Tz::UTC);
    let first = from + (3_600 - from.rem_euclid(3_600)) % 3_600;
    let mut out = Vec::new();
    for (d, times) in days(from, end, tz).iter().enumerate() {
        let day = d as i64;
        let covers = |s: &&ModelSeries| {
            times
                .iter()
                .filter(|(_, h)| shown(*h, day, is_fine))
                .all(|&(t, _)| has_wind(s, t))
        };
        let near = if day < 2 { fine.as_slice() } else { &[] };
        let source = (chosen.into_iter())
            .chain(near.iter().copied())
            .chain(globals.first().copied())
            .find(covers);
        let order: Vec<&ModelSeries> = (source.into_iter())
            .chain(chosen)
            .chain(fine.iter().copied())
            .chain(globals.iter().copied())
            .collect();
        out.extend(
            times
                .iter()
                .filter(|(t, _)| *t >= first)
                .filter_map(|&(t, _)| order.iter().find_map(|s| hour(s, t))),
        );
    }
    out
}

/// The full hours of each local day from the one of `from` to `end`, with their hour of the day.
fn days(from: i64, end: i64, tz: Tz) -> Vec<Vec<(i64, u32)>> {
    let local = |t: i64| {
        DateTime::from_timestamp(t, 0)
            .unwrap_or_default()
            .with_timezone(&tz)
    };
    let today = local(from).date_naive();
    let mut out: Vec<Vec<(i64, u32)>> = Vec::new();
    let mut last = None;
    // The local midnight lies at most 25 hours back
    let start = (from - 25 * 3_600).div_euclid(3_600) * 3_600;
    // … and the last day needs all its hours, too, to tell whether a model has it whole
    for t in (start..end + 25 * 3_600).step_by(3_600) {
        let at = local(t);
        let date = at.date_naive();
        if date < today || (t >= end && last != Some(date)) {
            continue;
        }
        if last != Some(date) {
            out.push(Vec::new());
            last = Some(date);
        }
        if let Some(day) = out.last_mut() {
            day.push((t, at.hour()));
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::model::Model;

    const H: i64 = 3_600;

    fn model(id: &str, class: ModelClass, max_lead_h: u32) -> Model {
        Model {
            id: id.into(),
            name: id.into(),
            provider: String::new(),
            resolution_km: 2.0,
            class,
            domain: None,
            max_lead_h,
            runs_per_day: 8,
            rank: 1,
            meta_id: None,
        }
    }

    fn series(model: &str, wind: f32, hours: usize) -> ModelSeries {
        ModelSeries {
            model: model.into(),
            run_at: 0,
            fetched_at: 0,
            start: 0,
            step: H,
            wind: vec![Some(wind); hours],
            gust: vec![Some(wind + 5.0); hours],
            dir: vec![Some(240.0); hours],
            temp: vec![None; hours],
            rain: vec![None; hours],
            cloud: vec![None; hours],
        }
    }

    fn forecast() -> Forecast {
        Forecast {
            lat: 48.78,
            lon: 8.08,
            timezone: None,
            elevation_m: None,
            models: vec![
                model("d2", ModelClass::Super, 48),
                model("arome", ModelClass::Super, 42),
                model("icon_eu", ModelClass::Global, 120),
                model("ecmwf", ModelClass::Global, 360),
                model("gfs", ModelClass::Global, 384),
            ],
            series: vec![
                series(MIX, 1.0, 8),
                series("d2", 2.0, 3),
                series("arome", 3.0, 2),
                series("icon_eu", 4.0, 9),
                series("ecmwf", 5.0, 6),
                series("gfs", 6.0, 8),
            ],
            notice: None,
        }
    }

    fn ranking(best_super: Option<&str>, best_global: Option<&str>, mix_first: bool) -> Ranking {
        Ranking {
            days: 20,
            scores: vec![],
            best_super: best_super.map(Into::into),
            best_global: best_global.map(Into::into),
            mix_first,
        }
    }

    fn models(r: Option<&Ranking>, preferred: Option<&str>) -> Vec<String> {
        hours(&forecast(), r, preferred, 0)
            .into_iter()
            .map(|h| h.model)
            .collect()
    }

    #[test]
    fn opens_as_the_page_does() {
        // Without a ranking the default order; ICON-EU ends before the ten days, so it comes last
        let auto = [
            "d2", "d2", "d2", "ecmwf", "ecmwf", "ecmwf", "gfs", "gfs", "icon_eu",
        ];
        assert_eq!(models(None, None), auto);
        // The station's best, the other regional one after it, then its best global one
        let r = ranking(Some("arome"), Some("gfs"), false);
        let best = [
            "arome", "arome", "d2", "gfs", "gfs", "gfs", "gfs", "gfs", "icon_eu",
        ];
        assert_eq!(models(Some(&r), None), best);
        // The mix where it beat them all
        let r = ranking(Some("arome"), Some("gfs"), true);
        assert_eq!(models(Some(&r), None)[..8], ["mix"; 8]);
        // The spot's own starting model before all that, when it has values there
        assert_eq!(models(Some(&r), Some("gfs"))[..8], ["gfs"; 8]);
        assert_eq!(models(Some(&r), Some("icon_ch1"))[0], "mix");
    }

    /// docs/forecasts.md, "The ten days": a day the chosen model has only in part comes whole
    /// from another, tomorrow first from the next regional one that has the whole day.
    #[test]
    fn a_day_the_model_has_in_part_comes_whole_from_another() {
        let mut fc = forecast();
        fc.models = vec![
            model("d2", ModelClass::Super, 48),
            model("ch1", ModelClass::Super, 33),
            model("ecmwf", ModelClass::Global, 360),
        ];
        fc.series = vec![
            series("d2", 8.0, 72),
            series("ch1", 18.0, 33),
            series("ecmwf", 5.0, 240),
        ];
        let r = ranking(Some("ch1"), Some("ecmwf"), false);
        let on = |fc: &Forecast, day: i64| -> Vec<String> {
            hours(fc, Some(&r), None, 0)
                .into_iter()
                .filter(|h| (day * 24 * H..(day + 1) * 24 * H).contains(&h.valid_at))
                .map(|h| h.model)
                .collect()
        };
        assert_eq!(on(&fc, 0), ["ch1"; 24]);
        assert_eq!(on(&fc, 1), ["d2"; 24]);
        // From the third day on the page goes straight to the global one
        assert_eq!(on(&fc, 2), ["ecmwf"; 24]);
        // The days are the place's: in Berlin (UTC+1 in January) the first ends at 23 UTC
        fc.timezone = Some("Europe/Berlin".into());
        assert_eq!(on(&fc, 0)[22..], ["ch1", "d2"]);
        // Up to 19 local is all the page shows of a day hour by hour
        fc.series[1] = series("ch1", 18.0, 43);
        assert_eq!(on(&fc, 1)[..19], ["ch1"; 19]);
    }

    #[test]
    fn starts_at_the_full_hour_and_skips_hours_without_values() {
        let mut fc = forecast();
        fc.series = vec![series("d2", 2.0, 4)];
        fc.series[0].wind[2] = None;
        let at: Vec<i64> = hours(&fc, None, None, H / 2)
            .iter()
            .map(|h| h.valid_at / H)
            .collect();
        assert_eq!(at, [1, 3]);
        fc.series.clear();
        assert!(hours(&fc, None, None, 0).is_empty());
    }
}
