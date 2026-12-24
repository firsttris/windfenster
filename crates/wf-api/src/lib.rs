//! The HTTP side of Windfenster: JSON API under `/api`, station pages with meta tags,
//! everything else is the SPA.

pub mod admin;
pub mod alarms;
pub mod auth;
pub mod client;
mod error;
pub mod favorites;
pub mod forecast;
pub mod gear;
pub mod history;
pub mod live;
pub mod map;
mod map_piece;
mod meta;
pub mod outlook;
pub mod ranking;
pub mod search;
mod security;
pub mod site;
mod spa;
pub mod stats;
pub mod water;

use std::sync::Arc;
use std::time::Duration;

use axum::extract::State;
use axum::routing::{delete, get, patch, post, put};
use axum::{Json, Router};
use serde::Serialize;
use sqlx::SqlitePool;
use tower_http::CompressionLevel;
use tower_http::compression::predicate::{NotForContentType, Predicate};
use tower_http::compression::{CompressionLayer, DefaultPredicate};
use ts_rs::TS;
use wf_core::geo::GridPoint;
use wf_core::model::Model;
use wf_ingest::forecasts::Forecasts;
use wf_ingest::geocode::Geocoder;
use wf_ingest::measurements::Measurements;
use wf_map::MapData;

pub use error::{ApiError, ErrorCode};

/// Version of the running binary, as shown in the UI.
pub const VERSION: &str = env!("CARGO_PKG_VERSION");

#[derive(Clone)]
pub struct AppState {
    pub db: SqlitePool,
    pub forecasts: Arc<Forecasts>,
    /// Place search; without it the search finds stations only.
    pub geocoder: Option<Arc<Geocoder>>,
    /// Fetches a station's measurements on request; without it only stored ones are served.
    pub measurements: Option<Arc<Measurements>>,
    /// The wind map's textures; without them the map has no layers.
    pub map: Option<Arc<MapData>>,
    /// Alarms: push key, e-mail and test messages; without, no push and no e-mail.
    pub alarms: Option<Arc<wf_alarm::Alarms>>,
    /// Wind statistics from the archives; without, stations have none.
    pub climate: Option<Arc<wf_ingest::climate::Climate>>,
    /// Public address, e.g. https://windfenster.example, for canonical links.
    pub public_url: Option<String>,
    /// Settings changed on the admin page, over the environment's and the defaults
    pub settings: Arc<wf_core::admin::settings::SettingsStore>,
    /// The data folder, for the admin page's disk usage
    pub data_dir: Option<std::path::PathBuf>,
    /// The data folder's disk usage, measured at most every five minutes
    disk: moka::future::Cache<(), wf_map::disk::DiskUsage>,
    /// Vite dev server to redirect to while no SPA is built in (`bun run dev`).
    pub dev_ui: Option<String>,
    /// Signing in with passkeys; off without an address they could belong to.
    passkeys: Option<Arc<auth::Passkeys>>,
    /// Failed password sign-ins per address
    password_failures: auth::password::Failures,
    /// Confirmation e-mails sent lately
    mailing: Arc<auth::email::Mailing>,
    /// Header with the client's address, set by the proxy in front (`CF-Connecting-IP`)
    client_ip_header: Option<axum::http::HeaderName>,
    /// What each client address made the server fetch lately
    limits: Arc<client::Limits>,
    /// Accounts that sent a test message within the last half minute
    tested: moka::future::Cache<i64, ()>,
    cache: forecast::ForecastCache,
    places: search::PlaceCache,
    /// Places whose request time was written within the last hour.
    touched: moka::future::Cache<GridPoint, ()>,
    /// Stations (row ids) whose measurements were fetched on request within ten minutes.
    fetched: moka::future::Cache<i64, ()>,
    gauge_history: water::HistoryCache,
    rankings: ranking::RankingCache,
    pins: map::PinCache,
    gauge_pins: map::GaugePinCache,
    pieces: map_piece::PieceCache,
    /// Stations (row ids) whose past days were filled in within six hours.
    backfilled: moka::future::Cache<i64, ()>,
}

impl AppState {
    pub fn new(
        db: SqlitePool,
        forecasts: Arc<Forecasts>,
        geocoder: Option<Arc<Geocoder>>,
        measurements: Option<Arc<Measurements>>,
        public_url: Option<String>,
        dev_ui: Option<String>,
    ) -> Self {
        let cache = forecast::new_cache();
        forecast::spawn_invalidation(&forecasts, cache.clone());
        Self {
            db,
            forecasts,
            geocoder,
            measurements,
            map: None,
            alarms: None,
            climate: None,
            passkeys: auth::Passkeys::new(public_url.as_deref(), dev_ui.as_deref()).map(Arc::new),
            password_failures: auth::password::new_failures(),
            mailing: Arc::new(auth::email::Mailing::new()),
            client_ip_header: Some(axum::http::HeaderName::from_static("cf-connecting-ip")),
            limits: Arc::new(client::Limits::new()),
            tested: moka::future::Cache::builder()
                .max_capacity(10_000)
                .time_to_live(Duration::from_secs(30))
                .build(),
            public_url,
            settings: wf_core::admin::settings::SettingsStore::defaults(),
            data_dir: None,
            disk: moka::future::Cache::builder()
                .max_capacity(1)
                .time_to_live(Duration::from_secs(300))
                .build(),
            dev_ui,
            cache,
            places: search::new_cache(),
            touched: moka::future::Cache::builder()
                .max_capacity(50_000)
                .time_to_live(Duration::from_secs(3_600))
                .build(),
            fetched: moka::future::Cache::builder()
                .max_capacity(10_000)
                .time_to_live(Duration::from_secs(600))
                .build(),
            gauge_history: water::new_cache(),
            rankings: ranking::new_cache(),
            pins: map::new_pin_cache(),
            gauge_pins: map::new_gauge_pin_cache(),
            pieces: map_piece::new_cache(),
            backfilled: moka::future::Cache::builder()
                .max_capacity(10_000)
                .time_to_live(Duration::from_secs(6 * 3_600))
                .build(),
        }
    }

    /// With the wind map's textures.
    pub fn with_map(self, map: Arc<MapData>) -> Self {
        Self {
            map: Some(map),
            ..self
        }
    }

    /// With alarms.
    pub fn with_alarms(self, alarms: Arc<wf_alarm::Alarms>) -> Self {
        Self {
            alarms: Some(alarms),
            ..self
        }
    }

    /// Takes the client's address from this header (else from the connection), or only from the
    /// connection with None.
    pub fn with_client_ip_header(self, header: Option<axum::http::HeaderName>) -> Self {
        Self {
            client_ip_header: header,
            ..self
        }
    }

    /// With the settings as stored and set by the environment.
    pub fn with_settings(self, settings: Arc<wf_core::admin::settings::SettingsStore>) -> Self {
        Self { settings, ..self }
    }

    /// With the data folder, for the admin page.
    pub fn with_data_dir(self, dir: std::path::PathBuf) -> Self {
        Self {
            data_dir: Some(dir),
            ..self
        }
    }

    /// The data folder's disk usage, from the cache when measured within five minutes.
    async fn disk_usage(&self) -> Option<wf_map::disk::DiskUsage> {
        let dir = self.data_dir.clone()?;
        Some(
            self.disk
                .get_with((), async move { wf_map::disk::usage(&dir).await })
                .await,
        )
    }

    /// Entries per in-memory cache, for the admin page.
    fn cache_sizes(&self) -> Vec<(&'static str, u64)> {
        vec![
            ("forecasts", self.cache.entry_count()),
            ("places", self.places.entry_count()),
            ("rankings", self.rankings.entry_count()),
            ("map_pieces", self.pieces.entry_count()),
            ("gauge_history", self.gauge_history.entry_count()),
            (
                "pins",
                self.pins.entry_count() + self.gauge_pins.entry_count(),
            ),
        ]
    }

    /// Empties the caches: the next requests are answered from the database and the files.
    fn clear_caches(&self) {
        self.cache.invalidate_all();
        self.places.invalidate_all();
        self.rankings.invalidate_all();
        self.pieces.invalidate_all();
        self.gauge_history.invalidate_all();
        self.pins.invalidate_all();
        self.gauge_pins.invalidate_all();
        self.disk.invalidate_all();
    }

    /// Measures the disk usage anew on the next look (after a change).
    async fn forget_disk_usage(&self) {
        self.disk.invalidate_all();
    }

    /// With wind statistics from the archives.
    pub fn with_climate(self, climate: Arc<wf_ingest::climate::Climate>) -> Self {
        Self {
            climate: Some(climate),
            ..self
        }
    }

    /// Keeps a place served from the cache "hot", so the scheduler keeps refreshing it.
    async fn touch(&self, p: GridPoint, pinned: bool) {
        if self.touched.contains_key(&p) {
            return;
        }
        let now = wf_core::time::now();
        match wf_core::forecast::touch_place(&self.db, p, pinned, now).await {
            Ok(()) => self.touched.insert(p, ()).await,
            Err(e) => tracing::warn!("touch place: {e}"),
        }
    }
}

pub fn router(state: AppState) -> Router {
    let api = Router::new()
        .route("/health", get(health))
        .route("/models", get(models))
        .route("/site", get(site::site))
        .route("/site/{page}", get(site::legal))
        .route("/stations", get(search::search))
        .route("/stations/{slug}", get(forecast::station))
        .route("/stations/{slug}/live", get(live::live))
        .route("/stations/{slug}/history", get(history::history))
        .route("/stations/{slug}/stats", get(stats::stats))
        .route("/point", get(forecast::point))
        .route("/gauges/near", get(water::near))
        .route("/map", get(map::index))
        .route("/map/stations", get(map::stations))
        .route("/map/gauges", get(map::gauges))
        .route("/map/series", get(map::series))
        .route("/outlook", get(outlook::outlook))
        .route("/map/basemap.pmtiles", get(map::basemap))
        .route("/map/terrain.pmtiles", get(map::terrain))
        .route("/map/basemap/{z}/{x}/{y}", get(map::basemap_tile))
        .route("/map/{model}/{run}/{file}", get(map::file))
        .route("/map/{model}/{run}/{step}/{piece}", get(map_piece::piece))
        .route(
            "/me",
            get(auth::me).patch(auth::rename_me).delete(auth::delete_me),
        )
        .route("/auth/signup", post(auth::sign_up))
        .route("/auth/signup/finish", post(auth::finish_sign_up))
        .route("/auth/signup/password", post(auth::password::sign_up))
        .route("/auth/signin/password", post(auth::password::sign_in))
        .route("/me/password", put(auth::password::change))
        .route("/me/passkeys", get(auth::list_passkeys))
        .route(
            "/me/passkeys/{id}",
            patch(auth::rename_passkey).delete(auth::remove_passkey),
        )
        .route("/me/sessions", delete(auth::end_other_sessions))
        .route("/me/email/confirm", post(auth::email::request))
        .route("/auth/email/confirm", post(auth::email::confirm))
        .route("/auth/signin", post(auth::sign_in))
        .route("/auth/signin/finish", post(auth::finish_sign_in))
        .route("/auth/passkeys", post(auth::add_passkey))
        .route("/auth/passkeys/finish", post(auth::finish_add_passkey))
        .route("/auth/signout", post(auth::sign_out))
        .route("/favorites", get(favorites::list).post(favorites::add))
        .route("/gear", get(gear::list).put(gear::replace))
        .route("/alarms", get(alarms::list))
        .route("/alarms/test", post(alarms::test))
        .route(
            "/alarms/{favorite}",
            put(alarms::set).delete(alarms::remove),
        )
        .route("/push", get(alarms::info))
        .route(
            "/push/subscriptions",
            post(alarms::subscribe).delete(alarms::unsubscribe),
        )
        .route("/favorites/order", put(favorites::reorder))
        .route(
            "/favorites/{id}",
            put(favorites::change).delete(favorites::remove),
        )
        .nest("/admin", admin::routes())
        .fallback(|| async { ApiError::NotFound });
    Router::new()
        .nest("/api", api)
        .route("/station/{slug}", get(meta::station_page))
        .fallback(spa::serve)
        .with_state(state)
        // gzip/br for the bundle and JSON; fonts (woff2) are compressed already, the basemap
        // goes out in byte ranges of compressed tiles.
        .layer(
            CompressionLayer::new()
                .quality(CompressionLevel::Precise(6))
                .compress_when(
                    DefaultPredicate::new()
                        .and(NotForContentType::const_new("font/"))
                        .and(NotForContentType::const_new(map::PMTILES))
                        .and(NotForContentType::const_new(map::MVT)),
                ),
        )
        .layer(axum::middleware::map_response(security::headers))
}

/// `GET /api/health`: the server is up and the database answers.
#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Health {
    pub version: String,
    /// Newest applied database migration.
    #[ts(type = "number")]
    pub schema_version: i64,
    #[ts(type = "number")]
    pub stations: i64,
    #[ts(type = "number")]
    pub models: i64,
    #[ts(type = "number")]
    pub model_runs: i64,
}

async fn health(State(s): State<AppState>) -> Result<Json<Health>, ApiError> {
    let schema_version = wf_core::db::schema_version(&s.db)
        .await
        .map_err(ApiError::internal)?;
    let (stations, model_runs): (i64, i64) =
        sqlx::query_as("SELECT (SELECT COUNT(*) FROM station), (SELECT COUNT(*) FROM model_run)")
            .fetch_one(&s.db)
            .await?;
    Ok(Json(Health {
        version: VERSION.to_owned(),
        schema_version,
        stations,
        models: s.forecasts.models().len() as i64,
        model_runs,
    }))
}

/// `GET /api/models`: the active models.
async fn models(State(s): State<AppState>) -> Json<Vec<Model>> {
    Json(s.forecasts.models().to_vec())
}
