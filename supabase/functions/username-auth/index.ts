import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";

const cors = {
  "Access-Control-Allow-Origin": Deno.env.get("APP_ORIGIN") ?? "https://emara-science.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

function reply(status: number, payload: Record<string, unknown>) {
  return new Response(JSON.stringify(payload), { status, headers: cors });
}

function internalEmail(username: string) {
  return `${username.toLowerCase()}@accounts.xdn.invalid`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply(405, { error: "Method not allowed" });

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey || !serviceKey) {
    return reply(500, { error: "Authentication service is not configured." });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return reply(400, { error: "Invalid request body." });
  }

  const mode = body.mode;
  const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!/^[a-z0-9_.-]{3,24}$/.test(username) || password.length < 8 || password.length > 128) {
    return reply(400, { error: "Check your username and password." });
  }

  const admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  if (mode === "register") {
    const playerName = typeof body.playerName === "string" ? body.playerName.trim() : "";
    if (playerName.length < 2 || playerName.length > 40) {
      return reply(400, { error: "Enter a valid in-game player name." });
    }

    const { data, error } = await admin.auth.admin.createUser({
      email: internalEmail(username),
      password,
      email_confirm: true,
      user_metadata: { player_name: playerName },
    });
    if (error || !data.user) {
      return reply(409, { error: "Could not create this account. The username may already be in use." });
    }

    const { error: profileError } = await admin.from("profiles").insert({
      user_id: data.user.id,
      username,
      player_name: playerName,
      role: "member",
    });
    if (profileError) {
      await admin.auth.admin.deleteUser(data.user.id);
      return reply(409, { error: "Account setup failed. Please try another username." });
    }

    const publicClient = createClient(url, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: sessionData, error: signInError } = await publicClient.auth.signInWithPassword({
      email: internalEmail(username),
      password,
    });
    if (signInError || !sessionData.session) {
      return reply(500, { error: "Account created. Please sign in." });
    }
    return reply(200, { session: sessionData.session });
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
      return reply(401, { error: "Username or password is incorrect." });
    }
    return reply(200, { session: data.session });
  }

  return reply(400, { error: "Unsupported authentication mode." });
});
