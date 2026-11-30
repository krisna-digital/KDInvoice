import { getSupabase } from "./supabase.js";

export async function dashboardStats() {
  const sb = getSupabase();
  const { data: invoices } = await sb.from("invoices").select("*");
  const { data: payments } = await sb.from("payments").select("*");
  const invs = invoices || [];
  const pays = payments || [];
  const totalInvoices = invs.length;
  const totalValue = invs.reduce((s, i) => s + Number(i.grand_total || 0), 0);
  const totalPaid = pays.reduce((s, p) => s + Number(p.amount || 0), 0);
  const paidInvoices = invs.filter(i => i.status === "Paid").length;
  const overdueInvoices = invs.filter(i => i.status === "Overdue").length;
  // outstanding = sum of (grand_total - paid) for non-cancelled
  const paidByInv = {};
  for (const p of pays) paidByInv[p.invoice_id] = (paidByInv[p.invoice_id] || 0) + Number(p.amount || 0);
  const outstanding = invs
    .filter(i => i.status !== "Cancelled")
    .reduce((s, i) => s + Math.max(0, Number(i.grand_total || 0) - (paidByInv[i.id] || 0)), 0);
  // monthly revenue by invoice date (last 6 months)
  const now = new Date();
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({ key: `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`, label: d.toLocaleString("id-ID", { month: "short", year: "2-digit" }), value: 0 });
  }
  const monthMap = Object.fromEntries(months.map(m => [m.key, m]));
  for (const inv of invs) {
    const d = new Date(inv.invoice_date);
    const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;
    if (monthMap[key]) monthMap[key].value += Number(inv.grand_total || 0);
  }
  // recent invoices
  const recentInvoices = [...invs].sort((a,b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 5);
  // recent payments
  const recentPayments = [...pays].sort((a,b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 5);
  // overdue list
  const overdueList = invs.filter(i => i.status === "Overdue").slice(0, 5);
  return { totalInvoices, totalValue, totalPaid, outstanding, paidInvoices, overdueInvoices, months, recentInvoices, recentPayments, overdueList };
}

export async function invoiceReport(filters = {}) {
  return await (await import("./invoice-service.js")).listInvoices(filters);
}

export async function paymentReport(filters = {}) {
  const sb = getSupabase();
  let q = sb.from("payments").select("*, invoices(invoice_number, customer_name_snapshot)").order("payment_date", { ascending: false });
  if (filters.from) q = q.gte("payment_date", filters.from);
  if (filters.to) q = q.lte("payment_date", filters.to);
  if (filters.method) q = q.eq("payment_method", filters.method);
  const { data, error } = await q;
  if (error) throw error;
  return data || [];
}

export async function customerReport() {
  const sb = getSupabase();
  const { data: customers } = await sb.from("customers").select("*");
  const { data: invoices } = await sb.from("invoices").select("*");
  const { data: payments } = await sb.from("payments").select("*");
  const paidByInv = {};
  for (const p of (payments||[])) paidByInv[p.invoice_id] = (paidByInv[p.invoice_id]||0) + Number(p.amount||0);
  return (customers||[]).map(c => {
    const ci = (invoices||[]).filter(i => i.customer_id === c.id);
    const total = ci.reduce((s,i) => s + Number(i.grand_total||0), 0);
    const paid = ci.reduce((s,i) => s + (paidByInv[i.id]||0), 0);
    return { ...c, invoiceCount: ci.length, totalValue: total, totalPaid: paid, outstanding: total - paid };
  });
}

export async function itemSalesReport(filters = {}) {
  const sb = getSupabase();
  let q = sb.from("invoice_items").select("*, invoices(invoice_number, invoice_date, customer_name_snapshot, status)");
  const { data, error } = await q;
  if (error) throw error;
  let rows = data || [];
  if (filters.from) rows = rows.filter(r => r.invoices && r.invoices.invoice_date >= filters.from);
  if (filters.to) rows = rows.filter(r => r.invoices && r.invoices.invoice_date <= filters.to);
  return rows;
}