// Pieza «sacosazucar» (ficha: sacosazucar.json; reglas: scripts/maqueta_tipos/sacosazucar.py): un patio genérico donde se
// estiban sacos claros de 50 kg en BLOQUES de tarimas que suben capa por capa. Centrada en `lugar` (el centro de la estiba) y
// orientada por `rumbo` (u: a lo largo de `largo_m`; v: a su izquierda). Ilustrativa: el número va en la capa 2D.
//  · la ESTIBA: `largo_m` × `ancho_m` partidos en bloques (pasillos de 0.9 m); cada bloque es una rejilla de tarimas de
//    1.2 × 1.0 m y sube por módulos (una tarima de madera y 7 camadas de sacos trabados, que cambian de sentido cada camada)
//    hasta `alto_m`. Cada saco es una almohada (cintura ancha, costura de arriba más angosta, el tono de cada uno con su azar);
//  · el NIVEL (fracción del alto) lo fija el evento `crecer` (sus `de`/`a`; aquí se recalcula de los mismos eventos, puro de
//    t) o, sin él, `inicio`. Los bloques suben con un leve desfase (el primero adelante) y en la camada que se está llenando
//    cada saco aparece en su turno: cae desde 0.55 m, se asienta con un rebote corto y levanta un poco de polvo;
//  · al pie (v−): un camión genérico de plataforma con sacos y dos estibadores (persona, pose `descargar`) que bajan un saco
//    claro cada uno al hombro y lo dejan junto a la estiba (el saco lo dibuja la pieza, sincronizado con la pose);
//  · el patio de concreto con juntas, la franja pintada del andén de carga, topes de llanta, tarimas vacías apiladas y postes
//    de reflector: de noche (ctx.ES.noche) se encienden los reflectores con su mancha en el piso, la cabina y los faros.
// `acento`: un filo en el acento rodea la cima de cada bloque y sube con ella. «resaltar» la pieza aviva los sacos.
// Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin), sin texto, sin marcas. Seek puro: todo sale de t y de ctx.hash.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const s3 = (x) => { const v = Math.max(0, Math.min(1, x)); return v * v * (3 - 2 * v); };
  const fr = (x) => ((x % 1) + 1) % 1;
  const ease = (u) => 0.45 * u + 0.55 * u * u * (3 - 2 * u);     // la misma curva que `crecer`

  MAQ.PIEZAS.sacosazucar = {
    orden: 8,
    crece: true,              // `crecer` no dibuja su pila sobre esta pieza: la estiba es la de aquí (lee el nivel)
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche || ES.modo === 1, dia = !!ES.dia;
      const c = new THREE.Color();
      // ---- los tonos (todos del estilo)
      const cPatio = tonos.pavimento.clone().lerp(tonos.calle || tonos.pavimento, 0.3).multiplyScalar(dia ? 0.86 : noche ? 1.15 : 0.92);
      const cJunta = cPatio.clone().multiplyScalar(0.74);
      const cBorde = tonos.pavimento.clone().multiplyScalar(noche ? 1.35 : 1.05);
      const cSaco = lin(COL.luz).lerp(tonos.secundario, 0.35).lerp(lin(COL.costa), 0.08).multiplyScalar(noche ? 0.6 : dia ? 0.92 : 0.88);
      const cMadera = lin(COL.tierra_alta).lerp(lin(COL.tierra_media), 0.55).multiplyScalar(noche ? 0.7 : 0.95);
      const cMetal = tonos.asfalto.clone().lerp(tonos.pavimento, 0.45);
      const cOscuro = tonos.linea.clone().lerp(tonos.asfalto, 0.4);
      const cCabina = (tonos.mal || tonos.techo).clone().lerp(tonos.techo, 0.35).multiplyScalar(noche ? 1.1 : 0.95);
      const cLlanta = tonos.linea.clone().lerp(tonos.asfalto, 0.3).multiplyScalar(noche ? 1.6 : 0.9);
      const cLuz = lin(COL.luz), cVidrio = lin(COL.luz).lerp(tonos.agua, 0.35).multiplyScalar(noche ? 1.0 : 0.75);
      const cRaya = (tonos.medio || tonos.raya).clone().lerp(tonos.pavimento, 0.25).multiplyScalar(noche ? 0.9 : 1);

      return piezas.map((p, np) => {
        const M = metros(1);
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const base0 = (ctx.suelo || ctx.altura)(p.x, p.y);
        const W = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, h) => { const [x, y] = W(u, v); return [x, base0 + h * M, -y]; };
        const L = p.largo_m, A = p.ancho_m, H = p.alto_m, H0 = 0.12;
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        // ---- primitivas con la luz horneada
        const cara = (acc, P, col, ref, f = 1) => {
          const [Aa, B, , D] = P, e1 = [B[0] - Aa[0], B[1] - Aa[1], B[2] - Aa[2]], e2 = [D[0] - Aa[0], D[1] - Aa[1], D[2] - Aa[2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
          if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const l = sombra(nx, ny, nz) * f, q = acc.pos.length / 3;
          for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
          acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        };
        const caja = (acc, T, a0, a1, b0, b1, c0, c1, col, op = {}) => {
          const C = T((a0 + a1) / 2, (b0 + b1) / 2, (c0 + c1) / 2);
          const caras = [
            [[a0, b0, c1], [a1, b0, c1], [a1, b1, c1], [a0, b1, c1]],
            [[a0, b0, c0], [a1, b0, c0], [a1, b0, c1], [a0, b0, c1]],
            [[a0, b1, c0], [a1, b1, c0], [a1, b1, c1], [a0, b1, c1]],
            [[a0, b0, c0], [a0, b1, c0], [a0, b1, c1], [a0, b0, c1]],
            [[a1, b0, c0], [a1, b1, c0], [a1, b1, c1], [a1, b0, c1]],
          ];
          caras.forEach((q, k) => {
            const V = q.map((a) => T(a[0], a[1], a[2])), m = [0, 1, 2].map((j) => (V[0][j] + V[1][j] + V[2][j] + V[3][j]) / 4 - C[j]);
            cara(acc, V, k === 0 && op.tope ? op.tope : col, m, 1);
          });
        };
        const cj = (acc, u0, u1, v0, v1, h0, h1, col, op) => caja(acc, E, u0, u1, v0, v1, h0, h1, col, op);
        const losa = (acc, u0, u1, v0, v1, h, cu, cv, col) => {
          const nu = Math.max(1, Math.round((u1 - u0) / cu)), nv = Math.max(1, Math.round((v1 - v0) / cv)), l = sombra(0, 1, 0);
          for (let i = 0, k = 0; i < nu; i++) for (let j = 0; j < nv; j++, k++) {
            const a = u0 + (u1 - u0) * i / nu, b = u0 + (u1 - u0) * (i + 1) / nu, e = v0 + (v1 - v0) * j / nv, f = v0 + (v1 - v0) * (j + 1) / nv;
            const cc = col((a + b) / 2, (e + f) / 2, k), q = acc.pos.length / 3;
            for (const [uu, vv] of [[a, e], [b, e], [b, f], [a, f]]) { const P = E(uu, vv, h); acc.pos.push(P[0], P[1], P[2]); acc.col.push(cc.r * l, cc.g * l, cc.b * l); }
            acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
        };
        // un cilindro vertical (u, v, h0–h1, radio rr) y uno horizontal a lo largo de v (las llantas)
        const cil = (acc, u, v, h0, h1, rr, seg, col, tapa) => {
          const C = E(u, v, (h0 + h1) / 2);
          for (let i = 0; i < seg; i++) {
            const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg;
            const P = [E(u + rr * Math.cos(a0), v + rr * Math.sin(a0), h0), E(u + rr * Math.cos(a1), v + rr * Math.sin(a1), h0),
              E(u + rr * Math.cos(a1), v + rr * Math.sin(a1), h1), E(u + rr * Math.cos(a0), v + rr * Math.sin(a0), h1)];
            cara(acc, P, col, [0, 1, 2].map((j) => (P[0][j] + P[1][j]) / 2 - C[j]));
            if (tapa) { const T0 = E(u, v, h1); cara(acc, [P[3], P[2], T0, T0], tapa, [0, 1, 0]); }
          }
        };
        const rueda = (acc, u, v0, v1, hc, rr, seg, col, cRin) => {
          const C = E(u, (v0 + v1) / 2, hc);
          for (let i = 0; i < seg; i++) {
            const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg, U = (a) => u + rr * Math.cos(a), Hh = (a) => hc + rr * Math.sin(a);
            const P = [E(U(a0), v0, Hh(a0)), E(U(a1), v0, Hh(a1)), E(U(a1), v1, Hh(a1)), E(U(a0), v1, Hh(a0))];
            cara(acc, P, col, [0, 1, 2].map((j) => (P[0][j] + P[1][j]) / 2 - C[j]));
            for (const vv of [v0, v1]) { const O = E(u, vv, hc), d = vv === v0 ? -1 : 1;
              cara(acc, [E(U(a0), vv, Hh(a0)), E(U(a1), vv, Hh(a1)), O, O], i % 2 ? col : cRin, [-uy * d, 0, -ux * d]); }
          }
        };
        // un saco tendido: almohada de 3 anillos (base, cintura, costura) y la cima abombada; a lo largo de un ángulo `ang`
        // (radianes en el plano u, v), centrado en (uc, vc) con su base en h0. Lg × Wd × th en metros.
        const saco = (acc, uc, vc, h0, ang, Lg, Wd, th, col, T = E) => {
          const ca = Math.cos(ang), sa = Math.sin(ang);
          const R = [[0.47, 0.44, 0], [0.5, 0.5, 0.5], [0.43, 0.36, 0.9]];
          const ring = R.map(([ka, kb, kz]) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([sa_, sb_]) => {
            const a = sa_ * ka * Lg, b = sb_ * kb * Wd; return T(uc + a * ca - b * sa, vc + a * sa + b * ca, h0 + kz * th); }));
          const Cc = T(uc, vc, h0 + th * 0.5), Top = T(uc, vc, h0 + th);
          for (let k = 0; k < 2; k++) for (let i = 0; i < 4; i++) {
            const j = (i + 1) % 4, P = [ring[k][i], ring[k][j], ring[k + 1][j], ring[k + 1][i]];
            cara(acc, P, col.clone().multiplyScalar(k ? 1 : 0.9), [0, 1, 2].map((m) => (P[0][m] + P[2][m]) / 2 - Cc[m]));
          }
          for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; cara(acc, [ring[2][i], ring[2][j], Top, Top], col, [0, 1, 0]); }
        };
        const tarima = (acc, uc, vc, h0, th) => {
          const tono = cMadera.clone().multiplyScalar(0.88 + 0.18 * hz(Math.round(uc * 10) * 31 + Math.round(vc * 10) + Math.round(h0 * 100), 31));
          for (const dv of [-0.42, 0, 0.42]) cj(acc, uc - 0.6, uc + 0.6, vc + dv - 0.06, vc + dv + 0.06, h0, h0 + th - 0.03, tono.clone().multiplyScalar(0.78));
          cj(acc, uc - 0.6, uc + 0.6, vc - 0.5, vc + 0.5, h0 + th - 0.03, h0 + th, tono, { tope: tono.clone().multiplyScalar(1.06) });
        };

        // ================= el patio: losa de concreto con juntas, bordillo, franja del andén y topes de llanta
        const VF = -A / 2 - 3.6;                       // la orilla de la plataforma del camión (del lado de la estiba)
        const PU0 = -L / 2 - 4, PU1 = L / 2 + 4, PV0 = VF - 4.4, PV1 = A / 2 + 2.6;
        const piso = malla.nueva(), solido = malla.nueva(), juntas = malla.nueva();
        losa(piso, PU0, PU1, PV0, PV1, H0, 1.0, 1.0, (u, v, k) =>
          c.copy(cPatio).multiplyScalar(0.88 + 0.14 * ruido(u, v, 6, 11) + 0.05 * ruido(u, v, 1.5, 12) + 0.025 * hz(k, 13)).clone());
        cj(solido, PU0, PU1, PV0, PV1, 0, H0, cBorde);
        for (let u = PU0 + 4; u < PU1 - 0.5; u += 4) losa(juntas, u - 0.03, u + 0.03, PV0, PV1, H0 + 0.004, 0.06, 40, () => cJunta);
        for (let v = PV0 + 4; v < PV1 - 0.5; v += 4) losa(juntas, PU0, PU1, v - 0.03, v + 0.03, H0 + 0.004, 60, 0.06, () => cJunta);
        // bordillo del patio (atrás y a los lados)
        cj(solido, PU0 - 0.25, PU1 + 0.25, PV1, PV1 + 0.25, 0, H0 + 0.18, cBorde, { tope: cBorde.clone().multiplyScalar(1.1) });
        cj(solido, PU0 - 0.25, PU0, PV0, PV1, 0, H0 + 0.18, cBorde, { tope: cBorde.clone().multiplyScalar(1.1) });
        cj(solido, PU1, PU1 + 0.25, PV0, PV1, 0, H0 + 0.18, cBorde, { tope: cBorde.clone().multiplyScalar(1.1) });
        // la franja pintada que separa el andén de la estiba (a rayas) y el contorno del lugar del camión
        for (let u = PU0 + 0.6, k = 0; u < PU1 - 0.6; u += 1.2, k++) losa(juntas, u, u + 0.7, -A / 2 - 1.15, -A / 2 - 1.0, H0 + 0.006, 0.7, 0.15, () => cRaya);
        const UT = -0.6, LT = 9.2, WT = 2.5, VT = VF - WT / 2;     // el camión: centro (u, v), largo y ancho
        for (const vv of [VT - WT / 2 - 0.55, VT + WT / 2 + 0.4]) losa(juntas, UT - LT / 2 - 0.6, UT + LT / 2 + 0.6, vv - 0.06, vv + 0.06, H0 + 0.006, 12, 0.12, () => cRaya);
        for (const uu of [UT - LT / 2 + 1.1, UT - LT / 2 + 2.5]) cj(solido, uu - 0.12, uu + 0.12, VT - 1.0, VT + 1.0, H0, H0 + 0.12, cRaya.clone().multiplyScalar(0.9));

        // ================= la ESTIBA: bloques de tarimas con sacos (una malla viva: cada cosa aparece en su turno)
        const nr = A > 9 ? 2 : 1, bd = (A - (nr - 1) * 0.9) / nr, ntv = Math.max(1, Math.floor(bd / 1.0 + 1e-6));
        const nb = Math.max(1, Math.round((L + 0.9) / 5.4)), bl = (L - (nb - 1) * 0.9) / nb, ntu = Math.max(1, Math.floor(bl / 1.2 + 1e-6));
        const NM = Math.max(1, Math.round(H / 1.2)), HM = H / NM, TH = 0.13, KL = 7, SH = (HM - TH) / KL, NSL = NM * (KL + 1);
        const pila = malla.nueva(), items = [], bloques = [];
        const nB = nb * nr;
        for (let ri = 0; ri < nr; ri++) for (let bi = 0; bi < nb; bi++) {
          const uc = -L / 2 + bl / 2 + bi * (bl + 0.9), vc = -A / 2 + bd / 2 + ri * (bd + 0.9);
          const ub0 = uc - ntu * 0.6, vb0 = vc - ntv * 0.5, ord = nB > 1 ? (ri * nb + bi) / (nB - 1) : 0;
          const B = { uc, vc, ub0, vb0, ub1: ub0 + ntu * 1.2, vb1: vb0 + ntv * 1.0, ord, items: [] };
          // las tarimas, de atrás hacia adelante
          const tars = [];
          for (let j = ntv - 1; j >= 0; j--) for (let i = 0; i < ntu; i++) tars.push([ub0 + 0.6 + i * 1.2, vb0 + 0.5 + j * 1.0, i, j]);
          for (let s = 0; s < NSL; s++) {
            const m = Math.floor(s / (KL + 1)), jj = s % (KL + 1), bs = m * HM + (jj === 0 ? 0 : TH + (jj - 1) * SH), hs = jj === 0 ? TH : SH;
            const lista = [];
            if (jj === 0) for (const [tu, tv] of tars) lista.push({ k: "t", tu, tv });
            else for (const [tu, tv, i, j] of tars) for (let q = 0; q < 2; q++) lista.push({ k: "s", tu, tv, q, borde: i === 0 || j === 0 || i === ntu - 1 || j === ntv - 1 });
            lista.forEach((it, k) => {
              const v0 = pila.pos.length / 3, h0 = H0 + bs, id = items.length;
              if (it.k === "t") tarima(pila, it.tu, it.tv, h0, TH);
              else {
                const par = jj % 2 === 0, jit = (hz(id, 41) - 0.5) * 0.05, rj = (hz(id, 42) - 0.5) * 0.06;
                const tono = cSaco.clone().multiplyScalar(0.9 + 0.13 * hz(id, 43));
                if (par) saco(pila, it.tu - 0.29 + 0.58 * it.q + jit, it.tv + jit * 0.6, h0, Math.PI / 2 + rj, 0.96, 0.57, SH, tono);
                else saco(pila, it.tu + jit * 0.6, it.tv - 0.25 + 0.5 * it.q + jit, h0, rj, 1.16, 0.48, SH, tono);
              }
              const v1 = pila.pos.length / 3;
              const it2 = { v0, v1, thr: bs + hs * (k + 0.5) / lista.length, top: bs + hs, drop: it.k === "t" ? 0.25 : 0.55, b: B };
              items.push(it2); B.items.push(it2);
            });
          }
          bloques.push(B);
        }
        const gPila = malla.geometria(pila), matPila = malla.material({ desfase: 0 });
        const mPila = new THREE.Mesh(gPila, matPila); mPila.frustumCulled = false; mPila.renderOrder = 5; scene.add(mPila);
        const PA = gPila.attributes.position, PB = Float32Array.from(PA.array);

        // el filo en el acento: un marco delgado sobre el borde de cada bloque (armado en h = 0; sube con su nivel)
        const filos = [];
        if (p.acento) {
          const matF = malla.material(), ac = tonos.acento.clone();
          for (const B of bloques) {
            const f = malla.nueva(), w = 0.09, hh = 0.07, o = 0.05;
            cj(f, B.ub0 - o, B.ub1 + o, B.vb0 - o, B.vb0 - o + w, H0, H0 + hh, ac);
            cj(f, B.ub0 - o, B.ub1 + o, B.vb1 + o - w, B.vb1 + o, H0, H0 + hh, ac);
            cj(f, B.ub0 - o, B.ub0 - o + w, B.vb0 - o, B.vb1 + o, H0, H0 + hh, ac);
            cj(f, B.ub1 + o - w, B.ub1 + o, B.vb0 - o, B.vb1 + o, H0, H0 + hh, ac);
            const m = new THREE.Mesh(malla.geometria(f), matF); m.frustumCulled = false; m.renderOrder = 6; scene.add(m); filos.push(m);
          }
          matF.uniforms.uBrillo.value = noche ? 1.5 : 1.2;
        }

        // ================= el camión de plataforma (genérico): cabina adelante (u+), plataforma con sacos, llantas
        const cam = malla.nueva(), vidrio = malla.nueva(), faros = malla.nueva();
        const TU0 = UT - LT / 2, TU1 = UT + LT / 2, TV0 = VT - WT / 2, TV1 = VT + WT / 2, HP = 1.2, CAB = 2.3;
        if (p.camion) {
          const tv = (a) => VT + a;
          // chasis y defensas
          cj(cam, TU0 + 0.2, TU1 - 0.2, tv(-0.5), tv(0.5), 0.62, 0.86, cOscuro);
          cj(cam, TU1 - 0.15, TU1 + 0.1, TV0 + 0.05, TV1 - 0.05, 0.45, 0.75, cMetal);
          // la plataforma: piso de tablas, travesaños y los postes laterales
          const PU1_ = TU1 - CAB - 0.25;
          cj(cam, TU0, PU1_, TV0, TV1, HP - 0.16, HP, cMadera.clone().multiplyScalar(0.85), { tope: cMadera });
          for (let u = TU0 + 0.3; u < PU1_ - 0.1; u += 0.9) cj(cam, u - 0.05, u + 0.05, TV0 - 0.02, TV1 + 0.02, HP - 0.3, HP - 0.16, cOscuro);
          for (let u = TU0 + 0.08; u <= PU1_ - 0.05; u += (PU1_ - TU0 - 0.16) / 5) for (const vv of [TV0 + 0.04, TV1 - 0.04]) cj(cam, u - 0.05, u + 0.05, vv - 0.04, vv + 0.04, HP, HP + 0.55, cMetal);
          cj(cam, PU1_ - 0.1, PU1_ + 0.05, TV0, TV1, HP, HP + 1.2, cMetal.clone().multiplyScalar(0.9));   // la cabecera
          // los sacos de la plataforma: dos camadas trabadas, más bajos hacia atrás (de ahí toman los estibadores)
          let ks = 0;
          for (let l = 0; l < 2; l++) for (let u = TU0 + 0.55; u < PU1_ - 0.5; u += 1.0) {
            if (l === 1 && u < TU0 + 2.0) continue;
            for (let q = 0; q < 2; q++) { const tono = cSaco.clone().multiplyScalar(0.9 + 0.13 * hz(ks++, 44));
              saco(cam, u + (hz(ks, 45) - 0.5) * 0.06, VT - 0.55 + 1.1 * q, HP + l * 0.2, (l % 2 ? Math.PI / 2 : 0) + (hz(ks, 46) - 0.5) * 0.08, 0.95, l % 2 ? 0.95 : 0.55, 0.2, tono); }
          }
          // la cabina: cuerpo, cofre bajo, techo, ventanas (con luz de noche) y espejos
          const CU0 = TU1 - CAB;
          cj(cam, CU0, TU1 - 0.7, TV0 + 0.05, TV1 - 0.05, 0.8, 2.75, cCabina, { tope: cCabina.clone().multiplyScalar(1.12) });
          cj(cam, TU1 - 0.7, TU1, TV0 + 0.12, TV1 - 0.12, 0.8, 1.65, cCabina.clone().multiplyScalar(0.94), { tope: cCabina.clone().multiplyScalar(1.05) });
          cj(cam, TU1 - 0.06, TU1 + 0.02, TV0 + 0.4, TV1 - 0.4, 0.95, 1.45, cOscuro);          // la parrilla
          const vid = (P, ref) => cara(vidrio, P, cVidrio, ref);
          vid([E(TU1 - 0.69, TV0 + 0.2, 1.8), E(TU1 - 0.69, TV1 - 0.2, 1.8), E(TU1 - 0.72, TV1 - 0.2, 2.55), E(TU1 - 0.72, TV0 + 0.2, 2.55)], [ux, 0, -uy]);
          for (const [vv, d] of [[TV0 + 0.04, -1], [TV1 - 0.04, 1]]) vid([E(CU0 + 0.35, vv, 1.75), E(TU1 - 0.85, vv, 1.75), E(TU1 - 0.85, vv, 2.5), E(CU0 + 0.35, vv, 2.5)], [-uy * d, 0, -ux * d]);
          for (const [vv, d] of [[TV0 - 0.2, -1], [TV1 + 0.2, 1]]) cj(cam, TU1 - 0.85, TU1 - 0.75, vv - 0.05 * d, vv + 0.05 * d, 1.8, 2.2, cOscuro);
          for (const vv of [TV0 + 0.32, TV1 - 0.32]) cara(faros, [E(TU1 + 0.03, vv - 0.16, 1.05), E(TU1 + 0.03, vv + 0.16, 1.05), E(TU1 + 0.03, vv + 0.16, 1.3), E(TU1 + 0.03, vv - 0.16, 1.3)], cLuz.clone().multiplyScalar(noche ? 1 : 0.55), [ux, 0, -uy]);
          // las llantas: delanteras sencillas, dos ejes atrás
          for (const uu of [TU1 - 1.15, TU0 + 1.3, TU0 + 2.35]) for (const [a, b] of [[TV0 - 0.02, TV0 + 0.32], [TV1 - 0.32, TV1 + 0.02]])
            rueda(cam, uu, a, b, 0.5, 0.5, 16, cLlanta, cMetal.clone().multiplyScalar(1.1));
        }

        // ================= tarimas vacías apiladas, un tope y los postes de reflector
        for (const [uu, vv, n] of [[PU1 - 1.4, PV1 - 1.2, 6], [PU1 - 1.4, PV1 - 2.4, 4], [PU0 + 1.4, PV1 - 1.2, 5]])
          for (let k = 0; k < n; k++) tarima(solido, uu + (hz(k + uu * 3, 47) - 0.5) * 0.08, vv + (hz(k + vv * 5, 48) - 0.5) * 0.08, H0 + k * TH, TH);
        const lampara = malla.nueva(), foco = malla.nueva(), manchas = malla.nueva();
        const POSTES = [[PU0 + 0.6, PV1 - 0.4], [PU1 - 0.6, PV1 - 0.4], [PU1 - 0.6, PV0 + 0.6]];
        for (const [u, v] of POSTES) {
          cil(solido, u, v, H0, H0 + 0.3, 0.22, 12, cBorde, cBorde);
          cil(solido, u, v, H0 + 0.3, 8.2, 0.09, 12, cMetal, null);
          // la cabeza del reflector, inclinada hacia la estiba
          const du = -u, dv = -v, l = Math.hypot(du, dv) || 1, au = du / l * 0.45, av = dv / l * 0.45;
          cj(lampara, u + au - 0.32, u + au + 0.32, v + av - 0.32, v + av + 0.32, 8.05, 8.35, cOscuro.clone().multiplyScalar(1.4));
          cj(solido, Math.min(u, u + au) - 0.04, Math.max(u, u + au) + 0.04, Math.min(v, v + av) - 0.04, Math.max(v, v + av) + 0.04, 8.15, 8.22, cMetal);
          cara(foco, [E(u + au - 0.28, v + av - 0.28, 8.04), E(u + au + 0.28, v + av - 0.28, 8.04), E(u + au + 0.28, v + av + 0.28, 8.04), E(u + au - 0.28, v + av + 0.28, 8.04)],
            cLuz.clone().multiplyScalar(noche ? 1 : 0.4), [0, -1, 0]);
          if (noche) {
            const cu = u + du / l * 4.5, cv = v + dv / l * 4.5, q = manchas.pos.length / 3, nc = cLuz.clone().multiplyScalar(0.2), R = 7.5, S = 24;
            manchas.pos.push(...E(cu, cv, H0 + 0.015)); manchas.col.push(nc.r, nc.g, nc.b);
            for (let i = 0; i <= S; i++) { const a = TAU * i / S; manchas.pos.push(...E(cu + R * Math.cos(a), cv + R * 0.8 * Math.sin(a), H0 + 0.015)); manchas.col.push(0, 0, 0); }
            for (let i = 0; i < S; i++) manchas.idx.push(q, q + 1 + i, q + 2 + i);
          }
        }
        if (noche && p.camion) {         // el cono de los faros en el piso, adelante del camión
          const q = manchas.pos.length / 3, nc = cLuz.clone().multiplyScalar(0.16);
          manchas.pos.push(...E(TU1 + 0.2, VT, H0 + 0.016)); manchas.col.push(nc.r, nc.g, nc.b);
          for (let i = 0; i <= 10; i++) { const a = -0.45 + 0.9 * i / 10; manchas.pos.push(...E(TU1 + 0.2 + 3.2 * Math.cos(a), VT + 3.2 * Math.sin(a), H0 + 0.016)); manchas.col.push(0, 0, 0); }
          for (let i = 0; i < 10; i++) manchas.idx.push(q, q + 1 + i, q + 2 + i);
        }

        // ================= los estibadores (persona, pose descargar) y el saco claro que cada uno baja
        const NP = p.camion ? clamp(p.personas | 0, 0, 2) : 0, AC = 0.75, TR = 2.0, ALTO = HP + 0.1;
        const EST = [[TU0 + 1.0, 7.2, 0.15], [TU0 + 3.4, 6.6, 0.62]].slice(0, NP);   // [u, periodo, fase]
        const VP = VF + AC;                                                        // de pie a 0.75 m de la orilla, mirando al camión
        const dX = uy, dY = -ux;                                                   // hacia v− (el camión), en el mundo
        const camisas = dia ? [lin(COL.mar).multiplyScalar(0.72), tonos.mal.clone()] : noche ? [lin(COL.costa), tonos.mal.clone()] : [lin(COL.mar), tonos.mal.clone()];
        const flP = NP ? ctx.flota("persona", NP, { tamano: 1, lev: H0, orden: 6, semilla: p.semilla % 991, color: (i) => camisas[i % 2],
          pose: (i) => ({ nombre: "descargar", periodo: EST[i][1], fase: EST[i][2], saco: false, pila: 0, alto: ALTO, alcance: AC, trecho: TR }) }) : null;
        // el saco de cada uno (una malla que se coloca por t) y los que ya dejaron al pie de la estiba
        const TS = 0.2, sacoM = malla.nueva();
        saco(sacoM, 0, 0, 0, 0, 0.72, 0.44, TS, cSaco, (u, v, h) => [u * M, (h - TS / 2) * M, -v * M]);   // en el origen, a lo largo de x
        const matSaco = malla.material(), gS = malla.geometria(sacoM), mSacos = EST.map(() => { const m = new THREE.Mesh(gS, matSaco); m.frustumCulled = false; m.renderOrder = 6; scene.add(m); return m; });
        const X1 = Math.max(0, AC - 0.5), X2 = X1 - TR;
        const pieEst = (ue, ox, oz) => [ue + (-oz) * 1, VP - ox];               // marco del objeto → (u, v): adelante = v−, derecha = u−
        for (const [ue] of EST) for (const [oz, hh, a] of [[0.55, 0, 0.1], [-0.55, 0, -0.08], [0.25, TS, 1.5]]) {
          const [uu, vv] = pieEst(ue, X2 - 0.45 - 0.05, oz);
          saco(solido, uu, vv, H0 + hh, Math.PI / 2 + a, 0.72, 0.44, TS, cSaco.clone().multiplyScalar(0.92 + 0.1 * hz(Math.round(uu * 7), 49)));
        }
        // dónde está el saco del estibador en t (la misma cuenta que la pose `descargar` del objeto persona)
        const sacoEn = (t, per, f0) => {
          const f = fr(t / per + f0);
          let X = X1, yaw = 0, q = 0, b = 0, cae = -1;
          if (f < 0.1) { /* se arrima */ }
          else if (f < 0.28) q = s3((f - 0.1) / 0.18);
          else if (f < 0.36) { q = 1; yaw = Math.PI * s3((f - 0.28) / 0.08); }
          else if (f < 0.56) { q = 1; yaw = Math.PI; const w = (f - 0.36) / 0.2; X = X1 + (X2 - X1) * (0.15 * s3(w) + 0.85 * w); }
          else if (f < 0.66) { q = 1; yaw = Math.PI; X = X2; b = s3((f - 0.56) / 0.1); }
          else if (f < 0.7) { yaw = Math.PI; X = X2; b = 1 - 0.4 * s3((f - 0.66) / 0.04); cae = (f - 0.66) / 0.04; }
          else if (f < 0.77) { yaw = Math.PI * (1 + s3((f - 0.7) / 0.07)); X = X2; }
          else { yaw = 0; X = X2; }
          const dy = 0.88 * (Math.cos(0.6 * b) - 1);
          const pl = [AC - X1 + 0.15, ALTO + 0.15, 0], hom = [0.0, 1.6, 0.27], bajo = [0.45, 0.62, 0];
          let cx, cy, cz, ox, oy, oz, giro, ks = 1;
          if (b > 0 || cae >= 0) { const bb = cae >= 0 ? 1 : b; cx = hom[0] + (bajo[0] - hom[0]) * bb; cy = hom[1] + (bajo[1] - hom[1]) * bb + 0.12 * Math.sin(Math.PI * bb); cz = hom[2] * (1 - bb); }
          else { cx = pl[0] + (hom[0] - pl[0]) * q; cy = pl[1] + (hom[1] - pl[1]) * q + 0.16 * Math.sin(Math.PI * q); cz = hom[2] * q * q; }
          if (cae >= 0 || f >= 0.7) {
            const g = cae >= 0 ? Math.min(1, cae) : 1;
            ox = X2 - bajo[0]; oy = 0.62 - (0.62 - TS / 2) * g * g; oz = 0; giro = Math.PI;
            if (f >= 0.9) ks = 1 - s3((f - 0.9) / 0.1);
          } else { ox = X + cx * Math.cos(yaw) + cz * Math.sin(yaw); oy = dy + cy; oz = -cx * Math.sin(yaw) + cz * Math.cos(yaw); giro = yaw; }
          if (f < 0.05) ks = s3(f / 0.05);
          return { ox, oy, oz, giro, ks };
        };

        // ================= la sombra de contacto (bajo los bloques llenos, el camión y las tarimas sueltas)
        const KS = ctx.CFG.sombra_contacto || (dia ? 0.4 : 0.22);
        const so = { pos: [], a: [], idx: [] };
        const sombraRect = (u0, u1, v0, v1, pad) => {
          const anillo = (d, al) => [[u0 - d, v0 - d], [u1 + d, v0 - d], [u1 + d, v1 + d], [u0 - d, v1 + d]].map(([u, v]) => ({ P: E(u, v, H0 + 0.012), a: al }));
          const I = anillo(0, 1), O = anillo(pad, 0), q = so.pos.length / 3;
          for (const x of I.concat(O)) { so.pos.push(...x.P); so.a.push(x.a); }
          so.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; so.idx.push(q + i, q + 4 + i, q + 4 + j, q + i, q + 4 + j, q + j); }
        };
        if (p.camion) sombraRect(TU0, TU1, TV0, TV1, 0.7);
        sombraRect(PU1 - 2.0, PU1 - 0.8, PV1 - 2.9, PV1 - 0.7, 0.4); sombraRect(PU0 + 0.8, PU0 + 2.0, PV1 - 1.7, PV1 - 0.7, 0.4);
        const gSo = new THREE.BufferGeometry();
        gSo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(so.pos), 3));
        gSo.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(so.a), 1));
        gSo.setIndex(so.idx);
        const sombraMat = (k) => new THREE.ShaderMaterial({ uniforms: { uK: { value: k } }, transparent: true, depthWrite: false,
          polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
          vertexShader: "attribute float aA; varying float vA; void main(){ vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader: "uniform float uK; varying float vA; void main(){ float a = uK * vA * vA; gl_FragColor = vec4(0.0, 0.0, 0.0, a); }" });
        const mSo = new THREE.Mesh(gSo, sombraMat(KS * 0.75)); mSo.frustumCulled = false; mSo.renderOrder = 4; scene.add(mSo);
        // la sombra de cada bloque: sube de 0 a llena con su primera camada
        const sb = { pos: [], a: [], idx: [] };
        for (const B of bloques) {
          const anillo = (d, al) => [[B.ub0 - d, B.vb0 - d], [B.ub1 + d, B.vb0 - d], [B.ub1 + d, B.vb1 + d], [B.ub0 - d, B.vb1 + d]].map(([u, v]) => ({ P: E(u, v, H0 + 0.013), a: al }));
          const I = anillo(0, 1), O = anillo(0.7, 0), q = sb.pos.length / 3;
          for (const x of I.concat(O)) { sb.pos.push(...x.P); sb.a.push(x.a); }
          sb.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; sb.idx.push(q + i, q + 4 + i, q + 4 + j, q + i, q + 4 + j, q + j); } }
        const gSb = new THREE.BufferGeometry();
        gSb.setAttribute("position", new THREE.BufferAttribute(new Float32Array(sb.pos), 3));
        const aSb = new THREE.BufferAttribute(new Float32Array(sb.a), 1); gSb.setAttribute("aA", aSb); gSb.setIndex(sb.idx);
        const SB0 = Float32Array.from(sb.a);
        const mSb = new THREE.Mesh(gSb, sombraMat(KS * 0.85)); mSb.frustumCulled = false; mSb.renderOrder = 4; scene.add(mSb);

        // ================= las mallas fijas
        malla.poner(piso, malla.material({ desfase: 2, textura: 0.4 }), 2);
        malla.poner(juntas, malla.material({ desfase: 3 }), 3);
        const matSol = malla.material({ desfase: 1 }); malla.poner(solido, matSol, 3);
        const matCam = malla.material(); malla.poner(cam, matCam, 5);
        malla.poner(vidrio, malla.material(), 5).material.uniforms.uBrillo.value = noche ? 1.7 : 1.1;
        malla.poner(faros, malla.material(), 5).material.uniforms.uBrillo.value = noche ? 2.0 : 1.0;
        malla.poner(lampara, malla.material(), 5);
        malla.poner(foco, malla.material(), 5).material.uniforms.uBrillo.value = noche ? 2.0 : 1.0;
        if (noche) malla.poner(manchas, malla.material({ aditivo: true, desfase: 4 }), 4);

        // ================= el polvo al asentarse un saco (puntos que se calculan de t)
        const NPF = 48, gP = new THREE.BufferGeometry(), posP = new Float32Array(NPF * 3), aP = new Float32Array(NPF);
        gP.setAttribute("position", new THREE.BufferAttribute(posP, 3)); gP.setAttribute("aK", new THREE.BufferAttribute(aP, 1));
        const cPolvo = cSaco.clone().lerp(cLuz, 0.3);
        const matP = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 }, uTam: { value: M }, cA: { value: cPolvo } }, transparent: true, depthWrite: false,
          vertexShader: "attribute float aK; uniform float uPx, uTam; varying float vK; void main(){ vK = aK; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
            " gl_PointSize = aK > 0.0 ? clamp(0.16 * uTam * uPx / max(1e-3, -mv.z), 1.5, 28.0) : 0.0; }",
          fragmentShader: "uniform vec3 cA; varying float vK; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;" +
            " vec3 s = mix(cA * 12.92, 1.055 * pow(max(cA, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, cA)); gl_FragColor = vec4(s, vK * (1.0 - smoothstep(0.2, 1.0, r)) * 0.5); }" });
        const mP = new THREE.Points(gP, matP); mP.frustumCulled = false; mP.renderOrder = 9; scene.add(mP);

        // ================= el nivel en cualquier t: de los `crecer` de esta pieza (la misma cuenta que el evento)
        const evs = ((ctx.M && ctx.M.eventos) || []).filter((e) => e.tipo === "crecer" && e.pieza === p.id).slice().sort((a, b) => a.t - b.t);
        const nivelEn = (t) => {
          if (!evs.length) return clamp(p.inicio, 0, 1);
          let Lv = evs[0].de !== undefined && evs[0].de !== null ? evs[0].de : p.inicio;
          for (const e of evs) {
            if (t < e.t && !(e.t <= 0.1)) continue;
            const de = e.de !== undefined && e.de !== null ? e.de : Lv;
            const u = clamp((t - e.t) / Math.max(1e-3, e.dur) + (e.t <= 0.1 ? 0.1 : 0), 0, 1);
            Lv = de + (e.a - de) * ease(u);
          }
          return clamp(Lv, 0, 1);
        };
        const ST = nB > 1 ? 0.15 : 0;
        const altoB = (f, B) => H * clamp(f * (1 + ST) - ST * B.ord, 0, 1);

        return { id: p.id, M, E, W, H0, items, bloques, PA, PB, filos, altoB, nivelEn, mSacos, EST, sacoEn, pieEst, dX, dY, flP, VP,
          aSb, SB0, gP, posP, aP, NPF, matP, mats: [matPila, matSaco, matCam] };
      });
    },

    en(t, lista, ctx) {
      const { clamp } = ctx;
      const TF = 0.3;
      for (const s of lista) {
        const b = ctx.cuadro.brillo && ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) m.uniforms.uBrillo.value = 1 + 0.45 * kb;
        // ---- la estiba: el nivel de cada bloque ahora y hace TF s (lo que cayó en ese lapso todavía va en el aire)
        const fN = s.nivelEn(t), fA = s.nivelEn(t - TF);
        const hN = s.bloques.map((B) => s.altoB(fN, B)), hA = s.bloques.map((B) => s.altoB(fA, B));
        s.bloques.forEach((B, i) => { B.hN = hN[i]; B.hA = hA[i]; });
        const P = s.PA.array, PB = s.PB;
        let np = 0;
        for (const it of s.items) {
          const B = it.b, o = it.v0 * 3, n = (it.v1 - it.v0) * 3;
          if (B.hN < it.thr - 1e-6) {                       // todavía no llega: se encoge a un punto
            const x = PB[o], y = PB[o + 1], z = PB[o + 2];
            for (let k = 0; k < n; k += 3) { P[o + k] = x; P[o + k + 1] = y; P[o + k + 2] = z; }
            continue;
          }
          let dy = 0;
          if (B.hA < it.thr - 1e-6) {                        // llegó en los últimos TF s: cuándo (bisección sobre el nivel)
            let lo = t - TF, hi = t;
            for (let q = 0; q < 14; q++) { const mid = (lo + hi) / 2; if (s.altoB(s.nivelEn(mid), B) >= it.thr) hi = mid; else lo = mid; }
            const pr = clamp((t - hi) / TF, 0, 1);
            dy = pr < 0.78 ? it.drop * (1 - (pr / 0.78) * (pr / 0.78)) : 0.05 * Math.sin(Math.PI * (pr - 0.78) / 0.22);
            if (pr > 0.7 && np < s.NPF) {                    // el polvo al asentarse
              const cx = PB[o], cz = PB[o + 2], cy = PB[o + 1];
              for (let k = 0; k < 3 && np < s.NPF; k++, np++) {
                const a = 6.283 * ctx.hash(it.v0 + k, 51), q = (pr - 0.7) / 0.3, rr = (0.2 + 0.5 * q) * s.M;
                s.posP[np * 3] = cx + rr * Math.cos(a); s.posP[np * 3 + 1] = cy + (0.05 + 0.25 * q) * s.M; s.posP[np * 3 + 2] = cz + rr * Math.sin(a);
                s.aP[np] = Math.sin(Math.PI * q) * 0.8;
              }
            }
          }
          const d = dy * s.M;
          for (let k = 0; k < n; k += 3) { P[o + k] = PB[o + k]; P[o + k + 1] = PB[o + k + 1] + d; P[o + k + 2] = PB[o + k + 2]; }
        }
        for (; np < s.NPF; np++) s.aP[np] = 0;
        s.PA.needsUpdate = true; s.gP.attributes.position.needsUpdate = true; s.gP.attributes.aK.needsUpdate = true;
        s.matP.uniforms.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        // ---- el filo en el acento y la sombra de cada bloque
        s.filos.forEach((m, i) => { const h = hN[i]; m.position.y = h * s.M; m.visible = h > 0.05; });
        s.bloques.forEach((B, i) => { const k = clamp(hN[i] / 0.3, 0, 1); for (let j = 0; j < 8; j++) s.aSb.array[i * 8 + j] = s.SB0[i * 8 + j] * k; });
        s.aSb.needsUpdate = true;
        // ---- los estibadores y su saco
        if (s.flP) {
          s.EST.forEach(([ue, per, f0], i) => {
            const [x, y] = s.W(ue, s.VP); s.flP.poner(i, x, y, s.dX, s.dY, 1, 0, 0);
            const S = s.sacoEn(t, per, f0), [uu, vv] = s.pieEst(ue, S.ox, S.oz), Pp = s.E(uu, vv, s.H0 + S.oy), m = s.mSacos[i];
            m.position.set(Pp[0], Pp[1], Pp[2]);
            m.rotation.set(0, Math.atan2(s.dY, s.dX) + S.giro, 0);
            m.scale.setScalar(Math.max(1e-4, S.ks));
          });
          s.flP.listo();
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
