# Wake Me When — Product Requirements Document (PRD)

## 1. Overview

**Wake Me When** connects to a user's calendar, picks out the meetings that actually need their attention, and alerts them before those meetings start. Everything else stays quiet.

## 2. Problem

Professionals get far more meeting invites than they can attend. Most are informational or optional. The result:

- Time lost in meetings that didn't need the person
- Constant notifications that break focus (alert fatigue)
- Important meetings missed because they were buried among routine ones
- Meetings outside working hours eating into personal time without warning

## 3. Goals

| # | Goal | Measure of success |
|---|------|--------------------|
| G1 | Surface only important meetings | User sees a short "Important" list instead of the full calendar |
| G2 | Alert reliably before important meetings | Alerts sent at the configured intervals (default 60 / 30 / 15 min), never twice for the same interval |
| G3 | Protect after-hours time | Meetings outside working hours or on weekends are clearly flagged |
| G4 | Low setup effort | User can sign in, connect a calendar and see results in under 2 minutes |
| G5 | Try before signing up | Demo mode works without any account |

### Non-goals

- Creating, rescheduling or editing meetings for the user
- Replacing the calendar app
- ML-based importance prediction (flagging is rule-based; see §5.2)

## 4. Target users

- **Busy professional** with a packed Google / Outlook calendar who wants to know which meetings matter.
- **Remote worker across time zones** who needs to know when a meeting falls outside working hours.
- **Visitor / evaluator** who wants to see the product before granting calendar access (demo mode).

## 5. Functional requirements

### 5.1 Accounts and calendar connection

| ID | Requirement |
|----|-------------|
| F1 | Sign up and log in with email + password (passwords hashed with bcrypt). |
| F2 | Sign in with Google (OAuth 2.0), which also grants read access to Google Calendar. |
| F3 | Email users can link a Google Calendar later from the "Connect calendar" page. |
| F4 | Users can optionally link an Outlook / Microsoft 365 calendar and disconnect it. |
| F5 | Sessions persist across server restarts (stored in MongoDB). |
| F6 | Users can log out and delete their account. |

### 5.2 Meeting classification (rule-based)

A meeting is **important** if any of these is true:

| Rule | Reason label |
|------|--------------|
| Subject or description contains a keyword (defaults: urgent, attention, important, critical, plus user keywords) | `keyword` |
| User is listed as an attendee | `attendee` |
| Meeting is marked high importance | `highImportance` |
| User is the organizer / creator | `organizer` |

Additional flags:

| ID | Requirement |
|----|-------------|
| F7 | Every reason that matched is stored; one primary reason is shown (priority: keyword → attendee → highImportance → organizer). |
| F8 | A meeting is **after-hours** if it starts before `workStart`, at or after `workEnd`, or on a weekend. |
| F9 | Weekend meetings are skipped entirely unless "include weekends" is on. |
| F10 | Overlapping meetings (today and tomorrow) are detected and shown in a banner. |
| F11 | Users can re-run classification on demand (Resync) after changing settings. |

### 5.3 Views

| ID | Requirement |
|----|-------------|
| F12 | **Dashboard**: summary cards, timeline strip of today/tomorrow, all meetings. |
| F13 | **Important** page: flagged meetings with reason badges; mark done / decline. |
| F14 | **After-hours** page: important meetings outside working hours. |
| F15 | **Settings**: working hours, weekends, "only if I'm in the To list", keywords, alert intervals, email alerts. |
| F16 | **Profile**: name, photo upload, stats, delete account. |

### 5.4 Alerts

| ID | Requirement |
|----|-------------|
| F17 | Email alerts for pending important meetings at each configured interval (default 60/30/15 min). |
| F18 | Browser push notifications (Web Push / VAPID) that stay on screen until dismissed. |
| F19 | Each alert is sent at most once per user + meeting + interval. |
| F20 | Users can send a test email and a test push. |

### 5.5 Demo mode

| ID | Requirement |
|----|-------------|
| F21 | "Try the demo" from the landing page opens the app with sample meetings generated relative to today. |
| F22 | Demo uses the same classification rules as the backend and sends nothing to the server. |
| F23 | Demo state lives in sessionStorage and is cleared on exit. |

## 6. Non-functional requirements

| Area | Requirement |
|------|-------------|
| Security | Secrets only in environment variables; never committed. Passwords hashed (bcrypt, cost 12). OAuth tokens stored server-side only. Debug routes disabled in production. |
| Privacy | Only today's and tomorrow's events are read. Only important meetings are stored. Privacy policy and terms published. |
| Reliability | Alert scheduler runs every 5 minutes; duplicate sends prevented by a unique DB index. Expired push subscriptions (HTTP 410) are removed. |
| Performance | Dashboard loads within ~2 s on a normal connection (one Calendar API call per refresh). |
| Availability | Backend on Render, frontend on Netlify; `/api/health` reports DB state. |
| Usability | Responsive layout; clear error messages when the calendar isn't connected or permission was not granted. |

## 7. Release scope

| Version | Scope |
|---------|-------|
| MVP (done) | Google sign-in, classification, Important / After-hours views, email alerts |
| v1.1 (done) | Email+password auth, settings, push notifications, overlap detection, Outlook, profile |
| v1.2 (current) | Persistent sessions, health check, demo mode |
| Future | Multi-day range, per-meeting snooze, Slack alerts, mobile app |

## 8. Risks

| Risk | Mitigation |
|------|------------|
| Google OAuth verification limits who can sign in | Demo mode for evaluators; email signup + later calendar linking |
| Render free tier sleeps, delaying cron alerts | Sessions in MongoDB; consider an uptime pinger or paid tier |
| Keyword rules miss or over-flag meetings | User-editable keywords; reasons shown so users understand why |
