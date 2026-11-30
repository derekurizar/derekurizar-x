// Evento «deslavebarrio» (ficha: deslavebarrio.json; reglas: scripts/maqueta_tipos/deslavebarrio.py): un trozo del talud
// de un barranco poblado se desprende y baja con tierra, piedras, basura del relleno y polvo hasta tocar unas pocas casas
// del pie: el lodo les llega a media pared y los techos de lámina quedan torcidos (sin derrumbe, sin nadie atrapado). La
// gente de las casas de al lado sale a mirar; si se pide, una cuadrilla llega después a descombrar (herramienta genérica).
// - EL MARCO: s = unidades desde el desprendimiento (`desde`) hacia el pie (`hacia`), en planta; l = de lado (unidades).
//   La cara mide `sp` en planta; las casas tocadas van al pie, en filas; el frente del lodo llega a `sp + reach`.
// - EL SUELO: el de la pieza (ctx.altura: una barrancopuente publica su ladera). Si no trae la caída (sin pieza), el módulo
//   dibuja su propia ladera de relleno (tierra con basura, matas ralas), con dos casas arriba y vecinas y una calle abajo.
// - LA MASA: una malla en (s, w) posada sobre el suelo; el frente va en frente(x) (la MISMA cuenta que el .py): cae
//   acelerando por la cara, choca al pie y se extiende frenando entre las casas; la cuña contra el pie y el lóbulo quedan.
// Seek puro: todo sale de t (y de t − e.t); el azar es ctx.hash. Sin colores escritos. Nada de texto en el 3D.
(function (MAQ) {
  const XR = 0.36, XF = 0.82, RAMPA = 3.0, NW = 41, REPOSO = Math.tan(34 * Math.PI / 180);
  const FONDO = 5.5, ANCHO = 5.0, FILA = 8.0, LADO = 7.2, HD_M = 1.35;
  const liso = (a, b, x) => { if (b === a) return x >= b ? 1 : 0; const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const sq = (v) => v * v;
  const frente = (x, sp, sf, s0) => {
    x = Math.min(1, Math.max(0, x));
    if (x <= XR) return s0 + (sp - s0) * sq(x / XR);
    const u = Math.min(1, (x - XR) / (XF - XR)); return sp + (sf - sp) * (1 - sq(1 - u));
  };

  // un lote de triángulos con la luz horneada (cajas, rocas, matas): estático (se arma una vez) o por cuadro
  function lote(ctx, cap, mat, orden) {
    const { THREE } = ctx, g = new THREE.BufferGeometry(), pos = new Float32Array(cap * 9), col = new Float32Array(cap * 9);
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = orden; m.visible = false; ctx.scene.add(m);
    return { m, pos, col, n: 0, cap };
  }
  function pegarM(ctx, L, V, mt, c) {           // V: triángulos del molde (no indexados); mt: Matrix4.elements
    const m = mt;
    for (let o = 0; o + 8 < V.length && L.n < L.cap; o += 9) {
      const p = [];
      for (let z = 0; z < 3; z++) { const a = V[o + z * 3], b = V[o + z * 3 + 1], cc = V[o + z * 3 + 2];
        p.push(m[0] * a + m[4] * b + m[8] * cc + m[12], m[1] * a + m[5] * b + m[9] * cc + m[13], m[2] * a + m[6] * b + m[10] * cc + m[14]); }
      const e1x = p[3] - p[0], e1y = p[4] - p[1], e1z = p[5] - p[2], e2x = p[6] - p[0], e2y = p[7] - p[1], e2z = p[8] - p[2];
      const nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x, nn = Math.hypot(nx, ny, nz) || 1;
      const l = c.luz ? 1 : ctx.sombra(nx / nn, ny / nn, nz / nn), q = L.n * 9;
      for (let z = 0; z < 9; z++) L.pos[q + z] = p[z];
      for (let z = 0; z < 3; z++) { L.col[q + z * 3] = c.r * l; L.col[q + z * 3 + 1] = c.g * l; L.col[q + z * 3 + 2] = c.b * l; }
      L.n++;
    }
  }
  function cerrarLote(L) {
    const g = L.m.geometry; g.setDrawRange(0, L.n * 3);
    g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; L.m.visible = L.n > 0;
  }

  function preparar(ctx, e, ie) {
    const { THREE, malla, tonos, lin, COL, ES, hash, scene, metros } = ctx;
    const oscuro = ES.modo === 1, noche = !!ES.noche, M = metros(1);
    const hz = (i, k) => hash(i + 7919 * (ie + 1) + (e.semilla | 0) * 131, k);
    const alt = ctx.altura || ctx.suelo;
    const SP = e.sp, REACH = e.reach, SF = SP + REACH, S0 = Math.min(0.3 * SP, 4 * M), H = e.alto, HD = HD_M * M, HW = e.hw0;
    const P = (s, l) => [e.x0 + e.dx * s + e.tx * l, e.y0 + e.dy * s + e.ty * l];
    const [xp, yp] = P(SP, 0), zPie = alt(xp, yp);
    const sintetica = (alt(e.x0, e.y0) - zPie) < 0.5 * H;               // ¿el suelo trae la caída? si no, la ladera es propia
    const LW = HW + 20 * M, SB = -24 * M;                                // la ladera propia: de lado y hacia atrás
    const ruido = (a, b, cel, k) => {
      const fx = a / cel, fy = b / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
      const v = (p, q) => hz((p & 4095) * 4099 + (q & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
    };
    // la ladera propia: meseta arriba, la cara (con el borde redondeado) y el pie; de lado se acaba en lomas
    const perfil = (s) => { const p = Math.min(1, Math.max(0, s / SP)), lab = liso(-1.5 * M, 1.5 * M, s); return 1 - p * (0.6 + 0.4 * lab) - 0.04 * lab * (1 - p); };
    const ladera = (s, l) => {
      const a = liso(LW, LW - 12 * M, Math.abs(l)) * liso(SB, SB + 8 * M, s);
      return zPie + H * perfil(s) * a + (s < SP ? 0.35 * M * (ruido(s / M, l / M, 4, 3) - 0.5) * a : 0);
    };
    const suelo = (s, x, y, l) => (sintetica ? Math.max(alt(x, y), ladera(s, l === undefined ? 0 : l)) : alt(x, y));
    const hw = (s) => s < SP ? HW * (0.6 + 0.4 * liso(0, SP, s)) : HW * (1 + 0.05 * liso(SP, SF, s));

    // colores (del estilo y la paleta)
    const cTierra = lin(COL.tierra_media).lerp(tonos.arena, 0.4).multiplyScalar(oscuro ? 1.15 : 0.8);     // húmeda
    const cTierra2 = cTierra.clone().lerp(tonos.asfalto, 0.28).multiplyScalar(0.85);
    const cFresca = lin(COL.tierra_alta).lerp(tonos.arena, 0.3).multiplyScalar(oscuro ? 1.1 : 0.95);
    const cCicat = cFresca.clone().lerp(cTierra2, 0.35);
    const cRelleno = lin(COL.tierra_media).lerp(tonos.suelo, 0.35).multiplyScalar(oscuro ? 1.05 : 0.92);
    const cMata = tonos.verde.clone().multiplyScalar(oscuro ? 1.0 : 0.85);
    const cBlock = tonos.muro.clone(), cBlock2 = tonos.muro.clone().lerp(tonos.arena, 0.35);
    const cZocalo = tonos.muro.clone().lerp(tonos.asfalto, 0.45);
    const cMadera = lin(COL.tierra_media).lerp(tonos.techo, 0.3).multiplyScalar(0.62);
    const cMadera2 = cMadera.clone().multiplyScalar(0.8);
    const cLamina = tonos.techo.clone().lerp(tonos.asfalto, 0.35), cLaminaOx = tonos.techo.clone().lerp(lin(COL.tierra_alta), 0.45).multiplyScalar(0.8);
    const cPuerta = tonos.asfalto.clone().multiplyScalar(0.55), cVidrio = tonos.asfalto.clone().multiplyScalar(0.4);
    const cLuz = lin(COL.luces); cLuz.luz = true;
    const cCalle = tonos.pavimento.clone().lerp(tonos.asfalto, 0.3), cBordillo = tonos.muro.clone().multiplyScalar(0.9);
    const cToldo = lin(COL.secundario).multiplyScalar(oscuro ? 0.75 : 0.9);
    const cBasura = [tonos.muro.clone(), cLaminaOx.clone(), lin(COL.secundario).multiplyScalar(0.7), tonos.asfalto.clone().multiplyScalar(0.7), cMadera.clone(), tonos.arena.clone()];
    const cPolvo = cFresca.clone().lerp(tonos.arena, 0.4).multiplyScalar(noche ? 0.3 : 1.0);

    // moldes
    const tri = (geo) => Array.from(geo.toNonIndexed().attributes.position.array);
    const T = { caja: tri(new THREE.BoxGeometry(1, 1, 1)), roca: tri(new THREE.IcosahedronGeometry(1, 0)),
      terron: tri(new THREE.DodecahedronGeometry(1, 0)), mata: tri(new THREE.IcosahedronGeometry(1, 1)) };
    const mtx = new THREE.Matrix4(), q4 = new THREE.Quaternion(), eu = new THREE.Euler(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3();
    const rumbo = Math.atan2(e.dy, e.dx);
    // una caja en el mundo: centro (x, y), base a z (unidades), largo a lo largo de d, ancho a lo ancho
    const cajaW = (L, x, y, z0, largo, ancho, alto, c, giro = 0) => {
      eu.set(0, rumbo + giro, 0); q4.setFromEuler(eu); v3.set(x, z0 + alto / 2, -y); s3.set(largo, alto, ancho);
      pegarM(ctx, L, T.caja, mtx.compose(v3, q4, s3).elements, c);
    };

    // ================= lo fijo: la ladera propia (si hace falta), las casas, la calle
    const matS = malla.material({}), matV = malla.material({ desfase: 3 });
    if (noche) matV.uniforms.uBrillo.value = 1.7;
    const fijo = lote(ctx, 60000, matS, 2), vent = lote(ctx, 4000, matV, 3);
    let lad = null;
    if (sintetica) {
      const NS1 = 60, NL1 = 64, g = new THREE.BufferGeometry(), pos = [], col = [], idx = [];
      for (let j = 0; j <= NS1; j++) {
        const s = SB + (SP + 2 * M - SB) * j / NS1;
        for (let i = 0; i <= NL1; i++) {
          const l = -LW + 2 * LW * i / NL1, [x, y] = P(s, l), z = suelo(s, x, y, l);
          pos.push(x, z - 0.02 * M, -y);
          const n1 = ruido(s / M, l / M, 3, 5), n2 = ruido(s / M, l / M, 0.9, 6);
          const cara = s > 0.5 * M && s < SP - 0.5 * M;
          let c = cRelleno.clone().lerp(cTierra2, Math.max(0, 1.4 * n1 - 0.45)).multiplyScalar(0.88 + 0.22 * n2);
          if (!cara && n1 < 0.42) c.lerp(cMata, 0.55);                    // mata rala arriba y al pie
          if (cara && Math.abs(Math.sin(l / M * 1.3 + 4 * n1)) < 0.1) c.multiplyScalar(0.85);   // surcos de la lluvia
          col.push(c.r, c.g, c.b);
        }
      }
      for (let j = 0; j < NS1; j++) for (let i = 0; i < NL1; i++) { const a = j * (NL1 + 1) + i, b = a + 1, c = a + NL1 + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
      // la luz horneada por vértice
      g.computeVertexNormals();
      const N = g.attributes.normal.array, C = new Float32Array(col.length);
      for (let k = 0; k < col.length; k += 3) { const l = ctx.sombra(N[k], N[k + 1], N[k + 2]); C[k] = col[k] * l; C[k + 1] = col[k + 1] * l; C[k + 2] = col[k + 2] * l; }
      g.setAttribute("color", new THREE.BufferAttribute(C, 3));
      lad = new THREE.Mesh(g, malla.material({ textura: 0.6 })); lad.frustumCulled = false; lad.renderOrder = 1; scene.add(lad);
      // basura del relleno y matas, fuera de donde se suelta (lo de ahí viaja con la masa)
      for (let i = 0; i < 150; i++) {
        const k = 900 + i, s = SB * 0.55 + (SP - SB * 0.55) * hz(k, 1), l = (hz(k, 2) - 0.5) * 2 * (LW - 10 * M);
        if (s > -1 * M && s < SP * 0.7 && Math.abs(l) < HW * 0.9) continue;
        const [x, y] = P(s, l), z = suelo(s, x, y, l), r = (0.25 + 0.6 * hz(k, 3)) * M;
        if (hz(k, 4) < 0.3) {
          eu.set(0, hz(k, 5) * 6.3, 0); q4.setFromEuler(eu); v3.set(x, z + 0.45 * r, -y); s3.set(0.9 * r, 0.8 * r, 0.9 * r);
          pegarM(ctx, fijo, T.mata, mtx.compose(v3, q4, s3).elements, cMata.clone().multiplyScalar(0.8 + 0.3 * hz(k, 6)));
        } else {
          eu.set((hz(k, 7) - 0.5) * 0.8, hz(k, 5) * 6.3, (hz(k, 8) - 0.5) * 0.8); q4.setFromEuler(eu); v3.set(x, z + 0.1 * r, -y);
          s3.set(r * (1 + hz(k, 9)), 0.25 * r, r * (0.6 + 0.6 * hz(k, 10)));
          pegarM(ctx, fijo, T.caja, mtx.compose(v3, q4, s3).elements, cBasura[(hz(k, 11) * cBasura.length) | 0].clone().multiplyScalar(0.8 + 0.3 * hz(k, 12)));
        }
      }
    }

    // las casas: {s, l, base, dos, techo: [partes en el marco del techo], toca (fila o −1), id}
    const casas = [];
    const nuevaCasa = (s, l, toca, k) => {
      const [x, y] = P(s, l), dosP = toca === 0 && casas.filter((c) => c.toca === 0).length === 1 && hz(k, 1) < 0.65;
      const ancho = ANCHO * M * (0.88 + 0.22 * hz(k, 2)), fondo = FONDO * M * (0.9 + 0.18 * hz(k, 3)), hw1 = (2.45 + 0.3 * hz(k, 4)) * M;
      let zb = alt(x, y);
      if (sintetica) zb = Math.min(suelo(s - fondo / 2, ...P(s - fondo / 2, l), l), suelo(s + fondo / 2, ...P(s + fondo / 2, l), l));
      casas.push({ s, l, x, y, zb, ancho, fondo, hw1, dos: dosP, toca, k, ox: hz(k, 5) < 0.45 });
    };
    // las tocadas: filas al pie
    const PF = Math.max(1, e.por_fila | 0);
    for (let i = 0; i < (e.casas | 0); i++) {
      const fila = Math.floor(i / PF), enFila = Math.min(PF, (e.casas | 0) - fila * PF), j = i - fila * PF;
      const s = SP + (1.2 + FONDO / 2 + fila * FILA) * M, l = (j - (enFila - 1) / 2) * LADO * M + (hz(i, 20) - 0.5) * 0.8 * M;
      nuevaCasa(s + (hz(i, 21) - 0.5) * 0.6 * M, l, fila, 40 + i);
    }
    const nf = Math.max(1, e.filas | 0);
    // las vecinas (solo con la ladera propia): al lado, fuera del lodo; dos arriba, en riesgo; nada se les hace
    const vecinas = [];
    if (sintetica) {
      for (let f = 0; f < nf + 1; f++) for (const lado of [-1, 1]) for (let k = 0; k < 2; k++) {
        if (f === nf && k === 1) continue;
        const s = SP + (1.2 + FONDO / 2 + f * FILA) * M, l = lado * (HW + (3.2 + ANCHO / 2 + k * LADO) * M);
        vecinas.push(casas.length); nuevaCasa(s, l, -1, 80 + f * 10 + (lado > 0 ? 5 : 0) + k);
      }
      for (const lado of [-1, 1]) nuevaCasa(-6.5 * M, lado * (HW * 0.45 + 3 * M), -1, 120 + (lado > 0 ? 1 : 0));
    }
    const sCalle = SP + (1.2 + FONDO + nf * FILA + 1.5) * M;               // la calle de abajo (pavimentada)
    // armar cada casa: muros fijos (block, segunda planta de madera si toca), puerta, ventanas; el techo va por cuadro
    for (const c of casas) {
      const { x, y, zb, ancho, fondo, hw1, k } = c, cb = (hz(k, 6) < 0.5 ? cBlock : cBlock2).clone().multiplyScalar(0.9 + 0.18 * hz(k, 7));
      cajaW(fijo, x, y, zb - 0.6 * M, fondo + 0.12 * M, ancho + 0.12 * M, 0.95 * M, cZocalo);       // zócalo (y cimiento)
      cajaW(fijo, x, y, zb + 0.35 * M, fondo, ancho, hw1 - 0.35 * M, cb);
      for (let b = 1; b <= 3; b++) cajaW(fijo, x, y, zb + (0.35 + b * (hw1 - 0.5 * M) / 3.6), fondo + 0.03 * M, ancho + 0.03 * M, 0.04 * M, cb.clone().multiplyScalar(0.86));  // hiladas
      let top = zb + hw1;
      if (c.dos) {                                                       // segunda planta de madera (ejemplo, no regla)
        cajaW(fijo, x, y, top, fondo + 0.1 * M, ancho + 0.1 * M, 0.18 * M, cMadera2);
        cajaW(fijo, x, y, top + 0.18 * M, fondo * 0.96, ancho * 0.96, 2.2 * M, cMadera);
        for (let b = 0; b < 7; b++) cajaW(fijo, x, y, top + (0.4 + b * 0.3) * M, fondo * 0.96 + 0.04 * M, ancho * 0.96 + 0.04 * M, 0.035 * M, cMadera2);   // tablas
        top += 2.38 * M;
      }
      c.top = top;
      // el pecho de atrás (el techo cae hacia el frente)
      const [xb, yb] = P(c.s - fondo / 2 + 0.06 * M, c.l);
      cajaW(fijo, xb, yb, top, 0.12 * M, ancho, 0.85 * M, cb.clone().multiplyScalar(0.92));
      // al frente (hacia +d): la puerta y una ventana; de lado, otra ventana
      const sf = c.s + fondo / 2, ld = (hz(k, 8) < 0.5 ? -1 : 1) * ancho * 0.24;
      const [xd, yd] = P(sf + 0.03 * M, c.l + ld); cajaW(fijo, xd, yd, zb + 0.3 * M, 0.08 * M, 1.0 * M, 1.95 * M, cPuerta);
      const [xm, ym] = P(sf + 0.02 * M, c.l + ld); cajaW(fijo, xm, ym, zb + 0.25 * M, 0.06 * M, 1.2 * M, 2.1 * M, cMadera2);   // marco
      c.puerta = P(sf + 0.6 * M, c.l + ld);
      const on = noche && hz(k, 9) < 0.75, cv = on ? cLuz : cVidrio;
      const [xw, yw] = P(sf + 0.05 * M, c.l - ld * 1.1);
      cajaW(fijo, xw, yw, zb + 0.8 * M, 0.06 * M, 1.4 * M, 1.15 * M, cMadera2);
      cajaW(vent, xw, yw, zb + 0.88 * M, 0.08 * M, 1.2 * M, 0.98 * M, cv);
      cajaW(vent, xw, yw, zb + 1.33 * M, 0.1 * M, 1.22 * M, 0.06 * M, cMadera2);      // el travesaño
      const lado = hz(k, 10) < 0.5 ? -1 : 1, [xs, ys] = P(c.s + 0.1 * fondo, c.l + lado * (ancho / 2 + 0.04 * M));
      cajaW(vent, xs, ys, zb + 0.9 * M, 1.0 * M, 0.08 * M, 0.9 * M, noche && hz(k, 11) < 0.5 ? cLuz : cVidrio);
      if (c.dos) { const [xu, yu] = P(sf + 0.06 * M, c.l); cajaW(vent, xu, yu, zb + hw1 + 0.9 * M, 0.08 * M, 1.3 * M, 0.9 * M, noche ? cLuz : cVidrio); }
      // el techo de lámina: en el marco del alero de enfrente (u hacia el frente, h arriba, v de lado), caído 7–10°
      const Lr = fondo + 0.75 * M, Wr = ancho + 0.6 * M, beta = (7 + 3 * hz(k, 12)) * Math.PI / 180, cs = Math.cos(beta), sn = Math.sin(beta);
      const cl = (c.ox ? cLaminaOx : cLamina).clone().multiplyScalar(0.92 + 0.14 * hz(k, 13));
      const partes = [];
      const sobre = (p, v, hh) => [-p * Lr * cs + sn * hh, p * Lr * sn + cs * hh, v];          // punto sobre la lámina
      partes.push({ tpl: "caja", c: cl, p: sobre(0.5, 0, 0), r: [0, 0, -beta], sc: [Lr, 0.05 * M, Wr] });
      const NC = Math.max(6, Math.round(Wr / (0.75 * M)));
      for (let r = 0; r < NC; r++) partes.push({ tpl: "caja", c: cl.clone().multiplyScalar(1.12), p: sobre(0.5, -Wr / 2 + Wr * (r + 0.5) / NC, 0.045 * M), r: [0, 0, -beta], sc: [Lr, 0.04 * M, 0.07 * M] });
      partes.push({ tpl: "caja", c: cl.clone().multiplyScalar(0.8), p: sobre(0.0, 0, -0.02 * M), r: [0, 0, -beta], sc: [0.1 * M, 0.12 * M, Wr] });   // el canto del alero
      // lo que la gente pone sobre la lámina: maderas pesadas, piedras y, a veces, una silla quebrada
      const npl = 1 + ((hz(k, 14) * 2.5) | 0);
      for (let b = 0; b < npl; b++) partes.push({ tpl: "caja", c: cMadera.clone().multiplyScalar(0.85 + 0.3 * hz(k, 15 + b)),
        p: sobre(0.2 + 0.6 * hz(k, 18 + b), (hz(k, 21 + b) - 0.5) * Wr * 0.7, 0.13 * M), r: [0, (hz(k, 24 + b) - 0.5) * 1.2, -beta], sc: [Lr * (0.45 + 0.35 * hz(k, 27 + b)), 0.12 * M, 0.22 * M] });
      for (let b = 0; b < 3; b++) { const rr = (0.16 + 0.12 * hz(k, 30 + b)) * M;
        partes.push({ tpl: "roca", c: tonos.muro.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.85 + 0.25 * hz(k, 33 + b)), p: sobre(0.15 + 0.7 * hz(k, 36 + b), (hz(k, 39 + b) - 0.5) * Wr * 0.85, 0.05 * M + rr * 0.6), r: [hz(k, 42 + b) * 3, hz(k, 45 + b) * 3, 0], sc: [rr, rr * 0.8, rr] }); }
      if (hz(k, 48) < 0.55) {                                            // la silla, volcada sobre la lámina
        const [cu, ch] = sobre(0.55, 0, 0.3 * M), v0 = (hz(k, 49) - 0.5) * Wr * 0.5, cs2 = cMadera.clone().multiplyScalar(1.15);
        partes.push({ tpl: "caja", c: cs2, p: [cu, ch, v0], r: [1.2, 0.4, -beta], sc: [0.45 * M, 0.05 * M, 0.45 * M] });
        partes.push({ tpl: "caja", c: cs2, p: [cu - 0.2 * M, ch + 0.15 * M, v0 + 0.2 * M], r: [0.3, 0.4, -beta], sc: [0.05 * M, 0.5 * M, 0.42 * M] });
        for (let g2 = 0; g2 < 3; g2++) partes.push({ tpl: "caja", c: cs2.clone().multiplyScalar(0.85), p: [cu + (g2 - 1) * 0.18 * M, ch + 0.05 * M, v0 - 0.25 * M], r: [1.4, 0.4, -beta], sc: [0.04 * M, 0.42 * M, 0.04 * M] });
      }
      c.techo = partes;
      c.piv = P(sf + 0.38 * M, c.l);
      c.piz = top - 0.08 * M;
      c.giro = [-(3 + 4 * hz(k, 50)) * Math.PI / 180, (hz(k, 51) - 0.5) * 9 * Math.PI / 180, (hz(k, 52) - 0.5) * 6 * Math.PI / 180];
      c.sTrasera = c.s - fondo / 2;
    }
    // la calle de abajo, con bordillo, y un puesto de comida con su toldo (vida de día; de noche, su foco)
    if (sintetica) {
      const LC = LW - 6 * M, pts = [P(sCalle, -LC), P(sCalle, LC)];
      const ac = malla.nueva(); malla.banda(ac, pts, 5 * M, 0.05 * M, 4 * M, cCalle); malla.poner(ac, malla.material({ textura: 0.5, desfase: 1 }), 1);
      for (const sg of [-1, 1]) { const [xa, ya] = P(sCalle + sg * 2.55 * M, 0); cajaW(fijo, xa, ya, alt(xa, ya), 0.18 * M, 2 * LC, 0.16 * M, cBordillo); }
      const lp = HW + 6 * M, [xq, yq] = P(sCalle - 3.6 * M, -lp), zq = alt(xq, yq);
      cajaW(fijo, xq, yq, zq, 1.0 * M, 2.2 * M, 0.85 * M, cMadera);                   // la mesa
      for (const a of [-1, 1]) for (const b of [-1, 1]) { const [xx, yy] = P(sCalle - 3.6 * M + a * 0.85 * M, -lp + b * 1.25 * M); cajaW(fijo, xx, yy, zq, 0.07 * M, 0.07 * M, 2.2 * M, cMadera2); }
      cajaW(fijo, xq, yq, zq + 2.2 * M, 2.0 * M, 2.9 * M, 0.06 * M, cToldo);          // el toldo
      const [xc, yc] = P(sCalle - 3.6 * M, -lp + 0.5 * M); cajaW(fijo, xc, yc, zq + 0.85 * M, 0.5 * M, 0.5 * M, 0.12 * M, cZocalo);   // el comal
      if (noche) cajaW(vent, xq, yq, zq + 2.0 * M, 0.2 * M, 0.2 * M, 0.15 * M, cLuz);
    }
    cerrarLote(fijo); cerrarLote(vent);

    // ================= la masa (la malla que se mueve)
    const deposito = (s, w, G, n) => {
      const f = Math.pow(Math.max(0, 1 - w * w), 0.6) * (0.88 + 0.24 * n);
      if (s >= SP) {
        const q = (s - SP) / Math.max(1e-3, SF - 0.12 * REACH * w * w - 0.25 * M * n - SP);
        if (q >= 1) return -1;
        const pr = q < 0.7 ? 1 - 0.22 * q / 0.7 : 0.78 * (1 - Math.pow((q - 0.7) / 0.3, 1.4));
        return HD * f * pr;
      }
      return Math.min(zPie + HD * f + REPOSO * (SP - s) - G, 0.85 * H);
    };
    const PASO = Math.max(0.3 * M, Math.min(0.8 * M, SF / 75));
    const NS = Math.max(4, Math.ceil((SF + 0.5 * M) / PASO) + 1), NV = NS * NW;
    const XY = new Float32Array(NV * 2), G = new Float32Array(NV), S = new Float32Array(NS), N1 = new Float32Array(NV), D = new Float32Array(NV), base = new Float32Array(NV * 3);
    for (let j = 0; j < NS; j++) {
      const s = j * PASO, h = hw(s); S[j] = s;
      for (let i = 0; i < NW; i++) {
        const w = -1 + 2 * i / (NW - 1), q = j * NW + i, [x, y] = P(s, w * h);
        XY[q * 2] = x; XY[q * 2 + 1] = y; G[q] = suelo(s, x, y, w * h);
        const n1 = ruido(s / M, w * h / M, 3.2, 11), n2 = ruido(s / M, w * h / M, 1.1, 12);
        N1[q] = n1; D[q] = deposito(s, w, G[q], n1);
        const c = cTierra.clone().lerp(cTierra2, Math.min(1, Math.max(0, 1.3 * n1 - 0.2))).multiplyScalar(0.9 + 0.2 * n2);
        base[q * 3] = c.r; base[q * 3 + 1] = c.g; base[q * 3 + 2] = c.b;
      }
    }
    const idx = [];
    for (let j = 0; j + 1 < NS; j++) for (let i = 0; i + 1 < NW; i++) { const a = j * NW + i, b = a + 1, c = a + NW, d = c + 1; idx.push(a, c, b, b, c, d); }
    const gM = new THREE.BufferGeometry();
    gM.setAttribute("position", new THREE.BufferAttribute(new Float32Array(NV * 3), 3));
    gM.setAttribute("color", new THREE.BufferAttribute(new Float32Array(NV * 3), 3));
    gM.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
    const masa = new THREE.Mesh(gM, malla.material({ textura: 0.5 })); masa.frustumCulled = false; masa.renderOrder = 3; masa.visible = false; scene.add(masa);

    // ---- la cicatriz: lámina pegada a la cara, de donde se soltó hacia abajo
    const SC = SP * 0.62, NSc = Math.max(3, Math.ceil(SC / PASO) + 1), NVc = NSc * NW;
    const gC = new THREE.BufferGeometry(), pC = new Float32Array(NVc * 3), cC = new Float32Array(NVc * 3), idxC = [];
    const pend = H / Math.max(SP, 1e-3), lev = 0.12 * M * Math.sqrt(1 + pend * pend);
    const cic = [];
    for (let j = 0; j < NSc; j++) {
      const s = SC * j / (NSc - 1), h = hw(s) * 0.95;
      for (let i = 0; i < NW; i++) {
        const w = -1 + 2 * i / (NW - 1), [x, y] = P(s, w * h), n = ruido(s / M, w * h / M, 2.2, 21), q = j * NW + i;
        const borde = Math.abs(w) > 0.86 + 0.1 * n || s < 0.05 * SC;
        pC[q * 3] = x; pC[q * 3 + 1] = suelo(s, x, y, w * h) + lev * (borde ? 0.3 : 1); pC[q * 3 + 2] = -y; cic.push({ borde, n, w });
      }
    }
    for (let j = 0; j + 1 < NSc; j++) for (let i = 0; i + 1 < NW; i++) { const a = j * NW + i, b = a + 1, c = a + NW, d = c + 1; idxC.push(a, c, b, b, c, d); }
    for (let j = 0; j < NSc; j++) for (let i = 0; i < NW; i++) {
      const q = j * NW + i, qa = j * NW + Math.max(0, i - 1), qb = j * NW + Math.min(NW - 1, i + 1), qc = Math.max(0, j - 1) * NW + i, qd = Math.min(NSc - 1, j + 1) * NW + i;
      const ax = pC[qb * 3] - pC[qa * 3], ay = pC[qb * 3 + 1] - pC[qa * 3 + 1], az = pC[qb * 3 + 2] - pC[qa * 3 + 2];
      const bx = pC[qd * 3] - pC[qc * 3], by = pC[qd * 3 + 1] - pC[qc * 3 + 1], bz = pC[qd * 3 + 2] - pC[qc * 3 + 2];
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const nn = Math.hypot(nx, ny, nz) || 1;
      nx /= nn; ny /= nn; nz /= nn; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
      const l = ctx.sombra(nx, ny, nz), c = cic[q], col = cCicat.clone().lerp(cFresca, 0.5 * c.n).multiplyScalar((0.85 + 0.25 * c.n) * (c.borde ? 0.75 : 1));
      if (Math.abs(Math.sin(c.w * 9 + c.n * 3)) < 0.12) col.lerp(cTierra2, 0.5);
      cC[q * 3] = col.r * l; cC[q * 3 + 1] = col.g * l; cC[q * 3 + 2] = col.b * l;
    }
    gC.setAttribute("position", new THREE.BufferAttribute(pC, 3)); gC.setAttribute("color", new THREE.BufferAttribute(cC, 3));
    gC.setIndex(new THREE.BufferAttribute(new Uint32Array(idxC), 1));
    const cicat = new THREE.Mesh(gC, malla.material({})); cicat.frustumCulled = false; cicat.renderOrder = 2; cicat.visible = false; scene.add(cicat);

    // ---- lo que viaja con la masa: terrones, piedras y la basura del relleno (tablas, láminas, bolsas)
    const cosas = [];
    for (let i = 0; i < 30; i++) {
      const k = 100 + i, r = (0.3 + 0.8 * Math.pow(hz(k, 1), 1.5)) * M;
      cosas.push({ tpl: hz(k, 2) < 0.55 ? "terron" : "roca", sc: [r, r * (0.6 + 0.3 * hz(k, 3)), r * (0.8 + 0.3 * hz(k, 4))],
        c: (hz(k, 2) < 0.55 ? cTierra2.clone().lerp(cFresca, 0.4 * hz(k, 5)) : tonos.muro.clone().lerp(tonos.asfalto, 0.35)).multiplyScalar(0.85 + 0.25 * hz(k, 6)),
        w: (hz(k, 7) - 0.5) * 1.6, s0: S0 * hz(k, 8), lag: (0.2 + 3.5 * hz(k, 9)) * M, r, rest: SP - 0.15 * SP * hz(k, 13) + REACH * 0.9 * hz(k, 10),
        q0: [hz(k, 11) * 6.28, hz(k, 12) * 6.28, 0], hunde: 0.45 });
    }
    for (let i = 0; i < 22; i++) {
      const k = 200 + i, lx = (0.5 + 1.4 * hz(k, 1)) * M, lz = (0.3 + 0.7 * hz(k, 2)) * M, ly = (0.05 + 0.12 * hz(k, 3)) * M;
      cosas.push({ tpl: "caja", sc: [lx, ly, lz], c: cBasura[(hz(k, 4) * cBasura.length) | 0].clone().multiplyScalar(0.8 + 0.3 * hz(k, 5)),
        w: (hz(k, 6) - 0.5) * 1.5, s0: S0 + (SP * 0.5 - S0) * hz(k, 7), lag: (0.4 + 3 * hz(k, 8)) * M, r: 0.5 * lz,
        rest: SP + REACH * (0.05 + 0.8 * hz(k, 9)), q0: [hz(k, 10) * 6.28, hz(k, 11) * 6.28, hz(k, 12) * 6.28], hunde: 0.3 });
    }
    let NT = 0; for (const c of cosas) NT += T[c.tpl].length / 9; for (const c of casas) for (const p of c.techo) NT += T[p.tpl].length / 9;
    const trozos = lote(ctx, NT + 16, malla.material({}), 3);

    // ---- el polvo
    const polvo = [], geoP = new THREE.IcosahedronGeometry(1, 2);
    if (e.polvo) for (let i = 0; i < 16; i++) {
      const k = 500 + i, xb = XR - 0.08 + 0.45 * hz(k, 1);
      const mat = new THREE.MeshBasicMaterial({ color: cPolvo.clone().multiplyScalar(0.92 + 0.16 * hz(k, 2)), transparent: true, opacity: 0, depthWrite: false });
      const m = new THREE.Mesh(geoP, mat); m.frustumCulled = false; m.renderOrder = 6; m.visible = false; scene.add(m);
      polvo.push({ m, xb, w: (hz(k, 3) - 0.5) * 1.6, r0: (1.0 + 1.5 * hz(k, 4)) * M, sube: (0.6 + 0.8 * hz(k, 5)) * M, deriva: (hz(k, 6) - 0.5) * 1.2 * M });
    }

    // ================= la gente: la de al lado sale a mirar; la cuadrilla llega después
    const gente = [], D0 = e.t + e.dur * (XR + 0.1);
    const casaVecina = vecinas.length ? vecinas : null;
    for (let i = 0; i < Math.max(0, e.salen | 0); i++) {
      const lado = i % 2 ? 1 : -1;
      let o;
      if (casaVecina) { const c = casas[casaVecina[i % casaVecina.length]]; o = { x: c.puerta[0], y: c.puerta[1], sd: c.s + c.fondo / 2 + 0.6 * M, ld: c.l }; }
      else { const sd = SP + (1.2 + FONDO * (0.3 + 0.6 * hz(i, 60))) * M, ld = lado * (HW + (3 + 6 * hz(i, 61)) * M); const [x, y] = P(sd, ld); o = { x, y, sd, ld }; }
      // adónde va: al borde del lodo (de lado) o a la calle de enfrente
      const calle = i % 3 === 2;
      const sg = calle ? SF + (2.2 + 1.8 * hz(i, 62)) * M : SP + (1.5 + (FONDO + 1) * hz(i, 63)) * M;
      const lg = calle ? (hz(i, 64) - 0.5) * 1.6 * HW : lado * (HW * 1.02 + (1.0 + 2.2 * hz(i, 65)) * M);
      const [mx, my] = P(o.sd + 1.4 * M, o.ld), [gx, gy] = P(sg, lg), [cx, cy] = P(SP + 3 * M, lg * 0.3);
      const L1 = Math.hypot(mx - o.x, my - o.y), L2 = Math.hypot(gx - mx, gy - my);
      gente.push({ ox: o.x, oy: o.y, mx, my, gx, gy, L1, L2, t0: D0 + 0.45 * i + 0.8 * hz(i, 66), v: (1.1 + 0.4 * hz(i, 67)) * M,
        fx: cx - gx, fy: cy - gy, fin: i % 3 === 0 ? "gesticular" : "de_pie" });
    }
    const NSal = gente.length;
    for (let j = 0; j < Math.max(0, e.cuadrilla | 0); j++) {
      const lw = (j - (e.cuadrilla - 1) / 2) / Math.max(1, e.cuadrilla) * 1.3 * HW + (hz(j, 70) - 0.5) * 1.2 * M;
      const [ox, oy] = P(SF + 9 * M, lw * 1.2), [mx, my] = P(SF + 3 * M, lw), [gx, gy] = P(SF - (1.0 + 2.2 * hz(j, 71)) * M, lw);
      gente.push({ ox, oy, mx, my, gx, gy, L1: Math.hypot(mx - ox, my - oy), L2: Math.hypot(gx - mx, gy - my), t0: e.cuadrilla_desde + 0.35 * j,
        v: 1.2 * M, fx: -e.dx, fy: -e.dy, fin: "rastrillar", obra: true, s: SF - 2 * M, l: lw });
    }
    const estado = (g, t) => {
      if (t < g.t0) return null;
      const d = (t - g.t0) * g.v;
      if (d < g.L1) { const f = d / Math.max(1e-6, g.L1); return { x: g.ox + (g.mx - g.ox) * f, y: g.oy + (g.my - g.oy) * f, dx: g.mx - g.ox, dy: g.my - g.oy, mov: true }; }
      if (d < g.L1 + g.L2) { const f = (d - g.L1) / Math.max(1e-6, g.L2); return { x: g.mx + (g.gx - g.mx) * f, y: g.my + (g.gy - g.my) * f, dx: g.gx - g.mx, dy: g.gy - g.my, mov: true }; }
      return { x: g.gx, y: g.gy, dx: g.fx, dy: g.fy, mov: false };
    };
    const fl = gente.length ? ctx.flota("persona", gente.length, { tamano: 1, orden: 6, semilla: (e.semilla * 17 + ie * 5) % 997,
      pose: (i, t) => { const g = gente[i], st = g && estado(g, t); return !st ? "de_pie" : st.mov ? "caminar" : g.fin; } }) : null;

    return { e, M, SP, SF, S0, H, HD, REACH, hw, P, suelo, masa, cicat, trozos, polvo, NS, NV, XY, G, S, N1, D, base, cosas, casas, T,
      gente, NSal, estado, fl, cF: lin(COL.tierra_alta).lerp(tonos.arena, 0.45), rumbo, PASO,
      tmp: { m: new THREE.Matrix4(), m2: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), v: new THREE.Vector3(), s: new THREE.Vector3(), b: new THREE.Matrix4() } };
  }

  function espesor(Pp, s, q, x, sf) {
    const M = Pp.M, d = sf - s, a = liso(0, RAMPA * M, d);
    if (a <= 0) return -0.3 * M;
    const Dq = Pp.D[q], capa = 1.1 * M * Math.sqrt(1 + sq(Pp.H / Math.max(Pp.SP, 1e-3)));
    const cabeza = 1 + 1.2 * Math.exp(-sq(d / (RAMPA * M) - 0.7) * 2.5);
    if (Dq > 0) { const llega = liso(0, 0.22, x - XR + 0.04); return Math.max(Dq * a * (0.35 + 0.65 * llega), capa * a * cabeza * (1 - llega) * (s < Pp.SP ? 1 : 0.6)); }
    const pasa = Math.exp(-Math.max(0, d) / (2.2 * RAMPA * M));
    return capa * a * (cabeza * pasa + 0.12 * (1 - liso(XR, 1, x))) - 0.18 * M;
  }

  // el techo de cada casa: sus partes en el marco del alero, con el giro (0–1) que le da el lodo al llegar
  function techos(Pp, ctx, sf, L) {
    const { tmp, rumbo } = Pp, THREE = ctx.THREE, M = Pp.M;
    for (const c of Pp.casas) {
      const k = c.toca >= 0 ? liso(c.sTrasera - 0.3 * M, c.sTrasera + 3.5 * M, sf) * (c.toca === 0 ? 1 : 0.6) : 0;
      // H = T(pivote) · R(rumbo) · R(giro·k)
      tmp.e.set(0, rumbo, 0); tmp.q.setFromEuler(tmp.e);
      tmp.v.set(c.piv[0], c.piz - 0.12 * M * k, -c.piv[1]); tmp.s.set(1, 1, 1);
      tmp.b.compose(tmp.v, tmp.q, tmp.s);
      tmp.e.set(c.giro[1] * k, c.giro[2] * k, c.giro[0] * k); tmp.q.setFromEuler(tmp.e); tmp.v.set(0, 0, 0);
      tmp.m2.compose(tmp.v, tmp.q, tmp.s); tmp.b.multiply(tmp.m2);
      for (const p of c.techo) {
        tmp.e.set(p.r[0], p.r[1], p.r[2]); tmp.q.setFromEuler(tmp.e); tmp.v.set(p.p[0], p.p[1], -p.p[2]); tmp.s.set(p.sc[0], p.sc[1], p.sc[2]);
        tmp.m.compose(tmp.v, tmp.q, tmp.s); tmp.m.premultiply(tmp.b);
        pegarM(ctx, L, Pp.T[p.tpl], tmp.m.elements, p.c);
      }
      tmp.s.set(1, 1, 1);
    }
  }

  function dibujar(t, Pp, ctx) {
    const { e, M } = Pp, sombra = ctx.sombra, Dd = Math.max(0.3, e.dur), tr = t - e.t, x = Math.min(1, Math.max(0, tr / Dd));
    const sf = frente(x, Pp.SP, Pp.SF + 0.2 * M, Pp.S0), mueve = 1 - liso(XF - 0.05, 1, x);
    const kq = (!e.queda && (e.cuadrilla | 0) > 0) ? 1 - 0.45 * liso(e.cuadrilla_desde + 2, e.cuadrilla_desde + 14, t) : 1;
    const { XY, G, S, N1, base, NS } = Pp, pos = Pp.masa.geometry.attributes.position.array, col = Pp.masa.geometry.attributes.color.array;
    for (let j = 0; j < NS; j++) for (let i = 0; i < NW; i++) {
      const q = j * NW + i, w = -1 + 2 * i / (NW - 1), s = S[j];
      const sfw = sf - 0.1 * Pp.REACH * w * w * liso(Pp.SP, Pp.SF, sf);
      let th = espesor(Pp, s, q, x, sfw) * Math.pow(Math.max(0, 1 - w * w), 0.35);
      if (s > Pp.SP && th > 0) th *= kq;
      if (th > 0) th += 0.1 * M * mueve * Math.sin(1.7 * s / M - 7 * tr + 3 * w + 5 * N1[q]);
      pos[q * 3] = XY[q * 2]; pos[q * 3 + 1] = G[q] + (th > 0 ? th : th - 0.25 * M); pos[q * 3 + 2] = -XY[q * 2 + 1];
    }
    for (let j = 0; j < NS; j++) for (let i = 0; i < NW; i++) {
      const q = j * NW + i, qa = j * NW + Math.max(0, i - 1), qb = j * NW + Math.min(NW - 1, i + 1), qc = Math.max(0, j - 1) * NW + i, qd = Math.min(NS - 1, j + 1) * NW + i;
      const ax = pos[qb * 3] - pos[qa * 3], ay = pos[qb * 3 + 1] - pos[qa * 3 + 1], az = pos[qb * 3 + 2] - pos[qa * 3 + 2];
      const bx = pos[qd * 3] - pos[qc * 3], by = pos[qd * 3 + 1] - pos[qc * 3 + 1], bz = pos[qd * 3 + 2] - pos[qc * 3 + 2];
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const n = Math.hypot(nx, ny, nz) || 1;
      nx /= n; ny /= n; nz /= n; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
      const l = sombra(nx, ny, nz), rev = 0.45 * Math.exp(-sq((sf - S[j]) / (RAMPA * M) - 0.5)) * mueve;
      let r = base[q * 3], g = base[q * 3 + 1], b = base[q * 3 + 2];
      r += (Pp.cF.r - r) * rev; g += (Pp.cF.g - g) * rev; b += (Pp.cF.b - b) * rev;
      col[q * 3] = r * l; col[q * 3 + 1] = g * l; col[q * 3 + 2] = b * l;
    }
    Pp.masa.geometry.attributes.position.needsUpdate = true; Pp.masa.geometry.attributes.color.needsUpdate = true;
    Pp.masa.visible = true; Pp.cicat.visible = x > 0.03;
    const sup = (s, w) => {
      const h = Pp.hw(s), [X, Y] = Pp.P(s, w * h), g = Pp.suelo(s, X, Y, w * h);
      const jj = Math.min(NS - 1, Math.max(0, Math.round(s / Pp.PASO))), ii = Math.min(NW - 1, Math.max(0, Math.round((w + 1) / 2 * (NW - 1))));
      return { X, Y, g, z: Math.max(g, pos[(jj * NW + ii) * 3 + 1]) };
    };
    // ---- trozos y techos
    const L = Pp.trozos, { tmp } = Pp; L.n = 0;
    const az = Math.atan2(e.dy, e.dx);
    const pegar = (tpl, sc, c, X, Y, Z, rx, ry, rz) => {
      tmp.e.set(rx, ry, rz); tmp.q.setFromEuler(tmp.e); tmp.v.set(X, Z, -Y); tmp.s.set(sc[0], sc[1], sc[2]);
      pegarM(ctx, L, Pp.T[tpl], tmp.m.compose(tmp.v, tmp.q, tmp.s).elements, c);
    };
    for (const c of Pp.cosas) {
      const lleva = sf - c.lag - c.s0;
      if (lleva <= 0) { if (x < 0.02) continue; const S1 = sup(c.s0, c.w); pegar(c.tpl, c.sc, c.c, S1.X, S1.Y, S1.g + 0.3 * c.r, c.q0[0], c.q0[1], c.q0[2]); continue; }
      const s = Math.min(c.s0 + lleva, c.rest), quieto = liso(0, 3 * M, sf - c.lag - c.rest), S1 = sup(s, c.w * 0.85);
      const vuelta = (s - c.s0) / Math.max(0.2 * M, c.r), z = S1.z + c.r * (0.35 - (0.35 + c.hunde) * quieto);
      pegar(c.tpl, c.sc, c.c, S1.X, S1.Y, z, c.q0[0] + vuelta * Math.cos(az), c.q0[1], c.q0[2] + vuelta * Math.sin(az));
    }
    techos(Pp, ctx, sf, L);
    cerrarLote(L);
    // ---- polvo
    for (const p of Pp.polvo) {
      const a = (x - p.xb) * Dd;
      if (a <= 0) { p.m.visible = false; continue; }
      const op = 0.26 * liso(0, 0.25, a) * Math.exp(-a / 1.0);
      if (op < 0.01) { p.m.visible = false; continue; }
      const s = frente(p.xb, Pp.SP, Pp.SF, Pp.S0), S1 = sup(Math.max(Pp.SP - 0.5 * M, s), p.w), r = p.r0 * (0.8 + 0.7 * a);
      p.m.position.set(S1.X + e.tx * p.deriva * a, S1.z + 0.4 * r + p.sube * a, -(S1.Y + e.ty * p.deriva * a));
      p.m.scale.set(r * 1.3, r * 0.8, r * 1.3); p.m.material.opacity = op; p.m.visible = true;
    }
    // ---- la gente
    if (Pp.fl) {
      Pp.gente.forEach((g, i) => {
        const st = Pp.estado(g, t);
        if (!st) { Pp.fl.poner(i, g.ox, g.oy, 1, 0, 0); return; }
        let o = null;
        if (g.obra) {                                                     // la cuadrilla pisa el lodo donde lo hay
          const sl = (st.x - e.x0) * e.dx + (st.y - e.y0) * e.dy, ll = (st.x - e.x0) * e.tx + (st.y - e.y0) * e.ty, h = Pp.hw(sl);
          if (sl > 0 && sl < Pp.SF + 0.5 * M && Math.abs(ll) < h) { const S1 = sup(sl, ll / h); if (S1.z > S1.g + 0.02 * M) o = { z: S1.z - 0.05 * M }; }
        }
        const k = Math.min(1, (t - g.t0) / 0.3);                            // sale por la puerta
        Pp.fl.poner(i, st.x, st.y, st.dx, st.dy, k, 0, st.mov ? g.v / M : 0, o);
      });
      Pp.fl.listo();
    }
  }
  const clave = (e) => [e.t, e.x0, e.y0, e.sp, e.reach].map(String).join("|");

  MAQ.EVENTOS.deslavebarrio = {
    orden: 46,
    armar(ctx, lista) {
      const P = lista.map((e, i) => preparar(ctx, e, i));
      return { lista, P };
    },
    inicio(t, st, ctx) {
      if (!st) return;
      for (const P of st.P) {
        P.masa.visible = false; P.cicat.visible = false; for (const p of P.polvo) p.m.visible = false;
        // en reposo: los techos en su sitio, nadie afuera
        P.trozos.n = 0; techos(P, ctx, -1e9, P.trozos); cerrarLote(P.trozos);
        if (P.fl) { for (let i = 0; i < P.gente.length; i++) P.fl.poner(i, P.gente[i].ox, P.gente[i].oy, 1, 0, 0); P.fl.listo(); }
      }
    },
    aplicar(t, e, ctx, st) {
      if (!st || t < e.t) return;
      let i = st.lista.indexOf(e); if (i < 0) { const k = clave(e); i = st.P.findIndex((P) => clave(P.e) === k); }
      if (i >= 0) dibujar(t, st.P[i], ctx);
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
