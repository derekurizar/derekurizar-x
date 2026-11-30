// Pieza «edificiosperiodo» (ficha: edificiosperiodo.json; reglas: scripts/maqueta_tipos/edificiosperiodo.py): una franja de
// suelo GENÉRICA en corte con tres edificios de concreto (bajo, medio, alto) para contar la fuerza sísmica y el periodo de
// cada uno. Esquema: sin lugar real ni edificios reales. Centrada en `lugar` y orientada por `rumbo` (u: de los edificios
// hacia la acera y la CARA DEL CORTE; v: a lo largo de la franja, a su izquierda). METROS × `tamano`; z = altura sobre la
// acera (0); el bloque de tierra baja D y se apoya en el suelo del mundo.
// - EL CORTE: tres capas genéricas de borde ondulado con grano y piedras (sin espesores reales); arriba, plaza de concreto
//   con juntas, acera con bordillo y una jardinera al borde del corte; árboles, postes y bancas.
// - LOS EDIFICIOS: pisos de 3 m; cada piso es su propia malla (losa gruesa que sobresale como placa, muros de concreto en
//   los costados, núcleo, columnas y la fachada de vidrio transparente con su perfilería) para que el vaivén los mueva
//   piso por piso; azotea con pretil, cuarto de máquinas y tinaco; marquesina y puerta en planta baja.
// - LA FUERZA (`fuerza_desde`): las losas se avivan como pesos y en la base crece una flecha en el acento con largo ∝ pisos;
//   con `flechas` pisos/ambas, una flecha por losa con largo ∝ su altura (pisos de igual peso), mayores arriba.
// - EL VAIVÉN (`vaiven_desde` o la fase «vaiven»): cada edificio oscila a su ritmo, ∝ h^0.75 desacelerado ×LENTO (el bajo
//   rápido, el alto lento); amplitud ilustrativa. `resuena`: ese edificio oscila más y se tiñe del acento.
//   FASES que un evento le escribe (ctx.fase; m515): «vaiven» (los tres), «vaiven-bajo|medio|alto» (solo ese) y
//   «resuena-bajo|medio|alto» (ese crece hasta ×RESONA y se tiñe, como el de `resuena`). Lo que publica para sus eventos:
//   MAQ.EDIFICIOSPERIODO = sus constantes (U0…CB, TS, HZ, LU, LENTO, AMP, RESONA, NOMBRES), `periodo(H)`, `A(H, k)` (la
//   amplitud en m de un edificio de alto H que resuena k: 0–1) y `piezas[id]` = {edif: [{H, n, T, A0}], vaiven(t, ctx, b) →
//   {env, kr, A, ph} y desp(t, ctx, b, fr) → el corrimiento (unidades de escena) del piso a la fracción fr de la altura}.
// - CON VIDA: gente que camina y platica en la acera, copas que se mecen; de noche, ventanas al azar, vestíbulos y postes.
// Puro de t: nada se acumula entre cuadros. Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin); sin texto ni números.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const U0 = -22, U1 = 9, V0 = -58, V1 = 58, D = 9;
  const BU0 = -15, BU1 = -1, WV = 16, CB = [-36, 0, 36];
  const TS = 0.5, HZ = 0.35, HA = 0.15, AC1 = 6;
  const LENTO = 4, LU = 0.9;                           // el ritmo desacelerado; metros de flecha por piso de peso
  const AMP = 0.02, RESONA = 2.2, NOMBRES = ["bajo", "medio", "alto"];   // vaivén = AMP·H (m) en la azotea; ×RESONA el que resuena
  const periodo = (H) => 0.049 * Math.pow(H, 0.75) * LENTO;
  const A = (H, k) => AMP * H * (1 + (RESONA - 1) * (k || 0));
  MAQ.EDIFICIOSPERIODO = { U0, U1, V0, V1, D, BU0, BU1, WV, CB, TS, HZ, LU, LENTO, AMP, RESONA, NOMBRES, periodo, A, piezas: {} };
  const s3 = (x) => { const v = Math.min(1, Math.max(0, x)); return v * v * (3 - 2 * v); };
  // el vaivén del edificio b de una pieza en t (m515): la envolvente (la propia de `vaiven_desde`, la fase «vaiven» de los tres
  // o «vaiven-<edificio>»), cuánto resuena (`resuena` o la fase «resuena-<edificio>»), su amplitud y dónde va de su vuelta
  function vaivenEn(s, t, ctx, b) {
    const hay = typeof ctx.fase === "function", nb = NOMBRES[b], e = s.edif[b];
    let env = 0;
    if (s.vd !== null) env = s3((t - s.vd) / 1.2) * (s.vdur > 0 ? 1 - s3((t - s.vd - s.vdur) / 1.5) : 1);
    if (hay) env = Math.max(env, ctx.fase(s.id, "vaiven") || 0, ctx.fase(s.id, "vaiven-" + nb) || 0);
    const kf = hay ? ctx.fase(s.id, "resuena-" + nb) || 0 : 0, kr = Math.max(s.res === b ? 1 : 0, kf);
    return { env, kr, tinte: Math.max(s.res === b ? env : 0, kf), A: e.A0 * (1 + (RESONA - 1) * kr),
      ph: Math.sin(TAU * (t - (s.vd !== null ? s.vd : 0)) / e.T) };
  }

  MAQ.PIEZAS.edificiosperiodo = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      const ico1 = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      const c = new THREE.Color();
      // ---- los tonos (todos del estilo)
      const cPiso = tonos.pavimento.clone().lerp(tonos.arena, 0.2).multiplyScalar(oscuro ? 1.1 : 0.96);
      const cAcera = tonos.pavimento.clone().lerp(tonos.muro, 0.3).multiplyScalar(oscuro ? 1.15 : 1.0);
      const cJunta = cPiso.clone().multiplyScalar(0.78);
      const cConc = tonos.muro.clone().lerp(tonos.pavimento, 0.5).multiplyScalar(oscuro ? 1.1 : 0.98);
      const cLosa = tonos.muro.clone().lerp(lin(COL.costa), 0.3).multiplyScalar(oscuro ? 1.15 : 1.04);
      const cLosaL = cLosa.clone().multiplyScalar(0.86);
      const cMuro = cConc.clone().lerp(tonos.secundario, 0.08).multiplyScalar(0.92);
      const cNucleo = cConc.clone().multiplyScalar(0.8);
      const cZocalo = tonos.muro.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.8);
      const cMetal = tonos.asfalto.clone().lerp(tonos.pavimento, 0.45);
      const cOscuro = tonos.linea.clone().lerp(tonos.asfalto, 0.4);
      const cVidrio = tonos.agua.clone().lerp(tonos.pavimento, 0.3).multiplyScalar(oscuro ? 1.3 : 1.0);
      const cAcento = lin(COL.acento).multiplyScalar(oscuro ? 1 : 0.95);
      const cLuz = lin(COL.luces);
      const cTierra1 = lin(COL.tierra_media).lerp(tonos.arena, 0.35).multiplyScalar(oscuro ? 0.9 : 0.85);
      const cTierra2 = lin(COL.tierra_alta).lerp(lin(COL.tierra_media), 0.4).multiplyScalar(oscuro ? 0.8 : 0.72);
      const cRoca = tonos.muro.clone().lerp(tonos.asfalto, 0.45).lerp(lin(COL.tierra_alta), 0.2).multiplyScalar(oscuro ? 0.9 : 0.66);
      const cPasto = tonos.verde.clone().lerp(tonos.campo2, 0.35).multiplyScalar(oscuro ? 1.2 : 0.9);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.12).multiplyScalar(oscuro ? 1.5 : dia ? 0.85 : 0.95);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
      const cMadera = lin(COL.tierra_alta).lerp(lin(COL.tierra_media), 0.55).multiplyScalar(oscuro ? 0.75 : 0.95);
      const cTecho = tonos.techo.clone().lerp(tonos.asfalto, 0.3);

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const y0 = ctx.suelo(p.x, p.y);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const D2 = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, y0 + (D + h) * M, -y]; };
        const Z = (h) => y0 + (D + h) * M;
        const VD = [-uy, 0, -ux], UD = [ux, 0, -uy];
        // ---- caras con la luz horneada (4 puntos de escena; ref = hacia dónde es «afuera»; sin ref, hacia arriba)
        const cara = (acc, P, col, ref) => {
          const [A, B, , Dd] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [Dd[0] - A[0], Dd[1] - A[1], Dd[2] - A[2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
          if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
          for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
          acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        };
        const cj = (acc, a0, a1, b0, b1, c0, c1, col, op = {}) => {
          const C = E((a0 + a1) / 2, (b0 + b1) / 2, (c0 + c1) / 2);
          const caras = [
            [[a0, b0, c1], [a1, b0, c1], [a1, b1, c1], [a0, b1, c1]],
            [[a0, b0, c0], [a1, b0, c0], [a1, b0, c1], [a0, b0, c1]],
            [[a0, b1, c0], [a1, b1, c0], [a1, b1, c1], [a0, b1, c1]],
            [[a0, b0, c0], [a0, b1, c0], [a0, b1, c1], [a0, b0, c1]],
            [[a1, b0, c0], [a1, b1, c0], [a1, b1, c1], [a1, b0, c1]],
          ];
          caras.forEach((q, k) => {
            if (k === 0 && op.sinTope) return;
            const V = q.map((a) => E(a[0], a[1], a[2])), m = [0, 1, 2].map((j) => (V[0][j] + V[1][j] + V[2][j] + V[3][j]) / 4 - C[j]);
            cara(acc, V, k === 0 && op.tope ? op.tope : col, m);
          });
        };
        const losa = (acc, u0, u1, v0, v1, h, cu, cv, col) => {
          const nu = Math.max(1, Math.round((u1 - u0) / cu)), nv = Math.max(1, Math.round((v1 - v0) / cv)), l = sombra(0, 1, 0);
          for (let i = 0, k = 0; i < nu; i++) for (let j = 0; j < nv; j++, k++) {
            const a = u0 + (u1 - u0) * i / nu, b = u0 + (u1 - u0) * (i + 1) / nu, e = v0 + (v1 - v0) * j / nv, f = v0 + (v1 - v0) * (j + 1) / nv;
            const cc = col((a + b) / 2, (e + f) / 2, k), q = acc.pos.length / 3;
            for (const [uu, vv] of [[a, e], [b, e], [b, f], [a, f]]) { const P = E(uu, vv, h); acc.pos.push(P[0], P[1], P[2]); acc.col.push(cc.r * l, cc.g * l, cc.b * l); }
            acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
        };
        const gema = (acc, P, rx, ry, rz, rot, col, plana = 0) => {
          const cr = Math.cos(rot), sr = Math.sin(rot), v = [];
          for (let i = 0; i < ico1.length; i += 3) {
            const x = ico1[i] * rx * M, y = ico1[i + 1] * ry * M, z = ico1[i + 2] * rz * M;
            v.push(P[0] + x * cr - z * sr, P[1] + y, P[2] + x * sr + z * cr);
          }
          for (let i = 0; i < v.length; i += 9) {
            const e1 = [v[i + 3] - v[i], v[i + 4] - v[i + 1], v[i + 5] - v[i + 2]], e2 = [v[i + 6] - v[i], v[i + 7] - v[i + 1], v[i + 8] - v[i + 2]];
            let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
            const n = Math.hypot(nx, ny, nz) || 1, sb = sombra(nx / n, Math.abs(ny / n), nz / n);
            c.copy(col).multiplyScalar(plana + (1 - plana) * sb);
            const q = acc.pos.length / 3;
            for (let j = 0; j < 9; j += 3) { acc.pos.push(v[i + j], v[i + j + 1], v[i + j + 2]); acc.col.push(c.r, c.g, c.b); }
            acc.idx.push(q, q + 1, q + 2);
          }
        };
        const cil = (acc, u, v, h0, h1, rr, seg, col, tapa) => {
          const C = E(u, v, (h0 + h1) / 2);
          for (let i = 0; i < seg; i++) {
            const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg;
            const P = [E(u + rr * Math.cos(a0), v + rr * Math.sin(a0), h0), E(u + rr * Math.cos(a1), v + rr * Math.sin(a1), h0),
              E(u + rr * Math.cos(a1), v + rr * Math.sin(a1), h1), E(u + rr * Math.cos(a0), v + rr * Math.sin(a0), h1)];
            cara(acc, P, col, [0, 1, 2].map((j) => (P[0][j] + P[1][j]) / 2 - C[j]));
            if (tapa) { const Tp = E(u, v, h1); cara(acc, [P[3], P[2], Tp, Tp], tapa, [0, 1, 0]); }
          }
        };
        const barra = (acc, A, B, rr, col) => {
          const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
          let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1); p1 = p1.map((x) => x / pl);
          const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
          for (let i = 0; i < 6; i++) {
            const t0 = TAU * i / 6, t1 = TAU * (i + 1) / 6, o = (t) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr);
            const va = o(t0), vb = o(t1), nm = o((t0 + t1) / 2);
            cara(acc, [[A[0] + va[0], A[1] + va[1], A[2] + va[2]], [A[0] + vb[0], A[1] + vb[1], A[2] + vb[2]],
              [B[0] + vb[0], B[1] + vb[1], B[2] + vb[2]], [B[0] + va[0], B[1] + va[1], B[2] + va[2]]], col, nm);
          }
        };
        const mats = [];
        const mat = (op) => { const m = malla.material(op || {}); mats.push(m); return m; };
        const malla3 = (acc, m, orden) => {
          if (!acc.idx.length) return null;
          const me = new THREE.Mesh(malla.geometria(acc), m); me.frustumCulled = false; me.renderOrder = orden; scene.add(me); return me;
        };
        const fijo = (acc, op, orden) => malla3(acc, mat(op), orden);

        // ================= el bloque de suelo en corte: tres capas de borde ondulado, grano y piedras
        const corte = malla.nueva(), grano = malla.nueva(), suelo = malla.nueva(), rayas = malla.nueva(), solido = malla.nueva(), veg = malla.nueva();
        const b1 = (s) => -1.3 + 0.22 * Math.sin(s * 0.13 + 1.1) + 0.12 * Math.sin(s * 0.41 + p.semilla);
        const b2 = (s) => -4.9 + 0.55 * Math.sin(s * 0.055 + 0.4) + 0.25 * Math.sin(s * 0.19 + 2.0 + p.semilla * 0.3);
        const capas = (s) => [[0, b1(s), cTierra1], [b1(s), b2(s), cTierra2], [b2(s), -D, cRoca]];
        // una cara vertical del bloque: de (ua, va) a (ub, vb), afuera = ref; s = la coordenada a lo largo
        const caraCorte = (ua, va, ub, vb, sa, sb, ref) => {
          const n = Math.max(2, Math.round(Math.abs(sb - sa) / 2));
          for (let i = 0; i < n; i++) {
            const f0 = i / n, f1 = (i + 1) / n, s0 = sa + (sb - sa) * f0, s1 = sa + (sb - sa) * f1;
            const pa = [ua + (ub - ua) * f0, va + (vb - va) * f0], pb = [ua + (ub - ua) * f1, va + (vb - va) * f1];
            const c0 = capas(s0), c1 = capas(s1);
            for (let k = 0; k < 3; k++) {
              const tono = c0[k][2].clone().multiplyScalar(0.95 + 0.08 * hz(Math.round(s0) * 7 + k, 3));
              cara(corte, [E(pa[0], pa[1], c0[k][1]), E(pb[0], pb[1], c1[k][1]), E(pb[0], pb[1], c1[k][0]), E(pa[0], pa[1], c0[k][0])], tono, ref);
            }
          }
        };
        caraCorte(U1, V0, U1, V1, V0, V1, UD);
        caraCorte(U0, V0, U1, V0, U0 * 3, U1 * 3, VD.map((x) => -x));
        caraCorte(U0, V1, U1, V1, U0 * 3, U1 * 3, VD);
        caraCorte(U0, V0, U0, V1, V0, V1, UD.map((x) => -x));
        // el grano y las piedras en la cara del frente (manchas apenas despegadas)
        const UG = U1 + 0.02;
        for (let i = 0; i < 520; i++) {
          const v = V0 + 1 + (V1 - V0 - 2) * hz(i, 4), cp = capas(v), k = i % 3, top = cp[k][0], bot = cp[k][1];
          const h = bot + (top - bot) * (0.08 + 0.84 * hz(i, 5)), sz = k === 2 ? 0.18 + 0.38 * hz(i, 6) : 0.06 + 0.12 * hz(i, 6);
          const col = cp[k][2].clone().multiplyScalar(hz(i, 7) < 0.5 ? 0.72 : 1.22);
          const ar = sz * (0.6 + 0.6 * hz(i, 8));
          cara(grano, [E(UG, v - sz, h - ar), E(UG, v + sz, h - ar * 0.8), E(UG, v + sz * 0.9, h + ar), E(UG, v - sz * 0.8, h + ar * 0.9)], col, UD);
        }
        // las líneas entre capas: una cinta oscura fina en cada borde
        for (const bf of [b1, b2]) for (let v = V0; v < V1 - 0.01; v += 2) {
          const h0 = bf(v), h1 = bf(v + 2);
          cara(grano, [E(UG + 0.01, v, h0 - 0.05), E(UG + 0.01, v + 2, h1 - 0.05), E(UG + 0.01, v + 2, h1 + 0.05), E(UG + 0.01, v, h0 + 0.05)], cRoca.clone().multiplyScalar(0.6), UD);
        }

        // ================= la superficie: plaza con juntas, acera con bordillo y jardinera al borde del corte
        losa(suelo, U0, BU1 + 1, V0, V1, 0, 2, 2, (u, v, k) => c.copy(cPiso).multiplyScalar(0.92 + 0.1 * hz(k, 9)).clone());
        for (let v = V0 + 2; v < V1; v += 2) losa(rayas, U0, BU1 + 1, v - 0.025, v + 0.025, 0.004, 40, 0.05, () => cJunta);
        for (let u = U0 + 2; u < BU1 + 1; u += 2) losa(rayas, u - 0.025, u + 0.025, V0, V1, 0.004, 0.05, 120, () => cJunta);
        cj(solido, BU1 + 1, AC1, V0, V1, 0, HA, cZocalo, { tope: cAcera });
        for (let v = V0 + 1.5; v < V1; v += 1.5) losa(rayas, BU1 + 1, AC1, v - 0.02, v + 0.02, HA + 0.004, 7, 0.04, () => cAcera.clone().multiplyScalar(0.8));
        cj(solido, AC1 - 0.2, AC1, V0, V1, 0, HA + 0.05, cZocalo.clone().multiplyScalar(1.25));
        cj(solido, AC1, U1, V0, V1, 0, 0.25, cTierra1, { tope: cPasto });
        for (let i = 0; i < 70; i++) {
          const av = V0 + 2 + (V1 - V0 - 4) * hz(i, 10), au = AC1 + 0.6 + (U1 - AC1 - 1.2) * hz(i, 11), sz = 0.25 + 0.3 * hz(i, 12);
          if (Math.abs(Math.abs(av) - 18) < 2.5 || Math.abs(Math.abs(av) - 52) < 2.5) continue;
          gema(veg, E(au, av, 0.25 + sz * 0.4), sz, sz * 0.7, sz, hz(i, 13) * 3, cCopa.clone().multiplyScalar(0.7 + 0.35 * hz(i, 14)), 0.2);
        }

        // ================= los tres edificios: cada piso es una malla (para el vaivén); losas, muros, núcleo, columnas, vidrio
        const matLosa = [0, 1, 2].map(() => mat({ desfase: 1 }));
        const matSol = mat({}), matPerf = mat({ desfase: 1 });
        const matVid = mat({ alfa: noche ? 0.3 : 0.36, desfase: 1 });
        const matLuz = mat({ desfase: 2 }); matLuz.uniforms.uBrillo.value = noche ? 1.7 : 1;
        const matAc = mat({ desfase: 3 });
        const brillos = [];
        const edif = [];
        const transp = p.fachadas !== "ninguna";
        const flechasPisos = p.fuerza_desde !== null && p.fuerza_desde !== undefined && p.flechas !== "base";
        const flechasBase = p.fuerza_desde !== null && p.fuerza_desde !== undefined && p.flechas !== "pisos";
        // la flecha: geometría en sus ejes (x a lo largo, y arriba, z hacia la acera), cuerpo de largo 1 y punta aparte
        const caraL = (acc, P, col, nrm) => {
          const sn = [nrm[0] * VD[0] + nrm[2] * UD[0], nrm[1], nrm[0] * VD[2] + nrm[2] * UD[2]];
          const l = 0.55 + 0.45 * sombra(sn[0], sn[1], sn[2]), q = acc.pos.length / 3;
          for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
          acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        };
        const geoFlecha = (alto, grueso, largoP, altoP) => {
          const cu = malla.nueva(), pu = malla.nueva(), a = alto / 2, g = grueso / 2;
          const caja = (acc, x0, x1, ya, yb, za, zb) => {
            caraL(acc, [[x0, yb, za], [x1, yb, za], [x1, yb, zb], [x0, yb, zb]], cAcento, [0, 1, 0]);
            caraL(acc, [[x0, ya, za], [x1, ya, za], [x1, ya, zb], [x0, ya, zb]], cAcento, [0, -1, 0]);
            caraL(acc, [[x0, ya, zb], [x1, ya, zb], [x1, yb, zb], [x0, yb, zb]], cAcento, [0, 0, 1]);
            caraL(acc, [[x0, ya, za], [x1, ya, za], [x1, yb, za], [x0, yb, za]], cAcento, [0, 0, -1]);
            caraL(acc, [[x0, ya, za], [x0, yb, za], [x0, yb, zb], [x0, ya, zb]], cAcento, [-1, 0, 0]);
          };
          caja(cu, 0, 1, -a, a, -g, g);
          const A = altoP / 2;
          for (const z of [g, -g]) caraL(pu, [[0, -A, z], [largoP, 0, z], [largoP, 0, z], [0, A, z]], cAcento, [0, 0, Math.sign(z)]);
          caraL(pu, [[0, A, -g], [largoP, 0, -g], [largoP, 0, g], [0, A, g]], cAcento, [0.5, 1, 0]);
          caraL(pu, [[0, -A, -g], [largoP, 0, -g], [largoP, 0, g], [0, -A, g]], cAcento, [0.5, -1, 0]);
          caraL(pu, [[0, -A, -g], [0, A, -g], [0, A, g], [0, -A, g]], cAcento, [-1, 0, 0]);
          return { cu: malla.geometria(cu), pu: malla.geometria(pu), largoP };
        };
        const qFlecha = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(
          new THREE.Vector3(VD[0], 0, VD[2]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(UD[0], 0, UD[2])));
        const nuevaFlecha = (G, u, v, h, L) => {
          const cu = new THREE.Mesh(G.cu, matAc), pu = new THREE.Mesh(G.pu, matAc);
          for (const m of [cu, pu]) { m.frustumCulled = false; m.renderOrder = 6; m.quaternion.copy(qFlecha); m.visible = false; scene.add(m); }
          return { cu, pu, P: E(u, v, h), L, LP: G.largoP };
        };
        const GB = flechasBase ? geoFlecha(0.9 * M, 0.35 * M, 1.8 * M, 2.2 * M) : null;
        const GP = flechasPisos ? geoFlecha(0.3 * M, 0.25 * M, 0.7 * M, 0.85 * M) : null;

        for (let b = 0; b < 3; b++) {
          const H = p.alturas[b], n = p.pisos[b], fh = H / n, cb = CB[b], v0 = cb - WV / 2, v1 = cb + WV / 2;
          // el zócalo y la losa de planta baja (fijos)
          cj(solido, BU0 - 0.6, BU1 + 0.6, v0 - 0.6, v1 + 0.6, 0, HZ, cZocalo, { tope: cLosa.clone().multiplyScalar(0.95) });
          const pisos = [];
          for (let f = 0; f < n; f++) {
            const z0 = f * fh + (f === 0 ? HZ : 0), z1 = (f + 1) * fh - TS, ultimo = f === n - 1;
            const sol = malla.nueva(), lo = malla.nueva(), pf = malla.nueva(), vi = malla.nueva(), lu = malla.nueva(), ac = malla.nueva();
            // la losa de arriba: una placa gruesa que sobresale, con su canto más oscuro
            cj(lo, BU0 - 0.3, BU1 + 0.3, v0 - 0.3, v1 + 0.3, z1, z1 + TS, cLosaL.clone().multiplyScalar(0.96 + 0.06 * hz(b * 100 + f, 15)), { tope: cLosa });
            cj(ac, BU1 + 0.3, BU1 + 0.36, v0 - 0.3, v1 + 0.3, z1 + 0.08, z1 + TS - 0.08, cAcento);   // el canto en acento: solo se ve si resuena
            // los muros de concreto de los costados (con su pilastra al frente), el núcleo y las columnas
            for (const [w0, w1] of [[v0, v0 + 0.35], [v1 - 0.35, v1]]) {
              cj(sol, BU0, BU1, w0, w1, z0, z1, cMuro);
              cj(sol, BU1, BU1 + 0.14, w0 - 0.05, w1 + 0.05, z0, z1, cMuro.clone().multiplyScalar(1.06));
            }
            cj(sol, BU0 + 4.6, BU0 + 9.2, cb - 2.4, cb + 2.4, z0, z1, cNucleo);
            for (const u of [BU0 + 1.3, BU1 - 1.5]) for (const v of [cb - 4.6, cb + 4.6]) cj(sol, u - 0.3, u + 0.3, v - 0.3, v + 0.3, z0, z1, cConc);
            // la fachada de frente y de atrás: vidrio (o luz encendida de noche), perfiles y pasamanos
            const nb = 4, va = v0 + 0.35, vb = v1 - 0.35;
            for (const [uf, s] of [[BU1, 1], [BU0, -1]]) {
              for (let k = 0; k < nb; k++) {
                const a = va + (vb - va) * k / nb, e = va + (vb - va) * (k + 1) / nb;
                const enc = noche && hz(b * 1000 + f * 10 + k + (s > 0 ? 0 : 5), 16) < (s > 0 ? 0.55 : 0.3);
                if (f === 0 && s > 0 && k > 0 && k < nb - 1) continue;          // el vestíbulo de planta baja
                if (enc) cj(lu, uf - 0.04 * s, uf - 0.02 * s, a, e, z0, z1, cLuz.clone().multiplyScalar(0.45 + 0.25 * hz(b * 1000 + f * 10 + k, 17)));
                else if (transp) cara(vi, [E(uf - 0.05 * s, a, z0), E(uf - 0.05 * s, e, z0), E(uf - 0.05 * s, e, z1), E(uf - 0.05 * s, a, z1)], cVidrio, s > 0 ? UD : UD.map((x) => -x));
                if (!transp && noche && enc) brillos.push(E(uf + 0.4 * s, (a + e) / 2, z1 - 0.3));
                if (enc && s > 0 && hz(b * 1000 + f * 10 + k, 18) < 0.25) brillos.push(E(uf + 0.5, (a + e) / 2, (z0 + z1) / 2));
              }
              if (transp) {
                for (let k = 0; k <= nb; k++) { const vm = va + (vb - va) * k / nb; cj(pf, Math.min(uf, uf - 0.1 * s), Math.max(uf, uf - 0.1 * s) + 0.02, vm - 0.06, vm + 0.06, z0, z1, cMetal); }
                if (s > 0 && f > 0) cj(pf, uf - 0.1, uf + 0.03, va, vb, z0 + 0.95, z0 + 1.03, cMetal);
              }
            }
            // planta baja: vestíbulo (oscuro de día, encendido de noche), puerta, marquesina
            if (f === 0) {
              const vA = va + (vb - va) / nb, vB = vb - (vb - va) / nb;
              cj(noche ? lu : sol, BU1 - 0.06, BU1 - 0.03, vA, vB, z0, z1, noche ? cLuz.clone().multiplyScalar(0.6) : cOscuro.clone().lerp(cVidrio, 0.35));
              if (transp) for (const vm of [cb - 1.4, cb, cb + 1.4]) cj(pf, BU1 - 0.06, BU1 + 0.04, vm - 0.06, vm + 0.06, z0, z0 + 2.5, cMetal);
              cj(pf, BU1 - 0.06, BU1 + 0.04, cb - 1.4, cb + 1.4, z0 + 2.5, z0 + 2.6, cMetal);
              const hm = Math.min(z1 - 0.2, 3.2);
              cj(sol, BU1, BU1 + 2.4, cb - 3.2, cb + 3.2, hm, hm + 0.22, cLosaL, { tope: cLosa });
              if (noche) brillos.push(E(BU1 + 1.2, cb, hm - 0.3));
              cj(solido, BU1 + 0.6, BU1 + 1.0, cb - 2.0, cb + 2.0, 0, HZ - 0.12, cLosaL, { tope: cLosa });
            }
            // la azotea (en la malla del último piso: se mece con él): pretil, cuarto de máquinas y tinaco
            if (ultimo) {
              const zt = z1 + TS;
              for (const [a0, a1, e0, e1] of [[BU0 - 0.3, BU1 + 0.3, v0 - 0.3, v0 - 0.05], [BU0 - 0.3, BU1 + 0.3, v1 + 0.05, v1 + 0.3],
                [BU0 - 0.3, BU0 - 0.05, v0 - 0.3, v1 + 0.3], [BU1 + 0.05, BU1 + 0.3, v0 - 0.3, v1 + 0.3]]) cj(sol, a0, a1, e0, e1, zt, zt + 1.0, cLosaL, { tope: cLosa });
              cj(sol, BU0 + 4.3, BU0 + 9.5, cb - 2.7, cb + 2.7, zt, zt + 3.0, cMuro);
              cj(sol, BU0 + 4.1, BU0 + 9.7, cb - 2.9, cb + 2.9, zt + 3.0, zt + 3.2, cLosaL, { tope: cLosa });
              cil(sol, BU0 + 2.2, cb + 5.0, zt, zt + 0.3, 0.9, 16, cMetal, null);
              cil(sol, BU0 + 2.2, cb + 5.0, zt + 0.3, zt + 1.9, 0.8, 16, cTecho.clone().lerp(cMetal, 0.4), cTecho.clone().multiplyScalar(0.9));
              for (let i = 0; i < 2; i++) cj(sol, BU1 - 3.5, BU1 - 2.2, cb - 5 + i * 1.8, cb - 4 + i * 1.8, zt, zt + 0.9, cMetal.clone().multiplyScalar(1.1), { tope: cMetal.clone().multiplyScalar(1.25) });
            }
            // las flechas de piso: largo ∝ la altura de su losa (pisos de igual peso: 2·f/(n+1) de LU por piso)
            const fl = [];
            if (flechasPisos) {
              const L = LU * 2 * (f + 1) / (n + 1) * M;
              const Lm = Math.max(L, 0.75 * M);
              fl.push(nuevaFlecha(GP, BU1 + 0.1, v0 - 0.55 - Lm / M, z1 + TS / 2, Lm));
            }
            const ms = [malla3(lo, matLosa[b], 3), malla3(sol, matSol, 3), malla3(pf, matPerf, 4), malla3(vi, matVid, 7), malla3(lu, matLuz, 4), malla3(ac, matAc, 4)].filter(Boolean);
            pisos.push({ ms, fl, fr: (f + 1) * fh / H, ac: ac.idx.length ? ms[ms.length - 1] : null });
          }
          const base = flechasBase ? nuevaFlecha(GB, BU1 + 0.9, cb - LU * n / 2, HZ + 0.9, LU * n * M) : null;
          edif.push({ H, n, T: periodo(H), pisos, base, A0: AMP * H, A: A(H, p.resuena === b ? 1 : 0) });
        }

        // ================= árboles, postes de luz y bancas en la acera
        const arboles = [];
        [[7.4, -52], [7.4, -18], [7.4, 18], [7.4, 52]].forEach(([au, av], k) => {
          cil(solido, au, av, 0.25, 0.32, 0.8, 16, cZocalo.clone().multiplyScalar(1.1), cTierra1);
          const ht = 2.8 + 0.7 * hz(k, 19);
          cil(veg, au, av, 0.3, ht, 0.2, 12, cTronco, null);
          const copa = malla.nueva(), Pv = E(au, av, ht);
          for (let i = 0; i < 16; i++) {
            const a = TAU * hz(i + k * 40, 20), rr = 2.0 * Math.sqrt(hz(i + k * 40, 21)), hh = ht + 1.2 + 1.6 * hz(i + k * 40, 22), sz = 0.9 + 0.8 * hz(i + k * 40, 23);
            gema(copa, E(au + rr * Math.cos(a), av + rr * Math.sin(a), hh), sz, sz * 0.72, sz, hz(i, 24) * 3, cCopa.clone().multiplyScalar(0.8 + 0.3 * hz(i + k * 40, 25)), 0.25);
          }
          const g = malla.geometria(copa); g.translate(-Pv[0], -Pv[1], -Pv[2]);
          const m = new THREE.Mesh(g, mat()); m.frustumCulled = false; m.renderOrder = 3; m.position.set(Pv[0], Pv[1], Pv[2]); scene.add(m);
          arboles.push({ m, f: hz(k, 26) * TAU });
        });
        for (const lv of [-56, -22, 14, 48]) {
          const lu = AC1 - 0.5;
          cil(solido, lu, lv, HA, HA + 0.3, 0.16, 12, cZocalo, cZocalo);
          barra(solido, E(lu, lv, HA + 0.3), E(lu, lv, HA + 6.4), 0.07 * M, cMetal);
          barra(solido, E(lu, lv, HA + 6.3), E(lu - 1.1, lv, HA + 6.55), 0.045 * M, cMetal);
          cj(noche ? solido : solido, lu - 1.45, lu - 0.9, lv - 0.16, lv + 0.16, HA + 6.4, HA + 6.58, noche ? cLuz : cVidrio);
          if (noche) brillos.push(E(lu - 1.2, lv, HA + 6.2));
        }
        for (const bv of [-22.5, 13.5]) {
          const bu = AC1 - 1.3;
          for (let k = 0; k < 3; k++) cj(solido, bu - 0.22 + k * 0.15, bu - 0.1 + k * 0.15, bv - 1.0, bv + 1.0, HA + 0.42, HA + 0.46, cMadera.clone().multiplyScalar(0.9 + 0.12 * hz(k + Math.round(bv), 27)));
          for (const v of [bv - 0.85, bv + 0.85]) cj(solido, bu - 0.22, bu + 0.2, v - 0.04, v + 0.04, HA, HA + 0.42, cMetal);
        }

        fijo(corte, { textura: 0.5 }, 2);
        fijo(grano, { desfase: 2 }, 2);
        fijo(suelo, { desfase: 1, textura: 0.3, sombra: 0.85 }, 2);
        fijo(rayas, { desfase: 3 }, 2);
        fijo(solido, { desfase: 1 }, 3);
        fijo(veg, {}, 3);

        // ---- los puntos de luz (de noche)
        const uPx = { value: 1 }, uT = { value: 0 };
        if (brillos.length) {
          const g = new THREE.BufferGeometry(), pos = new Float32Array(brillos.length * 3);
          brillos.forEach((q, i) => pos.set(q, i * 3));
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
          const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
          const mB = new THREE.ShaderMaterial({ uniforms: { uPx, uTam: { value: 2.8 * M }, cA: { value: cLuz.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx, uTam; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uTam * uPx / max(1e-3, -mv.z), 1.5, 30.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.45 * exp(-r * r * 4.5); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          const mb = new THREE.Points(g, mB); mb.frustumCulled = false; mb.renderOrder = 9; scene.add(mb);
        }

        // ================= la gente de la acera: caminan (vaivén puro de t) y, con 4 o más, dos platican
        const NP = clamp(p.personas | 0, 0, 10), NH = NP >= 4 ? 2 : 0, NC = NP - NH;
        const fl = NP ? ctx.flota("persona", NP, { tamano: K * 1.15, orden: 6, semilla: (p.semilla * 13 + np * 7) % 991,
          pose: (i) => (i < NC ? "caminar" : i === NC ? "hablar" : "de_pie"),
          color: (i, vars) => vars[Math.floor(hz(i, 28) * vars.length) % vars.length] }) : null;

        const st = { id: p.id, M, K, W2, D2, Z, VD, mats, matLosa, uPx, uT, arboles, edif, fl, NC, NH, NP, hz,
          vd: p.vaiven_desde === null || p.vaiven_desde === undefined ? null : +p.vaiven_desde, vdur: +p.vaiven_dur || 0,
          fd: p.fuerza_desde === null || p.fuerza_desde === undefined ? null : +p.fuerza_desde, res: p.resuena };
        // lo que la pieza publica a sus eventos (m515): ya no copian su vaivén, lo piden
        MAQ.EDIFICIOSPERIODO.piezas[p.id] = { edif: edif.map((e) => ({ H: e.H, n: e.n, T: e.T, A0: e.A0 })),
          vaiven: (t, cx, b) => vaivenEn(st, t, cx, b),
          desp: (t, cx, b, fr) => { const w = vaivenEn(st, t, cx, b); return w.A * w.env * Math.sin(Math.PI / 2 * fr) * w.ph * M; } };
        return st;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        for (const a of s.arboles) {
          const w = 0.016 * Math.sin(TAU * t / 5.3 + a.f) + 0.007 * Math.sin(TAU * t / 2.1 + a.f * 2);
          a.m.rotation.set(w, 0, w * 0.6);
        }
        // ---- el vaivén: la envolvente propia o las fases que escriba un evento («vaiven», «vaiven-<edificio>»,
        // «resuena-<edificio>»: vaivenEn)
        s.edif.forEach((e, bi) => {
          const w = vaivenEn(s, t, ctx, bi), env = w.env;
          // ---- la fuerza: las losas se avivan como pesos y la flecha de la base crece
          let kp = 0, gB = 0, gP = 0;
          if (s.fd !== null) {
            const tb = s.fd + 0.7 * bi;
            kp = s3((t - tb) / 0.5) * (1 - 0.6 * s3((t - tb - 1.6) / 0.8));
            gB = s3((t - tb - 0.3) / 1.2);
            gP = s3((t - s.fd - 2.4 - 0.25 * bi) / 1.2);
          }
          const res = w.tinte;
          const m = s.matLosa[bi];
          if (m.uniforms) {
            m.uniforms.uBrillo.value = 1 + 0.25 * kb + 0.3 * kp;
            m.uniforms.cTinte.value.copy(ctx.lin(ctx.COL.acento)); m.uniforms.uTinte.value = 0.45 * kp + 0.55 * res;
          }
          const ph = w.ph;
          for (const pz of e.pisos) {
            const d = w.A * env * Math.sin(Math.PI / 2 * pz.fr) * ph * s.M;
            for (const me of pz.ms) me.position.set(s.VD[0] * d, 0, s.VD[2] * d);
            if (pz.ac) pz.ac.visible = res > 0.02;
            for (const f of pz.fl) ponerFlecha(f, gP, d, s);
          }
          if (e.base) ponerFlecha(e.base, gB, 0, s);
        });
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo && !(m.uniforms.uBrillo.value > 1.45) && !s.matLosa.includes(m)) m.uniforms.uBrillo.value = 1 + 0.2 * kb;
        // ---- la gente: caminan a lo largo de la acera y aparecen/se van en los extremos; dos platican junto a una banca
        if (s.fl) {
          const LV = V1 - V0 - 4, VP = 1.2;
          for (let i = 0; i < s.NC; i++) {
            const dir = i % 2 ? -1 : 1, dd = ((t * VP * (0.85 + 0.3 * s.hz(i, 30)) + s.hz(i, 31) * LV) % LV + LV) % LV;
            const v = dir > 0 ? V0 + 2 + dd : V1 - 2 - dd, kk = s3(dd / 1.2) * s3((LV - dd) / 1.2);
            const [x, y] = s.W2(1.6 + 2.6 * s.hz(i, 32), v), [dx, dy] = s.D2(0, dir);
            s.fl.poner(i, x, y, dx, dy, kk, 0, VP, { z: s.Z(HA) });
          }
          for (let j = 0; j < s.NH; j++) {
            const [x, y] = s.W2(3.4, 17.2 + j * 1.0), [dx, dy] = s.D2(0.2, j ? -1 : 1);
            s.fl.poner(s.NC + j, x, y, dx, dy, 1, 0, 0, { z: s.Z(HA) });
          }
          s.fl.listo();
        }
      }
    },
  };
  // una flecha: crece de 0 a su largo con g (la punta primero), corrida d a lo largo de v (el vaivén de su losa)
  function ponerFlecha(f, g, d, s) {
    const cur = f.L * g, hl = Math.min(f.LP, cur), sh = Math.max(1e-4, cur - hl);
    const vis = cur > 0.02 * s.M;
    f.cu.visible = vis && cur - hl > 0.01; f.pu.visible = vis;
    if (!vis) return;
    const ox = s.VD[0] * d, oz = s.VD[2] * d;
    f.cu.position.set(f.P[0] + ox, f.P[1], f.P[2] + oz); f.cu.scale.set(sh, 1, 1);
    const k = hl / f.LP;
    f.pu.position.set(f.P[0] + ox + s.VD[0] * sh, f.P[1], f.P[2] + oz + s.VD[2] * sh); f.pu.scale.set(k, Math.max(0.35, k), 1);
  }
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
