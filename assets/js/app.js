import { requireAuth, logout, currentUser } from "./auth.js?v=20261201";
import { escapeHtml } from "./utils.js";
import { APP_ROOT } from "../../services/base.js";

const MENU = [
  { id: "dashboard", label: "Dashboard", icon: "layout-dashboard", href: APP_ROOT + "dashboard.html" },
  { id: "create", label: "Create Invoice", icon: "file-plus", href: APP_ROOT + "pages/invoices/create.html" },
  { id: "invoices", label: "All Invoices", icon: "files", href: APP_ROOT + "pages/invoices/list.html" },
  { id: "customers", label: "Customers", icon: "users", href: APP_ROOT + "pages/customers/list.html" },
  { id: "payments", label: "Payments", icon: "credit-card", href: APP_ROOT + "pages/payments/list.html" },
  { id: "reports", label: "Reports", icon: "bar-chart-3", href: APP_ROOT + "pages/reports/index.html" },
  { id: "settings", label: "Settings", icon: "settings", href: APP_ROOT + "pages/settings/index.html" },
];

export function applyTheme() {
  const t = localStorage.getItem("theme") || "light";
  document.documentElement.setAttribute("data-theme", t);
  document.body.classList.toggle("dark", t === "dark");
}

export function toggleTheme() {
  const cur = localStorage.getItem("theme") || "light";
  const next = cur === "light" ? "dark" : "light";
  localStorage.setItem("theme", next);
  applyTheme();
  updateThemeIcon();
}

function updateThemeIcon() {
  const btn = document.querySelector("#theme-toggle");
  if (!btn) return;
  const t = localStorage.getItem("theme") || "light";
  btn.innerHTML = t === "light" ? `<i data-lucide="moon"></i>` : `<i data-lucide="sun"></i>`;
  if (window.lucide) window.lucide.createIcons();
}

export function renderLayout(activeId, pageTitle, breadcrumb = "") {
  applyTheme();
  const user = null;
  const sidebarHtml = `
    <aside id="sidebar" class="sidebar">
      <div class="sidebar-brand">
        <div class="brand-mark">KD</div>
        <div class="brand-text">
          <div class="brand-name">KRISNA DIGITAL</div>
          <div class="brand-sub">Invoice System</div>
        </div>
        <button id="sidebar-toggle" class="sidebar-toggle" aria-label="Toggle sidebar"><i data-lucide="panel-left-close"></i></button>
      </div>
      <nav class="sidebar-nav">
        ${MENU.map(m => `
          <a href="${m.href}" class="nav-item ${m.id === activeId ? "active" : ""}" data-id="${m.id}">
            <i data-lucide="${m.icon}"></i>
            <span>${m.label}</span>
          </a>
        `).join("")}
      </nav>
      <div class="sidebar-footer">
        <button id="logout-btn" class="nav-item"><i data-lucide="log-out"></i><span>Logout</span></button>
      </div>
    </aside>
    <div id="sidebar-backdrop" class="sidebar-backdrop"></div>
  `;

  const topbarHtml = `
    <header class="topbar">
      <button id="mobile-menu-btn" class="mobile-menu-btn" aria-label="Menu"><i data-lucide="menu"></i></button>
      <div class="topbar-title">
        <h1>${escapeHtml(pageTitle)}</h1>
        ${breadcrumb ? `<div class="breadcrumb">${breadcrumb}</div>` : ""}
      </div>
      <div class="topbar-actions">
        <button id="theme-toggle" class="icon-btn" aria-label="Toggle theme"><i data-lucide="moon"></i></button>
        <div class="account-chip" id="account-chip"><i data-lucide="user"></i><span id="account-email">Admin</span></div>
      </div>
    </header>
  `;

  // wrap page content
  const root = document.body;
  // find main content container
  const content = document.getElementById("page-content");
  if (!content) return;

  // build shell if not present
  if (!document.getElementById("app-shell")) {
    const shell = document.createElement("div");
    shell.id = "app-shell";
    shell.className = "app-shell";
    shell.innerHTML = sidebarHtml + `<div class="main-area">${topbarHtml}<main class="page-main"></main></div>`;
    // move content into main
    const main = shell.querySelector("main.page-main");
    main.appendChild(content);
    root.insertBefore(shell, root.firstChild);
  }

  // events
  const sidebar = document.getElementById("sidebar");
  const shell = document.getElementById("app-shell");
  const toggle = document.getElementById("sidebar-toggle");
  if (toggle) toggle.onclick = () => {
    // On mobile, the sidebar's panel button closes the drawer
    if (window.matchMedia("(max-width: 768px)").matches) {
      sidebar.classList.remove("open");
      const bd = document.getElementById("sidebar-backdrop");
      if (bd) bd.classList.remove("show");
      return;
    }
    sidebar.classList.toggle("collapsed");
    shell.classList.toggle("sidebar-collapsed", sidebar.classList.contains("collapsed"));
    localStorage.setItem("sidebarCollapsed", sidebar.classList.contains("collapsed"));
  };
  if (localStorage.getItem("sidebarCollapsed") === "true") { sidebar.classList.add("collapsed"); shell.classList.add("sidebar-collapsed"); }

  const mobileBtn = document.getElementById("mobile-menu-btn");
  const backdrop = document.getElementById("sidebar-backdrop");
  if (mobileBtn) mobileBtn.onclick = () => {
    const isOpen = sidebar.classList.contains("open");
    sidebar.classList.toggle("open", !isOpen);
    backdrop.classList.toggle("show", !isOpen);
  };
  if (backdrop) backdrop.onclick = () => {
    sidebar.classList.remove("open");
    backdrop.classList.remove("show");
  };

  const themeBtn = document.getElementById("theme-toggle");
  if (themeBtn) themeBtn.onclick = toggleTheme;
  updateThemeIcon();

  const logoutBtn = document.getElementById("logout-btn");
  if (logoutBtn) logoutBtn.onclick = async () => {
    if (await (await import("./utils.js")).confirmDialog("Yakin ingin logout?")) {
      await logout();
    }
  };

  // load user email
  (async () => {
    try {
      const u = await currentUser();
      if (u && u.email) {
        const el = document.getElementById("account-email");
        if (el) el.textContent = u.email;
      }
    } catch (e) {}
  })();

  if (window.lucide) window.lucide.createIcons();
}

export async function initPage(activeId, pageTitle, breadcrumb = "") {
  await requireAuth();
  renderLayout(activeId, pageTitle, breadcrumb);
}