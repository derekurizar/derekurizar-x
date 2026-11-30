// Evento «agrietarvia» (ficha: agrietarvia.json; reglas: scripts/maqueta_tipos/agrietarvia.py): el asfalto de un tramo
// de una `carretera` se raja. La primera fisura nace en el centro del tramo y corre de borde a borde por los carriles
// elegidos; luego nacen las demás, del centro hacia los extremos del tramo, cada una con ramales cortos de largo variado
// y rumbo libre (sin orientación fija). Sin hundimiento ni grada (`grada: true` suma una sombra de escalón, ilustrativa).
// - LAS FISURAS: cintas planas pegadas al asfalto (el mismo suelo + la altura del asfalto de carretera.js): un núcleo
//   oscuro y un borde de asfalto quebrado más claro, con el ancho que varía a lo largo (exagerado para que se lea).
//   Cada vértice sabe a qué distancia del punto de nacimiento está: la fisura se abre hasta su frente(t), y la punta que
//   avanza lleva un poco del acento mientras corre.
// - En planta: (s, o) = (a lo largo del eje, metros a su izquierda); cada fisura cruza cada banda (calzada) sin pisar la
//   mediana.
// Seek puro: la forma se arma una vez; lo que se ve en t sale de t − e.t. El azar es ctx.hash. Sin colores escritos.
(function (MAQ) {
  const liso = (a, b, x) => { if (b <= a) return x >= b ? 1 : 0; const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const CRECE = 0.3;            // fracción de dur que tarda una fisura en cruzar
  const PASO = 0.45;            // m entre puntos de una fisura

  function preparar(ctx, e, ie) {
    const { THREE, malla, tonos, ES, hash, scene, metros } = ctx;
    const M = metros(1), oscuro = ES.modo === 1, noche = !!ES.noche;
    const hz = (i, k) => hash(i + 7919 * (ie + 1) + (e.semilla | 0) * 131, k);
    const cerca = ctx.escala === "esquema", hVia = cerca ? 0.12 : 0.6;
    const levN = hVia + (cerca ? 0.055 : 0.6), levB = hVia + (cerca ? 0.045 : 0.55), levG = hVia + (cerca ? 0.05 : 0.58);
    // ---- el eje: (s, o) → (x, y), con la normal izquierda suavizada en los vértices
    const eje = e.eje, cs = e.cs, nE = eje.length, nor = [];
    for (let i = 0; i < nE; i++) {
      const a = eje[Math.max(0, i - 1)], b = eje[Math.min(nE - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
      nor.push([-dy / L, dx / L]);
    }
    const P = (s, o) => {
      let i = 0; while (i < nE - 2 && cs[i + 1] < s) i++;
      const u = Math.min(1.2, Math.max(-0.2, (s - cs[i]) / ((cs[i + 1] - cs[i]) || 1)));
      const x = eje[i][0] + (eje[i + 1][0] - eje[i][0]) * u, y = eje[i][1] + (eje[i + 1][1] - eje[i][1]) * u;
      const v = Math.min(1, Math.max(0, u)), nx = nor[i][0] * (1 - v) + nor[i + 1][0] * v, ny = nor[i][1] * (1 - v) + nor[i + 1][1] * v;
      const nn = Math.hypot(nx, ny) || 1, oo = o * M;
      return [x + nx / nn * oo, y + ny / nn * oo];
    };
    const B = e.bandas, oMin = B[0][0], oMax = B[B.length - 1][1];
    const dentro = (o) => B.some((b) => o >= b[0] + 0.15 && o <= b[1] - 0.15);
    const half = (e.s1 - e.s0) / 2;
    // ---- las fisuras: un trazo de borde a borde (en o), con deriva en s; cada una con su punto de nacimiento
    const F = [];
    const nF = e.fisuras;
    for (let f = 0; f < nF; f++) {
      // la primera, en el centro; las demás repartidas por el tramo con jitter (del centro hacia afuera)
      const lado = f % 2 ? 1 : -1, paso = Math.ceil(f / 2) / Math.max(1, Math.ceil((nF - 1) / 2));
      const sN = f === 0 ? e.sc : e.sc + lado * half * (0.25 + 0.6 * paso) * (0.8 + 0.3 * hz(f, 1)) * 0.95;
      const oN = oMin + (oMax - oMin) * (0.25 + 0.5 * hz(f, 2));
      const ang = (hz(f, 3) - 0.5) * 1.1;                 // inclinación libre respecto al cruce (± 30°)
      const fase1 = hz(f, 4) * 6.28, fase2 = hz(f, 5) * 6.28, amp = (0.25 + 0.6 * hz(f, 6)) * M;
      const pts = [];
      const nP = Math.max(4, Math.ceil((oMax - oMin) / PASO));
      for (let j = 0; j <= nP; j++) {
        const o = oMin + (oMax - oMin) * j / nP;
        const ds = Math.tan(ang) * (o - oN) * M + amp * Math.sin(o * 0.55 + fase1) + 0.4 * amp * Math.sin(o * 1.7 + fase2) + (hz(f * 997 + j, 7) - 0.5) * 0.18 * M;
        pts.push({ s: Math.min(e.s1, Math.max(e.s0, sN + ds)), o });
      }
      // la distancia (por el trazo) desde el punto de nacimiento
      let jN = 0, best = 1e9;
      pts.forEach((p, j) => { const d = Math.abs(p.o - oN); if (d < best) { best = d; jN = j; } });
      const d = new Array(pts.length).fill(0);
      for (let j = jN + 1; j < pts.length; j++) d[j] = d[j - 1] + Math.hypot(pts[j].s - pts[j - 1].s, (pts[j].o - pts[j - 1].o) * M);
      for (let j = jN - 1; j >= 0; j--) d[j] = d[j + 1] + Math.hypot(pts[j].s - pts[j + 1].s, (pts[j].o - pts[j + 1].o) * M);
      const dMax = Math.max(d[0], d[pts.length - 1]);
      const x0 = 0.04 + (nF > 1 ? 0.42 * Math.ceil(f / 2) / Math.ceil((nF - 1) / 2 || 1) : 0) + 0.03 * hz(f, 8);
      F.push({ pts, d, dMax, x0, ancho: (0.1 + 0.08 * hz(f, 9)) * M, rama: false, d0: 0 });
      // ramales: nacen de un punto del trazo, rumbo libre, largo variado
      const nR = 1 + Math.floor(hz(f, 10) * 3.2);
      for (let r = 0; r < nR; r++) {
        const kr = f * 31 + r + 500;
        const jr = Math.min(pts.length - 2, Math.max(1, Math.floor(pts.length * (0.12 + 0.76 * hz(kr, 1)))));
        const base = pts[jr], largo = (1.2 + 6.5 * Math.pow(hz(kr, 2), 1.3)) * M;
        const th = hz(kr, 3) * 6.283, nr = Math.max(3, Math.ceil(largo / (PASO * M)));
        const rp = [{ s: base.s, o: base.o }], rd = [0];
        let s = base.s, o = base.o, a = th;
        for (let j = 1; j <= nr; j++) {
          a += (hz(kr * 13 + j, 4) - 0.5) * 0.7;
          s += Math.cos(a) * PASO * M; o += Math.sin(a) * PASO;
          if (s < e.s0 || s > e.s1 || !dentro(o)) break;
          rp.push({ s, o }); rd.push(rd[rd.length - 1] + PASO * M);
        }
        if (rp.length < 3) continue;
        F.push({ pts: rp, d: rd, dMax: rd[rd.length - 1], x0: 0, padre: F.length - 1 - r, dPadre: d[jr], ancho: (0.05 + 0.05 * hz(kr, 5)) * M, rama: true });
      }
    }
    // los ramales salen cuando el frente de su fisura pasa por su raíz
    let padreIdx = -1;
    for (let i = 0; i < F.length; i++) {
      if (!F[i].rama) { padreIdx = i; continue; }
      const p = F[padreIdx];
      F[i].x0 = p.x0 + CRECE * Math.min(1, F[i].dPadre / Math.max(0.01, p.dMax)) + 0.02;
      F[i].vel = p.dMax / CRECE;
    }
    for (const f of F) if (!f.rama) f.vel = f.dMax / CRECE;
    // ---- los vértices: dos cintas por fisura (borde claro y núcleo oscuro) y, con grada, una sombra a un lado
    const cNucleo = tonos.asfalto.clone().multiplyScalar(oscuro ? 0.2 : 0.18);
    const cBorde = tonos.asfalto.clone().lerp(tonos.arena, oscuro ? 0.32 : 0.38).multiplyScalar(noche ? 0.8 : 1.0);
    const cGrada = tonos.asfalto.clone().multiplyScalar(0.45);
    const cAcento = tonos.acento.clone();
    const V = [];                                          // {x, y, z, nx, ny, d, w, fi, capa, lado, k}
    const capas = e.grada ? [["borde", levB, 2.8], ["grada", levG, 2.0], ["nucleo", levN, 1.0]] : [["borde", levB, 2.8], ["nucleo", levN, 1.0]];
    const idx = [];
    F.forEach((f, fi) => {
      const xy = f.pts.map((p) => P(p.s, p.o)), n = xy.length;
      const varA = f.pts.map((p, j) => 0.55 + 0.45 * Math.abs(Math.sin(j * 0.37 + fi * 1.3)) + 0.25 * (hz(fi * 211 + j, 11) - 0.5));
      for (const [capa, lev, mul] of capas) {
        if (capa === "grada" && f.rama) continue;
        const b0 = V.length;
        for (let j = 0; j < n; j++) {
          const a = xy[Math.max(0, j - 1)], b = xy[Math.min(n - 1, j + 1)], tx = b[0] - a[0], ty = b[1] - a[1], L = Math.hypot(tx, ty) || 1;
          const nx = -ty / L, ny = tx / L;
          const vis = dentro(f.pts[j].o) ? 1 : 0;           // fuera de las bandas (la mediana), el ancho es 0
          const fin = Math.min(liso(0, 0.8 * M, f.d[j]) * 0.6 + 0.4, liso(0, 0.9 * M, f.dMax - f.d[j]) * 0.85 + 0.15);
          const w = f.ancho * varA[j] * mul * vis * (f.rama ? liso(0, 1, (f.dMax - f.d[j]) / (1.2 * M)) * 0.8 + 0.2 : fin);
          for (const lado of capa === "grada" ? [0, 1] : [-1, 1]) {
            const z = ctx.suelo(xy[j][0], xy[j][1]) + lev * M;
            V.push({ x: xy[j][0], y: xy[j][1], z, nx, ny, d: f.d[j], w, fi, capa, lado });
          }
        }
        for (let j = 0; j + 1 < n; j++) { const a = b0 + j * 2, c = a + 2; idx.push(a, c, a + 1, a + 1, c, c + 1); }
      }
    });
    const nv = V.length;
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(nv * 3), col = new Float32Array(nv * 3);
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.setIndex(nv > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1));
    const mat = malla.material({});
    mat.polygonOffset = true; mat.polygonOffsetFactor = -2; mat.polygonOffsetUnits = -4;
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 4; m.visible = false; scene.add(m);
    const luz = ctx.sombra(0, 1, 0);
    const base = { nucleo: cNucleo, borde: cBorde, grada: cGrada };
    return { e, F, V, m, pos, col, luz, base, cAcento, M };
  }

  function dibujar(t, P) {
    const e = P.e, x = (t - e.t) / Math.max(0.01, e.dur);
    const { F, V, pos, col, luz, base, cAcento, M } = P;
    let alguno = false;
    for (let q = 0; q < V.length; q++) {
      const v = V[q], f = F[v.fi];
      const frente = (x - f.x0) * f.vel;                       // metros abiertos desde el nacimiento
      const abre = frente <= 0 ? 0 : liso(-0.25 * M, 0.35 * M, frente - v.d);
      const w = v.w * abre * 0.5;
      if (w > 0) alguno = true;
      let ox, oy;
      if (v.capa === "grada") { const k = v.lado ? w * 2 : 0; ox = v.nx * k; oy = v.ny * k; }
      else { ox = v.nx * w * v.lado; oy = v.ny * v.lado * w; }
      pos[q * 3] = v.x + ox; pos[q * 3 + 1] = v.z; pos[q * 3 + 2] = -(v.y + oy);
      const c = base[v.capa];
      // la punta que corre lleva el acento (solo en el núcleo, mientras crece y un momento después)
      let ka = 0;
      if (v.capa === "nucleo" && frente > 0) {
        const cerca = 1 - liso(0, 1.4 * M, Math.abs(frente - v.d));
        const corre = 1 - liso(f.dMax, f.dMax + 2.5 * M, frente);
        ka = 0.65 * cerca * corre;
      }
      col[q * 3] = (c.r + (cAcento.r - c.r) * ka) * luz; col[q * 3 + 1] = (c.g + (cAcento.g - c.g) * ka) * luz; col[q * 3 + 2] = (c.b + (cAcento.b - c.b) * ka) * luz;
    }
    P.m.geometry.attributes.position.needsUpdate = true; P.m.geometry.attributes.color.needsUpdate = true;
    P.m.visible = alguno;
  }

  const clave = (e) => [e.t, e.pieza, e.sc, e.fisuras, e.semilla].map(String).join("|");

  MAQ.EVENTOS.agrietarvia = {
    orden: 46,
    armar(ctx, lista) {
      return { lista, P: lista.map((e, i) => preparar(ctx, e, i)) };
    },
    inicio(t, st) {
      if (!st) return;
      for (const P of st.P) P.m.visible = false;
    },
    aplicar(t, e, ctx, st) {
      if (!st || t < e.t) return;
      let i = st.lista.indexOf(e); if (i < 0) { const k = clave(e); i = st.P.findIndex((P) => clave(P.e) === k); }
      if (i >= 0) dibujar(t, st.P[i]);
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
