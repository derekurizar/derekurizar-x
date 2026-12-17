#!/usr/bin/env node
/*
 * Capa de texto de /reconstruccion: un PNG transparente por pieza y formato, con las fuentes de design/fonts y los
 * colores de la paleta Noche del guion (design/tokens.json → variables CSS; la plantilla no lleva colores propios).
 *
 * Piezas (las arma `reconstruccion.py capas` en capas/lote.json):
 *   titulo  el titular corto de una toma (RC7), `*palabra*` en acento
 *   sub     un estado del subtítulo palabra por palabra (RC10): las palabras ya dichas se ven, las que faltan guardan
 *           su lugar; la clave en acento
 *   chip    «Sígueme · @handle» a la mitad (V25)
 *   cierre  la tarjeta final: «Sígueme en», el handle y el mensaje para anunciantes
 * Zona segura 9:16 (video/comun.css): columna x 85–876, y ≥ 215; el subtítulo termina antes de y≈1645.
 *
 * Uso: node scripts/reconstruccion_capas.js LOTE.json SALIDA_DIR  → SALIDA_DIR/<id>_<formato>.png y vacio_<formato>.png
 */
const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");
const { rutaFuentes } = require("./fuentes_ruta");

const RAIZ = path.dirname(__dirname);
const [, , LOTE, SALIDA] = process.argv;
if (!LOTE || !SALIDA) {
  console.error("uso: node scripts/reconstruccion_capas.js LOTE.json SALIDA_DIR");
  process.exit(2);
}
const L = JSON.parse(fs.readFileSync(LOTE, "utf8"));
const N = JSON.parse(fs.readFileSync(path.join(RAIZ, "design", "tokens.json"), "utf8")).noche;
const P = N.paletas[L.paleta];
if (!P) {
  console.error(`paleta ${L.paleta} no está en design/tokens.json (noche.paletas)`);
  process.exit(1);
}
const VARS = `--texto:${N.texto}; --acento:${P.acento}; --fondo-golpe:${P.fondo_golpe};`;
// posiciones por formato (el 4:5 es el centro del 9:16)
// el chip va DEBAJO del titular (en 4:5 lo tapaba)
const POS = { "9x16": { titulo: 300, sub: 1380, tam: 132, chip: 470, cierre: 760 }, "4x5": { titulo: 110, sub: 1040, tam: 116, chip: 260, cierre: 470 } };
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const marca = (t) => esc(t).replace(/\*(.+?)\*/g, '<b class="a">$1</b>');

function cuerpo(p, pos) {
  if (p.tipo === "titulo") return `<div class="titulo" style="top:${pos.titulo}px;font-size:${pos.tam}px">${marca(p.texto)}</div>`;
  if (p.tipo === "sub") {
    const ws = p.palabras.map((w) => `<i class="${w.clave ? "a " : ""}${w.dicha ? "" : "oculta"}">${esc(w.t)}</i>`).join(" ");
    return `<div class="sub" style="top:${pos.sub}px"><span>${ws}</span></div>`;
  }
  if (p.tipo === "chip") return `<div class="chip" style="top:${pos.chip}px">Sígueme · <b class="a">${esc(L.handle)}</b></div>`;
  if (p.tipo === "cierre")
    return `<div class="cierre" style="top:${pos.cierre}px"><div class="s">Sígueme en</div><div class="h">${esc(L.handle)}</div>` +
      `<div class="m">${esc(L.anunciate)}</div></div>`;
  return "";
}

const html = (p, w, h, pos) => `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Archivo;src:url("../fonts/archivo-wdth.woff2") format("woff2");font-weight:100 900;font-stretch:62% 125%}
:root{${VARS}}
html,body{margin:0;width:${w}px;height:${h}px;background:transparent;overflow:hidden;font-family:Archivo}
.a{color:var(--acento);font-weight:inherit;font-style:normal}
i{font-style:normal}
.oculta{visibility:hidden}
.titulo{position:absolute;left:85px;right:204px;text-align:center;font-weight:900;line-height:1;font-stretch:62%;
  color:var(--texto);text-shadow:0 6px 24px color-mix(in srgb, var(--fondo-golpe) 70%, transparent)}
.sub{position:absolute;left:85px;right:85px;text-align:center}
.sub span{display:inline-block;background:color-mix(in srgb, var(--fondo-golpe) 82%, transparent);color:var(--texto);
  font:800 58px/1.22 Archivo;padding:14px 26px;border-radius:10px;max-width:840px}
.chip{position:absolute;right:204px;background:color-mix(in srgb, var(--fondo-golpe) 85%, transparent);color:var(--texto);
  font:700 40px/1 Archivo;padding:14px 22px;border-radius:40px}
.cierre{position:absolute;left:85px;right:204px;text-align:center;color:var(--texto);
  background:color-mix(in srgb, var(--fondo-golpe) 88%, transparent);border-radius:18px;padding:44px 30px}
.cierre .s{font:700 54px/1.1 Archivo}
.cierre .h{font:900 104px/1.1 Archivo;font-stretch:70%;color:var(--acento);margin:10px 0 26px}
.cierre .m{font:600 34px/1.25 Archivo;opacity:.9}
</style></head><body>${cuerpo(p, pos)}</body></html>`;

(async () => {
  fs.mkdirSync(SALIDA, { recursive: true });
  const nav = await chromium.launch();
  let fallas = 0;
  for (const [fmt, [w, h]] of Object.entries(L.formatos)) {
    const pos = POS[fmt];
    const pag = await nav.newPage({ viewport: { width: w, height: h } });
    const { externas, fuentesFaltantes } = await rutaFuentes(pag);
    for (const p of [{ tipo: "vacio", id: "vacio" }, ...L.piezas]) {
      const doc = path.join(SALIDA, `_${fmt}.html`);
      fs.writeFileSync(doc, html(p, w, h, pos));
      await pag.goto("file://" + doc);
      await pag.evaluate(() => document.fonts.ready);
      await pag.screenshot({ path: path.join(SALIDA, `${p.id}_${fmt}.png`), omitBackground: true });
    }
    fs.unlinkSync(path.join(SALIDA, `_${fmt}.html`));
    if (externas.length || fuentesFaltantes.length) {
      console.error(`ERROR ${fmt}: externas ${externas.join(", ")} · fuentes faltantes ${fuentesFaltantes.join(", ")}`);
      fallas++;
    }
    await pag.close();
  }
  await nav.close();
  console.log(`capas: ${L.piezas.length} piezas × ${Object.keys(L.formatos).length} formatos → ${path.relative(RAIZ, SALIDA)}`);
  process.exit(fallas ? 1 : 0);
})();
