# Desktop license client

Desktop tools (RosterShot, JobFolders, LeagueClean, RosterGrade) check a personal license key against the member's tool renewal in the database. The course website is the source of truth. Do not embed Stripe keys in a desktop app.

Production verify URL:

`POST https://makephotodayboring.com/api/license/verify`

Local:

`POST http://localhost:3000/api/license/verify`

## Request

`Content-Type: application/json`

```json
{
  "license_key": "MPDB-ABCD-EFGH-JKLM-NPQR",
  "app": "rostershot",
  "version": "0.1.0"
}
```

| Field | Rules |
| --- | --- |
| `license_key` | Required. Format `MPDB-XXXX-XXXX-XXXX-XXXX`. Case-insensitive. |
| `app` | Required. Short slug: `rostershot`, `jobfolders`, `leagueclean`, `rostergrade`. Letters, numbers, `.`, `_`, `-`. |
| `version` | Required. App version string, max 40 characters. |

The response never includes the member's email, name, or user id.

Unknown, malformed, expired, and revoked keys still return HTTP 200 with `active: false`, so a client can cache a signed denial. Missing fields return HTTP 400. Too many requests from one IP return HTTP 429.

## Response

```json
{
  "active": true,
  "status": "active",
  "expires_at": "2027-12-23T00:00:00.000Z",
  "offline_grace_days": 14,
  "renew_url": "https://makephotodayboring.com/tools",
  "checked_at": "2026-12-23T20:15:00.000Z",
  "signature": "<hmac-sha256 hex>"
}
```

`status` is one of `active`, `expired`, `revoked`, `invalid`.

- `active`: the key is current and the member has a tool entitlement with `status = 'active'` and `ends_at > now()`.
- `expired`: the key is current, but tool access has lapsed. Course access may still be on.
- `revoked`: the member regenerated the key, or a refund/dispute removed tool access and the old key was revoked.
- `invalid`: the key is missing, malformed, or unknown.

`expires_at` is the tool entitlement end (ISO-8601 UTC), or `null` when unknown.

`renew_url` is the member tools hub. Send the photographer there to renew or copy a new key.

## Signature

`signature` is HMAC-SHA256 of the canonical JSON payload, hex-encoded, using `LICENSE_SIGNING_SECRET`.

Canonical payload (exact key order, no extra whitespace):

```json
{"active":true,"status":"active","expires_at":"2027-12-23T00:00:00.000Z","offline_grace_days":14,"renew_url":"https://makephotodayboring.com/tools","checked_at":"2026-12-23T20:15:00.000Z"}
```

That is `JSON.stringify` of:

1. `active`
2. `status`
3. `expires_at`
4. `offline_grace_days`
5. `renew_url`
6. `checked_at`

Do not include `signature` in the signed bytes. Compare with a constant-time equality check.

The desktop app needs the same `LICENSE_SIGNING_SECRET` that the website uses. Treat it as a verify-only secret in the client. Rotate it on the server and ship a new app build together.

## Offline grace (photo day)

Photo days often have no Wi-Fi. After a successful online check:

1. Store the full signed response locally (not the signing secret in a world-readable file if you can avoid it).
2. On launch, if the network is down, accept the cached response only when:
   - the HMAC still verifies
   - `active` is `true` and `status` is `active`
   - `expires_at` is still in the future, **or** `checked_at` is within `offline_grace_days` (14) of now
3. If the cached `expires_at` is in the past, require an online check even inside the 14-day window.
4. If the cache is older than 14 days, lock the tool and show `renew_url`.

A refund or a regenerated key fails the next online check. Offline grace is only for a previously good check.

## Member key management

Logged-in members with active tool access can read and rotate their key:

- `GET /api/license/key` returns the current key
- `POST /api/license/key` revokes the old key immediately and returns a new one

The `/tools` hub shows the key masked, with reveal, copy, and regenerate.

## Renewal

Year 1 is $297 (lifetime course + 12 months of tools). Year 2+ is $100/year, billed automatically by Stripe. Desktop tools do not talk to Stripe. They only call `/api/license/verify`. If `status` is `expired`, open `renew_url`.
