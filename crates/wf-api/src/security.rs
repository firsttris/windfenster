//! The headers that tell a browser what a page of Windfenster may do: only its own scripts, no
//! frame around it from elsewhere, nothing guessed about a file's type.

use std::sync::LazyLock;

use axum::http::{HeaderName, HeaderValue, header};
use axum::response::Response;

use crate::spa;

/// The policy for the inline scripts of index.html (their hashes, as `web/scripts/script-hashes.mjs`
/// writes them at the build).
///
/// Styles may stand inline: MapLibre and the dialogs set them. MapLibre's worker is a blob.
fn policy(script_hashes: &str) -> String {
    let scripts: String = script_hashes
        .split_whitespace()
        .map(|h| format!(" '{h}'"))
        .collect();
    [
        "default-src 'self'",
        &format!("script-src 'self'{scripts}"),
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob:",
        "worker-src 'self' blob:",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors 'self'",
    ]
    .join("; ")
}

static HEADERS: LazyLock<[(HeaderName, HeaderValue); 4]> = LazyLock::new(|| {
    let policy = policy(&spa::script_hashes());
    [
        (
            header::CONTENT_SECURITY_POLICY,
            HeaderValue::from_str(&policy).expect("the policy is ASCII"),
        ),
        (
            header::X_CONTENT_TYPE_OPTIONS,
            HeaderValue::from_static("nosniff"),
        ),
        (
            header::REFERRER_POLICY,
            HeaderValue::from_static("strict-origin-when-cross-origin"),
        ),
        (
            HeaderName::from_static("permissions-policy"),
            HeaderValue::from_static("camera=(), microphone=(), payment=(), usb=()"),
        ),
    ]
});

/// Adds them to every answer.
pub async fn headers(mut response: Response) -> Response {
    for (name, value) in HEADERS.iter() {
        response.headers_mut().insert(name, value.clone());
    }
    response
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_the_scripts_of_the_build_run() {
        let p = policy("sha256-abc= sha256-def=\n");
        assert!(
            p.contains("script-src 'self' 'sha256-abc=' 'sha256-def=';"),
            "{p}"
        );
        assert!(policy("").contains("script-src 'self';"));
    }
}
