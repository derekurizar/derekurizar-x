// Pieza «reunioncomunitaria» (ficha: reunioncomunitaria.json; reglas: scripts/maqueta_tipos/reunioncomunitaria.py): el corredor
// del salón comunal de un pueblo genérico del altiplano frente a su plaza, con una reunión de vecinos. ILUSTRATIVA: no es el
// salón ni la plaza de ningún pueblo real; sin texto, sin rótulos, sin insignias; los vecinos con ropa genérica (personajes
// vecina_urbana, vecino_urbano y mujer: ningún traje de un pueblo); la patrulla, una pick-up genérica sin colores de
// institución ni letras; los agentes, el objeto `policia` (sin escudo ni número).
// Centrada en `lugar` (el origen de los ejes, en la plaza) y orientada por `rumbo` (u: del salón hacia la plaza; v: a su
// izquierda). METROS.
// - EL SALÓN (−u): muros de adobe encalado con zócalo y desconchados, puerta abierta con su marco, ventanas con barrotes y
//   contraventanas, un tablero de avisos (papeles sin letras), una banca; techo de teja a dos aguas que baja sobre el
//   CORREDOR: piso de ladrillo de barro alzado HC, pilares de madera sobre basas de piedra con zapatas y viga, alfardas,
//   tres gradas y dos focos colgados.
// - LA REUNIÓN: la mesa del comité con mantel (el acento), papeles, jarra y vasos; tres sentados detrás (uno escribe); en la
//   plaza, las sillas en filas (8 por fila, pasillo al centro) con los vecinos que escuchan, unos de pie atrás y la vecina
//   que habla de pie junto a la primera fila (gesticula).
// - LA PATRULLA en la calle y sus agentes (`policias`): con la fase «llegada» en 0 esperan junto a ella; con 1, ya
//   caminaron por la orilla de la plaza, subieron la grada y conversan con el comité junto a la mesa.
// - EL ENTORNO: la plaza de tierra con andadores de losa y bordillo, calles empedradas, casas bajas de teja con puertas y
//   ventanas (dos con chimenea y humo), árboles que se mecen, faroles, dos perros, vecinos que pasan por la banqueta y, a lo
//   lejos, montañas (`montanas`).
// La fase manda: ctx.fase(id, "llegada") si un evento la escribe (> 0); si no, el parámetro `llegada`.
// De noche (ES.noche): ventanas, la puerta del salón, los focos del corredor, los faroles y los faros de la patrulla.
// Publica MAQ.REUNIONCOMUNITARIA = {RUTA, FINES, piezas: {id: {estado() → {llegada, policias: [{u, v}], mesa, oradora}}}}.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const BASE = 0.06, HC = 0.36;
  const PISO = { u0: -20, u1: 32, v0: -44, v1: 44 };
  const SAL = { u0: -17, u1: -7.5, v: 11 };
  const COR = { u0: -7.5, u1: -0.8, v: 11.6 };
  const TE = { uR: -12.2, hR: 6.2, uE: -0.4, hE: 2.95, uB: -17.6, hB: 4.3, v: 12.2 };
  const hF = (u) => TE.hR - (TE.hR - TE.hE) * (u - TE.uR) / (TE.uE - TE.uR);
  const hBk = (u) => TE.hR - (TE.hR - TE.hB) * (TE.uR - u) / (TE.uR - TE.uB);
  const PIL = [-11.2, -7.0, -2.4, 2.4, 7.0, 11.2], UP = -1.25;
  const GRADAS = [0, 4.7, -4.7];
  const MESA = { u: -4.3, v: 0, hu: 0.42, hv: 1.7, h: 0.74 };
  const COMITE = [[-5.1, -1.1], [-5.1, 0], [-5.1, 1.1]];
  const FILA0 = 2.7, DF = 1.0, ASV = [0.9, 1.5, 2.1, 2.7];
  const ORA = [1.7, -3.5];
  const PATRULLA = [18.7, 10.5];
  const CALLE = { u0: 15.7, u1: 21.7 }, LAT = { v0: 23.5, v1: 29.5 };
  const SALIDAS = [[16.8, 8.5], [16.8, 9.5], [16.9, 11.5], [16.9, 12.5]];
  const RUTA = [[14.6, 7.4], [8.0, 5.6], [1.0, 4.7], [-1.3, 4.7]];
  const LADO = [-0.4, 0.4, -0.4, 0.4];
  const FINES = [[-3.35, 2.45], [-2.55, 1.85], [-3.05, 3.25], [-2.2, 2.85]];
  const DESF = [0.0, 0.03, 0.1, 0.13];
  const entraSaleL = (u) => { u = Math.min(1, Math.max(0, u)); return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
  const ruta = (i) => [SALIDAS[i]].concat(RUTA.map(([a, b]) => [a, b + LADO[i]]), [FINES[i]]);
  const largos = (R) => { const L = [0]; for (let i = 1; i < R.length; i++) L.push(L[i - 1] + Math.hypot(R[i][0] - R[i - 1][0], R[i][1] - R[i - 1][1])); return L; };
  const enRuta = (R, L, s) => {
    const q = Math.min(L[L.length - 1], Math.max(0, s));
    let i = 0; while (i < R.length - 2 && q > L[i + 1]) i++;
    const l = L[i + 1] - L[i] || 1, f = (q - L[i]) / l, A = R[i], B = R[i + 1];
    return { u: A[0] + (B[0] - A[0]) * f, v: A[1] + (B[1] - A[1]) * f, du: (B[0] - A[0]) / l, dv: (B[1] - A[1]) / l };
  };
  MAQ.REUNIONCOMUNITARIA = { RUTA, FINES, SALIDAS, MESA, piezas: {} };

  MAQ.PIEZAS.reunioncomunitaria = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const ico1 = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      // ---- los tonos (todos del estilo)
      const cTierra = lin(COL.tierra_media).lerp(tonos.arena, 0.5).multiplyScalar(oscuro ? 1 : 0.95);
      const cPasto = tonos.verde.clone().lerp(cTierra, 0.55);
      const cLosa = tonos.pavimento.clone().lerp(tonos.arena, 0.3);
      const cEmpedrado = tonos.calle.clone().lerp(tonos.asfalto, 0.15).lerp(tonos.arena, 0.12);
      const cBordillo = tonos.borde.clone().lerp(tonos.muro, 0.5);
      const cMuro = tonos.muro.clone(), cZocalo = tonos.muro.clone().lerp(tonos.asfalto, 0.45);
      const cTeja = tonos.techo.clone().lerp(tonos.mal, 0.12);
      const cCal = lin(COL.costa).lerp(tonos.muro, 0.35);
      const cAdobe = lin(COL.tierra_media).lerp(tonos.techo, 0.25).multiplyScalar(oscuro ? 1 : 0.92);
      const cBarro = tonos.techo.clone().lerp(lin(COL.tierra_media), 0.45).multiplyScalar(oscuro ? 1 : 0.95);
      const cPiedra = tonos.pavimento.clone().lerp(tonos.muro, 0.35).multiplyScalar(oscuro ? 1.05 : 0.9);
      const cMadera = lin(COL.tierra_alta).lerp(tonos.linea, oscuro ? 0.15 : 0.45);
      const cMaderaC = lin(COL.tierra_alta).lerp(tonos.arena, 0.4).multiplyScalar(oscuro ? 1 : 0.9);
      const cPalo = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : lin(COL.tierra_alta).lerp(tonos.linea, 0.55);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.15).multiplyScalar(oscuro ? 1.45 : 0.85);
      const cVidrio = tonos.asfalto.clone().multiplyScalar(0.45), cLuz = lin(COL.luces);
      const cPuerta = cMadera.clone().multiplyScalar(0.7);
      const cOscuro = tonos.linea.clone().lerp(tonos.asfalto, 0.3).multiplyScalar(oscuro ? 1.2 : 0.4);
      const cHueco = tonos.asfalto.clone().lerp(tonos.linea, 0.3).multiplyScalar(oscuro ? 0.9 : 0.35);
      const cAcento = tonos.acento.clone(), cPapel = lin(COL.costa).lerp(tonos.arena, 0.3);
      const cMetal = tonos.asfalto.clone().lerp(tonos.pavimento, 0.5);
      const cPat = tonos.muro.clone().lerp(lin(COL.costa), 0.55).multiplyScalar(oscuro ? 1.0 : 1.02);
      const cPatO = cPat.clone().lerp(tonos.asfalto, 0.55);
      const cLlanta = tonos.asfalto.clone().multiplyScalar(oscuro ? 0.5 : 0.25);
      const cRojo = tonos.mal.clone();
      const cHumo = tonos.muro.clone().lerp(lin(COL.luces), 0.3).lerp(tonos.arena, 0.15).multiplyScalar(oscuro ? 0.9 : 1.12);
      const cMonte = tonos.verde.clone().lerp(lin(COL.fondo), 0.35).multiplyScalar(oscuro ? 1.3 : 0.9);
      const cMonteA = cMonte.clone().lerp(lin(COL.fondo), 0.45);
      const cSillas = [cMaderaC.clone(), cMadera.clone().lerp(cMaderaC, 0.4), tonos.secundario.clone().lerp(cMetal, 0.5)];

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
      const tubo = (acc, A, B, r, seg, col, r2) => {
        const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
        let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
        const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
        const rb = r2 === undefined ? r : r2;
        const o = (t, rr) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
        for (let i = 0; i < seg; i++) {
          const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg;
          cara(acc, [S(A, o(t0, r)), S(A, o(t1, r)), S(B, o(t1, rb)), S(B, o(t0, rb))], col, o((t0 + t1) / 2, 1));
        }
      };
      const gema = (acc, P, rx, ry, rz, rot, col) => {
        const cr = Math.cos(rot), sr = Math.sin(rot), cc = new THREE.Color();
        for (let i = 0; i < ico1.length; i += 9) {
          const v = [];
          for (let j = 0; j < 9; j += 3) { const x = ico1[i + j] * rx, y = ico1[i + j + 1] * ry, z = ico1[i + j + 2] * rz; v.push([P[0] + x * cr - z * sr, P[1] + y, P[2] + x * sr + z * cr]); }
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
        const r = (p.rumbo || 0) * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = (p.semilla | 0) * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const D2 = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.suelo(x, y) + (h + BASE) * M, -y]; };
        const ref = (du, dv, dh) => { const [a, b] = D2(du, dv); return [a, dh || 0, -b]; };
        // un marco local: a a lo largo de (au, av), f a su derecha (av, −au); P(a, f, h)
        const FR = (cu, cv, au, av) => ({
          P: (a, f, h) => E(cu + a * au + f * av, cv + a * av - f * au, h),
          R: (da, df, dh) => ref(da * au + df * av, da * av - df * au, dh),
        });
        const FV = FR(0, 0, 0, 1);                 // a = v, f = u
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        const boxF = (acc, F, a0, a1, f0, f1, h0, h1, col, colT) => {
          const P = F.P;
          cara(acc, [P(a0, f0, h1), P(a1, f0, h1), P(a1, f1, h1), P(a0, f1, h1)], colT || col, null);
          cara(acc, [P(a1, f0, h0), P(a1, f1, h0), P(a1, f1, h1), P(a1, f0, h1)], col, F.R(1, 0));
          cara(acc, [P(a0, f0, h0), P(a0, f1, h0), P(a0, f1, h1), P(a0, f0, h1)], col, F.R(-1, 0));
          cara(acc, [P(a0, f1, h0), P(a1, f1, h0), P(a1, f1, h1), P(a0, f1, h1)], col, F.R(0, 1));
          cara(acc, [P(a0, f0, h0), P(a1, f0, h0), P(a1, f0, h1), P(a0, f0, h1)], col, F.R(0, -1));
        };
        const caja = (acc, u0, u1, v0, v1, h0, h1, col, colT) => boxF(acc, FV, v0, v1, u0, u1, h0, h1, col, colT);
        // un faldón de teja: del caballete (fA, hA) al alero (fB, hB), de a0 a a1, en tiras de canal y cobija
        const faldon = (acc, F, a0, a1, fA, hA, fB, hB, col, k0, bajo) => {
          const P = F.P, w = 0.16, n = Math.ceil((a1 - a0) / w), dir = Math.sign(fB - fA);
          for (let i = 0; i < n; i++) {
            const s0 = a0 + i * w, s1 = Math.min(a1, s0 + w), cob = i % 2 === 1, dz = cob ? 0.045 : 0;
            const c = col.clone().multiplyScalar((cob ? 1.04 : 0.8) * (0.93 + 0.12 * hz(k0 * 131 + i, 3)));
            cara(acc, [P(s0, fA, hA + dz), P(s1, fA, hA + dz), P(s1, fB, hB + dz), P(s0, fB, hB + dz)], c, null);
          }
          cara(acc, [P(a0, fA, hA - 0.1), P(a1, fA, hA - 0.1), P(a1, fB, hB - 0.1), P(a0, fB, hB - 0.1)], bajo || cMadera, [0, -1, 0]);
          cara(acc, [P(a0, fB, hB - 0.1), P(a1, fB, hB - 0.1), P(a1, fB, hB + 0.05), P(a0, fB, hB + 0.05)], col.clone().multiplyScalar(0.7), F.R(0, dir));
          for (const [aa, sg] of [[a0, -1], [a1, 1]]) cara(acc, [P(aa, fA, hA - 0.1), P(aa, fB, hB - 0.1), P(aa, fB, hB + 0.05), P(aa, fA, hA + 0.05)], col.clone().multiplyScalar(0.75), F.R(sg, 0));
        };
        const suelo = malla.nueva(), rayas = malla.nueva(), solido = malla.nueva(), muros = malla.nueva(), teja = malla.nueva(), veg = malla.nueva(),
          ventanas = malla.nueva(), mantel = malla.nueva(), lejos = malla.nueva();
        const c = new THREE.Color();
        const humos = [];

        // ================= el piso: la plaza (tierra con andadores de losa), las calles empedradas y las banquetas
        {
          const CS = 1, Nu = Math.round((PISO.u1 - PISO.u0) / CS), Nv = Math.round((PISO.v1 - PISO.v0) / CS), lS = sombra(0, 1, 0), q0 = suelo.pos.length / 3;
          for (let i = 0; i <= Nu; i++) for (let j = 0; j <= Nv; j++) {
            const u = PISO.u0 + i * CS, v = PISO.v0 + j * CS, n1 = hz(i * 977 + j, 3), av = Math.abs(v);
            const calle = (u >= CALLE.u0 && u <= CALLE.u1) || (av >= LAT.v0 && av <= LAT.v1 && u <= CALLE.u1);
            const banq = (u > CALLE.u1 && u <= CALLE.u1 + 1) || (av > LAT.v1 && av <= LAT.v1 + 1 && u <= CALLE.u1 + 1);
            const plaza = u >= -0.8 && u < CALLE.u0 && av < LAT.v0;
            if (calle) c.copy(cEmpedrado).multiplyScalar(0.86 + 0.2 * hz(i * 31 + j * 7, 5));
            else if (banq) c.copy(cLosa);
            else if (plaza) {
              const borde = u > CALLE.u0 - 1.2 || av > LAT.v0 - 1.2, andador = Math.abs(v) < 1.0 || Math.abs(u - 10.8) < 1.0;
              if (borde || andador) c.copy(cLosa); else c.copy(cTierra).lerp(cPasto, (u > 9 && av > 6) ? 0.35 * hz(i * 13 + j, 6) + 0.25 : 0);
            } else c.copy(cTierra).lerp(cZocalo, 0.25);
            c.multiplyScalar(0.92 + 0.12 * n1);
            const P = E(u, v, 0); suelo.pos.push(...P); suelo.col.push(c.r * lS, c.g * lS, c.b * lS);
          }
          for (let i = 0; i < Nu; i++) for (let j = 0; j < Nv; j++) {
            const a = q0 + i * (Nv + 1) + j, b = a + 1, d = a + Nv + 1, e = d + 1;
            suelo.idx.push(a, d, b, b, d, e);
          }
          // el bordillo de la plaza (al frente y a los lados) y de las banquetas de enfrente
          caja(solido, CALLE.u0 - 0.2, CALLE.u0, -LAT.v0, LAT.v0, 0, 0.15, cBordillo);
          for (const s of [-1, 1]) {
            caja(solido, -0.8, CALLE.u0, s > 0 ? LAT.v0 - 0.2 : -LAT.v0, s > 0 ? LAT.v0 : -LAT.v0 + 0.2, 0, 0.15, cBordillo);
            caja(solido, -19, CALLE.u1 + 1, s > 0 ? LAT.v1 : -LAT.v1 - 1, s > 0 ? LAT.v1 + 1 : -LAT.v1, 0, 0.12, cLosa.clone().multiplyScalar(0.96));
          }
          caja(solido, CALLE.u1, CALLE.u1 + 1, -43, 43, 0, 0.12, cLosa.clone().multiplyScalar(0.96));
          // juntas del empedrado en la calle de enfrente (hileras)
          for (let u = CALLE.u0 + 0.5; u < CALLE.u1; u += 0.75) cara(rayas, [E(u, -43, 0.015), E(u + 0.04, -43, 0.015), E(u + 0.04, 43, 0.015), E(u, 43, 0.015)], cEmpedrado.clone().multiplyScalar(0.72), null);
        }

        // ================= el salón: muros de adobe encalado, el techo de teja que baja sobre el corredor
        {
          const tono = cCal.clone(), tono2 = cCal.clone().multiplyScalar(0.9);
          caja(muros, SAL.u0, SAL.u1, -SAL.v, SAL.v, 0, 3.9, tono, tono2);
          // las culatas (bajo el techo) y lo que sube del muro del frente y de atrás hasta el techo
          for (const s of [-1, 1]) {
            const v = s * (SAL.v + 0.005);
            cara(muros, [E(SAL.u0, v, 3.9), E(TE.uR, v, 3.9), E(TE.uR, v, TE.hR - 0.1), E(SAL.u0, v, hBk(SAL.u0) - 0.1)], tono2, ref(0, s));
            cara(muros, [E(TE.uR, v, 3.9), E(SAL.u1, v, 3.9), E(SAL.u1, v, hF(SAL.u1) - 0.1), E(TE.uR, v, TE.hR - 0.1)], tono2, ref(0, s));
            caja(muros, SAL.u0 - 0.03, SAL.u1, s > 0 ? SAL.v - 0.01 : -SAL.v - 0.03, s > 0 ? SAL.v + 0.03 : -SAL.v + 0.01, 0, 0.9, cZocalo);
            // una ventana chica en cada costado
            const qv = ventanas.pos.length / 3, vv = s * (SAL.v + 0.02);
            cara(ventanas, [E(-13.4, vv, 1.2), E(-12.4, vv, 1.2), E(-12.4, vv, 2.3), E(-13.4, vv, 2.3)], noche ? cLuz : cVidrio, ref(0, s), 1);
            if (noche) malla.marcarLuz(ventanas, qv, 1);
            caja(solido, -13.55, -12.25, s > 0 ? SAL.v : -SAL.v - 0.12, s > 0 ? SAL.v + 0.12 : -SAL.v, 1.12, 1.2, cMadera);
          }
          cara(muros, [E(SAL.u1 + 0.005, -SAL.v, 3.9), E(SAL.u1 + 0.005, SAL.v, 3.9), E(SAL.u1 + 0.005, SAL.v, hF(SAL.u1) - 0.1), E(SAL.u1 + 0.005, -SAL.v, hF(SAL.u1) - 0.1)], tono, ref(1, 0));
          cara(muros, [E(SAL.u0 - 0.005, -SAL.v, 3.9), E(SAL.u0 - 0.005, SAL.v, 3.9), E(SAL.u0 - 0.005, SAL.v, hBk(SAL.u0) - 0.1), E(SAL.u0 - 0.005, -SAL.v, hBk(SAL.u0) - 0.1)], tono2, ref(-1, 0));
          caja(muros, SAL.u0 - 0.03, SAL.u0 + 0.01, -SAL.v, SAL.v, 0, 0.9, cZocalo);
          // el techo: faldón largo al frente (sobre el corredor) y corto atrás; la cumbrera
          faldon(teja, FV, -TE.v, TE.v, TE.uR, TE.hR, TE.uE, TE.hE, cTeja, 1);
          faldon(teja, FV, -TE.v, TE.v, TE.uR, TE.hR, TE.uB, TE.hB, cTeja.clone().multiplyScalar(0.92), 2);
          tubo(teja, E(TE.uR, -TE.v - 0.05, TE.hR + 0.05), E(TE.uR, TE.v + 0.05, TE.hR + 0.05), 0.13 * M, 10, cTeja.clone().multiplyScalar(0.85));
          // las alfardas bajo el faldón del corredor
          for (let v = -TE.v + 0.4; v <= TE.v - 0.3; v += 0.8) tubo(solido, E(SAL.u1, v, hF(SAL.u1) - 0.18), E(TE.uE + 0.1, v, TE.hE - 0.18), 0.06 * M, 4, cMadera);
        }

        // ================= el corredor: piso de barro alzado, orilla de piedra, gradas, pilares con zapatas y viga
        {
          caja(solido, COR.u0, COR.u1, -COR.v, COR.v, 0, HC, cPiedra, cBarro);
          for (let u = COR.u0 + 0.5; u < COR.u1 - 0.1; u += 0.5) cara(rayas, [E(u, -COR.v, HC + 0.006), E(u + 0.025, -COR.v, HC + 0.006), E(u + 0.025, COR.v, HC + 0.006), E(u, COR.v, HC + 0.006)], cBarro.clone().multiplyScalar(0.7), null);
          for (let v = -COR.v + 0.5; v < COR.v; v += 0.5) cara(rayas, [E(COR.u0, v, HC + 0.006), E(COR.u1 - 0.2, v, HC + 0.006), E(COR.u1 - 0.2, v + 0.025, HC + 0.006), E(COR.u0, v + 0.025, HC + 0.006)], cBarro.clone().multiplyScalar(0.72), null);
          caja(solido, COR.u1 - 0.22, COR.u1, -COR.v, COR.v, 0, HC + 0.02, cPiedra.clone().multiplyScalar(0.95), cPiedra);
          for (const gv of GRADAS) {
            caja(solido, COR.u1, COR.u1 + 0.42, gv - 1.25, gv + 1.25, 0, 0.24, cPiedra, cPiedra.clone().multiplyScalar(1.05));
            caja(solido, COR.u1 + 0.42, COR.u1 + 0.84, gv - 1.25, gv + 1.25, 0, 0.12, cPiedra, cPiedra.clone().multiplyScalar(1.05));
          }
          for (const v of PIL) {
            caja(solido, UP - 0.22, UP + 0.22, v - 0.22, v + 0.22, HC, HC + 0.38, cPiedra, cPiedra.clone().multiplyScalar(1.06));
            caja(solido, UP - 0.25, UP + 0.25, v - 0.25, v + 0.25, HC + 0.38, HC + 0.44, cPiedra.clone().multiplyScalar(0.9));
            caja(solido, UP - 0.11, UP + 0.11, v - 0.11, v + 0.11, HC + 0.44, 2.72, cMadera);
            caja(solido, UP - 0.13, UP + 0.13, v - 0.6, v + 0.6, 2.72, 2.86, cMadera.clone().multiplyScalar(0.9));
          }
          caja(solido, UP - 0.15, UP + 0.15, -COR.v - 0.3, COR.v + 0.3, 2.86, 3.04, cMadera.clone().multiplyScalar(0.95));
        }

        // ================= la fachada: zócalo, puerta abierta, ventanas con barrotes, desconchados, avisos, banca, focos
        {
          const uf = SAL.u1 + 0.012, Rf = ref(1, 0);
          caja(muros, SAL.u1, SAL.u1 + 0.04, -SAL.v, SAL.v, HC, HC + 0.9, cZocalo.clone().lerp(tonos.secundario, 0.15));
          // la puerta: el hueco (adentro: oscuro de día, encendido de noche), el marco y las dos hojas abiertas contra el muro
          const qv0 = ventanas.pos.length / 3;
          cara(ventanas, [E(uf + 0.05, -0.9, HC), E(uf + 0.05, 0.9, HC), E(uf + 0.05, 0.9, HC + 2.4), E(uf + 0.05, -0.9, HC + 2.4)], noche ? cLuz.clone().multiplyScalar(0.85) : cHueco, Rf, 1);
          if (noche) malla.marcarLuz(ventanas, qv0, 0.85);
          for (const s of [-1, 1]) {
            caja(solido, SAL.u1, SAL.u1 + 0.12, s > 0 ? 0.9 : -1.06, s > 0 ? 1.06 : -0.9, HC, HC + 2.55, cMadera);
            // la hoja abierta hacia fuera, pegada al muro junto al marco
            cara(solido, [E(uf + 0.06, s * 1.08, HC + 0.02), E(uf + 0.06, s * 1.9, HC + 0.02), E(uf + 0.06, s * 1.9, HC + 2.36), E(uf + 0.06, s * 1.08, HC + 2.36)], cPuerta, Rf);
            caja(solido, SAL.u1 + 0.072, SAL.u1 + 0.1, s > 0 ? 1.08 : -1.9, s > 0 ? 1.9 : -1.08, HC + 1.1, HC + 1.16, cPuerta.clone().multiplyScalar(0.8));
          }
          caja(solido, SAL.u1, SAL.u1 + 0.12, -1.06, 1.06, HC + 2.4, HC + 2.56, cMadera);
          // las ventanas: vidrio, marco, alféizar, barrotes y contraventanas abiertas
          for (const wv of [-8.6, -4.6, 4.6, 8.6]) {
            const qv = ventanas.pos.length / 3, on = !noche || hz(wv * 10, 9) < 0.8;
            cara(ventanas, [E(uf + 0.03, wv - 0.6, HC + 1.0), E(uf + 0.03, wv + 0.6, HC + 1.0), E(uf + 0.03, wv + 0.6, HC + 2.3), E(uf + 0.03, wv - 0.6, HC + 2.3)], noche && on ? cLuz : cVidrio, Rf, 1);
            if (noche && on) malla.marcarLuz(ventanas, qv, 1);
            caja(solido, SAL.u1, SAL.u1 + 0.16, wv - 0.72, wv + 0.72, HC + 0.9, HC + 1.0, cCal.clone().multiplyScalar(0.85));
            caja(solido, SAL.u1, SAL.u1 + 0.1, wv - 0.7, wv + 0.7, HC + 2.3, HC + 2.42, cMadera);
            for (const s of [-1, 1]) caja(solido, SAL.u1, SAL.u1 + 0.1, wv + s * 0.6 - 0.06, wv + s * 0.6 + 0.06, HC + 1.0, HC + 2.3, cMadera);
            for (let k = 1; k <= 4; k++) tubo(solido, E(SAL.u1 + 0.12, wv - 0.6 + 0.24 * k, HC + 1.0), E(SAL.u1 + 0.12, wv - 0.6 + 0.24 * k, HC + 2.3), 0.016 * M, 6, cOscuro);
            for (const s of [-1, 1]) cara(solido, [E(uf + 0.02, wv + s * 0.68, HC + 1.0), E(uf + 0.02, wv + s * 1.28, HC + 1.0), E(uf + 0.02, wv + s * 1.28, HC + 2.3), E(uf + 0.02, wv + s * 0.68, HC + 2.3)], cMadera.clone().lerp(tonos.secundario, 0.3), Rf);
          }
          // los desconchados: la cal caída deja ver el adobe (con sus juntas)
          let nd = 0;
          for (let k = 0; nd < 7 && k < 60; k++) {
            const v = -10.4 + 20.8 * hz(k, 11), h = HC + 1.0 + 2.6 * hz(k, 12), w = 0.4 + 0.5 * hz(k, 13), hh = 0.25 + 0.3 * hz(k, 14);
            if (Math.abs(v) < 1.4 + w || [-8.6, -4.6, 4.6, 8.6].some((x) => Math.abs(v - x) < 1.4 + w && h < HC + 2.6) || (v > 2.0 && v < 3.6 + w && h < HC + 2.3)) continue;
            cara(muros, [E(uf, v - w, h), E(uf, v + w, h), E(uf, v + w * 0.8, h + hh), E(uf, v - w * 0.9, h + hh)], cAdobe.clone().multiplyScalar(0.92 + 0.1 * hz(k, 15)), Rf);
            cara(rayas, [E(uf + 0.004, v - w * 0.85, h + hh * 0.45), E(uf + 0.004, v + w * 0.8, h + hh * 0.45), E(uf + 0.004, v + w * 0.8, h + hh * 0.45 + 0.03), E(uf + 0.004, v - w * 0.85, h + hh * 0.45 + 0.03)], cAdobe.clone().multiplyScalar(0.6), Rf);
            nd++;
          }
          // el tablero de avisos (papeles sin letras)
          caja(solido, SAL.u1, SAL.u1 + 0.06, 2.2, 3.4, HC + 1.3, HC + 2.1, cMadera, cMadera);
          cara(solido, [E(SAL.u1 + 0.065, 2.28, HC + 1.36), E(SAL.u1 + 0.065, 3.32, HC + 1.36), E(SAL.u1 + 0.065, 3.32, HC + 2.04), E(SAL.u1 + 0.065, 2.28, HC + 2.04)], cMaderaC, Rf);
          for (const [pv, ph, pw, phh] of [[2.45, 1.55, 0.2, 0.28], [2.8, 1.5, 0.22, 0.3], [3.12, 1.62, 0.16, 0.22], [2.6, 1.42, 0.3, 0.1]]) {
            cara(solido, [E(SAL.u1 + 0.07, pv - pw / 2, HC + ph), E(SAL.u1 + 0.07, pv + pw / 2, HC + ph), E(SAL.u1 + 0.07, pv + pw / 2, HC + ph + phh), E(SAL.u1 + 0.07, pv - pw / 2, HC + ph + phh)], cPapel, Rf);
          }
          // una banca bajo cada par de ventanas
          for (const s of [-1, 1]) {
            const v0 = s > 0 ? 5.6 : -8.0, v1 = s > 0 ? 8.0 : -5.6;
            caja(solido, SAL.u1 + 0.08, SAL.u1 + 0.46, v0, v1, HC + 0.42, HC + 0.48, cMaderaC);
            for (const lv of [v0 + 0.15, v1 - 0.2]) caja(solido, SAL.u1 + 0.12, SAL.u1 + 0.42, lv, lv + 0.05, HC, HC + 0.42, cMadera);
          }
          // los focos colgados
          for (const s of [-1, 1]) {
            const fu = -3.6, fv = s * 2.6, ht = hF(fu) - 0.2;
            tubo(solido, E(fu, fv, ht), E(fu, fv, 2.55), 0.008 * M, 4, cOscuro);
            gema(solido, E(fu, fv, 2.52), 0.07 * M, 0.035 * M, 0.07 * M, 0, cOscuro);
            const qf = ventanas.pos.length / 3;
            gema(ventanas, E(fu, fv, 2.43), 0.065 * M, 0.08 * M, 0.065 * M, 0, noche ? cLuz : cVidrio.clone().lerp(cLuz, 0.35));
            if (noche) malla.marcarLuz(ventanas, qf, 1);
          }
        }

        // ================= la mesa del comité: mantel (el acento), patas, papeles, cuaderno, jarra y vasos
        {
          const H0 = HC, mu = MESA.u, hu = MESA.hu, hv = MESA.hv, ht = H0 + MESA.h;
          caja(solido, mu - hu, mu + hu, -hv, hv, ht - 0.04, ht, cMaderaC);
          for (const sv of [-1, 1]) caja(solido, mu - hu + 0.04, mu - hu + 0.1, sv * hv - 0.08, sv * hv - 0.02, H0, ht - 0.04, cMadera);
          caja(mantel, mu - hu - 0.02, mu + hu + 0.02, -hv - 0.02, hv + 0.02, ht, ht + 0.012, cAcento);
          cara(mantel, [E(mu + hu + 0.025, -hv - 0.02, H0 + 0.28), E(mu + hu + 0.025, hv + 0.02, H0 + 0.28), E(mu + hu + 0.025, hv + 0.02, ht + 0.012), E(mu + hu + 0.025, -hv - 0.02, ht + 0.012)], cAcento.clone().multiplyScalar(0.92), ref(1, 0));
          for (const s of [-1, 1]) cara(mantel, [E(mu - hu - 0.02, s * (hv + 0.025), H0 + 0.4), E(mu + hu + 0.025, s * (hv + 0.025), H0 + 0.28), E(mu + hu + 0.025, s * (hv + 0.025), ht + 0.012), E(mu - hu - 0.02, s * (hv + 0.025), ht + 0.012)], cAcento.clone().multiplyScalar(0.85), ref(0, s));
          // el ruedo del mantel (una franja más oscura)
          cara(mantel, [E(mu + hu + 0.03, -hv - 0.02, H0 + 0.28), E(mu + hu + 0.03, hv + 0.02, H0 + 0.28), E(mu + hu + 0.03, hv + 0.02, H0 + 0.34), E(mu + hu + 0.03, -hv - 0.02, H0 + 0.34)], cAcento.clone().multiplyScalar(0.7), ref(1, 0));
          const ts = ht + 0.013;
          for (const [pu, pv, a, b] of [[-0.15, -0.95, 0.15, 0.11], [-0.1, 0.25, 0.15, 0.11], [0.05, 0.55, 0.12, 0.09], [-0.12, 1.05, 0.15, 0.11]]) {
            cara(solido, [E(mu + pu - a, pv - b, ts), E(mu + pu + a, pv - b, ts), E(mu + pu + a, pv + b, ts + 0.002), E(mu + pu - a, pv + b, ts + 0.002)], cPapel, null);
          }
          caja(solido, mu - 0.05, mu + 0.17, -0.45, -0.15, ts, ts + 0.03, cOscuro.clone().lerp(tonos.secundario, 0.4));
          tubo(solido, E(mu + 0.15, -1.45, ts), E(mu + 0.15, -1.45, ts + 0.22), 0.07 * M, 14, cVidrio.clone().lerp(cPapel, 0.5), 0.06 * M);
          tubo(solido, E(mu + 0.23, -1.45, ts + 0.06), E(mu + 0.23, -1.45, ts + 0.18), 0.015 * M, 6, cVidrio.clone().lerp(cPapel, 0.5));
          for (const [, cv] of COMITE) tubo(solido, E(mu + 0.12, cv + 0.32, ts), E(mu + 0.12, cv + 0.32, ts + 0.1), 0.035 * M, 12, cPapel.clone().lerp(cVidrio, 0.4), 0.03 * M);
        }

        // ================= las sillas: del comité (miran a la plaza) y de la reunión (en filas, miran a la mesa)
        const silla = (u, v, du, dv, h0, k) => {
          const F = FR(u, v, du, dv), col = cSillas[Math.floor(hz(k, 21) * cSillas.length) % cSillas.length].clone().multiplyScalar(0.92 + 0.12 * hz(k, 22));
          const hs = h0 + 0.38;
          boxF(solido, F, -0.15, 0.27, -0.21, 0.21, hs, hs + 0.035, col);
          for (const [a, f] of [[-0.13, -0.19], [-0.13, 0.19], [0.25, -0.19], [0.25, 0.19]]) tubo(solido, F.P(a, f, h0), F.P(a, f, hs), 0.018 * M, 5, col.clone().multiplyScalar(0.8));
          for (const f of [-0.19, 0.19]) tubo(solido, F.P(-0.15, f, hs), F.P(-0.19, f, h0 + 0.88), 0.02 * M, 5, col.clone().multiplyScalar(0.85));
          boxF(solido, F, -0.2, -0.16, -0.21, 0.21, h0 + 0.66, h0 + 0.86, col);
          boxF(solido, F, -0.18, -0.15, -0.21, 0.21, h0 + 0.5, h0 + 0.56, col.clone().multiplyScalar(0.92));
        };
        COMITE.forEach(([u, v], i) => silla(u, v, 1, 0, HC, 900 + i));
        const NA = clamp(p.asistentes | 0, 10, 40);
        const NSENT = Math.max(1, Math.round(NA * 0.8) - 1), NPIE = Math.max(0, NA - NSENT - 1);
        const NFIL = Math.max(2, Math.ceil((NSENT + 2) / 8));
        const ASI = [];
        for (let fi = 0; fi < NFIL; fi++) for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
          const u = FILA0 + fi * DF + 0.06 * (hz(fi * 8 + k + (s > 0 ? 4 : 0), 23) - 0.5), v = s * ASV[k] + 0.05 * (hz(fi * 8 + k, 24) - 0.5);
          ASI.push({ u, v, fi, ora: fi === 0 && s < 0 && k === 3, pri: fi + 0.9 * hz(fi * 8 + k + (s > 0 ? 4 : 0), 25), k: fi * 8 + (s > 0 ? 4 : 0) + k });
        }
        ASI.forEach((q) => silla(q.u, q.v, -1, 0.04 * (hz(q.k, 26) - 0.5), 0, q.k));
        const ocup = ASI.filter((q) => !q.ora).sort((a, b) => a.pri - b.pri).slice(0, NSENT);
        // de pie, atrás de la última fila (y a la izquierda si son muchos)
        const PIE = [];
        const uAtras = FILA0 + NFIL * DF + 0.5;
        for (let j = 0; j < NPIE; j++) {
          const fila2 = j >= 7, jj = fila2 ? j - 7 : j, m = fila2 ? Math.max(1, NPIE - 7) : Math.min(NPIE, 7);
          PIE.push({ u: uAtras + (fila2 ? 0.9 : 0) + 0.25 * hz(j, 27), v: -3.2 + 6.0 * (m > 1 ? jj / (m - 1) : 0.5) + 0.25 * (hz(j, 28) - 0.5), pose: j === 1 && NPIE > 2 ? "hablar" : "de_pie" });
        }
        if (NPIE > 2) { PIE[1].du = 0.1; PIE[1].dv = 1; PIE[2].du = 0.1; PIE[2].dv = -1; }

        // ================= las casas bajas de teja: junto al salón, en los dos costados y enfrente
        const casas = [];
        const casa = (F, la, lf, h, k, chim) => {
          const tono = cMuro.clone().lerp(cCal, 0.25 + 0.5 * hz(k, 5)).multiplyScalar(0.88 + 0.14 * hz(k, 6));
          boxF(muros, F, -la, la, -lf, lf, 0, h, tono);
          boxF(muros, F, -la - 0.03, la + 0.03, -lf - 0.03, lf + 0.03, 0, 0.65, cZocalo.clone().lerp(tonos.mal, 0.2 * hz(k, 7)).lerp(tonos.secundario, 0.25 * hz(k, 8)));
          const hR = h + lf * 0.5, P = F.P;
          faldon(teja, F, -la - 0.45, la + 0.45, 0, hR, lf + 0.6, h - 0.28, cTeja, k * 3);
          faldon(teja, F, -la - 0.45, la + 0.45, 0, hR, -lf - 0.6, h - 0.28, cTeja.clone().multiplyScalar(0.9), k * 3 + 1);
          for (const sg of [-1, 1]) cara(muros, [P(sg * la, -lf, h), P(sg * la, lf, h), P(sg * la, 0, hR - 0.1), P(sg * la, 0, hR - 0.1)], tono.clone().multiplyScalar(0.94), F.R(sg, 0));
          // la fachada (f = +lf): la puerta con su dintel y una o dos ventanas con marco
          const ff = lf + 0.015, sp = (hz(k, 9) - 0.5) * la * 0.7, Rf = F.R(0, 1);
          cara(muros, [P(sp - 0.55, ff, 0.04), P(sp + 0.55, ff, 0.04), P(sp + 0.55, ff, 2.1), P(sp - 0.55, ff, 2.1)], cPuerta.clone().multiplyScalar(0.9 + 0.2 * hz(k, 10)), Rf);
          boxF(solido, F, sp - 0.7, sp + 0.7, lf, lf + 0.08, 2.1, 2.24, cMadera);
          for (const s of [-1, 1]) {
            const wc = sp + s * Math.min(la * 0.55, 2.2); if (Math.abs(wc) > la - 0.7) continue;
            const on = noche && hz(k * 3 + s, 12) < 0.65, qv = ventanas.pos.length / 3;
            cara(ventanas, [P(wc - 0.5, ff + 0.01, 1.05), P(wc + 0.5, ff + 0.01, 1.05), P(wc + 0.5, ff + 0.01, 2.0), P(wc - 0.5, ff + 0.01, 2.0)], on ? cLuz : cVidrio, Rf, 1);
            if (on) malla.marcarLuz(ventanas, qv, 1);
            boxF(solido, F, wc - 0.62, wc + 0.62, lf, lf + 0.12, 0.95, 1.05, cCal.clone().multiplyScalar(0.85));
            boxF(solido, F, wc - 0.58, wc + 0.58, lf, lf + 0.06, 2.0, 2.1, cMadera);
          }
          if (chim) {
            const ca = la * 0.45, cf = -lf * 0.35, hTe = hR - (hR - (h - 0.28)) * Math.abs(cf) / (lf + 0.6);
            boxF(solido, F, ca - 0.25, ca + 0.25, cf - 0.25, cf + 0.25, hTe - 0.3, hR + 0.7, cAdobe, cOscuro);
            humos.push(P(ca, cf, hR + 0.75));
          }
          casas.push(F);
        };
        {
          let k = 0;
          // junto al salón (miran a la plaza)
          for (const s of [-1, 1]) {
            casa(FR(-12.4, s * 15.1, 0, 1), 2.3, 4.1, 3.3, 600 + k++, s > 0);
            casa(FR(-12.0, s * 20.6, 0, 1), 2.6, 4.4, 3.0, 600 + k++, false);
          }
          // los costados de la plaza, pasando la calle (miran a la plaza)
          for (const s of [-1, 1]) {
            let a = -16;
            while (a < 14) {
              const kk = 700 + k++, ancho = 6 + 4 * hz(kk, 1), fondo = 7 + 2 * hz(kk, 2), alto = 3.1 + 0.9 * hz(kk, 3);
              const la = Math.min(ancho, 15 - a) / 2; if (la < 2) break;
              casa(FR(a + la, s * (LAT.v1 + 1.1 + fondo / 2), s > 0 ? 1 : -1, 0), la - 0.12, fondo / 2, alto, kk, hz(kk, 4) < 0.12);
              a += 2 * la + 0.3;
            }
          }
          // enfrente, pasando la calle de la patrulla (miran a la plaza)
          let b = -40;
          while (b < 40) {
            const kk = 800 + k++, ancho = 6 + 4 * hz(kk, 1), fondo = 7 + 2 * hz(kk, 2), alto = 3.1 + 1.0 * hz(kk, 3);
            const la = Math.min(ancho, 41 - b) / 2; if (la < 2) break;
            casa(FR(CALLE.u1 + 1.1 + fondo / 2, b + la, 0, -1), la - 0.12, fondo / 2, alto, kk, hz(kk, 4) < 0.15);
            b += 2 * la + 0.3;
          }
        }

        // ================= los faroles (encendidos de noche)
        for (const [fu, fv] of [[14.9, 22.7], [14.9, -22.7], [0.2, 22.7], [0.2, -22.7], [0.1, 12.6], [0.1, -12.6]]) {
          const s = fv > 0 ? -1 : 1;
          tubo(solido, E(fu, fv, 0), E(fu, fv, 0.4), 0.13 * M, 10, cPiedra);
          tubo(solido, E(fu, fv, 0.4), E(fu, fv, 4.6), 0.07 * M, 10, cOscuro.clone().lerp(cMetal, 0.4), 0.05 * M);
          tubo(solido, E(fu, fv, 4.5), E(fu, fv + s * 0.7, 4.75), 0.03 * M, 6, cOscuro.clone().lerp(cMetal, 0.4));
          gema(solido, E(fu, fv + s * 0.75, 4.78), 0.22 * M, 0.08 * M, 0.22 * M, 0, cOscuro.clone().lerp(cMetal, 0.3));
          const qf = ventanas.pos.length / 3;
          gema(ventanas, E(fu, fv + s * 0.75, 4.66), 0.12 * M, 0.08 * M, 0.12 * M, 0, noche ? cLuz : cVidrio.clone().lerp(cLuz, 0.3));
          if (noche) malla.marcarLuz(ventanas, qf, 1);
        }

        // ================= la patrulla: pick-up genérica (sin insignias, letras ni colores de institución)
        if (p.patrulla !== false) {
          const F = FR(PATRULLA[0], PATRULLA[1], 0, -1);          // a: hacia el frente (−v); f: a su derecha
          const bl = (a0, a1, f0, f1, h0, h1, col, colT) => boxF(solido, F, a0, a1, f0, f1, h0, h1, col, colT);
          const cB = cPat, cO = cPatO, cN = cLlanta.clone().lerp(cMetal, 0.35), P = F.P;
          bl(-2.8, 2.8, -0.98, 0.98, 0.5, 1.05, cB);
          bl(1.55, 2.8, -0.95, 0.95, 1.05, 1.16, cB);
          bl(-0.35, 1.5, -0.93, 0.93, 1.05, 1.86, cB, cB.clone().multiplyScalar(1.04));
          cara(solido, [P(1.51, -0.86, 1.14), P(1.51, 0.86, 1.14), P(1.24, 0.82, 1.82), P(1.24, -0.82, 1.82)], cVidrio, F.R(1, 0, 0.4));
          cara(solido, [P(-0.36, -0.82, 1.14), P(-0.36, 0.82, 1.14), P(-0.36, 0.82, 1.78), P(-0.36, -0.82, 1.78)], cVidrio, F.R(-1, 0));
          for (const z of [-1, 1]) {
            const zz = z * 0.94;
            cara(solido, [P(-0.2, zz, 1.16), P(0.62, zz, 1.16), P(0.62, zz, 1.74), P(-0.2, zz, 1.74)], cVidrio, F.R(0, z));
            cara(solido, [P(0.72, zz, 1.16), P(1.36, zz, 1.16), P(1.2, zz, 1.74), P(0.72, zz, 1.74)], cVidrio, F.R(0, z));
            bl(0.64, 0.68, z > 0 ? 0.97 : -0.99, z > 0 ? 0.99 : -0.97, 0.55, 1.8, cO);
            bl(1.25, 1.42, z > 0 ? 0.93 : -1.12, z > 0 ? 1.12 : -0.93, 1.42, 1.6, cN);
            bl(-2.8, -0.38, z > 0 ? 0.88 : -0.98, z > 0 ? 0.98 : -0.88, 1.05, 1.5, cB, cO);
            for (const x of [1.75, -1.75]) bl(x - 0.62, x + 0.62, z > 0 ? 0.97 : -1.01, z > 0 ? 1.01 : -0.97, 0.5, 0.92, cN);
            bl(-2.8, 2.8, z > 0 ? 0.985 : -1.0, z > 0 ? 1.0 : -0.985, 0.72, 0.8, cO);
            for (const x of [1.75, -1.75]) {
              tubo(solido, P(x, z * 0.72, 0.4), P(x, z * 1.0, 0.4), 0.4 * M, 16, cLlanta);
              tubo(solido, P(x, z * 1.0, 0.4), P(x, z * 1.01, 0.4), 0.22 * M, 12, cMetal);
            }
          }
          bl(-2.8, -2.7, -0.88, 0.88, 1.05, 1.48, cO);
          bl(-2.7, -0.4, -0.88, 0.88, 0.98, 1.06, cN);
          bl(2.8, 2.95, -0.98, 0.98, 0.42, 0.7, cN); bl(-2.95, -2.8, -0.98, 0.98, 0.42, 0.66, cN);
          bl(2.8, 2.84, -0.42, 0.42, 0.74, 1.0, cN);
          for (const z of [-0.6, 0.6]) tubo(solido, P(2.95, z, 0.45), P(3.1, z, 1.05), 0.035 * M, 6, cN);
          tubo(solido, P(3.1, -0.65, 1.05), P(3.1, 0.65, 1.05), 0.035 * M, 6, cN);
          bl(0.3, 0.8, -0.72, 0.72, 1.86, 1.93, cOscuro);                                  // la base de la barra de luces (apagada)
          bl(0.34, 0.76, -0.68, -0.06, 1.93, 2.04, cRojo.clone().lerp(cOscuro, 0.5));
          bl(0.34, 0.76, 0.06, 0.68, 1.93, 2.04, cPat.clone().lerp(cOscuro, 0.35));
          tubo(solido, P(-0.3, 0.7, 1.86), P(-0.3, 0.7, 2.6), 0.008 * M, 4, cOscuro);
          const qf = ventanas.pos.length / 3;
          for (const z of [-0.72, 0.72]) {
            cara(ventanas, [P(2.86, z - 0.16, 0.8), P(2.86, z + 0.16, 0.8), P(2.86, z + 0.16, 0.98), P(2.86, z - 0.16, 0.98)], noche ? cLuz : cPapel.clone().lerp(cVidrio, 0.25), F.R(1, 0), 1);
          }
          if (noche) malla.marcarLuz(ventanas, qf, 1);
          for (const z of [-0.72, 0.72]) cara(solido, [P(-2.86, z - 0.1, 0.95), P(-2.86, z + 0.1, 0.95), P(-2.86, z + 0.1, 1.25), P(-2.86, z - 0.1, 1.25)], cRojo.clone().multiplyScalar(noche ? 1.2 : 0.8), F.R(-1, 0));
        }

        // ================= las montañas (a lo lejos, alrededor; genéricas)
        if (p.montanas !== false) {
          const cx = 3, cv = 0, y0 = ctx.suelo(p.x, p.y);
          const V = (u, v, h) => { const [x, y] = W2(cx + u, cv + v); return [x, y0 + h * M, -y]; };
          for (const [R0, H0, k0] of [[175, 34, 1], [255, 62, 2]]) {
            const N = 120;
            const alto = (a) => H0 * (0.5 + 0.22 * Math.sin(3 * a + 6 * hz(k0, 41)) + 0.16 * Math.sin(7 * a + 6 * hz(k0, 42)) + 0.1 * Math.sin(13 * a + 6 * hz(k0, 43)) + 0.08 * hz(Math.floor(a * 40), 44 + k0));
            for (let i = 0; i < N; i++) {
              const a0 = TAU * i / N, a1 = TAU * (i + 1) / N, h0 = alto(a0), h1 = alto(a1);
              const pt = (a, R, h) => V(R * Math.cos(a), R * Math.sin(a), h);
              const cA = (k0 === 1 ? cMonte : cMonteA).clone().multiplyScalar(0.92 + 0.1 * hz(i, 45 + k0));
              cara(lejos, [pt(a0, R0 - 70, -1), pt(a1, R0 - 70, -1), pt(a1, R0, h1), pt(a0, R0, h0)], cA, null);
              cara(lejos, [pt(a0, R0, h0), pt(a1, R0, h1), pt(a1, R0 + 70, -1), pt(a0, R0 + 70, -1)], cA.clone().multiplyScalar(0.85), null);
            }
          }
        }

        // ================= los árboles (la copa se mece)
        const arboles = [];
        const ARB = [[3.5, 19.5], [3.5, -19.5], [12.8, 19.8], [12.8, -19.8], [8.2, 20.6], [8.2, -20.6], [-2.6, 14.6], [-2.8, -15.0], [12.6, -8.2]];
        ARB.forEach(([u, v], i) => {
          const k = 300 + i, h = 3.8 + 2.6 * hz(k, 20), cr = 2.2 + 1.3 * hz(k, 21);
          tubo(veg, E(u, v, 0), E(u, v, h * 0.8), (0.17 + 0.08 * hz(k, 22)) * M, 10, cPalo, (0.11 + 0.05 * hz(k, 22)) * M);
          caja(solido, u - 0.7, u + 0.7, v - 0.7, v + 0.7, 0, 0.22, cPiedra);
          const copa = malla.nueva(), Pv = E(u, v, h * 0.75);
          for (let j = 0; j < 5; j++) {
            const a = TAU * hz(k * 7 + j, 23), rr = cr * 0.45 * hz(k * 7 + j, 24);
            gema(copa, E(u + rr * Math.cos(a), v + rr * Math.sin(a), h + 0.45 * j - 0.4), cr * (0.7 + 0.3 * hz(k, 29 + j)) * M, cr * 0.62 * M, cr * (0.7 + 0.3 * hz(k, 32 + j)) * M, hz(k, 35 + j) * 3, cCopa.clone().multiplyScalar(0.88 + 0.22 * hz(k, 38 + j)));
          }
          const g = malla.geometria(copa); g.translate(-Pv[0], -Pv[1], -Pv[2]);
          const mat = malla.material(); mats.push(mat);
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 3; m.position.set(Pv[0], Pv[1], Pv[2]); scene.add(m);
          arboles.push({ m, f: hz(k, 36) * TAU, w: 0.5 + 0.3 * hz(k, 37) });
        });

        poner(suelo, { desfase: 1, textura: 0.6 }, 1);
        poner(rayas, { desfase: 3 }, 2);
        poner(muros, { textura: 0.35 }, 3);
        poner(solido, {}, 3);
        poner(teja, {}, 3);
        poner(veg, {}, 3);
        const matMan = poner(mantel, {}, 4);
        poner(lejos, { sombra: 0 }, 0);
        if (ventanas.idx.length) { const mV = malla.material({ luz: noche, desfase: 2 }); mats.push(mV); malla.poner(ventanas, mV, 4); }

        // ================= el humo de las chimeneas (bocanadas que suben)
        const mkSuelto = (acc, op) => { const mat = malla.material(op || {}); mats.push(mat); const m = new THREE.Mesh(malla.geometria(acc), mat); m.frustumCulled = false; m.renderOrder = 7; scene.add(m); return m; };
        const humoG = malla.nueva(); gema(humoG, [0, 0, 0], 1, 1, 1, 0, cHumo);
        const PUF = humos.map(() => { const l = []; for (let i = 0; i < 6; i++) l.push(mkSuelto(humoG, {})); return l; });

        // ================= LA GENTE (personajes genéricos; ninguno con traje de un pueblo) y los agentes
        const usaP = p.personajes !== false && !!MAQ.GENTE;
        const fl = (reparto, n, op) => (!n ? null : usaP ? MAQ.GENTE.flota(ctx, reparto, n, op) : ctx.flota("persona", n, op));
        const VEC = ["vecina_urbana", "vecino_urbano", "mujer", "vecina_urbana", "vecino_urbano", "mujer"];
        const op = (sm) => ({ tamano: 1, orden: 6, semilla: ((p.semilla | 0) * 11 + sm) % 991, pieza: p.id });
        const SENT = { nombre: "sentado", banco: false }, ESCR = { nombre: "sentado_escribir", mesa: MESA.h, banco: false };
        const flAs = fl((j) => VEC[Math.floor(hz(j, 80) * VEC.length) % VEC.length], ocup.length, Object.assign(op(3), { pose: () => SENT }));
        const flPie = fl((j) => VEC[Math.floor(hz(j, 81) * VEC.length) % VEC.length], PIE.length, Object.assign(op(7), { pose: (j) => PIE[j].pose }));
        const flCom = fl(["vecino_urbano", "vecina_urbana", "vecino_urbano"], 3, Object.assign(op(13), { pose: (j) => (j === 1 ? ESCR : SENT) }));
        const flOra = fl(["vecina_urbana"], 1, Object.assign(op(17), { pose: () => "gesticular" }));
        const flPasa = fl(["vecino_urbano", "mujer"], 2, Object.assign(op(19), { pose: () => "caminar" }));
        const NPOL = clamp(p.policias | 0, 0, 4), posePol = new Array(Math.max(1, NPOL)).fill("de_pie");
        const flPol = NPOL ? ctx.flota("policia", NPOL, { tamano: 1, orden: 6, semilla: ((p.semilla | 0) * 13 + 5) % 991, pieza: p.id, pose: (i) => posePol[i] }) : null;
        const posePerro = ["echado", "caminar"];
        const flPerro = MAQ.OBJETOS.perro ? ctx.flota("perro", 2, { tamano: 1, orden: 6, semilla: ((p.semilla | 0) * 17 + 3) % 991, pieza: p.id, pose: (i) => posePerro[i] }) : null;
        const RUT = [0, 1, 2, 3].map((i) => { const R = ruta(i); return { R, L: largos(R) }; });

        const s = { id: p.id, p, M, W2, D2, E, mats, matMan, arboles, PUF, humos, ocup, PIE, NPOL, RUT, posePol,
          flAs, flPie, flCom, flOra, flPasa, flPol, flPerro, llegada0: clamp(+p.llegada || 0, 0, 1), hz, est: null };
        MAQ.REUNIONCOMUNITARIA.piezas[p.id] = { estado: () => s.est };
        return s;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      const EZ = (MAQ.ANIMAR && MAQ.ANIMAR.entraSale) || entraSaleL;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo && !(m.uniforms.uBrillo.value > 1.5)) m.uniforms.uBrillo.value = 1 + 0.35 * kb;
        if (s.matMan && s.matMan.uniforms && s.matMan.uniforms.uBrillo) s.matMan.uniforms.uBrillo.value = 1 + 0.6 * kb;
        const pon = (f, j, u, v, du, dv, k, vel) => { if (!f) return; const [x, y] = s.W2(u, v), [dx, dy] = s.D2(du, dv); f.poner(j, x, y, dx, dy, k, 0, vel); };
        // ---- la fase (la que un evento escribe manda; si no, el parámetro)
        const fz = typeof ctx.fase === "function" ? ctx.fase(s.id, "llegada") || 0 : 0;
        const ll = fz > 0 ? clamp(fz, 0, 1) : s.llegada0;
        // ---- los agentes: de junto a la patrulla, por la orilla de la plaza, a la mesa
        const pol = [];
        if (s.flPol) {
          const dmax = DESF[s.NPOL - 1];
          for (let i = 0; i < s.NPOL; i++) {
            const pr = clamp(ll * (1 + dmax) - DESF[i], 0, 1), { R, L } = s.RUT[i];
            const A = enRuta(R, L, EZ(pr) * L[L.length - 1]);
            const mueve = pr > 0.004 && pr < 0.996;
            // hacia dónde mira: al principio, hacia la plaza; caminando, adonde va; al llegar, hacia la mesa
            const fu = MESA.u - A.u, fv = (FINES[i][1] > 2.6 ? 0.9 : 0.5) - A.v, fn = Math.hypot(fu, fv) || 1;
            const k1 = clamp(pr / 0.04, 0, 1), k2 = clamp((pr - 0.93) / 0.07, 0, 1);
            let du = -0.95 * (1 - k1) + A.du * k1, dv = -0.3 * (1 - k1) + A.dv * k1;
            du = du * (1 - k2) + (fu / fn) * k2; dv = dv * (1 - k2) + (fv / fn) * k2;
            const n = Math.hypot(du, dv) || 1;
            s.posePol[i] = mueve ? "caminar" : { nombre: "de_pie", manos: pr >= 0.996 ? (i % 2 ? "cinturon" : "frente") : "cinturon" };
            pon(s.flPol, i, A.u, A.v, du / n, dv / n, 1, mueve ? 1.25 : 0);
            pol.push({ u: A.u, v: A.v });
          }
          s.flPol.listo();
        }
        s.est = { llegada: ll, policias: pol, mesa: { u: MESA.u, v: MESA.v }, oradora: { u: ORA[0], v: ORA[1] } };
        // ---- la reunión: los sentados miran a la mesa; la oradora habla de pie; los de atrás escuchan
        s.ocup.forEach((q, j) => pon(s.flAs, j, q.u, q.v, -1, 0.05 * (s.hz(q.k, 26) - 0.5), 1, 0));
        if (s.flAs) s.flAs.listo();
        s.PIE.forEach((q, j) => pon(s.flPie, j, q.u, q.v, q.du !== undefined ? q.du : -1, q.dv !== undefined ? q.dv : 0.1 * (s.hz(j, 29) - 0.5), 1, 0));
        if (s.flPie) s.flPie.listo();
        COMITE.forEach(([u, v], j) => pon(s.flCom, j, u, v, 1, 0, 1, 0));
        if (s.flCom) s.flCom.listo();
        pon(s.flOra, 0, ORA[0], ORA[1], -0.25, 1, 1, 0);
        if (s.flOra) s.flOra.listo();
        // ---- los que pasan por la banqueta de enfrente (cada uno en su sentido; desaparecen en las esquinas lejanas)
        if (s.flPasa) {
          for (let j = 0; j < 2; j++) {
            const sg = j ? -1 : 1, L = 76, q = ((t * 1.05 + 31 * j + 17 * s.hz(j, 30)) % L + L) % L, v = sg * (-38 + q);
            pon(s.flPasa, j, CALLE.u1 + 0.5 + 0.2 * j, v, 0, sg, Math.abs(v) < 36 ? 1 : 0, 1.05);
          }
          s.flPasa.listo();
        }
        // ---- los perros: uno echado junto a la grada, otro que ronda la plaza
        if (s.flPerro) {
          pon(s.flPerro, 0, 1.0, -7.8, -0.4, 1, 1, 0);
          const w = 0.26, a = w * t + 1.3, cu = 9.8, cv = -13.2, ru = 3.2, rv = 2.4;
          const du = -ru * Math.sin(a), dv = rv * Math.cos(a), n = Math.hypot(du, dv) || 1;
          pon(s.flPerro, 1, cu + ru * Math.cos(a), cv + rv * Math.sin(a), du / n, dv / n, 1, w * n);
          s.flPerro.listo();
        }
        // ---- los árboles se mecen
        for (const A of s.arboles) {
          A.m.rotation.x = 0.018 * Math.sin(A.w * t + A.f);
          A.m.rotation.z = 0.014 * Math.sin(0.8 * A.w * t + A.f * 1.7);
        }
        // ---- el humo de las chimeneas
        s.PUF.forEach((lst, hI) => {
          const P0 = s.humos[hI];
          lst.forEach((m, i) => {
            const a = ((t * 0.22 + i / lst.length + 0.37 * hI) % 1 + 1) % 1, age = a * 4;
            const sc = (0.18 + 0.5 * a) * (1 - a * a * 0.7) * s.M;
            m.position.set(P0[0] + (0.35 * age + 0.15 * Math.sin(i * 2.1 + t * 0.5)) * s.M, P0[1] + age * 0.9 * s.M, P0[2] + 0.2 * Math.cos(i * 1.7 + t * 0.4) * age * s.M);
            m.scale.setScalar(Math.max(0.001, sc)); m.visible = sc > 0.03 * s.M;
          });
        });
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
