// Pieza «colectortunel» (ficha: colectortunel.json; reglas: scripts/maqueta_tipos/colectortunel.py): un colector de concreto
// GENÉRICO visto por dentro (esquema: sin forma, material ni medidas reales). Un bloque de tierra centrado en `lugar` y
// orientado por `rumbo` (u: a lo largo del colector, sentido del agua; v: a su izquierda; el CORTE es v = VC, del lado −v).
// METROS × `tamano`; z = altura sobre el fondo del colector; el bloque baja hasta ZB y arriba, en ZT, va la calle.
// - DENTRO (a oscuras): fondo, pared y bóveda de concreto con juntas, manchas de humedad y GRIETAS; el agua turbia que corre.
// - DESDE ARRIBA: el pozo del TRAGANTE (partido por el corte) baja de la reja de la calle: deja pasar luz y, con `lluvia`,
//   un chorro azul; las DESCARGAS de las casas salen de la pared del fondo con su chorro pardo al mismo cauce.
// - MÁS ADELANTE: BASURA atorada (bolsas, ropa, zapatos, cartón, una llanta) que represa el agua (`basura`).
// - EL ROBOT de inspección (orugas, cámara que mira a un lado y otro, luz y cable) avanza por el fondo desde `robot_desde`:
//   su luz es lo único que alumbra el concreto, además de la que baja por el tragante.
// - ARRIBA: la calle con la reja, el bordillo, la acera, un poste de luz y casas genéricas; gente y carros; lluvia.
// `vista: "dentro"`: el colector CERRADO (perfil entero, sin corte, sin calle ni casas) para una cámara a la altura del
// agua; juntas en anillo por todo el arco, grietas a los dos lados, el pozo del tragante entero con el cielo arriba.
// `represa: false`: la basura se arrima contra el recodo de una boca lateral (pared del fondo) y el agua pasa libre.
// `robot_aspecto: "generico"`: cuerpo cerrado con faldón y una cámara al frente; sin orugas, faros, haz ni cable.
// `descargas_t`: cada boca empieza a descargar en su segundo (el chorro nace en la boca y baja; un golpe al abrir y su
// pluma parda que se suma a la corriente). `corriente` (0–1): la lámina se vuelve un flujo café con rayas y espuma que
// avanzan aguas abajo (+u), más rápido y más espeso. `pozo_luz`: el pozo de visita es el único foco: un haz cenital que
// alumbra el agua y las paredes a su alrededor; lo demás cae a lo oscuro.
// Seek puro (todo de t); sin colores escritos (ctx.tonos, ctx.COL, ctx.lin); sin texto ni números.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const B = 2.5, ZW = 2.0, T = 0.45, VC = -1.7, ZB = -1.3, ZT = 8.0, VS = VC + 0.45, VR = 5.0, VA = 7.2, VB = 15.0, V_ROBOT = 0.5;
  const RS = 0.55;                 // radio del pozo del tragante
  const SR = 1.3;                  // el robot, un poco mayor que uno real (esquema: que se lea)
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const zbov = (v) => { const w = Math.max(-B, Math.min(B, v)); return ZW + Math.sqrt(Math.max(0, B * B - w * w)); };
  const geo = (largo, descargas, basura, hasta, den) => {
    // den (vista dentro): el tragante y las descargas entre la cámara (aguas arriba) y la basura, donde se leen
    const L = Math.max(10, Math.min(60, largo / 2)), ut = den ? -0.15 * L : -0.5 * L, ub = 0.35 * L, n = Math.max(0, Math.min(4, descargas | 0)), du = [];
    for (let k = 0; k < n; k++) { let u = den ? -0.3 * L + 0.5 * L * (k + 0.5) / n : -0.85 * L + 1.05 * L * (k + 0.5) / n; if (Math.abs(u - ut) < 1.8) u = ut + (u >= ut ? 1.8 : -1.8); du.push(u); }
    const u0 = -L + 1.6, lim = basura > 0.05 ? ub - 2.3 : L - 2.0, h = hasta === undefined || hasta === null ? 1 : Math.max(0, Math.min(1, hasta));
    return { L, ut, ub, du, u0, u1: u0 + (lim - u0) * h };
  };
  const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

  MAQ.PIEZAS.colectortunel = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, hayDen = piezas.some((q) => q.vista === "dentro");
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      const ico = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      // lo de dentro, a oscuras; visto desde dentro, más claro (la luz es convención del dibujo: que se lea en el teléfono)
      const DK = hayDen ? (oscuro ? 0.62 : 0.52) * (noche ? 0.85 : 1) : (oscuro ? 0.34 : 0.26);
      // ---- los tonos (todos del estilo)
      const cConc = tonos.pavimento.clone().lerp(tonos.muro, 0.35), cConcD = cConc.clone().multiplyScalar(DK);
      const cJunta = cConcD.clone().multiplyScalar(0.62), cMancha = cConcD.clone().lerp(C("tierra_media"), 0.35).multiplyScalar(0.72);
      const cMusgo = cConcD.clone().lerp(tonos.verde, 0.35).multiplyScalar(0.8), cGrieta = tonos.asfalto.clone().multiplyScalar(0.18);
      const cDesc = cConc.clone().multiplyScalar(DK * 1.35);
      const cAsf = tonos.asfalto.clone().lerp(tonos.calle, 0.35).multiplyScalar(oscuro ? 1.1 : 0.88), cAsfC = tonos.asfalto.clone().multiplyScalar(0.7);
      const cAcera = tonos.pavimento.clone().lerp(tonos.muro, 0.3), cBord = tonos.pavimento.clone().lerp(tonos.muro, 0.6);
      const cRaya = tonos.linea.clone().lerp(tonos.muro, 0.5), cLote = tonos.pavimento.clone().lerp(tonos.arena, 0.35).multiplyScalar(0.92);
      const cGrava = tonos.pavimento.clone().lerp(tonos.arena, 0.45).multiplyScalar(0.8);
      const cRelleno = C("tierra_media").lerp(tonos.muro, 0.3).multiplyScalar(0.82), cTierra = C("tierra_alta").lerp(C("tierra_media"), 0.5).multiplyScalar(0.78);
      const cHondo = tonos.asfalto.clone().multiplyScalar(0.12);
      const cMetal = tonos.linea.clone().lerp(tonos.pavimento, 0.35), cReja = tonos.asfalto.clone().lerp(tonos.linea, 0.3).multiplyScalar(0.6);
      const cAguaL = tonos.agua.clone().lerp(C("costa"), 0.45).multiplyScalar(oscuro ? 1.6 : 1.15);
      const cNegra = tonos.agua.clone().lerp(C("tierra_media"), 0.62).multiplyScalar(oscuro ? 1.15 : 0.85);
      const cTurbia = cAguaL.clone().lerp(cNegra, hayDen ? 0.8 : 0.6).multiplyScalar(DK * (hayDen ? 0.7 : 0.85)), cTurbiaC = cTurbia.clone().multiplyScalar(0.75);
      const cEspuma = tonos.muro.clone().lerp(tonos.agua, 0.3).lerp(C("tierra_media"), 0.3);
      const cLuz = C("luces", "acento"), cAcento = C("acento"), cCielo = tonos.agua.clone().lerp(tonos.muro, 0.6);
      const cMuros = [tonos.muro.clone(), tonos.muro.clone().lerp(C("tierra_alta"), 0.25), tonos.muro.clone().lerp(C("costa"), 0.25),
        tonos.muro.clone().lerp(tonos.pavimento, 0.4), tonos.muro.clone().lerp(tonos.secundario, 0.18)];
      const cZoc = tonos.muro.clone().lerp(tonos.asfalto, 0.45), cLosa = tonos.pavimento.clone().lerp(tonos.muro, 0.5).multiplyScalar(0.88);
      const cVidrio = tonos.agua.clone().lerp(tonos.linea, 0.45).multiplyScalar(oscuro ? 0.6 : 0.55);
      const cPuerta = C("tierra_alta").lerp(tonos.asfalto, 0.35).multiplyScalar(0.75), cTanque = tonos.muro.clone().lerp(tonos.linea, 0.3);
      const cPoste = tonos.pavimento.clone().lerp(tonos.muro, 0.5).multiplyScalar(oscuro ? 1.1 : 0.95);
      const cPVC = tonos.agua.clone().lerp(tonos.pavimento, 0.5).lerp(C("costa"), 0.2).multiplyScalar(DK * 1.8);
      const cRobot = tonos.muro.clone().lerp(tonos.medio, 0.45).multiplyScalar(oscuro ? 1.0 : 0.9), cOruga = tonos.asfalto.clone().multiplyScalar(0.45);
      const cRobotG = tonos.muro.clone().lerp(tonos.linea, 0.15), cFaldon = tonos.asfalto.clone().lerp(tonos.pavimento, 0.3).multiplyScalar(0.7);
      const cLente = tonos.asfalto.clone().multiplyScalar(0.25), cCable = tonos.secundario.clone().lerp(tonos.asfalto, 0.25);
      const cBolsa = [tonos.asfalto.clone().multiplyScalar(0.5), C("costa").lerp(tonos.muro, 0.3), tonos.muro.clone().multiplyScalar(0.9), hayDen ? C("tierra_alta").lerp(tonos.muro, 0.35) : tonos.bien.clone().lerp(tonos.muro, 0.3)];
      const cRopa = [tonos.secundario.clone(), tonos.mal.clone().lerp(tonos.muro, 0.2), C("costa").multiplyScalar(0.8), tonos.medio.clone().lerp(tonos.muro, 0.3)];
      const cZapato = [tonos.asfalto.clone().multiplyScalar(0.55), C("tierra_alta").multiplyScalar(0.7), tonos.muro.clone()];
      const cCarton = C("tierra_alta").lerp(tonos.arena, 0.4), cLlanta = tonos.asfalto.clone().multiplyScalar(0.4), cLluvia = C("costa").lerp(tonos.agua, 0.35);

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const BAS = clamp(p.basura, 0, 1), LL = clamp(p.lluvia, 0, 1), GR = clamp(p.grietas, 0, 1);
        const DEN = p.vista === "dentro", REP = p.represa !== false, GEN = p.robot_aspecto === "generico";
        const CO = clamp(+p.corriente || 0, 0, 1), PL = !!p.pozo_luz, DT = Array.isArray(p.descargas_t) ? p.descargas_t.map((x) => (x === null || x === undefined || x === "" ? null : +x)) : [];
        const vc = DEN ? -B : VC, vs = DEN ? -0.7 : VS, VRB = DEN || !REP ? 0.15 : V_ROBOT;   // el borde del perfil, el pozo, el robot
        const G = geo(p.largo_m, p.descargas, BAS, p.robot_hasta, p.vista === "dentro"), L = G.L, UT = G.ut, UB = G.ub;
        const y0 = ctx.suelo(p.x, p.y);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const Ew = (u, v, z) => { const [x, y] = W2(u, v); return [x, y0 + (z - ZB) * M, -y]; };
        const wd = (du, dv, dz) => [du * ux - dv * uy, dz, -(du * uy + dv * ux)];
        const El = (u, v, z) => { const w = wd(u, v, z); return [w[0] * M, w[1] * M, w[2] * M]; };
        let E = Ew;                                   // las primitivas dibujan en el mundo o (robot) en su marco
        // el agua: más alta tras la basura (represa), más baja después
        const ZW0 = 0.42 + 0.12 * LL, DZB = REP ? 0.95 * BAS : 0;
        const zAgua = (u) => (!REP ? ZW0 : BAS > 0.05 && u > UB - 0.4 ? ZW0 * 0.7 : ZW0 + DZB * liso(UB - 16, UB - 0.6, u));
        // sin represa: la pila contra el recodo (pared del fondo, aguas arriba de la boca lateral) y el cauce libre
        const PU0 = UB - 1.9, PU1 = UB + 0.5, PV0 = B - 1.45, BOCA = [UB + 0.6, UB + 2.9];
        const enPila = (u, v) => !REP && BAS > 0.05 && u > PU0 - 0.2 && u < PU1 + 0.2 && v > PV0 - 0.15;
        const lejos0 = (u) => (DEN ? 0.5 + 0.5 * (1 - liso(0.45 * L, L, Math.abs(u))) : 1);      // el tubo se pierde en lo oscuro
        const SPZ = Math.max(4, 0.32 * L), fPozo = (u) => (PL ? 0.22 + 1.25 * Math.exp(-(((u - UT) / SPZ) ** 2)) : 1);   // pozo_luz: el único foco
        const lejos = (u) => lejos0(u) * fPozo(u);
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const q = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (q(ix, iy) * (1 - sx) + q(ix + 1, iy) * sx) * (1 - sy) + (q(ix, iy + 1) * (1 - sx) + q(ix + 1, iy + 1) * sx) * sy;
        };
        const nueva = () => malla.nueva();
        const tierra = nueva(), dentro = nueva(), agua = nueva(), calle = nueva(), solido = nueva(), equipo = nueva(), vidrio = nueva(), focos = nueva(), basura = nueva(), luzFija = nueva();
        // ---- primitivas (luz horneada)
        const cara = (acc, P, col, ref, k = 1) => {
          const [A, Bq, , Dd] = P, e1 = [Bq[0] - A[0], Bq[1] - A[1], Bq[2] - A[2]], e2 = [Dd[0] - A[0], Dd[1] - A[1], Dd[2] - A[2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
          if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const l = sombra(nx, ny, nz) * k, q = acc.pos.length / 3;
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
        const cilZ = (acc, u, v, z0, z1, R, n, col, tapa) => {
          for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n, am = (a0 + a1) / 2;
            cara(acc, [E(u + R * Math.cos(a0), v + R * Math.sin(a0), z0), E(u + R * Math.cos(a1), v + R * Math.sin(a1), z0),
              E(u + R * Math.cos(a1), v + R * Math.sin(a1), z1), E(u + R * Math.cos(a0), v + R * Math.sin(a0), z1)], col, wd(Math.cos(am), Math.sin(am), 0)); }
          if (tapa) { const Cc = E(u, v, z1);
            for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n;
              cara(acc, [Cc, E(u + R * Math.cos(a0), v + R * Math.sin(a0), z1), E(u + R * Math.cos(a1), v + R * Math.sin(a1), z1), Cc], tapa, [0, 1, 0]); } }
        };
        // un cilindro con su eje a lo largo de v (ruedas, tubos que salen de la pared)
        const cilV = (acc, u, v0, v1, z, R, n, col, tapa) => {
          for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n, am = (a0 + a1) / 2;
            cara(acc, [E(u + R * Math.cos(a0), v0, z + R * Math.sin(a0)), E(u + R * Math.cos(a1), v0, z + R * Math.sin(a1)),
              E(u + R * Math.cos(a1), v1, z + R * Math.sin(a1)), E(u + R * Math.cos(a0), v1, z + R * Math.sin(a0))], col, wd(Math.cos(am), 0, Math.sin(am))); }
          if (tapa) for (const vv of [v0, v1]) { const Cc = E(u, vv, z);
            for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n;
              cara(acc, [Cc, E(u + R * Math.cos(a0), vv, z + R * Math.sin(a0)), E(u + R * Math.cos(a1), vv, z + R * Math.sin(a1)), Cc], tapa, wd(0, vv === v0 ? -1 : 1, 0)); } }
        };
        const barra = (acc, a, b, R, col, n = 6) => {
          const A = E(...a), Bq = E(...b), d = [Bq[0] - A[0], Bq[1] - A[1], Bq[2] - A[2]], l = Math.hypot(...d) || 1, ax = d.map((x) => x / l);
          let p1 = Math.abs(ax[1]) < 0.9 ? [ax[2], 0, -ax[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
          const p2 = [ax[1] * p1[2] - ax[2] * p1[1], ax[2] * p1[0] - ax[0] * p1[2], ax[0] * p1[1] - ax[1] * p1[0]], rr = R * M;
          const o = (t) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
          for (let i = 0; i < n; i++) { const t0 = TAU * i / n, t1 = TAU * (i + 1) / n; cara(acc, [S(A, o(t0)), S(A, o(t1)), S(Bq, o(t1)), S(Bq, o(t0))], col, o((t0 + t1) / 2)); }
        };
        // un sólido irregular (icosaedro estirado) centrado en (u, v, z): bolsas, ropa
        const bulto = (acc, u, v, z, rx, ry, rz, rot, col, k = 1) => {
          const P = E(u, v, z), cr = Math.cos(rot + r), sr = Math.sin(rot + r), c = new THREE.Color();
          for (let i = 0; i < ico.length; i += 9) {
            const w = [];
            for (let j = 0; j < 9; j += 3) { const x = ico[i + j] * rx, y = ico[i + j + 1] * rz, zz = ico[i + j + 2] * ry; w.push([P[0] + (x * cr - zz * sr) * M, P[1] + y * M, P[2] + (-x * sr - zz * cr) * M]); }
            const e1 = [w[1][0] - w[0][0], w[1][1] - w[0][1], w[1][2] - w[0][2]], e2 = [w[2][0] - w[0][0], w[2][1] - w[0][1], w[2][2] - w[0][2]];
            let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
            const n = Math.hypot(nx, ny, nz) || 1; c.copy(col).multiplyScalar(sombra(nx / n, Math.abs(ny / n), nz / n) * k);
            const q = acc.pos.length / 3;
            for (const x of w) { acc.pos.push(x[0], x[1], x[2]); acc.col.push(c.r, c.g, c.b); }
            acc.idx.push(q, q + 1, q + 2);
          }
        };
        const pasos = (a, b, d) => { const n = Math.max(1, Math.round((b - a) / d)), o = []; for (let i = 0; i <= n; i++) o.push(a + (b - a) * i / n); return o; };
        const ZCUT = zbov(vc);                       // el techo del colector en el plano del corte
        const ZPZ = (v) => zbov(v);                  // donde el pozo entra a la bóveda

        // ================= la tierra: la cara del corte con el colector abierto y el pozo del tragante partido
        const tonoTierra = (a, z, k) => {
          const b = 0.25 * (ruido(a, z, 3, k) - 0.5), g = 0.86 + 0.14 * ruido(a, z, 0.6, k + 1);
          let c;
          if (z > ZT - 0.3 + b * 0.2) c = cAsfC.clone();
          else if (z > ZT - 1.0 + b) c = cGrava.clone().multiplyScalar(0.9 + 0.2 * ruido(a, z, 0.25, k + 2));
          else if (z > ZT - 3.8 + 2 * b) c = cRelleno.clone().lerp(cTierra, liso(ZT - 2.8, ZT - 4.0, z));
          else c = cTierra.clone().multiplyScalar(0.9 + 0.1 * Math.sin(z * 2.1 + a * 0.05));
          return c.multiplyScalar(g);
        };
        if (!DEN) { // los cortes en u: parejos, más los bordes del pozo
          const US = pasos(-L, L, Math.max(0.45, 2 * L / 170));
          for (const q of [UT - RS - 0.15, UT - 0.4, UT + 0.4, UT + RS + 0.15]) US.push(q);
          US.sort((a, b) => a - b);
          const UU = US.filter((u, i) => i === 0 || u - US[i - 1] > 0.05);
          const ZS = [...pasos(ZB, -T, 0.4), ...pasos(-T, 0, 0.45).slice(1), ...pasos(ZCUT, ZCUT + T, 0.45), ...pasos(ZCUT + T, ZT, 0.38).slice(1)];
          const lF = sombra(...wd(0, -1, 0));
          for (let j = 0; j + 1 < ZS.length; j++) { const z0 = ZS[j], z1 = ZS[j + 1], zm = (z0 + z1) / 2;
            if (zm > 0 && zm < ZCUT) continue;                                   // el hueco del colector
            for (let i = 0; i + 1 < UU.length; i++) { const u0 = UU[i], u1 = UU[i + 1], um = (u0 + u1) / 2, dP = Math.abs(um - UT);
              if (zm > ZCUT && dP < 0.4) continue;                               // el hueco del pozo
              let c;
              if ((zm < 0 && zm > -T) || (zm > ZCUT && zm < ZCUT + T) || (zm > ZCUT && dP < RS + 0.15)) c = cConc.clone().multiplyScalar(0.86 + 0.14 * ruido(um, zm, 0.5, 21));
              else c = tonoTierra(um, zm, 3);
              const q = tierra.pos.length / 3;
              for (const P of [Ew(u0, VC, z0), Ew(u1, VC, z0), Ew(u1, VC, z1), Ew(u0, VC, z1)]) { tierra.pos.push(...P); tierra.col.push(c.r * lF, c.g * lF, c.b * lF); }
              tierra.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
            } }
        }
        // los cabos (u = ±L): la tierra con el aro de concreto y el colector que sigue a oscuras
        const dentroDe = (v, z) => v > vc && v < B && z > 0 && z < zbov(v);
        const enAro = (v, z) => { if (v < vc - (DEN ? T : 0) || dentroDe(v, z)) return false; if (z < 0 && z > -T && Math.abs(v) < B + T) return true;
          if (DEN && v <= -B && v > -B - T && z < ZW) return true;
          if (v >= B && v < B + T && z < ZW) return true; const d = Math.hypot(v, z - ZW); return z >= ZW && d < B + T; };
        for (const su of [-1, 1]) {
          const u = su * L, VSx = DEN ? pasos(-B - T - 0.6, B + T + 0.6, 0.2) : pasos(VC, VB, 0.3), ZSx = DEN ? pasos(ZB, ZW + B + T + 0.6, 0.2) : pasos(ZB, ZT, 0.3), l = sombra(...wd(su, 0, 0));
          for (let j = 0; j + 1 < ZSx.length; j++) for (let i = 0; i + 1 < VSx.length; i++) {
            const vm = (VSx[i] + VSx[i + 1]) / 2, zm = (ZSx[j] + ZSx[j + 1]) / 2;
            let c = dentroDe(vm, zm) ? cHondo.clone().multiplyScalar(DEN ? 0.45 * lejos(u) : 1) : enAro(vm, zm) ? cConc.clone().multiplyScalar(0.9) : tonoTierra(vm + 40 * su, zm, 5);
            if (dentroDe(vm, zm) && zm < zAgua(u)) c = cTurbiaC.clone().multiplyScalar(0.5);
            const q = tierra.pos.length / 3, kk = dentroDe(vm, zm) ? 1 / l : 1;
            for (const P of [Ew(u, VSx[i], ZSx[j]), Ew(u, VSx[i + 1], ZSx[j]), Ew(u, VSx[i + 1], ZSx[j + 1]), Ew(u, VSx[i], ZSx[j + 1])]) { tierra.pos.push(...P); tierra.col.push(c.r * l * kk, c.g * l * kk, c.b * l * kk); }
            tierra.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
            if (DEN && dentroDe(vm, zm)) tierra.idx.push(q, q + 2, q + 1, q, q + 3, q + 2);   // visto desde dentro, mirando a cualquiera de los dos cabos
          }
        }
        if (!DEN) caja(tierra, -L, L, VB - 0.01, VB, ZB, ZT, cTierra.clone().multiplyScalar(0.8), { sinTope: true });

        // ================= dentro: el perfil (fondo, pared del fondo, bóveda hasta el corte) con juntas, manchas y musgo
        const PERF = [];                                             // [v, z, nv, nz] con la normal hacia dentro
        pasos(vc, B, 0.5).forEach((v) => PERF.push([v, 0, 0, 1]));
        pasos(0, ZW, 0.4).slice(1).forEach((z) => PERF.push([B, z, -1, 0]));
        const thC = Math.acos(Math.max(-1, vc / B));
        pasos(0, thC, thC / (DEN ? 28 : 14)).slice(1).forEach((th) => PERF.push([B * Math.cos(th), ZW + B * Math.sin(th), -Math.cos(th), -Math.sin(th)]));
        if (DEN) pasos(ZW, 0, 0.4).slice(1).forEach((z) => PERF.push([-B, z, 1, 0]));
        const JUNTA = 2.5, UJ = [];
        { const base = pasos(-L, L, 0.6); for (let uj = -L + JUNTA; uj < L - 0.2; uj += JUNTA) UJ.push(uj - 0.07, uj + 0.07); UJ.push(...base); UJ.sort((a, b) => a - b); }
        const UIN = UJ.filter((u, i) => i === 0 || u - UJ[i - 1] > 0.03);
        const esJunta = (u) => { const f = ((u + L) / JUNTA) % 1; return Math.min(f, 1 - f) * JUNTA < 0.07 && Math.abs(u) < L - 0.1; };
        const zMan = (u) => zAgua(u) + 0.28 + 0.1 * ruido(u, 0, 2.5, 31);
        for (let i = 0; i + 1 < UIN.length; i++) {
          const u0 = UIN[i], u1 = UIN[i + 1], um = (u0 + u1) / 2, jn = esJunta(um);
          for (let j = 0; j + 1 < PERF.length; j++) {
            const a = PERF[j], b = PERF[j + 1], vm = (a[0] + b[0]) / 2, zm = (a[1] + b[1]) / 2;
            let c = cConcD.clone().multiplyScalar(0.88 + 0.24 * ruido(um, vm + zm, 1.6, 33) + 0.06 * ruido(um, zm, 0.35, 34));
            if (zm > 0.01 && zm < zMan(um)) c.lerp(cMusgo, 0.65);
            else if (zm > 0.01 && zm < zMan(um) + 0.8) c.lerp(cMancha, 0.5 * (1 - (zm - zMan(um)) / 0.8));
            if (jn) c = cJunta.clone();
            c.multiplyScalar(lejos(um));
            const nn = wd(0, (a[2] + b[2]) / 2, (a[3] + b[3]) / 2), l = sombra(nn[0], Math.abs(nn[1]) * 0.6 + 0.3, nn[2]), q = dentro.pos.length / 3;
            for (const P of [Ew(u0, a[0], a[1]), Ew(u1, a[0], a[1]), Ew(u1, b[0], b[1]), Ew(u0, b[0], b[1])]) { dentro.pos.push(...P); dentro.col.push(c.r * l, c.g * l, c.b * l); }
            dentro.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
        }
        // las juntas en relieve (anillos) sobre la pared del fondo, donde se leen
        for (let uj = -L + JUNTA; uj < L - 0.2; uj += JUNTA) {
          caja(dentro, uj - 0.05, uj + 0.05, B - 0.05, B, zAgua(uj), ZW, cJunta.clone().multiplyScalar(lejos(uj)), { sinTope: true });
          if (DEN) { // el anillo sigue por la bóveda y baja por la pared de este lado: la junta se lee en el arco
            caja(dentro, uj - 0.05, uj + 0.05, -B, -B + 0.05, zAgua(uj), ZW, cJunta.clone().multiplyScalar(lejos(uj)), { sinTope: true });
            const cj = cJunta.clone().multiplyScalar(0.85 * lejos(uj));
            for (let k = 0; k < 18; k++) { const a0 = Math.PI * k / 18, a1 = Math.PI * (k + 1) / 18, rr = B - 0.035;
              barra(dentro, [uj, rr * Math.cos(a0), ZW + rr * Math.sin(a0)], [uj, rr * Math.cos(a1), ZW + rr * Math.sin(a1)], 0.045, cj, 4); } }
        }
        // las chorreras de las descargas en la pared (manchas oscuras debajo de cada boca)
        G.du.forEach((u) => { const q = dentro.pos.length / 3, c = cMancha.clone().multiplyScalar(0.6), l = sombra(...wd(0, -1, 0));
          for (const P of [Ew(u - 0.35, B - 0.015, zAgua(u)), Ew(u + 0.35, B - 0.015, zAgua(u)), Ew(u + 0.15, B - 0.015, 1.45), Ew(u - 0.15, B - 0.015, 1.45)]) { dentro.pos.push(...P); dentro.col.push(c.r * l, c.g * l, c.b * l); }
          dentro.idx.push(q, q + 1, q + 2, q, q + 2, q + 3); });

        // ================= las grietas: zigzag oscuro con el borde descascarado (pared del fondo y bóveda)
        const NGR = Math.round((DEN ? 12 : 9) * GR), GRIETAS = [];
        for (let g = 0; g < NGR; g++) {
          let u = -L + 2 + (2 * L - 4) * (g + 0.25 + 0.5 * hz(g, 50)) / Math.max(1, NGR);
          if (g === 0) u = -0.15 * L;
          let z = zAgua(u) + 0.35 + 0.6 * hz(g, 51), du = (hz(g, 52) - 0.5) * 0.5;
          const pts = [[u, z]];
          const n = 6 + Math.floor(5 * hz(g, 53));
          const lado = DEN && g % 3 === 1 ? -1 : 1, ztop = DEN ? ZW + B - 0.15 : ZW + 1.4;          // en el túnel cerrado, también de este lado y hasta la clave
          for (let k = 0; k < n; k++) { u += du + (hz(g * 31 + k, 54) - 0.5) * 0.55; z += (DEN ? 0.32 : 0.25) + 0.2 * hz(g * 31 + k, 55); pts.push([u, Math.min(z, ztop)]); }
          if (lado > 0) GRIETAS.push(pts);
          for (let k = 0; k + 1 < pts.length; k++) {
            const [ua, za] = pts[k], [ub2, zb] = pts[k + 1], w = 0.035 + 0.03 * (1 - k / n) + 0.02 * GR;
            const at = (uu, zz, dv) => { if (zz <= ZW) return Ew(uu, lado * (B - 0.02 - dv), zz); const th = Math.asin(Math.min(1, (zz - ZW) / B)); return Ew(uu, lado * (B - 0.02 - dv) * Math.cos(th), ZW + (B - 0.02 - dv) * Math.sin(th)); };
            const l = sombra(...wd(0, -1, 0)), q = dentro.pos.length / 3, cE = cDesc;
            for (const P of [at(ua - w * 2.2, za, 0.01), at(ub2 - w * 2.2, zb, 0.01), at(ub2 + w * 2.2, zb, 0.01), at(ua + w * 2.2, za, 0.01)]) { dentro.pos.push(...P); dentro.col.push(cE.r * l, cE.g * l, cE.b * l); }
            dentro.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
            const q2 = dentro.pos.length / 3;
            for (const P of [at(ua - w, za, 0.02), at(ub2 - w, zb, 0.02), at(ub2 + w, zb, 0.02), at(ua + w, za, 0.02)]) { dentro.pos.push(...P); dentro.col.push(cGrieta.r, cGrieta.g, cGrieta.b); }
            dentro.idx.push(q2, q2 + 1, q2 + 2, q2, q2 + 2, q2 + 3);
          }
        }

        // ================= el agua: la lámina (represada tras la basura) y su cara en el corte
        { const US = pasos(-L, L, 0.5), VSw = pasos(vc, B, 0.6), q0 = agua.pos.length / 3, nv = VSw.length;
          US.forEach((u) => VSw.forEach((v) => { const c = cTurbia.clone().multiplyScalar((0.9 + 0.2 * ruido(u, v, 1.4, 61)) * lejos(u)); const P = Ew(u, v, zAgua(u)); agua.pos.push(...P); agua.col.push(c.r, c.g, c.b); }));
          for (let i = 0; i + 1 < US.length; i++) for (let j = 0; j + 1 < nv; j++) { const a = q0 + i * nv + j, b = a + 1, c = a + nv, d = c + 1; agua.idx.push(a, c, b, b, c, d); }
          const lF = sombra(...wd(0, -1, 0));
          if (!DEN) for (let i = 0; i + 1 < US.length; i++) { const q = agua.pos.length / 3, c = cTurbiaC;
            for (const P of [Ew(US[i], VC + 0.005, 0), Ew(US[i + 1], VC + 0.005, 0), Ew(US[i + 1], VC + 0.005, zAgua(US[i + 1])), Ew(US[i], VC + 0.005, zAgua(US[i]))]) { agua.pos.push(...P); agua.col.push(c.r * lF, c.g * lF, c.b * lF); }
            agua.idx.push(q, q + 1, q + 2, q, q + 2, q + 3); } }

        // ================= las descargas de las casas: bocas de tubo con su collarín en la pared del fondo
        const ZD = G.du.map((u, i) => (DEN ? 1.7 + 0.15 * hz(i, 70) : 1.35 + 0.35 * hz(i, 70)));
        G.du.forEach((u, i) => { const zd = ZD[i], R = (DEN ? 0.24 : 0.16) + 0.05 * hz(i, 71);
          cilV(equipo, u, B - 0.32, B + 0.05, zd, R, 14, cPVC, null);
          cilV(equipo, u, B - 0.36, B - 0.3, zd, R + 0.04, 14, cPVC.clone().multiplyScalar(0.85), null);
          cilV(equipo, u, B - 0.31, B - 0.3, zd, R * 0.85, 14, cHondo, cHondo); });

        // ================= el pozo del tragante: medio cilindro partido por el corte, peldaños, y la reja en la calle
        { const n = DEN ? 28 : 22, a0 = DEN ? 0 : -Math.asin(Math.min(1, (VS - VC) / RS)), a1 = DEN ? TAU : Math.PI - a0;
          for (let i = 0; i < n; i++) { const t0 = a0 + (a1 - a0) * i / n, t1 = a0 + (a1 - a0) * (i + 1) / n, tm = (t0 + t1) / 2;
            const v0 = vs + RS * Math.sin(t0), v1 = vs + RS * Math.sin(t1), u0 = UT + RS * Math.cos(t0), u1 = UT + RS * Math.cos(t1);
            const nn = wd(-Math.cos(tm), -Math.sin(tm), 0), zb0 = ZPZ(v0) - 0.05, zb1 = ZPZ(v1) - 0.05, zs = pasos(0, 1, 1 / 10);
            for (let k = 0; k + 1 < zs.length; k++) { const f0 = zs[k], f1 = zs[k + 1], zz0 = zb0 + (ZT - 0.05 - zb0) * f0, zz1 = zb0 + (ZT - 0.05 - zb0) * f1;
              const c = cConc.clone().multiplyScalar((0.45 + 0.4 * f1) * (0.9 + 0.2 * ruido(tm * 3, zz0, 0.6, 81)));
              cara(dentro, [Ew(u0, v0, zz0), Ew(u1, v1, zb1 + (ZT - 0.05 - zb1) * f0), Ew(u1, v1, zb1 + (ZT - 0.05 - zb1) * f1), Ew(u0, v0, zz1)], c, nn); } }
          for (let z = (DEN ? zbov(vs) : ZCUT) + 0.6; z < ZT - 0.5; z += 0.45) barra(equipo, [UT - 0.22, vs + RS - 0.08, z], [UT + 0.22, vs + RS - 0.08, z], 0.025, cMetal, 5);
          if (DEN) { // el brocal en la bóveda (un aro de concreto) y, arriba, la reja contra el cielo (o la luminaria de noche)
            for (let k = 0; k < 24; k++) { const a0 = TAU * k / 24, a1 = TAU * (k + 1) / 24;
              barra(dentro, [UT + (RS + 0.06) * Math.cos(a0), vs + (RS + 0.06) * Math.sin(a0), zbov(vs + (RS + 0.06) * Math.sin(a0)) - 0.06],
                [UT + (RS + 0.06) * Math.cos(a1), vs + (RS + 0.06) * Math.sin(a1), zbov(vs + (RS + 0.06) * Math.sin(a1)) - 0.06], 0.07, cDesc.clone().multiplyScalar(1.15), 5); }
            const cAbre = (noche ? cLuz.clone().lerp(cCielo, 0.5).multiplyScalar(0.55) : cCielo.clone().multiplyScalar(1.25));
            caja(focos, UT - RS - 0.05, UT + RS + 0.05, vs - RS - 0.05, vs + RS + 0.05, ZT + 0.02, ZT + 0.06, cAbre, {});
            for (let k = 0; k < 7; k++) { const u = UT - RS + 0.07 + (2 * RS - 0.14) * k / 6; caja(equipo, u - 0.04, u + 0.04, vs - RS, vs + RS, ZT - 0.08, ZT + 0.01, cReja, {}); }
            caja(equipo, UT - RS - 0.1, UT + RS + 0.1, vs - RS - 0.1, vs - RS + 0.02, ZT - 0.3, ZT + 0.02, cConc, {});
            caja(equipo, UT - RS - 0.1, UT + RS + 0.1, vs + RS - 0.02, vs + RS + 0.1, ZT - 0.3, ZT + 0.02, cConc, {});
          }
        }

        // ================= arriba: la calle (con hueco para la reja), el bordillo, la acera, los lotes
        const S0 = 0.18;
        const UP = Math.min(L - 1, UT + 3.2), VP = VR + 0.5, LUMIN = [UP, VR - 1.6, ZT + 6.4], CASAS = [];
        if (!DEN) {
        const asf = (u0, u1, v0, v1) => caja(calle, u0, u1, v0, v1, ZT - 0.04, ZT, cAsf, { frente: cAsfC });
        asf(-L, UT - RS - 0.1, VC, VR); asf(UT + RS + 0.1, L, VC, VR); asf(UT - RS - 0.1, UT + RS + 0.1, VS + RS + 0.05, VR);
        // el marco y la reja del tragante (barras: deja pasar la luz y el agua)
        caja(equipo, UT - RS - 0.1, UT + RS + 0.1, VC, VC + 0.1, ZT - 0.3, ZT + 0.02, cConc, {});
        caja(equipo, UT - RS - 0.1, UT - RS, VC, VS + RS + 0.05, ZT - 0.3, ZT + 0.02, cConc, {});
        caja(equipo, UT + RS, UT + RS + 0.1, VC, VS + RS + 0.05, ZT - 0.3, ZT + 0.02, cConc, {});
        caja(equipo, UT - RS - 0.1, UT + RS + 0.1, VS + RS - 0.05, VS + RS + 0.05, ZT - 0.3, ZT + 0.02, cConc, {});
        for (let k = 0; k < 7; k++) { const u = UT - RS + 0.07 + (2 * RS - 0.14) * k / 6; caja(equipo, u - 0.035, u + 0.035, VC + 0.1, VS + RS - 0.05, ZT - 0.08, ZT + 0.01, cReja, {}); }
        caja(equipo, -L, L, VR - 0.12, VR + 0.12, ZT, ZT + S0 + 0.02, cBord, {});
        for (let u = -L + 1; u < L - 3; u += 6) caja(equipo, u, u + 3, (VC + VR) / 2 + 0.3 - 0.08, (VC + VR) / 2 + 0.3 + 0.08, ZT, ZT + 0.03, cRaya, {});
        caja(calle, -L, L, VR, VA, ZT - 0.02, ZT + S0, cAcera, {});
        caja(calle, -L, L, VA, VB, ZT - 0.02, ZT + 0.22, cLote, {});
        // el poste de luz junto al tragante
        cilZ(solido, UP, VP, ZT + S0, ZT + 6.8, 0.13, 12, cPoste, cPoste);
        barra(solido, [UP, VP, ZT + 6.6], [LUMIN[0], LUMIN[1], LUMIN[2] + 0.15], 0.05, cMetal, 6);
        caja(solido, LUMIN[0] - 0.35, LUMIN[0] + 0.35, LUMIN[1] - 0.15, LUMIN[1] + 0.15, LUMIN[2], LUMIN[2] + 0.18, cMetal, {});
        caja(noche ? focos : vidrio, LUMIN[0] - 0.28, LUMIN[0] + 0.28, LUMIN[1] - 0.1, LUMIN[1] + 0.1, LUMIN[2] - 0.04, LUMIN[2], noche ? cLuz : cVidrio, {});
        // las casas genéricas (block con zócalo, puerta, ventanas con marco, losa con pretil y tinaco)
        const NC = Math.max(2, Math.round(2 * L / 7.5)), wC = (2 * L - 2) / NC;
        for (let i = 0; i < NC; i++) {
          const u0 = -L + 1 + wC * i + 0.25, u1 = u0 + wC - 0.5, pis = hz(i, 90) < 0.45 ? 2 : 1, h = pis * 3.0 + 0.3, cM = cMuros[Math.floor(hz(i, 91) * cMuros.length)];
          const v0 = VA + 0.2, v1 = VB - 0.6, zb = ZT + 0.22;
          caja(solido, u0, u1, v0, v1, zb, zb + h, cM, { tope: cLosa });
          caja(solido, u0 - 0.02, u1 + 0.02, v0 - 0.02, v1, zb, zb + 0.5, cZoc, { sinTope: true });
          caja(solido, u0, u1, v0, v0 + 0.18, zb + h, zb + h + 0.45, cLosa, {});
          if (hz(i, 92) < 0.6) cilZ(solido, u1 - 1.2, v1 - 1.4, zb + h, zb + h + 1.1, 0.5, 14, cTanque, cTanque.clone().multiplyScalar(0.9));
          const ud = u0 + 0.9 + (u1 - u0 - 2.6) * hz(i, 93);
          caja(solido, ud - 0.08, ud + 1.08, v0 - 0.06, v0, zb, zb + 2.25, cPuerta.clone().lerp(cM, 0.3), { sinTope: true });
          caja(vidrio, ud, ud + 1.0, v0 - 0.07, v0 - 0.02, zb, zb + 2.15, cPuerta, { sinTope: true });
          for (let f = 0; f < pis; f++) for (let w = 0; w < 2; w++) {
            const uw = w === 0 ? (ud > (u0 + u1) / 2 ? u0 + 0.8 : u1 - 2.0) : (ud > (u0 + u1) / 2 ? u0 + 2.2 : u1 - 3.4);
            if (f === 0 && Math.abs(uw + 0.6 - (ud + 0.5)) < 1.2) continue;
            if (uw < u0 + 0.3 || uw + 1.2 > u1 - 0.3) continue;
            const zw = zb + 1.0 + 3.0 * f, lit = noche && hz(i * 7 + f * 2 + w, 94) < 0.7;
            caja(solido, uw - 0.07, uw + 1.27, v0 - 0.06, v0, zw - 0.07, zw + 1.17, cZoc, { sinTope: true });
            caja(lit ? focos : vidrio, uw, uw + 1.2, v0 - 0.07, v0 - 0.02, zw, zw + 1.1, lit ? cLuz.clone().multiplyScalar(0.85) : cVidrio, { sinTope: true });
          }
          CASAS.push([u0, u1]);
        }
        }

        // ================= la basura atorada: bolsas, ropa, zapatos, cartón y una llanta, contra el agua represada
        const HB = 0.45 + 1.0 * BAS, NB = Math.round(70 * BAS), FLOTA = [];
        // un zapato que se reconoce: suela, empeine, puntera, talón y la boca oscura (rot: hacia dónde apunta, en el plano u-v)
        const zapato = (acc, u, v, z, rot, col, sz) => {
          const du = Math.cos(rot), dv = Math.sin(rot), at = (d) => [u + du * d * sz, v + dv * d * sz];
          const cS = cConc.clone().lerp(tonos.muro, 0.6).multiplyScalar(DK * 1.9);
          bulto(acc, ...at(0), z, 0.17 * sz, 0.065 * sz, 0.028 * sz, rot, cS, 1);                       // la suela
          bulto(acc, ...at(-0.03), z + 0.05 * sz, 0.14 * sz, 0.058 * sz, 0.06 * sz, rot, col, 1);       // el empeine
          bulto(acc, ...at(0.1), z + 0.03 * sz, 0.07 * sz, 0.055 * sz, 0.04 * sz, rot, col.clone().multiplyScalar(1.15), 1);   // la puntera
          bulto(acc, ...at(-0.12), z + 0.075 * sz, 0.045 * sz, 0.05 * sz, 0.06 * sz, rot, col.clone().multiplyScalar(0.85), 1); // el talón
          bulto(acc, ...at(-0.06), z + 0.105 * sz, 0.05 * sz, 0.035 * sz, 0.012 * sz, rot, cHondo, 1);                         // la boca
        };
        // una bolsa anudada: el cuerpo, el nudo y las dos orejas
        const bolsa = (acc, u, v, z, s0, rot, col, k) => {
          bulto(acc, u, v, z, s0 * (1.05 + 0.2 * Math.sin(rot * 3)), s0 * 0.95, s0 * 0.85, rot, col, k);
          bulto(acc, u, v, z + s0 * 0.9, s0 * 0.22, s0 * 0.22, s0 * 0.2, rot, col.clone().multiplyScalar(0.85), k);
          for (const sg of [-1, 1]) bulto(acc, u + sg * 0.12 * s0 * Math.cos(rot), v + sg * 0.12 * s0 * Math.sin(rot), z + s0 * 1.12, s0 * 0.16, s0 * 0.07, s0 * 0.2, rot + sg * 0.5, col, k);
        };
        let PRENDA = null;
        if (BAS > 0.05 && !REP) {
          // la boca lateral (el recodo): un arco oscuro en la pared del fondo con su borde de concreto
          { const um = (BOCA[0] + BOCA[1]) / 2, rB = (BOCA[1] - BOCA[0]) / 2, zc = Math.min(0.85, ZW - rB - 0.02), vb = B - 0.02, cH = cHondo.clone().multiplyScalar(0.8);
            const arco = (k, n) => { const a = Math.PI * k / n; return [um + rB * Math.cos(a), zc + rB * Math.sin(a)]; };
            const q0 = dentro.pos.length / 3; dentro.pos.push(...Ew(um, vb, zc)); dentro.col.push(cH.r, cH.g, cH.b);
            for (let k = 0; k <= 20; k++) { const [uu, zz] = arco(k, 20); dentro.pos.push(...Ew(uu, vb, zz)); dentro.col.push(cH.r, cH.g, cH.b); }
            for (let k = 0; k < 20; k++) dentro.idx.push(q0, q0 + 1 + k, q0 + 2 + k);
            cara(dentro, [Ew(BOCA[0], vb, 0.02), Ew(BOCA[1], vb, 0.02), Ew(BOCA[1], vb, zc), Ew(BOCA[0], vb, zc)], cH, wd(0, -1, 0), 1);
            const cB = cDesc.clone().multiplyScalar(1.25);
            for (let k = 0; k < 20; k++) { const a = arco(k, 20), b = arco(k + 1, 20); barra(dentro, [a[0], vb - 0.04, a[1]], [b[0], vb - 0.04, b[1]], 0.09, cB, 5); }
            for (const uu of BOCA) barra(dentro, [uu, vb - 0.04, zAgua(uu) - 0.05], [uu, vb - 0.04, zc], 0.09, cB, 5); }
          // la pila contra la pared, aguas arriba de la boca: más alta contra el muro, baja hacia el cauce (no lo cierra)
          const HP = 0.35 + 0.7 * BAS, um0 = PU0 + 0.9;
          const alto = (u, v) => HP * Math.max(0, 1 - ((u - um0) / 1.5) ** 2) * (0.3 + 0.7 * liso(PV0, B - 0.2, v));
          const NBp = Math.round(46 * BAS);
          for (let i = 0; i < NBp; i++) {
            const u = PU0 + (PU1 - PU0) * hz(i, 100), v = PV0 + (B - 0.12 - PV0) * hz(i, 101), zt = alto(u, v), z = Math.max(zAgua(u) - 0.05, zAgua(u) - 0.1 + zt * (0.3 + 0.7 * hz(i, 102))), kind = hz(i, 103), rot = TAU * hz(i, 104);
            if (kind < 0.5) bolsa(basura, u, v, z, 0.2 + 0.12 * hz(i, 105), rot, cBolsa[i % cBolsa.length].clone(), DK * 1.6);
            else if (kind < 0.75) bulto(basura, u, v, z, 0.36 + 0.18 * hz(i, 105), 0.24 + 0.1 * hz(i, 106), 0.06, rot, cRopa[i % cRopa.length], DK * 1.5);
            else if (kind < 0.88) zapato(basura, u, v, z, rot, cZapato[i % cZapato.length].clone().multiplyScalar(DK * 1.7), 1.25);
            else caja(basura, u - 0.3, u + 0.3, v - 0.22, v + 0.22, z, z + 0.04, cCarton.clone().multiplyScalar(DK * 1.5), {});
          }
          // lo que se lee primero, al frente de la pila: dos zapatos, una bolsa blanca anudada y la llanta contra el muro
          zapato(basura, PU0 + 0.25, PV0 - 0.05, zAgua(PU0) + 0.02, 0.5, cZapato[1].clone().multiplyScalar(DK * 2.0), 1.6);
          zapato(basura, um0 - 0.1, PV0 + 0.35, zAgua(um0) - 0.1 + alto(um0, PV0 + 0.35) + 0.05, 2.3, cZapato[2].clone().multiplyScalar(DK * 1.9), 1.6);
          bolsa(basura, PU0 + 0.75, PV0 + 0.15, zAgua(PU0) + 0.2, 0.34, 0.8, tonos.muro.clone().multiplyScalar(0.95), DK * 1.8);
          bolsa(basura, um0 + 0.5, B - 0.45, zAgua(um0) + 0.45, 0.4, 2.0, cBolsa[0].clone(), DK * 1.8);
          { const uL = PU1 - 0.15, vL = B - 0.32, zL = 0.62, R0 = 0.44, R1 = 0.27, n = 20;
            for (let k = 0; k < n; k++) { const a0 = TAU * k / n, a1 = TAU * (k + 1) / n;
              barra(basura, [uL + R0 * Math.cos(a0), vL - 0.08 * Math.sin(a0), zL + R0 * Math.sin(a0)], [uL + R0 * Math.cos(a1), vL - 0.08 * Math.sin(a1), zL + R0 * Math.sin(a1)], (R0 - R1) / 2, cLlanta, 6); } }
          // la prenda que cuelga de una varilla salida del muro (se mece; malla propia en su marco)
          { const Uc = PU0 + 1.35, Vc = B - 0.5, Zc = 1.8, cV = cMetal.clone().lerp(C("tierra_alta"), 0.5).multiplyScalar(DK * 1.6);
            barra(equipo, [Uc, B + 0.02, Zc + 0.04], [Uc, Vc - 0.38, Zc + 0.02], 0.025, cV, 6);
            barra(equipo, [Uc, Vc - 0.38, Zc + 0.02], [Uc, Vc - 0.42, Zc + 0.12], 0.025, cV, 6);
            const acc = nueva(); E = El;
            const cP = cRopa[(p.semilla + 1) % cRopa.length].clone().multiplyScalar(DK * 1.8), NV = 8, NZ = 9, AN = 0.7, LA = 0.95;
            const ancho = (f) => (f < 0.28 ? AN / 2 : 0.21 + 0.02 * Math.sin(f * 9));         // mangas arriba, cuerpo abajo
            for (let j = 0; j < NZ; j++) for (let i = 0; i < NV; i++) {
              const f0 = j / NZ, f1 = (j + 1) / NZ, g0 = i / NV - 0.5, g1 = (i + 1) / NV - 0.5, w0 = ancho(f0), w1 = ancho(f1);
              if (Math.abs((g0 + g1) / 2) * AN > Math.min(w0, w1) + 0.01) continue;
              const P = (g, f, w) => { const vv = Math.max(-w, Math.min(w, g * AN)); return El(0.06 * Math.sin(g * 7 + f * 4) * f, vv, -LA * f); };
              const cc = cP.clone().multiplyScalar(0.82 + 0.18 * Math.cos(i * 1.9 + j * 0.4));
              cara(acc, [P(g0, f0, w0), P(g1, f0, w0), P(g1, f1, w1), P(g0, f1, w1)], cc, wd(-1, 0, 0), 1);
            }
            E = Ew;
            PRENDA = { acc, P0: Ew(Uc, Vc, Zc), eje: wd(0, 1, 0) };
          }
          for (let i = 0; i < Math.round(4 * BAS); i++) FLOTA.push({ u: PU0 - 0.4 - 1.2 * hz(i, 110), v: PV0 - 0.25 + 0.5 * hz(i, 111), s: 0.15 + 0.1 * hz(i, 112), f: TAU * hz(i, 113), c: i % 2 ? cBolsa[i % cBolsa.length] : cRopa[i % cRopa.length] });
        }
        if (BAS > 0.05 && REP) {
          const alto = (u, v) => HB * Math.max(0, 1 - ((u - UB) / 1.4) ** 2) * (0.75 + 0.25 * Math.cos((v - 0.3) * 0.9));
          for (let i = 0; i < NB; i++) {
            const u = UB + (hz(i, 100) - 0.5) * 2.4, v = vc + 0.15 + (B - vc - 0.3) * hz(i, 101), zt = alto(u, v), z = Math.max(0.08, zt * (0.25 + 0.75 * hz(i, 102))), kind = hz(i, 103), rot = TAU * hz(i, 104);
            if (kind < 0.42) bulto(basura, u, v, z, 0.22 + 0.2 * hz(i, 105), 0.2 + 0.15 * hz(i, 106), 0.18 + 0.12 * hz(i, 107), rot, cBolsa[i % cBolsa.length], DK * 1.4);
            else if (kind < 0.72) bulto(basura, u, v, z, 0.38 + 0.2 * hz(i, 105), 0.25 + 0.1 * hz(i, 106), 0.06, rot, cRopa[i % cRopa.length], DK * 1.4);
            else if (kind < 0.9) { const c = cZapato[i % cZapato.length].clone().multiplyScalar(DK * 1.5), sg = rot < Math.PI ? 1 : -1;
              caja(basura, u - 0.15, u + 0.15, v - 0.06, v + 0.06, z, z + 0.08, c, { tope: c.clone().multiplyScalar(0.8) }); caja(basura, u + (sg > 0 ? -0.15 : 0.02), u + (sg > 0 ? -0.02 : 0.15), v - 0.055, v + 0.055, z + 0.08, z + 0.17, c, {}); }
            else caja(basura, u - 0.3, u + 0.3, v - 0.22, v + 0.22, z, z + 0.04, cCarton.clone().multiplyScalar(DK * 1.4), {});
          }
          // una llanta medio hundida en la pila
          { const uL = UB - 0.5, vL = 1.0, zL = 0.35, R0 = 0.42, R1 = 0.26, n = 18;
            for (let k = 0; k < n; k++) { const a0 = TAU * k / n, a1 = TAU * (k + 1) / n;
              barra(basura, [uL + R0 * Math.cos(a0) * 0.8, vL, zL + R0 * Math.sin(a0)], [uL + R0 * Math.cos(a1) * 0.8, vL, zL + R0 * Math.sin(a1)], (R0 - R1) / 2, cLlanta, 6); } }
          // lo que flota antes de la pila (se mece, no avanza)
          for (let i = 0; i < Math.round(8 * BAS); i++) FLOTA.push({ u: UB - 1.8 - 6 * hz(i, 110), v: vc + 0.4 + (B - vc - 0.8) * hz(i, 111), s: 0.15 + 0.12 * hz(i, 112), f: TAU * hz(i, 113), c: i % 2 ? cBolsa[i % cBolsa.length] : cRopa[i % cRopa.length] });
        }

        // ================= la luz fija del tragante: un cono que baja de la reja al agua y su charco
        const kCielo = (noche ? 0.45 : 1.0) * (PL ? 0.55 : 1), cRayo = (noche ? cLuz.clone().lerp(cCielo, 0.4) : cCielo.clone());
        { const n = 18, zt = ZT - 0.1, zf = zAgua(UT) + 0.02;
          for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n, q = luzFija.pos.length / 3, R0 = RS * 0.8, R1 = DEN ? (PL ? 1.25 : 1.2) : 1.5;
            const ct = cRayo.clone().multiplyScalar((DEN ? 0.16 : 0.1) * kCielo), cb = cRayo.clone().multiplyScalar(0.03 * kCielo);
            for (const [P, c] of [[Ew(UT + R0 * Math.cos(a0), vs + R0 * Math.sin(a0), zt), ct], [Ew(UT + R0 * Math.cos(a1), vs + R0 * Math.sin(a1), zt), ct],
              [Ew(UT + R1 * Math.cos(a1), Math.max(vc + 0.02, vs + 0.3 + R1 * Math.sin(a1)), zf), cb], [Ew(UT + R1 * Math.cos(a0), Math.max(vc + 0.02, vs + 0.3 + R1 * Math.sin(a0)), zf), cb]]) { luzFija.pos.push(...P); luzFija.col.push(c.r, c.g, c.b); }
            luzFija.idx.push(q, q + 1, q + 2, q, q + 2, q + 3); }
          const q = luzFija.pos.length / 3, c0 = cRayo.clone().multiplyScalar(0.18 * kCielo * (PL ? 2.6 : 1)); luzFija.pos.push(...Ew(UT, vs + 0.4, zf + 0.01)); luzFija.col.push(c0.r, c0.g, c0.b);
          for (let k = 0; k <= 24; k++) { const a = TAU * k / 24; luzFija.pos.push(...Ew(UT + (PL ? 3.4 : 2.2) * Math.cos(a), clamp(vs + 0.4 + (PL ? 2.4 : 1.8) * Math.sin(a), vc + 0.02, B - 0.02), zf + 0.01)); luzFija.col.push(0, 0, 0); }
          for (let k = 0; k < 24; k++) luzFija.idx.push(q, q + 1 + k, q + 2 + k);
          if (noche && !DEN) { const q2 = luzFija.pos.length / 3, c1 = cLuz.clone().multiplyScalar(0.16); luzFija.pos.push(...Ew(LUMIN[0], LUMIN[1], ZT + 0.03)); luzFija.col.push(c1.r, c1.g, c1.b);
            for (let k = 0; k <= 20; k++) { const a = TAU * k / 20; luzFija.pos.push(...Ew(LUMIN[0] + 5 * Math.cos(a), clamp(LUMIN[1] + 4 * Math.sin(a), vc, VA), ZT + S0 + 0.03)); luzFija.col.push(0, 0, 0); }
            for (let k = 0; k < 20; k++) luzFija.idx.push(q2, q2 + 1 + k, q2 + 2 + k); }
        }

        // ================= las mallas estáticas
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        poner(tierra, { desfase: 0 }, 2);
        poner(dentro, { desfase: 1 }, 2);
        poner(agua, { desfase: 2 }, 3);
        poner(calle, { desfase: 1, textura: 0.35, juntas: 0, sombra: 0.8 }, 2);
        poner(solido, { desfase: 1, lejos: 0.4 }, 3);
        poner(equipo, { desfase: 2 }, 4);
        poner(vidrio, { desfase: 3 }, 4);
        const matBas = poner(basura, { desfase: 2 }, 4);
        const matFoc = poner(focos, { desfase: 3 }, 4); if (matFoc) matFoc.uniforms.uBrillo.value = 1.7;
        if (luzFija.idx.length) { const m = new THREE.Mesh(malla.geometria(luzFija), malla.material({ aditivo: true, desfase: 5 })); m.frustumCulled = false; m.renderOrder = 8; scene.add(m); }
        // lo que flota (una malla por bulto: se mece con t)
        let mPrenda = null;
        if (PRENDA) { mPrenda = malla.poner(PRENDA.acc, matBas || malla.material({}), 4); mPrenda.position.set(...PRENDA.P0);
          const e = PRENDA.eje, n = Math.hypot(...e) || 1; PRENDA.ax = new THREE.Vector3(e[0] / n, e[1] / n, e[2] / n); }
        const flotan = FLOTA.map((f) => { const acc = nueva(); E = El; bulto(acc, 0, 0, 0, f.s * 1.3, f.s, f.s * 0.6, f.f, f.c, DK * 1.5); E = Ew;
          const m = malla.poner(acc, matBas || malla.material({}), 4); return { m, f }; });

        // ================= el robot: orugas con ruedas, cuerpo, mástil, cabeza con cámara y luces (en su marco)
        let robot = null;
        if (p.robot && GEN) {
          // genérico: un cuerpo cerrado con su faldón hasta el agua (no se afirma cómo anda), franja de acento y una
          // carcasa de cámara al frente con su lente; sin orugas, faros, haz ni cable
          E = El;
          const acc = nueva(), cab = nueva(), s = SR, cTop = cRobotG.clone().multiplyScalar(1.08), cLad = cRobotG.clone().multiplyScalar(0.9);
          caja(acc, -0.52 * s, 0.5 * s, -0.27 * s, 0.27 * s, 0.0, 0.2 * s, cFaldon, { tope: cFaldon });          // el faldón
          caja(acc, -0.5 * s, 0.46 * s, -0.25 * s, 0.25 * s, 0.2 * s, 0.5 * s, cLad, { tope: cTop });            // el cuerpo
          caja(acc, -0.42 * s, 0.34 * s, -0.2 * s, 0.2 * s, 0.5 * s, 0.6 * s, cTop, { tope: cTop.clone().multiplyScalar(1.05) });  // la tapa
          caja(acc, -0.505 * s, 0.465 * s, -0.255 * s, 0.255 * s, 0.33 * s, 0.39 * s, cAcento, { sinTope: true });  // la franja
          caja(acc, 0.46 * s, 0.5 * s, -0.2 * s, 0.2 * s, 0.22 * s, 0.32 * s, cFaldon, {});                       // la defensa
          for (const sv of [-1, 1]) caja(acc, -0.3 * s, 0.2 * s, sv * 0.255 * s - 0.006 * s, sv * 0.255 * s + 0.006 * s, 0.24 * s, 0.28 * s, cFaldon, { sinTope: true });
          // la cámara: un cilindro hacia delante (+u) sobre un cuello corto; gira a un lado y otro (malla aparte)
          cilZ(acc, 0.22 * s, 0, 0.6 * s, 0.7 * s, 0.07 * s, 12, cFaldon, null);
          { const n = 16, R = 0.12 * s, u0 = -0.14 * s, u1 = 0.16 * s;
            for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n, am = (a0 + a1) / 2;
              cara(cab, [El(u0, R * Math.cos(a0), R * Math.sin(a0)), El(u1, R * Math.cos(a0), R * Math.sin(a0)), El(u1, R * Math.cos(a1), R * Math.sin(a1)), El(u0, R * Math.cos(a1), R * Math.sin(a1))], cTop, wd(0, Math.cos(am), Math.sin(am)), 1);
              cara(cab, [El(u1, 0, 0), El(u1, R * Math.cos(a0), R * Math.sin(a0)), El(u1, R * Math.cos(a1), R * Math.sin(a1)), El(u1, 0, 0)], cAcento, wd(1, 0, 0), 1);
              cara(cab, [El(u1 + 0.01 * s, 0, 0), El(u1 + 0.01 * s, 0.075 * s * Math.cos(a0), 0.075 * s * Math.sin(a0)), El(u1 + 0.01 * s, 0.075 * s * Math.cos(a1), 0.075 * s * Math.sin(a1)), El(u1 + 0.01 * s, 0, 0)], cLente, wd(1, 0, 0), 1);
              cara(cab, [El(u0, 0, 0), El(u0, R * Math.cos(a1), R * Math.sin(a1)), El(u0, R * Math.cos(a0), R * Math.sin(a0)), El(u0, 0, 0)], cLad, wd(-1, 0, 0), 1); } }
          E = Ew;
          const matR = malla.material({ desfase: 2 }); mats.push(matR);
          const mBody = malla.poner(acc, matR, 5), mCab = malla.poner(cab, matR, 5);
          scene.remove(mCab); mBody.add(mCab); mCab.position.set(...El(0.22 * s, 0, 0.82 * s));
          robot = { mBody, mCab, gen: true, desde: p.robot_desde === null || p.robot_desde === undefined ? null : +p.robot_desde,
            vel: clamp(p.robot_vel || 1.2, 0.2, 5), u0: G.u0, u1: G.u1 };
        } else if (p.robot) {
          E = El;
          const acc = nueva(), cab = nueva(), s = SR;
          for (const sv of [-1, 1]) { const v = sv * 0.3 * s;
            caja(acc, -0.5 * s, 0.5 * s, v - 0.12 * s, v + 0.12 * s, 0.04 * s, 0.26 * s, cOruga, {});
            for (const uu of [-0.5 * s, 0.5 * s]) cilV(acc, uu, v - 0.12 * s, v + 0.12 * s, 0.15 * s, 0.11 * s, 14, cOruga, cMetal.clone().multiplyScalar(0.7));
            for (let k = 0; k < 9; k++) { const uu = -0.45 * s + 0.9 * s * k / 8; caja(acc, uu - 0.02 * s, uu + 0.02 * s, v - 0.125 * s, v + 0.125 * s, 0.255 * s, 0.28 * s, cOruga.clone().multiplyScalar(1.4), {}); }
            for (let k = 0; k < 3; k++) cilV(acc, -0.25 * s + 0.25 * s * k, v + sv * 0.12 * s, v + sv * 0.13 * s, 0.15 * s, 0.07 * s, 12, cMetal, cMetal); }
          caja(acc, -0.46 * s, 0.42 * s, -0.17 * s, 0.17 * s, 0.2 * s, 0.46 * s, cRobot, { tope: cRobot.clone().multiplyScalar(1.1) });
          caja(acc, -0.47 * s, 0.43 * s, -0.175 * s, 0.175 * s, 0.33 * s, 0.36 * s, cAcento, { sinTope: true });
          cilV(acc, -0.38 * s, -0.12 * s, 0.12 * s, 0.56 * s, 0.1 * s, 14, cMetal, cCable);          // el carrete del cable
          cilZ(acc, 0.18 * s, 0, 0.46 * s, 0.9 * s, 0.04 * s, 12, cMetal, null);                   // el mástil
          // la cabeza (gira): caja, lente y dos faros, en su propio marco con el pivote en el origen
          caja(cab, -0.12 * s, 0.14 * s, -0.11 * s, 0.11 * s, -0.08 * s, 0.1 * s, cRobot, { tope: cRobot.clone().multiplyScalar(1.1) });
          cilV(cab, 0.06 * s, -0.12 * s, 0.12 * s, 0.01 * s, 0.07 * s, 14, cMetal, cMetal);
          caja(cab, 0.14 * s, 0.16 * s, -0.05 * s, 0.05 * s, -0.04 * s, 0.06 * s, cLente, {});
          const faros = nueva();
          for (const sv of [-1, 1]) caja(faros, 0.14 * s, 0.165 * s, sv * 0.08 * s - 0.022 * s, sv * 0.08 * s + 0.022 * s, -0.02 * s, 0.03 * s, cLuz, {});
          // el haz: un cono aditivo hacia delante (+u), inclinado hacia el fondo
          const haz = nueva(), nH = 18, LH = 6.5, RH = 2.0, cH0 = cLuz.clone().multiplyScalar(0.12);
          { const q0 = haz.pos.length / 3; haz.pos.push(...El(0.16 * s, 0, 0)); haz.col.push(cH0.r, cH0.g, cH0.b);
            for (let k = 0; k <= nH; k++) { const a = TAU * k / nH; haz.pos.push(...El(LH, RH * Math.cos(a), -0.9 + RH * 0.6 * Math.sin(a))); haz.col.push(0, 0, 0); }
            for (let k = 0; k < nH; k++) haz.idx.push(q0, q0 + 1 + k, q0 + 2 + k); }
          E = Ew;
          const matR = malla.material({ desfase: 2 }); mats.push(matR);
          const mBody = malla.poner(acc, matR, 5), mCab = malla.poner(cab, matR, 5);
          const matF = malla.material({ desfase: 3 }); matF.uniforms.uBrillo.value = 1.8; const mF = malla.poner(faros, matF, 5);
          const mHaz = new THREE.Mesh(malla.geometria(haz), malla.material({ aditivo: true, desfase: 4 })); mHaz.frustumCulled = false; mHaz.renderOrder = 9;
          scene.remove(mCab); scene.remove(mF); mBody.add(mCab); mCab.add(mF); mCab.add(mHaz);
          mCab.position.set(...El(0.18 * s, 0, 0.98 * s));
          // la mancha de luz del robot sobre el agua, la pared y la bóveda (malla viva)
          const NU = 30, NPf = 24, gl = new THREE.BufferGeometry(), lp = new Float32Array(NU * NPf * 3), lc = new Float32Array(NU * NPf * 3), li = [];
          for (let i = 0; i + 1 < NU; i++) for (let j = 0; j + 1 < NPf; j++) { const a = i * NPf + j, b = a + 1, c = a + NPf, d = c + 1; li.push(a, c, b, b, c, d); }
          gl.setAttribute("position", new THREE.BufferAttribute(lp, 3)); gl.setAttribute("color", new THREE.BufferAttribute(lc, 3)); gl.setIndex(li);
          const mLuz = new THREE.Mesh(gl, malla.material({ aditivo: true, desfase: 6 })); mLuz.frustumCulled = false; mLuz.renderOrder = 8; scene.add(mLuz);
          // el cable: un tubo vivo del robot hacia atrás, flojo sobre el agua
          const NCB = 40, NSB = 5, gc = new THREE.BufferGeometry(), cp = new Float32Array((NCB + 1) * NSB * 3), cc = new Float32Array((NCB + 1) * NSB * 3), ci = [];
          for (let i = 0; i <= NCB; i++) for (let k = 0; k < NSB; k++) { const l = (0.7 + 0.35 * Math.cos(TAU * k / NSB)) * DK * 2.2; cc.set([cCable.r * l, cCable.g * l, cCable.b * l], (i * NSB + k) * 3); }
          for (let i = 0; i < NCB; i++) for (let k = 0; k < NSB; k++) { const a = i * NSB + k, b = i * NSB + (k + 1) % NSB, c = a + NSB, d = b + NSB; ci.push(a, b, c, b, d, c); }
          gc.setAttribute("position", new THREE.BufferAttribute(cp, 3)); gc.setAttribute("color", new THREE.BufferAttribute(cc, 3)); gc.setIndex(ci);
          const mCable = new THREE.Mesh(gc, matR); mCable.frustumCulled = false; mCable.renderOrder = 5; scene.add(mCable);
          robot = { mBody, mCab, mLuz, gl, lp, lc, NU, NPf, gc, cp, NCB, NSB, desde: p.robot_desde === null || p.robot_desde === undefined ? null : +p.robot_desde,
            vel: clamp(p.robot_vel || 1.2, 0.2, 5), u0: G.u0, u1: G.u1 };
        }

        // ================= los puntos vivos: chorro del tragante, descargas, espuma del cauce, goteo de grietas, faros y luces
        const uPx = { value: 1 }, uT = { value: 0 };
        const mkPts = (n, aditivo, color, orden) => {
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(Math.max(1, n) * 3), 3));
          g.setAttribute("aS", new THREE.BufferAttribute(new Float32Array(Math.max(1, n)), 1)); g.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(Math.max(1, n)), 1));
          const mat = new THREE.ShaderMaterial({ uniforms: { uPx, cA: { value: color.clone() } }, transparent: true, depthWrite: false,
            blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending,
            vertexShader: "uniform float uPx; attribute float aS, aA; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.003 ? clamp(aS * uPx / max(1e-3, -mv.z), 1.5, 40.0) : 0.0; vA = aA; }",
            fragmentShader: sRGB + (aditivo
              ? "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.7 * vA * exp(-r * r * 4.0); gl_FragColor = vec4(srgb(cA) * a, a); }"
              : "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = vA * (1.0 - smoothstep(0.55, 1.0, r)); if (a < 0.01) discard; gl_FragColor = vec4(srgb(cA), a); }") });
          const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); return g;
        };
        const NCH = LL > 0 ? Math.round((DEN ? 90 : 30) + (DEN ? 90 : 50) * LL) : 0, NDS = G.du.length * (DEN ? 32 : 16), NFL = Math.round(60 * L / 30 * (1 + 0.6 * CO)), NGT = GRIETAS.length ? 6 : 0, NCU = LL > 0 && !DEN ? 24 : 0;
        const gLluviaP = mkPts(NCH + NCU, false, cAguaL.clone().multiplyScalar(oscuro ? 1 : 1.25), 9);
        const cCafe = C("tierra_alta").lerp(tonos.techo, 0.35).lerp(cNegra, 0.2);   // con corriente, las aguas negras van café (recurso gráfico)
        const gNegra = mkPts(NDS, false, CO > 0 ? cCafe.clone().multiplyScalar(DK * 1.6) : cNegra.clone().multiplyScalar(1.35), 9);
        // la pluma parda de cada descarga: se abre sobre el agua y se va con la corriente (desde que la boca empieza)
        const NPLU = 36, gPluma = G.du.length ? mkPts(G.du.length * NPLU, false, (CO > 0 ? cCafe.clone().lerp(cEspuma, 0.25) : cNegra.clone().lerp(cEspuma, 0.18)).multiplyScalar(DK * 2.1 * (oscuro ? 1 : 1.15)), 9) : null;
        // la corriente: una lámina viva sobre el agua con rayas y espuma que avanzan aguas abajo (shader puro de t)
        let gCorr = null;
        if (CO > 0) {
          const US = pasos(-L, L, 0.4), VSw = pasos(vc + 0.02, B - 0.02, 0.25), nv = VSw.length, pos = [], uv = [], idx = [];
          US.forEach((u) => VSw.forEach((v) => { pos.push(...Ew(u, v, zAgua(u) + 0.025)); uv.push(u, v); }));
          for (let i = 0; i + 1 < US.length; i++) for (let j = 0; j + 1 < nv; j++) { const a = i * nv + j, b = a + 1, c = a + nv, d = c + 1; idx.push(a, c, b, b, c, d); }
          const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("aP", new THREE.BufferAttribute(new Float32Array(uv), 2)); g.setIndex(idx);
          const kLuz = DK * (noche ? 0.9 : 1);
          const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
            uniforms: { uT, uC: { value: CO }, uVel: { value: 0.9 + 2.6 * CO }, uL: { value: L }, uPz: { value: UT }, uSp: { value: SPZ }, uPL: { value: PL ? 1 : 0 }, uDen: { value: DEN ? 1 : 0 },
              uV0: { value: vc }, uV1: { value: B }, cB: { value: cCafe.clone().multiplyScalar(kLuz * 1.2) }, cE: { value: cEspuma.clone().multiplyScalar(kLuz * 2.1) } },
            vertexShader: "attribute vec2 aP; varying vec2 vP; void main(){ vP = aP; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
            fragmentShader: sRGB + "uniform float uT, uC, uVel, uL, uPz, uSp, uPL, uDen, uV0, uV1; uniform vec3 cB, cE; varying vec2 vP;"
              + "float h(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }"
              + "float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }"
              + "void main(){ float s = uT * uVel; vec2 p = vP;"
              + " float a = 0.6 * n(vec2((p.x - s) * 0.8, p.y * 2.4)) + 0.4 * n(vec2((p.x - 1.3 * s) * 2.1, p.y * 5.5));"
              + " float r = smoothstep(0.55, 0.85, n(vec2((p.x - 1.15 * s) * 0.3, p.y * 7.0)));"
              + " float bd = smoothstep(0.9, 0.05, p.y - uV0) + smoothstep(0.9, 0.05, uV1 - p.y);"
              + " float e = clamp(smoothstep(0.66 - 0.2 * uC, 0.9, a) + 0.45 * r * a + 0.6 * bd * a, 0.0, 1.0);"
              + " float lej = uDen > 0.5 ? 0.5 + 0.5 * (1.0 - smoothstep(0.45 * uL, uL, abs(p.x))) : 1.0;"
              + " float luz = lej * (uPL > 0.5 ? 0.22 + 1.25 * exp(-pow((p.x - uPz) / uSp, 2.0)) : 1.0);"
              + " vec3 c = mix(cB * (0.7 + 0.6 * a), cE, e) * luz;"
              + " float al = min(1.0, 0.35 + 0.75 * uC) * (0.8 + 0.2 * e) * smoothstep(uL, uL - 1.0, abs(p.x));"
              + " gl_FragColor = vec4(srgb(c), al); }" });
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 4; scene.add(m); gCorr = m;
        }
        const gFl = mkPts(NFL + NGT, false, cEspuma.clone().multiplyScalar(DK * 2.0), 9);
        // el brillo del agua que corre: chispas que avanzan con la corriente (la luz es convención del dibujo)
        const NBR = DEN ? Math.round(70 * L / 20) : 0, BRI = [];
        for (let i = 0; i < NBR; i++) BRI.push({ f0: hz(i, 170), vel: 1.4 + 1.2 * hz(i, 171), v: vc + 0.3 + (B - vc - 0.6) * hz(i, 172), s: 0.6 + 0.9 * hz(i, 173), w: TAU * hz(i, 174) });
        const gBr = NBR ? mkPts(NBR, true, (noche ? cLuz.clone().lerp(cCielo, 0.5) : cCielo.clone()).multiplyScalar(0.8), 9) : null;
        const CHP = []; for (let i = 0; i < NCH; i++) CHP.push({ a: (hz(i, 120) - 0.5) * 0.7, b: (hz(i, 121) - 0.5) * 0.5, T: 0.55 + 0.35 * hz(i, 122), f0: hz(i, 123) });
        const FL = []; for (let i = 0; i < NFL; i++) FL.push({ f0: hz(i, 130), vel: 0.6 + 0.6 * hz(i, 131), v: vc + 0.2 + (B - vc - 0.4) * hz(i, 132), s: 0.8 + 1.2 * hz(i, 133), arriba: hz(i, 134) < 0.7 });
        const LUCES = [];
        if (robot && !robot.gen) { LUCES.push([0, 1.0]); LUCES.push([1, 1.0]); }
        if (noche && !DEN) LUCES.push([Ew(LUMIN[0], LUMIN[1], LUMIN[2] - 0.05), 1.5]);
        const gLuz = LUCES.length ? mkPts(LUCES.length, true, cLuz, 10) : null;
        // la lluvia sobre la calle
        let lluvia = null;
        if (LL > 0 && !DEN) {
          const ND = Math.round(300 + 1400 * LL * L / 30), pos = [], at = [];
          for (let i = 0; i < ND; i++) {
            const u = -L + 1 + (2 * L - 2) * hz(i, 140), v = VC + 0.3 + (VB - VC - 0.6) * hz(i, 141), P = Ew(u, v, ZT + 0.1), Q = Ew(u, v, ZT + 12 + 5 * hz(i, 142));
            for (const e of [0, 1]) { pos.push(P[0], P[1], P[2]); at.push(Q[1] - P[1], hz(i, 143), e, 1.1 + 0.6 * hz(i, 144)); }
          }
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
          g.setAttribute("aF", new THREE.BufferAttribute(new Float32Array(at), 4));
          const mat = new THREE.ShaderMaterial({ uniforms: { uT, uM: { value: M }, cA: { value: cLluvia.clone() }, uA: { value: (noche ? 0.3 : 0.4) + 0.25 * LL } }, transparent: true, depthWrite: false,
            vertexShader: "uniform float uT, uM; attribute vec4 aF; varying float vA; void main(){ float a = fract(uT / aF.w + aF.y); vec3 p = position + vec3(0.0, aF.x * (1.0 - a) + aF.z * 0.7 * uM, 0.0); vA = smoothstep(0.0, 0.1, a) * (1.0 - smoothstep(0.85, 1.0, a)); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uA; varying float vA; void main(){ gl_FragColor = vec4(srgb(cA), uA * vA); }" });
          const m = new THREE.LineSegments(g, mat); m.frustumCulled = false; m.renderOrder = 10; scene.add(m); lluvia = mat;
        }

        // ================= la gente y los carros de arriba
        const NP = DEN ? 0 : clamp(p.personas | 0, 0, 6), NCA = DEN ? 0 : clamp(p.carros | 0, 0, 4);
        const camisas = [tonos.secundario.clone(), tonos.medio.clone(), tonos.bien.clone(), lin(COL.costa).multiplyScalar(0.85), tonos.mal.clone()];
        const GENTE = []; for (let q = 0; q < NP; q++) GENTE.push({ v: (VR + VA) / 2 + (q % 2 ? 0.5 : -0.4), u0: -L + 2, u1: L - 2, f0: hz(q, 150), vel: 1.0 + 0.4 * hz(q, 151) });
        const flP = NP ? ctx.flota("persona", NP, { tamano: K * 1.2, lev: 0, orden: 6, semilla: p.semilla % 991, color: (q) => camisas[(q + p.semilla) % camisas.length], pose: () => "caminar" }) : null;
        const MOV = []; for (let k = 0; k < NCA; k++) MOV.push({ v: k % 2 ? 0.6 : 3.2, s: k % 2 ? 1 : -1, f0: hz(k, 160), vel: 6 + 4 * hz(k, 161) });
        const flC = NCA ? ctx.flota("carro", NCA, { tamano: K, lev: 0, orden: 5, semilla: p.semilla % 997, luces: noche }) : null;

        return { id: p.id, DEN, REP, vc, vs, VRB, enPila, mPrenda, PRENDA, gBr, BRI, K, M, L, Ew, W2, ux, uy, wd, mats, matBas, matFoc, uPx, uT, lluvia, robot, flotan, zAgua, G, UT, UB, LL, BAS,
          lejosU: lejos, gLluviaP, gNegra, gFl, ZD, DT, gPluma, NPLU, CO, PL, SPZ, gCorr, CHP, FL, NCH, NCU, GRIETAS, gLuz, LUCES, noche, flP, GENTE, flC, MOV, S0, PERF, ZPZ };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m && m.uniforms && m.uniforms.uBrillo && m !== s.matFoc) m.uniforms.uBrillo.value = 1 + 0.3 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        const E = s.Ew, L = s.L, zA = s.zAgua;
        // ---- el robot: dónde va (seek puro), la cabeza que mira, su luz y su cable
        let ur = null, pan = 0;
        if (s.robot) {
          const R = s.robot, dist = R.u1 - R.u0;
          let k = 1;
          if (R.desde !== null) { const dur = Math.max(2, Math.abs(dist) / R.vel + 1.2); k = liso(0, 1, (t - R.desde) / dur); }
          ur = R.u0 + dist * k;
          const andando = R.desde !== null && k > 0.001 && k < 0.999;
          pan = (andando ? 0.22 : 0.42) * Math.sin(t * 0.7 + 0.6) ;
          R.mBody.position.set(...E(ur, s.VRB, 0.02));
          R.mCab.rotation.y = pan;
          if (!R.gen) {
          // la mancha de luz: un foco desde la cabeza hacia delante (+u), girado `pan`, inclinado al fondo
          const H = [ur + 0.22 * SR, s.VRB, 0.98 * SR], dU = Math.cos(pan), dV = Math.sin(pan), dZ = -0.14, dn = Math.hypot(dU, dV, dZ);
          const ua = ur + 0.3, ubb = Math.min(L - 0.05, ur + 12), lp = R.lp, lc = R.lc, cL = ctx.lin(ctx.COL.luces || ctx.COL.acento);
          const prof = [];                                                // [v, z] del perfil por dentro, sobre el agua
          for (let j = 0; j < 8; j++) prof.push([s.vc + 0.02 + (B - 0.03 - s.vc) * j / 7, null]);
          for (let j = 1; j <= 6; j++) prof.push([B - 0.03, -j]);
          const thC = Math.acos(Math.max(-1, s.vc / B));
          for (let j = 1; j <= 10; j++) { const th = thC * j / 10; prof.push([(B - 0.03) * Math.cos(th), ZW + (B - 0.03) * Math.sin(th)]); }
          for (let i = 0; i < R.NU; i++) {
            const u = ua + (ubb - ua) * i / (R.NU - 1), zw = zA(u) + 0.015;
            for (let j = 0; j < R.NPf; j++) {
              let [v, z] = prof[j];
              if (z === null) z = zw; else if (z < 0) z = zw + (ZW - zw) * (-z) / 6;
              const dx = u - H[0], dy = v - H[1], dz = z - H[2], d = Math.hypot(dx, dy, dz) || 1;
              const co = (dx * dU + dy * dV + dz * dZ) / (d * dn);
              const I = 0.42 * liso(0.55, 0.95, co) / (1 + (d / 4.5) ** 2) * liso(0.2, 0.8, d);
              const o = (i * R.NPf + j) * 3; lp.set(E(u, v, z), o); lc[o] = cL.r * I; lc[o + 1] = cL.g * I; lc[o + 2] = cL.b * I;
            }
          }
          R.gl.attributes.position.needsUpdate = true; R.gl.attributes.color.needsUpdate = true;
          // el cable: del carrete del robot hacia atrás, hasta el cabo de aguas arriba, flojo y serpenteando (fijo en u)
          const cp = R.cp, u0 = -L + 0.02, u1 = ur - 0.38 * SR, NCB = R.NCB, NSB = R.NSB, rc = 0.05;
          const pts = [];
          for (let i = 0; i <= NCB; i++) { const f = i / NCB, u = u1 + (u0 - u1) * f, cerca = 1 - liso(0, 0.08, f);
            pts.push([u, s.VRB + 0.35 * Math.sin(u * 0.45 + 1.3) * (1 - cerca) + 0.1 * Math.sin(u * 1.3), (zA(u) + 0.03) * (1 - cerca) + 0.56 * SR * cerca]); }
          for (let i = 0; i <= NCB; i++) { const a = pts[Math.max(0, i - 1)], c = pts[Math.min(NCB, i + 1)], du = c[0] - a[0], dv = c[1] - a[1], ln = Math.hypot(du, dv) || 1;
            for (let k = 0; k < NSB; k++) { const th = TAU * k / NSB, nh = Math.cos(th), nz = Math.sin(th);
              cp.set(E(pts[i][0] - nh * rc * dv / ln, pts[i][1] + nh * rc * du / ln, pts[i][2] + nz * rc), (i * NSB + k) * 3); } }
          R.gc.attributes.position.needsUpdate = true;
          }
        }
        // ---- la basura se ilumina cuando el robot se acerca
        if (s.matBas) { const cerca = ur === null || s.robot.gen ? 0 : 1 - liso(3, 10, s.UB - ur); s.matBas.uniforms.uBrillo.value = (1 + 0.3 * kb) * (1 + 1.6 * cerca); }
        // ---- lo que flota se mece en su sitio
        if (s.mPrenda) s.mPrenda.quaternion.setFromAxisAngle(s.PRENDA.ax, 0.1 * Math.sin(t * 1.15) + 0.04 * Math.sin(t * 2.7 + 1));
        if (s.gBr) { const P = s.gBr.attributes.position.array, S = s.gBr.attributes.aS.array, A = s.gBr.attributes.aA.array;
          s.BRI.forEach((c, i) => { const span = 2 * L, q = ((c.f0 + t * c.vel * (1 + 1.8 * s.CO) / span) % 1 + 1) % 1, u = -L + span * q, v = c.v + 0.08 * Math.sin(t * 1.3 + c.w);
            P.set(E(u, v, zA(u) + 0.02), i * 3); S[i] = c.s * 0.07 * s.M;
            A[i] = s.enPila(u, v) ? 0 : (0.35 + 0.35 * Math.sin(t * 5 + c.w * 3) ** 2) * liso(0, 0.04, q) * (1 - liso(0.9, 1, q)) * (1 - 0.6 * liso(0.4 * L, L, Math.abs(u))) * (s.PL ? Math.exp(-(((u - s.UT) / s.SPZ) ** 2)) * 1.4 : 1); });
          s.gBr.attributes.position.needsUpdate = true; s.gBr.attributes.aA.needsUpdate = true; s.gBr.attributes.aS.needsUpdate = true; }
        for (const { m, f } of s.flotan) { m.position.set(...E(f.u + 0.08 * Math.sin(t * 0.9 + f.f), f.v, zA(f.u) + 0.02 * Math.sin(t * 1.7 + f.f))); m.rotation.y = 0.2 * Math.sin(t * 0.5 + f.f); }
        // ---- los chorros: el del tragante (lluvia, azul) y el agua de la cuneta; las descargas (pardo)
        { const P = s.gLluviaP.attributes.position.array, S = s.gLluviaP.attributes.aS.array, A = s.gLluviaP.attributes.aA.array; let i = 0;
          const zt = s.ZPZ(s.vs) - 0.1, zf = zA(s.UT), kD = s.DEN ? 1.9 : 1;
          for (const c of s.CHP) { const q = ((c.f0 + t / c.T) % 1 + 1) % 1, z = zt + (zf - zt) * q * q;
            P.set(E(s.UT + c.a * (s.DEN ? 0.25 + 0.5 * q : 0.3 + 0.7 * q), s.vs + (s.DEN ? 0.05 : 0.35) + c.b * (s.DEN ? 0.3 + 0.6 * q : 0.5 + q), z), i * 3); S[i] = (0.1 + 0.06 * q) * s.M * kD; A[i] = (0.55 + 0.4 * s.LL) * liso(0, 0.05, q) * (1 - liso(0.92, 1, q)); i++; }
          for (let k = 0; k < s.NCU; k++) { const lado = k % 2 ? 1 : -1, q = ((k / s.NCU + t / 2.2) % 1 + 1) % 1, u = s.UT + lado * (6 - 5.4 * q);
            P.set(E(u, s.vc + 0.35, ZT + 0.02), i * 3); S[i] = 0.12 * s.M; A[i] = 0.8 * s.LL * (1 - liso(0.9, 1, q)); i++; }
          while (i < A.length) A[i++] = 0;
          s.gLluviaP.attributes.position.needsUpdate = true; s.gLluviaP.attributes.aA.needsUpdate = true; s.gLluviaP.attributes.aS.needsUpdate = true; }
        { const P = s.gNegra.attributes.position.array, S = s.gNegra.attributes.aS.array, A = s.gNegra.attributes.aA.array; let i = 0;
          const nD = s.DEN ? 32 : 16, kD = s.DEN ? 1.9 : 1;
          s.G.du.forEach((u, d) => { const zd = s.ZD[d], zf = zA(u), Tf = 0.9 + 0.1 * d, td = s.DT[d] === undefined ? null : s.DT[d];
            // con su segundo (descargas_t): nada sale antes; el chorro nace en la boca y baja, con un golpe al abrir
            const golpe = td === null ? 0 : t >= td ? Math.exp(-(t - td) / 0.9) : 0;
            for (let k = 0; k < nD; k++) { const q = ((k / nD + t / Tf) % 1 + 1) % 1, z = zd + (zf - zd) * q * q, sale = td === null || t - q * Tf >= td;
              P.set(E(u + 0.06 * Math.sin(k * 2.1) * kD * (1 + 1.5 * golpe), B - 0.36 - (s.DEN ? 0.45 : 0.55) * q * (1 + 0.5 * golpe), z), i * 3); S[i] = (0.11 + 0.05 * q) * s.M * kD * (1 + 0.8 * golpe);
              A[i] = sale ? 0.95 * liso(0, 0.05, q) * (1 - liso(0.9, 1, q)) : 0; i++; } });
          while (i < A.length) A[i++] = 0;
          s.gNegra.attributes.position.needsUpdate = true; s.gNegra.attributes.aA.needsUpdate = true; s.gNegra.attributes.aS.needsUpdate = true; }
        // ---- la pluma parda de cada descarga: se abre donde cae y se la lleva la corriente
        if (s.gPluma) { const P = s.gPluma.attributes.position.array, S = s.gPluma.attributes.aS.array, A = s.gPluma.attributes.aA.array; let i = 0;
          const vel = 1.0 + 2.6 * s.CO;
          s.G.du.forEach((u, d) => { const td = s.DT[d] === undefined ? null : s.DT[d], span = Math.max(2, Math.min(14, L - 0.5 - u)), Tp = span / vel, vb = B - 0.75;
            for (let k = 0; k < s.NPLU; k++) { const q = ((k / s.NPLU + t / Tp) % 1 + 1) % 1, sale = td === null || t - q * Tp >= td;
              const uu = u + span * q, w = 0.25 + 1.6 * Math.sqrt(q), vv = Math.max(s.vc + 0.2, vb - w * (0.3 + 0.7 * ((k * 0.618) % 1)));
              S[i] = (0.35 + 0.9 * q) * s.M; P.set(E(uu, vv, zA(uu) + 0.02 + 0.5 * S[i] / s.M), i * 3); A[i] = sale ? 0.75 * liso(0, 0.06, q) * (1 - liso(0.6, 1, q)) : 0; i++; } });
          while (i < A.length) A[i++] = 0;
          s.gPluma.attributes.position.needsUpdate = true; s.gPluma.attributes.aA.needsUpdate = true; s.gPluma.attributes.aS.needsUpdate = true; }
        // ---- la espuma que corre con el agua (lenta antes de la pila, se junta contra ella) y el goteo de la primera grieta
        { const P = s.gFl.attributes.position.array, S = s.gFl.attributes.aS.array, A = s.gFl.attributes.aA.array; let i = 0;
          const tope = s.BAS > 0.05 && s.REP ? s.UB - 1.2 : L;
          s.FL.forEach((c) => {
            let u, a;
            if (c.arriba || s.BAS <= 0.05 || !s.REP) { const span = tope + L, q = ((c.f0 + t * c.vel * (1 + 2.2 * s.CO) * (s.BAS > 0.05 && s.REP ? 0.6 : 1) / span) % 1 + 1) % 1; u = -L + span * q; a = liso(0, 0.03, q) * (1 - liso(0.94, 1, q)); }
            else { const span = L - s.UB - 0.8, q = ((c.f0 + t * c.vel * 1.4 / span) % 1 + 1) % 1; u = s.UB + 0.8 + span * q; a = liso(0, 0.05, q) * (1 - liso(0.95, 1, q)); }
            S[i] = c.s * 0.1 * s.M * (1 + 0.3 * s.CO); P.set(E(u, c.v, zA(u) + 0.02 + 0.5 * S[i] / s.M), i * 3); A[i] = s.enPila(u, c.v) ? 0 : 0.85 * a * (s.PL ? 0.45 + 0.55 * Math.min(1, s.lejosU(u)) : 1); i++; });
          if (s.GRIETAS.length) { const g = s.GRIETAS[0], [ug, zg] = g[Math.min(2, g.length - 1)];
            for (let k = 0; k < 6; k++) { const q = ((k / 6 + t / 1.6) % 1 + 1) % 1; P.set(E(ug, B - 0.06, zg + (zA(ug) - zg) * q * q), i * 3); S[i] = 0.07 * s.M; A[i] = 0.8 * (1 - liso(0.85, 1, q)); i++; } }
          while (i < A.length) A[i++] = 0;
          s.gFl.attributes.position.needsUpdate = true; s.gFl.attributes.aA.needsUpdate = true; s.gFl.attributes.aS.needsUpdate = true; }
        // ---- las luces: los dos faros del robot (siguen la cabeza) y la luminaria de noche
        if (s.gLuz) { const P = s.gLuz.attributes.position.array, S = s.gLuz.attributes.aS.array, A = s.gLuz.attributes.aA.array;
          s.LUCES.forEach((l, i) => {
            if (typeof l[0] === "number" && ur !== null) { const sv = l[0] ? 1 : -1, c = Math.cos(pan), sn = Math.sin(pan), fu = 0.17 * SR, fv = sv * 0.08 * SR;
              P.set(E(ur + 0.18 * SR + fu * c - fv * sn, s.VRB + fu * sn + fv * c, 0.99 * SR), i * 3); S[i] = 0.5 * s.M; A[i] = 1; }
            else if (Array.isArray(l[0])) { P.set(l[0], i * 3); S[i] = l[1] * s.M * 3; A[i] = s.noche ? 1 : 0; }
            else A[i] = 0; });
          s.gLuz.attributes.position.needsUpdate = true; s.gLuz.attributes.aA.needsUpdate = true; s.gLuz.attributes.aS.needsUpdate = true; }
        // ---- la gente y los carros de arriba
        const dirW = (du, dv) => [du * s.ux - dv * s.uy, du * s.uy + dv * s.ux], zCalle = (ZT - ZB) * s.M;
        if (s.flP) { s.GENTE.forEach((g, i) => { const Lg = g.u1 - g.u0, T2 = 2 * Lg / g.vel, q = ((t / T2 + g.f0) % 1 + 1) % 1, ida = q < 0.5;
            const u = ida ? g.u0 + Lg * q * 2 : g.u1 - Lg * (q - 0.5) * 2, [x, y] = s.W2(u, g.v), [dx, dy] = dirW(ida ? 1 : -1, 0);
            s.flP.poner(i, x, y, dx, dy, 1, 0, g.vel, { z: zCalle + s.S0 * s.M }); });
          s.flP.listo(); }
        if (s.flC) { s.MOV.forEach((c, i) => { const span = 2 * L, q = ((c.f0 + t * c.vel / span) % 1 + 1) % 1, u = c.s > 0 ? -L + span * q : L - span * q;
            const kk = clamp((L - 2 - Math.abs(u)) / 4, 0, 1), [x, y] = s.W2(u, c.v), [dx, dy] = dirW(c.s, 0);
            s.flC.poner(i, x, y, dx, dy, kk, 0, c.vel, { z: zCalle }); });
          s.flC.listo(); }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
