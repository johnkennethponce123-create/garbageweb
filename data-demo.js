// Sample data for the demo. It is used while config.js has no Supabase keys,
// so you can show the whole system without a database. Changes are kept only
// in this browser.

function createDemoApi() {
  const CATEGORIES = ["Overflowing garbage bin", "Missed collection", "Improper waste disposal", "Other waste concern"];
  // category, purok, location, description, status, hours ago
  const SAMPLE_REPORTS = [
    [0, 2, "Beside the covered court", "The bin is full and bags are piling up on the sidewalk.", "Pending", 3],
    [1, 4, "Corner near the sari-sari store", "The truck did not pass our street during the last schedule.", "Pending", 9],
    [2, 1, "Vacant lot behind the chapel", "Mixed household waste was dumped on the vacant lot.", "Pending", 20],
    [0, 3, "Front of the day care center", "Two bins are overflowing and dogs are scattering the trash.", "Pending", 28],
    [3, 5, "Along the drainage canal", "Plastic bottles are blocking the canal and water is rising.", "Pending", 34],
    [1, 6, "Last house before the bridge", "Our row of houses was skipped this collection day.", "Pending", 47],
    [2, 3, "Roadside near the rice mill", "Someone leaves sacks of garbage here every night.", "Pending", 55],
    [0, 5, "Basketball court entrance", "The bin lid is broken and the bin is already full.", "Pending", 70],
    [0, 1, "Waiting shed on the main road", "The bin at the waiting shed has not been emptied.", "In Progress", 80],
    [2, 2, "Creek beside the footbridge", "Construction debris was thrown at the side of the creek.", "In Progress", 96],
    [1, 3, "Inner road past the water pump", "Collection was missed twice in our inner road.", "In Progress", 104],
    [3, 4, "Behind the multipurpose hall", "Broken fluorescent lamps were left with the regular trash.", "In Progress", 121],
    [0, 6, "Near the elementary school gate", "Overflowing bin right beside the school gate.", "In Progress", 130],
    [2, 5, "Empty lot beside the bakery", "Burning of plastic and leaves on the empty lot.", "In Progress", 150],
    [1, 2, "Second alley from the main road", "Garbage bags have been waiting since the last pickup.", "In Progress", 168],
    [0, 4, "Barangay hall parking area", "The recyclables bin is full and boxes are left outside.", "Resolved", 190],
    [2, 6, "Riverbank near the ferry steps", "Sacks of waste were left on the riverbank.", "Resolved", 214],
    [1, 1, "Street behind the health center", "The truck did not reach our street because of parked cars.", "Resolved", 236],
    [0, 2, "Talipapa side entrance", "Food waste is overflowing at the side entrance.", "Resolved", 260],
    [3, 3, "Corner of the playground", "A dead animal was left near the playground corner.", "Resolved", 285],
    [0, 5, "Tricycle terminal", "The bin at the terminal is full every afternoon.", "Resolved", 310],
    [2, 4, "Old fish pond road", "Tires and an old mattress were dumped on the road.", "Resolved", 340],
    [1, 5, "Compound beside the welding shop", "Residual waste was not collected in our compound.", "Resolved", 372],
    [0, 1, "Public market back gate", "The bin at the back gate needs a bigger container.", "Resolved", 410],
    [2, 2, "Path going to the cemetery", "Plastic bags were thrown along the path.", "Resolved", 455]
  ];
  const STORE = "cleantrack-demo-1";
  const ago = (hours) => new Date(Date.now() - hours * 3600e3).toISOString();
  const clone = (value) => JSON.parse(JSON.stringify(value));
  const newCode = () => "CT-" + Array.from({ length: 6 }, () => "0123456789ABCDEF"[Math.floor(Math.random() * 16)]).join("");

  function freshData() {
    const times = (area) => (area <= 3 ? ["06:00:00", "08:00:00"] : ["08:30:00", "10:30:00"]);
    const schedules = [];
    for (let area = 1; area <= 6; area++) {
      for (const [weekday, types] of [[1, ["Biodegradable", "Residual"]], [4, ["Recyclable", "Residual"]]]) {
        schedules.push({
          id: schedules.length + 1, area_id: area, weekday, start_time: times(area)[0], end_time: times(area)[1],
          waste_types: types, collector_id: area <= 3 ? "collector" : null,
        });
      }
    }
    const reports = SAMPLE_REPORTS.map(([category, area, location_text, description, status, hours], i) => ({
      id: i + 1, code: i === 0 ? "CT-DEMO01" : newCode(), reporter_id: [0, 8, 15].includes(i) ? "resident" : null,
      category: CATEGORIES[category], area_id: area, location_text, description, status,
      lat: null, lng: null, photo_path: null, is_sample: true, created_at: ago(hours), updated_at: ago(hours),
    }));
    const updates = [];
    for (const r of reports) {
      const hours = (Date.now() - new Date(r.created_at)) / 3600e3;
      if (r.status !== "Pending") updates.push({ id: updates.length + 1, report_id: r.id, status: "In Progress", note: "A collection team was assigned to check the area.", created_at: ago(hours * 0.7) });
      if (r.status === "Resolved") updates.push({ id: updates.length + 1, report_id: r.id, status: "Resolved", note: "The area was cleaned. Thank you for reporting.", created_at: ago(hours * 0.4) });
    }
    return {
      nextId: 1000, signedInAs: null,
      areas: [1, 2, 3, 4, 5, 6].map((n) => ({ id: n, name: "Purok " + n })),
      schedules, runs: [], reports, updates,
      people: [
        { id: "resident", full_name: "Demo Resident", email: "resident@example.com", area_id: 2, role: "resident" },
        { id: "collector", full_name: "Demo Collector", email: "collector@example.com", area_id: 1, role: "collector" },
        { id: "official", full_name: "Demo Official", email: "official@example.com", area_id: 1, role: "official" },
      ],
      announcements: [
        { id: 1, title: "Separate recyclables before Thursday", body: "Rinse bottles and cans, flatten boxes, and keep them apart from residual waste.", area_id: null, created_at: ago(26) },
      ],
      notifications: [
        { id: 1, user_id: "resident", title: "Your report is now In Progress", body: "A collection team was assigned to check the area.", link: reports[8].code, read: false, created_at: ago(5) },
        { id: 2, user_id: "resident", title: "Separate recyclables before Thursday", body: "Rinse bottles and cans, flatten boxes, and keep them apart from residual waste.", link: null, read: true, created_at: ago(26) },
        { id: 3, user_id: "official", title: "New report: Overflowing garbage bin", body: "Beside the covered court", link: "CT-DEMO01", read: false, created_at: ago(3) },
      ],
    };
  }

  let db;
  try { db = JSON.parse(localStorage.getItem(STORE)); } catch { db = null; }
  db = db || freshData();

  function save() {
    // Storage can be full or blocked. The demo then works until the page closes.
    try { localStorage.setItem(STORE, JSON.stringify(db)); } catch { /* keep going */ }
  }
  const id = () => ++db.nextId;
  const now = () => new Date().toISOString();
  const me = () => db.people.find((p) => p.id === db.signedInAs) || null;
  const newest = (rows) => clone(rows).sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  const areaName = (areaId) => (db.areas.find((a) => a.id === areaId) || {}).name || null;
  const notify = (user_id, title, body, link) =>
    db.notifications.push({ id: id(), user_id, title, body, link: link || null, read: false, created_at: now() });

  return {
    demo: true,
    signInAs(role) { db.signedInAs = role || null; save(); },
    reset() { db = freshData(); save(); },

    user: me,
    async init() { return me(); },
    async signOut() { db.signedInAs = null; save(); },
    async updateProfile({ name, areaId }) { Object.assign(me(), { full_name: name, area_id: areaId || null }); save(); },

    async areas() { return clone(db.areas).sort((a, b) => a.name.localeCompare(b.name)); },
    async schedules() { return clone(db.schedules).sort((a, b) => a.weekday - b.weekday || a.start_time.localeCompare(b.start_time)); },
    async runs(date) { return clone(db.runs.filter((r) => r.run_date === date)); },
    async setRun(schedule_id, status, note) {
      const run_date = Dates.today();
      db.runs = db.runs.filter((r) => !(r.schedule_id === schedule_id && r.run_date === run_date));
      db.runs.push({ id: id(), schedule_id, run_date, status, note: note || null, updated_at: now() });
      save();
    },
    async saveSchedule(values) {
      const old = db.schedules.find((s) => s.id === values.id);
      if (old) Object.assign(old, values); else db.schedules.push({ ...values, id: id() });
      save();
    },
    async deleteSchedule(sid) { db.schedules = db.schedules.filter((s) => s.id !== sid); save(); },
    async addArea(name) {
      if (db.areas.some((a) => a.name === name)) throw new Error("That area is already on the list.");
      db.areas.push({ id: id(), name }); save();
    },
    async deleteArea(aid) {
      db.areas = db.areas.filter((a) => a.id !== aid);
      db.schedules = db.schedules.filter((s) => s.area_id !== aid);
      for (const row of [...db.reports, ...db.people]) if (row.area_id === aid) row.area_id = null;
      save();
    },

    async stats() {
      const count = (status) => db.reports.filter((r) => r.status === status).length;
      return { pending: count("Pending"), progress: count("In Progress"), resolved: count("Resolved") };
    },
    async recent() { return newest(db.reports).slice(0, 5).map((r) => ({ ...r, area: areaName(r.area_id) })); },
    async track(code) {
      const r = db.reports.find((x) => x.code === code.trim().toUpperCase());
      return r ? { ...clone(r), area: areaName(r.area_id), history: clone(db.updates.filter((u) => u.report_id === r.id)) } : null;
    },
    async myReports() { return newest(db.reports.filter((r) => r.reporter_id === me().id)); },
    async allReports() { return newest(db.reports).map((r) => ({ ...r, reporter: db.people.find((p) => p.id === r.reporter_id) || null })); },
    async updates(reportId) { return clone(db.updates.filter((u) => u.report_id === reportId)); },
    async createReport({ photo, ...values }) {
      const photo_path = photo ? await new Promise((done) => {
        const reader = new FileReader();
        reader.onload = () => done(reader.result);
        reader.readAsDataURL(photo);
      }) : null;
      const report = { id: id(), code: newCode(), reporter_id: me().id, status: "Pending", ...values, photo_path, created_at: now(), updated_at: now() };
      db.reports.push(report);
      for (const p of db.people) if (p.role === "official") notify(p.id, "New report: " + report.category, report.location_text, report.code);
      save();
      return clone(report);
    },
    async photoUrl(report) { return report.photo_path; },
    async setStatus(rid, status, note) {
      const r = db.reports.find((x) => x.id === rid);
      r.status = status; r.updated_at = now();
      db.updates.push({ id: id(), report_id: rid, status, note: note || null, created_at: now() });
      if (r.reporter_id) notify(r.reporter_id, "Your report is now " + status, note || `${r.category}, ${r.location_text}`, r.code);
      save();
    },
    async deleteReport(report) {
      db.reports = db.reports.filter((r) => r.id !== report.id);
      db.updates = db.updates.filter((u) => u.report_id !== report.id);
      save();
    },

    async announcements() { return newest(db.announcements); },
    async postAnnouncement({ title, body, areaId }) {
      db.announcements.push({ id: id(), title, body, area_id: areaId || null, created_at: now() });
      for (const p of db.people) if (!areaId || p.area_id === areaId) notify(p.id, title, body);
      save();
    },
    async deleteAnnouncement(aid) { db.announcements = db.announcements.filter((a) => a.id !== aid); save(); },
    async notifications() { return newest(db.notifications.filter((n) => n.user_id === me().id)); },
    async markRead() { for (const n of db.notifications) if (n.user_id === me().id) n.read = true; save(); },

    async people() { return clone(db.people); },
    async setRole(pid, role) {
      db.people.find((p) => p.id === pid).role = role;
      if (role !== "collector") for (const s of db.schedules) if (s.collector_id === pid) s.collector_id = null;
      save();
    },
  };
}
