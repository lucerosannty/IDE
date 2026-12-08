// Genera og.png (1200×630) a partir del hero del sitio en modo oscuro. Uso: node tests/og.mjs
import path from "node:path";
import { chromium, serve, open, ROOT } from "./lib.mjs";
const srv = await serve(); const b = await chromium.launch();
const { page, ctx } = await open(b, srv.url, { width: 1200, height: 630, theme: "dark" });
await page.addStyleTag({ content: `.hdr,.jr,.about,.end,.ftr,.hint,.cta{display:none!important}
 main.wrap{padding-top:150px}.hero{padding:0}
 .hero h1{font-size:3.4rem}` });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: path.join(ROOT, "og.png") });
await ctx.close(); await b.close(); srv.close(); console.log("og.png listo");
