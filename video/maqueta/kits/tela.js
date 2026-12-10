// Kit «tela» (video/maqueta/kits/): los MOTIVOS de una tela tejida. Un tejido es una cuadrícula, así que una prenda es
// una malla de celdas (MAQ.FORMA.malla con `motivo`) y cada celda toma su color de una de estas funciones: no hay
// texturas. Publica MAQ.TELA. Cada motivo es (u, v, p) → THREE.Color: u = la vuelta (0 atrás, 0.5 al frente), v = el
// avance a lo largo de la prenda y p = [x, y, z] del centro de la celda en METROS (las franjas se miden en metros para
// que una faja de 6 cm mida 6 cm en cualquier cuerpo). Los colores llegan ya resueltos (THREE.Color de MAQ.FORMA.color).
// Puro: el desorden del jaspe sale de un hash de la celda, nunca del azar.
(function (MAQ) {
  const fr = (x) => x - Math.floor(x);
  const hash2 = (a, b) => { let h = Math.imul((a | 0) + 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x7f4a7c15, 0xc2b2ae35); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return (h >>> 0) / 4294967296; };
  // en qué tramo de una lista [[ancho, color], …] cae x (0–1 del periodo)
  const tramo = (lista, x) => { let tot = 0; for (const b of lista) tot += b[0]; let a = fr(x) * tot; for (const b of lista) { if (a < b[0]) return b[1]; a -= b[0]; } return lista[lista.length - 1][1]; };
  const M = {
    liso: (c) => () => c,
    // franjas horizontales que se repiten cada `periodo` metros de altura: [[ancho relativo, color], …]
    franjas: (lista, periodo, desde = 0) => (u, v, p) => tramo(lista, (p[1] - desde) / periodo),
    // rayas a lo largo de la prenda: `n` repeticiones en la vuelta
    rayas: (lista, n, fase = 0) => (u) => tramo(lista, u * n + fase),
    // cuadros: rayas y franjas cruzadas; donde se cruzan manda `cruce`
    cuadros: (fondo, linea, cruce, n, periodo, ancho = 0.25) => (u, v, p) => { const a = fr(u * n) < ancho, b = fr(p[1] / periodo) < ancho; return a && b ? cruce : a || b ? linea : fondo; },
    // jaspe (ikat): rayas claras partidas en trazos cortos, corridos de una raya a otra, sobre el fondo
    jaspe: (fondo, claro, n, periodo, densidad = 0.5) => (u, v, p) => { const k = Math.floor(u * n), y = Math.floor(p[1] / periodo + hash2(k, 7) * 3);
      return fr(u * n) < 0.34 && hash2(k, y) < densidad ? claro : fondo; },
    // rombos: una red de rombos de `nu` por la vuelta y uno cada `periodo` metros; `colores` rota por rombo
    rombos: (fondo, colores, nu, periodo, grueso = 0.5) => (u, v, p) => { const a = u * nu, b = p[1] / periodo, x = fr(a) - 0.5, y = fr(b) - 0.5, d = Math.abs(x) + Math.abs(y);
      if (d > grueso) return fondo; const k = Math.floor(a) + 3 * Math.floor(b); return colores[((k % colores.length) + colores.length) % colores.length]; },
    // zigzag: una línea quebrada de `nu` dientes por la vuelta, `alto` metros de alto, entre y0 y y0 + alto
    zigzag: (fondo, linea, nu, y0, alto, grueso = 0.3) => (u, v, p) => { const t = Math.abs(fr(u * nu) - 0.5) * 2, y = (p[1] - y0) / alto; return y >= 0 && y <= 1 && Math.abs(y - t) < grueso ? linea : fondo; },
    // por alturas: [[y0, y1, motivo], …] en metros; fuera de todas, `fondo` (un motivo o un color)
    porAltura: (zonas, fondo) => (u, v, p) => { for (const z of zonas) if (p[1] >= z[0] && p[1] < z[1]) return z[2](u, v, p); return typeof fondo === "function" ? fondo(u, v, p) : fondo; },
    // por la vuelta: [[u0, u1, motivo], …] (un panel al frente, una tira en los costados)
    porVuelta: (zonas, fondo) => (u, v, p) => { for (const z of zonas) if (u >= z[0] && u < z[1]) return z[2](u, v, p); return typeof fondo === "function" ? fondo(u, v, p) : fondo; },
    // motas: manchas sólidas de `tam` metros sobre el fondo (un color o un motivo); `lleno`: cuántas celdas llevan una
    motas: (fondo, mancha, tam, lleno = 0.7, radio = 0.3) => (u, v, p) => {
      const base = typeof fondo === "function" ? fondo(u, v, p) : fondo, gx = p[0] / tam, gy = p[1] / tam, gz = p[2] / tam;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
        const ix = Math.floor(gx) + a, iy = Math.floor(gy) + b, iz = Math.floor(gz) + c, k = (ix * 73856093) ^ (iy * 19349663) ^ (iz * 83492791);
        if (hash2(k, 9) > lleno) continue;
        const d = Math.hypot(gx - (ix + 0.25 + 0.5 * hash2(k, 1)), gy - (iy + 0.25 + 0.5 * hash2(k, 2)), gz - (iz + 0.25 + 0.5 * hash2(k, 3)));
        if (d < radio * (0.7 + 0.5 * hash2(k, 4))) return mancha;
      }
      return base;
    },
    // rosetas (la piel del jaguar): manchas en anillo roto con un punto dentro, de `tam` metros, sobre el fondo (un color
    // o un motivo: el lomo más oscuro que el vientre). `plano(u, v, p) → [a, b]` en metros las tiende SOBRE la piel (cada
    // celda lleva la suya entera); sin él van por el espacio y la piel solo corta algunas
    rosetas: (fondo, mancha, tam, lleno = 0.9, plano = null) => (u, v, p) => {
      const base = typeof fondo === "function" ? fondo(u, v, p) : fondo, q = plano ? plano(u, v, p) : null;
      const gx = (q ? q[0] : p[0]) / tam, gy = (q ? q[1] : p[1]) / tam, gz = q ? 0 : p[2] / tam;
      let mejor = 9, kc = 0, ex = 0, ey = 0;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = q ? 0 : -1; c <= (q ? 0 : 1); c++) {
        const ix = Math.floor(gx) + a, iy = Math.floor(gy) + b, iz = Math.floor(gz) + c, k = (ix * 73856093) ^ (iy * 19349663) ^ (iz * 83492791);
        const cx = ix + 0.3 + 0.4 * hash2(k, 1), cy = iy + 0.3 + 0.4 * hash2(k, 2), cz = q ? 0 : iz + 0.3 + 0.4 * hash2(k, 3);
        const d = Math.hypot(gx - cx, gy - cy, gz - cz); if (d < mejor) { mejor = d; kc = k; ex = gx - cx; ey = gy - cy; }
      }
      if (hash2(kc, 9) > lleno) return base;
      const r = 0.3 + 0.1 * hash2(kc, 4);
      if (mejor < 0.075 && hash2(kc, 6) < 0.8) return mancha;           // el punto de adentro
      if (mejor > r * 0.6 && mejor < r) return fr(Math.atan2(ey, ex) / 6.283 + hash2(kc, 5)) < 0.78 ? mancha : base;   // el anillo, roto
      return base;
    },
  };
  MAQ.TELA = M;
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
