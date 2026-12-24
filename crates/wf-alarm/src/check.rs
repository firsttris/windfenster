//! One alarm, one round: the forecast windows of the days ahead against what was told, and
//! the station's latest measurements.

use chrono_tz::Tz;
use wf_core::alarm::{self, Hour, Job, Kind, Notice, Rule, Window, window};
use wf_core::gear::{self, GearItem};
use wf_core::{observation, station};
use wf_map::index::MapIndex;

use crate::outlook::{Place, Sources, outlook};
use crate::text::{Ctx, Lang};
use crate::{Alarms, Error};

/// Messages go out between these local hours only.
const AWAKE: std::ops::Range<u32> = 7..21;
/// A measurement older than this is not "now".
const FRESH_S: i64 = 45 * 60;
/// The measurement before it, within this, must have had the wind too: one gust is no alarm.
const STEADY_S: i64 = 75 * 60;

pub fn yyyymmdd(at: i64) -> i64 {
    Ctx {
        lang: Lang::De,
        tz: Tz::UTC,
        unit: Default::default(),
        spot: "",
    }
    .day(at)
}

pub async fn job(a: &Alarms, index: Option<&MapIndex>, job: &Job, now: i64) -> Result<(), Error> {
    let ctx = Ctx {
        lang: Lang::of(&job.locale),
        tz: job.time_zone.parse().unwrap_or(Tz::Europe__Berlin),
        unit: job.unit,
        spot: &job.favorite.name,
    };
    if !AWAKE.contains(&ctx.hour(now)) {
        return Ok(());
    }
    let gear = if job.settings.gear {
        Some(gear::list(&a.db, job.account_id).await?).filter(|g| !g.is_empty())
    } else {
        None
    };
    let f = &job.favorite;
    let rule = Rule {
        min_kn: job.settings.min_kn,
        max_gust_kn: job.settings.max_gust_kn,
        sector: f.sector,
        gear: gear.as_deref(),
        lat: f.lat,
        lon: f.lon,
    };
    if job.settings.forecast {
        let place = Place {
            slug: f.slug.as_deref(),
            lat: f.lat,
            lon: f.lon,
            model: f.model.as_deref(),
        };
        let sources = Sources {
            db: &a.db,
            forecasts: a.forecasts.as_deref(),
            map: a.map.as_deref().zip(index),
        };
        let hours: Vec<Hour> = outlook(&sources, &place, now)
            .await?
            .iter()
            .map(|h| Hour {
                at: h.valid_at,
                wind: f64::from(h.wind),
                gust: h.gust.map(f64::from),
                dir: f64::from(h.dir),
            })
            .collect();
        // No hours at all is no forecast, not calm: nothing told is taken back for it
        if !hours.is_empty() {
            forecast(a, job, &ctx, &rule, &hours, now).await?;
        }
    }
    if job.settings.live
        && let Some(slug) = &f.slug
    {
        live(a, job, &ctx, &rule, slug, now).await?;
    }
    Ok(())
}

/// The best window of each day from today to as far ahead as the alarm looks, against what was
/// told about that day; what lies past tomorrow is told once, and changes only from the day
/// before on, as they are many that far out. A running
/// one counts too: one that came into the forecast overnight may begin before anyone is told.
async fn forecast(
    a: &Alarms,
    job: &Job,
    ctx: &Ctx<'_>,
    rule: &Rule<'_>,
    hours: &[Hour],
    now: i64,
) -> Result<(), Error> {
    // Under the midnight sun a window can run over the user's midnight: told the day before, the
    // rest of it is not news.
    let yesterday =
        alarm::told(&a.db, job.favorite.id, ctx.day(now - 86_400), Kind::Window).await?;
    let running_told = yesterday.flatten().is_some_and(|w| w.end > now);
    let windows: Vec<Window> = window::windows_from(hours, rule, now)
        .into_iter()
        .filter(|w| !(running_told && w.start <= now))
        .collect();
    for ahead in 0..=i64::from(job.settings.ahead_days) {
        let day = ctx.day(now + ahead * 86_400);
        let best = windows
            .iter()
            .filter(|w| ctx.day(w.start) == day)
            .max_by(|x, y| x.peak_kn.total_cmp(&y.peak_kn))
            .copied();
        let told = alarm::told(&a.db, job.favorite.id, day, Kind::Window).await?;
        if ahead > 1 && told.is_some() {
            continue;
        }
        let Some(notice) = window::decide(told, best, now) else {
            continue;
        };
        let shown = match notice {
            Notice::New(w) | Notice::Changed { now: w, .. } => Some(w),
            Notice::Gone(_) => None,
        };
        let piece = shown.and_then(|w| fitting(rule, w.peak_kn));
        let text = ctx.notice(&notice, piece.as_ref(), now);
        let tag = format!("alarm-{}-{day}", job.favorite.id);
        if a.deliver(job, &text, &tag).await {
            alarm::tell(
                &a.db,
                job.favorite.id,
                day,
                Kind::Window,
                shown.as_ref(),
                now,
            )
            .await?;
        }
    }
    Ok(())
}

/// The station measures enough wind now, and did half an hour or so before: once a day.
async fn live(
    a: &Alarms,
    job: &Job,
    ctx: &Ctx<'_>,
    rule: &Rule<'_>,
    slug: &str,
    now: i64,
) -> Result<(), Error> {
    let day = ctx.day(now);
    if alarm::told(&a.db, job.favorite.id, day, Kind::Live)
        .await?
        .is_some()
    {
        return Ok(());
    }
    let Some(id) = station::id_of(&a.db, slug).await? else {
        return Ok(());
    };
    let measured: Vec<_> = observation::since(&a.db, id, now - FRESH_S - STEADY_S)
        .await?
        .into_iter()
        .filter_map(|o| {
            Some((
                o.at,
                f64::from(o.wind?),
                o.gust.map(f64::from),
                o.dir.map(f64::from),
            ))
        })
        .collect();
    let [.., before, last] = measured.as_slice() else {
        return Ok(());
    };
    // A variable direction meets no sector.
    let counts = |&(at, wind, gust, dir): &(i64, f64, Option<f64>, Option<f64>)| {
        (rule.sector.is_none() || dir.is_some()) && {
            let dir = dir.unwrap_or(0.0);
            rule.counts(&Hour {
                at,
                wind,
                gust,
                dir,
            })
        }
    };
    if last.0 < now - FRESH_S || last.0 - before.0 > STEADY_S || !counts(last) || !counts(before) {
        return Ok(());
    }
    let text = ctx.live(last.1, last.2, last.3, fitting(rule, last.1).as_ref());
    if a.deliver(job, &text, &format!("live-{}-{day}", job.favorite.id))
        .await
    {
        alarm::tell(&a.db, job.favorite.id, day, Kind::Live, None, now).await?;
    }
    Ok(())
}

/// The piece for a wind, when the alarm goes by gear
fn fitting(rule: &Rule, wind: f64) -> Option<GearItem> {
    rule.gear.and_then(|g| gear::best_for(g, wind)).copied()
}

#[cfg(test)]
mod tests;
