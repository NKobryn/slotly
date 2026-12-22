# Slotly

[![CI](https://github.com/NKobryn/slotly/actions/workflows/ci.yml/badge.svg)](https://github.com/NKobryn/slotly/actions/workflows/ci.yml)

Online booking for independent professionals: barbers, therapists, tutors, nail artists.
A master publishes services and working hours, clients pick a free slot and book it.

> Status: work in progress. See [docs/ROADMAP.md](docs/ROADMAP.md).

## Tech stack

| Layer     | Tech                                                   |
| --------- | ------------------------------------------------------ |
| Frontend  | Next.js (App Router), React, TypeScript, Tailwind CSS  |
| Backend   | NestJS, TypeScript, REST                               |
| Database  | PostgreSQL, Prisma ORM                                 |
| Auth      | JWT, bcrypt, role-based access (client / master)       |
| Tooling   | npm workspaces, Docker Compose, GitHub Actions         |
| Email     | Resend HTTP API                                        |
| Testing   | Vitest, Supertest, Playwright                          |

## Project structure

```
slotly/
├── apps/
│   ├── api/        # NestJS REST API
│   └── web/        # Next.js frontend
├── docs/           # roadmap and architecture notes
└── docker-compose.yml
```

## Getting started

Requirements: Node.js 22+, Docker.

```bash
# 1. install dependencies
npm install

# 2. start PostgreSQL
cp .env.example .env
npm run db:up

# 3. apply database migrations and add demo data
npm run db:migrate --workspace=api
npm run db:seed

# 4. run the API and the web app (two terminals)
npm run dev:api
npm run dev:web
```

- Web app: http://localhost:3000
- API: http://localhost:4000/api

### Demo accounts

`npm run db:seed` adds 8 masters in Kyiv, Lviv, Odesa and Kharkiv with services and
weekly schedules. It can be run again at any time: it replaces only the demo accounts.

| Role   | Email                       | Password    |
| ------ | --------------------------- | ----------- |
| Client | `client@demo.slotly.test`   | `demo12345` |
| Master | `oleh@demo.slotly.test`     | `demo12345` |

Other masters: `iryna`, `anna`, `taras`, `kateryna`, `sofiia`, `dmytro`, `mariia`
(all `@demo.slotly.test`).

## API

All routes require a `Authorization: Bearer <token>` header unless marked as public.

| Method | Route                           | Access | Description                                          |
| ------ | ------------------------------- | ------ | ---------------------------------------------------- |
| GET    | `/api/health`                   | public | API and database status                              |
| POST   | `/api/auth/register`            | public | Sign up as a client or a master                      |
| POST   | `/api/auth/login`               | public | Sign in, returns an access token                     |
| POST   | `/api/auth/verify-email`        | public | Confirm the email with the token from the link       |
| POST   | `/api/auth/verify-email/resend` | user   | Send a new confirmation link (once a minute)         |
| POST   | `/api/auth/password/forgot`     | public | Email a reset link; same answer for any address      |
| POST   | `/api/auth/password/reset`      | public | Set a new password with the link, signs in           |
| GET    | `/api/auth/oauth/providers`     | public | Which of Google and Facebook are set up              |
| GET    | `/api/auth/oauth/:provider/authorize-url` | public | Consent screen address: `?redirectUri=&state=&codeChallenge=` |
| POST   | `/api/auth/oauth/:provider`     | public | Trade the provider's code for a Slotly token         |
| GET    | `/api/auth/me`                  | user   | Current user profile                                 |
| GET    | `/api/masters`                  | public | Catalog: search, filters and pages                   |
| POST   | `/api/masters/me`               | master | Create own master profile (one per account)          |
| GET    | `/api/masters/me`               | master | Own master profile                                   |
| PATCH  | `/api/masters/me`               | master | Update own profile, send `null` to clear a field     |
| GET    | `/api/masters/:slug`            | public | Public page: profile, active services, working hours |
| GET    | `/api/masters/:slug/services`   | public | Active services of a master                          |
| GET    | `/api/masters/me/services`      | master | All own services, hidden ones too                    |
| POST   | `/api/masters/me/services`      | master | Add a service                                        |
| PATCH  | `/api/masters/me/services/:id`  | master | Update a service, `isActive: true` brings it back    |
| DELETE | `/api/masters/me/services/:id`  | master | Hide a service (204)                                 |
| GET    | `/api/masters/me/working-hours` | master | Own weekly schedule and its time zone                |
| PUT    | `/api/masters/me/working-hours` | master | Replace the whole week, `[]` means no working days   |
| GET    | `/api/masters/:slug/slots`      | public | Free slots of a day: `?serviceId=&date=2026-12-21`   |
| POST   | `/api/bookings`                 | client | Book a free slot: `{ serviceId, startsAt }`          |
| GET    | `/api/bookings/me`              | user   | Own bookings (`?when=upcoming` or `past`)            |
| POST   | `/api/bookings/:id/cancel`      | user   | Cancel a confirmed booking before it starts          |
| POST   | `/api/bookings/:id/complete`    | master | Mark a finished booking as completed                 |
| POST   | `/api/reminders/run`            | cron   | Email due reminders, `Bearer <CRON_SECRET>`          |

### Master profiles

- The slug is generated from the display name with Ukrainian transliteration:
  "Олег Барбер" becomes `oleh-barber`, the next one `oleh-barber-2`.
  A master can also choose their own slug.
- Renaming a profile keeps the slug, so links that were already shared keep working.
- `timezone` is an IANA name (default `Europe/Kyiv`); working hours are stored in it.
- `userId` is never returned: the public page doesn't reveal which account owns it.

### Catalog search

`GET /api/masters?q=manicure&specialty=Nails&city=Lviv&page=1&limit=20`

```json
{
  "items": [
    {
      "slug": "iryna-nails",
      "displayName": "Iryna Nails",
      "specialty": "Nails",
      "city": "Lviv",
      "priceFrom": { "priceCents": 55000, "currency": "UAH" }
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 1,
  "totalPages": 1
}
```

- `q` looks in the name, the specialty and the names of active services; `specialty` and
  `city` match exactly. All filters ignore letter case; `%` and `_` are plain characters.
- Only masters with at least one active service are listed: an empty profile can't be booked.
- Sorted by name, with the id as a tie-breaker, so pages don't skip or repeat masters.
- `limit` is 1 to 50 (default 20). The count and the page are read in one transaction.

### Services

- Prices are stored in minor units (`priceCents`, e.g. `40000` = 400.00 UAH) to avoid floating point errors.
- Durations are multiples of 5 minutes (5 to 480), because free slots are built on a 5-minute grid.
- DELETE hides a service instead of removing it: past bookings still point to it.
- Another master's service returns 404, not 403, so service ids can't be probed.

### Working hours

```json
{
  "intervals": [
    { "dayOfWeek": 1, "startMinute": 540, "endMinute": 780 },
    { "dayOfWeek": 1, "startMinute": 840, "endMinute": 1080 }
  ]
}
```

- `dayOfWeek` is 0 (Sunday) to 6 (Saturday); times are minutes since midnight in the
  master's time zone (540 = 09:00), on a 5-minute grid, up to 1440 (midnight).
- Several intervals per day make breaks possible; overlapping ones are rejected with
  a 400 that points at the interval, touching ones (09:00-13:00, 13:00-18:00) are fine.
- PUT replaces the whole week in one transaction, so a half-saved schedule never exists.
- Existing bookings are kept when the schedule changes.

### Slots and bookings

- **Free slots** start every 15 minutes from the beginning of each working interval and
  must fit the whole service. Slots that overlap a confirmed booking, start in less than
  an hour or are more than 60 days ahead are not shown.
- **Time zones.** Working hours are local time of the master, bookings are UTC instants.
  The conversion is done with `Intl` and handles daylight saving days: the hour skipped
  in spring has no slots.
- **No double booking.** A Postgres exclusion constraint forbids two confirmed bookings
  of one master that overlap in time (`btree_gist`, `tstzrange(starts_at, ends_at, '[)')`).
  If two clients pick the same slot at once, one gets 201 and the other 409.
  Cancelled bookings don't count, so a cancelled slot can be booked again.
- **Statuses.** `CONFIRMED` → `CANCELLED` (by the client or the master, before the start)
  or `COMPLETED` (by the master, after the end). Changes apply only to a confirmed
  booking in one SQL statement, so two parallel changes can't both win.
- The same function computes slots for the calendar and checks a new booking,
  so the rules can't drift apart.

### Emails and reminders

- **Confirmation** goes to the client right after a booking; a **reminder** about a
  day before the visit. Times in both are in the master's time zone.
- **An email never breaks a booking.** It is sent after the booking is saved, and a
  failing mail provider is only logged: the client still gets 201.
- **Reminders are triggered from outside.** A GitHub Actions cron calls
  `POST /api/reminders/run` every hour with a shared secret. A timer inside the API
  would not fire while a free Render service sleeps; the request wakes it up.
- **Each reminder is sent once**, even if two runs overlap: a booking is claimed with
  one conditional `UPDATE ... WHERE reminder_sent_at IS NULL` before its email goes
  out. If sending fails, the claim is released and the next run retries.
- Visits booked less than a day ahead get no separate reminder: the confirmation
  just sent does that job.
- **Locally nothing is sent.** Without `RESEND_API_KEY` emails are written to the API
  log, with the address masked. User text is HTML-escaped in the email body.

### Email confirmation and social sign in

- **A confirmed email is needed to book.** Sign up sends a link with a 32-byte random
  token; only its SHA-256 hash is stored, it works once and for 24 hours. A new link
  can be requested once a minute.
- **The link opens a page with a button**, not an action: mail scanners open every link
  in an email, and a GET that changes data would confirm the address for them.
- **Google and Facebook** use the authorization code flow. The web app keeps a random
  `state` (against CSRF) and, for Google, a PKCE verifier in a short-lived httpOnly
  cookie; the API trades the code for the profile with the client secret, which never
  leaves the API. Codes are accepted only for the web app's own callback address.
- **One person, one account.** A provider account is linked to an existing user with
  the same email only when the provider has confirmed that email; otherwise anyone
  could take over an account by creating a Google profile with someone's address.
  Accounts made this way have no password and are already confirmed.
- The buttons appear only for providers whose keys are set.

### Forgot password

- **The form never says whether an email is registered**: the API answers 204 for any
  address and sends at most one letter a minute, so it can't be used to find out who
  uses Slotly or to flood someone's inbox.
- The link works once and for **1 hour** (shorter than the confirmation link: it lets
  someone take over the account). Like every token here, only its SHA-256 is stored.
  Of two requests with the same link, only the one that deletes it changes the password.
- Opening the letter proves the inbox is yours, so a reset also confirms the email.
  An account made with Google gets a password this way too.
- Known limit: sessions are stateless JWTs, so a session opened before the reset stays
  valid until it expires. Revoking them would need a check against the database on
  every request (for example a `passwordChangedAt` compared with the token's `iat`).

### Security notes

- Passwords are hashed with bcrypt (12 rounds); hashes never leave the API.
- Every route is protected by a global JWT guard; public routes opt out with `@Public()`.
- Role checks use `@Roles('MASTER')` and return 403, unauthenticated requests get 401.
- Login returns the same error for an unknown email and a wrong password, and takes
  about the same time in both cases, so emails can't be enumerated.
- Request bodies are validated with zod schemas; invalid input gets a 400 with field errors.

## Frontend

| Page               | What it does                                             |
| ------------------ | -------------------------------------------------------- |
| `/`                | Landing page with search and popular specialties         |
| `/masters`         | Catalog: search, specialty and city filters, pages       |
| `/masters/[slug]`  | Master page: profile, services with prices, schedule     |
| `/masters/[slug]/book` | Booking: pick a service, a day and a free time, confirm |
| `/bookings`        | My bookings: upcoming and past, cancel                   |
| `/dashboard`       | Master: schedule by day, week stats, mark visits done    |
| `/dashboard/services` | Master: add, edit, hide and bring back services       |
| `/dashboard/hours` | Master: weekly hours with breaks, copy Monday to weekdays |
| `/dashboard/profile` | Master: create or edit the public page                 |
| `/login`           | Sign in with email, Google or Facebook                   |
| `/register`        | Sign up as a client or a master                          |
| `/verify-email`    | Confirm the email from the link in the letter            |
| `/forgot-password` | Ask for a link to set a new password                     |
| `/reset-password`  | Set a new password from the link in the letter           |
| `/privacy`         | Privacy policy and how to delete your data               |

- **The token never reaches the browser's JavaScript.** Server Actions call the API and
  keep the JWT in an `httpOnly`, `SameSite=Lax` cookie that expires with the token.
  Pages read it on the server, so an XSS bug can't steal it (unlike `localStorage`).
- **Cache Components.** Static parts of each page are prerendered at build time;
  everything that depends on the cookie or the URL streams in inside `<Suspense>`.
- **Filters live in the URL** (`/masters?q=...&city=...&page=2`), so a search can be shared,
  bookmarked and opened with the back button. The form is a plain GET form and works
  without JavaScript.
- **Validation rules live in one place: the API.** Forms map its 400 answers to
  Ukrainian messages next to each field and keep what the user typed.
- **No open redirects.** `?next=` after sign in accepts only same-site paths.
- **The whole booking choice lives in the URL** (`?service=...&date=...&start=...`).
  A guest picks a time, signs in and comes back to the same slot; the page works
  without client-side state and with the back button.
- **The master's calendar, not the visitor's.** "Today", day names and times are
  shown in the master's time zone, the same one the API checks bookings against.
- **A slot taken a second ago.** If two people confirm the same time, the database
  refuses the second booking (409); the form re-renders the page, so the taken
  slot disappears and the visitor is asked to pick another one.
- **A guided start for masters.** A new master lands on creating their page, then
  services and hours; the schedule shows what is still missing before clients can book.
- **The week editor checks the API's rules while typing** (overlaps, 5-minute grid,
  start before end) and shows the mistake next to its day; the whole week is saved
  with one `PUT`.

## Tests

```bash
npm test                                # unit tests of the API and the web app
npm run test:e2e --workspace=api        # API e2e tests (needs the database running)
npm run test:e2e --workspace=web        # Playwright smoke tests in Chromium
```

The Playwright tests need the demo data (`npm run db:seed`) and, once, a browser:
`npx playwright install chromium` in `apps/web`. They reuse running dev servers or
start them.

**CI** (GitHub Actions) runs on every push and pull request:

| Job   | What it checks                                                        |
| ----- | --------------------------------------------------------------------- |
| API   | lint, unit tests, e2e tests against PostgreSQL in a service container, build |
| Web   | lint, type check, unit tests, production build                        |
| Smoke | production builds of both apps, demo data, Playwright in Chromium     |
