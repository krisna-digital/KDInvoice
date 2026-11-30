import { formatMoney, formatDate, escapeHtml } from "../assets/js/utils.js";

function bizName(s) { return s?.business_name || "KRISNA DIGITAL"; }
function bizAddr(s) { return s?.business_address || "Jl. Pelabuhan, Ds. Pekutatan, Kec. Pekutatan, Jembrana-Bali."; }
function logoUrl(s) { return s?.logo_url || ""; }
function currency(n) { return formatMoney(n); }

function itemDescHtml(it) {
  if (!it.description) return "";
  return `<div class="item-desc">${escapeHtml(it.description).replace(/\n/g, "<br>")}</div>`;
}

function a4Body(data, s) {
  const logo = logoUrl(s);
  const logoHtml = logo ? `<img src="${escapeHtml(logo)}" class="inv-logo" alt="logo">` : `<div class="inv-logo" style="background:#0f172a;color:#d4a574;display:flex;align-items:center;justify-content:center;font-weight:700;">KD</div>`;
  const items = (data.items || []).map(it => `
    <tr>
      <td>
        <div class="item-name">${escapeHtml(it.item_name)}</div>
        ${itemDescHtml(it)}
      </td>
      <td class="qty">${Number(it.quantity)}</td>
      <td>${escapeHtml(it.unit_name_snapshot || "")}</td>
      <td class="num">${currency(it.unit_cost)}</td>
      <td class="num">${currency(it.line_total)}</td>
    </tr>
  `).join("");

  const discountRow = (data.discount_type && data.discount_type !== "none") ? `
    <div class="inv-total-row"><span>Diskon ${data.discount_type === "percent" ? "("+data.discount_value+"%)" : ""}</span><span>-${currency(data.discount_amount)}</span></div>
  ` : "";
  const taxRow = (data.tax_type && data.tax_type !== "none") ? `
    <div class="inv-total-row"><span>${escapeHtml(data.tax_name || "Pajak")} ${data.tax_type === "percent" ? "("+data.tax_value+"%)" : ""}</span><span>${currency(data.tax_amount)}</span></div>
  ` : "";

  const paymentHtml = data.payment_info_snapshot ? `
    <div class="inv-payment">
      <div class="inv-payment-title">${escapeHtml(data.payment_info_snapshot.title || "Informasi Pembayaran")}</div>
      <div class="inv-payment-row"><strong>${escapeHtml(data.payment_info_snapshot.bank || "")}</strong></div>
      <div class="inv-payment-row">A/n: ${escapeHtml(data.payment_info_snapshot.account_name || "")}</div>
      <div class="inv-payment-row">No. Rek: ${escapeHtml(data.payment_info_snapshot.account_number || "")}</div>
      ${data.payment_info_snapshot.method ? `<div class="inv-payment-row">Metode: ${escapeHtml(data.payment_info_snapshot.method)}</div>` : ""}
      ${data.payment_info_snapshot.instructions ? `<div class="inv-payment-row" style="white-space:pre-wrap;">${escapeHtml(data.payment_info_snapshot.instructions)}</div>` : ""}
    </div>
  ` : "";

  const notesHtml = data.notes ? `<div class="inv-notes"><strong>Catatan:</strong><br>${escapeHtml(data.notes).replace(/\n/g,"<br>")}</div>` : "";

  return `
    <div class="inv-header">
      <div class="inv-logo-block">
        ${logoHtml}
        <div>
          <div class="inv-biz-name">${escapeHtml(bizName(s))}</div>
          <div class="inv-biz-info">${escapeHtml(bizAddr(s)).replace(/\n/g,"<br>")}<br>${escapeHtml(s?.business_phone||"")} ${s?.business_email ? "· "+escapeHtml(s.business_email) : ""}</div>
        </div>
      </div>
      <div>
        <div class="inv-title">INVOICE</div>
        <div class="inv-number">${escapeHtml(data.invoice_number)}</div>
        <div class="inv-dates">
          Date: ${formatDate(data.invoice_date)}<br>
          Due: ${formatDate(data.due_date)}
        </div>
      </div>
    </div>

    <div class="inv-billto">
      <div class="inv-billto-label">Bill To</div>
      <div class="inv-billto-name">${escapeHtml(data.customer_name_snapshot || "-")}</div>
      <div class="inv-billto-addr">${escapeHtml(data.customer_address_snapshot || "")}</div>
      ${data.customer_phone_snapshot ? `<div style="font-size:10pt;color:#475569;">${escapeHtml(data.customer_phone_snapshot)}</div>` : ""}
      ${data.customer_email_snapshot ? `<div style="font-size:10pt;color:#475569;">${escapeHtml(data.customer_email_snapshot)}</div>` : ""}
    </div>

    <table class="inv-table">
      <thead>
        <tr>
          <th>Item</th>
          <th class="qty">Qty</th>
          <th>Unit</th>
          <th class="num">Unit Cost</th>
          <th class="num">Total</th>
        </tr>
      </thead>
      <tbody>${items}</tbody>
    </table>

    <div class="inv-totals">
      <div class="inv-totals-box">
        <div class="inv-total-row"><span>Subtotal</span><span>${currency(data.subtotal)}</span></div>
        ${discountRow}
        ${taxRow}
        <div class="inv-total-row grand"><span>Grand Total</span><span>${currency(data.grand_total)}</span></div>
      </div>
    </div>

    ${notesHtml}
    ${paymentHtml}

    <div class="inv-footer">Terima kasih atas kepercayaan Anda kepada ${escapeHtml(bizName(s))}.</div>
  `;
}

function thermalBody(data, s, width) {
  const items = (data.items || []).map(it => `
    <div class="r-item">
      <div class="r-item-name">${escapeHtml(it.item_name)}</div>
      ${it.description ? `<div class="r-item-desc">${escapeHtml(it.description)}</div>` : ""}
      <div class="r-row"><span>${Number(it.quantity)} ${escapeHtml(it.unit_name_snapshot||"")} x ${currency(it.unit_cost)}</span><span>${currency(it.line_total)}</span></div>
    </div>
  `).join("");
  const discountRow = (data.discount_type && data.discount_type !== "none") ? `<div class="r-row"><span>Diskon</span><span>-${currency(data.discount_amount)}</span></div>` : "";
  const taxRow = (data.tax_type && data.tax_type !== "none") ? `<div class="r-row"><span>${escapeHtml(data.tax_name||"Pajak")}</span><span>${currency(data.tax_amount)}</span></div>` : "";
  const paymentHtml = data.payment_info_snapshot ? `
    <div class="r-line"></div>
    <div style="font-weight:600;">${escapeHtml(data.payment_info_snapshot.title||"Pembayaran")}</div>
    <div class="r-row"><span>${escapeHtml(data.payment_info_snapshot.bank||"")}</span></div>
    <div class="r-row"><span>A/n ${escapeHtml(data.payment_info_snapshot.account_name||"")}</span></div>
    <div class="r-row"><span>${escapeHtml(data.payment_info_snapshot.account_number||"")}</span></div>
  ` : "";
  const notesHtml = data.notes ? `<div class="r-line"></div><div style="white-space:pre-wrap;font-size:9pt;">${escapeHtml(data.notes)}</div>` : "";

  return `
    <div class="r-header">
      <div class="r-title">${escapeHtml(bizName(s))}</div>
      <div style="font-size:9pt;">${escapeHtml(bizAddr(s))}</div>
      ${s?.business_phone ? `<div style="font-size:9pt;">${escapeHtml(s.business_phone)}</div>` : ""}
    </div>
    <div class="r-line"></div>
    <div class="r-row"><span>Invoice</span><span>${escapeHtml(data.invoice_number)}</span></div>
    <div class="r-row"><span>Tanggal</span><span>${formatDate(data.invoice_date)}</span></div>
    <div class="r-row"><span>Jatuh Tempo</span><span>${formatDate(data.due_date)}</span></div>
    <div class="r-row"><span>Customer</span><span>${escapeHtml(data.customer_name_snapshot||"-")}</span></div>
    <div class="r-line"></div>
    ${items}
    <div class="r-line"></div>
    <div class="r-row"><span>Subtotal</span><span>${currency(data.subtotal)}</span></div>
    ${discountRow}
    ${taxRow}
    <div class="r-row r-total"><span>TOTAL</span><span>${currency(data.grand_total)}</span></div>
    ${paymentHtml}
    ${notesHtml}
    <div class="r-line"></div>
    <div style="text-align:center;font-size:8pt;">Terima kasih</div>
  `;
}

export function paperClass(size) {
  if (size === "A5") return "paper a5";
  if (size === "THERMAL58") return "paper thermal58 thermal";
  if (size === "THERMAL80") return "paper thermal80 thermal";
  return "paper";
}

export function renderPreviewHtml(data, size, settings) {
  const sz = size || data.paper_size || "A4";
  const cls = paperClass(sz);
  const body = (sz === "THERMAL58" || sz === "THERMAL80") ? thermalBody(data, settings, sz) : a4Body(data, settings);
  return `<div class="${cls}">${body}</div>`;
}

export function renderPrintHtml(data, size, settings) {
  const sz = size || data.paper_size || "A4";
  const cls = paperClass(sz);
  const body = (sz === "THERMAL58" || sz === "THERMAL80") ? thermalBody(data, settings, sz) : a4Body(data, settings);
  const pageStyle = (sz === "THERMAL58") ? "size: 58mm auto;" : (sz === "THERMAL80") ? "size: 80mm auto;" : (sz === "A5") ? "size: A5 portrait;" : (sz === "CUSTOM") ? `size: ${ (data.custom_w||210)}mm ${(data.custom_h||297)}mm;` : "size: A4 portrait;";
  // custom dims not in data; handle via settings? keep A4 default
  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<title>Invoice ${escapeHtml(data.invoice_number)}</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Playfair+Display:wght@700&display=swap" rel="stylesheet">
<style>
  ${cssForPrint()}
  @page { ${pageStyle} margin: 0; }
  body { margin: 0; }
  .paper { box-shadow: none; margin: 0; }
</style>
</head>
<body>
<div class="${cls}">${body}</div>
<script>window.onload = () => { };</script>
</body>
</html>`;
}

function cssForPrint() {
  // inline a subset of invoice.css + main.css paper styles
  return `
    * { box-sizing: border-box; }
    body { font-family: "Inter", sans-serif; background: #fff; color: #111; }
    .paper { background: #fff; color: #111; padding: 24mm 20mm; font-size: 11pt; line-height: 1.4; width: 210mm; min-height: 297mm; margin: 0 auto; }
    .paper.a5 { width: 148mm; min-height: 210mm; padding: 16mm 14mm; }
    .paper.thermal58 { width: 58mm; min-height: auto; padding: 4mm 3mm; font-size: 9pt; }
    .paper.thermal80 { width: 80mm; min-height: auto; padding: 4mm 4mm; font-size: 10pt; }
    .inv-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 16px; }
    .inv-logo-block { display: flex; align-items: center; gap: 10px; }
    .inv-logo { width: 56px; height: 56px; object-fit: contain; }
    .inv-biz-name { font-weight: 700; font-size: 13pt; color: #0f172a; }
    .inv-biz-info { font-size: 9pt; color: #475569; line-height: 1.3; }
    .inv-title { font-family: "Playfair Display", Georgia, serif; font-size: 26pt; font-weight: 700; color: #0f172a; text-align: right; }
    .inv-number { font-size: 11pt; font-weight: 600; text-align: right; margin-top: 2px; }
    .inv-dates { font-size: 10pt; text-align: right; margin-top: 6px; color: #475569; }
    .inv-billto { margin: 16px 0; }
    .inv-billto-label { font-size: 9pt; text-transform: uppercase; letter-spacing: 1px; color: #94a3b8; font-weight: 600; margin-bottom: 4px; }
    .inv-billto-name { font-weight: 700; font-size: 12pt; }
    .inv-billto-addr { font-size: 10pt; color: #475569; white-space: pre-line; }
    .inv-table { width: 100%; border-collapse: collapse; margin-top: 12px; }
    .inv-table th { background: #f1f5f9; padding: 8px 6px; font-size: 9pt; text-transform: uppercase; letter-spacing: .5px; color: #475569; font-weight: 600; border-bottom: 1px solid #e2e8f0; text-align: left; }
    .inv-table td { padding: 8px 6px; font-size: 10pt; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
    .inv-table .item-name { font-weight: 600; color: #0f172a; }
    .inv-table .item-desc { font-size: 9pt; color: #64748b; margin-top: 2px; white-space: pre-wrap; }
    .inv-table .num { text-align: right; }
    .inv-table .qty { text-align: center; }
    .inv-totals { margin-top: 12px; display: flex; justify-content: flex-end; }
    .inv-totals-box { width: 50%; }
    .inv-total-row { display: flex; justify-content: space-between; padding: 4px 0; font-size: 10pt; }
    .inv-total-row.grand { font-weight: 700; font-size: 12pt; border-top: 2px solid #0f172a; padding-top: 8px; margin-top: 4px; }
    .inv-notes { margin-top: 16px; font-size: 9pt; color: #475569; white-space: pre-wrap; }
    .inv-payment { margin-top: 16px; border-top: 1px dashed #cbd5e1; padding-top: 12px; }
    .inv-payment-title { font-weight: 600; font-size: 10pt; margin-bottom: 6px; }
    .inv-payment-row { font-size: 9pt; color: #475569; }
    .inv-footer { margin-top: 24px; text-align: center; font-size: 9pt; color: #94a3b8; }
    .thermal .r-header { text-align: center; margin-bottom: 8px; }
    .thermal .r-title { font-weight: 700; font-size: 12pt; }
    .thermal .r-line { border-top: 1px dashed #999; margin: 6px 0; }
    .thermal .r-row { display: flex; justify-content: space-between; font-size: 9pt; }
    .thermal .r-item { margin: 4px 0; }
    .thermal .r-item-name { font-weight: 600; }
    .thermal .r-item-desc { font-size: 8pt; color: #555; }
    .thermal .r-total { font-weight: 700; font-size: 11pt; }
  `;
}