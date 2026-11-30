// Pieza «aisladorbase» (ficha: aisladorbase.json; reglas: scripts/maqueta_tipos/aisladorbase.py): un edificio GENÉRICO de
// varios pisos cortado de frente hasta el sótano, sobre una fila de aisladores de caucho laminado (esquema: sin lugar
// real ni edificio real). Centrada en `lugar` (el pie del corte, al centro) y orientada por `rumbo` (u: del fondo hacia
// el CORTE, que queda en u = 0; v: a lo largo de la fachada, a su izquierda). METROS × `tamano`; z = altura sobre la
// rasante (0); el bloque de tierra baja D y se apoya en el suelo del mundo.
// - EL SÓTANO: muro de contención, el FOSO (espacio libre entre muro y edificio), el CIMIENTO (placa con un dado bajo cada
//   aislador) y la FILA DE AISLADORES: cilindros de 1.7 m con caucho oscuro y láminas claras de acero que asoman en
//   franjas alternas (exageradas para leerse a ~48 m), placas de anclaje gruesas con brida y pernos; con
//   `corte`, la fila del frente cortada a la mitad muestra las capas y (con `plomo`) el núcleo de plomo en el acento.
// - EL EDIFICIO: losa de aislamiento con vigas, columnas sobre cada aislador, losas, muros de los costados, núcleo,
//   fachada de vidrio atrás (y adelante sin corte), interior con escritorios, mamparas y lámparas; azotea.
// - LA SACUDIDA (`sismo_desde` o la fase «sacudir»): el suelo, el muro y el cimiento van y vienen rápido y amplio; cada
//   vértice de los aisladores se corre entre el suelo (abajo) y el edificio (arriba): cortante; el edificio se mueve
//   poco y lento, todo junto (bloque). Exagerado, sin cifras. Seek puro: todo sale de t y de la posición base.
// - CON VIDA: técnico que atiende un aislador, gente en la acera, carros en la calle de atrás, copas que se mecen; de
//   noche ventanas, lámparas del interior y del sótano, postes.
// Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin); sin texto ni números.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const S = 4.6, ME = 1.4, GAP = 0.9, MW = 0.4, BU0 = -14.2, U0 = -32, D = 8, MARGEN = 9;
  const Z_LOSA = 0.3, Z_ISO0 = -2.75, Z_ISO1 = -1.0, Z_MAT0 = -4.0, Z_MAT1 = -3.0, PISO = 3.2, TS = 0.25, PL = 0.15;
  // el aislador se lee a ~48 m (3C11): cilindro de 1.7 m × 1.75 m, placas gruesas y pocas capas anchas (exageradas)
  const R_ISO = 0.85, PLACA = 1.12, DADO = 1.3, NCAP = 5, T_ACERO = 0.085, R_LAM = 0.06;
  const UCALLE0 = U0, UCALLE1 = -25, UACERA = -22.6;
  // la sacudida (metros, ilustrativa y exagerada): suelo rápido y amplio, edificio lento y chico
  const A_G = 0.42, F_G = 1.1, F_G2 = 2.3, A_B = 0.09, F_B = 0.3;
  const s3 = (x) => { const v = Math.min(1, Math.max(0, x)); return v * v * (3 - 2 * v); };
  const liso = (a, b, x) => s3((x - a) / (b - a));
  const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
  MAQ.AISLADORBASE = { S, ME, GAP, MW, BU0, U0, D, MARGEN };

  MAQ.PIEZAS.aisladorbase = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      const ico1 = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      const c = new THREE.Color();
      // ---- los tonos (todos del estilo)
      const cPiso = tonos.pavimento.clone().lerp(tonos.arena, 0.2).multiplyScalar(oscuro ? 1.1 : 0.96);
      const cAcera = tonos.pavimento.clone().lerp(tonos.muro, 0.3).multiplyScalar(oscuro ? 1.15 : 1.0);
      const cJunta = cPiso.clone().multiplyScalar(0.78);
      const cCalle = tonos.calle.clone().multiplyScalar(oscuro ? 1.0 : 0.85), cRaya = tonos.linea.clone().lerp(tonos.muro, 0.6);
      const cConc = tonos.muro.clone().lerp(tonos.pavimento, 0.5).multiplyScalar(oscuro ? 1.1 : 0.98);
      const cLosa = tonos.muro.clone().lerp(C("costa"), 0.25).multiplyScalar(oscuro ? 1.15 : 1.04), cLosaL = cLosa.clone().multiplyScalar(0.86);
      const cMuro = cConc.clone().lerp(tonos.secundario, 0.08).multiplyScalar(0.92), cNucleo = cConc.clone().multiplyScalar(0.8);
      const cMuroSot = cConc.clone().lerp(tonos.asfalto, 0.25).multiplyScalar(0.88);
      const cMat = cConc.clone().lerp(tonos.asfalto, 0.15).multiplyScalar(0.82);
      const cZocalo = tonos.muro.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.8);
      const cMetal = tonos.asfalto.clone().lerp(tonos.pavimento, 0.45);
      const cAcero = tonos.pavimento.clone().lerp(tonos.muro, 0.5).multiplyScalar(oscuro ? 1.25 : 1.12);
      const cCaucho = tonos.asfalto.clone().lerp(tonos.linea, 0.3).multiplyScalar(oscuro ? 0.75 : 0.5);
      const cPerno = tonos.linea.clone().lerp(tonos.pavimento, 0.3);
      const cOscuro = tonos.linea.clone().lerp(tonos.asfalto, 0.4);
      const cHueco = tonos.asfalto.clone().multiplyScalar(0.4);
      const cVidrio = tonos.agua.clone().lerp(tonos.pavimento, 0.3).multiplyScalar(oscuro ? 1.3 : 1.0);
      const cAcento = C("acento").multiplyScalar(oscuro ? 1 : 0.95);
      const cLuz = C("luces", "acento");
      const cTierra1 = C("tierra_media").lerp(tonos.arena, 0.35).multiplyScalar(oscuro ? 0.9 : 0.85);
      const cTierra2 = C("tierra_alta").lerp(C("tierra_media"), 0.4).multiplyScalar(oscuro ? 0.8 : 0.72);
      const cRoca = tonos.muro.clone().lerp(tonos.asfalto, 0.45).lerp(C("tierra_alta"), 0.2).multiplyScalar(oscuro ? 0.9 : 0.66);
      const cPasto = tonos.verde.clone().lerp(tonos.campo2, 0.35).multiplyScalar(oscuro ? 1.2 : 0.9);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.12).multiplyScalar(oscuro ? 1.5 : dia ? 0.85 : 0.95);
      const cMadera = C("tierra_alta").lerp(C("tierra_media"), 0.55).multiplyScalar(oscuro ? 0.75 : 0.95);
      const cTecho = tonos.techo.clone().lerp(tonos.asfalto, 0.3);
      const cMesa = tonos.techo.clone().lerp(tonos.muro, 0.5), cMampara = tonos.secundario.clone().lerp(tonos.muro, 0.55);
      const cCaja = tonos.mal.clone().lerp(tonos.muro, 0.25), cPanel = tonos.muro.clone().multiplyScalar(oscuro ? 1.2 : 1.08);

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const y0 = ctx.suelo(p.x, p.y);
        const N = clamp(p.aisladores | 0, 4, 12), NP = clamp(p.pisos | 0, 3, 10), corte = p.corte !== false;
        const WB = (N - 1) * S + 2 * ME, VB = WB / 2, VP = VB + GAP + MW, VH = VP + MARGEN, UPB = BU0 - GAP - MW;
        const VI = []; for (let i = 0; i < N; i++) VI.push(-VB + ME + i * S);
        const RU = [corte ? 0 : -0.9, -6.5, -12.6];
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
          const Cc = E((a0 + a1) / 2, (b0 + b1) / 2, (c0 + c1) / 2);
          const caras = [
            [[a0, b0, c1], [a1, b0, c1], [a1, b1, c1], [a0, b1, c1]],
            [[a0, b0, c0], [a1, b0, c0], [a1, b0, c1], [a0, b0, c1]],
            [[a0, b1, c0], [a1, b1, c0], [a1, b1, c1], [a0, b1, c1]],
            [[a0, b0, c0], [a0, b1, c0], [a0, b1, c1], [a0, b0, c1]],
            [[a1, b0, c0], [a1, b1, c0], [a1, b1, c1], [a1, b0, c1]],
            [[a0, b0, c0], [a1, b0, c0], [a1, b1, c0], [a0, b1, c0]],
          ];
          caras.forEach((q, k) => {
            if ((k === 0 && op.sinTope) || (k === 5 && !op.base)) return;
            const V = q.map((a) => E(a[0], a[1], a[2])), m = [0, 1, 2].map((j) => (V[0][j] + V[1][j] + V[2][j] + V[3][j]) / 4 - Cc[j]);
            cara(acc, V, k === 0 && op.tope ? op.tope : k === 4 && op.frente ? op.frente : col, m);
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
        // cilindro (o medio cilindro: a0..a1 en radianes; θ medido desde +u hacia +v) con tapa opcional
        const cil = (acc, u, v, h0, h1, rr, seg, col, tapa, a0 = 0, a1 = TAU) => {
          const Cc = E(u, v, (h0 + h1) / 2);
          for (let i = 0; i < seg; i++) {
            const t0 = a0 + (a1 - a0) * i / seg, t1 = a0 + (a1 - a0) * (i + 1) / seg;
            const P = [E(u + rr * Math.cos(t0), v + rr * Math.sin(t0), h0), E(u + rr * Math.cos(t1), v + rr * Math.sin(t1), h0),
              E(u + rr * Math.cos(t1), v + rr * Math.sin(t1), h1), E(u + rr * Math.cos(t0), v + rr * Math.sin(t0), h1)];
            cara(acc, P, col, [0, 1, 2].map((j) => (P[0][j] + P[1][j]) / 2 - Cc[j]));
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
        const MG = [], MB = [];                    // lo que va con el suelo · lo que va con el edificio
        const malla3 = (acc, m, orden, grupo) => {
          if (!acc.idx.length) return null;
          const me = new THREE.Mesh(malla.geometria(acc), m); me.frustumCulled = false; me.renderOrder = orden; scene.add(me);
          if (grupo) grupo.push(me);
          return me;
        };
        const brG = [], brB = [];                  // puntos de luz (de noche) del suelo y del edificio

        // ================= el bloque de tierra en corte (con el hueco del sótano), la superficie y la calle
        const corteA = malla.nueva(), grano = malla.nueva(), suelo = malla.nueva(), rayas = malla.nueva(), solG = malla.nueva(), veg = malla.nueva();
        const b1 = (s) => -1.6 + 0.25 * Math.sin(s * 0.13 + 1.1) + 0.12 * Math.sin(s * 0.41 + p.semilla);
        const b2 = (s) => -5.6 + 0.5 * Math.sin(s * 0.06 + 0.4) + 0.25 * Math.sin(s * 0.19 + 2.0 + p.semilla * 0.3);
        // las capas de una columna del corte, recortadas por arriba en zTop (el sótano abre el corte)
        const capas = (s, zTop) => [[0, b1(s), cTierra1], [b1(s), b2(s), cTierra2], [b2(s), -D, cRoca]]
          .map(([a, b, col]) => [Math.min(a, zTop), Math.min(b, zTop), col]).filter(([a, b]) => a - b > 1e-3);
        const caraCorte = (ua, va, ub, vb, sa, sb, ref, top) => {
          const n = Math.max(2, Math.round(Math.abs(sb - sa) / 1.5));
          for (let i = 0; i < n; i++) {
            const f0 = i / n, f1 = (i + 1) / n, s0 = sa + (sb - sa) * f0, s1 = sa + (sb - sa) * f1;
            const pa = [ua + (ub - ua) * f0, va + (vb - va) * f0], pb = [ua + (ub - ua) * f1, va + (vb - va) * f1];
            const zt = top ? top((s0 + s1) / 2) : 0;
            const c0 = capas(s0, zt), c1 = capas(s1, zt);
            for (let k = 0; k < Math.min(c0.length, c1.length); k++) {
              const tono = c0[k][2].clone().multiplyScalar(0.95 + 0.08 * hz(Math.round(s0 * 3) * 7 + k, 3));
              cara(corteA, [E(pa[0], pa[1], c0[k][1]), E(pb[0], pb[1], c1[k][1]), E(pb[0], pb[1], c1[k][0]), E(pa[0], pa[1], c0[k][0])], tono, ref);
            }
          }
        };
        const topFrente = (v) => (Math.abs(v) < VP ? Z_MAT0 : 0);
        // el frente: se parte en el borde del sótano para que el hueco quede limpio
        caraCorte(0, -VH, 0, -VP, -VH, -VP, UD, null);
        caraCorte(0, -VP, 0, VP, -VP, VP, UD, topFrente);
        caraCorte(0, VP, 0, VH, VP, VH, UD, null);
        caraCorte(U0, -VH, 0, -VH, U0, 0, VD.map((x) => -x), null);
        caraCorte(U0, VH, 0, VH, U0, 0, VD, null);
        caraCorte(U0, -VH, U0, VH, -VH, VH, UD.map((x) => -x), null);
        // el grano y las piedras en el frente
        const UG = 0.02;
        for (let i = 0; i < 420; i++) {
          const v = -VH + 0.6 + (2 * VH - 1.2) * hz(i, 4), zt = topFrente(v), cp = capas(v, zt);
          if (!cp.length) continue;
          const k = i % cp.length, top = cp[k][0], bot = cp[k][1];
          if (top - bot < 0.4) continue;
          const h = bot + (top - bot) * (0.12 + 0.76 * hz(i, 5)), sz = cp[k][2] === cRoca ? 0.16 + 0.32 * hz(i, 6) : 0.05 + 0.11 * hz(i, 6);
          const col = cp[k][2].clone().multiplyScalar(hz(i, 7) < 0.5 ? 0.72 : 1.22), ar = sz * (0.6 + 0.6 * hz(i, 8));
          cara(grano, [E(UG, v - sz, h - ar), E(UG, v + sz, h - ar * 0.8), E(UG, v + sz * 0.9, h + ar), E(UG, v - sz * 0.8, h + ar * 0.9)], col, UD);
        }
        for (const bf of [b1, b2]) for (let v = -VH; v < VH - 0.01; v += 1.5) {
          const v1 = Math.min(VH, v + 1.5), zt = Math.min(topFrente(v), topFrente(v1));
          const h0 = bf(v), h1 = bf(v1);
          if (Math.max(h0, h1) + 0.05 > zt) continue;
          cara(grano, [E(UG + 0.01, v, h0 - 0.04), E(UG + 0.01, v1, h1 - 0.04), E(UG + 0.01, v1, h1 + 0.04), E(UG + 0.01, v, h0 + 0.04)], cRoca.clone().multiplyScalar(0.6), UD);
        }
        // la superficie: plaza con juntas a los lados y atrás del sótano, acera y la calle de atrás
        const plaza = (u0, u1, v0, v1) => {
          losa(suelo, u0, u1, v0, v1, 0, 2, 2, (u, v, k) => c.copy(cPiso).multiplyScalar(0.92 + 0.1 * hz(k + Math.round(u * 7 + v * 13), 9)).clone());
          for (let v = Math.ceil(v0 / 2) * 2; v < v1; v += 2) losa(rayas, u0, u1, v - 0.025, v + 0.025, 0.004, 40, 0.05, () => cJunta);
          for (let u = Math.ceil(u0 / 2) * 2; u < u1; u += 2) losa(rayas, u - 0.025, u + 0.025, v0, v1, 0.004, 0.05, 120, () => cJunta);
        };
        plaza(UACERA, UPB, -VH, VH);
        plaza(UPB, 0, -VH, -VP);
        plaza(UPB, 0, VP, VH);
        // la acera de atrás con bordillo y la calle con su raya
        cj(solG, UCALLE1, UACERA, -VH, VH, -0.15, 0.0, cZocalo, { tope: cAcera });
        for (let v = -VH + 1.5; v < VH; v += 1.5) losa(rayas, UCALLE1, UACERA, v - 0.02, v + 0.02, 0.004, 3, 0.04, () => cAcera.clone().multiplyScalar(0.8));
        cj(solG, UCALLE1 - 0.2, UCALLE1, -VH, VH, -0.15, 0.02, cZocalo.clone().multiplyScalar(1.25));
        losa(suelo, UCALLE0, UCALLE1 - 0.2, -VH, VH, -0.15, 7, 4, (u, v, k) => c.copy(cCalle).multiplyScalar(0.95 + 0.07 * hz(k, 33)).clone());
        for (let v = -VH + 1; v < VH - 2; v += 4) losa(rayas, (UCALLE0 + UCALLE1) / 2 - 0.08, (UCALLE0 + UCALLE1) / 2 + 0.08, v, v + 2, -0.146, 1, 2, () => cRaya);
        // jardineras con pasto a los lados del sótano
        for (const sg of [-1, 1]) {
          const v0 = sg > 0 ? VP + 6.0 : -VH + 1.0, v1 = sg > 0 ? VH - 1.0 : -VP - 6.0;
          cj(solG, -12, -2, v0, v1, 0, 0.3, cZocalo.clone().multiplyScalar(1.1), { tope: cPasto });
          for (let i = 0; i < 16; i++) {
            const av = v0 + 0.4 + (v1 - v0 - 0.8) * hz(i + (sg > 0 ? 50 : 0), 10), au = -11.5 + 9 * hz(i + (sg > 0 ? 50 : 0), 11), sz = 0.25 + 0.3 * hz(i, 12);
            gema(veg, E(au, av, 0.3 + sz * 0.4), sz, sz * 0.7, sz, hz(i, 13) * 3, cCopa.clone().multiplyScalar(0.7 + 0.35 * hz(i, 14)), 0.2);
          }
        }
        // postes de luz y bancas
        for (const [lu, lv] of [[-23.4, -VH + 3], [-23.4, 0], [-23.4, VH - 3], [-2.0, -VP - 2.4], [-2.0, VP + 2.4]]) {
          cil(solG, lu, lv, 0, 0.3, 0.16, 12, cZocalo, cZocalo);
          barra(solG, E(lu, lv, 0.3), E(lu, lv, 6.4), 0.07 * M, cMetal);
          const du = lu < -20 ? 1 : -1;
          barra(solG, E(lu, lv, 6.3), E(lu + 1.1 * du, lv, 6.55), 0.045 * M, cMetal);
          cj(solG, Math.min(lu + 0.9 * du, lu + 1.45 * du), Math.max(lu + 0.9 * du, lu + 1.45 * du), lv - 0.16, lv + 0.16, 6.4, 6.58, noche ? cLuz : cVidrio);
          if (noche) brG.push(E(lu + 1.2 * du, lv, 6.2));
        }
        for (const [bu, bv] of [[-17.5, -VP - 3.0], [-17.5, VP + 3.0]]) {
          for (let k = 0; k < 3; k++) cj(solG, bu - 1.0, bu + 1.0, bv - 0.22 + k * 0.15, bv - 0.1 + k * 0.15, 0.42, 0.46, cMadera.clone().multiplyScalar(0.9 + 0.12 * hz(k + Math.round(bv), 27)));
          for (const u of [bu - 0.85, bu + 0.85]) cj(solG, u - 0.04, u + 0.04, bv - 0.22, bv + 0.2, 0, 0.42, cMetal);
        }

        // ================= el sótano: muro de contención, el foso (espacio libre), el cimiento y los dados
        // la placa del cimiento bajo todo el sótano (cortada en u = 0)
        cj(solG, UPB, 0, -VP, VP, Z_MAT0, Z_MAT1, cMat, { tope: cMat.clone().multiplyScalar(1.08), frente: cMat.clone().multiplyScalar(0.92) });
        losa(rayas, UPB + MW, 0, -VP + MW, VP - MW, Z_MAT1 + 0.004, 3, 3, (u, v, k) => cMat.clone().multiplyScalar(1.02 + 0.06 * hz(k, 34)));
        // el muro de contención (atrás y a los lados) con su remate a la rasante
        cj(solG, UPB, UPB + MW, -VP, VP, Z_MAT1, 0.12, cMuroSot, { tope: cZocalo.clone().multiplyScalar(1.2) });
        for (const sg of [-1, 1]) {
          const a = sg > 0 ? VP - MW : -VP, b = sg > 0 ? VP : -VP + MW;
          cj(solG, UPB, 0, a, b, Z_MAT1, 0.12, cMuroSot, { tope: cZocalo.clone().multiplyScalar(1.2), frente: cMuroSot.clone().multiplyScalar(0.9) });
          // juntas de colado en la cara interior del muro (líneas finas)
          const vf = sg > 0 ? VP - MW - 0.01 : -VP + MW + 0.01;
          for (const zz of [-2.0, -1.0]) cara(rayas, [E(UPB + MW, vf, zz - 0.02), E(0, vf, zz - 0.02), E(0, vf, zz + 0.02), E(UPB + MW, vf, zz + 0.02)], cMuroSot.clone().multiplyScalar(0.7), VD.map((x) => -x * sg));
        }
        // los dados bajo cada aislador (los del frente, cortados a la mitad)
        const pernos = [];
        RU.forEach((uR, fi) => {
          for (const v of VI) {
            const cortado = corte && fi === 0;
            cj(solG, uR - DADO, cortado ? 0 : uR + DADO, v - DADO, v + DADO, Z_MAT1, Z_ISO0, cConc.clone().multiplyScalar(0.94 + 0.06 * hz(Math.round(v * 3) + fi * 50, 35)), { tope: cConc, frente: cConc.clone().multiplyScalar(0.88) });
          }
        });
        // la lámpara del sótano (de noche, encendida) y el equipo del técnico
        const vT = VI[Math.min(1, N - 1)];
        cj(solG, -2.2, -1.75, vT + 1.6, vT + 2.2, Z_MAT1, Z_MAT1 + 0.32, cCaja, { tope: cCaja.clone().multiplyScalar(1.15) });
        cj(solG, -2.2, -1.75, vT + 1.6, vT + 2.2, Z_MAT1 + 0.32, Z_MAT1 + 0.36, cMetal);
        barra(solG, E(-2.6, vT - 0.8, Z_MAT1), E(-2.6, vT - 0.8, Z_MAT1 + 1.6), 0.03 * M, cMetal);
        for (const [a, b] of [[0.35, 0], [-0.2, 0.3], [-0.2, -0.3]]) barra(solG, E(-2.6, vT - 0.8, Z_MAT1 + 0.4), E(-2.6 + a, vT - 0.8 + b, Z_MAT1), 0.02 * M, cMetal);
        cj(solG, -2.75, -2.45, vT - 0.95, vT - 0.65, Z_MAT1 + 1.6, Z_MAT1 + 1.85, noche ? cLuz : cPanel);
        brG.push(E(-2.4, vT - 0.8, Z_MAT1 + 1.75));

        // ================= los aisladores: capas de acero y caucho, placas de anclaje y pernos (se tuercen vértice a vértice)
        const iso = malla.nueva(), plomo = malla.nueva();
        // NCAP capas de caucho (oscuro) y entre ellas láminas de acero (claras) que asoman R_LAM del caucho: se leen como
        // franjas alternas de lejos (el grosor del acero va exagerado; en un aislador real son de milímetros)
        const zc0 = Z_ISO0 + PL, zc1 = Z_ISO1 - PL, tC = (zc1 - zc0 - (NCAP - 1) * T_ACERO) / NCAP;
        const cLam = cAcero.clone().lerp(tonos.muro, 0.35).multiplyScalar(oscuro ? 1.7 : 1.3), cGoma = cCaucho.clone().multiplyScalar(oscuro ? 0.7 : 0.8);
        const cPlaca = cAcero.clone().multiplyScalar(0.96);
        const capasIso = [];
        for (let k = 0, z = zc0; k < 2 * NCAP - 1; k++) { const t = k % 2 ? T_ACERO : tC; capasIso.push([z, z + t, k % 2 ? cLam : cGoma]); z += t; }
        RU.forEach((uR, fi) => {
          for (const v of VI) {
            const cortado = corte && fi === 0;
            const a0 = cortado ? Math.PI / 2 : 0, a1 = cortado ? 3 * Math.PI / 2 : TAU, seg = cortado ? 16 : 28;
            // las placas de anclaje (abajo y arriba): cuadradas, más anchas que el cilindro, con un bisel que las despega
            for (const [h0, h1, abajo] of [[Z_ISO0, Z_ISO0 + PL, true], [Z_ISO1 - PL, Z_ISO1, false]]) {
              cj(iso, uR - PLACA, cortado ? 0 : uR + PLACA, v - PLACA, v + PLACA, h0, h1, cPlaca, { tope: cAcero.clone().multiplyScalar(1.08), base: true, frente: cAcero.clone().multiplyScalar(0.86) });
              // la brida redonda entre placa y cuerpo
              const hb0 = abajo ? h1 : h0 - 0.05, hb1 = abajo ? h1 + 0.05 : h0;
              cil(iso, uR, v, hb0, hb1, R_ISO + 0.1, seg, cLam, abajo ? cLam : null, a0, a1);
              if (cortado) cara(iso, [E(0.003, v - R_ISO - 0.1, hb0), E(0.003, v + R_ISO + 0.1, hb0), E(0.003, v + R_ISO + 0.1, hb1), E(0.003, v - R_ISO - 0.1, hb1)], cLam, UD);
            }
            for (const [du, dv] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
              if (cortado && du > 0) continue;
              for (const zz of [Z_ISO0 + PL, Z_ISO1 - PL - 0.09]) cil(iso, uR + du * (PLACA - 0.18), v + dv * (PLACA - 0.18), zz, zz + 0.09, 0.08, 10, cPerno, cPerno);
            }
            // el cuerpo laminado: cada capa un anillo; el acero asoma del caucho
            capasIso.forEach(([h0, h1, col], k) => {
              const rr = k % 2 ? R_ISO + R_LAM : R_ISO;
              cil(iso, uR, v, h0, h1, rr, seg, col, null, a0, a1);
              if (k % 2) {   // el canto de la lámina (arriba y abajo del anillo que asoma), para que no se vea hueco
                for (const [hh, sg] of [[h0, -1], [h1, 1]]) {
                  for (let i = 0; i < seg; i++) {
                    const t0 = a0 + (a1 - a0) * i / seg, t1 = a0 + (a1 - a0) * (i + 1) / seg;
                    const P = [E(uR + R_ISO * Math.cos(t0), v + R_ISO * Math.sin(t0), hh), E(uR + rr * Math.cos(t0), v + rr * Math.sin(t0), hh),
                      E(uR + rr * Math.cos(t1), v + rr * Math.sin(t1), hh), E(uR + R_ISO * Math.cos(t1), v + R_ISO * Math.sin(t1), hh)];
                    cara(iso, P, col.clone().multiplyScalar(sg > 0 ? 1.08 : 0.8), [0, sg, 0]);
                  }
                }
              }
            });
            if (cortado) {
              // la cara del corte: las capas en franjas (caucho oscuro, acero claro) y el núcleo de plomo al centro
              capasIso.forEach(([h0, h1, col], k) => { const rr = k % 2 ? R_ISO + R_LAM : R_ISO; cara(iso, [E(0.003, v - rr, h0), E(0.003, v + rr, h0), E(0.003, v + rr, h1), E(0.003, v - rr, h1)], k % 2 ? cLam.clone().multiplyScalar(1.08) : cGoma.clone().multiplyScalar(1.1), UD); });
              if (p.plomo !== false) cara(plomo, [E(0.008, v - 0.09, zc0), E(0.008, v + 0.09, zc0), E(0.008, v + 0.09, zc1), E(0.008, v - 0.09, zc1)], cAcento, UD);
            } else if (p.plomo !== false) {
              cil(plomo, uR, v, zc1 - 0.001, zc1 + 0.002, 0.12, 12, cAcento, cAcento);
            }
          }
        });
        const matIso = mat({ desfase: 1 }), matPlomo = mat({ desfase: 3 });
        const meIso = malla3(iso, matIso, 4, null), mePlomo = malla3(plomo, matPlomo, 5, null);
        const zLo = Z(zc0), zHi = Z(zc1);
        const torcer = [meIso, mePlomo].filter(Boolean).map((me) => {
          const P = me.geometry.attributes.position.array, n = P.length / 3, base = new Float32Array(P), fr = new Float32Array(n);
          for (let i = 0; i < n; i++) fr[i] = clamp((P[i * 3 + 1] - zLo) / (zHi - zLo), 0, 1);
          return { me, base, fr };
        });

        // ================= el edificio: losa de aislamiento con vigas, columnas, losas, muros, núcleo, fachada, interior, azotea
        const solB = malla.nueva(), losB = malla.nueva(), perB = malla.nueva(), vidB = malla.nueva(), luzB = malla.nueva(), mueB = malla.nueva();
        // vigas de la losa de aislamiento: sobre cada fila (a lo largo de v) y sobre cada línea de aisladores (a lo largo de u)
        RU.forEach((uR, fi) => {
          const cortado = corte && fi === 0;
          cj(solB, uR - 0.4, cortado ? 0 : uR + 0.4, -VB, VB, Z_ISO1, 0, cConc.clone().multiplyScalar(0.92), { base: true, frente: cConc.clone().multiplyScalar(0.85) });
        });
        for (const v of VI) cj(solB, BU0 + 0.4, 0, v - 0.35, v + 0.35, Z_ISO1 + 0.1, 0, cConc.clone().multiplyScalar(0.9), { base: true, frente: cConc.clone().multiplyScalar(0.84) });
        cj(solB, BU0, BU0 + 0.4, -VB, VB, Z_ISO1, 0, cConc.clone().multiplyScalar(0.9), { base: true });
        for (const sg of [-1, 1]) cj(solB, BU0, 0, sg > 0 ? VB - 0.4 : -VB, sg > 0 ? VB : -VB + 0.4, Z_ISO1, 0, cConc.clone().multiplyScalar(0.9), { base: true, frente: cConc.clone().multiplyScalar(0.84) });
        // la losa de aislamiento (= piso de la planta baja), su canto y la junta del foso que se ve desde arriba
        cj(losB, BU0, 0, -VB, VB, 0, Z_LOSA, cLosaL, { tope: cLosa, base: true, frente: cLosaL.clone().multiplyScalar(0.92) });
        // los pisos
        const UF = 0;                                       // el frente del edificio (el corte)
        const nb = N - 1;
        for (let f = 0; f < NP; f++) {
          const z0 = Z_LOSA + f * PISO, z1 = z0 + PISO - TS, ultimo = f === NP - 1;
          // la losa de arriba (placa que sobresale atrás y a los lados; cortada adelante)
          cj(losB, BU0 - 0.3, UF, -VB - 0.3, VB + 0.3, z1, z1 + TS, cLosaL.clone().multiplyScalar(0.96 + 0.06 * hz(f, 15)), { tope: cLosa, base: true, frente: cLosaL.clone().multiplyScalar(0.9) });
          // columnas sobre cada aislador (las del frente cortadas a la mitad)
          RU.forEach((uR, fi) => {
            const cortado = corte && fi === 0;
            for (const v of VI) cj(solB, uR - 0.3, cortado ? 0 : uR + 0.3, v - 0.3, v + 0.3, z0, z1, cConc.clone().multiplyScalar(0.96 + 0.05 * hz(f * 30 + Math.round(v), 36)), { frente: cConc.clone().multiplyScalar(0.86) });
          });
          // muros de los costados y el núcleo de escaleras y elevador (atrás al centro)
          for (const sg of [-1, 1]) cj(solB, BU0, UF, sg > 0 ? VB - 0.3 : -VB, sg > 0 ? VB : -VB + 0.3, z0, z1, cMuro, { frente: cMuro.clone().multiplyScalar(0.88) });
          cj(solB, BU0 + 0.4, BU0 + 4.4, -2.4, 2.4, z0, z1, cNucleo);
          cj(solB, BU0 + 4.38, BU0 + 4.42, -0.6, 0.6, z0, z0 + 2.2, cOscuro);       // la puerta del elevador
          // la fachada de atrás: vidrio (o luz de noche) y perfiles
          for (let k = 0; k < nb; k++) {
            const a = VI[k] + 0.3, e = VI[k + 1] - 0.3;
            const enc = noche && hz(f * 31 + k, 16) < 0.5;
            if (enc) cj(luzB, BU0 + 0.02, BU0 + 0.05, a, e, z0, z1, cLuz.clone().multiplyScalar(0.45 + 0.25 * hz(f * 31 + k, 17)));
            else cara(vidB, [E(BU0 + 0.05, a, z0), E(BU0 + 0.05, e, z0), E(BU0 + 0.05, e, z1), E(BU0 + 0.05, a, z1)], cVidrio, UD.map((x) => -x));
            for (const vm of [a + (e - a) / 2]) cj(perB, BU0 - 0.06, BU0 + 0.06, vm - 0.05, vm + 0.05, z0, z1, cMetal);
            cj(perB, BU0 - 0.06, BU0 + 0.06, a, e, z0 + 0.95, z0 + 1.03, cMetal);
          }
          // la fachada del frente si no hay corte
          if (!corte) for (let k = 0; k < nb; k++) {
            const a = VI[k] + 0.3, e = VI[k + 1] - 0.3, enc = noche && hz(f * 37 + k, 18) < 0.55;
            if (enc) cj(luzB, UF - 0.05, UF - 0.02, a, e, z0, z1, cLuz.clone().multiplyScalar(0.5 + 0.2 * hz(f * 37 + k, 19)));
            else cara(vidB, [E(UF - 0.03, a, z0), E(UF - 0.03, e, z0), E(UF - 0.03, e, z1), E(UF - 0.03, a, z1)], cVidrio, UD);
            cj(perB, UF - 0.06, UF + 0.04, (a + e) / 2 - 0.05, (a + e) / 2 + 0.05, z0, z1, cMetal);
          }
          // el interior a la vista en el corte: escritorios, mamparas, lámparas de techo
          for (let k = 0; k < nb; k++) {
            const vm = (VI[k] + VI[k + 1]) / 2, sk = f * 41 + k;
            if (f === 0 && Math.abs(vm) < 3) continue;                         // el vestíbulo
            if (Math.abs(vm) < 3 && f > 0) { /* frente al núcleo: pasillo */ } else {
              for (const [du, dvv] of [[-3.6, -1.0], [-3.6, 1.0]]) {
                const uu = du, vv = vm + dvv;
                cj(mueB, uu - 0.4, uu + 0.4, vv - 0.7, vv + 0.7, z0 + 0.72, z0 + 0.76, cMesa.clone().multiplyScalar(0.95 + 0.1 * hz(sk, 37)), { base: true });
                for (const [a, b] of [[-0.35, -0.62], [-0.35, 0.62], [0.35, -0.62], [0.35, 0.62]]) cj(mueB, uu + a - 0.03, uu + a + 0.03, vv + b - 0.03, vv + b + 0.03, z0, z0 + 0.72, cMetal);
                cj(mueB, uu - 0.35, uu - 0.3, vv - 0.25, vv + 0.25, z0 + 0.76, z0 + 1.1, noche ? cLuz.clone().multiplyScalar(0.6) : cOscuro);   // pantalla
              }
              cj(mueB, -8.4, -8.3, vm - 1.6, vm + 1.6, z0, z0 + 1.35, cMampara.clone().multiplyScalar(0.9 + 0.12 * hz(sk, 38)));
            }
            const lamp = noche && hz(sk, 39) < 0.75;
            cj(lamp ? luzB : mueB, -5.0, -2.0, vm - 0.25, vm + 0.25, z1 - 0.06, z1 - 0.01, lamp ? cLuz : cPanel, { base: true });
            if (lamp && hz(sk, 40) < 0.5) brB.push(E(-3.0, vm, z1 - 0.3));
          }
          // planta baja: vestíbulo con su mostrador
          if (f === 0) cj(mueB, -6.0, -5.2, -1.6, 1.6, z0, z0 + 1.05, cMampara, { tope: cMesa });
          // la azotea: pretil, cuarto de máquinas, tinaco y unidades de aire
          if (ultimo) {
            const zt = z1 + TS;
            for (const [a0, a1, e0, e1] of [[BU0 - 0.3, UF, -VB - 0.3, -VB - 0.05], [BU0 - 0.3, UF, VB + 0.05, VB + 0.3], [BU0 - 0.3, BU0 - 0.05, -VB - 0.3, VB + 0.3], [UF - 0.25, UF, -VB - 0.3, VB + 0.3]])
              cj(solB, a0, a1, e0, e1, zt, zt + 1.0, cLosaL, { tope: cLosa });
            cj(solB, BU0 + 0.2, BU0 + 4.6, -2.7, 2.7, zt, zt + 3.0, cMuro);
            cj(solB, BU0, BU0 + 4.8, -2.9, 2.9, zt + 3.0, zt + 3.2, cLosaL, { tope: cLosa });
            cil(solB, BU0 + 2.4, 5.4, zt, zt + 0.3, 0.9, 16, cMetal, null);
            cil(solB, BU0 + 2.4, 5.4, zt + 0.3, zt + 1.9, 0.8, 16, cTecho.clone().lerp(cMetal, 0.4), cTecho.clone().multiplyScalar(0.9));
            for (let i = 0; i < 3; i++) cj(solB, -4.5, -3.2, -VB + 3 + i * 2.2, -VB + 4.2 + i * 2.2, zt, zt + 0.9, cMetal.clone().multiplyScalar(1.1), { tope: cMetal.clone().multiplyScalar(1.25) });
          }
        }

        // ================= los materiales y las mallas
        malla3(corteA, mat({ textura: 0.5 }), 2, MG);
        malla3(grano, mat({ desfase: 2 }), 2, MG);
        malla3(suelo, mat({ desfase: 1, textura: 0.3, sombra: 0.85 }), 2, MG);
        malla3(rayas, mat({ desfase: 3 }), 2, MG);
        malla3(solG, mat({ desfase: 1 }), 3, MG);
        malla3(veg, mat({}), 3, MG);
        const matLosaB = mat({ desfase: 1 });
        malla3(losB, matLosaB, 3, MB);
        malla3(solB, mat({ desfase: 1 }), 3, MB);
        malla3(perB, mat({ desfase: 1 }), 4, MB);
        malla3(mueB, mat({ desfase: 1 }), 4, MB);
        malla3(vidB, mat({ alfa: noche ? 0.3 : 0.36, desfase: 1 }), 7, MB);
        const matLuz = mat({ desfase: 2 }); if (matLuz.uniforms && matLuz.uniforms.uBrillo) matLuz.uniforms.uBrillo.value = noche ? 1.7 : 1;
        malla3(luzB, matLuz, 4, MB);

        // ---- los puntos de luz (de noche): uno para lo del suelo y otro para el edificio (cada uno se mueve con lo suyo)
        const uPx = { value: 1 };
        const puntos = (lista, grupo) => {
          if (!noche || !lista.length) return;
          const g = new THREE.BufferGeometry(), pos = new Float32Array(lista.length * 3);
          lista.forEach((q, i) => pos.set(q, i * 3));
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
          const mB = new THREE.ShaderMaterial({ uniforms: { uPx, uTam: { value: 2.6 * M }, cA: { value: cLuz.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx, uTam; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uTam * uPx / max(1e-3, -mv.z), 1.5, 30.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.45 * exp(-r * r * 4.5); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          const mb = new THREE.Points(g, mB); mb.frustumCulled = false; mb.renderOrder = 9; scene.add(mb); grupo.push(mb);
        };
        puntos(brG, MG); puntos(brB, MB);

        // ================= lo que se mueve solo: gente, árboles, carros
        const NPER = clamp(p.personas | 0, 0, 4);
        const camisas = [tonos.secundario.clone(), tonos.bien.clone(), tonos.medio.clone().lerp(tonos.muro, 0.3), C("costa").multiplyScalar(0.85)];
        const GENTE = [
          { u: -1.9, v: vT + 1.05, z: Z_MAT1, mira: [0, vT], pose: "atender" },
          { u: -4.2, v: VI[Math.min(3, N - 1)] - 1.6, z: Z_MAT1, mira: [-1.0, VI[Math.min(3, N - 1)] - 0.4], pose: "de_pie" },
          { anda: [-21.5, -VP - 3.6, -1.5, -VP - 3.6], f0: 0.2, vel: 1.2, z: 0 },
          { anda: [-1.5, VP + 3.6, -21.5, VP + 3.6], f0: 0.65, vel: 1.1, z: 0 },
        ].slice(0, NPER);
        const flP = NPER ? ctx.flota("persona", NPER, { tamano: K * 1.15, orden: 6, semilla: (p.semilla * 13 + np * 7) % 991,
          color: (i) => camisas[i % camisas.length], pose: (i) => GENTE[i].pose || "caminar" }) : null;
        const ARB = [[-23.9, -VH + 8], [-23.9, -VP - 1], [-23.9, VP + 1], [-23.9, VH - 8], [-16, -VH + 2.2], [-16, VH - 2.2], [-7, -VH + 2.6], [-7, VH - 2.6]];
        const flA = ctx.flota("arbol", ARB.length, { tamano: K * 1.1, orden: 5, semilla: (p.semilla * 3 + 1) % 97 });
        const CARROS = [{ u: -30.2, dir: 1, vel: 8.5, f0: 0.1 }, { u: -26.9, dir: -1, vel: 7.2, f0: 0.55 }, { u: -30.2, dir: 1, vel: 8.5, f0: 0.62 }];
        const flC = ctx.flota("carro", CARROS.length, { tamano: K, orden: 6, luces: noche, semilla: (p.semilla * 7 + np) % 997 });

        return { id: p.id, M, K, W2, D2, Z, VD, VH, mats, MG, MB, torcer, uPx, flP, GENTE, flA, ARB, flC, CARROS, hz, matPlomo, matLosaB,
          desde: p.sismo_desde === null || p.sismo_desde === undefined ? null : +p.sismo_desde, ds: Math.max(0.5, +p.sismo_s || 6),
          ph: hz(1, 41) * TAU, sucio: true };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo && !(m.uniforms.uBrillo.value > 1.45)) m.uniforms.uBrillo.value = 1 + 0.2 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        // ---- la sacudida: envolvente pura de t (o la fase «sacudir» de un evento)
        const fz = typeof ctx.fase === "function" ? ctx.fase(s.id, "sacudir") || 0 : 0;
        let k = fz > 0 ? Math.sin(Math.PI * clamp(fz, 0, 1)) : 0;
        if (s.desde !== null) k = Math.max(k, liso(s.desde, s.desde + 0.7, t) * (1 - liso(s.desde + s.ds - 1.6, s.desde + s.ds, t)));
        const t0 = s.desde !== null ? s.desde : 0;
        const g = k * A_G * (Math.sin(TAU * F_G * (t - t0) + s.ph) + 0.35 * Math.sin(TAU * F_G2 * (t - t0) + 1.3 + s.ph));
        const kB = liso(s.desde !== null ? s.desde + 0.3 : 0, (s.desde !== null ? s.desde : 0) + 1.6, t) * (s.desde !== null ? 1 - liso(s.desde + s.ds - 0.6, s.desde + s.ds + 1.4, t) : 0);
        const bb = Math.max(kB, k) * A_B * Math.sin(TAU * F_B * (t - t0) + 0.5 * s.ph);
        const vx = s.VD[0] * s.M, vz = s.VD[2] * s.M;
        for (const me of s.MG) me.position.set(vx * g, 0, vz * g);
        for (const me of s.MB) me.position.set(vx * bb, 0, vz * bb);
        // los aisladores: abajo con el suelo, arriba con el edificio, en medio cortante (lineal con la altura)
        if (k > 0 || kB > 0 || s.sucio) {
          for (const q of s.torcer) {
            const P = q.me.geometry.attributes.position.array, n = P.length / 3;
            for (let i = 0; i < n; i++) {
              const d = g + (bb - g) * q.fr[i];
              P[i * 3] = q.base[i * 3] + vx * d; P[i * 3 + 1] = q.base[i * 3 + 1]; P[i * 3 + 2] = q.base[i * 3 + 2] + vz * d;
            }
            q.me.geometry.attributes.position.needsUpdate = true;
          }
          s.sucio = k > 0 || kB > 0;
        }
        // el núcleo de plomo se aviva mientras el suelo se mueve; la losa de aislamiento apenas con resaltar
        if (s.matPlomo.uniforms && s.matPlomo.uniforms.uBrillo) s.matPlomo.uniforms.uBrillo.value = 1 + 0.35 * k + 0.3 * kb;
        // ---- la gente
        if (s.flP) {
          s.GENTE.forEach((gg, i) => {
            let u, v, du, dv, vel = 0;
            if (gg.anda) {
              const [a, b2, c2, d2] = gg.anda, Lr = Math.hypot(c2 - a, d2 - b2), per = Lr / gg.vel, q = ((t / per + gg.f0) % 1 + 1) % 1;
              u = a + (c2 - a) * q; v = b2 + (d2 - b2) * q; du = (c2 - a) / Lr; dv = (d2 - b2) / Lr; vel = gg.vel;
            } else { u = gg.u; v = gg.v; const l = Math.hypot(gg.mira[0] - u, gg.mira[1] - v) || 1; du = (gg.mira[0] - u) / l; dv = (gg.mira[1] - v) / l; }
            const [x, y] = s.W2(u, v + g), [dx, dy] = s.D2(du, dv);
            s.flP.poner(i, x, y, dx, dy, 1, 0, vel, { z: s.Z(gg.z) });
          });
          s.flP.listo();
        }
        // ---- árboles y carros (van con el suelo)
        s.ARB.forEach(([u, v], i) => { const [x, y] = s.W2(u, v + g); s.flA.poner(i, x, y, 1, 0, 1, 0, 0, { z: s.Z(0) }); });
        s.flA.listo();
        const LV = 2 * s.VH - 4;
        s.CARROS.forEach((cc, i) => {
          const dd = ((t * cc.vel + cc.f0 * LV) % LV + LV) % LV, v = cc.dir > 0 ? -s.VH + 2 + dd : s.VH - 2 - dd;
          const kk = liso(0, 3, dd) * (1 - liso(LV - 3, LV, dd));
          const [x, y] = s.W2(cc.u, v + g), [dx, dy] = s.D2(0, cc.dir);
          s.flC.poner(i, x, y, dx, dy, kk, 0, cc.vel, { z: s.Z(-0.15) });
        });
        s.flC.listo();
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
