// Shared by the user site (index.html) and the admin site (admin.html):
// dates, small helpers, forms, dialogs, log in, account and notifications.

/* ---------- Dates, always in Philippine time ---------- */

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const WEEK = [1, 2, 3, 4, 5, 6, 0]; // Monday first

const Dates = {
  today: () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date()), // "2026-01-31"
  minutes() { // since midnight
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
  day: (iso) => new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", year: "numeric", timeZone: "Asia/Manila" }).format(new Date(iso)),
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
const attr = (on, text) => new Safe(on ? text : "");

const memory = { // remembers small choices in this browser
  get(key) { try { return localStorage.getItem("cleantrack-" + key); } catch { return null; } },
  set(key, value) { try { if (value === null) localStorage.removeItem("cleantrack-" + key); else localStorage.setItem("cleantrack-" + key, value); } catch { /* not important */ } },
};

const ICONS = {
  home: "M4 11 12 4l8 7v9h-5v-6H9v6H4z", schedule: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  camera: "M4 8h4l2-3h4l2 3h4v11H4zM12 16.500a3.200 3.200 0 1 0 0-6.400 3.200 3.200 0 0 0 0 6.400z",
  image: "M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.500 9h.01", list: "M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1",
  guide: "M12 6c-2-1.500-5-2-8-2v14c3 0 6 .500 8 2 2-1.500 5-2 8-2V4c-3 0-6 .500-8 2zM12 6v14",
  bell: "M6 16V11a6 6 0 1 1 12 0v5l2 2H4zM10 21h4", user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 4-6 8-6s8 2 8 6",
  close: "M6 6l12 12M18 6 6 18", plus: "M12 5v14M5 12h14", check: "M5 13l4 4L19 7", trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5",
  news: "M4 10v5h4l8 4V6l-8 4zM19 10v5", truck: "M2 6h12v10H2zM14 10h4l4 3v3h-8M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  people: "M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2 20c0-4 3-6 7-6s7 2 7 6M16 4.500a3.500 3.500 0 0 1 0 6.500M18 14c2.500.500 4 2.500 4 6",
  pin: "M12 21s7-6.200 7-11a7 7 0 1 0-14 0c0 4.800 7 11 7 11zM12 12.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z",
  phone: "M6 3h4l2 5-3 2c1 2 3 4 5 5l2-3 5 2v4c0 1-1 2-2 2C11 20 4 13 4 5c0-1 1-2 2-2z", mail: "M3 6h18v13H3zM3 7l9 7 9-7",
  logout: "M10 4H5v16h5M14 8l4 4-4 4M18 12H9", login: "M14 4h5v16h-5M10 8l4 4-4 4M14 12H4", send: "M4 12 20 4l-5 16-4-7z",
  edit: "M4 20h4L19 9l-4-4L4 16z", download: "M12 4v11M7 11l5 5 5-5M4 20h16", chevron: "M9 5l7 7-7 7", bin: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",
  dump: "M3 20h18M5 20c0-4 2-6 4-6 0-3 2-5 4-5 3 0 4 3 4 5 2 0 3 3 3 6", other: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.300-1 .800-1 1.700M12 17h.01",
  eye: "M2 12c3-5 6-7 10-7s7 2 10 7c-3 5-6 7-10 7s-7-2-10-7zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z", ban: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM6 6l12 12",
};
const icon = (name) => new Safe(`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`);

let toastTimer;
function toast(message) {
  const el = $("#toast");
  el.textContent = message;
  el.classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("on"), 4000);
}

/* ---------- Dialogs. On phones they slide up from the bottom. ---------- */

const dialog = $("#dialog");
function openDialog(title, body) {
  show(dialog, html`<div class="dialog-head"><h2 id="dialog-title">${title}</h2>
    <button type="button" class="icon-btn" data-close aria-label="Close">${icon("close")}</button></div><div class="dialog-body">${body}</div>`);
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
dialog.addEventListener("click", (e) => { if (e.target === dialog || e.target.closest("[data-close]")) dialog.close(); });

function confirmAction(title, text, label, action) {
  openDialog(title, html`<form id="confirm" class="form"><p>${text}</p><p class="form-error" role="alert"></p>
    <div class="actions"><button class="btn danger">${icon("trash")}${label}</button><button type="button" class="btn plain" data-close>Keep it</button></div></form>`);
  $("#confirm").onsubmit = (e) => { e.preventDefault(); submit(e.target, "Deleting", async () => { await action(); dialog.close(); }); };
}

/* ---------- Forms ---------- */

// One field with its label, hint and its own error message
const field = (id, label, control, hint) => html`<div class="field"><label for="${id}">${label}</label>${hint && html`<p class="hint" id="${id}-hint">${hint}</p>`}${control}<p class="field-error" id="${id}-error" role="alert"></p></div>`;
// A group of choices that work like big buttons
const choices = (id, legend, options, { type = "radio", picked = [], hint, cls = "" } = {}) => html`<fieldset class="field" id="${id}" tabindex="-1"><legend>${legend}</legend>${hint && html`<p class="hint">${hint}</p>`}
  <div class="choices ${cls}">${options.map(([value, label, ic]) => html`<label class="choice"><input type="${type}" name="${id}" value="${value}" ${attr(picked.map(String).includes(String(value)), "checked")}><span>${ic && icon(ic)}${label}</span></label>`)}</div><p class="field-error" id="${id}-error" role="alert"></p></fieldset>`;
const picked = (form, id) => $$(`input[name="${id}"]:checked`, form).map((x) => x.value);
const option = (value, label, selected) => html`<option value="${value}" ${attr(selected, "selected")}>${label}</option>`;
const valueOf = (form, id) => $("#" + id, form).value.trim();

// rules: [field id, is it fine?, message]. Shows every problem at its own field.
function check(form, rules) {
  $$(".field-error", form).forEach((e) => { e.textContent = ""; });
  $$("[aria-invalid]", form).forEach((e) => e.removeAttribute("aria-invalid"));
  const problems = rules.filter(([, fine]) => !fine);
  for (const [id, , message] of problems) {
    const box = $(`#${id}-error`, form);
    if (!box.textContent) box.textContent = message;
    $("#" + id, form).setAttribute("aria-invalid", "true");
  }
  if (!problems.length) return true;
  const first = $("#" + problems[0][0], form);
  first.focus({ preventScroll: true });
  first.closest(".field").scrollIntoView({ block: "center", behavior: "smooth" });
  return false;
}
document.addEventListener("input", (e) => { // a fixed field stops being red
  const box = e.target.closest(".field");
  if (!box) return;
  const error = $(".field-error", box);
  if (error && error.textContent) { error.textContent = ""; $$("[aria-invalid]", box).concat(box).forEach((x) => x.removeAttribute("aria-invalid")); }
});

// Runs a save action: blocks double taps, shows progress on the button, and
// shows the problem next to it if saving fails.
async function submit(form, busyLabel, action) {
  const button = $("button[type=submit], button:not([type])", form), problem = $(".form-error", form);
  if (button.disabled) return;
  const before = button.innerHTML;
  button.disabled = true;
  show(button, html`<i class="spin"></i>${busyLabel}`);
  if (problem) problem.textContent = "";
  try { await action(); }
  catch (error) { if (problem) { problem.textContent = error.message; problem.scrollIntoView({ block: "nearest" }); } else toast(error.message); }
  finally { button.disabled = false; button.innerHTML = before; }
}

// Same idea for a single button outside a form
async function press(button, action) {
  if (button.disabled) return;
  button.disabled = true;
  try { await action(); } catch (error) { toast(error.message); } finally { button.disabled = false; }
}

const passwordBox = (id, kind) => html`<div class="pass"><input id="${id}" type="password" autocomplete="${kind}-password" autocapitalize="none"><button type="button" data-peek aria-pressed="false">${icon("eye")}<span>Show</span></button></div>`;
const passwordField = (id, label) => field(id, label, passwordBox(id, "current"));
// A new password is typed twice, so a typing mistake cannot lock anyone out
const newPasswordFields = (id, label) => html`${field(id, label, passwordBox(id, "new"), "At least 8 characters")}
  ${field(id + "-again", "Type the password again", html`${passwordBox(id + "-again", "new")}<p class="match" role="status" data-match="${id}"></p>`)}`;
const newPasswordRules = (form, id) => { const a = $("#" + id, form).value, b = $(`#${id}-again`, form).value; return [
  [id, a.length >= 8, "Use at least 8 characters."],
  [id + "-again", b !== "", "Type the password again."],
  [id + "-again", a === b, "The two passwords are not the same. Press Show to compare them."]]; };
document.addEventListener("click", (e) => { // Show and Hide work on every password box in the form at once
  const peek = e.target.closest("[data-peek]");
  if (!peek) return;
  const form = peek.closest("form"), reveal = $("input", peek.parentElement).type === "password";
  $$(".pass input", form).forEach((x) => { x.type = reveal ? "text" : "password"; });
  $$("[data-peek]", form).forEach((b) => { $("span", b).textContent = reveal ? "Hide" : "Show"; b.setAttribute("aria-pressed", String(reveal)); });
});
document.addEventListener("input", (e) => { // says right away if both passwords match
  const form = e.target.closest("form"), line = form && $("[data-match]", form);
  if (!line || !e.target.closest(".pass")) return;
  const a = $("#" + line.dataset.match, form).value, b = $(`#${line.dataset.match}-again`, form).value;
  line.className = "match" + (b && a === b ? " yes" : "");
  line.textContent = !b ? "" : a === b ? "Passwords match" : a.startsWith(b) ? "Keep typing" : "Not the same yet";
});

// Philippine mobile numbers, saved as 09XXXXXXXXX. Returns "" if it is not one.
function cleanPhone(text) {
  const m = text.replace(/[\s()-]/g, "").match(/^(?:0|\+?63)(9\d{9})$/);
  return m ? "0" + m[1] : "";
}
const showPhone = (p) => (/^09\d{9}$/.test(p || "") ? `${p.slice(0, 4)} ${p.slice(4, 7)} ${p.slice(7)}` : p || "");

// The fields people fill in about themselves, used for sign up and for the account page
const personFields = (p = {}) => html`
  ${field("p-name", "Full name", html`<input id="p-name" autocomplete="name" autocapitalize="words" maxlength="80" value="${p.full_name}" placeholder="Juan Dela Cruz">`)}
  ${field("p-phone", "Mobile number", html`<input id="p-phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" value="${showPhone(p.phone)}" placeholder="0917 123 4567">`, "The barangay can call you about your reports")}
  ${areas.length > 0 && field("p-area", "Your area", html`<select id="p-area"><option value="">Choose your area</option>${areaOptions(p.area_id)}</select>`)}
  ${field("p-address", "House or street (optional)", html`<input id="p-address" autocomplete="street-address" maxlength="200" value="${p.address}" placeholder="House number, street or landmark">`)}`;
const personRules = (form) => [
  ["p-name", valueOf(form, "p-name").length >= 2, "Type your full name."],
  ["p-phone", cleanPhone(valueOf(form, "p-phone")) !== "", "Type an 11-digit mobile number that starts with 09."],
  ...(areas.length ? [["p-area", valueOf(form, "p-area") !== "", "Choose your area."]] : []),
];
const personValues = (form) => ({
  name: valueOf(form, "p-name"), phone: cleanPhone(valueOf(form, "p-phone")), address: valueOf(form, "p-address"),
  areaId: areas.length ? Number(valueOf(form, "p-area")) || null : null,
});

/* ---------- Words, statuses and reports ---------- */

const STEPS = ["Pending", "In Progress", "Resolved"];
const CATEGORIES = [["Overflowing garbage bin", "bin"], ["Missed collection", "truck"], ["Improper waste disposal", "dump"], ["Other waste concern", "other"]];
const TYPES = ["Biodegradable", "Recyclable", "Residual", "Special"];
const STATUS_CLASS = { "Pending": "pending", "In Progress": "progress", "Resolved": "resolved", "On the way": "progress", "Collected": "resolved", "Not collected": "missed" };
const badge = (status) => html`<span class="badge ${STATUS_CLASS[status] || ""}">${status}</span>`;
const categoryIcon = (category) => icon((CATEGORIES.find(([c]) => c === category) || [0, "other"])[1]);
const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
const sentence = (words) => { const w = words.map((x) => x.toLowerCase()); return w.length < 2 ? w.join("") : w.slice(0, -1).join(", ") + " and " + w[w.length - 1]; };

let areas = [];
const areaName = (id) => (areas.find((a) => a.id === id) || {}).name || "No area";
const areaOptions = (selected) => areas.map((a) => option(a.id, a.name, a.id === selected));

function progressSteps(status, createdAt, updates) {
  const at = STEPS.indexOf(status);
  const when = (step) => step === "Pending" ? createdAt : (updates.filter((u) => u.status === step).pop() || {}).created_at;
  return html`<ol class="steps">${STEPS.map((step, i) => html`<li class="${i <= at ? "done" : ""}" ${attr(i === at, 'aria-current="step"')}><b>${step}</b><span>${i <= at && when(step) ? Dates.stamp(when(step)) : ""}</span></li>`)}</ol>`;
}
const mapLink = (r) => r.lat !== null && r.lat !== undefined && html`<a class="btn plain small" href="https://www.openstreetmap.org/?mlat=${r.lat}&mlon=${r.lng}#map=18/${r.lat}/${r.lng}" target="_blank" rel="noopener">${icon("pin")}Open map</a>`;
const reportFacts = (r, photo) => html`<p class="said">${r.description}</p>
  ${photo && html`<img class="photo" src="${photo}" alt="Photo sent with the report">`}
  <dl class="facts"><div><dt>Area</dt><dd>${areaName(r.area_id)}</dd></div><div><dt>Location</dt><dd>${r.location_text}</dd></div><div><dt>Sent</dt><dd>${Dates.stamp(r.created_at)}</dd></div><div><dt>Code</dt><dd>${r.code}</dd></div></dl>${mapLink(r)}`;
const reportHistory = (updates) => updates.length > 0 && html`<h3>Updates</h3><ul class="lines">${updates.map((u) => html`<li><div>${u.note || "Status changed"}<span>${Dates.stamp(u.created_at)}</span></div>${badge(u.status)}</li>`)}</ul>`;
async function loadReport(r) {
  // A missing photo should not hide the rest of the report
  const [updates, photo] = await Promise.all([api.updates(r.id), api.photoUrl(r).catch(() => null)]);
  return { updates, photo };
}
// A report in a list. The same look in both sites.
const reportCard = (r, extra) => html`<li><button type="button" class="card" data-report="${r.id}"><span class="card-icon ${STATUS_CLASS[r.status]}">${categoryIcon(r.category)}</span>
  <span class="grow"><b>${r.category}</b><span>${areaName(r.area_id)}, ${r.location_text}</span><span>${extra || Dates.stamp(r.created_at)}</span></span>${badge(r.status)}</button></li>`;
const emptyBox = (name, title, text, action) => html`<div class="empty">${icon(name)}<b>${title}</b><p>${text}</p>${action}</div>`;

/* ---------- Start-up and navigation ---------- */

// user.js fills APPS.user and admin.js fills APPS.admin:
// { home(), menu(), pages: { name: { title, short, icon, draw, open } }, login, wanted code }
const APPS = {};
const config = window.CLEANTRACK_CONFIG || {};
let api;
let app;
let afterLogin = null; // the page to return to after logging in
let openCode = "";     // a report code to open on the next page
let drawing = 0;

const user = () => api.user();
const isRole = (role) => Boolean(user() && user().role === role);
const isStaff = () => isRole("official") || isRole("collector");
const appName = () => document.body.dataset.app;

const sharedPages = {
  login: { title: "Log in", draw: (view) => app.login(view), open: true, bare: true },
  account: { title: "Account", draw: drawAccount },
  notifications: { title: "Notifications", draw: drawNotifications },
};
const pages = () => ({ ...sharedPages, ...app.pages });
const pageName = () => { const name = location.hash.slice(1); return pages()[name] ? name : app.home(); };
function go(name) { if (pageName() === name && location.hash) route(); else location.hash = name; }
const redirect = (name) => location.replace("#" + name);

async function start() {
  app = APPS[appName()];
  $("#foot-place").textContent = [config.barangay, config.town].filter(Boolean).join(", ");
  try {
    if (typeof createPreviewApi === "function") api = createPreviewApi();
    else {
      const problem = configProblem(config);
      if (problem) return fail("Connect your database", problem);
      api = createSupabaseApi(config);
    }
    await api.init();
  } catch (error) { return fail("CleanTrack could not connect", error.message); }
  addEventListener("hashchange", route);
  await route();
  // Check for new notifications every minute while the page is open
  setInterval(() => { if (!document.hidden) drawHeader(); }, 60000);
}

function fail(title, message) {
  show($("#main"), html`<section class="wrap page narrow"><h1>${title}</h1><p>${message}</p><button type="button" class="btn" onclick="location.reload()">Try again</button></section>`);
}

async function route() {
  const ticket = ++drawing;
  if (dialog.open) dialog.close();
  const name = pageName(), page = pages()[name], main = $("#main");
  document.title = `${page.title} | CleanTrack${appName() === "admin" ? " Admin" : ""}`;
  if (page.bare && user() && app.allowed()) return redirect(app.home());
  if (!page.open && !user()) { afterLogin = name; return redirect("login"); }
  document.body.classList.toggle("bare", Boolean(page.bare) || (Boolean(user()) && !app.allowed()));
  main.setAttribute("aria-busy", "true");
  // Draw off screen first so a slow connection never leaves a half page
  const view = document.createElement("div");
  view.className = "view";
  try {
    if (user() && !app.allowed()) app.refuse(view);
    else {
      areas = (await api.areas()).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
      await page.draw(view);
    }
  } catch (error) {
    show(view, html`<section class="wrap page narrow"><h1>${page.title}</h1><p>${error.message}</p><button type="button" class="btn" data-retry>Try again</button></section>`);
    $("[data-retry]", view).onclick = route;
  }
  if (ticket !== drawing) return; // another page was opened meanwhile
  main.removeAttribute("aria-busy");
  main.replaceChildren(view);
  scrollTo(0, 0);
  await drawHeader();
}

async function drawHeader() {
  const current = pageName(), menu = document.body.classList.contains("bare") ? [] : app.menu();
  show($("#nav"), menu.map((name) => { const p = app.pages[name];
    return html`<a href="#${name}" class="${p.main ? "main-action" : ""}" ${attr(current === name, 'aria-current="page"')}>${icon(p.icon)}<span class="long">${p.title}</span><span class="short">${p.short || p.title}</span></a>`; }));
  $("#nav").hidden = !menu.length;
  let unread = 0;
  if (user() && app.allowed()) { try { unread = (await api.notifications()).filter((n) => !n.read).length; } catch { /* the page shows its own errors */ } }
  if (current !== pageName()) return;
  const me = user();
  show($("#actions"), !me || !app.allowed() ? app.guestActions() : html`
    ${app.extraActions()}
    <a class="icon-btn" href="#notifications" aria-label="${unread ? `Notifications, ${unread} unread` : "Notifications"}">${icon("bell")}${unread > 0 && html`<b class="count">${unread > 9 ? "9+" : unread}</b>`}</a>
    <a class="icon-btn" href="#account" aria-label="Account of ${me.full_name || me.email}">${icon("user")}</a>`);
  if (window.drawPreviewBar) drawPreviewBar();
}

async function logOut() {
  await api.signOut();
  afterLogin = null;
  memory.set("draft", null);
  toast("Logged out");
  go(appName() === "admin" ? "login" : "home");
}

/* ---------- Log in ---------- */

// The log in form both sites use. fits() says if the account belongs on this site.
function loginForm({ title, text, fits, wrong, extra, side }) {
  return (view) => {
    show(view, html`<section class="login"><div class="login-art" aria-hidden="true">${side}</div><div class="login-box">
      <h1>${title}</h1><p>${text}</p>
      <form id="login-form" class="form" novalidate>
        ${field("l-email", "Email", html`<input id="l-email" type="email" inputmode="email" autocomplete="username" autocapitalize="none" placeholder="name@example.com">`)}
        ${passwordField("l-pass", "Password")}
        <p class="form-error" role="alert"></p>
        <button class="btn big">${icon("login")}Log in</button>
      </form>${extra}</div></section>`);
    const form = $("#login-form", view);
    form.onsubmit = (e) => {
      e.preventDefault();
      if (!check(form, [["l-email", /.+@.+\..+/.test(valueOf(form, "l-email")), "Type your email address."], ["l-pass", $("#l-pass", form).value !== "", "Type your password."]])) return;
      submit(form, "Logging in", async () => {
        await api.signIn(valueOf(form, "l-email"), $("#l-pass", form).value);
        if (!fits()) { await api.signOut(); throw new Error(wrong); }
        loggedIn();
      });
    };
  };
}
function loggedIn() {
  const next = afterLogin && pages()[afterLogin] ? afterLogin : app.home();
  afterLogin = null;
  toast(`Welcome, ${(user().full_name || user().email).split(" ")[0]}`);
  go(next);
}

/* ---------- Account ---------- */

async function drawAccount(view) {
  const me = user(), role = { resident: "Resident", collector: "Garbage collector", official: "Barangay official" }[me.role];
  show(view, html`<section class="wrap page narrow"><h1>My account</h1><p>${me.email}</p><p>${role}, joined ${Dates.day(me.created_at)}</p>
    <form id="profile-form" class="form" novalidate>${personFields(me)}<p class="form-error" role="alert"></p><button class="btn big">${icon("check")}Save changes</button></form>
    <h2>Change password</h2><form id="pass-form" class="form" novalidate>${newPasswordFields("n-pass", "New password")}<p class="form-error" role="alert"></p><button class="btn plain big">Change password</button></form>
    <h2>Log out</h2><button type="button" class="btn plain big" id="out">${icon("logout")}Log out</button>
    ${appName() === "admin" && html`<p class="swap"><a href="index.html">Open the user site</a></p>`}</section>`);
  const form = $("#profile-form", view), pass = $("#pass-form", view);
  form.onsubmit = (e) => { e.preventDefault(); if (check(form, personRules(form))) submit(form, "Saving", async () => {
    const values = personValues(form);
    await api.updateProfile(values);
    if (values.areaId) memory.set("area", values.areaId);
    toast("Changes saved");
  }); };
  pass.onsubmit = (e) => { e.preventDefault(); if (check(pass, newPasswordRules(pass, "n-pass"))) submit(pass, "Changing", async () => {
    await api.changePassword($("#n-pass", pass).value); pass.reset(); $(".match", pass).textContent = ""; toast("Password changed");
  }); };
  $("#out", view).onclick = (e) => press(e.currentTarget, logOut);
}

/* ---------- Notifications ---------- */

async function drawNotifications(view) {
  const rows = await api.notifications();
  show(view, html`<section class="wrap page narrow"><h1>Notifications</h1>
    ${rows.length ? html`<ul class="news">${rows.map((n) => html`<li><b>${n.title}</b>${!n.read && html`<em>New</em>`}<p>${n.body}</p><span>${Dates.stamp(n.created_at)}</span>${n.link && html`<button type="button" class="btn plain small" data-code="${n.link}">View report</button>`}</li>`)}</ul>`
      : emptyBox("bell", "Nothing yet", "Updates about reports and announcements will show here.")}</section>`);
  $$("[data-code]", view).forEach((b) => { b.onclick = () => { openCode = b.dataset.code; go("reports"); }; });
  if (rows.some((n) => !n.read)) await api.markRead();
}

/* ---------- The bin drawing ---------- */

function binSvg(full) {
  return new Safe(`<svg viewBox="0 0 60 78" aria-hidden="true"><g class="lid"><path d="M23 12V7h14v5" fill="none" stroke="currentColor" stroke-width="4"/><rect x="5" y="12" width="50" height="9" rx="3" fill="currentColor"/></g>
    ${full ? '<g class="trash"><circle cx="21" cy="25" r="8"/><circle cx="35" cy="23" r="10"/><circle cx="44" cy="27" r="6"/></g>' : ""}
    <path d="M9 26h42l-5 48a4 4 0 0 1-4 4H18a4 4 0 0 1-4-4z" fill="currentColor"/><path class="ribs" d="M22 35l2 33M30 35v33M38 35l-2 33" fill="none" stroke-width="3" stroke-linecap="round"/></svg>`);
}
