// CleanTrack: pages and interactions.
// The data comes from data-supabase.js, or data-demo.js while there are no keys.

/* ---------- Dates, always in Philippine time ---------- */

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const Dates = {
  // Today as "2026-01-31", and the minutes since midnight
  today: () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date()),
  minutes() {
    const [h, m] = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Manila", hour: "2-digit", minute: "2-digit" })
      .format(new Date()).split(":").map(Number);
    return h * 60 + m;
  },
  add(date, days) {
    const d = new Date(date + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  },
  weekday: (date) => new Date(date + "T12:00:00Z").getUTCDay(),
  long: (date) => new Intl.DateTimeFormat("en-PH", { month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(date + "T12:00:00Z")),
  stamp: (iso) => new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" }).format(new Date(iso)),
  time(value) { // "06:00:00" becomes "6:00 AM"
    const [h, m] = value.split(":").map(Number);
    return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
  },
  toMinutes: (value) => { const [h, m] = value.split(":").map(Number); return h * 60 + m; },
};

/* ---------- Small helpers ---------- */

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

// html`...` escapes every value, so text typed by users can never run as code.
// Pieces already made with html`...` are kept as they are.
class Safe { constructor(text) { this.text = text; } toString() { return this.text; } }
const escapeHtml = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const piece = (v) => v instanceof Safe ? v.text : Array.isArray(v) ? v.map(piece).join("") : v === null || v === undefined || v === false ? "" : escapeHtml(v);
const html = (parts, ...values) => new Safe(parts.reduce((out, part, i) => out + piece(values[i - 1]) + part));
const show = (element, content) => { element.innerHTML = piece(content); };

const memory = { // remembers small choices in this browser
  get(key) { try { return localStorage.getItem("cleantrack-" + key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem("cleantrack-" + key, value); } catch { /* not important */ } },
};

let toastTimer;
function toast(message) {
  const el = $("#toast");
  el.textContent = message;
  el.classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("on"), 4500);
}

// Runs a save action: blocks double taps and shows the problem next to the button.
async function submit(form, action) {
  const button = $("button[type=submit], button:not([type])", form);
  const problem = $(".form-error", form);
  if (button.disabled) return;
  button.disabled = true;
  if (problem) problem.textContent = "";
  try { await action(); }
  catch (error) { if (problem) problem.textContent = error.message; else toast(error.message); }
  finally { button.disabled = false; }
}

const dialog = $("#dialog");
function openDialog(title, body) {
  show(dialog, html`<div class="dialog-head"><h2 id="dialog-title">${title}</h2>
    <button type="button" class="icon-btn" data-close aria-label="Close">${icon("close")}</button></div>${body}`);
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
dialog.addEventListener("click", (e) => { if (e.target === dialog || e.target.closest("[data-close]")) dialog.close(); });

function confirmAction(title, text, label, action) {
  openDialog(title, html`<form id="confirm"><p>${text}</p><p class="form-error" role="alert"></p>
    <div class="row"><button class="btn danger">${label}</button><button type="button" class="btn plain" data-close>Cancel</button></div></form>`);
  $("#confirm").onsubmit = (e) => { e.preventDefault(); submit(e.target, async () => { await action(); dialog.close(); }); };
}

const ICONS = {
  dashboard: "M4 11 12 4l8 7v9h-5v-6H9v6H4z", schedule: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  report: "M12 5v14M5 12h14", track: "M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.800 7 11 7 11zM12 12.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z",
  guide: "M12 6c-2-1.500-5-2-8-2v14c3 0 6 .500 8 2 2-1.500 5-2 8-2V4c-3 0-6 .500-8 2zM12 6v14",
  bell: "M6 16V11a6 6 0 1 1 12 0v5l2 2H4zM10 21h4", user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 4-6 8-6s8 2 8 6", close: "M6 6l12 12M18 6 6 18",
};
const icon = (name) => new Safe(`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`);

const STATUS_CLASS = { "Pending": "pending", "In Progress": "progress", "Resolved": "resolved", "On the way": "progress", "Collected": "resolved", "Not collected": "missed" };
const badge = (status) => html`<span class="badge ${STATUS_CLASS[status]}">${status}</span>`;
const listWords = (words) => words.length < 2 ? words.join("") : words.slice(0, -1).join(", ") + " and " + words[words.length - 1].toLowerCase();
const sentence = (words) => listWords(words.map((w, i) => (i ? w.toLowerCase() : w)));
const option = (value, label, selected) => html`<option value="${value}" ${new Safe(selected ? "selected" : "")}>${label}</option>`;

/* ---------- Start-up ---------- */

const config = window.CLEANTRACK_CONFIG || {};
const place = [config.barangay, config.town].filter(Boolean).join(", ");
let api;
let areas = [];

const areaName = (id) => (areas.find((a) => a.id === id) || {}).name || "No area";
const user = () => api.user();
const isRole = (role) => Boolean(user() && user().role === role);

// The area people last looked at, else the one on their profile, else the first
function currentArea() {
  const saved = Number(memory.get("area"));
  if (areas.some((a) => a.id === saved)) return saved;
  if (user() && user().area_id) return user().area_id;
  return areas.length ? areas[0].id : null;
}
const areaOptions = (selected) => areas.map((a) => option(a.id, a.name, a.id === selected));

function secretKeyFound(key) {
  if (/^sb_secret_/.test(key)) return true;
  try { return JSON.parse(atob(key.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).role === "service_role"; } catch { return false; }
}

async function start() {
  $("#foot-place").textContent = place;
  const url = (config.supabaseUrl || "").trim(), key = (config.supabaseKey || "").trim();
  if (secretKeyFound(key)) {
    return fail("Remove the secret key", "config.js has a secret key in it. Anyone who has it can read and change your whole database. Replace it with the publishable key, then delete the secret key in Supabase under Settings, API Keys.");
  }
  if (Boolean(url) !== Boolean(key)) {
    return fail("One setting is missing", "Fill in both supabaseUrl and supabaseKey in config.js, or leave both empty to run the demo.");
  }
  try {
    api = url ? createSupabaseApi(config) : createDemoApi();
    await api.init();
  } catch (error) { return fail("CleanTrack could not start", error.message); }
  if (api.demo) drawDemoBar();
  addEventListener("hashchange", route);
  await route();
  // Check for new notifications every minute while the page is open
  setInterval(() => { if (!document.hidden) drawHeader(); }, 60000);
}

function fail(title, message) {
  show($("#main"), html`<section class="wrap page narrow"><h1>${title}</h1><p>${message}</p></section>`);
}

function drawDemoBar() {
  const bar = $("#demo-bar");
  bar.hidden = false;
  const role = user() ? user().role : "";
  show(bar, html`<div class="wrap demo-row"><span>Demo<i> with sample data</i></span>
    <label>View as <select id="demo-role">${[["", "Visitor"], ["resident", "Resident"], ["collector", "Collector"], ["official", "Official"]].map(([v, l]) => option(v, l, v === role))}</select></label>
    <button type="button" id="demo-reset">Reset</button></div>`);
  $("#demo-role").onchange = (e) => {
    api.signInAs(e.target.value);
    const home = { collector: "routes", official: "officials" }[e.target.value] || "dashboard";
    go(home);
  };
  $("#demo-reset").onclick = () => { api.reset(); drawDemoBar(); go("dashboard"); toast("Demo reset"); };
}

/* ---------- Navigation ---------- */

const PAGES = {
  dashboard: { title: "Dashboard", draw: drawDashboard, nav: "Dashboard", short: "Dashboard" },
  schedule: { title: "Schedule", draw: drawSchedule, nav: "Schedule", short: "Schedule" },
  report: { title: "Report Waste", draw: drawReport, nav: "Report Waste", short: "Report" },
  track: { title: "Track Report", draw: drawTrack, nav: "Track Report", short: "Track" },
  guide: { title: "Segregation Guide", draw: drawGuide, nav: "Segregation Guide", short: "Guide" },
  account: { title: "Account", draw: drawAccount },
  notifications: { title: "Notifications", draw: drawNotifications },
  officials: { title: "Officials", draw: drawOfficials, role: "official" },
  routes: { title: "My routes", draw: drawRoutes, role: "collector" },
};
let afterSignIn = null;  // the page to return to after signing in
let trackCode = "";      // a report code to open on the Track page
let openReportCode = ""; // a report code to open on the Officials page
let drawing = 0;

const pageName = () => { const name = location.hash.slice(1); return PAGES[name] ? name : "dashboard"; };
function go(name) { if (pageName() === name && location.hash) route(); else location.hash = name; }

async function route() {
  const ticket = ++drawing;
  if (dialog.open) dialog.close();
  let name = pageName();
  const page = PAGES[name];
  const main = $("#main");
  document.title = `${page.title} | CleanTrack`;
  if (page.role && !isRole(page.role)) {
    drawHeader();
    show(main, html`<section class="wrap page narrow"><h1>${page.title}</h1>
      <p>This page is for ${page.role === "official" ? "barangay officials" : "garbage collectors"}. Sign in with an account that has access.</p>
      <a class="btn" href="#account">${user() ? "Go to my account" : "Sign in"}</a></section>`);
    return;
  }
  // Draw off screen first so a slow connection never leaves a half page
  const view = document.createElement("div");
  view.className = "view";
  try {
    areas = await api.areas();
    areas.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    await page.draw(view);
  } catch (error) {
    show(view, html`<section class="wrap page narrow"><h1>${page.title}</h1><p>${error.message}</p><button type="button" class="btn" data-retry>Try again</button></section>`);
    $("[data-retry]", view).onclick = route;
  }
  if (ticket !== drawing) return; // another page was opened meanwhile
  main.replaceChildren(view);
  scrollTo(0, 0);
  await drawHeader();
}

async function drawHeader() {
  const current = pageName();
  const link = (name, label, short) => html`<a href="#${name}" ${new Safe(current === name ? 'aria-current="page"' : "")}>${icon(name)}<span class="long">${label}</span><span class="short">${short}</span></a>`;
  show($("#nav"), Object.entries(PAGES).filter(([, p]) => p.nav).map(([name, p]) => link(name, p.nav, p.short)));
  const me = user();
  let unread = 0;
  if (me) { try { unread = (await api.notifications()).filter((n) => !n.read).length; } catch { /* the page shows its own errors */ } }
  const now = user(); // may have changed while waiting
  show($("#actions"), html`
    ${isRole("official") && html`<a class="btn small" href="#officials">Officials</a>`}
    ${isRole("collector") && html`<a class="btn small" href="#routes">Routes</a>`}
    ${now && html`<a class="icon-btn" href="#notifications" aria-label="${unread ? `Notifications, ${unread} unread` : "Notifications"}">${icon("bell")}${unread > 0 && html`<b class="count">${unread > 9 ? "9+" : unread}</b>`}</a>`}
    ${now ? html`<a class="icon-btn" href="#account" aria-label="Account of ${now.full_name || "user"}">${icon("user")}</a>` : html`<a class="btn small" href="#account">Sign in</a>`}`);
  if (api.demo) $("#demo-role").value = now ? now.role : "";
}

/* ---------- Schedule helpers ---------- */

// The next collection days for one area, skipping one that is already over today
function nextPickups(schedules, runs, areaId, limit) {
  const found = [];
  const today = Dates.today();
  for (let i = 0; i < 28 && found.length < limit; i++) {
    const date = Dates.add(today, i);
    for (const s of schedules) {
      if (s.area_id !== areaId || s.weekday !== Dates.weekday(date)) continue;
      const run = i === 0 ? runs.find((r) => r.schedule_id === s.id) : null;
      if (i === 0 && ((run && run.status !== "On the way") || (!run && Dates.minutes() > Dates.toMinutes(s.end_time)))) continue;
      found.push({ ...s, date, daysAway: i, run });
      if (found.length === limit) break;
    }
  }
  return found;
}
const dayLabel = (p) => p.daysAway === 0 ? "Today" : p.daysAway === 1 ? "Tomorrow" : DAYS[p.weekday];

function binSvg(full) {
  return new Safe(`<svg viewBox="0 0 60 78" aria-hidden="true"><g class="lid"><path d="M23 12V7h14v5" fill="none" stroke="currentColor" stroke-width="4"/><rect x="5" y="12" width="50" height="9" rx="3" fill="currentColor"/></g>
    ${full ? '<g class="trash"><circle cx="21" cy="25" r="8"/><circle cx="35" cy="23" r="10"/><circle cx="44" cy="27" r="6"/></g>' : ""}
    <path class="body" d="M9 26h42l-5 48a4 4 0 0 1-4 4H18a4 4 0 0 1-4-4z" fill="currentColor"/><path class="ribs" d="M22 35l2 33M30 35v33M38 35l-2 33" fill="none" stroke-width="3" stroke-linecap="round"/></svg>`);
}

/* ---------- Dashboard ---------- */

async function drawDashboard(view) {
  const [schedules, runs, stats, recent, news] = await Promise.all([
    api.schedules(), api.runs(Dates.today()), api.stats(), api.recent(), api.announcements()]);
  const total = stats.pending + stats.progress + stats.resolved;
  const share = (n) => new Safe(`style="flex-grow:${n}"`);

  show(view, html`
    <section class="hero"><div class="wrap">
      <div class="hero-top"><h1>Garbage collection in ${config.barangay || "your barangay"}</h1>
        ${areas.length > 0 && html`<label class="pick">Your area <select id="area">${areaOptions(currentArea())}</select></label>`}</div>
      <div id="next" aria-live="polite"></div>
    </div></section>
    <div class="wrap dash">
      <section class="reports-now">
        <h2>${total} waste ${total === 1 ? "report" : "reports"}</h2>
        ${total > 0 && html`<div class="share" aria-hidden="true"><i class="pending" ${share(stats.pending)}></i><i class="progress" ${share(stats.progress)}></i><i class="resolved" ${share(stats.resolved)}></i></div>`}
        <dl class="totals"><div class="pending"><dt>Pending</dt><dd>${stats.pending}</dd></div><div class="progress"><dt>In Progress</dt><dd>${stats.progress}</dd></div><div class="resolved"><dt>Resolved</dt><dd>${stats.resolved}</dd></div></dl>
        <h3>Recent reports</h3>
        ${recent.length ? html`<ul class="lines">${recent.map((r) => html`<li><div><b>${r.category}</b><span>${r.area || "No area"}, ${Dates.stamp(r.created_at)}</span></div>${badge(r.status)}</li>`)}</ul>` : html`<p>No reports yet.</p>`}
      </section>
      <section class="side">
        <div class="call"><h2>See a waste problem?</h2><p>Send a photo and the location. You get a code to follow what happens next.</p>
          <a class="btn" href="#report">Report waste</a></div>
        <h2>Announcements</h2>
        <div id="news"></div>
      </section>
    </div>`);

  function drawArea(areaId) {
    const mine = schedules.filter((s) => s.area_id === areaId);
    const next = nextPickups(schedules, runs, areaId, 1)[0];
    const today = Dates.weekday(Dates.today());
    const finished = runs.find((r) => r.status !== "On the way" && mine.some((s) => s.id === r.schedule_id));
    const box = $("#next", view);
    if (!mine.length) {
      show(box, html`<p class="next-day">No schedule yet</p><p>${areas.length ? "Officials have not added collection days for this area." : "Officials need to add the areas and collection days first."}</p>`);
    } else {
      show(box, html`
        <p class="next-label">${next.run ? "The truck is on the way" : "Next pickup"}</p>
        <p class="next-day">${dayLabel(next)}, ${Dates.time(next.start_time)}</p>
        <p class="next-more">${Dates.long(next.date)}, until ${Dates.time(next.end_time)}</p>
        ${finished && html`<p class="next-more">Today: ${finished.status === "Collected" ? "collection is finished." : "not collected."} ${finished.note}</p>`}
        <div class="bins" role="group" aria-label="Collection days this week">${[1, 2, 3, 4, 5, 6, 0].map((day) => {
          const full = mine.some((s) => s.weekday === day);
          return html`<button type="button" class="bin ${full ? "full" : ""}" data-day="${day}" aria-pressed="${day === next.weekday}" aria-label="${DAYS[day]}${day === today ? ", today" : ""}, ${full ? "collection day" : "no collection"}">
            ${binSvg(full)}<span class="${day === today ? "today" : ""}">${day === today ? "Today" : DAYS[day].slice(0, 3)}</span></button>`;
        })}</div>
        <p class="bin-note" id="bin-note" aria-live="polite"></p>`);
      const describe = (day) => {
        $$(".bin", box).forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.day) === day)));
        const slots = mine.filter((s) => s.weekday === day);
        $("#bin-note", box).textContent = slots.length
          ? slots.map((s) => `Bring out ${sentence(s.waste_types).toLowerCase()} waste before ${Dates.time(s.start_time)} on ${DAYS[day]}.`).join(" ")
          : `No collection on ${DAYS[day]}. Please keep your bins inside.`;
      };
      $$(".bin", box).forEach((b) => { b.onclick = () => describe(Number(b.dataset.day)); });
      describe(next.weekday);
    }
    const visible = news.filter((n) => !n.area_id || n.area_id === areaId).slice(0, 3);
    show($("#news", view), visible.length
      ? html`<ul class="news">${visible.map((n) => html`<li><b>${n.title}</b><p>${n.body}</p><span>${Dates.stamp(n.created_at)}</span></li>`)}</ul>`
      : html`<p>No announcements right now.</p>`);
  }
  drawArea(currentArea());
  const picker = $("#area", view);
  if (picker) picker.onchange = () => { memory.set("area", picker.value); drawArea(Number(picker.value)); };
}

/* ---------- Schedule ---------- */

async function drawSchedule(view) {
  const [schedules, runs] = await Promise.all([api.schedules(), api.runs(Dates.today())]);
  const days = [1, 2, 3, 4, 5, 6, 0].filter((d) => schedules.some((s) => s.weekday === d));
  show(view, html`<section class="wrap page">
    <h1>Collection schedule</h1>
    ${!schedules.length ? html`<p>No collection days have been added yet. Please check again soon.</p>` : html`
    <label class="pick on-light">Area <select id="area">${areaOptions(currentArea())}</select></label>
    <h2>Coming up</h2><ul class="lines upcoming" id="upcoming"></ul>
    <h2>All areas</h2>
    <div class="scroll" tabindex="0" role="region" aria-label="Schedule of all areas"><table><thead><tr><th scope="col">Area</th>${days.map((d) => html`<th scope="col">${DAYS[d]}</th>`)}</tr></thead>
      <tbody>${areas.map((a) => html`<tr><th scope="row">${a.name}</th>${days.map((d) => {
        const slots = schedules.filter((s) => s.area_id === a.id && s.weekday === d);
        return html`<td>${slots.length ? slots.map((s) => html`<div><b>${Dates.time(s.start_time)}</b><br>${s.waste_types.join(", ")}</div>`) : "None"}</td>`;
      })}</tr>`)}</tbody></table></div>`}
  </section>`);
  const picker = $("#area", view);
  if (!picker) return;
  const drawUpcoming = () => {
    const areaId = Number(picker.value);
    const done = runs.filter((r) => r.status !== "On the way")
      .map((r) => ({ run: r, s: schedules.find((s) => s.id === r.schedule_id) })).filter((x) => x.s && x.s.area_id === areaId);
    const next = nextPickups(schedules, runs, areaId, 6);
    show($("#upcoming", view), html`
      ${done.map(({ run, s }) => html`<li><div><b>Today, ${Dates.time(s.start_time)}</b><span>${s.waste_types.join(", ")}${run.note && `. ${run.note}`}</span></div>${badge(run.status)}</li>`)}
      ${next.map((p) => html`<li><div><b>${dayLabel(p)}, ${Dates.long(p.date)}</b><span>${Dates.time(p.start_time)} to ${Dates.time(p.end_time)}. ${p.waste_types.join(", ")}</span></div>${p.run && badge(p.run.status)}</li>`)}
      ${!next.length && !done.length && html`<li><div>No collection days for this area yet.</div></li>`}`);
  };
  picker.onchange = () => { memory.set("area", picker.value); drawUpcoming(); };
  drawUpcoming();
}

/* ---------- Report waste ---------- */

const CATEGORIES = ["Overflowing garbage bin", "Missed collection", "Improper waste disposal", "Other waste concern"];

async function drawReport(view) {
  if (!user()) {
    afterSignIn = "report";
    show(view, html`<section class="wrap page narrow"><h1>Report a waste problem</h1>
      <p>Sign in first so the barangay can update you about your report.</p>
      <a class="btn" href="#account">Sign in or create an account</a></section>`);
    return;
  }
  show(view, html`<section class="wrap page narrow"><h1>Report a waste problem</h1>
    <form id="report-form" class="form" novalidate>
      <fieldset><legend>What is the problem?</legend><div class="choices">${CATEGORIES.map((c, i) => html`<label class="choice"><input type="radio" name="category" value="${c}" id="cat-${i}"><span>${c}</span></label>`)}</div></fieldset>
      <label>Area<select id="r-area"><option value="">Choose an area</option>${areaOptions(user().area_id)}</select></label>
      <label>Exact location<input id="r-place" maxlength="200" placeholder="Street or nearest landmark" autocomplete="off"></label>
      <div class="gps"><button type="button" class="btn plain" id="gps">Add my current location</button><span id="gps-note" role="status"></span></div>
      <label>Description<textarea id="r-text" rows="4" maxlength="1000" placeholder="What did you see, and since when?"></textarea></label>
      <div><label for="r-photo">Photo</label><input id="r-photo" type="file" accept="image/*"><p class="hint">Optional. Only you and barangay officials can see it.</p>
        <img id="preview" alt="Your chosen photo" hidden></div>
      <p class="form-error" role="alert"></p>
      <button class="btn">Send report</button>
    </form></section>`);

  const form = $("#report-form", view);
  let position = null, photo = null;

  $("#gps", form).onclick = () => {
    const note = $("#gps-note", form);
    if (position) { position = null; note.textContent = ""; $("#gps", form).textContent = "Add my current location"; return; }
    if (!navigator.geolocation) { note.textContent = "This browser cannot share a location. Type the landmark instead."; return; }
    note.textContent = "Finding your location…";
    navigator.geolocation.getCurrentPosition(
      (p) => { position = p.coords; note.textContent = `Location added, accurate to about ${Math.round(p.coords.accuracy)} m`; $("#gps", form).textContent = "Remove location"; },
      () => { note.textContent = "Location is off or blocked. Type the landmark instead."; },
      { enableHighAccuracy: true, timeout: 15000 });
  };

  $("#r-photo", form).onchange = async (e) => {
    const preview = $("#preview", form), problem = $(".form-error", form);
    photo = null; preview.hidden = true; problem.textContent = "";
    if (!e.target.files[0]) return;
    try {
      photo = await shrinkPhoto(e.target.files[0]);
      preview.src = URL.createObjectURL(photo); preview.hidden = false;
    } catch { e.target.value = ""; problem.textContent = "That photo could not be opened. Choose a JPG or PNG picture."; }
  };

  form.onsubmit = (e) => {
    e.preventDefault();
    submit(form, async () => {
      const chosen = $("input[name=category]:checked", form);
      const values = {
        category: chosen && chosen.value, area_id: Number($("#r-area", form).value) || null,
        location_text: $("#r-place", form).value.trim(), description: $("#r-text", form).value.trim(),
      };
      const stop = (field, message) => { field.focus(); throw new Error(message); };
      if (!chosen) stop($("#cat-0", form), "Choose what the problem is.");
      if (!values.area_id && areas.length) stop($("#r-area", form), "Choose the area.");
      if (values.location_text.length < 3) stop($("#r-place", form), "Type the street or nearest landmark.");
      if (values.description.length < 10) stop($("#r-text", form), "Describe the problem in at least 10 characters.");
      if (position) { values.lat = position.latitude; values.lng = position.longitude; }
      const report = await api.createReport({ ...values, photo });
      show(view, html`<section class="wrap page narrow"><h1>Report sent</h1>
        <p>Your report code is</p><p class="code">${report.code}</p>
        <p>The barangay can see your report now. You will get a notification here when its status changes. Anyone with the code can check its progress, but not your name, photo or description.</p>
        <div class="row"><button type="button" class="btn" id="see">Track this report</button><a class="btn plain" href="#dashboard">Back to dashboard</a></div></section>`);
      $("#see", view).onclick = () => { trackCode = report.code; go("track"); };
      scrollTo(0, 0);
      drawHeader();
    });
  };
}

// Makes the photo small enough for slow connections. This also removes the
// hidden location that phones save inside pictures.
async function shrinkPhoto(file) {
  const image = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, 1400 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((done, stop) => canvas.toBlob((blob) => (blob ? done(blob) : stop(new Error("empty"))), "image/jpeg", 0.8));
}

/* ---------- Track report ---------- */

const STEPS = ["Pending", "In Progress", "Resolved"];

function progressSteps(status, createdAt, history) {
  const at = STEPS.indexOf(status);
  const when = (step) => step === "Pending" ? createdAt : (history.filter((h) => h.status === step).pop() || {}).created_at;
  return html`<ol class="steps">${STEPS.map((step, i) => html`<li class="${i <= at ? "done" : ""}" ${new Safe(i === at ? 'aria-current="step"' : "")}><b>${step}</b><span>${i <= at && when(step) ? Dates.stamp(when(step)) : ""}</span></li>`)}</ol>`;
}

async function drawTrack(view) {
  const mine = user() ? await api.myReports() : [];
  show(view, html`<section class="wrap page narrow"><h1>Track a report</h1>
    <form id="track-form" class="inline-form"><label>Report code<input id="code" placeholder="CT-1A2B3C" autocomplete="off" autocapitalize="characters" maxlength="12"></label><button class="btn">Check status</button><p class="form-error" role="alert"></p></form>
    <div id="result" aria-live="polite"></div>
    <h2>Your reports</h2>
    ${!user() ? html`<p><a href="#account">Sign in</a> to see every report you have sent.</p>`
      : !mine.length ? html`<p>You have not sent a report yet. <a href="#report">Report a waste problem</a></p>`
      : html`<ul class="lines">${mine.map((r) => html`<li><button type="button" class="line-btn" data-id="${r.id}"><span class="grow"><b>${r.category}</b><span>${r.code}, ${Dates.stamp(r.created_at)}</span></span>${badge(r.status)}</button></li>`)}</ul>`}
  </section>`);

  const form = $("#track-form", view);
  const check = async (code) => {
    show($("#result", view), "");
    if (!code) { $("#code", form).focus(); throw new Error("Type the code you got when you sent the report."); }
    const r = await api.track(/^CT-/i.test(code) ? code : "CT-" + code);
    if (!r) throw new Error("No report has that code. Check the letters and numbers, then try again.");
    show($("#result", view), html`<div class="result"><h2>${r.category}</h2><p>${r.code}, ${r.area || "No area"}</p>${progressSteps(r.status, r.created_at, r.history)}</div>`);
  };
  form.onsubmit = (e) => { e.preventDefault(); submit(form, () => check($("#code", form).value.trim())); };
  $$("[data-id]", view).forEach((b) => { b.onclick = () => openMyReport(mine.find((r) => r.id === Number(b.dataset.id))); });

  if (trackCode) {
    const own = mine.find((r) => r.code === trackCode);
    $("#code", form).value = trackCode;
    submit(form, () => check($("#code", form).value));
    trackCode = "";
    if (own) setTimeout(() => $("#result", view).scrollIntoView({ block: "nearest" }), 0);
  }
}

const reportFacts = (r, photo) => html`
  <p>${r.description}</p>
  <dl class="facts"><div><dt>Area</dt><dd>${areaName(r.area_id)}</dd></div><div><dt>Location</dt><dd>${r.location_text}
    ${r.lat !== null && r.lat !== undefined && html` <a href="https://www.openstreetmap.org/?mlat=${r.lat}&mlon=${r.lng}#map=18/${r.lat}/${r.lng}" target="_blank" rel="noopener">Open map</a>`}</dd></div>
    <div><dt>Sent</dt><dd>${Dates.stamp(r.created_at)}</dd></div>${r.reporter && html`<div><dt>Sent by</dt><dd>${r.reporter.full_name || "No name"}, ${r.reporter.email}</dd></div>`}</dl>
  ${photo && html`<img class="photo" src="${photo}" alt="Photo sent with the report">`}`;
const reportHistory = (updates) => updates.length > 0 && html`<h3>Updates</h3><ul class="lines">${updates.map((u) => html`<li><div>${u.note || "No note"}<span>${Dates.stamp(u.created_at)}</span></div>${badge(u.status)}</li>`)}</ul>`;

async function loadReport(r) {
  // A missing photo should not hide the rest of the report
  const [updates, photo] = await Promise.all([api.updates(r.id), api.photoUrl(r).catch(() => null)]);
  return { updates, photo };
}
async function openMyReport(r) {
  try {
    const { updates, photo } = await loadReport(r);
    openDialog(r.category, html`<p>${r.code}</p>${progressSteps(r.status, r.created_at, updates)}${reportFacts(r, photo)}${reportHistory(updates)}`);
  } catch (error) { toast(error.message); }
}

/* ---------- Segregation guide ---------- */

async function drawGuide(view) {
  const colorOf = (type) => WASTE_TYPES.find((t) => t.name === type).color;
  show(view, html`<section class="wrap page"><h1>Which bin does it go in?</h1>
    <label class="search">Search an item<input id="find" type="search" placeholder="Try battery, sachet or eggshell" autocomplete="off"></label>
    <ul class="items" id="items" aria-live="polite"></ul></section>
    <div class="types">${WASTE_TYPES.map((t) => html`<section style="background:${t.color}"><div><h2>${t.name}</h2><p class="lead">${t.summary}</p><p>${t.examples}</p><p>${t.steps}</p></div></section>`)}</div>
    <section class="wrap page"><h2>Good habits at home</h2>
      <ul class="plain-list"><li>Separate waste as you throw it away. Sorting a mixed bag later is harder.</li><li>Bring your bags out on collection day, not the night before, so animals do not open them.</li><li>Do not burn waste. The Ecological Solid Waste Management Act (RA 9003) prohibits open burning.</li><li>Bin colors and accepted items differ by place, so follow your barangay's instructions first.</li></ul></section>`);
  const draw = () => {
    const words = $("#find", view).value.trim().toLowerCase();
    const found = words ? WASTE_ITEMS.filter(([name, type]) => (name + " " + type).toLowerCase().includes(words)) : WASTE_ITEMS.filter((_, i) => [3, 6, 11, 15, 24, 32].includes(i));
    show($("#items", view), found.length
      ? found.map(([name, type, tip]) => html`<li><div><b>${name}</b><span>${tip}</span></div><span class="tag" style="background:${colorOf(type)}">${type}</span></li>`)
      : html`<li><div><b>That item is not on the list</b><span>If it is harmful or bulky, treat it as special waste. Ask the barangay when you are not sure.</span></div></li>`);
  };
  $("#find", view).oninput = draw;
  draw();
}

/* ---------- Account ---------- */

async function drawAccount(view) {
  if (user()) return drawProfile(view);
  if (api.demo) {
    show(view, html`<section class="wrap page narrow"><h1>Try an account</h1><p>This is the demo, so there are no passwords. Choose who you want to be.</p>
      <div class="stack-btns"><button class="btn" data-role="resident">Resident: report and track</button><button class="btn" data-role="collector">Collector: update routes</button><button class="btn" data-role="official">Official: review reports and schedules</button></div></section>`);
    $$("[data-role]", view).forEach((b) => { b.onclick = () => { api.signInAs(b.dataset.role); finishSignIn(); }; });
    return;
  }
  const drawForm = (creating) => {
    show(view, html`<section class="wrap page narrow"><h1>${creating ? "Create an account" : "Sign in"}</h1>
      <form id="auth-form" class="form">
        ${creating && html`<label>Full name<input id="a-name" autocomplete="name" maxlength="80" required></label><label>Area<select id="a-area"><option value="">Choose your area</option>${areaOptions(null)}</select></label>`}
        <label>Email<input id="a-email" type="email" autocomplete="email" required></label>
        <label>Password<input id="a-pass" type="password" autocomplete="${creating ? "new-password" : "current-password"}" minlength="${creating ? 8 : 1}" required>${creating && html`<span class="hint">At least 8 characters</span>`}</label>
        <p class="form-error" role="alert"></p><button class="btn">${creating ? "Create account" : "Sign in"}</button></form>
      <p class="swap">${creating ? "Already have an account?" : "New here?"} <button type="button" class="link" id="swap">${creating ? "Sign in" : "Create an account"}</button></p></section>`);
    $("#swap", view).onclick = () => drawForm(!creating);
    const form = $("#auth-form", view);
    form.onsubmit = (e) => {
      e.preventDefault();
      submit(form, async () => {
        const email = $("#a-email", form).value.trim(), password = $("#a-pass", form).value;
        if (creating) {
          const result = await api.signUp({ name: $("#a-name", form).value.trim(), email, password, areaId: Number($("#a-area", form).value) });
          if (result === "confirm") {
            show(view, html`<section class="wrap page narrow"><h1>Check your email</h1><p>We sent a link to ${email}. Open it to finish creating your account, then sign in.</p></section>`);
            return;
          }
        } else await api.signIn(email, password);
        finishSignIn();
      });
    };
  };
  drawForm(false);
}

function finishSignIn() {
  const next = afterSignIn || { collector: "routes", official: "officials" }[user().role] || "dashboard";
  afterSignIn = null;
  toast(`Signed in as ${user().full_name || user().email}`);
  go(next);
}

function drawProfile(view) {
  const me = user();
  const role = { resident: "Resident", collector: "Garbage collector", official: "Barangay official" }[me.role];
  show(view, html`<section class="wrap page narrow"><h1>Your account</h1><p>${me.email}. ${role}.</p>
    <form id="profile-form" class="form"><label>Full name<input id="p-name" value="${me.full_name}" maxlength="80" autocomplete="name" required></label>
      <label>Area<select id="p-area"><option value="">Choose your area</option>${areaOptions(me.area_id)}</select></label><p class="form-error" role="alert"></p><button class="btn">Save changes</button></form>
    ${!api.demo && html`<h2>Change password</h2><form id="pass-form" class="form"><label>New password<input id="p-pass" type="password" minlength="8" autocomplete="new-password" required><span class="hint">At least 8 characters</span></label><p class="form-error" role="alert"></p><button class="btn plain">Change password</button></form>`}
    <h2>Sign out</h2><button type="button" class="btn plain" id="out">Sign out</button></section>`);
  $("#profile-form", view).onsubmit = (e) => { e.preventDefault(); submit(e.target, async () => {
    const areaId = Number($("#p-area", view).value) || null;
    await api.updateProfile({ name: $("#p-name", view).value.trim(), areaId });
    if (areaId) memory.set("area", areaId);
    toast("Changes saved");
  }); };
  if (!api.demo) $("#pass-form", view).onsubmit = (e) => { e.preventDefault(); submit(e.target, async () => { await api.changePassword($("#p-pass", view).value); e.target.reset(); toast("Password changed"); }); };
  $("#out", view).onclick = async () => { await api.signOut(); toast("Signed out"); go("dashboard"); };
}

/* ---------- Notifications ---------- */

async function drawNotifications(view) {
  if (!user()) { show(view, html`<section class="wrap page narrow"><h1>Notifications</h1><p>Sign in to get updates about your reports and collection schedule.</p><a class="btn" href="#account">Sign in</a></section>`); return; }
  const rows = await api.notifications();
  show(view, html`<section class="wrap page narrow"><h1>Notifications</h1>
    ${rows.length ? html`<ul class="news">${rows.map((n) => html`<li class="${n.read ? "" : "unread"}"><b>${n.title}</b>${!n.read && html`<em>New</em>`}<p>${n.body}</p><span>${Dates.stamp(n.created_at)}</span>${n.link && html` <button type="button" class="link" data-code="${n.link}">View report</button>`}</li>`)}</ul>`
      : html`<p>Nothing yet. Updates about your reports and announcements will show here.</p>`}</section>`);
  $$("[data-code]", view).forEach((b) => { b.onclick = () => {
    if (isRole("official")) { openReportCode = b.dataset.code; officialTab = "Reports"; go("officials"); } else { trackCode = b.dataset.code; go("track"); }
  }; });
  if (rows.some((n) => !n.read)) await api.markRead();
}

/* ---------- Collector: my routes ---------- */

async function drawRoutes(view) {
  const [schedules, runs] = await Promise.all([api.schedules(), api.runs(Dates.today())]);
  const mine = schedules.filter((s) => s.collector_id === user().id);
  const today = mine.filter((s) => s.weekday === Dates.weekday(Dates.today()));
  const others = mine.filter((s) => !today.includes(s));
  show(view, html`<section class="wrap page narrow"><h1>My routes</h1>
    <h2>Today, ${Dates.long(Dates.today())}</h2>
    ${today.length ? html`<ul class="routes">${today.map((s) => {
      const run = runs.find((r) => r.schedule_id === s.id);
      return html`<li><div class="route-head"><div><b>${areaName(s.area_id)}</b><span>${Dates.time(s.start_time)} to ${Dates.time(s.end_time)}. ${s.waste_types.join(", ")}</span></div>${run ? badge(run.status) : html`<span class="badge">Scheduled</span>`}</div>
        ${run && run.note && html`<p>${run.note}</p>`}
        <div class="row">${["On the way", "Collected", "Not collected"].map((st) => html`<button type="button" class="btn small ${run && run.status === st ? "" : "plain"}" data-id="${s.id}" data-status="${st}">${st}</button>`)}</div></li>`;
    })}</ul>` : html`<p>You have no route today.</p>`}
    <h2>Other days</h2>
    ${others.length ? html`<ul class="lines">${others.map((s) => html`<li><div><b>${DAYS[s.weekday]}, ${areaName(s.area_id)}</b><span>${Dates.time(s.start_time)} to ${Dates.time(s.end_time)}. ${s.waste_types.join(", ")}</span></div></li>`)}</ul>` : html`<p>${mine.length ? "No other routes." : "No routes are assigned to you yet. A barangay official can assign them."}</p>`}</section>`);
  const save = async (id, status, note) => { await api.setRun(id, status, note); toast(`Marked as ${status.toLowerCase()}`); route(); };
  $$("[data-status]", view).forEach((b) => { b.onclick = async () => {
    const id = Number(b.dataset.id), status = b.dataset.status;
    if (status !== "Not collected") {
      b.disabled = true;
      try { await save(id, status, null); } catch (error) { b.disabled = false; toast(error.message); }
      return;
    }
    openDialog("Not collected", html`<form id="missed" class="form"><label>Reason residents will see<textarea id="reason" rows="3" maxlength="300" required placeholder="For example: road blocked, will return tomorrow morning"></textarea></label><p class="form-error" role="alert"></p><button class="btn">Save</button></form>`);
    $("#missed").onsubmit = (e) => { e.preventDefault(); submit(e.target, async () => { await save(id, status, $("#reason").value.trim()); }); };
  }; });
}

/* ---------- Officials ---------- */

let officialTab = "Reports";
const reportFilter = { status: "", area: "", words: "" };

async function drawOfficials(view) {
  const tabs = { "Reports": tabReports, "Schedule": tabSchedule, "Announce": tabAnnouncements, "People": tabPeople };
  show(view, html`<section class="wrap page"><h1>Barangay officials</h1>
    <div class="tabs" role="group" aria-label="Sections">${Object.keys(tabs).map((t) => html`<button type="button" data-tab="${t}" aria-pressed="${t === officialTab}">${t}</button>`)}</div><div id="tab"></div></section>`);
  $$("[data-tab]", view).forEach((b) => { b.onclick = () => { officialTab = b.dataset.tab; route(); }; });
  await tabs[officialTab]($("#tab", view));
}

async function tabReports(tab) {
  const reports = await api.allReports();
  show(tab, html`<div class="filters">
      <label>Status<select id="f-status">${["", ...STEPS].map((s) => option(s, s ? `${s} (${reports.filter((r) => r.status === s).length})` : `All (${reports.length})`, s === reportFilter.status))}</select></label>
      <label>Area<select id="f-area">${option("", "All areas", !reportFilter.area)}${areaOptions(Number(reportFilter.area))}</select></label>
      <label class="grow">Search<input id="f-words" type="search" value="${reportFilter.words}" placeholder="Code, location or description"></label></div>
    <ul class="lines" id="rows"></ul>`);
  const draw = () => {
    Object.assign(reportFilter, { status: $("#f-status", tab).value, area: $("#f-area", tab).value, words: $("#f-words", tab).value });
    const words = reportFilter.words.trim().toLowerCase();
    const rows = reports.filter((r) => (!reportFilter.status || r.status === reportFilter.status) && (!reportFilter.area || r.area_id === Number(reportFilter.area))
      && (!words || `${r.code} ${r.category} ${r.location_text} ${r.description}`.toLowerCase().includes(words)));
    show($("#rows", tab), rows.length ? rows.map((r) => html`<li><button type="button" class="line-btn" data-id="${r.id}"><span class="grow"><b>${r.category}</b><span>${areaName(r.area_id)}, ${r.location_text}</span><span>${r.code}, ${Dates.stamp(r.created_at)}</span></span>${badge(r.status)}</button></li>`)
      : html`<li><div>${reports.length ? "No reports match these filters." : "No reports yet."}</div></li>`);
    $$("[data-id]", tab).forEach((b) => { b.onclick = () => reviewReport(reports.find((r) => r.id === Number(b.dataset.id))); });
  };
  $("#f-status", tab).onchange = draw; $("#f-area", tab).onchange = draw; $("#f-words", tab).oninput = draw;
  draw();
  if (openReportCode) {
    const wanted = reports.find((r) => r.code === openReportCode);
    openReportCode = "";
    if (wanted) setTimeout(() => reviewReport(wanted), 0); else toast("That report was deleted.");
  }
}

async function reviewReport(r) {
  let details;
  try { details = await loadReport(r); } catch (error) { toast(error.message); return; }
  openDialog(r.category, html`<p class="code-line">${r.code} ${badge(r.status)}</p>${reportFacts(r, details.photo)}${reportHistory(details.updates)}
    <form id="status-form" class="form"><fieldset><legend>Update status</legend><div class="choices three">${STEPS.map((s) => html`<label class="choice"><input type="radio" name="status" value="${s}" ${new Safe(s === r.status ? "checked" : "")}><span>${s}</span></label>`)}</div></fieldset>
      <label>Note to the resident<textarea id="note" rows="2" maxlength="500" placeholder="Optional. For example: team assigned for tomorrow"></textarea></label>
      <p class="form-error" role="alert"></p><div class="row"><button class="btn">Save update</button><button type="button" class="btn plain" id="remove">Delete report</button></div></form>`);
  $("#status-form").onsubmit = (e) => { e.preventDefault(); submit(e.target, async () => {
    const status = $("input[name=status]:checked", dialog).value, note = $("#note").value.trim();
    if (status === r.status && !note) throw new Error("Choose a new status or write a note first.");
    await api.setStatus(r.id, status, note);
    toast("Update saved"); route();
  }); };
  $("#remove").onclick = () => confirmAction("Delete this report?", `${r.code} and its photo will be removed for good. Use this for spam or duplicates.`, "Delete report", async () => { await api.deleteReport(r); toast("Report deleted"); route(); });
}

async function tabSchedule(tab) {
  const [schedules, people] = await Promise.all([api.schedules(), api.people()]);
  const collectors = people.filter((p) => p.role === "collector");
  const nameOf = (id) => (collectors.find((c) => c.id === id) || {}).full_name;
  show(tab, html`<div class="tab-head"><h2>Collection days</h2>${areas.length > 0 && html`<button type="button" class="btn" id="add">Add collection day</button>`}</div>
    ${schedules.length ? html`<ul class="lines">${areas.flatMap((a) => schedules.filter((s) => s.area_id === a.id)).map((s) => html`<li><button type="button" class="line-btn" data-id="${s.id}"><span class="grow"><b>${areaName(s.area_id)}, ${DAYS[s.weekday]}</b><span>${Dates.time(s.start_time)} to ${Dates.time(s.end_time)}. ${s.waste_types.join(", ")}</span><span>${nameOf(s.collector_id) ? `Collector: ${nameOf(s.collector_id)}` : "No collector assigned"}</span></span><span class="edit">Edit</span></button></li>`)}</ul>` : html`<p>${areas.length ? "No collection days yet." : "Add an area first."}</p>`}
    <h2>Areas</h2><ul class="lines">${areas.map((a) => html`<li><div><b>${a.name}</b></div><button type="button" class="link" data-area="${a.id}" aria-label="Delete ${a.name}">Delete</button></li>`)}</ul>
    <form id="area-form" class="inline-form"><label>New area<input id="area-name" maxlength="60" placeholder="Purok 7" required></label><button class="btn plain">Add area</button><p class="form-error" role="alert"></p></form>`);

  const edit = (s) => {
    openDialog(s.id ? "Edit collection day" : "Add collection day", html`<form id="sched-form" class="form">
      <label>Area<select id="s-area">${areaOptions(s.area_id)}</select></label><label>Day<select id="s-day">${[1, 2, 3, 4, 5, 6, 0].map((d) => option(d, DAYS[d], d === s.weekday))}</select></label>
      <div class="two"><label>Start<input id="s-start" type="time" value="${s.start_time.slice(0, 5)}" required></label><label>End<input id="s-end" type="time" value="${s.end_time.slice(0, 5)}" required></label></div>
      <fieldset><legend>Waste collected</legend><div class="choices">${WASTE_TYPES.map((t) => html`<label class="choice"><input type="checkbox" name="types" value="${t.name}" ${new Safe(s.waste_types.includes(t.name) ? "checked" : "")}><span>${t.name}</span></label>`)}</div></fieldset>
      <label>Collector<select id="s-who">${option("", collectors.length ? "Not assigned" : "No collectors yet. Add one under People.", !s.collector_id)}${collectors.map((c) => option(c.id, c.full_name || c.email, c.id === s.collector_id))}</select></label>
      <p class="form-error" role="alert"></p><div class="row"><button class="btn">Save schedule</button>${s.id && html`<button type="button" class="btn plain" id="s-del">Delete</button>`}</div></form>`);
    $("#sched-form").onsubmit = (e) => { e.preventDefault(); submit(e.target, async () => {
      const values = { area_id: Number($("#s-area").value), weekday: Number($("#s-day").value), start_time: $("#s-start").value, end_time: $("#s-end").value,
        waste_types: $$("input[name=types]:checked", dialog).map((x) => x.value), collector_id: $("#s-who").value || null };
      if (values.end_time <= values.start_time) throw new Error("The end time must be later than the start time.");
      if (!values.waste_types.length) throw new Error("Choose at least one type of waste.");
      await api.saveSchedule(s.id ? { id: s.id, ...values } : values);
      toast("Schedule saved"); route();
    }); };
    if (s.id) $("#s-del").onclick = () => confirmAction("Delete this collection day?", `${areaName(s.area_id)} will no longer show a pickup on ${DAYS[s.weekday]}.`, "Delete", async () => { await api.deleteSchedule(s.id); toast("Collection day deleted"); route(); });
  };
  if ($("#add", tab)) $("#add", tab).onclick = () => edit({ area_id: areas[0].id, weekday: 1, start_time: "06:00", end_time: "08:00", waste_types: [], collector_id: null });
  $$("[data-id]", tab).forEach((b) => { b.onclick = () => edit(schedules.find((s) => s.id === Number(b.dataset.id))); });
  $$("[data-area]", tab).forEach((b) => { b.onclick = () => { const id = Number(b.dataset.area);
    confirmAction(`Delete ${areaName(id)}?`, "Its collection days will be deleted too. Reports from this area are kept.", "Delete area", async () => { await api.deleteArea(id); toast("Area deleted"); route(); }); }; });
  $("#area-form", tab).onsubmit = (e) => { e.preventDefault(); submit(e.target, async () => { await api.addArea($("#area-name", tab).value.trim()); toast("Area added"); route(); }); };
}

async function tabAnnouncements(tab) {
  const rows = await api.announcements();
  show(tab, html`<h2>Post an announcement</h2><form id="news-form" class="form">
      <label>Title<input id="n-title" maxlength="120" minlength="3" required placeholder="No collection on Monday"></label>
      <label>Message<textarea id="n-body" rows="3" maxlength="1000" minlength="3" required></textarea></label>
      <label>Send to<select id="n-area"><option value="">Whole barangay</option>${areaOptions(null)}</select></label>
      <p class="form-error" role="alert"></p><button class="btn">Post announcement</button></form>
    <h2>Posted</h2>${rows.length ? html`<ul class="news">${rows.map((n) => html`<li><b>${n.title}</b><p>${n.body}</p><span>${n.area_id ? areaName(n.area_id) : "Whole barangay"}, ${Dates.stamp(n.created_at)}</span> <button type="button" class="link" data-id="${n.id}">Delete</button></li>`)}</ul>` : html`<p>Nothing posted yet.</p>`}`);
  $("#news-form", tab).onsubmit = (e) => { e.preventDefault(); submit(e.target, async () => {
    await api.postAnnouncement({ title: $("#n-title", tab).value.trim(), body: $("#n-body", tab).value.trim(), areaId: Number($("#n-area", tab).value) || null });
    toast("Announcement posted"); route();
  }); };
  $$("[data-id]", tab).forEach((b) => { b.onclick = () => confirmAction("Delete this announcement?", "It will disappear from the dashboard. People who already got the notification keep it.", "Delete", async () => { await api.deleteAnnouncement(Number(b.dataset.id)); toast("Announcement deleted"); route(); }); });
}

async function tabPeople(tab) {
  const people = await api.people();
  show(tab, html`<h2>${people.length} ${people.length === 1 ? "account" : "accounts"}</h2><p>New accounts start as residents. Change a role here to make someone a collector or an official.</p>
    <ul class="lines">${people.map((p) => html`<li><div><b>${p.full_name || "No name"}</b><span>${p.email}, ${areaName(p.area_id)}</span></div>
      ${p.id === user().id ? html`<span class="badge">You, official</span>` : html`<select data-id="${p.id}" aria-label="Role of ${p.full_name || p.email}">${[["resident", "Resident"], ["collector", "Collector"], ["official", "Official"]].map(([v, l]) => option(v, l, v === p.role))}</select>`}</li>`)}</ul>`);
  $$("select[data-id]", tab).forEach((s) => { s.onchange = () => {
    const person = people.find((p) => p.id === s.dataset.id), role = s.value;
    const save = async () => { await api.setRole(person.id, role); person.role = role; toast(`${person.full_name || person.email} is now ${role === "official" ? "an official" : "a " + role}`); };
    s.value = person.role;
    if (role === "official") confirmAction("Give official access?", `${person.full_name || person.email} will see every report with names and photos, and can change schedules and roles.`, "Give access", async () => { await save(); s.value = role; });
    else save().then(() => { s.value = role; }, (error) => toast(error.message));
  }; });
}

start();
