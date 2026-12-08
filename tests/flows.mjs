// Pruebas de flujos con stub de Firebase. Uso: node tests/flows.mjs [filtro]
import { chromium, serve, open, USER, progreso, PERFIL } from "./lib.mjs";

const only = process.argv[2] ? new RegExp(process.argv[2]) : null;
const srv = await serve();
const browser = await chromium.launch();
let fails = 0, passes = 0;
const T = [];
const test = (name, fn) => T.push({ name, fn });
const assert = (c, msg) => { if (!c) throw new Error(msg) };

async function run(){
 for (const t of T) {
  if (only && !only.test(t.name)) continue;
  const errors = [];
  const env = { errors, open: (o = {}) => open(browser, srv.url, { ...o, errors }) };
  try { await t.fn(env); assert(!errors.length, "errores de consola: " + errors.join(" | ")); passes++; console.log("ok   ", t.name) }
  catch (e) { fails++; console.log("FALLA", t.name, "\n      ", e.message.split("\n")[0]) }
 }
 await browser.close(); srv.close();
 console.log(`\n${passes} ok, ${fails} fallas`);
 process.exit(fails ? 1 : 0);
}

/* ---------- Navegación ---------- */
test("nav: semántica (sin tablist, aria-current en la sección activa)", async ({ open }) => {
 const { page, ctx } = await open({ hash: "faq" });
 assert(await page.locator("[role=tablist],[role=tab]").count() === 0, "quedan roles tab");
 assert(await page.locator("nav#nav[aria-label]").count() === 1, "falta nav con aria-label");
 assert(await page.getAttribute('#nav a[data-go=faq]', "aria-current") === "page", "faq sin aria-current");
 assert(await page.getAttribute('#nav a[data-go=inicio]', "aria-current") === null, "inicio con aria-current");
 await ctx.close();
});
test("nav: Módulos se abre con clic, se cierra con Esc y devuelve el foco", async ({ open }) => {
 const { page, ctx } = await open();
 const b = page.locator(".nav-mod");
 await b.click();
 assert(await b.getAttribute("aria-expanded") === "true", "no se abrió");
 assert(await page.locator("#nav-mods a[data-go=adn]").isVisible(), "menú no visible");
 await page.keyboard.press("Escape");
 assert(await b.getAttribute("aria-expanded") === "false", "Esc no cerró");
 assert(await page.evaluate(() => document.activeElement.classList.contains("nav-mod")), "el foco no volvió al botón");
 await b.click(); await page.click("#nav-mods a[data-go=adn]");
 assert(new URL(page.url()).hash === "#adn", "no navegó a #adn");
 assert(await b.getAttribute("aria-expanded") === "false", "no se cerró al navegar");
 assert(await b.evaluate(el => el.classList.contains("on")), "Módulos no quedó marcado");
 await ctx.close();
});
test("nav: Módulos con teclado (Tab + Enter)", async ({ open }) => {
 const { page, ctx } = await open();
 await page.focus(".nav-mod"); await page.keyboard.press("Enter");
 await page.keyboard.press("Tab");
 assert(await page.evaluate(() => document.activeElement.dataset.go) === "espejo", "Tab no entra al menú");
 await page.keyboard.press("Enter");
 assert(new URL(page.url()).hash === "#espejo", "Enter no navegó");
 await ctx.close();
});
test("nav móvil: botón Menú, panel vertical, sin scroll horizontal", async ({ open }) => {
 const { page, ctx } = await open({ width: 375, height: 812 });
 assert(await page.locator(".menu-btn").isVisible(), "no hay botón Menú");
 assert(!(await page.locator("#nav a[data-go=foro]").isVisible()), "links visibles con el menú cerrado");
 assert(await page.locator("#authbtn").isVisible(), "Ingresar no visible en móvil");
 await page.click(".menu-btn");
 assert(await page.getAttribute(".menu-btn", "aria-expanded") === "true", "aria-expanded no cambió");
 assert(await page.locator("#nav a[data-go=foro]").isVisible(), "links no visibles al abrir");
 await page.keyboard.press("Escape");
 assert(!(await page.locator("#nav a[data-go=foro]").isVisible()), "Esc no cerró el panel");
 await page.click(".menu-btn"); await page.click("#nav a[data-go=foro]");
 assert(new URL(page.url()).hash === "#foro", "no navegó");
 assert(!(await page.locator("#nav a[data-go=faq]").isVisible()), "el panel no se cerró al navegar");
 const sw = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
 assert(sw <= 0, "scroll horizontal de " + sw);
 await ctx.close();
});
test("skip link lleva el foco a main sin cambiar la ruta", async ({ open }) => {
 const { page, ctx } = await open({ hash: "faq" });
 await page.keyboard.press("Tab");
 assert(await page.evaluate(() => document.activeElement.classList.contains("skip")), "el primer Tab no es el skip link");
 assert(await page.locator(".skip").isVisible(), "skip link invisible con foco");
 await page.keyboard.press("Enter");
 assert(await page.evaluate(() => document.activeElement.id) === "main", "foco no en main");
 assert(new URL(page.url()).hash === "#faq", "cambió la ruta");
 await ctx.close();
});

/* @@MAS_TESTS@@ */

await run();
