// Pieza «pasodeprimido» (ficha: pasodeprimido.json; reglas: scripts/maqueta_tipos/pasodeprimido.py): un PASO DEPRIMIDO
// (falso túnel) bajo unas canchas de fútbol junto a una autopista, como ESCENARIO en corte (esquema: METROS, sin lugar
// real). Centrada en `lugar` (el centro del cajón) y orientada por `rumbo` (u: a lo largo del cajón; v: a su izquierda).
// Todo va sobre un BLOQUE de tierra de DB = hondo + 3 m que se apoya en el suelo del mundo: sus caras se leen en corte.
// - LA AUTOPISTA (lado −v): carriles en dos sentidos con sus rayas, mediana con barrera y luminarias, hombro, y el CARRIL
//   AUXILIAR pegado a las canchas tras su isla con bordillo; tráfico que pasa (carros genéricos), nunca dentro del paso.
// - LAS CANCHAS (genéricas, sin número ni rótulo): grama con franjas de corte, líneas, porterías con red, la malla que las
//   separa de la autopista y árboles al fondo; jugadores de la biblioteca de personajes en sus mitades.
// - EL CAJÓN bajo las canchas: losa de fondo, muros, separador central y la losa de arriba (60–70 cm) bajo su membrana y
//   ~0.85 m de tierra y grama; la BOCA en el extremo −u con su muro de cabeza y la RAMPA que sube a la superficie; el
//   fondo sin pavimento terminado. Con `cubierta: abierta`, sin losa: una zanja de muros a cielo abierto.
// - FASES (la fase manda: ctx.faseEscrita → ctx.fase; si nadie la escribe, su parámetro):
//   «excavar» (excavado): por sectores, se quita la tierra y la grama, se cuela la losa, la membrana, vuelven la tierra y
//     la grama; luego se abre la rampa y el frente de excavación avanza bajo la losa desde la boca (polvo en la boca, el
//     montón de tierra crece). Con cubierta abierta, solo la zanja que se vacía desde la boca.
//   «corte» (seccion): lo que queda en +u de la sección (lado de las canchas) baja bajo el suelo y deja la cara del corte:
//     ancho y hondo a la vista (la autopista sigue).
//   «carriles» (trazo): los carriles del PLAN en el fondo, discontinuos y en el acento, sin carros (dos sentidos y, si se
//     pide, uno de motos), de la unión con el auxiliar a la rampa y al fondo del cajón.
//   «interior» (interior): el cajón por dentro SIN quitar la losa ni las canchas (rayos X): sobre cada sector ya cerrado, la
//     grama y sus líneas se vuelven traslúcidas, la losa con su membrana y su tierra queda como canto en capas a los lados
//     (y en la sección, si hay corte), y el interior (muros con juntas, separador, fondo sin pavimento) se aclara. Es dibujo:
//     no pone lámparas ni nada que la fuente no diga.
// Publica MAQ.PASODEPRIMIDO (geo, enlace, carrilesCajon y piezas[id].estado(t)). Puro de t; sin colores escritos.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const s3 = (x) => { const v = cl(x); return v * v * (3 - 2 * v); };
  const TW = 0.8, TF = 0.8, Z_LS = -0.85, Z_LI = -1.5, Z_PAS = -0.05, NS = 10, IC = 6, VC = 50, VB = 68, VSPLIT = -60, VFENCE = -57, CARRIL = 3.6;
  const TIPOS_GENTE = ["joven_urbano", "estudiante", "universitario", "nino"];

  // ---- la geometría (la misma en pasodeprimido.py)
  function geo(largo, ancho, hondo, canchas, na, aux) {
    const L = cl(+largo, 200, 600), W = cl(+ancho, 10, 40), H = cl(+hondo, 4, 12);
    const U0 = -L / 2, U1 = L / 2, LR = Math.max(45, Math.min(0.3 * L, H / 0.085)), UR = U0 + LR, W2 = W / 2;
    const US = []; for (let i = 0; i <= NS; i++) US.push(UR + (U1 - UR) * i / NS);
    const lcov = U1 - UR, n = Math.max(1, Math.min(canchas | 0, Math.floor((lcov - 12) / 58))), paso = (lcov - 12) / n, wc = Math.min(68, paso - 10);
    const cu = []; for (let i = 0; i < n; i++) cu.push(UR + 6 + paso * (i + 0.5));
    const nA = Math.max(4, Math.min(8, na | 0)), near = Math.floor(nA / 2), far = nA - near;
    let v = VSPLIT - 4, vaux = null, isla = null;
    if (aux) { vaux = [v - CARRIL, v]; v -= CARRIL; isla = [v - 1.5, v]; v -= 1.5; }
    const cerca = []; for (let j = 0; j < near; j++) cerca.push([v - CARRIL * (j + 1), v - CARRIL * j]);
    v -= CARRIL * near;
    const mediana = [v - 3.2, v]; v -= 3.2;
    const lejos = []; for (let j = 0; j < far; j++) lejos.push([v - CARRIL * (j + 1), v - CARRIL * j]);
    v -= CARRIL * far;
    return { L, W, H, U0, U1, LR, UR, W2, ZF: -H, DB: H + 3, US, UC: US[IC], n, wc, cu, cerca, lejos, mediana, vaux, isla,
      VF: v - 8.5, UP0: U0 - 120, UP1: U1 + 25 };
  }
  // el trazo del plan de la rampa al carril auxiliar: s 0–1 → [u, v, medio ancho]
  function enlace(G, s) {
    const dest = G.vaux || G.cerca[0], vd = (dest[0] + dest[1]) / 2, U0 = G.U0;
    const P = [[U0, 0], [U0 - 45, 0], [U0 - 50, vd], [U0 - 95, vd]], a = 1 - s;
    const b = [a * a * a, 3 * a * a * s, 3 * a * s * s, s * s * s];
    return [b[0] * P[0][0] + b[1] * P[1][0] + b[2] * P[2][0] + b[3] * P[3][0], b[0] * P[0][1] + b[1] * P[1][1] + b[2] * P[2][1] + b[3] * P[3][1],
      (G.W2 - TW) * (1 - s) + 1.8 * s];
  }
  // los carriles del plan dentro del cajón (de −v a +v): la mitad de un lado del separador, la otra del otro; el de motos
  // (si va) en el lado +v, más angosto. Ilustrativo: la fuente no dice dónde va el de motos.
  function carrilesCajon(G, n, motos) {
    const WI = G.W2 - TW, nA = Math.ceil(n / 2), nB = n - nA, out = [];
    const lado = (s, cuantos, moto) => {
      const a = 0.6, b = WI - 0.5, pesos = []; for (let i = 0; i < cuantos; i++) pesos.push(1); if (moto) pesos.push(0.55);
      const tot = pesos.reduce((x, y) => x + y, 0); let v = a;
      pesos.forEach((w, i) => { const v1 = v + (b - a) * w / tot; out.push({ v0: s * v, v1: s * v1, moto: moto && i === pesos.length - 1 }); v = v1; });
    };
    lado(-1, nA, false); lado(1, nB, !!motos);
    return out;
  }
  // el estado de las fases en t (lo publica la pieza para sus eventos)
  function estado(ctx, s) {
    const fe = (n, d) => (ctx.faseEscrita && ctx.faseEscrita(s.id, n) ? cl(ctx.fase(s.id, n)) : d);
    const exc = fe("excavar", s.excavado), cor = fe("corte", s.seccion), car = fe("carriles", s.trazo), G = s.G, losa = s.losa;
    const int = losa ? fe("interior", s.interior) : 0;
    const f1 = losa ? cl(exc / 0.5) : 1, qr = losa ? cl((exc - 0.5) / 0.1) : cl(exc / 0.2), f2 = losa ? cl((exc - 0.6) / 0.4) : cl((exc - 0.2) / 0.8);
    const w = 0.4, d = (1 - w) / (NS - 1), q = [];
    for (let k = 0; k < NS; k++) q.push(losa ? cl((f1 - k * d) / w) : 0);
    return { excavar: exc, corte: cor, carriles: car, q, qr, f2, uF: G.UR + (G.U1 - G.UR) * f2, monton: losa ? cl((exc - 0.5) / 0.5) : exc, interior: int };
  }
  MAQ.PASODEPRIMIDO = MAQ.PASODEPRIMIDO || { piezas: {} };
  Object.assign(MAQ.PASODEPRIMIDO, { geo, enlace, carrilesCajon, TW, TF, Z_LS, Z_LI, NS, IC, VC, VB, VSPLIT });
  const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

  MAQ.PIEZAS.pasodeprimido = {
    orden: 8,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, plano = ES.modo === 4;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      let PLANO = null;
      // ---- los tonos (todos del estilo)
      const cPasto = tonos.verde.clone().lerp(tonos.campo2, 0.3).multiplyScalar(oscuro ? 1.05 : 0.95);
      const cPasto2 = tonos.verde.clone().lerp(C("tierra_media"), 0.28).multiplyScalar(oscuro ? 0.95 : 0.88);
      const cObra = C("tierra_media").lerp(tonos.arena, 0.35).multiplyScalar(oscuro ? 0.9 : 0.85);
      const cAsf = tonos.asfalto.clone().lerp(tonos.calle, 0.35).multiplyScalar(oscuro ? 1.1 : 0.9), cAsfH = cAsf.clone().lerp(tonos.pavimento, 0.25);
      const cRaya = tonos.linea.clone().lerp(tonos.muro, 0.5), cAmar = tonos.medio.clone().lerp(tonos.muro, 0.25);
      const cConc = tonos.pavimento.clone().lerp(tonos.muro, 0.35), cConcO = cConc.clone().multiplyScalar(0.74), cConcC = cConc.clone().multiplyScalar(1.08);
      const cInt = cConc.clone().multiplyScalar(oscuro ? 0.62 : 0.58), cJunta = cConc.clone().multiplyScalar(0.42);
      const cFondo = cConc.clone().lerp(C("tierra_media"), 0.32).multiplyScalar(0.78);
      const cMembrana = tonos.asfalto.clone().multiplyScalar(0.5);
      const cRelleno = C("tierra_media").lerp(tonos.muro, 0.3).multiplyScalar(0.82), cTierra = C("tierra_alta").lerp(C("tierra_media"), 0.5).multiplyScalar(0.78);
      const cTierraO = cTierra.clone().multiplyScalar(0.8), cGrava = tonos.pavimento.clone().lerp(tonos.arena, 0.45).multiplyScalar(0.8);
      const cMetal = tonos.linea.clone().lerp(tonos.pavimento, 0.35), cPoste = tonos.pavimento.clone().lerp(tonos.muro, 0.5);
      const cMalla = tonos.linea.clone().lerp(tonos.asfalto, 0.45), cValla = tonos.muro.clone().lerp(tonos.pavimento, 0.3), cCono = tonos.medio.clone();
      const cRed = tonos.muro.clone().multiplyScalar(1.05), cLuz = C("luces", "acento"), cAcento = C("acento");
      const cPlan = cAcento.clone().lerp(tonos.linea, 0.18), cPlanM = cAcento.clone().lerp(C("costa"), 0.4);
      // el estilo PLANO (línea clara sobre azul): todo sale del color del fondo, así que el cajón por dentro, el canto de la
      // cubierta y el plan llevan su propio contraste: muros y fondo claramente más claros que las canchas (que van a 0.1 de
      // la línea), la cubierta en capas que se distinguen (concreto claro, membrana oscura, relleno de tierra, grama) y la
      // corona de los muros casi en línea; el plan en el acento puro.
      if (plano) {
        const sue = tonos.suelo, L = tonos.linea, ext = C("exterior", "fondo"), tie = COL.tierra ? lin(COL.tierra) : C("costa");
        cInt.copy(sue.clone().lerp(L, 0.2)); cFondo.copy(sue.clone().lerp(L, 0.26)); cJunta.copy(sue.clone().lerp(L, 0.08));
        cConcC.copy(sue.clone().lerp(L, 0.42)); cMembrana.copy(ext);
        cPlan.copy(cAcento); cPlanM.copy(cAcento.clone().lerp(L, 0.3));
        PLANO = { conc: sue.clone().lerp(L, 0.5), memb: ext.clone(), rell: tie.clone().lerp(sue, 0.5), grama: tonos.verde.clone().lerp(L, 0.16),
          corona: L.clone().lerp(sue, 0.2), frente: tie.clone().lerp(sue, 0.62) };
      }

      return piezas.map((p, np) => {
        const M = metros(1), G = geo(p.largo_m, p.ancho_m, p.hondo_m, p.canchas, p.carriles_autopista, p.auxiliar);
        const { U0, U1, UR, UC, W2, ZF, DB, US, UP0, UP1, VF, LR } = G, WI = W2 - TW, losa = p.cubierta !== "abierta";
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const y0 = ctx.suelo(p.x, p.y);
        const W2D = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, z) => { const [x, y] = W2D(u, v); return [x, y0 + (DB + z) * M, -y]; };
        const Z = (z) => y0 + (DB + z) * M;
        const wd = (du, dv, dz) => [du * ux - dv * uy, dz, -(du * uy + dv * ux)];
        const zr = (u) => ZF * cl((u - U0) / (UR - U0));                       // el piso de la rampa (0 en U0, ZF en la boca)
        const parte = (u, v) => (v >= VSPLIT && u >= UC ? 1 : 0);              // 1 = lo que baja con el corte
        const ruido = (a, b, cel, k) => {
          const fx = a / cel, fy = b / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const q = (m, n) => hz((m & 4095) * 4099 + (n & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (q(ix, iy) * (1 - sx) + q(ix + 1, iy) * sx) * (1 - sy) + (q(ix, iy + 1) * (1 - sx) + q(ix + 1, iy + 1) * sx) * sy;
        };
        const tonoTierra = (a, z, k) => {
          const b = 0.35 * (ruido(a, z, 6, k) - 0.5), g = 0.86 + 0.14 * ruido(a, z, 0.9, k + 1);
          let c;
          if (z > -0.3 + b * 0.2) c = cPasto2.clone().lerp(cTierra, 0.55);
          else if (z > -1.6 + b) c = cRelleno.clone();
          else if (z > -4.5 + 2 * b) c = cRelleno.clone().lerp(cTierra, s3((-z - 1.6) / 2.9));
          else if (z > -7.2 + 2 * b) c = cTierra.clone().multiplyScalar(0.95 + 0.08 * Math.sin(a * 0.07));
          else c = cGrava.clone().lerp(cTierra, 0.45).multiplyScalar(0.85 + 0.15 * ruido(a, z, 0.4, k + 2));
          return c.multiplyScalar(g);
        };
        // ---- acumuladores por parte (0 queda, 1 baja con el corte) y por nombre
        const AC = [{}, {}], ac = (P, n) => AC[P][n] || (AC[P][n] = malla.nueva());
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
          if (!op.sinTope) cara(acc, [E(u0, v0, z1), E(u1, v0, z1), E(u1, v1, z1), E(u0, v1, z1)], op.tope || col, [0, 1, 0]);
          cara(acc, [E(u0, v0, z0), E(u1, v0, z0), E(u1, v0, z1), E(u0, v0, z1)], col, wd(0, -1, 0));
          cara(acc, [E(u1, v1, z0), E(u0, v1, z0), E(u0, v1, z1), E(u1, v1, z1)], col, wd(0, 1, 0));
          cara(acc, [E(u0, v1, z0), E(u0, v0, z0), E(u0, v0, z1), E(u0, v1, z1)], col, wd(-1, 0, 0));
          cara(acc, [E(u1, v0, z0), E(u1, v1, z0), E(u1, v1, z1), E(u1, v0, z1)], col, wd(1, 0, 0));
        };
        const cilZ = (acc, u, v, z0, z1, R, n, col, tapa, R1) => {
          const Rb = R1 === undefined ? R : R1;
          for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n, am = (a0 + a1) / 2;
            cara(acc, [E(u + R * Math.cos(a0), v + R * Math.sin(a0), z0), E(u + R * Math.cos(a1), v + R * Math.sin(a1), z0),
              E(u + Rb * Math.cos(a1), v + Rb * Math.sin(a1), z1), E(u + Rb * Math.cos(a0), v + Rb * Math.sin(a0), z1)], col, wd(Math.cos(am), Math.sin(am), 0)); }
          if (tapa) { const Cc = E(u, v, z1);
            for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n;
              cara(acc, [Cc, E(u + Rb * Math.cos(a0), v + Rb * Math.sin(a0), z1), E(u + Rb * Math.cos(a1), v + Rb * Math.sin(a1), z1), Cc], tapa, [0, 1, 0]); } }
        };
        const barra = (acc, a, b, R, col, n = 6) => {
          const A = E(...a), B = E(...b), d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, ax = d.map((x) => x / l);
          let p1 = Math.abs(ax[1]) < 0.9 ? [ax[2], 0, -ax[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
          const p2 = [ax[1] * p1[2] - ax[2] * p1[1], ax[2] * p1[0] - ax[0] * p1[2], ax[0] * p1[1] - ax[1] * p1[0]], rr = R * M;
          const o = (t) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
          for (let i = 0; i < n; i++) { const t0 = TAU * i / n, t1 = TAU * (i + 1) / n; cara(acc, [S(A, o(t0)), S(A, o(t1)), S(B, o(t1)), S(B, o(t0))], col, o((t0 + t1) / 2)); }
        };
        // cortes de un intervalo: cada `paso` y en los valores pedidos
        const cortes = (a, b, paso, extra) => {
          const s = new Set(); const n = Math.max(1, Math.round((b - a) / paso));
          for (let i = 0; i <= n; i++) s.add(+(a + (b - a) * i / n).toFixed(3));
          for (const x of extra || []) if (x > a + 0.05 && x < b - 0.05) s.add(+x.toFixed(3));
          return [...s].sort((x, y) => x - y);
        };
        // una pared vertical en rejilla (pt(a, z) → [u, v, z]) con el tono por punto; `hueco(am, zm)` salta celdas
        const pared = (acc, pt, as, zs, n, colFn, hueco) => {
          const q0 = acc.pos.length / 3, na = as.length, l = sombra(...n);
          for (const z of zs) for (const a of as) { const c = colFn(a, z); acc.pos.push(...E(...pt(a, z))); acc.col.push(c.r * l, c.g * l, c.b * l); }
          for (let j = 0; j + 1 < zs.length; j++) for (let i = 0; i + 1 < na; i++) {
            if (hueco && hueco((as[i] + as[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2)) continue;
            const a = q0 + j * na + i, b = a + 1, c = a + na, d = c + 1; acc.idx.push(a, b, c, b, d, c); }
        };
        const ZS = cortes(-DB, 0, 0.55, [ZF - TF, ZF, Z_LI, Z_LS, -0.3]);

        // ================= el bloque: sus caras de tierra en corte
        { const UA = cortes(UP0, UP1, 4, [UC]);
          // frente (v = VF): todo queda
          pared(ac(0, "tierra"), (a, z) => [a, VF, z], UA, ZS, wd(0, -1, 0), (a, z) => tonoTierra(a, z, 3));
          // fondo (v = VB): se parte en la sección
          pared(ac(0, "tierra"), (a, z) => [a, VB, z], UA.filter((a) => a <= UC), ZS, wd(0, 1, 0), (a, z) => tonoTierra(a + 900, z, 3));
          pared(ac(1, "tierra"), (a, z) => [a, VB, z], UA.filter((a) => a >= UC), ZS, wd(0, 1, 0), (a, z) => tonoTierra(a + 900, z, 3));
          const VA = cortes(VF, VB, 2, [VSPLIT, -W2, W2, -WI, WI, -0.3, 0.3]);
          pared(ac(0, "tierra"), (a, z) => [UP0, a, z], VA, ZS, wd(-1, 0, 0), (a, z) => tonoTierra(a + 400, z, 5));
          pared(ac(0, "tierra"), (a, z) => [UP1, a, z], VA.filter((a) => a <= VSPLIT), ZS, wd(1, 0, 0), (a, z) => tonoTierra(a + 1400, z, 5));
          pared(ac(1, "tierra"), (a, z) => [UP1, a, z], VA.filter((a) => a >= VSPLIT), ZS, wd(1, 0, 0), (a, z) => tonoTierra(a + 1400, z, 5));
          // el costado de la franja de la autopista que queda a la vista cuando el corte baja lo de las canchas
          pared(ac(0, "tierra"), (a, z) => [a, VSPLIT - 0.05, z], UA.filter((a) => a >= UC), ZS, wd(0, 1, 0), (a, z) => tonoTierra(a + 2200, z, 7));
          // LA SECCIÓN (u = UC): tierra con el hueco del cajón, en las dos partes
          const VS = VA.filter((a) => a >= VSPLIT), hueco = (vm, zm) => Math.abs(vm) < W2 && zm > ZF - TF;
          pared(ac(0, "tierra"), (a, z) => [UC, a, z], VS, ZS, wd(1, 0, 0), (a, z) => tonoTierra(a, z, 9), hueco);
          pared(ac(1, "tierra"), (a, z) => [UC, a, z], VS, ZS, wd(-1, 0, 0), (a, z) => tonoTierra(a, z, 9), hueco); }

        // ================= el cajón (lo fijo: fondo, muros, separador), en dos partes partidas en UC
        const wTop = losa ? Z_LI : 0.4, sepTop = losa ? Z_LI : ZF + 1.1;
        for (const [P, ua, ub] of [[0, UR, UC], [1, UC, U1]]) {
          const I = ac(P, "interior"), K = ac(P, "conc");
          const UU = cortes(ua, ub, 12, []);
          for (let i = 0; i + 1 < UU.length; i++) {          // el fondo sin pavimento terminado, en paños de tono distinto
            const a = UU[i], b = UU[i + 1];
            for (const [v0, v1] of [[-WI, -0.3], [0.3, WI]]) cara(I, [E(a, v0, ZF), E(b, v0, ZF), E(b, v1, ZF), E(a, v1, ZF)], cFondo.clone().multiplyScalar(0.9 + 0.18 * hz(i * 3 + (v0 < 0 ? 0 : 1), 20)), [0, 1, 0]);
            for (const s of [-1, 1]) {                            // los muros por dentro, con sus juntas
              cara(I, [E(a, s * WI, ZF), E(b, s * WI, ZF), E(b, s * WI, wTop), E(a, s * WI, wTop)], cInt.clone().multiplyScalar(0.92 + 0.12 * hz(i, 21 + s)), wd(0, -s, 0));
              cara(I, [E(a + 0.05, s * (WI - 0.02), ZF), E(a + 0.2, s * (WI - 0.02), ZF), E(a + 0.2, s * (WI - 0.02), wTop), E(a + 0.05, s * (WI - 0.02), wTop)], cJunta, wd(0, -s, 0));
              cara(I, [E(a, s * (WI - 0.02), ZF + 0.25), E(b, s * (WI - 0.02), ZF + 0.25), E(b, s * (WI - 0.02), ZF + 0.4), E(a, s * (WI - 0.02), ZF + 0.4)], cJunta, wd(0, -s, 0));
            }
          }
          // el separador central (genérico)
          caja(I, ua, ub, -0.3, 0.3, ZF, sepTop, cInt.clone().multiplyScalar(1.12), { tope: cConcC });
          if (!losa) for (const s of [-1, 1]) {                   // sin losa: el muro asoma con su remate
            caja(K, ua, ub, s > 0 ? WI : -W2, s > 0 ? W2 : -WI, -0.05, 0.4, cConc, { tope: cConcC });
          }
        }
        // las caras de la sección del cajón (un pelo afuera para ganarle a la tierra del interior)
        for (const [P, du, sgn] of [[0, 0.03, 1], [1, -0.03, -1]]) {
          const K = ac(P, "conc"), u = UC + du, n = wd(sgn, 0, 0);
          const rect = (v0, v1, z0, z1, c) => cara(K, [E(u, v0, z0), E(u, v1, z0), E(u, v1, z1), E(u, v0, z1)], c, n);
          rect(-W2, W2, ZF - TF, ZF, cConcC);
          rect(-W2, -WI, ZF, wTop, cConcC); rect(WI, W2, ZF, wTop, cConcC);
          rect(-0.3, 0.3, ZF, sepTop, cConcC);
        }
        // la rampa: piso, muros con su remate, separador bajo; la boca con su muro de cabeza
        { const I = ac(0, "interior"), K = ac(0, "conc"), NR = 12;
          for (let i = 0; i < NR; i++) {
            const a = U0 + LR * i / NR, b = U0 + LR * (i + 1) / NR, za = zr(a), zb = zr(b);
            for (const [v0, v1] of [[-WI, -0.3], [0.3, WI]]) cara(I, [E(a, v0, za), E(b, v0, zb), E(b, v1, zb), E(a, v1, za)], cFondo.clone().multiplyScalar(1.0 + 0.12 * hz(i, 30)), [0, 1, 0]);
            for (const s of [-1, 1]) {
              cara(I, [E(a, s * WI, za), E(b, s * WI, zb), E(b, s * WI, 0.6), E(a, s * WI, 0.6)], cInt.clone().multiplyScalar(1.15 + 0.1 * hz(i, 31 + s)), wd(0, -s, 0));
              cara(K, [E(a, s * WI, 0.6), E(b, s * WI, 0.6), E(b, s * W2, 0.6), E(a, s * W2, 0.6)], cConcC, [0, 1, 0]);
              cara(K, [E(a, s * W2, 0), E(b, s * W2, 0), E(b, s * W2, 0.6), E(a, s * W2, 0.6)], cConc, wd(0, s, 0));
            }
            cara(I, [E(a, -0.3, za), E(b, -0.3, zb), E(b, -0.3, zb + 1.0), E(a, -0.3, za + 1.0)], cConc, wd(0, -1, 0));
            cara(I, [E(a, 0.3, za), E(b, 0.3, zb), E(b, 0.3, zb + 1.0), E(a, 0.3, za + 1.0)], cConc, wd(0, 1, 0));
            cara(I, [E(a, -0.3, za + 1.0), E(b, -0.3, zb + 1.0), E(b, 0.3, zb + 1.0), E(a, 0.3, za + 1.0)], cConcC, [0, 1, 0]);
          }
          for (const s of [-1, 1]) cara(K, [E(U0, s * WI, 0), E(U0, s * W2, 0), E(U0, s * W2, 0.6), E(U0, s * WI, 0.6)], cConc, wd(-1, 0, 0));
          if (losa) {          // el muro de cabeza sobre la boca
            caja(K, UR - 0.8, UR, -W2, W2, Z_LI, 0.6, cConc, { tope: cConcC });
            cara(K, [E(UR - 0.82, -WI, Z_LI - 0.35), E(UR - 0.82, WI, Z_LI - 0.35), E(UR - 0.82, WI, Z_LI), E(UR - 0.82, -WI, Z_LI)], cConcO, wd(-1, 0, 0));
          }
        }

        // ================= la superficie de las canchas: rejilla de grama (por parte; sobre el cajón, por sector)
        const vTile = losa ? W2 : WI;
        const enCancha = (u, v) => { if (Math.abs(v) > VC + 2) return -1; for (let i = 0; i < G.n; i++) if (Math.abs(u - G.cu[i]) < G.wc / 2 + 2) return i; return -1; };
        const OBRA = [U0 - 6, UR + 4, -W2 - 6, W2 + 30];
        const enObra = (u, v) => u > OBRA[0] && u < OBRA[1] && v > OBRA[2] && v < OBRA[3];
        const sector = (u) => Math.max(0, Math.min(NS - 1, Math.floor((u - UR) / (U1 - UR) * NS)));
        const nombreSup = (u, v) => {
          if (u > UR && u < U1 && Math.abs(v) < vTile) return "s" + sector(u);
          if (u > U0 && u < UR && Math.abs(v) < W2) return Math.abs(v) < WI ? "rampa" : null;
          if (u > UR && u < U1 && Math.abs(v) < W2) return null;
          return "pasto";
        };
        { const ext = [U0, UR, U1, UC, ...US, OBRA[0], OBRA[1]]; G.cu.forEach((c) => ext.push(c - G.wc / 2 - 2, c + G.wc / 2 + 2));
          const UA = cortes(UP0, UP1, 6, ext);
          const vext = [-W2, W2, -WI, WI, VFENCE, OBRA[2], OBRA[3], -VC - 2, VC + 2];
          for (let i = 0; i <= 12; i++) vext.push(-VC + 100 * i / 12);
          const VA = cortes(VSPLIT, VB, 6, vext);
          for (let i = 0; i + 1 < UA.length; i++) for (let j = 0; j + 1 < VA.length; j++) {
            const a = UA[i], b = UA[i + 1], c = VA[j], d = VA[j + 1], um = (a + b) / 2, vm = (c + d) / 2;
            const nom = nombreSup(um, vm); if (!nom) continue;
            const ci = enCancha(um, vm);
            let col;
            if (ci >= 0) col = cPasto.clone().multiplyScalar(Math.floor((vm + VC) / (100 / 12)) % 2 ? 1.0 : 0.86);
            else if (enObra(um, vm) && nom !== "rampa") col = cObra.clone().multiplyScalar(0.9 + 0.2 * ruido(um, vm, 5, 40));
            else col = cPasto2.clone().multiplyScalar(0.88 + 0.22 * ruido(um, vm, 14, 41));
            cara(ac(parte(um, vm), nom), [E(a, c, 0), E(b, c, 0), E(b, d, 0), E(a, d, 0)], col, [0, 1, 0]);
          } }
        // las líneas de las canchas (genéricas) en tramos cortos: cada uno a su parte y, sobre el cajón, a su sector
        const linea = (u0, v0, u1, v1, w = 0.12) => {
          const L = Math.hypot(u1 - u0, v1 - v0), n = Math.max(1, Math.ceil(L / 3)), tu = (u1 - u0) / L, tv = (v1 - v0) / L, nu = -tv * w / 2, nv = tu * w / 2;
          for (let i = 0; i < n; i++) {
            const a = [u0 + (u1 - u0) * i / n, v0 + (v1 - v0) * i / n], b = [u0 + (u1 - u0) * (i + 1) / n, v0 + (v1 - v0) * (i + 1) / n];
            const um = (a[0] + b[0]) / 2, vm = (a[1] + b[1]) / 2, nom = nombreSup(um, vm);
            if (!nom) continue;
            const ln = nom === "pasto" ? "linea" : "l" + nom.slice(1);
            cara(ac(parte(um, vm), ln), [E(a[0] + nu, a[1] + nv, 0.02), E(b[0] + nu, b[1] + nv, 0.02), E(b[0] - nu, b[1] - nv, 0.02), E(a[0] - nu, a[1] - nv, 0.02)], cRaya, [0, 1, 0]);
          }
        };
        const arco = (cu, cv, R, a0, a1, n) => { for (let i = 0; i < n; i++) { const t0 = a0 + (a1 - a0) * i / n, t1 = a0 + (a1 - a0) * (i + 1) / n; linea(cu + R * Math.cos(t0), cv + R * Math.sin(t0), cu + R * Math.cos(t1), cv + R * Math.sin(t1)); } };
        G.cu.forEach((cu, ci) => {
          const h = G.wc / 2, pa = Math.min(20.15, h - 2), ga = Math.min(9.16, pa - 3);
          linea(cu - h, -VC, cu - h, VC); linea(cu + h, -VC, cu + h, VC); linea(cu - h, -VC, cu + h, -VC); linea(cu - h, VC, cu + h, VC);
          linea(cu - h, 0, cu + h, 0); arco(cu, 0, 9.15, 0, TAU, 28); arco(cu, 0, 0.25, 0, TAU, 6);
          for (const s of [-1, 1]) {
            const vg = s * VC, vi = s * (VC - 16.5), vj = s * (VC - 5.5);
            linea(cu - pa, vg, cu - pa, vi); linea(cu + pa, vg, cu + pa, vi); linea(cu - pa, vi, cu + pa, vi);
            linea(cu - ga, vg, cu - ga, vj); linea(cu + ga, vg, cu + ga, vj); linea(cu - ga, vj, cu + ga, vj);
            arco(cu, s * (VC - 11), 0.2, 0, TAU, 6);
            // la portería: postes, travesaño, marco de atrás y la red en rombos (genérica)
            const Q = ac(parte(cu, vg), "equipo"), vb = vg + s * 1.8;
            for (const du of [-3.66, 3.66]) { cilZ(Q, cu + du, vg, 0, 2.44, 0.07, 10, cRed, cRed); barra(Q, [cu + du, vg, 2.44], [cu + du, vb, 2.2], 0.035, cRed, 5); barra(Q, [cu + du, vb, 2.2], [cu + du, vb, 0], 0.035, cRed, 5); }
            barra(Q, [cu - 3.66, vg, 2.44], [cu + 3.66, vg, 2.44], 0.07, cRed, 8); barra(Q, [cu - 3.66, vb, 2.2], [cu + 3.66, vb, 2.2], 0.035, cRed, 5);
            const R = ac(parte(cu, vg), "red");
            cara(R, [E(cu - 3.66, vb, 0), E(cu + 3.66, vb, 0), E(cu + 3.66, vb, 2.2), E(cu - 3.66, vb, 2.2)], cRed, wd(0, s, 0));
            cara(R, [E(cu - 3.66, vg, 2.44), E(cu + 3.66, vg, 2.44), E(cu + 3.66, vb, 2.2), E(cu - 3.66, vb, 2.2)], cRed, [0, 1, 0]);
            for (const du of [-3.66, 3.66]) cara(R, [E(cu + du, vg, 0), E(cu + du, vb, 0), E(cu + du, vb, 2.2), E(cu + du, vg, 2.44)], cRed, wd(du > 0 ? 1 : -1, 0, 0));
            // los banderines de esquina
            for (const du of [-h, h]) { barra(Q, [cu + du, vg, 0], [cu + du, vg, 1.5], 0.025, cMetal, 4); cara(Q, [E(cu + du, vg, 1.15), E(cu + du + 0.45 * Math.sign(du), vg, 1.3), E(cu + du + 0.45 * Math.sign(du), vg, 1.3), E(cu + du, vg, 1.5)], cCono, wd(0, 1, 0)); }
          }
          // banca de cada lado (genérica), en la orilla de la cancha que da a la autopista
          const Q = ac(parte(cu, -VC), "equipo");
          for (const du of [-10, 10]) { caja(Q, cu + du - 3, cu + du + 3, -VC - 4.2, -VC - 3.6, 0, 0.45, cConc, { tope: cMetal }); caja(Q, cu + du - 3, cu + du + 3, -VC - 4.6, -VC - 4.4, 0, 1.8, cMetal.clone().multiplyScalar(0.8)); cara(Q, [E(cu + du - 3.1, -VC - 4.7, 1.8), E(cu + du + 3.1, -VC - 4.7, 1.8), E(cu + du + 3.1, -VC - 3.2, 1.95), E(cu + du - 3.1, -VC - 3.2, 1.95)], tonos.secundario.clone().lerp(tonos.muro, 0.3), [0, 1, 0]); }
        });
        // la malla perimetral entre las canchas y la autopista (postes, tubo arriba y abajo, malla transparente)
        { const UA = cortes(UP0, UP1, 3, [UC]);
          for (let i = 0; i + 1 < UA.length; i++) {
            const a = UA[i], b = UA[i + 1], P = parte((a + b) / 2, VFENCE);
            caja(ac(P, "equipo"), a - 0.05, a + 0.05, VFENCE - 0.05, VFENCE + 0.05, 0, 3.0, cMalla);
            cara(ac(P, "malla"), [E(a, VFENCE, 0.05), E(b, VFENCE, 0.05), E(b, VFENCE, 3.0), E(a, VFENCE, 3.0)], cMalla, wd(0, -1, 0));
            caja(ac(P, "equipo"), a, b, VFENCE - 0.04, VFENCE + 0.04, 2.95, 3.03, cMalla);
          } }
        // la obra en la boca: valla de lámina con su franja, conos y el montón de tierra
        { const Q = ac(0, "equipo"), [a0, a1, b0, b1] = OBRA;
          const tramo = (P0, P1) => { const L = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]), n = Math.max(1, Math.round(L / 2.4));
            for (let i = 0; i < n; i++) { const f0 = i / n, f1 = (i + 1) / n, A = [P0[0] + (P1[0] - P0[0]) * f0, P0[1] + (P1[1] - P0[1]) * f0], B = [P0[0] + (P1[0] - P0[0]) * f1, P0[1] + (P1[1] - P0[1]) * f1];
              const nn = wd(-(P1[1] - P0[1]) / L, (P1[0] - P0[0]) / L, 0), c = cValla.clone().multiplyScalar(0.9 + 0.15 * hz(i + Math.round(P0[0]), 50));
              cara(Q, [E(A[0], A[1], 0), E(B[0], B[1], 0), E(B[0], B[1], 2.2), E(A[0], A[1], 2.2)], c, nn);
              cara(Q, [E(A[0], A[1], 1.5), E(B[0], B[1], 1.5), E(B[0], B[1], 1.75), E(A[0], A[1], 1.75)], cCono, nn);
              caja(Q, A[0] - 0.06, A[0] + 0.06, A[1] - 0.06, A[1] + 0.06, 0, 2.35, cMetal); } };
          tramo([a0, b0], [a1, b0]); tramo([a1, b0], [a1, -W2 - 0.5]); tramo([a1, W2 + 0.5], [a1, b1]); tramo([a1, b1], [a0, b1]); tramo([a0, b1], [a0, W2 + 2]); tramo([a0, -W2 - 2], [a0, b0]);
          for (let k = 0; k < 6; k++) { const cu = a0 + 2 + 3 * k, cv = k % 2 ? -W2 - 2.5 : W2 + 2.5; cilZ(Q, cu, cv, 0, 0.75, 0.2, 12, cCono, null, 0.03); cilZ(Q, cu, cv, 0.35, 0.5, 0.13, 12, cRed, null, 0.1); caja(Q, cu - 0.26, cu + 0.26, cv - 0.26, cv + 0.26, 0, 0.05, cCono); }
        }

        // ================= la autopista (queda: no baja con el corte)
        { const A = ac(0, "asf"), K = ac(0, "conc"), Q = ac(0, "equipo"), Ln = ac(0, "linea"), PS = ac(0, "pasto");
          const franja = (acc, v0, v1, z, col, paso = 30) => { const UA = cortes(UP0, UP1, paso, []); for (let i = 0; i + 1 < UA.length; i++) cara(acc, [E(UA[i], v0, z), E(UA[i + 1], v0, z), E(UA[i + 1], v1, z), E(UA[i], v1, z)], col.clone().multiplyScalar(0.94 + 0.1 * hz(i + Math.round(v0 * 7), 60)), [0, 1, 0]); };
          const tope = G.vaux ? G.vaux[1] : G.cerca[0][1];
          franja(PS, tope, VSPLIT, 0, cPasto2, 12);
          franja(PS, VF, G.lejos[G.lejos.length - 1][0] - 2.5, 0, cPasto2, 12);
          franja(A, G.lejos[G.lejos.length - 1][0] - 2.5, G.lejos[G.lejos.length - 1][0], 0, cAsfH);
          for (const [a, b] of [...G.cerca, ...G.lejos]) franja(A, a, b, 0, cAsf);
          if (G.vaux) { franja(A, G.vaux[0], G.vaux[1], 0, cAsf); caja(K, UP0, UP1, G.isla[0], G.isla[1], 0, 0.18, cConc, { tope: cPasto2 }); }
          // la mediana con su barrera (perfil genérico) y las luminarias
          caja(K, UP0, UP1, G.mediana[0], G.mediana[1], 0, 0.12, cConc, { tope: cConc.clone().multiplyScalar(0.92) });
          const vm = (G.mediana[0] + G.mediana[1]) / 2;
          for (const s of [-1, 1]) cara(K, [E(UP0, vm + s * 0.45, 0.12), E(UP1, vm + s * 0.45, 0.12), E(UP1, vm + s * 0.18, 1.05), E(UP0, vm + s * 0.18, 1.05)], cConcC, wd(0, s, 0.4));
          cara(K, [E(UP0, vm - 0.18, 1.05), E(UP1, vm - 0.18, 1.05), E(UP1, vm + 0.18, 1.05), E(UP0, vm + 0.18, 1.05)], cConcC, [0, 1, 0]);
          // las rayas: discontinuas entre carriles de un sentido, continuas en las orillas
          const raya = (v, z, dash, col) => { if (dash) { for (let u = UP0 + 2; u < UP1 - 4; u += 12) cara(Ln, [E(u, v - 0.08, z), E(u + 4, v - 0.08, z), E(u + 4, v + 0.08, z), E(u, v + 0.08, z)], col, [0, 1, 0]); }
            else cara(Ln, [E(UP0, v - 0.08, z), E(UP1, v - 0.08, z), E(UP1, v + 0.08, z), E(UP0, v + 0.08, z)], col, [0, 1, 0]); };
          for (const L of [G.cerca, G.lejos]) { L.forEach(([a, b], j) => { if (j) raya(b, 0.02, true, cRaya); }); raya(L[0][1] - 0.3, 0.02, false, cRaya); raya(L[L.length - 1][0] + 0.3, 0.02, false, cRaya); }
          raya(G.mediana[0] + 0.2, 0.13, false, cAmar); raya(G.mediana[1] - 0.2, 0.13, false, cAmar);
          if (G.vaux) { raya(G.vaux[0] + 0.3, 0.02, false, cRaya); raya(G.vaux[1] - 0.3, 0.02, false, cRaya); }
          const LUM = [];
          for (let u = UP0 + 14; u < UP1 - 5; u += 46) {
            cilZ(Q, u, vm, 1.05, 11.5, 0.16, 12, cPoste, cPoste, 0.11);
            for (const s of [-1, 1]) { barra(Q, [u, vm, 11.2], [u, vm + s * 3.6, 11.7], 0.07, cPoste, 6); LUM.push([u, vm + s * 3.9, 11.55]); }
          }
          // las cabezas de las luminarias: de noche, encendidas
          const F = ac(0, noche ? "focos" : "equipo");
          for (const [u, v, z] of LUM) caja(F, u - 0.7, u + 0.7, v - 0.45, v + 0.45, z - 0.18, z, noche ? cLuz : cMetal, { tope: cMetal });
          G._LUM = LUM;
        }

        // ================= las mallas estáticas
        const OPC = { tierra: { desfase: 0, lejos: 0.2 }, pasto: { desfase: 1, textura: 0.35, sombra: 0.85 }, rampa: { desfase: 1, textura: 0.35 },
          asf: { desfase: 1, textura: 0.45, sombra: 0.85 }, conc: { desfase: 1, textura: 0.25, lejos: 0.3 }, interior: { desfase: 1, textura: 0.3 },
          equipo: { desfase: 2 }, linea: { desfase: 3 }, red: { alfa: 0.35, desfase: 2 }, malla: { alfa: 0.28, desfase: 2 }, focos: { desfase: 2, luz: true } };
        const mats = [], MESH = [[], []], SECT = [[], []], RAMPA = [], INT = [];
        let matFoc = null;
        for (const P of [0, 1]) for (const n of Object.keys(AC[P])) {
          const acc = AC[P][n]; if (!acc.idx.length) continue;
          const base = n[0] === "s" && n !== "conc" ? "pasto" : n[0] === "l" && n !== "linea" ? "linea" : n;
          const op = OPC[base] || { desfase: 1 };
          if (base === "focos") malla.marcarLuz(acc, 0, 1);
          const mat = malla.material(op); mats.push(mat);
          const m = malla.poner(acc, mat, base === "linea" ? 4 : base === "red" || base === "malla" ? 6 : base === "tierra" ? 2 : 3);
          MESH[P].push(m);
          if (base === "focos") { matFoc = mat; malla.encender(mat, 1); mat.uniforms.uBrillo.value = 1.5; }
          if (/^[sl]\d+$/.test(n)) { const k = +n.slice(1); m.userData.linea = n[0] === "l"; (SECT[P][k] = SECT[P][k] || []).push(m); }
          if (n === "rampa") RAMPA.push(m);
          if (n === "interior") INT.push(mat);
        }

        // ================= «interior»: el canto de la cubierta en capas (losa, membrana, relleno, grama), las coronas de los
        // muros bajo la losa y el frente del cajón en U1; la sección en capas solo si además hay corte. Ocultos en reposo.
        const CANTO = [[], []], SECC = [[], []];
        if (losa) {
          const capas = PLANO ? [[Z_LI, Z_LS, PLANO.conc], [Z_LS, Z_LS + 0.07, PLANO.memb], [Z_LS + 0.07, -0.3, PLANO.rell], [-0.3, 0, PLANO.grama]]
            : [[Z_LI, Z_LS, cConc], [Z_LS, Z_LS + 0.07, cMembrana], [Z_LS + 0.07, -0.3, cRelleno], [-0.3, 0, cPasto2.clone().lerp(cTierra, 0.35)]];
          const cCorona = PLANO ? PLANO.corona : cConcC, cFrente = PLANO ? PLANO.frente : cTierraO;
          const ponerC = (acc, lista) => { if (!acc.idx.length) return; const mat = malla.material({ desfase: 1, textura: 0.25 }); mats.push(mat); const m = malla.poner(acc, mat, 3); m.visible = false; lista.push(m); };
          for (const [P, ua, ub] of [[0, UR, UC], [1, UC, U1]]) {
            const acc = malla.nueva(), UU = cortes(ua, ub, 12, []);
            for (let i = 0; i + 1 < UU.length; i++) {
              const a = UU[i], b = UU[i + 1], g = 0.93 + 0.12 * hz(i + P * 50, 110);
              for (const sg of [-1, 1]) {
                const v = sg * (W2 - 0.02);
                for (const [z0, z1, c] of capas) cara(acc, [E(a, v, z0), E(b, v, z0), E(b, v, z1), E(a, v, z1)], c.clone().multiplyScalar(g), wd(0, -sg, 0));
                // la corona del muro bajo la losa y su junta con ella
                cara(acc, [E(a, sg * WI, Z_LI), E(b, sg * WI, Z_LI), E(b, sg * W2, Z_LI), E(a, sg * W2, Z_LI)], cCorona.clone().multiplyScalar(g), [0, 1, 0]);
                // en el plano, la arista de la corona en línea (se lee a 200–300 m) y la cara del muro bajo la losa
                if (PLANO) { cara(acc, [E(a, sg * (WI - 0.01), Z_LI - 0.45), E(b, sg * (WI - 0.01), Z_LI - 0.45), E(b, sg * (WI - 0.01), Z_LI - 0.22), E(a, sg * (WI - 0.01), Z_LI - 0.22)], PLANO.corona, wd(0, -sg, 0));
                  cara(acc, [E(a, sg * (WI - 0.01), ZF + 0.02), E(b, sg * (WI - 0.01), ZF + 0.02), E(b, sg * (WI - 0.01), ZF + 0.25), E(a, sg * (WI - 0.01), ZF + 0.25)], PLANO.corona, wd(0, -sg, 0)); }
                cara(acc, [E(a, sg * (WI - 0.03), Z_LI - 0.22), E(b, sg * (WI - 0.03), Z_LI - 0.22), E(b, sg * (WI - 0.03), Z_LI), E(a, sg * (WI - 0.03), Z_LI)], cJunta, wd(0, -sg, 0));
              }
            }
            if (P === 1) {   // el frente del cajón en U1: tierra sin excavar más allá, con el fondo y los muros en su sección
              const u = U1 - 0.02, n = wd(-1, 0, 0);
              cara(acc, [E(u, -WI, ZF), E(u, WI, ZF), E(u, WI, Z_LI), E(u, -WI, Z_LI)], cFrente, n);
              for (const [z0, z1, c] of capas) cara(acc, [E(u, -W2, z0), E(u, W2, z0), E(u, W2, z1), E(u, -W2, z1)], c, n);
            }
            ponerC(acc, CANTO[P]);
            // la sección en capas (la cara de la cubierta en u = UC), por parte
            const sc = malla.nueva(), du = P === 0 ? 0.04 : -0.04, nn = wd(P === 0 ? 1 : -1, 0, 0);
            for (const [z0, z1, c] of capas) cara(sc, [E(UC + du, -W2, z0), E(UC + du, W2, z0), E(UC + du, W2, z1), E(UC + du, -W2, z1)], c.clone().multiplyScalar(1.05), nn);
            ponerC(sc, SECC[P]);
          }
        }

        // ================= lo que cambia con «excavar»: prismas vivos (los sectores de la losa, la tierra del interior, la de la rampa)
        const dinamica = (n) => {
          const NV = n * 24, pos = new Float32Array(NV * 3), col = new Float32Array(NV * 3), idx = [];
          for (let i = 0; i < n * 6; i++) { const q = i * 4; idx.push(q, q + 1, q + 2, q, q + 2, q + 3); }
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3));
          g.setIndex(NV > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1));
          const mat = malla.material({ desfase: 1, textura: 0.3 }); mats.push(mat);
          const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 3; scene.add(mesh);
          return { n, pos, col, g, mesh };
        };
        const NORM = [[0, 1, 0], [0, -1, 0], wd(0, -1, 0), wd(0, 1, 0), wd(-1, 0, 0), wd(1, 0, 0)].map((n) => sombra(...n));
        // un prisma de 8 esquinas locales (abajo u0v0, u1v0, u1v1, u0v1; arriba igual): tope, costados y extremos
        const prisma = (D, slot, Cn, cTop, cLado, cFin) => {
          const P = Cn.map((c) => E(...c)), o = slot * 24;
          const plano = Cn.every((c, i) => i >= 4 || Math.abs(Cn[i + 4][2] - c[2]) < 1e-3);
          const caras = [[4, 5, 6, 7], [0, 1, 2, 3], [0, 1, 5, 4], [3, 2, 6, 7], [0, 3, 7, 4], [1, 2, 6, 5]];
          const cc = [cTop, cLado, cLado, cLado, cFin || cLado, cFin || cLado];
          caras.forEach((f, k) => f.forEach((vi, j) => {
            const q = (o + k * 4 + j) * 3, Pv = plano ? P[0] : P[vi], l = NORM[k];
            D.pos[q] = Pv[0]; D.pos[q + 1] = Pv[1]; D.pos[q + 2] = Pv[2];
            D.col[q] = cc[k].r * l; D.col[q + 1] = cc[k].g * l; D.col[q + 2] = cc[k].b * l;
          }));
        };
        const recto = (u0, u1, v0, v1, z0, z1) => [[u0, v0, z0], [u1, v0, z0], [u1, v1, z0], [u0, v1, z0], [u0, v0, z1], [u1, v0, z1], [u1, v1, z1], [u0, v1, z1]];
        const nSec = losa ? NS * 4 : 0;
        // DYN: la cubierta por sectores (la que «interior» aparta); DYN2: la tierra del interior y la de la rampa
        const DYN = [dinamica(losa ? IC * 4 : 1), dinamica(losa ? (NS - IC) * 4 : 1)], DYN2 = [dinamica(2), dinamica(1)];
        const cMonton = cTierra.clone().lerp(cRelleno, 0.4);

        // ================= el montón de tierra que sale (genérico): una loma irregular junto a la rampa
        const MON = [U0 + LR * 0.5, W2 + 18], mon = malla.nueva();
        let mMon = null;
        { const R = 11, Hm = 4.6, nA = 20, nR = 5, c0 = E(MON[0], MON[1], 0);
          const pt = (ia, ir) => { const a = TAU * ia / nA, f = ir / nR, rr = R * f * (0.8 + 0.4 * hz(ia % nA, 70)), z = Hm * Math.pow(1 - f, 1.4) * (0.85 + 0.3 * hz(ia % nA + ir * 31, 71));
            return [MON[0] + rr * Math.cos(a) * 1.25, MON[1] + rr * Math.sin(a), ir === nR ? 0 : z]; };
          for (let ir = 0; ir < nR; ir++) for (let ia = 0; ia < nA; ia++) {
            const A = pt(ia, ir), B = pt(ia + 1, ir), Cc = pt(ia + 1, ir + 1), Dd = pt(ia, ir + 1);
            cara(mon, [E(...A), E(...B), E(...Cc), E(...Dd)], cMonton.clone().multiplyScalar(0.85 + 0.25 * hz(ia + ir * 40, 72)), [0, 1, 0]);
          }
          for (let i = 0; i < mon.pos.length; i += 3) { mon.pos[i] -= c0[0]; mon.pos[i + 1] -= c0[1]; mon.pos[i + 2] -= c0[2]; }
          mMon = malla.poner(mon, (() => { const m = malla.material({ desfase: 1, textura: 0.5 }); mats.push(m); return m; })(), 3); mMon.position.set(c0[0], c0[1], c0[2]); }

        // ================= el PLAN de los carriles: rayas discontinuas en el acento, de la unión a la rampa y al fondo
        const DASH = [[], []];
        const CAR = carrilesCajon(G, p.carriles, p.carril_motos);
        const bm = new Map(); CAR.forEach((c) => { for (const v of [c.v0, c.v1]) { const k = v.toFixed(2); bm.set(k, !!bm.get(k) || c.moto); } });
        const bordes = [...bm.entries()].map(([k, m]) => [+k, m]);
        const LL = (() => { let s = 0, a = enlace(G, 0); for (let i = 1; i <= 40; i++) { const b = enlace(G, i / 40); s += Math.hypot(b[0] - a[0], b[1] - a[1]); a = b; } return s; })();
        const raya = (P, key, A, B, w, col) => {   // una raya del plan de A a B ([u, v, z]), con su llave de orden
          const L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, nu = -(B[1] - A[1]) / L * w / 2, nv = (B[0] - A[0]) / L * w / 2;
          DASH[P].push({ key, P: [E(A[0] + nu, A[1] + nv, A[2]), E(B[0] + nu, B[1] + nv, B[2]), E(B[0] - nu, B[1] - nv, B[2]), E(A[0] - nu, A[1] - nv, A[2])], col });
        };
        // la unión (plan): dos orillas y el eje, de la superficie de la rampa al auxiliar
        // (en el plano, más gruesas y más largas: se leen a 200–300 m; en los demás estilos, como siempre)
        const KW = plano ? 2.4 : 1, DL = plano ? 5 : 3.5, GAP = plano ? 8 : 7;
        for (const lado of [-1, 0, 1]) for (let s = 0; s < LL; s += GAP) {
          const a = enlace(G, 1 - s / LL), b = enlace(G, 1 - Math.min(LL, s + DL) / LL);
          raya(0, s, [a[0], a[1] + lado * a[2], 0.05], [b[0], b[1] + lado * b[2], 0.05], (lado ? 0.3 : 0.2) * KW, cPlan);
        }
        // la rampa y el fondo del cajón: los bordes de los carriles (el de motos, con raya corta)
        for (const [v, moto] of bordes) {
          const dl = moto ? 1.6 * (plano ? 1.5 : 1) : DL, gap = moto ? 3.2 * (plano ? 1.4 : 1) : GAP;
          for (let u = U0 + 1; u < U1 - 1; u += gap) {
            const b = Math.min(U1 - 0.5, u + dl), z = (x) => (x < UR ? zr(x) : ZF) + 0.04;
            raya(u < UC ? 0 : 1, LL + (u - U0), [u, v, z(u)], [b, v, z(b)], (moto ? 0.22 : 0.3) * KW, moto ? cPlanM : cPlan);
          }
        }
        const KMAX = LL + (U1 - U0);
        const mDash = [0, 1].map((P) => {
          const L = DASH[P].sort((a, b) => a.key - b.key), acc = malla.nueva();
          L.forEach((d) => cara(acc, d.P, d.col, [0, 1, 0]));
          if (!acc.idx.length) return null;
          const mat = malla.material({ desfase: 4 }); mats.push(mat); mat.userData.b0 = plano ? 1.6 : 1.25; mat.uniforms.uBrillo.value = mat.userData.b0;
          const m = malla.poner(acc, mat, 5); m.visible = false;
          return { m, keys: L.map((d) => d.key) };
        });

        // ================= las luces que parpadean (balizas de la obra) y los charcos de luz de las luminarias
        const uPx = { value: 1 };
        const mkPts = (n, color) => {
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
          g.setAttribute("aS", new THREE.BufferAttribute(new Float32Array(n), 1)); g.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(n), 1));
          const mat = new THREE.ShaderMaterial({ uniforms: { uPx, cA: { value: color.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx; attribute float aS, aA; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.003 ? clamp(aS * uPx / max(1e-3, -mv.z), 1.5, 40.0) : 0.0; vA = aA; }",
            fragmentShader: sRGB + "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.75 * vA * exp(-r * r * 4.0); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = 10; scene.add(m); return g;
        };
        const BAL = [[OBRA[0], OBRA[2]], [OBRA[1], OBRA[2]], [OBRA[1], OBRA[3]], [OBRA[0], OBRA[3]], [OBRA[1], -W2 - 0.5], [OBRA[1], W2 + 0.5]];
        const gBal = mkPts(BAL.length, cCono.clone().lerp(cLuz, 0.3));
        BAL.forEach(([u, v], i) => { gBal.attributes.position.array.set(E(u, v, 2.5), i * 3); gBal.attributes.aS.array[i] = 1.6 * M; });
        if (noche) { const ch = malla.nueva();
          for (const [u, v] of G._LUM) { const q = ch.pos.length / 3, R = 9, n = 20, c0 = cLuz.clone().multiplyScalar(0.16), C0 = E(u, v, 0.04); ch.pos.push(...C0); ch.col.push(c0.r, c0.g, c0.b);
            for (let k = 0; k < n; k++) { ch.pos.push(...E(u + R * Math.cos(TAU * k / n), v + R * Math.sin(TAU * k / n), 0.04)); ch.col.push(0, 0, 0); }
            for (let k = 0; k < n; k++) ch.idx.push(q, q + 1 + k, q + 1 + ((k + 1) % n)); }
          const m = new THREE.Mesh(malla.geometria(ch), malla.material({ aditivo: true, desfase: 5 })); m.frustumCulled = false; m.renderOrder = 5; scene.add(m); }
        const polvo = MAQ.PARTICULAS ? MAQ.PARTICULAS.nube(ctx, 220, "polvo") : null;

        // ================= la gente (jugadores en las mitades de las canchas), los árboles y el tráfico de la autopista
        const NJ = Math.max(0, Math.min(30, p.jugadores | 0)), JUG = [];
        for (let j = 0; j < NJ; j++) {
          const ci = j % G.n, s = Math.floor(j / G.n) % 2 ? 1 : -1, cu = G.cu[ci], h = G.wc / 2;
          if (j < 2 * G.n && NJ >= 4 * G.n) JUG.push({ u: cu, v: s * (VC - 2.2), ru: 2.2, rv: 0.4, w: 0.5, f0: TAU * hz(j, 80), pose: "de_pie" });
          else JUG.push({ u: cu + (hz(j, 81) - 0.5) * (h * 1.3), v: s * (W2 + 6 + (VC - W2 - 14) * hz(j, 82)), ru: 3 + 6 * hz(j, 83), rv: 2 + 5 * hz(j, 84), w: (0.25 + 0.25 * hz(j, 85)) * (hz(j, 86) < 0.5 ? 1 : -1), f0: TAU * hz(j, 87), pose: hz(j, 88) < 0.18 ? "hablar" : "caminar" });
        }
        const camisas = [tonos.mal.clone(), tonos.medio.clone(), tonos.bien.clone(), lin(COL.costa).multiplyScalar(0.85), tonos.secundario.clone()];
        const TG = cl(+(p.tamano_gente === undefined ? 1 : p.tamano_gente), 1, 2);
        const opJ = { tamano: 1.15 * TG, lev: 0, orden: 6, semilla: p.semilla % 991, pieza: p.id, color: (j) => camisas[(j % G.n + (Math.floor(j / G.n) % 2) * 2) % camisas.length], pose: (j) => JUG[j].pose };
        const flJ = NJ ? (p.personajes !== false && MAQ.GENTE ? MAQ.GENTE.flota(ctx, (j) => TIPOS_GENTE[Math.floor(hz(j, 89) * TIPOS_GENTE.length) % TIPOS_GENTE.length], NJ, opJ) : ctx.flota("persona", NJ, opJ)) : null;
        const ARB = [];
        for (let u = UP0 + 6; u < UP1 - 4; u += 13) ARB.push([u + 4 * (hz(Math.round(u), 90) - 0.5), VB - 5 + 3 * hz(Math.round(u), 91)]);
        for (let u = UP0 + 10; u < UP1 - 6; u += 19) { if (u > U0 - 100 && u < UR + 6) continue; ARB.push([u + 3 * (hz(Math.round(u), 92) - 0.5), VFENCE + 3 + 1.5 * hz(Math.round(u), 93)]); }
        for (let k = 0; k < 10; k++) { const u = UP0 + 8 + (U0 - 105 - UP0 - 8) * hz(k, 94), v = -VC + 2 * VC * hz(k, 95); if (u < U0 - 100) ARB.push([u, v]); }
        G.cu.slice(0, -1).forEach((c, i) => { const ug = (c + G.cu[i + 1]) / 2; for (const v of [-38, -22, 22, 38]) ARB.push([ug, v + 2 * (hz(i * 7 + v, 96) - 0.5)]); });
        const flA = ARB.length ? ctx.flota("arbol", ARB.length, { tamano: 1, orden: 5, semilla: (p.semilla + 3) % 991, pieza: p.id }) : null;
        const VIAS = [];
        for (const [a, b] of G.lejos) VIAS.push({ v: (a + b) / 2, s: 1 });
        for (const [a, b] of G.cerca) VIAS.push({ v: (a + b) / 2, s: -1 });
        if (G.vaux) VIAS.push({ v: (G.vaux[0] + G.vaux[1]) / 2, s: -1, aux: true });
        const NV = Math.max(0, Math.min(30, p.vehiculos | 0)), VEH = [];
        for (let i = 0; i < NV; i++) { const via = VIAS[i % VIAS.length]; VEH.push({ v: via.v, s: via.s, f0: hz(i, 97), vel: via.aux ? 9 + 4 * hz(i, 98) : 15 + 9 * hz(i, 98) }); }
        const flC = NV ? ctx.flota("carro", NV, { tamano: 1, orden: 5, semilla: p.semilla % 997, pieza: p.id, luces: noche }) : null;

        const s = { id: p.id, p, G, E, W2D, Z, ux, uy, M, losa, excavado: cl(p.excavado), seccion: cl(p.seccion), trazo: cl(p.trazo),
          interior: cl(p.interior === undefined ? 0 : p.interior), INT, CANTO, SECC, DYN2, plano,
          mats, matFoc, MESH, SECT, RAMPA, DYN, prisma, recto, mMon, mDash, KMAX, gBal, BAL, uPx, polvo, noche,
          flJ, JUG, flA, ARB, flC, VEH, MON, cTierra, cTierraO, cConc, cMembrana, cRelleno, cPasto, cObra };
        MAQ.PASODEPRIMIDO.piezas[p.id] = { estado: (c) => estado(c || ctx, s), E, G, carriles: CAR };
        return s;
      });
    },
    en(t, lista, ctx) {
      for (const s of lista) {
        const G = s.G, { U0, UR, UC, U1, W2, ZF, DB, US } = G, WI = W2 - TW, E = s.E;
        const st = estado(ctx, s);
        // ---- resaltar: todo un poco más vivo
        const b = ctx.cuadro.brillo[s.id], kb = b ? cl((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m && m.uniforms && m.uniforms.uBrillo && m !== s.matFoc) m.uniforms.uBrillo.value = (m.userData.b0 || 1) * (1 + 0.3 * kb);
        // ---- «interior»: el cajón se aclara por dentro (dibujo, sin lámparas) y la cubierta se aparta sector por sector
        const ki = s3(st.interior), ver = ki > 0.001;
        for (const m of s.INT) m.uniforms.uBrillo.value *= 1 + (s.plano ? 0.9 : s.noche ? 1.1 : 0.55) * ki;
        // ---- «corte»: lo de las canchas en +u de la sección baja bajo el suelo
        const A = MAQ.ANIMAR, kc = A ? A.entraSale(st.corte) : s3(st.corte), baja = kc * (DB + 4) * s.M, fuera = st.corte >= 0.999;
        for (const m of s.MESH[1]) { m.position.y = -baja; m.visible = !fuera; }
        s.DYN[1].mesh.position.y = -baja; s.DYN[1].mesh.visible = !fuera;
        s.DYN2[1].mesh.position.y = -baja; s.DYN2[1].mesh.visible = !fuera;
        for (const P of [0, 1]) {
          for (const m of s.CANTO[P]) { m.visible = ver && !(P === 1 && fuera); m.position.y = P === 1 ? -baja : 0; }
          for (const m of s.SECC[P]) { m.visible = ver && st.corte > 0.001 && !(P === 1 && fuera); m.position.y = P === 1 ? -baja : 0; }
        }
        // ---- «excavar»: los sectores de la losa, la rampa, el frente de excavación y el montón
        const tierraP = s.cTierra, conc = s.cConc, memb = s.cMembrana, rell = s.cRelleno;
        const slot = [0, 0];
        if (s.losa) for (let k = 0; k < NS; k++) {
          const P = k >= IC ? 1 : 0, D = s.DYN[P], q = st.q[k], a = US[k], bU = US[k + 1];
          const fa = s3(q / 0.25), fb = cl((q - 0.25) / 0.2), fc = cl((q - 0.45) / 0.1), fd = s3((q - 0.55) / 0.3), fe = cl((q - 0.85) / 0.15);
          const zt = Z_PAS + (Z_LI - Z_PAS) * fa, aparte = ver && q >= 1;
          // la grama del sector cerrado: traslúcida con «interior» (su cubierta de prismas se aparta)
          // (la grama deja ver un 65 %; las líneas de las canchas siguen marcadas encima: el cajón va BAJO las canchas)
          for (const m of s.SECT[P][k] || []) { const U = m.material.uniforms, alfa = aparte ? 1 - (m.userData.linea ? 0.3 : s.plano ? 0.82 : 0.65) * ki : 1; U.uAlfa.value = alfa; m.material.transparent = alfa < 0.999; m.material.depthWrite = alfa >= 0.999; }
          if (aparte) { for (let j = 0; j < 4; j++) s.prisma(D, slot[P]++, s.recto(a, bU, -W2, W2, Z_LI, Z_LI), tierraP, rell, rell); }
          else {
          s.prisma(D, slot[P]++, s.recto(a, bU, -W2, W2, Z_LI, Math.max(Z_LI, zt)), tierraP, rell, rell);
          s.prisma(D, slot[P]++, s.recto(a, bU, -W2, W2, Z_LI, Z_LI + (Z_LS - Z_LI) * fb), conc, conc.clone().multiplyScalar(0.85), conc);
          s.prisma(D, slot[P]++, s.recto(a, a + (bU - a) * fc, -W2, W2, Z_LS, Z_LS + (fc > 0 ? 0.05 : 0)), memb, memb, memb);
          const zr2 = Z_LS + 0.05 + (Z_PAS - Z_LS - 0.05) * fd;
          s.prisma(D, slot[P]++, s.recto(a, bU, -W2, W2, Z_LS + 0.05, fd > 0 ? zr2 : Z_LS + 0.05), tierraP.clone().lerp(s.cPasto, fe), rell, rell);
          }
          // la grama de arriba con sus líneas: solo en reposo (antes de empezar o ya cerrado)
          for (const m of s.SECT[P][k] || []) m.visible = (q <= 0 || q >= 1) && !(P === 1 && fuera);
        } else for (let k = 0; k < NS; k++) { const P = k >= IC ? 1 : 0; for (const m of s.SECT[P][k] || []) m.visible = st.uF <= US[k] + 1e-6 && !(P === 1 && fuera); }
        // la tierra del interior: de uF a U1, partida en la sección
        const zTop = s.losa ? Z_LI : Z_PAS, slot2 = [0, 0];
        for (const [P, ua, ub] of [[0, UR, UC], [1, UC, U1]]) {
          const a = Math.max(ua, st.uF), D = s.DYN2[P];
          s.prisma(D, slot2[P]++, s.recto(a, Math.max(a, ub), -WI, WI, ZF, a < ub ? zTop : ZF), s.cTierraO, tierraP, tierraP.clone().multiplyScalar(0.9));
        }
        // la tierra de la rampa: su tope baja hasta el piso inclinado
        { const qr = s3(st.qr), za = (1 - qr) * Z_PAS + qr * 0, zb = (1 - qr) * Z_PAS + qr * ZF;
          const Cn = [[U0, -WI, 0], [UR, -WI, ZF], [UR, WI, ZF], [U0, WI, 0], [U0, -WI, za], [UR, -WI, zb], [UR, WI, zb], [U0, WI, za]];
          if (qr >= 0.999) for (const c of Cn) c[2] = c[0] === U0 ? 0 : ZF;
          s.prisma(s.DYN2[0], slot2[0]++, Cn, st.qr > 0 ? s.cTierraO : s.cPasto, tierraP, tierraP);
          for (const m of s.RAMPA) m.visible = st.qr <= 0; }
        for (const D of [...s.DYN, ...s.DYN2]) { D.g.attributes.position.needsUpdate = true; D.g.attributes.color.needsUpdate = true; }
        // el montón crece con lo que sale
        { const k = A ? A.sale(st.monton) : st.monton; s.mMon.visible = k > 0.01; s.mMon.scale.set(0.55 + 0.45 * k, Math.max(0.01, k), 0.55 + 0.45 * k); }
        // el polvo: en la boca mientras se excava la rampa o bajo la losa
        if (s.polvo) {
          s.polvo.limpiar();
          const act = (st.qr > 0 && st.qr < 1) || (st.f2 > 0 && st.f2 < 1);
          if (act) for (let k = 0; k < 3; k++) {
            const per = 2.4, tr = ((t + k * per / 3) % per + per) % per, uB = st.f2 > 0 ? UR - 3 : U0 + (UR - U0) * 0.6;
            const [x, y] = s.W2D(uB - 6 * ctx.hash(k, 7 + Math.floor((t + k * per / 3) / per)), (ctx.hash(k, 9) - 0.5) * WI);
            s.polvo.rafaga(tr, { x, y, lev: (st.f2 > 0 ? ZF + 0.5 : zr0(G, uB)), radio_m: 7, alto_m: 6, dur: per, cuantas: 60, semilla: k + 3 * Math.floor((t + k * per / 3) / per), k: 0.9 });
          }
          if (st.monton > 0 && st.monton < 1) { const per = 3, tr = ((t % per) + per) % per, [x, y] = s.W2D(s.MON[0], s.MON[1]); s.polvo.rafaga(tr, { x, y, lev: 3, radio_m: 9, alto_m: 5, dur: per, cuantas: 40, semilla: 11 + Math.floor(t / per), k: 0.7 }); }
          s.polvo.listo();
        }
        // ---- «carriles»: las rayas del plan aparecen de la unión hacia el fondo
        const kk = st.carriles, umbral = kk * s.KMAX * 1.0001;
        s.mDash.forEach((d, P) => { if (!d) return; let n = 0; while (n < d.keys.length && d.keys[n] <= umbral) n++;
          d.m.visible = kk > 0 && n > 0 && !(P === 1 && fuera); d.m.geometry.setDrawRange(0, n * 6); d.m.position.y = P === 1 ? -baja : 0; });
        // ---- las balizas de la obra (parpadean; de día, apenas)
        { const Aa = s.gBal.attributes.aA.array; for (let i = 0; i < s.BAL.length; i++) Aa[i] = (0.2 + 0.8 * Math.pow(0.5 + 0.5 * Math.cos(TAU * (t * 1.1 + i * 0.37)), 6)) * (s.noche ? 1 : 0.45);
          s.gBal.attributes.aA.needsUpdate = true; s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360)); }
        // ---- los jugadores (en su óvalo; los de la portería, de lado a lado)
        const zP = (u, v) => s.Z(0) - (v >= VSPLIT && u >= UC ? baja : 0);
        if (s.flJ) { s.JUG.forEach((j, i) => {
            const a = j.f0 + j.w * t, u = j.u + j.ru * Math.cos(a), v = j.v + j.rv * Math.sin(a), du = -j.ru * Math.sin(a) * j.w, dv = j.rv * Math.cos(a) * j.w;
            const [x, y] = s.W2D(u, v), dx = du * s.ux - dv * s.uy, dy = du * s.uy + dv * s.ux, vel = Math.hypot(du, dv), oc = fuera && u >= UC;
            s.flJ.poner(i, x, y, dx || 1, dy, oc ? 0 : 1, 0, vel, { z: zP(u, v) }); });
          s.flJ.listo(); }
        if (s.flA) { s.ARB.forEach(([u, v], i) => { const [x, y] = s.W2D(u, v), oc = fuera && v >= VSPLIT && u >= UC; s.flA.poner(i, x, y, 1, 0, oc ? 0 : 0.9 + 0.3 * ctx.hash(i, 99), 0, 0, { z: zP(u, v) }); }); s.flA.listo(); }
        // ---- el tráfico: cada carro en su carril, en su sentido (nunca dentro del paso)
        if (s.flC) { const span = G.UP1 - G.UP0;
          s.VEH.forEach((c, i) => { const q = ((c.f0 + t * c.vel / span) % 1 + 1) % 1, u = c.s > 0 ? G.UP0 + span * q : G.UP1 - span * q;
            const k = cl(Math.min(u - G.UP0, G.UP1 - u) / 10), [x, y] = s.W2D(u, c.v);
            s.flC.poner(i, x, y, c.s * s.ux, c.s * s.uy, k, 0, c.vel, { z: s.Z(0) }); });
          s.flC.listo(); }
      }
    },
  };
  function zr0(G, u) { return G.ZF * cl((u - G.U0) / (G.UR - G.U0)) + 0.3; }
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
