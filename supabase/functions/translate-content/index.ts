import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";

const allowed = ["en", "ar", "fr", "id", "de", "ru", "tr"] as const;
type Language = typeof allowed[number];
const languageNames: Record<Language, string> = {
  en: "english", ar: "arabic", fr: "french", id: "indonesian",
  de: "german", ru: "russian", tr: "turkish",
};
const cors = {
  "Access-Control-Allow-Origin": Deno.env.get("APP_ORIGIN") ?? "https://emara-science.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
function reply(status: number, payload: Record<string, unknown>) {
  return new Response(JSON.stringify(payload), { status, headers: cors });
}
async function hash(value: string) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest)).map(v => v.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply(405, { error: "Method not allowed" });

  const authorization = req.headers.get("Authorization") || "";
  if (!authorization.startsWith("Bearer ")) return reply(401, { error: "Authentication required" });

  const url = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const userClient = createClient(url, anonKey, { global: { headers: { Authorization: authorization } } });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) return reply(401, { error: "Invalid session" });

  const { data: profile } = await userClient.from("profiles").select("user_id").eq("user_id", userData.user.id).maybeSingle();
  if (!profile) return reply(403, { error: "Registered XDN membership required" });

  const accountId = Deno.env.get("CLOUDFLARE_ACCOUNT_ID");
  const apiToken = Deno.env.get("CLOUDFLARE_API_TOKEN");
  if (!accountId || !apiToken) return reply(503, { error: "translation_provider_not_configured" });

  let body: { targetLanguage?: string; items?: Array<{ text?: string; sourceLanguage?: string }> };
  try { body = await req.json(); } catch { return reply(400, { error: "Invalid JSON" }); }
  const target = body.targetLanguage as Language;
  if (!allowed.includes(target) || !Array.isArray(body.items) || body.items.length > 40) {
    return reply(400, { error: "Unsupported language or too many items" });
  }

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const translations: string[] = [];
  for (const item of body.items) {
    const original = String(item.text ?? "").slice(0, 15000);
    const source = (allowed.includes(item.sourceLanguage as Language) ? item.sourceLanguage : "en") as Language;
    if (!original || source === target) { translations.push(original); continue; }

    const cacheKey = await hash(source + "\u0000" + target + "\u0000" + original);
    const { data: cached } = await admin.from("xdn_translation_cache").select("translated_text").eq("cache_key", cacheKey).maybeSingle();
    if (cached?.translated_text) { translations.push(cached.translated_text); continue; }

    const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/@cf/meta/m2m100-1.2b`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        text: original,
        source_lang: languageNames[source],
        target_lang: languageNames[target],
      }),
    });
    if (!response.ok) {
      const detail = await response.text();
      console.error("Cloudflare translation failed", response.status, detail.slice(0, 500));
      return reply(response.status === 429 ? 429 : 502, { error: "translation_provider_error" });
    }
    const result = await response.json();
    const translated = result?.result?.translated_text ?? result?.result?.translatedText;
    if (typeof translated !== "string" || !translated.trim()) return reply(502, { error: "empty_translation" });
    await admin.from("xdn_translation_cache").upsert({
      cache_key: cacheKey, source_language: source, target_language: target, translated_text: translated,
    }, { onConflict: "cache_key" });
    translations.push(translated);
  }
  return reply(200, { translations });
});
