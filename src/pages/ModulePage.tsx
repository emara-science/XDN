import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { supabase, backendReady } from "../lib/supabase";
import html2pdf from "html2pdf.js";

type ModulePageProps = { titleKey: "hub" | "rankBot" | "warAlly" | "hardManagement" };
type Profile = { id: string; user_id: string; username: string; player_name: string; role: "owner" | "leader" | "admin" | "member"; preferred_language: string };
type Row = Record<string, any>;

export function ModulePage({ titleKey }: ModulePageProps) {
  const { t } = useTranslation();
  const [session, setSession] = useState<any>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (alive) { setSession(data.session); setLoading(false); }
    });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      if (alive) { setSession(next); setProfile(null); }
    });
    return () => { alive = false; data.subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!supabase || !session?.user?.id) { setProfile(null); return; }
    let alive = true;
    supabase.from("profiles").select("id,user_id,username,player_name,role,preferred_language").eq("user_id", session.user.id).single()
      .then(({ data, error: profileError }) => {
        if (!alive) return;
        if (profileError) setError("Your account profile is not ready. Contact an alliance owner.");
        else setProfile(data as Profile);
      });
    return () => { alive = false; };
  }, [session?.user?.id]);

  const signOut = async () => {
    await supabase?.auth.signOut();
    setProfile(null);
    setError("");
  };

  if (loading) return <section className="auth-shell"><p>Loading secure session…</p></section>;

  return (
    <section className="module-page">
      <Link to="/" className="back-link">← {t("backHome")}</Link>
      <div className="module-page-heading">
        <span className="eyebrow">XDN ALLIANCE PLATFORM</span>
        <h1>{t(titleKey)}</h1>
        <p>{t(titleKey + "Description")}</p>
      </div>
      {!backendReady ? (
        <div className="setup-notice">
          <strong>Backend connection required</strong>
          <p>The secure workspace is prepared, but this deployment still needs its Supabase project URL, publishable key, database migrations and username-auth function.</p>
        </div>
      ) : !session ? (
        <AuthPanel allowRegistration={titleKey === "hub"} error={error} onError={setError} />
      ) : !profile ? (
        <div className="setup-notice"><strong>Loading member profile</strong><p>{error || "Your profile is being checked against the alliance access list."}</p></div>
      ) : titleKey === "hardManagement" && profile.role !== "owner" ? (
        <div className="setup-notice"><strong>Owner access only</strong><p>Hard Management is restricted to the alliance Owner.</p><button className="secondary-button" onClick={() => void signOut()}>Sign out</button></div>
      ) : titleKey === "rankBot" && !["owner", "leader"].includes(profile.role) ? (
        <div className="setup-notice"><strong>Access restricted</strong><p>Rank Bot is available to Owner and Leader accounts only.</p><button className="secondary-button" onClick={() => void signOut()}>Sign out</button></div>
      ) : (
        <>
          <div className="member-bar">
            <div><strong>{profile.player_name}</strong><span>@{profile.username} · {profile.role.toUpperCase()}</span></div>
            <button className="secondary-button" onClick={() => void signOut()}>Sign out</button>
          </div>
          {titleKey === "hub" && <HubWorkspace profile={profile} />}
          {titleKey === "warAlly" && <WarWorkspace profile={profile} />}
          {titleKey === "rankBot" && <RankWorkspace profile={profile} />}
          {titleKey === "hardManagement" && <HardManagementWorkspace profile={profile} />}
        </>
      )}
    </section>
  );
}

function AuthPanel({ allowRegistration, error, onError }: { allowRegistration: boolean; error: string; onError: (value: string) => void }) {
  const { i18n } = useTranslation();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [playerName, setPlayerName] = useState("");
  const [ownerCode, setOwnerCode] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true); onError("");
    try {
      const { data, error: invokeError } = await supabase.functions.invoke("username-auth", {
        body: { mode, username, password, playerName, ownerCode, preferredLanguage: (i18n.resolvedLanguage || "en").split("-")[0] },
      });
      if (invokeError) throw invokeError;
      if (!data?.session) throw new Error(data?.error || "Authentication failed.");
      const { error: sessionError } = await supabase.auth.setSession(data.session);
      if (sessionError) throw sessionError;
    } catch (e) {
      onError(e instanceof Error ? e.message : "Could not connect. Try again.");
    } finally { setBusy(false); }
  }

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <span className="workspace-state">MEMBER ACCESS</span>
        <h2>{mode === "login" ? "Welcome back" : "Create member account"}</h2>
        <p>Use your alliance username and password. No email address is required.</p>
        <form onSubmit={submit} className="auth-form">
          <label>Username<input required minLength={3} maxLength={24} pattern="[A-Za-z0-9_.-]+" autoComplete="username" value={username} onChange={e => setUsername(e.target.value)} /></label>
          {mode === "register" && <label>In-game player name<input required minLength={2} maxLength={40} value={playerName} onChange={e => setPlayerName(e.target.value)} /></label>}
          {mode === "register" && <label>Owner setup code (leave blank for a member account)<input type="password" autoComplete="off" value={ownerCode} onChange={e => setOwnerCode(e.target.value)} /></label>}
          <label>Password<input required minLength={8} maxLength={128} type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} value={password} onChange={e => setPassword(e.target.value)} /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="primary-button" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}</button>
        </form>
        {allowRegistration && <button className="text-button" onClick={() => { setMode(mode === "login" ? "register" : "login"); onError(""); }}>
          {mode === "login" ? "New member? Create an account" : "Already registered? Sign in"}
        </button>}
      </div>
    </div>
  );
}

function HubWorkspace({ profile }: { profile: Profile }) {
  const { i18n } = useTranslation();
  const [tab, setTab] = useState("chat");
  const [translationNotice, setTranslationNotice] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [body, setBody] = useState("");
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const canManage = ["owner", "leader", "admin"].includes(profile.role);

  const load = useCallback(async () => {
    if (!supabase) return;
    const table = tab === "chat" ? "chat_messages" : tab === "announcements" ? "announcements" : "player_guides";
    const { data } = await supabase.from(table).select("*").order("created_at", { ascending: false }).limit(60);
    let nextRows: Row[] = data || [];
    if (tab === "chat" && nextRows.length) {
      const ids = [...new Set(nextRows.map((row: Row) => row.user_id).filter(Boolean))];
      const { data: members } = await supabase.from("profiles").select("user_id,player_name,username").in("user_id", ids);
      const memberMap = new Map<string, Row>((members || []).map((member: Row) => [member.user_id, member] as [string, Row]));
      nextRows = nextRows.map((row: Row) => ({ ...row, author: memberMap.get(row.user_id)?.player_name || "Alliance member" }));
    }
    const targetLanguage = (i18n.resolvedLanguage || "en").split("-")[0];
    const requests: Array<{ text: string; sourceLanguage: string }> = [];
    const slots: Array<{ rowIndex: number; field: "title" | "body" }> = [];
    nextRows.forEach((row: Row, rowIndex: number) => {
      const sourceLanguage = row.source_language || "en";
      if (sourceLanguage === targetLanguage) return;
      (["title", "body"] as const).forEach(field => {
        if (row[field]) { requests.push({ text: row[field], sourceLanguage }); slots.push({ rowIndex, field }); }
      });
    });
    nextRows = nextRows.map((row: Row) => ({ ...row, displayTitle: row.title, displayBody: row.body }));
    setTranslationNotice("");
    if (requests.length) {
      const results: string[] = requests.map(item => item.text);
      let failed = false;
      for (let start = 0; start < requests.length; start += 40) {
        const { data: translated, error: translationError } = await supabase.functions.invoke("translate-content", {
          body: { targetLanguage, items: requests.slice(start, start + 40) },
        });
        if (translationError || !Array.isArray(translated?.translations)) { failed = true; break; }
        translated.translations.forEach((value: string, offset: number) => { results[start + offset] = value || requests[start + offset].text; });
      }
      if (failed) setTranslationNotice("Automatic translation is temporarily unavailable; original posts are shown.");
      else slots.forEach((slot, index) => {
        if (slot.field === "title") nextRows[slot.rowIndex].displayTitle = results[index];
        else nextRows[slot.rowIndex].displayBody = results[index];
      });
    }
    setRows(nextRows);
  }, [tab, i18n.resolvedLanguage]);
  useEffect(() => {
    void load();
    if (!supabase || tab !== "chat") return;
    const channel = supabase.channel("xdn-alliance-chat")
      .on("postgres_changes", { event: "*", schema: "public", table: "chat_messages" }, () => void load())
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [load, tab]);

  async function add(event: FormEvent) {
    event.preventDefault(); if (!supabase || !body.trim()) return;
    setBusy(true);
    const table = tab === "chat" ? "chat_messages" : tab === "announcements" ? "announcements" : "player_guides";
    const payload = tab === "chat"
      ? { user_id: profile.user_id, body: body.trim(), source_language: (i18n.resolvedLanguage || profile.preferred_language || "en").split("-")[0] }
      : { author_id: profile.user_id, title: title.trim(), body: body.trim(), source_language: profile.preferred_language || "en" };
    const { error } = await supabase.from(table).insert(payload);
    setBusy(false);
    if (error) { alert(error.message); return; }
    setBody(""); setTitle(""); void load();
  }

  return <div className="data-workspace">
    <div className="tab-row">
      {["chat", "announcements", "guide"].map(item => <button key={item} className={tab === item ? "tab active" : "tab"} onClick={() => setTab(item)}>{item === "chat" ? "Alliance Chat" : item === "announcements" ? "Announcements" : "Player Guide"}</button>)}
    </div>
    {translationNotice && <p className="field-hint">{translationNotice}</p>}
    {(tab === "chat" || canManage) && <form className="composer" onSubmit={add}>
      {tab !== "chat" && <input placeholder="Title" required value={title} onChange={e => setTitle(e.target.value)} />}
      <textarea required maxLength={tab === "chat" ? 3000 : 15000} placeholder={tab === "chat" ? "Write a message…" : "Write content…"} value={body} onChange={e => setBody(e.target.value)} />
      <button className="primary-button" disabled={busy}>{busy ? "Publishing…" : tab === "chat" ? "Send message" : "Publish"}</button>
    </form>}
    <div className="feed-list">
      {rows.map(row => <article className="feed-card" key={row.id}>
        {row.title && <h3>{row.displayTitle ?? row.title}</h3>}
        {tab === "chat" && <span className="feed-author">{row.author}</span>}
        <p>{row.displayBody ?? row.body}</p><small>{new Date(row.created_at).toLocaleString()}</small>
      </article>)}
      {!rows.length && <p className="empty-state">Nothing here yet. Be the first to contribute.</p>}
    </div>
  </div>;
}

function WarWorkspace({ profile }: { profile: Profile }) {
  const [tab, setTab] = useState("diplomacy");
  const [rows, setRows] = useState<Row[]>([]);
  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");
  const [kind, setKind] = useState("ally");
  const [membershipOpen, setMembershipOpen] = useState(false);
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [busy, setBusy] = useState(false);
  const canManage = ["owner", "leader", "admin"].includes(profile.role);
  const load = useCallback(async () => {
    if (!supabase) return;
    const table = tab === "diplomacy" ? "diplomacy_entries" : tab === "calendar" ? "war_events" : "war_updates";
    const { data } = await supabase.from(table).select("*").order("created_at", { ascending: false }).limit(100);
    setRows(data || []);
  }, [tab]);
  useEffect(() => { void load(); }, [load]);

  async function add(event: FormEvent) {
    event.preventDefault(); if (!supabase || !name.trim()) return;
    setBusy(true);
    const table = tab === "diplomacy" ? "diplomacy_entries" : tab === "calendar" ? "war_events" : "war_updates";
    const payload = tab === "diplomacy"
      ? { alliance_name: name.trim(), entry_type: kind, notes, membership_open: membershipOpen, created_by: profile.user_id }
      : tab === "calendar"
        ? { title: name.trim(), description: notes, starts_at: startsAt ? new Date(startsAt).toISOString() : null, ends_at: endsAt ? new Date(endsAt).toISOString() : null, created_by: profile.user_id }
        : { title: name.trim(), body: notes, author_id: profile.user_id };
    const { error } = await supabase.from(table).insert(payload);
    setBusy(false);
    if (error) { alert(error.message); return; }
    setName(""); setNotes(""); void load();
  }

  return <div className="data-workspace">
    <div className="tab-row">
      {["diplomacy", "calendar", "updates"].map(item => <button key={item} className={tab === item ? "tab active" : "tab"} onClick={() => setTab(item)}>{item === "diplomacy" ? "Diplomacy" : item === "calendar" ? "War Calendar" : "War Updates"}</button>)}
    </div>
    {canManage && <form className="composer" onSubmit={add}>
      {tab === "diplomacy" && <select value={kind} onChange={e => setKind(e.target.value)}><option value="ally">Ally</option><option value="enemy">Enemy</option><option value="open_alliance">Open alliance</option></select>}
      <input required placeholder={tab === "diplomacy" ? "Alliance name" : "Title"} value={name} onChange={e => setName(e.target.value)} />
      {tab === "diplomacy" && <label className="inline-check"><input type="checkbox" checked={membershipOpen} onChange={e => setMembershipOpen(e.target.checked)} /> Membership is open</label>}
      {tab === "calendar" && <div className="date-fields"><label>Starts<input type="datetime-local" value={startsAt} onChange={e => setStartsAt(e.target.value)} /></label><label>Ends<input type="datetime-local" value={endsAt} onChange={e => setEndsAt(e.target.value)} /></label></div>}
      <textarea placeholder="Details / notes" value={notes} onChange={e => setNotes(e.target.value)} />
      <button className="primary-button" disabled={busy}>{busy ? "Saving…" : "Add entry"}</button>
    </form>}
    <div className="feed-list">
      {rows.map(row => <article className="feed-card" key={row.id}>
        <span className="workspace-state">{(row.entry_type || row.event_status || "UPDATE").replaceAll("_", " ").toUpperCase()}</span>
        <h3>{row.alliance_name || row.title}</h3><p>{row.notes || row.description || row.body}</p>
        {row.entry_type === "open_alliance" && <small>{row.membership_open ? "Membership open" : "Membership closed"}</small>}
        {row.starts_at && <small>{new Date(row.starts_at).toLocaleString()}{row.ends_at ? " — " + new Date(row.ends_at).toLocaleString() : ""}</small>}
      </article>)}
      {!rows.length && <p className="empty-state">No records have been added yet.</p>}
    </div>
  </div>;
}


function HardManagementWorkspace({ profile }: { profile: Profile }) {
  const [members, setMembers] = useState<Row[]>([]);
  const [settings, setSettings] = useState({ alliance_name: "XDN Alliance", default_language: "en" });
  const [busyId, setBusyId] = useState("");
  const [busySettings, setBusySettings] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    if (!supabase || profile.role !== "owner") return;
    const [memberResult, settingsResult] = await Promise.all([
      supabase.from("profiles").select("user_id,username,player_name,role,created_at").order("created_at", { ascending: true }),
      supabase.from("xdn_owner_settings").select("alliance_name,default_language").eq("singleton", true).maybeSingle(),
    ]);
    if (memberResult.error) setMessage(memberResult.error.message);
    else setMembers(memberResult.data || []);
    if (settingsResult.data) setSettings({
      alliance_name: settingsResult.data.alliance_name || "XDN Alliance",
      default_language: settingsResult.data.default_language || "en",
    });
  }, [profile.role]);
  useEffect(() => { void load(); }, [load]);

  async function changeRole(userId: string, role: string) {
    if (!supabase || userId === profile.user_id) return;
    setBusyId(userId); setMessage("");
    const { data, error } = await supabase.rpc("xdn_owner_set_member_role", { p_user_id: userId, p_role: role });
    setBusyId("");
    if (error || data !== true) { setMessage(error?.message || "Role was not changed."); return; }
    setMessage("Member rank updated.");
    void load();
  }

  async function saveSettings(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    setBusySettings(true); setMessage("");
    const { error } = await supabase.from("xdn_owner_settings").upsert({
      singleton: true, alliance_name: settings.alliance_name.trim(),
      default_language: settings.default_language, updated_by: profile.user_id, updated_at: new Date().toISOString(),
    }, { onConflict: "singleton" });
    setBusySettings(false);
    setMessage(error ? error.message : "Owner settings saved.");
  }

  return <div className="data-workspace owner-console">
    <div className="rank-intro"><span className="workspace-state">OWNER CONTROL ONLY</span><h2>Hard Management</h2><p>Only the Owner can change member ranks or alliance-wide owner settings. The Owner account itself cannot be changed from this panel.</p></div>
    {message && <p className="inline-status" role="status">{message}</p>}
    <section className="feed-card owner-settings-card">
      <h3>Owner settings</h3>
      <form className="owner-settings-form" onSubmit={saveSettings}>
        <label>Alliance display name<input required minLength={2} maxLength={80} value={settings.alliance_name} onChange={e => setSettings(s => ({ ...s, alliance_name: e.target.value }))} /></label>
        <label>Default language<select value={settings.default_language} onChange={e => setSettings(s => ({ ...s, default_language: e.target.value }))}>
          <option value="en">English</option><option value="ar">العربية</option><option value="fr">Français</option><option value="id">Bahasa Indonesia</option><option value="de">Deutsch</option><option value="ru">Русский</option><option value="tr">Türkçe</option>
        </select></label>
        <button className="primary-button" disabled={busySettings}>{busySettings ? "Saving…" : "Save owner settings"}</button>
      </form>
    </section>
    <section className="feed-card owner-members-card">
      <h3>Account rank management</h3>
      <p className="field-hint">Owner can assign Leader, Admin or Member. The Owner rank is protected and cannot be assigned or changed here.</p>
      <div className="owner-member-list">
        {members.map(member => <div className="owner-member-row" key={member.user_id}>
          <div><strong>{member.player_name}</strong><span>@{member.username}{member.role === "owner" ? " · OWNER ACCOUNT" : ""}</span></div>
          {member.role === "owner" ? <span className="owner-rank-lock">OWNER</span> :
            <select aria-label={`Rank for ${member.player_name}`} value={member.role} disabled={busyId === member.user_id} onChange={e => void changeRole(member.user_id, e.target.value)}>
              <option value="leader">Leader</option><option value="admin">Admin</option><option value="member">Member</option>
            </select>}
        </div>)}
        {!members.length && <p className="empty-state">No registered accounts yet.</p>}
      </div>
    </section>
  </div>;
}

function RankWorkspace({ profile }: { profile: Profile }) {
  const [weeks, setWeeks] = useState<Row[]>([]);
  const [selected, setSelected] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [type, setType] = useState("power_kills");
  const [huntingReport, setHuntingReport] = useState("");
  const [savedHunting, setSavedHunting] = useState<Row | null>(null);
  const [player, setPlayer] = useState("");
  const [recommendation, setRecommendation] = useState("");
  const [action, setAction] = useState("review");
  const [items, setItems] = useState<Row[]>([]);
  const [uploads, setUploads] = useState<Row[]>([]);
  const [members, setMembers] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const loadWeeks = useCallback(async () => {
    if (!supabase) return;
    const { data, error } = await supabase.from("rank_weeks").select("*").order("week_start", { ascending: false });
    if (error) { setMessage(error.message); return; }
    setWeeks(data || []);
    if (!selected && data?.[0]) setSelected(data[0].id);
  }, [selected]);
  useEffect(() => { void loadWeeks(); }, [loadWeeks]);

  const loadWeekData = useCallback(async () => {
    if (!supabase || !selected) return;
    const [recommendations, evidence, reports, memberResult] = await Promise.all([
      supabase.from("rank_recommendations").select("*").eq("week_id", selected).order("created_at", { ascending: false }),
      supabase.from("rank_uploads").select("*").eq("week_id", selected).order("created_at", { ascending: false }),
      supabase.from("rank_week_reports").select("*").eq("week_id", selected).eq("report_type", "hunting").order("created_at", { ascending: false }).limit(1),
      supabase.from("profiles").select("player_name,username,role,created_at").order("player_name", { ascending: true }),
    ]);
    setItems(recommendations.data || []);
    setUploads(evidence.data || []);
    setMembers(memberResult.data || []);
    const latest = reports.data?.[0] || null;
    setSavedHunting(latest);
    setHuntingReport(latest?.body || "");
  }, [selected]);
  useEffect(() => { void loadWeekData(); }, [loadWeekData]);

  async function createWeek() {
    if (!supabase) return;
    setBusy(true); setMessage("");
    const start = new Date(); start.setHours(12,0,0,0);
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    const end = new Date(start); end.setDate(end.getDate() + 6);
    const { data, error } = await supabase.from("rank_weeks").insert({
      week_start: start.toISOString().slice(0,10), week_end: end.toISOString().slice(0,10), created_by: profile.user_id,
    }).select().single();
    setBusy(false);
    if (error) { setMessage(error.message); return; }
    setSelected(data.id); setMessage("New reporting week created."); void loadWeeks();
  }

  async function upload() {
    if (!supabase || !selected || !file) return;
    if (file.size > 15 * 1024 * 1024) { setMessage("Each file must be 15 MB or smaller."); return; }
    setBusy(true); setMessage("");
    const path = `weeks/${selected}/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const { error: storageError } = await supabase.storage.from("rank-evidence").upload(path, file, { upsert: false });
    if (storageError) { setBusy(false); setMessage(storageError.message); return; }
    const { error } = await supabase.from("rank_uploads").insert({ week_id: selected, evidence_type: type, storage_path: path, uploaded_by: profile.user_id });
    setBusy(false);
    if (error) { setMessage(error.message); return; }
    setFile(null); setMessage("Evidence uploaded successfully."); void loadWeekData();
  }

  async function saveHunting(event: FormEvent) {
    event.preventDefault();
    if (!supabase || !selected || !huntingReport.trim()) return;
    setBusy(true); setMessage("");
    const { error } = await supabase.from("rank_week_reports").insert({
      week_id: selected, report_type: "hunting", body: huntingReport.trim(), created_by: profile.user_id,
    });
    setBusy(false);
    if (error) { setMessage(error.message); return; }
    setMessage("Hunting report saved."); void loadWeekData();
  }

  async function addRecommendation(event: FormEvent) {
    event.preventDefault(); if (!supabase || !selected) return;
    setBusy(true); setMessage("");
    const { error } = await supabase.from("rank_recommendations").insert({
      week_id: selected, player_name: player.trim(), recommendation: recommendation.trim(), action, created_by: profile.user_id,
    });
    setBusy(false);
    if (error) { setMessage(error.message); return; }
    setPlayer(""); setRecommendation(""); setMessage("Recommendation saved."); void loadWeekData();
  }

  async function generateReport() {
    if (!selected) return;
    setBusy(true); setMessage("Preparing the seven-page report…");
    const week = weeks.find(w => w.id === selected);
    const esc = (v: unknown) => String(v ?? "").replace(/[&<>"]/g, ch => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;" }[ch] || ch));
    const groups = Array.from({ length: 5 }, (_, i) => members.slice(Math.ceil(members.length*i/5), Math.ceil(members.length*(i+1)/5)));
    const page = (body: string, n: number) => '<section class="xdn-pdf-page" dir="rtl"><header><b class="brand">XDN <i>ALLIANCE</i></b><small>WEEKLY PERFORMANCE REVIEW · '+esc(week?.week_start)+' — '+esc(week?.week_end)+'</small></header><div class="gold-rule"></div>'+body+'<footer>CONFIDENTIAL · LEADERSHIP REVIEW <b>'+n+' / 7</b></footer></section>';
    const rows = (list: Row[]) => list.map((m,i) => '<tr><td>'+(i+1)+'</td><td><b>'+esc(m.player_name)+'</b><small>@'+esc(m.username)+'</small></td><td>'+esc(m.role)+'</td><td>—</td><td>—</td><td>—</td><td>غير متاح</td></tr>').join("");
    const bodies = [
      '<div class="hero"><small>WEEKLY REPORT</small><h1>تقرير مراجعة أداء أعضاء التحالف</h1><p>'+esc(week?.week_start)+' — '+esc(week?.week_end)+'</p></div><div class="stats"><div><b>'+members.length+'</b><span>الأعضاء المسجلون</span></div><div><b>'+items.length+'</b><span>التوصيات</span></div><div><b>'+uploads.length+'</b><span>ملفات الأدلة</span></div><div><b>'+(requiredDone?"مكتمل":"ناقص")+'</b><span>مدخلات الأسبوع</span></div></div><h2>منهجية التقييم</h2><p class="note">لا تُحتسب درجات أو نسب دون بيانات موثقة للقوة والقتل والصيد وDA وGF. القيم غير المتاحة تظهر بعلامة — بدل اختلاق نتائج.</p><h2>ملخص الصيد</h2><div class="note">'+esc(savedHunting?.body || "لم يُسجل تقرير الصيد.")+'</div>',
      ...groups.map((g,i) => '<h1>كشف الأعضاء · المجموعة '+(i+1)+'</h1><p class="sub">بيانات الحسابات المسجلة — ليست ترتيبًا للأداء.</p><table><thead><tr><th>#</th><th>اسم اللاعب</th><th>الرتبة</th><th>القوة</th><th>القتل</th><th>DA / GF</th><th>النتيجة</th></tr></thead><tbody>'+rows(g)+'</tbody></table><p class="sub">— = لا توجد قيمة موثقة في بيانات الأسبوع الحالية.</p>'),
      '<h1>التوصيات والقرارات المقترحة</h1><p class="sub">توصيات القيادة المدخلة يدويًا.</p>'+(items.length ? items.map(x=>'<article class="rec"><b>'+esc(x.player_name)+'</b><strong>'+esc(x.action)+'</strong><p>'+esc(x.recommendation)+'</p></article>').join("") : '<p class="note">لا توجد توصيات مسجلة.</p>')+'<h2>المرفقات</h2><ul>'+uploads.map(x=>'<li>'+esc(x.evidence_type)+' — '+esc(x.storage_path.split("/").pop())+'</li>').join("")+'</ul><p class="note">هذا التقرير يعرض البيانات المسجلة فقط. تحليل الصور واحتساب درجات التطور غير مفعّل.</p>'
    ];
    const style = '<style>@import url("https://fonts.googleapis.com/css2?family=Noto+Naskh+Arabic:wght@400;600;700&display=swap");.xdn-pdf-page{box-sizing:border-box;width:190mm;height:277mm;padding:13mm 14mm;background:#fff;color:#172b44;font-family:"Noto Naskh Arabic",Tahoma,Arial,sans-serif;position:relative;overflow:hidden;page-break-after:always}.xdn-pdf-page header{display:flex;justify-content:space-between;align-items:center;font:700 9px Arial;color:#172b44}.brand{font-size:18px;letter-spacing:2px}.brand i{font-size:9px;color:#c6a15b}.gold-rule{height:3px;background:#c6a15b;margin:12px 0 20px}.hero{text-align:center;padding:22mm 5mm 13mm;background:#f7f4ec;border:1px solid #e5d8b8}.hero h1{font-size:27px}.hero small{font:700 10px Arial;color:#b18b48}.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:18px 0}.stats div{background:#f4f6f8;border-top:3px solid #c6a15b;padding:12px 5px;text-align:center}.stats b{display:block;font:700 20px Arial}.stats span{font-size:9px}h1{font-size:22px;color:#172b44}h2{font-size:15px;border-bottom:1px solid #e5d8b8;padding-bottom:6px;margin-top:18px}.note{background:#f7f8fa;border-right:3px solid #c6a15b;padding:10px 13px;font-size:11px;line-height:1.8;white-space:pre-wrap}.sub{font-size:10px;color:#718095}table{width:100%;border-collapse:collapse;margin-top:18px;font-size:10px}th{background:#172b44;color:white;padding:9px 4px}td{border-bottom:1px solid #e1e5e9;padding:9px 4px;text-align:center}td:nth-child(2){text-align:right}td small{display:block;color:#788596;font:8px Arial}.rec{border:1px solid #e2e6ea;border-right:3px solid #c6a15b;padding:10px;margin:9px 0;break-inside:avoid}.rec strong{float:left;color:#9a773c}.rec p{font-size:11px;line-height:1.7}ul{font-size:10px;line-height:1.9}footer{position:absolute;bottom:7mm;left:14mm;right:14mm;border-top:1px solid #e5d8b8;padding-top:7px;display:flex;justify-content:space-between;color:#7b8795;font:8px Arial}</style>';
    const host = document.createElement("div"); host.innerHTML = style + bodies.map((b,i)=>page(b,i+1)).join(""); document.body.appendChild(host);
    try { await html2pdf().set({ margin:0, filename:"XDN-Weekly-Report-"+(week?.week_start || "week")+".pdf", image:{type:"jpeg",quality:0.98}, html2canvas:{scale:2,useCORS:true,backgroundColor:"#ffffff"}, jsPDF:{unit:"mm",format:"a4",orientation:"portrait"}, pagebreak:{mode:["css","legacy"]} }).from(host).save(); setMessage("PDF generated successfully."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "PDF generation failed."); }
    finally { document.body.removeChild(host); setBusy(false); }
  }

  const hasEvidence = (key: string) => uploads.some(item => item.evidence_type === key);
  const requiredDone = hasEvidence("power_kills") && hasEvidence("dragon_arena") && Boolean(savedHunting?.body?.trim());

  return <div className="data-workspace rank-workspace">
    <div className="rank-intro">
      <span className="workspace-state">OWNER & LEADER WORKSPACE</span>
      <h2>Weekly member review</h2>
      <p>Collect the agreed evidence first. Image reading and automated scoring will be connected later using your real screenshot examples.</p>
    </div>
    <div className="rank-toolbar">
      <select value={selected} onChange={e => setSelected(e.target.value)}>
        <option value="">Select reporting week</option>
        {weeks.map(w => <option value={w.id} key={w.id}>{w.week_start} — {w.week_end} ({w.status})</option>)}
      </select>
      <button className="secondary-button" onClick={() => void createWeek()} disabled={busy}>Start new week</button>
      <button className="secondary-button" onClick={() => void generateReport()} disabled={!selected || busy}>{busy ? "Generating PDF…" : "Download weekly PDF"}</button>
    </div>
    {message && <p className="inline-status" role="status">{message}</p>}
    {selected && <>
      <section className="rank-checklist">
        <h3>Weekly collection checklist</h3>
        <div className="checklist-grid">
          <div className={hasEvidence("power_kills") ? "check-item done" : "check-item"}><strong>{hasEvidence("power_kills") ? "✓" : "1"}</strong><span>Collective player screenshots: names, power and kills <b>Required</b></span></div>
          <div className={savedHunting ? "check-item done" : "check-item"}><strong>{savedHunting ? "✓" : "2"}</strong><span>Hunting report as text <b>Required</b></span></div>
          <div className={hasEvidence("dragon_arena") ? "check-item done" : "check-item"}><strong>{hasEvidence("dragon_arena") ? "✓" : "3"}</strong><span>Dragon Arena activity screenshots <b>Required</b></span></div>
          <div className={hasEvidence("achievements") ? "check-item done" : "check-item optional"}><strong>{hasEvidence("achievements") ? "✓" : "+"}</strong><span>Player achievements screenshots <b>Optional</b></span></div>
          <div className={hasEvidence("guild_fest") ? "check-item done" : "check-item optional"}><strong>{hasEvidence("guild_fest") ? "✓" : "+"}</strong><span>Guild Fest points and ranking screenshots <b>Optional</b></span></div>
        </div>
        <p className={requiredDone ? "collection-status complete" : "collection-status"}>{requiredDone ? "All required weekly inputs have been collected." : "Required inputs still missing — complete the three required items above."}</p>
      </section>
      <div className="rank-columns">
        <section className="feed-card">
          <h3>1. Upload screenshots</h3>
          <p className="field-hint">PNG, JPG, WEBP or PDF · maximum 15 MB per file. Upload multiple files for each category if needed.</p>
          <label className="field-label">Evidence category<select value={type} onChange={e => setType(e.target.value)}>
            <option value="power_kills">Required · Player names, power & kills</option>
            <option value="dragon_arena">Required · Dragon Arena activity</option>
            <option value="achievements">Optional · Player achievements</option>
            <option value="guild_fest">Optional · Guild Fest points & rank</option>
          </select></label>
          <label className="field-label">Choose file<input type="file" accept="image/png,image/jpeg,image/webp,application/pdf" onChange={e => setFile(e.target.files?.[0] || null)} /></label>
          <button className="primary-button" disabled={!file || busy} onClick={() => void upload()}>{busy ? "Saving…" : "Upload evidence"}</button>
          <div className="uploaded-list">{uploads.map(item => <div key={item.id}><span>{item.evidence_type.replaceAll("_"," ")}</span><small>{item.storage_path.split("/").pop()}</small></div>)}</div>
        </section>
        <section className="feed-card">
          <h3>2. Hunting report</h3>
          <p className="field-hint">Paste the weekly hunting report as text. Keep the original player names and values unchanged.</p>
          <form className="auth-form" onSubmit={saveHunting}>
            <textarea required minLength={1} maxLength={20000} placeholder="Paste the hunting report here…" value={huntingReport} onChange={e => setHuntingReport(e.target.value)} />
            <button className="primary-button" disabled={busy || !huntingReport.trim()}>{busy ? "Saving…" : "Save hunting report"}</button>
          </form>
          {savedHunting && <small className="saved-hint">Latest saved version: {new Date(savedHunting.created_at).toLocaleString()}</small>}
        </section>
      </div>
      <section className="feed-card recommendation-panel">
        <h3>3. Manual player recommendations</h3>
        <p className="field-hint">Add your own observations and suggested action. These entries are included in the printable Arabic draft.</p>
        <form className="recommendation-form" onSubmit={addRecommendation}>
          <input required placeholder="Exact in-game player name" value={player} onChange={e => setPlayer(e.target.value)} />
          <textarea required placeholder="Recommendation, evidence and reason…" value={recommendation} onChange={e => setRecommendation(e.target.value)} />
          <select value={action} onChange={e => setAction(e.target.value)}><option value="promote">Promotion recommendation</option><option value="keep">Keep current rank</option><option value="demote">Demotion recommendation</option><option value="remove">Removal recommendation</option><option value="review">Needs manual review</option></select>
          <button className="primary-button" disabled={busy}>Save recommendation</button>
        </form>
        <div className="feed-list">
          {items.map(item => <article className="feed-card" key={item.id}><span className="workspace-state">{item.action.toUpperCase()}</span><h3>{item.player_name}</h3><p>{item.recommendation}</p></article>)}
          {!items.length && <p className="empty-state">No player recommendations entered for this week.</p>}
        </div>
      </section>
      <section className="rank-report" dir="rtl">
        <h2>تقرير مراجعة أعضاء التحالف الأسبوعي</h2>
        <p>الفترة: {weeks.find(w => w.id === selected)?.week_start} — {weeks.find(w => w.id === selected)?.week_end}</p>
        <h3>تقرير الصيد</h3><p>{savedHunting?.body || "لم يُسجل تقرير الصيد بعد."}</p>
        <h3>التوصيات الفردية</h3>
        {items.map(item => <article className="report-row" key={item.id}><strong>{item.player_name}</strong><span>{item.action === "promote" ? "ترقية" : item.action === "demote" ? "خفض رتبة" : item.action === "remove" ? "استبعاد للمراجعة" : item.action === "keep" ? "إبقاء" : "مراجعة"}</span><p>{item.recommendation}</p></article>)}
        <h3>الأدلة المرفوعة</h3>
        {uploads.map(item => <p key={item.id}>{item.evidence_type.replaceAll("_"," ")} — {item.storage_path.split("/").pop()}</p>)}
        <p>هذا ملخص إدخال يدوي؛ لم يُجرَ تحليل آلي للصور أو احتساب درجات التطور.</p>
      </section>
    </>}
    {!selected && <p className="empty-state">Create or select a reporting week to begin collecting the weekly evidence.</p>}
  </div>;
}
