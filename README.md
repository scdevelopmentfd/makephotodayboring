# The Lazy Man's Guide to Volume Photography

Paid site for Sean Conner's course, sold by **Photo Dad Sports Photography**, at makephotodayboring.com. Feet Up brand. Year 1 is **$297**: lifetime course access and 12 months of the tools. Starting in Year 2, tool access renews automatically at **$100/year**. Cancel anytime. The course stays yours if the tool renewal lapses.

This repository is the course website. The browser tool is reserved at `packages/photo-day-automation`. Desktop tools verify a license key against the member database. Nothing in this repo creates Stripe, Supabase, Bunny, or Render resources. `render.yaml` is included with `autoDeploy: false`.

## Stack

- Next.js (App Router, TypeScript) on Render
- Supabase Auth and Postgres for accounts, entitlements, license keys, and lesson progress
- Stripe Checkout (`subscription` mode) and a signed webhook
- Bunny Stream signed embeds for lesson video
- Course copy in Markdown files with YAML frontmatter (`.mdx` extension, no JSX)

## Local setup

```bash
npm install
cp .env.example .env.local
npm run dev
```

The dev server listens on `0.0.0.0` and `PORT` (default 3000). Marketing pages, the free lesson, and the tool demo render without keys. Login, checkout, and saved progress need the services below.

```bash
npm test
npm run lint
npm run build
npm run test:rls  # needs DATABASE_URL and psql
```

## Environment

See `.env.example`. The ones that matter:

| Variable | Role |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Auth redirects, Checkout return URLs, canonical URLs. Set it at **build** time. |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase client used with cookies and RLS. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only. Webhook, license issue/verify, admin grants. Never prefix it with `NEXT_PUBLIC_`. |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Server only. |
| `STRIPE_PRICE_COURSE_UPFRONT` | One-time $197 Price. Charged on the first invoice only. |
| `STRIPE_PRICE_TOOL_ANNUAL` | Recurring $100/year Price. Year 1 checkout is both Prices ($297). Renewal checkout is this Price alone. |
| `LICENSE_SIGNING_SECRET` | HMAC secret for `POST /api/license/verify` and for encrypting stored license keys. |
| `TOOL_DOWNLOAD_ROSTERSHOT`, `TOOL_DOWNLOAD_JOBFOLDERS`, `TOOL_DOWNLOAD_LEAGUECLEAN`, `TOOL_DOWNLOAD_ROSTERGRADE` | Optional gated download URLs. |
| `TOOL_ACCESS_MONTHS` | Fallback tool window when Stripe does not send a period end. Default 12. |
| `BUNNY_STREAM_LIBRARY_ID`, `BUNNY_STREAM_TOKEN_KEY` | Signed embed. A lesson plays only when its `videoId` is set and the viewer may watch it. |
| `LEGAL_ENTITY` | Defaults to Photo Dad Sports Photography. |
| `SUPPORT_EMAIL` | Shown on the tool and in the config passed to it. |

`SCREENSHOT_FIXTURES=1` renders a sample logged-in dashboard on a machine you control. The app ignores it when `RENDER` or `RENDER_SERVICE_ID` is set. Do not turn it on in production.

## Supabase

Apply both migrations (`supabase db push` or the SQL editor), in order:

1. `supabase/migrations/20261208120000_init.sql`
2. `supabase/migrations/20261223120000_subscriptions_and_licenses.sql`

They create:

- `profiles` (one row per auth user, including `is_admin` and subscription fields)
- `products` (the guide, and the tool renewal)
- `entitlements` (course lifetime and tool windows)
- `progress` (completion by lesson slug)
- `stripe_events` (webhook idempotency)
- `license_keys` (hashed lookup plus encrypted full key for the owner)
- `founding_reservations` (kept for backward compatibility; checkout no longer uses founding pricing)

Row Level Security is on. A signed-in person can read their own profile, entitlements, progress, and active license metadata (`key_prefix`, `key_last4`, `last_verified_at`). They cannot write entitlements or license keys, change `is_admin`, or change billing ids from the client. `stripe_events` and founding reservations have no policies for the public roles. The service role is what the webhook and license routes use.

After you sign up, promote the owner in the SQL editor:

```sql
update public.profiles set is_admin = true where email = 'you@example.com';
```

`/admin` then grants a comp (course plus 12 months of the tool), extends the tool, or revokes active rows. Lessons are not edited there.

Auth emails (confirm, reset) are Supabase's. Point the redirect URL allow list at `https://<your-domain>/auth/callback`.

## Stripe

The Stripe account belongs to Photo Dad Sports Photography. Create:

- a **one-time** Price for `STRIPE_PRICE_COURSE_UPFRONT` at $197
- a **recurring yearly** Price for `STRIPE_PRICE_TOOL_ANNUAL` at $100

Checkout requires an account so the session's `client_reference_id` is the Supabase user id. Sessions use `mode: "subscription"`.

- First purchase: both Prices. Stripe charges $297 on the first invoice, then $100/year starting 12 months later.
- Existing course owner whose tools lapsed: only `STRIPE_PRICE_TOOL_ANNUAL` ($100/year).

The webhook on `POST /api/stripe/webhook` handles:

- `checkout.session.completed` when `payment_status` is `paid`
  - `purchase=course` writes a lifetime course row and a tool row through the subscription period end (or +12 months)
  - `purchase=tool_renewal` writes or extends the tool row. It does not grant the course again
  - stores `stripe_customer_id` and `stripe_subscription_id`, and provisions a license key if needed
- `invoice.paid` extends the tool entitlement to the new period end
- `customer.subscription.updated` / `customer.subscription.deleted` records status and `cancel_at_period_end` without cutting off paid time early
- `charge.refunded` revokes every row from that payment when the refund is complete. A partial refund does not. License verification fails once tool access is gone
- `charge.dispute.created` revokes that payment immediately. A dispute you later win is not restored automatically. Grant it again from `/admin`

The same event id is stored and ignored the second time. Card statement text is set on the Stripe account (22 character limit). Use something like `PHOTO DAD SPORTS`. The site copy uses the full legal name.

Enable the Stripe Customer Portal. `/account` and `/tools` open it through `POST /api/stripe/portal` so members can update a card, read invoices, or cancel auto-renewal.

## Bunny Stream

Put the video GUID in a lesson's `videoId`. The page signs `sha256(token_security_key + video_id + expiration)` and renders the Bunny embed only for a free preview or a viewer with course access. Empty `videoId` shows a labeled placeholder instead of a player.

## Adding a lesson

Copy a file in `content/course/<module>/`. The filename is `03-my-lesson-slug.mdx`. Frontmatter:

```yaml
title: "A clear title"
summary: "One sentence."
position: 3
freePreview: false
duration: "10 min"
videoId: ""
toolLink: false
downloads:
  - title: "Checklist"
    file: my-file.md
    description: "What it is."
steps:
  - "Do this."
```

Put download files in `content/downloads/`. Names are lowercase letters, numbers, dots, and hyphens. The body is Markdown. The site does not run JSX from these files, so a stray brace will not break the build. Say **Placeholder lesson** at the top until the real copy is in. Module titles live in each `module.json`.

Module 1 is the real lesson text. Modules 2 to 4 are still placeholders. Only `prep-that-prevents-chaos/start-with-clean-data` is free, including its downloads and diagram. Everything else needs course access, unless the review preview is on (below). Notes marked `QUESTION FOR SEAN` stay in the MDX source as comments and are stripped before a page renders. Three GotPhoto screenshots were left out of the repo; those spots say "Screenshot coming soon." Marking a lesson complete is stored in `progress`.

## Review preview

A host with no Supabase project can open every lesson for reading:

```bash
PREVIEW_UNLOCK_LESSONS=1
```

That is the exact value. Anything else, including leaving it unset, keeps the paywall. If `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, or `SUPABASE_SERVICE_ROLE_KEY` is set, the flag is ignored. Login, checkout, the dashboard, and `/tool` stay gated. A banner on every page says accounts and checkout are off.

`GET /api/health` is unchanged, and the proxy does not redirect it, so a Render health check keeps working on the preview.

Hosts on `*.onrender.com` (and the preview flag) send `X-Robots-Tag: noindex, nofollow` and a robots.txt that disallows everything. A custom production domain stays crawlable.

## Photo Day Automation mount contract

The tool is built in this repo by another developer. The site does not iframe it and does not vendor a zip.

**Package.** `packages/photo-day-automation`. The site imports `@photo-dad/photo-day-automation`, which resolves to `src/index.tsx`.

**Export.**

```tsx
export function PhotoDayAutomation(props: { config: ToolConfig }): JSX.Element
```

`ToolConfig` is exported from that file. Fields:

| Field | Meaning |
| --- | --- |
| `brandName` | Photo Day Automation |
| `logoUrl` | Site mark, currently `/mark.svg` |
| `returnUrl` / `returnLabel` | Back to the dashboard, or home on the demo |
| `supportEmail` | From `SUPPORT_EMAIL` |
| `helpLinks` | Lesson links. The tool may show them. It must not put roster data in the URL. |
| `gate` | Always `"none"`. The site already checked access. Do not add login inside the package. |
| `demo` | `true` on `/demo`. Load bundled synthetic samples only. Do not accept a real roster. |
| `showSiteChrome` | `false`. The tool draws its own small header. The site still wraps the page. |

**Routes.**

- `/tools` is the member hub: entitlement status, renewal date, license key, and gated downloads. Login required. Lapsed course owners see **$100/yr Renew Tool Access**. Non-buyers see $297 pricing.
- `/tool` requires a login and an active tool entitlement (`ends_at` in the future, status not revoked). Course buyers whose tool year has ended see a renewal, not the tool. Visitors with no course see pricing.
- `/demo` is public and passes `demo: true`.
- Desktop license contract: `docs/DESKTOP_LICENSE_CLIENT.md`.
- `/api/entitlement` returns `{ course, tool, toolEndsAt }` for the logged-in user and nothing from a roster. The mounted tool should not call it.

**Privacy.** Roster and photo-export files are read in the browser and never sent to this server, to analytics, or to an error tracker. No `localStorage`, `sessionStorage`, or IndexedDB for that data. Tests scan the package source for `fetch(`, `XMLHttpRequest`, `sendBeacon`, `WebSocket`, and those storage APIs. Theme with the `--pda-*` variables in `packages/photo-day-automation/src/theme.css` and on the site `:root` (cream, terracotta, teal, mustard, brown; Fraunces and Nunito). Fonts on the site are self-hosted through `next/font`.

A client-side tool cannot be copy-protected. The gate only keeps the route off the public web.

## Access rules

| Situation | Course pages and downloads | `/tool` |
| --- | --- | --- |
| Logged out | Free lesson only | Login |
| No purchase | Free lesson only | Pricing |
| Course, tool in date | Yes | Yes |
| Course, tool lapsed | Yes | Renewal ($100/year) |
| Refund of the original purchase | Revoked | Revoked |
| Refund of a renewal only | Stays | That paid window removed |

Lapse is `ends_at` in the past. Rows stay `active` until a refund, dispute, or admin revoke. There is no cron that flips them to `expired`.

## Render

`render.yaml` defines one Node web service, health check `GET /api/health`, start command `npm start` (`next start --hostname 0.0.0.0`, port from `PORT`). Secrets are `sync: false` so the blueprint does not invent them. `autoDeploy` is false. Turn it on when you are ready to ship `main`. Do not attach a disk. The filesystem is ephemeral. Course files ship in the build. The download route checks access before it reads `content/downloads`.

## Decisions

Recorded 2026-12-08, plus the implementation choices that fill gaps in the spec:

- Year 1 is $297: $197 one-time course/setup plus $100 for the first year of tools. Year 2+ is a $100/year Stripe subscription. Course access stays lifetime if the tool subscription lapses.
- 14-day refund. A full refund and a dispute revoke that payment. A partial refund does not.
- Free preview is Module 1 Lesson 1, plus `/demo`.
- Seller copy is Photo Dad Sports Photography. The card descriptor is configured on that Stripe account because the legal name does not fit in 22 characters.
- Four modules, titles as specified. Lesson titles are a proposed outline in the markdown. Bodies are placeholders.
- Content lives in the repo, not in a second copy in Postgres, so a lesson is added by editing a file. Progress keys are slugs.
- Checkout requires an account. Guest checkout is not in this version.
- The tool is a React component in this repo, not a vendored static bundle. `/tool` is the same-origin gate from the spec (option A).
- Stripe Tax is not turned on.
- No analytics on the site or the tool.
- Game Day Capture and the roster-prep helper are out of scope.
- `cacheComponents` stays on (the Next.js 16 default). Authenticated routes may block on the session (`instant = false`).
