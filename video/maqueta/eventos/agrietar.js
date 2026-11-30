// Evento «agrietar» (ficha: agrietar.json; reglas: scripts/maqueta_tipos/agrietar.py): una tubería enterrada gotea, la
// tierra se moja y se abre una grieta que corre entre las casas de una pieza (pensado para `barrancopuente`).
// Sin texto ni cifras en el 3D: ilustra; el ancho de la grieta se EXAGERA para que se lea (la ficha lo dice).
// - LA FUGA (`fuga`): una zanja corta con el tubo a la vista y un collarín que gotea; una mancha húmeda crece desde ahí.
// - LA GRIETA: nace en la fuga y avanza por el rumbo, esquivando las casas (las celdas donde la pieza dibujó algo en pie),
//   con labios de tierra removida, quiebres y ramales cortos que se abren cuando el frente pasa.
// - EL MURO (`muro`): un muro de block perpendicular a la grieta, que se parte en escalera cuando el frente lo cruza: una
//   mitad baja y se ladea unos centímetros (exagerados).
// - LAS CASAS: las que la pieza dibujó cerca del trazo (lo que está en pie sobre el suelo, agrupado por cercanía) se
//   contornean en el acento cuando el frente pasa junto a ellas (`marcadas`, las más cercanas); `vacias` de ellas se
//   apagan (se oscurecen sus colores, también las ventanas encendidas de noche) y de `salen` de esas sale una figura con
//   un bulto al hombro que se aleja de la grieta y se queda quieta. La gente de la pieza sigue en lo suyo.
// Seek puro: todo sale de t (lo fijo se arma en `armar`, copiando los colores originales); el azar es ctx.hash. Dibuja en
// `en` (después de las piezas: si una pieza reescribe sus colores cada cuadro, lo apagado se impone).
(function (MAQ) {
  const CEL = 1.5, EXA = 5;            // m: la celda con que se agrupa lo que está en pie; × del ancho y del corrimiento del muro
  const liso = (a, b, x) => { if (a === b) return x >= b ? 1 : 0; const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const cl01 = (x) => Math.min(1, Math.max(0, x));
  const frente = (x) => liso(0.15, 0.65, x);                       // la misma cuenta que agrietar.py
  const invFrente = (f) => { let a = 0, b = 1; for (let k = 0; k < 30; k++) { const m = (a + b) / 2; if (frente(m) < f) a = m; else b = m; } return (a + b) / 2; };
  const SRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

  // lo que está en pie de las piezas: mallas fijas (sin matriz propia), ni cielo, ni cintas, ni lo instanciado
  function candidatas(ctx) {
    const { THREE, scene } = ctx, out = [], I = new THREE.Matrix4();
    scene.updateMatrixWorld(true);
    scene.traverse((o) => {
      if (!(o.isMesh || o.isPoints) || o.isInstancedMesh || o.userData.cielo || o.userData.agrietar) return;
      const m = o.material, g = o.geometry;
      if (!g || !g.attributes || !g.attributes.position || g.attributes.position.isInterleavedBufferAttribute) return;
      if (Array.isArray(m) || (m && m.uniforms && (m.uniforms.uAncho || m.uniforms.uS))) return;
      if (o.isPoints && !(m && m.blending === THREE.AdditiveBlending)) return;
      if (!o.matrixWorld.equals(I)) return;
      out.push(o);
    });
    return out;
  }

  function preparar(ctx, e, ie) {
    const { THREE, malla, tonos, lin, COL, ES, hash, scene, metros, sombra } = ctx;
    const M = metros(1), noche = !!ES.noche, oscuro = ES.modo === 1;
    const hm = (i, k) => hash(i + 3001 * (ie + 1) + (e.semilla | 0) * 131 + 19, k);
    const alt = (x, y) => ctx.altura(x, y);
    const r0 = e.rumbo * Math.PI / 180, ux = Math.cos(r0), uy = Math.sin(r0);
    const L = Math.max(4 * M, e.largo), O = [e.fx, e.fy];
    const marcar = (o) => { o.userData.agrietar = true; return o; };

    // ================= 1. lo que está en pie cerca del trazo
    // m502: si la pieza PUBLICA sus casas (ctx.casas[pieza]: centro, caja, rumbo, alto y sus vértices), se usan esas y nadie
    // adivina nada. Si no (una pieza que aún no las publica), lo de antes: celdas de CEL m con lo que dibujó en pie.
    const cx0 = O[0] + ux * L / 2, cy0 = O[1] + uy * L / 2, R = L / 2 + 30 * M, CL = CEL * M;
    const PUB = ((ctx.casas && ctx.casas[e.pieza]) || []).filter((c) => Math.abs(c.x - cx0) <= R && Math.abs(c.y - cy0) <= R), hayPub = PUB.length > 0;
    const enCasa = (c, x, y, mg) => { const dx = x - c.x, dy = y - c.y, ca = Math.cos(c.rumbo), sa = Math.sin(c.rumbo);
      return Math.abs(dx * ca + dy * sa) <= c.la / 2 + mg && Math.abs(-dx * sa + dy * ca) <= c.lb / 2 + mg; };
    const kc = (i, j) => i * 100003 + j;
    const celdas = new Map();
    const mallas = hayPub ? [] : candidatas(ctx);
    mallas.forEach((o, mi) => {
      const p = o.geometry.attributes.position.array;
      for (let q = 0; q < p.length / 3; q++) {
        const X = p[q * 3], Yn = -p[q * 3 + 2];
        if (Math.abs(X - cx0) > R || Math.abs(Yn - cy0) > R) continue;
        const h = (p[q * 3 + 1] - alt(X, Yn)) / M;
        if (h < 0.6 || h > 8) continue;                        // casas de 1–2 plantas (ni cables altos ni el puente)
        const i = Math.floor(X / CL), j = Math.floor(Yn / CL), k = kc(i, j);
        let c = celdas.get(k); if (!c) { c = { i, j, v: [], hmin: Infinity, hmax: -Infinity }; celdas.set(k, c); }
        c.v.push(mi, q); c.hmin = Math.min(c.hmin, h); c.hmax = Math.max(c.hmax, h);
      }
    });
    for (const [k, c] of celdas) if (c.hmin > 1.6) celdas.delete(k);                 // lo que no baja al suelo: cables, aleros sueltos
    const ocupa = hayPub ? (x, y) => PUB.some((c) => enCasa(c, x, y, 0.5 * CL)) : (x, y) => celdas.has(kc(Math.floor(x / CL), Math.floor(y / CL)));

    // ================= 2. el trazo: pasos de 1 m desde la fuga, esquivando lo que está en pie, sin alejarse del eje
    const ruido1 = (s, k) => { const f = Math.floor(s), t = s - f, a = hm(f, k), b = hm(f + 1, k); return a + (b - a) * t * t * (3 - 2 * t); };
    const P = [[O[0], O[1], 0]];
    {
      let x = O[0], y = O[1], s = 0, h = r0;
      const st = 1.0 * M, offs = [0, 0.22, -0.22, 0.44, -0.44, 0.66, -0.66, 0.9, -0.9];
      let guard = 0;
      while (s < L && guard++ < 2000) {
        const lat = (x - O[0]) * -uy + (y - O[1]) * ux;
        const base = r0 + 0.5 * (ruido1(s / (8 * M), 1) - 0.5) - Math.max(-1, Math.min(1, lat / (0.2 * L))) * 0.55;
        let best = base;
        for (const d of offs) {
          const a = base + d, x1 = x + Math.cos(a) * st, y1 = y + Math.sin(a) * st, x2 = x + Math.cos(a) * 2.2 * st, y2 = y + Math.sin(a) * 2.2 * st;
          if (!ocupa(x1, y1) && !ocupa(x2, y2)) { best = a; break; }
        }
        h = h + Math.atan2(Math.sin(best - h), Math.cos(best - h)) * 0.7;
        x += Math.cos(h) * st; y += Math.sin(h) * st; s += st;
        P.push([x, y, s]);
      }
    }
    // el quiebre fino: cada nodo se corre un poco a un lado (zigzag)
    const N = P.length;
    for (let k = 1; k < N - 1; k++) {
      const a = P[k - 1], b = P[k + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = (hm(k, 2) - 0.5) * 0.45 * M;
      P[k][0] += -(b[1] - a[1]) / l * w; P[k][1] += (b[0] - a[0]) / l * w;
    }
    const nor = (k) => { const a = P[Math.max(0, k - 1)], b = P[Math.min(N - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
    const W0 = Math.min(1.4, Math.max(0.22, e.ancho_cm / 100 * EXA)) * M / 2;           // medio ancho (exagerado)
    const LS = P[N - 1][2];

    // ================= 3. las casas: grupos de celdas en pie (8 vecinas), con su caja orientada
    const visto = new Set(), casas = [];
    for (const [k0, c0] of celdas) {
      if (visto.has(k0)) continue;
      const comp = [], cola = [c0]; visto.add(k0);
      while (cola.length) {
        const c = cola.pop(); comp.push(c);
        for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
          const kk = kc(c.i + di, c.j + dj), n = celdas.get(kk);
          if (n && !visto.has(kk)) { visto.add(kk); cola.push(n); }
        }
      }
      // un grupo grande (una fila pegada) se parte en trozos de 9 m
      const trozos = new Map();
      for (const c of comp) { const kk = kc(Math.floor(c.i * CEL / 9), Math.floor(c.j * CEL / 9)); (trozos.get(kk) || trozos.set(kk, []).get(kk)).push(c); }
      const grupos = comp.length * CEL * CEL > 120 ? [...trozos.values()] : [comp];
      for (const g of grupos) {
        let hmin = Infinity, hmax = -Infinity; const pts = [];
        for (const c of g) { hmin = Math.min(hmin, c.hmin); hmax = Math.max(hmax, c.hmax); for (let q = 0; q < c.v.length; q += 2) pts.push(c.v[q], c.v[q + 1]); }
        if (hmin > 1.6 || hmax < 1.8) continue;                     // lo que flota (un puente) o lo muy bajo
        // la caja orientada de menor área (giros de 5°)
        const xy = [];
        for (let q = 0; q < pts.length; q += 2) { const a = mallas[pts[q]].geometry.attributes.position.array; xy.push(a[pts[q + 1] * 3], -a[pts[q + 1] * 3 + 2]); }
        let best = null;
        for (let gd = 0; gd < 90; gd += 5) {
          const a = gd * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
          let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
          for (let q = 0; q < xy.length; q += 2) { const u = xy[q] * ca + xy[q + 1] * sa, v = -xy[q] * sa + xy[q + 1] * ca; a0 = Math.min(a0, u); a1 = Math.max(a1, u); b0 = Math.min(b0, v); b1 = Math.max(b1, v); }
          const ar = (a1 - a0) * (b1 - b0);
          if (!best || ar < best.ar) best = { ar, a, a0, a1, b0, b1 };
        }
        const la = (best.a1 - best.a0) / M, lb = (best.b1 - best.b0) / M;
        if (la < 2 || lb < 2 || la > 13 || lb > 13) continue;      // postes, árboles flacos, pedazos de muro
        const ca = Math.cos(best.a), sa = Math.sin(best.a), um = (best.a0 + best.a1) / 2, vm = (best.b0 + best.b1) / 2;
        const cx = um * ca - vm * sa, cy = um * sa + vm * ca;
        let dm = Infinity, km = 0;
        for (let k = 0; k < N; k++) { const d = Math.hypot(P[k][0] - cx, P[k][1] - cy); if (d < dm) { dm = d; km = k; } }
        casas.push({ cx, cy, a: best.a, la: la * M, lb: lb * M, hmax, pts, dist: dm, km, s: P[km][2] });
      }
    }
    if (hayPub) for (const c of PUB) {             // las casas publicadas: tal cual, con su distancia al trazo
      let dm = Infinity, km = 0;
      for (let k = 0; k < N; k++) { const d = Math.hypot(P[k][0] - c.x, P[k][1] - c.y); if (d < dm) { dm = d; km = k; } }
      casas.push({ cx: c.x, cy: c.y, a: c.rumbo, la: c.la, lb: c.lb, hmax: c.alto / M, partes: c.partes || [], dist: dm, km, s: P[km][2] });
    }
    casas.sort((p, q) => p.dist - q.dist);
    const marc = casas.filter((c) => c.dist < 22 * M).slice(0, Math.max(0, e.marcadas | 0));
    const orden = marc.map((c, i) => [hm(i, 30), i]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
    const nV = Math.min(marc.length, Math.max(0, e.vacias | 0));
    orden.slice(0, nV).forEach((i, r) => { marc[i].vacia = true; marc[i].rango = r; });

    // los tiempos de cada casa: cuándo el frente pasa junto a ella
    for (const c of marc) {
      c.xm = invFrente(cl01(c.s / Math.max(1e-6, LS))) + 0.03;
      if (c.vacia) c.xv = Math.max(c.xm + 0.08, 0.6 + 0.035 * c.rango);
    }

    // el contorno de cada casa marcada: las 12 aristas de su caja, un poco más grande
    const cAc = tonos.acento.clone();
    for (const c of marc) {
      const ca = Math.cos(c.a), sa = Math.sin(c.a), A = c.la / 2 + 0.15 * M, B = c.lb / 2 + 0.15 * M;
      const esq = [[-A, -B], [A, -B], [A, B], [-A, B]].map(([u, v]) => { const x = c.cx + u * ca - v * sa, y = c.cy + u * sa + v * ca; return [x, y, alt(x, y)]; });
      const gz = Math.min(...esq.map((q) => q[2])), top = gz + (c.hmax + 0.12) * M, pos = [];
      const P3 = (q, z) => [q[0], z, -q[1]];
      for (let k = 0; k < 4; k++) {
        const a = esq[k], b = esq[(k + 1) % 4];
        pos.push(...P3(a, top), ...P3(b, top));
        pos.push(...P3(a, a[2] + 0.06 * M), ...P3(b, b[2] + 0.06 * M));
        pos.push(...P3(a, a[2] + 0.06 * M), ...P3(a, top));
      }
      c.lin = ctx.aristas(pos, { color: cAc, px: 1.8, alfa: 0, orden: 7 });
    }

    // lo que se apaga de cada casa vacía: sus vértices (los altos y, de los bajos, los que están bajo un vértice alto: la
    // base de sus paredes), con su color original
    const apaga = [];
    for (const c of marc) if (c.vacia && c.partes) {      // m502: sus vértices los dice la pieza ({malla, desde, hasta})
      const lista = [];
      for (const pt of c.partes) {
        const col = pt.malla && pt.malla.geometry.attributes.color; if (!col || col.isInterleavedBufferAttribute || !(pt.hasta > pt.desde)) continue;
        const idx = []; for (let q = pt.desde; q < pt.hasta; q++) idx.push(q);
        const orig = new Float32Array(idx.length * 3);
        idx.forEach((q, n) => { orig[n * 3] = col.array[q * 3]; orig[n * 3 + 1] = col.array[q * 3 + 1]; orig[n * 3 + 2] = col.array[q * 3 + 2]; });
        lista.push({ col, idx, orig, aditivo: !!(pt.malla.material && pt.malla.material.blending === THREE.AdditiveBlending) });
      }
      apaga.push({ c, lista });
    }
    for (const c of marc) if (c.vacia && !c.partes) {
      const porMalla = new Map();
      for (let q = 0; q < c.pts.length; q += 2) (porMalla.get(c.pts[q]) || porMalla.set(c.pts[q], new Set()).get(c.pts[q])).add(c.pts[q + 1]);
      const lista = [];
      for (const [mi, set] of porMalla) {
        const o = mallas[mi], col = o.geometry.attributes.color;
        if (!col || col.isInterleavedBufferAttribute) continue;
        const p = o.geometry.attributes.position.array, xyk = new Set();
        for (const q of set) xyk.add(Math.round(p[q * 3] / (0.02 * M)) * 7919 + Math.round(p[q * 3 + 2] / (0.02 * M)));
        const ca = Math.cos(c.a), sa = Math.sin(c.a), A = c.la / 2 + 0.2 * M, B = c.lb / 2 + 0.2 * M, idx = [];
        for (let q = 0; q < p.length / 3; q++) {
          if (set.has(q)) { idx.push(q); continue; }
          const dx = p[q * 3] - c.cx, dy = -p[q * 3 + 2] - c.cy, u = dx * ca + dy * sa, v = -dx * sa + dy * ca;
          if (Math.abs(u) > A || Math.abs(v) > B) continue;
          if (xyk.has(Math.round(p[q * 3] / (0.02 * M)) * 7919 + Math.round(p[q * 3 + 2] / (0.02 * M)))) idx.push(q);
        }
        const orig = new Float32Array(idx.length * 3);
        idx.forEach((q, n) => { orig[n * 3] = col.array[q * 3]; orig[n * 3 + 1] = col.array[q * 3 + 1]; orig[n * 3 + 2] = col.array[q * 3 + 2]; });
        lista.push({ col, idx, orig, aditivo: !!(o.material && o.material.blending === THREE.AdditiveBlending) });
      }
      apaga.push({ c, lista });
    }

    // ================= 4. la grieta: segmentos con sus normales en los nodos (cinta continua) y ramales
    const cGr = tonos.asfalto.clone().lerp(tonos.linea, 0.2).multiplyScalar(oscuro ? 0.35 : 0.22);
    const cLab = lin(COL.tierra_media).lerp(tonos.arena, 0.25).multiplyScalar(oscuro ? 1.05 : noche ? 0.8 : 1.0);
    const cMoja = lin(COL.tierra_media).multiplyScalar(0.5).lerp(lin(COL.costa), 0.18).multiplyScalar(noche ? 0.7 : 1);
    const SEG = [];                                   // {a:[x,y,z], b, na:[nx,ny], nb, wa, wb, sa, sb, x0, lb (0 = principal)}
    const lev = 0.035 * M;
    const anchoEn = (s, k) => W0 * (0.55 + 0.45 * (1 - s / LS)) * liso(0, 2.5 * M, LS - s) * (0.65 + 0.7 * hm(k, 3)) + 0.03 * M;
    for (let k = 0; k + 1 < N; k++) {
      const a = P[k], b = P[k + 1];
      SEG.push({ a: [a[0], a[1], alt(a[0], a[1]) + lev], b: [b[0], b[1], alt(b[0], b[1]) + lev], na: nor(k), nb: nor(k + 1),
        wa: anchoEn(a[2], k), wb: anchoEn(b[2], k + 1), sa: a[2], sb: b[2], x0: 0, lb: 0, moja: 1 - liso(0.15 * LS, 0.45 * LS, a[2]) });
    }
    const NR = Math.min(14, Math.round(2 + LS / (9 * M)));
    for (let r = 0; r < NR; r++) {
      const kR = Math.min(N - 3, Math.max(2, Math.floor((0.08 + 0.85 * hm(r, 40)) * N)));
      const n0 = nor(kR), sg = hm(r, 41) < 0.5 ? 1 : -1, ang = (0.5 + 0.6 * hm(r, 42)) * sg;
      const tx = P[kR + 1][0] - P[kR - 1][0], ty = P[kR + 1][1] - P[kR - 1][1], tl = Math.hypot(tx, ty) || 1;
      const ca = Math.cos(ang), sa = Math.sin(ang), dx = (tx / tl) * ca - (ty / tl) * sa, dy = (tx / tl) * sa + (ty / tl) * ca;
      const Lb = (1.5 + 4.5 * hm(r, 43)) * M, nb = Math.max(2, Math.ceil(Lb / (0.8 * M)));
      const Q = [[P[kR][0], P[kR][1]]];
      for (let q = 1; q <= nb; q++) { const f = q / nb, w = (hm(r * 37 + q, 44) - 0.5) * 0.35 * M; Q.push([P[kR][0] + dx * Lb * f - dy * w, P[kR][1] + dy * Lb * f + dx * w]); }
      const qn = (q) => { const a = Q[Math.max(0, q - 1)], b = Q[Math.min(nb, q + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
      const w0 = anchoEn(P[kR][2], kR) * 0.6, x0 = invFrente(cl01(P[kR][2] / LS)) + 0.03 + 0.08 * hm(r, 45);
      for (let q = 0; q < nb; q++) {
        const a = Q[q], b = Q[q + 1];
        SEG.push({ a: [a[0], a[1], alt(a[0], a[1]) + lev], b: [b[0], b[1], alt(b[0], b[1]) + lev], na: qn(q), nb: qn(q + 1),
          wa: w0 * (1 - q / nb) + 0.02 * M, wb: w0 * (1 - (q + 1) / nb) + 0.02 * M, sa: Lb * q / nb, sb: Lb * (q + 1) / nb, x0, lb: Lb, moja: 0 });
      }
    }
    const NS = SEG.length;
    const tira = (orden, desfase) => {
      const g = new THREE.BufferGeometry(), pos = new Float32Array(NS * 12), col = new Float32Array(NS * 12), idx = new Uint32Array(NS * 6);
      for (let k = 0; k < NS; k++) idx.set([k * 4, k * 4 + 1, k * 4 + 2, k * 4 + 1, k * 4 + 3, k * 4 + 2], k * 6);
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
      const m = marcar(new THREE.Mesh(g, malla.material({ desfase }))); m.frustumCulled = false; m.renderOrder = orden; m.visible = false; scene.add(m);
      return { m, pos, col };
    };
    const labio = tira(4, 3), fondo = tira(5, 5);
    const lg = sombra(0, 1, 0);
    for (let k = 0; k < NS; k++) {
      const kk = 0.85 + 0.25 * hm(k, 5);
      for (let z = 0; z < 4; z++) { const o = k * 12 + z * 3; fondo.col[o] = cGr.r * lg * kk; fondo.col[o + 1] = cGr.g * lg * kk; fondo.col[o + 2] = cGr.b * lg * kk; }
    }

    // ================= 5. la fuga: zanja, tubo, collarín que gotea, agua en la zanja y la mancha húmeda
    let fuga = null;
    if (e.fuga) {
      const acc = malla.nueva();
      const n0 = nor(0), vx = n0[0], vy = n0[1];                    // la zanja va a lo ancho de la grieta
      const zA = alt(O[0], O[1]);
      const box = (cx, cy, l, w, z0, z1, a, col, colT) => {
        const ca = Math.cos(a), sa = Math.sin(a), bx = -sa, by = ca, hl = l / 2, hw = w / 2;
        const Pp = (s, t, z) => [cx + ca * s + bx * t, z, -(cy + sa * s + by * t)];
        const cara = (Q, nx, ny, nz, c) => { const k = sombra(nx, ny, nz), q = acc.pos.length / 3; for (const p of Q) { acc.pos.push(p[0], p[1], p[2]); acc.col.push(c.r * k, c.g * k, c.b * k); } acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3); };
        cara([Pp(hl, -hw, z0), Pp(hl, hw, z0), Pp(hl, hw, z1), Pp(hl, -hw, z1)], ca, 0, -sa, col);
        cara([Pp(-hl, hw, z0), Pp(-hl, -hw, z0), Pp(-hl, -hw, z1), Pp(-hl, hw, z1)], -ca, 0, sa, col);
        cara([Pp(hl, hw, z0), Pp(-hl, hw, z0), Pp(-hl, hw, z1), Pp(hl, hw, z1)], bx, 0, -by, col);
        cara([Pp(-hl, -hw, z0), Pp(hl, -hw, z0), Pp(hl, -hw, z1), Pp(-hl, -hw, z1)], -bx, 0, by, col);
        cara([Pp(-hl, -hw, z1), Pp(hl, -hw, z1), Pp(hl, hw, z1), Pp(-hl, hw, z1)], 0, 1, 0, colT || col);
      };
      const aZ = Math.atan2(vy, vx), cZanja = lin(COL.tierra_media).multiplyScalar(0.42), cTierra = cLab.clone().multiplyScalar(0.92);
      const cTubo = tonos.muro.clone().lerp(tonos.linea, 0.12).multiplyScalar(oscuro ? 0.9 : 1.05), cColl = cTubo.clone().multiplyScalar(0.78);
      box(O[0], O[1], 3.6 * M, 1.0 * M, zA - 0.02 * M, zA + 0.03 * M, aZ, cZanja);                 // el fondo de la zanja (se lee hundido por los bordes)
      for (const sd of [-1, 1]) for (let q = 0; q < 4; q++) {                                         // la tierra sacada a los lados, en montones
        const f = -1.4 + q * 0.95 + 0.2 * (hm(q + (sd > 0 ? 10 : 0), 50) - 0.5), h = (0.18 + 0.16 * hm(q + (sd > 0 ? 10 : 0), 51)) * M;
        const x = O[0] + vx * f * M - vy * sd * 0.78 * M, y = O[1] + vy * f * M + vx * sd * 0.78 * M;
        box(x, y, (0.75 + 0.3 * hm(q, 52)) * M, (0.5 + 0.15 * hm(q, 53)) * M, alt(x, y) - 0.02 * M, alt(x, y) + h, aZ + 0.25 * (hm(q, 54) - 0.5), cTierra.clone().multiplyScalar(0.9 + 0.2 * hm(q, 55)));
      }
      // el tubo (16 lados) y dos collarines
      const cil = (L0, L1, rr, col) => {
        const NSg = 16, zc = zA + 0.16 * M;
        for (let s = 0; s < NSg; s++) {
          const a0 = s / NSg * 2 * Math.PI, a1 = (s + 1) / NSg * 2 * Math.PI, am = (a0 + a1) / 2;
          const pt = (l, a) => { const x = O[0] + vx * l - vy * Math.cos(a) * rr, y = O[1] + vy * l + vx * Math.cos(a) * rr; return [x, zc + Math.sin(a) * rr, -y]; };
          const nx = -vy * Math.cos(am), ny = vx * Math.cos(am), k = sombra(nx, Math.sin(am), -ny), q = acc.pos.length / 3;
          for (const p of [pt(L0, a0), pt(L1, a0), pt(L1, a1), pt(L0, a1)]) { acc.pos.push(p[0], p[1], p[2]); acc.col.push(col.r * k, col.g * k, col.b * k); }
          acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        }
      };
      cil(-1.8 * M, 1.8 * M, 0.11 * M, cTubo);
      cil(-0.08 * M, 0.08 * M, 0.14 * M, cColl);
      cil(0.92 * M, 1.06 * M, 0.14 * M, cColl);
      const mT = marcar(malla.poner(acc, malla.material({ desfase: 2 }), 4)); mT.visible = false;
      // el agua: gotas que caen del collarín (Points; la fase es función de t) y la que se junta en la zanja
      const ND = 28, gd = new THREE.BufferGeometry(), dp = new Float32Array(ND * 3), df = new Float32Array(ND);
      for (let i = 0; i < ND; i++) {
        const w = (hm(i, 60) - 0.5) * 0.18 * M, x = O[0] + vx * w + (hm(i, 61) - 0.5) * 0.1 * M, y = O[1] + vy * w + (hm(i, 61) - 0.5) * 0.1 * M;
        dp[i * 3] = x; dp[i * 3 + 1] = zA + 0.27 * M; dp[i * 3 + 2] = -y; df[i] = hm(i, 62);
      }
      gd.setAttribute("position", new THREE.BufferAttribute(dp, 3)); gd.setAttribute("aF", new THREE.BufferAttribute(df, 1));
      const uT = { value: 0 }, uPx = { value: 1 };
      const cGota = lin(COL.costa).lerp(tonos.muro, 0.45).multiplyScalar(noche ? 0.85 : 1.1);
      const matD = new THREE.ShaderMaterial({ uniforms: { uT, uPx, uM: { value: M }, cA: { value: cGota }, uA: { value: 0 } }, transparent: true, depthWrite: false,
        vertexShader: "uniform float uT, uPx, uM; attribute float aF; varying float vA; void main(){ float ph = fract(uT * 2.2 + aF * 5.0); vec3 p = position; p.y -= 0.26 * uM * ph * ph; vA = 1.0 - smoothstep(0.75, 1.0, ph); vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(0.07 * uM * uPx / max(1e-3, -mv.z), 1.5, 9.0); }",
        fragmentShader: SRGB + "uniform vec3 cA; uniform float uA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; gl_FragColor = vec4(srgb(cA), uA * vA * (1.0 - r * r)); }" });
      const mD = marcar(new THREE.Points(gd, matD)); mD.frustumCulled = false; mD.renderOrder = 9; mD.visible = false; scene.add(mD);
      // la mancha húmeda: un disco polar pegado al suelo, de borde irregular, que crece
      const RW = 6.5 * M, NA = 40, NRr = 9, gm = new THREE.BufferGeometry(), mp = new Float32Array((NA * NRr + 1) * 3), mr = new Float32Array(NA * NRr + 1), mi = [];
      mp.set([O[0], zA + 0.025 * M, -O[1]], 0); mr[0] = 0;
      for (let a = 0; a < NA; a++) {
        const ang = a / NA * 2 * Math.PI, bor = 0.7 + 0.5 * ruido1(a / 5, 63) + 0.15 * (hm(a, 64) - 0.5);
        // la mancha se estira hacia donde va la grieta
        const estira = 1 + 0.6 * Math.max(0, Math.cos(ang - r0));
        for (let q = 1; q <= NRr; q++) {
          const f = q / NRr, rr = RW * f * estira, x = O[0] + Math.cos(ang) * rr, y = O[1] + Math.sin(ang) * rr, n = 1 + a * NRr + (q - 1);
          mp.set([x, alt(x, y) + 0.025 * M, -y], n * 3); mr[n] = f / bor;
        }
      }
      for (let a = 0; a < NA; a++) {
        const a2 = (a + 1) % NA, i0 = 1 + a * NRr, i1 = 1 + a2 * NRr;
        mi.push(0, i0, i1);
        for (let q = 0; q + 1 < NRr; q++) mi.push(i0 + q, i0 + q + 1, i1 + q, i1 + q, i0 + q + 1, i1 + q + 1);
      }
      gm.setAttribute("position", new THREE.BufferAttribute(mp, 3)); gm.setAttribute("aR", new THREE.BufferAttribute(mr, 1)); gm.setIndex(mi);
      const matM = new THREE.ShaderMaterial({ uniforms: { cA: { value: cMoja.clone().multiplyScalar(lg) }, uR: { value: 0 }, uA: { value: 0 } }, transparent: true, depthWrite: false,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
        vertexShader: "attribute float aR; varying float vR; void main(){ vR = aR; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: SRGB + "uniform vec3 cA; uniform float uR, uA; varying float vR; void main(){ float a = uA * (1.0 - smoothstep(uR - 0.12, uR, vR)) * (0.55 + 0.45 * (1.0 - vR)); if (a < 0.003) discard; gl_FragColor = vec4(srgb(cA), a); }" });
      const mM = marcar(new THREE.Mesh(gm, matM)); mM.frustumCulled = false; mM.renderOrder = 3; mM.visible = false; scene.add(mM);
      // el agua que se junta en la zanja
      const accA = malla.nueva(), cAgua = lin(COL.costa).lerp(cZanja, 0.45).multiplyScalar(noche ? 0.7 : 1);
      const ca = Math.cos(aZ), sa = Math.sin(aZ), q0 = 0;
      const PA = (s, t) => [O[0] + ca * s - sa * t, zA + 0.045 * M, -(O[1] + sa * s + ca * t)];
      for (const p of [PA(-1.7 * M, -0.42 * M), PA(1.7 * M, -0.42 * M), PA(1.7 * M, 0.42 * M), PA(-1.7 * M, 0.42 * M)]) { accA.pos.push(p[0], p[1], p[2]); accA.col.push(cAgua.r * lg, cAgua.g * lg, cAgua.b * lg); }
      accA.idx.push(q0, q0 + 1, q0 + 2, q0, q0 + 2, q0 + 3);
      const matA = malla.material({ alfa: 0.7, desfase: 4 }), mA = marcar(malla.poner(accA, matA, 5)); mA.visible = false;
      fuga = { mT, mD, matD, mM, matM, mA, matA, uT, uPx };
    }

    // ================= 6. el muro de block que la grieta cruza y parte en escalera
    let muro = null;
    if (e.muro && N > 8) {
      let km = Math.floor(0.6 * N), mejor = Infinity;
      for (let k = Math.floor(0.42 * N); k <= Math.floor(0.8 * N); k++) {
        let n = 0; const nn = nor(k);
        for (let w = -3.5; w <= 3.5; w += 0.5) if (ocupa(P[k][0] + nn[0] * w * M, P[k][1] + nn[1] * w * M)) n++;
        const v = n + 0.15 * Math.abs(k - 0.6 * N) / N * 10;
        if (v < mejor) { mejor = v; km = k; }
      }
      const nn = nor(km), ax = nn[0], ay = nn[1], tx = ay, ty = -ax;   // el eje del muro (a lo ancho de la grieta) y su grueso
      const LM = 6.4, HM = 1.4, GR = 0.2, BL = 0.4, FH = 0.2, J = 0.012;
      const C0 = [P[km][0], P[km][1]], zP = alt(C0[0], C0[1]);
      const piv = new THREE.Vector3(C0[0], zP, -C0[1]);
      const cBlock = tonos.muro.clone().lerp(tonos.asfalto, 0.18), cJunta = cBlock.clone().multiplyScalar(0.7);
      const accA = malla.nueva(), accB = malla.nueva();
      const escal = (row) => (-0.6 + 0.2 * row) * M;                // dónde se parte cada hilada (escalera)
      const boxA = (acc, a0, a1, z0, z1, col, rel) => {
        const g0 = -GR / 2 * M, g1 = GR / 2 * M;
        const Pp = (a, g, z) => { const x = C0[0] + ax * a + tx * g, y = C0[1] + ay * a + ty * g; return rel ? [x - piv.x, z - piv.y, -y - piv.z] : [x, z, -y]; };
        const cara = (Q, nx, ny, nz, c) => { const k = sombra(nx, ny, nz), q = acc.pos.length / 3; for (const p of Q) { acc.pos.push(p[0], p[1], p[2]); acc.col.push(c.r * k, c.g * k, c.b * k); } acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3); };
        cara([Pp(a0, g1, z0), Pp(a1, g1, z0), Pp(a1, g1, z1), Pp(a0, g1, z1)], tx, 0, -ty, col);
        cara([Pp(a1, g0, z0), Pp(a0, g0, z0), Pp(a0, g0, z1), Pp(a1, g0, z1)], -tx, 0, ty, col);
        cara([Pp(a1, g1, z0), Pp(a1, g0, z0), Pp(a1, g0, z1), Pp(a1, g1, z1)], ax, 0, -ay, col);
        cara([Pp(a0, g0, z0), Pp(a0, g1, z0), Pp(a0, g1, z1), Pp(a0, g0, z1)], -ax, 0, ay, col);
        cara([Pp(a0, g0, z1), Pp(a1, g0, z1), Pp(a1, g1, z1), Pp(a0, g1, z1)], 0, 1, 0, col);
      };
      const NH = Math.round(HM / FH);
      for (let row = 0; row < NH; row++) {
        const off = row % 2 ? BL / 2 : 0;
        for (let a = -LM / 2 - off; a < LM / 2; a += BL) {
          const a0 = Math.max(-LM / 2, a) * M, a1 = Math.min(LM / 2, a + BL) * M; if (a1 - a0 < 0.05 * M) continue;
          const am = (a0 + a1) / 2, xg = C0[0] + ax * am, yg = C0[1] + ay * am, g = alt(xg, yg);
          const z0 = row === 0 ? g - 0.2 * M : g + row * FH * M, z1 = g + (row + 1) * FH * M - J * M;
          const tono = cBlock.clone().multiplyScalar(0.88 + 0.2 * hm(row * 97 + Math.round(a * 10), 70));
          const enB = am > escal(row);
          boxA(enB ? accB : accA, a0 + J * M, a1 - J * M, z0, z1, tono, enB);
          if (row === NH - 1) {                                     // el remate: una hilada más ancha arriba, partida igual
            const zt = g + NH * FH * M - J * M, cT = cJunta.clone().multiplyScalar(1.15);
            boxA(enB ? accB : accA, a0, a1, zt, zt + 0.08 * M, cT, enB);
          }
        }
      }
      const mA = marcar(malla.poner(accA, malla.material({}), 4)); mA.visible = false;
      const mB = marcar(malla.poner(accB, malla.material({}), 4)); mB.visible = false;
      // la fisura en escalera en las dos caras (oscura), sobre la mitad que se queda
      const pf = [];
      for (const sg of [-1, 1]) {
        const g = sg * (GR / 2 + 0.008) * M;
        const Pq = (a, z) => { const x = C0[0] + ax * a + tx * g, y = C0[1] + ay * a + ty * g; return [x, z, -y]; };
        for (let row = 0; row < NH; row++) {
          const z0 = zP + row * FH * M, z1 = z0 + FH * M, a = escal(row), b = escal(row + 1);
          pf.push(...Pq(a, z0), ...Pq(a, z1), ...Pq(a, z1), ...Pq(b, z1));
        }
      }
      const fis = ctx.aristas(pf, { color: cGr, px: 2.2, alfa: 0, orden: 6 });
      const sM = P[km][2], xw = invFrente(cl01(sM / LS));
      const eje = new THREE.Vector3(-ay, 0, -ax).normalize();         // el giro: alrededor del eje de la grieta (horizontal)
      muro = { mA, mB, piv, xw, fis, ax, ay, eje };
    }

    // ================= 7. quien sale: una figura con su bulto desde cada casa vacía (las primeras `salen`)
    let salen = null;
    const vac = marc.filter((c) => c.vacia).sort((p, q) => p.rango - q.rango);
    const NSal = Math.min(Math.max(0, e.salen | 0), vac.length || 0);
    const obj = MAQ.OBJETOS.migrante ? "migrante" : (MAQ.OBJETOS.persona ? "persona" : null);
    if (NSal && obj) {
      const rutas = [];
      for (let i = 0; i < NSal; i++) {
        const c = vac[i], pk = P[c.km];
        let dx = c.cx - pk[0], dy = c.cy - pk[1], dl = Math.hypot(dx, dy);
        if (dl < 0.2 * M) { const nn = nor(c.km); dx = nn[0]; dy = nn[1]; dl = 1; }
        dx /= dl; dy /= dl;
        const r = Math.max(c.la, c.lb) / 2 + 0.9 * M, A = [c.cx + dx * r, c.cy + dy * r];
        // se aleja de la grieta (girando un poco si topa con algo en pie) y luego sigue a lo largo, lejos de la fuga
        let bd = [dx, dy], bo = Infinity;
        for (const g of [0, 0.35, -0.35, 0.7, -0.7]) {
          const cg = Math.cos(g), sg = Math.sin(g), d = [dx * cg - dy * sg, dx * sg + dy * cg]; let n = 0;
          for (let q = 1; q <= 6; q++) if (ocupa(A[0] + d[0] * q * 2 * M, A[1] + d[1] * q * 2 * M)) n++;
          if (n < bo) { bo = n; bd = d; }
        }
        const l1 = (9 + 5 * hm(i, 80)) * M, B = [A[0] + bd[0] * l1, A[1] + bd[1] * l1];
        const tl = Math.hypot(P[N - 1][0] - O[0], P[N - 1][1] - O[1]) || 1, ex = (P[N - 1][0] - O[0]) / tl, ey = (P[N - 1][1] - O[1]) / tl;
        const l2 = (5 + 4 * hm(i, 81)) * M, C = [B[0] + (ex * 0.7 + bd[0] * 0.3) * l2, B[1] + (ey * 0.7 + bd[1] * 0.3) * l2];
        const vel = (1.0 + 0.25 * hm(i, 82)) * M, xs = Math.min(0.9, Math.max(c.xv + 0.06, 0.72 + 0.05 * i));
        rutas.push({ pts: [A, B, C], l: [l1, l2], vel, xs });
      }
      const pose = obj === "migrante" ? () => ({ nombre: "cargar", carga: "bulto", botella: false }) : () => ({ nombre: "caminar", mochila: true });
      const fl = ctx.flota(obj, NSal, { tamano: 1, orden: 6, semilla: ((e.semilla | 0) * 23 + 7) % 991, pose });
      salen = { fl, rutas };
    }

    return { e, M, N, P, LS, SEG, labio, fondo, cLab, cMoja, cGr, marc, apaga, fuga, muro, salen, lg };
  }

  function dibujar(t, S, ctx) {
    const { e, M } = S, D = Math.max(0.5, e.dur), x = (t - e.t) / D, xc = cl01(x);
    const antes = t < e.t;
    // ---- las casas vacías: sus colores, desde los originales (puro); antes del evento, los originales
    for (const A of S.apaga) {
      const k = antes ? 0 : liso(A.c.xv, A.c.xv + 0.12, x);
      for (const Lh of A.lista) {
        const ar = Lh.col.array, o = Lh.orig, f = Lh.aditivo ? 1 - 0.97 * k : 1 - 0.55 * k;
        for (let n = 0; n < Lh.idx.length; n++) {
          const q = Lh.idx[n], r = o[n * 3], g = o[n * 3 + 1], b = o[n * 3 + 2], lum = Math.max(r, g, b);
          const ff = Lh.aditivo ? f : f * (1 - 0.45 * k * liso(0.55, 0.9, lum));      // lo que brilla (ventanas) se apaga más
          const gris = (r + g + b) / 3;
          ar[q * 3] = (r + (gris - r) * 0.5 * k) * ff; ar[q * 3 + 1] = (g + (gris - g) * 0.5 * k) * ff; ar[q * 3 + 2] = (b + (gris - b) * 0.5 * k) * ff;
        }
        Lh.col.needsUpdate = true;
      }
    }
    // ---- lo demás no existe antes del evento
    const vis = !antes;
    S.labio.m.visible = vis; S.fondo.m.visible = vis;
    for (const c of S.marc) if (c.lin && c.lin.mat) c.lin.mat.uniforms.uAlfa.value = 0;
    if (S.fuga) { S.fuga.mT.visible = vis; S.fuga.mD.visible = false; S.fuga.mM.visible = false; S.fuga.mA.visible = false; }
    if (S.muro) { S.muro.mA.visible = vis; S.muro.mB.visible = vis; if (S.muro.fis && S.muro.fis.mat) S.muro.fis.mat.uniforms.uAlfa.value = 0; }
    if (S.salen) { S.salen.rutas.forEach((_, i) => S.salen.fl.poner(i, 0, 0, 1, 0, 0)); S.salen.fl.listo(); }
    if (antes) return;

    // ---- la fuga: gotea desde el principio; la mancha crece y el agua se junta en la zanja
    if (S.fuga) {
      const F = S.fuga, gotea = liso(0, 0.06, x);
      F.uT.value = t; F.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
      F.matD.uniforms.uA.value = 0.9 * gotea; F.mD.visible = gotea > 0.01;
      F.matM.uniforms.uR.value = 0.12 + 0.95 * liso(0.02, 0.55, x); F.matM.uniforms.uA.value = (ctx.ES.noche ? 0.6 : 0.72) * liso(0, 0.1, x); F.mM.visible = true;
      F.matA.uniforms.uAlfa.value = 0.75 * liso(0.04, 0.3, x); F.mA.visible = F.matA.uniforms.uAlfa.value > 0.01;
    }

    // ---- la grieta: cada nodo se abre cuando el frente pasa (4 m de rampa) y se ensancha hasta el final
    const sF = frente(x) * S.LS, ens = 0.65 + 0.35 * liso(0.3, 1, x), moja = liso(0.05, 0.6, x);
    const lp = S.labio.pos, fp = S.fondo.pos, lc = S.labio.col, lg = S.lg;
    const R4 = 4 * M;
    for (let k = 0; k < S.SEG.length; k++) {
      const G = S.SEG[k];
      let oa, ob;
      if (!G.lb) { oa = cl01((sF - G.sa) / R4); ob = cl01((sF - G.sb) / R4); }
      else { const fb = cl01((x - G.x0) / 0.12) * G.lb; oa = cl01((fb - G.sa) / (1.5 * M)); ob = cl01((fb - G.sb) / (1.5 * M)); }
      const o = k * 12;
      if (oa <= 0 && ob <= 0) { for (let z = 0; z < 12; z++) { lp[o + z] = 0; fp[o + z] = 0; } continue; }
      const wa = G.wa * oa * ens, wb = G.wb * ob * ens;
      // el fondo: tan ancho como la grieta; el labio: la tierra removida a cada lado (más ancho)
      const put = (arr, wA, wB, dz) => {
        const v = [[G.a[0] + G.na[0] * wA, G.a[1] + G.na[1] * wA, G.a[2]], [G.a[0] - G.na[0] * wA, G.a[1] - G.na[1] * wA, G.a[2]],
          [G.b[0] + G.nb[0] * wB, G.b[1] + G.nb[1] * wB, G.b[2]], [G.b[0] - G.nb[0] * wB, G.b[1] - G.nb[1] * wB, G.b[2]]];
        for (let z = 0; z < 4; z++) { arr[o + z * 3] = v[z][0]; arr[o + z * 3 + 1] = v[z][2] + dz; arr[o + z * 3 + 2] = -v[z][1]; }
      };
      put(fp, wa, wb, 0.01 * M);
      put(lp, wa * 2.1 + 0.22 * M * oa, wb * 2.1 + 0.22 * M * ob, 0);
      // el labio, mojado cerca de la fuga
      const mo = G.moja * moja, kk = 0.9 + 0.2 * ((k * 7919) % 13) / 13;
      const r = (S.cLab.r + (S.cMoja.r - S.cLab.r) * mo) * lg * kk, g = (S.cLab.g + (S.cMoja.g - S.cLab.g) * mo) * lg * kk, b = (S.cLab.b + (S.cMoja.b - S.cLab.b) * mo) * lg * kk;
      for (let z = 0; z < 4; z++) { lc[o + z * 3] = r; lc[o + z * 3 + 1] = g; lc[o + z * 3 + 2] = b; }
    }
    S.labio.m.geometry.attributes.position.needsUpdate = true; S.labio.m.geometry.attributes.color.needsUpdate = true;
    S.fondo.m.geometry.attributes.position.needsUpdate = true;

    // ---- el muro: cuando el frente lo cruza, la mitad B baja, se corre y se ladea; la fisura aparece
    if (S.muro) {
      const W = S.muro, k = liso(W.xw, W.xw + 0.1, x);
      W.mB.position.set(W.piv.x + W.ax * 0.03 * EXA * M * k, W.piv.y - 0.015 * EXA * M * k, W.piv.z - W.ay * 0.03 * EXA * M * k);
      W.mB.quaternion.setFromAxisAngle(W.eje, 0.012 * EXA * k);
      if (W.fis && W.fis.mat) W.fis.mat.uniforms.uAlfa.value = 0.95 * liso(W.xw - 0.02, W.xw + 0.05, x);
    }

    // ---- los contornos en el acento (se quedan con `queda`; si no, se apagan tras dur)
    const sal = e.queda ? 1 : 1 - liso(1, 1 + 0.8 / D, x);
    for (const c of S.marc) if (c.lin && c.lin.mat) c.lin.mat.uniforms.uAlfa.value = 0.95 * liso(c.xm, c.xm + 0.06, x) * sal;

    // ---- quien sale: camina su ruta desde su momento y se queda al final, con su bulto
    if (S.salen) {
      const { fl, rutas } = S.salen;
      rutas.forEach((Rt, i) => {
        const tau = t - (e.t + Rt.xs * D);
        if (tau < 0) { fl.poner(i, 0, 0, 1, 0, 0); return; }
        let s = Rt.vel * tau; const tot = Rt.l[0] + Rt.l[1], para = s >= tot; s = Math.min(s, tot - 1e-3);
        const j = s < Rt.l[0] ? 0 : 1, f = (s - (j ? Rt.l[0] : 0)) / Rt.l[j], A = Rt.pts[j], B = Rt.pts[j + 1];
        const px = A[0] + (B[0] - A[0]) * f, py = A[1] + (B[1] - A[1]) * f;
        fl.poner(i, px, py, B[0] - A[0], B[1] - A[1], liso(0, 0.4, tau), 0, para ? 0 : Rt.vel / M);
      });
      fl.listo();
    }
    void xc;
  }

  MAQ.EVENTOS.agrietar = {
    orden: 66,
    armar(ctx, lista) {
      return { lista, P: lista.map((e, i) => preparar(ctx, e, i)) };
    },
    aplicar() {},                                    // dibuja en `en`: después de las piezas
    en(t, st, ctx) {
      if (!st) return;
      for (const S of st.P) dibujar(t, S, ctx);
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
