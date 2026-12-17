#!/usr/bin/env node
/*
 * Capa de texto de /reconstruccion: un PNG transparente por toma y formato (titular + subtítulo) con las fuentes de
 * design/fonts y los colores de la paleta Noche del guion (design/tokens.json → variables CSS; la plantilla no lleva
 * ningún color propio). `*palabra*` va en acento. Zona segura 9:16 (video/comun.css): columna x 85–876, y ≥ 215,
 * el subtítulo termina antes de y≈1645.
 *
 * Uso: node scripts/reconstruccion_capas.js TRABAJO/tomas.json SALIDA_DIR
 * Sale SALIDA_DIR/<toma>_9x16.png y <toma>_4x5.png. Lo llama `python3 scripts/reconstruccion.py capas TRABAJO`.
 */
const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");
const { rutaFuentes } = require("./fuentes_ruta");

const RAIZ = path.dirname(__dirname);
const [, , TOMAS, SALIDA] = process.argv;
if (!TOMAS || !SALIDA) {
  console.error("uso: node scripts/reconstruccion_capas.js TOMAS.json SALIDA_DIR");
  process.exit(2);
}
const T = JSON.parse(fs.readFileSync(TOMAS, "utf8"));
const N = JSON.parse(fs.readFileSync(path.join(RAIZ, "design", "tokens.json"), "utf8")).noche;
const P = N.paletas[T.paleta || "maiz"];
if (!P) {
  console.error(`paleta ${T.paleta} no está en design/tokens.json (noche.paletas)`);
  process.exit(1);
}
const VARS = `--texto:${N.texto}; --acento:${P.acento}; --fondo-golpe:${P.fondo_golpe};`;
const FORMATOS = { "9x16": { w: 1080, h: 1920, titulo: 300, sub: 1380, tam: 132 }, "4x5": { w: 1080, h: 1350, titulo: 150, sub: 1010, tam: 116 } };
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const marca = (t) => esc(t).replace(/\*(.+?)\*/g, '<b class="a">$1</b>');

const html = (t, f) => `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Archivo;src:url("../fonts/archivo-wdth.woff2") format("woff2");font-weight:100 900;font-stretch:62% 125%}
:root{${VARS}}
html,body{margin:0;width:${f.w}px;height:${f.h}px;background:transparent;overflow:hidden}
.a{color:var(--acento);font-weight:inherit}
.titulo{position:absolute;top:${f.titulo}px;left:85px;right:204px;text-align:center;font:900 ${f.tam}px/1 Archivo;font-stretch:62%;
  color:var(--texto);text-shadow:0 6px 24px color-mix(in srgb, var(--fondo-golpe) 70%, transparent)}
.sub{position:absolute;top:${f.sub}px;left:85px;right:85px;text-align:center}
.sub span{display:inline-block;background:color-mix(in srgb, var(--fondo-golpe) 82%, transparent);color:var(--texto);
  font:800 56px/1.2 Archivo;padding:14px 26px;border-radius:10px;max-width:820px}
</style></head><body>
${t.titulo ? `<div class="titulo">${marca(t.titulo)}</div>` : ""}
${t.sub ? `<div class="sub"><span>${marca(t.sub)}</span></div>` : ""}
</body></html>`;

(async () => {
  fs.mkdirSync(SALIDA, { recursive: true });
  const nav = await chromium.launch();
  let fallas = 0;
  for (const [fmt, f] of Object.entries(FORMATOS)) {
    const pag = await nav.newPage({ viewport: { width: f.w, height: f.h } });
    const { externas, fuentesFaltantes } = await rutaFuentes(pag);
    for (const [i, t] of T.tomas.entries()) {
      const id = t.id || `t${i + 1}`;
      const doc = path.join(SALIDA, `${id}_${fmt}.html`);
      fs.writeFileSync(doc, html(t, f));
      await pag.goto("file://" + doc);
      await pag.evaluate(() => document.fonts.ready);
      await pag.screenshot({ path: path.join(SALIDA, `${id}_${fmt}.png`), omitBackground: true });
      fs.unlinkSync(doc);
    }
    if (externas.length || fuentesFaltantes.length) {
      console.error(`ERROR ${fmt}: externas ${externas.join(", ")} · fuentes faltantes ${fuentesFaltantes.join(", ")}`);
      fallas++;
    }
    await pag.close();
  }
  await nav.close();
  console.log(`capas: ${T.tomas.length} tomas × 2 formatos → ${path.relative(RAIZ, SALIDA)}`);
  process.exit(fallas ? 1 : 0);
})();
