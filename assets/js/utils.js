// ============================================================
// Utility functions
// ============================================================

export const IDR = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export function formatMoney(value) {
  const n = Number(value);
  if (!isFinite(n)) return "Rp0";
  return "Rp" + n.toLocaleString("id-ID", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

export function formatNumber(value) {
  const n = Number(value);
  if (!isFinite(n)) return "0";
  return n.toLocaleString("id-ID");
}

export function parseNumber(v) {
  if (v === null || v === undefined || v === "") return 0;
  if (typeof v === "number") return v;
  const s = String(v).replace(/[^\d.,-]/g, "").replace(/\./g, "").replace(",", ".");
  const n = Number(s);
  return isFinite(n) ? n : 0;
}

export function roundMoney(n) {
  // avoid floating point: round to 2 decimals
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

export function escapeHtml(s) {
  if (s === null || s === undefined) return "";
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function formatDate(date, format = "DD-MM-YYYY") {
  if (!date) return "";
  const d = (date instanceof Date) ? date : new Date(date);
  if (isNaN(d.getTime())) return String(date);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  const months = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
  if (format === "DD-MM-YYYY") return `${dd}-${mm}-${yyyy}`;
  if (format === "DD/MM/YYYY") return `${dd}/${mm}/${yyyy}`;
  if (format === "YYYY-MM-DD") return `${yyyy}-${mm}-${dd}`;
  if (format === "long") return `${d.getDate()} ${months[d.getMonth()]} ${yyyy}`;
  return `${dd}-${mm}-${yyyy}`;
}

export function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}

export function addDaysISO(iso, days) {
  const d = new Date(iso);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}

// Safe math expression evaluator (no eval/Function)
export function safeEval(expr) {
  // tokenize
  const s = String(expr).replace(/\s+/g, "");
  if (s === "") return 0;
  // validate characters
  if (!/^[0-9+\-*/.(),]+$/.test(s)) throw new Error("Karakter tidak valid");
  // shunting-yard
  const tokens = tokenize(s);
  const rpn = toRPN(tokens);
  const result = evalRPN(rpn);
  if (!isFinite(result)) throw new Error("Hasil tidak valid");
  return result;
}

function tokenize(s) {
  const tokens = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/[0-9.]/.test(c)) {
      let num = "";
      while (i < s.length && /[0-9.]/.test(s[i])) { num += s[i]; i++; }
      if ((num.match(/\./g) || []).length > 1) throw new Error("Angka tidak valid");
      tokens.push({ type: "num", value: Number(num) });
    } else if (c === "+" || c === "-" || c === "*" || c === "/") {
      tokens.push({ type: "op", value: c });
      i++;
    } else if (c === "(" || c === ")") {
      tokens.push({ type: "paren", value: c });
      i++;
    } else {
      throw new Error("Karakter tidak dikenal: " + c);
    }
  }
  return tokens;
}

function precedence(op) {
  if (op === "+" || op === "-") return 1;
  if (op === "*" || op === "/") return 2;
  return 0;
}

function toRPN(tokens) {
  const output = [];
  const ops = [];
  for (const t of tokens) {
    if (t.type === "num") output.push(t);
    else if (t.type === "op") {
      while (ops.length && ops[ops.length-1].type === "op" &&
             precedence(ops[ops.length-1].value) >= precedence(t.value)) {
        output.push(ops.pop());
      }
      ops.push(t);
    } else if (t.type === "paren" && t.value === "(") {
      ops.push(t);
    } else if (t.type === "paren" && t.value === ")") {
      while (ops.length && !(ops[ops.length-1].type === "paren" && ops[ops.length-1].value === "(")) {
        output.push(ops.pop());
      }
      if (!ops.length) throw new Error("Kurung tidak seimbang");
      ops.pop();
    }
  }
  while (ops.length) {
    const o = ops.pop();
    if (o.type === "paren") throw new Error("Kurung tidak seimbang");
    output.push(o);
  }
  return output;
}

function evalRPN(rpn) {
  const stack = [];
  for (const t of rpn) {
    if (t.type === "num") stack.push(t.value);
    else {
      const b = stack.pop();
      const a = stack.pop();
      if (a === undefined || b === undefined) throw new Error("Ekspresi tidak valid");
      if (t.value === "+") stack.push(a + b);
      else if (t.value === "-") stack.push(a - b);
      else if (t.value === "*") stack.push(a * b);
      else if (t.value === "/") {
        if (b === 0) throw new Error("Pembagian dengan nol");
        stack.push(a / b);
      }
    }
  }
  if (stack.length !== 1) throw new Error("Ekspresi tidak valid");
  return stack[0];
}

export function toast(message, type = "info", duration = 3000) {
  let container = document.getElementById("toast-container");
  if (!container) {
    container = document.createElement("div");
    container.id = "toast-container";
    container.style.cssText = "position:fixed;top:16px;right:16px;z-index:9999;display:flex;flex-direction:column;gap:8px;";
    document.body.appendChild(container);
  }
  const el = document.createElement("div");
  const colors = { info: "#3b82f6", success: "#10b981", error: "#ef4444", warning: "#f59e0b" };
  el.style.cssText = `background:${colors[type]||colors.info};color:#fff;padding:12px 16px;border-radius:8px;box-shadow:0 4px 12px rgba(0,0,0,.15);min-width:240px;max-width:360px;font-size:14px;opacity:0;transition:opacity .2s;`;
  el.textContent = message;
  container.appendChild(el);
  requestAnimationFrame(() => { el.style.opacity = "1"; });
  setTimeout(() => { el.style.opacity = "0"; setTimeout(() => el.remove(), 200); }, duration);
}

export function confirmDialog(message) {
  return new Promise((resolve) => {
    const overlay = document.createElement("div");
    overlay.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.4);z-index:10000;display:flex;align-items:center;justify-content:center;";
    const box = document.createElement("div");
    box.style.cssText = "background:#fff;border-radius:12px;padding:24px;max-width:420px;width:90%;box-shadow:0 20px 60px rgba(0,0,0,.2);";
    box.innerHTML = `
      <p style="margin:0 0 16px;font-size:15px;color:#111;">${escapeHtml(message)}</p>
      <div style="display:flex;gap:8px;justify-content:flex-end;">
        <button id="cd-cancel" style="padding:8px 16px;border:1px solid #ddd;background:#fff;border-radius:6px;cursor:pointer;">Batal</button>
        <button id="cd-ok" style="padding:8px 16px;border:none;background:#ef4444;color:#fff;border-radius:6px;cursor:pointer;">Konfirmasi</button>
      </div>`;
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    box.querySelector("#cd-cancel").onclick = () => { overlay.remove(); resolve(false); };
    box.querySelector("#cd-ok").onclick = () => { overlay.remove(); resolve(true); };
  });
}

export function setLoading(btn, loading) {
  if (!btn) return;
  if (loading) {
    btn.dataset.origText = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = `<span class="spinner-border spinner-border-sm me-2"></span>Memproses...`;
  } else {
    btn.disabled = false;
    if (btn.dataset.origText) btn.innerHTML = btn.dataset.origText;
  }
}

export const UNITS_DEFAULT = ["pcs","lembar","meter","cm","m²","paket","set","box","rim","buku","roll","jam","unit"];