#!/usr/bin/env node
/*
 * RC11 · el encuadre de /reconstruccion, medido con la cámara del motor (video/reconstruccion/fichas.js →
 * window.__encuadre(t)) en un Chromium sin pantalla: para cada toma, al entrar, a la mitad, al final y medio segundo
 * después de cada paso, el rectángulo en pantalla (px del 9:16) de cada pieza a la vista y de cada rótulo.
 *
 *   E1  lo que la cámara mira (`mira`) queda entero dentro de la franja segura (entre el titular y el subtítulo)
 *   E2  dos rótulos no se tapan
 *   E3  un rótulo queda dentro de la pantalla útil (bajo el titular, sobre el subtítulo)
 *   E4  una foto a la vista se ve de ≥ 240 px por su lado corto (si no, no se distingue)
 *   E5  dos piezas no se encaraman (sus huellas en la mesa no se cruzan más de 20 %)
 *   E6  desde el ataque, nadie a la vista dentro de un vehículo
 *   aviso: una tarjeta de < 110 px por su lado corto (el texto se lee mal)
 *
 * Uso: node scripts/reconstruccion_encuadre.js HF_DIR SALIDA.json   (HF_DIR: el proyecto que arma `reconstruccion.py hf`)
 * Salida: 0 sin fallas · 1 con fallas · 2 uso incorrecto.
 */
const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");

const [, , HF, SALIDA] = process.argv;
if (!HF || !SALIDA) {
  console.error("uso: node scripts/reconstruccion_encuadre.js HF_DIR SALIDA.json");
  process.exit(2);
}
const TIPOS = { ".html": "text/html", ".js": "application/javascript", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png",
  ".woff2": "font/woff2", ".json": "application/json", ".css": "text/css" };
const BASE = "http://fichas.local/";
const cruza = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
const area = (a) => Math.max(0, a[2] - a[0]) * Math.max(0, a[3] - a[1]);

(async () => {
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  const errores = [];
  page.on("pageerror", (e) => errores.push(String(e)));
  await page.route("**", (route) => {
    const url = route.request().url();
    if (!url.startsWith(BASE)) return route.abort();
    const f = path.join(HF, decodeURIComponent(url.slice(BASE.length).split("?")[0]) || "index.html");
    if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: "" });
    route.fulfill({ status: 200, body: fs.readFileSync(f), headers: { "content-type": TIPOS[path.extname(f)] || "application/octet-stream" } });
  });
  await page.goto(BASE + "index.html");
  try {
    await page.waitForFunction(() => window.__fichasLista === true, null, { timeout: 180000 });
  } catch (e) {
    console.error("el motor no terminó de armar la escena: " + (errores.join(" | ") || e.message));
    await browser.close();
    process.exit(1);
  }
  const E = await page.evaluate(() => ({ tomas: window.ESCENA.tomas, pasos: window.ESCENA.pasos, segura: window.ESCENA.segura, ataque: window.ESCENA.ataque }));
  const fallas = [], avisos = [], vistas = new Set();
  const una = (lista, clave, msg) => { if (!vistas.has(clave)) { vistas.add(clave); lista.push(msg); } };
  const [x0, y0, x1, y1] = E.segura, TOL = 8;
  let n = 0;
  for (const tm of E.tomas) {
    const ts = new Set([Math.min(tm.ini + 0.3, (tm.ini + tm.fin) / 2), (tm.ini + tm.fin) / 2, tm.fin - 0.05]);
    for (const p of E.pasos) if (p.t >= tm.ini && p.t < tm.fin) ts.add(Math.min(tm.fin - 0.05, (p.t1 || p.t) + 0.5));
    for (const t of [...ts].sort((a, b) => a - b)) {
      const m = await page.evaluate((tt) => window.__encuadre(tt), t);
      n++;
      const at = `${tm.id} @ ${t.toFixed(2)} s`;
      const final = t >= tm.fin - 0.06;
      // una pieza se mide quieta: ni mientras va, cae o se traza (hasta 0.3 s después); con la cámara que sigue, solo al final
      const quieta = (id) => !E.pasos.some((p) => p.pieza === id && ["va", "entra", "frena", "pasa_a"].includes(p.hace) && t >= p.t - 0.05 && t < (p.t1 || p.t + 0.4) + 0.3);
      for (const q of m.piezas) {
        const [a, b, c, d] = q.rect;
        if (q.mira && (!tm.sigue || final) && quieta(q.id) && (a < x0 - TOL || b < y0 - TOL || c > x1 + TOL || d > y1 + TOL))
          una(fallas, "E1" + tm.id + q.id, `E1 ${at}: «${q.id}» se sale de la franja segura (${a.toFixed(0)},${b.toFixed(0)})–(${c.toFixed(0)},${d.toFixed(0)}) px; franja (${x0},${y0})–(${x1},${y1})`);
        if (q.tipo === "foto" && Math.min(c - a, d - b) < 240 && c > 0 && a < 1080 && d > 0 && b < 1920)
          una(fallas, "E4" + tm.id + q.id, `E4 ${at}: la foto «${q.id}» se ve de ${Math.min(c - a, d - b).toFixed(0)} px por su lado corto (≥ 240)`);
        if (q.tipo === "tarjeta" && Math.min(c - a, d - b) < 110)
          una(avisos, "T" + tm.id + q.id, `${at}: la tarjeta «${q.id}» se ve de ${Math.min(c - a, d - b).toFixed(0)} px por su lado corto (el texto se lee mal)`);
        if (q.dentro && E.ataque !== null && t >= E.ataque)
          una(fallas, "E6" + tm.id + q.id, `E6 ${at}: «${q.id}» se ve dentro de un vehículo después del ataque`);
      }
      const suelo = m.piezas.filter((q) => !q.dentro && !q.ruta && quieta(q.id) && !["aro", "linea", "ruta"].includes(q.tipo));
      for (let i = 0; i < suelo.length; i++) for (let j = i + 1; j < suelo.length; j++) {
        const A = suelo[i], B = suelo[j];
        if (A.sobre === B.id || B.sobre === A.id) continue;
        const k = cruza(A.suelo, B.suelo) / Math.max(1e-6, Math.min(area(A.suelo), area(B.suelo)));
        if (k > 0.2) una(fallas, "E5" + tm.id + [A.id, B.id].sort(), `E5 ${at}: «${A.id}» y «${B.id}» se encaraman (${Math.round(k * 100)} % de la huella)`);
      }
      for (let i = 0; i < m.rotulos.length; i++) {
        const r = m.rotulos[i], [a, b, c, d] = r.rect;
        if (a < 30 || c > 1050 || b < 440 || d > 1350)
          una(fallas, "E3" + tm.id + r.id + r.texto, `E3 ${at}: el rótulo «${r.texto}» queda fuera de la pantalla útil (${a.toFixed(0)},${b.toFixed(0)})–(${c.toFixed(0)},${d.toFixed(0)})`);
        for (let j = i + 1; j < m.rotulos.length; j++)
          if (cruza(r.rect, m.rotulos[j].rect) > 30)
            una(fallas, "E2" + tm.id + [r.texto, m.rotulos[j].texto].sort(), `E2 ${at}: los rótulos «${r.texto}» y «${m.rotulos[j].texto}» se tapan`);
      }
    }
  }
  await browser.close();
  if (errores.length) fallas.push("el motor dio errores: " + errores.join(" | "));
  fs.writeFileSync(SALIDA, JSON.stringify({ muestras: n, fallas, avisos }, null, 1) + "\n");
  for (const a of avisos) console.log("AVISO " + a);
  for (const f of fallas) console.log("FALLA " + f);
  console.log(`encuadre: ${n} muestras · ${fallas.length ? fallas.length + " fallas" : "0 fallas"}`);
  process.exit(fallas.length ? 1 : 0);
})();
