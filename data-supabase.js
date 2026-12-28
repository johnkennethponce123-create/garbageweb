// Talks to your Supabase project. app.js calls these functions and does not
// need to know where the data comes from. data-demo.js has the same functions.

function createSupabaseApi(config) {
  const url = config.supabaseUrl.trim().replace(/^(https?:\/\/[^/]+).*$/, "$1");
  const client = supabase.createClient(url, config.supabaseKey.trim());
  let profile = null;

  // Every Supabase call returns { data, error }. This turns errors into messages.
  async function run(query) {
    const { data, error } = await query;
    if (error) throw new Error(friendly(error));
    return data;
  }

  function friendly(error) {
    const text = error.message || "Something went wrong.";
    if (/invalid login credentials/i.test(text)) return "That email and password do not match an account.";
    if (/already registered/i.test(text)) return "That email already has an account. Sign in instead.";
    if (/email not confirmed/i.test(text)) return "Confirm your email first. Check your inbox for the link.";
    if (/not authorized|sending confirmation|rate limit/i.test(text))
      return "Supabase could not send the confirmation email. The site owner can fix this: see Part 1 of the setup guide.";
    if (/failed to fetch|networkerror|load failed/i.test(text))
      return "Could not reach the database. Check your internet connection and try again.";
    if (/schema cache|does not exist/i.test(text))
      return "The database is not set up yet. Run schema.sql in Supabase (setup guide, Part 1).";
    return text;
  }

  async function loadProfile() {
    const { data } = await client.auth.getSession();
    const user = data.session && data.session.user;
    profile = user
      ? await run(client.from("profiles").select("*").eq("id", user.id).maybeSingle())
      : null;
    // The account was deleted, or it was made before schema.sql was run.
    if (user && !profile) await client.auth.signOut({ scope: "local" });
    return profile;
  }

  return {
    demo: false,

    // Accounts
    user: () => profile,
    init: loadProfile,
    async signUp({ name, email, password, areaId }) {
      const data = await run(client.auth.signUp({
        email, password,
        options: {
          data: { full_name: name, area_id: String(areaId || "") },
          emailRedirectTo: location.origin + location.pathname,
        },
      }));
      if (!data.session) return "confirm";
      await loadProfile();
      return "signed-in";
    },
    async signIn(email, password) {
      await run(client.auth.signInWithPassword({ email, password }));
      await loadProfile();
    },
    async signOut() {
      await client.auth.signOut({ scope: "local" });
      profile = null;
    },
    async updateProfile({ name, areaId }) {
      await run(client.from("profiles").update({ full_name: name, area_id: areaId || null }).eq("id", profile.id));
      await loadProfile();
    },
    changePassword: (password) => run(client.auth.updateUser({ password })),

    // Schedules
    areas: () => run(client.from("areas").select("id, name").order("name")),
    schedules: () => run(client.from("schedules")
      .select(profile ? "*" : "id, area_id, weekday, start_time, end_time, waste_types")
      .order("weekday").order("start_time")),
    runs: (date) => run(client.from("collection_runs").select("*").eq("run_date", date)),
    setRun: (scheduleId, status, note) =>
      run(client.rpc("update_collection", { p_schedule_id: scheduleId, p_status: status, p_note: note || null })),
    async saveSchedule({ id, ...values }) {
      const table = client.from("schedules");
      await run(id ? table.update(values).eq("id", id) : table.insert(values));
    },
    deleteSchedule: (id) => run(client.from("schedules").delete().eq("id", id)),
    addArea: (name) => run(client.from("areas").insert({ name })),
    deleteArea: (id) => run(client.from("areas").delete().eq("id", id)),

    // Reports
    stats: () => run(client.rpc("report_stats")),
    recent: () => run(client.rpc("recent_reports")),
    track: (code) => run(client.rpc("track_report", { p_code: code })),
    myReports: () => run(client.from("reports").select("*").eq("reporter_id", profile.id).order("created_at", { ascending: false })),
    allReports: () => run(client.from("reports").select("*, reporter:profiles(full_name, email)").order("created_at", { ascending: false })),
    updates: (reportId) => run(client.from("report_updates").select("*").eq("report_id", reportId).order("id")),
    async createReport({ photo, ...values }) {
      if (photo) {
        values.photo_path = `${profile.id}/${crypto.randomUUID()}.jpg`;
        await run(client.storage.from("report-photos").upload(values.photo_path, photo, { contentType: "image/jpeg" }));
      }
      return run(client.from("reports").insert(values).select().single());
    },
    async photoUrl(report) {
      if (!report.photo_path) return null;
      const data = await run(client.storage.from("report-photos").createSignedUrl(report.photo_path, 3600));
      return data.signedUrl;
    },
    setStatus: (id, status, note) =>
      run(client.rpc("update_report_status", { p_report_id: id, p_status: status, p_note: note || null })),
    async deleteReport(report) {
      if (report.photo_path) await run(client.storage.from("report-photos").remove([report.photo_path]));
      await run(client.from("reports").delete().eq("id", report.id));
    },

    // Announcements and notifications
    announcements: () => run(client.from("announcements").select("*").order("created_at", { ascending: false }).limit(20)),
    postAnnouncement: ({ title, body, areaId }) => run(client.from("announcements").insert({ title, body, area_id: areaId || null })),
    deleteAnnouncement: (id) => run(client.from("announcements").delete().eq("id", id)),
    notifications: () => run(client.from("notifications").select("*").order("created_at", { ascending: false }).limit(50)),
    markRead: () => run(client.from("notifications").update({ read: true }).eq("read", false)),

    // People
    people: () => run(client.from("profiles").select("*").order("full_name")),
    setRole: (id, role) => run(client.rpc("set_user_role", { p_user_id: id, p_role: role })),
  };
}
