/**
 * RK Library — Protected Admin CMS Dashboard
 * Full dynamic control over total seats, shift timings, interactive seat assignment/swap/vacate,
 * booking approvals, member & fee dues management (+ one-click WhatsApp reminders),
 * pricing plans, facilities, reviews, ALL images/uploads (hero, logo, gallery, avatars),
 * site settings (CMS), and JSON backup/reset.
 */

import { store } from "./store.js";
import { DEMO_ADMIN } from "./config.js";
import { DEFAULT_IMAGES } from "./default-data.js";
import { renderBrandMark } from "./ui-public.js";
import { renderImagePicker, wireImagePicker } from "./image-picker.js";
import { openReceiptModal } from "./ui-student.js";
import {
  escapeHtml,
  sanitizeUrl,
  sanitizeEmbedUrl,
  formatCurrency,
  formatDate,
  formatTime12,
  formatBytes,
  getInitials,
  toWhatsAppUrl,
  exportMembersCsv,
  downloadFile,
  todayISO,
  showToast,
  showConfirmDialog,
  refreshIcons,
  FACILITY_ICON_OPTIONS
} from "./utils.js";

const adminState = {
  activeTab: "overview", // overview | seats | members | plans | media | content | settings
  selectedShiftId: null,
  memberSearch: "",
  memberStatusFilter: "all", // all | Paid | Pending | Overdue
  memberShiftFilter: "all"
};

function statusBadge(status) {
  if (status === "Paid") {
    return `<span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300">Paid</span>`;
  }
  if (status === "Overdue") {
    return `<span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 dark:bg-rose-950/70 text-rose-800 dark:text-rose-300">Overdue</span>`;
  }
  return `<span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300">Pending</span>`;
}

function buildFeeReminderMessage(member) {
  const s = store.data.settings;
  const shift = store.getShiftById(member.shiftId);
  return `Namaste ${member.name}, this is a gentle reminder from ${s.libraryName}. Your ${member.planName} (${shift?.name || ""}) membership fee of ${formatCurrency(member.feeAmount, s.currency)} for Seat #${member.seatNumber || "—"} is ${member.feeStatus.toLowerCase()} (Due Date: ${formatDate(member.nextDueDate)}). Please clear it at the library desk or via UPI. Thank you!`;
}

export function renderAdminDashboard(container, { onNavigate, isDark, onToggleTheme }) {
  const admin = store.getCurrentAdmin();
  const s = store.data.settings;

  if (!admin) {
    renderAdminLogin(container, { s, onNavigate, isDark, onToggleTheme });
    return;
  }

  if (!adminState.selectedShiftId || !store.data.shifts.some((sh) => sh.id === adminState.selectedShiftId)) {
    adminState.selectedShiftId = store.data.shifts[0]?.id || null;
  }

  const metrics = store.getOverviewMetrics();
  const tabs = [
    { id: "overview", icon: "layout-dashboard", label: "Overview" },
    { id: "seats", icon: "layout-grid", label: "Seats & Shifts" },
    {
      id: "members",
      icon: "users",
      label: "Members & Dues",
      badge: metrics.pendingBookingsCount > 0 ? metrics.pendingBookingsCount : null
    },
    { id: "plans", icon: "indian-rupee", label: "Pricing & Plans" },
    { id: "media", icon: "image-plus", label: "Photos & Media" },
    { id: "content", icon: "sparkles", label: "Facilities & Reviews" },
    { id: "settings", icon: "settings", label: "Site Settings" }
  ];

  const rerender = () => renderAdminDashboard(container, { onNavigate, isDark: document.documentElement.classList.contains("dark"), onToggleTheme });

  container.innerHTML = `
    <div class="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col">
      <!-- Top Admin Bar -->
      <header class="sticky top-0 z-40 bg-navy-950 text-white border-b border-navy-800 shadow-sm">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <button type="button" data-nav="public" class="flex items-center gap-2.5 min-w-0 text-left">
              ${renderBrandMark(s, "w-9 h-9")}
              <div class="min-w-0 leading-tight">
                <span class="font-display font-bold text-base sm:text-lg block truncate">${escapeHtml(s.libraryName)}</span>
                <span class="text-[11px] text-amber-300 font-semibold block">Admin CMS Console</span>
              </div>
            </button>
          </div>

          <div class="flex items-center gap-2">
            <span class="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium ${store.mode === "firebase" ? "bg-emerald-900/70 text-emerald-200" : "bg-blue-900/70 text-blue-200"}">
              <span class="w-1.5 h-1.5 rounded-full ${store.mode === "firebase" ? "bg-emerald-400" : "bg-blue-300"}"></span>
              ${store.mode === "firebase" ? "Firebase Live" : "Local Demo"}
            </span>
            <button type="button" id="btn-theme-toggle" class="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center transition" aria-label="Toggle dark mode">
              <i data-lucide="${isDark ? "sun" : "moon"}" class="w-4 h-4"></i>
            </button>
            <button type="button" data-nav="public" class="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold flex items-center gap-1.5 transition">
              <i data-lucide="external-link" class="w-3.5 h-3.5"></i> <span class="hidden sm:inline">View Site</span>
            </button>
            <button type="button" id="btn-admin-logout" class="px-3 py-2 rounded-xl bg-rose-600/90 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-1.5 transition">
              <i data-lucide="log-out" class="w-3.5 h-3.5"></i> <span class="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>

        <!-- Tab Navigation Bar (Scrollable on Mobile) -->
        <div class="bg-navy-900/90 border-t border-white/10">
          <div class="max-w-7xl mx-auto px-3 sm:px-6 flex items-center gap-1.5 overflow-x-auto no-scrollbar py-2">
            ${tabs.map((t) => `
              <button type="button" data-admin-tab="${t.id}"
                class="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap flex items-center gap-2 transition shrink-0 ${
                  adminState.activeTab === t.id
                    ? "bg-white text-navy-950 shadow-sm"
                    : "text-blue-100 hover:bg-white/10"
                }">
                <i data-lucide="${t.icon}" class="w-4 h-4"></i>
                <span>${escapeHtml(t.label)}</span>
                ${t.badge ? `<span class="px-1.5 py-0.5 rounded-full bg-amber-400 text-navy-950 text-[10px] font-bold font-mono-num">${t.badge}</span>` : ""}
              </button>
            `).join("")}
          </div>
        </div>
      </header>

      <!-- Active Tab Workspace -->
      <main id="admin-tab-body" class="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8"></main>
    </div>
  `;

  container.querySelector("#btn-theme-toggle")?.addEventListener("click", onToggleTheme);
  container.querySelectorAll("[data-nav]").forEach((btn) => btn.addEventListener("click", () => onNavigate(btn.dataset.nav)));
  container.querySelector("#btn-admin-logout")?.addEventListener("click", async () => {
    await store.logout();
    showToast("Signed out of Admin Dashboard.", "info");
    rerender();
  });
  container.querySelectorAll("[data-admin-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      adminState.activeTab = btn.dataset.adminTab;
      rerender();
    });
  });

  const body = container.querySelector("#admin-tab-body");
  if (adminState.activeTab === "overview") renderOverviewTab(body, metrics, rerender);
  else if (adminState.activeTab === "seats") renderSeatsTab(body, rerender);
  else if (adminState.activeTab === "members") renderMembersTab(body, rerender);
  else if (adminState.activeTab === "plans") renderPlansTab(body, rerender);
  else if (adminState.activeTab === "media") renderMediaTab(body, rerender);
  else if (adminState.activeTab === "content") renderContentTab(body, rerender);
  else if (adminState.activeTab === "settings") renderSettingsTab(body, rerender);

  refreshIcons();
}

function renderAdminLogin(container, { s, onNavigate, isDark, onToggleTheme }) {
  container.innerHTML = `
    <div class="min-h-screen bg-navy-950 text-white flex flex-col">
      <header class="px-4 sm:px-6 h-16 flex items-center justify-between max-w-5xl w-full mx-auto">
        <button type="button" data-nav="public" class="inline-flex items-center gap-2 text-sm font-semibold text-blue-100 hover:text-white">
          <i data-lucide="arrow-left" class="w-4 h-4"></i> Back to ${escapeHtml(s.libraryName)}
        </button>
        <button type="button" id="btn-theme-toggle" class="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center" aria-label="Toggle dark mode">
          <i data-lucide="${isDark ? "sun" : "moon"}" class="w-4 h-4"></i>
        </button>
      </header>

      <main class="flex-1 flex items-center justify-center px-4 py-10">
        <div class="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-200/20 p-7 sm:p-8 shadow-2xl animate-scale-in">
          <div class="flex items-center gap-3">
            ${renderBrandMark(s, "w-11 h-11")}
            <div>
              <h1 class="font-display text-2xl font-bold text-navy-950 dark:text-white leading-tight">Admin Login</h1>
              <p class="text-xs text-slate-500 dark:text-slate-400">Protected management dashboard</p>
            </div>
          </div>

          <form id="admin-login-form" class="mt-6 space-y-4">
            <div>
              <label for="adm-email" class="block text-sm font-semibold text-slate-800 dark:text-slate-100 mb-1.5">Admin Email</label>
              <input id="adm-email" name="email" type="email" required placeholder="admin@rklibrary.in"
                class="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40" />
            </div>
            <div>
              <label for="adm-pass" class="block text-sm font-semibold text-slate-800 dark:text-slate-100 mb-1.5">Password</label>
              <input id="adm-pass" name="password" type="password" required placeholder="Enter admin password"
                class="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40" />
            </div>
            <div id="admin-login-error" class="hidden rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 p-3 text-xs text-rose-700 dark:text-rose-300 font-medium"></div>
            <button type="submit" class="w-full py-3 rounded-xl bg-navy-900 dark:bg-blue-600 hover:bg-navy-800 dark:hover:bg-blue-500 text-white font-bold text-sm shadow-md transition">
              Unlock Dashboard
            </button>
          </form>

          ${store.mode === "local" ? `
            <div class="mt-6 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-4 text-xs text-slate-800 dark:text-amber-100">
              <div class="flex items-center justify-between gap-2">
                <span class="font-bold">Default Demo Admin Credentials</span>
                <button type="button" id="btn-fill-demo-admin" class="text-blue-700 dark:text-blue-300 font-semibold hover:underline">Auto-fill</button>
              </div>
              <p class="mt-1.5 font-mono-num">Email: ${escapeHtml(DEMO_ADMIN.email)}</p>
              <p class="font-mono-num">Password: ${escapeHtml(DEMO_ADMIN.password)}</p>
            </div>
          ` : `
            <p class="mt-5 text-[11px] text-slate-500 text-center">Authenticated via Firebase Auth + Firestore admins role check.</p>
          `}
        </div>
      </main>
    </div>
  `;

  refreshIcons();
  container.querySelector("#btn-theme-toggle")?.addEventListener("click", onToggleTheme);
  container.querySelectorAll("[data-nav]").forEach((btn) => btn.addEventListener("click", () => onNavigate(btn.dataset.nav)));
  container.querySelector("#btn-fill-demo-admin")?.addEventListener("click", () => {
    container.querySelector("#adm-email").value = DEMO_ADMIN.email;
    container.querySelector("#adm-pass").value = DEMO_ADMIN.password;
  });
  container.querySelector("#admin-login-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const errBox = container.querySelector("#admin-login-error");
    errBox.classList.add("hidden");
    const fd = new FormData(e.currentTarget);
    try {
      await store.loginAdmin(fd.get("email"), fd.get("password"));
      showToast("Admin dashboard unlocked.", "success");
      renderAdminDashboard(container, { onNavigate, isDark, onToggleTheme });
    } catch (err) {
      errBox.textContent = err.message || "Invalid credentials.";
      errBox.classList.remove("hidden");
    }
  });
}

/* ==================== 1. OVERVIEW TAB ==================== */
function renderOverviewTab(root, metrics, rerender) {
  const s = store.data.settings;
  const pendingBookings = store.data.bookings.filter((b) => b.status === "pending");
  const dueMembers = store.data.members.filter((m) => m.active && (m.feeStatus === "Pending" || m.feeStatus === "Overdue"));

  root.innerHTML = `
    <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
      <div>
        <h1 class="font-display text-2xl sm:text-3xl font-bold text-navy-950 dark:text-white">Library Overview</h1>
        <p class="text-sm text-slate-600 dark:text-slate-400">Live snapshot of seats, bookings, collections, and dues.</p>
      </div>
      <div class="flex flex-wrap gap-2">
        <button type="button" data-jump="media" class="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-50">
          <i data-lucide="image-plus" class="w-4 h-4 text-blue-600"></i> Upload Photos
        </button>
        <button type="button" data-jump="seats" class="px-3.5 py-2 rounded-xl bg-navy-900 dark:bg-blue-600 text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-navy-800">
          <i data-lucide="layout-grid" class="w-4 h-4"></i> Manage Seats
        </button>
      </div>
    </div>

    <!-- KPI Grid -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <div class="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 surface-card">
        <p class="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Active Members</p>
        <p class="mt-2 font-mono-num text-3xl font-bold text-navy-950 dark:text-white">${metrics.totalMembers}</p>
        <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">Out of ${s.totalSeats} total seats</p>
      </div>
      <div class="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 surface-card">
        <p class="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Pending Requests</p>
        <p class="mt-2 font-mono-num text-3xl font-bold text-amber-600 dark:text-amber-400">${metrics.pendingBookingsCount}</p>
        <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">Awaiting seat approval</p>
      </div>
      <div class="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 surface-card">
        <p class="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Collected This Month</p>
        <p class="mt-2 font-mono-num text-2xl sm:text-3xl font-bold text-emerald-700 dark:text-emerald-400">${formatCurrency(metrics.monthlyRevenue, s.currency)}</p>
        <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">Logged fee receipts</p>
      </div>
      <div class="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 surface-card">
        <p class="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Pending Fee Dues</p>
        <p class="mt-2 font-mono-num text-2xl sm:text-3xl font-bold text-rose-600 dark:text-rose-400">${formatCurrency(metrics.pendingDuesAmount, s.currency)}</p>
        <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">${metrics.pendingDuesCount} member(s) due/overdue</p>
      </div>
    </div>

    <!-- Per-Shift Occupancy -->
    <div class="mt-6 grid grid-cols-1 md:grid-cols-${Math.min(3, metrics.perShift.length || 1)} gap-4">
      ${metrics.perShift.map((item) => {
        const pct = Math.round((item.occupied / Math.max(1, item.total)) * 100);
        return `
          <div class="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 surface-card">
            <div class="flex items-start justify-between gap-2">
              <div>
                <h2 class="font-bold text-navy-950 dark:text-white">${escapeHtml(item.shift.name)}</h2>
                <p class="text-xs font-mono-num text-slate-500 dark:text-slate-400">${formatTime12(item.shift.startTime)} – ${formatTime12(item.shift.endTime)}</p>
              </div>
              <span class="font-mono-num text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">${item.available} free</span>
            </div>
            <div class="mt-4 h-3 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div class="h-full bg-navy-800 dark:bg-blue-500 rounded-full transition-all" style="width:${pct}%"></div>
            </div>
            <div class="mt-2 flex justify-between text-xs text-slate-600 dark:text-slate-300 font-mono-num">
              <span>${item.occupied} Occupied</span>
              <span>${pct}% Filled</span>
            </div>
          </div>
        `;
      }).join("")}
    </div>

    <!-- Two Action Lists -->
    <div class="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
      <!-- Pending Requests -->
      <div class="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 surface-card">
        <div class="flex items-center justify-between mb-4">
          <h2 class="font-display text-lg font-bold text-navy-950 dark:text-white">Pending Booking Requests</h2>
          <button type="button" data-jump="members" class="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline">View all</button>
        </div>
        ${pendingBookings.length ? `
          <div class="space-y-3">
            ${pendingBookings.slice(0, 4).map((b) => `
              <div class="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-3.5 flex items-center justify-between gap-3">
                <div class="min-w-0">
                  <p class="font-bold text-sm text-navy-950 dark:text-white truncate">${escapeHtml(b.name)}</p>
                  <p class="text-xs text-slate-500 dark:text-slate-400 truncate">${escapeHtml(b.planName)} • Seat #${b.preferredSeat || "Any"} • ${escapeHtml(b.phone)}</p>
                </div>
                <button type="button" data-jump="members" class="px-3 py-1.5 rounded-lg bg-navy-900 dark:bg-blue-600 text-white text-xs font-semibold shrink-0">Review</button>
              </div>
            `).join("")}
          </div>
        ` : `<p class="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">No pending seat requests right now.</p>`}
      </div>

      <!-- Dues Reminders -->
      <div class="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 surface-card">
        <div class="flex items-center justify-between mb-4">
          <h2 class="font-display text-lg font-bold text-navy-950 dark:text-white">Upcoming & Overdue Dues</h2>
          <button type="button" data-jump="members" class="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline">Manage dues</button>
        </div>
        ${dueMembers.length ? `
          <div class="space-y-3">
            ${dueMembers.slice(0, 4).map((m) => `
              <div class="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-3.5 flex items-center justify-between gap-3">
                <div class="min-w-0">
                  <div class="flex items-center gap-2">
                    <p class="font-bold text-sm text-navy-950 dark:text-white truncate">${escapeHtml(m.name)}</p>
                    ${statusBadge(m.feeStatus)}
                  </div>
                  <p class="text-xs text-slate-500 dark:text-slate-400 font-mono-num">Seat #${m.seatNumber || "—"} • ${formatCurrency(m.feeAmount, s.currency)} • Due ${formatDate(m.nextDueDate)}</p>
                </div>
                <a href="${escapeHtml(toWhatsAppUrl(m.phone, buildFeeReminderMessage(m)))}" target="_blank" rel="noopener noreferrer"
                  class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shrink-0 inline-flex items-center gap-1">
                  <i data-lucide="message-circle" class="w-3.5 h-3.5"></i> Remind
                </a>
              </div>
            `).join("")}
          </div>
        ` : `<p class="text-sm text-emerald-700 dark:text-emerald-400 py-6 text-center">All active members are paid up!</p>`}
      </div>
    </div>
  `;

  root.querySelectorAll("[data-jump]").forEach((btn) => {
    btn.addEventListener("click", () => {
      adminState.activeTab = btn.dataset.jump;
      rerender();
    });
  });
}

/* ==================== 2. SEATS & SHIFTS TAB ==================== */
function renderSeatsTab(root, rerender) {
  const s = store.data.settings;
  const activeShift = store.getShiftById(adminState.selectedShiftId);
  const seatMap = store.getSeatMap(adminState.selectedShiftId);
  const occupiedCount = seatMap.filter((x) => x.occupied).length;

  root.innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <!-- Total Seat Count Card -->
      <div class="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 surface-card">
        <h2 class="font-display text-xl font-bold text-navy-950 dark:text-white">Total Seat Count</h2>
        <p class="text-xs text-slate-600 dark:text-slate-400 mt-1">Immediately adds or removes seats on the live public seat grid.</p>
        <form id="form-total-seats" class="mt-4 flex items-center gap-3">
          <input type="number" name="totalSeats" min="1" max="500" value="${s.totalSeats}" required
            class="w-28 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 font-mono-num text-lg font-bold focus:outline-none focus:ring-2 focus:ring-blue-500/40" />
          <button type="submit" class="flex-1 py-2.5 px-4 rounded-xl bg-navy-900 dark:bg-blue-600 hover:bg-navy-800 text-white text-sm font-semibold">
            Update Total Seats
          </button>
        </form>
      </div>

      <!-- Shift Manager Card -->
      <div class="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 surface-card">
        <div class="flex items-center justify-between gap-2 mb-3">
          <div>
            <h2 class="font-display text-xl font-bold text-navy-950 dark:text-white">Shift Timings Manager</h2>
            <p class="text-xs text-slate-600 dark:text-slate-400">Edit shift names, start/end hours, or add new shifts.</p>
          </div>
          <button type="button" id="btn-add-shift" class="px-3.5 py-2 rounded-xl bg-navy-900 dark:bg-blue-600 text-white text-xs font-semibold flex items-center gap-1.5">
            <i data-lucide="plus" class="w-4 h-4"></i> Add Shift
          </button>
        </div>

        <div class="space-y-2.5">
          ${store.data.shifts.map((sh) => `
            <div class="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div class="flex items-center gap-2">
                  <span class="font-bold text-sm text-navy-950 dark:text-white">${escapeHtml(sh.name)}</span>
                  ${sh.isFullDay ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300">All-Day Block</span>` : ""}
                </div>
                <p class="text-xs font-mono-num text-slate-600 dark:text-slate-300">${formatTime12(sh.startTime)} – ${formatTime12(sh.endTime)} • ${escapeHtml(sh.description || "")}</p>
              </div>
              <div class="flex items-center gap-2 self-end sm:self-center">
                <button type="button" data-edit-shift="${escapeHtml(sh.id)}" class="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-semibold">Edit</button>
                <button type="button" data-del-shift="${escapeHtml(sh.id)}" class="px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-xs font-semibold">Delete</button>
              </div>
            </div>
          `).join("")}
        </div>
      </div>
    </div>

    <!-- Interactive Admin Seat Map -->
    <div class="mt-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 surface-card">
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 mb-5 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h2 class="font-display text-xl font-bold text-navy-950 dark:text-white">Interactive Seat Map (${escapeHtml(activeShift?.name || "")})</h2>
          <p class="text-xs text-slate-600 dark:text-slate-400">Tap any seat to assign a member, swap seats, view fee status, or vacate.</p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          ${store.data.shifts.map((sh) => `
            <button type="button" data-map-shift="${escapeHtml(sh.id)}"
              class="px-3 py-2 rounded-xl text-xs font-semibold border transition ${
                sh.id === adminState.selectedShiftId
                  ? "bg-navy-900 dark:bg-blue-600 text-white border-navy-900"
                  : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
              }">${escapeHtml(sh.name)}</button>
          `).join("")}
        </div>
      </div>

      <div class="mb-4 text-xs text-slate-600 dark:text-slate-400 flex flex-wrap gap-4 font-medium">
        <span>Total: <strong class="font-mono-num text-navy-950 dark:text-white">${s.totalSeats}</strong></span>
        <span class="text-emerald-700 dark:text-emerald-400">Available: <strong class="font-mono-num">${s.totalSeats - occupiedCount}</strong></span>
        <span class="text-rose-700 dark:text-rose-400">Occupied: <strong class="font-mono-num">${occupiedCount}</strong></span>
      </div>

      <div class="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-10 gap-2 sm:gap-2.5">
        ${seatMap.map((seat) => `
          <button type="button" data-admin-seat="${seat.seatNumber}"
            class="seat-tile h-14 sm:h-16 rounded-xl border-2 flex flex-col items-center justify-center px-1 text-center ${seat.occupied ? "seat-occupied" : "seat-available"}">
            <span class="font-mono-num text-sm font-bold leading-none">${String(seat.seatNumber).padStart(2, "0")}</span>
            <span class="text-[9px] font-semibold mt-1 truncate max-w-full">
              ${seat.occupied ? escapeHtml(seat.occupant.name.split(" ")[0]) : "Free"}
            </span>
          </button>
        `).join("")}
      </div>
    </div>
  `;

  root.querySelector("#form-total-seats")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const nextTotal = parseInt(new FormData(e.currentTarget).get("totalSeats"), 10);
    if (!nextTotal || nextTotal < 1 || nextTotal > 500) {
      return showToast("Enter a seat count between 1 and 500.", "error");
    }
    const maxAssigned = store.data.members.reduce((max, m) => (m.active && m.seatNumber ? Math.max(max, Number(m.seatNumber)) : max), 0);
    if (nextTotal < maxAssigned) {
      const ok = await showConfirmDialog({
        title: "Seats currently assigned above limit",
        message: `Seat #${maxAssigned} is currently assigned to an active member. Reducing total seats to ${nextTotal} will hide seats above #${nextTotal} on the live grid until reassigned. Continue?`,
        confirmLabel: "Update Anyway",
        danger: true
      });
      if (!ok) return;
    }
    await store.updateSettings({ totalSeats: nextTotal });
    showToast(`Total seat count updated to ${nextTotal}!`, "success");
    rerender();
  });

  root.querySelector("#btn-add-shift")?.addEventListener("click", () => openShiftModal(null, rerender));
  root.querySelectorAll("[data-edit-shift]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const sh = store.data.shifts.find((x) => x.id === btn.dataset.editShift);
      if (sh) openShiftModal(sh, rerender);
    });
  });
  root.querySelectorAll("[data-del-shift]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const sh = store.data.shifts.find((x) => x.id === btn.dataset.delShift);
      if (!sh) return;
      const ok = await showConfirmDialog({
        title: `Delete "${sh.name}"?`,
        message: "Plans linked to this shift will also be removed.",
        confirmLabel: "Delete Shift",
        danger: true
      });
      if (!ok) return;
      try {
        await store.deleteShift(sh.id);
        showToast("Shift deleted.", "success");
        rerender();
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  });

  root.querySelectorAll("[data-map-shift]").forEach((btn) => {
    btn.addEventListener("click", () => {
      adminState.selectedShiftId = btn.dataset.mapShift;
      rerender();
    });
  });

  root.querySelectorAll("[data-admin-seat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const seatNum = Number(btn.dataset.adminSeat);
      const seatInfo = seatMap.find((x) => x.seatNumber === seatNum);
      openSeatActionModal(seatInfo, adminState.selectedShiftId, rerender);
    });
  });
}

function openShiftModal(shift, rerender) {
  const isNew = !shift;
  const modal = createModal(isNew ? "Add New Shift" : "Edit Shift Timings", `
    <form id="modal-shift-form" class="space-y-4">
      <div>
        <label class="block text-sm font-semibold mb-1">Shift Name *</label>
        <input name="name" type="text" required value="${escapeHtml(shift?.name || "")}" placeholder="e.g., Afternoon Shift"
          class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm" />
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-sm font-semibold mb-1">Start Time *</label>
          <input name="startTime" type="time" required value="${escapeHtml(shift?.startTime || "06:00")}"
            class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm font-mono-num" />
        </div>
        <div>
          <label class="block text-sm font-semibold mb-1">End Time *</label>
          <input name="endTime" type="time" required value="${escapeHtml(shift?.endTime || "12:00")}"
            class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm font-mono-num" />
        </div>
      </div>
      <div>
        <label class="block text-sm font-semibold mb-1">Short Description</label>
        <input name="description" type="text" value="${escapeHtml(shift?.description || "")}" placeholder="e.g., Quiet morning batch (6 Hours)"
          class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm" />
      </div>
      <label class="flex items-center gap-2.5 text-sm font-medium cursor-pointer">
        <input name="isFullDay" type="checkbox" ${shift?.isFullDay ? "checked" : ""} class="w-4 h-4 rounded text-blue-600" />
        Full-day seat block (occupies seat across all overlapping shifts)
      </label>
      <div class="flex justify-end gap-2 pt-2">
        <button type="button" data-close class="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-sm font-semibold">Cancel</button>
        <button type="submit" class="px-5 py-2.5 rounded-xl bg-navy-900 dark:bg-blue-600 text-white text-sm font-semibold">Save Shift</button>
      </div>
    </form>
  `);
  modal.querySelector("#modal-shift-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    await store.saveShift({
      id: shift?.id || null,
      name: String(fd.get("name")).trim(),
      startTime: String(fd.get("startTime")),
      endTime: String(fd.get("endTime")),
      description: String(fd.get("description") || "").trim(),
      isFullDay: fd.get("isFullDay") === "on"
    });
    modal.remove();
    showToast("Shift timings saved!", "success");
    rerender();
  });
}

function openSeatActionModal(seatInfo, shiftId, rerender) {
  const shift = store.getShiftById(shiftId);
  const occupant = seatInfo.occupant;
  const activeMembers = store.data.members.filter((m) => m.active);

  const modal = createModal(`Seat #${String(seatInfo.seatNumber).padStart(2, "0")} — ${shift?.name || ""}`, `
    ${occupant ? `
      <div class="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 p-4 mb-4">
        <div class="flex items-start justify-between gap-2">
          <div>
            <p class="text-xs font-semibold uppercase text-rose-700 dark:text-rose-300">Currently Occupied</p>
            <h4 class="font-bold text-lg text-navy-950 dark:text-white mt-0.5">${escapeHtml(occupant.name)}</h4>
            <p class="text-xs font-mono-num text-slate-600 dark:text-slate-300">${escapeHtml(occupant.memberCode)} • ${escapeHtml(occupant.phone)}</p>
            <p class="text-xs text-slate-600 dark:text-slate-300 mt-1">Plan: ${escapeHtml(occupant.planName)} • Due: ${formatDate(occupant.nextDueDate)}</p>
          </div>
          ${statusBadge(occupant.feeStatus)}
        </div>
        <div class="mt-4 flex flex-wrap gap-2">
          <button type="button" id="btn-vacate-seat" class="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold">Vacate Seat</button>
          <a href="${escapeHtml(toWhatsAppUrl(occupant.phone, buildFeeReminderMessage(occupant)))}" target="_blank" rel="noopener noreferrer"
            class="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1">
            <i data-lucide="message-circle" class="w-3.5 h-3.5"></i> WhatsApp Reminder
          </a>
        </div>
      </div>
    ` : `
      <div class="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3.5 mb-4 text-xs text-emerald-800 dark:text-emerald-200 font-semibold">
        This seat is currently free in ${escapeHtml(shift?.name || "")}. Assign an existing member below.
      </div>
    `}

    <form id="form-assign-seat" class="space-y-4">
      <div>
        <label class="block text-sm font-semibold mb-1.5">${occupant ? "Swap / Reassign seat to another member" : "Assign Seat to Member"}</label>
        <select name="memberId" required class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm">
          <option value="">Choose member...</option>
          ${activeMembers.filter((m) => m.id !== occupant?.id).map((m) => `
            <option value="${escapeHtml(m.id)}">
              ${escapeHtml(m.name)} (${escapeHtml(m.memberCode)}) — Currently: ${m.seatNumber ? `Seat #${m.seatNumber}` : "Unassigned"}
            </option>
          `).join("")}
        </select>
      </div>
      <div class="flex justify-end gap-2">
        <button type="button" data-close class="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-sm font-semibold">Close</button>
        <button type="submit" class="px-4 py-2 rounded-xl bg-navy-900 dark:bg-blue-600 text-white text-sm font-semibold">
          ${occupant ? "Swap Seat" : "Assign Seat"}
        </button>
      </div>
    </form>
  `);

  modal.querySelector("#btn-vacate-seat")?.addEventListener("click", async () => {
    await store.vacateSeat(occupant.id);
    modal.remove();
    showToast(`Seat #${seatInfo.seatNumber} vacated!`, "success");
    rerender();
  });

  modal.querySelector("#form-assign-seat")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const targetMemberId = new FormData(e.currentTarget).get("memberId");
    if (!targetMemberId) return;
    const res = await store.assignOrSwapSeat(targetMemberId, seatInfo.seatNumber, shiftId);
    modal.remove();
    showToast(
      res.swappedWith
        ? `Seats swapped cleanly with ${res.swappedWith.name}!`
        : `Seat #${seatInfo.seatNumber} assigned!`,
      "success"
    );
    rerender();
  });
}

/* ==================== 3. MEMBERS & FEE DUES TAB ==================== */
function renderMembersTab(root, rerender) {
  const s = store.data.settings;
  const pendingBookings = store.data.bookings.filter((b) => b.status === "pending");

  const filtered = store.data.members.filter((m) => {
    if (adminState.memberStatusFilter !== "all" && m.feeStatus !== adminState.memberStatusFilter) return false;
    if (adminState.memberShiftFilter !== "all" && m.shiftId !== adminState.memberShiftFilter) return false;
    if (adminState.memberSearch) {
      const q = adminState.memberSearch.toLowerCase();
      const hit =
        m.name.toLowerCase().includes(q) ||
        m.phone.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.memberCode.toLowerCase().includes(q) ||
        String(m.seatNumber || "") === q;
      if (!hit) return false;
    }
    return true;
  });

  root.innerHTML = `
    <!-- Pending Online Bookings Queue -->
    ${pendingBookings.length ? `
      <div class="mb-6 rounded-2xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800 p-5">
        <h2 class="font-display text-xl font-bold text-navy-950 dark:text-white flex items-center gap-2">
          <i data-lucide="inbox" class="w-5 h-5 text-amber-600"></i>
          Pending Online Registrations (${pendingBookings.length})
        </h2>
        <div class="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          ${pendingBookings.map((b) => {
            const sh = store.getShiftById(b.shiftId);
            return `
              <div class="rounded-xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-slate-700 p-4 shadow-sm flex flex-col justify-between gap-3">
                <div>
                  <div class="flex items-start justify-between gap-2">
                    <div>
                      <span class="font-mono-num text-[11px] font-bold text-blue-700 dark:text-blue-400">${escapeHtml(b.id)}</span>
                      <h3 class="font-bold text-navy-950 dark:text-white text-base">${escapeHtml(b.name)}</h3>
                    </div>
                    <span class="font-mono-num font-bold text-emerald-700 dark:text-emerald-400">${formatCurrency(b.feeAmount, s.currency)}</span>
                  </div>
                  <p class="text-xs text-slate-600 dark:text-slate-300 mt-1">${escapeHtml(b.phone)} • ${escapeHtml(b.email)}</p>
                  <p class="text-xs text-slate-700 dark:text-slate-200 mt-1.5 font-medium">
                    ${escapeHtml(b.planName)} • ${escapeHtml(sh?.name || "")} • Prefers: <strong class="font-mono-num">${b.preferredSeat ? `Seat #${b.preferredSeat}` : "Any"}</strong>
                  </p>
                  ${b.notes ? `<p class="text-xs italic text-slate-500 mt-1">“${escapeHtml(b.notes)}”</p>` : ""}
                </div>
                <div class="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button type="button" data-approve-booking="${escapeHtml(b.id)}" class="flex-1 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold">Approve & Assign</button>
                  <button type="button" data-reject-booking="${escapeHtml(b.id)}" class="px-3.5 py-2 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold hover:bg-rose-50">Reject</button>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      </div>
    ` : ""}

    <!-- Members Directory Toolbar -->
    <div class="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 surface-card overflow-hidden">
      <div class="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 class="font-display text-xl font-bold text-navy-950 dark:text-white">Members & Fee Dues (${filtered.length})</h2>
          <p class="text-xs text-slate-500 dark:text-slate-400">Mark fees paid, send one-click WhatsApp reminders, or export CSV.</p>
        </div>
        <div class="flex flex-wrap gap-2">
          <button type="button" id="btn-export-csv" class="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800">
            <i data-lucide="download" class="w-4 h-4"></i> Export CSV
          </button>
          <button type="button" id="btn-add-member" class="px-4 py-2 rounded-xl bg-navy-900 dark:bg-blue-600 text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-navy-800">
            <i data-lucide="user-plus" class="w-4 h-4"></i> Add Member
          </button>
        </div>
      </div>

      <!-- Search & Filters -->
      <div class="p-4 bg-slate-50 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div class="relative">
          <i data-lucide="search" class="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"></i>
          <input type="text" id="member-search-input" value="${escapeHtml(adminState.memberSearch)}" placeholder="Search name, phone, ID or seat #..."
            class="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/40" />
        </div>
        <select id="member-status-filter" class="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-xs font-medium">
          <option value="all" ${adminState.memberStatusFilter === "all" ? "selected" : ""}>All Fee Statuses</option>
          <option value="Paid" ${adminState.memberStatusFilter === "Paid" ? "selected" : ""}>Paid</option>
          <option value="Pending" ${adminState.memberStatusFilter === "Pending" ? "selected" : ""}>Pending</option>
          <option value="Overdue" ${adminState.memberStatusFilter === "Overdue" ? "selected" : ""}>Overdue</option>
        </select>
        <select id="member-shift-filter" class="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-xs font-medium">
          <option value="all" ${adminState.memberShiftFilter === "all" ? "selected" : ""}>All Shifts</option>
          ${store.data.shifts.map((sh) => `<option value="${escapeHtml(sh.id)}" ${adminState.memberShiftFilter === sh.id ? "selected" : ""}>${escapeHtml(sh.name)}</option>`).join("")}
        </select>
      </div>

      <!-- Responsive Table -->
      <div class="overflow-x-auto">
        <table class="w-full text-left text-xs sm:text-sm min-w-[760px]">
          <thead class="bg-slate-50 dark:bg-slate-800/70 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <tr>
              <th class="px-4 py-3 font-semibold">Member</th>
              <th class="px-4 py-3 font-semibold">Seat & Shift</th>
              <th class="px-4 py-3 font-semibold">Plan / Fee</th>
              <th class="px-4 py-3 font-semibold">Next Due</th>
              <th class="px-4 py-3 font-semibold">Status</th>
              <th class="px-4 py-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            ${filtered.map((m) => {
              const sh = store.getShiftById(m.shiftId);
              const waReminder = toWhatsAppUrl(m.phone, buildFeeReminderMessage(m));
              return `
                <tr class="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                  <td class="px-4 py-3.5">
                    <p class="font-bold text-navy-950 dark:text-white">${escapeHtml(m.name)}</p>
                    <p class="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">${escapeHtml(m.memberCode)} • ${escapeHtml(m.phone)}</p>
                  </td>
                  <td class="px-4 py-3.5">
                    <span class="font-mono-num font-bold text-navy-900 dark:text-blue-300">${m.seatNumber ? `Seat #${String(m.seatNumber).padStart(2, "0")}` : "Unassigned"}</span>
                    <span class="block text-[11px] text-slate-500 dark:text-slate-400">${escapeHtml(sh?.name || "—")}</span>
                  </td>
                  <td class="px-4 py-3.5">
                    <span class="font-medium text-slate-800 dark:text-slate-200">${escapeHtml(m.planName)}</span>
                    <span class="block font-mono-num text-[11px] text-slate-500">${formatCurrency(m.feeAmount, s.currency)}</span>
                  </td>
                  <td class="px-4 py-3.5 font-mono-num text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">${formatDate(m.nextDueDate)}</td>
                  <td class="px-4 py-3.5">${statusBadge(m.feeStatus)}</td>
                  <td class="px-4 py-3.5">
                    <div class="flex items-center justify-end gap-1.5 flex-wrap">
                      ${m.feeStatus !== "Paid"
                        ? `<button type="button" data-mark-paid="${escapeHtml(m.id)}" class="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold">Mark Paid</button>`
                        : `<button type="button" data-mark-due="${escapeHtml(m.id)}" class="px-2.5 py-1.5 rounded-lg border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 text-[11px] font-semibold hover:bg-amber-50">Set Due</button>`
                      }
                      <a href="${escapeHtml(waReminder)}" target="_blank" rel="noopener noreferrer" title="Send WhatsApp Fee Reminder"
                        class="px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-emerald-100">
                        <i data-lucide="message-circle" class="w-3.5 h-3.5"></i> WA
                      </a>
                      ${m.paymentHistory?.[0] ? `
                        <button type="button" data-member-receipt="${escapeHtml(m.id)}" title="Latest Receipt"
                          class="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800">
                          <i data-lucide="receipt" class="w-3.5 h-3.5 text-blue-600"></i>
                        </button>
                      ` : ""}
                      <button type="button" data-edit-member="${escapeHtml(m.id)}" title="Edit Member"
                        class="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800">
                        <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                      </button>
                      <button type="button" data-del-member="${escapeHtml(m.id)}" title="Delete Member"
                        class="p-1.5 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60">
                        <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                      </button>
                    </div>
                  </td>
                </tr>
              `;
            }).join("")}
            ${!filtered.length ? `<tr><td colspan="6" class="px-4 py-10 text-center text-slate-500">No members match your filters.</td></tr>` : ""}
          </tbody>
        </table>
      </div>
    </div>
  `;

  root.querySelector("#member-search-input")?.addEventListener("input", (e) => {
    adminState.memberSearch = e.target.value;
    rerender();
    const el = root.querySelector("#member-search-input");
    if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
  });
  root.querySelector("#member-status-filter")?.addEventListener("change", (e) => {
    adminState.memberStatusFilter = e.target.value;
    rerender();
  });
  root.querySelector("#member-shift-filter")?.addEventListener("change", (e) => {
    adminState.memberShiftFilter = e.target.value;
    rerender();
  });
  root.querySelector("#btn-export-csv")?.addEventListener("click", () => {
    exportMembersCsv(store.data.members, store.data.shifts);
    showToast("Members exported to CSV!", "success");
  });
  root.querySelector("#btn-add-member")?.addEventListener("click", () => openMemberModal(null, rerender));

  root.querySelectorAll("[data-approve-booking]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const booking = store.data.bookings.find((b) => b.id === btn.dataset.approveBooking);
      if (booking) openApproveBookingModal(booking, rerender);
    });
  });

  root.querySelectorAll("[data-reject-booking]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const ok = await showConfirmDialog({
        title: "Reject Booking Request?",
        message: "This booking request will be marked as rejected and removed from the pending queue.",
        confirmLabel: "Reject",
        danger: true
      });
      if (!ok) return;
      await store.rejectBooking(btn.dataset.rejectBooking);
      showToast("Booking request rejected.", "info");
      rerender();
    });
  });

  root.querySelectorAll("[data-mark-paid]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const m = store.data.members.find((x) => x.id === btn.dataset.markPaid);
      if (!m) return;
      try {
        const pay = await store.markFeePaid(m.id, { method: "UPI", note: "Marked paid from Admin Dashboard" });
        showToast(`Fee marked Paid! Receipt ${pay.receiptNo} generated.`, "success");
        rerender();
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  });

  root.querySelectorAll("[data-mark-due]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      await store.setFeeStatus(btn.dataset.markDue, "Pending");
      showToast("Fee status updated to Pending.", "warning");
      rerender();
    });
  });

  root.querySelectorAll("[data-member-receipt]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const m = store.data.members.find((x) => x.id === btn.dataset.memberReceipt);
      if (m?.paymentHistory?.[0]) openReceiptModal(m, m.paymentHistory[0]);
    });
  });

  root.querySelectorAll("[data-edit-member]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const m = store.data.members.find((x) => x.id === btn.dataset.editMember);
      if (m) openMemberModal(m, rerender);
    });
  });

  root.querySelectorAll("[data-del-member]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const m = store.data.members.find((x) => x.id === btn.dataset.delMember);
      if (!m) return;
      const ok = await showConfirmDialog({
        title: `Remove ${m.name}?`,
        message: `This frees Seat #${m.seatNumber || "—"} immediately and removes their portal login.`,
        confirmLabel: "Delete Member",
        danger: true
      });
      if (!ok) return;
      await store.deleteMember(m.id);
      showToast("Member removed and seat freed.", "success");
      rerender();
    });
  });
}

function openApproveBookingModal(booking, rerender) {
  const freeSeats = store.getAvailableSeatNumbers(booking.shiftId);
  const modal = createModal(`Approve ${booking.id}`, `
    <p class="text-sm text-slate-600 dark:text-slate-300 mb-4">
      Confirm seat assignment and initial payment status for <strong>${escapeHtml(booking.name)}</strong> (${escapeHtml(booking.planName)}).
    </p>
    <form id="form-approve-booking" class="space-y-4">
      <div>
        <label class="block text-sm font-semibold mb-1">Assign Seat Number</label>
        <select name="seatNumber" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 font-mono-num text-sm">
          <option value="">Assign later</option>
          ${freeSeats.map((n) => `<option value="${n}" ${n === Number(booking.preferredSeat) ? "selected" : ""}>Seat #${String(n).padStart(2, "0")} (Available)</option>`).join("")}
        </select>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-sm font-semibold mb-1">Fee Collected?</label>
          <select name="feePaid" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm">
            <option value="yes">Yes — Mark Paid</option>
            <option value="no">No — Keep Pending</option>
          </select>
        </div>
        <div>
          <label class="block text-sm font-semibold mb-1">Payment Method</label>
          <select name="paymentMethod" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm">
            <option value="UPI">UPI</option>
            <option value="Cash">Cash</option>
            <option value="Bank Transfer">Bank Transfer</option>
          </select>
        </div>
      </div>
      <div class="flex justify-end gap-2 pt-2">
        <button type="button" data-close class="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-sm font-semibold">Cancel</button>
        <button type="submit" class="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold">Approve Member</button>
      </div>
    </form>
  `);
  modal.querySelector("#form-approve-booking")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    try {
      const m = await store.approveBooking(booking.id, {
        seatNumber: fd.get("seatNumber") ? Number(fd.get("seatNumber")) : null,
        feePaid: fd.get("feePaid") === "yes",
        paymentMethod: String(fd.get("paymentMethod"))
      });
      modal.remove();
      showToast(`${m.name} approved (${m.memberCode})!`, "success");
      rerender();
    } catch (err) {
      showToast(err.message, "error");
    }
  });
}

function openMemberModal(member, rerender) {
  const isNew = !member;
  const shiftId = member?.shiftId || store.data.shifts[0]?.id;
  const modal = createModal(isNew ? "Add New Member" : `Edit ${member.name}`, `
    <form id="form-member" class="space-y-3.5">
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label class="block text-xs font-semibold mb-1">Full Name *</label>
          <input name="name" required value="${escapeHtml(member?.name || "")}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm" />
        </div>
        <div>
          <label class="block text-xs font-semibold mb-1">Phone / WhatsApp *</label>
          <input name="phone" required value="${escapeHtml(member?.phone || "")}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm" />
        </div>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label class="block text-xs font-semibold mb-1">Email *</label>
          <input name="email" type="email" required value="${escapeHtml(member?.email || "")}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm" />
        </div>
        <div>
          <label class="block text-xs font-semibold mb-1">${isNew ? "Portal Password (default: student123)" : "New Password (optional)"}</label>
          <input name="password" type="password" placeholder="${isNew ? "student123" : "Leave blank to keep"}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm" />
        </div>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label class="block text-xs font-semibold mb-1">Shift</label>
          <select name="shiftId" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm">
            ${store.data.shifts.map((sh) => `<option value="${escapeHtml(sh.id)}" ${sh.id === shiftId ? "selected" : ""}>${escapeHtml(sh.name)}</option>`).join("")}
          </select>
        </div>
        <div>
          <label class="block text-xs font-semibold mb-1">Plan</label>
          <select name="planId" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm">
            ${store.data.plans.map((p) => `<option value="${escapeHtml(p.id)}" ${p.id === member?.planId ? "selected" : ""}>${escapeHtml(p.name)} (${formatCurrency(p.price)})</option>`).join("")}
          </select>
        </div>
        <div>
          <label class="block text-xs font-semibold mb-1">Seat #</label>
          <input name="seatNumber" type="number" min="1" max="${store.data.settings.totalSeats}" value="${escapeHtml(member?.seatNumber || "")}" placeholder="Optional" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm font-mono-num" />
        </div>
      </div>
      <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div>
          <label class="block text-xs font-semibold mb-1">Fee Status</label>
          <select name="feeStatus" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm">
            <option value="Paid" ${member?.feeStatus === "Paid" ? "selected" : ""}>Paid</option>
            <option value="Pending" ${member?.feeStatus === "Pending" || !member ? "selected" : ""}>Pending</option>
            <option value="Overdue" ${member?.feeStatus === "Overdue" ? "selected" : ""}>Overdue</option>
          </select>
        </div>
        <div>
          <label class="block text-xs font-semibold mb-1">Next Due Date</label>
          <input name="nextDueDate" type="date" value="${escapeHtml(member?.nextDueDate || todayISO())}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm font-mono-num" />
        </div>
        <div>
          <label class="block text-xs font-semibold mb-1">Fee Amount (₹)</label>
          <input name="feeAmount" type="number" min="0" value="${escapeHtml(member?.feeAmount ?? "")}" placeholder="Auto from plan" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm font-mono-num" />
        </div>
      </div>
      <div class="flex justify-end gap-2 pt-2">
        <button type="button" data-close class="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-sm font-semibold">Cancel</button>
        <button type="submit" class="px-5 py-2 rounded-xl bg-navy-900 dark:bg-blue-600 text-white text-sm font-semibold">Save Member</button>
      </div>
    </form>
  `);
  modal.querySelector("#form-member")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const feeInput = String(fd.get("feeAmount") || "").trim();
    try {
      await store.saveMember(
        {
          id: member?.id || null,
          name: fd.get("name"),
          phone: fd.get("phone"),
          email: fd.get("email"),
          shiftId: fd.get("shiftId"),
          planId: fd.get("planId"),
          seatNumber: fd.get("seatNumber") ? Number(fd.get("seatNumber")) : null,
          feeStatus: fd.get("feeStatus"),
          nextDueDate: fd.get("nextDueDate"),
          feeAmount: feeInput !== "" ? Number(feeInput) : undefined
        },
        String(fd.get("password") || "")
      );
      modal.remove();
      showToast(isNew ? "Member added!" : "Member updated!", "success");
      rerender();
    } catch (err) {
      showToast(err.message, "error");
    }
  });
}

/* ==================== 4. PRICING & PLANS TAB ==================== */
function renderPlansTab(root, rerender) {
  const s = store.data.settings;
  root.innerHTML = `
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
      <div>
        <h1 class="font-display text-2xl sm:text-3xl font-bold text-navy-950 dark:text-white">Pricing & Plans Editor</h1>
        <p class="text-sm text-slate-600 dark:text-slate-400">Starting price on the homepage auto-updates to <strong class="font-mono-num text-navy-950 dark:text-white">${formatCurrency(store.getStartingPrice(), s.currency)}/mo</strong>.</p>
      </div>
      <button type="button" id="btn-add-plan" class="px-4 py-2.5 rounded-xl bg-navy-900 dark:bg-blue-600 text-white text-sm font-semibold flex items-center gap-1.5 self-start">
        <i data-lucide="plus" class="w-4 h-4"></i> Add Plan
      </button>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      ${store.data.plans.map((p) => {
        const sh = store.getShiftById(p.shiftId);
        return `
          <div class="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 surface-card flex flex-col justify-between ${p.active === false ? "opacity-60" : ""}">
            <div>
              <div class="flex items-start justify-between gap-2">
                <div>
                  <h3 class="font-bold text-navy-950 dark:text-white">${escapeHtml(p.name)}</h3>
                  <p class="text-xs text-slate-500 dark:text-slate-400">${escapeHtml(sh?.name || "Unknown shift")} • ${escapeHtml(p.durationLabel)} (${p.durationMonths} mo)</p>
                </div>
                ${p.badge ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200">${escapeHtml(p.badge)}</span>` : ""}
              </div>
              <p class="mt-3 font-mono-num text-3xl font-bold text-navy-950 dark:text-white">${formatCurrency(p.price, s.currency)}</p>
              <p class="mt-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">${escapeHtml(p.features || "")}</p>
            </div>
            <div class="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
              <span class="text-[11px] font-semibold ${p.active === false ? "text-slate-500" : "text-emerald-600"}">${p.active === false ? "Hidden" : "Visible"}</span>
              <div class="flex gap-2">
                <button type="button" data-edit-plan="${escapeHtml(p.id)}" class="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-semibold">Edit</button>
                <button type="button" data-del-plan="${escapeHtml(p.id)}" class="px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-600 text-xs font-semibold">Delete</button>
              </div>
            </div>
          </div>
        `;
      }).join("")}
    </div>
  `;

  root.querySelector("#btn-add-plan")?.addEventListener("click", () => openPlanModal(null, rerender));
  root.querySelectorAll("[data-edit-plan]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const p = store.data.plans.find((x) => x.id === btn.dataset.editPlan);
      if (p) openPlanModal(p, rerender);
    });
  });
  root.querySelectorAll("[data-del-plan]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const ok = await showConfirmDialog({
        title: "Delete Membership Plan?",
        message: "Existing members keep their recorded plan name, while the public pricing table updates immediately.",
        confirmLabel: "Delete",
        danger: true
      });
      if (!ok) return;
      await store.deletePlan(btn.dataset.delPlan);
      showToast("Plan deleted.", "success");
      rerender();
    });
  });
}

function openPlanModal(plan, rerender) {
  const modal = createModal(plan ? "Edit Membership Plan" : "Add Membership Plan", `
    <form id="form-plan" class="space-y-4">
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label class="block text-xs font-semibold mb-1">Plan Name *</label>
          <input name="name" required value="${escapeHtml(plan?.name || "")}" placeholder="e.g., Morning Monthly" class="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm" />
        </div>
        <div>
          <label class="block text-xs font-semibold mb-1">Linked Shift *</label>
          <select name="shiftId" required class="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm">
            ${store.data.shifts.map((sh) => `<option value="${escapeHtml(sh.id)}" ${sh.id === plan?.shiftId ? "selected" : ""}>${escapeHtml(sh.name)}</option>`).join("")}
          </select>
        </div>
      </div>
      <div class="grid grid-cols-3 gap-3">
        <div>
          <label class="block text-xs font-semibold mb-1">Label *</label>
          <input name="durationLabel" required value="${escapeHtml(plan?.durationLabel || "Monthly")}" placeholder="Monthly / Quarterly" class="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm" />
        </div>
        <div>
          <label class="block text-xs font-semibold mb-1">Months *</label>
          <input name="durationMonths" type="number" min="1" max="24" required value="${escapeHtml(plan?.durationMonths ?? 1)}" class="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm font-mono-num" />
        </div>
        <div>
          <label class="block text-xs font-semibold mb-1">Price (₹) *</label>
          <input name="price" type="number" min="0" required value="${escapeHtml(plan?.price ?? 250)}" class="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm font-mono-num font-bold" />
        </div>
      </div>
      <div>
        <label class="block text-xs font-semibold mb-1">Highlight Badge (optional)</label>
        <input name="badge" value="${escapeHtml(plan?.badge || "")}" placeholder="e.g., Save ₹150 / Most Popular" class="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm" />
      </div>
      <div>
        <label class="block text-xs font-semibold mb-1">Included Features</label>
        <input name="features" value="${escapeHtml(plan?.features || "")}" placeholder="Individual cubicle, Wi-Fi, RO water..." class="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm" />
      </div>
      <label class="flex items-center gap-2 text-sm font-medium cursor-pointer">
        <input type="checkbox" name="active" ${plan?.active !== false ? "checked" : ""} class="w-4 h-4 rounded" /> Visible on public pricing table
      </label>
      <div class="flex justify-end gap-2">
        <button type="button" data-close class="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-sm font-semibold">Cancel</button>
        <button type="submit" class="px-5 py-2 rounded-xl bg-navy-900 dark:bg-blue-600 text-white text-sm font-semibold">Save Plan</button>
      </div>
    </form>
  `);
  modal.querySelector("#form-plan")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    await store.savePlan({
      id: plan?.id || null,
      name: String(fd.get("name")).trim(),
      shiftId: String(fd.get("shiftId")),
      durationLabel: String(fd.get("durationLabel")).trim(),
      durationMonths: Number(fd.get("durationMonths")),
      price: Number(fd.get("price")),
      badge: String(fd.get("badge") || "").trim(),
      features: String(fd.get("features") || "").trim(),
      active: fd.get("active") === "on"
    });
    modal.remove();
    showToast("Pricing plan saved!", "success");
    rerender();
  });
}

/* ==================== 5. PHOTOS & MEDIA MANAGER (ALL PICTURES UPLOADABLE!) ==================== */
function renderMediaTab(root, rerender) {
  const s = store.data.settings;
  const usageBytes = store.getStorageUsageBytes();
  const limitBytes = 5 * 1024 * 1024;
  const usagePct = Math.min(100, Math.round((usageBytes / limitBytes) * 100));

  root.innerHTML = `
    <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
      <div>
        <h1 class="font-display text-2xl sm:text-3xl font-bold text-navy-950 dark:text-white">Photos & Media Manager</h1>
        <p class="text-sm text-slate-600 dark:text-slate-400">Upload or replace every picture on the website — Hero Banner, Brand Logo, Gallery Photos, and Review Avatars.</p>
      </div>
      ${store.mode === "local" ? `
        <div class="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-4 py-2.5 min-w-[235px]">
          <div class="flex items-center justify-between gap-4 text-[11px] font-semibold">
            <span class="text-slate-500">Demo Storage</span>
            <span class="font-mono-num whitespace-nowrap ${usagePct > 80 ? "text-rose-600" : "text-navy-900 dark:text-blue-300"}">${formatBytes(usageBytes)} / 5 MB</span>
          </div>
          <div class="mt-1.5 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div class="h-full ${usagePct > 80 ? "bg-rose-500" : "bg-blue-600"} rounded-full" style="width:${usagePct}%"></div>
          </div>
        </div>
      ` : `
        <span class="px-3 py-1.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 text-xs font-semibold">Connected to Firebase Storage</span>
      `}
    </div>

    <!-- Hero Banner & Brand Logo Uploaders -->
    <form id="form-brand-media" class="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 surface-card space-y-6">
      <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
        <h2 class="font-display text-xl font-bold text-navy-950 dark:text-white">Hero Banner & Library Logo</h2>
        <button type="submit" class="px-4 py-2 rounded-xl bg-navy-900 dark:bg-blue-600 hover:bg-navy-800 text-white text-xs font-semibold">
          Save Brand Pictures
        </button>
      </div>

      ${renderImagePicker({
        id: "heroImageUrl",
        label: "Hero Section Background Photo",
        currentUrl: s.heroImageUrl,
        defaultUrl: DEFAULT_IMAGES.hero,
        hint: "Shown across the top welcome banner on desktop and mobile. Auto-compressed on upload.",
        aspectClass: "h-36 w-full"
      })}

      <div class="border-t border-slate-100 dark:border-slate-800 pt-5">
        ${renderImagePicker({
          id: "logoImageUrl",
          label: "Library Logo / Brand Mark (Optional)",
          currentUrl: s.logoImageUrl,
          allowEmpty: true,
          previewObjectFit: "object-contain bg-white p-2",
          hint: "Appears in the header, footer, Student ID Card, and Fee Receipts. Leave blank to use the default book emblem.",
          aspectClass: "h-28 w-full"
        })}
      </div>
    </form>

    <!-- Gallery Photo Manager -->
    <div class="mt-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 surface-card">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 mb-5 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h2 class="font-display text-xl font-bold text-navy-950 dark:text-white">Gallery Photos (${store.data.gallery.length})</h2>
          <p class="text-xs text-slate-600 dark:text-slate-400">Upload multiple photos directly from your phone or computer, or add/replace individually.</p>
        </div>
        <div class="flex flex-wrap gap-2">
          <label class="cursor-pointer px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 transition">
            <input type="file" accept="image/*" multiple class="sr-only" id="quick-multi-upload" />
            <i data-lucide="images" class="w-4 h-4"></i> Quick Multi-Upload
          </label>
          <button type="button" id="btn-add-gallery" class="px-4 py-2.5 rounded-xl bg-navy-900 dark:bg-blue-600 text-white text-xs font-semibold flex items-center gap-1.5">
            <i data-lucide="plus" class="w-4 h-4"></i> Add Photo Card
          </button>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        ${store.data.gallery.map((g) => `
          <div class="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 overflow-hidden flex flex-col">
            <div class="relative aspect-[4/3] bg-slate-200 dark:bg-slate-800">
              <img src="${escapeHtml(sanitizeUrl(g.imageUrl, DEFAULT_IMAGES.hero))}" alt="${escapeHtml(g.title)}" class="w-full h-full object-cover" />
              ${g.category ? `<span class="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-navy-950/75 text-white text-[10px] font-semibold">${escapeHtml(g.category)}</span>` : ""}
            </div>
            <div class="p-3.5 flex-1 flex flex-col justify-between gap-3">
              <div>
                <h3 class="font-bold text-sm text-navy-950 dark:text-white truncate">${escapeHtml(g.title)}</h3>
                <p class="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2 mt-0.5">${escapeHtml(g.caption || "")}</p>
              </div>
              <div class="flex items-center gap-2">
                <label class="flex-1 cursor-pointer text-center py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-[11px] font-semibold hover:bg-blue-100">
                  <input type="file" accept="image/*" class="sr-only" data-replace-gal-file="${escapeHtml(g.id)}" />
                  Replace Photo
                </label>
                <button type="button" data-edit-gal="${escapeHtml(g.id)}" class="p-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900" title="Edit details">
                  <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                </button>
                <button type="button" data-del-gal="${escapeHtml(g.id)}" class="p-1.5 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-600" title="Delete">
                  <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                </button>
              </div>
            </div>
          </div>
        `).join("")}
      </div>
    </div>

    <!-- Student Review Avatars Quick Row -->
    <div class="mt-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 surface-card">
      <h2 class="font-display text-xl font-bold text-navy-950 dark:text-white">Student Testimonial Photos</h2>
      <p class="text-xs text-slate-600 dark:text-slate-400 mt-1 mb-4">Tap any student to upload or replace their avatar picture.</p>
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
        ${store.data.reviews.map((r) => {
          const av = sanitizeUrl(r.avatarUrl, "");
          return `
            <label class="cursor-pointer rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 p-3 flex items-center gap-3 hover:border-blue-400 transition">
              <input type="file" accept="image/*" class="sr-only" data-upload-rev-avatar="${escapeHtml(r.id)}" />
              ${av
                ? `<img src="${escapeHtml(av)}" alt="${escapeHtml(r.name)}" class="w-11 h-11 rounded-full object-cover shrink-0 border border-slate-300" />`
                : `<div class="w-11 h-11 rounded-full bg-navy-900 dark:bg-blue-700 text-white text-xs font-bold flex items-center justify-center shrink-0">${escapeHtml(getInitials(r.name))}</div>`
              }
              <div class="min-w-0">
                <p class="font-bold text-xs text-navy-950 dark:text-white truncate">${escapeHtml(r.name)}</p>
                <span class="text-[11px] font-semibold text-blue-700 dark:text-blue-400">${av ? "Change photo" : "Upload photo"}</span>
              </div>
            </label>
          `;
        }).join("")}
      </div>
    </div>
  `;

  const heroPicker = wireImagePicker(root, "heroImageUrl", {
    folder: "hero",
    maxWidth: 1400,
    maxHeight: 900,
    quality: 0.76
  });
  const logoPicker = wireImagePicker(root, "logoImageUrl", {
    folder: "logos",
    maxWidth: 400,
    maxHeight: 400,
    quality: 0.85,
    preserveAlpha: true
  });

  root.querySelector("#form-brand-media")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await store.updateSettings({
        heroImageUrl: heroPicker?.getValue() || DEFAULT_IMAGES.hero,
        logoImageUrl: logoPicker?.getValue() || ""
      });
      showToast("Hero banner & logo updated live!", "success");
      rerender();
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  // Quick multi-upload straight into gallery
  root.querySelector("#quick-multi-upload")?.addEventListener("change", async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    let added = 0;
    for (const file of files) {
      try {
        const res = await store.uploadImage(file, { folder: "gallery", maxWidth: 1100, maxHeight: 825, quality: 0.74 });
        const cleanTitle = file.name.replace(/\.[^/.]+$/, "").replace(/[-_]+/g, " ").trim() || "Library Photo";
        await store.saveGalleryItem({
          title: cleanTitle.charAt(0).toUpperCase() + cleanTitle.slice(1),
          category: "Reading Hall",
          caption: "Uploaded from Admin Media Manager",
          imageUrl: res.url
        });
        added++;
      } catch (err) {
        showToast(err.message, "error");
        break;
      }
    }
    if (added > 0) {
      showToast(`${added} photo(s) uploaded to gallery!`, "success");
      rerender();
    }
  });

  // Replace single gallery photo directly
  root.querySelectorAll("[data-replace-gal-file]").forEach((input) => {
    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      if (!file) return;
      const item = store.data.gallery.find((g) => g.id === input.dataset.replaceGalFile);
      if (!item) return;
      try {
        const res = await store.uploadImage(file, { folder: "gallery", maxWidth: 1100, maxHeight: 825, quality: 0.74 });
        await store.saveGalleryItem({ ...item, imageUrl: res.url });
        showToast(`Replaced photo for "${item.title}"!`, "success");
        rerender();
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  });

  // Upload review avatar directly
  root.querySelectorAll("[data-upload-rev-avatar]").forEach((input) => {
    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      if (!file) return;
      const rev = store.data.reviews.find((r) => r.id === input.dataset.uploadRevAvatar);
      if (!rev) return;
      try {
        const res = await store.uploadImage(file, { folder: "avatars", maxWidth: 280, maxHeight: 280, quality: 0.78 });
        await store.saveReview({ ...rev, avatarUrl: res.url });
        showToast(`Updated avatar for ${rev.name}!`, "success");
        rerender();
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  });

  root.querySelector("#btn-add-gallery")?.addEventListener("click", () => openGalleryModal(null, rerender));
  root.querySelectorAll("[data-edit-gal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const g = store.data.gallery.find((x) => x.id === btn.dataset.editGal);
      if (g) openGalleryModal(g, rerender);
    });
  });
  root.querySelectorAll("[data-del-gal]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const ok = await showConfirmDialog({ title: "Delete Gallery Photo?", message: "This removes the photo from the public gallery immediately.", confirmLabel: "Delete", danger: true });
      if (!ok) return;
      await store.deleteGalleryItem(btn.dataset.delGal);
      showToast("Photo deleted from gallery.", "success");
      rerender();
    });
  });
}

function openGalleryModal(item, rerender) {
  const modal = createModal(item ? "Edit Gallery Photo" : "Add Gallery Photo", `
    <form id="form-gallery" class="space-y-4">
      ${renderImagePicker({
        id: "galImageUrl",
        label: "Photo *",
        currentUrl: item?.imageUrl || "",
        aspectClass: "h-36 w-full",
        hint: "Upload a picture from your device or paste an image URL."
      })}
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label class="block text-xs font-semibold mb-1">Photo Title *</label>
          <input name="title" required value="${escapeHtml(item?.title || "")}" placeholder="e.g., Quiet Evening Zone" class="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm" />
        </div>
        <div>
          <label class="block text-xs font-semibold mb-1">Category</label>
          <input name="category" value="${escapeHtml(item?.category || "Reading Hall")}" placeholder="e.g., Reading Hall / Lockers" class="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm" />
        </div>
      </div>
      <div>
        <label class="block text-xs font-semibold mb-1">Caption</label>
        <input name="caption" value="${escapeHtml(item?.caption || "")}" placeholder="Short description of this area" class="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm" />
      </div>
      <div class="flex justify-end gap-2">
        <button type="button" data-close class="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-sm font-semibold">Cancel</button>
        <button type="submit" class="px-5 py-2 rounded-xl bg-navy-900 dark:bg-blue-600 text-white text-sm font-semibold">Save Photo</button>
      </div>
    </form>
  `, "max-w-xl");

  const picker = wireImagePicker(modal, "galImageUrl", { folder: "gallery", maxWidth: 1100, maxHeight: 825, quality: 0.75 });

  modal.querySelector("#form-gallery")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const imgUrl = picker?.getValue();
    if (!imgUrl) return showToast("Please upload a photo or paste an image URL.", "error");
    const fd = new FormData(e.currentTarget);
    try {
      await store.saveGalleryItem({
        id: item?.id || null,
        title: String(fd.get("title")).trim(),
        category: String(fd.get("category") || "").trim(),
        caption: String(fd.get("caption") || "").trim(),
        imageUrl: imgUrl
      });
      modal.remove();
      showToast("Gallery photo saved!", "success");
      rerender();
    } catch (err) {
      showToast(err.message, "error");
    }
  });
}

/* ==================== 6. FACILITIES & REVIEWS TAB ==================== */
function renderContentTab(root, rerender) {
  root.innerHTML = `
    <!-- Facilities Manager -->
    <div class="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 surface-card">
      <div class="flex items-center justify-between gap-3 pb-4 mb-5 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h2 class="font-display text-xl font-bold text-navy-950 dark:text-white">Facilities (${store.data.facilities.length})</h2>
          <p class="text-xs text-slate-600 dark:text-slate-400">Add, edit, delete, or toggle individual facility cards on/off.</p>
        </div>
        <button type="button" id="btn-add-facility" class="px-4 py-2 rounded-xl bg-navy-900 dark:bg-blue-600 text-white text-xs font-semibold flex items-center gap-1.5">
          <i data-lucide="plus" class="w-4 h-4"></i> Add Facility
        </button>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        ${store.data.facilities.map((f) => `
          <div class="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 p-4 flex flex-col justify-between gap-3 ${f.active === false ? "opacity-55" : ""}">
            <div>
              <div class="flex items-center justify-between">
                <div class="w-9 h-9 rounded-lg bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-400 flex items-center justify-center">
                  <i data-lucide="${escapeHtml(f.icon || "check")}" class="w-4 h-4"></i>
                </div>
                <button type="button" data-toggle-fac="${escapeHtml(f.id)}"
                  class="px-2.5 py-1 rounded-full text-[10px] font-bold ${f.active === false ? "bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300" : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"}">
                  ${f.active === false ? "OFF" : "ON"}
                </button>
              </div>
              <h3 class="mt-3 font-bold text-sm text-navy-950 dark:text-white">${escapeHtml(f.title)}</h3>
              <p class="mt-1 text-xs text-slate-600 dark:text-slate-300 line-clamp-2">${escapeHtml(f.description)}</p>
            </div>
            <div class="flex gap-2">
              <button type="button" data-edit-fac="${escapeHtml(f.id)}" class="flex-1 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-semibold">Edit</button>
              <button type="button" data-del-fac="${escapeHtml(f.id)}" class="px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-600 text-xs font-semibold">Del</button>
            </div>
          </div>
        `).join("")}
      </div>
    </div>

    <!-- Reviews Manager -->
    <div class="mt-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 surface-card">
      <div class="flex items-center justify-between gap-3 pb-4 mb-5 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h2 class="font-display text-xl font-bold text-navy-950 dark:text-white">Student Reviews & Testimonials (${store.data.reviews.length})</h2>
          <p class="text-xs text-slate-600 dark:text-slate-400">Manage star ratings, feedback, and upload student avatar photos.</p>
        </div>
        <button type="button" id="btn-add-review" class="px-4 py-2 rounded-xl bg-navy-900 dark:bg-blue-600 text-white text-xs font-semibold flex items-center gap-1.5">
          <i data-lucide="plus" class="w-4 h-4"></i> Add Review
        </button>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        ${store.data.reviews.map((r) => {
          const av = sanitizeUrl(r.avatarUrl, "");
          return `
            <div class="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 p-4 flex flex-col justify-between gap-3">
              <div>
                <div class="flex items-center justify-between gap-3">
                  <div class="flex items-center gap-3 min-w-0">
                    ${av
                      ? `<img src="${escapeHtml(av)}" alt="${escapeHtml(r.name)}" class="w-10 h-10 rounded-full object-cover shrink-0 border border-slate-300" />`
                      : `<div class="w-10 h-10 rounded-full bg-navy-900 dark:bg-blue-700 text-white text-xs font-bold flex items-center justify-center shrink-0">${escapeHtml(getInitials(r.name))}</div>`
                    }
                    <div class="min-w-0">
                      <p class="font-bold text-sm text-navy-950 dark:text-white truncate">${escapeHtml(r.name)}</p>
                      <p class="text-[11px] text-slate-500 truncate">${escapeHtml(r.examGoal || "")} ${r.seatLabel ? `• ${escapeHtml(r.seatLabel)}` : ""}</p>
                    </div>
                  </div>
                  <span class="font-mono-num text-xs font-bold text-amber-600 dark:text-amber-400 shrink-0">${"★".repeat(Number(r.rating || 5))}</span>
                </div>
                <p class="mt-3 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">“${escapeHtml(r.text)}”</p>
              </div>
              <div class="flex justify-end gap-2">
                <button type="button" data-edit-rev="${escapeHtml(r.id)}" class="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-semibold">Edit / Photo</button>
                <button type="button" data-del-rev="${escapeHtml(r.id)}" class="px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-600 text-xs font-semibold">Delete</button>
              </div>
            </div>
          `;
        }).join("")}
      </div>
    </div>
  `;

  root.querySelector("#btn-add-facility")?.addEventListener("click", () => openFacilityModal(null, rerender));
  root.querySelectorAll("[data-toggle-fac]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const f = store.data.facilities.find((x) => x.id === btn.dataset.toggleFac);
      if (!f) return;
      await store.saveFacility({ ...f, active: f.active === false });
      showToast(`"${f.title}" turned ${f.active === false ? "ON" : "OFF"}.`, "info");
      rerender();
    });
  });
  root.querySelectorAll("[data-edit-fac]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const f = store.data.facilities.find((x) => x.id === btn.dataset.editFac);
      if (f) openFacilityModal(f, rerender);
    });
  });
  root.querySelectorAll("[data-del-fac]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const ok = await showConfirmDialog({ title: "Delete Facility?", message: "This removes the facility card from the public website.", confirmLabel: "Delete", danger: true });
      if (!ok) return;
      await store.deleteFacility(btn.dataset.delFac);
      showToast("Facility deleted.", "success");
      rerender();
    });
  });

  root.querySelector("#btn-add-review")?.addEventListener("click", () => openReviewModal(null, rerender));
  root.querySelectorAll("[data-edit-rev]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const r = store.data.reviews.find((x) => x.id === btn.dataset.editRev);
      if (r) openReviewModal(r, rerender);
    });
  });
  root.querySelectorAll("[data-del-rev]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const ok = await showConfirmDialog({ title: "Delete Review?", message: "This testimonial will be removed immediately.", confirmLabel: "Delete", danger: true });
      if (!ok) return;
      await store.deleteReview(btn.dataset.delRev);
      showToast("Review deleted.", "success");
      rerender();
    });
  });
}

function openFacilityModal(fac, rerender) {
  const modal = createModal(fac ? "Edit Facility" : "Add Facility", `
    <form id="form-facility" class="space-y-4">
      <div>
        <label class="block text-xs font-semibold mb-1">Facility Title *</label>
        <input name="title" required value="${escapeHtml(fac?.title || "")}" placeholder="e.g., Power Backup" class="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm" />
      </div>
      <div>
        <label class="block text-xs font-semibold mb-1">Icon</label>
        <select name="icon" class="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm">
          ${FACILITY_ICON_OPTIONS.map((opt) => `<option value="${opt.value}" ${opt.value === fac?.icon ? "selected" : ""}>${escapeHtml(opt.label)}</option>`).join("")}
        </select>
      </div>
      <div>
        <label class="block text-xs font-semibold mb-1">Description *</label>
        <textarea name="description" rows="2" required class="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm">${escapeHtml(fac?.description || "")}</textarea>
      </div>
      <label class="flex items-center gap-2 text-sm font-medium cursor-pointer">
        <input name="active" type="checkbox" ${fac?.active !== false ? "checked" : ""} class="w-4 h-4 rounded" /> Show on public website
      </label>
      <div class="flex justify-end gap-2">
        <button type="button" data-close class="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-sm font-semibold">Cancel</button>
        <button type="submit" class="px-5 py-2 rounded-xl bg-navy-900 dark:bg-blue-600 text-white text-sm font-semibold">Save Facility</button>
      </div>
    </form>
  `);
  modal.querySelector("#form-facility")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    await store.saveFacility({
      id: fac?.id || null,
      title: String(fd.get("title")).trim(),
      icon: String(fd.get("icon")),
      description: String(fd.get("description")).trim(),
      active: fd.get("active") === "on"
    });
    modal.remove();
    showToast("Facility saved!", "success");
    rerender();
  });
}

function openReviewModal(rev, rerender) {
  const modal = createModal(rev ? "Edit Testimonial" : "Add Student Review", `
    <form id="form-review" class="space-y-4">
      ${renderImagePicker({
        id: "revAvatarUrl",
        label: "Student Photo (Optional)",
        currentUrl: rev?.avatarUrl || "",
        allowEmpty: true,
        aspectClass: "h-24 w-full",
        hint: "Upload a headshot or leave blank to display name initials."
      })}
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label class="block text-xs font-semibold mb-1">Student Name *</label>
          <input name="name" required value="${escapeHtml(rev?.name || "")}" class="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm" />
        </div>
        <div>
          <label class="block text-xs font-semibold mb-1">Exam / Course</label>
          <input name="examGoal" value="${escapeHtml(rev?.examGoal || "")}" placeholder="e.g., UPSC CSE Aspirant" class="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm" />
        </div>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-xs font-semibold mb-1">Star Rating</label>
          <select name="rating" class="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm">
            ${[5, 4, 3, 2, 1].map((n) => `<option value="${n}" ${Number(rev?.rating || 5) === n ? "selected" : ""}>${n} Star${n > 1 ? "s" : ""}</option>`).join("")}
          </select>
        </div>
        <div>
          <label class="block text-xs font-semibold mb-1">Seat Label (optional)</label>
          <input name="seatLabel" value="${escapeHtml(rev?.seatLabel || "")}" placeholder="e.g., Seat #12" class="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm" />
        </div>
      </div>
      <div>
        <label class="block text-xs font-semibold mb-1">Feedback Text *</label>
        <textarea name="text" rows="3" required class="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm">${escapeHtml(rev?.text || "")}</textarea>
      </div>
      <div class="flex justify-end gap-2">
        <button type="button" data-close class="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-sm font-semibold">Cancel</button>
        <button type="submit" class="px-5 py-2 rounded-xl bg-navy-900 dark:bg-blue-600 text-white text-sm font-semibold">Save Review</button>
      </div>
    </form>
  `, "max-w-xl");

  const avatarPicker = wireImagePicker(modal, "revAvatarUrl", { folder: "avatars", maxWidth: 280, maxHeight: 280, quality: 0.78 });

  modal.querySelector("#form-review")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    try {
      await store.saveReview({
        id: rev?.id || null,
        name: String(fd.get("name")).trim(),
        examGoal: String(fd.get("examGoal") || "").trim(),
        rating: Number(fd.get("rating")),
        seatLabel: String(fd.get("seatLabel") || "").trim(),
        text: String(fd.get("text")).trim(),
        avatarUrl: avatarPicker?.getValue() || "",
        date: rev?.date || todayISO()
      });
      modal.remove();
      showToast("Review saved!", "success");
      rerender();
    } catch (err) {
      showToast(err.message, "error");
    }
  });
}

/* ==================== 7. SITE SETTINGS (CMS) & BACKUP ==================== */
function renderSettingsTab(root, rerender) {
  const s = store.data.settings;
  const mapPreview = sanitizeEmbedUrl(s.mapsEmbedUrl);

  root.innerHTML = `
    <form id="form-site-settings" class="space-y-6">
      <div class="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 surface-card space-y-4">
        <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div>
            <h2 class="font-display text-xl font-bold text-navy-950 dark:text-white">Site Details & Contact CMS</h2>
            <p class="text-xs text-slate-500">Every change reflects immediately across the public website, receipts, and floating buttons.</p>
          </div>
          <button type="submit" class="px-5 py-2.5 rounded-xl bg-navy-900 dark:bg-blue-600 hover:bg-navy-800 text-white text-sm font-semibold">
            Save All Settings
          </button>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label class="block text-xs font-semibold mb-1">Library Name *</label>
            <input name="libraryName" required value="${escapeHtml(s.libraryName)}" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm font-semibold" />
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">Hero Tagline *</label>
            <input name="tagline" required value="${escapeHtml(s.tagline)}" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm" />
          </div>
        </div>

        <div>
          <label class="block text-xs font-semibold mb-1">Hero Subtitle</label>
          <textarea name="subtitle" rows="2" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm">${escapeHtml(s.subtitle || "")}</textarea>
        </div>

        <div>
          <label class="block text-xs font-semibold mb-1">Top Announcement Banner (leave blank to hide)</label>
          <input name="noticeText" value="${escapeHtml(s.noticeText || "")}" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm" />
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label class="block text-xs font-semibold mb-1">Phone Number *</label>
            <input name="phone" required value="${escapeHtml(s.phone)}" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm font-mono-num" />
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">WhatsApp Number (with 91)</label>
            <input name="whatsapp" value="${escapeHtml(s.whatsapp)}" placeholder="919876543210" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm font-mono-num" />
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">Email Address</label>
            <input name="email" type="email" value="${escapeHtml(s.email)}" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm" />
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div class="sm:col-span-2">
            <label class="block text-xs font-semibold mb-1">Street Address *</label>
            <input name="address" required value="${escapeHtml(s.address)}" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm" />
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">City, State & PIN</label>
            <input name="city" value="${escapeHtml(s.city || "")}" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm" />
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div>
            <label class="block text-xs font-semibold mb-1">Opening Time</label>
            <input name="openingTime" type="time" value="${escapeHtml(s.openingTime || "06:00")}" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm font-mono-num" />
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">Closing Time</label>
            <input name="closingTime" type="time" value="${escapeHtml(s.closingTime || "22:00")}" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm font-mono-num" />
          </div>
          <div class="sm:col-span-2">
            <label class="block text-xs font-semibold mb-1">Days Open Label</label>
            <input name="daysOpen" value="${escapeHtml(s.daysOpen || "")}" placeholder="Open All 7 Days (Mon – Sun)" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm" />
          </div>
        </div>

        <div>
          <label class="block text-xs font-semibold mb-1">Landmark</label>
          <input name="landmark" value="${escapeHtml(s.landmark || "")}" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm" />
        </div>

        <div>
          <label class="block text-xs font-semibold mb-1">Google Maps Embed URL</label>
          <input name="mapsEmbedUrl" value="${escapeHtml(s.mapsEmbedUrl || "")}" placeholder="https://www.google.com/maps?q=...&output=embed (or paste full iframe snippet)"
            class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-xs font-mono-num" />
          ${mapPreview ? `<iframe title="Map Preview" src="${escapeHtml(mapPreview)}" class="mt-3 w-full h-44 rounded-xl border border-slate-200 dark:border-slate-700" loading="lazy"></iframe>` : ""}
        </div>

        <div class="pt-2 flex justify-end">
          <button type="submit" class="px-6 py-2.5 rounded-xl bg-navy-900 dark:bg-blue-600 hover:bg-navy-800 text-white text-sm font-bold">
            Save All Settings
          </button>
        </div>
      </div>
    </form>

    <!-- Backup & Firebase Connection Status -->
    <div class="mt-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 surface-card">
      <h2 class="font-display text-lg font-bold text-navy-950 dark:text-white">Database, Backup & Firebase Status</h2>
      <p class="text-xs text-slate-600 dark:text-slate-400 mt-1">
        Mode: <strong>${store.mode === "firebase" ? "Live Firebase (Auth + Cloud Firestore + Storage)" : "LocalStorage Demo Mode (edit js/config.js to connect Firebase)"}</strong>
      </p>
      <div class="mt-4 flex flex-wrap gap-3">
        <button type="button" id="btn-export-json" class="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800">
          <i data-lucide="download" class="w-4 h-4"></i> Export JSON Backup
        </button>
        <label class="cursor-pointer px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800">
          <input type="file" accept="application/json" class="sr-only" id="input-import-json" />
          <i data-lucide="upload" class="w-4 h-4"></i> Import JSON Backup
        </label>
        <button type="button" id="btn-reset-demo" class="px-4 py-2 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-1.5 hover:bg-rose-100">
          <i data-lucide="rotate-ccw" class="w-4 h-4"></i> Reset Demo Data
        </button>
      </div>
    </div>
  `;

  root.querySelector("#form-site-settings")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const rawMap = String(fd.get("mapsEmbedUrl") || "").trim();
    const cleanMap = sanitizeEmbedUrl(rawMap);
    if (rawMap && !cleanMap) {
      return showToast("Google Maps Embed URL must start with https://", "error");
    }
    await store.updateSettings({
      libraryName: String(fd.get("libraryName")).trim(),
      tagline: String(fd.get("tagline")).trim(),
      subtitle: String(fd.get("subtitle") || "").trim(),
      noticeText: String(fd.get("noticeText") || "").trim(),
      phone: String(fd.get("phone")).trim(),
      whatsapp: String(fd.get("whatsapp") || "").replace(/\D/g, ""),
      email: String(fd.get("email") || "").trim(),
      address: String(fd.get("address")).trim(),
      city: String(fd.get("city") || "").trim(),
      openingTime: String(fd.get("openingTime") || "06:00"),
      closingTime: String(fd.get("closingTime") || "22:00"),
      daysOpen: String(fd.get("daysOpen") || "").trim(),
      landmark: String(fd.get("landmark") || "").trim(),
      mapsEmbedUrl: cleanMap || s.mapsEmbedUrl
    });
    document.title = `${store.data.settings.libraryName} | Self-Study Library & Reading Room`;
    showToast("All site settings saved & published live!", "success");
    rerender();
  });

  root.querySelector("#btn-export-json")?.addEventListener("click", () => {
    downloadFile(`rk-library-backup-${todayISO()}.json`, store.exportJsonBackup(), "application/json");
    showToast("Backup JSON downloaded!", "success");
  });

  root.querySelector("#input-import-json")?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await store.importJsonBackup(text);
      showToast("Backup imported successfully!", "success");
      rerender();
    } catch (err) {
      showToast(err.message || "Invalid backup file.", "error");
    }
  });

  root.querySelector("#btn-reset-demo")?.addEventListener("click", async () => {
    const ok = await showConfirmDialog({
      title: "Reset Everything to Default Demo Data?",
      message: "All custom members, bookings, settings, and uploaded photos will be replaced with default demo data.",
      confirmLabel: "Reset All",
      danger: true
    });
    if (!ok) return;
    await store.resetToDemo();
    showToast("Demo data restored. Please sign in again.", "info");
    rerender();
  });
}

/* ==================== Shared Admin Modal Wrapper ==================== */
function createModal(title, bodyHtml, maxWidthClass = "max-w-lg") {
  const overlay = document.createElement("div");
  overlay.className = "fixed inset-0 z-[120] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto";
  overlay.innerHTML = `
    <div role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}" class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl ${maxWidthClass} w-full shadow-2xl my-auto animate-scale-in overflow-hidden">
      <div class="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
        <h3 class="font-display text-xl font-bold text-navy-950 dark:text-white">${escapeHtml(title)}</h3>
        <button type="button" data-close aria-label="Close" class="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center">
          <i data-lucide="x" class="w-4 h-4"></i>
        </button>
      </div>
      <div class="p-5 max-h-[82vh] overflow-y-auto">${bodyHtml}</div>
    </div>
  `;
  overlay.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => overlay.remove()));
  overlay.addEventListener("click", (e) => { if (e.target === overlay) overlay.remove(); });
  document.body.appendChild(overlay);
  refreshIcons();
  return overlay;
}
