//! A spot at a glance for the start page: the hours its page shows, without asking Open-Meteo.

use axum::Json;
use axum::extract::{Query, State};
use axum::http::header;
use axum::response::IntoResponse;
use serde::Deserialize;
use wf_alarm::outlook::Place;
use wf_core::geo::GridPoint;

use crate::{ApiError, AppState};

#[derive(Deserialize)]
pub struct OutlookQuery {
    lat: f64,
    lon: f64,
    /// The station's slug, when the place is one
    station: Option<String>,
    /// The model its page opens with, when the user set one
    model: Option<String>,
}

/// `GET /api/outlook?lat=&lon=&station=&model=`: the place's hours as the alarms read them, from
/// the forecasts stored for it, else from the map's fields; empty without either.
pub async fn outlook(
    State(s): State<AppState>,
    query: Result<Query<OutlookQuery>, axum::extract::rejection::QueryRejection>,
) -> Result<impl IntoResponse, ApiError> {
    let Query(q) = query.map_err(|_| ApiError::InvalidCoordinates)?;
    GridPoint::new(q.lat, q.lon).ok_or(ApiError::InvalidCoordinates)?;
    let index = match &s.map {
        Some(map) => Some(map.index().await.map_err(ApiError::internal)?),
        None => None,
    };
    let place = Place {
        slug: q.station.as_deref(),
        lat: q.lat,
        lon: q.lon,
        model: q.model.as_deref(),
    };
    let sources = wf_alarm::outlook::Sources {
        db: &s.db,
        forecasts: Some(&s.forecasts),
        map: s.map.as_deref().zip(index.as_ref()),
    };
    let hours = wf_alarm::outlook::outlook(&sources, &place, wf_core::time::now())
        .await
        .map_err(ApiError::internal)?;
    Ok(([(header::CACHE_CONTROL, "public, max-age=60")], Json(hours)))
}
