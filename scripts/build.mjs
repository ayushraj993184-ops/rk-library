/**
 * RK Library — Static Build & Verification Script (Zero Dependencies)
 * Validates JS syntax, verifies required files & assets, and outputs a clean
 * deployable bundle in dist/ (root stays directly deployable to GitHub Pages too).
 */

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const distDir = path.join(rootDir, "dist");

const STATIC_ENTRIES = ["index.html", ".nojekyll", "css", "js", "assets"];

function walkFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...walkFiles(full));
    else results.push(full);
  }
  return results;
}

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

// 1. Validate required entries
for (const item of STATIC_ENTRIES) {
  const full = path.join(rootDir, item);
  if (!fs.existsSync(full)) {
    console.error(`Build failed: missing required entry "${item}"`);
    process.exit(1);
  }
}

// 2. Syntax-check every JavaScript module
const jsDir = path.join(rootDir, "js");
const jsFiles = walkFiles(jsDir).filter((f) => f.endsWith(".js")).sort();
for (const file of jsFiles) {
  execFileSync(process.execPath, ["--check", file], { stdio: "inherit" });
}

// 3. Clean & copy static site into dist/
fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(distDir, { recursive: true });

for (const item of STATIC_ENTRIES) {
  fs.cpSync(path.join(rootDir, item), path.join(distDir, item), { recursive: true });
}

const distFiles = walkFiles(distDir);
const totalBytes = distFiles.reduce((sum, f) => sum + fs.statSync(f).size, 0);

console.log(`Build succeeded: verified ${jsFiles.length} JS modules and copied ${distFiles.length} files (${formatSize(totalBytes)}) to dist/`);
