// Verifica contraste WCAG de los pares de tokens. Uso: node tests/contraste.mjs
const T = {
 claro: { bg: "#FFFFFF", sf: "#FFFFFF", sf2: "#F4F6FA", ink: "#111A2E", mu: "#525D72", ln: "#E3E7EE", br: "#0A215B", bi: "#FFFFFF", celInk: "#1D6690", ok: "#17734D", okBg: "#E5F3EB", no: "#B42F2F", noBg: "#FBEAEA", lnS: "#7A8496" },
 oscuro: { bg: "#0B1120", sf: "#0B1120", sf2: "#141C2F", ink: "#E8EDF5", mu: "#A3AEC2", ln: "#222C42", br: "#8EC3DE", bi: "#0B1120", celInk: "#8EC3DE", ok: "#5BD19A", okBg: "#0F2A24", no: "#FF8A8A", noBg: "#33161E", lnS: "#6B7790" },
};
const NAVY = { navy: "#0A215B", white: "#FFFFFF", cel: "#8EC3DE", soft: "#C9D6EC" };
const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2] };
const cr = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05) };
let fail = 0;
const chk = (name, a, b, min) => { const r = cr(a, b); const ok = r >= min; if (!ok) fail++; console.log(`${ok ? "ok  " : "FALLA"} ${r.toFixed(2).padStart(5)}  (mín ${min})  ${name}`) };
for (const [t, c] of Object.entries(T)) {
 console.log(`\n${t}`);
 for (const s of ["bg", "sf", "sf2"]) {
  chk(`ink/${s}`, c.ink, c[s], 4.5); chk(`mu/${s}`, c.mu, c[s], 4.5); chk(`br/${s}`, c.br, c[s], 4.5); chk(`celInk/${s}`, c.celInk, c[s], 4.5);
  chk(`ok/${s}`, c.ok, c[s], 4.5); chk(`no/${s}`, c.no, c[s], 4.5); chk(`borde de control lnS/${s}`, c.lnS, c[s], 3);
 }
 chk("bi/br (botón)", c.bi, c.br, 4.5); chk("ok/okBg", c.ok, c.okBg, 4.5); chk("no/noBg", c.no, c.noBg, 4.5); chk("ink/okBg", c.ink, c.okBg, 4.5);
}
console.log("\ntarjeta (marino, ambos temas)");
chk("blanco/navy", NAVY.white, NAVY.navy, 4.5); chk("celeste/navy", NAVY.cel, NAVY.navy, 4.5); chk("soft/navy", NAVY.soft, NAVY.navy, 4.5);
process.exit(fail ? 1 : 0);
