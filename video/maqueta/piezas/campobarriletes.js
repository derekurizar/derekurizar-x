// Pieza «campobarriletes» (ficha: campobarriletes.json; reglas: scripts/maqueta_tipos/campobarriletes.py): una cancha de
// pueblo con UN barrilete gigante redondo de papel de china de pie sobre parales. Genérica: sin lugar real, sin diseño ni grupo
// real, sin marcas ni texto. Centrada en `lugar` (el centro de la cancha) y orientada por `rumbo` (u: hacia donde mira la cara
// del barrilete y queda el público; v: a su izquierda). METROS.
// - LA CANCHA: pasto con franjas, sus líneas, dos porterías con red, gradas bajas de tres escalones del lado del público, un
//   muro genérico al fondo (detrás de los barriletes) con pilastras y su zócalo, y detrás de él techos y árboles del pueblo.
// - EL BARRILETE: lienzo redondo de `diametro_m` hecho de pliegos de papel de china en un diseño de colores (genérico, varía
//   con `semilla`), forro por detrás, borde con su lazo (el forro de pita) y flecos de colores; detrás, la estructura de caña
//   o bambú (rayos, anillos y la cruz) y dos parales de tronco con travesaños de bambú (sin anclaje dibujado).
// - DETRÁS: `fondo` barriletes menores (35–45 % del grande) de pie sobre sus parales, con otros colores.
// - LA GENTE (persona): barrileteros al costado del barrilete (de cuclillas atando el borde mientras está tendido) y el
//   `publico` a distancia, de pie, caminando o sentado en las gradas; nunca debajo de donde cae.
// LAS FASES (las escribe el evento genérico `fase` con `pieza: <id>`): armar (0→1: el lazo del borde se va atando con el
// lienzo tendido boca abajo y la estructura encima), levantar (0→1: de tendido a de pie, girando sobre su borde de abajo),
// viento (0→1: el lienzo se infla y los flecos ondean) y quebrar (0→1: una caña de la estructura se parte y el barrilete cae
// hacia adelante, hacia la cancha vacía, lejos del público). La fase manda: la que un evento nombra vale lo que se escribe
// (0 antes de que llegue); la que nadie nombra: armar 1, levantar = `levantado` (0 si solo se nombra armar), viento =
// `viento`, quebrar 0. De noche (ES.noche) se encienden las ventanas de las casas tras el muro; nada más se inventa.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const BASE = 0.08, UK = -20, PIE = 1.2;                 // el piso (campobarriletes.py), el pie del grande (u) y su altura
  const CANCHA = { u0: -34, u1: 34, v0: -52, v1: 52 };     // el rectángulo de juego (m)
  const PISO = { u0: -48, u1: 50, v0: -68, v1: 68 };       // el piso que publica la pieza
  const MURO_U = -44, ANG_ROTA = 58 * Math.PI / 180;
  const GRADAS = { u0: 37, paso: 1.6, alto: 0.45, n: 3, v0: -40, v1: 40 };
  const FASES = ["armar", "levantar", "viento", "quebrar"];
  const lisa = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  MAQ.CAMPOBARRILETES = { FASES, UK, PIE, BASE, CANCHA, piezas: {} };

  MAQ.PIEZAS.campobarriletes = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const ico1 = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      const c = new THREE.Color();
      // ---- los tonos (todos del estilo)
      const cPasto = tonos.campo.clone().lerp(tonos.verde, 0.35).multiplyScalar(oscuro ? 1.05 : 0.95);
      const cPasto2 = cPasto.clone().multiplyScalar(0.86);
      const cRonda = tonos.campo2.clone().lerp(tonos.arena, 0.25);
      const cTierra = lin(COL.tierra_media).lerp(tonos.arena, 0.4).multiplyScalar(0.9);
      const cRaya = tonos.raya.clone().lerp(tonos.arena, 0.12);
      const cBlanco = lin(COL.costa);
      const cMuro = tonos.muro.clone().lerp(tonos.arena, 0.15), cZocalo = tonos.muro.clone().lerp(tonos.asfalto, 0.45);
      const cCemento = tonos.muro.clone().lerp(tonos.asfalto, 0.28), cCanto = cCemento.clone().multiplyScalar(0.75);
      const cTeja = tonos.techo.clone().lerp(tonos.mal, 0.15), cCasa = tonos.muro.clone().lerp(lin(COL.tierra_alta), 0.25);
      const cCana = lin(COL.tierra_alta).lerp(tonos.arena, 0.45).multiplyScalar(oscuro ? 0.95 : 0.85);
      const cNudo = cCana.clone().multiplyScalar(0.7);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.42);
      const cPita = lin(COL.tierra_alta).lerp(tonos.arena, 0.6);
      const cForro = lin(COL.costa).lerp(tonos.arena, 0.35).multiplyScalar(0.82);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.15).multiplyScalar(oscuro ? 1.45 : 0.85);
      const cVidrio = tonos.asfalto.clone().multiplyScalar(0.45), cLuz = lin(COL.luces);
      const cOscuro = tonos.linea.clone().lerp(tonos.asfalto, 0.3).multiplyScalar(oscuro ? 1.2 : 0.55);
      // las paletas del papel de china: el grande en el acento (lo protagonista); los menores, con los demás
      const pal = (a, b, c2, d, e) => [a, b, c2, d, e, cOscuro];
      const PAL_G = pal(tonos.acento.clone(), cLuz.clone(), tonos.secundario.clone(), tonos.mal.clone(), tonos.bien.clone());
      const PAL_M = [pal(tonos.bien.clone(), cLuz.clone(), tonos.mal.clone(), tonos.secundario.clone(), tonos.medio.clone()),
        pal(tonos.secundario.clone(), tonos.medio.clone(), tonos.bien.clone(), cLuz.clone(), tonos.mal.clone()),
        pal(tonos.mal.clone(), tonos.bien.clone(), cLuz.clone(), tonos.medio.clone(), tonos.secundario.clone()),
        pal(tonos.medio.clone(), tonos.secundario.clone(), tonos.mal.clone(), tonos.bien.clone(), cLuz.clone())];
      const UP = [0, 1, 0];

      // ---- caras con la luz horneada (4 puntos; ref = hacia dónde es «afuera»; sin ref, hacia arriba)
      const cara = (acc, P, col, ref, kl) => {
        const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
        if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const l = kl !== undefined ? kl : sombra(nx, ny, nz), q = acc.pos.length / 3;
        for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
        acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
      };
      const tubo = (acc, A, B, r, seg, col) => {
        const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
        let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
        const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
        const o = (t) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * r), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
        for (let i = 0; i < seg; i++) {
          const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg, va = o(t0), vb = o(t1);
          cara(acc, [S(A, va), S(A, vb), S(B, vb), S(B, va)], col, o((t0 + t1) / 2));
        }
      };
      const gema = (acc, tri, P, rx, ry, rz, rot, col) => {
        const cr = Math.cos(rot), sr = Math.sin(rot), cc = new THREE.Color();
        for (let i = 0; i < tri.length; i += 9) {
          const v = [];
          for (let j = 0; j < 9; j += 3) { const x = tri[i + j] * rx, y = tri[i + j + 1] * ry, z = tri[i + j + 2] * rz; v.push([P[0] + x * cr - z * sr, P[1] + y, P[2] + x * sr + z * cr]); }
          const e1 = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1;
          cc.copy(col).multiplyScalar(0.1 + 0.9 * sombra(nx / n, Math.abs(ny / n), nz / n));
          const q = acc.pos.length / 3;
          for (const w of v) { acc.pos.push(w[0], w[1], w[2]); acc.col.push(cc.r, cc.g, cc.b); }
          acc.idx.push(q, q + 1, q + 2);
        }
      };

      return piezas.map((p, np) => {
        const M = metros(1);
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const D2 = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.suelo(x, y) + (h + BASE) * M, -y]; };
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        // caja alineada a (u, v): centro, medio largo en u, medio ancho en v, de h0 a h1
        const caja = (acc, cu, cv, hu, hv, h0, h1, col, colTapa) => {
          const P = (du, dv, h) => E(cu + du, cv + dv, h);
          const Su = D2(1, 0), Sv = D2(0, 1);
          cara(acc, [P(-hu, -hv, h1), P(hu, -hv, h1), P(hu, hv, h1), P(-hu, hv, h1)], colTapa || col, null);
          cara(acc, [P(hu, -hv, h0), P(hu, hv, h0), P(hu, hv, h1), P(hu, -hv, h1)], col, [Su[0], 0, -Su[1]]);
          cara(acc, [P(-hu, -hv, h0), P(-hu, hv, h0), P(-hu, hv, h1), P(-hu, -hv, h1)], col, [-Su[0], 0, Su[1]]);
          cara(acc, [P(-hu, hv, h0), P(hu, hv, h0), P(hu, hv, h1), P(-hu, hv, h1)], col, [Sv[0], 0, -Sv[1]]);
          cara(acc, [P(-hu, -hv, h0), P(hu, -hv, h0), P(hu, -hv, h1), P(-hu, -hv, h1)], col, [-Sv[0], 0, Sv[1]]);
        };
        const suelo = malla.nueva(), rayas = malla.nueva(), solido = malla.nueva(), veg = malla.nueva(), red = malla.nueva(), ventanas = malla.nueva();
        const R = clamp(p.diametro_m, 2, 22) / 2, rr = clamp(R / 10, 0.45, 1.2);

        // ================= el piso: la cancha en franjas de pasto, desgaste en las áreas y la orilla de tierra
        {
          const CS = 2, Nu = Math.round((PISO.u1 - PISO.u0) / CS), Nv = Math.round((PISO.v1 - PISO.v0) / CS), lS = sombra(0, 1, 0), q0 = suelo.pos.length / 3;
          for (let i = 0; i <= Nu; i++) for (let j = 0; j <= Nv; j++) {
            const u = PISO.u0 + i * CS, v = PISO.v0 + j * CS;
            const dentro = u > CANCHA.u0 - 1 && u < CANCHA.u1 + 1 && v > CANCHA.v0 - 1 && v < CANCHA.v1 + 1;
            const n1 = hz(i * 977 + j, 3), franja = Math.floor((v - CANCHA.v0) / 6.5) % 2 === 0;
            if (dentro) c.copy(franja ? cPasto : cPasto2); else c.copy(cRonda);
            const des = Math.max(0, 1 - Math.hypot((u) / 7, (Math.abs(v) - 47) / 5)) + 0.6 * Math.max(0, 1 - Math.hypot(u / 3, v / 4));
            c.lerp(cTierra, clamp(des * 0.8, 0, 0.75)).multiplyScalar(0.92 + 0.12 * n1);
            if (!dentro && u < MURO_U + 2) c.lerp(cTierra, 0.35);
            const P = E(u, v, 0); suelo.pos.push(...P); suelo.col.push(c.r * lS, c.g * lS, c.b * lS);
          }
          for (let i = 0; i < Nu; i++) for (let j = 0; j < Nv; j++) {
            const a = q0 + i * (Nv + 1) + j, b = a + 1, d = a + Nv + 1, e = d + 1;
            suelo.idx.push(a, d, b, b, d, e);
          }
        }
        // ---- las líneas de cal: rectángulo, media cancha, círculo central, áreas y punto penal
        const linea = (pts, w) => {
          for (let i = 0; i + 1 < pts.length; i++) {
            const [a, b] = pts[i], [c2, d] = pts[i + 1], l = Math.hypot(c2 - a, d - b) || 1, nu = -(d - b) / l * w / 2, nv = (c2 - a) / l * w / 2;
            cara(rayas, [E(a + nu, b + nv, 0.03), E(c2 + nu, d + nv, 0.03), E(c2 - nu, d - nv, 0.03), E(a - nu, b - nv, 0.03)], cRaya, null);
          }
        };
        const { u0, u1, v0, v1 } = CANCHA, LW = 0.14;
        linea([[u0, v0], [u1, v0], [u1, v1], [u0, v1], [u0, v0]], LW);
        linea([[u0, 0], [u1, 0]], LW);
        const circ = (cu, cv, rad, a0, a1, n) => { const out = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; out.push([cu + rad * Math.cos(a), cv + rad * Math.sin(a)]); } return out; };
        linea(circ(0, 0, 9.15, 0, TAU, 48), LW);
        for (const sg of [-1, 1]) {
          const vb = sg * v1;
          linea([[-20.15, vb], [-20.15, vb - sg * 16.5], [20.15, vb - sg * 16.5], [20.15, vb]], LW);
          linea([[-9.16, vb], [-9.16, vb - sg * 5.5], [9.16, vb - sg * 5.5], [9.16, vb]], LW);
          linea([[-0.2, vb - sg * 11], [0.2, vb - sg * 11]], 0.4);
        }
        // ---- las porterías: postes, travesaño, marco de atrás y la red
        for (const sg of [-1, 1]) {
          const vb = sg * v1, hw = 3.66, hh = 2.44, fondoR = 2.0, pr = 0.06;
          for (const uu of [-hw, hw]) tubo(solido, E(uu, vb, 0), E(uu, vb, hh), pr * M, 12, cBlanco);
          tubo(solido, E(-hw, vb, hh), E(hw, vb, hh), pr * M, 12, cBlanco);
          for (const uu of [-hw, hw]) { tubo(solido, E(uu, vb, hh), E(uu, vb + sg * fondoR * 0.5, hh * 0.85), 0.03 * M, 6, cBlanco); tubo(solido, E(uu, vb + sg * fondoR * 0.5, hh * 0.85), E(uu, vb + sg * fondoR, 0), 0.03 * M, 6, cBlanco); }
          tubo(solido, E(-hw, vb + sg * fondoR, 0.03), E(hw, vb + sg * fondoR, 0.03), 0.03 * M, 6, cBlanco);
          const vm = vb + sg * fondoR * 0.5;
          cara(red, [E(-hw, vb, hh), E(hw, vb, hh), E(hw, vm, hh * 0.85), E(-hw, vm, hh * 0.85)], cBlanco, null, 0.9);
          cara(red, [E(-hw, vm, hh * 0.85), E(hw, vm, hh * 0.85), E(hw, vb + sg * fondoR, 0), E(-hw, vb + sg * fondoR, 0)], cBlanco, null, 0.85);
          for (const uu of [-hw, hw]) cara(red, [E(uu, vb, 0), E(uu, vb, hh), E(uu, vm, hh * 0.85), E(uu, vb + sg * fondoR, 0)], cBlanco, [1, 0, 0], 0.8);
        }
        // ================= las gradas bajas: tres escalones de cemento con su canto y pasillos
        for (let s = 0; s < GRADAS.n; s++) {
          const ua = GRADAS.u0 + s * GRADAS.paso, h1 = (s + 1) * GRADAS.alto;
          for (let k = 0; k < 4; k++) {
            const va = GRADAS.v0 + k * 20 + 0.6, vb2 = GRADAS.v0 + (k + 1) * 20 - 0.6;
            caja(solido, ua + (GRADAS.n - s) * GRADAS.paso / 2, (va + vb2) / 2, (GRADAS.n - s) * GRADAS.paso / 2, (vb2 - va) / 2, s * GRADAS.alto, h1, cCemento.clone().multiplyScalar(0.94 + 0.08 * hz(s * 7 + k, 5)), cCemento);
            cara(rayas, [E(ua - 0.01, va, h1 + 0.005), E(ua + 0.12, va, h1 + 0.005), E(ua + 0.12, vb2, h1 + 0.005), E(ua - 0.01, vb2, h1 + 0.005)], cCanto, null);
          }
        }
        // ================= el muro del fondo: tapia enlucida con pilastras, zócalo y remate; detrás, casas y árboles
        {
          const hM = 3.2;
          caja(solido, MURO_U, 0, 0.16, PISO.v1, 0, hM, cMuro, cMuro.clone().multiplyScalar(0.9));
          caja(solido, MURO_U + 0.03, 0, 0.17, PISO.v1, 0, 0.6, cZocalo);
          caja(solido, MURO_U, 0, 0.24, PISO.v1, hM, hM + 0.14, cZocalo.clone().lerp(cMuro, 0.5));
          for (let v = PISO.v0 + 2; v <= PISO.v1 - 2; v += 4.2) caja(solido, MURO_U + 0.05, v, 0.26, 0.22, 0, hM + 0.22, cMuro.clone().multiplyScalar(0.92 + 0.08 * hz(Math.round(v), 6)));
          // casas del pueblo detrás del muro (cajas con techo a dos aguas de teja y ventanas)
          for (let i = 0; i < 9; i++) {
            const cv = PISO.v0 + 8 + i * 15 + (hz(i, 7) - 0.5) * 5, cu = MURO_U - 7 - 4 * hz(i, 8), hu = 3 + 1.2 * hz(i, 9), hv = 4 + 2 * hz(i, 10), h = 3.8 + 2.4 * hz(i, 11);
            caja(solido, cu, cv, hu, hv, 0, h, cCasa.clone().multiplyScalar(0.88 + 0.16 * hz(i, 12)));
            const cum = h + hu * 0.55, P = (du, dv, hh) => E(cu + du, cv + dv, hh);
            for (const sg of [-1, 1]) cara(solido, [P(sg * (hu + 0.4), -hv - 0.3, h - 0.2), P(sg * (hu + 0.4), hv + 0.3, h - 0.2), P(0, hv + 0.3, cum), P(0, -hv - 0.3, cum)], cTeja.clone().multiplyScalar(sg > 0 ? 1 : 0.8), [sg * D2(1, 0)[0], 1, -sg * D2(1, 0)[1]]);
            for (const sg of [-1, 1]) cara(solido, [P(-hu, sg * hv, h), P(hu, sg * hv, h), P(0, sg * hv, cum), P(0, sg * hv, cum)], cCasa, [sg * D2(0, 1)[0], 0, -sg * D2(0, 1)[1]]);
            const q = ventanas.pos.length / 3;
            for (let w = 0; w < 2; w++) {
              const vv = cv + (w ? 1 : -1) * hv * 0.45, hh0 = h * 0.5, hh1 = h * 0.5 + 1.1, on = !noche || hz(i * 3 + w, 13) < 0.7;
              cara(ventanas, [P(hu + 0.02, vv - cv - 0.6, hh0), P(hu + 0.02, vv - cv + 0.6, hh0), P(hu + 0.02, vv - cv + 0.6, hh1), P(hu + 0.02, vv - cv - 0.6, hh1)], noche && on ? cLuz : cVidrio, [D2(1, 0)[0], 0, -D2(1, 0)[1]], 1);
            }
            if (noche) malla.marcarLuz(ventanas, q, 1);
          }
          const arbol = (u, v, k) => {
            const h = 3 + 3 * hz(k, 20), cr = 2 + 1.6 * hz(k, 21);
            tubo(solido, E(u, v, 0), E(u, v, h * 0.75), (0.16 + 0.08 * hz(k, 22)) * M, 8, cTronco);
            for (let j = 0; j < 3; j++) gema(veg, ico1, E(u + (hz(k, 23 + j) - 0.5) * cr * 0.7, v + (hz(k, 26 + j) - 0.5) * cr * 0.7, h + j * 0.5), cr * (0.8 + 0.3 * hz(k, 29 + j)) * M, cr * 0.75 * M, cr * (0.8 + 0.3 * hz(k, 32 + j)) * M, hz(k, 35 + j) * 3, cCopa.clone().multiplyScalar(0.9 + 0.2 * hz(k, 38 + j)));
          };
          for (let i = 0; i < 7; i++) arbol(MURO_U - 14 - 5 * hz(i, 40), PISO.v0 + 12 + i * 19 + (hz(i, 41) - 0.5) * 6, 100 + i);
          for (const [u, v] of [[44, -60], [46, 58], [-38, -63], [-39, 62]]) arbol(u, v, 200 + Math.round(u + v));
        }

        // ================= los barriletes: lienzo en anillos y sectores (pliegos), forro, lazo del borde, flecos, estructura, parales
        // marco local de un barrilete: grupo en el pie (u, v) girado al rumbo; en él (x', y', z') = (u', h, −v'); la inclinación
        // gira sobre el eje z' (el borde de abajo): rotation.z = −θ (θ = 0 de pie, π/2 tendido boca abajo hacia +u)
        const L3 = (x, y, z) => [x * M, y * M, z * M];
        const barrilete = (cu, cv, Rb, paleta, k0, grande) => {
          const hc = PIE + Rb, rq = clamp(Rb / 10, 0.45, 1.2);
          const g = new THREE.Group(), tilt = new THREE.Group(); g.add(tilt); scene.add(g);
          const [gx, gy] = W2(cu, cv); g.position.set(gx, ctx.suelo(gx, gy) + BASE * M, -gy); g.rotation.y = r;
          const nPet = 8 + 2 * Math.floor(hz(k0, 1) * 4), nZig = 12 + 4 * Math.floor(hz(k0, 2) * 3), nSec = 20 + 4 * Math.floor(hz(k0, 3) * 3), giro = hz(k0, 4) * TAU;
          const [P0, P1, P2, Q3, P4, P5] = paleta;
          const dis = (rn, a) => {
            const aa = a + giro;
            if (rn < 0.12) return P0;
            if (rn < 0.155) return P5;
            if (rn < 0.45) return rn < 0.155 + 0.29 * (0.3 + 0.7 * Math.abs(Math.cos(nPet * aa / 2))) ? P1 : P2;
            if (rn < 0.48) return P5;
            if (rn < 0.77) { const f = ((aa * nZig / TAU) % 1 + 1) % 1, tri = Math.abs(2 * f - 1); return rn < 0.48 + 0.29 * tri ? Q3 : P0; }
            if (rn < 0.8) return P5;
            if (rn < 0.93) return Math.floor(((aa * nSec / TAU) % nSec + nSec) % nSec) % 2 ? P4 : P1;
            return P2;
          };
          // ---- lienzo y forro: una malla que se infla con el viento (vértices con su radio y su ángulo)
          const NR = grande ? 18 : 10, NA = grande ? 96 : 56, lz = malla.nueva(), meta = [];
          const vtx = (acc, x, rho, a, col, kl) => { acc.pos.push(x * M, (hc + rho * Math.sin(a)) * M, -rho * Math.cos(a) * M); acc.col.push(col.r * kl, col.g * kl, col.b * kl); meta.push(x, rho / Rb, a); };
          const quadPolar = (acc, x, r0, r1, a0, a1, col, kl) => {
            const q = acc.pos.length / 3;
            vtx(acc, x, r0, a0, col, kl); vtx(acc, x, r0, a1, col, kl); vtx(acc, x, r1, a1, col, kl); vtx(acc, x, r1, a0, col, kl);
            acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          };
          for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) {
            const r0 = Rb * j / NR, r1 = Rb * (j + 1) / NR, a0 = TAU * i / NA, a1 = TAU * (i + 1) / NA;
            const col = dis((j + 0.5) / NR, (i + 0.5) * TAU / NA), pl = 0.88 + 0.16 * hz(k0 * 1000 + Math.floor(j / 2) * 97 + Math.floor(i / 3), 5);
            quadPolar(lz, 0, r0, r1, a0, a1, col, pl);
          }
          for (let j = 0; j < 6; j++) for (let i = 0; i < 48; i++) quadPolar(lz, -0.07, Rb * j / 6, Rb * (j + 1) / 6, TAU * i / 48, TAU * (i + 1) / 48, cForro, 0.72 + 0.08 * hz(k0 + i, 6));
          // ---- flecos: tiras radiales de colores en dos segmentos (s = 0, 0.5, 1)
          const NF = Math.round(clamp(TAU * Rb / 0.5, 36, 150)), Lf = clamp(0.1 * Rb, 0.45, 1.7), fl = malla.nueva(), metaF = [];
          for (let i = 0; i < NF; i++) {
            const a = TAU * (i + 0.5) / NF, wa = TAU / NF * 0.42, col = paleta[[0, 1, 3, 4][i % 4]], kl = 0.85 + 0.15 * hz(k0 + i, 7);
            for (let s = 0; s < 2; s++) {
              const q = fl.pos.length / 3, ra = Rb + Lf * s / 2, rb = Rb + Lf * (s + 1) / 2;
              for (const [rho, da, sf] of [[ra, -wa, s / 2], [ra, wa, s / 2], [rb, wa * 0.8, (s + 1) / 2], [rb, -wa * 0.8, (s + 1) / 2]]) {
                fl.pos.push(0.03 * M, (hc + rho * Math.sin(a + da * Rb / rho)) * M, -rho * Math.cos(a + da * Rb / rho) * M);
                fl.col.push(col.r * kl, col.g * kl, col.b * kl); metaF.push(sf, a);
              }
              fl.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
            }
          }
          // ---- el lazo del borde (el forro de pita): un anillo de tramos que se ata en orden (drawRange)
          const lazo = malla.nueva(), NL = grande ? 96 : 48;
          for (let i = 0; i < NL; i++) {
            const a0 = -Math.PI / 2 + TAU * i / NL, a1 = -Math.PI / 2 + TAU * (i + 1) / NL;
            tubo(lazo, L3(-0.04, hc + Rb * Math.sin(a0), -Rb * Math.cos(a0)), L3(-0.04, hc + Rb * Math.sin(a1), -Rb * Math.cos(a1)), 0.06 * rq * M, 6, cPita);
          }
          // ---- la estructura de caña o bambú: rayos, anillos y la cruz (la caña que se parte va aparte)
          const est = malla.nueva(), NRY = 16, aRota = Math.PI - ANG_ROTA;
          const P3 = (x, rho, a) => L3(x, hc + rho * Math.sin(a), -rho * Math.cos(a));
          for (let i = 0; i < NRY; i++) {
            const a = TAU * i / NRY;
            if (grande && Math.abs(Math.atan2(Math.sin(a - aRota), Math.cos(a - aRota))) < 0.01) continue;
            tubo(est, P3(-0.24, 0.06 * Rb, a), P3(-0.24, 0.99 * Rb, a), 0.05 * rq * M, 6, cCana);
          }
          for (const [fr, x] of [[0.35, -0.3], [0.68, -0.3], [0.985, -0.18]]) for (let i = 0; i < 32; i++) {
            tubo(est, P3(x, fr * Rb, TAU * i / 32), P3(x, fr * Rb, TAU * (i + 1) / 32), 0.055 * rq * M, 6, i % 4 ? cCana : cNudo);
          }
          for (const a of [0, Math.PI / 2]) tubo(est, P3(-0.4, Rb, a), P3(-0.4, Rb, a + Math.PI), 0.09 * rq * M, 8, cCana.clone().multiplyScalar(0.92));
          for (let i = 0; i < NRY; i++) for (const fr of [0.35, 0.68]) gema(est, ico1, P3(-0.27, fr * Rb, TAU * i / NRY), 0.09 * rq * M, 0.09 * rq * M, 0.09 * rq * M, 0, cPita);
          const mats2 = [];
          const mk = (acc, orden, op) => { const mat = malla.material(op || {}); mats.push(mat); mats2.push(mat); const m = new THREE.Mesh(malla.geometria(acc), mat); m.frustumCulled = false; m.renderOrder = orden; tilt.add(m); return m; };
          const mLz = mk(lz, 5), mFl = mk(fl, 5), mLazo = mk(lazo, 5), mEst = mk(est, 5);
          // ---- la caña que se parte (solo el grande): dos mitades; la de afuera gira sobre la quebradura
          let rota = null;
          if (grande) {
            const rB = 0.55 * Rb, A0 = P3(-0.24, 0.06 * Rb, aRota), BK = P3(-0.24, rB, aRota), C0 = P3(-0.24, 0.99 * Rb, aRota);
            const ca = malla.nueva(); tubo(ca, A0, BK, 0.05 * rq * M, 6, cCana); mk(ca, 5);
            const cb = malla.nueva(), rel = (P) => [P[0] - BK[0], P[1] - BK[1], P[2] - BK[2]];
            tubo(cb, [0, 0, 0], rel(C0), 0.05 * rq * M, 6, cCana);
            for (let i = 0; i < 4; i++) tubo(cb, [0, 0, 0], [(hz(i, 50) - 0.5) * 0.3 * M, (-Math.sin(aRota) * 0.35 + (hz(i, 51) - 0.5) * 0.12) * M * rq, (Math.cos(aRota) * 0.35 + (hz(i, 52) - 0.5) * 0.12) * M * rq], 0.015 * M, 4, cNudo);
            const gb = new THREE.Group(); gb.position.set(...BK); tilt.add(gb);
            const mat = malla.material(); mats.push(mat); const mb = new THREE.Mesh(malla.geometria(cb), mat); mb.frustumCulled = false; mb.renderOrder = 5; gb.add(mb);
            rota = { gb, eje: new THREE.Vector3(0, Math.cos(aRota), Math.sin(aRota)).normalize() };
          }
          // ---- los parales: dos troncos (12 lados, con corteza en anillos) y un bambú al centro, con dos travesaños; sin anclaje
          const par = malla.nueva(), vP = Math.max(0.8, 0.4 * Rb), hP = hc + 0.35 * Rb, xP = -0.78 - 0.1 * rq, rT = 0.22 * clamp(Rb / 10, 0.5, 1.3);
          for (const sg of [-1, 1]) {
            const n = 5;
            for (let i = 0; i < n; i++) tubo(par, L3(xP, hP * i / n, sg * vP), L3(xP, hP * (i + 1) / n, sg * vP), rT * (1 - 0.06 * i / n) * M, 12, cTronco.clone().multiplyScalar(0.88 + 0.18 * hz(k0 + i + (sg > 0 ? 9 : 0), 8)));
          }
          tubo(par, L3(xP, 0, 0), L3(xP, hc + 0.1 * Rb, 0), 0.1 * rq * M, 10, cCana);
          for (const h of [hc - 0.35 * Rb, hc + 0.25 * Rb]) {
            tubo(par, L3(xP + rT * 0.6, h, -vP - 0.3), L3(xP + rT * 0.6, h, vP + 0.3), 0.08 * rq * M, 8, cCana);
            for (const sg of [-1, 1]) for (const dh of [-0.12, 0.12]) tubo(par, L3(xP + rT * 0.6, h + dh, sg * vP - 0.25), L3(xP + rT * 0.6, h + dh, sg * vP + 0.25), 0.03 * M, 4, cPita);
          }
          const matP = malla.material(); mats.push(matP); const mP = new THREE.Mesh(malla.geometria(par), matP); mP.frustumCulled = false; mP.renderOrder = 5; g.add(mP);
          const posL = mLz.geometry.attributes.position, posF = mFl.geometry.attributes.position;
          const baseF = Float32Array.from(posF.array);
          return { g, tilt, Rb, hc, rq, meta, metaF, posL, posF, baseF, mLazo, nLazo: mLazo.geometry.index.count, NL, rota, fase: hz(k0, 9) * TAU };
        };
        const cometas = [barrilete(UK, 0, R, PAL_G, 11, true)];
        {
          const nF = clamp(p.fondo | 0, 0, 4), cur = [R + 2.5, R + 2.5];
          for (let j = 0; j < nF; j++) {
            const side = j % 2 ? -1 : 1, si = j % 2, Rf = Math.max(1.2, R * [0.44, 0.4, 0.34, 0.3][j] * (0.92 + 0.16 * hz(j, 60)));
            const v = side * (cur[si] + Rf); cur[si] += 2 * Rf + 2.5;
            cometas.push(barrilete(UK - 5 - 2.5 * Math.floor(j / 2), v, Rf, PAL_M[j], 31 + j * 13, false));
          }
        }

        poner(suelo, { desfase: 1, textura: 0.6 }, 1);
        poner(rayas, { desfase: 3 }, 2);
        poner(solido, {}, 3);
        poner(veg, {}, 3);
        poner(red, { alfa: 0.4 }, 6);
        if (ventanas.idx.length) {
          if (ventanas.luz) malla.marcarLuz(ventanas, ventanas.pos.length / 3, 0);
          const mV = malla.material({ luz: !!ventanas.luz, desfase: 2 }); mats.push(mV); malla.poner(ventanas, mV, 4);
        }

        // ================= la gente
        const PG = 1.1;
        const st = { lev: 1, arm: 1, q: 0 };
        // barrileteros: de cuclillas junto al borde del lienzo tendido; al levantarlo se apartan a los costados
        const nB = 8, barr = [];
        for (let i = 0; i < nB; i++) {
          const ang = (-0.78 + 1.56 * i / (nB - 1)) * Math.PI;               // alrededor del lienzo tendido, del lado de afuera
          const cx = UK + PIE + R, rad = R + 0.75;
          const ru = cx + rad * Math.cos(ang), rv = rad * Math.sin(ang);
          const side = rv >= 0 ? 1 : -1, j = Math.floor(i / 2);
          const su = UK + 1.5 + 2.6 * hz(i, 70), sv = side * (R + 3 + 1.8 * j + 0.8 * hz(i, 71));
          barr.push({ ru, rv, su, sv, mira: [cx - ru, -rv], d: 0.15 + 0.6 * hz(i, 72) });
        }
        const flB = ctx.flota("persona", nB, { tamano: PG, orden: 6, semilla: (p.semilla * 17 + np * 3) % 997,
          pose: (i) => { const b = barr[i], m = clamp((st.lev - b.d * 0.2) / 0.25, 0, 1); return st.q > 0 ? (i % 3 === 0 ? "gesticular" : "de_pie") : m <= 0 ? "cuclillas" : m >= 1 ? (i % 4 === 1 ? "hablar" : "de_pie") : null; } });
        // el público: de pie en grupos a distancia, algunos que caminan, y sentados en las gradas
        const pub = clamp(p.publico, 0, 1), nPie = Math.round(pub * 60), nCam = Math.round(pub * 8), nSen = Math.round(pub * 30);
        const pie = [];
        for (let i = 0; i < nPie; i++) {
          const g = Math.floor(hz(i, 80) * 10), gv = -42 + g * 9.3, gu = 18 + 10 * hz(g, 81);
          const u = clamp(gu + (hz(i, 82) - 0.5) * 6, 16, 32), v = gv + (hz(i, 83) - 0.5) * 6;
          const du = UK - u, dv = -v * 0.6, l = Math.hypot(du, dv) || 1, a = (hz(i, 84) - 0.5) * 0.9, ca = Math.cos(a), sa = Math.sin(a);
          pie.push({ u, v, du: (du * ca - dv * sa) / l, dv: (du * sa + dv * ca) / l, pose: ["de_pie", "de_pie", "hablar", "gesticular", "de_pie"][Math.floor(hz(i, 85) * 5)] });
        }
        const flPie = nPie ? ctx.flota("persona", nPie, { tamano: PG, orden: 6, semilla: (p.semilla * 13 + np * 7) % 991, pose: (i) => pie[i].pose }) : null;
        const cam = [];
        for (let i = 0; i < nCam; i++) cam.push({ u: 13 + 2.5 * hz(i, 90), v0: -44 + 10 * hz(i, 91), L: 30 + 40 * hz(i, 92), vel: 0.9 + 0.4 * hz(i, 93), s0: hz(i, 94) });
        const flCam = nCam ? ctx.flota("persona", nCam, { tamano: PG, orden: 6, semilla: (p.semilla * 19 + np * 5) % 983 }) : null;
        const sen = [];
        for (let i = 0; i < nSen; i++) {
          const s = Math.floor(hz(i, 95) * GRADAS.n), k = Math.floor(hz(i, 96) * 4), v = GRADAS.v0 + k * 20 + 1.5 + 17 * hz(i, 97);
          sen.push({ u: GRADAS.u0 + s * GRADAS.paso + 0.3, v, h: s * GRADAS.alto });
        }
        const flSen = nSen ? ctx.flota("persona", nSen, { tamano: PG, orden: 6, semilla: (p.semilla * 23 + np * 11) % 977, pose: { nombre: "sentado", banco: false } }) : null;

        // ¿qué fases nombra algún evento de esta maqueta? (la fase manda: las demás, por sus parámetros)
        const evs = ((ctx.M && ctx.M.eventos) || []).filter((e) => e.pieza === p.id && e.tipo === "fase" && FASES.includes(e.nombre));
        const manda = new Set(evs.map((e) => e.nombre));
        const s = { id: p.id, M, W2, D2, E, mats, cometas, R, st, manda, levantado: clamp(p.levantado, 0, 1), viento: clamp(p.viento, 0, 1),
          barr, flB, pie, flPie, cam, flCam, sen, flSen };
        MAQ.CAMPOBARRILETES.piezas[p.id] = { R, UK, PIE, estado: () => ({ levantar: st.lev, armar: st.arm, quebrar: st.q }) };
        return s;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo && !(m.uniforms.uBrillo.value > 1.5)) m.uniforms.uBrillo.value = 1 + 0.35 * kb;
        // las fases (la que un evento nombra, manda)
        const F = (n, def) => s.manda.has(n) ? clamp(ctx.fase(s.id, n), 0, 1) : def;
        const arm = F("armar", 1);
        const lev = F("levantar", s.manda.has("armar") ? 0 : s.levantado);
        const vie = F("viento", s.viento);
        const q = F("quebrar", 0);
        s.st.lev = lev; s.st.arm = arm; s.st.q = q;
        // ---- la inclinación del grande: de tendido (π/2) a de pie; al quebrar, la caña se dobla y cae hacia adelante
        const fq = clamp((q - 0.22) / 0.78, 0, 1), thL = (Math.PI / 2) * (1 - lisa(0, 1, lev)), thQ = (Math.PI / 2) * fq * fq;
        s.cometas.forEach((k, idx) => {
          const grande = idx === 0, th = grande ? Math.max(thL, thQ) : 0, sn = Math.sin(th), cs = Math.cos(th);
          k.tilt.rotation.z = -th;
          k.tilt.position.y = 0.12 * sn * s.M;
          if (grande) {
            k.mLazo.geometry.setDrawRange(0, Math.round(clamp(arm, 0, 1) * k.NL) * (k.nLazo / k.NL));
            if (k.rota) { const qb = lisa(0, 0.25, q); k.rota.gb.quaternion.setFromAxisAngle(k.rota.eje, -0.75 * qb); }
          }
          // el viento: el lienzo se infla entre el centro y el borde (atado a los dos) y los flecos ondean; tendido, quieto
          const w = vie * cs * cs, A = 0.02 * k.Rb * w, ph = k.fase;
          const P = k.posL.array, me = k.meta, n = me.length / 3;
          for (let i = 0; i < n; i++) {
            const x0 = me[i * 3], rn = me[i * 3 + 1], a = me[i * 3 + 2], env = Math.sin(Math.PI * Math.min(1, rn));
            P[i * 3] = (x0 + A * env * (0.65 + 0.25 * Math.sin(1.9 * t - 2.4 * rn + 1.3 * Math.cos(a) + ph) + 0.1 * Math.sin(3.1 * t + 3 * a + ph))) * s.M;
          }
          k.posL.needsUpdate = true;
          const F2 = k.posF.array, B = k.baseF, mf = k.metaF, nf = mf.length / 2, Lf = clamp(0.1 * k.Rb, 0.45, 1.7);
          for (let i = 0; i < nf; i++) {
            const sf = mf[i * 2], a = mf[i * 2 + 1], amp = (0.06 + 0.5 * w) * Lf * Math.pow(sf, 1.4);
            F2[i * 3] = B[i * 3] + amp * Math.sin(4.2 * t + 7.3 * a + ph + 1.6 * sf) * s.M;
          }
          k.posF.needsUpdate = true;
        });
        // ---- la gente
        const ease = (x) => lisa(0, 1, x);
        s.barr.forEach((bb, i) => {
          const m = ease(clamp((lev - bb.d * 0.2) / 0.25, 0, 1));
          let u = bb.ru + (bb.su - bb.ru) * m, v = bb.rv + (bb.sv - bb.rv) * m, du, dv, vel = 0;
          if (m <= 0) { du = bb.mira[0]; dv = bb.mira[1]; } else if (m >= 1) { du = UK + 0.5 - u; dv = (0 - v) * 0.5; } else { du = bb.su - bb.ru; dv = bb.sv - bb.rv; vel = 1.1; }
          const l = Math.hypot(du, dv) || 1, [x, y] = s.W2(u, v), [dx, dy] = s.D2(du / l, dv / l);
          s.flB.poner(i, x, y, dx, dy, 1, 0, vel);
        });
        s.flB.listo();
        if (s.flPie) { s.pie.forEach((a, i) => { const [x, y] = s.W2(a.u, a.v), [dx, dy] = s.D2(a.du, a.dv); s.flPie.poner(i, x, y, dx, dy, 1, 0, 0); }); s.flPie.listo(); }
        if (s.flCam) {
          s.cam.forEach((a, i) => {
            const L = a.L, m = ((a.s0 * 2 * L + a.vel * t) % (2 * L) + 2 * L) % (2 * L), qq = m > L ? 2 * L - m : m, sg = m > L ? -1 : 1;
            const [x, y] = s.W2(a.u, a.v0 + qq), [dx, dy] = s.D2(0, sg);
            s.flCam.poner(i, x, y, dx, dy, 1, 0, a.vel);
          });
          s.flCam.listo();
        }
        if (s.flSen) {
          s.sen.forEach((a, i) => { const [x, y] = s.W2(a.u, a.v), [dx, dy] = s.D2(-1, 0); s.flSen.poner(i, x, y, dx, dy, 1, 0, 0, { z: ctx.suelo(x, y) + (BASE + a.h) * s.M }); });
          s.flSen.listo();
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
