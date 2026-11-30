import { getSupabase } from "./supabase.js";

export async function listPayments(invoiceId) {
  const sb = getSupabase();
  let q = sb.from("payments").select("*").order("payment_date", { ascending: false });
  if (invoiceId) q = q.eq("invoice_id", invoiceId);
  const { data, error } = await q;
  if (error) throw error;
  return data || [];
}

export async function createPayment(payload) {
  const sb = getSupabase();
  const { data, error } = await sb.from("payments").insert(payload).select().single();
  if (error) throw error;
  // trigger recalc status via RPC if exists
  try { await sb.rpc("recalc_invoice_status", { p_invoice_id: payload.invoice_id }); } catch (e) {}
  return data;
}

export async function updatePayment(id, payload) {
  const sb = getSupabase();
  const { data, error } = await sb.from("payments").update(payload).eq("id", id).select().single();
  if (error) throw error;
  if (payload.invoice_id) { try { await sb.rpc("recalc_invoice_status", { p_invoice_id: payload.invoice_id }); } catch (e) {} }
  return data;
}

export async function deletePayment(id, invoiceId) {
  const sb = getSupabase();
  const { error } = await sb.from("payments").delete().eq("id", id);
  if (error) throw error;
  if (invoiceId) { try { await sb.rpc("recalc_invoice_status", { p_invoice_id: invoiceId }); } catch (e) {} }
}

export async function paidTotal(invoiceId) {
  const ps = await listPayments(invoiceId);
  return ps.reduce((s, p) => s + Number(p.amount || 0), 0);
}