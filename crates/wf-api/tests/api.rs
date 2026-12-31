//! Health, models, search and forecasts, against the stand-ins in `common`.

mod common;

use anyhow::Result;
use axum::body::Body;
use axum::http::{Request, StatusCode};
use serde_json::{Value, json};
use std::sync::atomic::Ordering;
use tower::ServiceExt;

use common::{app, app_with, get_json, get_json_from};

#[tokio::test]
async fn health_and_models() -> Result<()> {
    let (_dir, app, _) = app().await?;
    let (status, body) = get_json(&app, "/api/health").await?;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["version"], wf_api::VERSION);
    assert!(body["schemaVersion"].as_i64().unwrap() >= 2);
    assert_eq!(body["stations"], 1);
    assert_eq!(body["models"], 10);

    let (_, models) = get_json(&app, "/api/models").await?;
    let ids: Vec<&str> = models
        .as_array()
        .unwrap()
        .iter()
        .map(|m| m["id"].as_str().unwrap())
        .collect();
    assert_eq!(ids[0], "icon_d2");
    assert_eq!(ids.len(), 10);
    assert!(models[0].get("metaId").is_none());
    Ok(())
}

#[tokio::test]
async fn every_answer_says_what_a_page_may_do() -> Result<()> {
    let (_dir, app, _) = app().await?;
    for path in ["/", "/station/edsb", "/api/health", "/api/nothing"] {
        let request = Request::get(path).body(Body::empty())?;
        let h = app.clone().oneshot(request).await?.headers().clone();
        let policy = h["content-security-policy"].to_str()?;
        assert!(policy.starts_with("default-src 'self'; script-src 'self'"));
        assert!(!policy.contains("script-src 'self' 'unsafe-inline'"));
        assert_eq!(h["x-content-type-options"], "nosniff", "{path}");
        assert_eq!(h["referrer-policy"], "strict-origin-when-cross-origin");
    }
    Ok(())
}

#[tokio::test]
async fn search_finds_stations_and_places() -> Result<()> {
    let (_dir, app, _) = app().await?;
    let (status, body) = get_json(&app, "/api/stations?q=rheinm&lang=de").await?;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["stations"][0]["slug"], "edsb");
    assert_eq!(body["places"][0]["name"], "Rheinmünster");
    let (_, body) = get_json(&app, "/api/stations?q=airpark").await?;
    assert_eq!(body["stations"][0]["code"], "EDSB");
    assert_eq!(body["places"], json!([]));
    let (_, body) = get_json(&app, "/api/stations?q=e").await?;
    assert_eq!(body, json!({"stations": [], "places": []}));
    Ok(())
}

#[tokio::test]
async fn station_forecast_is_fetched_once_then_cached() -> Result<()> {
    let (_dir, app, calls) = app().await?;
    let (status, body) = get_json(&app, "/api/stations/edsb").await?;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["station"]["code"], "EDSB");
    let fc = &body["forecast"];
    assert_eq!(
        (fc["lat"].as_f64(), fc["lon"].as_f64()),
        (Some(48.78), Some(8.08))
    );
    assert_eq!(fc["timezone"], "Europe/Berlin");
    assert_eq!(fc["notice"], Value::Null);
    // The fake has values for every model it is asked for; the mix comes first.
    assert_eq!(fc["series"].as_array().unwrap().len(), 11);
    assert_eq!(fc["models"][0]["class"], "mix");
    assert_eq!(fc["series"][0]["model"], "mix");
    assert_eq!(fc["series"][0]["wind"], json!([10.0, 12.5, 15.0]));
    assert_eq!(fc["series"][1]["model"], "icon_d2");
    // Nothing verified yet
    assert_eq!(body["ranking"]["days"], 0);
    assert_eq!(body["ranking"]["scores"], json!([]));
    assert_eq!(body["ranking"]["bestSuper"], Value::Null);
    assert_eq!(calls.forecast.load(Ordering::SeqCst), 1);

    get_json(&app, "/api/stations/edsb").await?;
    assert_eq!(calls.forecast.load(Ordering::SeqCst), 1);

    let (status, body) = get_json(&app, "/api/stations/xxxx").await?;
    assert_eq!(status, StatusCode::NOT_FOUND);
    assert_eq!(body, json!({"code": "not_found"}));
    Ok(())
}

#[tokio::test]
async fn point_forecast_names_the_nearest_station() -> Result<()> {
    let (_dir, app, _) = app().await?;
    let (status, body) = get_json(&app, "/api/point?lat=48.80&lon=8.12").await?;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["nearest"]["station"]["slug"], "edsb");
    assert!(body["nearest"]["distanceKm"].as_f64().unwrap() < 5.0);
    // Within 5 km the point takes the station's ranking.
    assert_eq!(body["ranking"]["days"], 0);
    // Rhodes: the global models and ICON-EU, no station nearby.
    let (_, body) = get_json(&app, "/api/point?lat=36.4&lon=28.1").await?;
    assert_eq!(body["nearest"], Value::Null);
    assert_eq!(body["ranking"], Value::Null);
    let ids: Vec<&str> = body["forecast"]["models"]
        .as_array()
        .unwrap()
        .iter()
        .map(|m| m["id"].as_str().unwrap())
        .collect();
    assert_eq!(
        ids,
        [
            "mix",
            "ecmwf_ifs025",
            "ukmo_global_deterministic_10km",
            "icon_eu",
            "gfs_global"
        ]
    );
    // Lake Garda: ICON-CH1 and ICON-2I among the regional models, after ICON-D2.
    let (_, body) = get_json(&app, "/api/point?lat=45.65&lon=10.7").await?;
    let ids: Vec<&str> = body["forecast"]["models"]
        .as_array()
        .unwrap()
        .iter()
        .map(|m| m["id"].as_str().unwrap())
        .collect();
    assert_eq!(
        ids[1..4],
        [
            "icon_d2",
            "meteoswiss_icon_ch1",
            "italia_meteo_arpae_icon_2i"
        ]
    );

    for bad in [
        "/api/point?lat=95&lon=8",
        "/api/point?lat=abc&lon=8",
        "/api/point",
    ] {
        let (status, body) = get_json(&app, bad).await?;
        assert_eq!(status, StatusCode::BAD_REQUEST, "{bad}");
        assert_eq!(body, json!({"code": "invalid_coordinates"}));
    }
    Ok(())
}

#[tokio::test]
async fn unknown_api_path_is_a_json_404() -> Result<()> {
    let (_dir, app, _) = app().await?;
    let (status, body) = get_json(&app, "/api/nope").await?;
    assert_eq!(status, StatusCode::NOT_FOUND);
    assert_eq!(body, json!({"code": "not_found"}));
    Ok(())
}

#[tokio::test]
async fn a_cached_forecast_is_replaced_once_the_scheduler_has_fetched_a_new_run() -> Result<()> {
    let mut parts = None;
    let (_dir, app, calls) = app_with(|_, s| {
        parts = Some((s.db.clone(), s.forecasts.clone()));
        s
    })
    .await?;
    let (db, forecasts) = parts.expect("set by app_with");
    let ecmwf_run = |body: &Value| {
        let series = body["forecast"]["series"].as_array().unwrap();
        let ecmwf = series.iter().find(|s| s["model"] == "ecmwf_ifs025");
        ecmwf.unwrap()["runAt"].as_i64().unwrap()
    };
    let uri = "/api/point?lat=48.5&lon=8.1";
    let (_, before) = get_json(&app, uri).await?;
    let now = wf_core::time::now();
    let newer = ecmwf_run(&before) + 6 * 3_600;
    wf_core::forecast::add_run(&db, "ecmwf_ifs025", newer, false).await?;
    forecasts.refresh(now).await?;
    let fetched = calls.forecast.load(Ordering::SeqCst);
    let (_, after) = get_json(&app, uri).await?;
    assert_eq!(ecmwf_run(&after), newer);
    // Answered from what the refresh stored.
    assert_eq!(calls.forecast.load(Ordering::SeqCst), fetched);
    Ok(())
}

#[tokio::test]
async fn a_client_opens_only_so_many_new_places_an_hour() -> Result<()> {
    let (_dir, app, calls) = app().await?;
    let point = |i: usize| format!("/api/point?lat=48.{:02}&lon=8.12", i);
    for i in 0..30 {
        let (status, _) = get_json_from(&app, &point(i), Some("203.0.113.7")).await?;
        assert_eq!(status, StatusCode::OK, "place {i}");
    }
    let fetched = calls.forecast.load(Ordering::SeqCst);
    let (status, body) = get_json_from(&app, &point(30), Some("203.0.113.7")).await?;
    assert_eq!(
        (status, body),
        (
            StatusCode::TOO_MANY_REQUESTS,
            json!({"code": "too_many_places"})
        )
    );
    // Nothing more was fetched for it; places already served stay open, and others still can.
    assert_eq!(calls.forecast.load(Ordering::SeqCst), fetched);
    let (status, _) = get_json_from(&app, &point(3), Some("203.0.113.7")).await?;
    assert_eq!(status, StatusCode::OK);
    let (status, _) = get_json_from(&app, &point(30), Some("203.0.113.8")).await?;
    assert_eq!(status, StatusCode::OK);
    Ok(())
}
