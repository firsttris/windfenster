---
description: "Windfenster's admin page: how to become the first admin and what you can see and change there."
---

# The admin page

Under `/admin` you see what the server is doing and change it without a restart. Admins open it
with the gear in the header (on a phone: the link on the account page); everyone else is told the
page is for admins only.

![The admin page's storage section: the data folder split into the wind map's runs, relief, database, detail spots, basemap and leftovers, the rows of every table, and the care actions backup, compact, remove expired sessions and look at inactive accounts](screenshot-admin.png)

## The first admin

Nobody can make themselves an admin over the web, not even the first account. Sign up, then on the
server:

```bash
windfenster admin tristan@example.org      # by e-mail address, by name, or by #id
windfenster admin --list                   # who is admin
windfenster admin --remove tristan@example.org
```

In the container: `docker compose exec windfenster windfenster admin tristan@example.org`
(Podman: `podman exec windfenster windfenster admin …`).

- Admins can make more admins on the admin page.
- The last admin who may sign in cannot lose the role, be disabled or be deleted.
- Every change by an admin is logged (who, when, what) and kept a year.

## Settings: the environment wins

You can change here: the models, the Open-Meteo budget, how long places are kept current, the
limits per visitor, tracked stations, basemap mode and depth, ICON global, e-mails a day, sign-up,
the notice, legal notice and privacy policy. A value comes from, in this order:

1. an environment variable that is **set** (`compose.yaml`, Quadlet unit, `.env`): shown locked
   with its name;
2. what you saved on the admin page;
3. the default.

To manage a value on the page, remove its variable and restart once. `WF_PUBLIC_URL`, the data
folder, SMTP and the Open-Meteo key stay in the environment.

## Overview

**Warnings** come first:

- `WF_PUBLIC_URL` missing or not https;
- requests without the header in `WF_CLIENT_IP_HEADER` (without a proxy that sets it, anyone can
  set it and pass the limits per visitor);
- a failed task, a source with three or more errors in a day, a crashed and restarted loop;
- 80 % of the Open-Meteo budget used, less than 2 GB free;
- a new version, a basemap waiting for your OK, legal notice or privacy policy missing on a public
  instance.

Then the day's numbers (Open-Meteo, disk, users, alarms), each data source's last success and
errors in the last 24 hours, and the background tasks with last run, duration, result and a **Now**
button:

| Task | Every | Talks to |
|---|---|---|
| New model runs, Refresh places | 5 min | Open-Meteo |
| METAR, Water gauges | 9 min | aviationweather.gov, PEGELONLINE |
| TAF, DWD 10-minute values | 29 min | aviationweather.gov, DWD |
| Cleanup and verification | hourly | the database |
| Station lists | weekly (checked hourly; **Now** fetches whatever their age) | OurAirports, aviationweather.gov, DWD |
| Wind map ICON-D2 and ECMWF, Wind map ICON global | 10 min | DWD, ECMWF (its Google Cloud copy when busy) |
| Basemap and relief | checked daily; new after 120 days (basemap), a year (relief) or changed settings (**Now** only checks) | Protomaps, Mapterhorn |
| Detail spots | 1 min | Protomaps |
| Alarms | 10 min | push services, SMTP |

The task state is kept in memory and fills again after a restart.

## Map and basemap

**Renew** sets what happens when the basemap is due (missing, older than 120 days or depth changed):

| Mode | `WF_BASEMAP` | |
|---|---|---|
| Automatic (default) | `auto` | made at once |
| Ask | `ask` | waits: **Get it now**, or **Later (30 days)** |
| Never | `off` | files stay as they are, relief and spots too |

- The relief (renewed yearly) follows the same mode.
- A running download shows progress and can be cancelled: the old map stays in use; a cut starts
  over next time, a download resumes.
- **Depth** (world, region, relief zoom, spots) rebuilds the file (with Ask: after your OK).
- **Detail spots**: **Keep** pins one, **Delete** removes its file (it returns if the place is
  opened again), **Clear leftovers** removes what a restart left behind.
- **ICON global** can be turned off (its runs, about 3 GB, are removed) and on.

## Forecasts

- Today's Open-Meteo budget and the calls of the last 14 days.
- Each model with its newest run; turn models off and on.
- Settings, with defaults: keep places current if opened within 7 days; drop unopened points after
  2 days; daily limit; per visitor 30 new places an hour, 100 a day and 300 searches an hour.
- The places kept current.

## Measurements and stations

- Station lists with their last import (**Import now** fetches them whatever their age).
- Tracked stations: add and remove them; an unknown slug is flagged.
- METAR and DWD values of the last hour, valid TAFs, gauges with a fresh level.
- Ten-year wind statistics (**Now** retries a failed one) and the last verified day (**Run now**).

## Users

**Sign-up** is one of:

| Sign-up | |
|---|---|
| Open | anyone creates an account |
| By invitation | **Create invitation** makes a link (`/login?invite=…`, shown once, valid 14 days, used once) to send on; open ones can be withdrawn, the last 30 days show who used them |
| Closed | the sign-in page says so; existing accounts sign in as before |

The account list shows sign-in method, last seen, spots and alarms, and role. For one account you
see sessions, push devices, gear and alarms of the last 30 days, and can:

- send the confirmation mail again,
- sign it out everywhere,
- export its data as JSON (for its owner, GDPR; no password hash or passkey keys),
- make it an admin or take the role,
- disable it (no sign-in, sessions end, alarms rest, data stays) or enable it,
- delete it with everything it holds. This cannot be undone.

Nobody sees passwords, admins neither.

## Alarms and mail

- Alarms, today's messages and every delivery of the last 30 days with its result (`push 410`,
  `e-mail: limit` …).
- SMTP server (never its password) and sender; mails today against **Mails a day at most** (500;
  then alarms go by push only).
- **Test mail** to any address.
- The push key's age and the browsers by push service.

> [!WARNING]
> A new push key (delete `vapid.pem` in the data folder and restart) makes every browser subscribe
> again (the account page offers it).

## Storage and database

Disk use by part, free space and rows per table, plus:

- **Download a backup**: a consistent copy of the database (`VACUUM INTO`) and `vapid.pem`. A
  restore needs nothing more.
- **Compact the database** (`VACUUM`): frees the room of deleted rows; the server answers slower
  meanwhile.
- **Expired sessions and links**: remove now instead of hourly.
- **Inactive accounts**: not seen for over a year.

## System

- Version and whether a newer one is out (nothing installs itself).
- Environment variables (secrets only as "set") and caches (**Clear all**).
- For visitors: a **notice** above every page, the **legal notice** and **privacy policy** (plain
  text, paragraphs separated by a blank line; linked at every page's foot, at `/imprint` and
  `/privacy`). A public (https) instance with accounts needs both.
- Log: the last 500 warnings and errors since the start, and the admin actions of the last year.
