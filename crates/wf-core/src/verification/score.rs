//! The scores over a span of days, the models compared fairly: on the days they share.

use std::collections::{BTreeMap, BTreeSet};

use sqlx::SqlitePool;

use super::{BUCKETS, Errors, MIN_DAYS, MIX, TAF};

/// A model's errors over a span of days in one lead-time bucket.
#[derive(Debug, Clone, PartialEq)]
pub struct Score {
    pub model: String,
    pub bucket: u8,
    /// Days with at least one compared hour
    pub days: i64,
    pub errors: Errors,
}

/// One day of a model in one bucket, as stored
#[derive(Clone, sqlx::FromRow)]
struct DayRow {
    model_id: String,
    bucket: u8,
    day: u32,
    n: i64,
    sum_abs: f64,
    sum_err: f64,
    n_dir: i64,
    sum_dir: f64,
    hits: i64,
    misses: i64,
    false_alarms: i64,
}

impl DayRow {
    fn errors(&self) -> Errors {
        Errors {
            n: self.n,
            sum_abs: self.sum_abs,
            sum_err: self.sum_err,
            n_dir: self.n_dir,
            sum_dir: self.sum_dir,
            hits: self.hits,
            misses: self.misses,
            false_alarms: self.false_alarms,
        }
    }
}

/// Scores of a station from `from_day` to `to_day` (yyyymmdd, both included), the models
/// compared on the days they share (`shared_days`): those `in_use` decide which these are, a model
/// taken out of use keeps its rows for a while.
pub async fn scores(
    db: &SqlitePool,
    station_id: i64,
    from_day: u32,
    to_day: u32,
    in_use: &[&str],
) -> sqlx::Result<Vec<Score>> {
    let rows: Vec<DayRow> = sqlx::query_as(
        "SELECT model_id, bucket, day, n, sum_abs, sum_err, n_dir, sum_dir, hits, misses, \
         false_alarms FROM verification_daily \
         WHERE station_id = ? AND day BETWEEN ? AND ? AND n > 0 ORDER BY bucket, model_id",
    )
    .bind(station_id)
    .bind(from_day)
    .bind(to_day)
    .fetch_all(db)
    .await?;
    Ok((0..BUCKETS)
        .flat_map(|b| bucket_scores(&rows, b, in_use))
        .collect())
}

fn bucket_scores(rows: &[DayRow], bucket: u8, in_use: &[&str]) -> Vec<Score> {
    let mut by_model: BTreeMap<&str, Vec<&DayRow>> = BTreeMap::new();
    for r in rows.iter().filter(|r| r.bucket == bucket) {
        by_model.entry(&r.model_id).or_default().push(r);
    }
    let shared = shared_days(&by_model, in_use);
    by_model
        .into_iter()
        .map(|(model, days)| {
            let on_shared: Vec<&DayRow> = days
                .iter()
                .filter(|r| shared.contains(&r.day))
                .copied()
                .collect();
            // Too few of its days among them: its own, with too few to choose it by
            let used = if on_shared.is_empty() || (days.len() as i64) < MIN_DAYS {
                days
            } else {
                on_shared
            };
            let mut errors = Errors::default();
            for r in &used {
                errors.merge(&r.errors());
            }
            Score {
                model: model.to_owned(),
                bucket,
                days: used.len() as i64,
                errors,
            }
        })
        .collect()
}

/// The days every model in use with enough data has, when they are enough to compare on: a calm week one
/// model missed must not count for the others. Else every day. The TAF does not narrow them (many
/// airports have none at weekends), the mix has every day some model has.
fn shared_days(by_model: &BTreeMap<&str, Vec<&DayRow>>, in_use: &[&str]) -> BTreeSet<u32> {
    let days = |rows: &Vec<&DayRow>| rows.iter().map(|r| r.day).collect::<BTreeSet<u32>>();
    let every = || by_model.values().flat_map(days).collect();
    by_model
        .iter()
        .filter(|(m, rows)| {
            ![TAF, MIX].contains(*m) && in_use.contains(*m) && rows.len() as i64 >= MIN_DAYS
        })
        .map(|(_, rows)| days(rows))
        .reduce(|a, b| &a & &b)
        .filter(|shared| shared.len() as i64 >= MIN_DAYS)
        .unwrap_or_else(every)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn rows(model: &str, days: impl Iterator<Item = u32>, error: fn(u32) -> f64) -> Vec<DayRow> {
        days.map(|day| DayRow {
            model_id: model.into(),
            bucket: 0,
            day,
            n: 24,
            sum_abs: error(day) * 24.0,
            sum_err: 0.0,
            n_dir: 0,
            sum_dir: 0.0,
            hits: 0,
            misses: 0,
            false_alarms: 0,
        })
        .collect()
    }

    /// Model, days and mean error to a tenth
    fn maes(rows: &[Vec<DayRow>]) -> Vec<(String, i64, f64)> {
        let all: Vec<DayRow> = rows.iter().flatten().cloned().collect();
        bucket_scores(&all, 0, &["a", "b", "new"])
            .into_iter()
            .map(|s| {
                let mae = s.errors.mae().unwrap();
                (s.model, s.days, (mae * 10.0).round() / 10.0)
            })
            .collect()
    }

    fn line(model: &str, days: i64, mae: f64) -> (String, i64, f64) {
        (model.to_owned(), days, mae)
    }

    #[test]
    fn compares_models_on_the_days_they_share() {
        // Ten calm days, easy for b; then twenty windy ones, on which a is the better model.
        // Over all its days b would be 1.9 kn off and come first.
        let b = rows("b", 1..=30, |d| if d <= 10 { 0.8 } else { 2.4 });
        let a = rows("a", 11..=30, |_| 2.0);
        // Five days are too few to count, and do not narrow the others'; nor does the TAF.
        let new = rows("new", 26..=30, |_| 1.0);
        let taf = rows(TAF, (1..=30).step_by(2), |_| 1.5);
        assert_eq!(
            maes(&[a, b, new, taf]),
            [
                line("a", 20, 2.0),
                line("b", 20, 2.4),
                line("new", 5, 1.0),
                line(TAF, 10, 1.5)
            ]
        );
    }

    #[test]
    fn each_on_its_own_days_when_they_share_too_few() {
        let a = rows("a", 1..=15, |_| 2.0);
        let b = rows("b", 14..=30, |_| 3.0);
        assert_eq!(maes(&[a, b]), [line("a", 15, 2.0), line("b", 17, 3.0)]);
    }
}
