---
description: Install self-hosted Windfenster with Docker Compose or Podman, make it reachable, update and back it up.
---

# Installation

One container, one data folder: `tristanteu/windfenster` on Docker Hub (also
`ghcr.io/firsttris/windfenster`), for **amd64 and arm64** (Linux server, NAS, mini PC, Raspberry
Pi 4 or 5).

## Docker Compose

```bash
mkdir windfenster && cd windfenster
curl -O https://raw.githubusercontent.com/firsttris/windfenster/main/compose.yaml
docker compose up -d
```

Open <http://localhost:8080>.

- The data is in `./data`.
- Settings go into `environment:` in `compose.yaml`; see [Configuration](configuration.md).
- To build from source instead: `docker compose up --build` in a checkout.

## Podman Quadlet (a server with systemd)

As a normal user, [Podman](https://podman.io/) 4.4 or newer.

**1. Folders and the unit.** Podman does not start without the data folder.

```bash
mkdir -p ~/.config/containers/systemd ~/windfenster/data
curl -o ~/.config/containers/systemd/windfenster.container \
  https://raw.githubusercontent.com/firsttris/windfenster/main/windfenster.container
```

**2. The settings.** Edit the `[Container]` part of
`~/.config/containers/systemd/windfenster.container`; leave `[Service]` and `[Install]` as they are.

<details>
<summary>Example for a server with room to spare (large SSD; no memory setting needed)</summary>

```ini
[Container]
Image=docker.io/tristanteu/windfenster:latest
ContainerName=windfenster
AutoUpdate=registry
# Only the reverse proxy on this host reaches it; 8080 taken? 127.0.0.1:8081:8080
PublishPort=127.0.0.1:8080:8080
Volume=%h/windfenster/data:/data:Z

# The public address: canonical links, meta tags and the passkeys' domain
Environment=WF_PUBLIC_URL=https://windfenster.example
# Basemap: the world to zoom 8, Europe to zoom 12 with every town's streets (about 7 GB)
Environment=WF_BASEMAP_WORLD_ZOOM=8
Environment=WF_BASEMAP_ZOOM=12
# Full detail (zoom 14) for up to 500 spots where people look (2 to 17 MB each)
Environment=WF_BASEMAP_SPOTS=500
# Relief of the whole world to zoom 8 (estimated 3 to 4 GB)
Environment=WF_TERRAIN_ZOOM=8
# Stations kept current and verified even when nobody opens them
Environment=WF_TRACKED_STATIONS=edsb,lgrp
# Alarm e-mails (without them alarms go by push only)
# Environment=WF_SMTP_URL=smtps://alarm%40example.org:PASSWORD@smtp.example.org:465
# Environment=WF_MAIL_FROM=Windfenster <alarm@example.org>
Environment=RUST_LOG=info
```

</details>

**3. Start it, and at boot.**

```bash
systemctl --user daemon-reload
systemctl --user start windfenster
loginctl enable-linger $USER                               # start at boot without a login
systemctl --user enable --now podman-auto-update.timer     # pull new releases daily
```

**4. Check it.**

```bash
curl http://127.0.0.1:8080/api/health    # {"version":…,"schemaVersion":…,"stations":…}
journalctl --user -u windfenster -f      # or: podman logs -f windfenster
```

As root instead: put the unit into `/etc/containers/systemd/`, use a path like
`Volume=/srv/windfenster:/data:Z` and `systemctl` without `--user`; linger is not needed.

## Reaching it from outside

> [!WARNING]
> Set `WF_PUBLIC_URL` to the address people use **before the first sign-up**: passkeys belong to
> that domain, and changing it later makes them useless.

=== "Reverse proxy (Caddy)"

    Caddy fetches the TLS certificate itself. `/etc/caddy/Caddyfile`:

    ```
    windfenster.example {
        reverse_proxy 127.0.0.1:8080
    }
    ```

    Ports 80 and 443 must reach the server.

=== "Cloudflare Tunnel"

    No port forwarding, HTTPS included. The domain's DNS must be at Cloudflare.

    1. In the Cloudflare dashboard, *Zero Trust → Networks → Tunnels*: create a tunnel and copy
       its token.
    2. Add a *public hostname*, e.g. `windfenster.example`, with the service
       `http://localhost:8080` (or `http://windfenster:8080` when `cloudflared` runs in the same
       Compose project).
    3. Run `cloudflared` next to Windfenster, e.g. in `compose.yaml`:

        ```yaml
          cloudflared:
            image: cloudflare/cloudflared:latest
            restart: unless-stopped
            command: tunnel run
            environment:
              - TUNNEL_TOKEN=<the token>
        ```

        Or as a Quadlet, `~/.config/containers/systemd/cloudflared.container` (with the host's
        network it reaches Windfenster at `localhost:8080`):

        ```ini
        [Unit]
        After=windfenster.service

        [Container]
        Image=docker.io/cloudflare/cloudflared:latest
        ContainerName=cloudflared
        AutoUpdate=registry
        Exec=tunnel --no-autoupdate run
        Environment=TUNNEL_TOKEN=<the token>
        Network=host

        [Service]
        Restart=always

        [Install]
        WantedBy=default.target
        ```

    - Push messages need HTTPS, which the tunnel brings (a `.app` domain works only over HTTPS).
    - Leave `ports:` out (or publish on `127.0.0.1` only), so the only way in is the tunnel.
    - The per-client limits use `CF-Connecting-IP`, which Cloudflare sets
      ([`WF_CLIENT_IP_HEADER`](configuration.md)).
    - Against floods, add a rate limiting rule on `/api/` in the Cloudflare dashboard.

=== "Both: Caddy at home, the tunnel from outside"

    - **Passkeys belong to one domain**, the one in `WF_PUBLIC_URL`. Use it at home too (a local
      DNS entry pointing to Caddy, with a certificate), or sign in with e-mail and password.
    - **With an https `WF_PUBLIC_URL` the session cookie is Secure**: you stay signed in only over
      https, not at `http://…:8080`.
    - Requests through Caddy carry no `CF-Connecting-IP`, so the limits count Caddy's address:
      everyone at home shares one count (30 new places an hour), plenty for a household.
    - If Caddy itself is open to the internet, set `WF_CLIENT_IP_HEADER=X-Forwarded-For`.

### Only for people you let in: Cloudflare Access

[Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/applications/configure-apps/self-hosted-public-app/)
puts a sign-in in front of the tunnel (free for up to 50 users); whoever is not signed in never
reaches Windfenster.

1. *Zero Trust → Access → Applications → Add an application → Self-hosted*, with the tunnel's
   domain.
2. A policy with the action *Allow* and who may enter, e.g. *Emails* with a list of addresses.
3. A login method: *One-time PIN* sends a code by e-mail and needs no further setup; Google,
   GitHub and others can be added.
4. A *session duration* of a week or a month, so phones are not asked to sign in every day.

- Windfenster needs no setting for it; accounts and installing on a phone still work.
- Only the tunnel must lead in: publish port 8080 on `127.0.0.1` only.
- Search engines no longer see the station pages.

## Without root

The server does not run as root.

| Runtime | Data folder |
|---|---|
| Docker | The container starts as root only to hand the folder to its user (uid 10001, or `WF_UID`/`WF_GID`), then drops to it for good (`no-new-privileges`). A folder from an older version is handed over on the first start. |
| Rootless Podman | Root in the container is already your user; nothing changes unless `WF_UID` is set. |

On a Docker host the files belong to uid 10001: set `WF_UID` to your own (`id -u`) to keep them
yours, or use `sudo` for backups.

## What happens on the first start

- Station lists, measurements and the newest model runs are fetched.
- The map's first hours appear once ICON-D2 and ECMWF are downloaded (about 150 and 115 MB per
  run); ICON global follows (about 1.1 GB per run).
- After a minute the [basemap and relief](basemap.md) are cut (with `WF_BASEMAP=ask` only once an
  admin agrees). Until then the map shows Natural Earth and coarser tiles.
- Detail around a place comes a minute or two after it is opened.

## The first admin

Sign up in the app, then give your account the admin role on the server:

```bash
docker compose exec windfenster windfenster admin you@example.org
# Podman: podman exec windfenster windfenster admin you@example.org
```

Then open the [admin page](admin.md) with the gear in the header (on a phone: the link on the
account page).

## Disk and downloads

| | Defaults | With the example above |
|---|---|---|
| Basemap | 323 MB | about 7.5 GB |
| Relief | 948 MB | about 3–4 GB |
| Detail spots | up to 600 MB | a few GB |
| Map runs (two per model) | about 4 GB | about 4 GB |
| Database after a year | up to about 1 GB | up to about 1 GB |
| **Total** | **about 6 GB** | **about 18 GB** |

- The big download is ICON global: about 1.1 GB per run at 00 and 12 UTC, 2.2 GB a day.
  `WF_ICON_GLOBAL=false` leaves the world to ECMWF.
- While the basemap or relief is rebuilt, the old file stays until the new one is complete: plan
  room for both.

## Updating

- **Podman**: the auto-update timer pulls a new `:latest` once a day and restarts the container.
- **Compose**: `docker compose pull && docker compose up -d`.

The database migrates itself on start. The admin page shows under *System* when a newer
[release](https://github.com/firsttris/windfenster/releases) is out (the server asks GitHub once a
day).

## Backup

Only `windfenster.db` and `vapid.pem` (the push key) matter; the map data comes back by itself.
Download both on the admin page under *Storage and database*, or on the server while it runs
(Compose: the folder is `./data`):

```bash
sqlite3 ~/windfenster/data/windfenster.db "VACUUM INTO 'windfenster-backup.db'"
cp ~/windfenster/data/vapid.pem vapid-backup.pem
```

Or stop the container and copy `windfenster.db*` and `vapid.pem`.

> [!WARNING]
> Without the old `vapid.pem`, every browser has to subscribe to alarms again.
