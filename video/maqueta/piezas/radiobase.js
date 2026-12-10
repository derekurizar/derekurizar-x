// Pieza «radiobase» (ficha: radiobase.json; reglas: scripts/maqueta_tipos/radiobase.py): un pueblo cualquiera bajo una
// radiobase GENÉRICA, centrado en `lugar` (el centro de la plaza) y orientado por `rumbo` (u: de la torre hacia la plaza;
// v: a su izquierda). Todo en METROS locales (u, v) × `tamano`.
// El lugar: la plaza de losas con su bordillo, un quiosco de ocho columnas, bancas, cuatro árboles en arriates y faroles;
// la calle que la rodea; casas de una y dos plantas alrededor (zócalo, puerta, ventanas con marco, techo de dos aguas de
// lámina o teja, o terraza con pretil y tinaco; una tienda con su toldo); árboles sueltos detrás. Al oeste de la plaza, el
// SITIO de la radiobase: un lote de grava con su cerco de malla (postes, alambres, púas y portón), la torre de celosía de
// tres patas con sus dados de concreto, crucetas y diagonales, la escalerilla de cables, la plataforma arriba con TRES
// antenas sectoriales (una por sector) y su equipo, el pararrayos y la baliza; la caseta de equipos metálica con costillas,
// puerta, aire acondicionado y foco; la bandeja de cables de la torre a la caseta. Ningún logo, marca ni texto: nada dice
// de qué operador es ni dónde queda. En el horizonte, `torres_lejos` torres más (otras radiobases, ilustrativo).
// LA SEÑAL (ilustrativa: ni el alcance ni la forma son reales): por cada antena un ABANICO tenue que baja de la antena al
// suelo con pulsos que corren hacia afuera (fase `senal`: el abanico crece de la torre a `alcance`); su HUELLA en el suelo
// (fase `cubrir`) cubre la plaza y las casas. LAS PANTALLAS: quien tiene el celular en la mano lo enciende en su turno
// (fase `pantallas`); la fracción `apagadas` se queda con la pantalla apagada (ilustra; la cifra va en la capa 2D).
// La fase manda: ctx.fase(id, nombre) > 0 decide; si nadie la mueve, vale el parámetro (el evento genérico `fase`).
// Vida (función pura de t): la gente camina por la calle, conversa, está sentada en las bancas o mira el celular; las
// copas de la plaza se mecen; las balizas parpadean. De noche (ES.noche): ventanas, faroles, el foco de la caseta, las
// balizas y las pantallas encendidas. Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin). «resaltar» la pieza aviva las
// antenas, los abanicos y las pantallas.
// Publica MAQ.RADIOBASE.piezas[id] = {senal(t), cubrir(t), pantallas(t), encendida(j, t), telefonos} para sus eventos.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const BASE = 0.05, EXT = 64;
  const TORRE = [-32, 2], CASETA = [-27.5, -3.6], H_TORRE = 30, H_ANT = 27;
  const MANO = [6, -1.5];
  const PG = 1.12;
  const SECTORES = [0, 120, 240];                 // hacia dónde mira cada antena (grados, desde +u)
  const MEDIO = 36 * Math.PI / 180;               // medio ancho del abanico de un sector
  // la gente, por prioridad (las `personas` primeras): [u, v, mira (grados desde +u), pose, celular]
  const GENTE = [
    [MANO[0], MANO[1], 90, "tel", true],
    [-5.5, 4.5, -30, "tel", true],
    [4.2, -7.4, 140, "tel", true],
    [-7.6, -3.4, 25, "hablar", false],
    [-6.5, -2.75, 205, "gesticular", false],
    [-1.0, -11.0, 90, "sentado", true],
    [8.5, 7.2, 200, "tel", true],
    [0, 0, 0, "camina", false],
    [1.0, -11.0, 90, "sentado", false],
    [0, 0, 0, "camina", false],
    [-2.5, 8.6, -100, "tel", true],
    [11.0, 1.0, 180, "sentado", true],
    [0, 0, 0, "camina", false],
    [2.0, 6.0, -60, "tel", true],
    [-9.5, 8.5, -20, "hablar", false],
    [-8.6, 9.3, 160, "hablar", false],
  ];
  MAQ.RADIOBASE = MAQ.RADIOBASE || { piezas: {} };
  MAQ.PIEZAS.radiobase = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      const ico1 = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      const c = new THREE.Color();
      // ---- los tonos (todos del estilo)
      const cTierra = lin(COL.tierra_media).lerp(tonos.arena, 0.35).multiplyScalar(oscuro ? 0.8 : 0.86);
      const cPasto = tonos.campo.clone().lerp(tonos.verde, 0.25).multiplyScalar(oscuro ? 1.0 : 0.95);
      const cCalle = tonos.pavimento.clone().lerp(tonos.arena, 0.22).multiplyScalar(oscuro ? 1.05 : 0.9);
      const cPiso = tonos.pavimento.clone().lerp(tonos.arena, 0.3).multiplyScalar(oscuro ? 1.15 : 1.0);
      const cBordillo = tonos.muro.clone().lerp(tonos.pavimento, 0.5);
      const cGrava = tonos.pavimento.clone().lerp(tonos.asfalto, 0.35).multiplyScalar(oscuro ? 1.15 : 0.95);
      const cConcreto = tonos.muro.clone().lerp(tonos.asfalto, 0.18);
      const cMetal = tonos.asfalto.clone().lerp(tonos.muro, 0.55).multiplyScalar(oscuro ? 1.25 : 1.05);
      const cAcero = tonos.muro.clone().lerp(tonos.asfalto, 0.32).multiplyScalar(oscuro ? 1.3 : 1.08);
      const cOscuro = tonos.linea.clone().lerp(tonos.asfalto, 0.4);
      const cAntena = lin(COL.costa).lerp(tonos.muro, 0.3).multiplyScalar(oscuro ? 1.0 : 1.02);
      const cCaseta = tonos.muro.clone().lerp(lin(COL.costa), 0.4).multiplyScalar(oscuro ? 0.95 : 1.0);
      const cPuerta = lin(COL.tierra_media).lerp(tonos.linea, 0.4).multiplyScalar(oscuro ? 1.1 : 0.82);
      const cVidrio = tonos.agua.clone().lerp(tonos.asfalto, 0.45).multiplyScalar(oscuro ? 1.2 : 0.9);
      const cMadera = lin(COL.tierra_alta).lerp(lin(COL.tierra_media), 0.55).multiplyScalar(oscuro ? 0.75 : 0.95);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.12).multiplyScalar(oscuro ? 1.5 : dia ? 0.85 : 0.95);
      const cLamina = tonos.techo.clone().lerp(tonos.asfalto, 0.35);
      const cTeja = tonos.techo.clone().lerp(lin(COL.tierra_media), 0.3);
      const cLuz = lin(COL.luces);
      const cBaliza = tonos.mal.clone();
      const cAcento = tonos.acento.clone();
      const cPantalla = lin(COL.luces).lerp(tonos.agua, 0.45).lerp(cAcento, 0.2);
      const cMuros = [tonos.muro.clone(), tonos.muro.clone().lerp(lin(COL.costa), 0.35), tonos.muro.clone().lerp(lin(COL.tierra_alta), 0.3),
        tonos.muro.clone().lerp(tonos.agua, 0.2), tonos.muro.clone().lerp(tonos.secundario, 0.25)];
      const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
      const s3 = (x) => { const v = clamp(x, 0, 1); return v * v * (3 - 2 * v); };

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const D2 = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.suelo(x, y) + (h + BASE) * M, -y]; };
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
        // un marco local girado: (a, b) en metros desde (cu, cv), con `a` a lo largo de (tu, tv) y `b` a lo largo de (fu, fv)
        const marco = (cu, cv, ang) => { const fu = Math.cos(ang), fv = Math.sin(ang), tu = -fv, tv = fu;
          return (a, b, h) => E(cu + a * tu + b * fu, cv + a * tv + b * fv, h); };
        const losa = (acc, u0, u1, v0, v1, h, cu, cv, col) => {
          const nu = Math.max(1, Math.round((u1 - u0) / cu)), nv = Math.max(1, Math.round((v1 - v0) / cv)), l = sombra(0, 1, 0);
          for (let i = 0, k = 0; i < nu; i++) for (let j = 0; j < nv; j++, k++) {
            const a = u0 + (u1 - u0) * i / nu, b = u0 + (u1 - u0) * (i + 1) / nu, e = v0 + (v1 - v0) * j / nv, f = v0 + (v1 - v0) * (j + 1) / nv;
            const cc = col((a + b) / 2, (e + f) / 2, k); if (!cc) continue;
            const q = acc.pos.length / 3;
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
        const suelo = malla.nueva(), juntas = malla.nueva(), muros = malla.nueva(), techos = malla.nueva(), solido = malla.nueva();
        const huecos = malla.nueva(), focos = malla.nueva(), veg = malla.nueva(), acero = malla.nueva(), antenas = malla.nueva();
        const brillos = [], balizas = [];
        const enCalle = (u, v) => { const m = Math.max(Math.abs(u), Math.abs(v)); return m > 13.4 && m < 21.5; };
        const lote = (u, v) => u > -38.5 && u < -23.5 && v > -8 && v < 9;

        // ================= el piso: tierra y pasto, la calle alrededor de la plaza, el lote de grava de la radiobase
        losa(suelo, -EXT, EXT, -EXT, EXT, 0, 2, 2, (u, v, k) => {
          const g = 0.9 + 0.1 * hz(Math.floor(u / 4) * 131 + Math.floor(v / 4), 11) + 0.04 * hz(k, 12);
          if (Math.max(Math.abs(u), Math.abs(v)) < 13.4) return null;
          if (enCalle(u, v)) return c.copy(cCalle).multiplyScalar(g).clone();
          if (lote(u, v)) return c.copy(cGrava).multiplyScalar(0.94 + 0.1 * hz(k, 13)).clone();
          const pasto = hz(Math.floor(u / 6) * 71 + Math.floor(v / 6), 14) > 0.45 || Math.max(Math.abs(u), Math.abs(v)) > 44;
          return c.copy(pasto ? cPasto : cTierra).multiplyScalar(g).clone();
        });
        cj(solido, -EXT, EXT, -EXT, EXT, -0.4, -0.02, cTierra.clone().multiplyScalar(0.7), { sinTope: true });
        // la línea central y las orillas de la calle (sus bordillos)
        for (const s of [-1, 1]) {
          cj(juntas, -21.5, 21.5, s * 21.5 - 0.12, s * 21.5 + 0.12, 0, 0.14, cBordillo);
          cj(juntas, s * 21.5 - 0.12, s * 21.5 + 0.12, -21.5, 21.5, 0, 0.14, cBordillo);
        }

        // ================= la plaza: losas con juntas, bordillo, quiosco, bancas, arriates y faroles
        const PH = 0.18;
        losa(suelo, -13.2, 13.2, -13.2, 13.2, PH, 1.1, 1.1, (u, v, k) => c.copy(cPiso).multiplyScalar(0.9 + 0.1 * hz(Math.floor(u / 2.2) * 31 + Math.floor(v / 2.2), 15) + 0.03 * hz(k, 16)).clone());
        cj(solido, -13.4, 13.4, -13.4, 13.4, 0, PH - 0.005, cBordillo, { sinTope: true });
        for (let u = -11; u <= 11; u += 2.2) losa(juntas, u - 0.02, u + 0.02, -13.2, 13.2, PH + 0.004, 0.04, 26.4, () => cPiso.clone().multiplyScalar(0.72));
        for (let v = -11; v <= 11; v += 2.2) losa(juntas, -13.2, 13.2, v - 0.02, v + 0.02, PH + 0.004, 26.4, 0.04, () => cPiso.clone().multiplyScalar(0.72));
        // el quiosco: tarima octagonal, 8 columnas, viga y techo en punta
        const KQ = [0, 0], RQ = 3.2, NQ = 8;
        { const h0 = PH, h1 = PH + 0.55, hc = h1 + 2.6;
          cil(solido, KQ[0], KQ[1], h0, h1, RQ, NQ, cConcreto, cPiso.clone().multiplyScalar(1.05));
          cil(solido, KQ[0], KQ[1], h0, h0 + 0.18, RQ + 0.12, NQ, cBordillo, null);
          for (let i = 0; i < NQ; i++) {
            const a = TAU * (i + 0.5) / NQ, cu = KQ[0] + (RQ - 0.3) * Math.cos(a), cv = KQ[1] + (RQ - 0.3) * Math.sin(a);
            cil(muros, cu, cv, h1, hc, 0.13, 12, cMuros[0], null);
            cil(solido, cu, cv, hc - 0.2, hc, 0.19, 12, cBordillo, cBordillo);
            // la baranda entre columnas (menos en la entrada)
            if (i !== 3) { const b = TAU * (i + 1.5) / NQ, du = KQ[0] + (RQ - 0.3) * Math.cos(b), dv = KQ[1] + (RQ - 0.3) * Math.sin(b);
              for (const hh of [0.45, 0.9]) barra(solido, E(cu, cv, h1 + hh), E(du, dv, h1 + hh), 0.035 * M, cOscuro); }
          }
          cil(muros, KQ[0], KQ[1], hc, hc + 0.35, RQ + 0.05, NQ, cMuros[0].clone().multiplyScalar(0.95), null);
          const tope = E(KQ[0], KQ[1], hc + 2.1);
          for (let i = 0; i < NQ; i++) {
            const a0 = TAU * i / NQ, a1 = TAU * (i + 1) / NQ, R = RQ + 0.7;
            const A = E(KQ[0] + R * Math.cos(a0), KQ[1] + R * Math.sin(a0), hc + 0.25), B = E(KQ[0] + R * Math.cos(a1), KQ[1] + R * Math.sin(a1), hc + 0.25);
            cara(techos, [A, B, tope, tope], cTeja.clone().multiplyScalar(0.92 + 0.12 * (i % 2)));
          }
          barra(solido, tope, E(KQ[0], KQ[1], hc + 2.7), 0.04 * M, cOscuro);
          if (noche) { gema(focos, ico1, E(KQ[0], KQ[1], hc - 0.1), 0.18, 0.2, 0.18, 0, cLuz, 0.8); brillos.push(E(KQ[0], KQ[1], hc - 0.3)); }
        }
        // las bancas (asiento de tablas y patas de concreto), mirando al quiosco
        const BANCAS = [[0, -11.2, 90], [0, 11.2, -90], [11.2, 0, 180], [-11.2, 0, 0]];
        for (const [bu, bv, ang] of BANCAS) {
          const T = marco(bu, bv, ang * Math.PI / 180);
          for (const a of [-1.6, 0, 1.6]) caja(solido, T, a - 0.09, a + 0.09, -0.2, 0.2, PH, PH + 0.42, cConcreto);
          for (let k = 0; k < 3; k++) caja(solido, T, -1.9, 1.9, -0.22 + k * 0.15, -0.1 + k * 0.15, PH + 0.42, PH + 0.47, cMadera.clone().multiplyScalar(0.92 + 0.08 * k));
          for (let k = 0; k < 2; k++) caja(solido, T, -1.9, 1.9, -0.26, -0.22, PH + 0.62 + k * 0.17, PH + 0.74 + k * 0.17, cMadera);
        }
        // los árboles de la plaza en su arriate (las copas se mecen) y los faroles
        const arboles = [];
        const ARB = [[-9.2, -9.2], [9.2, -9.2], [9.2, 9.2], [-9.2, 9.2]];
        ARB.forEach(([au, av], k) => {
          cil(solido, au, av, PH, PH + 0.42, 1.4, 20, cBordillo, null);
          cil(veg, au, av, PH, PH + 0.4, 1.3, 20, cTierra, cTierra.clone().multiplyScalar(0.8));
          const ht = PH + 2.7 + 0.6 * hz(k, 17);
          cil(veg, au, av, PH + 0.4, ht, 0.24, 12, cTronco, null);
          const copa = malla.nueva(), Pv = E(au, av, ht);
          for (let b = 0; b < 3; b++) {
            const a = TAU * (b / 3 + hz(b + k * 5, 18) * 0.2);
            barra(copa, Pv, E(au + 1.2 * Math.cos(a), av + 1.2 * Math.sin(a), ht + 1.3), 0.09 * M, cTronco);
          }
          for (let i = 0; i < 16; i++) {
            const a = TAU * hz(i + k * 40, 19), rr = 2.3 * Math.sqrt(hz(i + k * 40, 20)), hh = ht + 1.5 + 1.5 * hz(i + k * 40, 21);
            const sz = 1.0 + 0.8 * hz(i + k * 40, 22);
            gema(copa, ico1, E(au + rr * Math.cos(a), av + rr * Math.sin(a), hh), sz, sz * 0.72, sz, hz(i, 23) * 3,
              cCopa.clone().multiplyScalar(0.82 + 0.3 * hz(i + k * 40, 24)), 0.25);
          }
          const g = malla.geometria(copa); g.translate(-Pv[0], -Pv[1], -Pv[2]);
          const mat = malla.material(); mats.push(mat);
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 3; m.position.set(Pv[0], Pv[1], Pv[2]); scene.add(m);
          arboles.push({ m, f: hz(k, 25) * TAU, ax: [ux, -uy] });
        });
        const farol = (fu, fv, h0) => {
          cil(solido, fu, fv, h0, h0 + 0.35, 0.16, 12, cConcreto, cConcreto);
          barra(solido, E(fu, fv, h0 + 0.35), E(fu, fv, h0 + 3.6), 0.05 * M, cOscuro);
          cj(solido, fu - 0.2, fu + 0.2, fv - 0.2, fv + 0.2, h0 + 3.95, h0 + 4.02, cOscuro);
          const v0 = focos.pos.length / 3;
          cj(noche ? focos : solido, fu - 0.15, fu + 0.15, fv - 0.15, fv + 0.15, h0 + 3.6, h0 + 3.95, noche ? cLuz : cVidrio);
          if (noche) { malla.marcarLuz(focos, v0, 1); brillos.push(E(fu, fv, h0 + 3.75)); }
        };
        for (const [fu, fv] of [[-12.6, -5], [12.6, 5], [-5, 12.6], [5, -12.6]]) farol(fu, fv, PH);
        for (const [fu, fv] of [[22.2, -22.2], [-22.2, 22.2], [22.2, 22.2], [-22.2, -22.2]]) farol(fu, fv, 0);

        // ================= las casas alrededor de la calle
        const casas = [], casasPub = [];
        const casa = (cu, cv, ang, Wc, Dc, k) => {
          const T = marco(cu, cv, ang), pisos = hz(k, 30) < 0.3 ? 2 : 1, hw = pisos === 2 ? 5.8 : 2.9 + 0.5 * hz(k, 31);
          const cm = cMuros[Math.floor(hz(k, 32) * cMuros.length) % cMuros.length].clone().multiplyScalar(0.92 + 0.1 * hz(k, 33));
          caja(muros, T, -Wc / 2, Wc / 2, -Dc / 2, Dc / 2, 0, hw, cm);
          caja(solido, T, -Wc / 2 - 0.05, Wc / 2 + 0.05, -Dc / 2 - 0.05, Dc / 2 + 0.05, 0, 0.6, cm.clone().lerp(tonos.asfalto, 0.35), { sinTope: true });
          // la banqueta del frente
          caja(solido, T, -Wc / 2, Wc / 2, Dc / 2, Dc / 2 + 1.1, 0, 0.12, cBordillo.clone().multiplyScalar(0.95));
          // la puerta con su marco y las ventanas con marco, alféizar y (de noche) luz
          const ad = (hz(k, 34) - 0.5) * (Wc - 2.4);
          caja(huecos, T, ad - 0.5, ad + 0.5, Dc / 2, Dc / 2 + 0.04, 0.06, 2.15, cPuerta.clone().multiplyScalar(0.85 + 0.25 * hz(k, 35)));
          caja(solido, T, ad - 0.62, ad + 0.62, Dc / 2, Dc / 2 + 0.07, 2.15, 2.26, cOscuro);
          for (const s of [-1, 1]) caja(solido, T, ad + s * 0.56 - 0.06, ad + s * 0.56 + 0.06, Dc / 2, Dc / 2 + 0.07, 0.06, 2.2, cOscuro);
          const ventanas = [];
          for (let a = -Wc / 2 + 1.1; a < Wc / 2 - 0.9; a += 2.2) if (Math.abs(a - ad) > 1.4) ventanas.push([a, 1.05]);
          if (pisos === 2) for (let a = -Wc / 2 + 1.3; a < Wc / 2 - 0.9; a += 2.4) ventanas.push([a, 3.9]);
          ventanas.forEach(([a, h], w) => {
            const on = noche && hz(k * 13 + w, 36) > 0.35, v0 = focos.pos.length / 3;
            caja(on ? focos : huecos, T, a - 0.5, a + 0.5, Dc / 2, Dc / 2 + 0.03, h, h + 1.05, on ? cLuz.clone().multiplyScalar(0.6 + 0.3 * hz(k + w, 37)) : cVidrio);
            if (on) { malla.marcarLuz(focos, v0, 1); brillos.push(T(a, Dc / 2 + 0.5, h + 0.5)); }
            caja(solido, T, a - 0.6, a + 0.6, Dc / 2, Dc / 2 + 0.1, h - 0.09, h, cBordillo);
            caja(solido, T, a - 0.56, a + 0.56, Dc / 2, Dc / 2 + 0.05, h + 1.05, h + 1.12, cOscuro);
            caja(solido, T, a - 0.025, a + 0.025, Dc / 2, Dc / 2 + 0.05, h, h + 1.05, cOscuro);
          });
          if (pisos === 2) {
            // terraza: losa, pretil y tinaco
            caja(solido, T, -Wc / 2 - 0.15, Wc / 2 + 0.15, -Dc / 2 - 0.15, Dc / 2 + 0.15, hw, hw + 0.15, cConcreto, { tope: cConcreto.clone().multiplyScalar(1.05) });
            caja(solido, T, -Wc / 2 - 0.15, Wc / 2 + 0.15, Dc / 2, Dc / 2 + 0.15, hw + 0.15, hw + 0.9, cm);
            caja(solido, T, -Wc / 2 - 0.15, Wc / 2 + 0.15, -Dc / 2 - 0.15, -Dc / 2, hw + 0.15, hw + 0.9, cm);
            caja(solido, T, -Wc / 2 + 0.6, -Wc / 2 + 0.9, -Dc / 2 + 1, -Dc / 2 + 1.3, hw + 0.15, hw + 0.6, cConcreto);
            const tq = T(Wc / 2 - 1.3, -Dc / 2 + 1.4, hw + 0.15);
            gema(techos, ico1, [tq[0], tq[1] + 0.55 * M, tq[2]], 0.55, 0.55, 0.55, 0, cOscuro.clone().lerp(tonos.muro, 0.3), 0.3);
          } else {
            // techo de dos aguas (lámina o teja), con alero al frente y atrás y los hastiales
            const teja = hz(k, 38) < 0.45, ct = (teja ? cTeja : cLamina).clone().multiplyScalar(0.9 + 0.15 * hz(k, 39));
            const rise = 1.1 + 0.3 * hz(k, 40), o = 0.55, W1 = Wc / 2 + 0.25;
            const eave = hw - o * rise / (Dc / 2);
            cara(techos, [T(-W1, Dc / 2 + o, eave), T(W1, Dc / 2 + o, eave), T(W1, 0, hw + rise), T(-W1, 0, hw + rise)], ct);
            cara(techos, [T(-W1, -Dc / 2 - o, eave), T(W1, -Dc / 2 - o, eave), T(W1, 0, hw + rise), T(-W1, 0, hw + rise)], ct.clone().multiplyScalar(0.92));
            for (const s of [-1, 1]) cara(muros, [T(s * Wc / 2, -Dc / 2, hw), T(s * Wc / 2, Dc / 2, hw), T(s * Wc / 2, 0, hw + rise), T(s * Wc / 2, 0, hw + rise)], cm.clone().multiplyScalar(0.95), (() => { const A = T(0, 0, hw), B = T(s, 0, hw); return [B[0] - A[0], 0, B[2] - A[2]]; })());
            // costillas de la lámina / hiladas de la teja
            for (let a = -W1 + 0.35; a < W1; a += teja ? 0.5 : 0.35) {
              barra(techos, T(a, Dc / 2 + o, eave + 0.03), T(a, 0, hw + rise + 0.03), 0.018 * M, ct.clone().multiplyScalar(teja ? 0.8 : 1.12));
              barra(techos, T(a, -Dc / 2 - o, eave + 0.03), T(a, 0, hw + rise + 0.03), 0.018 * M, ct.clone().multiplyScalar(teja ? 0.8 : 1.12));
            }
            barra(techos, T(-W1, 0, hw + rise + 0.05), T(W1, 0, hw + rise + 0.05), 0.07 * M, ct.clone().multiplyScalar(0.8));
          }
          // la tienda: un toldo sobre la puerta
          if (k === 2) {
            const hh = 2.6;
            cara(solido, [T(-Wc / 2 + 0.3, Dc / 2, hh + 0.5), T(Wc / 2 - 0.3, Dc / 2, hh + 0.5), T(Wc / 2 - 0.3, Dc / 2 + 1.4, hh), T(-Wc / 2 + 0.3, Dc / 2 + 1.4, hh)], lin(COL.secundario).lerp(tonos.muro, 0.25));
            for (const s of [-1, 1]) barra(solido, T(s * (Wc / 2 - 0.4), Dc / 2 + 1.35, 0.12), T(s * (Wc / 2 - 0.4), Dc / 2 + 1.35, hh), 0.03 * M, cOscuro);
          }
          const [x, y] = W2(cu, cv);
          casas.push([cu, cv, Wc, Dc]);
          casasPub.push({ x, y, la: Wc * M, lb: Dc * M, rumbo: ang + r, alto: (pisos === 2 ? hw + 0.9 : hw + 1.2) * M });
        };
        let kc = 0;
        // la fila del frente: este, norte, sur; al oeste, dos casas a los lados del lote de la radiobase
        for (const v of [-17, -8.5, 0, 8.5, 17]) casa(27 + hz(kc, 41) * 1.2, v, Math.PI, 7.4 + 1.2 * hz(kc, 42), 8 + hz(kc, 43), kc++);
        for (const u of [-16, -7, 2, 11]) casa(u, 27 + hz(kc, 41), -Math.PI / 2, 7.6 + 1.2 * hz(kc, 42), 8 + hz(kc, 43), kc++);
        for (const u of [-14, -5, 4, 13]) casa(u, -27 - hz(kc, 41), Math.PI / 2, 7.6 + 1.2 * hz(kc, 42), 8 + hz(kc, 43), kc++);
        for (const v of [-15, 16]) casa(-27, v, 0, 7.2, 8, kc++);
        // una segunda fila, más suelta
        for (const [u, v, a] of [[44, -12, Math.PI], [45, 14, Math.PI], [-8, 46, -Math.PI / 2], [16, 45, -Math.PI / 2], [6, -46, Math.PI / 2], [-22, -44, Math.PI / 2], [-46, 24, 0], [-47, -20, 0], [40, 40, Math.PI * 1.25], [38, -40, Math.PI * 0.75]])
          casa(u, v, a, 7 + 1.5 * hz(kc, 42), 7.5 + hz(kc, 43), kc++);
        if (ctx.publicarCasas) ctx.publicarCasas(p.id, casasPub);
        // árboles sueltos detrás de las casas (quietos)
        for (let i = 0; i < 22; i++) {
          const a = TAU * hz(i, 50), R = 36 + 24 * hz(i, 51), au = R * Math.cos(a), av = R * Math.sin(a);
          if (Math.abs(au) > EXT - 3 || Math.abs(av) > EXT - 3) continue;
          if (casas.some(([cu, cv, Wc, Dc]) => Math.abs(au - cu) < Wc / 2 + 2.5 && Math.abs(av - cv) < Dc / 2 + 2.5)) continue;
          if (au < -20 && Math.abs(av) < 12) continue;
          const ht = 2.2 + 1.6 * hz(i, 52);
          cil(veg, au, av, 0, ht, 0.2, 10, cTronco, null);
          for (let j = 0; j < 7; j++) {
            const sz = 1.2 + 0.9 * hz(i * 9 + j, 53), aa = TAU * hz(i * 9 + j, 54), rr = 1.4 * hz(i * 9 + j, 55);
            gema(veg, ico1, E(au + rr * Math.cos(aa), av + rr * Math.sin(aa), ht + 0.8 + 1.4 * hz(i * 9 + j, 56)), sz, sz * 0.8, sz, hz(j, 57) * 3, cCopa.clone().multiplyScalar(0.78 + 0.3 * hz(i * 9 + j, 58)), 0.25);
          }
        }

        // ================= la radiobase: lote, cerco, torre de celosía, antenas, escalerilla, caseta y bandeja de cables
        const [TU, TV] = TORRE;
        // el cerco: postes, malla (semitransparente), alambres y púas, y el portón al frente (+u)
        const CU0 = -38, CU1 = -24, CV0 = -7.5, CV1 = 8.5, HC = 2.4;
        const malla2 = malla.nueva();
        const lado = (A, B, puerta) => {
          const L = Math.hypot(B[0] - A[0], B[1] - A[1]), n = Math.max(1, Math.round(L / 2.5));
          for (let i = 0; i <= n; i++) {
            const u = A[0] + (B[0] - A[0]) * i / n, v = A[1] + (B[1] - A[1]) * i / n;
            cil(solido, u, v, 0, 0.25, 0.14, 8, cConcreto, cConcreto);
            barra(acero, E(u, v, 0), E(u, v, HC + 0.45), 0.04 * M, cAcero);
          }
          for (const h of [0.15, HC / 2, HC]) barra(acero, E(A[0], A[1], h), E(B[0], B[1], h), 0.018 * M, cAcero);
          for (const h of [HC + 0.2, HC + 0.4]) barra(acero, E(A[0], A[1], h), E(B[0], B[1], h), 0.008 * M, cOscuro);
          if (!puerta) cara(malla2, [E(A[0], A[1], 0.15), E(B[0], B[1], 0.15), E(B[0], B[1], HC), E(A[0], A[1], HC)], cAcero.clone().multiplyScalar(0.9), [0, 1, 0]);
        };
        lado([CU0, CV0], [CU1, CV0]); lado([CU0, CV1], [CU1, CV1]); lado([CU0, CV0], [CU0, CV1]);
        lado([CU1, CV0], [CU1, -1.6]); lado([CU1, 2.6], [CU1, CV1]);
        // el portón de dos hojas (cerrado) con su marco
        for (const [v0, v1] of [[-1.6, 0.5], [0.5, 2.6]]) {
          for (const h of [0.15, HC]) barra(acero, E(CU1, v0, h), E(CU1, v1, h), 0.03 * M, cAcero);
          for (const v of [v0, v1]) barra(acero, E(CU1, v, 0.1), E(CU1, v, HC), 0.03 * M, cAcero);
          barra(acero, E(CU1, v0, 0.15), E(CU1, v1, HC), 0.02 * M, cAcero);
          cara(malla2, [E(CU1, v0, 0.15), E(CU1, v1, 0.15), E(CU1, v1, HC), E(CU1, v0, HC)], cAcero.clone().multiplyScalar(0.9), [0, 1, 0]);
        }
        // la torre: tres patas que se angostan, crucetas cada 2.5 m y diagonales en X, sobre dados de concreto
        const RT = (h) => 1.6 * (1 - h / H_TORRE) + 0.55 * (h / H_TORRE);
        const pata = (k, h) => { const a = TAU * k / 3 + Math.PI / 6; return [TU + RT(h) * Math.cos(a), TV + RT(h) * Math.sin(a)]; };
        for (let k = 0; k < 3; k++) {
          const [pu, pv] = pata(k, 0);
          cj(solido, pu - 0.45, pu + 0.45, pv - 0.45, pv + 0.45, -0.05, 0.4, cConcreto, { tope: cConcreto.clone().multiplyScalar(1.08) });
        }
        const NIV = 12;
        for (let n = 0; n < NIV; n++) {
          const h0 = 0.4 + (H_TORRE - 0.4) * n / NIV, h1 = 0.4 + (H_TORRE - 0.4) * (n + 1) / NIV;
          for (let k = 0; k < 3; k++) {
            const [a0, b0] = pata(k, h0), [a1, b1] = pata(k, h1), [c0, d0] = pata((k + 1) % 3, h0), [c1, d1] = pata((k + 1) % 3, h1);
            barra(acero, E(a0, b0, h0), E(a1, b1, h1), 0.07 * M, cAcero);
            barra(acero, E(a1, b1, h1), E(c1, d1, h1), 0.035 * M, cAcero);
            barra(acero, E(a0, b0, h0), E(c1, d1, h1), 0.025 * M, cAcero);
            barra(acero, E(c0, d0, h0), E(a1, b1, h1), 0.025 * M, cAcero);
          }
        }
        // la escalerilla de cables por una cara (dos largueros y peldaños)
        { const [a0, b0] = pata(0, 0.4), [c0, d0] = pata(1, 0.4), mu0 = (a0 + c0) / 2, mv0 = (b0 + d0) / 2;
          const [a1, b1] = pata(0, H_ANT - 1), [c1, d1] = pata(1, H_ANT - 1), mu1 = (a1 + c1) / 2, mv1 = (b1 + d1) / 2;
          for (const s of [-0.18, 0.18]) barra(acero, E(mu0 + s, mv0, 0.4), E(mu1 + s, mv1, H_ANT - 1), 0.02 * M, cOscuro);
          for (let h = 1; h < H_ANT - 1; h += 0.9) { const q = (h - 0.4) / (H_ANT - 1.4), mu = mu0 + (mu1 - mu0) * q, mv = mv0 + (mv1 - mv0) * q;
            barra(acero, E(mu - 0.18, mv, h), E(mu + 0.18, mv, h), 0.012 * M, cOscuro); }
          barra(acero, E(mu0 - 0.1, mv0, 0.4), E(mu1 - 0.1, mv1, H_ANT - 1), 0.05 * M, cOscuro.clone().multiplyScalar(0.8));
        }
        // la plataforma de las antenas: anillo triangular, barandal y un tubo de montaje por sector
        { const hp = H_ANT - 1.6, R = 1.6;
          for (let k = 0; k < 3; k++) {
            const a0 = TAU * k / 3 + Math.PI / 6, a1 = TAU * (k + 1) / 3 + Math.PI / 6;
            for (const [hh, rr] of [[hp, 0.06], [hp + 1.0, 0.03]]) barra(acero, E(TU + R * Math.cos(a0), TV + R * Math.sin(a0), hh), E(TU + R * Math.cos(a1), TV + R * Math.sin(a1), hh), rr * M, cAcero);
            const [pu, pv] = pata(k, hp); barra(acero, E(pu, pv, hp), E(TU + R * Math.cos(a0), TV + R * Math.sin(a0), hp), 0.04 * M, cAcero);
            barra(acero, E(TU + R * Math.cos(a0), TV + R * Math.sin(a0), hp), E(TU + R * Math.cos(a0), TV + R * Math.sin(a0), hp + 1.0), 0.03 * M, cAcero);
          }
        }
        const antenasLoc = [];
        SECTORES.forEach((deg, k) => {
          const a = deg * Math.PI / 180, R = 1.75, au = TU + R * Math.cos(a), av = TV + R * Math.sin(a);
          barra(acero, E(au, av, H_ANT - 2.2), E(au, av, H_ANT + 1.2), 0.05 * M, cAcero);
          for (const h of [H_ANT - 1.6, H_ANT + 0.6]) barra(acero, E(au, av, h), E(TU + 1.6 * Math.cos(a), TV + 1.6 * Math.sin(a), h - 0.1), 0.025 * M, cAcero);
          // el panel (1.5 m de alto, de frente a su sector, inclinado apenas hacia abajo) y su radio detrás
          const T = (x, y, h) => { const tilt = 0.06 * (h - H_ANT); return E(au + (x + 0.18 + tilt) * Math.cos(a) - y * Math.sin(a), av + (x + 0.18 + tilt) * Math.sin(a) + y * Math.cos(a), h); };
          caja(antenas, T, -0.07, 0.07, -0.16, 0.16, H_ANT - 0.75, H_ANT + 0.75, cAntena, { tope: cAntena.clone().multiplyScalar(1.08) });
          caja(antenas, T, -0.075, -0.06, -0.15, 0.15, H_ANT - 0.72, H_ANT + 0.72, cAntena.clone().multiplyScalar(0.85));
          for (const h of [H_ANT - 0.8, H_ANT + 0.75]) caja(antenas, T, -0.08, 0.08, -0.17, 0.17, h, h + 0.05, cAntena.clone().multiplyScalar(0.8));
          caja(solido, T, -0.42, -0.2, -0.17, 0.17, H_ANT - 1.3, H_ANT - 0.85, cMetal.clone().multiplyScalar(0.9));
          for (let j = 0; j < 4; j++) caja(solido, T, -0.43, -0.42, -0.15 + j * 0.09, -0.13 + j * 0.09, H_ANT - 1.28, H_ANT - 0.87, cOscuro);
          barra(solido, T(-0.3, 0, H_ANT - 1.3), T(-0.3, 0, H_ANT - 2.4), 0.015 * M, cOscuro);
          antenasLoc.push({ a, A: E(au + 0.25 * Math.cos(a), av + 0.25 * Math.sin(a), H_ANT), au: au + 0.25 * Math.cos(a), av: av + 0.25 * Math.sin(a) });
        });
        // el mástil de arriba, el pararrayos y la baliza
        barra(acero, E(TU, TV, H_TORRE), E(TU, TV, H_TORRE + 2.2), 0.05 * M, cAcero);
        barra(acero, E(TU, TV, H_TORRE + 2.2), E(TU, TV, H_TORRE + 3.4), 0.015 * M, cOscuro);
        for (let k = 0; k < 3; k++) { const [pu, pv] = pata(k, H_TORRE); barra(acero, E(pu, pv, H_TORRE), E(TU, TV, H_TORRE + 0.4), 0.03 * M, cAcero); }
        gema(solido, ico1, E(TU, TV, H_TORRE + 2.35), 0.16, 0.18, 0.16, 0, cBaliza, 0.6);
        balizas.push({ P: E(TU, TV, H_TORRE + 2.35), f: 0 });
        gema(solido, ico1, E(TU, TV, H_TORRE * 0.55), 0.12, 0.14, 0.12, 0, cBaliza, 0.6);
        // la caseta de equipos: chapa con costillas, zócalo de concreto, puerta, aire acondicionado, foco y techo con vuelo
        { const [CU, CV] = CASETA, a0 = CU - 1.7, a1 = CU + 1.7, b0 = CV - 1.3, b1 = CV + 1.3, hh = 2.7;
          cj(solido, a0 - 0.3, a1 + 0.3, b0 - 0.3, b1 + 0.3, 0, 0.25, cConcreto, { tope: cConcreto.clone().multiplyScalar(1.06) });
          cj(muros, a0, a1, b0, b1, 0.25, hh, cCaseta);
          for (let u = a0 + 0.3; u < a1; u += 0.42) for (const v of [b0, b1]) cj(solido, u - 0.03, u + 0.03, v - 0.03, v + 0.03, 0.25, hh, cCaseta.clone().multiplyScalar(0.85));
          for (let v = b0 + 0.3; v < b1; v += 0.42) for (const u of [a0, a1]) cj(solido, u - 0.03, u + 0.03, v - 0.03, v + 0.03, 0.25, hh, cCaseta.clone().multiplyScalar(0.85));
          cj(techos, a0 - 0.25, a1 + 0.25, b0 - 0.25, b1 + 0.25, hh, hh + 0.14, cCaseta.clone().multiplyScalar(0.8), { tope: cCaseta.clone().multiplyScalar(1.05) });
          // la puerta (al frente, +u) y su manija
          cj(huecos, a1, a1 + 0.04, CV - 0.5, CV + 0.5, 0.3, 2.3, cCaseta.clone().lerp(tonos.asfalto, 0.25));
          cj(solido, a1, a1 + 0.08, CV + 0.3, CV + 0.38, 1.05, 1.2, cOscuro);
          // el aire acondicionado en el costado (rejilla y ventilador)
          cj(solido, CU - 0.6, CU + 0.6, b0 - 0.45, b0, 1.0, 1.75, cMetal, { tope: cMetal.clone().multiplyScalar(1.1) });
          for (let i = 0; i < 6; i++) cj(solido, CU - 0.5 + i * 0.2, CU - 0.45 + i * 0.2, b0 - 0.47, b0 - 0.44, 1.08, 1.68, cOscuro);
          // el foco sobre la puerta
          cj(solido, a1, a1 + 0.3, CV - 0.08, CV + 0.08, 2.4, 2.46, cOscuro);
          const v0 = focos.pos.length / 3;
          cj(noche ? focos : solido, a1 + 0.12, a1 + 0.32, CV - 0.12, CV + 0.12, 2.28, 2.4, noche ? cLuz : cVidrio);
          if (noche) { malla.marcarLuz(focos, v0, 1); brillos.push(E(a1 + 0.5, CV, 2.2)); }
          // la bandeja de cables de la caseta a la torre, sobre postes
          const [pu, pv] = pata(0, 2.6), A = [a0 + 0.2, b1 - 0.4], B = [pu, pv];
          const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
          for (let i = 0; i <= Math.max(1, Math.round(L / 2)); i++) {
            const q = i / Math.max(1, Math.round(L / 2)), u = A[0] + (B[0] - A[0]) * q, v = A[1] + (B[1] - A[1]) * q;
            if (i > 0 && i < Math.round(L / 2)) barra(acero, E(u, v, 0), E(u, v, 2.55), 0.04 * M, cAcero);
          }
          for (const s of [-0.15, 0.15]) barra(acero, E(A[0], A[1] + s, 2.6), E(B[0], B[1] + s, 2.6), 0.02 * M, cAcero);
          barra(acero, E(A[0], A[1], 2.62), E(B[0], B[1], 2.62), 0.06 * M, cOscuro);
        }

        // ================= las torres lejos (otras radiobases en el horizonte)
        const lejos = malla.nueva();
        const NL = clamp(p.torres_lejos | 0, 0, 8);
        for (let i = 0; i < NL; i++) {
          const a = TAU * (i + 0.5) / Math.max(1, NL) + (hz(i, 60) - 0.5) * 0.5, R = 190 + 180 * hz(i, 61);
          const lu = R * Math.cos(a), lv = R * Math.sin(a), H = 24 + 10 * hz(i, 62), rr = (h) => 1.3 * (1 - h / H) + 0.45 * (h / H);
          const pt = (k, h) => { const b = TAU * k / 3 + hz(i, 63); return [lu + rr(h) * Math.cos(b), lv + rr(h) * Math.sin(b)]; };
          for (let n = 0; n < 8; n++) {
            const h0 = H * n / 8, h1 = H * (n + 1) / 8;
            for (let k = 0; k < 3; k++) {
              const [a0, b0] = pt(k, h0), [a1, b1] = pt(k, h1), [c1, d1] = pt((k + 1) % 3, h1);
              barra(lejos, E(a0, b0, h0), E(a1, b1, h1), 0.12 * M, cAcero);
              barra(lejos, E(a1, b1, h1), E(c1, d1, h1), 0.07 * M, cAcero);
              barra(lejos, E(a0, b0, h0), E(c1, d1, h1), 0.05 * M, cAcero);
            }
          }
          for (let k = 0; k < 3; k++) { const b = TAU * k / 3 + hz(i, 64), q = [lu + 0.9 * Math.cos(b), lv + 0.9 * Math.sin(b)];
            cj(lejos, q[0] - 0.2, q[0] + 0.2, q[1] - 0.2, q[1] + 0.2, H - 3.2, H - 1.6, cAntena); }
          barra(lejos, E(lu, lv, H), E(lu, lv, H + 2), 0.07 * M, cAcero);
          balizas.push({ P: E(lu, lv, H + 2.1), f: hz(i, 65) });
        }

        // ================= las mallas fijas
        poner(suelo, { desfase: 2, textura: 0.6 }, 2);
        poner(juntas, { desfase: 3 }, 2);
        poner(muros, { lejos: 0.3 }, 3);
        poner(techos, {}, 3);
        poner(solido, { desfase: 1 }, 3);
        poner(veg, {}, 3);
        poner(huecos, { desfase: 2 }, 3);
        poner(acero, {}, 3);
        poner(lejos, { lejos: 0.6 }, 3);
        poner(malla2, { alfa: oscuro ? 0.22 : 0.3 }, 5);
        const matAnt = poner(antenas, {}, 3); if (matAnt) vivos.push(matAnt);
        if (focos.idx.length) { malla.marcarLuz(focos, focos.pos.length / 3, 1); const mf = poner(focos, { desfase: 3, luz: true }, 4); if (mf) mf.uniforms.uBrillo.value = 1.5; }

        // ================= la señal: un abanico por antena (dos hojas: arriba y abajo) y su huella en el suelo
        const RA = clamp(+p.alcance, 20, 200);
        const uT = { value: 0 }, uR = { value: 0 }, uC = { value: 0 }, uB = { value: 1 };
        const fanG = { pos: [], d: [], w: [], idx: [] }, hueG = { pos: [], d: [], w: [], idx: [] };
        const NA = 18, ND = 14;
        for (const an of antenasLoc) {
          for (const [hFin, hIni] of [[0.6, 0], [11, 0.7]]) {
            const q0 = fanG.pos.length / 3;
            for (let j = 0; j <= ND; j++) for (let i = 0; i <= NA; i++) {
              const d = j / ND, w = -1 + 2 * i / NA, ang = an.a + w * MEDIO, R = 0.3 + (RA - 0.3) * d;
              const P = E(an.au + R * Math.cos(ang), an.av + R * Math.sin(ang), H_ANT + (hFin - H_ANT) * d + hIni * d * (1 - d));
              fanG.pos.push(...P); fanG.d.push(d); fanG.w.push(w);
            }
            for (let j = 0; j < ND; j++) for (let i = 0; i < NA; i++) { const a = q0 + j * (NA + 1) + i; fanG.idx.push(a, a + 1, a + NA + 2, a, a + NA + 2, a + NA + 1); }
          }
          const q0 = hueG.pos.length / 3;
          for (let j = 0; j <= ND; j++) for (let i = 0; i <= NA; i++) {
            const d = j / ND, w = -1 + 2 * i / NA, ang = an.a + w * MEDIO, R = 1.5 + (RA - 1.5) * d;
            const uu = TU + R * Math.cos(ang), vv = TV + R * Math.sin(ang);
            const enPlaza = Math.max(Math.abs(uu), Math.abs(vv)) < 13.4;
            hueG.pos.push(...E(uu, vv, enPlaza ? PH + 0.06 : 0.16)); hueG.d.push(d); hueG.w.push(w);
          }
          for (let j = 0; j < ND; j++) for (let i = 0; i < NA; i++) { const a = q0 + j * (NA + 1) + i; hueG.idx.push(a, a + 1, a + NA + 2, a, a + NA + 2, a + NA + 1); }
        }
        const geoSen = (G) => { const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(G.pos), 3));
          g.setAttribute("aD", new THREE.BufferAttribute(new Float32Array(G.d), 1)); g.setAttribute("aW", new THREE.BufferAttribute(new Float32Array(G.w), 1));
          g.setIndex(G.idx); return g; };
        const VS = "attribute float aD, aW; varying float vD, vW; void main(){ vD = aD; vW = aW; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
        const aFan = oscuro ? 0.16 : 0.2;
        const mFan = new THREE.ShaderMaterial({ uniforms: { uT, uR, uB, uA: { value: aFan }, cA: { value: cAcento.clone() } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
          blending: oscuro ? THREE.AdditiveBlending : THREE.NormalBlending, vertexShader: VS,
          fragmentShader: sRGB + "uniform float uT, uR, uA, uB; uniform vec3 cA; varying float vD, vW;" +
            " void main(){ if (vD > uR) discard; float lado = 1.0 - smoothstep(0.55, 1.0, abs(vW)); float fin = smoothstep(uR, uR - 0.06, vD) * (1.0 - smoothstep(0.82, 1.0, vD));" +
            " float pul = pow(0.5 + 0.5 * cos(6.2832 * (vD * 5.0 - uT * 0.8)), 26.0); float a = uA * uB * lado * fin * smoothstep(0.0, 0.08, vD) * (0.2 + 1.6 * pul);" +
            " gl_FragColor = vec4(srgb(cA) * (" + (oscuro ? "a" : "1.0") + "), a); }" });
        const mHue = new THREE.ShaderMaterial({ uniforms: { uC, uB, uT, uA: { value: oscuro ? 0.16 : 0.18 }, cA: { value: cAcento.clone() } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
          polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10, vertexShader: VS,
          fragmentShader: sRGB + "uniform float uC, uA, uB, uT; uniform vec3 cA; varying float vD, vW;" +
            " void main(){ if (vD > uC) discard; float lado = 1.0 - smoothstep(0.7, 1.0, abs(vW)); float borde = smoothstep(uC - 0.025, uC, vD);" +
            " float anillo = pow(0.5 + 0.5 * cos(6.2832 * (vD * 5.0 - uT * 0.8)), 26.0);" +
            " float a = uA * uB * lado * (0.3 + 0.9 * anillo + 1.4 * borde) * (1.0 - 0.4 * vD); gl_FragColor = vec4(srgb(cA), a); }" });
        const meshFan = new THREE.Mesh(geoSen(fanG), mFan); meshFan.frustumCulled = false; meshFan.renderOrder = 8; scene.add(meshFan);
        const meshHue = new THREE.Mesh(geoSen(hueG), mHue); meshHue.frustumCulled = false; meshHue.renderOrder = 4; scene.add(meshHue);

        // ---- los focos y las balizas (puntos de luz; las balizas parpadean, puras de t)
        const uPx = { value: 1 };
        const puntos = (lista, tam, color, parpadea, alfa) => {
          if (!lista.length) return null;
          const g = new THREE.BufferGeometry(), pos = new Float32Array(lista.length * 3), fa = new Float32Array(lista.length);
          lista.forEach((b, i) => { pos.set(b.P || b, i * 3); fa[i] = b.f !== undefined ? b.f : hz(i, 66); });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 1));
          const m = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uTam: { value: tam * M }, cA: { value: color.clone() }, uAl: { value: alfa } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx, uTam, uT; attribute float aF; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uTam * uPx / max(1e-3, -mv.z), 2.5, 40.0); " +
              (parpadea ? "vA = step(fract(uT / 1.6 + aF), 0.45);" : "vA = 0.9 + 0.06 * sin(uT * 3.1 + aF * 40.0);") + " }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uAl; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uAl * vA * exp(-r * r * 4.5); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          const mb = new THREE.Points(g, m); mb.frustumCulled = false; mb.renderOrder = 9; scene.add(mb); return mb;
        };
        if (noche) puntos(brillos, 2.6, cLuz, false, 0.5);
        puntos(balizas, noche ? 3.2 : 1.6, cBaliza, true, noche ? 0.9 : 0.6);

        // ================= la gente: quien mira el celular, quien conversa, quien está sentado y quien camina
        const NP = clamp(p.personas | 0, 6, GENTE.length);
        const gente = GENTE.slice(0, NP).map((g, i) => ({ u: g[0], v: g[1], mira: g[2] * Math.PI / 180, tipo: g[3], tel: g[4], i }));
        let nc = 0; gente.forEach((g) => { if (g.tipo === "camina") { g.c = nc++; } });
        const poseDe = (g) => g.tipo === "tel" ? "atender" : g.tipo === "sentado" ? { nombre: "sentado", banco: false } : g.tipo === "camina" ? "caminar" : g.tipo;
        const flota = ctx.flota("persona", NP, { tamano: K * PG, orden: 6, semilla: (p.semilla * 13 + np * 7) % 991, pieza: p.id, pose: (i) => poseDe(gente[i]),
          color: (i, vars) => vars[Math.floor(hz(i, 70) * vars.length) % vars.length] });
        // el celular en la mano: el cuerpo (con su pantalla negra y la cámara atrás) y la pantalla encendida, aparte
        const B = (l, h, w, x, y, z) => new THREE.BoxGeometry(l, h, w).translate(x, y, z);
        const inclina = (g) => g.rotateZ(-0.95);
        const cuerpoTel = [
          { geo: inclina(B(0.009, 0.16, 0.075, 0, 0, 0)), color: cOscuro.clone().lerp(tonos.muro, 0.15) },
          { geo: inclina(B(0.002, 0.148, 0.066, -0.0052, 0, 0)), color: tonos.asfalto.clone().multiplyScalar(0.35) },
          { geo: inclina(B(0.003, 0.03, 0.02, 0.0055, 0.05, 0.018)), color: cOscuro.clone() },
          { geo: inclina(B(0.004, 0.025, 0.003, 0, 0.03, 0.039)), color: cOscuro.clone().multiplyScalar(0.8) },
        ];
        const pantallaTel = [{ geo: inclina(B(0.0015, 0.142, 0.062, -0.0068, 0, 0)), color: cPantalla.clone(), luz: true }];
        const telefonos = [];
        const nTel = gente.filter((g) => g.tel).length;
        const nApag = Math.round(clamp(+p.apagadas, 0, 1) * nTel);
        // el orden en que se encienden (fijo por la semilla); las últimas `nApag` del orden se quedan apagadas (nunca la del cierre)
        const orden = gente.filter((g) => g.tel).map((g) => ({ g, r: g.i === 0 ? -1 : hz(g.i, 71) })).sort((a, b) => a.r - b.r);
        orden.forEach((o, j) => {
          const g = o.g, sent = g.tipo === "sentado";
          const des = sent ? [0.34, 0.66, 0] : [0.42, 1.02, 0];
          const apag = g.i === 0 ? p.mano_pantalla === "apagada" : j >= orden.length - nApag;
          const cuerpo = flota.adjunto(g.i, cuerpoTel, { desfase: des, sombra: false });
          const luz = flota.adjunto(g.i, pantallaTel, { desfase: des, sombra: false });
          const pr = (orden.length > 1 ? j / (orden.length - 1) : 0);
          telefonos.push({ g, cuerpo, luz, apag, umbral: 0.05 + 0.85 * pr, des });
        });
        // el resplandor de cada pantalla (un punto por celular; su alfa se calcula en cada cuadro)
        const gG = new THREE.BufferGeometry(), posG = new Float32Array(Math.max(1, telefonos.length) * 3), alG = new Float32Array(Math.max(1, telefonos.length));
        gG.setAttribute("position", new THREE.BufferAttribute(posG, 3)); gG.setAttribute("aA", new THREE.BufferAttribute(alG, 1));
        const mG = new THREE.ShaderMaterial({ uniforms: { uPx, uTam: { value: (noche ? 1.6 : 0.9) * M * PG }, cA: { value: cPantalla.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: "uniform float uPx, uTam; attribute float aA; varying float vA; void main(){ vA = aA; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.001 ? clamp(uTam * uPx / max(1e-3, -mv.z), 3.0, 60.0) : 0.0; }",
          fragmentShader: sRGB + "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = vA * exp(-r * r * 5.0); gl_FragColor = vec4(srgb(cA) * a, a); }" });
        const ptG = new THREE.Points(gG, mG); ptG.frustumCulled = false; ptG.renderOrder = 9; scene.add(ptG);

        const st = { id: p.id, p, PH, M, K, W2, D2, E, mats, vivos, uPx, uT, uR, uC, uB, arboles, gente, flota, telefonos, gG, posG, alG, aGlow: noche ? 0.85 : 0.55, s3 };
        const fase = (nombre, def) => (t) => { const f = ctx.fase(p.id, nombre); return f > 0 ? f : clamp(+def, 0, 1); };
        st.senal = fase("senal", p.senal); st.cubrir = fase("cubrir", p.cubrir); st.pantallas = fase("pantallas", p.pantallas);
        st.encendida = (j, t) => { const T = telefonos[j]; return T && !T.apag ? s3((st.pantallas(t) - T.umbral) / 0.08) : 0; };
        MAQ.RADIOBASE.piezas[p.id] = { senal: st.senal, cubrir: st.cubrir, pantallas: st.pantallas, encendida: st.encendida, telefonos: telefonos.length, apagadas: nApag,
          torre: W2(TU, TV), alcance_m: RA * M, sectores: SECTORES.slice() };
        return st;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo && !(m.uniforms.uBrillo.value > 1.45)) m.uniforms.uBrillo.value = 1 + 0.2 * kb;
        for (const m of s.vivos) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.6 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        s.uB.value = 1 + 0.8 * kb;
        // la señal y su huella (las fases mandan)
        const fs = s.senal(t), fc = s.cubrir(t);
        s.uR.value = fs > 0.001 ? 0.02 + 0.98 * s.s3(fs) : 0;
        s.uC.value = fc > 0.001 ? 0.03 + 0.97 * s.s3(fc) : 0;
        // las copas se mecen
        for (const a of s.arboles) {
          const w = 0.018 * Math.sin(2 * Math.PI * t / 5.3 + a.f) + 0.008 * Math.sin(2 * Math.PI * t / 2.1 + a.f * 2);
          a.m.rotation.set(w * a.ax[1], 0, w * a.ax[0]);
        }
        // la gente
        const nCam = s.gente.filter((g) => g.tipo === "camina").length;
        for (const g of s.gente) {
          if (g.tipo === "camina") {
            // da la vuelta a la plaza por la calle (radio 17.5 m), cada uno con su sentido y su arranque: puro de t
            const R = 17.5, vel = 1.15 + 0.15 * ((g.c * 37) % 3) / 2, sen = g.c % 2 ? -1 : 1, per = 4 * 2 * R;
            const sd = ((g.c / Math.max(1, nCam)) * per + sen * vel * t) % per, sq = (sd + per) % per;
            const lado = Math.floor(sq / (2 * R)), q = sq - lado * 2 * R - R;
            const off = g.c % 2 ? 1.6 : -1.6;
            const RR = R + off;
            const L = [[q, -RR, 1, 0], [RR, q, 0, 1], [-q, RR, -1, 0], [-RR, -q, 0, -1]][lado];
            const [x, y] = s.W2(L[0], L[1]), [dx, dy] = s.D2(L[2] * sen, L[3] * sen);
            s.flota.poner(g.i, x, y, dx, dy, 1, 0, vel);
          } else {
            const [x, y] = s.W2(g.u, g.v), [dx, dy] = s.D2(Math.cos(g.mira), Math.sin(g.mira));
            s.flota.poner(g.i, x, y, dx, dy, 1, 0, 0);
          }
        }
        // los celulares: el cuerpo siempre; la pantalla encendida en su turno (y su resplandor)
        s.telefonos.forEach((T, j) => {
          const k = s.encendida(j, t);
          T.cuerpo.poner(1);
          T.luz.poner(k > 0.02 ? 1 : 0);
          const g = T.g, fw = T.des[0] * PG + 0.03;
          const E3 = s.E(g.u + Math.cos(g.mira) * fw, g.v + Math.sin(g.mira) * fw, s.PH + T.des[1] * PG + 0.03);
          s.posG[j * 3] = E3[0]; s.posG[j * 3 + 1] = E3[1]; s.posG[j * 3 + 2] = E3[2];
          s.alG[j] = s.aGlow * k * (1 + 0.5 * (s.uB.value - 1));
        });
        s.gG.attributes.position.needsUpdate = true; s.gG.attributes.aA.needsUpdate = true;
        s.flota.listo();
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
