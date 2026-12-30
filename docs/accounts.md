---
description: Save your spots, enter your kites and wings, and get wind alarms by push message or e-mail. Sign in with a passkey or a password.
---

# Accounts, spots and alarms

Forecasts, the map and every station work without an account, as do spots and gear, which then stay
in your browser. With an account they are on every device, and alarms can reach you. At the sign-in
the browser's spots move to the account, and its gear if the account has none.

## Signing in

- **Sign up** with your name and a passkey, or e-mail and a password (at least 10 characters). Add the
  other later on the account page. Sign-up is open by default; an admin can
  limit it to invitations or close it
  ([admin page](admin.md#users)).
- **Passkey:** the browser offers it in the sign-in field.
- **Password:** at most ten attempts per address in 15 minutes.
- **Alarm e-mails** go only to an address you confirmed with the button behind the link sent to it.

> [!WARNING]
> Passkeys belong to the domain of `WF_PUBLIC_URL`. Changing the domain makes them useless, so set it
> before the first sign-up.

On the account page you see when each passkey was added and last used, and can rename or remove it.
The last passkey of an account without a password stays. A removed one no longer signs in, but stays
on its device until you delete it there.

> [!WARNING]
> Lost a device? Removing its passkey does not end its sessions: use *Sign out on other devices*, which
> ends every session but the current one.

<details>
<summary>For developers</summary>

Passkeys use [webauthn-rs](https://github.com/kanidm/webauthn-rs), passwords Argon2id. A session is an
HTTP-only cookie, half a year, renewed while used; only its SHA-256 is stored.

</details>

## Spots

A spot is a saved station or point with your own name and, optionally, the **wind directions that
work there** (clockwise from one compass point to another). Up to 100 per account.

The start page shows for each spot the wind measured now (stations), the coming days as a band in the
wind scale's colours (wrong directions faded) and the strongest hour by daylight. The quick view marks
the hours that work.

## My gear

Under *My gear* (`/gear`), enter your kites, wings, sails and parawings with the mean wind (kn) you
ride each in, or start from a template (rough values for about 80 kg).

Day cards then show the piece that fits each hour (the one whose range the wind sits in most
centrally, marked when gusts go past its top); spot cards name it for the strongest hour.

## Alarms

Press the bell on a saved spot. Set from how much mean wind, up to which gusts (any, unless set) and,
if you like, only hours your gear fits. Then choose:

- **Heads-up from the forecast:** the best window of each day, today and tomorrow or up to 2 or 3 days
  ahead. A window is at least two hours in a row, from the spot's directions, in daylight. You hear
  again when it moves by two hours or 4 kn, or falls through (past tomorrow only once, changes from the
  day before on).
- **As soon as the station measures it** (stations only): twice in a row, once a day.

Nothing goes out between 21 and 7 your time; a window begun before 7 is told at 7 if two hours are
left.

```mermaid
flowchart LR
  T[every 10 minutes] --> C{each alarm}
  C -->|ahead| F[forecast windows<br>from the spot's model:<br>today to 1–3 days ahead,<br>2+ hours, the spot's<br>directions, daylight]
  C -->|live| M[the station measured it<br>twice in a row]
  F & M --> Q{new, or moved by<br>2 h / 4 kn, or gone?<br>not 21–7 local}
  Q -->|yes| S[Web Push<br>and e-mail]
```

Messages come in your language, time zone and wind unit:

- **Push** needs HTTPS (or `localhost`). Turn it on per device on the account page, and send a test
  there. It works on Android and desktop right away; an iPhone or iPad (iOS 16.4 and later) first needs
  Windfenster on the home screen.
- **E-mail** needs [`WF_SMTP_URL` and `WF_MAIL_FROM`](configuration.md#e-mail-for-alarms).

> [!WARNING]
> Operators: keep `vapid.pem` (data directory, made on first start) with the database. With a new key
> every browser has to subscribe again.

Start page and alarms use the model the spot's page opens with: the spot's own, else the
mix or the station's best model, else the default order
([Verification and ranking](forecasts.md#verification-and-ranking)).

<details>
<summary>For developers</summary>

- They read stored forecasts only, never Open-Meteo. A spot nobody opened for a week gets no new runs;
  its hours then come from the wind map's fields (ICON-D2, ICON global, ECMWF).
- Push goes only to the browsers' push services (Google's, Mozilla's, Apple's, Microsoft's), follows no
  redirect and keeps at most ten browsers per account. Any other address is refused, so that nobody can
  make the server post into its own network.

</details>
