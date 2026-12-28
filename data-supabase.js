// Everything the site reads from and saves to your Supabase project.

// Accepts the Project URL, the dashboard link or only the project ID.
function projectUrl(raw) {
  const text = String(raw || "").trim().replace(/^["']|["']$/g, "");
  const id = (text.match(/supabase\.com\/dashboard\/project\/([a-z0-9]{15,30})/) || text.match(/([a-z0-9]{15,30})\.supabase\.co/) || text.match(/^([a-z0-9]{15,30})$/) || [])[1];
  if (id) return `https://${id}.supabase.co`;
  return (text.match(/^https?:\/\/[^/]+/) || [""])[0];
}

// Looks for the usual mistakes in config.js. Returns a message, or "" if it looks fine.
function configProblem(config) {
  const raw = String(config.supabaseUrl || "").trim(), key = String(config.supabaseKey || "").trim();
  const url = projectUrl(raw);
  if (!raw && !key) return "Open config.js and fill in supabaseUrl and supabaseKey from your Supabase project.";
  if (!url || /abcdefgh|your-project/i.test(raw) || /^https:\/\/(www\.)?supabase\.com$/.test(url))
    return "supabaseUrl in config.js is not your Project URL. It looks like https://yourprojectid.supabase.co. In Supabase, open your project and press Connect to copy it.";
  if (!key) return "supabaseKey in config.js is empty. In Supabase, open Settings, API Keys, and copy the publishable key.";
  let role = "";
  try { role = JSON.parse(atob(key.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).role; } catch { /* not that kind of key */ }
  if (/^sb_secret_/.test(key) || role === "service_role")
    return "config.js has a secret key in it. Anyone who has it can read and change your whole database. Replace it with the publishable key, then delete the secret key in Supabase under Settings, API Keys.";
  if (!/^sb_publishable_/.test(key) && !role) return "supabaseKey in config.js is not a publishable key. The right one starts with sb_publishable_.";
  return "";
}

function createSupabaseApi(config) {
  const url = projectUrl(config.supabaseUrl);
  const client = supabase.createClient(url, config.supabaseKey.trim());
  let profile = null;

  // Every Supabase call returns { data, error }. This turns errors into messages.
  async function run(query) {
    const { data, error } = await query;
    if (error) throw new Error(friendly(error));
    return data;
  }

  // Supabase returns at most 1,000 rows at a time, so ask again until all are here.
  async function runAll(query) {
    const rows = [];
    for (let from = 0; ; from += 1000) {
      const page = await run(query().range(from, from + 999));
      rows.push(...page);
      if (page.length < 1000) return rows;
    }
  }

  function friendly(error) {
    const text = error.message || "Something went wrong.";
    if (/invalid login credentials/i.test(text)) return "That email and password do not match an account.";
    if (/already registered/i.test(text)) return "That email already has an account. Log in instead.";
    if (/email not confirmed/i.test(text)) return "Confirm your email first. Check your inbox for the link.";
    if (/not authorized|sending confirmation|rate limit/i.test(text))
      return "Supabase could not send the confirmation email. The site owner must turn off Confirm email in Supabase (Authentication, Sign In / Providers, Email).";
    if (/failed to fetch|networkerror|load failed/i.test(text))
      return `Could not reach ${url}. Check your internet. If it still fails, check supabaseUrl in config.js, see if the project is paused in Supabase, and turn off any ad blocker or Brave Shields for this site.`;
    if (/invalid api key|no api key/i.test(text)) return "Supabase did not accept the key. Copy the publishable key again into config.js.";
    if (/schema cache|does not exist|permission denied for/i.test(text))
      return "The database is not up to date. Run the newest schema.sql in the Supabase SQL Editor.";
    if (/duplicate key/i.test(text)) return "That name is already on the list.";
    return text;
  }

  async function loadProfile() {
    const { data } = await client.auth.getSession();
    const account = data.session && data.session.user;
    profile = account
      ? await run(client.from("profiles").select("*").eq("id", account.id).maybeSingle())
      : null;
    // The account was deleted, or it was made before schema.sql was run.
    if (account && !profile) await client.auth.signOut({ scope: "local" });
    return profile;
  }

  return {
    // Accounts
    user: () => profile,
    init: loadProfile,
    async signUp({ name, email, password, phone, address, areaId }) {
      const data = await run(client.auth.signUp({
        email, password,
        options: {
          data: { full_name: name, phone, address, area_id: String(areaId || "") },
          emailRedirectTo: location.origin + location.pathname,
        },
      }));
      if (!data.session) return "confirm";
      await loadProfile();
      if (!profile) throw new Error("The database is not up to date. Run the newest schema.sql in the Supabase SQL Editor.");
      return "logged-in";
    },
    async signIn(email, password) {
      await run(client.auth.signInWithPassword({ email, password }));
      await loadProfile();
      if (!profile) throw new Error("This account has no profile. Create the account again.");
    },
    async signOut() {
      await client.auth.signOut({ scope: "local" });
      profile = null;
    },
    async updateProfile({ name, phone, address, areaId }) {
      await run(client.from("profiles").update({ full_name: name, phone: phone || null, address: address || null, area_id: areaId || null }).eq("id", profile.id));
      await loadProfile();
    },
    changePassword: (password) => run(client.auth.updateUser({ password })),

    // Schedules
    areas: () => run(client.from("areas").select("id, name")),
    schedules: () => run(client.from("schedules")
      .select(profile ? "*" : "id, area_id, weekday, start_time, end_time, waste_types")
      .order("weekday").order("start_time")),
    runs: (date) => run(client.from("collection_runs").select("*").eq("run_date", date)),
    setRun: (scheduleId, status, note) =>
      run(client.rpc("update_collection", { p_schedule_id: scheduleId, p_status: status, p_note: note || null })),
    addSchedules: (rows) => run(client.from("schedules").insert(rows)),
    updateSchedule: (id, values) => run(client.from("schedules").update(values).eq("id", id)),
    deleteSchedule: (id) => run(client.from("schedules").delete().eq("id", id)),
    addAreas: (names) => run(client.from("areas").insert(names.map((name) => ({ name })))),
    renameArea: (id, name) => run(client.from("areas").update({ name }).eq("id", id)),
    deleteArea: (id) => run(client.from("areas").delete().eq("id", id)),

    // Reports. The database only gives a resident their own; officials get all.
    myReports: () => runAll(() => client.from("reports").select("*").eq("reporter_id", profile.id).order("id", { ascending: false })),
    allReports: () => runAll(() => client.from("reports").select("*, reporter:profiles(id, full_name, email, phone, address)").order("id", { ascending: false })),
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
    announcements: () => run(client.from("announcements").select("*").order("created_at", { ascending: false }).limit(50)),
    postAnnouncement: ({ title, body, areaId }) => run(client.from("announcements").insert({ title, body, area_id: areaId || null })),
    deleteAnnouncement: (id) => run(client.from("announcements").delete().eq("id", id)),
    notifications: () => run(client.from("notifications").select("*").order("created_at", { ascending: false }).limit(50)),
    markRead: () => run(client.from("notifications").update({ read: true }).eq("read", false)),

    // People. Only officials get more than their own row.
    people: () => runAll(() => client.from("profiles").select("*").order("created_at", { ascending: false }).order("id")),
    setRole: (id, role) => run(client.rpc("set_user_role", { p_user_id: id, p_role: role })),
  };
}
