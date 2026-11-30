// Pieza «acuiferocorte» (ficha: acuiferocorte.json; reglas: scripts/maqueta_tipos/acuiferocorte.py): un bloque-diagrama
// GENÉRICO de una ciudad sobre un valle y su acuífero (esquema, no a escala, sin lugar real). Centrado en `lugar` y
// orientado por `rumbo` (u: de la ciudad al cerro; v: a su izquierda; la CARA del frente es v = −WV). METROS × `tamano`;
// z = altura sobre el piso de la ciudad (0); el bloque baja D y se apoya en el suelo del mundo.
// - ARRIBA: la CIUDAD sobre asfalto (calles con línea de centro, manzanas con banqueta, edificios con ventanas por piso,
//   azotea con pretil y tinaco); a un lado, si `cerro`, un CERRO de bosque.
// - LOS POZOS (`pozos`, al borde del frente para verse en el corte): unos con su sitio genérico (patio de grava, caseta de
//   block con tablero, cabezal y motor, poste con transformador, tanque elevado), otros como el pozo propio de un edificio.
//   Cada uno baja como un TUBO con su bomba sumergible y el cable a la superficie; `hondos` cruzan la capa sellante.
// - EN EL CORTE: relleno bajo el asfalto, la CAPA POROSA (seca arriba, saturada abajo, con el NIVEL FREÁTICO como línea
//   azul), la CAPA SELLANTE y la ROCA FRACTURADA con agua en sus grietas.
// - EL MECANISMO (seek puro): con bomba, el nivel se hunde en EMBUDO junto a cada pozo (cono genérico, sin medida); el nivel
//   va de `nivel` a `nivel_final` desde `baja_desde` en `baja_s` (o lo mueve un evento por la fase «bajar» de la pieza);
//   cuando el nivel queda bajo el fondo de un tubo, ese pozo se seca: su agua deja de subir y su cono se cierra.
// - CON VIDA: el agua sube en pulsos por los tubos; la lluvia cae; en el cerro se infiltra hasta el nivel y en el asfalto
//   escurre por las calles; carros por las calles; de noche, ventanas, lámparas de las casetas y faros.
// Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin); sin texto ni números. La misma cuenta vive en acuiferocorte.py.
(function (MAQ) {
  const L = 250, WV = 150, D = 220, TAU = 2 * Math.PI;
  const UCIT = 80, UCUM = 185, HC = 78;                 // la ciudad llega a UCIT; la cumbre del cerro en UCUM
  const ZS0 = -126, ZS1 = -146;                          // techo y piso de la capa sellante
  const A_CONO = 22, R_CONO = 30, ROWS = 112;                         // el embudo (ilustrativo)
  const P_MZ = 56, CALLE = 12;                            // la manzana y la calle
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const fase = (s) => ((s * 0.6180339887) % 1) * TAU;
  const ucit = (cerro) => (cerro ? UCIT : L);
  const alto = (u, v, ph, cerro) => {
    if (!cerro || u <= UCIT) return 0;
    const f = liso(UCIT, UCUM, u) * (1 - 0.3 * liso(UCUM + 20, L, u));
    return HC * f * (0.82 + 0.12 * Math.sin(v / 55 + ph) + 0.06 * Math.sin(v / 23 + 2 * ph)) + 3 * Math.sin(u / 31 + ph) * Math.sin(v / 27) * liso(UCIT, UCIT + 40, u);
  };
  const sello0 = (u, ph) => ZS0 + 4 * Math.sin(u / 70 + ph) + 2 * Math.sin(u / 23 + 2 * ph);
  const sello1 = (u, ph) => ZS1 + 3 * Math.sin(u / 61 + 1.7 * ph);
  const callesU = (cerro) => { const a = []; for (let u = -L + 30; u < ucit(cerro) - 8; u += P_MZ) a.push(u); return a; };
  const callesV = () => { const a = []; for (let v = -WV + 34; v < WV - 8; v += P_MZ) a.push(v); return a; };
  // dónde va cada pozo (u) y cuál es hondo: la misma cuenta en el .py
  const pozosU = (n, hondos, cerro) => {
    const a = -L + 36, b = ucit(cerro) - 26, CU = callesU(cerro), out = [];
    for (let i = 0; i < n; i++) {
      let u = a + (b - a) * (i + 0.5) / n;
      for (const c of CU) if (Math.abs(u - c) < 20) u = c + (u >= c ? 20 : -20);
      out.push(u);
    }
    const hondo = out.map(() => false);
    for (let k = 0; k < Math.min(hondos, n); k++) hondo[Math.min(n - 1, Math.round((k + 0.5) * n / Math.min(hondos, n) - 0.5))] = true;
    return { u: out, hondo };
  };
  // Lo que la pieza PUBLICA para sus eventos (abatir, infiltrar; m472): sus constantes y, por id, su ESTADO armado
  // (MAQ.ACUIFEROCORTE.piezas[id], como MAQ.ALDEA): la geometría (M, E, W2, wd, h, hz, POZOS con su fondo `zf`, EDIF
  // [[u0, u1, v0, v1, H]], CU y CV: las calles), techo(u, v) (la azotea o el asfalto), loma(u), sello(u) y piso(u) (el techo de la capa
  // sellante y hasta dónde baja el nivel), y el NIVEL del cuadro: nivelBase(t) (la z del nivel sin conos; cuenta la fase «bajar»), kP(t) (por pozo:
  // cuánto le llega el agua) y zN(t, u, v) (la z del nivel con los embudos). Nadie copia esta cuenta.
  MAQ.ACUIFEROCORTE = { alto, L, WV, D, UCIT, pozosU, A_CONO, R_CONO, P_MZ, CALLE, ZS0, ZS1, piezas: {} };
  const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

  MAQ.PIEZAS.acuiferocorte = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      MAQ.ACUIFEROCORTE.piezas = {};
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      const ico = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      // ---- los tonos (todos del estilo)
      const cAsf = tonos.asfalto.clone().lerp(tonos.calle, 0.35).multiplyScalar(oscuro ? 1.1 : 0.9);
      const cCalle = tonos.calle.clone().multiplyScalar(oscuro ? 1.0 : 0.85), cRaya = tonos.linea.clone().lerp(tonos.muro, 0.5);
      const cBanq = tonos.pavimento.clone().lerp(tonos.muro, 0.3);
      const cGrava = tonos.pavimento.clone().lerp(tonos.arena, 0.35).multiplyScalar(0.9);
      const cMuros = [tonos.muro.clone(), tonos.muro.clone().lerp(C("tierra_alta"), 0.22), tonos.muro.clone().lerp(C("costa"), 0.25),
        tonos.muro.clone().lerp(tonos.pavimento, 0.4), tonos.muro.clone().lerp(tonos.secundario, 0.15)];
      const cAzotea = tonos.pavimento.clone().lerp(tonos.muro, 0.5).multiplyScalar(0.88);
      const cVidrio = tonos.agua.clone().lerp(tonos.linea, 0.45).multiplyScalar(oscuro ? 0.6 : 0.55);
      const cLuz = C("luces", "acento");
      const cBosque = tonos.verde.clone().lerp(tonos.campo2, 0.3).multiplyScalar(oscuro ? 0.95 : 0.74);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.15).multiplyScalar(oscuro ? 1.2 : 0.82);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
      const cAsfC = tonos.asfalto.clone().multiplyScalar(0.7);
      const cRelleno = C("tierra_media").lerp(tonos.muro, 0.3).multiplyScalar(0.8);
      const cHumus = C("tierra_media").lerp(tonos.asfalto, 0.45).multiplyScalar(0.7);
      const cPoroso = C("tierra_alta").lerp(tonos.arena, 0.45).multiplyScalar(oscuro ? 1.0 : 0.96);
      const cMojado = cPoroso.clone().lerp(tonos.agua, 0.62).lerp(C("costa"), 0.12).multiplyScalar(oscuro ? 1.05 : 0.86);
      const cSello = C("tierra_media").lerp(tonos.asfalto, 0.35).lerp(tonos.techo, 0.15).multiplyScalar(0.78);
      const cRoca = tonos.muro.clone().lerp(tonos.asfalto, 0.5).multiplyScalar(0.8), cRoca2 = cRoca.clone().lerp(C("tierra_media"), 0.3).multiplyScalar(0.85);
      const cGrieta = tonos.agua.clone().lerp(C("costa"), 0.3).multiplyScalar(oscuro ? 1.4 : 0.85);
      const cNivel = tonos.agua.clone().lerp(C("costa"), 0.45).multiplyScalar(oscuro ? 2.0 : 1.2);
      const cAguaV = tonos.agua.clone().lerp(C("costa"), 0.5).multiplyScalar(oscuro ? 2.2 : 1.25);
      const cTubo = tonos.asfalto.clone().lerp(tonos.pavimento, 0.55).multiplyScalar(oscuro ? 1.25 : 1.05), cTuboO = cTubo.clone().multiplyScalar(0.7);
      const cBomba = tonos.secundario.clone().lerp(tonos.linea, 0.25), cCable = tonos.linea.clone().lerp(tonos.asfalto, 0.6).multiplyScalar(0.6);
      const cBlock = tonos.muro.clone().lerp(tonos.pavimento, 0.45), cZocalo = tonos.muro.clone().lerp(tonos.asfalto, 0.45);
      const cConcreto = tonos.pavimento.clone().lerp(tonos.muro, 0.35), cMetal = tonos.linea.clone().lerp(tonos.pavimento, 0.35);
      const cTanque = tonos.muro.clone().lerp(tonos.linea, 0.3).lerp(C("costa"), 0.12), cLamina = tonos.techo.clone().lerp(tonos.linea, 0.3);
      const cPuerta = C("tierra_alta").lerp(tonos.asfalto, 0.35).multiplyScalar(0.75), cHueco = tonos.linea.clone().lerp(tonos.asfalto, 0.5).multiplyScalar(0.5);
      const cLluvia = C("costa").lerp(tonos.agua, 0.35);

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K, ph = fase(p.semilla), CERRO = !!p.cerro, UC = ucit(CERRO);
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const y0 = ctx.suelo(p.x, p.y);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, z) => { const [x, y] = W2(u, v); return [x, y0 + (D + z) * M, -y]; };
        const h = (u, v) => alto(u, v, ph, CERRO);
        const wd = (du, dv, dz) => [du * ux - dv * uy, dz, -(du * uy + dv * ux)];
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const q = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (q(ix, iy) * (1 - sx) + q(ix + 1, iy) * sx) * (1 - sy) + (q(ix, iy + 1) * (1 - sx) + q(ix + 1, iy + 1) * sx) * sy;
        };
        const nueva = () => malla.nueva();
        const top = nueva(), solido = nueva(), veg = nueva(), focos = nueva(), equipo = nueva(), marcas = nueva();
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
        // una caja en (u, v, z) local; op: {tope, sinTope}
        const caja = (acc, u0, u1, v0, v1, z0, z1, col, op = {}) => {
          const P = (u, v, z) => E(u, v, z);
          if (!op.sinTope) cara(acc, [P(u0, v0, z1), P(u1, v0, z1), P(u1, v1, z1), P(u0, v1, z1)], op.tope || col, [0, 1, 0]);
          cara(acc, [P(u0, v0, z0), P(u1, v0, z0), P(u1, v0, z1), P(u0, v0, z1)], col, wd(0, -1, 0));
          cara(acc, [P(u1, v1, z0), P(u0, v1, z0), P(u0, v1, z1), P(u1, v1, z1)], col, wd(0, 1, 0));
          cara(acc, [P(u0, v1, z0), P(u0, v0, z0), P(u0, v0, z1), P(u0, v1, z1)], col, wd(-1, 0, 0));
          cara(acc, [P(u1, v0, z0), P(u1, v1, z0), P(u1, v1, z1), P(u1, v0, z1)], col, wd(1, 0, 0));
        };
        const cil = (acc, u, v, z0, z1, R, n, col, tapa, R1) => {
          const Rb = R1 === undefined ? R : R1;
          for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n, am = (a0 + a1) / 2;
            cara(acc, [E(u + R * Math.cos(a0), v + R * Math.sin(a0), z0), E(u + R * Math.cos(a1), v + R * Math.sin(a1), z0),
              E(u + Rb * Math.cos(a1), v + Rb * Math.sin(a1), z1), E(u + Rb * Math.cos(a0), v + Rb * Math.sin(a0), z1)], col, wd(Math.cos(am), Math.sin(am), 0)); }
          if (tapa) { const Cc = E(u, v, z1);
            for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n;
              cara(acc, [Cc, E(u + Rb * Math.cos(a0), v + Rb * Math.sin(a0), z1), E(u + Rb * Math.cos(a1), v + Rb * Math.sin(a1), z1), Cc], tapa, [0, 1, 0]); } }
        };
        const barra = (acc, a, b, R, col) => {         // una barra entre dos puntos locales [u, v, z]
          const A = E(...a), B = E(...b), d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, ax = d.map((x) => x / l);
          let p1 = Math.abs(ax[1]) < 0.9 ? [ax[2], 0, -ax[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
          const p2 = [ax[1] * p1[2] - ax[2] * p1[1], ax[2] * p1[0] - ax[0] * p1[2], ax[0] * p1[1] - ax[1] * p1[0]], rr = R * M;
          const o = (t) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
          for (let i = 0; i < 6; i++) { const t0 = TAU * i / 6, t1 = TAU * (i + 1) / 6; cara(acc, [S(A, o(t0)), S(A, o(t1)), S(B, o(t1)), S(B, o(t0))], col, o((t0 + t1) / 2)); }
        };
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

        // ================= los pozos
        const NP = clamp(p.pozos | 0, 1, 6), PZ = pozosU(NP, clamp(p.hondos | 0, 0, 3), CERRO);
        const POZOS = PZ.u.map((u, i) => {
          const hondo = PZ.hondo[i], edificio = !hondo && i % 2 === 1;
          const zf = hondo ? -200 - 8 * hz(i, 1) : -92 - 12 * hz(i, 2);
          return { u, v: -WV, hondo, edificio, zf };
        });
        const libre = (u, v, m) => POZOS.every((q) => Math.abs(u - q.u) > 11 + m || v > -WV + 30 + m);

        // ================= la tapa: asfalto en la ciudad, bosque en el cerro
        const CU = callesU(CERRO), CV = callesV();
        { const du = 4, dv = 6, nu = Math.round(2 * L / du), nv = Math.round(2 * WV / dv), q0 = top.pos.length / 3;
          for (let j = 0; j <= nv; j++) { const v = -WV + 2 * WV * j / nv;
            for (let i = 0; i <= nu; i++) { const u = -L + 2 * L * i / nu, z = h(u, v);
              const zz = (uu, vv) => h(uu, vv), nx = (zz(u - 2, v) - zz(u + 2, v)) / 4, ny = (zz(u, v - 3) - zz(u, v + 3)) / 6;
              const nn = wd(nx, ny, 1), ln = Math.hypot(...nn), l = sombra(nn[0] / ln, nn[1] / ln, nn[2] / ln);
              const f = liso(UC - 6, UC + 18, u), n1 = ruido(u, v, 40, 3), n2 = ruido(u, v, 9, 4);
              const c = cAsf.clone().multiplyScalar(0.94 + 0.08 * n2).lerp(cBosque.clone().multiplyScalar(0.85 + 0.25 * n1), CERRO ? f : 0);
              const P = E(u, v, z); top.pos.push(...P); top.col.push(c.r * l, c.g * l, c.b * l); } }
          for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = q0 + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; top.idx.push(a, c, b, b, c, d); } }
        // las calles: banda más oscura con su raya de centro discontinua; entre ellas, las manzanas con banqueta
        const enCalle = (u, v) => CU.some((c) => Math.abs(u - c) < CALLE / 2) || CV.some((c) => Math.abs(v - c) < CALLE / 2);
        for (const c of CU) { caja(marcas, c - CALLE / 2, c + CALLE / 2, -WV, WV, 0, 0.06, cCalle, {});
          for (let v = -WV + 4; v < WV - 4; v += 9) caja(marcas, c - 0.2, c + 0.2, v, v + 4.5, 0.06, 0.1, cRaya, {}); }
        for (const c of CV) { caja(marcas, -L, UC - 2, c - CALLE / 2, c + CALLE / 2, 0, 0.06, cCalle, {});
          for (let u = -L + 4; u < UC - 6; u += 9) caja(marcas, u, u + 4.5, c - 0.2, c + 0.2, 0.06, 0.1, cRaya, {}); }
        const cortes = (lista, a, b) => { const out = [a]; for (const c of lista) { out.push(c - CALLE / 2, c + CALLE / 2); } out.push(b); const r_ = []; for (let i = 0; i < out.length; i += 2) if (out[i + 1] - out[i] > 6) r_.push([out[i], out[i + 1]]); return r_; };
        const MU = cortes(CU, -L, UC - 2), MV = cortes(CV, -WV, WV);
        // ventanas por piso en una cara del edificio (de noche, parte encendidas)
        const ventanas = (u0, u1, v0, v1, zt, k, cara_) => {
          const pisos = Math.floor((zt - 2) / 3.4);
          for (let f = 0; f < pisos; f++) {
            const z0 = 2.2 + f * 3.4, z1 = z0 + 1.5;
            const on = noche && hz(k * 37 + f * 5 + cara_, 9) < 0.62, acc = on ? focos : equipo, col = on ? cLuz.clone().multiplyScalar(0.85 + 0.25 * hz(k + f, 10)) : cVidrio;
            const e = 0.12;
            if (cara_ === 0) cara(acc, [E(u0 + 1, v0 - e, z0), E(u1 - 1, v0 - e, z0), E(u1 - 1, v0 - e, z1), E(u0 + 1, v0 - e, z1)], col, wd(0, -1, 0));
            if (cara_ === 1) cara(acc, [E(u1 - 1, v1 + e, z0), E(u0 + 1, v1 + e, z0), E(u0 + 1, v1 + e, z1), E(u1 - 1, v1 + e, z1)], col, wd(0, 1, 0));
            if (cara_ === 2) cara(acc, [E(u0 - e, v1 - 1, z0), E(u0 - e, v0 + 1, z0), E(u0 - e, v0 + 1, z1), E(u0 - e, v1 - 1, z1)], col, wd(-1, 0, 0));
            if (cara_ === 3) cara(acc, [E(u1 + e, v0 + 1, z0), E(u1 + e, v1 - 1, z0), E(u1 + e, v1 - 1, z1), E(u1 + e, v0 + 1, z1)], col, wd(1, 0, 0));
          }
        };
        const EDIF = [];                                   // [[u0, u1, v0, v1, H]]: lo publica la pieza (la lluvia moja sus azoteas)
        const edificio = (u0, u1, v0, v1, H, k) => {
          EDIF.push([u0, u1, v0, v1, H]);
          const col = cMuros[Math.floor(hz(k, 11) * cMuros.length) % cMuros.length].clone().multiplyScalar(0.9 + 0.16 * hz(k, 12));
          caja(solido, u0, u1, v0, v1, 0.25, 1.4, cZocalo, {});
          caja(solido, u0 + 0.1, u1 - 0.1, v0 + 0.1, v1 - 0.1, 1.4, H, col, { tope: cAzotea });
          // el pretil y, en algunos, el tinaco y el cuarto de máquinas
          caja(solido, u0, u1, v0, v0 + 0.4, H, H + 1.1, col, {}); caja(solido, u0, u1, v1 - 0.4, v1, H, H + 1.1, col, {});
          caja(solido, u0, u0 + 0.4, v0, v1, H, H + 1.1, col, {}); caja(solido, u1 - 0.4, u1, v0, v1, H, H + 1.1, col, {});
          if (hz(k, 13) < 0.7) cil(solido, u0 + 2.4 + (u1 - u0 - 4.8) * hz(k, 14), v0 + 2.4 + (v1 - v0 - 4.8) * hz(k, 15), H, H + 2.2, 1.1, 12, cTanque, cTanque.clone().multiplyScalar(0.9));
          if (H > 18) caja(solido, (u0 + u1) / 2 - 2, (u0 + u1) / 2 + 2, (v0 + v1) / 2 - 1.6, (v0 + v1) / 2 + 1.6, H, H + 3, cBlock, {});
          for (let c = 0; c < 4; c++) ventanas(u0, u1, v0, v1, H, k, c);
        };
        let kb = 0;
        for (const [ua, ub] of MU) for (const [va, vb] of MV) {
          caja(solido, ua + 0.5, ub - 0.5, va + 0.5, vb - 0.5, 0.06, 0.25, cBanq, {});
          // la manzana en 2 × 2 lotes
          const nu = (ub - ua) > 30 ? 2 : 1, nv = (vb - va) > 30 ? 2 : 1;
          for (let a = 0; a < nu; a++) for (let b = 0; b < nv; b++) {
            const lu0 = ua + 3 + (ub - ua - 6) * a / nu, lu1 = ua + 3 + (ub - ua - 6) * (a + 1) / nu, lv0 = va + 3 + (vb - va - 6) * b / nv, lv1 = va + 3 + (vb - va - 6) * (b + 1) / nv;
            const k = kb++;
            if (!libre((lu0 + lu1) / 2, lv0, 6) || hz(k, 16) > 0.9) continue;
            const m = 0.8 + 1.6 * hz(k, 17), H = 7 + 34 * Math.pow(hz(k, 18), 2) * (1 - 0.4 * liso(UC - 60, UC, lu1));
            edificio(lu0 + m, lu1 - m, lv0 + m, lv1 - m, H, k);
          }
        }

        // ================= el cerro: bosque (más denso arriba)
        if (CERRO) {
          for (let i = 0, k = 0; i < 5000 && k < 900; i++) {
            const u = UC + 8 + (L - UC - 12) * hz(i, 20), v = -WV + 5 + (2 * WV - 10) * hz(i, 21);
            const dens = 0.35 + 0.55 * liso(UC, UC + 60, u) + 0.2 * (ruido(u, v, 50, 22) - 0.5);
            if (hz(i, 23) > dens) continue;
            const z = h(u, v), al = 12 + 9 * hz(i, 24), rc = 5 + 3 * hz(i, 25), B = E(u, v, z - 0.8);
            solid(veg, oct, [B[0], B[1] + al * 0.25 * M, B[2]], 0.8, al * 0.3, 0.8, 0, cTronco);
            solid(veg, ico, [B[0], B[1] + al * 0.62 * M, B[2]], rc, al * 0.42, rc * (0.85 + 0.3 * hz(i, 27)), TAU * hz(i, 28), cCopa.clone().multiplyScalar(0.8 + 0.32 * hz(i, 26)));
            k++;
          }
        }

        // ================= los pozos: el sitio, el tubo con su bomba y el cable
        const lamparas = [];
        POZOS.forEach((q, i) => {
          const u = q.u, v0 = -WV;
          if (q.edificio) {
            // el pozo propio de un edificio: el mismo esquema en pequeño, bajo el edificio
            edificio(u - 10, u + 10, v0 + 2, v0 + 22, 30 + 14 * hz(i, 30), 900 + i);
            caja(equipo, u - 1.8, u + 1.8, v0 + 0.3, v0 + 2, 0.25, 1.8, cConcreto, {});
          } else {
            // el sitio genérico: patio de grava con cerco, caseta con tablero, cabezal y motor, transformador y tanque elevado
            caja(solido, u - 11, u + 11, v0 + 0.5, v0 + 27, 0.06, 0.3, cGrava, {});
            for (let s = -11; s <= 11; s += 2.75) { barra(equipo, [s + u, v0 + 0.8, 0.3], [s + u, v0 + 0.8, 2.2], 0.08, cMetal); barra(equipo, [s + u, v0 + 26.7, 0.3], [s + u, v0 + 26.7, 2.2], 0.08, cMetal); }
            for (const vv of [v0 + 0.8, v0 + 26.7]) barra(equipo, [u - 11, vv, 2.1], [u + 11, vv, 2.1], 0.06, cMetal);
            for (const uu of [u - 11, u + 11]) { barra(equipo, [uu, v0 + 0.8, 2.1], [uu, v0 + 26.7, 2.1], 0.06, cMetal); }
            // la caseta: block con zócalo, losa con pretil, puerta, ventana y el tablero afuera
            const cu0 = u + 1.5, cu1 = u + 9.5, cv0 = v0 + 14, cv1 = v0 + 21;
            caja(solido, cu0, cu1, cv0, cv1, 0.3, 0.9, cZocalo, {});
            caja(solido, cu0 + 0.1, cu1 - 0.1, cv0 + 0.1, cv1 - 0.1, 0.9, 4.2, cBlock, {});
            caja(solido, cu0 - 0.4, cu1 + 0.4, cv0 - 0.4, cv1 + 0.4, 4.2, 4.6, cConcreto, {});
            cara(equipo, [E(cu0 + 1.5, cv0 - 0.06, 0.4), E(cu0 + 3, cv0 - 0.06, 0.4), E(cu0 + 3, cv0 - 0.06, 2.7), E(cu0 + 1.5, cv0 - 0.06, 2.7)], cPuerta, wd(0, -1, 0));
            cara(equipo, [E(cu1 - 3, cv0 - 0.06, 1.8), E(cu1 - 1.2, cv0 - 0.06, 1.8), E(cu1 - 1.2, cv0 - 0.06, 3.0), E(cu1 - 1.2 - 1.8, cv0 - 0.06, 3.0)], cHueco, wd(0, -1, 0));
            caja(equipo, cu0 + 3.6, cu0 + 5.0, cv0 - 0.5, cv0 - 0.1, 1.0, 2.6, cMetal, {});
            lamparas.push(E(cu0 + 2.25, cv0 - 0.7, 3.3));
            // el cabezal del pozo con su motor vertical bajo un techito, y la descarga al tanque
            caja(solido, u - 2.2, u + 2.2, v0 + 0.4, v0 + 4.4, 0.3, 1.0, cConcreto, {});
            cil(equipo, u, v0 + 2.4, 1.0, 2.6, 1.0, 14, cTubo, null);
            cil(equipo, u, v0 + 2.4, 2.6, 5.0, 1.3, 14, cBomba, cBomba.clone().multiplyScalar(0.85));
            for (const [a, b] of [[-2.4, 0.6], [2.4, 0.6], [-2.4, 4.2], [2.4, 4.2]]) barra(equipo, [u + a, v0 + 2.4 + b - 2.4, 0.3], [u + a, v0 + 2.4 + b - 2.4, 6.4], 0.1, cMetal);
            caja(equipo, u - 2.8, u + 2.8, v0 - 0.2, v0 + 5, 6.4, 6.6, cLamina, {});
            barra(equipo, [u, v0 + 3.6, 1.9], [u - 6, v0 + 13, 1.9], 0.35, cTubo);
            // el tanque elevado: cuatro patas con riostras, tanque y techo cónico
            const tu = u - 6, tv = v0 + 17;
            for (const [a, b] of [[-2.2, -2.2], [2.2, -2.2], [2.2, 2.2], [-2.2, 2.2]]) barra(equipo, [tu + a, tv + b, 0.3], [tu + a * 0.8, tv + b * 0.8, 13], 0.22, cMetal);
            for (const z of [4.5, 9]) { barra(equipo, [tu - 2.1, tv - 2.1, z], [tu + 2.1, tv - 2.1, z], 0.1, cMetal); barra(equipo, [tu - 2.1, tv + 2.1, z], [tu + 2.1, tv + 2.1, z], 0.1, cMetal);
              barra(equipo, [tu - 2.1, tv - 2.1, z], [tu - 2.1, tv + 2.1, z], 0.1, cMetal); barra(equipo, [tu + 2.1, tv - 2.1, z], [tu + 2.1, tv + 2.1, z], 0.1, cMetal); }
            barra(equipo, [tu, tv - 3.5, 1.9], [tu, tv - 3.5, 13], 0.3, cTubo);
            caja(equipo, tu - 3.4, tu + 3.4, tv - 3.4, tv + 3.4, 13, 13.4, cConcreto, {});
            cil(solido, tu, tv, 13.4, 18.6, 3.1, 16, cTanque, null);
            cil(solido, tu, tv, 18.6, 20.4, 3.3, 16, cLamina, null, 0.3);
            // el poste con su transformador y la acometida a la caseta
            const pu = u + 8.5, pv = v0 + 4;
            cil(equipo, pu, pv, 0.3, 12.5, 0.32, 8, cConcreto, cConcreto, 0.22);
            barra(equipo, [pu - 1.8, pv, 11.6], [pu + 1.8, pv, 11.6], 0.12, cMetal);
            cil(equipo, pu + 0.7, pv, 8.2, 10.2, 0.6, 12, cMetal, cMetal.clone().multiplyScalar(0.8));
            barra(equipo, [pu, pv, 9], [cu1 - 1, cv0 - 0.2, 3.8], 0.06, cCable);
          }
          // el tubo (medio afuera de la cara del frente), la bomba sumergible al fondo y el cable a la superficie
          cil(equipo, u, v0, q.zf, 0.6, 2.1, 14, cTubo, cTuboO);
          cil(equipo, u, v0, q.zf - 1.5, q.zf + 10, 2.9, 14, cBomba, cTuboO);
          barra(equipo, [u + 2.6, v0 - 1.3, q.zf + 9], [u + 2.6, v0 - 1.3, 0.4], 0.35, cCable);
        });

        // ================= las caras del bloque: dinámicas (el nivel del agua tiñe la capa porosa)
        const colBase = (u, v, z, tp, mojado) => {
          const d = tp - z, ciudad = tp < 0.5;
          if (ciudad && d < 2.2) return cAsfC.clone();
          if (d < 9) return (ciudad ? cRelleno : cHumus).clone().multiplyScalar(0.9 + 0.12 * ruido(u + v, z, 4, 5));
          const s0 = sello0(u + 0.3 * v, ph), s1 = sello1(u + 0.3 * v, ph);
          if (z > s0) {
            const g = 0.84 + 0.24 * hz(Math.round(u * 3 + v * 7) * 977 + Math.round(z * 2), 6);
            const c = (mojado ? cMojado : cPoroso).clone().multiplyScalar(g * (0.94 + 0.08 * Math.sin(z / 5 + ruido(u, z, 40, 7) * 4)));
            return c;
          }
          if (z > s1) return cSello.clone().multiplyScalar(0.9 + 0.08 * Math.sin(z * 1.4 + u / 50) + 0.04 * ruido(u, z, 10, 8));
          const gr = Math.abs(ruido(u + v, z * 1.6, 26, 9) - 0.5), gr2 = Math.abs(ruido(u - v, z * 0.9, 15, 11) - 0.5);
          if (gr < 0.03 || gr2 < 0.022) return cGrieta.clone();
          return cRoca.clone().lerp(cRoca2, 0.5 * ruido(u, z, 30, 10)).multiplyScalar(0.9 + 0.12 * ruido(u, z, 7, 12));
        };
        const CARAS = [];
        const hacerCara = (pts, nW, out) => {
          const Cn = pts.length, n = Cn * ROWS, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), dry = new Float32Array(n * 3), wet = new Float32Array(n * 3);
          const zs = new Float32Array(n), por = new Uint8Array(n), l = sombra(nW[0], nW[1], nW[2]);
          pts.forEach(([u, v], j) => {
            const tp = h(u, v);
            for (let k = 0; k < ROWS; k++) {
              const z = k === 0 ? tp : k === 1 ? tp - 2.2 : k === 2 ? tp - 9 : (tp - 9) + (-D - (tp - 9)) * ((k - 2) / (ROWS - 3));
              const i = k * Cn + j, P = E(u, v, z);
              pos.set(P, i * 3); zs[i] = z;
              const a = colBase(u, v, z, tp, false), b = colBase(u, v, z, tp, true);
              dry.set([a.r * l, a.g * l, a.b * l], i * 3); wet.set([b.r * l, b.g * l, b.b * l], i * 3);
              col.set([a.r * l, a.g * l, a.b * l], i * 3);
              por[i] = k >= 2 && z > sello0(u + 0.3 * v, ph) ? 1 : 0;
            }
          });
          const idx = [];
          for (let k = 0; k + 1 < ROWS; k++) for (let j = 0; j + 1 < Cn; j++) { const a = k * Cn + j, b = a + 1, c = a + Cn, d = c + 1; idx.push(a, c, b, b, c, d); }
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
          const mat = malla.material({}); mats.push(mat);
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 3; scene.add(m);
          // la línea del nivel freático: una banda un poco afuera de la cara
          const lp = new Float32Array(Cn * 2 * 3), lc = new Float32Array(Cn * 2 * 3), li = [];
          for (let j = 0; j < Cn; j++) { lc.set([cNivel.r, cNivel.g, cNivel.b, cNivel.r, cNivel.g, cNivel.b], j * 6); if (j) { const q = 2 * j; li.push(q - 2, q - 1, q, q - 1, q + 1, q); } }
          const gl = new THREE.BufferGeometry(); gl.setAttribute("position", new THREE.BufferAttribute(lp, 3)); gl.setAttribute("color", new THREE.BufferAttribute(lc, 3)); gl.setIndex(li);
          const ml = malla.material({ desfase: 4 }); ml.uniforms.uBrillo.value = oscuro ? 1.5 : 1.2;
          const mL = new THREE.Mesh(gl, ml); mL.frustumCulled = false; mL.renderOrder = 4; scene.add(mL);
          CARAS.push({ pts, Cn, g, zs, por, dry, wet, col, gl, lp, out });
        };
        const alo = (v) => { const a = []; for (let i = 0; i <= 250; i++) a.push([-L + 2 * L * i / 250, v]); return a; };
        const ancho = (u) => { const a = []; for (let j = 0; j <= 120; j++) a.push([u, -WV + 2 * WV * j / 120]); return a; };
        hacerCara(alo(-WV), wd(0, -1, 0), [0, -1]); hacerCara(alo(WV), wd(0, 1, 0), [0, 1]);
        hacerCara(ancho(-L), wd(-1, 0, 0), [-1, 0]); hacerCara(ancho(L), wd(1, 0, 0), [1, 0]);

        // ================= las mallas estáticas
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        poner(top, { desfase: 0, textura: 0.3 }, 2);
        poner(marcas, { desfase: 2 }, 3);
        poner(solido, { desfase: 1 }, 3);
        poner(veg, {}, 3);
        poner(equipo, {}, 4);
        const matFoc = poner(focos, { desfase: 2 }, 4); if (matFoc) matFoc.uniforms.uBrillo.value = 1.7;

        // ================= lo que se mueve
        const uPx = { value: 1 }, uT = { value: 0 };
        const mkPts = (n, aditivo, color, orden) => {
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
          g.setAttribute("aS", new THREE.BufferAttribute(new Float32Array(n), 1)); g.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(n), 1));
          const mat = new THREE.ShaderMaterial({ uniforms: { uPx, cA: { value: color.clone() } }, transparent: true, depthWrite: false,
            blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending,
            vertexShader: "uniform float uPx; attribute float aS, aA; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.003 ? clamp(aS * uPx / max(1e-3, -mv.z), 1.5, 48.0) : 0.0; vA = aA; }",
            fragmentShader: sRGB + (aditivo
              ? "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.6 * vA * exp(-r * r * 4.0); gl_FragColor = vec4(srgb(cA) * a, a); }"
              : "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = vA * (1.0 - smoothstep(0.55, 1.0, r)); if (a < 0.01) discard; gl_FragColor = vec4(srgb(cA), a); }") });
          const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); return g;
        };
        // el agua viva: pulsos por los tubos, infiltración en el cerro, escurrimiento en el asfalto
        const LL = clamp(p.lluvia, 0, 1), PUL = 26, NI = CERRO ? Math.round(110 * LL) : 0, NR = Math.round(90 * LL);
        const nAg = NP * PUL + NI + NR, gAg = nAg ? mkPts(nAg, false, cAguaV, 9) : null;
        const INF = [], RUN = [];
        for (let i = 0; i < NI; i++) INF.push({ u: UC + 14 + (L - UC - 18) * hz(i, 40), f0: hz(i, 41), T: 5 + 3 * hz(i, 42) });
        const callesR = CV.filter((c) => c > -WV + 20);
        for (let i = 0; i < NR; i++) RUN.push({ v: (callesR.length ? callesR[i % callesR.length] : 0) + (hz(i, 43) < 0.5 ? -1 : 1) * (CALLE / 2 - 1), f0: hz(i, 44), T: 9 + 5 * hz(i, 45) });
        // las lámparas de las casetas (de noche)
        let gLamp = null;
        if (noche && lamparas.length) { gLamp = mkPts(lamparas.length, true, cLuz, 10);
          lamparas.forEach((b, i) => { gLamp.attributes.position.array.set(b, i * 3); gLamp.attributes.aS.array[i] = 9 * M; gLamp.attributes.aA.array[i] = 1; }); }
        // la lluvia
        let lluvia = null;
        if (LL > 0) {
          const ND = Math.round(500 + 2500 * LL), pos = [], at = [];
          for (let i = 0; i < ND; i++) {
            const u = -L + 4 + (2 * L - 8) * hz(i, 60), v = -WV + 4 + (2 * WV - 8) * hz(i, 61), z0 = h(u, v), P = E(u, v, z0), T = E(u, v, z0 + 70 + 40 * hz(i, 66));
            for (const e of [0, 1]) { pos.push(P[0], P[1], P[2]); at.push(T[1] - P[1], hz(i, 64), e, 1.3 + 0.7 * hz(i, 65)); }
          }
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
          g.setAttribute("aF", new THREE.BufferAttribute(new Float32Array(at), 4));
          const mat = new THREE.ShaderMaterial({ uniforms: { uT, uM: { value: M }, cA: { value: cLluvia.clone() }, uA: { value: (noche ? 0.28 : 0.38) + 0.25 * LL } }, transparent: true, depthWrite: false,
            vertexShader: "uniform float uT, uM; attribute vec4 aF; varying float vA; void main(){ float a = fract(uT / aF.w + aF.y); vec3 p = position + vec3(0.0, aF.x * (1.0 - a) + aF.z * 5.0 * uM, 0.0); vA = smoothstep(0.0, 0.1, a) * (1.0 - smoothstep(0.85, 1.0, a)); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uA; varying float vA; void main(){ gl_FragColor = vec4(srgb(cA), uA * vA); }" });
          const m = new THREE.LineSegments(g, mat); m.frustumCulled = false; m.renderOrder = 10; scene.add(m); lluvia = mat;
        }
        // los carros por las calles (ilustrativos)
        const NC = clamp(p.carros | 0, 0, 30);
        const flC = NC && CV.length ? ctx.flota("carro", NC, { tamano: K * 1.8, lev: 0.1, orden: 6, luces: noche, semilla: p.semilla % 991 }) : null;
        const CAR = [];
        for (let i = 0; i < NC; i++) { const s = hz(i, 70) < 0.5 ? 1 : -1; CAR.push({ v: CV[i % CV.length] + s * 3, s, f0: hz(i, 71), vel: 8 + 5 * hz(i, 72) }); }

        // ---- el estado que la pieza publica (m472): el nivel del cuadro, una sola cuenta para ella y para sus eventos
        const nivel0 = clamp(p.nivel, 0, 1), nivelF = p.nivel_final === null || p.nivel_final === undefined ? null : clamp(p.nivel_final, 0, 1);
        const desde = p.baja_desde === null || p.baja_desde === undefined ? null : p.baja_desde, bs = Math.max(0.3, p.baja_s || 6);
        const loma = (u) => (CERRO ? 12 * liso(60, 200, u) : 0);
        const piso = (u) => sello0(u, ph) + 1.5;
        const zbDe = (n) => -22 - (1 - n) * 96;
        let memo = { t: NaN, fz: NaN };
        // de `nivel` a `nivel_final` (o por la fase «bajar» que escriba un evento); cada pozo: ¿le llega el agua? (con bomba
        // abre su embudo; sin agua, se seca). Se guarda por (t, fase): la fase es del cuadro
        const estado = (t) => {
          const fz = ctx.cuadro ? ctx.fase(p.id, "bajar") : 0;
          if (memo.t === t && memo.fz === fz) return memo;
          let n = nivel0;
          if (nivelF !== null) {
            const k = fz > 0 ? fz : desde !== null ? liso(desde, desde + bs, t) : 0;
            n = nivel0 + (nivelF - nivel0) * k;
          } else if (fz > 0) n = nivel0 * (1 - 0.7 * fz);
          const zb = zbDe(n);
          memo = { t, fz, n, zb, kP: POZOS.map((q) => q.hondo ? 1 : liso(q.zf + 2, q.zf + 10, zb + loma(q.u) - A_CONO)) };
          return memo;
        };
        const zN = (t, u, v) => {
          const S = estado(t), kP = S.kP;
          let z = S.zb + loma(u);
          POZOS.forEach((q, i) => { if (q.hondo || kP[i] <= 0) return; const d = Math.hypot(u - q.u, v - q.v) / R_CONO; z -= A_CONO * kP[i] / (1 + d * d); });
          return Math.max(z, piso(u));
        };
        const techo = (u, v) => { for (const b of EDIF) if (u > b[0] && u < b[1] && v > b[2] && v < b[3]) return b[4] + 0.3; return 0.32; };
        const st = { id: p.id, K, M, E, h, W2, wd, hz, y0, mats, matFoc, uPx, uT, CARAS, POZOS, EDIF, CU, CV, gAg, PUL, INF, RUN, flC, CAR, ux, uy, UC,
          nivel: nivel0, nivelF, desde, bs, ph, CERRO, np,
          loma, piso, sello: (u) => sello0(u, ph), zbDe, techo, nivelBase: (t) => estado(t).zb, nivelN: (t) => estado(t).n, kP: (t) => estado(t).kP, zN };
        MAQ.ACUIFEROCORTE.piezas[p.id] = st;
        return st;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo && m !== s.matFoc) m.uniforms.uBrillo.value = 1 + 0.3 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        // ---- el nivel del cuadro (el estado que la pieza publica: MAQ.ACUIFEROCORTE.piezas[id]): la base, cada pozo y los embudos
        const kP = s.kP(t), zN = (u, v) => s.zN(t, u, v);
        for (const F of s.CARAS) {
          const { pts, Cn, zs, por, dry, wet, col, lp, out } = F;
          for (let j = 0; j < Cn; j++) {
            const [u, v] = pts[j], zn = zN(u, v);
            for (let k = 2; k < ROWS; k++) {
              const i = k * Cn + j; if (!por[i]) continue;
              const w = 1 - liso(zn - 1.4, zn + 1.4, zs[i]), o = i * 3;
              col[o] = dry[o] + (wet[o] - dry[o]) * w; col[o + 1] = dry[o + 1] + (wet[o + 1] - dry[o + 1]) * w; col[o + 2] = dry[o + 2] + (wet[o + 2] - dry[o + 2]) * w;
            }
            const uu = u + out[0] * 0.7, vv = v + out[1] * 0.7, A = s.E(uu, vv, zn + 1.1), B = s.E(uu, vv, zn - 1.1);
            lp.set(A, j * 6); lp.set(B, j * 6 + 3);
          }
          F.g.attributes.color.needsUpdate = true; F.gl.attributes.position.needsUpdate = true;
        }
        // ---- el agua viva
        if (s.gAg) {
          const P = s.gAg.attributes.position.array, S = s.gAg.attributes.aS.array, Al = s.gAg.attributes.aA.array;
          let i = 0;
          s.POZOS.forEach((q, a) => {
            const z0 = q.zf + 10, k = kP[a];
            for (let j = 0; j < s.PUL; j++, i++) {
              const f = (((j / s.PUL) + t * 9 / (0.6 - z0)) % 1 + 1) % 1, z = z0 + (0.4 - z0) * f;
              P.set(s.E(q.u, q.v - 2.6, z), i * 3); S[i] = 2.6 * s.M; Al[i] = k * (0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.cos(TAU * (f * 7 - t * 0.9)), 2)) * liso(0, 0.04, f) * (1 - liso(0.96, 1, f));
            }
          });
          for (const r of s.INF) {
            const v = -WV - 0.9, tp = s.h(r.u, -WV) - 9, zn = zN(r.u, -WV), f = ((r.f0 + t / r.T) % 1 + 1) % 1, z = tp + (zn - tp) * f;
            P.set(s.E(r.u, v, z), i * 3); S[i] = 2.4 * s.M; Al[i] = 0.85 * liso(0, 0.12, f) * (1 - liso(0.85, 1, f)); i++;
          }
          for (const r of s.RUN) {
            const span = s.UC - 4 + L, f = ((r.f0 + t / r.T) % 1 + 1) % 1, u = s.UC - 4 - span * f;
            P.set(s.E(u, r.v, 0.5), i * 3); S[i] = 2.2 * s.M; Al[i] = 0.8 * liso(0, 0.08, f) * (1 - liso(0.92, 1, f)); i++;
          }
          s.gAg.attributes.position.needsUpdate = true; s.gAg.attributes.aA.needsUpdate = true; s.gAg.attributes.aS.needsUpdate = true;
        }
        // ---- los carros
        if (s.flC) {
          const a = -L + 6, bb = s.UC - 6, span = bb - a;
          s.CAR.forEach((c, i) => {
            const f = ((c.f0 + t * c.vel / span) % 1 + 1) % 1, u = c.s > 0 ? a + span * f : bb - span * f;
            const [x, y] = s.W2(u, c.v), dx = c.s * s.ux, dy = c.s * s.uy;
            s.flC.poner(i, x, y, dx, dy, 1, 0, c.vel);
          });
          s.flC.listo();
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
