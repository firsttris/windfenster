---
description: Build and develop Windfenster - Rust and Bun, the checks CI runs, browser tests, screenshots, documentation and releases.
---

# Development

You need Rust (stable) and [Bun](https://bun.com) 1.4 or newer; CI and the image use the version in
`packageManager` in `package.json`.

```bash
bun install
bun run dev
```

Open http://localhost:5173. The server runs on :8080, the web app with hot reload on :5173 (it proxies
`/api`), data goes to `./.data`. The first run creates `.env` from
[`.env.example`](https://github.com/firsttris/windfenster/blob/main/.env.example).

<details><summary>How <code>bun run dev</code> behaves</summary>

- It runs `dev:server` (`cargo run -p windfenster`) and `dev:web` side by side with
  `bun run --parallel`: each line is prefixed with the script's name, and if one fails the other stops.
  Each also runs alone (`bun run dev:server`, `bun run dev:web`).
- Ctrl+C stops both, Ctrl+Z suspends both, `fg` resumes them.
- Vite's keyboard shortcuts (`h`, `r`, `o`, `q`) work only with `bun run dev:web`, since input is
  `/dev/null` here. In a terminal `FORCE_COLOR` and `CARGO_TERM_COLOR` keep the colours.
- `WF_DEV_UI` (development only) is the Vite server the binary redirects to while no web app is built in.

</details>

Checks, as CI runs them:

```bash
cargo fmt --all --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace     # also writes the TypeScript bindings
bun run lint               # Biome and the shared checks (below)
bun run typecheck
bun run test
bun run build
cargo build -p windfenster # the server the browser tests run against
bun run e2e                # browser tests (Playwright): the map's shaders and the whole app
```

`bun run lint` also runs the checks all projects share
([firsttris/workflows](https://github.com/firsttris/workflows#checks), settings in `checks.json`):

| Check | Fails on |
|---|---|
| `file-size` | a TypeScript or Rust file past 400 lines |
| `i18n` | a message missing in one language or unused, a text written into the code |
| `cycles` | a ring of imports between the folders of `web/src` |
| `let` | a new `let`; on purpose with `// let: <reason>` above it |

- Old violations listed in `.checks/` stay allowed; the lists only get shorter (`bunx checks <check> --clean`).
- Hints that never fail: Biome notes functions past 80 lines; on a pull request CI prints more
  (`bunx checks pr`: grown functions, code without docs, a fix without a test).
- The package is pinned in `package.json` to a commit, as a github.com archive, since cloud sessions
  cannot reach GitHub's API. To update, put in the newer commit and run `bun install`.

## Tests

- **Unit tests:** `cargo test` (next to the code; API and pipeline tests in `crates/*/tests` against local
  stand-ins for the data sources) and `bun run test` (Vitest, logic in `web/src/lib`).
- **Browser tests:** `bun run e2e`, in Chromium with SwiftShader as GPU. Install it with
  `cd web && bunx playwright install chromium`, or set `PW_CHROMIUM` to another one. Playwright and Vite
  run on Bun (`bun --bun`), not Node.

The browser tests come in two sets:

- **gpu** (`web/e2e/*.spec.ts`): the map's shaders in a test page; see
  [Testing the map](wind-map.md#testing-the-map). A change meant to alter the look updates the pictures
  in `web/e2e/look.spec.ts-snapshots` with
  `bun run e2e --update-snapshots`; look at them before committing.
- **app** (`web/e2e/app/*.spec.ts`): the whole app against the real server (the debug build, or `WF_BIN`)
  on a fresh data directory, with `WF_SCHEDULER=false` and `WF_SOURCES` pointing every outside source at
  a local stand-in (`web/e2e/app/stand-in.mjs`), so nothing is downloaded. It covers station pages,
  search, the map, passkey and password accounts, spots and alarms. Any error in the browser or from
  the server fails the test.

In CI:

- The browser tests run in the Playwright image of the lockfile's version, in two halves (`--shard`).
- **Audit** checks both lockfiles for known vulnerabilities, also weekly; what cannot be fixed yet is
  listed with its reason in `.cargo/audit.toml`.
- The Docker image is built only when its own files change (`Dockerfile`, `docker/`, `Cargo.lock`, the
  package manifests), by hand and weekly. cargo-chef keeps the Rust dependencies in their own layer; the
  build cache (`ghcr.io/firsttris/windfenster-buildcache:linux-amd64`) is shared with the release.

## Screenshots and documentation

The pictures in `docs/` show the app against the browser tests' stand-in, in English
(`web/e2e/app/screenshots.spec.ts`):

```bash
bun run screenshots # needs the server built: cargo build -p windfenster
```

The **Update screenshots** workflow runs after every push to `main` that touches the app, the server or
the stand-in data, in the Playwright image, and commits changed pictures as `github-actions[bot]`: pull
before your next push. By hand: **Actions → Update screenshots → Run workflow**.

The documentation is this site: `docs/`, built with [Astro Starlight](https://starlight.astro.build/) and
[`@speicherstadt/docs`](https://github.com/Speicherstadt/bausteine/tree/main/packages/docs) in `website/`.
`.github/workflows/docs.yml` publishes it on every push to `main` that touches it; pull requests only build and check.

- `index.md` is the home page with the pictures, `overview.md` leads to the pages; both also exist in German in
  `docs/de/`.
- A new page needs a `description:` in its front matter and an entry in `website/src/nav.ts`.
- Every picture is taken in both themes (`name.png` and `name-light.png` or `name-dark.png`), so the README and the
  home page show the one that matches the reader's color scheme.

```bash
cd website
bun install
bun run dev                              # preview with reload
bun run build && bun run check:dist      # as CI does, plus `bun run typecheck`
```

## Repository layout

```
crates/          the Rust crates: see Architecture
migrations/      sqlx migrations (SQLite)
web/
  src/routes/    pages (TanStack Router, file-based)
  src/components/ forecast, live, verification, map; admin/ (the admin page's sections)
  src/lib/       logic without UI
  src/ui/        shadcn/ui components, wind colour scale
  src/bindings/  types generated by ts-rs; do not edit
  messages/      texts in German and English (Paraglide)
  public/glyphs/ map label fonts (Noto Sans, OFL)
  public/sw.js   service worker: push messages, the last state offline
  scripts/       Natural Earth basemap; script hashes and precompression for the build
docs/            the documentation
website/         builds docs/ into the site
Dockerfile       web app → binary → slim runtime image
compose.yaml     Docker Compose with the published image
windfenster.container  Podman Quadlet unit
```

What each crate and folder does: [Architecture](architecture.md#the-crates).

## Releases

The version lives in `Cargo.toml`. **Actions → Bump version** (patch, minor or major) raises it there and
in `Cargo.lock`, commits, tags `vX.Y.Z` and starts the release. A tag pushed from a checkout releases the
version already in `Cargo.toml`.

The release:

- runs the CI, unless main's CI already passed for the same code (as after **Bump version**);
- uses the shared Docker release of [firsttris/workflows](https://github.com/firsttris/workflows): amd64 and
  arm64 as `:x.y.z`, `:x.y` and `:latest` to Docker Hub (`tristanteu/windfenster`) and ghcr.io, plus the
  GitHub release;
- reuses each platform's build cache in `ghcr.io/firsttris/windfenster-buildcache`;
- needs the `DOCKER_PAT` secret (a Docker Hub access token of `tristanteu`).

Servers with `podman auto-update` pick up the new `:latest` within a day. **Actions → Release**, run by
hand on main, publishes `:edge` and releases nothing.

## Conventions

- Functional, not object-oriented: pure functions that take data and return data, side effects at
  the edges; errors as values (`thiserror` in the library crates).
- A file does one thing; past about 400 lines it is split.
- Code, comments, the README, the docs and commits in English; the interface in German (base) and
  English, every text in `web/messages/de.json` and `en.json`.
- A migration that is pushed is never changed; a correction is a new migration.
- Every change brings its tests, the regenerated bindings, both languages' texts and the docs it
  touches.
