---
description: Accounts with passkeys or e-mail and password, saved spots with their wind directions, your kites and wings, and wind alarms by Web Push and e-mail in Windfenster.
---

# Accounts, spots and alarms

Forecasts, the map and every station work without an account. Spots and
gear work without one too and stay in the browser; with an account they are on every device, and
alarms can reach you. What the browser kept moves to the account at the sign-in.

## Signing in

Signing in works with a passkey (WebAuthn, [webauthn-rs](https://github.com/kanidm/webauthn-rs)
on the server, OpenSSL built into the binary) or with e-mail and password (Argon2id, at most
ten attempts per address in 15 minutes, counted before the check so parallel guesses count too).
Alarm e-mails go only to an address confirmed by the link the server sends to it; the link opens
a page that confirms with a button, so a mail scanner opening links confirms nothing. Sign-up (open by default; an admin can make it by invitation or close it, see
[the admin page](admin.md#users)) asks for a name and then either a
passkey or an address and a password (at least 10 characters); either can be added later on the
account page. The account page lists the passkeys, each named after the browser and system it
was added with (read from the User-Agent then; passkeys added before show as "Passkey") or by
the user, with when it was added and last used. One no longer wanted (a lost phone, a password
manager given up) can be removed there, except the last way in: the last passkey of an account
without a password stays. A removed passkey stays on its device until deleted there, but no
longer signs in. Sessions already open are not tied to a passkey; *Sign out on other devices*
ends every session of the account but the current one. Passkeys are made discoverable, so the browser offers them in the sign-in field
by itself. They belong to the domain of `WF_PUBLIC_URL`; changing the domain later makes them
useless, so set it before the first sign-up. A session is a random token in an HTTP-only cookie
(half a year, renewed while used; only its SHA-256 is stored); sessions and confirmation links that ran
out are deleted every hour.

## Spots

A spot is a saved station or point with your own name and, optionally, the **wind directions
that work there** (a sector, clockwise from one compass point to another). Up to 100 per account.
Without an account they stay in this browser (`localStorage`); at the sign-in those the account does
not have yet go to it and leave the browser.
The start page shows each spot at a glance, with nothing to set: the wind measured there now
(stations), the coming days as one band in the wind scale's colours (hours
from directions that do not work there faded) and the strongest hour by daylight. The forecast's
quick view marks the hours that work at the spot.

## My gear

Under *My gear* (`/gear`) a user enters each kite, wing, windsurf sail and parawing with
the mean wind (kn) they ride it in, or starts from a template per kind and level (rough values
for about 80 kg). The day cards then have a row with what fits each hour (the piece whose
range the wind sits in most centrally, marked when the gusts go past its top), and the spot
cards name it for the strongest hour. Signed in, the list is kept on the server; without an
account in the browser, and it moves to the account at the first sign-in.

## Alarms

Each saved spot has a bell for its alarm: from how much mean wind, up to which gusts (any, unless set), optionally only hours some
piece of "Mein Material" fits, told ahead from the forecast (the best window of each day, today and
tomorrow or up to three days ahead, at least two hours in a row, from the spot's directions, in daylight; again when it
moves by two hours or 4 kn, and when it falls through, but past tomorrow only once, changes from the day before on; one that began before 7 is told at 7 if two
hours of it are left) and/or live when the station measures it
twice in a row (once a day); nothing goes out between 21 and 7 local time. The server checks
every alarm every ten minutes against the spot's forecast and the latest measurements, and
sends push messages (Web Push with its own VAPID key, `vapid.pem` in the data directory, made on
first start; keep it with the database, a new key makes every browser subscribe again) and
e-mails when `WF_SMTP_URL` and `WF_MAIL_FROM` are set. Messages are written in the user's
language, time zone and wind unit. Push works on Android and desktop browsers right away, on an
iPhone or iPad once Windfenster is added to the home screen (iOS 16.4 and later); the account
page turns it on per device and sends a test.

The server posts push messages only to the browsers' push services (Google's for Chrome, Edge,
Opera, Samsung Internet and Brave, Mozilla's for Firefox, Apple's for Safari, Microsoft's for old
Edge), follows no redirect and keeps at most ten browsers per account. Any other address is
refused: otherwise a signed-in user could make the server post into the network it runs in.

The start page and the alarms speak with the model the spot's page opens with: the spot's own
starting model, else the mix or the station's best model, else the default order
([Verification and ranking](forecasts.md#verification-and-ranking)). They read the forecasts
already stored and never ask Open-Meteo: a spot nobody opened for a week gets no new runs, and its
hours then come from the wind map's fields (ICON-D2, ICON global, ECMWF).

```mermaid
flowchart LR
  T[every 10 minutes] --> C{each alarm}
  C -->|ahead| F[forecast windows<br>from the spot's model:<br>today to 1–3 days ahead,<br>2+ hours, the spot's<br>directions, daylight]
  C -->|live| M[the station measured it<br>twice in a row]
  F & M --> Q{new, or moved by<br>2 h / 4 kn, or gone?<br>not 21–7 local}
  Q -->|yes| S[Web Push<br>and e-mail]
```

Messages are written in the user's language, time zone and wind unit. Push needs HTTPS (or
`localhost`); e-mail needs [`WF_SMTP_URL` and `WF_MAIL_FROM`](configuration.md#e-mail-for-alarms).
