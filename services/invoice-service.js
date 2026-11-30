import { getSupabase } from "./supabase.js";

export async function generateInvoiceNumber() {
  const sb = getSupabase();
  const { data, error } = await sb.rpc("generate_invoice_number");
  if (error) throw error;
  return data;
}

export async function listInvoices(filters = {}) {
  const sb = getSupabase();
  let q = sb.from("invoices").select("*").order("created_at", { ascending: false });
  if (filters.status) q = q.eq("status", filters.status);
  if (filters.customer_id) q = q.eq("customer_id", filters.customer_id);
  if (filters.from) q = q.gte("invoice_date", filters.from);
  if (filters.to) q = q.lte("invoice_date", filters.to);
  if (filters.search) q = q.ilike("invoice_number", `%${filters.search}%`);
  const { data, error } = await q;
  if (error) throw error;
  return data || [];
}

export async function getInvoice(id) {
  const sb = getSupabase();
  const { data: inv, error } = await sb.from("invoices").select("*").eq("id", id).single();
  if (error) throw error;
  const { data: items, error: e2 } = await sb.from("invoice_items").select("*").eq("invoice_id", id).order("sort_order", { ascending: true });
  if (e2) throw e2;
  return { ...inv, items: items || [] };
}

export async function saveInvoice(invoice, items) {
  const sb = getSupabase();
  const { data, error } = await sb.rpc("save_invoice", {
    p_invoice: invoice,
    p_items: items,
  });
  if (error) throw error;
  return data; // returns invoice id
}

export async function updateInvoice(id, invoice, items) {
  const sb = getSupabase();
  const { data, error } = await sb.rpc("update_invoice", {
    p_id: id,
    p_invoice: invoice,
    p_items: items,
  });
  if (error) throw error;
  return data;
}

export async function deleteInvoice(id) {
  const sb = getSupabase();
  const { error } = await sb.from("invoices").delete().eq("id", id);
  if (error) throw error;
}

export async function duplicateInvoice(id) {
  const src = await getInvoice(id);
  const newNumber = await generateInvoiceNumber();
  const copy = { ...src };
  delete copy.id; delete copy.created_at; delete copy.updated_at;
  copy.invoice_number = newNumber;
  copy.status = "Draft";
  const items = (src.items || []).map((it, idx) => {
    const c = { ...it };
    delete c.id; delete c.invoice_id;
    c.sort_order = idx;
    return c;
  });
  return await saveInvoice(copy, items);
}

export async function cancelInvoice(id) {
  const sb = getSupabase();
  const { error } = await sb.from("invoices").update({ status: "Cancelled" }).eq("id", id);
  if (error) throw error;
}