// Pieza «estructuraobra» (ficha: estructuraobra.json; reglas: scripts/maqueta_tipos/estructuraobra.py): una obra GENÉRICA
// (esquema, no a escala, sin lugar real) con dos estructuras en obra gris y sin fachada, lado a lado. Centrada en `lugar` y
// orientada por `rumbo` (u: de los marcos a los muros; v: a su izquierda; la CARA del corte es v = −WV). METROS × `tamano`;
// z = altura sobre el piso de la obra (0); el bloque baja D y se apoya en el suelo del mundo.
// - MARCOS: columnas, vigas en los dos sentidos y losas, abiertos; puntales bajo la última losa y varillas que asoman.
//   Cimiento en el corte: zapatas aisladas con pedestal, viga de amarre, solado y varillas.
// - MUROS: un cajón de muros de concreto con vanos y un muro interior, sus losas; el último piso dentro de la formaleta
//   (paneles, largueros, puntales inclinados y la pasarela de colado). Cimiento: placa corrida con vigas de borde.
// - LA OBRA: grúa torre (gira y sube el bote de concreto de la mezcladora a la losa o a la formaleta, donde lo vacía; ciclo
//   puro de t), andamio, mezcladora con su tambor que gira, arena, sacos, carretilla, mesa de armado, varillas, formaletas,
//   caseta, valla de lámina, reflectores y obreros sin rostro.
// - SE INCLINA (m517): los marcos y los muros van cada uno en SUS mallas (lo de la obra, el terreno y los cimientos, en
//   las de todos) y leen la fase «inclinar» (la fase manda): con ella la estructura se ladea hacia +u con una cizalla
//   por altura (lo de abajo quieto, la azotea lo que más). El evento `cargar` escribe «inclinar_marcos» e «inclinar_muros»
//   (cada sistema a su tiempo); un evento `fase` con «inclinar» ladea las dos. Publica MAQ.OBRA = {LADEO (m en la azotea
//   con fase 1), piezas: {id: {sistemas: {marcos | muros: {uc, H, HU}}, corr(sistema, z) → m (cuánto se corre en u lo que
//   está a la altura z EN ESTE CUADRO: lo lee `cargar` para que su trayectoria vaya pegada a la estructura)}}}.
// Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin); sin texto ni números. La misma cuenta vive en estructuraobra.py.
(function (MAQ) {
  const L = 48, WV = 26, D = 8, TAU = 2 * Math.PI, PISO = 3.2, HU = 7;
  const VB0 = -WV + 0.6, VB1 = -WV + 12.6, VM = (VB0 + VB1) / 2;
  const GU = 0, GV = -6, MEZ = [7, 1], PICK = [4.4, -1.6], PER = 28, JL = 28;
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const fase = (s) => ((s * 0.6180339887) % 1) * TAU;
  const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
  const centros = (sis) => { const d = sis.length === 2 ? 21 : 12, o = {}; for (const s of sis) o[s] = s === "marcos" ? -d : d; return o; };
  const LADEO = 1.25;            // m517: m que se corre la azotea con la fase «inclinar» en 1 (ilustra: no es una deriva medida)
  // m517: lo que la pieza publica para los eventos que corren sobre ella (cargar); se llena al armar
  MAQ.OBRA = { LADEO, piezas: {} };

  MAQ.PIEZAS.estructuraobra = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      // ---- los tonos (todos del estilo)
      const cHumus = C("tierra_media").lerp(tonos.asfalto, 0.45).multiplyScalar(0.7);
      const cSue1 = C("tierra_alta").lerp(tonos.arena, 0.3).multiplyScalar(0.9), cSue2 = C("tierra_media").lerp(tonos.arena, 0.2).multiplyScalar(0.85);
      const cGrava = tonos.pavimento.clone().lerp(C("tierra_alta"), 0.3).multiplyScalar(0.8);
      const cTierra = C("tierra_alta").lerp(tonos.pavimento, 0.35).multiplyScalar(oscuro ? 0.95 : 0.88), cTierra2 = C("tierra_media").lerp(tonos.pavimento, 0.3).multiplyScalar(0.8);
      const cConc = tonos.pavimento.clone().lerp(tonos.muro, 0.45), cConcO = cConc.clone().multiplyScalar(0.8), cConcF = cConc.clone().lerp(tonos.asfalto, 0.25).multiplyScalar(0.92);
      const cLosa = tonos.pavimento.clone().lerp(tonos.muro, 0.6).multiplyScalar(0.95), cLosaB = cLosa.clone().multiplyScalar(0.72);
      const cMuroC = tonos.muro.clone().lerp(tonos.pavimento, 0.35).multiplyScalar(0.94);
      const cMadera = C("tierra_alta").lerp(tonos.techo, 0.45).lerp(tonos.muro, 0.15), cMaderaO = cMadera.clone().multiplyScalar(0.78);
      const cMetal = tonos.linea.clone().lerp(tonos.pavimento, 0.35), cMetalO = cMetal.clone().multiplyScalar(0.7);
      const cVarilla = tonos.linea.clone().lerp(C("tierra_media"), 0.45).multiplyScalar(0.7);
      const cGrua = tonos.medio.clone().lerp(tonos.muro, 0.2), cGruaO = cGrua.clone().multiplyScalar(0.78);
      const cAndamio = tonos.secundario.clone().lerp(tonos.muro, 0.35), cAndamioO = cAndamio.clone().multiplyScalar(0.8);
      const cLamina = tonos.muro.clone().lerp(tonos.linea, 0.35).multiplyScalar(0.9), cLamina2 = cLamina.clone().multiplyScalar(0.85);
      const cCaseta = tonos.secundario.clone().lerp(tonos.muro, 0.55), cTecho = tonos.techo.clone().lerp(tonos.linea, 0.3);
      const cVidrio = tonos.agua.clone().lerp(tonos.linea, 0.45).multiplyScalar(0.55);
      const cLuz = C("luces", "acento"), cRoja = tonos.mal.clone();
      const cMez = tonos.medio.clone().lerp(tonos.mal, 0.35), cMezO = cMez.clone().multiplyScalar(0.75);
      const cLlanta = tonos.asfalto.clone().multiplyScalar(0.45), cArena = tonos.arena.clone().lerp(C("tierra_alta"), 0.25);
      const cSaco = tonos.muro.clone().lerp(tonos.arena, 0.3), cHueco = tonos.asfalto.clone().multiplyScalar(0.45);

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K, ph = fase(p.semilla);
        const SIS = (p.sistemas && p.sistemas.length ? p.sistemas : ["marcos", "muros"]).filter((s) => s === "marcos" || s === "muros");
        const CEN = centros(SIS), hasM = CEN.marcos !== undefined, hasW = CEN.muros !== undefined;
        const UM = hasM ? CEN.marcos : null, UW = hasW ? CEN.muros : null;
        const N = clamp(p.pisos | 0, 3, 10), HM_TOP = N * PISO + 0.25, HW_TOP = N * PISO;
        const HG = N * PISO + 9;                               // lo alto del mástil (la pluma)
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const y0 = ctx.suelo(p.x, p.y);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, z) => { const [x, y] = W2(u, v); return [x, y0 + (D + z) * M, -y]; };
        const wd = (du, dv, dz) => [du * ux - dv * uy, dz, -(du * uy + dv * ux)];
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const q = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (q(ix, iy) * (1 - sx) + q(ix + 1, iy) * sx) * (1 - sy) + (q(ix, iy + 1) * (1 - sx) + q(ix + 1, iy + 1) * sx) * sy;
        };
        const nueva = () => malla.nueva();
        const top = nueva(), marcas = nueva(), solido = nueva(), equipo = nueva(), focos = nueva(), cimi = nueva(), madera = nueva();
        const mats = [];
        // m517: cada estructura, en SUS acumuladores (dentro de su bloque los nombres `solido`, `madera` y `equipo` son estos):
        // así se puede ladear una sin mover la otra ni la obra
        const PROP = { marcos: { solido: nueva(), madera: nueva(), equipo: nueva() }, muros: { solido: nueva(), madera: nueva(), equipo: nueva() } };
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
          const P = E;
          if (!op.sinTope) cara(acc, [P(u0, v0, z1), P(u1, v0, z1), P(u1, v1, z1), P(u0, v1, z1)], op.tope || col, [0, 1, 0]);
          cara(acc, [P(u0, v0, z0), P(u1, v0, z0), P(u1, v0, z1), P(u0, v0, z1)], op.frente || col, wd(0, -1, 0));
          cara(acc, [P(u1, v1, z0), P(u0, v1, z0), P(u0, v1, z1), P(u1, v1, z1)], col, wd(0, 1, 0));
          cara(acc, [P(u0, v1, z0), P(u0, v0, z0), P(u0, v0, z1), P(u0, v1, z1)], op.lado || col, wd(-1, 0, 0));
          cara(acc, [P(u1, v0, z0), P(u1, v1, z0), P(u1, v1, z1), P(u1, v0, z1)], op.lado || col, wd(1, 0, 0));
        };
        const cil = (acc, u, v, z0, z1, R, n, col, tapa, R1) => {
          const Rb = R1 === undefined ? R : R1;
          for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n, am = (a0 + a1) / 2;
            cara(acc, [E(u + R * Math.cos(a0), v + R * Math.sin(a0), z0), E(u + R * Math.cos(a1), v + R * Math.sin(a1), z0),
              E(u + Rb * Math.cos(a1), v + Rb * Math.sin(a1), z1), E(u + Rb * Math.cos(a0), v + Rb * Math.sin(a0), z1)], col, wd(Math.cos(am), Math.sin(am), (R - Rb) / Math.max(0.1, z1 - z0))); }
          if (tapa) { const Cc = E(u, v, z1);
            for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n;
              cara(acc, [Cc, E(u + Rb * Math.cos(a0), v + Rb * Math.sin(a0), z1), E(u + Rb * Math.cos(a1), v + Rb * Math.sin(a1), z1), Cc], tapa, [0, 1, 0]); } }
        };
        const tuboG = (acc, A, B, rr, col, n, tapa) => {                // entre dos puntos ya en coordenadas (mundo o locales)
          const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, ax = d.map((x) => x / l);
          let p1 = Math.abs(ax[1]) < 0.9 ? [ax[2], 0, -ax[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
          const p2 = [ax[1] * p1[2] - ax[2] * p1[1], ax[2] * p1[0] - ax[0] * p1[2], ax[0] * p1[1] - ax[1] * p1[0]];
          const o = (t) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
          for (let i = 0; i < n; i++) { const t0 = TAU * i / n, t1 = TAU * (i + 1) / n; cara(acc, [S(A, o(t0)), S(A, o(t1)), S(B, o(t1)), S(B, o(t0))], col, o((t0 + t1) / 2)); }
          if (tapa) for (const [P, s] of [[A, -1], [B, 1]]) for (let i = 0; i < n; i++) { const t0 = TAU * i / n, t1 = TAU * (i + 1) / n;
            cara(acc, [P, S(P, o(t0)), S(P, o(t1)), P], tapa, ax.map((x) => x * s)); }
        };
        const barra = (acc, a, b, R, col, n = 6, tapa = null) => tuboG(acc, E(...a), E(...b), R * M, col, n, tapa);
        // locales (metros; x adelante, y arriba, z a la derecha): para lo que gira dentro de un grupo
        const bxL = (acc, x0, x1, y0, y1, z0, z1, col, op = {}) => {
          const Q = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
          const F = [[[3, 2, 6, 7], [0, 1, 0]], [[0, 1, 5, 4], [0, -1, 0]], [[0, 1, 2, 3], [0, 0, -1]], [[4, 5, 6, 7], [0, 0, 1]], [[0, 3, 7, 4], [-1, 0, 0]], [[1, 2, 6, 5], [1, 0, 0]]];
          for (const [q, n] of F) cara(acc, q.map((i) => Q[i]), n[1] > 0 && op.tope ? op.tope : col, n);
        };
        const enCara = (acc, u0, u1, z0, z1, col, e = 0.05) => cara(acc, [E(u0, -WV - e, z0), E(u1, -WV - e, z0), E(u1, -WV - e, z1), E(u0, -WV - e, z1)], col, wd(0, -1, 0));
        const lamparas = [];

        // ================= las caras del bloque (rejillas teñidas por capa)
        const colCapa = (u, v, z) => {
          const dTop = -z;
          if (dTop < 0.8 + 0.3 * ruido(u, v, 7, 3)) return cHumus.clone().multiplyScalar(0.9 + 0.15 * ruido(u + v, z, 2, 4));
          const b = z * 0.9 + 0.7 * Math.sin(u / 17 + ph) + 0.5 * ruido(u, z, 14, 5);
          const s = ((Math.floor(b) % 2) + 2) % 2, c = (s === 0 ? cSue1 : cSue2).clone().multiplyScalar(0.9 + 0.12 * ruido(u, z, 3, 6));
          if (hz(Math.round(u * 2.5) * 1009 + Math.round(z * 4.5), 7) < 0.07) return c.lerp(cGrava, 0.7);
          return c;
        };
        const ROWS = 40;
        const hacerCara = (pts, nW) => {
          const acc = nueva(), l0 = sombra(nW[0], nW[1], nW[2]), Cn = pts.length;
          pts.forEach(([u, v]) => { for (let k = 0; k < ROWS; k++) { const z = -D * k / (ROWS - 1), P = E(u, v, z), c = colCapa(u, v, z);
            acc.pos.push(...P); acc.col.push(c.r * l0, c.g * l0, c.b * l0); } });
          for (let j = 0; j + 1 < Cn; j++) for (let k = 0; k + 1 < ROWS; k++) { const a = j * ROWS + k, b = a + 1, c = a + ROWS, d = c + 1; acc.idx.push(a, c, b, b, c, d); }
          return acc;
        };
        const alo = (v, n) => { const a = []; for (let i = 0; i <= n; i++) a.push([-L + 2 * L * i / n, v]); return a; };
        const ancho = (u) => { const a = []; for (let j = 0; j <= 52; j++) a.push([u, -WV + 2 * WV * j / 52]); return a; };
        const CARAS = [hacerCara(alo(-WV, 240), wd(0, -1, 0)), hacerCara(alo(WV, 60), wd(0, 1, 0)), hacerCara(ancho(-L), wd(-1, 0, 0)), hacerCara(ancho(L), wd(1, 0, 0))];
        caja(solido, -L, L, -WV, WV, -D - 0.3, -D, cSue2.clone().multiplyScalar(0.6), { sinTope: true });

        // ================= la tapa: tierra de obra con grava, manchas de concreto y el camino de la carretilla
        { const nu = 120, nv = 64, q0 = top.pos.length / 3, l = sombra(0, 1, 0);
          for (let j = 0; j <= nv; j++) { const v = -WV + 2 * WV * j / nv;
            for (let i = 0; i <= nu; i++) { const u = -L + 2 * L * i / nu, n1 = ruido(u, v, 12, 21), n2 = ruido(u, v, 2.5, 22);
              let c = cTierra.clone().multiplyScalar(0.9 + 0.14 * n2).lerp(cTierra2, liso(0.55, 0.8, n1) * 0.7);
              const dm = Math.hypot(u - MEZ[0], v - MEZ[1]);
              if (dm < 6) c.lerp(cConcF, 0.45 * (1 - dm / 6) * (0.6 + 0.4 * n2));
              if (Math.hypot(u - GU, v - GV) < 5) c.lerp(cGrava, 0.55);
              if (Math.abs(v - (-12 + (u - 5) * 0.1)) < 1.4 && u > -14 && u < 8) c.lerp(cTierra2, 0.35);
              const P = E(u, v, 0); top.pos.push(...P); top.col.push(c.r * l, c.g * l, c.b * l); } }
          for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = q0 + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; top.idx.push(a, c, b, b, c, d); } }

        // ================= MARCOS
        const vf0 = -WV - 0.12;
        if (hasM) {
          const solido = PROP.marcos.solido, madera = PROP.marcos.madera, equipo = PROP.marcos.equipo;      // m517
          const uc = UM, CU = [-6.6, -2.2, 2.2, 6.6], CV = [VB0 + 0.35, VM, VB1 - 0.35];
          caja(solido, uc - HU - 0.3, uc + HU + 0.3, VB0 - 0.1, VB1 + 0.3, 0, 0.15, cConcF, {});         // el piso
          for (const du of CU) for (const vv of CV) caja(solido, uc + du - 0.25, uc + du + 0.25, vv - 0.25, vv + 0.25, 0.15, N * PISO, cConc, {});
          for (let f = 1; f <= N; f++) {
            const z = f * PISO;
            caja(solido, uc - HU - 0.1, uc + HU + 0.1, VB0 - 0.05, VB1 + 0.05, z, z + 0.25, cLosa, { frente: cLosaB, lado: cLosaB });
            for (const vv of CV) caja(solido, uc - HU + 0.15, uc + HU - 0.15, vv - 0.18, vv + 0.18, z - 0.45, z, cConcO, {});
            for (const du of CU) caja(solido, uc + du - 0.18, uc + du + 0.18, VB0 + 0.15, VB1 - 0.15, z - 0.45, z, cConcO, {});
          }
          // la última losa recién colada: puntales debajo y varillas de arranque arriba
          const zp0 = (N - 1) * PISO + 0.25, zp1 = N * PISO - 0.45;
          for (let a = -5.5; a <= 5.6; a += 1.6) for (let b = VB0 + 1.4; b < VB1 - 1; b += 1.7) {
            if (CU.some((du) => Math.abs(a - du) < 0.4)) continue;
            barra(madera, [uc + a, b, zp0], [uc + a, b, zp1 - 0.1], 0.05, cMadera, 5);
            caja(madera, uc + a - 0.25, uc + a + 0.25, b - 0.05, b + 0.05, zp1 - 0.1, zp1, cMaderaO, {}); }
          for (const du of CU) for (const vv of CV) for (const [a, b] of [[-0.15, -0.15], [0.15, -0.15], [0.15, 0.15], [-0.15, 0.15]])
            barra(equipo, [uc + du + a, vv + b, HM_TOP], [uc + du + a, vv + b, HM_TOP + 1.1 + 0.2 * hz(Math.round(du * 9 + vv * 3), 11)], 0.03, cVarilla, 4);
          // la ruta del concreto en la losa: una mancha más oscura donde se está extendiendo
          caja(solido, uc - 4.5, uc + 1.5, VB0 + 2.5, VB1 - 3, HM_TOP, HM_TOP + 0.03, cConcF.clone().multiplyScalar(0.85), {});
          // el cimiento en el corte: solado, zapata, pedestal, viga de amarre y varillas
          for (const du of CU) {
            const u = uc + du;
            caja(cimi, u - 1.35, u + 1.35, vf0 + 0.01, VB0 + 1.5, -2.55, -2.45, cHueco, {});
            caja(cimi, u - 1.2, u + 1.2, vf0, VB0 + 1.4, -2.45, -1.85, cConc, { frente: cConc, tope: cConcO });
            caja(cimi, u - 0.32, u + 0.32, vf0, VB0 + 0.7, -1.85, 0.0, cConc, { frente: cConc });
            for (const d of [-0.18, 0.18]) enCara(cimi, u + d - 0.03, u + d + 0.03, -2.35, -0.1, cVarilla, 0.14);
            enCara(cimi, u - 1.1, u + 1.1, -2.36, -2.31, cVarilla, 0.14);
          }
          caja(cimi, uc - HU, uc + HU, vf0, VB0 + 0.55, -0.95, -0.4, cConcO, { frente: cConc });
          enCara(cimi, uc - HU, uc + HU, -0.88, -0.84, cVarilla, 0.14); enCara(cimi, uc - HU, uc + HU, -0.51, -0.47, cVarilla, 0.14);
          // la jaula de varilla de una columna sobre burros, junto a la mesa de armado
          { const a0 = -12.5, a1 = -7.5, vb = -1.2;
            for (const a of [a0 + 0.6, a1 - 0.6]) { barra(madera, [a, vb - 0.5, 0], [a, vb, 0.75], 0.05, cMadera, 5); barra(madera, [a, vb + 0.5, 0], [a, vb, 0.75], 0.05, cMadera, 5);
              caja(madera, a - 0.08, a + 0.08, vb - 0.4, vb + 0.4, 0.75, 0.85, cMaderaO, {}); }
            for (const [b, h] of [[-0.18, 0.9], [0.18, 0.9], [-0.18, 1.26], [0.18, 1.26]]) barra(equipo, [a0, vb + b, h], [a1, vb + b, h], 0.03, cVarilla, 4);
            for (let a = a0 + 0.1; a < a1; a += 0.3) { const Q = [[-0.2, 0.88], [0.2, 0.88], [0.2, 1.28], [-0.2, 1.28]];
              for (let k = 0; k < 4; k++) barra(equipo, [a, vb + Q[k][0], Q[k][1]], [a, vb + Q[(k + 1) % 4][0], Q[(k + 1) % 4][1]], 0.015, cVarilla, 3); } }
        }

        // ================= MUROS
        if (hasW) {
          const solido = PROP.muros.solido, madera = PROP.muros.madera, equipo = PROP.muros.equipo;         // m517
          const uc = UW, u0 = uc - HU, u1 = uc + HU, TH = 0.25;
          const run = (acc, alongU, f0, f1, s0, s1, z0, z1, ops, col) => {
            let c0 = s0;
            const bx = (a, b, za, zb) => { if (b - a < 0.01 || zb - za < 0.01) return; if (alongU) caja(acc, a, b, f0, f1, za, zb, col, {}); else caja(acc, f0, f1, a, b, za, zb, col, {}); };
            for (const [c, w, si, he] of ops) { const a = c - w / 2, b = c + w / 2; bx(c0, a, z0, z1); bx(a, b, z0, z0 + si); bx(a, b, z0 + he, z1); c0 = b; }
            bx(c0, s1, z0, z1);
          };
          caja(solido, u0 - 0.3, u1 + 0.3, VB0 - 0.1, VB1 + 0.3, 0, 0.15, cConcF, {});
          for (let f = 0; f < N - 1; f++) {
            const z0 = f === 0 ? 0.15 : f * PISO + 0.22, z1 = (f + 1) * PISO;
            const opsU = [[uc - 3.5, 2.2, 0.9, 2.3], [uc + 3.5, 2.2, 0.9, 2.3]], opsV = [[VM, 2.0, 0.9, 2.3]];
            run(solido, true, VB0, VB0 + TH, u0, u1, z0, z1, f === 0 ? [[uc - 3.5, 1.2, 0, 2.2], [uc + 3.5, 2.2, 0.9, 2.3]] : opsU, cMuroC);
            run(solido, true, VB1 - TH, VB1, u0, u1, z0, z1, opsU, cMuroC);
            run(solido, false, u0, u0 + TH, VB0 + TH, VB1 - TH, z0, z1, opsV, cMuroC);
            run(solido, false, u1 - TH, u1, VB0 + TH, VB1 - TH, z0, z1, opsV, cMuroC);
            run(solido, false, uc - TH / 2, uc + TH / 2, VB0 + TH, VB1 - TH, z0, z1, [[VM + 3, 1.0, 0, 2.1]], cMuroC.clone().multiplyScalar(0.9));
            caja(solido, u0 - 0.1, u1 + 0.1, VB0 - 0.05, VB1 + 0.05, z1, z1 + 0.22, cLosa, { frente: cLosaB, lado: cLosaB });
          }
          // el último piso dentro de la formaleta: paneles de tono variado, largueros, puntales inclinados
          { const z0 = (N - 1) * PISO + 0.22, z1 = HW_TOP + 0.1, e = 0.16, PW = 1.22;
            const panel = (alongU, f0, f1, s0, s1) => { let i = 0;
              for (let a = s0; a < s1 - 0.01; a += PW, i++) { const b = Math.min(s1, a + PW), col = cMadera.clone().multiplyScalar(0.86 + 0.2 * hz(i * 31 + (alongU ? 7 : 3) + Math.round(f0 * 5), 41));
                if (alongU) caja(madera, a + 0.02, b - 0.02, f0, f1, z0, z1, col, {}); else caja(madera, f0, f1, a + 0.02, b - 0.02, z0, z1, col, {}); } };
            panel(true, VB0 - e, VB0 + TH + e, u0 - e, u1 + e); panel(true, VB1 - TH - e, VB1 + e, u0 - e, u1 + e);
            panel(false, u0 - e, u0 + TH + e, VB0 + TH + e, VB1 - TH - e); panel(false, u1 - TH - e, u1 + e, VB0 + TH + e, VB1 - TH - e);
            for (const zz of [z0 + 0.5, z0 + 1.5, z0 + 2.5]) {
              barra(equipo, [u0 - e - 0.4, VB0 - e - 0.08, zz], [u1 + e + 0.4, VB0 - e - 0.08, zz], 0.06, cMetal, 6);
              barra(equipo, [u0 - e - 0.08, VB0 - e - 0.4, zz], [u0 - e - 0.08, VB1 + e + 0.4, zz], 0.06, cMetal, 6); }
            for (let a = u0 + 0.6; a < u1; a += 2.4) barra(madera, [a, VB0 - e - 0.05, z0 + 0.1], [a, VB0 - e - 0.05, z1 - 0.1], 0.06, cMaderaO, 4);
            // la pasarela de colado por dentro del muro del frente, con sus ménsulas
            const zw = HW_TOP - 1.1;
            caja(madera, u0 + 0.6, u1 - 0.6, VB0 + TH + e + 0.02, VB0 + TH + e + 0.9, zw - 0.06, zw, cMaderaO, {});
            for (let a = u0 + 1; a < u1 - 0.5; a += 2.2) barra(equipo, [a, VB0 + TH + e, zw - 0.7], [a, VB0 + TH + e + 0.85, zw - 0.06], 0.04, cMetalO, 4);
          }
          // el andamio en la cara de los muros que da a la obra (u0)
          { const ua = u0 - 0.45, ub = u0 - 1.65, VS = []; for (let v = VB0 + 0.8; v <= VB1 - 0.7; v += 1.8) VS.push(v);
            const ZT = HW_TOP - 0.4, NIV = []; for (let z = 2; z <= ZT; z += 2) NIV.push(z);
            for (const uu of [ua, ub]) for (const vv of VS) { caja(equipo, uu - 0.15, uu + 0.15, vv - 0.15, vv + 0.15, 0, 0.04, cMetalO, {}); barra(equipo, [uu, vv, 0.04], [uu, vv, ZT + 1.0], 0.035, cAndamio, 6); }
            NIV.forEach((z, k) => {
              for (const uu of [ua, ub]) barra(equipo, [uu, VS[0], z], [uu, VS[VS.length - 1], z], 0.03, cAndamio, 4);
              for (const vv of VS) barra(equipo, [ua, vv, z], [ub, vv, z], 0.03, cAndamio, 4);
              for (let j = 0; j + 1 < VS.length; j++) barra(equipo, [ub, VS[j], (k ? NIV[k - 1] : 0.1)], [ub, VS[j + 1], z], 0.025, cAndamioO, 4);
              barra(equipo, [ub, VS[0], z + 1.0], [ub, VS[VS.length - 1], z + 1.0], 0.025, cAndamio, 4);
              for (let i = 0; i < 4; i++) { const a = ub + 0.05 + i * 0.29; caja(madera, a, a + 0.26, VS[0] - 0.2, VS[VS.length - 1] + 0.2, z + 0.03, z + 0.08, cMadera.clone().multiplyScalar(0.85 + 0.2 * hz(k * 7 + i, 43)), {}); }
            }); }
          // el cimiento en el corte: placa corrida, vigas de borde bajo los muros, solado y las dos parrillas
          caja(cimi, u0 - 0.5, u1 + 0.5, vf0 + 0.01, VB1 + 0.5, -1.7, -1.6, cHueco, {});
          caja(cimi, u0 - 0.4, u1 + 0.4, vf0, VB1 + 0.4, -0.9, 0.0, cConc, { frente: cConc, tope: cConcO });
          for (const [a, b] of [[u0 - 0.4, u0 + 0.7], [uc - 0.5, uc + 0.5], [u1 - 0.7, u1 + 0.4]]) caja(cimi, a, b, vf0, VB0 + 0.8, -1.6, -0.9, cConc, { frente: cConc });
          caja(cimi, u0 - 0.4, u1 + 0.4, vf0, VB0 + 0.7, -1.6, -0.9, cConcO, { frente: cConc.clone().multiplyScalar(0.96) });
          enCara(cimi, u0 - 0.3, u1 + 0.3, -0.2, -0.16, cVarilla, 0.14); enCara(cimi, u0 - 0.3, u1 + 0.3, -0.76, -0.72, cVarilla, 0.14);
          for (let a = u0; a <= u1 + 0.01; a += 0.7) enCara(cimi, a - 0.04, a + 0.04, -0.78, -0.14, cVarilla, 0.13);
        }

        // ================= la obra: mástil de la grúa, materiales, caseta, valla, reflectores
        if (p.grua) {
          caja(solido, GU - 2.2, GU + 2.2, GV - 2.2, GV + 2.2, 0, 0.9, cConc, { tope: cConcO });
          const ch = [[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]];
          for (const [a, b] of ch) { barra(equipo, [GU + a, GV + b, 0.9], [GU + a, GV + b, HG], 0.09, cGrua, 6); caja(equipo, GU + a - 0.2, GU + a + 0.2, GV + b - 0.2, GV + b + 0.2, 0.9, 1.1, cMetalO, {}); }
          for (let h = 0.9; h < HG - 0.5; h += 1.6) for (let k = 0; k < 4; k++) {
            const [a, b] = ch[k], [c, d] = ch[(k + 1) % 4];
            barra(equipo, [GU + a, GV + b, h], [GU + c, GV + d, h], 0.04, cGrua, 4);
            barra(equipo, [GU + a, GV + b, h], [GU + c, GV + d, h + 1.6], 0.035, cGruaO, 4); }
        }
        // la mezcladora: base fija (el tambor gira en su grupo), arena, grava, tonel y la tarima de sacos
        cil(solido, 12, 6, 0, 1.4, 2.6, 18, cArena, null, 0.25);
        cil(solido, 12.8, 2.2, 0, 1.0, 1.8, 16, cGrava, null, 0.2);
        cil(equipo, 9.6, -0.8, 0, 0.95, 0.32, 14, tonos.secundario.clone().lerp(tonos.muro, 0.2), tonos.agua.clone().multiplyScalar(0.7));
        { const a = 3.0, b = 5.6; caja(madera, a, a + 1.3, b, b + 1.1, 0, 0.14, cMaderaO, {});
          for (let k = 0; k < 3; k++) for (let i = 0; i < 4; i++) { const ua = a + 0.05 + (i % 2) * 0.62, vb = b + 0.05 + Math.floor(i / 2) * 0.52 + (k % 2) * 0.03;
            caja(equipo, ua, ua + 0.58, vb, vb + 0.48, 0.14 + k * 0.17, 0.3 + k * 0.17, cSaco.clone().multiplyScalar(0.9 + 0.12 * hz(k * 4 + i, 45)), {}); } }
        // varillas sobre durmientes y la mesa de armado
        for (const a of [-10.5, -8, -5.5]) caja(madera, a - 0.12, a + 0.12, 5.6, 7.6, 0, 0.16, cMaderaO, {});
        for (let i = 0; i < 18; i++) { const vv = 5.8 + 0.1 * i + 0.03 * hz(i, 46), zz = 0.2 + 0.05 * (i % 3);
          barra(equipo, [-11.6 + 0.3 * hz(i, 47), vv, zz], [-4.2 + 0.3 * hz(i, 48), vv, zz], 0.025, cVarilla, 4); }
        { const a = -8.6, b = 1.6; caja(madera, a, a + 3.2, b, b + 0.9, 0.84, 0.92, cMadera, {});
          for (const [x, y] of [[0.1, 0.1], [3.1, 0.1], [3.1, 0.8], [0.1, 0.8]]) caja(madera, a + x - 0.05, a + x + 0.05, b + y - 0.05, b + y + 0.05, 0, 0.84, cMaderaO, {});
          for (let i = 0; i < 5; i++) barra(equipo, [a + 0.1, b + 0.2 + 0.12 * i, 0.95], [a + 3.1, b + 0.2 + 0.12 * i, 0.95], 0.02, cVarilla, 3);
          caja(equipo, a + 2.3, a + 2.8, b + 0.3, b + 0.6, 0.92, 1.12, cMetalO, {}); }
        // pila de paneles de formaleta
        for (let i = 0; i < 9; i++) caja(madera, -9.2 + 0.05 * hz(i, 49), -6.8, -10.2, -9.0 + 0.04 * hz(i, 50), i * 0.07, i * 0.07 + 0.06, cMadera.clone().multiplyScalar(0.8 + 0.25 * hz(i, 51)), {});
        // la caseta de obra
        { const a = -41, b = 15.5, c = -35, d = 18.5;
          caja(solido, a, c, b, d, 0, 2.6, cCaseta, {});
          cara(solido, [E(a - 0.2, b - 0.4, 2.75), E(c + 0.2, b - 0.4, 2.75), E(c + 0.2, d + 0.3, 2.95), E(a - 0.2, d + 0.3, 2.95)], cTecho, [0, 1, 0]);
          cara(equipo, [E(a + 0.8, b - 0.03, 0.05), E(a + 1.7, b - 0.03, 0.05), E(a + 1.7, b - 0.03, 2.1), E(a + 0.8, b - 0.03, 2.1)], cCaseta.clone().multiplyScalar(0.7), wd(0, -1, 0));
          cara(noche ? focos : equipo, [E(a + 2.6, b - 0.04, 1.1), E(c - 0.8, b - 0.04, 1.1), E(c - 0.8, b - 0.04, 2.0), E(a + 2.6, b - 0.04, 2.0)], noche ? cLuz : cVidrio, wd(0, -1, 0));
          if (noche) lamparas.push([(a + c) / 2, b - 0.8, 1.6, 3]); }
        // la valla de lámina (atrás y a los lados) con postes
        { const panel = (a0, b0, a1, b1, i) => { const col = i % 2 ? cLamina : cLamina2;
            const nn = Math.hypot(a1 - a0, b1 - b0), du = (a1 - a0) / nn, dv = (b1 - b0) / nn;
            cara(solido, [E(a0, b0, 0.05), E(a1, b1, 0.05), E(a1, b1, 2.2), E(a0, b0, 2.2)], col, wd(-dv, du, 0));
            for (let k = 1; k < 4; k++) { const s = nn * k / 4; cara(solido, [E(a0 + du * (s - 0.04) - dv * 0.03, b0 + dv * (s - 0.04) + du * 0.03, 0.1), E(a0 + du * (s + 0.04) - dv * 0.03, b0 + dv * (s + 0.04) + du * 0.03, 0.1),
              E(a0 + du * (s + 0.04) - dv * 0.03, b0 + dv * (s + 0.04) + du * 0.03, 2.15), E(a0 + du * (s - 0.04) - dv * 0.03, b0 + dv * (s - 0.04) + du * 0.03, 2.15)], col.clone().multiplyScalar(0.85), wd(-dv, du, 0)); } };
          const vf = WV - 0.6, uf = L - 1.2;
          let i = 0;
          for (let u = -uf; u < uf - 0.1; u += 2.4, i++) { panel(u, vf, Math.min(uf, u + 2.4), vf, i); barra(equipo, [u, vf + 0.06, 0], [u, vf + 0.06, 2.35], 0.05, cMetalO, 5); }
          for (const s of [-1, 1]) for (let v = -4; v < vf - 0.1; v += 2.4, i++) { panel(s * uf, v, s * uf, Math.min(vf, v + 2.4), i); barra(equipo, [s * (uf + 0.06), v, 0], [s * (uf + 0.06), v, 2.35], 0.05, cMetalO, 5); } }
        // reflectores en postes
        for (const [u, v] of [[-44, 22], [0, 22], [44, 22]]) {
          cil(equipo, u, v, 0, 0.5, 0.3, 10, cConcO, cConcO);
          barra(equipo, [u, v, 0.5], [u, v, 9.0], 0.08, cMetal, 8);
          barra(equipo, [u - 1.2, v, 8.8], [u + 1.2, v, 8.8], 0.05, cMetal, 5);
          for (const s of [-1, 1]) { caja(noche ? focos : equipo, u + s * 1.0 - 0.3, u + s * 1.0 + 0.3, v - 0.55, v - 0.15, 8.6, 9.1, noche ? cLuz : cMetalO, {}); if (noche) lamparas.push([u + s * 1.0, v - 0.8, 8.8, 6]); }
        }
        if (noche && hasM) lamparas.push([UM, VM, HM_TOP + 1.5, 4]);

        // ================= las mallas fijas
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); return { m: malla.poner(acc, mat, orden), mat }; };
        for (const F of CARAS) poner(F, {}, 3);
        poner(top, { desfase: 0, textura: 0.25 }, 2);
        poner(marcas, { desfase: 2 }, 3);
        poner(solido, { desfase: 1 }, 3);
        poner(cimi, { desfase: 3 }, 4);
        poner(madera, { desfase: 2 }, 4);
        poner(equipo, { desfase: 2 }, 4);
        // m517: las mallas propias de cada estructura (mismas opciones que las de todos: sin ladeo se ven igual); su matriz
        // la escribe `en` (una cizalla por altura), no se actualiza sola
        const GR = {}, SISG = {};
        for (const sn of ["marcos", "muros"]) {
          if (CEN[sn] === undefined) continue;
          GR[sn] = [poner(PROP[sn].solido, { desfase: 1 }, 3), poner(PROP[sn].madera, { desfase: 2 }, 4), poner(PROP[sn].equipo, { desfase: 2 }, 4)].filter(Boolean).map((q) => q.m);
          for (const m of GR[sn]) m.matrixAutoUpdate = false;
          SISG[sn] = { uc: CEN[sn], H: sn === "marcos" ? HM_TOP : HW_TOP, HU };
        }
        // cuánto va la fase de cada sistema en este cuadro: la suya («inclinar_<sistema>») si algún evento escribió alguna de
        // las dos; si no, «inclinar» para las dos (la fase manda: sin evento, 0 = a plomo)
        const faseDe = (sn) => {
          const F = ctx.cuadro && ctx.cuadro.fases && ctx.cuadro.fases[p.id];
          if (!F) return 0;
          if ("inclinar_marcos" in F || "inclinar_muros" in F) return clamp(F["inclinar_" + sn] || 0, 0, 1);
          return clamp(F.inclinar || 0, 0, 1);
        };
        MAQ.OBRA.piezas[p.id] = { sistemas: SISG, fase: faseDe,
          corr: (sn, z) => (SISG[sn] && z > 0 ? LADEO * faseDe(sn) * z / SISG[sn].H : 0) };
        const pf = poner(focos, { desfase: 3 }, 4); if (pf) pf.mat.uniforms.uBrillo.value = 1.7;

        // ================= lo que se mueve (grupos en metros locales × M)
        const matMov = malla.material(); mats.push(matMov);
        const mk = (acc, par) => { const m = new THREE.Mesh(malla.geometria(acc), matMov); m.frustumCulled = false; m.renderOrder = 4; (par || scene).add(m); return m; };
        const grupo = (par) => { const g = new THREE.Group(); (par || scene).add(g); return g; };
        // ---- la grúa: la parte que gira (pluma, contrapluma, contrapesos, cabina, torreta y tirantes)
        let G = null;
        if (p.grua) {
          const sup = nueva(), T = (a, b, rr, col, n = 4) => tuboG(sup, a, b, rr, col, n, null);
          tuboG(sup, [0, -0.1, 0], [0, 0.8, 0], 1.25, cGruaO, 16, cGrua);
          for (const [a, b] of [[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]]) T([a, 0.8, b], [0, 6.6, 0], 0.08, cGrua, 6);
          bxL(sup, 0.9, 2.8, -0.2, 2.2, 0.8, 2.6, cGrua.clone().multiplyScalar(1.05), { tope: cGruaO });
          cara(sup, [[2.82, 0.5, 0.95], [2.82, 0.5, 2.45], [2.82, 2.0, 2.45], [2.82, 2.0, 0.95]], cVidrio, [1, 0, 0]);
          const chP = (x) => [[x, 0.8, -0.75], [x, 0.8, 0.75], [x, 2.3, 0]];
          for (let k = 0; k < 3; k++) T(chP(0)[k], chP(JL)[k], 0.08, cGrua, 5);
          for (let x = 0; x < JL; x += 2) { const A = chP(x), B = chP(x + 2); T(A[0], A[1], 0.04, cGrua); T(A[0], B[2], 0.035, cGruaO); T(A[1], B[2], 0.035, cGruaO); T(A[0], B[0], 0.03, cGruaO); }
          bxL(sup, JL - 0.3, JL + 0.3, 0.6, 2.4, -0.8, 0.8, cGruaO);
          for (const z of [-0.75, 0.75]) bxL(sup, -11, 0, 0.5, 0.95, z - 0.14, z + 0.14, cGrua);
          for (let x = -10.5; x < 0; x += 1.1) bxL(sup, x, x + 0.5, 0.95, 1.0, -0.75, 0.75, cMetal);
          for (let i = 0; i < 4; i++) bxL(sup, -11.2 + i * 0.62, -10.65 + i * 0.62, -1.6, 0.9, -1.1, 1.1, cConc.clone().multiplyScalar(0.92 + 0.08 * (i % 2)), { tope: cConcO });
          bxL(sup, -8.2, -6.2, 0.95, 1.9, -0.6, 0.6, cMetalO, { tope: cMetal });
          for (const z of [-0.15, 0.15]) { T([0, 6.6, z], [JL * 0.62, 2.3, 0], 0.035, cMetalO); T([0, 6.6, z], [-11, 0.95, z * 5], 0.035, cMetalO); }
          const gR = grupo(); { const P = E(GU, GV, HG); gR.position.set(P[0], P[1], P[2]); gR.scale.setScalar(M); } mk(sup, gR);
          if (noche) { const lr = nueva(); bxL(lr, -0.15, 0.15, 6.6, 6.95, -0.15, 0.15, cRoja); bxL(lr, JL - 0.15, JL + 0.15, 2.4, 2.7, -0.15, 0.15, cRoja); const mm = new THREE.Mesh(malla.geometria(lr), malla.material({})); mm.material.uniforms.uBrillo.value = 2; mats.push(mm.material); mm.frustumCulled = false; mm.renderOrder = 4; gR.add(mm); }
          const car = nueva(); bxL(car, -0.8, 0.8, -0.45, 0, -0.85, 0.85, cGruaO); for (const s of [-0.6, 0.6]) tuboG(car, [-0.5, -0.1, s], [0.5, -0.1, s], 0.14, cMetalO, 8, cMetalO);
          const cab = nueva(); for (const z of [-0.12, 0.12]) bxL(cab, -0.025, 0.025, 0, 1, z - 0.025, z + 0.025, cMetalO);
          const gan = nueva();
          bxL(gan, -0.32, 0.32, 1.45, 2.05, -0.22, 0.22, cGrua.clone().lerp(tonos.mal, 0.45));
          for (let i = 0; i < 16; i++) { const a0 = TAU * i / 16, a1 = TAU * (i + 1) / 16, R0 = 0.32, R1 = 0.62;
            cara(gan, [[R0 * Math.cos(a0), 0, R0 * Math.sin(a0)], [R0 * Math.cos(a1), 0, R0 * Math.sin(a1)], [R1 * Math.cos(a1), 1.15, R1 * Math.sin(a1)], [R1 * Math.cos(a0), 1.15, R1 * Math.sin(a0)]], cMetal.clone().multiplyScalar(0.9 + 0.1 * (i % 2)), [Math.cos((a0 + a1) / 2), -0.3, Math.sin((a0 + a1) / 2)]); }
          for (let i = 0; i < 16; i++) { const a0 = TAU * i / 16, a1 = TAU * (i + 1) / 16; cara(gan, [[0, 0, 0], [0.32 * Math.cos(a0), 0, 0.32 * Math.sin(a0)], [0.32 * Math.cos(a1), 0, 0.32 * Math.sin(a1)], [0, 0, 0]], cMetalO, [0, -1, 0]); }
          for (let i = 0; i < 16; i++) { const a0 = TAU * i / 16, a1 = TAU * (i + 1) / 16; cara(gan, [[0, 1.12, 0], [0.6 * Math.cos(a0), 1.12, 0.6 * Math.sin(a0)], [0.6 * Math.cos(a1), 1.12, 0.6 * Math.sin(a1)], [0, 1.12, 0]], cConcF, [0, 1, 0]); }
          for (const s of [-1, 1]) tuboG(gan, [s * 0.62, 1.1, 0], [0, 1.5, 0], 0.03, cMetalO, 4, null);
          const chorro = nueva(); tuboG(chorro, [0, 0, 0], [0, -1, 0], 0.14, cConcF, 10, null);
          const sc = (m) => { m.scale.setScalar(M); return m; };
          G = { gR, car: sc(mk(car)), cab: sc(mk(cab)), gan: sc(mk(gan)), chorro: sc(mk(chorro)) };
        }
        // ---- el tambor de la mezcladora (gira) sobre su chasis
        const gM = grupo(); { const P = E(MEZ[0], MEZ[1], 0); gM.position.set(P[0], P[1], P[2]); gM.scale.setScalar(M); gM.rotation.set(0, r + 2.2, 0); }
        { const ch = nueva();
          bxL(ch, -1.1, 0.9, 0.42, 0.62, -0.35, 0.35, cMezO);
          for (const s of [-1, 1]) { tuboG(ch, [-0.2, 0.36, s * 0.62], [-0.2, 0.36, s * 0.78], 0.36, cLlanta, 14, cLlanta); tuboG(ch, [-0.2, 0.36, s * 0.78], [-0.2, 0.36, s * 0.8], 0.18, cMetal, 10, cMetal); }
          tuboG(ch, [-0.2, 0.36, -0.62], [-0.2, 0.36, 0.62], 0.04, cMetalO, 6, null);
          tuboG(ch, [0.9, 0.5, 0], [1.6, 0.25, 0], 0.05, cMetalO, 6, null); bxL(ch, 1.55, 1.7, 0, 0.3, -0.08, 0.08, cMetalO);
          bxL(ch, -1.1, -0.45, 0.62, 1.15, -0.4, 0.4, cMez, { tope: cMezO });
          for (const s of [-1, 1]) tuboG(ch, [0.1, 0.62, s * 0.42], [0.1, 1.25, s * 0.82], 0.05, cMezO, 6, null);
          mk(ch, gM); }
        const gTilt = grupo(gM); gTilt.position.set(0.1, 1.35, 0); gTilt.rotation.set(0, 0, 0.5);
        const gTam = grupo(gTilt);
        { const tm = nueva(), n = 18, prof = [[-0.75, 0.32], [-0.45, 0.72], [0.2, 0.75], [0.7, 0.42], [0.82, 0.4]];
          for (let j = 0; j + 1 < prof.length; j++) { const [x0, r0] = prof[j], [x1, r1] = prof[j + 1];
            for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n, am = (a0 + a1) / 2, col = (i % 6 === 0 ? cMezO : cMez).clone().multiplyScalar(j === 2 ? 0.92 : 1);
              cara(tm, [[x0, r0 * Math.cos(a0), r0 * Math.sin(a0)], [x1, r1 * Math.cos(a0), r1 * Math.sin(a0)], [x1, r1 * Math.cos(a1), r1 * Math.sin(a1)], [x0, r0 * Math.cos(a1), r0 * Math.sin(a1)]], col, [(r0 - r1) / Math.max(0.1, x1 - x0) * 0.5, Math.cos(am), Math.sin(am)]); } }
          for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n; cara(tm, [[-0.75, 0, 0], [-0.75, 0.32 * Math.cos(a0), 0.32 * Math.sin(a0)], [-0.75, 0.32 * Math.cos(a1), 0.32 * Math.sin(a1)], [-0.75, 0, 0]], cMezO, [-1, 0, 0]); }
          for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n; cara(tm, [[0.8, 0, 0], [0.8, 0.39 * Math.cos(a0), 0.39 * Math.sin(a0)], [0.8, 0.39 * Math.cos(a1), 0.39 * Math.sin(a1)], [0.8, 0, 0]], cConcF.clone().multiplyScalar(0.6), [1, 0, 0]); }
          for (let i = 0; i < 4; i++) { const a = TAU * i / 4; tuboG(tm, [-0.4, 0.74 * Math.cos(a), 0.74 * Math.sin(a)], [0.15, 0.77 * Math.cos(a), 0.77 * Math.sin(a)], 0.04, cMezO, 4, null); }
          mk(tm, gTam); }
        // ---- la carretilla (la empuja el obrero 5)
        const gC = grupo();
        { const cb = nueva();
          const Q = [[-0.55, 0.45, -0.32], [0.45, 0.45, -0.25], [0.45, 0.45, 0.25], [-0.55, 0.45, 0.32], [-0.75, 0.85, -0.42], [0.65, 0.85, -0.36], [0.65, 0.85, 0.36], [-0.75, 0.85, 0.42]];
          const cC = tonos.secundario.clone().lerp(tonos.medio, 0.4);
          for (const [q, nn] of [[[0, 1, 2, 3], [0, -1, 0]], [[0, 1, 5, 4], [0, 0, -1]], [[3, 2, 6, 7], [0, 0, 1]], [[1, 2, 6, 5], [1, 0, 0]], [[0, 3, 7, 4], [-1, 0, 0]]]) cara(cb, q.map((i) => Q[i]), cC, nn);
          cara(cb, [[-0.7, 0.78, -0.38], [0.6, 0.78, -0.32], [0.6, 0.78, 0.32], [-0.7, 0.78, 0.38]], cConcF, [0, 1, 0]);
          tuboG(cb, [0.75, 0.22, -0.07], [0.75, 0.22, 0.07], 0.22, cLlanta, 12, cLlanta);
          for (const s of [-1, 1]) { tuboG(cb, [0.75, 0.22, s * 0.08], [-1.35, 0.62, s * 0.3], 0.025, cMetalO, 4, null); tuboG(cb, [-0.45, 0.45, s * 0.28], [-0.5, 0.0, s * 0.3], 0.025, cMetalO, 4, null); }
          mk(cb, gC); }

        // ================= los obreros
        const NOB = clamp(p.obreros | 0, 0, 12);
        const um0 = hasM ? UM : null, uw0 = hasW ? UW : null;
        const toW = hasW ? [uw0 - HU - 2.6, -14] : [um0 + HU + 2, -14], toM = hasM ? [um0 + HU + 2.2, -15.5] : [uw0 - HU - 3, -12];
        const OB = [
          { u: 5.4, v: -0.4, mira: [MEZ[0], MEZ[1]], pose: "atender" },
          hasM ? { u: um0 - 2.5, v: -21, mira: [um0, -18], pose: "rastrillar", z: HM_TOP } : { u: -6, v: -14, mira: [0, -12], pose: "atender" },
          { anda: [[-7.8, -8.4], toW], vel: 1.0, f0: 0.1, pose: "cargar" },
          { u: -7, v: 1.05, mira: [-7, 2.2], pose: "atender" },
          { anda: [[5.4, -3.4], toM], vel: 0.9, f0: 0.45, pose: "empujar", carretilla: true },
          hasW ? { u: uw0 - HU - 1.05, v: -21.2, mira: [uw0, -21.2], pose: "atender", z: 4.08 } : { u: um0 + HU + 1, v: -20, mira: [um0, -20], pose: "atender" },
          hasW ? { u: uw0 + 2, v: VB0 + 0.85, mira: [uw0 + 2, VB0 - 2], pose: "atender", z: HW_TOP - 1.1 } : { u: 2, v: -18, mira: [0, -20], pose: "de_pie" },
          { anda: [[3.8, 5.0], [6.0, 2.6]], vel: 0.8, f0: 0.7, pose: "cargar" },
          { u: -36.2, v: 14.4, mira: [-38, 15.4], pose: "hablar" },
          hasM ? { u: um0 + 3, v: -17.2, mira: [um0 - 1, -19], pose: "rastrillar", z: HM_TOP } : { u: -3, v: -12, mira: [-6, -14], pose: "hablar" },
          hasM ? { u: um0 + HU + 0.9, v: -15.2, mira: [um0, -15.2], pose: "atender" } : { u: 4, v: -18, mira: [2, -18], pose: "atender" },
          { anda: [[-40, 20.6], [40, 20.6]], vel: 1.2, f0: 0.3, pose: "caminar" },
        ].slice(0, NOB);
        const camisas = [tonos.secundario.clone(), tonos.bien.clone(), tonos.mal.clone().lerp(tonos.muro, 0.3), lin(COL.costa || COL.secundario).multiplyScalar(0.85), tonos.medio.clone().lerp(tonos.muro, 0.3), tonos.muro.clone().multiplyScalar(0.8)];
        const flP = NOB ? ctx.flota("persona", NOB, { tamano: K * 1.2, lev: 0.03 * K, orden: 6, semilla: p.semilla % 991,
          color: (i) => camisas[i % camisas.length], pose: (i) => noche ? "de_pie" : OB[i].pose }) : null;
        const uPx = { value: 1 };
        let gL = null;
        if (noche && lamparas.length) {
          const n = lamparas.length, g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), aS = new Float32Array(n);
          lamparas.forEach(([u, v, z, s], i) => { pos.set(E(u, v, z), i * 3); aS[i] = s * M; });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aS", new THREE.BufferAttribute(aS, 1));
          const mat = new THREE.ShaderMaterial({ uniforms: { uPx, cA: { value: cLuz.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx; attribute float aS; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(aS * uPx / max(1e-3, -mv.z), 2.0, 72.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.55 * exp(-r * r * 5.0) + 0.35 * exp(-r * r * 40.0); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = 9; scene.add(m); gL = m;
        }
        // los destinos del bote: la losa de los marcos y la formaleta del muro del frente
        const DEST = [];
        if (hasM) DEST.push({ u: UM + 2, v: -18.5, z: HM_TOP });
        if (hasW) DEST.push({ u: UW - 2, v: VB0 + 0.2, z: HW_TOP + 0.1 });
        return { id: p.id, M, E, W2, ux, uy, r, mats, focoMat: pf ? pf.mat : null, noche, G, HG, DEST, gTam, gC, flP, OB, uPx, ph,
          GR, SISG, faseDe, YB: y0 + D * M };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      const s3 = (x) => { const v = clamp(x, 0, 1); return v * v * (3 - 2 * v); };
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo && m !== s.focoMat) m.uniforms.uBrillo.value = Math.max(1 + 0.3 * kb, m.uniforms.uBrillo.value > 1.9 ? 2 : 0);
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        const { E, r, noche } = s;
        // ---- m517: cada estructura se ladea con su fase: una cizalla por altura sobre el piso de la obra (hacia +u)
        for (const sn in s.GR) {
          const c = LADEO * s.faseDe(sn) / s.SISG[sn].H, cx = s.ux * c, cz = -s.uy * c;
          for (const m of s.GR[sn]) { m.matrix.set(1, cx, 0, -cx * s.YB, 0, 1, 0, 0, 0, cz, 1, -cz * s.YB, 0, 0, 0, 1); m.matrixWorldNeedsUpdate = true; }
        }
        // ---- la grúa: baja el bote junto a la mezcladora, lo sube, gira, corre el carro, lo baja, lo vacía y vuelve
        if (s.G && s.DEST.length) {
          const g = s.G, cyc = t / PER + s.ph / TAU, n = Math.floor(cyc), f = noche ? 0.95 : cyc - n;
          const dst = s.DEST[((n % s.DEST.length) + s.DEST.length) % s.DEST.length];
          const pick = Math.hypot(PICK[0] - GU, PICK[1] - GV), drop = Math.hypot(dst.u - GU, dst.v - GV);
          const a0 = Math.atan2(PICK[1] - GV, PICK[0] - GU), a1 = Math.atan2(dst.v - GV, dst.u - GU);
          let da = a1 - a0; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
          const HUP = s.HG - 6.5, hd = dst.z + 0.9;
          let a = 0, x = pick, h = HUP, vierte = 0;
          if (f < 0.1) h = HUP + (0 - HUP) * s3(f / 0.1);
          else if (f < 0.2) h = 0;
          else if (f < 0.32) h = HUP * s3((f - 0.2) / 0.12);
          else if (f < 0.55) { const q = s3((f - 0.32) / 0.23); a = q; x = pick + (drop - pick) * q; }
          else if (f < 0.63) { a = 1; x = drop; h = HUP + (hd - HUP) * s3((f - 0.55) / 0.08); }
          else if (f < 0.76) { a = 1; x = drop; h = hd; vierte = s3((f - 0.63) / 0.02) * (1 - s3((f - 0.74) / 0.02)); }
          else if (f < 0.84) { a = 1; x = drop; h = hd + (HUP - hd) * s3((f - 0.76) / 0.08); }
          else { const q = s3((f - 0.84) / 0.16); a = 1 - q; x = drop + (pick - drop) * q; }
          const phi = a0 + da * a;
          g.gR.rotation.set(0, r + phi, 0);
          const cu = GU + x * Math.cos(phi), cv = GV + x * Math.sin(phi);
          const Pc = E(cu, cv, s.HG + 0.8); g.car.position.set(Pc[0], Pc[1], Pc[2]); g.car.rotation.set(0, r + phi, 0);
          const topc = s.HG + 0.35, hg = h + 2.05, Lc = Math.max(0.1, topc - hg);
          const Pk = E(cu, cv, hg); g.cab.position.set(Pk[0], Pk[1], Pk[2]); g.cab.scale.set(s.M, s.M * Lc, s.M); g.cab.rotation.set(0, r + phi, 0);
          const Pg = E(cu, cv, h); g.gan.position.set(Pg[0], Pg[1], Pg[2]); g.gan.rotation.set(0, r + phi, 0);
          g.chorro.position.set(Pg[0], Pg[1], Pg[2]);
          g.chorro.scale.set(s.M, s.M * Math.max(1e-4, (h - dst.z) * vierte), s.M);
        }
        // ---- el tambor gira (de noche, quieto)
        s.gTam.rotation.set(noche ? 0 : t * 1.9, 0, 0);
        // ---- los obreros y la carretilla
        let carrito = null;
        if (s.flP) {
          s.OB.forEach((o, i) => {
            let u, v, du, dv, vel = 0, k = 1, z = null;
            if (noche) {
              k = i < 2 ? 1 : 0; u = -36.4 + i * 1.2; v = 14.2 + i * 0.4; du = i ? -1 : 1; dv = 0;
            } else if (o.anda) {
              const [A, B] = o.anda, Lr = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, per = 2 * Lr / o.vel + 5;
              const q = (((t / per + o.f0) % 1) + 1) % 1, pausa = 2.5 / per, ida = q < 0.5;
              const qq = clamp(((ida ? q : q - 0.5) - pausa / 2) / (0.5 - pausa), 0, 1);
              const P0 = ida ? A : B, P1 = ida ? B : A;
              u = P0[0] + (P1[0] - P0[0]) * qq; v = P0[1] + (P1[1] - P0[1]) * qq;
              du = (P1[0] - P0[0]) / Lr; dv = (P1[1] - P0[1]) / Lr; vel = qq > 0 && qq < 1 ? o.vel : 0;
              if (o.carretilla) carrito = [u, v, du, dv];
            } else {
              u = o.u; v = o.v; const l = Math.hypot(o.mira[0] - u, o.mira[1] - v) || 1; du = (o.mira[0] - u) / l; dv = (o.mira[1] - v) / l;
              if (o.z !== undefined) z = E(u, v, o.z)[1];
            }
            const [x, y] = s.W2(u, v);
            s.flP.poner(i, x, y, du * s.ux - dv * s.uy, du * s.uy + dv * s.ux, k, 0, vel, z === null ? null : { z });
          });
          s.flP.listo();
        }
        if (!carrito) carrito = [6.4, -4.4, 0.6, -0.8];
        { const [u, v, du, dv] = carrito, P = E(u + du * 1.25, v + dv * 1.25, 0);
          s.gC.position.set(P[0], P[1], P[2]); s.gC.scale.setScalar(s.M); s.gC.rotation.set(0, r + Math.atan2(dv, du), 0); }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
