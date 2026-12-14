# Wake Me When — High-Level Design (HLD)

## 1. Purpose

This document describes the overall architecture of Wake Me When: the main components, how they talk to each other, and where they run. For module- and schema-level detail see [LLD.md](LLD.md); for requirements see [PRD.md](PRD.md).

## 2. Architecture

```
                 ┌─────────────────────────────┐
                 │        User's browser        │
                 │  React SPA (Vite, Tailwind)  │
                 │  Service worker (sw.js)      │
                 └──────┬───────────────▲───────┘
         HTTPS + cookie │               │ Web Push
                        ▼               │
┌───────────────────────────────────────┴───────────┐
│            Backend: Node.js + Express              │
│  ┌──────────┐ ┌──────────────┐ ┌───────────────┐   │
│  │ Auth     │ │ Events +     │ │ Settings /    │   │
│  │ (Passport│ │ classifier   │ │ profile /push │   │
│  │ sessions)│ │              │ │               │   │
│  └──────────┘ └──────────────┘ └───────────────┘   │
│  ┌──────────────────────────────────────────────┐  │
│  │ Alert scheduler (node-cron, every 5 min)     │  │
│  └──────────────────────────────────────────────┘  │
└──────┬──────────────┬──────────────┬───────────────┘
       │              │              │
       ▼              ▼              ▼
┌────────────┐ ┌──────────────┐ ┌───────────────────┐
│ MongoDB    │ │ Google OAuth │ │ Gmail SMTP        │
│ (Atlas)    │ │ + Calendar   │ │ (Nodemailer)      │
│            │ │ API          │ │                   │
│            │ ├──────────────┤ │ Web Push service  │
│            │ │ Microsoft    │ │ (VAPID)           │
│            │ │ Graph (opt.) │ │                   │
└────────────┘ └──────────────┘ └───────────────────┘
```

## 3. Components

| Component | Technology | Responsibility |
|-----------|------------|----------------|
| Frontend SPA | React 18, Vite, React Router, Tailwind | Landing, auth pages, dashboard, important / after-hours views, settings, profile, demo mode |
| Service worker | `public/sw.js` | Receives push messages and shows persistent notifications |
| API server | Node.js, Express | REST API under `/api`, auth, calendar sync, classification |
| Auth | Passport (Google OAuth 2.0), bcrypt, express-session + connect-mongo | Google and email/password login, session cookies |
| Classifier | Plain JS functions in the backend | Rule-based importance and after-hours flags |
| Alert scheduler | node-cron | Every 5 min: find meetings entering an alert window and send email / push |
| Database | MongoDB + Mongoose | Users, settings, important events, alert logs, push subscriptions, sessions |
| Calendar sources | Google Calendar API v3; Microsoft Graph (optional) | Source of meeting data |
| Notifications | Nodemailer (Gmail), web-push (VAPID) | Delivery of alerts |

## 4. Key flows

### 4.1 Sign-in and calendar connection

1. User signs in with Google (`/api/auth`) or email/password (`/api/auth/login`).
2. Google flow: Passport handles the OAuth handshake; access + refresh tokens are saved on the `User` document; a session cookie is set.
3. Email users connect a calendar later through `/api/auth/link-calendar`, which runs the same Google OAuth and attaches tokens to the existing user.
4. Optional: Outlook via `/api/auth/outlook` (Microsoft identity platform).

### 4.2 Loading the dashboard (sync + classify)

1. Frontend calls `GET /api/all-events`.
2. Backend loads the user's settings, gets a valid access token (refreshing if needed), and fetches today + tomorrow from Google Calendar.
3. Each event is classified; important ones are upserted into `ImportantEvent`, others removed. Events no longer in the calendar are deleted.
4. Outlook events are merged in (de-duplicated by title + start minute) and the combined list is returned.
5. The important, after-hours and overlap views read from `/api/important-events`, `/api/after-hours-events` and `/api/overlap-events`.

### 4.3 Alerts

1. node-cron fires every 5 minutes.
2. For each user with email alerts on, and each user with push subscriptions, pending important events are checked against each interval (60 / 30 / 15 min by default).
3. Before sending, an `AlertLog` row is inserted; its unique index (user, event, interval) makes the send happen at most once.
4. Email goes through Gmail SMTP; push goes to every registered browser. Dead subscriptions (410) are removed.

### 4.4 Demo mode

The frontend switches to a local adapter (`src/lib/demo.js`) that answers every API call from generated sample data in sessionStorage. No backend calls are made.

## 5. Deployment

| Part | Host | Notes |
|------|------|-------|
| Frontend | Netlify | `npm run build` → `dist`; SPA redirect `/* → /index.html` (`netlify.toml`, `public/_redirects`) |
| Backend | Render web service | `npm start`; env vars set in the Render dashboard (`render.yaml`) |
| Database | MongoDB Atlas | Connection string in `MONGODB_URI` |

Environment variables (backend): `MONGODB_URI`, `SESSION_SECRET`, `FRONTEND_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL`, `AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET`, `OUTLOOK_REDIRECT_URI`, `EMAIL_USER`, `EMAIL_PASS`, `ADMIN_EMAIL`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`.

## 6. Cross-cutting concerns

| Concern | Approach |
|---------|----------|
| Security | Secrets in env vars only; bcrypt password hashing; OAuth tokens never sent to the browser; CORS limited to the frontend origin; debug routes gated off in production |
| Session persistence | Sessions stored in MongoDB (`sessions` collection) so logins survive Render restarts |
| Idempotency | Unique indexes on `AlertLog` and `PushSubscription` prevent duplicate sends / rows |
| Observability | `/api/health` reports server and MongoDB state; console logging for sync and alerts |
| Data minimisation | Only a 2-day window is read; only important meetings are stored |

## 7. Limitations and future work

- Single backend process: the cron job runs in the web server, so alerts pause if Render sleeps the service.
- Window is fixed at today + tomorrow.
- Times use the server's time zone for working-hours checks; per-user time zones would improve accuracy.
- Possible additions: Slack / SMS alerts, per-meeting snooze, a job queue for alerts.
