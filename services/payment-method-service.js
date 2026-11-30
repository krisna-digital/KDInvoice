import { getSupabase } from "./supabase.js";

export async function listPaymentMethods() {
  const sb = getSupabase();
  const { data, error } = await sb.from("payment_methods").select("*").order("name", { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function createPaymentMethod(payload) {
  const sb = getSupabase();
  const { data, error } = await sb.from("payment_methods").insert(payload).select().single();
  if (error) throw error;
  return data;
}

export async function updatePaymentMethod(id, payload) {
  const sb = getSupabase();
  const { data, error } = await sb.from("payment_methods").update(payload).eq("id", id).select().single();
  if (error) throw error;
  return data;
}

export async function deletePaymentMethod(id) {
  const sb = getSupabase();
  const { error } = await sb.from("payment_methods").delete().eq("id", id);
  if (error) throw error;
}