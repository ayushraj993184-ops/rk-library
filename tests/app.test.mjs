import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  escapeHtml,
  sanitizeUrl,
  sanitizeEmbedUrl,
  formatCurrency,
  formatTime12,
  parseTimeToMinutes,
  shiftsOverlap,
  addMonthsISO,
  normalizePhone,
  toWhatsAppUrl,
  isValidEmail,
  hashPassword,
  generateBarcodeSvg
} from "../js/utils.js";
import { isFirebaseConfigured, DEMO_ADMIN, DEMO_STUDENT } from "../js/config.js";
import { createDefaultData, DEFAULT_IMAGES } from "../js/default-data.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

test("project structure contains all required static entries and assets", () => {
  const required = [
    "index.html",
    ".nojekyll",
    "css/styles.css",
    "js/app.js",
    "js/config.js",
    "js/default-data.js",
    "js/image-picker.js",
    "js/store.js",
    "js/ui-admin.js",
    "js/ui-public.js",
    "js/ui-student.js",
    "js/utils.js",
    "firestore.rules",
    "storage.rules",
    "firebase.json"
  ];
  for (const rel of required) {
    assert.ok(fs.existsSync(path.join(rootDir, rel)), `Missing required file: ${rel}`);
  }
  const indexHtml = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
  assert.match(indexHtml, /css\/styles\.css/);
  assert.match(indexHtml, /js\/app\.js/);
  assert.match(indexHtml, /rel="icon"/);
});

test("escapeHtml neutralizes HTML injection characters", () => {
  assert.equal(escapeHtml('<script>alert("x")</script>'), "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;");
  assert.equal(escapeHtml("O'Brien & Co"), "O&#39;Brien &amp; Co");
  assert.equal(escapeHtml(null), "");
});

test("sanitizeUrl and sanitizeEmbedUrl block unsafe schemes", () => {
  assert.equal(sanitizeUrl("javascript:alert(1)", "fallback"), "fallback");
  assert.equal(sanitizeUrl("assets/hero-hall.jpg"), "assets/hero-hall.jpg");
  assert.equal(sanitizeUrl("data:image/jpeg;base64,abc"), "data:image/jpeg;base64,abc");
  assert.equal(sanitizeUrl("https://example.com/photo.jpg"), "https://example.com/photo.jpg");

  const iframeSnippet = '<iframe src="https://www.google.com/maps?q=Patna&output=embed"></iframe>';
  assert.equal(sanitizeEmbedUrl(iframeSnippet), "https://www.google.com/maps?q=Patna&output=embed");
  assert.equal(sanitizeEmbedUrl("javascript:evil()"), "");
});

test("currency, time, phone, email, and WhatsApp helpers behave accurately", () => {
  assert.equal(formatCurrency(250), "₹250");
  assert.equal(formatCurrency(1350), "₹1,350");
  assert.equal(formatTime12("06:00"), "6:00 AM");
  assert.equal(formatTime12("14:00"), "2:00 PM");
  assert.equal(formatTime12("00:30"), "12:30 AM");
  assert.equal(parseTimeToMinutes("14:30"), 870);
  assert.equal(addMonthsISO("2026-01-15", 3), "2026-04-15");
  assert.equal(normalizePhone("+91 98765 43210"), "+919876543210");
  assert.match(toWhatsAppUrl("9876543210", "Fee due"), /^https:\/\/wa\.me\/919876543210\?text=Fee%20due$/);
  assert.equal(isValidEmail("student@rklibrary.in"), true);
  assert.equal(isValidEmail("not-an-email"), false);
  assert.match(generateBarcodeSvg("RKL-1001"), /^<svg /);
});

test("shiftsOverlap handles Morning, Evening, and Full Day accurately", () => {
  const morning = { id: "m", startTime: "06:00", endTime: "12:00", isFullDay: false };
  const evening = { id: "e", startTime: "14:00", endTime: "20:00", isFullDay: false };
  const overlap = { id: "o", startTime: "10:00", endTime: "16:00", isFullDay: false };
  const fullDay = { id: "f", startTime: "06:00", endTime: "22:00", isFullDay: true };

  assert.equal(shiftsOverlap(morning, evening), false, "Morning and Evening should share seats");
  assert.equal(shiftsOverlap(morning, overlap), true, "Overlapping hours must collide");
  assert.equal(shiftsOverlap(morning, fullDay), true, "Full Day must block Morning");
  assert.equal(shiftsOverlap(evening, fullDay), true, "Full Day must block Evening");
  assert.equal(shiftsOverlap(morning, morning), true, "Same shift must collide");
});

test("hashPassword produces deterministic SHA-256 hex digest", async () => {
  const h1 = await hashPassword("student123");
  const h2 = await hashPassword("student123");
  const h3 = await hashPassword("different");
  assert.equal(h1, h2);
  assert.notEqual(h1, h3);
  assert.match(h1, /^[0-9a-f]{64}$/);
});

test("config defaults cleanly to LocalStorage Demo Mode", () => {
  assert.equal(isFirebaseConfigured(), false);
  assert.ok(DEMO_ADMIN.email && DEMO_ADMIN.password);
  assert.ok(DEMO_STUDENT.email && DEMO_STUDENT.password);
});

test("default seed data is complete and every default image exists on disk", async () => {
  const data = await createDefaultData();
  assert.equal(data.settings.totalSeats, 50);
  assert.equal(data.shifts.length, 3);
  assert.ok(data.plans.some((p) => p.price === 250 && p.durationMonths === 1));
  assert.equal(data.facilities.length, 8);
  assert.equal(data.gallery.length, 4);
  assert.ok(data.reviews.length >= 4);
  assert.ok(data.members.length >= 1);
  assert.ok(data.bookings.some((b) => b.status === "pending"));

  const assetPaths = [
    data.settings.heroImageUrl,
    DEFAULT_IMAGES.cubicle,
    DEFAULT_IMAGES.readingNook,
    DEFAULT_IMAGES.lockers,
    ...data.gallery.map((g) => g.imageUrl)
  ];
  for (const rel of assetPaths) {
    assert.ok(fs.existsSync(path.join(rootDir, rel)), `Referenced image missing on disk: ${rel}`);
    assert.ok(fs.statSync(path.join(rootDir, rel)).size > 1000, `Image looks empty: ${rel}`);
  }
});
