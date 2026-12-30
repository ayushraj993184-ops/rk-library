/**
 * RK Library — Reusable Admin Image Upload & URL Picker Component
 * Allows direct file upload (phone gallery / camera / desktop drag-and-drop),
 * automatic compression via store.uploadImage(), OR pasting an image URL.
 */

import { store } from "./store.js";
import { escapeHtml, sanitizeUrl, formatBytes, showToast, refreshIcons } from "./utils.js";

/**
 * Renders the HTML markup for an uploadable image field.
 */
export function renderImagePicker({
  id,
  label,
  currentUrl = "",
  defaultUrl = "",
  hint = "Upload JPG/PNG/WebP from device (auto-compressed) or paste a direct image URL.",
  aspectClass = "h-36 w-full",
  allowEmpty = false,
  previewObjectFit = "object-cover"
}) {
  const safeCurrent = sanitizeUrl(currentUrl, "");
  return `
    <div class="space-y-2.5" data-image-picker="${escapeHtml(id)}">
      <div class="flex items-center justify-between gap-2">
        <label for="${escapeHtml(id)}-url" class="block text-sm font-semibold text-slate-800 dark:text-slate-100">
          ${escapeHtml(label)}
        </label>
        <div class="flex items-center gap-2">
          ${defaultUrl ? `
            <button type="button" data-action="reset-default" data-default="${escapeHtml(defaultUrl)}"
              class="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline">
              Reset default
            </button>
          ` : ""}
          ${allowEmpty ? `
            <button type="button" data-action="clear"
              class="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline">
              Remove
            </button>
          ` : ""}
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-[180px_1fr] gap-3 items-stretch">
        <!-- Preview Box -->
        <div class="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 ${aspectClass} flex items-center justify-center">
          <img data-role="preview" src="${escapeHtml(safeCurrent)}" alt="${escapeHtml(label)} preview"
            class="w-full h-full ${previewObjectFit} ${safeCurrent ? "" : "hidden"}" />
          <div data-role="empty" class="flex flex-col items-center justify-center gap-1 text-slate-400 dark:text-slate-500 p-3 text-center ${safeCurrent ? "hidden" : ""}">
            <i data-lucide="image" class="w-6 h-6"></i>
            <span class="text-[11px] font-medium">No image</span>
          </div>
          <span data-role="size-badge" class="hidden absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-slate-900/75 text-white text-[10px] font-mono-num"></span>
        </div>

        <!-- Upload Dropzone + URL Input -->
        <div class="flex flex-col justify-between gap-2.5">
          <label class="dropzone flex flex-col items-center justify-center gap-1.5 px-4 py-3.5 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-600 bg-slate-50/70 dark:bg-slate-800/40 hover:border-blue-500 dark:hover:border-blue-400 cursor-pointer text-center min-h-[78px]">
            <input type="file" accept="image/*" class="sr-only" data-role="file-input" />
            <div class="flex items-center gap-2 text-sm font-semibold text-navy-900 dark:text-blue-300">
              <i data-lucide="upload-cloud" class="w-4 h-4"></i>
              <span data-role="upload-label">Upload from device / camera</span>
            </div>
            <span class="text-[11px] text-slate-500 dark:text-slate-400">Tap to choose or drag & drop (JPG, PNG, WebP)</span>
          </label>

          <div class="flex items-center gap-2">
            <input id="${escapeHtml(id)}-url" data-role="url-input" type="text"
              value="${escapeHtml(currentUrl && !currentUrl.startsWith("data:") ? currentUrl : "")}"
              placeholder="${currentUrl && currentUrl.startsWith("data:") ? "Uploaded image stored (paste URL to replace)" : "Or paste image URL (https://...)"}"
              class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500" />
            <input type="hidden" data-role="value-input" name="${escapeHtml(id)}" value="${escapeHtml(currentUrl)}" />
          </div>
        </div>
      </div>

      ${hint ? `<p class="text-[11px] text-slate-500 dark:text-slate-400">${escapeHtml(hint)}</p>` : ""}
    </div>
  `;
}

/**
 * Attaches drag/drop, file upload compression, URL typing, clear, and reset events
 * to a rendered image picker container.
 */
export function wireImagePicker(rootEl, pickerId, options = {}) {
  const container = rootEl.querySelector(`[data-image-picker="${pickerId}"]`);
  if (!container) return null;

  const {
    folder = "library-media",
    maxWidth = 1280,
    maxHeight = 960,
    quality = 0.78,
    preserveAlpha = false,
    onChange = null
  } = options;

  const previewImg = container.querySelector('[data-role="preview"]');
  const emptyBox = container.querySelector('[data-role="empty"]');
  const sizeBadge = container.querySelector('[data-role="size-badge"]');
  const fileInput = container.querySelector('[data-role="file-input"]');
  const uploadLabel = container.querySelector('[data-role="upload-label"]');
  const urlInput = container.querySelector('[data-role="url-input"]');
  const valueInput = container.querySelector('[data-role="value-input"]');
  const dropzone = container.querySelector(".dropzone");

  const setValue = (newVal, metaText = "") => {
    valueInput.value = newVal || "";
    const safe = sanitizeUrl(newVal, "");
    if (safe) {
      previewImg.src = safe;
      previewImg.classList.remove("hidden");
      emptyBox.classList.add("hidden");
    } else {
      previewImg.removeAttribute("src");
      previewImg.classList.add("hidden");
      emptyBox.classList.remove("hidden");
    }
    if (metaText) {
      sizeBadge.textContent = metaText;
      sizeBadge.classList.remove("hidden");
    } else {
      sizeBadge.classList.add("hidden");
    }
    if (typeof onChange === "function") onChange(newVal || "");
  };

  const handleFile = async (file) => {
    if (!file) return;
    const prevLabel = uploadLabel.textContent;
    uploadLabel.textContent = "Compressing & preparing...";
    try {
      const result = await store.uploadImage(file, {
        folder,
        maxWidth,
        maxHeight,
        quality,
        preserveAlpha
      });
      urlInput.value = result.url.startsWith("data:") ? "" : result.url;
      urlInput.placeholder = result.url.startsWith("data:")
        ? `Uploaded (${formatBytes(result.bytes)}) — paste URL to replace`
        : "Or paste image URL (https://...)";
      setValue(result.url, `${formatBytes(result.bytes)}`);
      showToast(
        result.storage === "firebase"
          ? "Image uploaded to Firebase Storage!"
          : `Image ready (${formatBytes(result.bytes)} compressed). Save to apply.`,
        "success"
      );
    } catch (err) {
      showToast(err.message || "Failed to process image.", "error");
    } finally {
      uploadLabel.textContent = prevLabel;
      fileInput.value = "";
    }
  };

  fileInput.addEventListener("change", () => {
    if (fileInput.files?.[0]) handleFile(fileInput.files[0]);
  });

  ["dragenter", "dragover"].forEach((evt) => {
    dropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      dropzone.classList.add("dragover");
    });
  });

  ["dragleave", "drop"].forEach((evt) => {
    dropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      dropzone.classList.remove("dragover");
    });
  });

  dropzone.addEventListener("drop", (e) => {
    const file = e.dataTransfer?.files?.[0];
    if (file) handleFile(file);
  });

  urlInput.addEventListener("input", () => {
    const typed = urlInput.value.trim();
    if (typed) {
      setValue(typed, "");
    } else if (!valueInput.value.startsWith("data:")) {
      setValue("", "");
    }
  });

  container.querySelector('[data-action="clear"]')?.addEventListener("click", () => {
    urlInput.value = "";
    urlInput.placeholder = "Or paste image URL (https://...)";
    setValue("", "");
  });

  container.querySelector('[data-action="reset-default"]')?.addEventListener("click", (e) => {
    const def = e.currentTarget.dataset.default || "";
    urlInput.value = def;
    setValue(def, "Default");
  });

  refreshIcons();

  return {
    getValue: () => valueInput.value || "",
    setValue
  };
}
