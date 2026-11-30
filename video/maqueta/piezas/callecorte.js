// Pieza «callecorte» (ficha: callecorte.json; reglas: scripts/maqueta_tipos/callecorte.py): una cuadra de calle de ciudad
// GENÉRICA cortada de frente (esquema: sin escala ni profundidades reales, sin lugar real). Centrada en `lugar` y orientada
// por `rumbo` (u: a lo largo de la calle; v: a su izquierda; la CARA DEL CORTE es v = VC, del lado −v). METROS × `tamano`;
// z = altura sobre la calzada; el bloque de tierra baja D y se apoya en el suelo del mundo.
// - ARRIBA: acera del frente con los POSTES (cruceta, aisladores, bastidor, luminaria, un transformador), la MARAÑA de
//   cables (`cables`: de limpio a enredado, con rollos y cajas de empalme) y UNO medio caído; la calzada con sus carriles;
//   acera del fondo; CASAS y COMERCIOS genéricos (block con zócalo, puertas, ventanas con barrotes, losa con pretil y tinaco
//   o lámina; persiana y toldo en los comercios); ACOMETIDAS aéreas del poste a cada casa y, si se pide, UNA subterránea.
// - LA CUADRILLA (genérica, sin rótulo): camión con canasta, estabilizadores y conos; un trabajador en la canasta y otro
//   abajo. Con `retiro_desde`, el cable medio caído se suelta del poste y baja hasta el de abajo, que lo enrolla.
// - EN EL CORTE (`abierto`: cuánto se ve; lo anima también la fase «abrir»): capas genéricas; el TUBO de agua potable con
//   sus acometidas a las casas, una TOMA clandestina (abrazadera y manguera) y la FUGA (chorro y mancha húmeda); más hondo,
//   el COLECTOR de concreto genérico partido a la mitad, con su agua que corre (`colector_agua`: lluvia, negras o ambas),
//   los TRAGANTES que bajan a él (uno con basura atorada) y los drenajes de las casas.
// - CON VIDA: peatones, carros, el agua del colector, el chorro de la fuga, la lluvia que baja por los tragantes; de noche,
//   ventanas, luminarias y la baliza del camión.
// Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin); sin texto ni números. La misma geometría vive en callecorte.py.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const VC = -11, VAF = -8.5, VAB = 3.5, VFA = 7, VB = 23, D = 12, V_POSTE = -9, VCAR = [-5.5, 0.5];
  const Z_AGUA = -1.7, Z_COL = -7.6, R_AGUA = 0.42, RI = 1.5, RO = 1.85;
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const geo = (largo, postes, casas) => {
    const L = Math.max(30, Math.min(100, largo / 2)), P = Math.max(2, Math.min(8, postes | 0));
    const pu = []; for (let j = 0; j < P; j++) pu.push(-L + 6 + (2 * L - 12) * j / (P - 1));
    const n = Math.max(4, Math.min(16, casas | 0)), w = (2 * L - 8) / n, cu = [];
    for (let i = 0; i < n; i++) cu.push(-L + 4 + w * (i + 0.5));
    const nt = Math.max(2, Math.round(2 * L / 30)), tu = [];
    for (let k = 0; k < nt; k++) { let u = -L + 2 * L * (k + 0.5) / nt; for (const q of pu) if (Math.abs(u - q) < 3) u = q + (u >= q ? 3 : -3); tu.push(u); }
    const jA = Math.floor((P - 1) / 2), jB = Math.min(P - 1, jA + 1), iT = Math.max(0, Math.floor(n / 4) - 1), ut = cu[iT] + 1.5;
    return { L, pu, cu, w, tu, jA, jB, uc: (pu[jA] + pu[jB]) / 2, iT, ut, uf: ut + 3, iS: Math.max(0, n - 2) };
  };
  const Z_SUBE = -0.75;        // hasta dónde sube una acometida antes de entrar a la tierra, hacia su casa
  // la manguera de la toma clandestina (u = dónde muerde el tubo): sube de la abrazadera y se mete en la tierra
  const manguera = (u) => [[u, VC - 0.2, Z_AGUA + 0.45], [u - 0.25, VC - 0.28, Z_AGUA + 0.85], [u - 0.8, VC - 0.24, -0.95], [u - 1.4, VC - 0.12, -0.7], [u - 1.7, VC + 0.4, -0.6]];
  // lo que la pieza publica a sus eventos (m510: `fugar` y `abrircapa` ya no copian el radio del tubo, la subida de la
  // acometida ni la manguera). FASES que lee (ctx.fase): «abrir» (su tapa: la fracción del corte destapada desde −L) y, por
  // capa, «abrir_agua» y «abrir_colector» (las escribe `abrircapa`, cuyas láminas toman entonces el lugar de la tapa: la
  // pieza la quita y lo suyo de cada capa —la fuga que gotea— se ve solo en lo que esa capa lleva destapado)
  MAQ.CALLECORTE = { geo, VC, VAF, VAB, VFA, VB, D, V_POSTE, VCAR, Z_AGUA, Z_COL, R_AGUA, Z_SUBE, RI, RO, manguera };
  const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

  MAQ.PIEZAS.callecorte = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      const ico = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      // ---- los tonos (todos del estilo)
      const cAsf = tonos.asfalto.clone().lerp(tonos.calle, 0.35).multiplyScalar(oscuro ? 1.1 : 0.88);
      const cRaya = tonos.linea.clone().lerp(tonos.muro, 0.5), cAcera = tonos.pavimento.clone().lerp(tonos.muro, 0.3);
      const cBord = tonos.pavimento.clone().lerp(tonos.muro, 0.6).multiplyScalar(1.05), cLote = tonos.pavimento.clone().lerp(tonos.arena, 0.35).multiplyScalar(0.92);
      const cPatio = tonos.verde.clone().lerp(tonos.campo2, 0.4).multiplyScalar(oscuro ? 0.9 : 0.8);
      const cMuros = [tonos.muro.clone(), tonos.muro.clone().lerp(C("tierra_alta"), 0.25), tonos.muro.clone().lerp(C("costa"), 0.25),
        tonos.muro.clone().lerp(tonos.pavimento, 0.4), tonos.muro.clone().lerp(tonos.secundario, 0.18), tonos.muro.clone().lerp(tonos.verde, 0.18)];
      const cZoc = tonos.muro.clone().lerp(tonos.asfalto, 0.45), cLosa = tonos.pavimento.clone().lerp(tonos.muro, 0.5).multiplyScalar(0.88);
      const cLamina = tonos.techo.clone().lerp(tonos.linea, 0.25), cVidrio = tonos.agua.clone().lerp(tonos.linea, 0.45).multiplyScalar(oscuro ? 0.6 : 0.55);
      const cLuz = C("luces", "acento"), cAcento = C("acento");
      const cPuerta = C("tierra_alta").lerp(tonos.asfalto, 0.35).multiplyScalar(0.75), cHueco = tonos.linea.clone().lerp(tonos.asfalto, 0.5).multiplyScalar(0.45);
      const cMetal = tonos.linea.clone().lerp(tonos.pavimento, 0.35), cTanque = tonos.muro.clone().lerp(tonos.linea, 0.3).lerp(C("costa"), 0.12);
      const cToldo = [tonos.secundario.clone(), tonos.medio.clone().lerp(tonos.muro, 0.3), C("costa").lerp(tonos.muro, 0.3)];
      const cConcreto = tonos.pavimento.clone().lerp(tonos.muro, 0.35), cConcO = cConcreto.clone().multiplyScalar(0.72);
      const cPoste = tonos.pavimento.clone().lerp(tonos.muro, 0.5).multiplyScalar(oscuro ? 1.1 : 0.95);
      const cCable = tonos.linea.clone().lerp(tonos.asfalto, 0.55).multiplyScalar(oscuro ? 0.9 : 0.45);
      const cCable2 = cCable.clone().lerp(tonos.techo, 0.25);
      const cAisl = tonos.muro.clone().lerp(C("costa"), 0.2).multiplyScalar(1.1);
      const cAsfC = tonos.asfalto.clone().multiplyScalar(0.7), cGrava = tonos.pavimento.clone().lerp(tonos.arena, 0.45).multiplyScalar(0.8);
      const cRelleno = C("tierra_media").lerp(tonos.muro, 0.3).multiplyScalar(0.82), cTierra = C("tierra_alta").lerp(C("tierra_media"), 0.5).multiplyScalar(0.78);
      const cHumedo = cTierra.clone().lerp(tonos.agua, 0.35).multiplyScalar(0.62);
      const cPVC = tonos.agua.clone().lerp(tonos.pavimento, 0.5).lerp(C("costa"), 0.2).multiplyScalar(oscuro ? 1.25 : 1.05);
      const cManguera = tonos.secundario.clone().lerp(tonos.asfalto, 0.3), cAbraz = tonos.mal.clone().lerp(tonos.asfalto, 0.35);
      const cAguaL = tonos.agua.clone().lerp(C("costa"), 0.45).multiplyScalar(oscuro ? 1.6 : 1.1);
      const cNegra = tonos.agua.clone().lerp(C("tierra_media"), 0.6).multiplyScalar(oscuro ? 1.1 : 0.72);
      const cEspuma = tonos.muro.clone().lerp(tonos.agua, 0.3).multiplyScalar(oscuro ? 1.2 : 1.0);
      const cCamion = tonos.muro.clone().lerp(tonos.pavimento, 0.2).multiplyScalar(1.05), cCabina = tonos.secundario.clone().lerp(tonos.muro, 0.35);
      const cLlanta = tonos.asfalto.clone().multiplyScalar(0.55), cCono = tonos.medio.clone(), cCanasta = tonos.muro.clone().lerp(tonos.medio, 0.35);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.15).multiplyScalar(oscuro ? 1.2 : 0.82);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
      const cCarton = C("tierra_alta").lerp(tonos.arena, 0.4), cPlast = [C("costa").lerp(tonos.muro, 0.2), tonos.bien.clone().lerp(tonos.muro, 0.3), tonos.mal.clone().lerp(tonos.muro, 0.3)];
      const cLluvia = C("costa").lerp(tonos.agua, 0.35);

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const G = geo(p.largo_m, p.postes, p.casas), L = G.L, PU = G.pu, CU = G.cu, TU = G.tu;
        const y0 = ctx.suelo(p.x, p.y);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, z) => { const [x, y] = W2(u, v); return [x, y0 + (D + z) * M, -y]; };
        const Z = (z) => y0 + (D + z) * M;
        const wd = (du, dv, dz) => [du * ux - dv * uy, dz, -(du * uy + dv * ux)];
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const q = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (q(ix, iy) * (1 - sx) + q(ix + 1, iy) * sx) * (1 - sy) + (q(ix, iy + 1) * (1 - sx) + q(ix + 1, iy + 1) * sx) * sy;
        };
        const nueva = () => malla.nueva();
        const asf = nueva(), aceras = nueva(), corte = nueva(), solido = nueva(), equipo = nueva(), vidrio = nueva(), focos = nueva(), veg = nueva();
        const EL = [nueva(), nueva(), nueva(), nueva(), nueva()];     // 0 cables · 1 agua · 2 colector · 3 acometidas · 4 cuadrilla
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
          cara(acc, [P(u0, v1, z0), P(u0, v0, z0), P(u0, v0, z1), P(u0, v1, z1)], col, wd(-1, 0, 0));
          cara(acc, [P(u1, v0, z0), P(u1, v1, z0), P(u1, v1, z1), P(u1, v0, z1)], col, wd(1, 0, 0));
        };
        // un cilindro vertical (u, v) de z0 a z1
        const cilZ = (acc, u, v, z0, z1, R, n, col, tapa, R1) => {
          const Rb = R1 === undefined ? R : R1;
          for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n, am = (a0 + a1) / 2;
            cara(acc, [E(u + R * Math.cos(a0), v + R * Math.sin(a0), z0), E(u + R * Math.cos(a1), v + R * Math.sin(a1), z0),
              E(u + Rb * Math.cos(a1), v + Rb * Math.sin(a1), z1), E(u + Rb * Math.cos(a0), v + Rb * Math.sin(a0), z1)], col, wd(Math.cos(am), Math.sin(am), 0)); }
          if (tapa) { const Cc = E(u, v, z1);
            for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n;
              cara(acc, [Cc, E(u + Rb * Math.cos(a0), v + Rb * Math.sin(a0), z1), E(u + Rb * Math.cos(a1), v + Rb * Math.sin(a1), z1), Cc], tapa, [0, 1, 0]); } }
        };
        // un tubo a lo largo de u (de u0 a u1) en (v, z)
        const tuboU = (acc, u0, u1, v, z, R, n, col, tapa) => {
          for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n, am = (a0 + a1) / 2;
            cara(acc, [E(u0, v + R * Math.cos(a0), z + R * Math.sin(a0)), E(u1, v + R * Math.cos(a0), z + R * Math.sin(a0)),
              E(u1, v + R * Math.cos(a1), z + R * Math.sin(a1)), E(u0, v + R * Math.cos(a1), z + R * Math.sin(a1))], col, wd(0, Math.cos(am), Math.sin(am))); }
          if (tapa) for (const uu of [u0, u1]) { const Cc = E(uu, v, z);
            for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n;
              cara(acc, [Cc, E(uu, v + R * Math.cos(a0), z + R * Math.sin(a0)), E(uu, v + R * Math.cos(a1), z + R * Math.sin(a1)), Cc], tapa, wd(uu < 0 ? -1 : 1, 0, 0)); } }
        };
        // una barra entre dos puntos locales [u, v, z]
        const barra = (acc, a, b, R, col, n = 6) => {
          const A = E(...a), B = E(...b), d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, ax = d.map((x) => x / l);
          let p1 = Math.abs(ax[1]) < 0.9 ? [ax[2], 0, -ax[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
          const p2 = [ax[1] * p1[2] - ax[2] * p1[1], ax[2] * p1[0] - ax[0] * p1[2], ax[0] * p1[1] - ax[1] * p1[0]], rr = R * M;
          const o = (t) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
          for (let i = 0; i < n; i++) { const t0 = TAU * i / n, t1 = TAU * (i + 1) / n; cara(acc, [S(A, o(t0)), S(A, o(t1)), S(B, o(t1)), S(B, o(t0))], col, o((t0 + t1) / 2)); }
        };
        const poli = (acc, pts, R, col, n = 5) => { for (let i = 0; i + 1 < pts.length; i++) barra(acc, pts[i], pts[i + 1], R, col, n); };
        const colgar = (A, B, sag, n) => { const out = []; for (let i = 0; i <= n; i++) { const f = i / n; out.push([A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, A[2] + (B[2] - A[2]) * f - sag * 4 * f * (1 - f)]); } return out; };
        const solid = (acc, arr, P, rx, ry, rz, rot, col) => {
          const cr = Math.cos(rot), sr = Math.sin(rot), c = new THREE.Color();
          for (let i = 0; i < arr.length; i += 9) {
            const w = [];
            for (let j = 0; j < 9; j += 3) { const x = arr[i + j] * rx, y = arr[i + j + 1] * ry, z = arr[i + j + 2] * rz; w.push([P[0] + (x * cr - z * sr) * M, P[1] + y * M, P[2] + (x * sr + z * cr) * M]); }
            const e1 = [w[1][0] - w[0][0], w[1][1] - w[0][1], w[1][2] - w[0][2]], e2 = [w[2][0] - w[0][0], w[2][1] - w[0][1], w[2][2] - w[0][2]];
            let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
            const n = Math.hypot(nx, ny, nz) || 1; c.copy(col).multiplyScalar(sombra(nx / n, Math.abs(ny / n), nz / n));
            const q = acc.pos.length / 3;
            for (const x of w) { acc.pos.push(x[0], x[1], x[2]); acc.col.push(c.r, c.g, c.b); }
            acc.idx.push(q, q + 1, q + 2);
          }
        };
        const AGUA_COL = p.colector_agua || "ambas", LL = clamp(p.lluvia || 0, 0, 1);
        const conTragantes = AGUA_COL !== "negras", conCasas = AGUA_COL !== "lluvia";
        const cAguaC = AGUA_COL === "lluvia" ? cAguaL : AGUA_COL === "negras" ? cNegra : cAguaL.clone().lerp(cNegra, 0.55);

        // ================= el suelo de arriba: acera del frente, calzada, acera del fondo, lotes
        const S0 = 0.18;
        caja(aceras, -L, L, VC, VAF, -0.25, S0, cAcera, { frente: cConcreto });
        caja(asf, -L, L, VAF, VAB, -0.3, 0, cAsf, { frente: cAsfC });
        caja(aceras, -L, L, VAB, VFA, -0.25, S0, cAcera, {});
        caja(aceras, -L, L, VFA, VB, -0.25, 0.22, cLote, {});
        // bordillos con su arista clara, la raya de centro y las de orilla
        for (const vb of [VAF, VAB]) caja(equipo, -L, L, vb - 0.12, vb + 0.12, 0, S0 + 0.02, cBord, {});
        const VCEN = (VCAR[0] + VCAR[1]) / 2;
        for (let u = -L + 1; u < L - 3; u += 6) caja(equipo, u, u + 3, VCEN - 0.08, VCEN + 0.08, 0, 0.03, cRaya, {});
        for (const vb of [VAF + 0.5, VAB - 0.5]) caja(equipo, -L, L, vb - 0.06, vb + 0.06, 0, 0.025, cRaya.clone().multiplyScalar(0.8), {});
        // tapas de registro sobre el colector (acera del frente)
        for (let k = 0; k < 3; k++) { const u = -L + 2 * L * (k + 0.3) / 3; cilZ(equipo, u, VC + 1.0, S0, S0 + 0.03, 0.4, 14, cMetal.clone().multiplyScalar(0.6), cMetal.clone().multiplyScalar(0.55)); }

        // ================= el corte: las caras de tierra (frente con el colector partido, los cabos con sus tubos)
        const tonoTierra = (a, z, k) => {
          const b = 0.25 * (ruido(a, z, 3, k) - 0.5), g = 0.86 + 0.14 * ruido(a, z, 0.6, k + 1);
          let c;
          if (z > -0.32 + b * 0.2) c = cAsfC.clone();
          else if (z > -1.1 + b) c = cGrava.clone().multiplyScalar(0.9 + 0.2 * ruido(a, z, 0.25, k + 2));
          else if (z > -4.6 + 2 * b) c = cRelleno.clone().lerp(cTierra, liso(-3.6, -4.8, z));
          else c = cTierra.clone().multiplyScalar(0.9 + 0.1 * Math.sin(z * 2.1 + a * 0.05));
          return c.multiplyScalar(g);
        };
        const pasos = (a, b, d) => { const n = Math.max(1, Math.round((b - a) / d)), o = []; for (let i = 0; i <= n; i++) o.push(a + (b - a) * i / n); return o; };
        const ZF = [...pasos(-D, Z_COL - RO, 0.35), ...pasos(Z_COL + RO, -0.25, 0.3)];
        const ZFi = ZF.length - 1, gapI = pasos(-D, Z_COL - RO, 0.35).length - 1;
        { const US = pasos(-L, L, 1.0), q0 = corte.pos.length / 3, nu = US.length;
          ZF.forEach((z) => US.forEach((u) => {
            let c = tonoTierra(u, z, 3);
            const dF = Math.hypot((u - G.uf) / 2.4, (z - Z_AGUA) / 1.5);
            c.lerp(cHumedo, 0.85 * (1 - liso(0.5, 1.15, dF + 0.18 * (ruido(u, z, 0.7, 9) - 0.5))));
            const l = sombra(...(() => { const n = wd(0, -1, 0); return n; })());
            const P = E(u, VC, z); corte.pos.push(...P); corte.col.push(c.r * l, c.g * l, c.b * l); }));
          for (let j = 0; j < ZFi; j++) { if (j === gapI) continue;
            for (let i = 0; i < nu - 1; i++) { const a = q0 + j * nu + i, b = a + 1, c = a + nu, d = c + 1; corte.idx.push(a, b, c, b, d, c); } } }
        // los cabos (u = ±L): la tierra con el hueco del colector; el tubo de agua sale con su tapa
        for (const su of [-1, 1]) {
          const u = su * L, VS = pasos(VC, VB, 0.3), ZS = pasos(-D, -0.25, 0.3), q0 = corte.pos.length / 3, nv = VS.length, n = wd(su, 0, 0), l = sombra(...n);
          ZS.forEach((z) => VS.forEach((v) => { const c = tonoTierra(v + 50 * su, z, 5); const P = E(u, v, z); corte.pos.push(...P); corte.col.push(c.r * l, c.g * l, c.b * l); }));
          for (let j = 0; j < ZS.length - 1; j++) for (let i = 0; i < nv - 1; i++) {
            const vm = (VS[i] + VS[i + 1]) / 2, zm = (ZS[j] + ZS[j + 1]) / 2;
            if (Math.hypot(vm - VC, zm - Z_COL) < RO - 0.05) continue;
            const a = q0 + j * nv + i, b = a + 1, c = a + nv, d = c + 1; corte.idx.push(a, b, c, b, d, c); }
          // el anillo del colector en el cabo (media corona)
          for (let i = 0; i < 16; i++) { const a0 = Math.PI * i / 16, a1 = Math.PI * (i + 1) / 16;
            cara(EL[2], [E(u, VC + RI * Math.sin(a0), Z_COL + RI * Math.cos(a0)), E(u, VC + RO * Math.sin(a0), Z_COL + RO * Math.cos(a0)),
              E(u, VC + RO * Math.sin(a1), Z_COL + RO * Math.cos(a1)), E(u, VC + RI * Math.sin(a1), Z_COL + RI * Math.cos(a1))], cConcO, n); }
        }
        // la cara del fondo (v = VB), lisa
        cara(corte, [E(-L, VB, -D), E(L, VB, -D), E(L, VB, -0.25), E(-L, VB, -0.25)], cTierra, wd(0, 1, 0));

        // ================= el colector: media caña de concreto con juntas, sus cantos y el agua que corre
        const NT = 18;
        for (let i = 0; i < NT; i++) { const a0 = Math.PI * i / NT, a1 = Math.PI * (i + 1) / NT, am = (a0 + a1) / 2;
          const c = cConcreto.clone().multiplyScalar(0.62 + 0.25 * Math.sin(am));
          cara(EL[2], [E(-L, VC + RI * Math.sin(a0), Z_COL + RI * Math.cos(a0)), E(L, VC + RI * Math.sin(a0), Z_COL + RI * Math.cos(a0)),
            E(L, VC + RI * Math.sin(a1), Z_COL + RI * Math.cos(a1)), E(-L, VC + RI * Math.sin(a1), Z_COL + RI * Math.cos(a1))], c, wd(0, -Math.sin(am), -Math.cos(am))); }
        for (const s of [1, -1]) cara(EL[2], [E(-L, VC - 0.01, Z_COL + s * RI), E(L, VC - 0.01, Z_COL + s * RI), E(L, VC - 0.01, Z_COL + s * RO), E(-L, VC - 0.01, Z_COL + s * RO)], cConcreto, wd(0, -1, 0));
        for (let u = -L + 2.4; u < L - 1; u += 2.4) for (let i = 0; i < NT; i++) {
          const a0 = Math.PI * i / NT, a1 = Math.PI * (i + 1) / NT, R2 = RI - 0.05, am = (a0 + a1) / 2;
          cara(EL[2], [E(u - 0.07, VC + R2 * Math.sin(a0), Z_COL + R2 * Math.cos(a0)), E(u + 0.07, VC + R2 * Math.sin(a0), Z_COL + R2 * Math.cos(a0)),
            E(u + 0.07, VC + R2 * Math.sin(a1), Z_COL + R2 * Math.cos(a1)), E(u - 0.07, VC + R2 * Math.sin(a1), Z_COL + R2 * Math.cos(a1))], cConcO, wd(0, -Math.sin(am), -Math.cos(am)));
          caja(EL[2], u - 0.08, u + 0.08, VC - 0.02, VC + 0.01, Z_COL + RI, Z_COL + RO, cConcO, { sinTope: true });
          caja(EL[2], u - 0.08, u + 0.08, VC - 0.02, VC + 0.01, Z_COL - RO, Z_COL - RI, cConcO, { sinTope: true });
        }
        // el nivel del agua (ilustrativo: con lluvia el colector va lleno)
        const fill = AGUA_COL === "negras" ? 0.55 : Math.min(1.85, (AGUA_COL === "lluvia" ? 0.45 : 0.6) + 1.15 * LL);
        const zl = Z_COL - RI + RI * fill, cuerda = Math.sqrt(Math.max(0.01, RI * RI - (zl - Z_COL) * (zl - Z_COL)));
        const agua = nueva();
        cara(agua, [E(-L, VC - 0.005, zl), E(L, VC - 0.005, zl), E(L, VC + cuerda, zl), E(-L, VC + cuerda, zl)], cAguaC, [0, 1, 0]);
        cara(agua, [E(-L, VC - 0.03, Z_COL - RI), E(L, VC - 0.03, Z_COL - RI), E(L, VC - 0.03, zl), E(-L, VC - 0.03, zl)], cAguaC.clone().multiplyScalar(0.7), wd(0, -1, 0));
        // los drenajes de las casas (boca y tubo en la pared del fondo del colector)
        const DREN = [];
        if (conCasas) CU.forEach((u, i) => {
          const uu = u + 1.2 * (hz(i, 80) - 0.5), zz = Math.max(zl + 0.35, Z_COL + 0.25), vv = VC + Math.sqrt(Math.max(0.01, RI * RI - (zz - Z_COL) * (zz - Z_COL)));
          for (let k = 0; k < 14; k++) { const a0 = TAU * k / 14, a1 = TAU * (k + 1) / 14;
            cara(EL[2], [E(uu + 0.24 * Math.cos(a0), vv - 0.02, zz + 0.24 * Math.sin(a0)), E(uu + 0.24 * Math.cos(a1), vv - 0.02, zz + 0.24 * Math.sin(a1)),
              E(uu + 0.24 * Math.cos(a1), vv - 0.32, zz + 0.24 * Math.sin(a1)), E(uu + 0.24 * Math.cos(a0), vv - 0.32, zz + 0.24 * Math.sin(a0))], cConcO.clone().multiplyScalar(0.9), wd(Math.cos((a0 + a1) / 2), 0, Math.sin((a0 + a1) / 2))); }
          cara(EL[2], [E(uu - 0.2, vv - 0.33, zz - 0.2), E(uu + 0.2, vv - 0.33, zz - 0.2), E(uu + 0.2, vv - 0.33, zz + 0.2), E(uu - 0.2, vv - 0.33, zz + 0.2)], cHueco, wd(0, -1, 0));
          DREN.push([uu, vv - 0.33, zz - 0.12]);
        });

        // ================= los tragantes: rejilla en la cuneta, pozo hasta el colector; uno con basura atorada
        const TRAG = [];
        TU.forEach((u, k) => {
          caja(equipo, u - 0.55, u + 0.55, VAF + 0.08, VAF + 0.92, -0.05, 0.03, cHueco);
          for (let b = -0.45; b <= 0.46; b += 0.15) caja(equipo, u + b - 0.03, u + b + 0.03, VAF + 0.12, VAF + 0.88, 0.0, 0.05, cMetal);
          caja(equipo, u - 0.55, u + 0.55, VAF - 0.14, VAF - 0.1, 0.05, 0.14, cHueco);           // la boca en el bordillo
          const zf = conTragantes ? Z_COL + RO - 0.1 : -2.8;
          caja(EL[2], u - 0.6, u - 0.45, VC - 0.06, VC + 0.4, zf, -0.3, cConcreto, { sinTope: true });
          caja(EL[2], u + 0.45, u + 0.6, VC - 0.06, VC + 0.4, zf, -0.3, cConcreto, { sinTope: true });
          cara(EL[2], [E(u - 0.45, VC - 0.03, zf), E(u + 0.45, VC - 0.03, zf), E(u + 0.45, VC - 0.03, -0.3), E(u - 0.45, VC - 0.03, -0.3)], cHueco, wd(0, -1, 0));
          if (!conTragantes) barra(EL[2], [u, VC + 0.1, zf + 0.25], [u, VC + 1.2, zf + 0.25], 0.22, cConcO, 10);
          TRAG.push([u, zf]);
          if (k === 0) {             // la basura atorada: cartón, plástico y una llanta
            for (let j = 0; j < 7; j++) { const du = -0.5 + hz(j, 90), dv = 0.2 + 0.6 * hz(j, 91), c = j < 3 ? cCarton : cPlast[j % 3];
              const s = 0.12 + 0.12 * hz(j, 92), rot = TAU * hz(j, 93);
              solid(equipo, ico, E(u + du, VAF + dv, 0.06 + s * 0.4), s * 1.4, s * 0.5, s, rot, c); }
            for (let i = 0; i < 14; i++) { const a0 = TAU * i / 14, a1 = TAU * (i + 1) / 14, uu = u + 0.95, vv = VAF + 0.55;
              cara(equipo, [E(uu + 0.38 * Math.cos(a0), vv + 0.38 * Math.sin(a0), 0.02), E(uu + 0.38 * Math.cos(a1), vv + 0.38 * Math.sin(a1), 0.02),
                E(uu + 0.38 * Math.cos(a1), vv + 0.38 * Math.sin(a1), 0.24), E(uu + 0.38 * Math.cos(a0), vv + 0.38 * Math.sin(a0), 0.24)], cLlanta, wd(Math.cos(a0), Math.sin(a0), 0));
              cara(equipo, [E(uu + 0.38 * Math.cos(a0), vv + 0.38 * Math.sin(a0), 0.24), E(uu + 0.38 * Math.cos(a1), vv + 0.38 * Math.sin(a1), 0.24),
                E(uu + 0.2 * Math.cos(a1), vv + 0.2 * Math.sin(a1), 0.24), E(uu + 0.2 * Math.cos(a0), vv + 0.2 * Math.sin(a0), 0.24)], cLlanta.clone().multiplyScalar(1.2), [0, 1, 0]); }
          }
        });

        // ================= el agua potable: el tubo, sus acometidas a las casas, la toma clandestina y la fuga
        tuboU(EL[1], -L, L, VC, Z_AGUA, R_AGUA, 16, cPVC, cPVC.clone().multiplyScalar(0.8));
        for (let u = -L + 6; u < L - 1; u += 6) tuboU(EL[1], u - 0.12, u + 0.12, VC, Z_AGUA, R_AGUA + 0.05, 16, cPVC.clone().multiplyScalar(0.85), null);
        CU.forEach((u, i) => {
          const uu = u - 0.8, top = Z_AGUA + R_AGUA;
          tuboU(EL[1], uu - 0.16, uu + 0.16, VC, Z_AGUA, R_AGUA + 0.08, 14, cMetal, null);                 // la abrazadera de la acometida
          barra(EL[1], [uu, VC - 0.12, top], [uu, VC - 0.12, Z_SUBE], 0.09, cPVC, 10);
          barra(EL[1], [uu, VC - 0.12, Z_SUBE], [uu, VC + 0.5, Z_SUBE], 0.09, cPVC, 10);
          cilZ(EL[1], uu, VC - 0.12, -0.84, -0.66, 0.13, 10, cMetal, cMetal);
          // el contador frente a la casa (acera del fondo)
          caja(EL[1], u - 0.9, u - 0.4, VFA - 0.55, VFA - 0.1, S0, S0 + 0.12, cConcreto, { tope: cMetal.clone().multiplyScalar(0.7) });
        });
        // la toma clandestina: abrazadera improvisada y una manguera que sube y se mete en la tierra
        { const u = G.ut;
          tuboU(EL[1], u - 0.22, u + 0.22, VC, Z_AGUA, R_AGUA + 0.1, 14, cAbraz, cAbraz);
          poli(EL[1], manguera(u), 0.07, cManguera, 8); }
        // la fuga: el tubo roto (grieta) y su mancha húmeda (horneada en la cara)
        { const u = G.uf;
          cara(EL[1], [E(u - 0.35, VC - R_AGUA - 0.01, Z_AGUA - 0.05), E(u + 0.3, VC - R_AGUA - 0.01, Z_AGUA + 0.02), E(u + 0.3, VC - R_AGUA - 0.01, Z_AGUA + 0.08), E(u - 0.35, VC - R_AGUA - 0.01, Z_AGUA + 0.03)], cHueco, wd(0, -1, 0)); }

        // ================= las casas y los comercios (fachada en v = VFA; fondo hacia +v)
        const CASAS = [];
        const ventana = (u0, u1, z0, z1, k) => {
          const v = VFA - 0.04, on = noche && hz(k, 40) < 0.65;
          caja(solido, u0 - 0.1, u1 + 0.1, VFA - 0.12, VFA, z0 - 0.1, z1 + 0.1, cMuros[0].clone().multiplyScalar(1.12), { sinTope: false });
          cara(on ? focos : vidrio, [E(u0, v - 0.1, z0), E(u1, v - 0.1, z0), E(u1, v - 0.1, z1), E(u0, v - 0.1, z1)], on ? cLuz.clone().multiplyScalar(0.8 + 0.3 * hz(k, 41)) : cVidrio, wd(0, -1, 0));
          for (let b = 1; b < 4; b++) { const ub = u0 + (u1 - u0) * b / 4; barra(equipo, [ub, v - 0.16, z0], [ub, v - 0.16, z1], 0.025, cMetal, 4); }
          caja(solido, u0 - 0.15, u1 + 0.15, VFA - 0.25, VFA, z0 - 0.16, z0 - 0.06, cZoc, {});         // el alféizar
        };
        CU.forEach((uc, i) => {
          const hw = Math.min(G.w - 1.2, 13) * (0.85 + 0.15 * hz(i, 1)), u0 = uc - hw / 2, u1 = uc + hw / 2, hd = 8 + 3 * hz(i, 2);
          const pisos = hz(i, 3) < 0.45 ? 2 : 1, H = 3.1 * pisos, com = i % 3 === 1, col = cMuros[Math.floor(hz(i, 4) * cMuros.length) % cMuros.length].clone().multiplyScalar(0.92 + 0.14 * hz(i, 5));
          caja(solido, u0, u1, VFA, VFA + hd, 0.22, 0.7, cZoc, {});
          caja(solido, u0 + 0.05, u1 - 0.05, VFA + 0.05, VFA + hd, 0.7, H, col, { tope: cLosa });
          for (let f = 1; f < pisos; f++) caja(solido, u0 - 0.05, u1 + 0.05, VFA - 0.08, VFA + hd, 3.1 * f - 0.12, 3.1 * f + 0.1, col.clone().multiplyScalar(0.85), {});
          const lam = hz(i, 6) < 0.35;
          if (lam) {        // lámina a dos aguas con alero
            const hc = H + 1.3;
            cara(solido, [E(u0 - 0.4, VFA - 0.6, H), E(u1 + 0.4, VFA - 0.6, H), E(u1 + 0.4, VFA + hd / 2, hc), E(u0 - 0.4, VFA + hd / 2, hc)], cLamina, wd(0, -1, 2));
            cara(solido, [E(u0 - 0.4, VFA + hd + 0.4, H), E(u1 + 0.4, VFA + hd + 0.4, H), E(u1 + 0.4, VFA + hd / 2, hc), E(u0 - 0.4, VFA + hd / 2, hc)], cLamina.clone().multiplyScalar(0.9), wd(0, 1, 2));
            for (const uu of [u0, u1]) cara(solido, [E(uu, VFA, H), E(uu, VFA + hd, H), E(uu, VFA + hd / 2, hc), E(uu, VFA + hd / 2, hc)], col, wd(uu === u0 ? -1 : 1, 0, 0));
          } else {          // losa con pretil y tinaco
            caja(solido, u0, u1, VFA, VFA + 0.25, H, H + 0.8, col, {}); caja(solido, u0, u1, VFA + hd - 0.25, VFA + hd, H, H + 0.8, col, {});
            caja(solido, u0, u0 + 0.25, VFA, VFA + hd, H, H + 0.8, col, {}); caja(solido, u1 - 0.25, u1, VFA, VFA + hd, H, H + 0.8, col, {});
            cilZ(solido, u0 + 1.4 + (hw - 2.8) * hz(i, 7), VFA + hd - 1.6, H, H + 1.4, 0.6, 14, cTanque, cTanque.clone().multiplyScalar(0.9));
          }
          if (com) {        // el comercio: persiana a medio subir, interior, mostrador y toldo a rayas
            const a0 = u0 + 0.8, a1 = u1 - 0.8, zp = 1.6 + 0.6 * hz(i, 8), onI = noche;
            cara(onI ? focos : solido, [E(a0, VFA - 0.03, 0.22), E(a1, VFA - 0.03, 0.22), E(a1, VFA - 0.03, zp), E(a0, VFA - 0.03, zp)], onI ? cLuz.clone().multiplyScalar(0.55) : cHueco, wd(0, -1, 0));
            for (let z = zp; z < 2.75; z += 0.18) caja(solido, a0, a1, VFA - 0.1, VFA - 0.02, z, z + 0.15, cMetal.clone().multiplyScalar(0.9 + 0.08 * ((z * 7) % 1)), {});
            caja(solido, a0 + 0.4, a1 - 0.4, VFA + 0.3, VFA + 0.9, 0.22, 1.0, cPuerta, { tope: cVidrio });
            const ct = cToldo[i % cToldo.length], nS = Math.max(4, Math.round((a1 - a0) / 0.6));
            for (let s = 0; s < nS; s++) { const b0 = a0 - 0.2 + (a1 - a0 + 0.4) * s / nS, b1 = a0 - 0.2 + (a1 - a0 + 0.4) * (s + 1) / nS;
              cara(solido, [E(b0, VFA - 1.3, 2.45), E(b1, VFA - 1.3, 2.45), E(b1, VFA, 3.0), E(b0, VFA, 3.0)], s % 2 ? ct : cMuros[0], wd(0, -1, 1.6)); }
            if (pisos > 1) { ventana(u0 + 1.2, u0 + 3.0, 4.1, 5.4, i * 10 + 1); ventana(u1 - 3.0, u1 - 1.2, 4.1, 5.4, i * 10 + 2); }
          } else {          // la casa: puerta con marco y ventanas
            const ud = u0 + 1.2 + (hw - 3.6) * hz(i, 9);
            caja(solido, ud - 0.1, ud + 1.1, VFA - 0.1, VFA, 0.22, 2.35, cZoc, {});
            cara(solido, [E(ud, VFA - 0.12, 0.25), E(ud + 1.0, VFA - 0.12, 0.25), E(ud + 1.0, VFA - 0.12, 2.2), E(ud, VFA - 0.12, 2.2)], cPuerta, wd(0, -1, 0));
            const libres = [[u0 + 0.8, ud - 0.5], [ud + 1.6, u1 - 0.8]];
            for (const [a, b] of libres) if (b - a > 1.4) { const m = (a + b) / 2, ww = Math.min(2.2, b - a - 0.4); ventana(m - ww / 2, m + ww / 2, 1.1, 2.2, i * 10 + (a < ud ? 3 : 4)); }
            for (let f = 1; f < pisos; f++) for (let q = 0; q < 2; q++) { const m = u0 + hw * (q + 0.5) / 2; ventana(m - 1.0, m + 1.0, 3.1 * f + 1.0, 3.1 * f + 2.2, i * 10 + 5 + f * 2 + q); }
          }
          // muro de patio entre esta casa y la siguiente
          if (i < CU.length - 1) { const nx = CU[i + 1] - Math.min(G.w - 1.2, 13) / 2, g0 = u1 + 0.1, g1 = nx - 0.1;
            if (g1 - g0 > 0.4) caja(solido, g0, g1, VFA + 0.2, VFA + 0.45, 0.22, 2.2, cZoc.clone().lerp(cMuros[0], 0.5), {}); }
          // el mástil de la acometida en la fachada
          const am = u0 + 0.6, zm = H + (lam ? 0.2 : 0.8) + 0.9;
          barra(EL[3], [am, VFA - 0.15, H - 0.4], [am, VFA - 0.15, zm], 0.05, cMetal, 6);
          CASAS.push({ u: uc, am, zm, H });
        });
        // árboles en la acera del fondo, en su arriate
        for (let k = 0; k < Math.max(2, Math.round(L / 25)); k++) {
          const u = -L + 2 * L * (k + 0.5) / Math.max(2, Math.round(L / 25)) + 4, v = VAB + 1.2;
          caja(aceras, u - 0.6, u + 0.6, v - 0.6, v + 0.6, S0, S0 + 0.06, cPatio, {});
          const al = 5 + 2 * hz(k, 50), rc = 1.8 + 0.6 * hz(k, 51);
          cilZ(veg, u, v, S0, S0 + al * 0.5, 0.14, 8, cTronco, null);
          solid(veg, ico, E(u, v, S0 + al * 0.68), rc, al * 0.3, rc * 0.95, TAU * hz(k, 52), cCopa.clone().multiplyScalar(0.85 + 0.25 * hz(k, 53)));
        }

        // ================= los postes, la maraña de cables y las acometidas aéreas
        const HM = 8.75, HB = 7.35, luminarias = [];
        PU.forEach((u, j) => {
          cilZ(solido, u, V_POSTE, S0, 9.3, 0.19, 14, cPoste, cPoste, 0.12);
          caja(solido, u - 0.3, u + 0.3, V_POSTE - 0.3, V_POSTE + 0.3, S0, S0 + 0.25, cConcreto, {});
          caja(EL[0], u - 0.08, u + 0.08, V_POSTE - 1.0, V_POSTE + 1.0, HM - 0.25, HM - 0.1, cPoste.clone().multiplyScalar(0.85), {});
          for (const dv of [-0.85, 0, 0.85]) cilZ(EL[0], u, V_POSTE + dv, HM - 0.1, HM + 0.12, 0.06, 8, cAisl, cAisl);
          caja(EL[0], u - 0.05, u + 0.05, V_POSTE + 0.15, V_POSTE + 0.32, HB - 0.5, HB + 0.4, cMetal, {});
          for (const dz of [-0.3, 0, 0.3]) cilZ(EL[0], u, V_POSTE + 0.33, HB + dz - 0.07, HB + dz + 0.07, 0.07, 8, cAisl, cAisl);
          // la luminaria hacia la calle
          barra(solido, [u, V_POSTE, 7.9], [u, V_POSTE + 1.6, 8.2], 0.05, cMetal, 6);
          caja(solido, u - 0.25, u + 0.25, V_POSTE + 1.45, V_POSTE + 2.1, 8.05, 8.25, cMetal, {});
          luminarias.push([u, V_POSTE + 1.78, 7.98]);
          if (j === 1) { cilZ(EL[0], u, V_POSTE - 0.45, 6.2, 7.3, 0.36, 14, cMetal.clone().multiplyScalar(0.85), cMetal); barra(EL[0], [u, V_POSTE - 0.45, 7.3], [u, V_POSTE - 0.1, HM - 0.1], 0.03, cCable, 4); }
          if ((j === 0 || j === PU.length - 1)) { const s = j === 0 ? -1 : 1; barra(solido, [u, V_POSTE, 8.4], [u + s * 3.2, V_POSTE, S0], 0.025, cMetal, 4); caja(solido, u + s * 3.2 - 0.15, u + s * 3.2 + 0.15, V_POSTE - 0.15, V_POSTE + 0.15, S0, S0 + 0.12, cConcreto, {}); }
          // rollos y cajas de empalme en la maraña (cuantos más cables, más)
          if (hz(j, 60) < p.cables * 0.8) { const zr = 5.3 + 0.6 * hz(j, 61);
            for (let k = 0; k < 18; k++) { const a0 = TAU * k / 18, a1 = TAU * (k + 1) / 18;
              barra(EL[0], [u + 0.45 * Math.cos(a0), V_POSTE + 0.3, zr + 0.45 * Math.sin(a0)], [u + 0.45 * Math.cos(a1), V_POSTE + 0.3, zr + 0.45 * Math.sin(a1)], 0.05, cCable2, 4); } }
        });
        const caido = { j: G.jA };
        for (let j = 0; j + 1 < PU.length; j++) {
          const a = PU[j], b = PU[j + 1];
          for (const dv of [-0.85, 0, 0.85]) poli(EL[0], colgar([a, V_POSTE + dv, HM + 0.12], [b, V_POSTE + dv, HM + 0.12], 0.3, 10), 0.04, cCable, 4);
          for (const dz of [-0.3, 0, 0.3]) poli(EL[0], colgar([a, V_POSTE + 0.33, HB + dz], [b, V_POSTE + 0.33, HB + dz], 0.35, 10), 0.035, cCable, 4);
          const nT = Math.round(1 + 8 * clamp(p.cables, 0, 1));
          for (let k = 0; k < nT; k++) {
            if (j === caido.j && k === 0) continue;               // el medio caído va aparte (se mueve)
            const za = 5.0 + 1.6 * hz(j * 13 + k, 62), zb = 5.0 + 1.6 * hz(j * 13 + k + 1, 62), dv = -0.25 + 0.55 * hz(j * 13 + k, 63), sag = 0.3 + 1.1 * hz(j * 13 + k, 64);
            poli(EL[0], colgar([a, V_POSTE + dv, za], [b, V_POSTE + dv + 0.1 * (hz(k, 65) - 0.5), zb], sag, 12), 0.03 + 0.03 * hz(k, 66), k % 3 ? cCable : cCable2, 4);
            if (hz(j * 13 + k, 67) < 0.25 * p.cables) { const f = 0.3 + 0.4 * hz(k, 68), pu_ = a + (b - a) * f, pz = za + (zb - za) * f - sag * 4 * f * (1 - f);
              caja(EL[0], pu_ - 0.25, pu_ + 0.25, V_POSTE + dv - 0.12, V_POSTE + dv + 0.12, pz - 0.35, pz, cCable2.clone().multiplyScalar(1.3), {}); }
          }
        }
        // las acometidas aéreas: del bastidor del poste más cercano al mástil de cada casa; una sola subterránea
        const iS = p.acometida_subterranea ? G.iS : -1;
        CASAS.forEach((c, i) => {
          const pj = PU.reduce((m, q) => (Math.abs(q - c.u) < Math.abs(m - c.u) ? q : m), PU[0]);
          if (i === iS) {
            barra(EL[3], [pj + 0.24, V_POSTE - 0.15, 6.9], [pj + 0.24, V_POSTE - 0.15, S0], 0.07, cPVC.clone().multiplyScalar(0.8), 8);
            caja(EL[3], pj + 0.45, pj + 1.15, V_POSTE - 0.9, V_POSTE - 0.3, S0, S0 + 0.08, cConcreto, { tope: cMetal.clone().multiplyScalar(0.6) });
            barra(EL[3], [pj + 0.8, VC - 0.1, -0.3], [pj + 0.8, VC - 0.1, -0.95], 0.1, cPVC.clone().multiplyScalar(0.8), 10);
            barra(EL[3], [pj + 0.8, VC - 0.1, -0.95], [pj + 0.8, VC + 0.6, -0.95], 0.1, cPVC.clone().multiplyScalar(0.8), 10);
            caja(EL[3], c.am - 0.25, c.am + 0.25, VFA - 0.2, VFA, 0.9, 1.5, cMetal, {});
            return;
          }
          poli(EL[3], colgar([pj, V_POSTE + 0.33, HB - 0.3 + 0.3 * ((i % 3) - 1)], [c.am, VFA - 0.15, c.zm], 0.55, 10), 0.035, cCable, 4);
          caja(EL[3], c.am - 0.2, c.am + 0.2, VFA - 0.18, VFA, 1.3, 1.8, cMetal, {});        // el medidor
        });

        // ================= la cuadrilla: camión con canasta, estabilizadores y conos (genérico, sin rótulo)
        const CU4 = p.cuadrilla ? (() => {
          const ub = PU[G.jB], ut = ub - 6.5, v = VCAR[0] - 0.3, acc = EL[4];
          caja(acc, ut - 3.2, ut + 3.6, v - 1.1, v + 1.1, 0.9, 1.25, cMetal.clone().multiplyScalar(0.6), {});              // el chasis
          caja(acc, ut + 2.0, ut + 3.8, v - 1.15, v + 1.15, 1.25, 3.0, cCabina, {});                                          // la cabina
          cara(acc, [E(ut + 3.82, v - 1.0, 2.0), E(ut + 3.82, v + 1.0, 2.0), E(ut + 3.82, v + 1.0, 2.8), E(ut + 3.82, v - 1.0, 2.8)], cVidrio, wd(1, 0, 0));
          for (const s of [-1, 1]) cara(acc, [E(ut + 2.2, v + s * 1.16, 2.0), E(ut + 3.5, v + s * 1.16, 2.0), E(ut + 3.5, v + s * 1.16, 2.7), E(ut + 2.2, v + s * 1.16, 2.7)], cVidrio, wd(0, s, 0));
          caja(acc, ut - 3.3, ut + 1.9, v - 1.2, v + 1.2, 1.25, 2.3, cCamion, {});                                            // la caja de herramientas
          for (let k = 0; k < 4; k++) cara(acc, [E(ut - 3.1 + 1.25 * k, v - 1.21, 1.4), E(ut - 2.0 + 1.25 * k, v - 1.21, 1.4), E(ut - 2.0 + 1.25 * k, v - 1.21, 2.15), E(ut - 3.1 + 1.25 * k, v - 1.21, 2.15)], cCamion.clone().multiplyScalar(0.85), wd(0, -1, 0));
          for (const uw of [ut - 2.3, ut - 1.2, ut + 2.9]) for (const s of [-1, 1]) {
            const pts = []; for (let k = 0; k <= 14; k++) pts.push(TAU * k / 14);
            for (let k = 0; k < 14; k++) { const a0 = pts[k], a1 = pts[k + 1];
              cara(acc, [E(uw + 0.5 * Math.cos(a0), v + s * 1.0, 0.5 + 0.5 * Math.sin(a0)), E(uw + 0.5 * Math.cos(a1), v + s * 1.0, 0.5 + 0.5 * Math.sin(a1)),
                E(uw + 0.5 * Math.cos(a1), v + s * 1.32, 0.5 + 0.5 * Math.sin(a1)), E(uw + 0.5 * Math.cos(a0), v + s * 1.32, 0.5 + 0.5 * Math.sin(a0))], cLlanta, wd(Math.cos((a0 + a1) / 2), 0, Math.sin((a0 + a1) / 2)));
              cara(acc, [E(uw, v + s * 1.33, 0.5), E(uw + 0.5 * Math.cos(a0), v + s * 1.33, 0.5 + 0.5 * Math.sin(a0)), E(uw + 0.5 * Math.cos(a1), v + s * 1.33, 0.5 + 0.5 * Math.sin(a1)), E(uw, v + s * 1.33, 0.5)], cMetal, wd(0, s, 0)); } }
          for (const s of [-1, 1]) { barra(acc, [ut - 2.8, v + s * 1.1, 1.0], [ut - 2.8, v + s * 1.9, 0.05], 0.09, cMetal, 6); caja(acc, ut - 3.1, ut - 2.5, v + s * 1.9 - 0.3, v + s * 1.9 + 0.3, 0, 0.08, cMetal, {}); }
          cilZ(acc, ut - 2.4, v, 2.3, 2.8, 0.55, 14, cMetal, cMetal);                                                         // la torreta
          const codo = [ut - 2.4 + 2.6, v - 0.6, 5.2], canasta = [ub - 1.2, V_POSTE + 1.25, 5.4];
          barra(acc, [ut - 2.4, v, 2.8], codo, 0.2, cCamion, 8); barra(acc, codo, [canasta[0] - 0.3, canasta[1] + 0.3, canasta[2] + 0.5], 0.16, cCamion, 8);
          caja(acc, canasta[0] - 0.45, canasta[0] + 0.45, canasta[1] - 0.45, canasta[1] + 0.45, canasta[2], canasta[2] + 1.05, cCanasta, {});
          // la baliza y los conos
          caja(acc, ut + 2.6, ut + 3.2, v - 0.3, v + 0.3, 3.0, 3.18, cCono, {});
          const conos = [[ut - 5, v - 0.6], [ut - 5, v + 0.9], [ut + 5.5, v - 0.6], [ut + 5.5, v + 0.9]];
          for (const [cu_, cv] of conos) { caja(acc, cu_ - 0.22, cu_ + 0.22, cv - 0.22, cv + 0.22, 0, 0.05, cCono, {}); cilZ(acc, cu_, cv, 0.05, 0.72, 0.17, 12, cCono, null, 0.03); cilZ(acc, cu_, cv, 0.38, 0.5, 0.115, 12, cMuros[0], null, 0.09); }
          return { ub, ut, v, canasta, baliza: [ut + 2.9, v, 3.3] };
        })() : null;

        // ================= las mallas estáticas
        const mats = [], matEL = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        poner(corte, { desfase: 0 }, 2);
        poner(asf, { desfase: 1, textura: 0.4, sombra: 0.8 }, 2);
        poner(aceras, { desfase: 1, juntas: 1.5, textura: 0.25, sombra: 0.8 }, 2);
        poner(agua, { desfase: 2 }, 3);
        poner(solido, { desfase: 1, lejos: 0.4 }, 3);
        poner(equipo, { desfase: 2 }, 4);
        poner(vidrio, { desfase: 3 }, 4);
        poner(veg, {}, 3);
        const matFoc = poner(focos, { desfase: 3 }, 4); if (matFoc) matFoc.uniforms.uBrillo.value = 1.7;
        EL.forEach((acc, i) => { const m = poner(acc, { desfase: i === 2 ? 1 : 2 }, i === 2 ? 3 : 4); matEL.push(m); if (m) m.uniforms.cTinte.value.copy(cAcento); });

        // ================= lo que se mueve: el cable que se retira (malla viva), su rollo y la tapa del corte
        const NC = 18, NS = 5, cabG = new THREE.BufferGeometry(), cabPos = new Float32Array((NC + 1) * NS * 3), cabCol = new Float32Array((NC + 1) * NS * 3), cabIdx = [];
        for (let i = 0; i <= NC; i++) for (let k = 0; k < NS; k++) { const l = 0.75 + 0.35 * Math.cos(TAU * k / NS); cabCol.set([cCable2.r * l, cCable2.g * l, cCable2.b * l], (i * NS + k) * 3); }
        for (let i = 0; i < NC; i++) for (let k = 0; k < NS; k++) { const a = i * NS + k, b = i * NS + (k + 1) % NS, c = a + NS, d = b + NS; cabIdx.push(a, b, c, b, d, c); }
        cabG.setAttribute("position", new THREE.BufferAttribute(cabPos, 3)); cabG.setAttribute("color", new THREE.BufferAttribute(cabCol, 3)); cabG.setIndex(cabIdx);
        const matCab = malla.material({ desfase: 2 }); matCab.uniforms.cTinte.value.copy(cAcento);
        const mCab = new THREE.Mesh(cabG, matCab); mCab.frustumCulled = false; mCab.renderOrder = 4; scene.add(mCab);
        let mRollo = null;
        const uG = PU[G.jB] - 2.4, vG = VC + 1.3;
        if (CU4) { const acc = nueva(), c0 = E(uG + 0.7, vG, S0);
          for (let w = 0; w < 4; w++) for (let k = 0; k < 16; k++) { const a0 = TAU * k / 16, a1 = TAU * (k + 1) / 16, R = 0.32 + 0.03 * w, zz = S0 + 0.05 + 0.06 * w;
            barra(acc, [uG + 0.7 + R * Math.cos(a0), vG + R * Math.sin(a0), zz], [uG + 0.7 + R * Math.cos(a1), vG + R * Math.sin(a1), zz], 0.035, cCable2, 4); }
          for (let i = 0; i < acc.pos.length; i += 3) { acc.pos[i] -= c0[0]; acc.pos[i + 1] -= c0[1]; acc.pos[i + 2] -= c0[2]; }
          mRollo = malla.poner(acc, matCab, 4); mRollo.position.set(c0[0], c0[1], c0[2]); }
        // la tapa: un bloque de tierra delante de la cara que se corre de −L a +L según `abierto` (o la fase «abrir»)
        const TC = 0.75, tapaG = new THREE.BufferGeometry(), NZ = 16, tapPos = new Float32Array((NZ + 1) * 2 * 3 * 2 + 12 + 12), tapCol = new Float32Array(tapPos.length);
        const tIdx = [];
        { const nf = sombra(...wd(0, -1, 0)), nc = sombra(...wd(-1, 0, 0)), nt = sombra(0, 1, 0);
          for (let j = 0; j <= NZ; j++) { const z = -D + (D - 0.25) * j / NZ, c = tonoTierra(j * 7.3, z, 11);
            for (let s = 0; s < 2; s++) { tapCol.set([c.r * nf, c.g * nf, c.b * nf], ((j * 2 + s) * 3)); tapCol.set([c.r * nc, c.g * nc, c.b * nc], ((NZ + 1) * 2 + j * 2 + s) * 3); } }
          for (let j = 0; j < NZ; j++) { const a = j * 2, b = a + 1, c = a + 2, d = a + 3; tIdx.push(a, b, c, b, d, c); const o = (NZ + 1) * 2; tIdx.push(o + a, o + b, o + c, o + b, o + d, o + c); }
          const o2 = (NZ + 1) * 4; for (let k = 0; k < 4; k++) tapCol.set([cConcreto.r * nt, cConcreto.g * nt, cConcreto.b * nt], (o2 + k) * 3);
          tIdx.push(o2, o2 + 1, o2 + 2, o2 + 1, o2 + 3, o2 + 2); }
        tapaG.setAttribute("position", new THREE.BufferAttribute(tapPos.subarray(0, ((NZ + 1) * 4 + 4) * 3), 3));
        tapaG.setAttribute("color", new THREE.BufferAttribute(tapCol.subarray(0, ((NZ + 1) * 4 + 4) * 3), 3)); tapaG.setIndex(tIdx);
        const matTapa = malla.material({ desfase: 0 }); mats.push(matTapa);
        const mTapa = new THREE.Mesh(tapaG, matTapa); mTapa.frustumCulled = false; mTapa.renderOrder = 5; scene.add(mTapa);

        // los puntos vivos: chorro de la fuga, agua y basura que corre en el colector, goteo de los drenajes, lluvia en los tragantes, luces
        const uPx = { value: 1 }, uT = { value: 0 };
        const mkPts = (n, aditivo, color, orden) => {
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
          g.setAttribute("aS", new THREE.BufferAttribute(new Float32Array(n), 1)); g.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(n), 1));
          const mat = new THREE.ShaderMaterial({ uniforms: { uPx, cA: { value: color.clone() } }, transparent: true, depthWrite: false,
            blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending,
            vertexShader: "uniform float uPx; attribute float aS, aA; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.003 ? clamp(aS * uPx / max(1e-3, -mv.z), 1.5, 40.0) : 0.0; vA = aA; }",
            fragmentShader: sRGB + (aditivo
              ? "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.7 * vA * exp(-r * r * 4.0); gl_FragColor = vec4(srgb(cA) * a, a); }"
              : "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = vA * (1.0 - smoothstep(0.55, 1.0, r)); if (a < 0.01) discard; gl_FragColor = vec4(srgb(cA), a); }") });
          const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); return g;
        };
        const NCH = 46, NFL = Math.round(70 * L / 60), NDR = DREN.length * 5, NTR = LL > 0 && conTragantes ? TRAG.length * 10 : 0;
        const gAgua = mkPts(NCH + NDR + NTR, false, cAguaL, 9), gFl = mkPts(NFL, false, AGUA_COL === "lluvia" ? cEspuma : cNegra.clone().lerp(cCarton, 0.4), 9);
        const CH = []; for (let i = 0; i < NCH; i++) CH.push({ a: -0.9 + 1.8 * hz(i, 100), b: 0.6 + 1.6 * hz(i, 101), T: 0.7 + 0.5 * hz(i, 102), f0: hz(i, 103) });
        const FL = []; for (let i = 0; i < NFL; i++) FL.push({ f0: hz(i, 110), vel: 0.8 + 0.6 * hz(i, 111), v: 0.15 + (cuerda - 0.3) * hz(i, 112), s: 1.6 + 1.6 * hz(i, 113) });
        let gLuz = null; const LUCES = [];
        if (noche) { luminarias.forEach((q) => LUCES.push([E(...q), 1.4, 1])); }
        if (CU4) LUCES.push([E(...CU4.baliza), 0.8, -1]);
        if (LUCES.length) { gLuz = mkPts(LUCES.length, true, cLuz, 10); LUCES.forEach((l, i) => { gLuz.attributes.position.array.set(l[0], i * 3); gLuz.attributes.aS.array[i] = l[1] * M * 3; gLuz.attributes.aA.array[i] = noche ? 1 : 0; }); }
        // charcos de luz de las luminarias (de noche)
        if (noche) { const ch = nueva();
          luminarias.forEach(([u, v]) => { const q = ch.pos.length / 3, R = 5.5, n = 18, c0 = cLuz.clone().multiplyScalar(0.14), C0 = E(u, v + 1.2, 0.05); ch.pos.push(...C0); ch.col.push(c0.r, c0.g, c0.b);
            for (let k = 0; k < n; k++) { const Q = E(u + R * Math.cos(TAU * k / n), v + 1.2 + R * Math.sin(TAU * k / n), 0.05); ch.pos.push(...Q); ch.col.push(0, 0, 0); }
            for (let k = 0; k < n; k++) ch.idx.push(q, q + 1 + k, q + 1 + ((k + 1) % n)); });
          if (ch.idx.length) { const m = new THREE.Mesh(malla.geometria(ch), malla.material({ aditivo: true, desfase: 5 })); m.frustumCulled = false; m.renderOrder = 5; scene.add(m); } }
        // la lluvia
        let lluvia = null;
        if (LL > 0) {
          const ND = Math.round(400 + 1800 * LL), pos = [], at = [];
          for (let i = 0; i < ND; i++) {
            const u = -L + 2 + (2 * L - 4) * hz(i, 120), v = VC + 1 + (VB - VC - 2) * hz(i, 121), P = E(u, v, 0.1), T = E(u, v, 14 + 6 * hz(i, 122));
            for (const e of [0, 1]) { pos.push(P[0], P[1], P[2]); at.push(T[1] - P[1], hz(i, 123), e, 1.1 + 0.6 * hz(i, 124)); }
          }
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
          g.setAttribute("aF", new THREE.BufferAttribute(new Float32Array(at), 4));
          const mat = new THREE.ShaderMaterial({ uniforms: { uT, uM: { value: M }, cA: { value: cLluvia.clone() }, uA: { value: (noche ? 0.3 : 0.4) + 0.25 * LL } }, transparent: true, depthWrite: false,
            vertexShader: "uniform float uT, uM; attribute vec4 aF; varying float vA; void main(){ float a = fract(uT / aF.w + aF.y); vec3 p = position + vec3(0.0, aF.x * (1.0 - a) + aF.z * 0.7 * uM, 0.0); vA = smoothstep(0.0, 0.1, a) * (1.0 - smoothstep(0.85, 1.0, a)); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uA; varying float vA; void main(){ gl_FragColor = vec4(srgb(cA), uA * vA); }" });
          const m = new THREE.LineSegments(g, mat); m.frustumCulled = false; m.renderOrder = 10; scene.add(m); lluvia = mat;
        }

        // ================= la gente y los carros
        const NP = clamp(p.personas | 0, 0, 20);
        const camisas = [tonos.secundario.clone(), tonos.medio.clone(), tonos.bien.clone(), lin(COL.costa).multiplyScalar(0.85), tonos.mal.clone(), tonos.muro.clone().lerp(tonos.secundario, 0.5)];
        const GENTE = [];
        const com = CU.findIndex((u, i) => i % 3 === 1);
        if (NP >= 2 && com >= 0) { GENTE.push({ fijo: [CU[com] - 0.6, VFA - 1.6], dir: [0.4, -1], pose: "hablar" }); GENTE.push({ fijo: [CU[com] + 0.4, VFA - 2.1], dir: [-0.5, 0.8], pose: "gesticular" }); }
        if (NP >= 3) GENTE.push({ fijo: [(PU[0] + PU[1]) / 2, VC + 1.0], dir: [0.2, 1], pose: "de_pie" });
        while (GENTE.length < NP) { const q = GENTE.length, fr = q % 2 === 0;
          GENTE.push({ v: fr ? VC + 0.9 : VAB + 2.4, u0: -L + 3, u1: L - 3, f0: hz(q, 130), vel: 1.0 + 0.4 * hz(q, 131), pose: "caminar" }); }
        const flP = GENTE.length ? ctx.flota("persona", GENTE.length, { tamano: K * 1.2, lev: 0, orden: 6, semilla: p.semilla % 991,
          color: (q) => camisas[(q + p.semilla) % camisas.length], pose: (q) => GENTE[q].pose }) : null;
        const flW = CU4 ? ctx.flota("persona", 2, { tamano: K * 1.2, lev: 0, orden: 6, semilla: (p.semilla + 5) % 991, color: () => cCono.clone(),
          pose: (q) => (q === 0 ? { nombre: "empujar", alto: 1.55 } : { nombre: "empujar", alto: 1.0 }) }) : null;
        const carLibre1 = !CU4;
        const MOV = []; for (let k = 0; k < 4; k++) { const c1 = carLibre1 && k % 2 === 1; MOV.push({ v: c1 ? VCAR[0] : VCAR[1], s: c1 ? 1 : -1, f0: hz(k, 140), vel: 7 + 4 * hz(k, 141) }); }
        const PARK = []; for (let k = 0; k < 2; k++) { let u = -L + 2 * L * (0.3 + 0.45 * k) + 6 * (hz(k, 142) - 0.5); for (const tu of TU) if (Math.abs(u - tu) < 4) u = tu + 5; PARK.push([u, VAB - 1.15, hz(k, 143) < 0.5 ? 1 : -1]); }
        const flC = ctx.flota("carro", MOV.length + PARK.length, { tamano: K, lev: 0, orden: 5, semilla: p.semilla % 997, luces: noche });

        return { id: p.id, K, M, L, E, W2, Z, ux, uy, mats, matEL, matCab, matFoc, uPx, uT, lluvia, cabG, cabPos, mCab, mRollo, tapaG, tapPos, mTapa, NZ, TC,
          G, PU, CU4, uG, vG, gAgua, gFl, CH, FL, DREN, TRAG, NCH, zl, cuerda, gLuz, LUCES, noche, flP, flW, GENTE, flC, MOV, PARK, S0,
          abierto: clamp(p.abierto, 0, 1), retiro: p.retiro_desde === null || p.retiro_desde === undefined ? null : p.retiro_desde, LL };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m && m.uniforms && m.uniforms.uBrillo && m !== s.matFoc) m.uniforms.uBrillo.value = 1 + 0.3 * kb;
        // ---- `resaltar` con elemento: el tinte del acento sobre ese grupo
        const kE = [0, 0, 0, 0, 0];
        for (const e of ctx.cuadro.elementos[s.id] || []) if (e.i >= 0 && e.i < 5) kE[e.i] = Math.max(kE[e.i], clamp(e.k, 0, 1));
        s.matEL.forEach((m, i) => { if (!m) return; m.uniforms.uTinte.value = 0.7 * kE[i]; m.uniforms.uBrillo.value = (1 + 0.3 * kb) * (1 + 0.25 * kE[i]); });
        s.matCab.uniforms.uTinte.value = 0.7 * kE[0]; s.matCab.uniforms.uBrillo.value = 1 + 0.25 * kE[0];
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        const E = s.E, L = s.L;
        // ---- la tapa del corte
        // (la fase manda: «abrir» del evento; con fases POR CAPA —abrir_agua, abrir_colector— la tapa se va y cada capa se
        // ve en lo que su lámina lleva destapado: m510)
        const F = ctx.cuadro.fases && ctx.cuadro.fases[s.id], porCapa = !!F && ("abrir_agua" in F || "abrir_colector" in F);
        const fA = typeof ctx.fase === "function" ? ctx.fase(s.id, "abrir") : 0, kA = porCapa ? 1 : fA > 0 ? fA : s.abierto, uA = -L + 2 * L * kA;
        const uAgua = porCapa ? -L + 2 * L * (F.abrir_agua || 0) : uA;        // hasta dónde se ve la capa del agua
        s.mTapa.visible = kA < 0.999;
        if (s.mTapa.visible) {
          const P = s.tapPos, NZ = s.NZ, v0 = VC - s.TC;
          for (let j = 0; j <= NZ; j++) { const z = -D + (D - 0.25) * j / NZ;
            P.set(E(uA, v0, z), (j * 2) * 3); P.set(E(L, v0, z), (j * 2 + 1) * 3);
            const o = (NZ + 1) * 2; P.set(E(uA, VC + 0.02, z), (o + j * 2) * 3); P.set(E(uA, v0, z), (o + j * 2 + 1) * 3); }
          const o2 = (NZ + 1) * 4; P.set(E(uA, v0, -0.25), o2 * 3); P.set(E(L, v0, -0.25), (o2 + 1) * 3); P.set(E(uA, VC + 0.02, -0.25), (o2 + 2) * 3); P.set(E(L, VC + 0.02, -0.25), (o2 + 3) * 3);
          s.tapaG.attributes.position.needsUpdate = true;
        }
        const visto = (u) => (u < uAgua ? 1 : 0);
        // ---- el cable medio caído y su retiro (seek puro: todo de t)
        const ua = s.PU[s.G.jA], ub = s.PU[s.G.jB], A0 = [ua, V_POSTE + 0.05, 5.7], B0 = [ub, V_POSTE + 0.05, 5.7];
        const f = s.CU4 && s.retiro !== null ? liso(s.retiro, s.retiro + 8, t) : 0;
        const Gp = [s.uG, s.vG, s.S0 + 1.0], Hb = s.CU4 ? [s.CU4.canasta[0] - 0.1, s.CU4.canasta[1] - 0.55, s.CU4.canasta[2] + 1.45] : B0;
        const f1 = liso(0, 0.3, f), f2 = liso(0.3, 1, f);
        const lerp3 = (a, c, k) => [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k, a[2] + (c[2] - a[2]) * k];
        const A = lerp3(A0, Gp, f2), Bq = lerp3(lerp3(B0, Hb, f1), Gp, Math.pow(f2, 0.7)), sag = (3.2 * (1 - f2) + 0.2) * (1 - 0.3 * f1);
        const NC = 18, NS = 5, P = s.cabPos;
        const pts = []; for (let i = 0; i <= NC; i++) { const q = i / NC; pts.push([A[0] + (Bq[0] - A[0]) * q, A[1] + (Bq[1] - A[1]) * q, Math.max(s.S0 + 0.05, A[2] + (Bq[2] - A[2]) * q - sag * 4 * q * (1 - q))]); }
        const R = 0.05;
        for (let i = 0; i <= NC; i++) { const a = pts[Math.max(0, i - 1)], c = pts[Math.min(NC, i + 1)], du = c[0] - a[0], dz = c[2] - a[2], ln = Math.hypot(du, dz) || 1;
          for (let k = 0; k < NS; k++) { const th = TAU * k / NS, nv = Math.cos(th), nz = Math.sin(th);
            P.set(E(pts[i][0] - nz * R * dz / ln, pts[i][1] + nv * R, pts[i][2] + nz * R * du / ln), (i * NS + k) * 3); } }
        s.cabG.attributes.position.needsUpdate = true;
        s.mCab.visible = f < 0.985;
        if (s.mRollo) { const k = liso(0.35, 1, f); s.mRollo.visible = k > 0.01; s.mRollo.scale.setScalar(Math.max(0.01, k)); }
        // ---- los puntos de agua: chorro de la fuga, goteo de los drenajes, lluvia por los tragantes
        { const Pa = s.gAgua.attributes.position.array, Sa = s.gAgua.attributes.aS.array, Aa = s.gAgua.attributes.aA.array; let i = 0;
          const uf = s.G.uf, vis = visto(uf);
          for (const c of s.CH) { const q = ((c.f0 + t / c.T) % 1 + 1) % 1, dv = -0.1 - c.b * q, dz = c.a * q * 0.9 - 2.6 * q * q;
            Pa.set(E(uf + 0.35 * c.a * q, VC - R_AGUA + dv * 0.6, Z_AGUA + 0.05 + dz * 0.5), i * 3); Sa[i] = 0.12 * s.M; Aa[i] = vis * 0.9 * liso(0, 0.08, q) * (1 - liso(0.75, 1, q)); i++; }
          for (const d of s.DREN) for (let k = 0; k < 5; k++) { const q = ((k / 5 + t / 1.3) % 1 + 1) % 1, zz = d[2] + (s.zl - d[2]) * q * q, vv = d[1] - 0.35 * q;
            Pa.set(E(d[0], vv, zz), i * 3); Sa[i] = 0.1 * s.M; Aa[i] = visto(d[0]) * 0.8 * (1 - liso(0.85, 1, q)); i++; }
          if (s.LL > 0) for (const [u, zf] of s.TRAG) if (zf < -3) for (let k = 0; k < 10; k++) { const q = ((k / 10 + t / 1.1 + u * 0.01) % 1 + 1) % 1;
            Pa.set(E(u + 0.25 * Math.sin(k * 2.3), VC - 0.08, -0.4 + (zf + 0.2 + 0.4) * q), i * 3); Sa[i] = 0.12 * s.M; Aa[i] = visto(u) * s.LL * (1 - liso(0.9, 1, q)); i++; }
          while (i < Aa.length) Aa[i++] = 0;
          s.gAgua.attributes.position.needsUpdate = true; s.gAgua.attributes.aA.needsUpdate = true; s.gAgua.attributes.aS.needsUpdate = true; }
        // ---- lo que corre en el colector (espuma, basura chica)
        { const Pf = s.gFl.attributes.position.array, Sf = s.gFl.attributes.aS.array, Af = s.gFl.attributes.aA.array;
          s.FL.forEach((c, i) => { const q = ((c.f0 + t * c.vel / (2 * L)) % 1 + 1) % 1, u = -L + 2 * L * q;
            Pf.set(E(u, VC + c.v, s.zl + 0.04), i * 3); Sf[i] = c.s * 0.1 * s.M; Af[i] = visto(u) * 0.9 * liso(0, 0.03, q) * (1 - liso(0.97, 1, q)); });
          s.gFl.attributes.position.needsUpdate = true; s.gFl.attributes.aA.needsUpdate = true; s.gFl.attributes.aS.needsUpdate = true; }
        // ---- las luces: luminarias de noche y la baliza del camión (parpadea)
        if (s.gLuz) { const Al = s.gLuz.attributes.aA.array;
          s.LUCES.forEach((l, i) => { Al[i] = l[2] > 0 ? (s.noche ? 1 : 0) : (0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.cos(TAU * t * 1.4), 6)) * (s.noche ? 1 : 0.6); });
          s.gLuz.attributes.aA.needsUpdate = true; }
        // ---- la gente
        const dirW = (du, dv) => [du * s.ux - dv * s.uy, du * s.uy + dv * s.ux];
        if (s.flP) {
          s.GENTE.forEach((g, i) => {
            if (g.fijo) { const [x, y] = s.W2(g.fijo[0], g.fijo[1]), [dx, dy] = dirW(g.dir[0], g.dir[1]); s.flP.poner(i, x, y, dx, dy, 1, 0, 0, { z: s.Z(s.S0) }); return; }
            const Lg = g.u1 - g.u0, T = 2 * Lg / g.vel, q = ((t / T + g.f0) % 1 + 1) % 1, ida = q < 0.5;
            const u = ida ? g.u0 + Lg * q * 2 : g.u1 - Lg * (q - 0.5) * 2, [x, y] = s.W2(u, g.v), [dx, dy] = dirW(ida ? 1 : -1, 0);
            s.flP.poner(i, x, y, dx, dy, 1, 0, g.vel, { z: s.Z(s.S0) });
          });
          s.flP.listo();
        }
        if (s.flW) {
          const c = s.CU4.canasta, [x0, y0] = s.W2(c[0], c[1]), [dx0, dy0] = dirW(0.1, -1);
          s.flW.poner(0, x0, y0, dx0, dy0, 1, 0, 0, { z: s.Z(c[2] + 0.05) });
          const [x1, y1] = s.W2(s.uG - 0.2, s.vG - 0.4), [dx1, dy1] = dirW(0.6, 0.8);
          s.flW.poner(1, x1, y1, dx1, dy1, 1, 0, 0, { z: s.Z(s.S0) });
          s.flW.listo();
        }
        // ---- los carros
        s.MOV.forEach((c, i) => {
          const span = 2 * L, q = ((c.f0 + t * c.vel / span) % 1 + 1) % 1, u = c.s > 0 ? -L + span * q : L - span * q;
          const kk = clamp((L - 2 - Math.abs(u)) / 4, 0, 1), [x, y] = s.W2(u, c.v), [dx, dy] = dirW(c.s, 0);
          s.flC.poner(i, x, y, dx, dy, kk, 0, c.vel, { z: s.Z(0) });
        });
        s.PARK.forEach(([u, v, d], k) => { const [x, y] = s.W2(u, v), [dx, dy] = dirW(d, 0); s.flC.poner(s.MOV.length + k, x, y, dx, dy, 1, 0, 0, { z: s.Z(0) }); });
        s.flC.listo();
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
