// The user site for residents. Each person sees only their own reports.
// The database enforces this too (see the security rules in schema.sql).

// The area people last looked at, else the one on their profile, else the first
function currentArea() {
  const saved = Number(memory.get("area"));
  if (areas.some((a) => a.id === saved)) return saved;
  if (user() && areas.some((a) => a.id === user().area_id)) return user().area_id;
  return areas.length ? areas[0].id : null;
}

// The next collection days for one area, skipping one that is already over today
function nextPickups(schedules, runs, areaId, limit) {
  const found = [], today = Dates.today();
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

/* ---------- Home ---------- */

async function drawHome(view) {
  const [schedules, runs, news, mine] = await Promise.all([
    api.schedules(), api.runs(Dates.today()), api.announcements(), user() ? api.myReports() : []]);
  const count = (status) => mine.filter((r) => r.status === status).length;
  show(view, html`
    <section class="hero"><div class="wrap">
      <div class="hero-top"><h1>${user() ? `Hello, ${(user().full_name || "neighbor").split(" ")[0]}` : `Garbage collection in ${config.barangay || "your barangay"}`}</h1>
        ${areas.length > 0 && html`<label class="pick">Area <select id="area">${areaOptions(currentArea())}</select></label>`}</div>
      <div id="next" aria-live="polite"></div>
    </div></section>
    <div class="wrap dash">
      <section>
        ${user() ? html`<h2>My reports</h2>
          <div class="totals">${STEPS.map((s) => html`<button type="button" class="total ${STATUS_CLASS[s]}" data-status="${s}"><b>${count(s)}</b><span>${s}</span></button>`)}</div>
          ${mine.length ? html`<ul class="cards">${mine.slice(0, 3).map((r) => reportCard(r))}</ul><a class="btn plain big" href="#reports">See all my reports</a>`
            : emptyBox("camera", "No reports yet", "When you report a waste problem, you can follow it here.")}`
          : html`<div class="call"><h2>See a waste problem?</h2><p>Create a free account, send a photo and the location, and follow what the barangay does about it.</p>
            <div class="actions"><a class="btn big" href="#signup">${icon("user")}Create an account</a><a class="btn plain big" href="#login">${icon("login")}Log in</a></div></div>`}
        ${user() && html`<a class="btn big" href="#report">${icon("camera")}Report a waste problem</a>`}
      </section>
      <section><h2>Announcements</h2><div id="news"></div></section>
    </div>`);

  function drawArea(areaId) {
    const mineDays = schedules.filter((s) => s.area_id === areaId), box = $("#next", view);
    const next = nextPickups(schedules, runs, areaId, 1)[0], today = Dates.weekday(Dates.today());
    const finished = runs.find((r) => r.status !== "On the way" && mineDays.some((s) => s.id === r.schedule_id));
    if (!mineDays.length) {
      show(box, html`<p class="next-day small">No schedule yet</p><p class="next-more last">The barangay has not added collection days${areas.length ? " for this area" : ""}. Please check again soon.</p>`);
    } else {
      show(box, html`
        <p class="next-label">${next.run ? "The truck is on the way" : "Next pickup"}</p>
        <p class="next-day">${dayLabel(next)}, <span>${Dates.time(next.start_time)}</span></p>
        <p class="next-more">${Dates.long(next.date)}, until ${Dates.time(next.end_time)}</p>
        ${finished && html`<p class="next-more">Today: ${finished.status === "Collected" ? "collection is finished." : "not collected."} ${finished.note}</p>`}
        <div class="bins" role="group" aria-label="Collection days this week">${WEEK.map((day) => {
          const full = mineDays.some((s) => s.weekday === day);
          return html`<button type="button" class="bin ${full ? "full" : ""}" data-day="${day}" aria-label="${DAYS[day]}${day === today ? ", today" : ""}, ${full ? "collection day" : "no collection"}">
            ${binSvg(full)}<span class="${day === today ? "today" : ""}">${day === today ? "Today" : DAYS[day].slice(0, 3)}</span></button>`;
        })}</div><p class="bin-note" id="bin-note" aria-live="polite"></p>`);
      const describe = (day) => {
        $$(".bin", box).forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.day) === day)));
        const slots = mineDays.filter((s) => s.weekday === day);
        $("#bin-note", box).textContent = slots.length
          ? slots.map((s) => `Bring out ${sentence(s.waste_types)} waste before ${Dates.time(s.start_time)} on ${DAYS[day]}.`).join(" ")
          : `No collection on ${DAYS[day]}. Please keep your bins inside.`;
      };
      $$(".bin", box).forEach((b) => { b.onclick = () => describe(Number(b.dataset.day)); });
      describe(next.weekday);
    }
    const visible = news.filter((n) => !n.area_id || n.area_id === areaId).slice(0, 5);
    show($("#news", view), visible.length
      ? html`<ul class="news">${visible.map((n) => html`<li><b>${n.title}</b><p>${n.body}</p><span>${Dates.stamp(n.created_at)}</span></li>`)}</ul>`
      : emptyBox("news", "No announcements", "News from the barangay will show here."));
  }
  drawArea(currentArea());
  const picker = $("#area", view);
  if (picker) picker.onchange = () => { memory.set("area", picker.value); drawArea(Number(picker.value)); };
  $$("[data-status]", view).forEach((b) => { b.onclick = () => { myFilter = b.dataset.status; go("reports"); }; });
  $$("[data-report]", view).forEach((b) => { b.onclick = () => press(b, () => openMyReport(mine.find((r) => r.id === Number(b.dataset.report)))); });
}

/* ---------- Schedule ---------- */

async function drawSchedule(view) {
  const [schedules, runs] = await Promise.all([api.schedules(), api.runs(Dates.today())]);
  show(view, html`<section class="wrap page narrow"><h1>Collection schedule</h1>
    ${!schedules.length ? emptyBox("schedule", "No schedule yet", "The barangay has not added collection days. Please check again soon.")
      : html`${field("s-area", "Area", html`<select id="s-area">${areaOptions(currentArea())}</select>`)}<h2>Every week</h2><ul class="lines" id="weekly"></ul><h2>Coming up</h2><ul class="lines" id="upcoming"></ul>`}</section>`);
  const picker = $("#s-area", view);
  if (!picker) return;
  const draw = () => {
    const areaId = Number(picker.value), mine = schedules.filter((s) => s.area_id === areaId);
    const line = (title, text, extra) => html`<li><div><b>${title}</b><span>${text}</span></div>${extra}</li>`;
    const none = line("No collection days", "None have been added for this area yet.");
    show($("#weekly", view), mine.length ? WEEK.flatMap((d) => mine.filter((s) => s.weekday === d)).map((s) => line(DAYS[s.weekday], `${Dates.time(s.start_time)} to ${Dates.time(s.end_time)}. ${s.waste_types.join(", ")}`)) : none);
    const done = runs.filter((r) => r.status !== "On the way").map((r) => ({ run: r, s: mine.find((s) => s.id === r.schedule_id) })).filter((x) => x.s);
    const next = nextPickups(schedules, runs, areaId, 5);
    show($("#upcoming", view), next.length || done.length ? html`${done.map(({ run, s }) => line(`Today, ${Dates.time(s.start_time)}`, run.note || s.waste_types.join(", "), badge(run.status)))}
      ${next.map((p) => line(`${dayLabel(p)}, ${Dates.long(p.date)}`, Dates.time(p.start_time), p.run && badge(p.run.status)))}` : none);
  };
  picker.onchange = () => { memory.set("area", picker.value); draw(); };
  draw();
}

/* ---------- Report waste ---------- */

// Tap to add these to the description, so there is less to type on a phone
const PHRASES = {
  "Overflowing garbage bin": ["The bin is full.", "Garbage is on the road.", "Animals are scattering it.", "There is a bad smell."],
  "Missed collection": ["The truck did not come on the scheduled day.", "It was also missed last time.", "The whole street was skipped."],
  "Improper waste disposal": ["Someone dumped garbage here.", "Waste is being burned.", "It is blocking the canal.", "It happens often."],
  "Other waste concern": ["There is a bad smell.", "It is blocking the road.", "It may be dangerous.", "It happens often."],
};

async function drawReport(view) {
  let draft = {};
  try { draft = JSON.parse(memory.get("draft")) || {}; } catch { /* start empty */ }
  show(view, html`<section class="wrap page narrow"><h1>Report a waste problem</h1>
    <form id="report-form" class="form" novalidate>
      ${choices("r-cat", "What is the problem?", CATEGORIES.map(([c, ic]) => [c, c, ic]), { picked: [draft.category], cls: "tiles" })}
      ${areas.length > 0 && field("r-area", "Which area?", html`<select id="r-area"><option value="">Choose the area</option>${areaOptions(draft.area || user().area_id)}</select>`)}
      ${field("r-place", "Where exactly?", html`<input id="r-place" maxlength="200" value="${draft.place}" placeholder="Street or nearest landmark" autocomplete="off">
        <button type="button" class="btn plain" id="gps">${icon("pin")}<span>Add my GPS location</span></button><p class="hint" id="gps-note" role="status"></p>`)}
      ${field("r-text", "What did you see?", html`<div class="phrases" id="phrases"></div><textarea id="r-text" rows="4" maxlength="1000" placeholder="Describe the problem and when it started">${draft.text}</textarea><p class="count-left" id="left"></p>`)}
      <div class="field"><span class="label">Photo (optional)</span><p class="hint">Only you and barangay officials can see it.</p>
        <div class="photo-btns" id="photo-btns"><label class="btn plain">${icon("camera")}Take photo<input type="file" id="r-camera" accept="image/*" capture="environment"></label><label class="btn plain">${icon("image")}Choose photo<input type="file" id="r-gallery" accept="image/*"></label></div>
        <div id="photo-box" hidden><img id="preview" class="photo" alt="Your chosen photo"><button type="button" class="btn plain" id="unphoto">${icon("trash")}Remove photo</button></div>
        <p class="field-error" id="r-photo-error" role="alert"></p></div>
      <p class="form-error" role="alert"></p>
      <button class="btn big">${icon("send")}Send report</button>
    </form></section>`);

  const form = $("#report-form", view), text = $("#r-text", form);
  let position = null, photo = null;

  const drawPhrases = () => {
    const list = PHRASES[picked(form, "r-cat")[0]] || [];
    show($("#phrases", form), list.map((p) => html`<button type="button" class="chip">${icon("plus")}${p}</button>`));
    $$("#phrases .chip", form).forEach((b, i) => { b.onclick = () => {
      if (!text.value.includes(list[i])) text.value = (text.value.trim() + " " + list[i]).trim();
      text.dispatchEvent(new Event("input", { bubbles: true }));
    }; });
  };
  const keepDraft = () => {
    $("#left", form).textContent = text.value.length > 800 ? `${1000 - text.value.length} characters left` : "";
    memory.set("draft", JSON.stringify({ category: picked(form, "r-cat")[0], area: areas.length ? Number($("#r-area", form).value) : null, place: $("#r-place", form).value, text: text.value }));
  };
  form.addEventListener("input", (e) => { if (e.target.name === "r-cat") drawPhrases(); keepDraft(); });
  drawPhrases();

  const gps = $("#gps", form), note = $("#gps-note", form);
  gps.onclick = () => {
    if (position) { position = null; note.textContent = ""; $("span", gps).textContent = "Add my GPS location"; return; }
    if (!navigator.geolocation) { note.textContent = "This browser cannot share a location. Type the landmark instead."; return; }
    note.textContent = "Finding your location…";
    navigator.geolocation.getCurrentPosition(
      (p) => { position = p.coords; note.textContent = `Location added, accurate to about ${Math.round(p.coords.accuracy)} m`; $("span", gps).textContent = "Remove GPS location"; },
      () => { note.textContent = "Location is off or blocked. Type the landmark instead."; },
      { enableHighAccuracy: true, timeout: 15000 });
  };

  const setPhoto = (blob) => {
    photo = blob;
    $("#photo-box", form).hidden = !blob; $("#photo-btns", form).hidden = Boolean(blob);
    if (blob) $("#preview", form).src = URL.createObjectURL(blob);
  };
  for (const id of ["r-camera", "r-gallery"]) $("#" + id, form).onchange = async (e) => {
    const file = e.target.files[0];
    $("#r-photo-error", form).textContent = "";
    if (!file) return;
    try { setPhoto(await shrinkPhoto(file)); } catch { $("#r-photo-error", form).textContent = "That photo could not be opened. Choose a JPG or PNG picture."; }
    e.target.value = "";
  };
  $("#unphoto", form).onclick = () => setPhoto(null);

  form.onsubmit = (e) => {
    e.preventDefault();
    const category = picked(form, "r-cat")[0], place = valueOf(form, "r-place"), description = text.value.trim();
    if (!check(form, [["r-cat", Boolean(category), "Choose what the problem is."],
      ...(areas.length ? [["r-area", valueOf(form, "r-area") !== "", "Choose the area."]] : []),
      ["r-place", place.length >= 3, "Type the street or nearest landmark."],
      ["r-text", description.length >= 10, "Describe the problem in at least 10 characters."]])) return;
    submit(form, "Sending", async () => {
      const report = await api.createReport({ category, description, location_text: place, area_id: areas.length ? Number(valueOf(form, "r-area")) : null,
        ...(position && { lat: position.latitude, lng: position.longitude }), photo });
      memory.set("draft", null);
      show(view, html`<section class="wrap page narrow sent"><span class="big-check">${icon("check")}</span><h1>Report sent</h1>
        <p>The barangay can see it now. You will get a notification when its status changes.</p><p class="code">${report.code}</p>
        <div class="actions"><button type="button" class="btn big" id="see">See my report</button><a class="btn plain big" href="#home">Back to home</a></div></section>`);
      $("#see", view).onclick = () => { openCode = report.code; go("reports"); };
      scrollTo(0, 0);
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

/* ---------- My reports ---------- */

let myFilter = "";

async function drawMyReports(view) {
  const mine = await api.myReports();
  show(view, html`<section class="wrap page narrow"><h1>My reports</h1>
    ${mine.length ? html`<div class="chips" role="group" aria-label="Filter by status">${["", ...STEPS].map((s) => html`<button type="button" class="chip" data-status="${s}">${s || "All"} ${s ? mine.filter((r) => r.status === s).length : mine.length}</button>`)}</div><ul class="cards" id="mine"></ul>`
      : emptyBox("list", "No reports yet", "When you report a waste problem, you can follow it here.", html`<a class="btn" href="#report">${icon("camera")}Report a problem</a>`)}</section>`);
  if (!mine.length) return;
  const draw = () => {
    $$("[data-status]", view).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.status === myFilter)));
    const rows = mine.filter((r) => !myFilter || r.status === myFilter);
    show($("#mine", view), rows.length ? rows.map((r) => reportCard(r, `${r.code}, ${Dates.stamp(r.created_at)}`)) : html`<li>${emptyBox("list", `No ${myFilter.toLowerCase()} reports`, "Choose another status above.")}</li>`);
    $$("[data-report]", view).forEach((b) => { b.onclick = () => press(b, () => openMyReport(mine.find((r) => r.id === Number(b.dataset.report)))); });
  };
  $$("[data-status]", view).forEach((b) => { b.onclick = () => { myFilter = b.dataset.status; draw(); }; });
  draw();
  if (openCode) {
    const wanted = mine.find((r) => r.code === openCode);
    openCode = "";
    if (wanted) setTimeout(() => openMyReport(wanted).catch((e) => toast(e.message)), 0); else toast("That report was deleted.");
  }
}

async function openMyReport(r) {
  const { updates, photo } = await loadReport(r);
  openDialog(r.category, html`${progressSteps(r.status, r.created_at, updates)}${reportHistory(updates)}${reportFacts(r, photo)}`);
}

/* ---------- Segregation guide ---------- */

async function drawGuide(view) {
  const colorOf = (type) => WASTE_TYPES.find((t) => t.name === type).color;
  show(view, html`<section class="wrap page"><h1>Which bin does it go in?</h1>
    ${field("find", "Search an item", html`<input id="find" type="search" placeholder="Try battery, sachet or eggshell" autocomplete="off">`)}
    <ul class="items" id="items" aria-live="polite"></ul></section>
    <div class="types">${WASTE_TYPES.map((t) => html`<section style="background:${t.color}"><h2>${t.name}</h2><p class="lead">${t.summary}</p><p>${t.examples}</p><p>${t.steps}</p></section>`)}</div>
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

/* ---------- Create an account ---------- */

async function drawSignUp(view) {
  show(view, html`<section class="login"><div class="login-art" aria-hidden="true">${binSvg(true)}</div><div class="login-box"><h1>Create an account</h1><p>For residents who want to report waste problems.</p>
    <form id="signup-form" class="form" novalidate>${personFields()}
      ${field("p-email", "Email", html`<input id="p-email" type="email" inputmode="email" autocomplete="email" autocapitalize="none" placeholder="name@example.com">`, "You use this to log in")}
      ${newPasswordFields("p-pass", "Password")}
      <div class="field"><label class="agree"><input type="checkbox" id="p-agree"><span>The barangay may use my details to handle my reports and contact me about them.</span></label><p class="field-error" id="p-agree-error" role="alert"></p></div>
      <p class="form-error" role="alert"></p><button class="btn big">${icon("user")}Create account</button></form>
    <p class="swap">Already have an account? <a href="#login">Log in</a></p></div></section>`);
  const form = $("#signup-form", view);
  form.onsubmit = (e) => {
    e.preventDefault();
    const email = valueOf(form, "p-email");
    if (!check(form, [...personRules(form), ["p-email", /.+@.+\..+/.test(email), "Type your email address, like name@example.com."],
      ...newPasswordRules(form, "p-pass"), ["p-agree", $("#p-agree", form).checked, "Tick the box to continue."]])) return;
    submit(form, "Creating account", async () => {
      const result = await api.signUp({ ...personValues(form), email, password: $("#p-pass", form).value });
      if (result === "confirm") {
        show(view, html`<section class="wrap page narrow"><h1>Check your email</h1><p>We sent a link to ${email}. Open it to finish creating your account, then log in.</p><a class="btn big" href="#login">Go to log in</a></section>`);
        return;
      }
      memory.set("area", null);
      loggedIn();
    });
  };
}

/* ---------- The user site ---------- */

APPS.user = {
  home: () => "home",
  allowed: () => true,
  menu: () => ["home", "schedule", "report", "reports", "guide"],
  pages: {
    home: { title: "Dashboard", short: "Home", icon: "home", draw: drawHome, open: true },
    schedule: { title: "Schedule", icon: "schedule", draw: drawSchedule, open: true },
    report: { title: "Report Waste", short: "Report", icon: "camera", draw: drawReport, main: true },
    reports: { title: "My Reports", icon: "list", draw: drawMyReports },
    guide: { title: "Segregation Guide", short: "Guide", icon: "guide", draw: drawGuide, open: true },
    signup: { title: "Create an account", draw: drawSignUp, open: true, bare: true },
  },
  guestActions: () => pageName() === "login" || pageName() === "signup" ? html`<a class="btn small plain" href="#home">Back to site</a>` : html`<a class="btn small" href="#login">Log in</a>`,
  extraActions: () => isStaff() && html`<a class="btn small" href="admin.html">Admin</a>`,
  login: loginForm({
    title: "Log in", text: "Report waste problems and follow your reports.", side: binSvg(true),
    fits: () => !isStaff(), wrong: "This is an admin account. Use the admin site instead: the link is at the bottom of this page.",
    extra: html`<p class="swap">New here? <a href="#signup">Create an account</a></p><p class="hint">Forgot your password? Ask the barangay office to reset it.</p><p class="hint">Barangay official or collector? <a href="admin.html">Go to the admin site</a></p>`,
  }),
};
start();
