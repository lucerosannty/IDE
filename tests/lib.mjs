// Utilidades de prueba: servidor estático local + página con stub de Firebase.
import { createRequire } from "node:module";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const PW = process.env.PW_PATH || "C:/Users/santi/AppData/Roaming/npm/node_modules/@playwright/cli/node_modules/playwright";
export const { chromium } = require(PW);

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const STUB = fs.readFileSync(path.join(ROOT, "tests/firebase-stub.js"), "utf8");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".pdf": "application/pdf", ".mp4": "video/mp4", ".json": "application/json", ".webmanifest": "application/manifest+json" };

export function serve(root = ROOT, port = 5178){
 root = path.resolve(root);
 const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (p.endsWith("/")) p += "index.html";
  const f = path.join(root, p);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end("404") }
  res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
 });
 return new Promise(r => srv.listen(port, () => r({ url: `http://localhost:${port}/`, close: () => srv.close() })));
}

export const PERFIL = { n: "Martina", a: "Gattoni", r: "Comunicadora digital", v: "Cuento historias que conectan marcas con personas." };
export const progreso = (aprobados = 0) => { const p = { _perfil: PERFIL }; for (let i = 1; i <= aprobados; i++) p[i] = { f: {}, q: 0, z: 5 }; return p };
export const USER = { uid: "u1", email: "martina@example.test", emailVerified: true, displayName: "Martina Gattoni" };

/** Abre una página con el stub. scenario = window.__STUB */
export async function open(browser, base, { hash = "", width = 1280, height = 900, theme = "light", scenario = {}, errors = [] } = {}){
 const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: theme, acceptDownloads: true, locale: "es-AR", reducedMotion: "reduce" });
 const page = await ctx.newPage();
 page.on("pageerror", e => errors.push("pageerror: " + e.message));
 page.on("console", m => { if (m.type() === "error") if (!/ERR_FAILED/.test(m.text()) || !m.location().url.endsWith(".mp4")) errors.push("console: " + m.text() + " " + (m.location().url||"")) });
 await page.addInitScript(s => { window.__STUB = s }, scenario);
 await page.route("https://www.gstatic.com/firebasejs/**", (route, req) => route.fulfill({ contentType: "text/javascript", body: req.url().includes("app-compat") ? STUB : "" }));
 await page.route("**/*.mp4", r => r.abort());
 await page.goto(base + (hash ? "#" + hash : ""));
 await page.waitForTimeout(400);
 return { ctx, page };
}
