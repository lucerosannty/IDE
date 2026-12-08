// Capturas en 4 anchos x 2 temas. Uso: node tests/shots.mjs <carpeta-salida> [filtro]
import fs from "node:fs";
import path from "node:path";
import { chromium, serve, open, ROOT, USER, progreso } from "./lib.mjs";

const out = path.join(ROOT, process.argv[2] || "capturas/despues");
const only = process.argv[3] ? new RegExp(process.argv[3]) : null;
const WIDTHS = [375, 768, 1280, 1920], THEMES = ["light", "dark"];
const SCENES = [
 { id: "inicio-anonimo", scenario: {} },
 { id: "inicio-sesion", scenario: { user: USER, doc: { p: progreso(2) } } },
 { id: "modulo-espejo", hash: "espejo", scenario: { user: USER, doc: { p: progreso(0) } } },
 { id: "modulo-bloqueado", hash: "adn", scenario: {} },
 { id: "foro", hash: "foro", scenario: { user: USER, doc: { p: progreso(1) }, foro: [
   { n: "Lucas Paganti", x: "Me sirvió mucho el módulo de Ecosistema para dejar de copiar y pegar lo mismo en todas las redes.", t: "2026-11-20" },
   { n: "Carolina Herrera", x: "¿Alguien armó ya su plan de 15 días? Comparto el mío:\n- 3 reels\n- 2 carruseles", t: "2026-11-18" }] } },
 { id: "faq", hash: "faq", scenario: {}, act: p => p.locator(".qa summary").first().click() },
 { id: "manual", hash: "manual", scenario: { user: USER, doc: { p: progreso(0) } } },
 { id: "dlg-registro", scenario: {}, viewport: true, act: async p => { await p.click("[data-act=auth]"); await p.click("#createbtn") } },
 { id: "dlg-tarjeta", scenario: { user: USER, doc: { p: {} } }, viewport: true },
 { id: "dlg-felicitaciones", scenario: { user: USER, doc: { p: progreso(4) } }, viewport: true, act: p => p.evaluate(() => document.querySelector("#cdlg").showModal()) },
 { id: "dlg-quienes", scenario: {}, viewport: true, act: p => p.click("[data-act=about]") },
];

fs.mkdirSync(out, { recursive: true });
const srv = await serve();
const browser = await chromium.launch();
const errs = [];
for (const s of SCENES) {
 if (only && !only.test(s.id)) continue;
 for (const w of WIDTHS) for (const t of THEMES) {
  const errors = [];
  const { ctx, page } = await open(browser, srv.url, { hash: s.hash, width: w, height: w < 600 ? 812 : 900, theme: t, scenario: s.scenario, errors });
  if (s.act) { await s.act(page); await page.waitForTimeout(250) }
  await page.evaluate(async () => { document.querySelectorAll("img[loading=lazy]").forEach(i => i.loading = "eager"); await Promise.all([...document.images].map(i => i.decode().catch(() => {}))) });
  await page.screenshot({ path: path.join(out, `${s.id}-${w}-${t === "light" ? "claro" : "oscuro"}.jpg`), fullPage: !s.viewport, type: "jpeg", quality: 72 });
  const sw = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (sw > 0) errors.push(`scroll horizontal de ${sw}px`);
  errors.forEach(e => errs.push(`${s.id} ${w} ${t}: ${e}`));
  await ctx.close();
 }
 console.log("ok", s.id);
}
await browser.close(); srv.close();
console.log(errs.length ? "PROBLEMAS:\n" + [...new Set(errs)].join("\n") : "Sin errores de consola ni scroll horizontal.");
