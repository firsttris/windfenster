//! Keeps the forecast series of places current: on request, and after every model run for
//! the places people looked at recently.

use std::collections::HashMap;
use std::sync::{Arc, Mutex};

use sqlx::SqlitePool;
use wf_core::admin::settings::SettingsStore;
use wf_core::forecast::{self, Forecast, ModelSeries, Notice, Run, SeriesData};
use wf_core::geo::GridPoint;
use wf_core::model::{Model, ModelClass};

use crate::openmeteo::{self, OpenMeteo};

/// Runs are kept this long (for recomputing the verification).
pub const KEEP_RUNS_S: i64 = 10 * 86_400;

pub struct Forecasts {
    db: SqlitePool,
    om: OpenMeteo,
    /// Every model the server knows; the settings pick those in use
    models: Vec<Model>,
    settings: Arc<SettingsStore>,
    /// How often each place's series were stored since the start
    revisions: Mutex<HashMap<GridPoint, u64>>,
}

impl Forecasts {
    pub fn new(db: SqlitePool, om: OpenMeteo, models: Vec<Model>) -> Self {
        Self {
            om: om.with_store(db.clone()),
            db,
            models,
            settings: SettingsStore::defaults(),
            revisions: Mutex::default(),
        }
    }

    /// With the settings of the admin page (models in use, how long places are kept current).
    pub fn with_settings(self, settings: Arc<SettingsStore>) -> Self {
        self.om.set_daily_budget(settings.get().open_meteo_budget);
        Self { settings, ..self }
    }

    /// The settings changed: takes up the budget.
    pub fn settings_changed(&self) {
        self.om
            .set_daily_budget(self.settings.get().open_meteo_budget);
    }

    /// Places opened within this long are refreshed after every model run.
    pub fn hot_s(&self) -> i64 {
        i64::from(self.settings.get().hot_days) * 86_400
    }

    /// Every model the server knows, in use or not.
    pub fn all_models(&self) -> &[Model] {
        &self.models
    }

    /// The Open-Meteo client, for its day's usage
    pub fn open_meteo(&self) -> &OpenMeteo {
        &self.om
    }

    /// The models in use: those the settings name, else all.
    pub fn models(&self) -> Vec<Model> {
        let settings = self.settings.get();
        self.models
            .iter()
            .filter(|m| {
                settings
                    .models
                    .as_ref()
                    .is_none_or(|ids| ids.contains(&m.id))
            })
            .cloned()
            .collect()
    }

    /// Changes whenever new series of a place are stored: what was loaded at another revision
    /// is out of date.
    pub fn revision(&self, p: GridPoint) -> u64 {
        let revisions = self.revisions.lock().unwrap_or_else(|e| e.into_inner());
        revisions.get(&p).copied().unwrap_or(0)
    }

    fn revise(&self, p: GridPoint) {
        let mut revisions = self.revisions.lock().unwrap_or_else(|e| e.into_inner());
        *revisions.entry(p).or_default() += 1;
    }

    /// Active models whose domain contains the point.
    pub fn covering(&self, p: GridPoint) -> Vec<Model> {
        self.models()
            .into_iter()
            .filter(|m| m.covers(p.lat(), p.lon()))
            .collect()
    }

    /// Initialisation time of the newest run Open-Meteo reports for a model in its `meta.json`.
    async fn reported_run(&self, m: &Model) -> Option<i64> {
        let meta = m.meta_id.as_ref()?;
        match self.om.latest_run(meta).await {
            Ok(t) => t,
            Err(e) => {
                tracing::debug!("{}: no run metadata ({e})", m.id);
                None
            }
        }
    }

    /// The newest known run; before the scheduler has looked, the one the model's schedule
    /// suggests (no request, so a page does not wait for run metadata).
    async fn current_run(&self, m: &Model, now: i64) -> sqlx::Result<Run> {
        if let Some(run) = forecast::latest_run(&self.db, &m.id).await? {
            return Ok(run);
        }
        let at = openmeteo::scheduled_run(now, m.runs_per_day, availability_delay(m));
        Ok(forecast::add_run(&self.db, &m.id, at, true).await?.0)
    }

    /// Records new runs; returns how many models have one. Without run metadata the run
    /// is estimated from the schedule and corrected once the metadata answers.
    pub async fn detect_runs(&self, now: i64) -> sqlx::Result<usize> {
        let mut new = 0;
        for m in &self.models() {
            let reported = self.reported_run(m).await;
            let mut known = forecast::latest_run(&self.db, &m.id).await?;
            if let (Some(at), Some(run)) = (reported, known)
                && run.estimated
                && at <= run.run_at
            {
                known = Some(forecast::confirm_run(&self.db, &m.id, run, at).await?);
            }
            let (at, estimated) = match reported {
                Some(at) => (at, false),
                None => (
                    openmeteo::scheduled_run(now, m.runs_per_day, availability_delay(m)),
                    true,
                ),
            };
            if known.is_none_or(|r| at > r.run_at) {
                forecast::add_run(&self.db, &m.id, at, estimated).await?;
                tracing::info!(
                    "{}: new run {at}{}",
                    m.id,
                    if estimated { " (estimated)" } else { "" }
                );
                new += 1;
            }
        }
        Ok(new)
    }

    /// Brings a place up to date before it is shown: fetches the models whose newest run is
    /// missing there. Returns why that failed, if it did.
    pub async fn ensure(&self, p: GridPoint, pinned: bool) -> anyhow::Result<Option<Notice>> {
        let now = wf_core::time::now();
        forecast::touch_place(&self.db, p, pinned, now).await?;
        let state = state_map(forecast::series_state(&self.db, p).await?);
        let mut wanted = Vec::new();
        let covering = self.covering(p);
        for m in &covering {
            let run = self.current_run(m, now).await?;
            if needs(&state, &m.id, &run) {
                wanted.push((m, run));
            }
        }
        if wanted.is_empty() {
            return Ok(None);
        }
        Ok(match self.fetch(p, &wanted, now, true).await {
            Ok(()) => None,
            Err(openmeteo::Error::Budget(_)) => Some(Notice::BudgetExhausted),
            Err(e) => {
                tracing::warn!("forecast for {:.2},{:.2}: {e}", p.lat(), p.lon());
                Some(Notice::SourceUnavailable)
            }
        })
    }

    async fn fetch(
        &self,
        p: GridPoint,
        wanted: &[(&Model, Run)],
        now: i64,
        interactive: bool,
    ) -> Result<(), openmeteo::Error> {
        let ids: Vec<&str> = wanted.iter().map(|(m, _)| m.id.as_str()).collect();
        let data = match self.om.forecast(p, &ids, interactive).await {
            Ok(d) => {
                wf_core::status::board().source_ok("open_meteo");
                d
            }
            Err(e) => {
                if !matches!(e, openmeteo::Error::Budget(_)) {
                    wf_core::status::board().source_failed("open_meteo", &e);
                }
                return Err(e);
            }
        };
        let store = async {
            forecast::set_place_info(&self.db, p, data.timezone.as_deref(), data.elevation_m)
                .await?;
            let empty = SeriesData::default();
            for (m, run) in wanted {
                let series = data
                    .series
                    .iter()
                    .find(|(id, _)| *id == m.id)
                    .map_or(&empty, |(_, s)| s);
                forecast::store_series(&self.db, p, &m.id, run.id, series, now).await?;
            }
            Ok::<(), sqlx::Error>(())
        };
        if let Err(e) = store.await {
            tracing::error!("storing forecast: {e}");
            return Err(openmeteo::Error::Format(format!("storing: {e}")));
        }
        self.revise(p);
        Ok(())
    }

    /// After new runs: fetches them for the hot places, most recently requested first, then
    /// marks the runs complete. A run stays pending (and is retried) while the source fails.
    /// Returns how many places were fetched.
    pub async fn refresh(&self, now: i64) -> anyhow::Result<usize> {
        let mut pending = Vec::new();
        let models = self.models();
        for m in &models {
            if let Some(run) = forecast::latest_run(&self.db, &m.id).await?
                && !run.complete
            {
                pending.push((m, run));
            }
        }
        if pending.is_empty() {
            return Ok(0);
        }
        let mut retry = false;
        let mut fetched = 0;
        for p in forecast::hot_places(&self.db, now - self.hot_s()).await? {
            let state = state_map(forecast::series_state(&self.db, p).await?);
            let wanted: Vec<(&Model, Run)> = pending
                .iter()
                .filter(|(m, run)| m.covers(p.lat(), p.lon()) && needs(&state, &m.id, run))
                .map(|(m, run)| (*m, *run))
                .collect();
            if wanted.is_empty() {
                continue;
            }
            match self.fetch(p, &wanted, now, false).await {
                Ok(()) => fetched += 1,
                Err(openmeteo::Error::Budget(limit)) => {
                    tracing::warn!(
                        "Open-Meteo budget of {limit} calls used up; refresh stops for today"
                    );
                    break;
                }
                Err(e @ openmeteo::Error::Rejected(_)) => {
                    tracing::error!("refresh: {e}");
                }
                Err(e) => {
                    tracing::warn!("refresh: {e}");
                    retry = true;
                    break;
                }
            }
        }
        if !retry {
            for (_, run) in pending {
                forecast::complete_run(&self.db, run.id, now).await?;
            }
        }
        Ok(fetched)
    }

    pub async fn purge(&self, now: i64) -> sqlx::Result<()> {
        let (runs, places) = forecast::purge(
            &self.db,
            now - KEEP_RUNS_S,
            now - i64::from(self.settings.get().points_days) * 86_400,
        )
        .await?;
        if runs + places > 0 {
            tracing::info!("purged {runs} old runs and {places} free points");
        }
        Ok(())
    }

    /// The forecast of a place as stored.
    pub async fn load(&self, p: GridPoint, notice: Option<Notice>) -> anyhow::Result<Forecast> {
        let info = forecast::place_info(&self.db, p).await?;
        let stored = forecast::latest_series(&self.db, p).await?;
        let empty: Vec<&str> = stored
            .iter()
            .filter(|s| s.data.is_empty())
            .map(|s| s.model_id.as_str())
            .collect();
        let models: Vec<Model> = self
            .covering(p)
            .into_iter()
            .filter(|m| !empty.contains(&m.id.as_str()))
            .collect();
        let order = |id: &str| models.iter().position(|m| m.id == id);
        let mut series: Vec<ModelSeries> = stored
            .into_iter()
            .filter(|s| !s.data.is_empty() && order(&s.model_id).is_some())
            .map(ModelSeries::from)
            .collect();
        series.sort_by_key(|s| order(&s.model));
        Ok(Forecast {
            lat: p.lat(),
            lon: p.lon(),
            timezone: info.timezone,
            elevation_m: info.elevation_m,
            models,
            series,
            notice,
        })
    }
}

/// About how long after its start a run is out on Open-Meteo (meta.json, October 2026:
/// ICON-D2 1.5 h, AROME and HARMONIE 3 h, GFS 5.5 h, ECMWF 8.5 h). By model where its class
/// would be wrong: ICON-EU counts as global but is out after about 2:40 h, UKMO Global after
/// about 6:30 h (Open-Meteo Sources/App/Icon/IconDownloadDomains.swift and
/// Sources/App/UKMO/UkmoDomain.swift, `lastRun`).
fn availability_delay(m: &Model) -> i64 {
    match (m.id.as_str(), m.class) {
        ("icon_eu", _) | (_, ModelClass::Super) => 3 * 3_600,
        ("ukmo_global_deterministic_10km", _) => 7 * 3_600,
        // The mix is no model of the table; global's delay is the safe answer.
        (_, ModelClass::Global | ModelClass::Mix) => 9 * 3_600,
    }
}

fn state_map(rows: Vec<(String, i64, bool)>) -> HashMap<String, (i64, bool)> {
    rows.into_iter()
        .map(|(m, run_at, empty)| (m, (run_at, empty)))
        .collect()
}

/// How long a model that answered without values at a place is left alone there: the corners
/// of a regional model's rectangle lie outside its domain and stay empty, but a single empty
/// answer (an outage at Open-Meteo) must not cost the place that model for the 10 days the
/// run is kept. One more question a day settles it.
const EMPTY_HOLDS_S: i64 = 86_400;

/// Whether a place lacks a model's run.
fn needs(state: &HashMap<String, (i64, bool)>, model: &str, run: &Run) -> bool {
    match state.get(model) {
        Some((run_at, true)) => run_at + EMPTY_HOLDS_S <= run.run_at,
        Some((run_at, false)) => *run_at < run.run_at,
        None => true,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn asks_a_model_again_a_day_after_it_answered_empty() {
        let run = |run_at| Run {
            id: 1,
            run_at,
            complete: true,
            estimated: false,
        };
        let state: HashMap<String, (i64, bool)> = [
            ("icon_d2".to_owned(), (1_000_000, true)),
            ("ecmwf".to_owned(), (1_000_000, false)),
        ]
        .into();
        // Empty at the 1 000 000 run: not asked for the next runs of that day, asked after it
        assert!(!needs(&state, "icon_d2", &run(1_000_000 + 3 * 3_600)));
        assert!(needs(&state, "icon_d2", &run(1_000_000 + 86_400)));
        // With values: asked for every newer run, not for the same one
        assert!(!needs(&state, "ecmwf", &run(1_000_000)));
        assert!(needs(&state, "ecmwf", &run(1_000_000 + 6 * 3_600)));
        // Never asked: asked
        assert!(needs(&state, "gfs", &run(1_000_000)));
    }

    /// ICON-EU is out on Open-Meteo about 2:40 h after its start (open-meteo
    /// Sources/App/Icon/IconDownloadDomains.swift, `lastRun`, case .iconEu), every 3 hours.
    #[tokio::test]
    async fn icon_eu_estimated_run_without_meta_json() {
        let dir = tempfile::tempdir().unwrap();
        let db = wf_core::db::connect(&dir.path().join("t.db"))
            .await
            .unwrap();
        wf_core::db::migrate(&db).await.unwrap();
        let eu = wf_core::model::list(&db)
            .await
            .unwrap()
            .into_iter()
            .find(|m| m.id == "icon_eu")
            .unwrap();
        // 12:00 UTC: the 09 UTC run has been out since about 11:40
        let now = 12 * 3_600;
        let at = openmeteo::scheduled_run(now, eu.runs_per_day, availability_delay(&eu));
        assert_eq!((at - now) / 3_600, -3, "estimated run {} h UTC", at / 3_600);
    }

    /// UKMO Global is out about 6:30 h after its start, every 6 hours (Open-Meteo
    /// Sources/App/UKMO/UkmoDomain.swift, `lastRun`).
    #[tokio::test]
    async fn ukmo_estimated_run_without_meta_json() {
        let dir = tempfile::tempdir().unwrap();
        let db = wf_core::db::connect(&dir.path().join("t.db"))
            .await
            .unwrap();
        wf_core::db::migrate(&db).await.unwrap();
        let ukmo = wf_core::model::list(&db)
            .await
            .unwrap()
            .into_iter()
            .find(|m| m.id == "ukmo_global_deterministic_10km")
            .unwrap();
        // 13:00 UTC: the 06 UTC run has been out since about 12:30
        let now = 13 * 3_600;
        let at = openmeteo::scheduled_run(now, ukmo.runs_per_day, availability_delay(&ukmo));
        assert_eq!(at / 3_600, 6);
        // 12:00 UTC: not yet, the 00 UTC run is the newest
        let at = openmeteo::scheduled_run(12 * 3_600, ukmo.runs_per_day, availability_delay(&ukmo));
        assert_eq!(at / 3_600, 0);
    }
}
