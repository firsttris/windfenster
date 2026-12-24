//! The forecast alarm over the rounds of a day, against a database of its own.

use wf_map::series::{SeriesLayer, SeriesPoint};

use super::*;

fn layer(model: &str, hours: impl Iterator<Item = i64>) -> SeriesLayer {
    SeriesLayer {
        model: model.into(),
        points: hours
            .map(|h| SeriesPoint {
                valid_at: h * 3_600,
                run_at: 0,
                wind: model.len() as f32,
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
            layer("icon_global", 0..=8),
            layer("ecmwf_ifs025", (0..=15).step_by(3)),
        ],
    };
    let got: Vec<(i64, usize)> = hours(&series)
        .iter()
        .map(|h| (h.at / 3_600, h.wind as usize))
        .collect();
    // icon_d2 (7) at 2–4, icon_global (11) around it to 8, ECMWF (12) after
    assert_eq!(
        got,
        [
            (0, 11),
            (1, 11),
            (2, 7),
            (3, 7),
            (4, 7),
            (5, 11),
            (6, 11),
            (7, 11),
            (8, 11),
            (9, 12),
            (12, 12),
            (15, 12)
        ]
    );
}

const H: i64 = 3_600;

/// An account with a forecast alarm from 14 kn at a spot on the Rhine, its browser's push
/// service a local stand-in that takes every message
async fn spot(dir: &std::path::Path) -> (Alarms, Job) {
    use wf_core::alarm::{AlarmSettings, PushSubscription};
    use wf_core::favorite::{self, FavoriteInput};

    let db = wf_core::db::connect(&dir.join("t.db")).await.unwrap();
    wf_core::db::migrate(&db).await.unwrap();
    let me = wf_core::account::create(&db, "u1", "Ana", "c1", "{}", 0)
        .await
        .unwrap();
    let input = FavoriteInput {
        slug: None,
        lat: 48.78,
        lon: 8.08,
        name: "Baggersee".into(),
        sector: None,
        model: None,
    };
    let fav = favorite::add(&db, me, &input, 1).await.unwrap().unwrap();
    let settings = AlarmSettings {
        min_kn: 14.0,
        gear: false,
        forecast: true,
        live: false,
        push: true,
        email: false,
    };
    alarm::set(&db, me, fav.id, &settings, 1).await.unwrap();
    let app = axum::Router::new().fallback(|| async { axum::http::StatusCode::CREATED });
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let endpoint = format!("http://{}/1", listener.local_addr().unwrap());
    tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });
    // Any point on the curve is a valid key: P-256's generator
    let p256dh =
        "BGsX0fLhLEJH-Lzm5WOkQPJ3A32BLeszoPShOUXYmMKWT-NC4v4af5uO5-tKfA-eFivOM1drMV7Oy7ZAaDe_UfU";
    let browser = PushSubscription {
        endpoint,
        p256dh: p256dh.into(),
        auth: "BwcHBwcHBwcHBwcHBwcHBw".into(),
    };
    alarm::subscribe(&db, me, &browser, 1).await.unwrap();
    let push = crate::Push::load_or_create(&dir.join("vapid.pem"), "mailto:a@b.c".into())
        .unwrap()
        .allowing_any_host();
    let job = alarm::jobs(&db).await.unwrap().remove(0);
    let alarms = Alarms {
        db,
        map: None,
        push: Some(push),
        mail: None,
        public_url: None,
    };
    (alarms, job)
}

/// Wind from 06 to 11 local time comes into the forecast overnight: told at 7, once.
#[tokio::test]
async fn tells_a_window_that_began_before_seven() {
    let dir = tempfile::tempdir().unwrap();
    let (alarms, job) = spot(dir.path()).await;
    // 2026-06-21 00:00 UTC, 02:00 in Germany
    let midnight = 1_782_000_000;
    let hours: Vec<Hour> = (0..24)
        .map(|h| Hour {
            at: midnight + h * H,
            wind: if (4..9).contains(&h) { 18.0 } else { 5.0 },
            dir: 240.0,
        })
        .collect();
    let ctx = Ctx {
        lang: Lang::De,
        tz: Tz::Europe__Berlin,
        unit: job.unit,
        spot: "Baggersee",
    };
    let rule = Rule {
        min_kn: 14.0,
        sector: None,
        gear: None,
        lat: 48.78,
        lon: 8.08,
    };
    let seven = midnight + 5 * H;
    for now in [seven, seven + 600, seven + 2 * H] {
        forecast(&alarms, &job, &ctx, &rule, &hours, now)
            .await
            .unwrap();
    }
    let sent: i64 = sqlx::query_scalar("SELECT count(*) FROM alarm_delivery")
        .fetch_one(&alarms.db)
        .await
        .unwrap();
    assert_eq!(sent, 1);
    let told = alarm::told(&alarms.db, job.favorite.id, ctx.day(seven), Kind::Window)
        .await
        .unwrap()
        .flatten()
        .unwrap();
    assert_eq!((told.start, told.end), (seven, midnight + 9 * H));
}

/// Messages told for a spot at a place over the rounds
async fn deliveries(lat: f64, lon: f64, hours: &[Hour], rounds: &[i64]) -> i64 {
    let dir = tempfile::tempdir().unwrap();
    let (alarms, job) = spot(dir.path()).await;
    let ctx = Ctx {
        lang: Lang::De,
        tz: Tz::Europe__Berlin,
        unit: job.unit,
        spot: "x",
    };
    let rule = Rule {
        min_kn: 14.0,
        sector: None,
        gear: None,
        lat,
        lon,
    };
    for &now in rounds {
        forecast(&alarms, &job, &ctx, &rule, hours, now)
            .await
            .unwrap();
    }
    sqlx::query_scalar("SELECT count(*) FROM alarm_delivery")
        .fetch_one(&alarms.db)
        .await
        .unwrap()
}

/// Lofoten, midnight sun: 20 to 11 local, told in the afternoon, unchanged in the morning
#[tokio::test]
async fn a_window_over_midnight_is_told_once() {
    let midnight = 1_782_000_000; // 2026-06-21 00:00 UTC
    let hours: Vec<Hour> = (0..48)
        .map(|h| Hour {
            at: midnight + h * H,
            wind: if (18..33).contains(&h) { 18.0 } else { 5.0 },
            dir: 240.0,
        })
        .collect();
    let rounds = [midnight + 13 * H, midnight + 29 * H]; // 15:00, and 07:00 the next day
    assert_eq!(deliveries(68.1, 13.6, &hours, &rounds[..1]).await, 1);
    assert_eq!(deliveries(68.1, 13.6, &hours, &rounds).await, 1);
    // Nobody told of it the day before: it is news in the morning
    assert_eq!(deliveries(68.1, 13.6, &hours, &rounds[1..]).await, 1);
}

/// Three-hourly steps: wind from 05 to 08 local only; at 7 one hour is left
#[tokio::test]
async fn one_hour_left_of_a_three_hour_step_is_not_told() {
    let midnight = 1_782_000_000;
    let hours: Vec<Hour> = (0..8)
        .map(|i| Hour {
            at: midnight + i * 3 * H,
            wind: if i == 1 { 18.0 } else { 5.0 },
            dir: 240.0,
        })
        .collect();
    // Rhodes: the sun is up at 03 UTC
    assert_eq!(deliveries(36.4, 28.1, &hours, &[midnight + 5 * H]).await, 0);
}
