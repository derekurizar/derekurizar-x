#!/usr/bin/env node
// mesa_modulo_hoja.js — dibuja un módulo de la mesa en varios segundos y prueba que sea puro (lo llama
// scripts/mesa_modulo.py check; no se usa solo).
//   node scripts/mesa_modulo_hoja.js <pagina.html> <carpeta_salida> <t1,t2,…>
// La página trae #caja (el módulo con su tamaño) y window.__tl (el timeline pausado). Imprime una línea JSON:
// {cuadros[], puro, errores[], duracion}. Puro = el mismo segundo, visto dos veces pasando por otros, da el mismo cuadro.
const { chromium } = require("playwright");

(async () => {
  const [pagina, salida, ts] = process.argv.slice(2);
  const tiempos = ts.split(",").map(Number);
  const browser = await chromium.launch({ args: ["--allow-file-access-from-files", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const page = await browser.newPage({ viewport: { width: 1000, height: 1200 }, deviceScaleFactor: 1 });
  const errores = [];
  page.on("pageerror", (e) => errores.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errores.push(m.text()); });
  await page.goto("file://" + pagina);
  await page.evaluate(() => document.fonts.ready.then(() => true));
  // una miniatura 3D espera a three.js (un <script type="module">) antes del primer cuadro
  await page.waitForFunction(() => !document.querySelector('script[type=module]') || window.THREE, null, { timeout: 20000 });
  const caja = await page.$("#caja");
  const cuadros = [];
  for (const t of tiempos) {
    await page.evaluate((x) => { window.__tl.seek(x, false); return true; }, t);
    const f = `${salida}/t${t.toFixed(2)}.png`;
    await caja.screenshot({ path: f });
    cuadros.push(f);
  }
  const tp = tiempos[Math.min(2, tiempos.length - 1)];
  await page.evaluate((x) => { window.__tl.seek(x, false); return true; }, tp);
  const a = await caja.screenshot();
  await page.evaluate(() => { window.__tl.seek(window.__tl.duration(), false); return true; });
  await page.evaluate(() => { window.__tl.seek(0, false); return true; });
  await page.evaluate((x) => { window.__tl.seek(x, false); return true; }, tp);
  const b = await caja.screenshot();
  require("fs").writeFileSync(`${salida}/puro_a.png`, a);
  require("fs").writeFileSync(`${salida}/puro_b.png`, b);
  const duracion = await page.evaluate(() => window.__tl.duration());
  console.log(JSON.stringify({ cuadros, puro: Buffer.compare(a, b) === 0, errores, duracion }));
  await browser.close();
})().catch((e) => {
  console.log(JSON.stringify({ error: String(e && e.stack || e) }));
  process.exit(1);
});
