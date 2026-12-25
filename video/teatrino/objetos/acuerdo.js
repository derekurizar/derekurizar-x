// Objeto del teatrino: «acuerdo», el documento que se firma: un montón de hojas blancas sobre la mesa (acostado: la cara
// mira a +y y el título queda hacia −z; el ancho de la hoja = 1 unidad). Es una MAQUETA del documento, no una copia: se
// leen el título, una línea y los dos rótulos de firma; el resto del cuerpo son renglones sin texto, y las rúbricas son
// trazos genéricos de pluma que no imitan ninguna firma.
//   · firmar    (0 … 1) traza las rúbricas: primero la columna del Gobierno y luego la de la URNG;
//   · subrayar  (0 … 1) subraya la línea que se lee, de izquierda a derecha, en el color de acento.
// Contrato de un objeto: arma(T, kit, opciones) → { grupo, reposo?, acciones? }  (ver objetos/cubesat.js).
// Colores solo por variables (kit.color / kit.css): las pone scripts/teatrino.py desde la ficha del catálogo.

const LARGO = 1.5;                                          // el largo de la hoja, en anchos
const HOJAS = 11, PASO = 0.0118, GRUESO = 0.0074;           // el montón: cuántas, cada cuánto y qué tan gruesas (exagerado: se cuentan)
const ALTO = HOJAS * PASO;                                  // del pie del montón a la cara de la hoja de arriba
const CITA = ["más de tres décadas de", "enfrentamiento armado"], CITA_Y = [0.79, 0.868], CITA_ANCHO = 0.548;
const RAYA_Y = 1.318, COLUMNAS = [["GOBIERNO", 0.29], ["URNG", 0.71]], MEDIA = 0.17;
const tope = (x, a, b) => Math.min(b, Math.max(a, x));
const suave = (a, b, x) => { const t = tope((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// lo que la hoja de arriba se levanta en (x, y), en anchos desde su esquina de arriba a la izquierda: un vientre leve y
// la esquina de abajo a la derecha, que ya se pasó muchas veces
function alza(x, y) {
  const q = Math.max(0, 0.46 - ((1 - x) + (LARGO - y)) / Math.SQRT2) / 0.46;
  const p = Math.max(0, 0.3 - ((1 - x) + y) / Math.SQRT2) / 0.3;
  return 0.085 * q * q + 0.03 * p * p + 0.011 * Math.sin(Math.PI * tope(x, 0, 1)) * (0.6 + 0.4 * Math.sin(y * 2.6 + 0.4));
}

// una hoja: la cara de arriba (una malla que se curva), el envés y sus cuatro cantos
function hojaDe(T, nivel, k, giro, dx, dz, sombra, luz) {
  const NX = 56, NZ = 84, pos = [], uv = [], col = [], ix = [], c = Math.cos(giro), s = Math.sin(giro);
  const punto = (x, y, baja) => {
    const X = x - 0.5, Z = y - LARGO / 2;
    return [X * c - Z * s + dx, nivel - baja + alza(x, y) * k, X * s + Z * c + dz];
  };
  for (const baja of [0, GRUESO]) for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
    const x = i / NX, y = j / NZ * LARGO, l = baja ? 0.6 : luz * (1 - sombra * suave(0, 0.05, alza(x, y)));
    pos.push(...punto(x, y, baja)); uv.push(x, 1 - y / LARGO); col.push(l, l, l);
  }
  const n = (NX + 1) * (NZ + 1);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const a = j * (NX + 1) + i, b = a + 1, d = a + NX + 1, e = d + 1;
    ix.push(a, d, b, b, d, e, n + a, n + b, n + d, n + b, n + e, n + d);
  }
  const cara = new T.BufferGeometry();
  cara.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); cara.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); cara.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  cara.setIndex(ix); cara.computeVertexNormals();
  const q = [], qi = [], vuelta = [];
  for (let i = 0; i <= NX; i++) vuelta.push([i / NX, LARGO]);
  for (let j = NZ; j >= 0; j--) vuelta.push([1, j / NZ * LARGO]);
  for (let i = NX; i >= 0; i--) vuelta.push([i / NX, 0]);
  for (let j = 0; j <= NZ; j++) vuelta.push([0, j / NZ * LARGO]);
  for (const [x, y] of vuelta) q.push(...punto(x, y, 0), ...punto(x, y, GRUESO));
  for (let i = 0; i + 1 < vuelta.length; i++) { const a = i * 2; qi.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  const canto = new T.BufferGeometry();
  canto.setAttribute("position", new T.Float32BufferAttribute(q, 3)); canto.setIndex(qi); canto.computeVertexNormals();
  return { cara, canto };
}

// ── lo impreso ───────────────────────────────────────────────────────────────────────────────────────────────────────
const letra = (g, peso, px, ancho) => { g.font = peso + " " + px + "px Archivo"; g.fontStretch = ancho || "normal"; };
function imprime(g, n, kit) {                               // la lámina es cuadrada; la hoja, no: se dibuja en anchos de hoja
  const r = kit.azar(1996), tinta = kit.css("--obj-tinta"), gris = kit.css("--obj-renglon");
  g.fillStyle = kit.css("--obj-papel"); g.fillRect(0, 0, n, n);
  g.setTransform(n / 1000, 0, 0, n / 1000 / LARGO, 0, 0);
  g.fillStyle = gris;                                       // la fibra del papel, apenas
  for (let i = 0; i < 5200; i++) { g.globalAlpha = 0.03 + r() * 0.06; g.fillRect(r() * 1000, r() * 1000 * LARGO, 1 + r() * 5, 0.8 + r()); }
  g.globalAlpha = 1; g.textAlign = "center"; g.textBaseline = "alphabetic";
  g.fillStyle = tinta;
  const titulo = ["ACUERDO DE PAZ", "FIRME Y DURADERA"];    // tan ancho que, con la hoja a sangre, cabe entero en la zona segura
  letra(g, 850, 100, "extra-condensed");
  const px = 565 / g.measureText(titulo[1]).width * 100;
  letra(g, 850, px, "extra-condensed");
  titulo.forEach((t, i) => g.fillText(t, 500, 484 - (1 - i) * px * 0.97));
  g.fillRect(440, 516, 120, 4);
  // el cuerpo: renglones de «palabras» sin texto, justificados salvo el último de cada párrafo
  const parrafo = (y0, filas, ultimo) => {
    g.strokeStyle = gris; g.lineWidth = 12; g.lineCap = "round";
    for (let f = 0; f < filas; f++) {
      const y = y0 + f * 37, x1 = 880 * (f === filas - 1 ? ultimo : 1);
      let x = f ? 120 : 172;
      g.beginPath();
      while (x < x1 - 6) {
        let b = x + 26 + r() * r() * 118; if (x1 - b < 46) b = x1;
        g.moveTo(x + 6, y); g.lineTo(b - 6, y); x = b + 13;
      }
      g.stroke();
    }
  };
  parrafo(572, 5, 0.62);
  parrafo(938, 6, 0.74);
  g.fillStyle = tinta; letra(g, 680, 100, "semi-condensed");   // también cabe entera de cerca
  letra(g, 680, CITA_ANCHO * 1000 / Math.max(...CITA.map((t) => g.measureText(t).width)) * 100, "semi-condensed");
  const filas = CITA.map((t) => g.measureText(t).width / 1000);   // de dónde a dónde va cada fila de la línea que se lee
  CITA.forEach((t, i) => g.fillText(t, 500, CITA_Y[i] * 1000));
  letra(g, 750, 40, "semi-condensed"); g.letterSpacing = "3px";
  for (const [rotulo, x] of COLUMNAS) {
    g.fillRect((x - MEDIA) * 1000, RAYA_Y * 1000, MEDIA * 2000, 4);
    g.fillText(rotulo, x * 1000, RAYA_Y * 1000 + 54);
  }
  g.letterSpacing = "0px";
  g.setTransform(1, 0, 0, 1, 0, 0);
  return filas;
}

// ── la pluma: cintas sobre la hoja, que se dibujan hasta donde diga la acción ────────────────────────────────────────
function cintaDe(T, pts, ancho, h) {                        // pts: [x, y, presión] en anchos de hoja; h: a qué altura
  const p = (i) => pts[tope(i, 0, pts.length - 1)], s = [], pos = [], no = [], ix = [];
  for (let i = 0; i + 1 < pts.length; i++) for (let k = 0; k < 40; k++) {
    const t = k / 40, a = p(i - 1), b = p(i), c = p(i + 1), d = p(i + 2);
    s.push([0, 1, 2].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)));
  }
  s.push(pts[pts.length - 1].slice());
  const largo = [0];
  s.forEach((q, i) => {
    const a = s[Math.max(0, i - 1)], b = s[Math.min(s.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = ancho * tope(q[2], 0.2, 1.4) / 2;
    if (i) largo.push(largo[i - 1] + Math.hypot(q[0] - s[i - 1][0], q[1] - s[i - 1][1]));
    for (const m of [-1, 1]) {
      const x = q[0] - (b[1] - a[1]) / l * w * m, y = q[1] + (b[0] - a[0]) / l * w * m;
      pos.push(x - 0.5, ALTO + alza(x, y) + h, y - LARGO / 2); no.push(0, 1, 0);
    }
    if (i) { const o = i * 2; ix.push(o - 2, o - 1, o, o, o - 1, o + 1); }
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); geo.setAttribute("normal", new T.Float32BufferAttribute(no, 3)); geo.setIndex(ix);
  const total = largo[largo.length - 1];
  return { geo, hasta(k) { let i = 0; while (i < largo.length - 1 && largo[i + 1] <= total * k + 1e-9) i++; geo.setDrawRange(0, i * 6); } };
}
// dos garabatos de pluma, en la caja de su columna (x de 0 a 1; y desde la raya hacia arriba): ondas y lazos, sin letras
const RUBRICAS = [
  [[0.03, 0.3, 0.5], [0.12, 0.72, 0.8], [0.22, 1.02, 0.7], [0.25, 0.8, 1], [0.17, 0.3, 1.2], [0.17, 0.06, 1], [0.26, 0.2, 0.6], [0.35, 0.52, 0.6], [0.37, 0.3, 1.1], [0.38, 0.12, 0.9], [0.46, 0.3, 0.6], [0.52, 0.48, 0.7],
    [0.53, 0.26, 1.1], [0.56, 0.12, 0.8], [0.63, 0.28, 0.6], [0.68, 0.42, 0.7], [0.69, 0.22, 1], [0.75, 0.13, 0.7], [0.86, 0.3, 0.6], [0.99, 0.56, 0.5], [0.94, 0.66, 0.6], [0.74, 0.3, 0.9], [0.45, -0.1, 0.9], [0.2, -0.2, 0.4]],
  [[0.02, 0.5, 0.5], [0.08, 0.62, 0.7], [0.1, 0.3, 1.2], [0.14, 0.14, 0.9], [0.22, 0.44, 0.6], [0.26, 0.6, 0.7], [0.27, 0.32, 1.2], [0.32, 0.14, 0.8], [0.4, 0.4, 0.6], [0.44, 0.52, 0.7], [0.46, 0.28, 1.1], [0.52, 0.16, 0.7],
    [0.64, 0.5, 0.6], [0.78, 0.98, 0.7], [0.88, 1.0, 0.9], [0.86, 0.66, 1.2], [0.7, 0.16, 1.1], [0.52, -0.12, 0.8], [0.4, -0.08, 0.6], [0.56, 0.06, 0.6], [0.8, 0.12, 0.8], [1.02, 0.34, 0.4]],
];

export default {
  id: "acuerdo",
  arma(T, kit) {
    const grupo = new T.Group(), r = kit.azar(29);
    let filas = null;
    const lamina = kit.textura(4096, (g) => { filas = imprime(g, 4096, kit); });
    lamina.anisotropy = 16;
    const papel = { roughness: 0.94, metalness: 0, vertexColors: true, envMapIntensity: 0.62 };
    const impresa = new T.MeshStandardMaterial(Object.assign({ map: lamina }, papel));
    const blanca = new T.MeshStandardMaterial(Object.assign({ color: kit.color("--obj-papel") }, papel));
    const canto = [0, 1, 2].map((i) => new T.MeshStandardMaterial({ color: kit.color("--obj-canto").lerp(kit.color("--obj-papel"), i * 0.35), roughness: 0.96, metalness: 0, envMapIntensity: 0.62, side: T.DoubleSide }));
    for (let i = 0; i < HOJAS; i++) {
      const arriba = i === HOJAS - 1, bajo = HOJAS - 1 - i, k = Math.pow(0.52, bajo), suelta = arriba ? 0 : 1;   // cada hoja sigue a la de encima un poco menos
      const h = hojaDe(T, (i + 1) * PASO, k, suelta * (r() - 0.5) * 0.017, suelta * (r() - 0.5) * 0.017, suelta * (r() - 0.5) * 0.02, arriba ? 0 : bajo === 1 ? 0.5 : 0, arriba ? 1 : bajo === 1 ? 0.92 : 0.62);
      grupo.add(new T.Mesh(h.cara, arriba ? impresa : blanca), new T.Mesh(h.canto, canto[Math.floor(r() * 3)]));
    }
    // lo que se ve entre hoja y hoja: sombra
    const hueco = new T.Mesh(new T.BoxGeometry(0.972, ALTO - PASO, LARGO - 0.028), new T.MeshStandardMaterial({ color: kit.color("--obj-hueco"), roughness: 1, metalness: 0, envMapIntensity: 0.3 }));
    hueco.position.y = (ALTO - PASO) / 2; grupo.add(hueco);

    const encima = { roughness: 0.7, metalness: 0, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
    const pluma = new T.MeshStandardMaterial(Object.assign({ color: kit.color("--obj-pluma") }, encima));
    const marca = new T.MeshStandardMaterial(Object.assign({ color: kit.color("--acento") }, encima));
    const firmas = RUBRICAS.map((q, i) => cintaDe(T, q.map(([x, y, w]) => [COLUMNAS[i][1] + (x - 0.5) * MEDIA * 1.76, RAYA_Y - 0.018 - y * 0.125, w]), 0.0082, 0.0012));
    const rayas = filas.map((w, i) => cintaDe(T, [0, 0.25, 0.5, 0.75, 1].map((t) => [0.5 + (t - 0.5) * (w + 0.012), CITA_Y[i] + 0.0215, 1]), 0.0145, 0.001));
    for (const c of firmas) { const m = new T.Mesh(c.geo, pluma); m.frustumCulled = false; grupo.add(m); }
    for (const c of rayas) { const m = new T.Mesh(c.geo, marca); m.frustumCulled = false; grupo.add(m); }
    for (const o of grupo.children) o.position.y -= ALTO / 2;   // centrado en el origen

    const ponFirmas = (k) => { firmas[0].hasta(tope(k / 0.48, 0, 1)); firmas[1].hasta(tope((k - 0.52) / 0.48, 0, 1)); };
    const ponRaya = (k) => {                                // una fila y luego la otra, al mismo paso
      const total = filas[0] + filas[1]; let va = k * total;
      rayas.forEach((c, i) => { c.hasta(tope(va / filas[i], 0, 1)); va -= filas[i]; });
    };
    const tramo = (d, u) => { const de = d.de == null ? 0 : d.de, a = d.a == null ? 1 : d.a; return de + (a - de) * u; };
    ponFirmas(1); ponRaya(0);
    return {
      grupo,
      reposo() { ponFirmas(1); ponRaya(0); },
      acciones: {
        firmar(u, d) { ponFirmas(tramo(d, u)); },
        subrayar(u, d) { ponRaya(tramo(d, u)); },
      },
    };
  },
};
