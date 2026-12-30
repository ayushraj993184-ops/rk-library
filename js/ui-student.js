/**
 * RK Library — Student / Member Portal
 * Login via Email, Phone, or Member Code; displays assigned seat, live shift timings,
 * fee status, payment history, printable Digital Library ID Card, and Fee Receipts.
 */

import { store } from "./store.js";
import { DEMO_STUDENT } from "./config.js";
import { renderBrandMark } from "./ui-public.js";
import {
  escapeHtml,
  formatCurrency,
  formatDate,
  formatTime12,
  daysUntil,
  getInitials,
  toWhatsAppUrl,
  generateBarcodeSvg,
  showToast,
  refreshIcons
} from "./utils.js";

const studentUiState = {
  activeTab: "dashboard" // dashboard | idcard | payments
};

function renderStatusBadge(status) {
  const s = String(status || "Pending");
  if (s === "Paid") {
    return `<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"><span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>Paid</span>`;
  }
  if (s === "Overdue") {
    return `<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 dark:bg-rose-950/70 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800"><span class="w-1.5 h-1.5 rounded-full bg-rose-500"></span>Overdue</span>`;
  }
  return `<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800"><span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span>Pending</span>`;
}

export function renderStudentPortal(container, { onNavigate, isDark, onToggleTheme }) {
  const s = store.data.settings;
  const member = store.getCurrentMember();

  if (!member) {
    renderStudentLogin(container, { s, onNavigate, isDark, onToggleTheme });
    return;
  }

  const shift = store.getShiftById(member.shiftId);
  const dueDays = member.nextDueDate ? daysUntil(member.nextDueDate) : 0;
  const payments = member.paymentHistory || [];
  const waRenew = toWhatsAppUrl(
    s.whatsapp || s.phone,
    `Hello ${s.libraryName}, I am ${member.name} (${member.memberCode}, Seat #${member.seatNumber || "Unassigned"}). I would like to renew my ${member.planName} fee (${formatCurrency(member.feeAmount, s.currency)}).`
  );

  container.innerHTML = `
    <header class="sticky top-0 z-40 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 no-print">
      <div class="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <button type="button" data-nav="public" class="flex items-center gap-2.5 min-w-0 text-left">
          ${renderBrandMark(s, "w-9 h-9")}
          <div class="min-w-0 leading-tight">
            <span class="font-display font-bold text-base sm:text-lg text-navy-950 dark:text-white block truncate">${escapeHtml(s.libraryName)}</span>
            <span class="text-[11px] text-blue-700 dark:text-blue-400 font-semibold block">Student Portal</span>
          </div>
        </button>

        <div class="flex items-center gap-2">
          <button type="button" id="btn-theme-toggle" class="w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300" aria-label="Toggle dark mode">
            <i data-lucide="${isDark ? "sun" : "moon"}" class="w-4 h-4"></i>
          </button>
          <button type="button" data-nav="public" class="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800">
            <i data-lucide="home" class="w-3.5 h-3.5"></i> Website
          </button>
          <button type="button" id="btn-student-logout" class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-semibold hover:bg-rose-100">
            <i data-lucide="log-out" class="w-3.5 h-3.5"></i> Logout
          </button>
        </div>
      </div>
    </header>

    <main class="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      <!-- Member Welcome Strip -->
      <div class="rounded-2xl bg-navy-950 text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5 surface-card no-print">
        <div class="flex items-center gap-4">
          <div class="w-14 h-14 rounded-2xl bg-blue-600 text-white font-display text-xl font-bold flex items-center justify-center shrink-0 border-2 border-white/20">
            ${escapeHtml(getInitials(member.name))}
          </div>
          <div>
            <p class="text-xs text-blue-200 font-mono-num uppercase tracking-wider">${escapeHtml(member.memberCode)}</p>
            <h1 class="font-display text-2xl sm:text-3xl font-bold leading-tight">${escapeHtml(member.name)}</h1>
            <p class="text-xs sm:text-sm text-slate-300 mt-0.5">${escapeHtml(member.email)} • ${escapeHtml(member.phone)}</p>
          </div>
        </div>
        <div class="flex items-center gap-3">
          ${renderStatusBadge(member.feeStatus)}
          <a href="${escapeHtml(waRenew)}" target="_blank" rel="noopener noreferrer"
            class="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition">
            <i data-lucide="message-circle" class="w-4 h-4"></i> Support / Renew
          </a>
        </div>
      </div>

      <!-- Navigation Tabs -->
      <div class="mt-6 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 no-print">
        ${[
          { id: "dashboard", icon: "layout-dashboard", label: "Overview" },
          { id: "idcard", icon: "id-card", label: "Digital ID Card" },
          { id: "payments", icon: "receipt", label: `Payments & Receipts (${payments.length})` }
        ].map((tab) => `
          <button type="button" data-student-tab="${tab.id}"
            class="px-4 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap flex items-center gap-2 border transition ${
              studentUiState.activeTab === tab.id
                ? "bg-navy-900 dark:bg-blue-600 text-white border-navy-900 dark:border-blue-500 shadow-sm"
                : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
            }">
            <i data-lucide="${tab.icon}" class="w-4 h-4"></i>
            ${escapeHtml(tab.label)}
          </button>
        `).join("")}
      </div>

      <div class="mt-6">
        ${studentUiState.activeTab === "dashboard" ? `
          <!-- Key Membership Cards -->
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div class="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 surface-card">
              <p class="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Assigned Seat</p>
              <p class="mt-2 font-mono-num text-3xl font-bold text-navy-950 dark:text-white">
                ${member.seatNumber ? `#${String(member.seatNumber).padStart(2, "0")}` : "None"}
              </p>
              <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">${member.seatNumber ? "Individual reserved cubicle" : "Contact desk to assign"}</p>
            </div>

            <div class="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 surface-card">
              <p class="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Active Shift</p>
              <p class="mt-2 text-lg font-bold text-navy-950 dark:text-white">${escapeHtml(shift?.name || "—")}</p>
              <p class="mt-1 text-xs font-mono-num text-blue-700 dark:text-blue-400">${formatTime12(shift?.startTime)} – ${formatTime12(shift?.endTime)}</p>
            </div>

            <div class="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 surface-card">
              <p class="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Membership Plan</p>
              <p class="mt-2 text-lg font-bold text-navy-950 dark:text-white">${escapeHtml(member.planName)}</p>
              <p class="mt-1 text-xs font-mono-num text-slate-500 dark:text-slate-400">${formatCurrency(member.feeAmount, s.currency)} / ${member.durationMonths || 1} mo</p>
            </div>

            <div class="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 surface-card">
              <p class="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Next Fee Due</p>
              <p class="mt-2 text-lg font-bold font-mono-num text-navy-950 dark:text-white">${formatDate(member.nextDueDate)}</p>
              <p class="mt-1 text-xs font-semibold ${dueDays < 0 ? "text-rose-600 dark:text-rose-400" : dueDays <= 5 ? "text-amber-600 dark:text-amber-400" : "text-emerald-700 dark:text-emerald-400"}">
                ${dueDays < 0 ? `${Math.abs(dueDays)} day(s) overdue` : dueDays === 0 ? "Due today" : `${dueDays} day(s) remaining`}
              </p>
            </div>
          </div>

          <div class="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div class="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 surface-card">
              <div class="flex items-center justify-between mb-4">
                <h2 class="font-display text-xl font-bold text-navy-950 dark:text-white">Membership Summary</h2>
                ${renderStatusBadge(member.feeStatus)}
              </div>
              <dl class="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                <div class="py-3 flex justify-between"><dt class="text-slate-500 dark:text-slate-400">Member ID</dt><dd class="font-mono-num font-semibold text-navy-950 dark:text-white">${escapeHtml(member.memberCode)}</dd></div>
                <div class="py-3 flex justify-between"><dt class="text-slate-500 dark:text-slate-400">Joining Date</dt><dd class="font-mono-num font-medium">${formatDate(member.joiningDate)}</dd></div>
                <div class="py-3 flex justify-between"><dt class="text-slate-500 dark:text-slate-400">Library Address</dt><dd class="font-medium text-right max-w-[60%]">${escapeHtml(s.address)}, ${escapeHtml(s.city)}</dd></div>
                <div class="py-3 flex justify-between"><dt class="text-slate-500 dark:text-slate-400">Latest Payment</dt><dd class="font-mono-num font-semibold text-emerald-700 dark:text-emerald-400">${payments[0] ? `${formatCurrency(payments[0].amount, s.currency)} on ${formatDate(payments[0].date)}` : "No payments logged"}</dd></div>
              </dl>
              ${(member.feeStatus === "Pending" || member.feeStatus === "Overdue") ? `
                <div class="mt-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div class="text-xs text-amber-900 dark:text-amber-200">
                    <strong>Fee reminder:</strong> Your ${escapeHtml(member.planName)} fee of <strong>${formatCurrency(member.feeAmount, s.currency)}</strong> is ${member.feeStatus.toLowerCase()}.
                  </div>
                  <a href="${escapeHtml(waRenew)}" target="_blank" rel="noopener noreferrer"
                    class="px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold whitespace-nowrap text-center">
                    Notify on WhatsApp
                  </a>
                </div>
              ` : ""}
            </div>

            <div class="lg:col-span-5 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4">
              <div>
                <h2 class="font-display text-xl font-bold text-navy-950 dark:text-white">Quick Downloads</h2>
                <p class="text-xs text-slate-600 dark:text-slate-300 mt-1">View or print your official library pass and payment receipts anytime.</p>
              </div>
              <div class="space-y-2.5">
                <button type="button" data-student-tab="idcard"
                  class="w-full py-3 px-4 rounded-xl bg-navy-900 dark:bg-blue-600 hover:bg-navy-800 text-white text-sm font-semibold flex items-center justify-between transition">
                  <span class="flex items-center gap-2"><i data-lucide="id-card" class="w-4 h-4"></i> Open Digital ID Card</span>
                  <i data-lucide="chevron-right" class="w-4 h-4"></i>
                </button>
                <button type="button" data-student-tab="payments"
                  class="w-full py-3 px-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-navy-950 dark:text-white text-sm font-semibold flex items-center justify-between hover:bg-slate-50 transition">
                  <span class="flex items-center gap-2"><i data-lucide="receipt" class="w-4 h-4 text-blue-600"></i> View Fee Receipts</span>
                  <i data-lucide="chevron-right" class="w-4 h-4"></i>
                </button>
              </div>
            </div>
          </div>
        ` : ""}

        ${studentUiState.activeTab === "idcard" ? `
          <div class="flex flex-col items-center">
            <div class="printable-area w-full max-w-md rounded-3xl overflow-hidden bg-white text-slate-900 border-2 border-navy-900 shadow-2xl">
              <div class="bg-navy-950 text-white p-5 flex items-center justify-between gap-3">
                <div class="flex items-center gap-3 min-w-0">
                  ${renderBrandMark(s, "w-10 h-10")}
                  <div class="min-w-0">
                    <h2 class="font-display font-bold text-xl leading-tight truncate">${escapeHtml(s.libraryName)}</h2>
                    <p class="text-[11px] uppercase tracking-widest text-blue-200">Official Member ID Card</p>
                  </div>
                </div>
                <span class="px-2.5 py-1 rounded-full bg-amber-400 text-navy-950 text-[10px] font-bold uppercase shrink-0">
                  ${member.active ? "Active" : "Inactive"}
                </span>
              </div>

              <div class="p-6">
                <div class="flex items-center gap-4">
                  <div class="w-20 h-20 rounded-2xl bg-navy-900 text-white font-display text-2xl font-bold flex items-center justify-center shrink-0">
                    ${escapeHtml(getInitials(member.name))}
                  </div>
                  <div class="min-w-0">
                    <p class="font-mono-num text-xs font-bold text-blue-700">${escapeHtml(member.memberCode)}</p>
                    <h3 class="font-display text-2xl font-bold text-navy-950 truncate">${escapeHtml(member.name)}</h3>
                    <p class="text-xs text-slate-600 font-mono-num">${escapeHtml(member.phone)}</p>
                  </div>
                </div>

                <div class="mt-6 grid grid-cols-2 gap-3 text-xs">
                  <div class="rounded-xl bg-slate-50 border border-slate-200 p-3">
                    <p class="text-slate-500 uppercase font-semibold text-[10px]">Seat Number</p>
                    <p class="font-mono-num text-xl font-bold text-navy-950 mt-0.5">${member.seatNumber ? `Seat #${String(member.seatNumber).padStart(2, "0")}` : "—"}</p>
                  </div>
                  <div class="rounded-xl bg-slate-50 border border-slate-200 p-3">
                    <p class="text-slate-500 uppercase font-semibold text-[10px]">Shift</p>
                    <p class="font-bold text-navy-950 mt-0.5">${escapeHtml(shift?.name || "—")}</p>
                    <p class="font-mono-num text-[10px] text-slate-600">${formatTime12(shift?.startTime)} – ${formatTime12(shift?.endTime)}</p>
                  </div>
                  <div class="rounded-xl bg-slate-50 border border-slate-200 p-3">
                    <p class="text-slate-500 uppercase font-semibold text-[10px]">Joined On</p>
                    <p class="font-mono-num font-bold text-navy-950 mt-0.5">${formatDate(member.joiningDate)}</p>
                  </div>
                  <div class="rounded-xl bg-slate-50 border border-slate-200 p-3">
                    <p class="text-slate-500 uppercase font-semibold text-[10px]">Valid / Next Due</p>
                    <p class="font-mono-num font-bold text-navy-950 mt-0.5">${formatDate(member.nextDueDate)}</p>
                  </div>
                </div>

                <div class="mt-5 pt-4 border-t border-dashed border-slate-300 flex items-center justify-between gap-4 text-navy-950">
                  <div>
                    ${generateBarcodeSvg(member.memberCode)}
                    <p class="text-[10px] font-mono-num text-slate-500 mt-1">${escapeHtml(member.memberCode)} • ${escapeHtml(member.planName)}</p>
                  </div>
                  <div class="text-right text-[10px] text-slate-500 leading-tight max-w-[140px]">
                    <p class="font-semibold text-slate-700">${escapeHtml(s.city || "")}</p>
                    <p class="font-mono-num mt-0.5">${escapeHtml(s.phone)}</p>
                  </div>
                </div>
              </div>
            </div>

            <button type="button" id="btn-print-id" class="mt-6 px-6 py-3 rounded-xl bg-navy-900 dark:bg-blue-600 hover:bg-navy-800 text-white text-sm font-semibold flex items-center gap-2 shadow-md no-print">
              <i data-lucide="printer" class="w-4 h-4"></i> Print / Save as PDF
            </button>
          </div>
        ` : ""}

        ${studentUiState.activeTab === "payments" ? `
          <div class="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden surface-card">
            <div class="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 class="font-display text-xl font-bold text-navy-950 dark:text-white">Payment History</h2>
              <span class="text-xs font-mono-num text-slate-500 dark:text-slate-400">
                Total Paid: ${formatCurrency(payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0), s.currency)}
              </span>
            </div>

            ${payments.length ? `
              <div class="overflow-x-auto">
                <table class="w-full text-left text-sm">
                  <thead class="bg-slate-50 dark:bg-slate-800/70 text-xs uppercase text-slate-500 dark:text-slate-400">
                    <tr>
                      <th class="px-5 py-3 font-semibold">Receipt #</th>
                      <th class="px-5 py-3 font-semibold">Date</th>
                      <th class="px-5 py-3 font-semibold">Period / Plan</th>
                      <th class="px-5 py-3 font-semibold">Method</th>
                      <th class="px-5 py-3 font-semibold text-right">Amount</th>
                      <th class="px-5 py-3 font-semibold text-right">Receipt</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                    ${payments.map((p) => `
                      <tr>
                        <td class="px-5 py-3.5 font-mono-num font-semibold text-navy-950 dark:text-white whitespace-nowrap">${escapeHtml(p.receiptNo)}</td>
                        <td class="px-5 py-3.5 font-mono-num text-slate-600 dark:text-slate-300 whitespace-nowrap">${formatDate(p.date)}</td>
                        <td class="px-5 py-3.5 text-slate-700 dark:text-slate-200">${escapeHtml(p.period || member.planName)}</td>
                        <td class="px-5 py-3.5"><span class="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-xs font-semibold">${escapeHtml(p.method || "UPI")}</span></td>
                        <td class="px-5 py-3.5 text-right font-mono-num font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">${formatCurrency(p.amount, s.currency)}</td>
                        <td class="px-5 py-3.5 text-right">
                          <button type="button" data-open-receipt="${escapeHtml(p.id)}"
                            class="px-3 py-1.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 text-xs font-semibold hover:bg-blue-100 transition inline-flex items-center gap-1">
                            <i data-lucide="file-text" class="w-3.5 h-3.5"></i> Receipt
                          </button>
                        </td>
                      </tr>
                    `).join("")}
                  </tbody>
                </table>
              </div>
            ` : `
              <div class="p-10 text-center text-slate-500 dark:text-slate-400 text-sm">
                No fee payments recorded yet. Once your payment is received, official receipts will appear here.
              </div>
            `}
          </div>
        ` : ""}
      </div>
    </main>
  `;

  refreshIcons();

  container.querySelector("#btn-theme-toggle")?.addEventListener("click", onToggleTheme);
  container.querySelectorAll("[data-nav]").forEach((btn) => {
    btn.addEventListener("click", () => onNavigate(btn.dataset.nav));
  });
  container.querySelector("#btn-student-logout")?.addEventListener("click", async () => {
    await store.logout();
    showToast("Logged out of Student Portal.", "info");
    renderStudentPortal(container, { onNavigate, isDark, onToggleTheme });
  });
  container.querySelectorAll("[data-student-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      studentUiState.activeTab = btn.dataset.studentTab;
      renderStudentPortal(container, { onNavigate, isDark, onToggleTheme });
    });
  });
  container.querySelector("#btn-print-id")?.addEventListener("click", () => window.print());
  container.querySelectorAll("[data-open-receipt]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const payment = payments.find((p) => p.id === btn.dataset.openReceipt);
      if (payment) openReceiptModal(member, payment);
    });
  });
}

function renderStudentLogin(container, { s, onNavigate, isDark, onToggleTheme }) {
  container.innerHTML = `
    <div class="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col">
      <header class="px-4 sm:px-6 h-16 flex items-center justify-between max-w-5xl w-full mx-auto">
        <button type="button" data-nav="public" class="inline-flex items-center gap-2 text-sm font-semibold text-navy-900 dark:text-slate-200 hover:underline">
          <i data-lucide="arrow-left" class="w-4 h-4"></i> Back to ${escapeHtml(s.libraryName)}
        </button>
        <button type="button" id="btn-theme-toggle" class="w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300" aria-label="Toggle dark mode">
          <i data-lucide="${isDark ? "sun" : "moon"}" class="w-4 h-4"></i>
        </button>
      </header>

      <main class="flex-1 flex items-center justify-center px-4 py-10">
        <div class="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-7 sm:p-8 surface-card animate-scale-in">
          <div class="flex items-center gap-3">
            ${renderBrandMark(s, "w-11 h-11")}
            <div>
              <h1 class="font-display text-2xl font-bold text-navy-950 dark:text-white leading-tight">Student Portal</h1>
              <p class="text-xs text-slate-500 dark:text-slate-400">Access seat details, fee status & ID card</p>
            </div>
          </div>

          <form id="student-login-form" class="mt-6 space-y-4">
            <div>
              <label for="st-id" class="block text-sm font-semibold text-slate-800 dark:text-slate-100 mb-1.5">Email, Phone or Member ID</label>
              <input id="st-id" name="identifier" type="text" required placeholder="ananya.verma@rklibrary.in"
                class="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40" />
            </div>
            <div>
              <label for="st-pass" class="block text-sm font-semibold text-slate-800 dark:text-slate-100 mb-1.5">Password</label>
              <input id="st-pass" name="password" type="password" required placeholder="Enter your password"
                class="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40" />
            </div>
            <div id="student-login-error" class="hidden rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 p-3 text-xs text-rose-700 dark:text-rose-300 font-medium"></div>
            <button type="submit" class="w-full py-3 rounded-xl bg-navy-900 dark:bg-blue-600 hover:bg-navy-800 dark:hover:bg-blue-500 text-white font-bold text-sm shadow-md transition">
              Sign In to Portal
            </button>
          </form>

          ${store.mode === "local" ? `
            <div class="mt-6 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 p-4 text-xs">
              <div class="flex items-center justify-between gap-2">
                <span class="font-bold text-navy-900 dark:text-blue-200">Demo Student Account</span>
                <button type="button" id="btn-fill-demo-student" class="text-blue-700 dark:text-blue-300 font-semibold hover:underline">Auto-fill</button>
              </div>
              <p class="mt-1.5 font-mono-num text-slate-700 dark:text-slate-300">Email: ${escapeHtml(DEMO_STUDENT.email)}</p>
              <p class="font-mono-num text-slate-700 dark:text-slate-300">Password: ${escapeHtml(DEMO_STUDENT.password)}</p>
            </div>
          ` : ""}
        </div>
      </main>
    </div>
  `;

  refreshIcons();

  container.querySelector("#btn-theme-toggle")?.addEventListener("click", onToggleTheme);
  container.querySelectorAll("[data-nav]").forEach((btn) => btn.addEventListener("click", () => onNavigate(btn.dataset.nav)));

  container.querySelector("#btn-fill-demo-student")?.addEventListener("click", () => {
    container.querySelector("#st-id").value = DEMO_STUDENT.email;
    container.querySelector("#st-pass").value = DEMO_STUDENT.password;
  });

  container.querySelector("#student-login-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const errBox = container.querySelector("#student-login-error");
    errBox.classList.add("hidden");
    const fd = new FormData(e.currentTarget);
    try {
      const m = await store.loginMember(fd.get("identifier"), fd.get("password"));
      showToast(`Welcome back, ${m.name}!`, "success");
      renderStudentPortal(container, { onNavigate, isDark, onToggleTheme });
    } catch (err) {
      errBox.textContent = err.message || "Sign in failed.";
      errBox.classList.remove("hidden");
    }
  });
}

export function openReceiptModal(member, payment) {
  const s = store.data.settings;
  const shift = store.getShiftById(member.shiftId);
  const modal = document.createElement("div");
  modal.className = "fixed inset-0 z-[130] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4";
  modal.innerHTML = `
    <div role="dialog" aria-modal="true" aria-label="Fee Receipt" class="bg-white rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden animate-scale-in">
      <div class="printable-area p-6 sm:p-8 text-slate-900 bg-white">
        <div class="flex items-start justify-between gap-4 border-b-2 border-navy-950 pb-4">
          <div class="flex items-center gap-3">
            ${renderBrandMark(s, "w-10 h-10")}
            <div>
              <h3 class="font-display text-2xl font-bold text-navy-950 leading-tight">${escapeHtml(s.libraryName)}</h3>
              <p class="text-[11px] text-slate-600">${escapeHtml(s.address)}, ${escapeHtml(s.city)}</p>
              <p class="text-[11px] font-mono-num text-slate-600">${escapeHtml(s.phone)} • ${escapeHtml(s.email)}</p>
            </div>
          </div>
          <div class="text-right shrink-0">
            <span class="inline-block whitespace-nowrap px-2.5 py-1 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold uppercase">Paid Receipt</span>
            <p class="mt-2 font-mono-num text-xs font-bold text-navy-950 whitespace-nowrap">${escapeHtml(payment.receiptNo)}</p>
          </div>
        </div>

        <div class="mt-5 grid grid-cols-2 gap-4 text-xs">
          <div>
            <p class="text-slate-500 uppercase font-semibold text-[10px]">Received From</p>
            <p class="text-sm font-bold text-navy-950 mt-0.5">${escapeHtml(member.name)}</p>
            <p class="font-mono-num text-slate-600">${escapeHtml(member.memberCode)} • ${escapeHtml(member.phone)}</p>
          </div>
          <div class="text-right">
            <p class="text-slate-500 uppercase font-semibold text-[10px]">Payment Date</p>
            <p class="text-sm font-mono-num font-bold text-navy-950 mt-0.5">${formatDate(payment.date)}</p>
            <p class="text-slate-600">Method: <strong>${escapeHtml(payment.method || "UPI")}</strong></p>
          </div>
        </div>

        <table class="mt-6 w-full text-xs border border-slate-200 rounded-lg overflow-hidden">
          <thead class="bg-slate-100 text-slate-600 uppercase">
            <tr>
              <th class="px-4 py-2.5 text-left font-semibold">Description</th>
              <th class="px-4 py-2.5 text-right font-semibold">Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr class="border-t border-slate-200">
              <td class="px-4 py-3">
                <p class="font-bold text-navy-950">${escapeHtml(payment.period || member.planName)}</p>
                <p class="text-slate-500 mt-0.5">Seat #${member.seatNumber || "—"} • ${escapeHtml(shift?.name || "")} (${formatTime12(shift?.startTime)} – ${formatTime12(shift?.endTime)})</p>
                ${payment.note ? `<p class="text-slate-500 mt-0.5 italic">${escapeHtml(payment.note)}</p>` : ""}
              </td>
              <td class="px-4 py-3 text-right font-mono-num font-bold text-sm text-navy-950">${formatCurrency(payment.amount, s.currency)}</td>
            </tr>
          </tbody>
          <tfoot class="bg-navy-950 text-white">
            <tr>
              <td class="px-4 py-2.5 font-semibold">Total Received</td>
              <td class="px-4 py-2.5 text-right font-mono-num font-bold text-base">${formatCurrency(payment.amount, s.currency)}</td>
            </tr>
          </tfoot>
        </table>

        <div class="mt-5 flex items-center justify-between text-[11px] text-slate-500">
          <span>Next Fee Due: <strong class="font-mono-num text-slate-800">${formatDate(member.nextDueDate)}</strong></span>
          <span>Computer-generated receipt</span>
        </div>
      </div>

      <div class="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2 no-print">
        <button type="button" data-close class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-white">Close</button>
        <button type="button" data-print class="px-4 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold flex items-center gap-1.5">
          <i data-lucide="printer" class="w-3.5 h-3.5"></i> Print / Save PDF
        </button>
      </div>
    </div>
  `;
  modal.querySelector("[data-close]")?.addEventListener("click", () => modal.remove());
  modal.querySelector("[data-print]")?.addEventListener("click", () => window.print());
  modal.addEventListener("click", (e) => { if (e.target === modal) modal.remove(); });
  document.body.appendChild(modal);
  refreshIcons();
}
