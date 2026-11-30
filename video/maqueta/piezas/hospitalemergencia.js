// Pieza «hospitalemergencia» (ficha: hospitalemergencia.json; reglas: scripts/maqueta_tipos/hospitalemergencia.py): un
// hospital público GENÉRICO de cabecera visto desde su entrada de emergencia, centrado en `lugar` (el pie de la rampa, bajo
// el alero) y orientado por `rumbo` (u: del edificio hacia la calle; v: a su izquierda). Todo en METROS locales × `tamano`.
// El lugar: el edificio principal de tres plantas (losas que marcan los pisos, pilastras, ventanas con marco, parteluz y
// alféizar, pretil, tinacos y aparatos en la azotea); al frente, el anexo de emergencia de una planta con su puerta de
// vidrio corrediza, el andén con gradas, la RAMPA con barandas y el ALERO sobre columnas con un RÓTULO VACÍO (sin texto ni
// cruz ni logo); la calle interna de asfalto con su raya, la bahía con la AMBULANCIA estacionada (genérica: franja, barra de
// luces, ventanas, llantas), la espera techada con BANCAS y familias, un arriate con arbustos, la banqueta con árboles y
// postes de luz. Un guardia en la puerta. Nada de esto afirma un hospital real: es un dibujo genérico.
// Lo que se mueve (función pura de t, nada se acumula): con `camilla_s`, la puerta se abre y el PERSONAL de blanco sale con
// la CAMILLA, baja la rampa y se detiene junto a `llegada` (donde para el vehículo que llega, que es un actor aparte); las
// familias que esperan hablan o miran; gente pasa por la banqueta; las copas se mecen. De noche (ES.noche): ventanas,
// focos del alero, el rótulo, la puerta, los postes y los faros; la barra de la ambulancia destella.
// Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin). «resaltar» la pieza aviva la puerta, la camilla y el rótulo.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const BASE = 0.1;                       // el piso del predio sobre el suelo del mundo (lo publica la regla: _alturas)
  const U0 = -22, U1 = 14.5, V0 = -22, V1 = 22;
  const HP = 0.3;                         // el andén y el piso del anexo
  const RU0 = -1.6, RU1 = 1.2, RV0 = -0.6, RV1 = 2.6;   // la rampa (baja hacia +u)
  const VE = 1.0;                         // el eje de la puerta, la rampa y la camilla
  const UL = 4.1;                         // la llegada (u), en VE
  const AU1_ = -4;                        // la fachada del anexo (la puerta)
  const AMB = [4.6, -11];                 // la ambulancia estacionada (centro), con la trompa hacia +u
  const hRampa = (u) => (u <= RU0 ? HP : u >= RU1 ? 0 : HP * (RU1 - u) / (RU1 - RU0));
  MAQ.PIEZAS.hospitalemergencia = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      const ico1 = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      const c = new THREE.Color();
      // ---- los tonos (todos del estilo)
      const cPiso = tonos.pavimento.clone().lerp(tonos.arena, 0.2).multiplyScalar(oscuro ? 1.1 : 0.95);
      const cJunta = cPiso.clone().multiplyScalar(0.76);
      const cAsfalto = tonos.asfalto.clone().lerp(tonos.pavimento, 0.25);
      const cRaya = lin(COL.costa).lerp(tonos.arena, 0.2).multiplyScalar(oscuro ? 0.8 : 0.95);
      const cCorte = tonos.pavimento.clone().multiplyScalar(oscuro ? 1.25 : 0.82);
      const cMuro = tonos.muro.clone().lerp(lin(COL.costa), 0.42).multiplyScalar(oscuro ? 1.05 : 1.02);
      const cMuro2 = cMuro.clone().lerp(tonos.secundario, 0.14).multiplyScalar(0.95);
      const cZocalo = tonos.muro.clone().lerp(tonos.asfalto, 0.35).multiplyScalar(0.8);
      const cBanda = cMuro.clone().multiplyScalar(1.08);
      const cAzotea = tonos.pavimento.clone().lerp(tonos.muro, 0.4).multiplyScalar(0.85);
      const cMetal = tonos.asfalto.clone().lerp(tonos.pavimento, 0.5);
      const cOscuro = tonos.linea.clone().lerp(tonos.asfalto, 0.4);
      const cVidrio = tonos.agua.clone().lerp(tonos.asfalto, 0.45).multiplyScalar(oscuro ? 1.2 : 0.9);
      const cHueco = tonos.suelo.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.25);
      const cBlanco = lin(COL.costa).lerp(tonos.arena, 0.06).multiplyScalar(oscuro ? 0.95 : 1.04);
      const cAcento = lin(COL.acento).multiplyScalar(oscuro ? 1 : 0.92);
      const cFascia = cAcento.clone().lerp(cMuro, 0.35);
      const cRojo = tonos.mal.clone();
      const cTecho = tonos.techo.clone().lerp(tonos.asfalto, 0.3);
      const cMadera = lin(COL.tierra_alta).lerp(lin(COL.tierra_media), 0.55).multiplyScalar(oscuro ? 0.75 : 0.95);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.12).multiplyScalar(oscuro ? 1.5 : dia ? 0.85 : 0.95);
      const cPasto = tonos.verde.clone().lerp(tonos.campo2, 0.35).multiplyScalar(oscuro ? 1.2 : 0.9);
      const cTierra = lin(COL.tierra_media).lerp(tonos.arena, 0.3).multiplyScalar(0.7);
      const cLlanta = tonos.linea.clone().lerp(tonos.asfalto, 0.2).multiplyScalar(0.6);
      const cLuz = lin(COL.luces);
      const cGuardia = tonos.linea.clone().lerp(tonos.secundario, 0.25).multiplyScalar(oscuro ? 1.6 : 1);
      const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
      const s3 = (x) => { const v = clamp(x, 0, 1); return v * v * (3 - 2 * v); };

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const D2 = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.suelo(x, y) + (h + BASE) * M, -y]; };
        const T0 = (a, b, h) => [(a * ux - b * uy) * M, h * M, -(a * uy + b * ux) * M];   // desplazamiento orientado
        const TL = (a, b, h) => [a * M, h * M, -b * M];                                     // ejes propios (gira la malla)
        const VD = (s) => [-uy * s, 0, -ux * s];                                            // hacia ±v en la escena
        const UD = (s) => [ux * s, 0, -uy * s];                                             // hacia ±u en la escena
        // ---- caras con la luz horneada (4 puntos de escena; ref = hacia dónde es «afuera»; sin ref, hacia arriba)
        const cara = (acc, P, col, ref) => {
          const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
          if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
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
            if (k === 0 && op.sinTope) return;
            const V = q.map((a) => T(a[0], a[1], a[2])), m = [0, 1, 2].map((j) => (V[0][j] + V[1][j] + V[2][j] + V[3][j]) / 4 - C[j]);
            cara(acc, V, k === 0 && op.tope ? op.tope : col, m);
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
        const gema = (acc, tri, P, rx, ry, rz, rot, col, plana = 0) => {
          const cr = Math.cos(rot), sr = Math.sin(rot), v = [];
          for (let i = 0; i < tri.length; i += 3) {
            const x = tri[i] * rx * M, y = tri[i + 1] * ry * M, z = tri[i + 2] * rz * M;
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
        // una rueda con el eje a lo largo de v (llantas de la ambulancia), con su rin en las dos caras
        const rueda = (acc, u, v, h, rr, w, seg, col, rin) => {
          const C = E(u, v, h);
          for (let i = 0; i < seg; i++) {
            const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg, q = (a, s) => E(u + rr * Math.cos(a), v + s * w / 2, h + rr * Math.sin(a));
            const P = [q(a0, -1), q(a1, -1), q(a1, 1), q(a0, 1)];
            cara(acc, P, col, [0, 1, 2].map((j) => (P[0][j] + P[2][j]) / 2 - C[j]));
            for (const s of [-1, 1]) {
              const Ce = E(u, v + s * w / 2, h), qi = (a) => E(u + rr * 0.55 * Math.cos(a), v + s * w / 2, h + rr * 0.55 * Math.sin(a));
              cara(acc, [q(a0, s), q(a1, s), qi(a1), qi(a0)], col, VD(s));
              cara(acc, [qi(a0), qi(a1), Ce, Ce], rin, VD(s));
            }
          }
        };
        const barra = (acc, A, B, rr, col) => {
          const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
          let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1); p1 = p1.map((x) => x / pl);
          const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
          for (let i = 0; i < 4; i++) {
            const t0 = TAU * i / 4, t1 = TAU * (i + 1) / 4, o = (t) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr);
            const va = o(t0), vb = o(t1), nm = o((t0 + t1) / 2);
            cara(acc, [[A[0] + va[0], A[1] + va[1], A[2] + va[2]], [A[0] + vb[0], A[1] + vb[1], A[2] + vb[2]],
              [B[0] + vb[0], B[1] + vb[1], B[2] + vb[2]], [B[0] + va[0], B[1] + va[1], B[2] + va[2]]], col, nm);
          }
        };
        const mats = [], vivos = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        const suelo = malla.nueva(), rayas = malla.nueva(), muros = malla.nueva(), solido = malla.nueva(), techo = malla.nueva();
        const huecos = malla.nueva(), focos = malla.nueva(), veg = malla.nueva(), rotulo = malla.nueva(), amb = malla.nueva();
        const brillos = [], destellos = [];

        // ================= el predio: asfalto de la calle interna, concreto junto al edificio, banqueta y arriate
        const enAsfalto = (u) => u > RU0 + 0.05 && u < 12;
        losa(suelo, U0, U1, V0, V1, 0, 1.0, 1.0, (u, v, k) => {
          if (enAsfalto(u)) return c.copy(cAsfalto).multiplyScalar(0.94 + 0.08 * hz(Math.floor(u / 3) * 131 + Math.floor(v / 3), 11) + 0.03 * hz(k, 12)).clone();
          return c.copy(cPiso).multiplyScalar(0.9 + 0.1 * hz(Math.floor(u / 2) * 131 + Math.floor(v / 2), 13) + 0.03 * hz(k, 14)).clone();
        });
        cj(solido, U0, U1, V0, V1, -BASE, 0, cCorte, { sinTope: true });
        // juntas del concreto, la raya del centro (discontinua), las rayas de la bahía y el borde del carril
        for (let u = U0 + 2; u < RU0; u += 2) losa(rayas, u - 0.02, u + 0.02, V0, V1, 0.004, 0.04, 44, () => cJunta);
        for (let v = V0 + 2; v < V1; v += 2) if (v < -8.6 || v > 8.6) losa(rayas, U0, RU0, v - 0.02, v + 0.02, 0.004, 30, 0.04, () => cJunta);
        for (let v = V0 + 0.5; v < V1 - 1; v += 3) losa(rayas, 8.25, 8.35, v, v + 1.6, 0.006, 1, 2, () => cRaya);
        for (const v of [-13.7, -8.3]) losa(rayas, 1.0, 7.8, v - 0.06, v + 0.06, 0.006, 8, 1, () => cRaya);
        losa(rayas, 7.74, 7.86, -13.7, -8.3, 0.006, 1, 6, () => cRaya);
        // la zona de no estacionar frente a la rampa: rayas en diagonal dentro de un marco (sin letras)
        for (let k = 0; k < 6; k++) {
          const v0 = -1.6 + k * 1.1, l = sombra(0, 1, 0), q = rayas.pos.length / 3;
          for (const [uu, vv] of [[RU1 + 0.3, v0], [RU1 + 0.3, v0 + 0.16], [RU1 + 1.4, v0 + 0.76], [RU1 + 1.4, v0 + 0.6]]) { const P = E(uu, vv, 0.006); rayas.pos.push(...P); rayas.col.push(cRaya.r * l, cRaya.g * l, cRaya.b * l); }
          rayas.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        }
        // la banqueta con su bordillo
        cj(solido, 12, U1, V0, V1, 0, 0.15, cCorte, { tope: cPiso.clone().multiplyScalar(1.02) });
        cj(solido, 11.9, 12.05, V0, V1, 0, 0.17, cZocalo.clone().multiplyScalar(1.2));
        for (let v = V0 + 1.5; v < V1; v += 1.5) losa(rayas, 12.05, U1, v - 0.02, v + 0.02, 0.154, 3, 0.04, () => cJunta);
        // el arriate entre el edificio y la calle (lado −v): bordillo, pasto y arbustos
        cj(solido, -8.8, RU0 - 0.2, -20, -8.6, 0, 0.25, cZocalo.clone().multiplyScalar(1.15), { tope: cPasto });
        for (let i = 0; i < 18; i++) {
          const au = -8.2 + 6.0 * hz(i, 15), av = -19.4 + 10.2 * hz(i, 16), sz = 0.45 + 0.4 * hz(i, 17);
          gema(veg, ico1, E(au, av, 0.25 + sz * 0.45), sz, sz * 0.75, sz, hz(i, 18) * 3, cCopa.clone().multiplyScalar(0.75 + 0.35 * hz(i, 19)), 0.2);
        }

        // ================= el edificio principal: tres plantas, losas salientes, pilastras, ventanas, pretil y azotea
        const BU0 = -21, BU1 = -9, BV0 = -20, BV1 = 16, FH = 3.6, HB = 3 * FH + 0.15;
        cj(muros, BU0, BU1, BV0, BV1, 0, HB, cMuro);
        cj(solido, BU1, BU1 + 0.06, BV0, BV1, 0, 0.9, cZocalo);
        for (let f = 1; f <= 2; f++) cj(solido, BU0 - 0.12, BU1 + 0.16, BV0 - 0.16, BV1 + 0.16, f * FH, f * FH + 0.24, cBanda.clone().multiplyScalar(0.92), { tope: cBanda });
        cj(solido, BU0 - 0.12, BU1 + 0.12, BV0 - 0.12, BV1 + 0.12, HB, HB + 0.7, cBanda.clone().multiplyScalar(0.95), { tope: cBanda });
        cj(solido, BU0 + 0.2, BU1 - 0.2, BV0 + 0.2, BV1 - 0.2, HB + 0.7, HB + 0.72, cAzotea);
        // ventanas: vidrio hundido (encendido de noche), marco, parteluz y alféizar
        const ventana = (cara0, f, a, ancho, k) => {
          // cara0: {u?|v?, s}: una ventana en la fachada u = BU1 (frente) o en un costado v = BV0/BV1, centrada en `a`
          const h0 = f * FH + 1.05, h1 = h0 + 1.5, luzOn = noche && hz(k, 20) < 0.78;
          const col = luzOn ? cLuz.clone().multiplyScalar(0.42 + 0.2 * hz(k, 21)) : cVidrio.clone().multiplyScalar(0.9 + 0.2 * hz(k, 22));
          if (cara0.frente) {
            const u = BU1;
            cj(luzOn ? focos : huecos, u, u + 0.02, a - ancho / 2, a + ancho / 2, h0, h1, col);
            for (const s of [-1, 1]) cj(solido, u, u + 0.09, a + s * ancho / 2 - 0.07, a + s * ancho / 2 + 0.07, h0, h1, cBanda);
            cj(solido, u, u + 0.09, a - ancho / 2 - 0.07, a + ancho / 2 + 0.07, h1, h1 + 0.1, cBanda);
            cj(solido, u, u + 0.06, a - 0.03, a + 0.03, h0, h1, cMetal);
            cj(solido, u, u + 0.06, a - ancho / 2, a + ancho / 2, h0 + 0.95, h0 + 1.0, cMetal);
            cj(solido, u, u + 0.2, a - ancho / 2 - 0.12, a + ancho / 2 + 0.12, h0 - 0.1, h0, cBanda.clone().multiplyScalar(1.05));
            if (luzOn && hz(k, 23) < 0.35) brillos.push(E(u + 0.5, a, h0 + 0.8));
          } else {
            const s = cara0.s, v = s > 0 ? BV1 : BV0, vv = (d) => v + s * d;
            const lo = (d0, d1) => [Math.min(vv(d0), vv(d1)), Math.max(vv(d0), vv(d1))];
            cj(luzOn ? focos : huecos, a - ancho / 2, a + ancho / 2, ...lo(0, 0.02), h0, h1, col);
            cj(solido, a - ancho / 2 - 0.07, a + ancho / 2 + 0.07, ...lo(0, 0.09), h1, h1 + 0.1, cBanda);
            for (const e of [-1, 1]) cj(solido, a + e * ancho / 2 - 0.07, a + e * ancho / 2 + 0.07, ...lo(0, 0.09), h0, h1, cBanda);
            cj(solido, a - 0.03, a + 0.03, ...lo(0, 0.06), h0, h1, cMetal);
            cj(solido, a - ancho / 2 - 0.12, a + ancho / 2 + 0.12, ...lo(0, 0.2), h0 - 0.1, h0, cBanda.clone().multiplyScalar(1.05));
          }
        };
        let kw = 0;
        for (let f = 0; f < 3; f++) {
          for (let b = 0; b < 12; b++) {
            const vc = BV0 + 1.5 + 3 * b;
            if (f === 0 && vc > -9 && vc < 9) { kw++; continue; }   // tras el anexo
            ventana({ frente: true }, f, vc, 1.9, kw++);
          }
          for (const s of [-1, 1]) for (let b = 0; b < 4; b++) ventana({ s }, f, BU0 + 1.5 + 3 * b, 1.7, kw++);
        }
        for (let b = 0; b <= 12; b++) {
          const v = BV0 + 3 * b;
          cj(solido, BU1, BU1 + 0.18, clamp(v - 0.2, BV0, BV1), clamp(v + 0.2, BV0, BV1), 0, HB, cMuro2);
        }
        // la azotea: dos tinacos, aparatos y el cuarto de máquinas
        cj(muros, -19.5, -15.5, 6, 11, HB + 0.7, HB + 3.2, cMuro2);
        cj(solido, -19.65, -15.35, 5.85, 11.15, HB + 3.2, HB + 3.4, cBanda);
        for (const [tu, tv] of [[-13, -15], [-13, -12.6]]) { cil(solido, tu, tv, HB + 0.7, HB + 0.95, 0.75, 16, cMetal, null); cil(solido, tu, tv, HB + 0.95, HB + 2.3, 0.65, 16, cTecho.clone().lerp(cMetal, 0.4), cTecho.clone().multiplyScalar(0.9)); }
        for (let i = 0; i < 4; i++) { const au = -18 + 2.2 * i, av = -4 + 1.5 * hz(i, 24); cj(solido, au, au + 1.2, av, av + 0.8, HB + 0.72, HB + 1.5, cMetal.clone().multiplyScalar(1.1), { tope: cMetal.clone().multiplyScalar(1.25) }); }

        // ================= el anexo de emergencia: muros, cornisa, ventanas de banda y la puerta de vidrio corrediza
        const AU0 = -9, AU1 = -4, AV0 = -8, AV1 = 8, AH = 4.3;
        cj(muros, AU0, AU1, AV0, AV1, 0, AH, cMuro2);
        cj(solido, AU1, AU1 + 0.06, AV0, AV1, 0, HP + 0.6, cZocalo);
        cj(solido, AU0, AU1 + 0.15, AV0 - 0.15, AV1 + 0.15, AH, AH + 0.45, cBanda.clone().multiplyScalar(0.94), { tope: cBanda });
        for (const [v0, v1] of [[-6.8, -2.0], [4.0, 7.0]]) {
          const luzOn = noche;
          cj(luzOn ? focos : huecos, AU1, AU1 + 0.02, v0, v1, HP + 1.0, HP + 2.4, luzOn ? cLuz.clone().multiplyScalar(0.5) : cVidrio);
          cj(solido, AU1, AU1 + 0.2, v0 - 0.1, v1 + 0.1, HP + 0.9, HP + 1.0, cBanda);
          for (let v = v0; v <= v1 + 0.01; v += (v1 - v0) / 4) cj(solido, AU1, AU1 + 0.07, v - 0.04, v + 0.04, HP + 1.0, HP + 2.4, cMetal);
          cj(solido, AU1, AU1 + 0.07, v0, v1, HP + 2.4, HP + 2.48, cMetal);
        }
        // el vano de la puerta: el vestíbulo (oscuro de día, encendido de noche), el marco y el travesaño
        const DV0 = VE - 1.4, DV1 = VE + 1.4, DH = HP + 2.5;
        cj(noche ? focos : huecos, AU1, AU1 + 0.02, DV0, DV1, HP, DH, noche ? cLuz.clone().multiplyScalar(0.62) : cHueco);
        if (noche) brillos.push(E(AU1 + 0.6, VE, HP + 1.4));
        for (const s of [-1, 1]) cj(solido, AU1, AU1 + 0.14, VE + s * 1.4 - 0.09 * (s > 0 ? 0 : 1), VE + s * 1.4 + 0.09 * (s > 0 ? 1 : 0), HP, DH + 0.5, cMetal);
        cj(solido, AU1, AU1 + 0.14, DV0 - 0.09, DV1 + 0.09, DH, DH + 0.12, cMetal);
        cj(noche ? focos : huecos, AU1, AU1 + 0.02, DV0, DV1, DH + 0.12, DH + 0.5, noche ? cLuz.clone().multiplyScalar(0.45) : cVidrio);
        cj(solido, AU1, AU1 + 0.14, DV0 - 0.09, DV1 + 0.09, DH + 0.5, DH + 0.6, cMetal);

        // ================= el andén, sus gradas y la rampa con barandas
        cj(solido, AU1, RU0, AV0, AV1, 0, HP, cCorte.clone().multiplyScalar(0.95), { tope: cPiso.clone().multiplyScalar(1.05) });
        for (const [v0, v1] of [[AV0, RV0], [RV1, AV1]]) cj(solido, RU0, RU0 + 0.32, v0, v1, 0, HP / 2, cCorte, { tope: cPiso });
        { // la rampa: el plano inclinado, sus costados, dos estrías y las barandas
          const P = [E(RU0, RV0, HP), E(RU1, RV0, 0.002), E(RU1, RV1, 0.002), E(RU0, RV1, HP)];
          cara(solido, P, cPiso.clone().multiplyScalar(1.03));
          for (const v of [RV0, RV1]) cara(solido, [E(RU0, v, 0), E(RU1, v, 0), E(RU1, v, 0.002), E(RU0, v, HP)], cCorte, VD(v > VE ? 1 : -1));
          for (let k = 1; k < 7; k++) { const u = RU0 + (RU1 - RU0) * k / 7, h = hRampa(u) + 0.004; cara(rayas, [E(u - 0.03, RV0 + 0.1, h), E(u + 0.03, RV0 + 0.1, h), E(u + 0.03, RV1 - 0.1, h), E(u - 0.03, RV1 - 0.1, h)], cJunta); }
          for (const v of [RV0 - 0.05, RV1 + 0.05]) {
            for (const u of [RU0 - 0.6, RU0, (RU0 + RU1) / 2, RU1]) barra(solido, E(u, v, hRampa(u)), E(u, v, hRampa(u) + 0.92), 0.025 * M, cMetal);
            barra(solido, E(RU0 - 0.6, v, HP + 0.92), E(RU0, v, HP + 0.92), 0.03 * M, cMetal);
            barra(solido, E(RU0, v, HP + 0.92), E(RU1, v, 0.92), 0.03 * M, cMetal);
            barra(solido, E(RU0, v, HP + 0.45), E(RU1, v, 0.45), 0.018 * M, cMetal);
          }
        }

        // ================= el alero sobre columnas, su fascia, el rótulo vacío y los focos de abajo
        const CU0 = AU1, CU1 = 6.2, CV0 = -6.6, CV1 = 8.6, CH = 4.7;
        cj(solido, CU0, CU1, CV0, CV1, CH, CH + 0.32, cBanda.clone().multiplyScalar(0.8), { tope: cAzotea });
        cj(solido, CU1 - 0.05, CU1 + 0.12, CV0 - 0.12, CV1 + 0.12, CH - 0.15, CH + 0.55, cFascia);
        for (const s of [-1, 1]) { const v = s < 0 ? CV0 : CV1; cj(solido, CU0, CU1 + 0.12, v - 0.12 * (s < 0 ? 1 : 0), v + 0.12 * (s > 0 ? 1 : 0), CH - 0.15, CH + 0.55, cFascia.clone().multiplyScalar(0.9)); }
        for (const v of [CV0 + 0.6, CV1 - 0.6]) {
          cil(solido, 5.5, v, 0, 0.25, 0.34, 16, cZocalo, cZocalo);
          cil(solido, 5.5, v, 0.25, CH, 0.22, 16, cBanda, null);
          cil(solido, 5.5, v, CH - 0.2, CH, 0.3, 16, cBanda.clone().multiplyScalar(1.05), null);
        }
        for (const [fu, fv] of [[-1.5, -3.5], [-1.5, 1], [-1.5, 5.5], [2.6, -3.5], [2.6, 1], [2.6, 5.5]]) {
          cil(noche ? focos : solido, fu, fv, CH - 0.04, CH, 0.22, 12, noche ? cLuz : cMetal, null);
          if (noche) brillos.push(E(fu, fv, CH - 0.25));
        }
        // el rótulo: un panel vacío, con marco, sobre la fascia (de noche, iluminado por dentro). Sin texto ni símbolos.
        cj(solido, CU1 - 0.1, CU1 + 0.05, VE - 3.2, VE + 3.2, CH + 0.55, CH + 1.65, cMetal);
        cj(rotulo, CU1 + 0.05, CU1 + 0.09, VE - 3.05, VE + 3.05, CH + 0.68, CH + 1.52, noche ? cLuz.clone().lerp(cBlanco, 0.5) : cBlanco);
        cj(rotulo, CU1 + 0.05, CU1 + 0.1, VE - 3.05, VE + 3.05, CH + 0.62, CH + 0.68, cAcento);
        if (noche) for (const d of [-2, 0, 2]) brillos.push(E(CU1 + 0.5, VE + d, CH + 1.1));

        // ================= la espera techada: piso, postes, lámina inclinada y las bancas de madera con sus patas
        const SU0 = -8.6, SU1 = -1.4, SV0 = 9.2, SV1 = 17.2;
        cj(solido, SU0, SU1, SV0, SV1, 0, 0.12, cCorte, { tope: cPiso.clone().multiplyScalar(1.07) });
        for (let v = SV0 + 1; v < SV1; v += 1) losa(rayas, SU0, SU1, v - 0.015, v + 0.015, 0.124, 8, 0.03, () => cJunta);
        const hS = (u) => 3.25 + (u - SU0) / (SU1 - SU0) * (2.85 - 3.25);
        for (const u of [SU0 + 0.15, SU1 - 0.15]) for (const v of [SV0 + 0.15, (SV0 + SV1) / 2, SV1 - 0.15]) {
          cj(solido, u - 0.07, u + 0.07, v - 0.07, v + 0.07, 0.12, hS(u), cMetal);
        }
        for (const v of [SV0 + 0.15, (SV0 + SV1) / 2, SV1 - 0.15]) barra(solido, E(SU0, v, hS(SU0) - 0.05), E(SU1, v, hS(SU1) - 0.05), 0.04 * M, cMetal);
        for (let v = SV0 - 0.3; v < SV1 + 0.3; v += 0.5) {
          const v1 = Math.min(SV1 + 0.3, v + 0.5), tono = cTecho.clone().multiplyScalar(0.9 + 0.14 * hz(Math.round(v * 2), 25));
          cara(techo, [E(SU0 - 0.3, v, hS(SU0 - 0.3)), E(SU1 + 0.3, v, hS(SU1 + 0.3)), E(SU1 + 0.3, v1, hS(SU1 + 0.3)), E(SU0 - 0.3, v1, hS(SU0 - 0.3))], tono);
          const vr = v + 0.25;
          cara(techo, [E(SU0 - 0.3, vr - 0.03, hS(SU0 - 0.3) + 0.04), E(SU1 + 0.3, vr - 0.03, hS(SU1 + 0.3) + 0.04), E(SU1 + 0.3, vr + 0.03, hS(SU1 + 0.3) + 0.04), E(SU0 - 0.3, vr + 0.03, hS(SU0 - 0.3) + 0.04)], tono.clone().multiplyScalar(1.12));
        }
        cara(techo, [E(SU1 + 0.3, SV0 - 0.3, hS(SU1 + 0.3) - 0.1), E(SU1 + 0.3, SV1 + 0.3, hS(SU1 + 0.3) - 0.1), E(SU1 + 0.3, SV1 + 0.3, hS(SU1 + 0.3) + 0.04), E(SU1 + 0.3, SV0 - 0.3, hS(SU1 + 0.3) + 0.04)], cTecho.clone().multiplyScalar(0.75), UD(1));
        if (noche) for (const v of [SV0 + 2, SV1 - 2]) { cj(focos, -5.2, -4.6, v - 0.06, v + 0.06, hS(-4.9) - 0.12, hS(-4.9) - 0.06, cLuz); brillos.push(E(-4.9, v, hS(-4.9) - 0.3)); }
        // las bancas: tres filas de dos, cada una con asiento de tablas, respaldo y patas de metal; la gente mira hacia −v
        const RV = [11.0, 13.3, 15.6], BU = [[-7.7, -5.1], [-4.6, -2.0]], SEAT = 0.46, LEV_S = 0.12;
        const asientos = [];
        for (const rv of RV) for (const [b0, b1] of BU) {
          for (let k = 0; k < 3; k++) cj(solido, b0, b1, rv - 0.21 + k * 0.145, rv - 0.21 + k * 0.145 + 0.12, LEV_S + SEAT - 0.04, LEV_S + SEAT, cMadera.clone().multiplyScalar(0.92 + 0.12 * hz(Math.round(rv * 10) + k, 26)));
          for (let k = 0; k < 2; k++) cj(solido, b0, b1, rv + 0.24, rv + 0.28, LEV_S + SEAT + 0.12 + k * 0.2, LEV_S + SEAT + 0.24 + k * 0.2, cMadera.clone().multiplyScalar(0.88));
          for (const u of [b0 + 0.15, b1 - 0.15]) {
            cj(solido, u - 0.03, u + 0.03, rv - 0.2, rv + 0.2, LEV_S, LEV_S + 0.04, cMetal);
            barra(solido, E(u, rv - 0.18, LEV_S), E(u, rv - 0.18, LEV_S + SEAT - 0.04), 0.02 * M, cMetal);
            barra(solido, E(u, rv + 0.26, LEV_S), E(u, rv + 0.26, LEV_S + SEAT + 0.46), 0.02 * M, cMetal);
          }
          for (let k = 0; k < 4; k++) asientos.push([b0 + 0.38 + (b1 - b0 - 0.76) * k / 3, rv + 0.1]);
        }
        // un bote de basura y un dispensador de agua en la espera
        cil(solido, SU1 - 0.5, SV1 - 0.6, 0.12, 0.95, 0.24, 14, cAcento.clone().lerp(cMetal, 0.55), cOscuro);
        cj(solido, SU0 + 0.3, SU0 + 0.75, SV0 + 0.4, SV0 + 0.85, 0.12, 1.15, cBlanco.clone().multiplyScalar(0.92), { tope: cBlanco });
        cil(solido, (SU0 + 0.3 + SU0 + 0.75) / 2, SV0 + 0.625, 1.15, 1.55, 0.16, 12, cVidrio.clone().lerp(cBlanco, 0.4), cVidrio);

        // ================= los postes de luz de la banqueta y del predio
        for (const [lu, lv] of [[12.6, -10], [12.6, 11], [12.6, 20.5], [-0.6, -18]]) {
          cil(solido, lu, lv, 0, 0.3, 0.16, 12, cZocalo, cZocalo);
          barra(solido, E(lu, lv, 0.3), E(lu, lv, 6.2), 0.06 * M, cMetal);
          barra(solido, E(lu, lv, 6.1), E(lu - 1.0, lv, 6.35), 0.04 * M, cMetal);
          cj(noche ? focos : solido, lu - 1.35, lu - 0.85, lv - 0.15, lv + 0.15, 6.2, 6.38, noche ? cLuz : cVidrio);
          if (noche) brillos.push(E(lu - 1.1, lv, 6.0));
        }

        // ================= la ambulancia estacionada (genérica): caja, cabina, franja, barra de luces, ventanas y llantas
        if (p.ambulancia) {
          const [au, av] = AMB, A = (a) => au + a;
          const bj = (a0, a1, b0, b1, h0, h1, col, op) => cj(amb, A(a0), A(a1), av + b0, av + b1, h0, h1, col, op);
          bj(-2.75, 2.75, -0.85, 0.85, 0.32, 0.6, cOscuro);
          bj(-2.9, 0.75, -1.05, 1.05, 0.55, 2.75, cBlanco, { tope: cBlanco.clone().multiplyScalar(1.06) });
          bj(0.75, 1.75, -1.0, 1.0, 0.55, 2.2, cBlanco.clone().multiplyScalar(0.97), { tope: cBlanco });
          bj(1.75, 2.9, -1.0, 1.0, 0.55, 1.2, cBlanco.clone().multiplyScalar(0.97), { tope: cBlanco.clone().multiplyScalar(1.02) });
          // el parabrisas inclinado y sus costados
          cara(amb, [E(A(1.75), av - 0.95, 2.18), E(A(2.3), av - 0.95, 1.22), E(A(2.3), av + 0.95, 1.22), E(A(1.75), av + 0.95, 2.18)], cVidrio.clone().multiplyScalar(0.7), UD(1));
          for (const s of [-1, 1]) cara(amb, [E(A(1.75), av + s * 1.0, 1.2), E(A(2.3), av + s * 1.0, 1.2), E(A(1.75), av + s * 1.0, 2.2), E(A(1.75), av + s * 1.0, 2.2)], cBlanco.clone().multiplyScalar(0.95), VD(s));
          // la franja (el acento) en los costados y atrás, las ventanas de la cabina y las costuras de las puertas
          for (const s of [-1, 1]) {
            const b0 = s < 0 ? -1.07 : 1.05, b1 = s < 0 ? -1.05 : 1.07;
            bj(-2.9, 0.75, b0, b1, 1.12, 1.4, cAcento);
            bj(0.75, 2.9, s < 0 ? -1.02 : 1.0, s < 0 ? -1.0 : 1.02, 0.95, 1.12, cAcento);
            bj(0.9, 1.65, s < 0 ? -1.02 : 1.0, s < 0 ? -1.0 : 1.02, 1.4, 2.0, cVidrio.clone().multiplyScalar(0.7));
            bj(-0.6, 0.2, s < 0 ? -1.08 : 1.05, s < 0 ? -1.05 : 1.08, 1.6, 2.2, cVidrio.clone().multiplyScalar(0.75));
            bj(-0.75, -0.72, s < 0 ? -1.08 : 1.05, s < 0 ? -1.05 : 1.08, 0.62, 2.5, cOscuro);
            bj(0.72, 0.75, s < 0 ? -1.08 : 1.05, s < 0 ? -1.05 : 1.08, 0.62, 2.5, cOscuro);
            bj(1.1, 1.3, s < 0 ? -1.16 : 1.0, s < 0 ? -1.0 : 1.16, 1.75, 1.95, cOscuro);   // el espejo
          }
          bj(-2.93, -2.9, -1.0, 1.0, 1.12, 1.4, cAcento);
          bj(-2.94, -2.9, -0.02, 0.02, 0.6, 2.65, cOscuro);
          for (const s of [-1, 1]) bj(-2.94, -2.9, s * 0.25 - 0.18, s * 0.25 + 0.18, 1.7, 2.3, cVidrio.clone().multiplyScalar(0.7));
          bj(-3.05, -2.88, -1.0, 1.0, 0.4, 0.6, cOscuro);
          bj(2.88, 3.02, -1.0, 1.0, 0.4, 0.62, cOscuro);
          bj(2.9, 2.93, -0.55, 0.55, 0.72, 1.05, cMetal);   // la parrilla
          for (const s of [-1, 1]) {
            bj(2.9, 2.94, s * 0.78 - 0.16, s * 0.78 + 0.16, 0.85, 1.05, noche ? cLuz : cVidrio.clone().lerp(cBlanco, 0.5));
            bj(-2.94, -2.9, s * 0.88 - 0.1, s * 0.88 + 0.1, 0.8, 1.15, cRojo);
            if (noche) brillos.push(E(A(3.3), av + s * 0.78, 0.95));
          }
          // la barra de luces sobre la cabina y dos luces atrás (destellan de noche)
          bj(0.85, 1.55, -0.85, 0.85, 2.2, 2.3, cOscuro);
          for (const [a, b, col] of [[1.2, -0.55, cRojo], [1.2, 0.55, cAcento], [-2.8, -0.9, cRojo], [-2.8, 0.9, cAcento]]) {
            bj(a - 0.18, a + 0.18, b - 0.22, b + 0.22, a > 0 ? 2.3 : 2.75, a > 0 ? 2.44 : 2.87, col.clone().multiplyScalar(dia ? 1 : 1.2));
            destellos.push({ P: E(A(a), av + b, a > 0 ? 2.5 : 2.95), roja: col === cRojo });
          }
          for (const [a, s] of [[-1.85, -1], [-1.85, 1], [1.95, -1], [1.95, 1]]) {
            rueda(amb, A(a), av + s * 0.88, 0.4, 0.4, 0.3, 16, cLlanta, cMetal);
            bj(a - 0.55, a + 0.55, s < 0 ? -1.08 : 1.0, s < 0 ? -1.0 : 1.08, 0.8, 0.9, cBlanco.clone().multiplyScalar(0.9));   // el guardafango
          }
        }

        // ================= los árboles de la banqueta (las copas se mecen)
        const arboles = [];
        for (const [au, av, k] of [[13.3, -19.5, 0], [13.3, -14.5, 1], [13.3, 16.5, 2]]) {
          cil(solido, au, av, 0.15, 0.3, 0.75, 16, cZocalo.clone().multiplyScalar(1.1), cTierra);
          const ht = 2.6 + 0.6 * hz(k, 27);
          cil(veg, au, av, 0.3, ht, 0.18, 12, cTronco, null);
          const copa = malla.nueva(), Pv = E(au, av, ht);
          for (let b = 0; b < 3; b++) {
            const a = TAU * (b / 3 + hz(b + k * 5, 28) * 0.2), rr = 1.0;
            barra(copa, Pv, E(au + rr * Math.cos(a), av + rr * Math.sin(a), ht + 1.2), 0.08 * M, cTronco);
          }
          for (let i = 0; i < 14; i++) {
            const a = TAU * hz(i + k * 40, 29), rr = 1.9 * Math.sqrt(hz(i + k * 40, 30)), hh = ht + 1.3 + 1.4 * hz(i + k * 40, 31);
            const sz = 0.9 + 0.7 * hz(i + k * 40, 32);
            gema(copa, ico1, E(au + rr * Math.cos(a), av + rr * Math.sin(a), hh), sz, sz * 0.72, sz, hz(i, 33) * 3,
              cCopa.clone().multiplyScalar(0.82 + 0.3 * hz(i + k * 40, 34)), 0.25);
          }
          const g = malla.geometria(copa); g.translate(-Pv[0], -Pv[1], -Pv[2]);
          const mat = malla.material(); mats.push(mat);
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 3; m.position.set(Pv[0], Pv[1], Pv[2]); scene.add(m);
          arboles.push({ m, f: hz(k, 35) * TAU, ax: [ux, -uy] });
        }

        // ================= la sombra de contacto: rectángulos suaves bajo lo que se asienta en el piso
        const KS = ctx.CFG.sombra_contacto || (dia ? 0.4 : 0.22);
        const so = { pos: [], a: [], idx: [] };
        const sombraRect = (u0, u1, v0, v1, pad, h = 0.012) => {
          const anillo = (d, al) => [[u0 - d, v0 - d], [u1 + d, v0 - d], [u1 + d, v1 + d], [u0 - d, v1 + d]].map(([u, v]) => ({ P: E(u, v, h), a: al }));
          const I = anillo(0, 1), O = anillo(pad, 0), q = so.pos.length / 3;
          for (const x of I.concat(O)) { so.pos.push(...x.P); so.a.push(x.a); }
          so.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; so.idx.push(q + i, q + 4 + i, q + 4 + j, q + i, q + 4 + j, q + j); }
        };
        sombraRect(BU1, BU1 + 0.02, BV0, AV0, 1.4); sombraRect(BU1, BU1 + 0.02, AV1, BV1, 1.4);
        sombraRect(RU0, RU0 + 0.02, AV0, RV0, 0.6); sombraRect(RU0, RU0 + 0.02, RV1, AV1, 0.6);
        sombraRect(CU0 + 0.5, CU1 - 0.2, CV0 + 0.3, CV1 - 0.3, 1.4, 0.008);
        if (p.ambulancia) sombraRect(AMB[0] - 2.8, AMB[0] + 2.8, AMB[1] - 0.95, AMB[1] + 0.95, 0.6);
        for (const rv of RV) for (const [b0, b1] of BU) sombraRect(b0, b1, rv - 0.2, rv + 0.25, 0.3, LEV_S + 0.006);
        const gS = new THREE.BufferGeometry();
        gS.setAttribute("position", new THREE.BufferAttribute(new Float32Array(so.pos), 3));
        gS.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(so.a), 1));
        gS.setIndex(so.idx);
        const mS = new THREE.Mesh(gS, new THREE.ShaderMaterial({ uniforms: { uK: { value: KS * 0.75 } }, transparent: true, depthWrite: false,
          polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
          vertexShader: "attribute float aA; varying float vA; void main(){ vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader: "uniform float uK; varying float vA; void main(){ float a = uK * vA * vA; gl_FragColor = vec4(0.0, 0.0, 0.0, a); }" }));
        mS.frustumCulled = false; mS.renderOrder = 4; scene.add(mS);

        // ================= las mallas fijas
        poner(suelo, { desfase: 2 }, 2);
        poner(rayas, { desfase: 3 }, 2);
        poner(muros, {}, 3);
        poner(techo, {}, 3);
        poner(solido, { desfase: 1 }, 3);
        poner(veg, {}, 3);
        poner(amb, { desfase: 1 }, 3);
        poner(huecos, { desfase: 2 }, 3);
        const matRot = poner(rotulo, { desfase: 3 }, 4); if (matRot) { vivos.push(matRot); if (noche) matRot.uniforms.uBrillo.value = 1.5; }
        const matFoc = poner(focos, { desfase: 3 }, 4); if (matFoc) matFoc.uniforms.uBrillo.value = noche ? 1.7 : 1;

        // ---- las hojas de la puerta corrediza (se abren cuando sale la camilla)
        const accH = malla.nueva();
        caja(accH, T0, -0.03, 0.03, -0.7, 0.7, 0, 2.5, cVidrio.clone().lerp(cBlanco, 0.15));
        caja(accH, T0, -0.04, 0.04, -0.7, -0.64, 0, 2.5, cMetal); caja(accH, T0, -0.04, 0.04, 0.64, 0.7, 0, 2.5, cMetal);
        caja(accH, T0, -0.04, 0.04, -0.7, 0.7, 0, 0.12, cMetal); caja(accH, T0, -0.04, 0.04, -0.7, 0.7, 2.42, 2.5, cMetal);
        const gH = malla.geometria(accH), matH = malla.material(); mats.push(matH); vivos.push(matH);
        const hojas = [-1, 1].map(() => { const m = new THREE.Mesh(gH, matH); m.frustumCulled = false; m.renderOrder = 5; scene.add(m); return m; });

        // ---- la camilla (en sus ejes: a adelante, b a la izquierda): colchón, almohada, marco, patas en X, ruedas, barandas
        const accC = malla.nueva();
        caja(accC, TL, -0.95, 0.95, -0.29, 0.29, 0.78, 0.9, cBlanco.clone().multiplyScalar(0.95), { tope: cBlanco });
        caja(accC, TL, 0.6, 0.9, -0.24, 0.24, 0.9, 0.98, cBlanco.clone().multiplyScalar(1.02));
        caja(accC, TL, -1.0, 1.0, -0.31, 0.31, 0.72, 0.78, cMetal);
        caja(accC, TL, -0.12, 0.2, -0.3, 0.3, 0.9, 0.93, cAcento.clone().lerp(cBlanco, 0.4));   // la sábana doblada
        for (const b of [-0.22, 0.22]) {
          barra(accC, TL(0.72, b, 0.12), TL(-0.6, b, 0.72), 0.022 * M, cMetal);
          barra(accC, TL(-0.72, b, 0.12), TL(0.6, b, 0.72), 0.022 * M, cMetal);
          barra(accC, TL(-0.78, b, 0.12), TL(0.78, b, 0.12), 0.02 * M, cMetal);
          for (const a of [-0.55, 0.55]) barra(accC, TL(a, b * 1.5, 0.78), TL(a, b * 1.5, 1.0), 0.012 * M, cMetal);
          barra(accC, TL(-0.6, b * 1.5, 1.0), TL(0.6, b * 1.5, 1.0), 0.014 * M, cMetal);
        }
        for (const a of [-0.78, 0.78]) for (const b of [-0.22, 0.22]) caja(accC, TL, a - 0.05, a + 0.05, b - 0.025, b + 0.025, 0, 0.12, cLlanta);
        barra(accC, TL(-1.05, -0.3, 0.98), TL(-1.05, 0.3, 0.98), 0.018 * M, cMetal);
        for (const b of [-0.3, 0.3]) barra(accC, TL(-1.0, b, 0.76), TL(-1.05, b, 0.98), 0.016 * M, cMetal);
        const gC = malla.geometria(accC), matC = malla.material(); mats.push(matC); vivos.push(matC);
        const camilla = new THREE.Mesh(gC, matC); camilla.frustumCulled = false; camilla.renderOrder = 5; scene.add(camilla);

        // ---- los puntos de luz (de noche) y los destellos de la barra de la ambulancia
        const uPx = { value: 1 }, uT = { value: 0 };
        const puntos = (lista, aF) => {
          const g = new THREE.BufferGeometry(), pos = new Float32Array(lista.length * 3), fa = new Float32Array(lista.length);
          lista.forEach((b, i) => { pos.set(b, i * 3); fa[i] = aF(i); });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 1));
          return g;
        };
        if (brillos.length) {
          const g = puntos(brillos, (i) => hz(i, 36));
          const mB = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uTam: { value: 2.6 * M }, cA: { value: cLuz.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx, uTam, uT; attribute float aF; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uTam * uPx / max(1e-3, -mv.z), 1.5, 34.0); vA = 0.9 + 0.06 * sin(uT * 3.1 + aF * 40.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.5 * vA * exp(-r * r * 4.5); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          const mb = new THREE.Points(g, mB); mb.frustumCulled = false; mb.renderOrder = 9; scene.add(mb);
        }
        if (noche && destellos.length) {
          const g = puntos(destellos.map((d) => d.P), (i) => (destellos[i].roja ? 0 : 0.5));
          const mD = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uTam: { value: 3.4 * M }, cR: { value: cRojo.clone() }, cA: { value: cAcento.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx, uTam, uT; attribute float aF; varying float vA; varying float vR; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uTam * uPx / max(1e-3, -mv.z), 1.5, 40.0); float f = fract(uT * 0.9 + aF); vA = smoothstep(0.0, 0.08, f) * (1.0 - smoothstep(0.32, 0.5, f)); vR = 1.0 - step(0.25, aF); }",
            fragmentShader: sRGB + "uniform vec3 cR, cA; varying float vA; varying float vR; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.75 * vA * exp(-r * r * 3.5); gl_FragColor = vec4(srgb(mix(cA, cR, vR)) * a, a); }" });
          const md = new THREE.Points(g, mD); md.frustumCulled = false; md.renderOrder = 9; scene.add(md);
        }

        // ================= la gente: las familias que esperan, el personal de blanco, el guardia y quien pasa por la banqueta
        const PG = 1.1;
        // familias: la mayoría sentadas (asientos barajados por la semilla), el resto de pie junto a las bancas; algún niño
        const NE = clamp(p.esperan | 0, 0, 20);
        const orden = asientos.map((a, i) => [hz(i, 37), i]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
        const dePie = [[-1.9, 10.0], [-1.7, 12.2], [-8.1, 12.4], [-1.9, 14.5], [-8.1, 14.6], [-1.8, 16.6], [-5.0, 9.7], [-6.3, 16.9]];
        const fam = [];
        for (let i = 0; i < NE; i++) {
          const sienta = i < Math.ceil(NE * 0.72) && i < asientos.length;
          if (sienta) { const [u, v] = asientos[orden[i]]; fam.push({ u, v, du: 0, dv: -1, pose: { nombre: "sentado", banco: false }, k: 1 }); }
          else {
            const j = (i - Math.ceil(NE * 0.72)) % dePie.length, [u, v] = dePie[j], nino = hz(i, 38) < 0.3;
            const a = (hz(i, 39) - 0.5) * 1.6 - Math.PI / 2;
            fam.push({ u, v, du: Math.cos(a), dv: Math.sin(a), pose: nino ? "de_pie" : hz(i, 40) < 0.6 ? "hablar" : "de_pie", k: nino ? 0.64 : 1 });
          }
        }
        const flFam = NE ? ctx.flota("persona", NE, { tamano: K * PG, orden: 6, semilla: (p.semilla * 13 + np * 7) % 991, pose: (i) => fam[i].pose,
          color: (i, vars) => vars[Math.floor(hz(i, 41) * vars.length) % vars.length] }) : null;
        // personal: [0] empuja la camilla, [1] camina a su lado, el resto espera en el andén; y el guardia (el último)
        const NP = clamp(p.personal | 0, 0, 6);
        const poseP = new Array(NP + 1).fill("de_pie");
        const flPer = ctx.flota("persona", NP + 1, { tamano: K * PG, orden: 6, semilla: (p.semilla * 17 + np * 3 + 2) % 997, pose: (i) => poseP[i],
          color: (i) => (i === NP ? cGuardia.clone() : cBlanco.clone().multiplyScalar(0.96 + 0.06 * hz(i, 42))) });
        // quien pasa por la banqueta (vaivén puro de t)
        const NPAS = 3;
        const flPas = ctx.flota("persona", NPAS, { tamano: K * PG, orden: 6, semilla: (p.semilla * 19 + np * 11 + 5) % 983, pose: "caminar",
          color: (i, vars) => vars[Math.floor(hz(i + 7, 43) * vars.length) % vars.length] });

        return { id: p.id, M, K, W2, D2, E, T0, mats, vivos, uPx, uT, arboles, hojas, camilla, fam, flFam, flPer, poseP, NP, flPas, NPAS,
          cs: p.camilla_s === null || p.camilla_s === undefined ? null : +p.camilla_s, yaw: Math.atan2(uy, ux), hz };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      const s3 = (x) => { const v = clamp(x, 0, 1); return v * v * (3 - 2 * v); };
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo && !(m.uniforms.uBrillo.value > 1.45)) m.uniforms.uBrillo.value = 1 + 0.25 * kb;
        for (const m of s.vivos) if (m.uniforms && m.uniforms.uBrillo && !(m.uniforms.uBrillo.value > 1.45)) m.uniforms.uBrillo.value = 1 + 0.6 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        for (const a of s.arboles) {
          const w = 0.018 * Math.sin(TAU * t / 5.3 + a.f) + 0.008 * Math.sin(TAU * t / 2.1 + a.f * 2);
          a.m.rotation.set(w * a.ax[1], 0, w * a.ax[0]);
        }
        // ---- la camilla: antes de camilla_s espera en el andén; desde ahí la puerta se abre, sale, baja la rampa y para
        const cs = s.cs, sale = cs !== null;
        const UI = -5.1, UF = UL - 2.2, DUR = (UF - UI) / 1.35, tm0 = sale ? cs + 0.45 : 0;
        const q = sale ? s3((t - tm0) / DUR) : 0;
        const uc = sale ? UI + (UF - UI) * q : -2.9;
        const mov = sale && t > tm0 && t < tm0 + DUR;
        const vel = mov ? 1.35 * 1.5 * 4 * q * (1 - q) : 0;
        const abre = sale ? s3((t - cs) / 0.7) * (1 - s3((t - (tm0 + 3.4)) / 0.9)) : 0;
        s.hojas.forEach((m, i) => { const d = i === 0 ? -1 : 1; m.position.set(...s.E(AU1_ + 0.08, VE + d * (0.7 + 1.3 * abre), HP)); });
        const hb = hRampa(uc - 1), hf = hRampa(uc + 1);
        s.camilla.position.set(...s.E(uc, VE, (hb + hf) / 2));
        s.camilla.rotation.set(0, s.yaw, Math.atan2(hf - hb, 2));
        s.camilla.visible = uc > -4.95;
        // ---- el personal
        const ponP = (i, u, v, du, dv, pose, vv, kk = 1) => {
          s.poseP[i] = pose; const [x, y] = s.W2(u, v), [dx, dy] = s.D2(du, dv);
          s.flPer.poner(i, x, y, dx, dy, kk, 0, vv, { lev: hRampa(u) * s.K });
        };
        if (s.NP >= 1) { const u = uc - 1.55; ponP(0, u, VE, 1, 0, mov ? { nombre: "empujar", alto: 0.95 } : "de_pie", vel, u > -4.4 ? 1 : 0); }
        if (s.NP >= 2) {
          const u = uc + 0.15, llego = sale && t >= tm0 + DUR;
          ponP(1, u, VE - 0.85, 1, llego ? 0.25 : 0, mov ? "caminar" : llego ? "gesticular" : "de_pie", vel, u > -4.4 ? 1 : 0);
        }
        for (let i = 2; i < s.NP; i++) {
          const v = 3.3 + (i - 2) * 0.95, u = -2.6 + 0.4 * ((i % 2) - 0.5);
          ponP(i, u, v, 1, -0.4, (i % 2) ? "hablar" : "de_pie", 0);
        }
        ponP(s.NP, -3.35, VE - 1.95, 1, 0.15, "de_pie", 0);
        s.flPer.listo();
        // ---- las familias
        if (s.flFam) {
          s.fam.forEach((f, i) => { const [x, y] = s.W2(f.u, f.v), [dx, dy] = s.D2(f.du, f.dv); s.flFam.poner(i, x, y, dx, dy, f.k, 0, 0, { lev: 0.12 * s.K }); });
          s.flFam.listo();
        }
        // ---- quien pasa por la banqueta: va y viene a lo largo de v, aparece y se va en los extremos
        const LV = 42, VP = 1.15;
        for (let i = 0; i < s.NPAS; i++) {
          const dir = i % 2 ? -1 : 1, d = ((t * VP + s.hz(i, 44) * LV) % LV + LV) % LV;
          const v = dir > 0 ? -21 + d : 21 - d, kk = s3(d / 1.2) * s3((LV - d) / 1.2);
          const [x, y] = s.W2(12.9 + 0.7 * (i % 2) + 0.3 * s.hz(i, 45), v), [dx, dy] = s.D2(0, dir);
          s.flPas.poner(i, x, y, dx, dy, kk, 0, VP, { lev: 0.15 * s.K });
        }
        s.flPas.listo();
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
