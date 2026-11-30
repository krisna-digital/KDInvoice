import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

let client = null;

export function getSupabase() {
  if (client) return client;
  if (typeof window === "undefined" || !window.supabase) {
    throw new Error("Supabase JS library belum dimuat. Pastikan CDN supabase-js disertakan.");
  }
  if (SUPABASE_URL.includes("YOUR_PROJECT_REF") || SUPABASE_ANON_KEY.includes("YOUR_SUPABASE")) {
    console.warn("Konfigurasi Supabase belum diisi. Aplikasi tidak dapat terhubung ke database.");
  }
  client = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  return client;
}

export async function getSession() {
  const sb = getSupabase();
  const { data, error } = await sb.auth.getSession();
  if (error) throw error;
  return data.session;
}

export async function getUser() {
  const sb = getSupabase();
  const { data, error } = await sb.auth.getUser();
  if (error) throw error;
  return data.user;
}

export async function signOut() {
  const sb = getSupabase();
  await sb.auth.signOut();
}