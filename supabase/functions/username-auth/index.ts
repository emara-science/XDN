import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";

const allowedOrigins = new Set([
  "https://emara-science.github.io",
  "https://localhost",
  "http://localhost",
  "capacitor://localhost",
  "ionic://localhost",
]);
function corsHeaders(origin: string | null) {
  const configured = Deno.env.get("APP_ORIGIN");
  const allowed = configured ? new Set([...allowedOrigins, configured]) : allowedOrigins;
  const responseOrigin = origin && allowed.has(origin) ? origin : "https://emara-science.github.io";
  return {
    "Access-Control-Allow-Origin": responseOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
    "Content-Type": "application/json",
  };
}

function reply(status: number, payload: Record<string, unknown>, headers: HeadersInit) {
  return new Response(JSON.stringify(payload), { status, headers });
}

function internalEmail(username: string) {
  return `${username.toLowerCase()}@accounts.xdn.invalid`;
}

async function sha256(value: string) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  const headers = corsHeaders(req.headers.get("origin"));
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return reply(405, { error: "Method not allowed" }, headers);

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey || !serviceKey) {
    return reply(500, { error: "Authentication service is not configured." }, headers);
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return reply(400, { error: "Invalid request body." }, headers);
  }

  const mode = body.mode;
  const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const allowedLanguages = ["en", "ar", "fr", "id", "de", "ru", "tr"];
  const preferredLanguage = typeof body.preferredLanguage === "string" && allowedLanguages.includes(body.preferredLanguage) ? body.preferredLanguage : "en";
  if (!/^[a-z0-9_.-]{3,24}$/.test(username) || password.length < 8 || password.length > 128) {
    return reply(400, { error: "Check your username and password." }, headers);
  }

  const admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  if (mode === "register") {
    const playerName = typeof body.playerName === "string" ? body.playerName.trim() : "";
    if (playerName.length < 2 || playerName.length > 40) {
      return reply(400, { error: "Enter a valid in-game player name." }, headers);
    }

    const ownerCode = typeof body.ownerCode === "string" ? body.ownerCode.trim() : "";
    const { data, error } = await admin.auth.admin.createUser({
      email: internalEmail(username),
      password,
      email_confirm: true,
      user_metadata: { player_name: playerName },
    });
    if (error || !data.user) {
      return reply(409, { error: "Could not create this account. The username may already be in use." }, headers);
    }

    const { error: profileError } = await admin.from("profiles").insert({
      user_id: data.user.id,
      username,
      player_name: playerName,
      preferred_language: preferredLanguage,
      role: "member",
    });
    if (profileError) {
      await admin.auth.admin.deleteUser(data.user.id);
      return reply(409, { error: "Account setup failed. Please try another username." }, headers);
    }

    if (ownerCode) {
      const { data: claimed, error: claimError } = await admin.rpc("xdn_claim_owner_token", {
        p_token_hash: await sha256(ownerCode),
        p_user_id: data.user.id,
      });
      if (claimError || claimed !== true) {
        await admin.auth.admin.deleteUser(data.user.id);
        return reply(403, { error: "The Owner setup code is invalid, expired or already used." }, headers);
      }
      const { error: promoteError } = await admin.from("profiles").update({ role: "owner" }).eq("user_id", data.user.id);
      if (promoteError) {
        await admin.auth.admin.deleteUser(data.user.id);
        return reply(500, { error: "Owner setup could not be completed. Contact support." }, headers);
      }
    }

    const publicClient = createClient(url, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: sessionData, error: signInError } = await publicClient.auth.signInWithPassword({
      email: internalEmail(username),
      password,
    });
    if (signInError || !sessionData.session) {
      return reply(500, { error: "Account created. Please sign in." }, headers);
    }
    return reply(200, { session: sessionData.session }, headers);
  }

  if (mode === "login") {
    const publicClient = createClient(url, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data, error } = await publicClient.auth.signInWithPassword({
      email: internalEmail(username),
      password,
    });
    if (error || !data.session) {
      return reply(401, { error: "Username or password is incorrect." }, headers);
    }
    return reply(200, { session: data.session }, headers);
  }

  return reply(400, { error: "Unsupported authentication mode." }, headers);
});
