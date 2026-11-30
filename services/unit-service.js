import { getSupabase } from "./supabase.js";

export async function listUnits() {
  const sb = getSupabase();
  const { data, error } = await sb.from("units").select("*").order("name", { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function createUnit(name) {
  const sb = getSupabase();
  const { data, error } = await sb.from("units").insert({ name }).select().single();
  if (error) throw error;
  return data;
}

export async function updateUnit(id, name) {
  const sb = getSupabase();
  const { data, error } = await sb.from("units").update({ name }).eq("id", id).select().single();
  if (error) throw error;
  return data;
}

export async function deleteUnit(id) {
  const sb = getSupabase();
  const { error } = await sb.from("units").delete().eq("id", id);
  if (error) throw error;
}