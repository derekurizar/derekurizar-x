// Pieza «suelocorte» (ficha: suelocorte.json; reglas: scripts/maqueta_tipos/suelocorte.py): un bloque-diagrama GENÉRICO
// de un terreno urbano cortado de frente (esquema, no a escala, sin lugar real). Centrado en `lugar` y orientado por
// `rumbo` (u: de la roca al blando; v: a su izquierda; la CARA del corte es v = −WV). METROS × `tamano`; z = altura sobre
// el piso del terreno (0); el bloque baja D y se apoya en el suelo del mundo.
// - EL CORTE: a la izquierda ROCA firme con juntas y grietas bajo un suelo delgado; a la derecha SUELO BLANDO en capas
//   finas sobre la roca, que baja en rampa (`espesor_blando`).
// - ARRIBA: dos EDIFICIOS GEMELOS (`pisos`), uno sobre la roca y otro sobre el blando, al ras del corte para que su
//   CIMIENTO (`cimiento`: zapatas, placa o pilotes) se vea en la cara; patio, banqueta, la calle de atrás, faroles, árboles.
// - LA PERFORADORA (genérica, sin marca): camión chico con torre de celosía, martillo que sube con el cable y cae sobre el
//   yunque (ciclo puro de t), varillas, conos, la mesa con la caja de muestras; el sondeo en la cara con las muestras.
//   `obra` la agranda (con su mesa y sus técnicos con casco) alrededor de la torre para que se lea con la cámara lejos.
//   EL CICLO DEL SONDEO (PER_C s, puro de t): cuatro golpes del martillo bajan la varilla por el sondeo de la cara; la
//   varilla sube con la muestra (acento), el técnico la toma, la lleva a la caja de la mesa y vuelve a la torre.
// - LA SACUDIDA (`sacude_desde` o la fase «sacudir»): la misma para los dos; la roca y su gemelo vibran poco y rápido, el
//   blando y su gemelo se mecen más amplio y lento (exagerado, sin cifras). Cada vértice se mueve desde su posición base
//   (seek puro): nada se acumula entre cuadros.
// Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin); sin texto ni números. La misma cuenta vive en suelocorte.py.
(function (MAQ) {
  const L = 60, WV = 30, D = 40, TAU = 2 * Math.PI;
  const UB = 32, HB = 7, VB0 = -WV + 1, VB1 = -WV + 15, PISO = 3.2;
  const U_PERF = 3.6, V_PERF = -WV + 2.2;
  const VS0 = 12, VS1 = 20;                             // la calle de atrás (v)
  const PER_G = 1.9, N_G = 4, PER_C = 18.6;               // golpe del martillo, golpes por muestra, el ciclo entero (s)
  // la sacudida (metros de maqueta, ilustrativos y exagerados; sin cifra en pantalla)
  const A_R = 0.14, F_R = 2.4, A_S = 1.0, F_S = 0.85, AB_R = 0.06, AB_S = 2.3;
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const fase = (s) => ((s * 0.6180339887) % 1) * TAU;
  const techoRoca = (u, esp, ph) => { const w = liso(-18, 14, u); return -1.5 - (esp * D - 1.5) * w + 1.2 * Math.sin(u / 9 + ph) * w; };
  const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

  MAQ.PIEZAS.suelocorte = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      // ---- los tonos (todos del estilo)
      const cHumus = C("tierra_media").lerp(tonos.asfalto, 0.4).multiplyScalar(0.72);
      const cRoca = tonos.muro.clone().lerp(tonos.asfalto, 0.6).lerp(tonos.agua, 0.12).multiplyScalar(0.7), cRoca2 = cRoca.clone().lerp(tonos.linea, 0.12).multiplyScalar(0.86);
      const cJunta = tonos.asfalto.clone().lerp(tonos.linea, 0.3).multiplyScalar(0.55);
      const cBl1 = C("tierra_alta").lerp(tonos.arena, 0.55).multiplyScalar(1.08), cBl2 = C("tierra_media").lerp(tonos.arena, 0.45);
      const cBl3 = C("tierra_alta").lerp(tonos.arena, 0.3).lerp(tonos.agua, 0.1).multiplyScalar(0.95);
      const cContacto = C("tierra_media").lerp(tonos.asfalto, 0.5).multiplyScalar(0.6);
      const cGrama = tonos.verde.clone().lerp(tonos.campo2, 0.35).multiplyScalar(oscuro ? 1.0 : 0.85);
      const cTierra = C("tierra_alta").lerp(tonos.pavimento, 0.3).multiplyScalar(0.85);
      const cBanq = tonos.pavimento.clone().lerp(tonos.muro, 0.3), cBord = tonos.pavimento.clone().multiplyScalar(0.8);
      const cCalle = tonos.calle.clone().multiplyScalar(oscuro ? 1.0 : 0.85), cRaya = tonos.linea.clone().lerp(tonos.muro, 0.5);
      const cMuro = tonos.muro.clone().lerp(tonos.pavimento, 0.2), cLosa = tonos.pavimento.clone().lerp(tonos.muro, 0.6).multiplyScalar(0.92);
      const cCol = tonos.muro.clone().multiplyScalar(0.93), cZoc = tonos.muro.clone().lerp(tonos.asfalto, 0.45);
      const cAzotea = tonos.pavimento.clone().lerp(tonos.muro, 0.5).multiplyScalar(0.86);
      const cVidrio = tonos.agua.clone().lerp(tonos.linea, 0.45).multiplyScalar(oscuro ? 0.6 : 0.55);
      const cLuz = C("luces", "acento");
      const cConc = tonos.pavimento.clone().lerp(tonos.muro, 0.35).multiplyScalar(0.95), cConcO = cConc.clone().multiplyScalar(0.8);
      const cMetal = tonos.linea.clone().lerp(tonos.pavimento, 0.35), cMetalO = cMetal.clone().multiplyScalar(0.7);
      const cTanque = tonos.muro.clone().lerp(tonos.linea, 0.3).lerp(C("costa"), 0.12);
      const cCabina = tonos.secundario.clone().lerp(tonos.muro, 0.35), cCabinaO = cCabina.clone().multiplyScalar(0.75);
      const cLlanta = tonos.asfalto.clone().multiplyScalar(0.45), cRin = tonos.pavimento.clone().multiplyScalar(0.9);
      const cTorre = tonos.medio.clone().lerp(tonos.muro, 0.3), cMartillo = tonos.asfalto.clone().lerp(tonos.linea, 0.4).multiplyScalar(0.7);
      const cCono = tonos.medio.clone(), cBlanco = tonos.muro.clone().multiplyScalar(1.05);
      const cMesa = tonos.techo.clone().lerp(tonos.muro, 0.4), cCaja = C("tierra_media").lerp(tonos.techo, 0.5).multiplyScalar(0.8);
      const cHueco = tonos.asfalto.clone().multiplyScalar(0.45), cVarilla = tonos.linea.clone().lerp(tonos.muro, 0.55);
      const cAcento = C("acento");
      const cMarq = tonos.secundario.clone().lerp(tonos.pavimento, 0.5);
      const cCasco = tonos.medio.clone().lerp(tonos.muro, 0.15).multiplyScalar(1.1);

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K, ph = fase(p.semilla);
        const SO = clamp(p.obra === undefined || p.obra === null ? 1.8 : +p.obra, 1, 2.5);
        const ESP = clamp(p.espesor_blando, 0.2, 0.8), PISOS = clamp(p.pisos | 0, 3, 12), H = PISOS * PISO + 1;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const y0 = ctx.suelo(p.x, p.y);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, z) => { const [x, y] = W2(u, v); return [x, y0 + (D + z) * M, -y]; };
        // la obra agrandada `SO` alrededor de la torre (la torre y el sondeo no se corren)
        const Eo = (u, v, z) => E(U_PERF + (u - U_PERF) * SO, V_PERF + (v - V_PERF) * SO, z * SO);
        const lo = (u, v) => [U_PERF + (u - U_PERF) * SO, V_PERF + (v - V_PERF) * SO];
        let EP = E, ESC = 1;                                   // con qué se arman las primitivas (E o Eo)
        const wd = (du, dv, dz) => [du * ux - dv * uy, dz, -(du * uy + dv * ux)];
        const zr = (u) => techoRoca(u, ESP, ph);
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const q = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (q(ix, iy) * (1 - sx) + q(ix + 1, iy) * sx) * (1 - sy) + (q(ix, iy + 1) * (1 - sx) + q(ix + 1, iy + 1) * sx) * sy;
        };
        const nueva = () => malla.nueva();
        const top = nueva(), marcas = nueva(), solido = nueva(), equipo = nueva(), focos = nueva(), cimi = nueva(), perf = nueva(), mazo = nueva();
        const mats = [];
        // ---- primitivas (luz horneada)
        const cara = (acc, P, col, ref) => {
          const [A, B, , Dd] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [Dd[0] - A[0], Dd[1] - A[1], Dd[2] - A[2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
          if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
          for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
          acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        };
        const caja = (acc, u0, u1, v0, v1, z0, z1, col, op = {}) => {
          const P = EP;
          if (!op.sinTope) cara(acc, [P(u0, v0, z1), P(u1, v0, z1), P(u1, v1, z1), P(u0, v1, z1)], op.tope || col, [0, 1, 0]);
          cara(acc, [P(u0, v0, z0), P(u1, v0, z0), P(u1, v0, z1), P(u0, v0, z1)], op.frente || col, wd(0, -1, 0));
          cara(acc, [P(u1, v1, z0), P(u0, v1, z0), P(u0, v1, z1), P(u1, v1, z1)], col, wd(0, 1, 0));
          cara(acc, [P(u0, v1, z0), P(u0, v0, z0), P(u0, v0, z1), P(u0, v1, z1)], col, wd(-1, 0, 0));
          cara(acc, [P(u1, v0, z0), P(u1, v1, z0), P(u1, v1, z1), P(u1, v0, z1)], col, wd(1, 0, 0));
        };
        const cil = (acc, u, v, z0, z1, R, n, col, tapa, R1) => {
          const Rb = R1 === undefined ? R : R1;
          for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n, am = (a0 + a1) / 2;
            cara(acc, [EP(u + R * Math.cos(a0), v + R * Math.sin(a0), z0), EP(u + R * Math.cos(a1), v + R * Math.sin(a1), z0),
              EP(u + Rb * Math.cos(a1), v + Rb * Math.sin(a1), z1), EP(u + Rb * Math.cos(a0), v + Rb * Math.sin(a0), z1)], col, wd(Math.cos(am), Math.sin(am), 0)); }
          if (tapa) { const Cc = EP(u, v, z1);
            for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n;
              cara(acc, [Cc, EP(u + Rb * Math.cos(a0), v + Rb * Math.sin(a0), z1), EP(u + Rb * Math.cos(a1), v + Rb * Math.sin(a1), z1), Cc], tapa, [0, 1, 0]); } }
        };
        // un tubo entre dos puntos locales [u, v, z] con n lados y tapas opcionales
        const barra = (acc, a, b, R, col, n = 6, tapa = null) => {
          const A = EP(...a), B = EP(...b), d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, ax = d.map((x) => x / l);
          let p1 = Math.abs(ax[1]) < 0.9 ? [ax[2], 0, -ax[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
          const p2 = [ax[1] * p1[2] - ax[2] * p1[1], ax[2] * p1[0] - ax[0] * p1[2], ax[0] * p1[1] - ax[1] * p1[0]], rr = R * M * ESC;
          const o = (t) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
          for (let i = 0; i < n; i++) { const t0 = TAU * i / n, t1 = TAU * (i + 1) / n; cara(acc, [S(A, o(t0)), S(A, o(t1)), S(B, o(t1)), S(B, o(t0))], col, o((t0 + t1) / 2)); }
          if (tapa) for (const [P, s] of [[A, -1], [B, 1]]) for (let i = 0; i < n; i++) { const t0 = TAU * i / n, t1 = TAU * (i + 1) / n;
            cara(acc, [P, S(P, o(t0)), S(P, o(t1)), P], tapa, ax.map((x) => x * s)); }
        };
        // un cuadro plano sobre la cara del corte (v = −WV − e): bandas, juntas, el sondeo
        const enCara = (acc, u0, u1, z0, z1, col, e = 0.05) => cara(acc, [E(u0, -WV - e, z0), E(u1, -WV - e, z0), E(u1, -WV - e, z1), E(u0, -WV - e, z1)], col, wd(0, -1, 0));

        // ================= las caras del bloque (rejillas teñidas por capa)
        const colCapa = (u, v, z) => {
          const tr = zr(u + 0.25 * (v + WV)), dTop = -z;
          if (dTop < 1.3 + 0.3 * ruido(u, v, 6, 3)) return cHumus.clone().multiplyScalar(0.9 + 0.15 * ruido(u + v, z, 2, 4));
          if (z > tr + 0.35) {
            // el blando: capas finas que siguen la forma de la cuenca, con grano
            const b = (z - tr) * 1.6 + 0.8 * Math.sin(u / 23 + ph) + 0.4 * ruido(u, z, 18, 5);
            const s = ((Math.floor(b) % 3) + 3) % 3, c = (s === 0 ? cBl1 : s === 1 ? cBl2 : cBl3).clone();
            return c.multiplyScalar(0.9 + 0.1 * hz(Math.round(u * 2 + v * 3) * 977 + Math.round(z * 3), 6) + 0.06 * Math.sin(b * TAU));
          }
          if (z > tr - 0.35) return cContacto.clone();
          // la roca: bloques con juntas y grietas
          const j1 = Math.abs(((u * 0.6 + z * 0.8 + 3 * ruido(u, z, 20, 7)) / 6.5) % 1), j2 = Math.abs(((u * -0.7 + z * 0.5 + 2 * ruido(u, z, 14, 8)) / 9) % 1);
          if (j1 < 0.035 || j2 < 0.025) return cJunta.clone();
          return cRoca.clone().lerp(cRoca2, 0.6 * ruido(u, z, 12, 9)).multiplyScalar(0.88 + 0.14 * ruido(u, z, 3, 10));
        };
        const ROWS = 96;
        const hacerCara = (pts, nW) => {
          const acc = nueva(), l0 = sombra(nW[0], nW[1], nW[2]), Cn = pts.length, q0 = 0;
          pts.forEach(([u, v]) => { for (let k = 0; k < ROWS; k++) { const z = -D * k / (ROWS - 1), P = E(u, v, z), c = colCapa(u, v, z);
            acc.pos.push(...P); acc.col.push(c.r * l0, c.g * l0, c.b * l0); } });
          for (let j = 0; j + 1 < Cn; j++) for (let k = 0; k + 1 < ROWS; k++) { const a = q0 + j * ROWS + k, b = a + 1, c = a + ROWS, d = c + 1; acc.idx.push(a, c, b, b, c, d); }
          return acc;
        };
        const alo = (v) => { const a = []; for (let i = 0; i <= 240; i++) a.push([-L + 2 * L * i / 240, v]); return a; };
        const ancho = (u) => { const a = []; for (let j = 0; j <= 60; j++) a.push([u, -WV + 2 * WV * j / 60]); return a; };
        const CARAS = [hacerCara(alo(-WV), wd(0, -1, 0)), hacerCara(alo(WV), wd(0, 1, 0)), hacerCara(ancho(-L), wd(-1, 0, 0)), hacerCara(ancho(L), wd(1, 0, 0))];
        // el contacto roca-blando marcado como una línea fina en la cara del frente
        for (let i = 0; i < 160; i++) { const u0 = -L + 2 * L * i / 160, u1 = -L + 2 * L * (i + 1) / 160, z0 = zr(u0), z1 = zr(u1);
          if (z0 > -1.6 && z1 > -1.6) continue;
          cara(marcas, [E(u0, -WV - 0.06, z0 - 0.18), E(u1, -WV - 0.06, z1 - 0.18), E(u1, -WV - 0.06, z1 + 0.18), E(u0, -WV - 0.06, z0 + 0.18)], cContacto, wd(0, -1, 0)); }
        // el piso del bloque
        caja(solido, -L, L, -WV, WV, -D - 0.3, -D, cRoca2.clone().multiplyScalar(0.6), { sinTope: true });

        // ================= la tapa: patio de grama y tierra, banqueta y calle
        { const nu = 120, nv = 60, q0 = top.pos.length / 3, l = sombra(0, 1, 0);
          for (let j = 0; j <= nv; j++) { const v = -WV + 2 * WV * j / nv;
            for (let i = 0; i <= nu; i++) { const u = -L + 2 * L * i / nu, n1 = ruido(u, v, 14, 21), n2 = ruido(u, v, 3, 22);
              const tierra = liso(0.5, 0.75, n1) * (1 - liso(VB1 - 2, VB1 + 4, v) * 0.3);
              const c = cGrama.clone().multiplyScalar(0.88 + 0.16 * n2).lerp(cTierra, Math.min(1, tierra + (Math.abs(u - U_PERF + 2 * SO) < 10.5 * SO && v < -WV + 9 * SO ? 0.7 : 0)));
              const P = E(u, v, 0); top.pos.push(...P); top.col.push(c.r * l, c.g * l, c.b * l); } }
          for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = q0 + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; top.idx.push(a, c, b, b, c, d); } }
        caja(marcas, -L, L, VS0 - 2.2, VS0, 0, 0.18, cBanq, {}); caja(marcas, -L, L, VS1, VS1 + 2.2, 0, 0.18, cBanq, {});
        caja(marcas, -L, L, VS0 - 0.25, VS0, 0.18, 0.3, cBord, {}); caja(marcas, -L, L, VS1, VS1 + 0.25, 0.18, 0.3, cBord, {});
        caja(marcas, -L, L, VS0, VS1, 0, 0.06, cCalle, {});
        for (let u = -L + 2; u < L - 4; u += 7) caja(marcas, u, u + 3.5, (VS0 + VS1) / 2 - 0.12, (VS0 + VS1) / 2 + 0.12, 0.06, 0.09, cRaya, {});
        // los caminitos de cada gemelo a la banqueta
        for (const s of [-1, 1]) caja(marcas, s * UB - 1.6, s * UB + 1.6, VB1, VS0 - 2.2, 0, 0.12, cBanq, {});
        // faroles en la banqueta
        const lamparas = [];
        for (let u = -L + 10; u < L - 4; u += 24) { const v = VS0 - 1.6;
          cil(equipo, u, v, 0.18, 0.6, 0.22, 10, cConcO, cConcO);
          barra(equipo, [u, v, 0.6], [u, v, 7.2], 0.08, cMetal, 8);
          barra(equipo, [u, v, 7.2], [u, v + 1.4, 7.6], 0.06, cMetal, 6);
          caja(noche ? focos : equipo, u - 0.25, u + 0.25, v + 1.2, v + 1.8, 7.35, 7.6, noche ? cLuz : cMetalO, {});
          lamparas.push([u, v + 1.5, 7.2, 7]); }

        // ================= los gemelos
        const U_PIL = [-6, -2, 2, 6];                         // columnas a lo largo de u (relativas al centro)
        const gemelo = (uc, k) => {
          const u0 = uc - HB, u1 = uc + HB, v0 = VB0, v1 = VB1;
          caja(solido, u0 - 0.3, u1 + 0.3, v0 - 0.3, v1 + 0.3, 0, 1.0, cZoc, {});
          caja(solido, u0, u1, v0, v1, 1.0, H, cMuro, { tope: cAzotea });
          // losas que asoman, columnas en las cuatro caras y ventanas por vano
          for (let f = 1; f <= PISOS; f++) { const z = 1 + f * PISO; caja(solido, u0 - 0.25, u1 + 0.25, v0 - 0.25, v1 + 0.25, z - 0.35, z, cLosa, {}); }
          const vs = [-6, -2, 2, 6];
          for (const du of U_PIL) { caja(solido, uc + du - 0.4, uc + du + 0.4, v0 - 0.35, v0 + 0.3, 1, H, cCol, {}); caja(solido, uc + du - 0.4, uc + du + 0.4, v1 - 0.3, v1 + 0.35, 1, H, cCol, {}); }
          for (const dv of vs) { const vv = (v0 + v1) / 2 + dv; caja(solido, u0 - 0.35, u0 + 0.3, vv - 0.4, vv + 0.4, 1, H, cCol, {}); caja(solido, u1 - 0.3, u1 + 0.35, vv - 0.4, vv + 0.4, 1, H, cCol, {}); }
          for (let f = 0; f < PISOS; f++) {
            const z0 = 1 + f * PISO + 0.9, z1 = z0 + 1.6;
            const bah = [[-HB + 0.5, -6.4], [-5.6, -2.4], [-1.6, 1.6], [2.4, 5.6], [6.4, HB - 0.5]];
            bah.forEach(([a, b], j) => {
              for (const cs of [0, 1, 2, 3]) {
                const on = noche && hz(k * 97 + f * 13 + j * 5 + cs, 31) < 0.6, acc = on ? focos : equipo;
                const col = on ? cLuz.clone().multiplyScalar(0.8 + 0.3 * hz(k + f * 7 + j, 32)) : cVidrio.clone().multiplyScalar(0.92 + 0.12 * hz(f * 5 + j + cs, 33));
                const e = 0.08;
                if (cs === 0) cara(acc, [E(uc + a, v0 - e, z0), E(uc + b, v0 - e, z0), E(uc + b, v0 - e, z1), E(uc + a, v0 - e, z1)], col, wd(0, -1, 0));
                if (cs === 1) cara(acc, [E(uc + b, v1 + e, z0), E(uc + a, v1 + e, z0), E(uc + a, v1 + e, z1), E(uc + b, v1 + e, z1)], col, wd(0, 1, 0));
                const vc = (v0 + v1) / 2;
                if (cs === 2) cara(acc, [E(u0 - e, vc + b, z0), E(u0 - e, vc + a, z0), E(u0 - e, vc + a, z1), E(u0 - e, vc + b, z1)], col, wd(-1, 0, 0));
                if (cs === 3) cara(acc, [E(u1 + e, vc + a, z0), E(u1 + e, vc + b, z0), E(u1 + e, vc + b, z1), E(u1 + e, vc + a, z1)], col, wd(1, 0, 0));
              }
            });
          }
          // el pretil, el cuarto de máquinas y el tinaco
          caja(solido, u0, u1, v0, v0 + 0.3, H, H + 1.1, cMuro, {}); caja(solido, u0, u1, v1 - 0.3, v1, H, H + 1.1, cMuro, {});
          caja(solido, u0, u0 + 0.3, v0, v1, H, H + 1.1, cMuro, {}); caja(solido, u1 - 0.3, u1, v0, v1, H, H + 1.1, cMuro, {});
          caja(solido, uc - 2.6, uc + 1.4, v0 + 6, v0 + 10, H, H + 2.8, cConc, { tope: cAzotea });
          for (const [a, b] of [[-0.9, -0.9], [0.9, -0.9], [0.9, 0.9], [-0.9, 0.9]]) barra(equipo, [uc + 4 + a, v0 + 4 + b, H], [uc + 4 + a, v0 + 4 + b, H + 1.6], 0.07, cMetal, 6);
          cil(solido, uc + 4, v0 + 4, H + 1.6, H + 3.4, 1.1, 14, cTanque, cTanque.clone().multiplyScalar(0.9));
          // la entrada en la cara de atrás (a la calle): puerta de vidrio y marquesina
          cara(noche ? focos : equipo, [E(uc + 1.6, v1 + 0.1, 1.0), E(uc - 1.6, v1 + 0.1, 1.0), E(uc - 1.6, v1 + 0.1, 3.4), E(uc + 1.6, v1 + 0.1, 3.4)], noche ? cLuz : cVidrio.clone().multiplyScalar(0.8), wd(0, 1, 0));
          caja(solido, uc - 2.6, uc + 2.6, v1, v1 + 2.2, 3.7, 4.0, cMarq, {});
          if (noche) lamparas.push([uc, v1 + 1.6, 3.6, 4]);
          // el cimiento: en el corte (un poco afuera de la cara) y bajo el edificio
          const vf0 = -WV - 0.12, vf1 = v1 - 1;
          if (p.cimiento === "placa") {
            caja(cimi, u0 - 0.6, u1 + 0.6, vf0, vf1, -1.9, 0, cConc, { frente: cConc });
            enCara(cimi, u0 - 0.6, u1 + 0.6, -1.95, -1.85, cConcO, 0.14);
          } else if (p.cimiento === "pilotes") {
            caja(cimi, u0 - 0.4, u1 + 0.4, vf0, vf1, -1.6, 0, cConc, { frente: cConc });
            const zp = zr(uc) - 2.2;
            for (const du of U_PIL) { caja(cimi, uc + du - 0.45, uc + du + 0.45, vf0, vf0 + 0.9, zp, -1.6, cConcO, { frente: cConc });
              caja(cimi, uc + du - 0.45, uc + du + 0.45, vf1 - 0.9, vf1, zp, -1.6, cConcO, {}); }
          } else {
            caja(cimi, u0 - 0.2, u1 + 0.2, vf0, vf1, -0.5, 0, cConc, { frente: cConc });                      // losa de piso
            caja(cimi, u0, u1, vf0, vf0 + 0.6, -1.5, -0.5, cConcO, { frente: cConc });                           // viga de amarre
            for (const du of U_PIL) { caja(cimi, uc + du - 0.35, uc + du + 0.35, vf0, vf0 + 0.7, -2.8, -0.5, cConc, { frente: cConc });
              caja(cimi, uc + du - 1.3, uc + du + 1.3, vf0, vf0 + 2.6, -3.6, -2.8, cConc, { frente: cConc, tope: cConcO });
              // las varillas que asoman del pedestal hacia la columna (marca fina en la cara)
              for (const d of [-0.2, 0.2]) enCara(cimi, uc + du + d - 0.04, uc + du + d + 0.04, -3.4, -0.6, cVarilla, 0.14); }
          }
        };
        gemelo(-UB, 1); gemelo(UB, 1);

        // ================= la perforadora: camión chico, torre, martillo, varillas, conos, la mesa de muestras
        const PERF = !!p.perforadora;
        let rig = null, zLow = 0, zSondeo = 0;
        EP = Eo; ESC = SO;
        if (PERF) {
          const vc = V_PERF, ub = U_PERF + 0.9;                 // la cola del camión
          // las llantas (cilindros acostados) con su rin
          for (const du of [1.6, 6.6]) for (const s of [-1, 1]) {
            const vv = vc + s * 1.05; barra(perf, [ub + du, vv - 0.15 * s, 0.48], [ub + du, vv + 0.18 * s, 0.48], 0.48, cLlanta, 14, cLlanta);
            barra(perf, [ub + du, vv + 0.18 * s, 0.48], [ub + du, vv + 0.2 * s, 0.48], 0.26, cRin, 10, cRin); }
          caja(perf, ub - 0.2, ub + 7.8, vc - 0.6, vc + 0.6, 0.55, 0.95, cMetalO, {});                  // chasis
          caja(perf, ub, ub + 5.2, vc - 1.15, vc + 1.15, 0.95, 1.2, cMetal, { tope: cMetal.clone().multiplyScalar(0.9) });  // plataforma
          for (const s of [-1, 1]) caja(perf, ub, ub + 5.2, vc + s * 1.15 - 0.06, vc + s * 1.15 + 0.06, 1.2, 1.5, cMetalO, {});
          // la cabina con parabrisas y ventanas
          caja(perf, ub + 5.5, ub + 7.9, vc - 1.1, vc + 1.1, 0.95, 2.1, cCabina, {});
          caja(perf, ub + 5.5, ub + 7.1, vc - 1.05, vc + 1.05, 2.1, 2.85, cCabina, { tope: cCabinaO });
          cara(perf, [E(ub + 7.15, vc - 0.95, 2.15), E(ub + 7.15, vc + 0.95, 2.15), E(ub + 7.05, vc + 0.9, 2.8), E(ub + 7.05, vc - 0.9, 2.8)], cVidrio, wd(1, 0, 0.3));
          for (const s of [-1, 1]) cara(perf, [E(ub + 5.8, vc + s * 1.07, 2.15), E(ub + 6.9, vc + s * 1.07, 2.15), E(ub + 6.9, vc + s * 1.07, 2.75), E(ub + 5.8, vc + s * 1.07, 2.75)], cVidrio, wd(0, s, 0));
          caja(perf, ub + 7.9, ub + 8.05, vc - 0.9, vc + 0.9, 0.7, 1.3, cMetalO, {});                    // defensa
          for (const s of [-1, 1]) caja(noche ? focos : perf, ub + 7.92, ub + 8.0, vc + s * 0.7 - 0.18, vc + s * 0.7 + 0.18, 1.45, 1.75, noche ? cLuz : cBlanco, {});
          // el motor del malacate y el tambor sobre la plataforma
          caja(perf, ub + 2.6, ub + 4.6, vc - 0.9, vc + 0.5, 1.2, 2.3, cTorre.clone().multiplyScalar(0.8), {});
          barra(perf, [ub + 1.6, vc - 0.7, 1.75], [ub + 1.6, vc + 0.7, 1.75], 0.38, cMetalO, 14, cMetal);
          // las varillas de perforación en un atado y los tubos de muestreo
          for (let i = 0; i < 7; i++) { const vv = vc + 0.25 + 0.16 * (i % 4), zz = 1.32 + 0.14 * Math.floor(i / 4);
            barra(perf, [ub + 0.2, vv, zz], [ub + 2.6, vv, zz], 0.06, cVarilla, 6); }
          // la torre de celosía en la cola, sobre el pozo
          const uT = U_PERF, TT = 7.6, rails = [[uT - 0.35, vc - 0.35], [uT + 0.35, vc - 0.35], [uT + 0.35, vc + 0.35], [uT - 0.35, vc + 0.35]];
          caja(perf, uT - 0.9, ub + 0.1, vc - 0.9, vc + 0.9, 0.95, 1.2, cMetal, {});                     // la mesa de la torre
          for (const [a, b] of rails) barra(perf, [a, b, 1.2], [a, b, TT], 0.07, cTorre, 6);
          for (let z = 1.8; z < TT; z += 0.9) for (let i = 0; i < 4; i++) { const A = rails[i], B = rails[(i + 1) % 4];
            barra(perf, [A[0], A[1], z], [B[0], B[1], z + 0.45], 0.035, cTorre, 4); }
          caja(perf, uT - 0.5, uT + 0.5, vc - 0.5, vc + 0.5, TT, TT + 0.3, cTorre, {});
          barra(perf, [uT, vc - 0.3, TT + 0.55], [uT, vc + 0.3, TT + 0.55], 0.32, cMetal, 12, cMetalO);  // la polea
          // los pies hidráulicos
          for (const s of [-1, 1]) { barra(perf, [uT + 0.2, vc + s * 1.2, 1.0], [uT + 0.2, vc + s * 1.25, 0.05], 0.09, cMetalO, 6); caja(perf, uT - 0.15, uT + 0.55, vc + s * 1.25 - 0.3, vc + s * 1.25 + 0.3, 0.02, 0.1, cMetalO, {}); }
          // la varilla, el yunque y la guía (fijos); el martillo va en su malla (sube y cae)
          barra(perf, [uT, vc, -0.2], [uT, vc, 1.95], 0.05, cVarilla, 8);
          cil(perf, uT, vc, 1.9, 2.15, 0.16, 12, cMetalO, cMetalO);
          barra(perf, [uT, vc, 2.15], [uT, vc, 3.9], 0.035, cVarilla, 6);
          zLow = 2.2;
          cil(mazo, uT, vc, zLow, zLow + 0.62, 0.22, 14, cMartillo, cMartillo.clone().multiplyScalar(0.85));
          cil(mazo, uT, vc, zLow + 0.62, zLow + 0.72, 0.1, 10, cMetal, cMetal);
          // la lámpara de trabajo en la torre
          caja(noche ? focos : perf, uT + 0.4, uT + 0.7, vc - 0.2, vc + 0.2, TT - 1.2, TT - 0.9, noche ? cLuz : cMetalO, {});
          if (noche) lamparas.push([...lo(uT + 0.9, vc), (TT - 1.0) * SO, 5 * SO]);
          // los conos alrededor
          for (const [a, b] of [[-3.5, -1.2], [-3.5, 4.2], [1.2, 5.6], [10.2, 4.0]]) { const uu = U_PERF + a, vv = vc + b;
            caja(perf, uu - 0.22, uu + 0.22, vv - 0.22, vv + 0.22, 0, 0.05, cCono, {});
            cil(perf, uu, vv, 0.05, 0.45, 0.17, 10, cCono, null, 0.09); cil(perf, uu, vv, 0.45, 0.6, 0.09, 10, cBlanco, null, 0.05); cil(perf, uu, vv, 0.6, 0.72, 0.05, 10, cCono, cCono, 0.02); }
          rig = { uT, vc };
        }
        // la mesa plegable con la caja de muestras y la tarima con tubos (con o sin perforadora)
        { const um = U_PERF - 7.5, vm = -WV + 6.2;
          caja(perf, um - 1.0, um + 1.0, vm - 0.45, vm + 0.45, 0.82, 0.88, cMesa, {});
          for (const [a, b] of [[-0.9, -0.38], [0.9, -0.38], [0.9, 0.38], [-0.9, 0.38]]) barra(perf, [um + a, vm + b, 0], [um + a * 0.95, vm + b * 0.9, 0.82], 0.025, cMetal, 4);
          caja(perf, um - 0.85, um + 0.85, vm - 0.32, vm + 0.32, 0.88, 0.98, cCaja, {});
          const tonosM = [cHumus, cBl1, cBl2, cBl3];
          for (let i = 0; i < 4; i++) { const vv = vm - 0.24 + 0.16 * i; barra(perf, [um - 0.75, vv, 0.99], [um + 0.75, vv, 0.99], 0.055, tonosM[i], 8, tonosM[i]); }
          const ut = um + 2.6, vt = vm + 1.7;
          caja(perf, ut - 0.6, ut + 0.6, vt - 0.5, vt + 0.5, 0, 0.14, cMesa.clone().multiplyScalar(0.8), {});
          for (let i = 0; i < 5; i++) { const vv = vt - 0.36 + 0.18 * i; barra(perf, [ut - 0.55, vv, 0.22], [ut + 0.55, vv, 0.22], 0.07, cVarilla, 10, cMetalO); } }
        // la muestra que sube (media caña de suelo en su tubo, en acento): armada en la torre, la mueve `en`
        const muestra = nueva();
        if (PERF) { barra(muestra, [U_PERF - 0.42, V_PERF, 0], [U_PERF + 0.42, V_PERF, 0], 0.11, cAcento, 12, cAcento.clone().multiplyScalar(0.8));
          barra(muestra, [U_PERF - 0.46, V_PERF, 0], [U_PERF - 0.4, V_PERF, 0], 0.125, cMetal, 12, cMetal); barra(muestra, [U_PERF + 0.4, V_PERF, 0], [U_PERF + 0.46, V_PERF, 0], 0.125, cMetal, 12, cMetal); }
        EP = E; ESC = 1;
        // el sondeo en la cara del corte (sin agrandar: el mismo de amplificar): pozo oscuro y las muestras marcadas; la
        // varilla que baja va en su malla (`son`)
        const son = nueva();
        if (PERF) {
          const uT = U_PERF, wS = 0.2 * SO;
          zSondeo = Math.max(-D + 4, zr(U_PERF) - 7);
          enCara(perf, uT - 0.45 * SO, uT + 0.45 * SO, zSondeo, 0, cHueco, 0.08);
          for (let z = -2.5, i = 0; z > zSondeo + 1; z -= 3.2, i++) enCara(perf, uT - 0.6 * SO, uT + 0.6 * SO, z - 0.7, z, cAcento, 0.11);
          enCara(son, uT - wS, uT + wS, -1, 0, cVarilla, 0.12);
          enCara(son, uT - wS * 1.6, uT + wS * 1.6, -1.6, -1, cMetal, 0.13);   // el muestreador en la punta
        }

        // ================= las mallas fijas
        const MOVIBLES = [];                                  // las que se mecen con la sacudida (vértice a vértice)
        const poner = (acc, op, orden, mueve) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); const m = malla.poner(acc, mat, orden); if (mueve) MOVIBLES.push(m); return { m, mat }; };
        for (const F of CARAS) poner(F, {}, 3, true);
        poner(top, { desfase: 0, textura: 0.25 }, 2, true);
        poner(marcas, { desfase: 2 }, 3, true);
        poner(solido, { desfase: 1 }, 3, true);
        poner(cimi, { desfase: 3 }, 4, true);
        poner(equipo, { desfase: 2 }, 4, true);
        const pf = poner(focos, { desfase: 3 }, 4, true); if (pf) pf.mat.uniforms.uBrillo.value = 1.7;
        const pr = poner(perf, { desfase: 2 }, 4, false);
        const pm = poner(mazo, {}, 4, false);
        const pmu = poner(muestra, { desfase: 3 }, 5, false);
        const pso = poner(son, { desfase: 3 }, 5, false);
        const yTop = y0 + D * M, sonBase = pso ? new Float32Array(pso.m.geometry.attributes.position.array) : null;

        // ---- cada vértice movible: su base y cuánto lo mueve cada vibración (se precalcula una vez)
        const MOV = MOVIBLES.map((m) => {
          const P = m.geometry.attributes.position.array, n = P.length / 3, base = new Float32Array(P);
          const cS = new Float32Array(n), cBR = new Float32Array(n), cBS = new Float32Array(n);
          for (let i = 0; i < n; i++) {
            const x = base[i * 3], y = -base[i * 3 + 2], dx = (x - p.x) / M, dy = (y - p.y) / M;
            const u = dx * ux + dy * uy, v = -dx * uy + dy * ux, z = (base[i * 3 + 1] - y0) / M - D;
            const zz = Math.min(z, 0), hs = -zr(u), w = liso(-18, 14, u);
            cS[i] = w * Math.pow(clamp((zz + hs) / Math.max(hs, 1), 0, 1), 1.3);
            const enB = (uc) => Math.abs(u - uc) < HB + 3 && v > VB0 - 1 && v < VB1 + 3 && z > 0.3;
            if (enB(-UB)) cBR[i] = Math.pow(clamp(z / H, 0, 1.2), 1.1);
            if (enB(UB)) cBS[i] = Math.pow(clamp(z / H, 0, 1.2), 1.25);
          }
          return { m, base, cS, cBR, cBS };
        });

        // ================= lo que se mueve: gente, árboles, luces
        const NPER = clamp(p.personas | 0, 0, 6);
        const camisas = [tonos.secundario.clone(), tonos.bien.clone(), tonos.mal.clone().lerp(tonos.muro, 0.3), lin(COL.costa || COL.secundario).multiplyScalar(0.85), tonos.medio.clone().lerp(tonos.muro, 0.3), tonos.muro.clone().multiplyScalar(0.8)];
        const um = U_PERF - 7.5, vm = -WV + 6.2;
        // los dos técnicos (con casco, agrandados con la obra): 1 atiende la torre y lleva la muestra a la mesa; 2 la revisa
        const tA = lo(U_PERF - 1.3, V_PERF + 1.6), tB = lo(um + 1.5, vm), mT = lo(U_PERF, V_PERF), mM = lo(um, vm);
        const TEC = [
          PERF ? { lleva: true, A: tA, B: tB, mira: mT, miraB: mM } : { u: lo(um + 1.6, vm + 1.0)[0], v: lo(um + 1.6, vm + 1.0)[1], mira: mM, pose: "hablar" },
          { u: lo(um, vm + 1.05)[0], v: lo(um, vm + 1.05)[1], mira: mM, pose: { nombre: "clasificar", mesa: 0.72 } },
        ].slice(0, Math.min(2, NPER));
        const casco = [{ geo: new THREE.SphereGeometry(0.155, 14, 7, 0, TAU, 0, 0.5 * Math.PI).scale(1, 0.85, 1.05).translate(0, 1.63, 0), color: cCasco, grupo: "cabeza" },
          { geo: new THREE.CylinderGeometry(0.19, 0.19, 0.02, 16).scale(1, 1, 1.12).translate(0, 1.64, 0.02), color: cCasco.clone().multiplyScalar(0.85), grupo: "cabeza" }];
        const camino = (g, t) => {           // dónde está el técnico 1 en el ciclo: [u, v, du, dv, vel, pose]
          const tau = ((t % PER_C) + PER_C) % PER_C, [ax, ay] = g.A, [bx, by] = g.B, Lr = Math.hypot(bx - ax, by - ay) || 1;
          const vel = Lr / 4.3, ir = liso(9.3, 13.6, tau), vu = liso(14.2, 18.6, tau);
          if (tau >= 9.3 && tau < 13.6) { const q = (tau - 9.3) / 4.3; return [ax + (bx - ax) * q, ay + (by - ay) * q, (bx - ax) / Lr, (by - ay) / Lr, vel, "caminar"]; }
          if (tau >= 14.2) { const q = (tau - 14.2) / 4.4; return [bx + (ax - bx) * q, by + (ay - by) * q, (ax - bx) / Lr, (ay - by) / Lr, vel, "caminar"]; }
          const [u, v] = ir > 0.5 && vu < 0.5 ? [bx, by] : [ax, ay], m = ir > 0.5 && vu < 0.5 ? g.miraB : g.mira, l = Math.hypot(m[0] - u, m[1] - v) || 1;
          return [u, v, (m[0] - u) / l, (m[1] - v) / l, 0, "atender"];
        };
        const flT = TEC.length ? ctx.flota("persona", TEC.length, { tamano: K * 1.25 * SO, lev: 0.05 * K, orden: 6, semilla: (p.semilla + 7) % 991,
          color: (i) => camisas[(i + 1) % camisas.length], adjuntos: casco,
          pose: (i, t) => (TEC[i].lleva ? camino(TEC[i], t)[5] : TEC[i].pose) }) : null;
        const GENTE = [
          { anda: [-L + 3, VS0 - 1.1, L - 3, VS0 - 1.1], f0: 0.15, vel: 1.2 },
          { anda: [L - 3, VS1 + 1.1, -L + 3, VS1 + 1.1], f0: 0.6, vel: 1.1 },
          { u: -UB + 2.2, v: VB1 + 3.2, mira: [-UB + 0.8, VB1 + 4.4], pose: "hablar" },
          { u: UB - 1.8, v: VB1 + 3.4, mira: [UB - 0.4, VB1 + 4.6], pose: "de_pie" },
        ].slice(0, Math.max(0, NPER - 2));
        const flP = GENTE.length ? ctx.flota("persona", NPER, { tamano: K * 1.25, lev: 0.05 * K, orden: 6, semilla: p.semilla % 991,
          color: (i) => camisas[i % camisas.length], pose: (i) => GENTE[i].pose || "caminar" }) : null;
        const ARB = [];
        for (let i = 0, k = 0; i < 60 && k < 14; i++) { const u = -L + 4 + (2 * L - 8) * hz(i, 50), v = VS1 + 4 + (WV - VS1 - 6) * hz(i, 51);
          if (ARB.some((a) => Math.hypot(a[0] - u, a[1] - v) < 6)) continue; ARB.push([u, v]); k++; }
        for (const u of [-50, -14, 14, 50]) ARB.push([u, VB1 + 6 + 2 * hz(u + 99, 52)]);
        const flA = ctx.flota("arbol", ARB.length, { tamano: K * 1.1, lev: 0.04 * K, orden: 5, semilla: (p.semilla * 3 + 1) % 97 });
        // las luces (de noche): puntos que brillan
        let gL = null; const uPx = { value: 1 };
        if (noche && lamparas.length) {
          const n = lamparas.length, g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), aS = new Float32Array(n);
          lamparas.forEach(([u, v, z, s], i) => { pos.set(E(u, v, z), i * 3); aS[i] = s * M; });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aS", new THREE.BufferAttribute(aS, 1));
          const mat = new THREE.ShaderMaterial({ uniforms: { uPx, cA: { value: cLuz.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx; attribute float aS; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(aS * uPx / max(1e-3, -mv.z), 2.0, 72.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.55 * exp(-r * r * 5.0) + 0.35 * exp(-r * r * 40.0); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = 9; scene.add(m); gL = m;
        }

        return { id: p.id, M, E, W2, ux, uy, mats, focoMat: pf ? pf.mat : null, MOV, rig, rigM: pr ? pr.m : null, mazoM: pm ? pm.m : null,
          SO, Eo, lo, muM: pmu ? pmu.m : null, sonM: pso ? pso.m : null, sonBase, yTop, zSondeo, flT, TEC, camino, mM,
          flP, GENTE, flA, ARB, gL, uPx, zr, ph, desde: p.sacude_desde === null || p.sacude_desde === undefined ? null : p.sacude_desde,
          ds: Math.max(0.5, p.sacude_s || 6), sucio: true };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo && m !== s.focoMat) m.uniforms.uBrillo.value = 1 + 0.3 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        // ---- la sacudida: envolvente pura de t (o la fase «sacudir» de un evento)
        const fz = typeof ctx.fase === "function" ? ctx.fase(s.id, "sacudir") : 0;
        let k = fz > 0 ? Math.sin(Math.PI * clamp(fz, 0, 1)) : 0;
        if (s.desde !== null) k = Math.max(k, liso(s.desde, s.desde + 0.7, t) * (1 - liso(s.desde + s.ds - 1.6, s.desde + s.ds, t)));
        const sR = k * A_R * Math.sin(TAU * F_R * t + s.ph), sS = k * A_S * Math.sin(TAU * F_S * t + 0.4 * s.ph);
        const sBR = k * AB_R * Math.sin(TAU * F_R * t + s.ph - 0.5), sBS = k * AB_S * Math.sin(TAU * F_S * t + 0.4 * s.ph - 0.7);
        const dX = s.ux * s.M, dZ = -s.uy * s.M;
        if (k > 0 || s.sucio) {
          for (const q of s.MOV) {
            const P = q.m.geometry.attributes.position.array, n = P.length / 3;
            for (let i = 0; i < n; i++) {
              const d = sR + q.cS[i] * sS + q.cBR[i] * sBR + q.cBS[i] * sBS;
              P[i * 3] = q.base[i * 3] + d * dX; P[i * 3 + 1] = q.base[i * 3 + 1]; P[i * 3 + 2] = q.base[i * 3 + 2] + d * dZ;
            }
            q.m.geometry.attributes.position.needsUpdate = true;
          }
          s.sucio = k > 0;
        }
        // el suelo de arriba en u: cuánto se corre (lo que va encima lo sigue)
        const corre = (u) => sR + liso(-18, 14, u) * sS;
        // ---- la perforadora: el martillo sube con el cable y cae sobre el yunque
        if (s.rig) {
          const dg = corre(s.rig.uT);
          s.rigM.position.set(dg * dX, 0, dg * dZ);
          // el ciclo: N_G golpes (el martillo sube con el cable y cae), la varilla baja un tramo por golpe
          const n = Math.floor(t / PER_C), tau = t - n * PER_C, b = Math.floor(tau / PER_G), f = tau / PER_G - b;
          const golpea = tau < N_G * PER_G;
          const zz = !golpea ? 0 : f < 0.7 ? 0.76 * liso(0, 0.7, f) : f < 0.78 ? 0.76 * (1 - Math.pow((f - 0.7) / 0.08, 2)) : 0;
          s.mazoM.position.set(dg * dX, Math.max(0, zz) * s.M * s.SO, dg * dZ);
          // la varilla en el sondeo de la cara: cada muestra un tramo más honda (vuelve arriba tras la última)
          const NT = Math.max(1, Math.floor((-s.zSondeo - 2.5) / 3.2)), base = (m) => 1 + 3.2 * (((m % NT) + NT) % NT), paso = 3.2 / N_G;
          let hondo;
          if (golpea) hondo = base(n) + paso * Math.min(N_G, b + liso(0.7, 0.8, f));
          else if (tau < 8.8) hondo = base(n) + 3.2 + (0.4 - base(n) - 3.2) * liso(N_G * PER_G, 8.8, tau);
          else if (tau < 14.2) hondo = 0.4;
          else hondo = 0.4 + (base(n + 1) - 0.4) * liso(14.2, PER_C, tau);
          if (s.sonM) {
            const P = s.sonM.geometry.attributes.position.array, B = s.sonBase, MM = s.M;
            for (let i = 1; i < P.length; i += 3) { const z = (B[i] - s.yTop) / MM; P[i] = s.yTop + (z < -0.5 ? z + 1 - hondo : z) * MM; }
            s.sonM.geometry.attributes.position.needsUpdate = true; s.sonM.position.set(dg * dX, 0, dg * dZ);
          }
        }
        // ---- los técnicos y la muestra: sube por la torre, el técnico 1 la toma, la lleva a la caja y vuelve
        if (s.flT) {
          let mano = null;
          s.TEC.forEach((g, i) => {
            let u, v, du, dv, vel = 0;
            if (g.lleva) { [u, v, du, dv, vel] = s.camino(g, t); const h = 1.25 * s.SO; mano = [u + du * 0.38 * h, v + dv * 0.38 * h, 1.0 * h]; }
            else { u = g.u; v = g.v; const l = Math.hypot(g.mira[0] - u, g.mira[1] - v) || 1; du = (g.mira[0] - u) / l; dv = (g.mira[1] - v) / l; }
            const dg = corre(u), [x, y] = s.W2(u + dg, v);
            s.flT.poner(i, x, y, du * s.ux - dv * s.uy, du * s.uy + dv * s.ux, 1, 0, vel * s.M / ctx.metros(1));
          });
          s.flT.listo();
          if (s.muM) {
            const tau = ((t % PER_C) + PER_C) % PER_C, T0 = N_G * PER_G, h = 1.25 * s.SO;
            const torre = [U_PERF, V_PERF, 0], caja = [...s.mM, 0.99 * s.SO];
            let q = null;
            if (tau >= T0 && tau < 8.8) q = [torre[0], torre[1], 0.2 + (1.9 * s.SO - 0.2) * liso(T0, 8.8, tau)];
            else if (mano && tau >= 8.8 && tau < 9.3) { const a = liso(8.8, 9.3, tau), m0 = [torre[0], torre[1], 1.9 * s.SO];
              q = [m0[0] + (mano[0] - m0[0]) * a, m0[1] + (mano[1] - m0[1]) * a, m0[2] + (mano[2] - m0[2]) * a]; }
            else if (mano && tau >= 9.3 && tau < 13.6) q = mano;
            else if (mano && tau >= 13.6 && tau < 14.3) { const a = liso(13.6, 14.2, tau);
              q = [mano[0] + (caja[0] + 0.5 * s.SO - mano[0]) * a, mano[1] + (caja[1] - mano[1]) * a, mano[2] + (caja[2] + 0.12 * s.SO - mano[2]) * a]; }
            s.muM.visible = !!q && s.TEC[0] && !!s.TEC[0].lleva;
            if (q) { const dg = corre(q[0]), A = s.E(q[0] + dg, q[1], q[2]), B0 = s.E(U_PERF, V_PERF, 0);
              s.muM.position.set(A[0] - B0[0], A[1] - B0[1], A[2] - B0[2]); }
          }
        } else if (s.muM) s.muM.visible = false;
        // ---- la gente y los árboles
        if (s.flP) {
          s.GENTE.forEach((g, i) => {
            let u, v, du, dv, vel = 0;
            if (g.anda) {
              const [a, b, c, d] = g.anda, Lr = Math.hypot(c - a, d - b), per = Lr / g.vel, q = ((t / per + g.f0) % 1 + 1) % 1;
              u = a + (c - a) * q; v = b + (d - b) * q; du = (c - a) / Lr; dv = (d - b) / Lr; vel = g.vel;
            } else { u = g.u; v = g.v; const l = Math.hypot(g.mira[0] - u, g.mira[1] - v) || 1; du = (g.mira[0] - u) / l; dv = (g.mira[1] - v) / l; }
            const dg = corre(u), [x, y] = s.W2(u + dg, v);
            s.flP.poner(i, x, y, du * s.ux - dv * s.uy, du * s.uy + dv * s.ux, 1, 0, vel);
          });
          s.flP.listo();
        }
        s.ARB.forEach(([u, v], i) => { const [x, y] = s.W2(u + corre(u), v); s.flA.poner(i, x, y, 1, 0, 1, 0, 0); });
        s.flA.listo();
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
