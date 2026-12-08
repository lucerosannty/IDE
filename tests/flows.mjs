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

/* ---------- Curso y cuestionario ---------- */
const RESP = { espejo: [1, 2, 0, 1, 0], estrategia: [1, 2, 0, 1, 2] };
const answer = async (page, arr) => { for (const [i, j] of arr.entries()) await page.locator(`.opt[data-q="${i}"][data-o="${j}"]`).click() };

test("curso bloqueado sin sesión: estado de bloqueo y botón que abre el ingreso", async ({ open }) => {
 const { page, ctx } = await open({ hash: "adn" });
 assert(await page.locator("#app .state h1").textContent() === "Ingresá para acceder al curso", "no muestra bloqueo");
 assert(await page.locator("#app video").count() === 0, "muestra el video sin sesión");
 await page.click("#app [data-act=auth]");
 assert(await page.locator("#adlg").evaluate(d => d.open), "no abrió el ingreso");
 await ctx.close();
});
test("Mi manual requiere sesión", async ({ open }) => {
 const { page, ctx } = await open({ hash: "manual" });
 assert(await page.locator("#app [data-act=auth]").count() === 1, "manual accesible sin sesión");
 assert(await page.locator("a[href='Manual_teorico_Marca_personal.pdf']").count() === 0, "link al PDF sin sesión");
 await ctx.close();
});
test("cuestionario incompleto: aviso sin calificar", async ({ open }) => {
 const { page, ctx } = await open({ hash: "espejo", scenario: { user: USER, doc: { p: progreso(0) } } });
 await answer(page, RESP.espejo.slice(0, 3));
 await page.click("[data-act=grade]");
 assert(await page.getAttribute("#res", "data-state") === "warn", "estado no es warn");
 assert((await page.textContent("#res")).includes("Respondé las 5 preguntas"), "texto distinto");
 await ctx.close();
});
test("cuestionario reprobado: estado de error, se reinician las respuestas, sigue pendiente", async ({ open }) => {
 const { page, ctx } = await open({ hash: "espejo", scenario: { user: USER, doc: { p: progreso(0) } } });
 await answer(page, [1, 2, 0, 1, 1]);
 await page.click("[data-act=grade]");
 assert(await page.getAttribute("#res", "data-state") === "no", "estado no es no");
 assert((await page.textContent("#res")).startsWith("Acertaste 4 de 5."), "texto: " + await page.textContent("#res"));
 assert(await page.locator("#app input:checked").count() === 0, "no reinició las respuestas");
 assert(!(await page.locator("#chips .chip.on").count()), "quedó aprobado");
 await ctx.close();
});
test("cuestionario aprobado: estado ok, chip aprobado, barra completa y guardado en Firestore", async ({ open }) => {
 const { page, ctx } = await open({ hash: "espejo", scenario: { user: USER, doc: { p: progreso(0) } } });
 await answer(page, RESP.espejo);
 await page.click("[data-act=grade]");
 assert(await page.getAttribute("#res", "data-state") === "ok", "estado no es ok");
 assert((await page.textContent("#res")).includes("¡Aprobado!"), "sin ¡Aprobado!");
 assert(await page.locator("#chips .chip.on").count() === 1, "chip no aprobado");
 assert(await page.$eval("#mb", e => e.style.width) === "100%", "barra no al 100%");
 await page.waitForTimeout(1500);
 const set = await page.evaluate(() => window.__LOG.filter(l => l[0] === "usuarios.set").pop());
 assert(set && set[2].p[1].z === 5, "no guardó z=5 en usuarios/" + (set && set[1]));
 await ctx.close();
});
test("4 módulos aprobados: felicitaciones (no se cierra con Esc) y descarga del certificado PDF", async ({ open }) => {
 const { page, ctx } = await open({ hash: "estrategia", scenario: { user: USER, doc: { p: progreso(3) } } });
 await answer(page, RESP.estrategia);
 await page.click("[data-act=grade]");
 await page.waitForFunction(() => document.querySelector("#cdlg").open, null, { timeout: 3000 });
 await page.keyboard.press("Escape");
 assert(await page.locator("#cdlg").evaluate(d => d.open), "Esc cerró las felicitaciones");
 const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 15000 }), page.click("#cdlg [data-act=cert]")]);
 assert(/^Certificado-IDE-Martina-Gattoni\.pdf$/.test(dl.suggestedFilename()), "nombre: " + dl.suggestedFilename());
 const buf = await (await import("node:fs")).promises.readFile(await dl.path());
 assert(buf.slice(0, 4).toString() === "%PDF", "no es PDF");
 if (process.env.CERT_OUT) await dl.saveAs(process.env.CERT_OUT);
 assert(!(await page.locator("#cdlg").evaluate(d => d.open)), "no se cerró tras descargar");
 await ctx.close();
});

/* ---------- Foro ---------- */
const POSTS = [{ n: "Lucas Paganti", x: "Primer mensaje <b>sin HTML</b>", t: "2026-11-20" }];
test("foro: se lee sin sesión, sin formulario de escritura y con texto escapado", async ({ open }) => {
 const { page, ctx } = await open({ hash: "foro", scenario: { foro: POSTS } });
 await page.waitForSelector("#fl .fp");
 assert(await page.locator("#fx").count() === 0, "formulario visible sin sesión");
 assert(await page.locator(".fwrite [data-act=auth]").count() === 1, "falta botón para ingresar");
 assert((await page.textContent("#fl .fp .pre")).includes("<b>sin HTML</b>"), "no escapó el HTML");
 const av = await page.textContent("#fl .av"); assert(av === "LP", "iniciales del avatar: " + JSON.stringify(av));
 await ctx.close();
});
test("foro: estado vacío y estado de error", async ({ open, errors }) => {
 let { page, ctx } = await open({ hash: "foro", scenario: {} });
 await page.waitForSelector("#fl .state");
 assert((await page.textContent("#fl")).includes("Todavía no hay opiniones"), "sin estado vacío");
 await ctx.close();
 ({ page, ctx } = await open({ hash: "foro", scenario: { foroError: "permission-denied" } }));
 await page.waitForSelector("#fl .state.err");
 assert((await page.textContent("#fl")).includes("No se pudo cargar el foro (permission-denied)"), "sin mensaje de error");
 errors.splice(0); // el console.error del error simulado es esperado
 await ctx.close();
});
test("foro: con sesión publica, contador de caracteres y mensaje ¡Publicado!", async ({ open, errors }) => {
 const { page, ctx } = await open({ hash: "foro", scenario: { user: USER, doc: { p: progreso(0) }, foro: POSTS } });
 await page.waitForSelector("#fx");
 await page.fill("#fx", "Hola comunidad");
 assert(await page.textContent("#fxc") === "14/600", "contador: " + await page.textContent("#fxc"));
 await page.click("[data-act=post]");
 await page.waitForFunction(() => document.querySelector("#fs").textContent === "¡Publicado!");
 const add = await page.evaluate(() => window.__LOG.find(l => l[0] === "foro.add"));
 assert(add[1].n === "Martina Gattoni" && add[1].u === "u1" && add[1].c === "General" && add[1].x === "Hola comunidad", "campos del foro: " + JSON.stringify(add[1]));
 assert(await page.textContent("#fxc") === "0/600", "contador no se reinició");
 assert(await page.locator("#fl .fp").count() === 2, "no apareció la publicación");
 await ctx.close();
});

/* ---------- Cuenta, perfil y avisos ---------- */
test("registro: pide nombre, apellido, especialidad y slogan; guarda el perfil, verifica y cierra sesión", async ({ open }) => {
 const { page, ctx } = await open();
 await page.click("#authbtn"); await page.click("#createbtn");
 assert(await page.textContent("#at") === "Crear cuenta", "título no cambió");
 for (const id of ["#an", "#aa", "#ar", "#av", "#ae2", "#ap2"]) assert(await page.locator(id).isVisible(), id + " no visible");
 await page.fill("#an", "Ana"); await page.fill("#aa", "Pérez"); await page.fill("#ar", "Diseñadora"); await page.fill("#av", "Diseño con propósito");
 await page.fill("#ae", "ana@example.test"); await page.fill("#ae2", "otra@example.test"); await page.fill("#ap", "secreto1"); await page.fill("#ap2", "secreto1");
 await page.click("#asub");
 assert(await page.textContent("#am") === "Los correos electrónicos no coinciden.", "validación de correo: " + await page.textContent("#am"));
 await page.fill("#ae2", "ana@example.test"); await page.click("#asub");
 await page.waitForFunction(() => document.querySelector("#ndlg").open);
 assert(await page.textContent("#nt") === "¡Cuenta creada exitosamente!", "título del aviso");
 assert(!(await page.textContent("#nx")).match(/[✅📩⚠]/u), "quedaron emojis");
 assert(await page.evaluate(() => document.activeElement.dataset.act) === "shutn", "foco no en Cerrar del aviso");
 const log = await page.evaluate(() => window.__LOG.map(l => l[0]));
 assert(["createUser", "updateProfile", "usuarios.set", "sendEmailVerification", "signOut"].every(x => log.includes(x)), "secuencia: " + log);
 const set = await page.evaluate(() => window.__LOG.find(l => l[0] === "usuarios.set"));
 assert(JSON.stringify(set[2].p._perfil) === JSON.stringify({ n: "Ana", a: "Pérez", r: "Diseñadora", v: "Diseño con propósito" }), "perfil: " + JSON.stringify(set[2].p));
 await page.keyboard.press("Escape");
 assert(!(await page.locator("#ndlg").evaluate(d => d.open)), "Esc no cerró el aviso");
 assert(await page.textContent("#am") === "Cuenta creada. Revisá tu correo y verificá tu dirección antes de ingresar.", "mensaje final");
 assert(await page.textContent("#at") === "Ingresar", "no volvió a modo ingreso");
 await ctx.close();
});
test("ingreso con contraseña incorrecta muestra el error", async ({ open, errors }) => {
 const { page, ctx } = await open();
 await page.click("#authbtn");
 assert(await page.evaluate(() => document.activeElement.id) === "ae", "foco inicial no en el correo");
 await page.fill("#ae", "x@example.test"); await page.fill("#ap", "malamala"); await page.click("#asub");
 await page.waitForFunction(() => document.querySelector("#am").textContent.includes("incorrectos"));
 errors.splice(0);
 await ctx.close();
});
test("correo sin verificar: reenvía verificación, avisa y cierra sesión", async ({ open }) => {
 const { page, ctx } = await open({ scenario: { signInAs: { uid: "u9", emailVerified: false } } });
 await page.click("#authbtn"); await page.fill("#ae", "nv@example.test"); await page.fill("#ap", "secreto1"); await page.click("#asub");
 await page.waitForFunction(() => document.querySelector("#ndlg").open);
 assert(await page.textContent("#nt") === "Te enviamos un nuevo correo de verificación.", "aviso");
 await page.waitForFunction(() => window.__LOG.some(l => l[0] === "signOut"));
 assert(await page.textContent("#authbtn") === "Ingresar", "quedó con sesión");
 await ctx.close();
});
test("Olvidé mi contraseña sin correo: aviso y el foco vuelve al campo de correo", async ({ open }) => {
 const { page, ctx } = await open();
 await page.click("#authbtn"); await page.click("[data-act=reset]");
 await page.waitForFunction(() => document.querySelector("#ndlg").open);
 assert(await page.getAttribute("#ndlg", "aria-labelledby") === "nx", "sin título debería etiquetarse con el texto");
 await page.click("[data-act=shutn]");
 await page.waitForFunction(() => document.activeElement.id === "ae");
 await page.fill("#ae", "a@example.test"); await page.click("[data-act=reset]");
 await page.waitForFunction(() => document.querySelector("#nt").textContent === "Solicitud de recuperación");
 await ctx.close();
});
test("Google: exento de verificación", async ({ open }) => {
 const { page, ctx } = await open({ scenario: { signInAs: null, user: null } });
 await page.click("#authbtn");
 await page.evaluate(() => { window.__STUB.user = { uid: "g1", email: "g@example.test", emailVerified: false, displayName: "Gabi Gómez" } });
 await page.click("[data-act=google]");
 await page.waitForFunction(() => document.querySelector("#authbtn").textContent === "Salir");
 await ctx.close();
});
test("perfil incompleto: diálogo obligatorio (Esc no lo cierra), vista previa en vivo y guardado", async ({ open }) => {
 const { page, ctx } = await open({ scenario: { user: USER, doc: { p: {} } } });
 await page.waitForFunction(() => document.querySelector("#pdlg").open);
 await page.keyboard.press("Escape");
 assert(await page.locator("#pdlg").evaluate(d => d.open), "Esc cerró el perfil");
 await page.fill("#pn", "Martina"); await page.fill("#pa", "Gattoni"); await page.fill("#pr", "Comunicadora");
 assert(await page.textContent("#pcard [data-f=cn]") === "Martina Gattoni", "vista previa nombre");
 assert(await page.textContent("#pcard [data-f=ini]") === "MG", "vista previa iniciales");
 await page.click("#pform [type=submit]");
 assert(await page.textContent("#pm") === "Completá tu nombre, tu apellido, tu especialidad y tu slogan.", "validación");
 await page.fill("#pv", "Conecto marcas con personas");
 await page.click("#pform [type=submit]");
 await page.waitForFunction(() => !document.querySelector("#pdlg").open);
 assert(await page.textContent("#cv") === "“Conecto marcas con personas”", "tarjeta del hero no actualizada");
 await ctx.close();
});

/* @@MAS_TESTS@@ */

await run();
