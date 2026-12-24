//! The Windfenster mix: per hour the weighted mean of every model with a value then, each first
//! corrected by what it is usually off by at the station; the
//! direction is that of the weighted mean wind vector.

use crate::forecast::SeriesData;

/// The mix's values at one time.
#[derive(Debug, Clone, Copy, PartialEq, Default)]
pub struct Value {
    pub wind: Option<f32>,
    pub gust: Option<f32>,
    pub dir: Option<f32>,
    pub temp: Option<f32>,
    pub rain: Option<f32>,
    pub cloud: Option<f32>,
}

/// How the mix takes a model at some lead time.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Trust {
    pub weight: f64,
    /// How much too strong the model is there on average, kn: taken off its wind and gusts
    pub bias: f64,
}

impl Trust {
    /// Like every other model, taken as it is
    pub const PLAIN: Trust = Trust {
        weight: 1.0,
        bias: 0.0,
    };

    fn corrected(self, kn: f32) -> f64 {
        (f64::from(kn) - self.bias).max(0.0)
    }
}

/// Weighted mean of the values the inputs have.
fn mean(values: impl Iterator<Item = (f64, f64)>) -> Option<f32> {
    let (sum, total) = values.fold((0.0, 0.0), |(sum, total), (weight, v)| {
        (sum + weight * v, total + weight)
    });
    (total > 0.0).then_some((sum / total) as f32)
}

/// The mix at time `t`. Wind, gusts, temperature, rain and cloud are weighted means, wind and
/// gusts without what each model is usually off by; the direction comes from the mean of the wind
/// vectors (weight × speed), so a calm model does not pull it around.
pub fn at(inputs: &[(&str, &SeriesData)], t: i64, trust: impl Fn(&str) -> Trust) -> Value {
    let here: Vec<(Trust, &SeriesData, usize)> = inputs
        .iter()
        .filter_map(|(model, data)| Some((trust(model), *data, data.index(t)?)))
        .collect();
    let plain = |pick: fn(&SeriesData) -> &Vec<Option<f32>>| {
        mean(
            here.iter()
                .filter_map(|(tr, d, i)| Some((tr.weight, f64::from(pick(d)[*i]?)))),
        )
    };
    let corrected = |pick: fn(&SeriesData) -> &Vec<Option<f32>>| {
        mean(
            here.iter()
                .filter_map(|(tr, d, i)| Some((tr.weight, tr.corrected(pick(d)[*i]?)))),
        )
    };
    let (u, v) = here
        .iter()
        .filter_map(|(tr, d, i)| {
            Some((
                tr.weight * f64::from(d.wind[*i]?),
                f64::from(d.dir[*i]?).to_radians(),
            ))
        })
        .fold((0.0, 0.0), |(u, v), (w, rad)| {
            (u + w * rad.sin(), v + w * rad.cos())
        });
    let dir = (u.hypot(v) > 1e-6).then(|| (u.atan2(v).to_degrees().rem_euclid(360.0)) as f32);
    Value {
        wind: corrected(|d| &d.wind),
        gust: corrected(|d| &d.gust),
        dir,
        temp: plain(|d| &d.temp),
        rain: plain(|d| &d.rain),
        cloud: plain(|d| &d.cloud),
    }
}

/// The mix as an hourly series over everything the inputs cover; `trust(model, t)`.
pub fn series(inputs: &[(&str, &SeriesData)], trust: impl Fn(&str, i64) -> Trust) -> SeriesData {
    let start = inputs.iter().map(|(_, d)| d.start).min();
    let end = inputs
        .iter()
        .map(|(_, d)| d.start + d.step_s * d.len() as i64)
        .max();
    let (Some(start), Some(end)) = (start, end) else {
        return SeriesData::default();
    };
    let first = start + (3_600 - start.rem_euclid(3_600)) % 3_600;
    let mut out = SeriesData {
        start: first,
        step_s: 3_600,
        ..SeriesData::default()
    };
    for t in (first..end).step_by(3_600) {
        let v = at(inputs, t, |m| trust(m, t));
        out.wind.push(v.wind);
        out.gust.push(v.gust);
        out.dir.push(v.dir);
        out.temp.push(v.temp);
        out.rain.push(v.rain);
        out.cloud.push(v.cloud);
    }
    // Hours at the end where no model has wind any more are left out.
    while out.wind.last() == Some(&None) {
        for q in [
            &mut out.wind,
            &mut out.gust,
            &mut out.dir,
            &mut out.temp,
            &mut out.rain,
            &mut out.cloud,
        ] {
            q.pop();
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    fn data(start: i64, wind: &[f32], dir: &[f32]) -> SeriesData {
        let n = wind.len();
        SeriesData {
            start,
            step_s: 3_600,
            wind: wind.iter().map(|v| Some(*v)).collect(),
            gust: vec![None; n],
            dir: dir.iter().map(|v| Some(*v)).collect(),
            temp: vec![Some(10.0); n],
            rain: vec![Some(0.0); n],
            cloud: vec![Some(50.0); n],
        }
    }

    #[test]
    fn weighted_mean_and_vector_direction() {
        let a = data(0, &[10.0, 12.0], &[350.0, 350.0]);
        let b = data(0, &[20.0, 20.0, 18.0], &[10.0, 10.0, 10.0]);
        let inputs = [("a", &a), ("b", &b)];
        // Equal weights: (10 + 20) / 2; 350° and 10° average to about north, not to 180°,
        // pulled towards the stronger wind from 10°.
        let v = at(&inputs, 0, |_| Trust::PLAIN);
        assert_eq!(v.wind, Some(15.0));
        let d = v.dir.unwrap();
        assert!((0.0..10.0).contains(&d), "{d}");
        // 1/MAE²: a with MAE 1, b with MAE 2 → weights 1 and 0.25
        let w = |m: &str| Trust {
            weight: if m == "a" { 1.0 } else { 0.25 },
            bias: 0.0,
        };
        assert_eq!(at(&inputs, 0, w).wind, Some(12.0));
        // Where only b has a value, the mix is b.
        let s = series(&inputs, |m, _| w(m));
        assert_eq!((s.start, s.len()), (0, 3));
        assert_eq!(s.wind[2], Some(18.0));
        assert_eq!(s.temp[0], Some(10.0));
    }

    #[test]
    fn takes_off_what_a_model_is_usually_off_by() {
        let mut a = data(0, &[14.0, 1.0], &[240.0, 240.0]);
        a.gust = vec![Some(24.0); 2];
        let b = data(0, &[9.0, 9.0], &[240.0, 240.0]);
        // a forecasts 4 kn too much here, b 1 kn too little
        let trust = |m: &str| Trust {
            weight: 1.0,
            bias: if m == "a" { 4.0 } else { -1.0 },
        };
        let v = at(&[("a", &a), ("b", &b)], 0, trust);
        assert_eq!((v.wind, v.gust), (Some(10.0), Some(20.0)));
        // Never below calm: (0 + 10) / 2; what is no wind stays as it is
        let v = at(&[("a", &a), ("b", &b)], 3_600, trust);
        assert_eq!((v.wind, v.temp), (Some(5.0), Some(10.0)));
    }

    #[test]
    fn no_inputs_no_series() {
        assert!(series(&[], |_, _| Trust::PLAIN).is_empty());
        let calm = data(0, &[0.0], &[0.0]);
        assert_eq!(at(&[("a", &calm)], 0, |_| Trust::PLAIN).dir, None);
    }
}
