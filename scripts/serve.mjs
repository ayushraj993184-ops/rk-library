/**
 * RK Library — Lightweight Static Dev & Preview Server (Zero Dependencies)
 * Usage:
 *   node scripts/serve.mjs          -> serves repo root on http://localhost:4173
 *   node scripts/serve.mjs dist     -> serves built dist/ on http://localhost:4173
 */

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");
const targetDirArg = process.argv[2] || ".";
const serveRoot = path.resolve(projectRoot, targetDirArg);
const port = Number(process.env.PORT) || 4173;
const host = process.env.HOST || "127.0.0.1";

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8"
};

if (!fs.existsSync(serveRoot)) {
  console.error(`Directory not found: ${serveRoot}`);
  console.error("Run `npm run build` first if previewing dist/.");
  process.exit(1);
}

const server = http.createServer((req, res) => {
  const rawUrl = (req.url || "/").split("?")[0];
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(rawUrl);
  } catch {
    res.writeHead(400, { "Content-Type": "text/plain" });
    res.end("Bad Request");
    return;
  }

  let filePath = path.join(serveRoot, decodedPath === "/" ? "index.html" : decodedPath);

  // Prevent path traversal outside serveRoot
  const rel = path.relative(serveRoot, filePath);
  if (rel.startsWith("..") || path.isAbsolute(rel)) {
    res.writeHead(403, { "Content-Type": "text/plain" });
    res.end("Forbidden");
    return;
  }

  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, "index.html");
  }

  if (!fs.existsSync(filePath)) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end(`Not Found: ${decodedPath}`);
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || "application/octet-stream";
  res.writeHead(200, {
    "Content-Type": contentType,
    "Cache-Control": "no-cache"
  });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(port, host, () => {
  console.log(`RK Library server running at http://${host}:${port}/ (serving ${path.relative(projectRoot, serveRoot) || "."})`);
});
