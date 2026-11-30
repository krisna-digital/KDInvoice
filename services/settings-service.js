import { getSupabase } from "./supabase.js";

const CACHE_KEY = "app_settings_cache";

export async function getSettings() {
  const sb = getSupabase();
  const { data, error } = await sb.from("app_settings").select("*").limit(1).maybeSingle();
  if (error) throw error;
  if (data) { localStorage.setItem(CACHE_KEY, JSON.stringify(data)); return data; }
  // fallback cache
  try { const c = localStorage.getItem(CACHE_KEY); if (c) return JSON.parse(c); } catch (e) {}
  return {};
}

export async function saveSettings(payload) {
  const sb = getSupabase();
  const existing = await getSettings();
  if (existing && existing.id) {
    const { data, error } = await sb.from("app_settings").update(payload).eq("id", existing.id).select().single();
    if (error) throw error;
    localStorage.setItem(CACHE_KEY, JSON.stringify(data));
    return data;
  }
  const { data, error } = await sb.from("app_settings").insert(payload).select().single();
  if (error) throw error;
  localStorage.setItem(CACHE_KEY, JSON.stringify(data));
  return data;
}

export async function getCounter() {
  const sb = getSupabase();
  const { data, error } = await sb.from("invoice_counters").select("*").limit(1).maybeSingle();
  if (error) throw error;
  return data;
}

export async function saveCounter(payload) {
  const sb = getSupabase();
  const existing = await getCounter();
  if (existing && existing.id) {
    const { data, error } = await sb.from("invoice_counters").update(payload).eq("id", existing.id).select().single();
    if (error) throw error;
    return data;
  }
  const { data, error } = await sb.from("invoice_counters").insert(payload).select().single();
  if (error) throw error;
  return data;
}

export async function uploadFile(bucket, path, file) {
  const sb = getSupabase();
  const { error } = await sb.storage.from(bucket).upload(path, file, { upsert: true });
  if (error) throw error;
  const { data } = sb.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}