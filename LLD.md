# Wake Me When — Low-Level Design (LLD)

Module-level design: code layout, data models, API contracts and core algorithms. See [HLD.md](HLD.md) for the architecture.

## 1. Code layout

```
Backend/
  index.js                 Express app: middleware, auth, routes, classifier, cron
  models/
    User.js                identity, auth method, Google + Outlook tokens, photo
    UserSettings.js        working hours, filters, keywords, alert settings
    ImportantEvent.js      flagged meetings per user
    AlertLog.js            one row per alert sent (dedupe)
    PushSubscription.js    browser push endpoints
Frontend/
  src/App.jsx              routes
  src/Landing.jsx, Dashboard.jsx, Config.jsx
  src/pages/               Login, Signup, ConnectCalendar, ImportantPage,
                           AfterHoursPage, Profile
  src/components/          Layout, SummaryCards, TimelineStrip, EventRow, OverlapBanner
  src/lib/api.js           fetch wrapper (credentials: include; demo adapter switch)
  src/lib/useAppData.js    loads events/settings for pages
  src/lib/usePushNotifications.js  service worker registration + subscribe
  src/lib/demo.js          demo-mode adapter and sample data
  public/sw.js             push + notificationclick handlers
```

## 2. Data models (MongoDB / Mongoose)

### 2.1 User

| Field | Type | Notes |
|-------|------|-------|
| name | String, required | trimmed |
| email | String, required, unique | lowercased |
| password | String \| null | bcrypt hash (cost 12) via `pre("save")`; null for Google-only accounts |
| authMethod | `"google"` \| `"email"` | |
| googleId, accessToken, refreshToken, tokenIssuedAt, calendarLinked | | Google Calendar credentials |
| outlookAccessToken, outlookRefreshToken, outlookTokenIssuedAt, outlookEmail, outlookLinked | | Microsoft Graph credentials |
| photo, customPhoto | String | customPhoto overrides Google photo |
| createdAt | Date | |

Method: `checkPassword(plain) → Promise<boolean>`.

### 2.2 UserSetting

| Field | Type | Default |
|-------|------|---------|
| email | String, unique | — |
| workStart / workEnd | Number (hour 0–23) | 9 / 17 |
| includeWeekends | Boolean | false |
| onlyIfInToList | Boolean | false |
| alertRange | Number 1–8 | 3 |
| keywords | [String] | urgent, attention, important, high importance, critical |
| emailEnabled / emailAddress | Boolean / String | false / "" |
| alertIntervals | [Number] minutes | [60, 30, 15] |

### 2.3 ImportantEvent

| Field | Type | Notes |
|-------|------|-------|
| email | String | owner |
| eventId | String | calendar event id |
| summary | String | |
| start.dateTime / end.dateTime | String (ISO) | |
| youAreAnAttendee | Boolean | |
| isAfterHours | Boolean | |
| importanceReason | String | primary reason |
| importanceReasons | [String] | all matched reasons |
| status | String | `Pending` \| `Completed` \| `Declined` |
| response | String | default `None` |

Upsert key: `{ email, eventId }`. `status` / `response` are only set on insert, so user actions survive resyncs.

### 2.4 AlertLog

`{ email, eventId, interval, sentAt }` with **unique index** `{ email, eventId, interval }`. Push alerts use `eventId = "push-" + eventId` so email and push are tracked separately.

### 2.5 PushSubscription

`{ email, subscription: { endpoint, keys: { p256dh, auth } }, createdAt }` with unique index `{ email, subscription.endpoint }`.

### 2.6 sessions

Managed by `connect-mongo`; stores the Passport user (Google) or `emailUser` (`{ id, email, name }`).

### Relationships

```
User (email) 1 ── 1 UserSetting
User (email) 1 ── * ImportantEvent 1 ── * AlertLog
User (email) 1 ── * PushSubscription
```

## 3. API

All routes are under `/api`. Protected routes use the `ensureAuth` middleware (`req.user` or `req.session.emailUser` must exist); the session cookie is sent with `credentials: "include"`.

### 3.1 Auth

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/auth` | – | Start Google OAuth (profile, email, calendar scopes, offline access) |
| GET | `/auth/callback` | – | Google callback; saves tokens, redirects to frontend |
| POST | `/auth/register` | – | `{ name, email, password }` → creates user, starts session |
| POST | `/auth/login` | – | `{ email, password }` → starts session |
| GET | `/auth/verify-token` | – | Checks current session |
| GET | `/auth/link-calendar` (+ `/callback`) | session | Attach Google Calendar to an email account |
| GET | `/auth/outlook` (+ `/callback`) | session | Link Outlook |
| POST | `/auth/outlook/disconnect` | ✓ | Clear Outlook tokens |
| GET | `/logout` | – | End session, redirect to frontend |
| GET | `/user` | – | Current user or 401 |

### 3.2 Events

| Method | Path | Description |
|--------|------|-------------|
| GET | `/all-events` | Fetch today + tomorrow, classify, persist important ones, return `{ allEvents }` |
| GET | `/important-events` | Stored important events for the user |
| GET | `/after-hours-events` | Important events with `isAfterHours` |
| GET | `/overlap-events` | `{ overlaps: [{ a, b }] }` |
| POST | `/resync` | Re-classify; keeps `Completed`/`Declined` rows |
| PUT | `/:id` | Update an important event (e.g. status) |
| DELETE | `/:id` | Remove an important event |
| POST | `/accept-event/:eventId` | Acknowledge event in Google Calendar |

### 3.3 Settings, profile, push, misc

| Method | Path | Description |
|--------|------|-------------|
| GET / POST | `/user-settings` | Read / save `UserSetting` |
| GET | `/profile/stats` | Counts for the profile page |
| PUT | `/profile/photo` | Upload custom photo (data URL) |
| PUT | `/profile` | Update name |
| DELETE | `/profile` | Delete user and their data, destroy session |
| GET | `/push/vapid-public-key` | Public VAPID key |
| POST | `/push/subscribe` / `/push/unsubscribe` | Save / remove a subscription |
| POST | `/push/test`, `/test-email` | Send a test alert |
| GET | `/health` | `{ status, db, ... }` |
| GET | `/debug/*` | Diagnostics; disabled unless debug is enabled |

Errors: `401 { reauth: true }` when the session or Google token expired; `403 { calendarNotLinked: true }` when no calendar is connected; `503` when the Calendar API is disabled for the app.

## 4. Core algorithms

### 4.1 classifyImportance(event, userEmail, keywords)

```
reasons = []
if event.importance == "high"                         → add "highImportance"
kw = unique(["urgent","attention","important","critical"] + keywords)
if any kw in lower(summary) or lower(description)     → add "keyword"
if organizer.email or creator.email == user           → add "organizer"
else if user in attendees                             → add "attendee"
if reasons empty → { important: false }
primary = first of [keyword, attendee, highImportance, organizer] present
return { important: true, reason: primary, reasons, isAttendee }
```

### 4.2 isAfterHours(dateTime, workStart, workEnd)

Returns true if the day is Saturday/Sunday, or `hour < workStart`, or `hour >= workEnd`.

### 4.3 Sync (`/all-events`, `/resync`)

1. Window: local midnight today → midnight +2 days; `singleEvents=true`, ordered by start.
2. Delete stored events whose ids are no longer returned (resync keeps Completed/Declined).
3. Skip all-day events (no `start.dateTime`) and, unless enabled, weekend events.
4. Important → upsert with `$set` fields + `$setOnInsert { status: "Pending", response: "None" }`; not important → delete.

### 4.4 Token handling

- Google: `getAccessTokenForRequest` returns the stored token, refreshing with the refresh token when expired; throws `CALENDAR_NOT_LINKED` if absent.
- Outlook: token reused for 55 minutes, then refreshed via the Microsoft token endpoint; new refresh token saved when returned.

### 4.5 Overlap detection

O(n²) pairwise check over timed events in the window; events overlap if `aStart < bEnd && bStart < aEnd`, with a 1-minute tolerance added to each end.

### 4.6 Alert scheduler (cron `*/5 * * * *`)

```
for settings in UserSetting where emailEnabled and emailAddress != "":
  for ev in ImportantEvent(email, status="Pending"):
    for m in settings.alertIntervals (default [60,30,15]):
      if inAlertWindow(ev.start, m, now):
        try: AlertLog.create(email, ev.eventId, m)   # unique → throws if sent
             sendAlertEmail(...)
        catch: skip
if VAPID configured:
  group PushSubscription by email
  same loop with intervals [60,30,15] and eventId "push-<id>"
  webpush.sendNotification to every subscription; delete on 410
```

Writing the log row before sending gives at-most-once delivery.

## 5. Frontend design

| Concern | Implementation |
|---------|----------------|
| Routing | React Router: `/`, `/login`, `/signup`, `/connect-calendar`, `/home`, `/important`, `/afterhours`, `/config`, `/profile` |
| Data loading | `useAppData` calls the API, handles `reauth` / `calendarNotLinked` by redirecting |
| API layer | `lib/api.js` wraps `fetch` with base URL and credentials; routes to the demo adapter when `isDemo()` |
| Push | `usePushNotifications` registers `sw.js`, fetches the VAPID key, subscribes and posts to `/push/subscribe` |
| Demo | `lib/demo.js` generates meetings relative to today, applies the same rules, keeps settings/state in sessionStorage (`wmw_demo*` keys) |

## 6. Error handling and security

- All route handlers are wrapped in try/catch and return JSON errors; Google API errors are mapped to 401 / 403 / 503 with user-facing messages.
- Passwords never returned; tokens never leave the server.
- Email inputs lowercased before lookup; unique indexes enforce one account per email.
- `.env` is git-ignored; production secrets live in Render.
