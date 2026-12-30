/**
 * RK Library — Application Bootstrap & Hash Router
 * Routes seamlessly between Public Website (`#/`), Student Portal (`#/student`),
 * and Protected Admin Dashboard (`#/admin`), keeping every tab live-synced.
 */

import { store } from "./store.js";
import { STORAGE_KEYS } from "./config.js";
import { renderPublicSite } from "./ui-public.js";
import { renderStudentPortal } from "./ui-student.js";
import { renderAdminDashboard } from "./ui-admin.js";

const appEl = document.getElementById("app");

function getCurrentRoute() {
  const hash = (window.location.hash || "#/").toLowerCase();
  if (hash.startsWith("#/admin")) return "admin";
  if (hash.startsWith("#/student")) return "student";
  return "public";
}

function isDarkMode() {
  return document.documentElement.classList.contains("dark");
}

function toggleTheme() {
  const nextDark = !isDarkMode();
  document.documentElement.classList.toggle("dark", nextDark);
  try {
    localStorage.setItem(STORAGE_KEYS.THEME, nextDark ? "dark" : "light");
  } catch {
    // ignore storage errors
  }
  renderApp();
}

function navigate(route) {
  if (route === "admin") window.location.hash = "#/admin";
  else if (route === "student") window.location.hash = "#/student";
  else window.location.hash = "#/";
  window.scrollTo({ top: 0, behavior: "instant" });
  renderApp();
}

let lastRenderedRoute = null;

function renderApp() {
  if (!store.ready || !store.data) return;
  const route = getCurrentRoute();
  lastRenderedRoute = route;
  document.title = `${store.data.settings.libraryName} | ${
    route === "admin"
      ? "Admin Dashboard"
      : route === "student"
        ? "Student Portal"
        : "Self-Study Library & Reading Room"
  }`;

  const ctx = {
    onNavigate: navigate,
    isDark: isDarkMode(),
    onToggleTheme: toggleTheme
  };

  if (route === "admin") renderAdminDashboard(appEl, ctx);
  else if (route === "student") renderStudentPortal(appEl, ctx);
  else renderPublicSite(appEl, ctx);
}

async function boot() {
  await store.init();
  store.subscribe(() => {
    const activeEl = document.activeElement;
    const isTypingInForm =
      activeEl && (activeEl.tagName === "INPUT" || activeEl.tagName === "TEXTAREA" || activeEl.tagName === "SELECT");
    if (!isTypingInForm) {
      renderApp();
    }
  });
  window.addEventListener("hashchange", () => {
    const nextRoute = getCurrentRoute();
    if (nextRoute !== lastRenderedRoute) {
      renderApp();
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  });
  renderApp();
}

boot();
