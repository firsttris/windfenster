//! The stations' rankings, held for an hour.

use std::sync::Arc;
use std::time::Duration;

use moka::future::Cache;
use wf_core::model::Model;
use wf_core::ranking::{self, Verified};

use crate::AppState;

pub type RankingCache = Cache<i64, Arc<Verified>>;

/// The scores change once an hour, with the verification.
pub fn new_cache() -> RankingCache {
    Cache::builder()
        .max_capacity(10_000)
        .time_to_live(Duration::from_secs(3_600))
        .build()
}

impl AppState {
    /// The station's ranking and mix weights, held for an hour.
    pub(crate) async fn verified(
        &self,
        station_id: i64,
        models: &[Model],
    ) -> sqlx::Result<Arc<Verified>> {
        if let Some(v) = self.rankings.get(&station_id).await {
            return Ok(v);
        }
        let now = wf_core::time::now();
        let v = Arc::new(ranking::verified(&self.db, station_id, models, now).await?);
        self.rankings.insert(station_id, v.clone()).await;
        Ok(v)
    }
}
