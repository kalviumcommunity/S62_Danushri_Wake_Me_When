// ── Demo mode ──────────────────────────────────────────────────────────────────
// Lets visitors try Wake Me When without a Google account. While demo mode is on,
// every API call is answered locally (see demoAdapter) with sample meetings that
// are generated relative to today, and filtered with the same rules as the backend.
// Nothing is sent to the server and no real calendar data is involved.

const FLAG = "wmw_demo";
const SETTINGS_KEY = "wmw_demo_settings";
const STATE_KEY = "wmw_demo_state";
export const DEMO_EMAIL = "demo@wakemewhen.app";

const store = {
  get(k) { try { return sessionStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { sessionStorage.setItem(k, v); } catch { /* ignore */ } },
  del(k) { try { sessionStorage.removeItem(k); } catch { /* ignore */ } },
};

export const isDemo = () => store.get(FLAG) === "1";

export function startDemo() {
  store.set(FLAG, "1");
  store.del(SETTINGS_KEY);
  store.del(STATE_KEY);
  window.location.href = "/home";
}

export function exitDemo(to = "/") {
  [FLAG, SETTINGS_KEY, STATE_KEY].forEach(store.del);
  window.location.href = to;
}

// ── Sample data ────────────────────────────────────────────────────────────────
const DEFAULT_SETTINGS = {
  workStart: 9, workEnd: 17, alertRange: 3,
  includeWeekends: true, onlyIfInToList: false,
  keywords: ["urgent", "attention", "important", "high importance", "critical"],
  emailEnabled: false, emailAddress: "",
  alertIntervals: [60, 30, 15],
};

const me = (status = "accepted") => ({ email: DEMO_EMAIL, responseStatus: status });
const people = (...names) => names.map(n => ({ email: `${n}@acme.example`, responseStatus: "accepted" }));

// [dayOffset, hour, minute, durationMin, summary, description, attendees, organizer]
const TEMPLATES = [
  [0,  8, 30, 30, "Urgent: Production incident review", "Postmortem for last night's outage", [me(), ...people("priya", "sam")], "priya"],
  [0, 10,  0, 15, "Daily standup", "", [me(), ...people("team")], "lead"],
  [0, 11,  0, 60, "Client demo — Acme Corp", "Walk the client through the new release", [me("needsAction"), ...people("raj", "acme-cto")], "raj"],
  [0, 11, 30, 30, "Design sync", "Optional: review new icons", people("maya", "leo"), "maya"],
  [0, 14,  0, 45, "Quarterly planning — attention required", "Please come with your team's estimates", [me(), ...people("ops")], "ops"],
  [0, 16,  0, 30, "Coffee chat", "", people("anna"), "anna"],
  [0, 19, 30, 45, "Investor call (US time zone)", "Important: funding update", [me(), ...people("ceo")], "ceo"],
  [1,  9, 30, 30, "Weekly team sync", "", people("team"), "lead"],
  [1, 12,  0, 60, "Lunch & learn: CSS tricks", "", people("guild"), "guild"],
  [1, 15,  0, 60, "Critical: security patch rollout", "Sign-off needed before release", [me(), ...people("sec")], "sec"],
  [1, 21,  0, 30, "Late sync with Singapore team", "", [me(), ...people("sg-team")], "sg-lead"],
];

function buildEvents() {
  const base = new Date();
  base.setHours(0, 0, 0, 0);
  return TEMPLATES.map(([day, h, m, dur, summary, description, attendees, org], i) => {
    const start = new Date(base);
    start.setDate(start.getDate() + day);
    start.setHours(h, m, 0, 0);
    const end = new Date(start.getTime() + dur * 60000);
    return {
      id: `demo-${i + 1}`,
      summary, description, attendees,
      organizer: { email: `${org}@acme.example` },
      start: { dateTime: start.toISOString() },
      end:   { dateTime: end.toISOString() },
    };
  });
}

// ── Same rules as the backend (Backend/index.js) ───────────────────────────────
function classify(event, keywords) {
  const text = `${event.summary || ""} ${event.description || ""}`.toLowerCase();
  const reasons = [];
  const allKeywords = [...new Set(["urgent", "attention", "important", "critical", ...keywords])];
  if (allKeywords.some(kw => text.includes(kw.toLowerCase()))) reasons.push("keyword");
  const isAttendee = (event.attendees || []).some(a => a.email === DEMO_EMAIL);
  if (isAttendee) reasons.push("attendee");
  const reason = reasons.includes("keyword") ? "keyword" : reasons[0] || "";
  return { important: reasons.length > 0, reason, reasons, isAttendee };
}

const isWeekend = dt => [0, 6].includes(new Date(dt).getDay());
function isAfterHours(dt, workStart, workEnd) {
  if (isWeekend(dt)) return true;
  const h = new Date(dt).getHours();
  return h < workStart || h >= workEnd;
}

// ── Demo state (settings + done/declined events), kept for this browser tab ────
const load = (k, fallback) => { try { return JSON.parse(store.get(k)) || fallback; } catch { return fallback; } };
const settings = () => ({ ...DEFAULT_SETTINGS, ...load(SETTINGS_KEY, {}) });
const state = () => load(STATE_KEY, { removed: [], name: "Demo User" });
const saveState = s => store.set(STATE_KEY, JSON.stringify(s));

function visibleEvents() {
  const { removed } = state();
  const s = settings();
  return buildEvents()
    .filter(e => !removed.includes(e.id))
    .filter(e => s.includeWeekends || !isWeekend(e.start.dateTime));
}

function importantEvents() {
  const s = settings();
  return visibleEvents()
    .map(e => {
      const c = classify(e, s.keywords || []);
      if (!c.important) return null;
      return {
        _id: e.id, eventId: e.id, email: DEMO_EMAIL,
        summary: e.summary, start: e.start, end: e.end, attendees: e.attendees,
        youAreAnAttendee: c.isAttendee,
        isAfterHours: isAfterHours(e.start.dateTime, s.workStart, s.workEnd),
        importanceReason: c.reason, importanceReasons: c.reasons,
        status: "Pending", response: "None",
      };
    })
    .filter(Boolean);
}

function overlaps() {
  const evs = visibleEvents();
  const out = [];
  for (let i = 0; i < evs.length; i++) {
    for (let j = i + 1; j < evs.length; j++) {
      const a = evs[i], b = evs[j];
      if (new Date(a.start.dateTime) < new Date(b.end.dateTime) && new Date(b.start.dateTime) < new Date(a.end.dateTime)) {
        const pick = e => ({ id: e.id, summary: e.summary, start: e.start.dateTime, end: e.end.dateTime });
        out.push({ a: pick(a), b: pick(b) });
      }
    }
  }
  return out;
}

// ── Fake backend ───────────────────────────────────────────────────────────────
function route(method, path, body) {
  const s = settings();
  if (method === "get" && path === "/api/user") {
    return {
      authenticated: true, calendarLinked: true, outlookLinked: false, outlookEmail: null, demo: true,
      user: { name: state().name, email: DEMO_EMAIL, avatar: null, authMethod: "demo", createdAt: new Date().toISOString() },
    };
  }
  if (method === "get" && path === "/api/all-events")         return { allEvents: visibleEvents() };
  if (method === "get" && path === "/api/important-events")   return importantEvents();
  if (method === "get" && path === "/api/after-hours-events") return importantEvents().filter(e => isAfterHours(e.start.dateTime, s.workStart, s.workEnd));
  if (method === "get" && path === "/api/overlap-events")     return { overlaps: overlaps() };
  if (method === "get" && path === "/api/user-settings")      return s;
  if (method === "post" && path === "/api/user-settings") {
    store.set(SETTINGS_KEY, JSON.stringify({ ...s, ...body }));
    return settings();
  }
  if (method === "get" && path === "/api/profile/stats") {
    const imp = importantEvents();
    return { totalImportant: imp.length, totalEvents: visibleEvents().length, afterHours: imp.filter(e => e.isAfterHours).length, memberSince: new Date().toISOString() };
  }
  if (method === "put" && path === "/api/profile") {
    const st = state(); st.name = body?.name || st.name; saveState(st); return { ok: true, name: st.name };
  }
  if (method === "put" && path === "/api/profile/photo") return { ok: true, photo: body?.photo };
  if (method === "delete" && path === "/api/profile") { exitDemo(); return { ok: true }; }
  if (path === "/api/logout") { exitDemo(); return { ok: true }; }
  if (path === "/api/resync") return { ok: true };
  if (path === "/api/test-email") return { ok: true, message: "Demo mode: no email was sent." };
  if (path.startsWith("/api/push/")) throw { status: 400, data: { error: "Notifications are not available in demo mode." } };
  if (path.startsWith("/api/accept-event/")) return { ok: true };

  // PUT /api/:id (mark done) and DELETE /api/:id (decline)
  const m = path.match(/^\/api\/(demo-\d+)$/);
  if (m && (method === "put" || method === "delete")) {
    const st = state();
    if (!st.removed.includes(m[1])) st.removed.push(m[1]);
    saveState(st);
    return { ok: true };
  }
  throw { status: 404, data: { error: "Not available in demo mode." } };
}

// axios adapter: answers requests locally instead of calling the backend.
export function demoAdapter(config) {
  return new Promise((resolve, reject) => {
    const method = (config.method || "get").toLowerCase();
    const path = (config.url || "").split("?")[0];
    let body = config.data;
    if (typeof body === "string") { try { body = JSON.parse(body); } catch { /* keep raw */ } }
    const respond = (status, data) => ({ data, status, statusText: String(status), headers: {}, config, request: {} });
    setTimeout(() => {
      try {
        resolve(respond(200, route(method, path, body)));
      } catch (e) {
        const res = respond(e?.status || 500, e?.data || { error: String(e?.message || e) });
        reject(Object.assign(new Error(res.data.error), { config, response: res, isAxiosError: true }));
      }
    }, 150);
  });
}
