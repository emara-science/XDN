import { createClient } from "@supabase/supabase-js";

// These are public client settings, never service-role credentials.
const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || "https://glhsbvgzthsmxxguefxu.supabase.co";
const key = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || "sb_publishable_2BJmBVumRl6RRz1Ag9FLag_aeIFX3p8";

export const supabase = createClient(url, key, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

export const backendReady = true;
