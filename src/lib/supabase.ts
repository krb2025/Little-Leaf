import { createClient } from "@supabase/supabase-js";

// Only PUBLIC values belong here (URL + anon key). The service-role key must never be used in this app.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(url && anonKey && !url.includes("YOUR-PROJECT"));
export const supabase = createClient(url ?? "http://localhost", anonKey ?? "missing-anon-key", {
  auth: { persistSession: true, autoRefreshToken: true },
});
