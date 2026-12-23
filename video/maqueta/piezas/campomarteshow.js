// Pieza «campomarteshow» (ficha: campomarteshow.json; reglas: scripts/maqueta_tipos/campomarteshow.py): un show gratuito
// al aire libre dentro de un campo deportivo abierto (pensada para el Campo de Marte, zona 5). GENÉRICA: el escenario no
// lleva logos ni texto, y ni la forma ni el tamaño ni el rumbo del campo o del escenario son datos. Centrada en `lugar` y
// orientada por `rumbo` (u: hacia donde mira el escenario y queda el público; v: a su izquierda). METROS.
// - EL CAMPO: grama en franjas con el desgaste de la gente, la calzada principal de asfalto, una cancha de fútbol detrás
//   del público, dos de baloncesto y árboles genéricos en las orillas.
// - EL ESCENARIO: tarima, techo de truss sobre cuatro torres, pantalla de fondo sin texto, altavoces colgados y bajos en el
//   suelo, alas de andamio, cabezas de luz en el truss del frente; atrás, remolques y una planta.
// - EL PÚBLICO: valla de contención, cerco de vallas con su entrada, la mesa de sonido con su carpa, cuatro torres de luz.
// - LA ZONA DE DESPEGUE (esquema): cercada, con piso de lona, drones genéricos posados sueltos y la carpa de control.
// LAS FASES (las escribe el evento genérico `fase` con `pieza: <id>`; si ningún evento la escribe, vale su parámetro):
// llenar (el público llega por la entrada y camina a su sitio, de adelante hacia atrás), escenario (pantalla y luces; de
// noche, los haces barren al público y al cielo) y despegar (cada dron sube a su tiempo hasta alto_m).
// Publica MAQ.CAMPOMARTESHOW (sus constantes y piezas[id].estado() → {llenar, escenario, despegar}, piezas[id].drones(t)).
// Seek puro: todo sale de t y de las fases. Sin colores escritos.
(function (MAQ) {
  const TAU = 2 * Math.PI, BASE = 0.04;
  const PISO = { u0: -80, u1: 80, v0: -65, v1: 65 };
  const ESC = { u0: -50, u1: -38, v0: -14, v1: 14, h: 1.8, techo: 13 };
  const PUB = { u0: -32, u1: 28, v0: -29, v1: 29 };
  const CERCO = { u0: -36, u1: 32, v0: -32, v1: 32 };
  const ENTRADA = { u0: 8, u1: 16 };
  const DESP = { u0: -10, u1: 22, v0: 40, v1: 58 };
  const CARPA = [27, 47], FOH = [11, 0];
  const TORRES = [[-8, -24], [-8, 24], [18, -24], [18, 24]];
  const CALZ = { v0: -62, v1: -56 };
  const FUT = { u0: 40, u1: 78, v0: -28, v1: 28 };
  const BASK = [{ u0: 40, u1: 55, v0: 37, v1: 63 }, { u0: 61, u1: 76, v0: 37, v1: 63 }];
  const FASES = ["llenar", "escenario", "despegar"];
  const ADULTOS = ["vecina_urbana", "vecino_urbano", "joven_urbano", "universitaria", "universitario", "anciana", "anciano"];
  const NINOS = ["nino", "nina"];
  const lisa = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  MAQ.CAMPOMARTESHOW = { PISO, ESC, PUB, CERCO, DESP, CARPA, FOH, TORRES, FASES, piezas: {} };

  MAQ.PIEZAS.campomarteshow = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const ico1 = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      const c = new THREE.Color();
      // ---- los tonos (todos del estilo)
      const cPasto = tonos.campo.clone().lerp(tonos.verde, 0.4).multiplyScalar(oscuro ? 1.05 : 0.95);
      const cPasto2 = cPasto.clone().multiplyScalar(0.87);
      const cTierra = lin(COL.tierra_media).lerp(tonos.arena, 0.45).multiplyScalar(0.9);
      const cRaya = tonos.raya.clone().lerp(tonos.arena, 0.1);
      const cAsf = tonos.asfalto.clone(), cAcera = tonos.pavimento.clone().lerp(tonos.muro, 0.3);
      const cCemento = tonos.muro.clone().lerp(tonos.asfalto, 0.25);
      const cMetal = tonos.muro.clone().lerp(lin(COL.costa), 0.35).multiplyScalar(oscuro ? 1.1 : 0.92);
      const cTruss = lin(COL.costa).lerp(tonos.asfalto, 0.25);
      const cNegro = tonos.linea.clone().lerp(tonos.asfalto, 0.35).multiplyScalar(oscuro ? 0.9 : 0.42);
      const cNegro2 = cNegro.clone().lerp(tonos.muro, 0.18);
      const cTarima = tonos.asfalto.clone().lerp(tonos.linea, 0.3).multiplyScalar(oscuro ? 1.0 : 0.6);
      const cRemolque = lin(COL.costa).lerp(tonos.muro, 0.4).multiplyScalar(0.94);
      const cLona = lin(COL.costa).lerp(tonos.arena, 0.3);
      const cCarpa = lin(COL.costa).lerp(tonos.secundario, 0.12);
      const cPad = tonos.arena.clone().lerp(tonos.asfalto, 0.35);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.42);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.15).multiplyScalar(oscuro ? 1.45 : 0.82);
      const cVidrio = tonos.asfalto.clone().multiplyScalar(0.45), cLuz = lin(COL.luces);
      const cAcento = tonos.acento.clone(), cSec = tonos.secundario.clone();
      const MOD = noche ? cLuz : cVidrio;                 // el lente de una lámpara: encendido de noche, vidrio oscuro de día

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
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const D2 = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.suelo(x, y) + (h + BASE) * M, -y]; };
        const Su = D2(1, 0), Sv = D2(0, 1), RU = [Su[0], 0, -Su[1]], RV = [Sv[0], 0, -Sv[1]];
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        // caja alineada a (u, v): de u0 a u1, de v0 a v1, de h0 a h1
        const caja = (acc, u0, u1, v0, v1, h0, h1, col, colTapa, sinTapa) => {
          const P = (u, v, h) => E(u, v, h);
          if (!sinTapa) cara(acc, [P(u0, v0, h1), P(u1, v0, h1), P(u1, v1, h1), P(u0, v1, h1)], colTapa || col, null);
          cara(acc, [P(u1, v0, h0), P(u1, v1, h0), P(u1, v1, h1), P(u1, v0, h1)], col, RU);
          cara(acc, [P(u0, v0, h0), P(u0, v1, h0), P(u0, v1, h1), P(u0, v0, h1)], col, [-RU[0], 0, -RU[2]]);
          cara(acc, [P(u0, v1, h0), P(u1, v1, h0), P(u1, v1, h1), P(u0, v1, h1)], col, RV);
          cara(acc, [P(u0, v0, h0), P(u1, v0, h0), P(u1, v0, h1), P(u0, v0, h1)], col, [-RV[0], 0, -RV[2]]);
        };
        const cajaC = (acc, cu, cv, hu, hv, h0, h1, col, colTapa) => caja(acc, cu - hu, cu + hu, cv - hv, cv + hv, h0, h1, col, colTapa);
        const suelo = malla.nueva(), rayas = malla.nueva(), solido = malla.nueva(), veg = malla.nueva(), red = malla.nueva();
        const luces = malla.nueva(), pant = malla.nueva();
        const enLuz = (fn) => { const q = luces.pos.length / 3; fn(); malla.marcarLuz(luces, q, 1); };

        // ================= el piso: grama en franjas, desgaste donde se para la gente y tierra junto al escenario
        {
          const CS = 2, Nu = Math.round((PISO.u1 - PISO.u0) / CS), Nv = Math.round((PISO.v1 - PISO.v0) / CS), lS = sombra(0, 1, 0), q0 = suelo.pos.length / 3;
          for (let i = 0; i <= Nu; i++) for (let j = 0; j <= Nv; j++) {
            const u = PISO.u0 + i * CS, v = PISO.v0 + j * CS, n1 = hz(i * 977 + j, 3), n2 = hz(Math.floor(i / 3) * 131 + Math.floor(j / 3), 4);
            const enFut = u >= FUT.u0 - 1 && u <= FUT.u1 + 1 && v >= FUT.v0 - 1 && v <= FUT.v1 + 1;
            c.copy(enFut ? (Math.floor((v - FUT.v0) / 7) % 2 === 0 ? cPasto : cPasto2) : (Math.floor((u - PISO.u0) / 9) % 2 === 0 ? cPasto : cPasto2.clone().lerp(cPasto, 0.5)));
            const enCerco = u > CERCO.u0 - 2 && u < CERCO.u1 + 1 && v > CERCO.v0 - 1 && v < CERCO.v1 + 1;
            let des = 0;
            if (enCerco) des = 0.22 + 0.3 * n2 + 0.25 * Math.max(0, 1 - Math.abs(u + 30) / 10);
            if (u < CERCO.u0 - 1 && Math.abs(v) < 26) des = Math.max(des, 0.45 + 0.2 * n2);     // trastienda: tierra y grava
            if (u > ENTRADA.u0 - 3 && u < ENTRADA.u1 + 3 && v < CERCO.v0 + 2 && v > CALZ.v1 - 1) des = Math.max(des, 0.55);   // el paso de la entrada
            if (enFut) des = Math.max(des, 0.6 * Math.max(0, 1 - Math.hypot((u - 59) / 4, (Math.abs(v) - 26) / 4)));
            c.lerp(cTierra, clamp(des, 0, 0.8)).multiplyScalar(0.92 + 0.12 * n1);
            const P = E(u, v, 0); suelo.pos.push(...P); suelo.col.push(c.r * lS, c.g * lS, c.b * lS);
          }
          for (let i = 0; i < Nu; i++) for (let j = 0; j < Nv; j++) {
            const a = q0 + i * (Nv + 1) + j, b = a + 1, d = a + Nv + 1, e = d + 1;
            suelo.idx.push(a, d, b, b, d, e);
          }
        }
        const linea = (pts, w, h, col) => {
          for (let i = 0; i + 1 < pts.length; i++) {
            const [a, b] = pts[i], [c2, d] = pts[i + 1], l = Math.hypot(c2 - a, d - b) || 1, nu = -(d - b) / l * w / 2, nv = (c2 - a) / l * w / 2;
            cara(rayas, [E(a + nu, b + nv, h), E(c2 + nu, d + nv, h), E(c2 - nu, d - nv, h), E(a - nu, b - nv, h)], col || cRaya, null);
          }
        };
        const circ = (cu, cv, rad, a0, a1, n) => { const out = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; out.push([cu + rad * Math.cos(a), cv + rad * Math.sin(a)]); } return out; };
        const rect = (u0, u1, v0, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1], [u0, v0]];

        // ================= la calzada principal: asfalto, bordillos, raya central y acera
        caja(solido, PISO.u0, PISO.u1, CALZ.v0, CALZ.v1, -0.02, 0.06, cAsf.clone().multiplyScalar(0.95), cAsf);
        caja(solido, PISO.u0, PISO.u1, CALZ.v1, CALZ.v1 + 1.8, -0.02, 0.18, cAcera.clone().multiplyScalar(0.9), cAcera);
        caja(solido, PISO.u0, PISO.u1, CALZ.v1 - 0.05, CALZ.v1 + 0.15, -0.02, 0.2, cCemento);
        caja(solido, PISO.u0, PISO.u1, CALZ.v0 - 0.2, CALZ.v0, -0.02, 0.2, cCemento);
        for (let u = PISO.u0 + 1; u < PISO.u1 - 2; u += 6) linea([[u, (CALZ.v0 + CALZ.v1) / 2], [u + 3, (CALZ.v0 + CALZ.v1) / 2]], 0.15, 0.075, tonos.central || cRaya);
        // ================= las canchas: fútbol (grama) y dos de baloncesto (cemento con tableros)
        {
          const { u0, u1, v0, v1 } = FUT, um = (u0 + u1) / 2;
          linea(rect(u0, u1, v0, v1), 0.12, 0.03);
          linea([[u0, 0], [u1, 0]], 0.12, 0.03);
          linea(circ(um, 0, 6, 0, TAU, 40), 0.12, 0.03);
          for (const sg of [-1, 1]) {
            const vb = sg * v1;
            linea([[um - 10, vb], [um - 10, vb - sg * 9], [um + 10, vb - sg * 9], [um + 10, vb]], 0.12, 0.03);
            const hw = 3, hh = 2.1, fr = 1.5;
            for (const uu of [um - hw, um + hw]) { tubo(solido, E(uu, vb, 0), E(uu, vb, hh), 0.06 * M, 12, lin(COL.costa)); tubo(solido, E(uu, vb, hh), E(uu, vb + sg * fr, 0), 0.03 * M, 6, lin(COL.costa)); }
            tubo(solido, E(um - hw, vb, hh), E(um + hw, vb, hh), 0.06 * M, 12, lin(COL.costa));
            cara(red, [E(um - hw, vb, hh), E(um + hw, vb, hh), E(um + hw, vb + sg * fr, 0), E(um - hw, vb + sg * fr, 0)], lin(COL.costa), null, 0.85);
          }
          for (const B of BASK) {
            caja(solido, B.u0, B.u1, B.v0, B.v1, -0.02, 0.1, cCemento.clone().multiplyScalar(0.95), cCemento.clone().lerp(cSec, 0.12));
            const bu = (B.u0 + B.u1) / 2, bv = (B.v0 + B.v1) / 2;
            linea(rect(B.u0 + 0.6, B.u1 - 0.6, B.v0 + 0.6, B.v1 - 0.6), 0.08, 0.13);
            linea([[B.u0 + 0.6, bv], [B.u1 - 0.6, bv]], 0.08, 0.13);
            linea(circ(bu, bv, 1.8, 0, TAU, 28), 0.08, 0.13);
            for (const sg of [-1, 1]) {
              const vb = sg > 0 ? B.v1 - 0.6 : B.v0 + 0.6;
              linea(circ(bu, vb, 6.2, sg > 0 ? Math.PI : 0, sg > 0 ? TAU : Math.PI, 24), 0.08, 0.13);
              const vp = vb + sg * 0.9;
              tubo(solido, E(bu, vp, 0), E(bu, vp, 3.4), 0.08 * M, 12, cMetal.clone().multiplyScalar(0.8));
              tubo(solido, E(bu, vp, 3.3), E(bu, vp - sg * 1.0, 3.3), 0.05 * M, 8, cMetal.clone().multiplyScalar(0.8));
              caja(solido, bu - 0.9, bu + 0.9, vp - sg * 1.0 - 0.03, vp - sg * 1.0 + 0.03, 2.9, 3.95, lin(COL.costa).multiplyScalar(0.92));
              const aro = circ(bu, vp - sg * 1.0 - sg * 0.25, 0.23, 0, TAU, 14);
              for (let i = 0; i + 1 < aro.length; i++) tubo(solido, E(aro[i][0], aro[i][1], 3.05), E(aro[i + 1][0], aro[i + 1][1], 3.05), 0.015 * M, 4, tonos.mal.clone());
            }
          }
        }

        // ================= el escenario
        const trussV = (u, v, h0, h1, a, col) => {
          const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([su, sv]) => [u + su * a / 2, v + sv * a / 2]);
          for (const [cu, cv] of C) tubo(solido, E(cu, cv, h0), E(cu, cv, h1), 0.035 * M, 6, col);
          const n = Math.max(1, Math.round((h1 - h0) / a));
          for (let k = 0; k < n; k++) for (let f = 0; f < 4; f++) {
            const A = C[f], B = C[(f + 1) % 4], ha = h0 + (h1 - h0) * k / n, hb = h0 + (h1 - h0) * (k + 1) / n;
            tubo(solido, E(...(k % 2 ? A : B), ha), E(...(k % 2 ? B : A), hb), 0.018 * M, 4, col);
          }
        };
        const trussH = (ua, va, ub, vb, h, a, col) => {
          const L = Math.hypot(ub - ua, vb - va) || 1, du = (ub - ua) / L, dv = (vb - va) / L, nu = -dv, nv = du;
          const P = (s, o, z) => E(ua + du * s + nu * o, va + dv * s + nv * o, h + z);
          for (const [o, z] of [[-a / 2, 0], [a / 2, 0], [-a / 2, a], [a / 2, a]]) tubo(solido, P(0, o, z), P(L, o, z), 0.035 * M, 6, col);
          const n = Math.max(1, Math.round(L / a));
          for (let k = 0; k < n; k++) {
            const s0 = L * k / n, s1 = L * (k + 1) / n;
            for (const o of [-a / 2, a / 2]) tubo(solido, P(k % 2 ? s0 : s1, o, 0), P(k % 2 ? s1 : s0, o, a), 0.018 * M, 4, col);
            tubo(solido, P(k % 2 ? s0 : s1, -a / 2, a), P(k % 2 ? s1 : s0, a / 2, a), 0.018 * M, 4, col);
          }
        };
        {
          // la tarima con su faldón, el piso, una tarima de batería genérica y las gradas a un costado
          caja(solido, ESC.u0, ESC.u1, ESC.v0, ESC.v1, 0, ESC.h, cNegro, cTarima);
          for (let v = ESC.v0; v < ESC.v1 - 0.1; v += 1.2) cara(rayas, [E(ESC.u0 + 0.3, v, ESC.h + 0.005), E(ESC.u1, v, ESC.h + 0.005), E(ESC.u1, v + 0.04, ESC.h + 0.005), E(ESC.u0 + 0.3, v + 0.04, ESC.h + 0.005)], cTarima.clone().multiplyScalar(0.8), null);
          caja(solido, ESC.u1 - 0.1, ESC.u1 + 0.06, ESC.v0, ESC.v1, ESC.h - 0.2, ESC.h + 0.04, cNegro2);
          caja(solido, -48, -44.5, -3.5, 3.5, ESC.h, ESC.h + 0.6, cNegro2, cTarima.clone().multiplyScalar(1.1));
          for (let s = 0; s < 6; s++) caja(solido, ESC.u0 + 3, ESC.u0 + 5.5, ESC.v0 - 1.4 - (5 - s) * 0.45, ESC.v0 - 1.4 - (5 - s) * 0.45 + 0.45, 0, (s + 1) * ESC.h / 6, cMetal.clone().multiplyScalar(0.85));
          caja(solido, ESC.u0 + 3, ESC.u0 + 5.5, ESC.v0 - 1.4, ESC.v0, 0, ESC.h, cMetal.clone().multiplyScalar(0.8));
          // monitores de piso en el borde
          for (const v of [-9, -4, 4, 9]) caja(solido, ESC.u1 - 1.2, ESC.u1 - 0.5, v - 0.4, v + 0.4, ESC.h, ESC.h + 0.4, cNegro2);
          // las cuatro torres del techo y el techo de truss
          const CU = [ESC.u0 - 0.6, ESC.u1 + 0.6], CV = [ESC.v0 - 1.6, ESC.v1 + 1.6];
          for (const u of CU) for (const v of CV) { trussV(u, v, 0, ESC.techo, 0.5, cTruss); cajaC(solido, u, v, 0.6, 0.6, 0, 0.25, cMetal); }
          trussH(CU[1], CV[0], CU[1], CV[1], ESC.techo - 0.7, 0.5, cTruss);
          trussH(CU[0], CV[0], CU[0], CV[1], ESC.techo - 0.7, 0.5, cTruss);
          for (const v of CV) trussH(CU[0], v, CU[1], v, ESC.techo - 0.7, 0.5, cTruss);
          trussH(CU[1] - 0.2, -6, CU[0] + 0.2, -6, ESC.techo - 2.2, 0.4, cTruss);
          trussH(CU[1] - 0.2, 6, CU[0] + 0.2, 6, ESC.techo - 2.2, 0.4, cTruss);
          // la lona del techo: dos aguas bajas, con su faldón al frente
          const hT = ESC.techo, uA = CU[0] - 1, uB = CU[1] + 1.2, vA = CV[0] - 0.8, vB = CV[1] + 0.8, um = (uA + uB) / 2;
          cara(solido, [E(uA, vA, hT - 0.1), E(um, vA, hT + 1.4), E(um, vB, hT + 1.4), E(uA, vB, hT - 0.1)], cNegro2.clone().lerp(cLona, 0.25), [-RU[0], 1, -RU[2]]);
          cara(solido, [E(uB, vA, hT - 0.1), E(um, vA, hT + 1.4), E(um, vB, hT + 1.4), E(uB, vB, hT - 0.1)], cNegro2.clone().lerp(cLona, 0.32), [RU[0], 1, RU[2]]);
          for (const v of [vA, vB]) cara(solido, [E(uA, v, hT - 0.1), E(uB, v, hT - 0.1), E(um, v, hT + 1.4), E(um, v, hT + 1.4)], cNegro2, v > 0 ? RV : [-RV[0], 0, -RV[2]]);
          caja(solido, uB - 0.15, uB, vA, vB, hT - 1.1, hT - 0.1, cNegro2.clone().multiplyScalar(0.9));
          // el fondo negro y la pantalla de fondo (sin texto): paneles en rejilla; de noche, encendida
          caja(solido, ESC.u0 - 0.4, ESC.u0 - 0.1, CV[0] + 0.4, CV[1] - 0.4, ESC.h, ESC.techo - 1, cNegro);
          const NPu = 12, NPh = 6, pv0 = -11, pv1 = 11, ph0 = 3.0, ph1 = 10.4, uP = ESC.u0 - 0.05;
          const q0 = pant.pos.length / 3;
          for (let i = 0; i < NPu; i++) for (let j = 0; j < NPh; j++) {
            const va = pv0 + (pv1 - pv0) * i / NPu + 0.03, vb = pv0 + (pv1 - pv0) * (i + 1) / NPu - 0.03, ha = ph0 + (ph1 - ph0) * j / NPh + 0.03, hb = ph0 + (ph1 - ph0) * (j + 1) / NPh - 0.03;
            const x = (i + 0.5) / NPu, y = (j + 0.5) / NPh, onda = 0.5 + 0.5 * Math.sin(5 * x + 3 * y + hz(i * 7 + j, 5));
            c.copy(cSec).lerp(cAcento, clamp(onda * 0.8 + 0.2 * y, 0, 1)).lerp(cLuz, 0.35 * Math.max(0, 1 - Math.hypot(x - 0.5, y - 0.55) * 2.2));
            if (!noche) c.multiplyScalar(0.55).lerp(cVidrio, 0.35);
            cara(pant, [E(uP, va, ha), E(uP, vb, ha), E(uP, vb, hb), E(uP, va, hb)], c, RU, 1);
          }
          malla.marcarLuz(pant, q0, 1);
          // los altavoces colgados (dos líneas que se curvan hacia el público) y sus cadenas
          for (const sg of [-1, 1]) {
            const v = sg * (ESC.v1 + 3.6);
            tubo(solido, E(ESC.u1 + 0.5, v, ESC.techo - 0.7), E(ESC.u1 + 0.5, v, 12.3), 0.02 * M, 4, cMetal);
            caja(solido, ESC.u1 - 0.1, ESC.u1 + 1.1, v - 0.75, v + 0.75, 12.0, 12.3, cMetal.clone().multiplyScalar(0.7));
            for (let k = 0; k < 11; k++) {
              const h1 = 12 - k * 0.5, h0 = h1 - 0.46, du = 0.02 * k * k * 0.5;
              caja(solido, ESC.u1 - 0.1 + du, ESC.u1 + 1.0 + du, v - 0.7, v + 0.7, h0, h1, cNegro, cNegro2);
              cara(rayas, [E(ESC.u1 + 1.01 + du, v - 0.6, h0 + 0.06), E(ESC.u1 + 1.01 + du, v + 0.6, h0 + 0.06), E(ESC.u1 + 1.01 + du, v + 0.6, h1 - 0.06), E(ESC.u1 + 1.01 + du, v - 0.6, h1 - 0.06)], cNegro2.clone().lerp(cMetal, 0.25), RU, 0.9);
            }
            // los bajos apilados en el suelo, al pie de la tarima
            for (let k = 0; k < 3; k++) for (let z = 0; z < 2; z++) {
              const va = sg * (8 + k * 1.3), vb = va + sg * 1.2;
              caja(solido, ESC.u1 + 0.3, ESC.u1 + 1.4, Math.min(va, vb), Math.max(va, vb), z * 0.75, z * 0.75 + 0.72, cNegro, cNegro2);
            }
            // las alas de andamio con su lona
            const w0 = sg * (ESC.v1 + 2.4), w1 = sg * (ESC.v1 + 6.2);
            for (const u of [ESC.u0, ESC.u0 + 4, ESC.u0 + 8]) for (const vv of [w0, w1]) tubo(solido, E(u, vv, 0), E(u, vv, 10.5), 0.03 * M, 6, cMetal);
            for (let h = 1.5; h <= 10.5; h += 1.5) for (const vv of [w0, w1]) tubo(solido, E(ESC.u0, vv, h), E(ESC.u0 + 8, vv, h), 0.025 * M, 4, cMetal);
            cara(solido, [E(ESC.u0, w1, 0.2), E(ESC.u0 + 8.2, w1, 0.2), E(ESC.u0 + 8.2, w1, 10.5), E(ESC.u0, w1, 10.5)], cNegro2, sg > 0 ? RV : [-RV[0], 0, -RV[2]]);
            cara(solido, [E(ESC.u0 + 8.2, w0, 0.2), E(ESC.u0 + 8.2, w1, 0.2), E(ESC.u0 + 8.2, w1, 10.5), E(ESC.u0 + 8.2, w0, 10.5)], cNegro2.clone().multiplyScalar(0.9), RU);
          }
          // las cabezas de luz del truss del frente: cuerpo, horquilla y lente
          for (let i = 0; i < 8; i++) {
            const v = -12 + 24 * i / 7, u = CU[1] + 0.05, h = ESC.techo - 1.05;
            caja(solido, u - 0.2, u + 0.2, v - 0.2, v + 0.2, h - 0.15, h + 0.0, cNegro2);
            caja(solido, u - 0.25, u + 0.25, v - 0.18, v + 0.18, h - 0.65, h - 0.2, cNegro);
            enLuz(() => cara(luces, [E(u + 0.26, v - 0.13, h - 0.6), E(u + 0.26, v + 0.13, h - 0.6), E(u + 0.26, v + 0.13, h - 0.25), E(u + 0.26, v - 0.13, h - 0.25)], MOD, RU, 1));
          }
          // las barras de luz de abajo del techo (focos)
          for (const v of [-6, 6]) for (let k = 0; k < 6; k++) {
            const u = CU[0] + 2 + k * 2.2, h = ESC.techo - 2.6;
            caja(solido, u - 0.18, u + 0.18, v - 0.18, v + 0.18, h - 0.4, h, cNegro);
            enLuz(() => cara(luces, [E(u - 0.13, v - 0.13, h - 0.41), E(u + 0.13, v - 0.13, h - 0.41), E(u + 0.13, v + 0.13, h - 0.41), E(u - 0.13, v + 0.13, h - 0.41)], MOD, [0, -1, 0], 1));
          }
        }
        // ================= la trastienda: dos remolques, una planta eléctrica y una carpa
        {
          for (const [cv, k] of [[-18, 0], [5, 1]]) {
            const u0 = -74, u1 = -62, v0 = cv, v1 = cv + 2.6;
            caja(solido, u0, u1, v0, v1, 0.9, 3.9, cRemolque.clone().multiplyScalar(0.94 + 0.08 * k), cRemolque.clone().multiplyScalar(1.02));
            caja(solido, u0 + 0.2, u1 - 0.2, v0 + 0.1, v1 - 0.1, 3.9, 4.05, cMetal);
            for (const u of [u0 + 1.5, u0 + 2.7]) for (const v of [v0 + 0.1, v1 - 0.1]) {
              const ruedas = circ(u, 0, 0.45, 0, TAU, 12);
              for (let i = 0; i + 1 < ruedas.length; i++) cara(solido, [E(ruedas[i][0], v, 0.45 + ruedas[i][1]), E(ruedas[i + 1][0], v, 0.45 + ruedas[i + 1][1]), E(u, v, 0.45), E(u, v, 0.45)], cNegro, v > cv + 1.3 ? RV : [-RV[0], 0, -RV[2]]);
            }
            for (let w = 0; w < 4; w++) { const uw = u0 + 2 + w * 2.6; cara(luces, [E(uw, v1 + 0.01, 2.2), E(uw + 1.2, v1 + 0.01, 2.2), E(uw + 1.2, v1 + 0.01, 3.0), E(uw, v1 + 0.01, 3.0)], noche && hz(w + k * 5, 15) < 0.6 ? cLuz : cVidrio, RV, 1); if (noche) malla.marcarLuz(luces, luces.pos.length / 3 - 4, 1); }
            for (let s = 0; s < 3; s++) caja(solido, u1 - 2.4, u1 - 1.4, v1 + (3 - s) * 0.3, v1 + (4 - s) * 0.3, 0, (s + 1) * 0.3, cMetal.clone().multiplyScalar(0.8));
          }
          caja(solido, -64, -60, 18, 20.2, 0, 2.2, cSec.clone().lerp(cRemolque, 0.55), cMetal);
          for (let k = 0; k < 6; k++) cara(rayas, [E(-63.6 + k * 0.6, 20.21, 0.6), E(-63.3 + k * 0.6, 20.21, 0.6), E(-63.3 + k * 0.6, 20.21, 1.8), E(-63.6 + k * 0.6, 20.21, 1.8)], cNegro2, RV, 0.9);
          tubo(solido, E(-60.6, 19.1, 2.2), E(-60.6, 19.1, 3.2), 0.07 * M, 8, cNegro2);
          // cables hacia el escenario (una canaleta en el suelo)
          linea([[-60, 19], [-55, 16], [-51, 12]], 0.35, 0.05, cNegro2);
        }
        // ================= la valla de contención frente al escenario y el cerco de vallas
        {
          const uB = CERCO.u0 + 2;
          caja(solido, uB - 0.05, uB + 0.05, ESC.v0 - 2, ESC.v1 + 2, 0, 1.2, cMetal, cMetal.clone().multiplyScalar(1.1));
          caja(solido, uB - 0.05, uB + 0.75, ESC.v0 - 2, ESC.v1 + 2, 0, 0.05, cMetal.clone().multiplyScalar(0.8));
          for (let v = ESC.v0 - 2; v <= ESC.v1 + 2.01; v += 1) tubo(solido, E(uB - 0.06, v, 1.2), E(uB - 0.7, v, 0.04), 0.03 * M, 4, cMetal.clone().multiplyScalar(0.85));
          // las vallas (paneles de 3.5 m con su malla y sus pies de concreto)
          const valla = (ua, va, ub, vb) => {
            const L = Math.hypot(ub - ua, vb - va), n = Math.max(1, Math.ceil(L / 3.5));
            for (let k = 0; k < n; k++) {
              const a0 = k / n, a1 = (k + 1) / n, pa = [ua + (ub - ua) * a0, va + (vb - va) * a0], pb = [ua + (ub - ua) * a1, va + (vb - va) * a1];
              for (const h of [0.15, 2.0]) tubo(solido, E(pa[0], pa[1], h), E(pb[0], pb[1], h), 0.025 * M, 4, cMetal);
              for (const q of [pa, pb]) tubo(solido, E(q[0], q[1], 0.12), E(q[0], q[1], 2.02), 0.025 * M, 4, cMetal);
              cara(red, [E(pa[0], pa[1], 0.15), E(pb[0], pb[1], 0.15), E(pb[0], pb[1], 2.0), E(pa[0], pa[1], 2.0)], cMetal, null, 0.95);
              cajaC(solido, pa[0], pa[1], 0.32, 0.32, 0, 0.14, cCemento.clone().multiplyScalar(0.9));
            }
            cajaC(solido, ub, vb, 0.32, 0.32, 0, 0.14, cCemento.clone().multiplyScalar(0.9));
          };
          valla(CERCO.u0, CERCO.v0, ENTRADA.u0, CERCO.v0);
          valla(ENTRADA.u1, CERCO.v0, CERCO.u1, CERCO.v0);
          valla(CERCO.u0, CERCO.v1, CERCO.u1, CERCO.v1);
          valla(CERCO.u1, CERCO.v0, CERCO.u1, CERCO.v1);
          valla(CERCO.u0, CERCO.v0, ESC.u1 + 2, ESC.v0 - 7);
          valla(CERCO.u0, CERCO.v1, ESC.u1 + 2, ESC.v1 + 7);
          // la zona de despegue: lona en el piso, cerco con un paso hacia la carpa
          caja(solido, DESP.u0 + 0.6, DESP.u1 - 0.6, DESP.v0 + 0.6, DESP.v1 - 0.6, -0.02, 0.03, cPad, cPad);
          for (let u = DESP.u0 + 4; u < DESP.u1 - 2; u += 4) linea([[u, DESP.v0 + 0.8], [u, DESP.v1 - 0.8]], 0.05, 0.035, cPad.clone().multiplyScalar(0.85));
          valla(DESP.u0, DESP.v0, DESP.u1, DESP.v0);
          valla(DESP.u0, DESP.v1, DESP.u1, DESP.v1);
          valla(DESP.u0, DESP.v0, DESP.u0, DESP.v1);
          valla(DESP.u1, DESP.v0, DESP.u1, 45);
          valla(DESP.u1, 51, DESP.u1, DESP.v1);
        }
        // ================= carpas: la mesa de sonido en medio del público y la carpa de control junto a la zona de despegue
        const carpa = (cu, cv, hw, h, col, tablado) => {
          if (tablado) caja(solido, cu - hw - 0.4, cu + hw + 0.4, cv - hw - 0.4, cv + hw + 0.4, 0, tablado, cMetal.clone().multiplyScalar(0.75), cTarima.clone().lerp(cMetal, 0.3));
          const h0 = tablado || 0;
          for (const su of [-1, 1]) for (const sv of [-1, 1]) tubo(solido, E(cu + su * hw, cv + sv * hw, h0), E(cu + su * hw, cv + sv * hw, h0 + h), 0.04 * M, 8, cMetal);
          const T = E(cu, cv, h0 + h + 1.1), C4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => E(cu + a * (hw + 0.15), cv + b * (hw + 0.15), h0 + h));
          const refs = [[-RV[0], 0, -RV[2]], RU, RV, [-RU[0], 0, -RU[2]]];
          for (let f = 0; f < 4; f++) { const rf = refs[f]; cara(solido, [C4[f], C4[(f + 1) % 4], T, T], col.clone().multiplyScalar(0.96 + 0.06 * (f % 2)), [rf[0], 1, rf[2]]); }
          for (let f = 0; f < 4; f++) { const A = C4[f], B = C4[(f + 1) % 4], rf = refs[f]; cara(solido, [A, B, [B[0], B[1] - 0.3 * M, B[2]], [A[0], A[1] - 0.3 * M, A[2]]], col.clone().multiplyScalar(0.88), rf); }
        };
        carpa(FOH[0], FOH[1], 3, 2.4, cCarpa, 0.4);
        caja(solido, FOH[0] - 0.8, FOH[0] + 0.2, -2.2, 2.2, 0.4, 1.3, cNegro, cNegro2);
        caja(solido, FOH[0] - 0.85, FOH[0] + 0.25, -2.2, 2.2, 1.3, 1.36, cNegro2);
        enLuz(() => { for (const v of [-1.2, 0, 1.2]) cara(luces, [E(FOH[0] - 0.5, v - 0.4, 1.4), E(FOH[0] - 0.5, v + 0.4, 1.4), E(FOH[0] - 0.62, v + 0.4, 1.85), E(FOH[0] - 0.62, v - 0.4, 1.85)], noche ? cSec.clone().lerp(cLuz, 0.4) : cVidrio, RU, 1); });
        vallita(FOH[0] - 4.2, -4.2, FOH[0] + 4.2, -4.2); vallita(FOH[0] - 4.2, 4.2, FOH[0] + 4.2, 4.2); vallita(FOH[0] - 4.2, -4.2, FOH[0] - 4.2, 4.2);
        function vallita(ua, va, ub, vb) {
          const L = Math.hypot(ub - ua, vb - va), n = Math.max(1, Math.ceil(L / 2));
          for (let k = 0; k <= n; k++) { const a = k / n; tubo(solido, E(ua + (ub - ua) * a, va + (vb - va) * a, 0), E(ua + (ub - ua) * a, va + (vb - va) * a, 1.1), 0.025 * M, 4, cMetal); }
          for (const h of [0.3, 1.1]) tubo(solido, E(ua, va, h), E(ub, vb, h), 0.022 * M, 4, cMetal);
        }
        carpa(CARPA[0], CARPA[1], 2.6, 2.3, cCarpa.clone().lerp(cLona, 0.5), 0);
        caja(solido, CARPA[0] - 1.6, CARPA[0] - 0.8, CARPA[1] - 1.5, CARPA[1] + 1.5, 0.72, 0.78, cRemolque);
        for (const v of [-1.3, 1.3]) for (const u of [-1.55, -0.85]) tubo(solido, E(CARPA[0] + u, CARPA[1] + v, 0), E(CARPA[0] + u, CARPA[1] + v, 0.72), 0.025 * M, 4, cMetal);
        caja(solido, CARPA[0] - 1.45, CARPA[0] - 1.05, CARPA[1] - 0.3, CARPA[1] + 0.3, 0.78, 0.8, cNegro2);
        enLuz(() => cara(luces, [E(CARPA[0] - 1.45, CARPA[1] - 0.28, 0.8), E(CARPA[0] - 1.45, CARPA[1] + 0.28, 0.8), E(CARPA[0] - 1.55, CARPA[1] + 0.28, 1.15), E(CARPA[0] - 1.55, CARPA[1] - 0.28, 1.15)], noche ? cSec.clone().lerp(cLuz, 0.5) : cVidrio, [-RU[0], 0, -RU[2]], 1));
        caja(solido, CARPA[0] - 1.0, CARPA[0] - 0.4, CARPA[1] + 2.0, CARPA[1] + 2.4, 0, 0.5, cNegro2, cMetal);   // estuches
        caja(solido, CARPA[0] + 0.3, CARPA[0] + 1.1, CARPA[1] + 1.8, CARPA[1] + 2.5, 0, 0.45, cNegro2, cMetal);
        // ================= las torres de luz: truss con lastre y su corona de lámparas
        for (const [tu, tv] of TORRES) {
          cajaC(solido, tu, tv, 1.1, 1.1, 0, 0.35, cCemento, cCemento.clone().multiplyScalar(1.05));
          trussV(tu, tv, 0.35, 11, 0.42, cTruss);
          caja(solido, tu - 0.9, tu + 0.9, tv - 0.9, tv + 0.9, 11, 11.15, cMetal);
          for (let k = 0; k < 4; k++) {
            const vv = tv - 0.6 + 0.4 * k, uu = tu - 0.95;
            caja(solido, uu - 0.25, uu + 0.25, vv - 0.17, vv + 0.17, 11.2, 11.7, cNegro);
            enLuz(() => cara(luces, [E(uu - 0.26, vv - 0.13, 11.25), E(uu - 0.26, vv + 0.13, 11.25), E(uu - 0.26, vv + 0.13, 11.65), E(uu - 0.26, vv - 0.13, 11.65)], MOD, [-RU[0], 0, -RU[2]], 1));
          }
          tubo(solido, E(tu, tv, 0.35), E(tu + 3.5, tv + (tv > 0 ? 2 : -2), 0.02), 0.012 * M, 3, cNegro2);
        }
        // ================= árboles genéricos en las orillas del campo (ni cuántos ni dónde son dato)
        {
          const arbol = (u, v, k) => {
            const h = 3.5 + 3.5 * hz(k, 20), cr = 2.2 + 1.8 * hz(k, 21);
            tubo(solido, E(u, v, 0), E(u, v, h * 0.72), (0.17 + 0.1 * hz(k, 22)) * M, 8, cTronco);
            for (let j = 0; j < 3; j++) gema(veg, E(u + (hz(k, 23 + j) - 0.5) * cr * 0.8, v + (hz(k, 26 + j) - 0.5) * cr * 0.8, h + j * 0.6), cr * (0.8 + 0.3 * hz(k, 29 + j)) * M, cr * 0.72 * M, cr * (0.8 + 0.3 * hz(k, 32 + j)) * M, hz(k, 35 + j) * 3, cCopa.clone().multiplyScalar(0.88 + 0.22 * hz(k, 38 + j)));
          };
          let k = 0;
          for (let u = PISO.u0 + 4; u < PISO.u1 - 2; u += 9) { if (hz(k, 41) < 0.8 && !(u > ENTRADA.u0 - 4 && u < ENTRADA.u1 + 4)) arbol(u + (hz(k, 42) - 0.5) * 3, -49 - 3 * hz(k, 43), 100 + k); k++; }
          for (let v = -44; v < 60; v += 10) { if (hz(k, 41) < 0.85) arbol(-77 + 2 * hz(k, 42), v + (hz(k, 43) - 0.5) * 4, 100 + k); k++; }
          for (let u = -70; u < 38; u += 11) { if (u > DESP.u0 - 4 && u < DESP.u1 + 8) { k++; continue; } if (hz(k, 41) < 0.8) arbol(u + (hz(k, 42) - 0.5) * 4, 60 + 3 * hz(k, 43), 100 + k); k++; }
          for (const [u, v] of [[36, -40], [36, 40], [79, -45], [79, 30], [-28, 46], [-40, 40]]) arbol(u, v, 300 + Math.round(u * 3 + v));
        }

        poner(suelo, { desfase: 1, textura: 0.55 }, 1);
        poner(rayas, { desfase: 3 }, 2);
        poner(solido, {}, 3);
        poner(veg, {}, 3);
        poner(red, { alfa: 0.32 }, 6);
        malla.marcarLuz(luces, luces.pos.length / 3, 0);
        const matLuz = poner(luces, { luz: true, desfase: 2 }, 4);
        const matPant = poner(pant, { luz: true, desfase: 2 }, 4);

        // ================= los haces de luz (solo de noche): conos aditivos que barren al público y al cielo
        const haces = [];
        if (noche) {
          const cono = (col) => {
            const acc = malla.nueva(), L = 75, n = 16, NS = 6;
            for (let s = 0; s < NS; s++) {
              const a = s / NS, b = (s + 1) / NS, ra = 0.12 + 3.2 * a, rb = 0.12 + 3.2 * b, ka = Math.pow(1 - a, 2.2), kb = Math.pow(1 - b, 2.2);
              for (let i = 0; i < n; i++) {
                const t0 = TAU * i / n, t1 = TAU * (i + 1) / n, q = acc.pos.length / 3;
                for (const [x, rr, tt, kk] of [[a * L, ra, t0, ka], [a * L, ra, t1, ka], [b * L, rb, t1, kb], [b * L, rb, t0, kb]]) {
                  acc.pos.push(x * M, rr * Math.cos(tt) * M, rr * Math.sin(tt) * M); acc.col.push(col.r * kk, col.g * kk, col.b * kk);
                }
                acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
              }
            }
            malla.marcarLuz(acc, 0, 1);
            return acc;
          };
          const accs = [cono(cLuz.clone()), cono(cAcento.clone().lerp(cLuz, 0.25)), cono(cSec.clone().lerp(cLuz, 0.3))];
          const geos = accs.map((a) => malla.geometria(a));
          const matH = malla.material({ aditivo: true, alfa: 0.999, luz: true }); mats.push(matH);
          const nuevo = (u, v, h, base, k) => {
            const g = new THREE.Group(), gy = new THREE.Group(), gp = new THREE.Group(); g.add(gy); gy.add(gp);
            const P = E(u, v, h); g.position.set(P[0], P[1], P[2]); g.rotation.y = r;
            const m = new THREE.Mesh(geos[k % 3], matH); m.frustumCulled = false; m.renderOrder = 8; gp.add(m); scene.add(g);
            haces.push(Object.assign({ g, gy, gp, m }, base));
          };
          for (let i = 0; i < 8; i++) {
            const arriba = i % 2 === 1;
            nuevo(ESC.u1 + 0.9, -12 + 24 * i / 7, ESC.techo - 1.4,
              { yaw0: (i - 3.5) * -0.05, ay: arriba ? 0.45 : 0.6, w: 0.42 + 0.22 * hz(i, 50), f: hz(i, 51) * TAU, p0: arriba ? 0.95 : -0.24, ap: arriba ? 0.25 : 0.08, d: i / 8 }, arriba ? 0 : (i % 4 === 0 ? 1 : 2));
          }
          TORRES.forEach(([tu, tv], i) => nuevo(tu - 1, tv, 11.5, { yaw0: Math.PI + (tv > 0 ? 0.35 : -0.35), ay: 0.3, w: 0.33 + 0.1 * hz(i, 52), f: hz(i, 53) * TAU, p0: 0.55, ap: 0.25, d: 0.5 + i / 8 }, 0));
        }

        // ================= los drones: posados sueltos en la lona (sin filas), cada uno sube a su tiempo
        const ND = clamp(p.drones | 0, 0, 48), drones = [];
        let matD = null;
        if (ND) {
          const acc = malla.nueva(), L3 = (x, y, z) => [x * M, y * M, z * M];
          const cajaL = (x0, x1, y0, y1, z0, z1, col) => {
            const P = (x, y, z) => L3(x, y, z);
            cara(acc, [P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)], col, null);
            cara(acc, [P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1)], col, [0, -1, 0]);
            cara(acc, [P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1)], col, [1, 0, 0]);
            cara(acc, [P(x0, y0, z0), P(x0, y1, z0), P(x0, y1, z1), P(x0, y0, z1)], col, [-1, 0, 0]);
            cara(acc, [P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)], col, [0, 0, 1]);
            cara(acc, [P(x0, y0, z0), P(x1, y0, z0), P(x1, y1, z0), P(x0, y1, z0)], col, [0, 0, -1]);
          };
          cajaL(-0.16, 0.16, 0.1, 0.24, -0.16, 0.16, cNegro2);
          for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
            tubo(acc, L3(0.1 * sx, 0.18, 0.1 * sz), L3(0.38 * sx, 0.2, 0.38 * sz), 0.02 * M, 4, cNegro);
            tubo(acc, L3(0.38 * sx, 0.0, 0.38 * sz), L3(0.38 * sx, 0.25, 0.38 * sz), 0.025 * M, 6, cNegro);
            const rot = circ(0, 0, 0.17, 0, TAU, 12);
            for (let i = 0; i + 1 < rot.length; i++) cara(acc, [L3(0.38 * sx + rot[i][0], 0.26, 0.38 * sz + rot[i][1]), L3(0.38 * sx + rot[i + 1][0], 0.26, 0.38 * sz + rot[i + 1][1]), L3(0.38 * sx, 0.26, 0.38 * sz), L3(0.38 * sx, 0.26, 0.38 * sz)], cMetal.clone().multiplyScalar(0.7), null, 0.8);
          }
          const qL = acc.pos.length / 3;
          cajaL(-0.09, 0.09, -0.02, 0.1, -0.09, 0.09, noche ? cLuz : cMetal);
          malla.marcarLuz(acc, qL, 1);
          matD = malla.material({ luz: true }); mats.push(matD);
          const geo = malla.geometria(acc);
          for (let k = 0, j = 0; j < ND && k < 2000; k++) {
            const u = DESP.u0 + 2 + (DESP.u1 - DESP.u0 - 4) * hz(k, 60), v = DESP.v0 + 2 + (DESP.v1 - DESP.v0 - 4) * hz(k, 61);
            if (drones.some((d) => Math.hypot(d.u - u, d.v - v) < 1.8)) continue;
            const m = new THREE.Mesh(geo, matD); m.frustumCulled = false; m.renderOrder = 5; scene.add(m);
            drones.push({ u, v, m, s0: 0.65 * hz(k, 62), giro: hz(k, 63) * TAU, f: hz(k, 64) * TAU }); j++;
          }
        }

        // ================= la gente
        const usaP = p.personajes !== false && !!MAQ.GENTE;
        const fl = (reparto, n, op) => (!n ? null : usaP ? MAQ.GENTE.flota(ctx, reparto, n, op) : ctx.flota("persona", n, op));
        const st = { lle: 1, esc: 1, des: 0, mov: [] };
        // el público: puntos en el área (más apretado cerca del escenario), sin chocar con la mesa de sonido ni las torres
        const NG = clamp(p.gente | 0, 0, 600), pub = [], celda = {};
        for (let k = 0; pub.length < NG && k < NG * 30; k++) {
          const u = PUB.u0 + (PUB.u1 - PUB.u0) * Math.pow(hz(k, 70), 1.45), lim = Math.min(PUB.v1, 17 + (u - PUB.u0) * 0.55), v = (2 * hz(k, 71) - 1) * lim;
          if (u > FOH[0] - 4.8 && u < FOH[0] + 4.8 && Math.abs(v) < 4.8) continue;
          if (TORRES.some(([a, b]) => Math.hypot(u - a, v - b) < 2)) continue;
          const cu = Math.floor(u / 1.1), cv = Math.floor(v / 1.1);
          let choca = false;
          for (let a = -1; a <= 1 && !choca; a++) for (let b = -1; b <= 1 && !choca; b++) for (const q of celda[(cu + a) + "," + (cv + b)] || []) if (Math.hypot(q.u - u, q.v - v) < 0.85) { choca = true; break; }
          if (choca) continue;
          const d = { u, v, ord: (u - PUB.u0) + 6 * hz(k, 72) };
          (celda[cu + "," + cv] = celda[cu + "," + cv] || []).push(d); pub.push(d);
        }
        pub.sort((a, b) => a.ord - b.ord);
        const NPu = pub.length, NFRENTE = Math.min(NPu, 150);
        pub.forEach((d, j) => {
          d.a = 0.9 * j / Math.max(1, NPu);                                       // cuándo llega (en avance de `llenar`)
          d.e0 = [ENTRADA.u0 + (ENTRADA.u1 - ENTRADA.u0) * hz(j, 73), CALZ.v1 + 1 + 1.5 * hz(j, 74)];   // de la acera
          d.e1 = [ENTRADA.u0 + 1 + (ENTRADA.u1 - ENTRADA.u0 - 2) * hz(j, 75), CERCO.v0 + 1];             // a la entrada
          const du = -44 - d.u, dv = (0 - d.v) * 0.7, l = Math.hypot(du, dv) || 1, ga = (hz(j, 76) - 0.5) * 0.8, ca = Math.cos(ga), sa = Math.sin(ga);
          d.mu = (du * ca - dv * sa) / l; d.mv = (du * sa + dv * ca) / l;
          d.pose = ["de_pie", "de_pie", "hablar", "de_pie", "hablar"][Math.floor(hz(j, 77) * 5)];
          d.salta = hz(j, 78) < 0.3;
        });
        const repPub = (j) => (j < NFRENTE ? (hz(j, 79) < 0.2 ? NINOS[j % 2] : ADULTOS[Math.floor(hz(j, 80) * ADULTOS.length) % ADULTOS.length]) : "persona");
        const flPub = fl(repPub, NPu, { tamano: 1.05, orden: 6, semilla: (p.semilla * 13 + np * 7) % 991, pieza: p.id,
          pose: (j) => { const d = pub[j]; if (!d) return "de_pie"; if (st.mov[j]) return "caminar"; return noche && st.esc > 0.5 && d.salta ? "gesticular" : d.pose; } });
        // quienes caminan por la acera de la calzada (ida y vuelta, puro de t)
        const NC = 10, cam = [];
        for (let i = 0; i < NC; i++) cam.push({ v: CALZ.v1 + 0.6 + 1.0 * hz(i, 90), u0: PISO.u0 + 8 + 120 * hz(i, 91), L: 25 + 30 * hz(i, 92), vel: 1.0 + 0.4 * hz(i, 93), s0: hz(i, 94) });
        const flCam = fl((i) => ADULTOS[(i * 3 + p.semilla) % ADULTOS.length], NC, { tamano: 1.05, orden: 6, semilla: (p.semilla * 19 + np * 5) % 983, pieza: p.id });
        // agentes genéricos sin insignia en las orillas (su lugar no es dato)
        const NA = clamp(p.agentes | 0, 0, 8);
        const PUESTOS = [[ENTRADA.u0 - 1.2, CERCO.v0 - 1.4, 0, -1], [ENTRADA.u1 + 1.2, CERCO.v0 - 1.4, 0, -1], [-20, CALZ.v1 + 1.2, 1, 0], [40, CALZ.v1 + 1.2, -1, 0],
          [CERCO.u1 + 1.5, 0, 1, 0], [DESP.u0 - 1.5, DESP.v0 + 3, -1, 0], [-56, -24, 0, -1], [-30, CALZ.v1 + 1.2, 1, 0]];
        const flAg = NA ? (usaP && MAQ.GENTE ? MAQ.GENTE.flota(ctx, () => "policia", NA, { tamano: 1.05, orden: 6, semilla: (p.semilla + 29) % 991, pieza: p.id, pose: () => "de_pie" })
          : ctx.flota("persona", NA, { tamano: 1.05, orden: 6, semilla: (p.semilla + 29) % 991, pieza: p.id, pose: () => "de_pie" })) : null;
        // los operadores ante la mesa de la carpa de control
        const NO = clamp(p.operadores | 0, 0, 4);
        const flOp = fl((i) => ["vecino_urbano", "universitario", "joven_urbano", "vecina_urbana"][i % 4], NO, { tamano: 1.05, orden: 6, semilla: (p.semilla + 41) % 991, pieza: p.id, pose: (i) => (i % 2 ? "hablar" : "de_pie") });

        const s = { id: p.id, M, W2, D2, E, mats, matLuz, matPant, matD, haces, drones, alto: clamp(p.alto_m, 10, 120), st,
          par: { llenar: clamp(p.llenar, 0, 1), escenario: clamp(p.escenario, 0, 1), despegar: clamp(p.despegar, 0, 1) },
          pub, flPub, cam, flCam, NA, PUESTOS, flAg, NO, flOp, noche };
        const alturaDron = (d, f, t) => { const k = lisa(d.s0, d.s0 + 0.35, f); return { k, h: s.alto * k + (k > 0.02 ? 0.25 * Math.sin(1.7 * t + d.f) * k : 0) }; };
        s.alturaDron = alturaDron;
        MAQ.CAMPOMARTESHOW.piezas[p.id] = { ESC, PUB, DESP, W2, estado: () => ({ llenar: st.lle, escenario: st.esc, despegar: st.des }),
          drones: (t) => drones.map((d) => { const a = alturaDron(d, st.des, t), [x, y] = W2(d.u, d.v); return { x, y, lev_m: a.h, subiendo: a.k > 0 && a.k < 1 }; }) };
        return s;
      });
    },
    en(t, lista, ctx) {
      const { clamp, malla } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo && !(m.uniforms.uBrillo.value > 1.5)) m.uniforms.uBrillo.value = 1 + 0.35 * kb;
        // las fases: la que un evento escribe manda; si no, su parámetro
        const F = (n) => (ctx.faseEscrita && ctx.faseEscrita(s.id, n) ? clamp(ctx.fase(s.id, n), 0, 1) : s.par[n]);
        const lle = F("llenar"), esc = F("escenario"), des = F("despegar");
        s.st.lle = lle; s.st.esc = esc; s.st.des = des;
        // ---- luces y pantalla: de noche se encienden con el escenario; la pantalla cambia de tono despacio
        if (s.matLuz) malla.encender(s.matLuz, s.noche ? 0.25 + 0.75 * esc : 0);
        if (s.matPant) {
          malla.encender(s.matPant, s.noche ? 0.15 + 0.85 * esc : 0);
          const U = s.matPant.uniforms;
          if (U && U.uTinte) {
            const ph = 0.5 + 0.5 * Math.sin(0.55 * t), ph2 = 0.5 + 0.5 * Math.sin(0.31 * t + 1.7);
            U.cTinte.value.copy(ctx.tonos.acento).lerp(ctx.tonos.secundario, ph).lerp(ctx.lin(ctx.COL.luces), 0.3 * ph2);
            U.uTinte.value = esc * (0.18 + 0.22 * ph2);
            if (!s.noche) U.uTinte.value *= 0.5;
            if (esc < 0.02) { U.cTinte.value.setRGB(0, 0, 0); U.uTinte.value = 0.6; }
          }
        }
        // ---- los haces: barren al público (los de abajo) y al cielo (los de arriba); cada uno entra con el escenario
        for (const h of s.haces) {
          const k = clamp((esc - h.d * 0.5) / 0.5, 0, 1);
          h.g.visible = k > 0.01;
          if (!h.g.visible) continue;
          h.gy.rotation.y = h.yaw0 + h.ay * Math.sin(h.w * t + h.f);
          h.gp.rotation.z = h.p0 + h.ap * Math.sin(0.61 * h.w * t + 1.3 * h.f);
          h.m.scale.setScalar(0.35 + 0.65 * k);
        }
        if (s.haces.length) { const mH = s.haces[0].m.material; if (mH.uniforms && mH.uniforms.uAlfa) mH.uniforms.uAlfa.value = 0.999; mH.uniforms.uBrillo.value = 0.07 + 0.08 * esc; }
        // ---- los drones: posados hasta que despegar los suelta, cada uno a su tiempo
        if (s.matD) malla.encender(s.matD, s.noche ? 1 : 0);
        for (const d of s.drones) {
          const a = s.alturaDron(d, des, t), P = s.E(d.u, d.v, a.h);
          d.m.position.set(P[0], P[1], P[2]);
          d.m.rotation.set(0.04 * Math.sin(1.3 * t + d.f) * a.k, d.giro + 0.3 * a.k * Math.sin(0.4 * t + d.f), 0.04 * Math.cos(1.1 * t + d.f) * a.k);
        }
        // ---- el público: cada quien llega cuando `llenar` pasa su turno, camina de la acera a la entrada y a su sitio
        if (s.flPub) {
          s.pub.forEach((d, j) => {
            const m = clamp((lle - d.a) / 0.08, 0, 1);
            if (lle <= d.a) { s.st.mov[j] = false; s.flPub.poner(j, 0, 0, 1, 0, 0); return; }
            let u, v, du, dv, vel = 0;
            if (m >= 1) { u = d.u; v = d.v; du = d.mu; dv = d.mv; s.st.mov[j] = false; }
            else {
              const l1 = Math.hypot(d.e1[0] - d.e0[0], d.e1[1] - d.e0[1]), l2 = Math.hypot(d.u - d.e1[0], d.v - d.e1[1]), q = m * (l1 + l2);
              if (q < l1) { const a = q / l1; u = d.e0[0] + (d.e1[0] - d.e0[0]) * a; v = d.e0[1] + (d.e1[1] - d.e0[1]) * a; du = d.e1[0] - d.e0[0]; dv = d.e1[1] - d.e0[1]; }
              else { const a = (q - l1) / (l2 || 1); u = d.e1[0] + (d.u - d.e1[0]) * a; v = d.e1[1] + (d.v - d.e1[1]) * a; du = d.u - d.e1[0]; dv = d.v - d.e1[1]; }
              vel = 1.3; s.st.mov[j] = true;
            }
            const l = Math.hypot(du, dv) || 1, [x, y] = s.W2(u, v), [dx, dy] = s.D2(du / l, dv / l);
            s.flPub.poner(j, x, y, dx, dy, 1, 0, vel);
          });
          s.flPub.listo();
        }
        if (s.flCam) {
          s.cam.forEach((a, i) => {
            const L = a.L, m = ((a.s0 * 2 * L + a.vel * t) % (2 * L) + 2 * L) % (2 * L), qq = m > L ? 2 * L - m : m, sg = m > L ? -1 : 1;
            const [x, y] = s.W2(a.u0 + qq, a.v), [dx, dy] = s.D2(sg, 0);
            s.flCam.poner(i, x, y, dx, dy, 1, 0, a.vel);
          });
          s.flCam.listo();
        }
        if (s.flAg) {
          for (let i = 0; i < s.NA; i++) { const [u, v, du, dv] = s.PUESTOS[i % s.PUESTOS.length], [x, y] = s.W2(u, v), [dx, dy] = s.D2(du, dv); s.flAg.poner(i, x, y, dx, dy, 1, 0, 0); }
          s.flAg.listo();
        }
        if (s.flOp) {
          for (let i = 0; i < s.NO; i++) { const [x, y] = s.W2(CARPA[0] - 0.3, CARPA[1] - 1.1 + 0.75 * i), [dx, dy] = s.D2(-1, 0); s.flOp.poner(i, x, y, dx, dy, 1, 0, 0); }
          s.flOp.listo();
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
