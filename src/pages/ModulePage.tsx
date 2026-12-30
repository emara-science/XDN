import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { supabase, backendReady } from "../lib/supabase";

type ModulePageProps = { titleKey: "hub" | "rankBot" | "warAlly" };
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
        <AuthPanel allowRegistration={titleKey !== "rankBot"} error={error} onError={setError} />
      ) : !profile ? (
        <div className="setup-notice"><strong>Loading member profile</strong><p>{error || "Your profile is being checked against the alliance access list."}</p></div>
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
        </>
      )}
    </section>
  );
}

function AuthPanel({ allowRegistration, error, onError }: { allowRegistration: boolean; error: string; onError: (value: string) => void }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [playerName, setPlayerName] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true); onError("");
    try {
      const { data, error: invokeError } = await supabase.functions.invoke("username-auth", {
        body: { mode, username, password, playerName },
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
  const [tab, setTab] = useState("chat");
  const [rows, setRows] = useState<Row[]>([]);
  const [body, setBody] = useState("");
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const canManage = ["owner", "leader", "admin"].includes(profile.role);

  const load = useCallback(async () => {
    if (!supabase) return;
    const table = tab === "chat" ? "chat_messages" : tab === "announcements" ? "announcements" : "player_guides";
    const { data } = await supabase.from(table).select("*").order("created_at", { ascending: false }).limit(60);
    if (tab === "chat" && data?.length) {
      const ids = [...new Set(data.map((row: Row) => row.user_id).filter(Boolean))];
      const { data: members } = await supabase.from("profiles").select("user_id,player_name,username").in("user_id", ids);
      const memberMap = new Map<string, Row>((members || []).map((member: Row) => [member.user_id, member] as [string, Row]));
      setRows(data.map((row: Row) => ({ ...row, author: memberMap.get(row.user_id)?.player_name || "Alliance member" })));
    } else setRows(data || []);
  }, [tab]);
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
      ? { user_id: profile.user_id, body: body.trim() }
      : { author_id: profile.user_id, title: title.trim(), body: body.trim() };
    const { error } = await supabase.from(table).insert(payload);
    setBusy(false);
    if (error) { alert(error.message); return; }
    setBody(""); setTitle(""); void load();
  }

  return <div className="data-workspace">
    <div className="tab-row">
      {["chat", "announcements", "guide"].map(item => <button key={item} className={tab === item ? "tab active" : "tab"} onClick={() => setTab(item)}>{item === "chat" ? "Alliance Chat" : item === "announcements" ? "Announcements" : "Player Guide"}</button>)}
    </div>
    {(tab === "chat" || canManage) && <form className="composer" onSubmit={add}>
      {tab !== "chat" && <input placeholder="Title" required value={title} onChange={e => setTitle(e.target.value)} />}
      <textarea required maxLength={tab === "chat" ? 3000 : 15000} placeholder={tab === "chat" ? "Write a message…" : "Write content…"} value={body} onChange={e => setBody(e.target.value)} />
      <button className="primary-button" disabled={busy}>{busy ? "Publishing…" : tab === "chat" ? "Send message" : "Publish"}</button>
    </form>}
    <div className="feed-list">
      {rows.map(row => <article className="feed-card" key={row.id}>
        {row.title && <h3>{row.title}</h3>}
        {tab === "chat" && <span className="feed-author">{row.author}</span>}
        <p>{row.body}</p><small>{new Date(row.created_at).toLocaleString()}</small>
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

function RankWorkspace({ profile }: { profile: Profile }) {
  const [weeks, setWeeks] = useState<Row[]>([]);
  const [selected, setSelected] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [type, setType] = useState("power_kills");
  const [player, setPlayer] = useState("");
  const [recommendation, setRecommendation] = useState("");
  const [action, setAction] = useState("review");
  const [items, setItems] = useState<Row[]>([]);
  const [uploads, setUploads] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);

  const loadWeeks = useCallback(async () => {
    if (!supabase) return;
    const { data } = await supabase.from("rank_weeks").select("*").order("week_start", { ascending: false });
    setWeeks(data || []);
    if (!selected && data?.[0]) setSelected(data[0].id);
  }, [selected]);
  useEffect(() => { void loadWeeks(); }, [loadWeeks]);

  const loadItems = useCallback(async () => {
    if (!supabase || !selected) return;
    const { data } = await supabase.from("rank_recommendations").select("*").eq("week_id", selected).order("created_at", { ascending: false });
    setItems(data || []);
  }, [selected]);
  useEffect(() => { void loadItems(); }, [loadItems]);

  const loadUploads = useCallback(async () => {
    if (!supabase || !selected) return;
    const { data } = await supabase.from("rank_uploads").select("*").eq("week_id", selected).order("created_at", { ascending: false });
    setUploads(data || []);
  }, [selected]);
  useEffect(() => { void loadUploads(); }, [loadUploads]);

  async function createWeek() {
    if (!supabase) return;
    setBusy(true);
    const start = new Date(); start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    const end = new Date(start); end.setDate(end.getDate() + 6);
    const { data, error } = await supabase.from("rank_weeks").insert({
      week_start: start.toISOString().slice(0,10), week_end: end.toISOString().slice(0,10), created_by: profile.user_id,
    }).select().single();
    setBusy(false);
    if (error) { alert(error.message); return; }
    setSelected(data.id); void loadWeeks();
  }

  async function upload() {
    if (!supabase || !selected || !file) return;
    setBusy(true);
    const path = `weeks/${selected}/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const { error: storageError } = await supabase.storage.from("rank-evidence").upload(path, file, { upsert: false });
    if (!storageError) {
      const { error } = await supabase.from("rank_uploads").insert({ week_id: selected, evidence_type: type, storage_path: path, uploaded_by: profile.user_id });
      if (error) alert(error.message);
    } else alert(storageError.message);
    setFile(null); setBusy(false); void loadUploads();
  }

  async function addRecommendation(event: FormEvent) {
    event.preventDefault(); if (!supabase || !selected) return;
    setBusy(true);
    const { error } = await supabase.from("rank_recommendations").insert({
      week_id: selected, player_name: player, recommendation, action, created_by: profile.user_id,
    });
    setBusy(false);
    if (error) alert(error.message);
    else { setPlayer(""); setRecommendation(""); void loadItems(); }
  }

  return <div className="data-workspace">
    <div className="rank-toolbar">
      <select value={selected} onChange={e => setSelected(e.target.value)}>
        <option value="">Select reporting week</option>
        {weeks.map(w => <option value={w.id} key={w.id}>{w.week_start} — {w.week_end} ({w.status})</option>)}
      </select>
      <button className="secondary-button" onClick={() => void createWeek()} disabled={busy}>Start new week</button>
      <button className="secondary-button" onClick={() => window.print()} disabled={!selected}>Print weekly notes</button>
    </div>
    {selected && <div className="rank-columns">
      <section className="feed-card">
        <h3>Evidence uploads</h3>
        <label className="field-label">Evidence type<select value={type} onChange={e => setType(e.target.value)}>
          <option value="power_kills">Power & kills</option><option value="hunting">Hunting report</option><option value="dragon_arena">Dragon Arena</option><option value="achievements">Player achievements</option><option value="guild_fest">Guild Fest</option>
        </select></label>
        <label className="field-label">Screenshot or report<input type="file" accept="image/png,image/jpeg,image/webp,application/pdf" onChange={e => setFile(e.target.files?.[0] || null)} /></label>
        <button className="primary-button" disabled={!file || busy} onClick={() => void upload()}>Upload evidence</button>
      </section>
      <section className="feed-card">
        <h3>Player recommendations</h3>
        <form className="auth-form" onSubmit={addRecommendation}>
          <input required placeholder="Player name" value={player} onChange={e => setPlayer(e.target.value)} />
          <textarea required placeholder="Recommendation and reason" value={recommendation} onChange={e => setRecommendation(e.target.value)} />
          <select value={action} onChange={e => setAction(e.target.value)}><option value="promote">Promote</option><option value="keep">Keep</option><option value="demote">Demote</option><option value="remove">Remove</option><option value="review">Review</option></select>
          <button className="primary-button" disabled={busy}>Save recommendation</button>
        </form>
      </section>
    </div>}
    {selected && <section className="rank-report" dir="rtl">
      <h2>تقرير ملاحظات التحالف الأسبوعي</h2>
      <p>ملخص التوصيات المسجلة للأسبوع المحدد</p>
      {items.map(item => <article className="report-row" key={item.id}><strong>{item.player_name}</strong><span>{item.action === "promote" ? "ترقية" : item.action === "demote" ? "تخفيض رتبة" : item.action === "remove" ? "استبعاد للمراجعة" : item.action === "keep" ? "إبقاء" : "مراجعة"}</span><p>{item.recommendation}</p></article>)}
      {!items.length && <p>لا توجد توصيات مسجلة لهذا الأسبوع.</p>}
    </section>}
    <div className="feed-list">
      {uploads.map(item => <article className="feed-card" key={item.id}><span className="workspace-state">{item.evidence_type.replaceAll("_", " ").toUpperCase()}</span><p>{item.storage_path.split("/").pop()}</p><small>{new Date(item.created_at).toLocaleString()}</small></article>)}
      {items.map(item => <article className="feed-card" key={item.id}><span className="workspace-state">{item.action.toUpperCase()}</span><h3>{item.player_name}</h3><p>{item.recommendation}</p></article>)}
    </div>
    <p className="empty-state">Automated screenshot analysis, development scoring and the final generated PDF are not yet connected. The print view exports the manually entered notes.</p>
  </div>;
}
