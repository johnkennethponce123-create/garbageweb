// The admin site for barangay officials and garbage collectors.
// Officials see every user and every report. The database checks the role too.

/* ---------- Overview ---------- */

async function drawOverview(view) {
  const [reports, schedules, runs, people] = await Promise.all([api.allReports(), api.schedules(), api.runs(Dates.today()), api.people()]);
  const count = (status) => reports.filter((r) => r.status === status).length;
  const waiting = reports.filter((r) => r.status === "Pending").reverse(); // oldest first
  const today = schedules.filter((s) => s.weekday === Dates.weekday(Dates.today()));
  const who = (id) => { const p = people.find((x) => x.id === id); return p ? p.full_name || p.email : "No collector assigned"; };
  const setup = [["Add your areas or puroks", areas.length > 0], ["Add the collection days", schedules.length > 0], ["Give a collector access under Users (optional)", people.some((p) => p.role === "collector")]];
  show(view, html`<section class="wrap page"><h1>Overview</h1>
    ${(!areas.length || !schedules.length) && html`<div class="call"><h2>Set up your barangay</h2><ul class="setup">${setup.map(([label, done]) => html`<li class="${done ? "done" : ""}">${icon(done ? "check" : "plus")}${label}</li>`)}</ul><a class="btn big" href="#schedule">${icon("schedule")}Set up areas and schedule</a></div>`}
    <div class="totals">${STEPS.map((s) => html`<button type="button" class="total ${STATUS_CLASS[s]}" data-status="${s}"><b>${count(s)}</b><span>${s}</span></button>`)}</div>
    <a class="people-line" href="#users">${icon("people")}<span class="grow"><b>${plural(people.length, "user")}</b> with an account</span>${icon("chevron")}</a>
    <div class="two-col"><section><h2>Waiting the longest</h2>
      ${waiting.length ? html`<ul class="cards">${waiting.slice(0, 5).map((r) => reportCard(r, `Sent ${Dates.stamp(r.created_at)}`))}</ul>` : emptyBox("check", "Nothing is waiting", "New reports from residents will show here.")}</section>
    <section><h2>Collection today</h2>
      ${today.length ? html`<ul class="lines">${today.map((s) => { const run = runs.find((x) => x.schedule_id === s.id);
        return html`<li><div><b>${areaName(s.area_id)}, ${Dates.time(s.start_time)}</b><span>${who(s.collector_id)}</span>${run && run.note && html`<span>${run.note}</span>`}</div>${badge(run ? run.status : "Scheduled")}</li>`; })}</ul>` : emptyBox("truck", "No collection today", "Nothing is scheduled for today.")}</section></div></section>`);
  $$("[data-status]", view).forEach((b) => { b.onclick = () => { Object.assign(reportFilter, { status: b.dataset.status, area: "", words: "" }); go("reports"); }; });
  $$("[data-report]", view).forEach((b) => { b.onclick = () => press(b, () => reviewReport(reports.find((r) => r.id === Number(b.dataset.report)))); });
}

/* ---------- All reports ---------- */

const reportFilter = { status: "", area: "", words: "" };
const senderName = (r) => r.reporter ? r.reporter.full_name || r.reporter.email : "Deleted account";

async function drawAllReports(view) {
  const reports = await api.allReports();
  show(view, html`<section class="wrap page"><div class="page-head"><h1>Reports</h1>${reports.length > 0 && !window.drawPreviewBar && html`<button type="button" class="btn plain small" id="csv">${icon("download")}Download</button>`}</div>
    <div class="chips" role="group" aria-label="Filter by status">${["", ...STEPS].map((s) => html`<button type="button" class="chip" data-status="${s}">${s || "All"} ${s ? reports.filter((r) => r.status === s).length : reports.length}</button>`)}</div>
    <div class="filters">${field("f-words", "Search", html`<input id="f-words" type="search" value="${reportFilter.words}" placeholder="Name or code" autocomplete="off">`)}
      ${field("f-area", "Area", html`<select id="f-area">${option("", "All areas", !reportFilter.area)}${areaOptions(Number(reportFilter.area))}</select>`)}</div>
    <ul class="cards" id="rows"></ul></section>`);
  let rows = [];
  const draw = () => {
    $$("[data-status]", view).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.status === reportFilter.status)));
    const words = reportFilter.words.trim().toLowerCase();
    rows = reports.filter((r) => (!reportFilter.status || r.status === reportFilter.status) && (!reportFilter.area || r.area_id === Number(reportFilter.area))
      && (!words || `${r.code} ${r.category} ${r.location_text} ${r.description} ${senderName(r)}`.toLowerCase().includes(words)));
    show($("#rows", view), rows.length ? rows.slice(0, shown).map((r) => reportCard(r, `${senderName(r)}, ${Dates.stamp(r.created_at)}`))
      : html`<li>${emptyBox("list", reports.length ? "No reports match" : "No reports yet", reports.length ? "Change the status, area or search words." : "Reports from residents will show here.")}</li>`);
    if (rows.length > shown) { $("#rows", view).insertAdjacentHTML("beforeend", `<li><button type="button" class="btn plain big" id="more">Show more</button></li>`); $("#more", view).onclick = () => { shown += 50; draw(); }; }
    $$("[data-report]", view).forEach((b) => { b.onclick = () => press(b, () => reviewReport(reports.find((r) => r.id === Number(b.dataset.report)))); });
  };
  let shown = 50;
  $$("[data-status]", view).forEach((b) => { b.onclick = () => { reportFilter.status = b.dataset.status; draw(); }; });
  $("#f-area", view).onchange = (e) => { reportFilter.area = e.target.value; draw(); };
  $("#f-words", view).oninput = (e) => { reportFilter.words = e.target.value; draw(); };
  if ($("#csv", view)) $("#csv", view).onclick = () => downloadReports(rows);
  draw();
  if (openCode) {
    const wanted = reports.find((r) => r.code === openCode);
    openCode = "";
    if (wanted) setTimeout(() => reviewReport(wanted).catch((e) => toast(e.message)), 0); else toast("That report was deleted.");
  }
}

// Saves the reports on screen as a file that opens in Excel
function downloadReports(rows) {
  // A cell that starts with = + - or @ could run as a formula, so it gets a ' in front
  const cell = (v) => { const t = String(v === null || v === undefined ? "" : v); return `"${(/^[=+\-@\t\r]/.test(t) ? "'" + t : t).replace(/"/g, '""')}"`; };
  const lines = [["Code", "Status", "Problem", "Area", "Location", "Description", "Sent", "Sent by", "Mobile", "Email"],
    ...rows.map((r) => [r.code, r.status, r.category, areaName(r.area_id), r.location_text, r.description, Dates.stamp(r.created_at), senderName(r), r.reporter && showPhone(r.reporter.phone), r.reporter && r.reporter.email])];
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob(["\ufeff" + lines.map((l) => l.map(cell).join(",")).join("\r\n")], { type: "text/csv" }));
  link.download = `cleantrack-reports-${Dates.today()}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

const contactButtons = (p) => html`<div class="actions two">${p.phone && html`<a class="btn plain" href="tel:${p.phone}">${icon("phone")}Call</a>`}<a class="btn plain" href="mailto:${p.email}">${icon("mail")}Email</a></div>`;
const NOTES = ["A team has been assigned.", "It will be collected on the next schedule.", "The area has been cleaned. Thank you for reporting."];

async function reviewReport(r) {
  const { updates, photo } = await loadReport(r), p = r.reporter;
  openDialog(r.category, html`<p class="now">${badge(r.status)}</p>${reportFacts(r, photo)}
    <h3>Sent by</h3>${p ? html`<p><b>${p.full_name || "No name"}</b></p><p>${showPhone(p.phone) || "No mobile number"}</p><p class="wrap-any">${p.email}</p>${p.address && html`<p>${p.address}</p>`}${contactButtons(p)}` : html`<p>This account was deleted.</p>`}
    ${reportHistory(updates)}
    <form id="status-form" class="form"><h3>Update this report</h3>
      ${choices("u-status", "Status", STEPS.map((s) => [s, s]), { picked: [r.status], cls: "three" })}
      ${field("u-note", "Message to the resident (optional)", html`<div class="phrases">${NOTES.map((n) => html`<button type="button" class="chip" data-note="${n}">${icon("plus")}${n}</button>`)}</div><textarea id="u-note" rows="3" maxlength="500"></textarea>`)}
      <p class="form-error" role="alert"></p>
      <div class="actions"><button class="btn big">${icon("check")}Save update</button><button type="button" class="btn quiet" id="remove">${icon("trash")}Delete report</button></div></form>`);
  const form = $("#status-form"), note = $("#u-note");
  $$("[data-note]", form).forEach((b) => { b.onclick = () => { note.value = b.dataset.note; }; });
  form.onsubmit = (e) => { e.preventDefault(); submit(form, "Saving", async () => {
    const status = picked(form, "u-status")[0], text = note.value.trim();
    if (status === r.status && !text) throw new Error("Choose a new status or write a message first.");
    await api.setStatus(r.id, status, text);
    toast("Update saved. The resident was notified."); route();
  }); };
  $("#remove").onclick = () => confirmAction("Delete this report?", `${r.code} and its photo will be removed for good. Use this for spam or duplicates.`, "Delete report", async () => { await api.deleteReport(r); toast("Report deleted"); route(); });
}

/* ---------- Users ---------- */

const ROLES = [["resident", "Resident"], ["collector", "Collector"], ["official", "Official"]];
const roleName = (role) => ROLES.find(([r]) => r === role)[1];
let roleFilter = "", userWords = "";

async function drawUsers(view) {
  const [people, reports] = await Promise.all([api.people(), api.allReports()]);
  const reportsOf = (p) => reports.filter((r) => r.reporter_id === p.id);
  show(view, html`<section class="wrap page"><h1>Users</h1>
    <div class="chips" role="group" aria-label="Filter by role">${[["", "All"], ...ROLES].map(([r, l]) => html`<button type="button" class="chip" data-role="${r}">${l} ${r ? people.filter((p) => p.role === r).length : people.length}</button>`)}</div>
    ${field("u-words", "Search", html`<input id="u-words" type="search" value="${userWords}" placeholder="Name, mobile, email or area" autocomplete="off">`)}
    <ul class="cards" id="people"></ul></section>`);
  let shown = 50;
  const draw = () => {
    $$("[data-role]", view).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.role === roleFilter)));
    const words = userWords.trim().toLowerCase(), digits = words.replace(/\D/g, "");
    const rows = people.filter((p) => (!roleFilter || p.role === roleFilter)
      && (!words || `${p.full_name} ${p.email} ${p.address || ""} ${areaName(p.area_id)}`.toLowerCase().includes(words) || (digits.length > 2 && (p.phone || "").includes(digits))));
    show($("#people", view), rows.length ? rows.slice(0, shown).map((p) => html`<li><button type="button" class="card" data-id="${p.id}"><span class="card-icon">${(p.full_name || p.email || "?")[0].toUpperCase()}</span>
      <span class="grow"><b>${p.full_name || "No name"}</b><span>${areaName(p.area_id)}, ${showPhone(p.phone) || "no mobile"}</span><span>${plural(reportsOf(p).length, "report")}</span></span>${p.role === "resident" ? icon("chevron") : badge(roleName(p.role))}</button></li>`)
      : html`<li>${emptyBox("people", "No users match", "Change the role or search words.")}</li>`);
    if (rows.length > shown) { $("#people", view).insertAdjacentHTML("beforeend", `<li><button type="button" class="btn plain big" id="more">Show more</button></li>`); $("#more", view).onclick = () => { shown += 50; draw(); }; }
    $$("[data-id]", view).forEach((b) => { b.onclick = () => { const p = people.find((x) => x.id === b.dataset.id); openPerson(p, reportsOf(p)); }; });
  };
  $$("[data-role]", view).forEach((b) => { b.onclick = () => { roleFilter = b.dataset.role; draw(); }; });
  $("#u-words", view).oninput = (e) => { userWords = e.target.value; draw(); };
  draw();
}

function openPerson(p, reports) {
  const mine = p.id === user().id;
  openDialog(p.full_name || "No name", html`<dl class="facts">${[["Mobile", showPhone(p.phone) || "Not given"], ["Email", p.email], ["Area", areaName(p.area_id)], ["Address", p.address || "Not given"], ["Joined", Dates.day(p.created_at)]].map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>
    ${contactButtons(p)}
    ${mine ? html`<p class="hint">This is your own account. Another official can change your role.</p>` : html`<form id="role-form" class="form">${choices("role", "Access", ROLES, { picked: [p.role], cls: "three", hint: "Collectors update their routes. Officials see all users and reports." })}<p class="form-error" role="alert"></p><button class="btn big">Save access</button></form>`}
    <h3>${plural(reports.length, "report")}</h3>${reports.length > 0 && html`<ul class="cards">${reports.map((r) => reportCard(r))}</ul>`}`);
  $$("[data-report]", dialog).forEach((b) => { b.onclick = () => press(b, () => reviewReport(reports.find((r) => r.id === Number(b.dataset.report)))); });
  if (mine) return;
  const form = $("#role-form");
  form.onsubmit = (e) => { e.preventDefault(); submit(form, "Saving", async () => {
    const role = picked(form, "role")[0];
    if (role === p.role) throw new Error("Choose a different role first.");
    await api.setRole(p.id, role);
    toast(`${p.full_name || p.email} is now ${role === "official" ? "an official" : "a " + role}`); route();
  }); };
}

/* ---------- Schedule and areas ---------- */

async function drawAdminSchedule(view) {
  const [schedules, people] = await Promise.all([api.schedules(), api.people()]);
  const collectors = people.filter((p) => p.role === "collector");
  const nameOf = (id) => { const c = collectors.find((x) => x.id === id); return c ? c.full_name || c.email : "No collector"; };
  show(view, html`<section class="wrap page"><h1>Schedule</h1>
    <div class="actions two">${areas.length > 0 && html`<button type="button" class="btn" id="add-days">${icon("plus")}Add days</button>`}<button type="button" class="btn ${areas.length ? "plain" : ""}" id="add-areas">${icon("pin")}Add areas</button></div>
    ${areas.length ? html`<div class="area-list">${areas.map((a) => { const days = WEEK.flatMap((d) => schedules.filter((s) => s.area_id === a.id && s.weekday === d));
      return html`<section class="area"><div class="area-head"><h2>${a.name}</h2><button type="button" class="icon-btn" data-area="${a.id}" aria-label="Edit ${a.name}">${icon("edit")}</button></div>
        ${days.length ? html`<ul>${days.map((s) => html`<li><button type="button" class="slot" data-id="${s.id}"><span class="grow"><b>${DAYS[s.weekday]}, ${Dates.time(s.start_time)} to ${Dates.time(s.end_time)}</b><span>${s.waste_types.join(", ")}</span><span>${nameOf(s.collector_id)}</span></span>${icon("chevron")}</button></li>`)}</ul>` : html`<p>No collection days yet.</p>`}</section>`; })}</div>`
      : emptyBox("pin", "Start with your areas", "Add the puroks or streets that the truck visits. Then you can set their collection days.")}</section>`);

  const editDays = (s) => {
    const isNew = !s.id;
    openDialog(isNew ? "Add collection days" : `${areaName(s.area_id)}, ${DAYS[s.weekday]}`, html`<form id="days-form" class="form" novalidate>
      ${isNew ? html`${choices("d-areas", "Areas", areas.map((a) => [a.id, a.name]), { type: "checkbox", picked: areas.length === 1 ? [areas[0].id] : [], cls: "small", hint: "Choose one or more" })}${areas.length > 2 && html`<button type="button" class="btn plain small" id="all-areas">Choose all areas</button>`}` : field("d-area", "Area", html`<select id="d-area">${areaOptions(s.area_id)}</select>`)}
      ${choices("d-days", isNew ? "Days" : "Day", WEEK.map((d) => [d, DAYS[d].slice(0, 3)]), { type: isNew ? "checkbox" : "radio", picked: isNew ? [] : [s.weekday], cls: "week" })}
      <div class="pair">${field("d-start", "Start", html`<input id="d-start" type="time" value="${s.start_time.slice(0, 5)}">`)}${field("d-end", "End", html`<input id="d-end" type="time" value="${s.end_time.slice(0, 5)}">`)}</div>
      ${choices("d-types", "Waste collected", TYPES.map((t) => [t, t]), { type: "checkbox", picked: s.waste_types })}
      ${field("d-who", "Collector", html`<select id="d-who">${option("", "Not assigned", !s.collector_id)}${collectors.map((c) => option(c.id, c.full_name || c.email, c.id === s.collector_id))}</select>`, collectors.length ? null : "Give someone collector access under Users first")}
      <p class="form-error" role="alert"></p><div class="actions"><button class="btn big">${icon("check")}Save</button>${!isNew && html`<button type="button" class="btn quiet" id="d-del">${icon("trash")}Delete this day</button>`}</div></form>`);
    const form = $("#days-form");
    if ($("#all-areas", form)) $("#all-areas", form).onclick = () => { const all = $$('input[name="d-areas"]', form); all.forEach((x) => { x.checked = true; }); all[0].dispatchEvent(new Event("input", { bubbles: true })); };
    form.onsubmit = (e) => {
      e.preventDefault();
      const inAreas = isNew ? picked(form, "d-areas").map(Number) : [Number($("#d-area", form).value)], days = picked(form, "d-days").map(Number);
      const start = $("#d-start", form).value, end = $("#d-end", form).value, waste_types = picked(form, "d-types");
      if (!check(form, [...(isNew ? [["d-areas", inAreas.length > 0, "Choose at least one area."]] : []), ["d-days", days.length > 0, "Choose at least one day."],
        ["d-start", start !== "", "Set the start time."], ["d-end", end !== "" && end > start, "The end must be later than the start."], ["d-types", waste_types.length > 0, "Choose at least one type of waste."]])) return;
      submit(form, "Saving", async () => {
        const shared = { start_time: start, end_time: end, waste_types, collector_id: $("#d-who", form).value || null };
        if (isNew) {
          const rows = inAreas.flatMap((area_id) => days.map((weekday) => ({ area_id, weekday, ...shared })))
            .filter((row) => !schedules.some((x) => x.area_id === row.area_id && x.weekday === row.weekday && x.start_time.slice(0, 5) === start));
          if (!rows.length) throw new Error("Those collection days are already on the schedule.");
          await api.addSchedules(rows);
          toast(`${plural(rows.length, "collection day")} added`);
        } else { await api.updateSchedule(s.id, { area_id: inAreas[0], weekday: days[0], ...shared }); toast("Schedule saved"); }
        route();
      });
    };
    if (!isNew) $("#d-del").onclick = () => confirmAction("Delete this collection day?", `${areaName(s.area_id)} will no longer show a pickup on ${DAYS[s.weekday]}.`, "Delete", async () => { await api.deleteSchedule(s.id); toast("Collection day deleted"); route(); });
  };

  if ($("#add-days", view)) $("#add-days", view).onclick = () => editDays({ start_time: "06:00", end_time: "08:00", waste_types: [], collector_id: null });
  $$("[data-id]", view).forEach((b) => { b.onclick = () => editDays(schedules.find((s) => s.id === Number(b.dataset.id))); });

  $("#add-areas", view).onclick = () => {
    openDialog("Add areas", html`<form id="areas-form" class="form" novalidate>${field("a-names", "Area names", html`<textarea id="a-names" rows="6" placeholder="Purok 1&#10;Purok 2&#10;Purok 3"></textarea>`, "One name on each line")}<p class="form-error" role="alert"></p><button class="btn big">${icon("plus")}Add areas</button></form>`);
    const form = $("#areas-form");
    form.onsubmit = (e) => {
      e.preventDefault();
      const seen = new Set(areas.map((a) => a.name.toLowerCase()));
      const names = valueOf(form, "a-names").split("\n").map((n) => n.trim().slice(0, 60)).filter((n) => n && !seen.has(n.toLowerCase()) && seen.add(n.toLowerCase()));
      if (!check(form, [["a-names", names.length > 0, "Type at least one new area name."]])) return;
      submit(form, "Adding", async () => { await api.addAreas(names); toast(`${plural(names.length, "area")} added`); route(); });
    };
  };
  $$("[data-area]", view).forEach((b) => { b.onclick = () => {
    const id = Number(b.dataset.area);
    openDialog("Edit area", html`<form id="area-form" class="form" novalidate>${field("a-name", "Area name", html`<input id="a-name" maxlength="60" value="${areaName(id)}">`)}<p class="form-error" role="alert"></p>
      <div class="actions"><button class="btn big">${icon("check")}Save</button><button type="button" class="btn quiet" id="a-del">${icon("trash")}Delete area</button></div></form>`);
    const form = $("#area-form");
    form.onsubmit = (e) => { e.preventDefault(); if (check(form, [["a-name", valueOf(form, "a-name") !== "", "Type a name."]])) submit(form, "Saving", async () => { await api.renameArea(id, valueOf(form, "a-name")); toast("Area saved"); route(); }); };
    $("#a-del").onclick = () => confirmAction(`Delete ${areaName(id)}?`, "Its collection days will be deleted too. Reports and users from this area are kept.", "Delete area", async () => { await api.deleteArea(id); toast("Area deleted"); route(); });
  }; });
}

/* ---------- Announcements ---------- */

async function drawNews(view) {
  const rows = await api.announcements();
  show(view, html`<section class="wrap page narrow"><h1>Announcements</h1>
    <form id="news-form" class="form" novalidate>
      ${field("n-title", "Title", html`<input id="n-title" maxlength="120" placeholder="No collection on Monday">`)}
      ${field("n-body", "Message", html`<textarea id="n-body" rows="4" maxlength="1000"></textarea>`)}
      ${areas.length > 0 && field("n-area", "Send to", html`<select id="n-area"><option value="">Whole barangay</option>${areaOptions(null)}</select>`)}
      <p class="form-error" role="alert"></p><button class="btn big">${icon("send")}Post announcement</button></form>
    <h2>Posted</h2>${rows.length ? html`<ul class="news">${rows.map((n) => html`<li><b>${n.title}</b><p>${n.body}</p><span>${n.area_id ? areaName(n.area_id) : "Whole barangay"}, ${Dates.stamp(n.created_at)}</span><button type="button" class="btn quiet small" data-id="${n.id}">${icon("trash")}Delete</button></li>`)}</ul>` : emptyBox("news", "Nothing posted yet", "Residents see your announcements on their home page and in their notifications.")}</section>`);
  const form = $("#news-form", view);
  form.onsubmit = (e) => { e.preventDefault(); if (check(form, [["n-title", valueOf(form, "n-title").length >= 3, "Type a title."], ["n-body", valueOf(form, "n-body").length >= 3, "Type the message."]])) submit(form, "Posting", async () => {
    await api.postAnnouncement({ title: valueOf(form, "n-title"), body: valueOf(form, "n-body"), areaId: areas.length ? Number(valueOf(form, "n-area")) || null : null });
    toast("Announcement posted"); route();
  }); };
  $$("[data-id]", view).forEach((b) => { b.onclick = () => confirmAction("Delete this announcement?", "It will disappear from the home page. People who already got the notification keep it.", "Delete", async () => { await api.deleteAnnouncement(Number(b.dataset.id)); toast("Announcement deleted"); route(); }); });
}

/* ---------- Collector ---------- */

async function drawToday(view) {
  const [schedules, runs] = await Promise.all([api.schedules(), api.runs(Dates.today())]);
  const today = schedules.filter((s) => s.collector_id === user().id && s.weekday === Dates.weekday(Dates.today()));
  show(view, html`<section class="wrap page narrow"><h1>Today, ${Dates.long(Dates.today())}</h1>
    ${today.length ? html`<ul class="routes">${today.map((s) => {
      const run = runs.find((r) => r.schedule_id === s.id);
      return html`<li><div class="route-head"><div><b>${areaName(s.area_id)}</b><span>${Dates.time(s.start_time)} to ${Dates.time(s.end_time)}</span><span>${s.waste_types.join(", ")}</span></div>${badge(run ? run.status : "Scheduled")}</div>
        ${run && run.note && html`<p>${run.note}</p>`}
        <div class="route-btns">${[["On the way", "truck"], ["Collected", "check"], ["Not collected", "ban"]].map(([st, ic]) => html`<button type="button" class="btn ${run && run.status === st ? "" : "plain"}" data-id="${s.id}" data-status="${st}">${icon(ic)}${st}</button>`)}</div></li>`;
    })}</ul>` : emptyBox("truck", "No route today", "Your other routes are under All routes.")}</section>`);
  const save = async (id, status, note) => { await api.setRun(id, status, note); toast(`Marked as ${status.toLowerCase()}`); route(); };
  $$("[data-status]", view).forEach((b) => { b.onclick = () => {
    const id = Number(b.dataset.id), status = b.dataset.status;
    if (status !== "Not collected") return press(b, () => save(id, status, null));
    const reasons = ["The road is blocked.", "The truck broke down.", "Heavy rain or flooding.", "We will return tomorrow."];
    openDialog("Not collected", html`<form id="missed" class="form" novalidate>${field("reason", "Reason", html`<div class="phrases">${reasons.map((r) => html`<button type="button" class="chip" data-reason="${r}">${icon("plus")}${r}</button>`)}</div><textarea id="reason" rows="3" maxlength="300"></textarea>`, "Residents will see this")}<p class="form-error" role="alert"></p><button class="btn big">Save</button></form>`);
    const form = $("#missed"), text = $("#reason");
    $$("[data-reason]", form).forEach((x) => { x.onclick = () => { text.value = (text.value.trim() + " " + x.dataset.reason).trim(); }; });
    form.onsubmit = (e) => { e.preventDefault(); if (check(form, [["reason", text.value.trim().length >= 3, "Type or tap a reason."]])) submit(form, "Saving", () => save(id, status, text.value.trim())); };
  }; });
}

async function drawRoutes(view) {
  const mine = (await api.schedules()).filter((s) => s.collector_id === user().id);
  show(view, html`<section class="wrap page narrow"><h1>All routes</h1>
    ${mine.length ? WEEK.filter((d) => mine.some((s) => s.weekday === d)).map((d) => html`<h2>${DAYS[d]}</h2><ul class="lines">${mine.filter((s) => s.weekday === d).map((s) => html`<li><div><b>${areaName(s.area_id)}</b><span>${Dates.time(s.start_time)} to ${Dates.time(s.end_time)}. ${s.waste_types.join(", ")}</span></div></li>`)}</ul>`)
      : emptyBox("truck", "No routes yet", "A barangay official can assign routes to you.")}</section>`);
}

/* ---------- The admin site ---------- */

const officialPages = {
  overview: { title: "Overview", icon: "home", draw: drawOverview },
  reports: { title: "Reports", icon: "list", draw: drawAllReports },
  users: { title: "Users", icon: "people", draw: drawUsers },
  schedule: { title: "Schedule", icon: "schedule", draw: drawAdminSchedule },
  news: { title: "Announcements", short: "News", icon: "news", draw: drawNews },
};
const collectorPages = {
  today: { title: "Today", icon: "truck", draw: drawToday },
  routes: { title: "All routes", icon: "schedule", draw: drawRoutes },
};

APPS.admin = {
  get pages() { return isRole("collector") ? collectorPages : officialPages; },
  home: () => (isRole("collector") ? "today" : "overview"),
  menu: () => Object.keys(APPS.admin.pages),
  allowed: isStaff,
  refuse(view) {
    show(view, html`<section class="wrap page narrow"><h1>Admin access needed</h1><p>${user().email} is a resident account. Only barangay officials and collectors can open the admin site.</p>
      <div class="actions"><a class="btn big" href="index.html">Go to the user site</a><button type="button" class="btn plain big" id="switch">Log in with another account</button></div></section>`);
    $("#switch", view).onclick = (e) => press(e.currentTarget, logOut);
  },
  guestActions: () => html`<a class="btn small plain" href="index.html">User site</a>`,
  extraActions: () => html`<a class="side-link" href="index.html">User site</a>`,
  login: loginForm({
    title: "Admin log in", text: "For barangay officials and garbage collectors.", side: [binSvg(true), binSvg(true), binSvg(true)],
    fits: isStaff, wrong: "This is not an admin account. Residents log in on the user site.",
    extra: html`<p class="hint">Admin access is given by a barangay official. Forgot your password? Ask the person who manages the CleanTrack database.</p><p class="hint">Resident? <a href="index.html">Go to the user site</a></p>`,
  }),
};
start();
