/**
 * RK Library — Public Website Renderer
 * Renders Header, Hero, Live Seat Availability Tracker, Membership Plans Table,
 * Facilities Grid, Online Registration Form, Reviews & Photo Gallery (with lightbox),
 * Location & Contact Map, Footer, and Floating WhatsApp/Call Buttons.
 */

import { store } from "./store.js";
import {
  escapeHtml,
  sanitizeUrl,
  sanitizeEmbedUrl,
  formatCurrency,
  formatDate,
  formatTime12,
  getInitials,
  toWhatsAppUrl,
  normalizePhone,
  isValidEmail,
  showToast,
  refreshIcons
} from "./utils.js";
import { DEFAULT_IMAGES } from "./default-data.js";

// Ephemeral public UI state
const publicState = {
  activeShiftId: null,
  selectedSeat: null,
  selectedPlanId: null,
  seatSearchQuery: "",
  mobileMenuOpen: false
};

export function renderBrandMark(settings, sizeClass = "w-9 h-9") {
  const logoUrl = sanitizeUrl(settings.logoImageUrl, "");
  if (logoUrl) {
    return `<img src="${escapeHtml(logoUrl)}" alt="${escapeHtml(settings.libraryName)} logo" class="${sizeClass} rounded-xl object-contain bg-white border border-slate-200/80 dark:border-slate-700 p-0.5 shrink-0" />`;
  }
  return `
    <div class="${sizeClass} rounded-xl bg-navy-900 dark:bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm">
      <svg viewBox="0 0 28 28" class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M4 6.5C4 5.67 4.67 5 5.5 5H11a3 3 0 0 1 3 3v15a2.5 2.5 0 0 0-2.5-2.5H5.5A1.5 1.5 0 0 1 4 19V6.5Z"/>
        <path d="M24 6.5C24 5.67 23.33 5 22.5 5H17a3 3 0 0 0-3 3v15a2.5 2.5 0 0 1 2.5-2.5h6A1.5 1.5 0 0 0 24 19V6.5Z"/>
      </svg>
    </div>
  `;
}

function ensureValidShiftAndPlan() {
  const shifts = store.data.shifts;
  if (!shifts.length) return;
  if (!publicState.activeShiftId || !shifts.some((s) => s.id === publicState.activeShiftId)) {
    publicState.activeShiftId = shifts[0].id;
  }
  const activePlans = store.data.plans.filter((p) => p.active && p.shiftId === publicState.activeShiftId);
  if (
    !publicState.selectedPlanId ||
    !activePlans.some((p) => p.id === publicState.selectedPlanId)
  ) {
    publicState.selectedPlanId = activePlans[0]?.id || store.data.plans.find((p) => p.active)?.id || null;
  }
}

export function renderPublicSite(container, { onNavigate, isDark, onToggleTheme }) {
  ensureValidShiftAndPlan();
  const data = store.data;
  const s = data.settings;
  const activeShift = store.getShiftById(publicState.activeShiftId);
  const shiftSummary = store.getShiftOccupancySummary(publicState.activeShiftId);
  const seatMap = store.getSeatMap(publicState.activeShiftId);
  const startingPrice = store.getStartingPrice();
  const heroBg = sanitizeUrl(s.heroImageUrl, DEFAULT_IMAGES.hero);
  const activeFacilities = data.facilities.filter((f) => f.active !== false);
  const activePlans = data.plans.filter((p) => p.active !== false);
  const shiftPlans = activePlans.filter((p) => p.shiftId === publicState.activeShiftId);
  const availableSeatsForForm = seatMap.filter((x) => !x.occupied);
  const currentMember = store.getCurrentMember();
  const currentAdmin = store.getCurrentAdmin();
  const mapsUrl = sanitizeEmbedUrl(s.mapsEmbedUrl);
  const waHref = toWhatsAppUrl(s.whatsapp || s.phone, `Hello ${s.libraryName}, I would like to inquire about seat availability and admission.`);
  const telHref = `tel:${normalizePhone(s.phone)}`;

  // Clear selected seat if it became occupied in live state
  if (publicState.selectedSeat) {
    const stillFree = seatMap.find((x) => x.seatNumber === publicState.selectedSeat && !x.occupied);
    if (!stillFree) publicState.selectedSeat = null;
  }

  // Group plans by shift for the clean table matrix
  const durations = [];
  for (const p of activePlans) {
    if (!durations.includes(p.durationLabel)) durations.push(p.durationLabel);
  }

  const selectedPlanObj = store.getPlanById(publicState.selectedPlanId) || shiftPlans[0] || activePlans[0];

  container.innerHTML = `
    <!-- Top Announcement Bar -->
    ${s.noticeText ? `
      <div class="bg-navy-950 text-blue-100 text-xs sm:text-[13px] py-2 px-4 text-center border-b border-navy-800">
        <div class="max-w-7xl mx-auto flex items-center justify-center gap-2">
          <i data-lucide="megaphone" class="w-3.5 h-3.5 text-amber-400 shrink-0"></i>
          <span class="font-medium leading-snug">${escapeHtml(s.noticeText)}</span>
        </div>
      </div>
    ` : ""}

    <!-- Sticky Header -->
    <header class="sticky top-0 z-50 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <a href="#top" class="flex items-center gap-2.5 min-w-0">
          ${renderBrandMark(s, "w-9 h-9")}
          <div class="min-w-0 leading-tight">
            <span class="font-display font-bold text-lg text-navy-950 dark:text-white block truncate">${escapeHtml(s.libraryName)}</span>
            <span class="text-[11px] text-slate-500 dark:text-slate-400 block truncate">Self-Study Reading Room</span>
          </div>
        </a>

        <!-- Desktop Navigation -->
        <nav class="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-700 dark:text-slate-300" aria-label="Primary">
          <a href="#seats" class="nav-link hover:text-navy-900 dark:hover:text-white transition">Live Seats</a>
          <a href="#plans" class="nav-link hover:text-navy-900 dark:hover:text-white transition">Plans & Timings</a>
          <a href="#facilities" class="nav-link hover:text-navy-900 dark:hover:text-white transition">Facilities</a>
          <a href="#gallery" class="nav-link hover:text-navy-900 dark:hover:text-white transition">Gallery</a>
          <a href="#reviews" class="nav-link hover:text-navy-900 dark:hover:text-white transition">Reviews</a>
          <a href="#contact" class="nav-link hover:text-navy-900 dark:hover:text-white transition">Contact</a>
        </nav>

        <!-- Actions -->
        <div class="flex items-center gap-2">
          <button type="button" id="btn-theme-toggle"
            class="w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            aria-label="Toggle dark mode" title="${isDark ? "Switch to light mode" : "Switch to dark mode"}">
            <i data-lucide="${isDark ? "sun" : "moon"}" class="w-4 h-4"></i>
          </button>

          <button type="button" data-nav="student"
            class="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-navy-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition">
            <i data-lucide="id-card" class="w-4 h-4 text-blue-700 dark:text-blue-400"></i>
            <span>${currentMember ? "My Portal" : "Student Login"}</span>
          </button>

          <button type="button" data-nav="admin"
            class="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-navy-900 dark:bg-blue-600 hover:bg-navy-800 dark:hover:bg-blue-500 text-white text-sm font-semibold transition shadow-sm">
            <i data-lucide="shield" class="w-4 h-4"></i>
            <span>${currentAdmin ? "Admin Panel" : "Admin"}</span>
          </button>

          <button type="button" id="btn-mobile-menu"
            class="lg:hidden w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200"
            aria-label="Toggle navigation menu" aria-expanded="${publicState.mobileMenuOpen}">
            <i data-lucide="${publicState.mobileMenuOpen ? "x" : "menu"}" class="w-5 h-5"></i>
          </button>
        </div>
      </div>

      <!-- Mobile Drawer -->
      <div id="mobile-drawer" class="${publicState.mobileMenuOpen ? "" : "hidden"} lg:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 py-4 space-y-2 shadow-lg">
        <div class="grid grid-cols-2 gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
          <a href="#seats" class="mobile-nav-item px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 text-sm font-medium text-slate-800 dark:text-slate-200 flex items-center gap-2"><i data-lucide="layout-grid" class="w-4 h-4 text-blue-600"></i>Live Seats</a>
          <a href="#plans" class="mobile-nav-item px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 text-sm font-medium text-slate-800 dark:text-slate-200 flex items-center gap-2"><i data-lucide="indian-rupee" class="w-4 h-4 text-blue-600"></i>Plans</a>
          <a href="#facilities" class="mobile-nav-item px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 text-sm font-medium text-slate-800 dark:text-slate-200 flex items-center gap-2"><i data-lucide="sparkles" class="w-4 h-4 text-blue-600"></i>Facilities</a>
          <a href="#gallery" class="mobile-nav-item px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 text-sm font-medium text-slate-800 dark:text-slate-200 flex items-center gap-2"><i data-lucide="image" class="w-4 h-4 text-blue-600"></i>Gallery</a>
          <a href="#reviews" class="mobile-nav-item px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 text-sm font-medium text-slate-800 dark:text-slate-200 flex items-center gap-2"><i data-lucide="star" class="w-4 h-4 text-blue-600"></i>Reviews</a>
          <a href="#contact" class="mobile-nav-item px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 text-sm font-medium text-slate-800 dark:text-slate-200 flex items-center gap-2"><i data-lucide="map-pin" class="w-4 h-4 text-blue-600"></i>Contact</a>
        </div>
        <div class="grid grid-cols-2 gap-2 pt-1">
          <button type="button" data-nav="student" class="py-2.5 px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold text-navy-900 dark:text-white flex items-center justify-center gap-1.5">
            <i data-lucide="id-card" class="w-4 h-4 text-blue-600"></i>Student Portal
          </button>
          <button type="button" data-nav="admin" class="py-2.5 px-3 rounded-xl bg-navy-900 dark:bg-blue-600 text-white text-sm font-semibold flex items-center justify-center gap-1.5">
            <i data-lucide="shield" class="w-4 h-4"></i>Admin Login
          </button>
        </div>
      </div>
    </header>

    <main id="top">
      <!-- 1. HERO SECTION -->
      <section class="relative overflow-hidden bg-navy-950 text-white">
        <img src="${escapeHtml(heroBg)}" alt="${escapeHtml(s.libraryName)} peaceful self-study reading hall"
          class="absolute inset-0 w-full h-full object-cover object-center" />
        <div class="absolute inset-0 hero-overlay"></div>

        <div class="relative max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-24 lg:py-28">
          <div class="max-w-2xl">
            <h1 class="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white leading-[1.08]">
              ${escapeHtml(s.libraryName)}
            </h1>
            <p class="mt-3 text-lg sm:text-xl font-medium text-blue-100">
              ${escapeHtml(s.tagline)}
            </p>
            <p class="mt-4 text-sm sm:text-base text-slate-200/90 leading-relaxed max-w-xl">
              ${escapeHtml(s.subtitle)}
            </p>

            <!-- Primary CTAs -->
            <div class="mt-8 flex flex-col sm:flex-row gap-3">
              <a href="#register"
                class="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-navy-950 font-bold text-base shadow-lg transition">
                <i data-lucide="bookmark-check" class="w-5 h-5"></i>
                Book Your Seat
              </a>
              <a href="#seats"
                class="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/30 backdrop-blur-xs font-semibold text-base transition">
                <i data-lucide="layout-grid" class="w-5 h-5"></i>
                Check Live Seats
              </a>
            </div>
          </div>

          <!-- Dynamic Live Stats Strip -->
          <div class="mt-12 grid grid-cols-3 gap-2.5 sm:gap-4 max-w-2xl">
            <div class="rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 p-3.5 sm:p-5">
              <p class="text-[10px] sm:text-xs font-medium uppercase tracking-wider text-blue-200 leading-tight">Total Seats</p>
              <p class="mt-1 font-mono-num text-2xl sm:text-3xl font-bold text-white">${s.totalSeats}</p>
              <p class="mt-0.5 text-[10px] sm:text-[11px] text-slate-300 leading-tight">Cubicles</p>
            </div>
            <div class="rounded-2xl bg-emerald-500/20 backdrop-blur-md border border-emerald-300/35 p-3.5 sm:p-5">
              <p class="text-[10px] sm:text-xs font-medium uppercase tracking-wider text-emerald-100 leading-tight">Available</p>
              <p class="mt-1 font-mono-num text-2xl sm:text-3xl font-bold text-emerald-200">${shiftSummary.available}</p>
              <p class="mt-0.5 text-[10px] sm:text-[11px] text-emerald-100/90 leading-tight">${escapeHtml(activeShift?.name || "")}</p>
            </div>
            <div class="rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 p-3.5 sm:p-5">
              <p class="text-[10px] sm:text-xs font-medium uppercase tracking-wider text-blue-200 leading-tight">Starts At</p>
              <p class="mt-1 font-mono-num text-2xl sm:text-3xl font-bold text-amber-300">${formatCurrency(startingPrice, s.currency)}</p>
              <p class="mt-0.5 text-[10px] sm:text-[11px] text-slate-300 leading-tight">Per month</p>
            </div>
          </div>
        </div>
      </section>

      <!-- 2. LIVE SEAT AVAILABILITY TRACKER -->
      <section id="seats" class="py-16 sm:py-20 bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200/70 dark:border-slate-800">
        <div class="max-w-7xl mx-auto px-4 sm:px-6">
          <div class="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div>
              <h2 class="font-display text-3xl sm:text-4xl font-bold text-navy-950 dark:text-white tracking-tight">
                Live Seat Availability
              </h2>
              <p class="mt-2 text-slate-600 dark:text-slate-300 max-w-2xl">
                Choose your preferred shift below and tap any <span class="font-semibold text-emerald-700 dark:text-emerald-400">green seat</span> to pre-fill the booking form instantly.
              </p>
            </div>

            <!-- Occupancy Summary Pill -->
            <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 surface-card min-w-[260px]">
              <div class="flex items-center justify-between text-sm font-semibold">
                <span class="text-slate-700 dark:text-slate-200">${escapeHtml(activeShift?.name || "Shift")}</span>
                <span class="font-mono-num text-emerald-700 dark:text-emerald-400">${shiftSummary.available} free / ${shiftSummary.total}</span>
              </div>
              <div class="mt-2 h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div class="h-full rounded-full bg-rose-500 transition-all duration-300" style="width: ${Math.round((shiftSummary.occupied / Math.max(1, shiftSummary.total)) * 100)}%"></div>
              </div>
              <div class="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span>${formatTime12(activeShift?.startTime)} – ${formatTime12(activeShift?.endTime)}</span>
                <span>${shiftSummary.occupied} occupied</span>
              </div>
            </div>
          </div>

          <!-- Dynamic Shift Selector Tabs -->
          <div class="mt-8 grid grid-cols-1 sm:flex sm:flex-wrap items-stretch gap-2.5" role="tablist" aria-label="Library Shifts">
            ${data.shifts.map((shift) => {
              const isSelected = shift.id === publicState.activeShiftId;
              const sum = store.getShiftOccupancySummary(shift.id);
              return `
                <button type="button" role="tab" aria-selected="${isSelected}" data-shift-tab="${escapeHtml(shift.id)}"
                  class="px-4 py-3 rounded-xl text-left border transition flex items-center justify-between sm:justify-start gap-3 min-w-[160px] ${
                    isSelected
                      ? "bg-navy-900 dark:bg-blue-600 text-white border-navy-900 dark:border-blue-500 shadow-md"
                      : "bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-blue-400"
                  }">
                  <div>
                    <div class="font-semibold text-sm leading-tight">${escapeHtml(shift.name)}</div>
                    <div class="text-[11px] font-mono-num mt-0.5 ${isSelected ? "text-blue-200" : "text-slate-500 dark:text-slate-400"}">
                      ${formatTime12(shift.startTime)} – ${formatTime12(shift.endTime)}
                    </div>
                  </div>
                  <span class="self-start sm:self-center text-[11px] font-mono-num font-semibold px-2 py-0.5 rounded-full ${
                    isSelected
                      ? "bg-white/20 text-white"
                      : sum.available > 0
                        ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
                        : "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300"
                  }">${sum.available} free</span>
                </button>
              `;
            }).join("")}
          </div>

          <!-- Legend & Seat Jump Control -->
          <div class="mt-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 surface-card">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 mb-5 border-b border-slate-100 dark:border-slate-800">
              <div class="flex flex-wrap items-center gap-4 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300">
                <span class="inline-flex items-center gap-2">
                  <span class="w-4 h-4 rounded-md bg-emerald-100 dark:bg-emerald-950/70 border border-emerald-400"></span>
                  Available (${shiftSummary.available})
                </span>
                <span class="inline-flex items-center gap-2">
                  <span class="w-4 h-4 rounded-md bg-rose-100 dark:bg-rose-950/70 border border-rose-300"></span>
                  Occupied (${shiftSummary.occupied})
                </span>
                <span class="inline-flex items-center gap-2">
                  <span class="w-4 h-4 rounded-md bg-blue-700 border border-blue-800"></span>
                  Selected ${publicState.selectedSeat ? `(#${publicState.selectedSeat})` : ""}
                </span>
              </div>

              <div class="relative w-full sm:w-52">
                <i data-lucide="search" class="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"></i>
                <input type="number" id="seat-search-input" min="1" max="${s.totalSeats}"
                  value="${escapeHtml(publicState.seatSearchQuery)}"
                  placeholder="Find seat # (1–${s.totalSeats})"
                  class="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40" />
              </div>
            </div>

            <!-- Reading Hall Orientation Marker -->
            <div class="mb-4 flex items-center justify-center">
              <div class="px-6 py-1.5 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400 flex items-center gap-2">
                <i data-lucide="door-open" class="w-3.5 h-3.5"></i>
                Main Entrance & Reception Desk
              </div>
            </div>

            <!-- Interactive Seat Grid -->
            <div id="public-seat-grid" class="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-10 gap-2 sm:gap-2.5">
              ${seatMap.map((seat) => {
                const isSelected = publicState.selectedSeat === seat.seatNumber;
                const isHighlighted = publicState.seatSearchQuery && String(seat.seatNumber) === String(publicState.seatSearchQuery);
                const stateClass = seat.occupied
                  ? "seat-occupied cursor-not-allowed"
                  : isSelected
                    ? "seat-selected cursor-pointer"
                    : "seat-available cursor-pointer";
                return `
                  <button type="button" data-seat-num="${seat.seatNumber}" data-occupied="${seat.occupied}"
                    aria-label="Seat ${seat.seatNumber} ${seat.occupied ? "Occupied" : isSelected ? "Selected" : "Available"}"
                    class="seat-tile h-12 sm:h-14 rounded-xl border-2 flex flex-col items-center justify-center font-mono-num select-none ${stateClass} ${isHighlighted ? "ring-4 ring-amber-400" : ""}">
                    <span class="text-sm sm:text-base font-bold leading-none">${String(seat.seatNumber).padStart(2, "0")}</span>
                    <span class="text-[9px] font-sans font-semibold uppercase tracking-wide mt-1 opacity-85">
                      ${seat.occupied ? "Full" : isSelected ? "Picked" : "Free"}
                    </span>
                  </button>
                `;
              }).join("")}
            </div>

            <!-- Selected Seat Quick Bar -->
            ${publicState.selectedSeat ? `
              <div class="mt-6 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div class="flex items-center gap-3">
                  <div class="w-10 h-10 rounded-xl bg-blue-700 text-white font-mono-num font-bold flex items-center justify-center shrink-0">
                    ${String(publicState.selectedSeat).padStart(2, "0")}
                  </div>
                  <div>
                    <p class="text-sm font-bold text-navy-950 dark:text-white">Seat #${publicState.selectedSeat} selected for ${escapeHtml(activeShift?.name || "")}</p>
                    <p class="text-xs text-slate-600 dark:text-slate-300">${formatTime12(activeShift?.startTime)} – ${formatTime12(activeShift?.endTime)} • Pre-filled in the booking form below</p>
                  </div>
                </div>
                <div class="flex items-center gap-2">
                  <button type="button" id="btn-clear-seat" class="px-3 py-2 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-800">Change</button>
                  <a href="#register" class="px-4 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-600 text-white text-sm font-semibold transition flex items-center gap-1.5">
                    Proceed to Book <i data-lucide="arrow-down" class="w-4 h-4"></i>
                  </a>
                </div>
              </div>
            ` : ""}
          </div>
        </div>
      </section>

      <!-- 3. MEMBERSHIP PLANS & SHIFT TIMINGS -->
      <section id="plans" class="py-16 sm:py-20 bg-white dark:bg-slate-950 border-b border-slate-200/70 dark:border-slate-800">
        <div class="max-w-7xl mx-auto px-4 sm:px-6">
          <div class="max-w-2xl">
            <h2 class="font-display text-3xl sm:text-4xl font-bold text-navy-950 dark:text-white tracking-tight">
              Transparent Membership Plans
            </h2>
            <p class="mt-2 text-slate-600 dark:text-slate-300">
              Simple, student-friendly fees starting at <strong class="text-navy-900 dark:text-white">${formatCurrency(startingPrice, s.currency)}/month</strong>. No hidden registration charges.
            </p>
          </div>

          <!-- Desktop Comparison Table -->
          <div class="mt-8 hidden md:block overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 surface-card">
            <table class="w-full text-left border-collapse">
              <thead>
                <tr class="bg-navy-950 text-white text-xs uppercase tracking-wider">
                  <th class="px-6 py-4 font-semibold">Shift</th>
                  <th class="px-6 py-4 font-semibold">Timings</th>
                  ${durations.map((dur) => `<th class="px-6 py-4 font-semibold">${escapeHtml(dur)} Plan</th>`).join("")}
                  <th class="px-6 py-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-900">
                ${data.shifts.map((shift) => {
                  const rowPlans = activePlans.filter((p) => p.shiftId === shift.id);
                  const firstPlan = rowPlans[0];
                  return `
                    <tr class="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition">
                      <td class="px-6 py-5 align-top">
                        <div class="font-bold text-navy-950 dark:text-white text-base">${escapeHtml(shift.name)}</div>
                        <div class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">${escapeHtml(shift.description || "")}</div>
                      </td>
                      <td class="px-6 py-5 align-top font-mono-num text-sm text-slate-700 dark:text-slate-200 whitespace-nowrap">
                        ${formatTime12(shift.startTime)} – ${formatTime12(shift.endTime)}
                      </td>
                      ${durations.map((dur) => {
                        const plan = rowPlans.find((p) => p.durationLabel === dur);
                        if (!plan) return `<td class="px-6 py-5 text-slate-400 text-sm">—</td>`;
                        return `
                          <td class="px-6 py-5 align-top">
                            <div class="flex items-baseline gap-2">
                              <span class="font-mono-num text-2xl font-bold text-navy-950 dark:text-white">${formatCurrency(plan.price, s.currency)}</span>
                              ${plan.badge ? `<span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200">${escapeHtml(plan.badge)}</span>` : ""}
                            </div>
                            <p class="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-[220px]">${escapeHtml(plan.features || "")}</p>
                            <button type="button" data-pick-plan="${escapeHtml(plan.id)}" data-pick-shift="${escapeHtml(shift.id)}"
                              class="mt-2.5 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline inline-flex items-center gap-1">
                              Select ${escapeHtml(dur)} <i data-lucide="arrow-right" class="w-3 h-3"></i>
                            </button>
                          </td>
                        `;
                      }).join("")}
                      <td class="px-6 py-5 align-top text-right">
                        <button type="button" ${firstPlan ? `data-pick-plan="${escapeHtml(firstPlan.id)}" data-pick-shift="${escapeHtml(shift.id)}"` : ""}
                          class="px-4 py-2.5 rounded-xl bg-navy-900 dark:bg-blue-600 hover:bg-navy-800 dark:hover:bg-blue-500 text-white text-sm font-semibold transition whitespace-nowrap">
                          Book Seat
                        </button>
                      </td>
                    </tr>
                  `;
                }).join("")}
              </tbody>
            </table>
          </div>

          <!-- Mobile Plan Cards -->
          <div class="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-4 md:hidden">
            ${activePlans.map((plan) => {
              const shift = store.getShiftById(plan.shiftId);
              return `
                <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 surface-card flex flex-col">
                  <div class="flex items-start justify-between gap-2">
                    <div>
                      <h3 class="font-bold text-navy-950 dark:text-white text-base">${escapeHtml(plan.name)}</h3>
                      <p class="text-xs font-mono-num text-slate-500 dark:text-slate-400 mt-0.5">
                        ${formatTime12(shift?.startTime)} – ${formatTime12(shift?.endTime)}
                      </p>
                    </div>
                    ${plan.badge ? `<span class="text-[10px] font-semibold px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200 whitespace-nowrap">${escapeHtml(plan.badge)}</span>` : ""}
                  </div>
                  <div class="mt-4 flex items-baseline gap-1">
                    <span class="font-mono-num text-3xl font-bold text-navy-950 dark:text-white">${formatCurrency(plan.price, s.currency)}</span>
                    <span class="text-xs text-slate-500 dark:text-slate-400">/ ${escapeHtml(plan.durationLabel)}</span>
                  </div>
                  <p class="mt-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed flex-1">${escapeHtml(plan.features || "")}</p>
                  <button type="button" data-pick-plan="${escapeHtml(plan.id)}" data-pick-shift="${escapeHtml(plan.shiftId)}"
                    class="mt-4 w-full py-2.5 rounded-xl bg-navy-900 dark:bg-blue-600 text-white text-sm font-semibold">
                    Select Plan
                  </button>
                </div>
              `;
            }).join("")}
          </div>
        </div>
      </section>

      <!-- 4. FACILITIES SECTION -->
      <section id="facilities" class="py-16 sm:py-20 bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200/70 dark:border-slate-800">
        <div class="max-w-7xl mx-auto px-4 sm:px-6">
          <div class="max-w-2xl">
            <h2 class="font-display text-3xl sm:text-4xl font-bold text-navy-950 dark:text-white tracking-tight">
              Built for Deep Focus
            </h2>
            <p class="mt-2 text-slate-600 dark:text-slate-300">
              Every essential study amenity included so you can stay comfortable across long preparation sessions.
            </p>
          </div>

          <div class="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            ${activeFacilities.map((fac) => `
              <div class="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 surface-card hover:-translate-y-0.5 transition">
                <div class="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 flex items-center justify-center">
                  <i data-lucide="${escapeHtml(fac.icon || "check-circle-2")}" class="w-5 h-5"></i>
                </div>
                <h3 class="mt-4 font-bold text-navy-950 dark:text-white text-base">${escapeHtml(fac.title)}</h3>
                <p class="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">${escapeHtml(fac.description)}</p>
              </div>
            `).join("")}
          </div>
        </div>
      </section>

      <!-- 5. ONLINE REGISTRATION / SEAT BOOKING FORM -->
      <section id="register" class="py-16 sm:py-20 bg-white dark:bg-slate-950 border-b border-slate-200/70 dark:border-slate-800">
        <div class="max-w-7xl mx-auto px-4 sm:px-6">
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            <div class="lg:col-span-5">
              <h2 class="font-display text-3xl sm:text-4xl font-bold text-navy-950 dark:text-white tracking-tight">
                Reserve Your Seat Online
              </h2>
              <p class="mt-3 text-slate-600 dark:text-slate-300 leading-relaxed">
                Submit your details to hold your preferred cubicle and automatically create your Student Portal account. Our desk confirms requests quickly.
              </p>

              <div class="mt-6 space-y-3 text-sm text-slate-700 dark:text-slate-300">
                <div class="flex items-start gap-3">
                  <span class="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">1</span>
                  <span>Pick your shift and an available green seat from the tracker (or select below).</span>
                </div>
                <div class="flex items-start gap-3">
                  <span class="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">2</span>
                  <span>Complete the short form and set a password for your Member Portal login.</span>
                </div>
                <div class="flex items-start gap-3">
                  <span class="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">3</span>
                  <span>Pay at the library desk or via UPI upon approval to get your digital ID card & receipt.</span>
                </div>
              </div>

              <!-- Live Fee Summary Card -->
              ${selectedPlanObj ? `
                <div class="mt-8 rounded-2xl bg-navy-950 text-white p-6">
                  <p class="text-xs uppercase tracking-wider text-blue-200 font-semibold">Selected Booking Summary</p>
                  <div class="mt-3 flex items-baseline justify-between gap-3">
                    <span class="text-lg font-bold">${escapeHtml(selectedPlanObj.name)}</span>
                    <span class="font-mono-num text-2xl font-bold text-amber-300">${formatCurrency(selectedPlanObj.price, s.currency)}</span>
                  </div>
                  <div class="mt-3 pt-3 border-t border-white/15 grid grid-cols-2 gap-2 text-xs text-slate-300">
                    <div>Shift Hours: <strong class="text-white block mt-0.5">${formatTime12(activeShift?.startTime)} – ${formatTime12(activeShift?.endTime)}</strong></div>
                    <div>Preferred Seat: <strong class="text-white block mt-0.5 font-mono-num">${publicState.selectedSeat ? `Seat #${publicState.selectedSeat}` : "Any available"}</strong></div>
                  </div>
                </div>
              ` : ""}
            </div>

            <div class="lg:col-span-7">
              <form id="booking-form" class="rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-8 surface-card space-y-5">
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label for="reg-name" class="block text-sm font-semibold text-slate-800 dark:text-slate-100 mb-1.5">Full Name *</label>
                    <input id="reg-name" name="name" type="text" required placeholder="e.g., Rahul Kumar"
                      class="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500" />
                  </div>
                  <div>
                    <label for="reg-phone" class="block text-sm font-semibold text-slate-800 dark:text-slate-100 mb-1.5">Phone / WhatsApp *</label>
                    <input id="reg-phone" name="phone" type="tel" required placeholder="10-digit mobile number"
                      class="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500" />
                  </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label for="reg-email" class="block text-sm font-semibold text-slate-800 dark:text-slate-100 mb-1.5">Email Address *</label>
                    <input id="reg-email" name="email" type="email" required placeholder="you@example.com"
                      class="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500" />
                  </div>
                  <div>
                    <label for="reg-password" class="block text-sm font-semibold text-slate-800 dark:text-slate-100 mb-1.5">Create Password *</label>
                    <input id="reg-password" name="password" type="password" required minlength="6" placeholder="Min. 6 characters (for login)"
                      class="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500" />
                  </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label for="reg-shift" class="block text-sm font-semibold text-slate-800 dark:text-slate-100 mb-1.5">Shift *</label>
                    <select id="reg-shift" name="shiftId" required
                      class="w-full px-3.5 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500">
                      ${data.shifts.map((shift) => `
                        <option value="${escapeHtml(shift.id)}" ${shift.id === publicState.activeShiftId ? "selected" : ""}>
                          ${escapeHtml(shift.name)} (${formatTime12(shift.startTime)}–${formatTime12(shift.endTime)})
                        </option>
                      `).join("")}
                    </select>
                  </div>

                  <div>
                    <label for="reg-plan" class="block text-sm font-semibold text-slate-800 dark:text-slate-100 mb-1.5">Plan Duration *</label>
                    <select id="reg-plan" name="planId" required
                      class="w-full px-3.5 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500">
                      ${(shiftPlans.length ? shiftPlans : activePlans).map((plan) => `
                        <option value="${escapeHtml(plan.id)}" ${plan.id === publicState.selectedPlanId ? "selected" : ""}>
                          ${escapeHtml(plan.durationLabel)} — ${formatCurrency(plan.price, s.currency)}
                        </option>
                      `).join("")}
                    </select>
                  </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label for="reg-seat" class="block text-sm font-semibold text-slate-800 dark:text-slate-100 mb-1.5">Preferred Seat</label>
                    <select id="reg-seat" name="preferredSeat"
                      class="w-full px-3.5 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm font-mono-num text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500">
                      <option value="">Any available seat</option>
                      ${availableSeatsForForm.map((seat) => `
                        <option value="${seat.seatNumber}" ${publicState.selectedSeat === seat.seatNumber ? "selected" : ""}>
                          Seat #${String(seat.seatNumber).padStart(2, "0")} (Free)
                        </option>
                      `).join("")}
                    </select>
                  </div>

                  <div>
                    <label for="reg-notes" class="block text-sm font-semibold text-slate-800 dark:text-slate-100 mb-1.5">Exam / Special Request (Optional)</label>
                    <input id="reg-notes" name="notes" type="text" placeholder="e.g., Preparing for UPSC / Need locker"
                      class="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500" />
                  </div>
                </div>

                <div id="booking-feedback" class="hidden"></div>

                <button type="submit" id="btn-submit-booking"
                  class="w-full py-3.5 px-6 rounded-xl bg-navy-900 dark:bg-blue-600 hover:bg-navy-800 dark:hover:bg-blue-500 text-white font-bold text-base shadow-md transition flex items-center justify-center gap-2">
                  <i data-lucide="send" class="w-4 h-4"></i>
                  Submit Booking Request
                </button>
                <p class="text-[11px] text-center text-slate-500 dark:text-slate-400">
                  Already a member?
                  <button type="button" data-nav="student" class="text-blue-700 dark:text-blue-400 font-semibold hover:underline">Log in to Student Portal</button>
                </p>
              </form>
            </div>
          </div>
        </div>
      </section>

      <!-- 6. GALLERY -->
      <section id="gallery" class="py-16 sm:py-20 bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200/70 dark:border-slate-800">
        <div class="max-w-7xl mx-auto px-4 sm:px-6">
          <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div class="max-w-2xl">
              <h2 class="font-display text-3xl sm:text-4xl font-bold text-navy-950 dark:text-white tracking-tight">
                Inside ${escapeHtml(s.libraryName)}
              </h2>
              <p class="mt-2 text-slate-600 dark:text-slate-300">
                Take a look at our clean study desks, locker corridor, and quiet reading hall.
              </p>
            </div>
            <span class="text-xs text-slate-500 dark:text-slate-400 font-medium">${data.gallery.length} photos • Tap any photo to enlarge</span>
          </div>

          <div class="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            ${data.gallery.map((item) => `
              <figure class="group rounded-2xl overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 surface-card cursor-pointer"
                data-lightbox-img="${escapeHtml(sanitizeUrl(item.imageUrl, DEFAULT_IMAGES.hero))}"
                data-lightbox-title="${escapeHtml(item.title)}"
                data-lightbox-caption="${escapeHtml(item.caption || "")}">
                <div class="relative aspect-[4/3] overflow-hidden bg-slate-200 dark:bg-slate-800">
                  <img src="${escapeHtml(sanitizeUrl(item.imageUrl, DEFAULT_IMAGES.hero))}" alt="${escapeHtml(item.title)}" decoding="async"
                    class="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
                  ${item.category ? `
                    <span class="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-navy-950/75 text-white text-[11px] font-semibold backdrop-blur-xs">
                      ${escapeHtml(item.category)}
                    </span>
                  ` : ""}
                </div>
                <figcaption class="p-4">
                  <h3 class="font-bold text-sm text-navy-950 dark:text-white">${escapeHtml(item.title)}</h3>
                  <p class="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2">${escapeHtml(item.caption || "")}</p>
                </figcaption>
              </figure>
            `).join("")}
          </div>
        </div>
      </section>

      <!-- 7. STUDENT REVIEWS -->
      <section id="reviews" class="py-16 sm:py-20 bg-white dark:bg-slate-950 border-b border-slate-200/70 dark:border-slate-800">
        <div class="max-w-7xl mx-auto px-4 sm:px-6">
          <div class="max-w-2xl">
            <h2 class="font-display text-3xl sm:text-4xl font-bold text-navy-950 dark:text-white tracking-tight">
              Loved by Focused Aspirants
            </h2>
            <p class="mt-2 text-slate-600 dark:text-slate-300">
              Hear from students preparing for UPSC, SSC, NEET, JEE, and professional exams inside our reading room.
            </p>
          </div>

          <div class="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            ${data.reviews.map((rev) => {
              const avatarSrc = sanitizeUrl(rev.avatarUrl, "");
              const stars = Array.from({ length: 5 }, (_, i) => i < Number(rev.rating || 5));
              return `
                <article class="rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col surface-card">
                  <div class="flex items-center gap-0.5 text-amber-500" aria-label="${rev.rating} out of 5 stars">
                    ${stars.map((filled) => `
                      <i data-lucide="star" class="w-4 h-4 ${filled ? "fill-amber-400 text-amber-400" : "text-slate-300 dark:text-slate-600"}"></i>
                    `).join("")}
                  </div>
                  <p class="mt-3 text-sm text-slate-700 dark:text-slate-200 leading-relaxed flex-1">“${escapeHtml(rev.text)}”</p>
                  <div class="mt-5 pt-4 border-t border-slate-200/70 dark:border-slate-800 flex items-center gap-3">
                    ${avatarSrc
                      ? `<img src="${escapeHtml(avatarSrc)}" alt="${escapeHtml(rev.name)}" class="w-10 h-10 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0" />`
                      : `<div class="w-10 h-10 rounded-full bg-navy-900 dark:bg-blue-700 text-white text-xs font-bold flex items-center justify-center shrink-0">${escapeHtml(getInitials(rev.name))}</div>`
                    }
                    <div class="min-w-0">
                      <p class="font-bold text-sm text-navy-950 dark:text-white truncate">${escapeHtml(rev.name)}</p>
                      <p class="text-[11px] text-slate-500 dark:text-slate-400 truncate">${escapeHtml(rev.examGoal || "")}${rev.seatLabel ? ` • ${escapeHtml(rev.seatLabel)}` : ""}</p>
                    </div>
                  </div>
                </article>
              `;
            }).join("")}
          </div>
        </div>
      </section>

      <!-- 8. LOCATION, TIMINGS & CONTACT -->
      <section id="contact" class="py-16 sm:py-20 bg-slate-50 dark:bg-slate-900/50">
        <div class="max-w-7xl mx-auto px-4 sm:px-6">
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div class="lg:col-span-5 flex flex-col justify-between gap-6">
              <div>
                <h2 class="font-display text-3xl sm:text-4xl font-bold text-navy-950 dark:text-white tracking-tight">
                  Visit ${escapeHtml(s.libraryName)}
                </h2>
                <p class="mt-2 text-slate-600 dark:text-slate-300">
                  Walk in for a quick tour of the reading hall or reach out via WhatsApp and phone.
                </p>

                <div class="mt-6 space-y-4">
                  <div class="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex items-start gap-3.5 surface-card">
                    <div class="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 flex items-center justify-center shrink-0">
                      <i data-lucide="map-pin" class="w-5 h-5"></i>
                    </div>
                    <div>
                      <p class="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Address</p>
                      <p class="text-sm font-semibold text-navy-950 dark:text-white mt-0.5">${escapeHtml(s.address)}</p>
                      <p class="text-sm text-slate-600 dark:text-slate-300">${escapeHtml(s.city || "")}</p>
                      ${s.landmark ? `<p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">${escapeHtml(s.landmark)}</p>` : ""}
                    </div>
                  </div>

                  <div class="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex items-start gap-3.5 surface-card">
                    <div class="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 flex items-center justify-center shrink-0">
                      <i data-lucide="clock" class="w-5 h-5"></i>
                    </div>
                    <div>
                      <p class="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Opening Hours</p>
                      <p class="text-sm font-semibold font-mono-num text-navy-950 dark:text-white mt-0.5">${formatTime12(s.openingTime)} – ${formatTime12(s.closingTime)}</p>
                      <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">${escapeHtml(s.daysOpen || "Open All Days")}</p>
                    </div>
                  </div>

                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <a href="${escapeHtml(telHref)}" class="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 hover:border-blue-400 transition surface-card flex items-center gap-3">
                      <div class="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                        <i data-lucide="phone-call" class="w-5 h-5"></i>
                      </div>
                      <div class="min-w-0">
                        <p class="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400">Call Us</p>
                        <p class="text-sm font-bold font-mono-num text-navy-950 dark:text-white truncate">${escapeHtml(s.phone)}</p>
                      </div>
                    </a>

                    <a href="${escapeHtml(waHref)}" target="_blank" rel="noopener noreferrer"
                      class="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 hover:border-emerald-500 transition surface-card flex items-center gap-3">
                      <div class="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                        <i data-lucide="message-circle" class="w-5 h-5"></i>
                      </div>
                      <div class="min-w-0">
                        <p class="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400">WhatsApp</p>
                        <p class="text-sm font-bold text-navy-950 dark:text-white truncate">Chat Now</p>
                      </div>
                    </a>
                  </div>

                  <a href="mailto:${escapeHtml(s.email)}" class="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 hover:border-blue-400 transition surface-card flex items-center gap-3">
                    <div class="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 flex items-center justify-center shrink-0">
                      <i data-lucide="mail" class="w-5 h-5"></i>
                    </div>
                    <div class="min-w-0">
                      <p class="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400">Email</p>
                      <p class="text-sm font-semibold text-navy-950 dark:text-white truncate">${escapeHtml(s.email)}</p>
                    </div>
                  </a>
                </div>
              </div>
            </div>

            <!-- Interactive Google Map Embed -->
            <div class="lg:col-span-7 min-h-[340px] sm:min-h-[420px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-200 dark:bg-slate-800 surface-card">
              ${mapsUrl ? `
                <iframe
                  title="${escapeHtml(s.libraryName)} location map"
                  src="${escapeHtml(mapsUrl)}"
                  class="w-full h-full min-h-[340px] sm:min-h-[420px] border-0"
                  loading="lazy"
                  referrerpolicy="no-referrer-when-downgrade"
                  allowfullscreen></iframe>
              ` : `
                <div class="w-full h-full flex flex-col items-center justify-center p-8 text-center text-slate-500 dark:text-slate-400">
                  <i data-lucide="map" class="w-10 h-10 mb-2"></i>
                  <p class="font-semibold">Google Maps URL not configured yet.</p>
                  <p class="text-xs mt-1">Add a Google Maps embed URL in Admin → Site Settings.</p>
                </div>
              `}
            </div>
          </div>
        </div>
      </section>
    </main>

    <!-- Footer -->
    <footer class="bg-navy-950 text-slate-300 border-t border-navy-800">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 pt-12 pb-24 sm:pb-12">
        <div class="flex flex-col md:flex-row justify-between gap-8">
          <div class="max-w-sm">
            <div class="flex items-center gap-2.5">
              ${renderBrandMark(s, "w-9 h-9")}
              <span class="font-display font-bold text-xl text-white">${escapeHtml(s.libraryName)}</span>
            </div>
            <p class="mt-3 text-sm text-slate-400 leading-relaxed">${escapeHtml(s.footerNote || s.tagline)}</p>
            <div class="mt-4 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium ${store.mode === "firebase" ? "bg-emerald-950 text-emerald-300 border border-emerald-700/50" : "bg-blue-950 text-blue-200 border border-blue-700/50"}">
              <span class="w-1.5 h-1.5 rounded-full ${store.mode === "firebase" ? "bg-emerald-400" : "bg-blue-400"}"></span>
              ${store.mode === "firebase" ? "Live Firebase Sync Connected" : "LocalStorage Demo Mode Active"}
            </div>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-3 gap-8 text-sm">
            <div>
              <h3 class="font-semibold text-white mb-3">Quick Links</h3>
              <ul class="space-y-2 text-slate-400">
                <li><a href="#seats" class="hover:text-white transition">Live Seats</a></li>
                <li><a href="#plans" class="hover:text-white transition">Membership Plans</a></li>
                <li><a href="#facilities" class="hover:text-white transition">Facilities</a></li>
                <li><a href="#gallery" class="hover:text-white transition">Gallery</a></li>
              </ul>
            </div>
            <div>
              <h3 class="font-semibold text-white mb-3">Portals</h3>
              <ul class="space-y-2 text-slate-400">
                <li><button type="button" data-nav="student" class="hover:text-white transition">Student Portal</button></li>
                <li><button type="button" data-nav="admin" class="hover:text-white transition">Admin Dashboard</button></li>
                <li><a href="#register" class="hover:text-white transition">Online Registration</a></li>
              </ul>
            </div>
            <div class="col-span-2 sm:col-span-1">
              <h3 class="font-semibold text-white mb-3">Hours</h3>
              <p class="text-slate-400 font-mono-num">${formatTime12(s.openingTime)} – ${formatTime12(s.closingTime)}</p>
              <p class="text-slate-400 text-xs mt-1">${escapeHtml(s.daysOpen || "")}</p>
              <p class="text-slate-400 text-xs mt-2 font-mono-num">${escapeHtml(s.phone)}</p>
            </div>
          </div>
        </div>

        <div class="mt-10 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <p>© ${new Date().getFullYear()} ${escapeHtml(s.libraryName)}. All rights reserved.</p>
          <p>${escapeHtml(s.city || "")}</p>
        </div>
      </div>
    </footer>

    <!-- Floating Action Buttons (Bottom-Right) -->
    <div class="fixed bottom-4 right-3 sm:bottom-5 sm:right-6 z-40 flex flex-col gap-2.5 sm:gap-3">
      <a href="${escapeHtml(telHref)}" aria-label="Call ${escapeHtml(s.libraryName)}" title="Call ${escapeHtml(s.phone)}"
        class="w-11 h-11 sm:w-14 sm:h-14 rounded-full bg-navy-900 dark:bg-blue-600 hover:bg-navy-800 dark:hover:bg-blue-500 text-white shadow-xl flex items-center justify-center transition hover:scale-105">
        <i data-lucide="phone-call" class="w-5 h-5 sm:w-6 sm:h-6"></i>
      </a>
      <a href="${escapeHtml(waHref)}" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp ${escapeHtml(s.libraryName)}" title="Chat on WhatsApp"
        class="w-11 h-11 sm:w-14 sm:h-14 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white shadow-xl flex items-center justify-center transition hover:scale-105">
        <i data-lucide="message-circle" class="w-5 h-5 sm:w-7 sm:h-7"></i>
      </a>
    </div>
  `;

  refreshIcons();
  attachPublicEvents(container, { onNavigate, onToggleTheme });
}

function attachPublicEvents(container, { onNavigate, onToggleTheme }) {
  // Theme toggle
  container.querySelector("#btn-theme-toggle")?.addEventListener("click", onToggleTheme);

  // Mobile menu
  container.querySelector("#btn-mobile-menu")?.addEventListener("click", () => {
    publicState.mobileMenuOpen = !publicState.mobileMenuOpen;
    const drawer = container.querySelector("#mobile-drawer");
    drawer?.classList.toggle("hidden", !publicState.mobileMenuOpen);
    const btn = container.querySelector("#btn-mobile-menu");
    if (btn) {
      btn.setAttribute("aria-expanded", String(publicState.mobileMenuOpen));
      btn.innerHTML = `<i data-lucide="${publicState.mobileMenuOpen ? "x" : "menu"}" class="w-5 h-5"></i>`;
      refreshIcons();
    }
  });

  container.querySelectorAll(".mobile-nav-item").forEach((a) => {
    a.addEventListener("click", () => {
      publicState.mobileMenuOpen = false;
      container.querySelector("#mobile-drawer")?.classList.add("hidden");
    });
  });

  // Portal Navigation
  container.querySelectorAll("[data-nav]").forEach((btn) => {
    btn.addEventListener("click", () => {
      publicState.mobileMenuOpen = false;
      onNavigate(btn.dataset.nav);
    });
  });

  // Shift Tabs
  container.querySelectorAll("[data-shift-tab]").forEach((tab) => {
    tab.addEventListener("click", () => {
      publicState.activeShiftId = tab.dataset.shiftTab;
      publicState.selectedSeat = null;
      const plansForShift = store.data.plans.filter((p) => p.active && p.shiftId === publicState.activeShiftId);
      publicState.selectedPlanId = plansForShift[0]?.id || publicState.selectedPlanId;
      renderPublicSite(container, { onNavigate, isDark: document.documentElement.classList.contains("dark"), onToggleTheme });
    });
  });

  // Seat Search jump
  const seatSearch = container.querySelector("#seat-search-input");
  seatSearch?.addEventListener("input", () => {
    publicState.seatSearchQuery = seatSearch.value.trim();
    const grid = container.querySelector("#public-seat-grid");
    grid?.querySelectorAll("[data-seat-num]").forEach((el) => {
      const match = publicState.seatSearchQuery && el.dataset.seatNum === publicState.seatSearchQuery;
      el.classList.toggle("ring-4", Boolean(match));
      el.classList.toggle("ring-amber-400", Boolean(match));
    });
  });

  // Seat Clicks
  container.querySelectorAll("#public-seat-grid [data-seat-num]").forEach((seatBtn) => {
    seatBtn.addEventListener("click", () => {
      const seatNum = Number(seatBtn.dataset.seatNum);
      const occupied = seatBtn.dataset.occupied === "true";
      if (occupied) {
        const shift = store.getShiftById(publicState.activeShiftId);
        showToast(`Seat #${seatNum} is occupied in ${shift?.name || "this shift"}. Try another green seat or shift.`, "warning");
        return;
      }
      publicState.selectedSeat = publicState.selectedSeat === seatNum ? null : seatNum;
      renderPublicSite(container, { onNavigate, isDark: document.documentElement.classList.contains("dark"), onToggleTheme });
      if (publicState.selectedSeat) {
        showToast(`Seat #${seatNum} pre-filled in the booking form!`, "success");
      }
    });
  });

  container.querySelector("#btn-clear-seat")?.addEventListener("click", () => {
    publicState.selectedSeat = null;
    renderPublicSite(container, { onNavigate, isDark: document.documentElement.classList.contains("dark"), onToggleTheme });
  });

  // Pick plan button
  container.querySelectorAll("[data-pick-plan]").forEach((btn) => {
    btn.addEventListener("click", () => {
      publicState.selectedPlanId = btn.dataset.pickPlan;
      if (btn.dataset.pickShift) {
        publicState.activeShiftId = btn.dataset.pickShift;
      }
      renderPublicSite(container, { onNavigate, isDark: document.documentElement.classList.contains("dark"), onToggleTheme });
      const reg = document.getElementById("register");
      reg?.scrollIntoView({ behavior: "smooth" });
      showToast("Plan selected! Fill in your details to reserve.", "info");
    });
  });

  // Form select sync
  const regShift = container.querySelector("#reg-shift");
  regShift?.addEventListener("change", () => {
    publicState.activeShiftId = regShift.value;
    publicState.selectedSeat = null;
    const plansForShift = store.data.plans.filter((p) => p.active && p.shiftId === publicState.activeShiftId);
    publicState.selectedPlanId = plansForShift[0]?.id || publicState.selectedPlanId;
    renderPublicSite(container, { onNavigate, isDark: document.documentElement.classList.contains("dark"), onToggleTheme });
  });

  const regPlan = container.querySelector("#reg-plan");
  regPlan?.addEventListener("change", () => {
    publicState.selectedPlanId = regPlan.value;
    renderPublicSite(container, { onNavigate, isDark: document.documentElement.classList.contains("dark"), onToggleTheme });
  });

  const regSeat = container.querySelector("#reg-seat");
  regSeat?.addEventListener("change", () => {
    publicState.selectedSeat = regSeat.value ? Number(regSeat.value) : null;
  });

  // Booking Form Submit
  const bookingForm = container.querySelector("#booking-form");
  bookingForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(bookingForm);
    const name = String(fd.get("name") || "").trim();
    const phone = String(fd.get("phone") || "").trim();
    const email = String(fd.get("email") || "").trim();
    const password = String(fd.get("password") || "");
    const shiftId = String(fd.get("shiftId") || publicState.activeShiftId);
    const planId = String(fd.get("planId") || publicState.selectedPlanId);
    const preferredSeat = fd.get("preferredSeat") ? Number(fd.get("preferredSeat")) : null;
    const notes = String(fd.get("notes") || "").trim();

    if (name.length < 2) return showToast("Please enter your full name.", "error");
    if (normalizePhone(phone).length < 10) return showToast("Please enter a valid 10-digit mobile number.", "error");
    if (!isValidEmail(email)) return showToast("Please enter a valid email address.", "error");
    if (password.length < 6) return showToast("Password must be at least 6 characters.", "error");

    const submitBtn = bookingForm.querySelector("#btn-submit-booking");
    submitBtn.disabled = true;
    submitBtn.innerHTML = `<span class="inline-block w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span> Submitting...`;

    try {
      const booking = await store.submitBookingRequest({
        name,
        phone,
        email,
        password,
        shiftId,
        planId,
        preferredSeat,
        notes
      });
      publicState.selectedSeat = null;
      showToast(`Seat request ${booking.id} submitted successfully!`, "success");

      const shift = store.getShiftById(shiftId);
      const s = store.data.settings;
      const waMsg = `Hello ${s.libraryName}, I just submitted seat booking request ${booking.id} for ${shift?.name || ""} (${booking.planName})${preferredSeat ? `, Seat #${preferredSeat}` : ""}. Name: ${name}, Phone: ${phone}.`;

      const modal = document.createElement("div");
      modal.className = "fixed inset-0 z-[120] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4";
      modal.innerHTML = `
        <div role="dialog" aria-modal="true" aria-label="Booking Request Received" class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl max-w-md w-full p-6 sm:p-7 shadow-2xl animate-scale-in text-center">
          <div class="w-14 h-14 mx-auto rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
            <i data-lucide="check-circle-2" class="w-8 h-8"></i>
          </div>
          <h3 class="mt-4 font-display text-2xl font-bold text-navy-950 dark:text-white">Booking Request Received</h3>
          <p class="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Thank you, <strong>${escapeHtml(name)}</strong>! Your request is now queued in the Admin Dashboard for quick seat confirmation.
          </p>
          <div class="mt-5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-4 text-left text-xs space-y-2">
            <div class="flex justify-between"><span class="text-slate-500 dark:text-slate-400">Reference ID</span><span class="font-mono-num font-bold text-navy-950 dark:text-white">${escapeHtml(booking.id)}</span></div>
            <div class="flex justify-between"><span class="text-slate-500 dark:text-slate-400">Shift & Plan</span><span class="font-semibold text-navy-950 dark:text-white">${escapeHtml(booking.planName)}</span></div>
            <div class="flex justify-between"><span class="text-slate-500 dark:text-slate-400">Preferred Seat</span><span class="font-mono-num font-semibold text-navy-950 dark:text-white">${preferredSeat ? `Seat #${preferredSeat}` : "Any available"}</span></div>
            <div class="flex justify-between"><span class="text-slate-500 dark:text-slate-400">Fee Payable</span><span class="font-mono-num font-bold text-emerald-700 dark:text-emerald-400">${formatCurrency(booking.feeAmount, s.currency)}</span></div>
          </div>
          <div class="mt-6 flex flex-col gap-2.5">
            <a href="${escapeHtml(toWhatsAppUrl(s.whatsapp || s.phone, waMsg))}" target="_blank" rel="noopener noreferrer"
              class="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold flex items-center justify-center gap-2 transition">
              <i data-lucide="message-circle" class="w-4 h-4"></i> Confirm Faster on WhatsApp
            </a>
            <button type="button" data-close class="w-full py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800">
              Done
            </button>
          </div>
        </div>
      `;
      modal.querySelector("[data-close]")?.addEventListener("click", () => modal.remove());
      modal.addEventListener("click", (ev) => {
        if (ev.target === modal) modal.remove();
      });
      document.body.appendChild(modal);
      refreshIcons();
      bookingForm.reset();
      renderPublicSite(container, { onNavigate, isDark: document.documentElement.classList.contains("dark"), onToggleTheme });
    } catch (err) {
      showToast(err.message || "Could not submit booking request.", "error");
      submitBtn.disabled = false;
      submitBtn.innerHTML = `<i data-lucide="send" class="w-4 h-4"></i> Submit Booking Request`;
      refreshIcons();
    }
  });

  // Gallery Lightbox
  container.querySelectorAll("[data-lightbox-img]").forEach((card) => {
    card.addEventListener("click", () => {
      const img = card.dataset.lightboxImg;
      const title = card.dataset.lightboxTitle || "";
      const caption = card.dataset.lightboxCaption || "";
      const lb = document.createElement("div");
      lb.className = "fixed inset-0 z-[130] bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-4";
      lb.innerHTML = `
        <div class="relative max-w-4xl w-full animate-scale-in">
          <button type="button" data-close aria-label="Close lightbox"
            class="absolute -top-11 right-0 w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center">
            <i data-lucide="x" class="w-5 h-5"></i>
          </button>
          <img src="${escapeHtml(img)}" alt="${escapeHtml(title)}" class="w-full max-h-[75vh] object-contain rounded-2xl shadow-2xl bg-slate-900" />
          <div class="mt-3 text-center text-white">
            <h4 class="font-display text-lg font-semibold">${escapeHtml(title)}</h4>
            <p class="text-sm text-slate-300 mt-0.5">${escapeHtml(caption)}</p>
          </div>
        </div>
      `;
      lb.querySelector("[data-close]")?.addEventListener("click", () => lb.remove());
      lb.addEventListener("click", (ev) => {
        if (ev.target === lb) lb.remove();
      });
      document.body.appendChild(lb);
      refreshIcons();
    });
  });
}
