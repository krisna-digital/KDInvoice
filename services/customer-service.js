import { getSupabase } from "./supabase.js";

export async function listCustomers(search = "") {
  const sb = getSupabase();
  let q = sb.from("customers").select("*").order("name", { ascending: true });
  if (search) q = q.ilike("name", `%${search}%`);
  const { data, error } = await q;
  if (error) throw error;
  return data || [];
}

export async function getCustomer(id) {
  const sb = getSupabase();
  const { data, error } = await sb.from("customers").select("*").eq("id", id).single();
  if (error) throw error;
  return data;
}

export async function createCustomer(payload) {
  const sb = getSupabase();
  const { data, error } = await sb.from("customers").insert(payload).select().single();
  if (error) throw error;
  return data;
}

export async function updateCustomer(id, payload) {
  const sb = getSupabase();
  const { data, error } = await sb.from("customers").update(payload).eq("id", id).select().single();
  if (error) throw error;
  return data;
}

export async function deleteCustomer(id) {
  const sb = getSupabase();
  const { error } = await sb.from("customers").delete().eq("id", id);
  if (error) throw error;
}

export async function customerStats(id) {
  const sb = getSupabase();
  const { data: invs } = await sb.from("invoices").select("grand_total,status").eq("customer_id", id);
  const total = (invs || []).reduce((s, i) => s + Number(i.grand_total || 0), 0);
  const { data: pays } = await sb.from("payments").select("amount").in("invoice_id", (invs||[]).map(i=>i.id));
  // payments linked via invoice; simpler: sum payments for invoices of customer
  let paid = 0;
  if (invs && invs.length) {
    const ids = invs.map(i => i.id);
    const { data: ps } = await sb.from("payments").select("amount").in("invoice_id", ids);
    paid = (ps || []).reduce((s, p) => s + Number(p.amount || 0), 0);
  }
  return { totalInvoices: (invs||[]).length, totalValue: total, totalPaid: paid, outstanding: total - paid };
}