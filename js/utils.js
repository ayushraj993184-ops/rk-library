/**
 * RK Library — Utility Helpers
 * Safe escaping, currency/date formatting, image compression, shift overlap math,
 * toast notifications, WhatsApp deep links, and SVG barcode generation.
 */

export function escapeHtml(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function sanitizeUrl(url, fallback = "") {
  if (!url) return fallback;
  const trimmed = String(url).trim();
  if (
    trimmed.startsWith("assets/") ||
    trimmed.startsWith("./assets/") ||
    trimmed.startsWith("data:image/") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://")
  ) {
    return trimmed;
  }
  return fallback;
}

export function sanitizeEmbedUrl(url) {
  if (!url) return "";
  const trimmed = String(url).trim();
  if (trimmed.startsWith("https://www.google.com/maps") || trimmed.startsWith("https://maps.google.com")) {
    return trimmed;
  }
  // Allow extracting src if admin accidentally pasted full <iframe> HTML snippet
  const match = trimmed.match(/src=["'](https:\/\/[^"']+)["']/i);
  if (match && (match[1].includes("google.com/maps") || match[1].includes("maps.google.com"))) {
    return match[1];
  }
  if (trimmed.startsWith("https://")) {
    return trimmed;
  }
  return "";
}

export function uid(prefix = "id") {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function formatCurrency(amount, currency = "₹") {
  const num = Number(amount) || 0;
  return `${currency}${num.toLocaleString("en-IN")}`;
}

export function formatDate(isoStr) {
  if (!isoStr) return "—";
  const d = new Date(isoStr.length === 10 ? `${isoStr}T00:00:00` : isoStr);
  if (Number.isNaN(d.getTime())) return isoStr;
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
}

export function formatTime12(time24) {
  if (!time24) return "";
  if (/[APap][Mm]/.test(time24)) return time24;
  const [hStr, mStr] = String(time24).split(":");
  let h = parseInt(hStr, 10);
  const m = parseInt(mStr || "0", 10);
  if (Number.isNaN(h)) return time24;
  const suffix = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function parseTimeToMinutes(timeStr) {
  if (!timeStr) return 0;
  const clean = String(timeStr).trim();
  const ampm = clean.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (ampm) {
    let h = parseInt(ampm[1], 10);
    const m = parseInt(ampm[2], 10);
    const isPM = ampm[3].toUpperCase() === "PM";
    if (isPM && h < 12) h += 12;
    if (!isPM && h === 12) h = 0;
    return h * 60 + m;
  }
  const parts = clean.split(":");
  const h = parseInt(parts[0], 10) || 0;
  const m = parseInt(parts[1], 10) || 0;
  return h * 60 + m;
}

/**
 * Determines whether two shifts share overlapping reading hours.
 * A Full Day seat blocks Morning and Evening seats; non-overlapping Morning and
 * Evening seats can be shared by two different students cleanly.
 */
export function shiftsOverlap(shiftA, shiftB) {
  if (!shiftA || !shiftB) return false;
  if (shiftA.id === shiftB.id) return true;
  if (shiftA.isFullDay || shiftB.isFullDay) return true;

  const aStart = parseTimeToMinutes(shiftA.startTime);
  const aEnd = parseTimeToMinutes(shiftA.endTime);
  const bStart = parseTimeToMinutes(shiftB.startTime);
  const bEnd = parseTimeToMinutes(shiftB.endTime);

  // If shift wraps midnight, split or fallback conservatively
  if (aEnd <= aStart || bEnd <= bStart) return true;

  return aStart < bEnd && bStart < aEnd;
}

export function todayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function addMonthsISO(isoDate, months = 1) {
  const base = isoDate ? new Date(`${isoDate.slice(0, 10)}T00:00:00`) : new Date();
  if (Number.isNaN(base.getTime())) return todayISO();
  const d = new Date(base);
  const targetDay = d.getDate();
  d.setMonth(d.getMonth() + Number(months || 1));
  if (d.getDate() < targetDay) {
    d.setDate(0);
  }
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function daysUntil(isoDate) {
  if (!isoDate) return 0;
  const target = new Date(`${isoDate.slice(0, 10)}T00:00:00`);
  const now = new Date(`${todayISO()}T00:00:00`);
  return Math.round((target - now) / (1000 * 60 * 60 * 24));
}

export function getInitials(name) {
  const parts = String(name || "RK").trim().split(/\s+/);
  return (parts[0]?.[0] || "R").toUpperCase() + (parts[1]?.[0] || parts[0]?.[1] || "K").toUpperCase();
}

export function normalizePhone(phone) {
  return String(phone || "").replace(/[^\d+]/g, "");
}

export function toWhatsAppNumber(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function toWhatsAppUrl(phone, message = "") {
  const num = toWhatsAppNumber(phone);
  const text = encodeURIComponent(message);
  return `https://wa.me/${num}${text ? `?text=${text}` : ""}`;
}

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());
}

/**
 * Lightweight SHA-256 hash using Web Crypto with deterministic fallback
 * for non-secure contexts (demo mode only; Firebase mode uses Firebase Auth).
 */
export async function hashPassword(password) {
  const input = `rk_lib_salt::${String(password || "")}`;
  try {
    if (globalThis.crypto?.subtle) {
      const data = new TextEncoder().encode(input);
      const buf = await globalThis.crypto.subtle.digest("SHA-256", data);
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    }
  } catch {
    // Fallback below
  }
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fnv_${(hash >>> 0).toString(16)}`;
}

/**
 * Compresses an uploaded image File into a crisp, fast Data URL for LocalStorage
 * fallback or preview before upload. Handles mobile camera photos effortlessly.
 */
export function compressImageFile(file, options = {}) {
  const {
    maxWidth = 1200,
    maxHeight = 900,
    quality = 0.76,
    mimeType = "image/jpeg"
  } = options;

  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith("image/")) {
      reject(new Error("Please choose a valid image file (JPG, PNG, or WebP)."));
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      reject(new Error("Image is too large (max 15 MB source file)."));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read the selected image."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Could not decode the selected image."));
      img.onload = () => {
        let { width, height } = img;
        const scale = Math.min(1, maxWidth / width, maxHeight / height);
        width = Math.max(1, Math.round(width * scale));
        height = Math.max(1, Math.round(height * scale));

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");

        // Keep PNG transparency for logos when requested
        if (mimeType === "image/jpeg") {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, width, height);
        }
        ctx.drawImage(img, 0, 0, width, height);

        try {
          const outMime = file.type === "image/png" && options.preserveAlpha ? "image/png" : mimeType;
          const dataUrl = canvas.toDataURL(outMime, quality);
          resolve({
            dataUrl,
            width,
            height,
            bytes: Math.round((dataUrl.length * 3) / 4)
          });
        } catch (err) {
          reject(err);
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export function formatBytes(bytes) {
  const b = Number(bytes) || 0;
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(2)} MB`;
}

export function generateBarcodeSvg(code) {
  const text = String(code || "RK-0001");
  const bars = [];
  let x = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    for (let bit = 0; bit < 5; bit++) {
      const w = ((c >> bit) & 1) ? 2.6 : 1.3;
      const gap = 1.4;
      if ((i + bit) % 2 === 0 || ((c >> bit) & 1)) {
        bars.push(`<rect x="${x.toFixed(1)}" y="0" width="${w}" height="34" fill="currentColor" />`);
      }
      x += w + gap;
    }
  }
  return `<svg viewBox="0 0 ${Math.max(120, Math.ceil(x))} 34" class="h-8 w-auto" role="img" aria-label="ID Barcode">${bars.join("")}</svg>`;
}

export function downloadFile(filename, content, mimeType = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportMembersCsv(members, shifts) {
  const shiftMap = Object.fromEntries((shifts || []).map((s) => [s.id, s.name]));
  const headers = [
    "Member Code",
    "Full Name",
    "Phone",
    "Email",
    "Seat No",
    "Shift",
    "Plan",
    "Fee Amount",
    "Joining Date",
    "Next Due Date",
    "Fee Status",
    "Active"
  ];
  const rows = members.map((m) => [
    m.memberCode,
    m.name,
    m.phone,
    m.email,
    m.seatNumber || "",
    shiftMap[m.shiftId] || m.shiftId,
    m.planName,
    m.feeAmount,
    m.joiningDate,
    m.nextDueDate,
    m.feeStatus,
    m.active ? "Yes" : "No"
  ]);
  const csv = [headers, ...rows]
    .map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","))
    .join("\n");
  downloadFile(`rk-library-members-${todayISO()}.csv`, csv, "text/csv;charset=utf-8");
}

/* ---------------- Toast Notifications ---------------- */

export function showToast(message, type = "info", duration = 3600) {
  let container = document.getElementById("toast-container");
  if (!container) {
    container = document.createElement("div");
    container.id = "toast-container";
    container.className = "fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-[120] flex flex-col gap-2.5 w-[min(92vw,420px)] pointer-events-none";
    document.body.appendChild(container);
  }

  const palette = {
    success: "bg-emerald-700 text-white border-emerald-500/40",
    error: "bg-rose-700 text-white border-rose-500/40",
    warning: "bg-amber-600 text-white border-amber-400/40",
    info: "bg-navy-900 dark:bg-slate-800 text-white border-navy-700 dark:border-slate-600"
  };

  const iconName = {
    success: "check-circle-2",
    error: "alert-circle",
    warning: "alert-triangle",
    info: "info"
  }[type] || "info";

  const toast = document.createElement("div");
  toast.className = `toast-item pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl border shadow-xl text-sm font-medium ${palette[type] || palette.info}`;
  toast.setAttribute("role", "status");
  toast.innerHTML = `
    <i data-lucide="${iconName}" class="w-4 h-4 shrink-0"></i>
    <span class="flex-1 leading-snug">${escapeHtml(message)}</span>
    <button type="button" class="opacity-75 hover:opacity-100 p-0.5 rounded" aria-label="Dismiss">
      <i data-lucide="x" class="w-4 h-4"></i>
    </button>
  `;

  container.appendChild(toast);
  if (window.lucide) {
    window.lucide.createIcons({ nodes: [toast] });
  }

  const remove = () => {
    toast.classList.add("toast-exit");
    setTimeout(() => toast.remove(), 220);
  };

  toast.querySelector("button")?.addEventListener("click", remove);
  setTimeout(remove, duration);
}

/* ---------------- Reusable Confirm Modal ---------------- */

export function showConfirmDialog({ title, message, confirmLabel = "Confirm", cancelLabel = "Cancel", danger = false }) {
  return new Promise((resolve) => {
    const overlay = document.createElement("div");
    overlay.className = "fixed inset-0 z-[130] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4";
    overlay.innerHTML = `
      <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl max-w-md w-full p-6 shadow-2xl animate-scale-in" role="alertdialog" aria-modal="true">
        <h3 class="font-display text-xl font-semibold text-navy-950 dark:text-white">${escapeHtml(title)}</h3>
        <p class="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">${escapeHtml(message)}</p>
        <div class="mt-6 flex items-center justify-end gap-3">
          <button type="button" data-action="cancel" class="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition">
            ${escapeHtml(cancelLabel)}
          </button>
          <button type="button" data-action="confirm" class="px-4 py-2.5 rounded-xl text-sm font-semibold text-white transition ${danger ? "bg-rose-600 hover:bg-rose-700" : "bg-navy-900 hover:bg-navy-800 dark:bg-blue-600 dark:hover:bg-blue-500"}">
            ${escapeHtml(confirmLabel)}
          </button>
        </div>
      </div>
    `;
    const finish = (val) => {
      overlay.remove();
      resolve(val);
    };
    overlay.querySelector('[data-action="cancel"]').addEventListener("click", () => finish(false));
    overlay.querySelector('[data-action="confirm"]').addEventListener("click", () => finish(true));
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) finish(false);
    });
    document.body.appendChild(overlay);
  });
}

export function refreshIcons() {
  if (window.lucide && typeof window.lucide.createIcons === "function") {
    window.lucide.createIcons();
  }
}

export const FACILITY_ICON_OPTIONS = [
  { value: "wifi", label: "Wi-Fi" },
  { value: "snowflake", label: "Air Conditioning" },
  { value: "droplets", label: "RO Drinking Water" },
  { value: "plug-zap", label: "Charging Ports" },
  { value: "lock", label: "Locker Facility" },
  { value: "newspaper", label: "Newspapers & Magazines" },
  { value: "shield-check", label: "CCTV Security" },
  { value: "volume-x", label: "Peaceful Environment" },
  { value: "lamp-desk", label: "Desk Lamps" },
  { value: "armchair", label: "Ergonomic Chairs" },
  { value: "book-open", label: "Reference Books" },
  { value: "battery-charging", label: "Power Backup" },
  { value: "bike", label: "Parking Area" },
  { value: "coffee", label: "Breakout Zone" },
  { value: "clock", label: "Extended Hours" },
  { value: "sparkles", label: "Clean Washrooms" }
];
