// Pieza «manantialpozos» (ficha: manantialpozos.json; reglas: scripts/maqueta_tipos/manantialpozos.py): un CAMPO DE POZOS
// genérico de una empresa de agua (sin logo, sin nombre, sin medidas: no es ningún campo real dibujado de un plano), en dos
// épocas. Centrado en `lugar` y orientado por `rumbo` (u: hacia donde va el agua, de los pozos al tanque, a la casa de
// máquinas y a la tubería que sale a la ciudad; v: a su izquierda). Todo en METROS × `tamano`.
// - EL CAMPO: grama con faldón, un camino de terracería por dentro y otro por fuera (por donde pasan vecinos), árboles.
// - LOS POZOS (4–13): cada uno con su base de concreto, la brida del ademe, el cabezal, un motor vertical con aletas y
//   ventilador (de distinto diámetro por pozo), su caseta de block con techo de lámina, tablero y conduit, y su poste con
//   transformador (el pozo depende de la electricidad). La descarga baja a un colector sobre soportes.
// - EL TANQUE CIRCULAR de concreto (costillas, losa, escotilla, respiraderos, escalera), la CASA DE MÁQUINAS (block, losa
//   con pretil, ventanales, portón, banco de transformadores cercado y la línea que llega en postes) y la TUBERÍA DE BOMBEO
//   que sale hacia la ciudad sobre soportes y se entierra en una caja al borde.
// - LAS DOS ÉPOCAS: `antes` = el primer pozo (el surgente) no tiene motor: el agua sube sola por la boca abierta, rebosa,
//   salpica y deja un charco en su base, y corre por su ramal y el colector; los otros pozos quedan quietos. `hoy` = todos
//   tienen motor y sus ventiladores giran, el agua corre por todos los ramales y el surgente ya no brota (no se dibuja
//   seco: solo tiene su motor como los demás). Con `cambia_desde` pasa de antes a hoy: el agua se hunde en la boca, el
//   charco se seca, aparece el motor y arrancan los ventiladores. Nada de arroyo ni cauce (no consta).
// - Sin operarios: la gente son vecinos que pasan por el camino de afuera, sin rol.
// Seek puro (todo de t; el azar fijo es ctx.hash). Sin colores escritos; sin texto. «resaltar» aviva todo; el agua, más.
(function (MAQ) {
  const HL = 0.3, TAU = 2 * Math.PI, UC = 6;
  const PAD = { u0: -80, u1: 92, v0: -54, v1: 48 };
  // columnas: los de adentro en −14, −34, −54, −70; los de afuera en −26, −46, −2, −66, para que ningún ramal cruce otro pozo
  const SLOTS = [[-14, -16], [-14, 18], [-34, -24], [-34, 16], [-54, -14], [-54, 24], [-26, 38], [-46, -38], [-70, -24], [-70, 14], [-2, -36], [-46, 40], [-66, 38]];
  const TQ = [16, 0], TQ_R = 10, TQ_H = 4.6;
  const CM = { u0: 36, u1: 52, v0: -8, v1: 8, h: 5.6 };
  const HT = HL + 0.9;                                  // la altura del colector y de la tubería
  const ROAD_IN = 5, ROAD_OUT = -47;                    // los caminos (v)
  MAQ.PIEZAS.manantialpozos = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      // ---- los tonos (todos del estilo)
      const cPasto = tonos.campo.clone().lerp(tonos.verde, 0.35), cPasto2 = tonos.campo2.clone();
      const cGrava = tonos.pavimento.clone().lerp(tonos.arena, 0.35).multiplyScalar(0.9);
      const cTierra = lin(COL.tierra_media).lerp(tonos.arena, 0.4).multiplyScalar(0.85);
      const cBlock = tonos.muro.clone().lerp(tonos.pavimento, 0.45);
      const cBlocks = [cBlock.clone(), cBlock.clone().lerp(lin(COL.tierra_alta), 0.2), cBlock.clone().lerp(lin(COL.costa), 0.2), cBlock.clone().multiplyScalar(0.92)];
      const cZocalo = tonos.muro.clone().lerp(tonos.asfalto, 0.45), cLosa = tonos.pavimento.clone().lerp(tonos.muro, 0.4).multiplyScalar(0.9);
      const cConcreto = tonos.pavimento.clone().lerp(tonos.muro, 0.35), cConcretoO = cConcreto.clone().multiplyScalar(0.72);
      const cTubo = tonos.asfalto.clone().lerp(tonos.pavimento, 0.55).multiplyScalar(dia ? 1.05 : 1.15), cTuboO = cTubo.clone().multiplyScalar(0.7);
      const cHueco = tonos.linea.clone().lerp(tonos.asfalto, 0.5).multiplyScalar(0.55);
      const cMetal = tonos.linea.clone().lerp(tonos.pavimento, 0.35), cMetalO = cMetal.clone().multiplyScalar(0.7);
      const cMotor = tonos.secundario.clone().lerp(tonos.linea, 0.25), cMotorO = cMotor.clone().multiplyScalar(0.72);
      const cTanque = tonos.muro.clone().lerp(tonos.pavimento, 0.5).lerp(lin(COL.costa), 0.1), cTanqueO = cTanque.clone().multiplyScalar(0.78);
      const cLamina = tonos.techo.clone().lerp(tonos.linea, 0.3), cLaminaO = cLamina.clone().multiplyScalar(0.75);
      const cVidrio = lin(COL.luces).lerp(lin(COL.costa), 0.25), cVidrioA = tonos.agua.clone().lerp(tonos.linea, 0.4).multiplyScalar(0.5);
      const cPuerta = lin(COL.tierra_alta).lerp(tonos.asfalto, 0.35).multiplyScalar(0.75);
      const cTronco = lin(COL.tierra_alta).lerp(tonos.asfalto, 0.4).multiplyScalar(0.7);
      const cHoja = tonos.verde.clone().multiplyScalar(0.8), cHoja2 = tonos.verde.clone().lerp(lin(COL.tierra_media), 0.25).multiplyScalar(0.85);
      const cPorcel = tonos.linea.clone().lerp(tonos.muro, 0.3), cTrafo = tonos.pavimento.clone().lerp(tonos.linea, 0.35);
      const cAgua = tonos.agua.clone().lerp(lin(COL.costa), 0.45).multiplyScalar(oscuro ? 2.4 : 1.35);
      const cAguaCh = tonos.agua.clone().lerp(lin(COL.costa), 0.3).multiplyScalar(oscuro ? 1.8 : 1.1);
      const cEspuma = cAgua.clone().lerp(tonos.linea, 0.45);
      const cLuz = lin(COL.luces);
      const OCT = [new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array, new THREE.OctahedronGeometry(1, 1).toNonIndexed().attributes.position.array];

      // ---- caras con la luz horneada (4 puntos; ref = hacia dónde es «afuera»)
      const cara = (acc, P, col, ref) => {
        const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
        if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
        for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
        acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
      };
      const bx = (acc, X, x0, x1, y0, y1, z0, z1, col, op = {}) => {
        const C = X((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
        const F = [[[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]],
          [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]],
          [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]];
        F.forEach((q, k) => {
          if ((k === 0 && op.sinTope) || (k === 5 && !op.fondo)) return;
          const V = q.map((a) => X(a[0], a[1], a[2])), m = [0, 1, 2].map((j) => (V[0][j] + V[1][j] + V[2][j] + V[3][j]) / 4 - C[j]);
          cara(acc, V, k === 0 && op.tope ? op.tope : (op.lados && k > 0 ? op.lados : col), m);
        });
      };
      const tubo = (acc, A, B, r, seg, col, tapa) => {
        const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
        let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
        const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
        const o = (t) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * r), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
        for (let i = 0; i < seg; i++) {
          const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg, va = o(t0), vb = o(t1);
          cara(acc, [S(A, va), S(A, vb), S(B, vb), S(B, va)], col, o((t0 + t1) / 2));
          if (tapa) { cara(acc, [S(B, va), S(B, vb), B, B], tapa, a); cara(acc, [S(A, va), S(A, vb), A, A], tapa, a.map((x) => -x)); }
        }
      };
      const gema = (acc, P, rx, ry, rz, rot, col, fino) => {
        const oct = OCT[fino ? 1 : 0], cr = Math.cos(rot), sr = Math.sin(rot), c = new THREE.Color();
        for (let i = 0; i < oct.length; i += 9) {
          const v = [];
          for (let j = 0; j < 9; j += 3) { const x = oct[i + j] * rx, y = oct[i + j + 1] * ry, z = oct[i + j + 2] * rz; v.push([P[0] + x * cr - z * sr, P[1] + y, P[2] + x * sr + z * cr]); }
          const e1 = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; c.copy(col).multiplyScalar(sombra(nx / n, Math.abs(ny / n), nz / n));
          const q = acc.pos.length / 3;
          for (const w of v) { acc.pos.push(w[0], w[1], w[2]); acc.col.push(c.r, c.g, c.b); }
          acc.idx.push(q, q + 1, q + 2);
        }
      };

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const base0 = ctx.suelo ? ctx.suelo(p.x, p.y) : ctx.altura(p.x, p.y);
        const W = (u0, v) => { const u = u0 - UC; return [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M]; };
        const E = (u, v, h) => { const [x, y] = W(u, v); return [x, base0 + h * M, -y]; };
        const XW = (x, y, z) => E(x, z, y);
        const cw = (acc, u0, u1, v0, v1, h0, h1, col, op) => bx(acc, XW, Math.min(u0, u1), Math.max(u0, u1), h0, h1, Math.min(v0, v1), Math.max(v0, v1), col, op);
        const twu = (acc, u0, v0, h0, u1, v1, h1, rr, seg, col, tapa) => tubo(acc, E(u0, v0, h0), E(u1, v1, h1), rr * M, seg, col, tapa);
        const quad = (acc, P4, col, ref) => cara(acc, P4.map(([u, v, h]) => E(u, v, h)), col, ref || [0, 1, 0]);
        const haciaU = (s) => [s * ux, 0.1, -s * uy], haciaV = (s) => [-s * uy, 0.1, -s * ux];
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const losa = (acc, u0, u1, v0, v1, cu, cv, hf, colf) => {
          const nu = Math.max(1, Math.round((u1 - u0) / cu)), nv = Math.max(1, Math.round((v1 - v0) / cv)), l = sombra(0, 1, 0), q0 = acc.pos.length / 3;
          for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
            const uu = u0 + (u1 - u0) * i / nu, vv = v0 + (v1 - v0) * j / nv, P = E(uu, vv, hf(uu, vv)), c = colf(uu, vv);
            acc.pos.push(P[0], P[1], P[2]); acc.col.push(c.r * l, c.g * l, c.b * l);
          }
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = q0 + i * (nv + 1) + j, b = a + nv + 1; acc.idx.push(a, b, b + 1, a, b + 1, a + 1); }
        };
        const disco = (acc, u, v, h, R, n, col) => { const C = E(u, v, h);
          for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n; cara(acc, [C, E(u + R * Math.cos(a0), v + R * Math.sin(a0), h), E(u + R * Math.cos(a1), v + R * Math.sin(a1), h), C], col, [0, 1, 0]); } };
        const cilU = (acc, u, v, h0, h1, R, n, col, tapa, R1) => {
          const Rb = R1 === undefined ? R : R1;
          for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n, am = (a0 + a1) / 2;
            cara(acc, [E(u + R * Math.cos(a0), v + R * Math.sin(a0), h0), E(u + R * Math.cos(a1), v + R * Math.sin(a1), h0), E(u + Rb * Math.cos(a1), v + Rb * Math.sin(a1), h1), E(u + Rb * Math.cos(a0), v + Rb * Math.sin(a0), h1)], col,
              [Math.cos(am) * ux - Math.sin(am) * uy, 0, -(Math.cos(am) * uy + Math.sin(am) * ux)]); }
          if (tapa) disco(acc, u, v, h1, Rb, n, tapa);
        };
        // lo mismo pero en coordenadas locales (para mallas que se mueven o escalan alrededor de un punto)
        const nueva = () => malla.nueva();
        const mats = [], mAgua = [];
        const poner = (acc, op, orden, lista) => { if (!acc.idx.length) return null; const m = new THREE.Mesh(malla.geometria(acc), malla.material(op || {})); m.frustumCulled = false; m.renderOrder = orden || 3; scene.add(m); (lista || mats).push(m.material); return m; };
        // una malla aparte con su ORIGEN en E(u, v, h): la geometría se arma en coordenadas del mundo y se corre al origen
        const aparte = (armar, u, v, h, op, orden, lista) => {
          const a = nueva(); armar(a); if (!a.idx.length) return null;
          const P0 = E(u, v, h);
          for (let i = 0; i < a.pos.length; i += 3) { a.pos[i] -= P0[0]; a.pos[i + 1] -= P0[1]; a.pos[i + 2] -= P0[2]; }
          const m = new THREE.Mesh(malla.geometria(a), malla.material(op || {})); m.frustumCulled = false; m.renderOrder = orden || 4;
          m.position.set(P0[0], P0[1], P0[2]); scene.add(m); (lista || mats).push(m.material); return m;
        };
        const suelo = nueva(), solido = nueva(), techos = nueva(), plantas = nueva(), red = nueva(), equipo = nueva(), vid = nueva(), marcas = nueva();
        const luces = [];      // [u, v, h, alfa]

        // ================= los pozos: dónde (slots fijos con un poco de azar) y cuántos
        const NPZ = clamp(p.pozos | 0, 4, 13);
        const POZOS = SLOTS.slice(0, NPZ).map(([u, v], i) => {
          const pu = u + (i ? (hz(i, 1) - 0.5) * 1.6 : 0), pv = v + (i ? (hz(i, 2) - 0.5) * 3 : 0);
          return { i, pu, pv, s: pv < 0 ? -1 : 1, R: 0.38 + 0.24 * hz(i, 3), alto: 1.1 + 0.6 * hz(i, 4) };
        });

        // ================= el campo: grama con faldón, los caminos de terracería
        losa(suelo, PAD.u0, PAD.u1, PAD.v0, PAD.v1, 4, 4, () => HL, (u, v) => cPasto.clone().lerp(cPasto2, ruido(u, v, 22, 3)).multiplyScalar(0.88 + 0.14 * ruido(u, v, 6, 4)));
        const cFaldon = lin(COL.tierra_media).lerp(tonos.arena, 0.3).multiplyScalar(0.7);
        for (const s of [-1, 1]) {
          const U = s < 0 ? PAD.u0 : PAD.u1, V = s < 0 ? PAD.v0 : PAD.v1;
          quad(solido, [[U, PAD.v0, 0], [U, PAD.v1, 0], [U, PAD.v1, HL], [U, PAD.v0, HL]], cFaldon, haciaU(s));
          quad(solido, [[PAD.u0, V, 0], [PAD.u1, V, 0], [PAD.u1, V, HL], [PAD.u0, V, HL]], cFaldon, haciaV(s));
        }
        const rodada = (u, v, c0, w) => cTierra.clone().multiplyScalar(0.86 + 0.16 * ruido(u, v, 2.5, 6) - (Math.abs(Math.abs(v - c0) - w) < 0.35 ? 0.1 : 0));
        losa(suelo, -74, CM.u0, ROAD_IN - 2, ROAD_IN + 2, 2, 1, () => HL + 0.05, (u, v) => rodada(u, v, ROAD_IN, 0.9));
        losa(suelo, PAD.u0, PAD.u1, ROAD_OUT - 2.6, ROAD_OUT + 2.6, 2, 1.3, () => HL + 0.05, (u, v) => rodada(u, v, ROAD_OUT, 1.1));
        // el acceso: del camino de afuera a la casa de máquinas
        losa(suelo, CM.u0 + 2, CM.u0 + 7, ROAD_OUT + 2.6, CM.v0, 1.5, 2, () => HL + 0.05, (u, v) => cTierra.clone().multiplyScalar(0.9 + 0.12 * ruido(u, v, 2, 7)));
        // el patio de grava de la casa de máquinas y del tanque
        losa(suelo, TQ[0] - TQ_R - 3, CM.u1 + 4, -TQ_R - 3, TQ_R + 3, 2, 2, () => HL + 0.03, (u, v) => cGrava.clone().multiplyScalar(0.86 + 0.16 * ruido(u, v, 1.6, 5)));

        // ================= cada pozo: base, cabezal, motor (salvo el surgente), caseta, poste con transformador
        const motores = [];    // {i, m (malla del motor, escalable), ven (ventilador), hM}
        const motorDe = (a, pz, hB) => {
          const { pu, pv, R, alto } = pz, hD = hB + 0.8, hM = hD + alto;
          cilU(a, pu, pv, hB + 0.12, hD, R * 0.8, 20, cMotorO, null);                    // el cabezal de descarga
          cilU(a, pu, pv, hD - 0.08, hD + 0.04, R + 0.08, 20, cMetalO, cMetalO);
          cilU(a, pu, pv, hD + 0.04, hM, R, 24, cMotor, null);                           // el motor
          for (let k = 0; k < 16; k++) { const an = TAU * k / 16, c = Math.cos(an), s = Math.sin(an);
            twu(a, pu + R * c, pv + R * s, hD + 0.12, pu + R * c, pv + R * s, hM - 0.1, 0.04, 4, cMotorO, null); }
          cilU(a, pu, pv, hM, hM + 0.08, R + 0.05, 24, cMotorO, null);
          cilU(a, pu, pv, hM + 0.08, hM + 0.36, R + 0.05, 24, cMetal, null, R - 0.05);    // la tapa del ventilador
          disco(a, pu, pv, hM + 0.36, R - 0.05, 24, cHueco);
          cw(a, pu + R - 0.05, pu + R + 0.3, pv - 0.22, pv + 0.22, hD + 0.35, hD + 0.75, cMotorO, { tope: cMotor });   // la caja de conexiones
          return hM;
        };
        const gVen = (R) => { const a = nueva();
          for (let k = 0; k < 5; k++) { const a0 = TAU * k / 5; tubo(a, [0, 0, 0], [(R - 0.1) * Math.cos(a0), 0, (R - 0.1) * Math.sin(a0)], 0.06, 4, cMetal, null); }
          tubo(a, [0, -0.03, 0], [0, 0.06, 0], 0.1, 12, cMetalO, cMetalO);
          const g = malla.geometria(a); g.scale(M, M, M); return g; };
        let surg = null;
        POZOS.forEach((pz) => {
          const { i, pu, pv, s } = pz, hB = HL + 0.45;
          // la grava alrededor y la base de concreto con la brida del ademe
          losa(suelo, pu - 6, pu + 4, pv - 4, pv + 4, 1.5, 1.5, () => HL + 0.04, (u, v) => cGrava.clone().multiplyScalar(0.86 + 0.16 * ruido(u, v, 1.4, 8)));
          cw(equipo, pu - 1.3, pu + 1.3, pv - 1.3, pv + 1.3, HL, hB, cConcreto, { tope: cConcretoO });
          cilU(equipo, pu, pv, hB, hB + 0.12, pz.R + 0.18, 20, cMetalO, cMetalO);
          // el motor: fijo en todos menos en el surgente (ahí es una malla aparte que aparece en `hoy`)
          let hM;
          if (i === 0) {
            const mm = aparte((a) => { hM = motorDe(a, pz, hB); }, pu, pv, hB, {}, 4);
            surg = { pz, hB, mMotor: mm };
          } else hM = motorDe(equipo, pz, hB);
          const mVen = new THREE.Mesh(gVen(pz.R), malla.material({})); mVen.frustumCulled = false; mVen.renderOrder = 4; scene.add(mVen); mats.push(mVen.material);
          { const P = E(pu, pv, hM + 0.4); mVen.position.set(P[0], P[1], P[2]); }
          motores.push({ i, mVen, fase: hz(i, 5) * TAU, w: 7 + 3 * hz(i, 6) });
          // la descarga: sale hacia +u, válvula, y baja al ramal que va al colector (v = 0)
          const hT = hB + 0.45;
          twu(red, pu + pz.R * 0.7, pv, hT, pu + 2.2, pv, hT, 0.16, 12, cTubo, null);
          cw(equipo, pu + 1.0, pu + 1.6, pv - 0.24, pv + 0.24, hT - 0.26, hT + 0.32, cMotorO, { tope: cMotor });
          twu(equipo, pu + 1.3, pv, hT + 0.32, pu + 1.3, pv, hT + 0.8, 0.035, 6, cMetal, null);
          for (let k = 0; k < 12; k++) { const a0 = TAU * k / 12, a1 = TAU * (k + 1) / 12;
            twu(equipo, pu + 1.3 + 0.26 * Math.cos(a0), pv + 0.26 * Math.sin(a0), hT + 0.8, pu + 1.3 + 0.26 * Math.cos(a1), pv + 0.26 * Math.sin(a1), hT + 0.8, 0.025, 4, cMetalO, null); }
          pz.hT = hT;
          // la caseta (block, techo de lámina de un agua, puerta, ventanita, tablero y conduit al motor)
          const cu0 = pu - 5.6, cu1 = pu - 2.6, cv0 = pv - 1.4, cv1 = pv + 1.4, ch = 2.5 + 0.2 * hz(i, 7);
          const cm = cBlocks[Math.floor(hz(i, 8) * cBlocks.length)].clone().multiplyScalar(0.95 + 0.08 * hz(i, 9));
          cw(solido, cu0, cu1, cv0, cv1, HL, HL + ch, cm, { tope: cLosa });
          cw(solido, cu0 - 0.05, cu1 + 0.05, cv0 - 0.05, cv1 + 0.05, HL, HL + 0.4, cZocalo, { sinTope: true });
          for (let hh = HL + 0.6; hh < HL + ch - 0.1; hh += 0.4)
            quad(marcas, [[cu1 + 0.015, cv0, hh], [cu1 + 0.015, cv1, hh], [cu1 + 0.015, cv1, hh + 0.025], [cu1 + 0.015, cv0, hh + 0.025]], cm.clone().multiplyScalar(0.8), haciaU(1));
          const h0 = HL + ch + 0.05, h1 = HL + ch + 0.45;
          quad(techos, [[cu1 + 0.4, cv0 - 0.4, h0], [cu1 + 0.4, cv1 + 0.4, h0], [cu0 - 0.4, cv1 + 0.4, h1], [cu0 - 0.4, cv0 - 0.4, h1]], cLamina, [0, 1, 0]);
          quad(techos, [[cu1 + 0.4, cv0 - 0.4, h0 - 0.05], [cu1 + 0.4, cv1 + 0.4, h0 - 0.05], [cu0 - 0.4, cv1 + 0.4, h1 - 0.05], [cu0 - 0.4, cv0 - 0.4, h1 - 0.05]], cLaminaO, [0, -1, 0]);
          for (let dv = -1.6; dv <= 1.65; dv += 0.4) quad(techos, [[cu1 + 0.4, pv + dv - 0.04, h0 + 0.03], [cu1 + 0.4, pv + dv + 0.04, h0 + 0.03], [cu0 - 0.4, pv + dv + 0.04, h1 + 0.03], [cu0 - 0.4, pv + dv - 0.04, h1 + 0.03]], cLaminaO, [0, 1, 0]);
          // la puerta hacia el camino de adentro (lado −s) y la ventanita hacia el pozo
          const fv = s < 0 ? cv1 : cv0, dir = s < 0 ? 1 : -1;
          quad(solido, [[pu - 4.6, fv + dir * 0.03, HL + 0.05], [pu - 3.6, fv + dir * 0.03, HL + 0.05], [pu - 3.6, fv + dir * 0.03, HL + 2.0], [pu - 4.6, fv + dir * 0.03, HL + 2.0]], cPuerta.clone().lerp(cMetal, 0.4), haciaV(dir));
          for (let hh = HL + 0.4; hh < HL + 1.9; hh += 0.35) quad(marcas, [[pu - 4.55, fv + dir * 0.05, hh], [pu - 3.65, fv + dir * 0.05, hh], [pu - 3.65, fv + dir * 0.05, hh + 0.03], [pu - 4.55, fv + dir * 0.05, hh + 0.03]], cMetalO, haciaV(dir));
          { const Q = [[cu1 + 0.04, pv - 0.5, HL + 1.4], [cu1 + 0.04, pv + 0.5, HL + 1.4], [cu1 + 0.04, pv + 0.5, HL + 2.0], [cu1 + 0.04, pv - 0.5, HL + 2.0]];
            if (noche) quad(vid, Q, cVidrio, haciaU(1)); else quad(solido, Q, cVidrioA, haciaU(1));
            for (const dd of [-0.25, 0, 0.25]) twu(solido, cu1 + 0.06, pv + dd, HL + 1.4, cu1 + 0.06, pv + dd, HL + 2.0, 0.02, 4, cMetal, null); }
          // el tablero afuera y el conduit enterrado que asoma junto al motor
          cw(equipo, cu1, cu1 + 0.3, pv + s * 0.7 - 0.45, pv + s * 0.7 + 0.45, HL + 0.9, HL + 2.0, cMetal, { tope: cMetalO });
          twu(equipo, cu1 + 0.15, pv + s * 0.7, HL + 0.9, cu1 + 0.15, pv + s * 0.7, HL + 0.2, 0.05, 8, cTuboO, null);
          twu(equipo, cu1 + 0.15, pv + s * 0.7, HL + 0.2, pu - 1.0, pv + s * 0.7, HL + 0.2, 0.05, 8, cTuboO, null);
          twu(equipo, pu - 1.0, pv + s * 0.7, HL + 0.2, pu - 1.0, pv + s * 0.7, hB + 1.1, 0.05, 8, cTuboO, null);
          luces.push([pu - 4.1, fv + dir * 0.45, HL + 2.3, 0.7]);
          cw(equipo, pu - 4.3, pu - 3.9, fv + dir * 0.05, fv + dir * 0.4, HL + 2.2, HL + 2.4, cHueco);
          // el poste con su transformador (detrás de la caseta) y la bajada a la caseta
          const tu = pu - 7.5, tv = pv + s * 2.2, hp = HL + 8.5;
          cilU(solido, tu, tv, HL, hp, 0.17, 12, cConcreto, cConcretoO, 0.11);
          cw(solido, tu - 0.07, tu + 0.07, tv - 1.0, tv + 1.0, hp - 0.45, hp - 0.33, cConcretoO);
          for (const dv of [-0.85, 0, 0.85]) cilU(solido, tu, tv + dv, hp - 0.33, hp - 0.08, 0.06, 8, cPorcel, cPorcel);
          cilU(solido, tu + 0.45, tv, HL + 5.2, HL + 6.3, 0.34, 16, cTrafo, cTrafo.clone().multiplyScalar(0.8));
          for (let hh = HL + 5.35; hh < HL + 6.2; hh += 0.25) cilU(solido, tu + 0.45, tv, hh, hh + 0.05, 0.37, 16, cTrafo.clone().multiplyScalar(0.85), null);
          twu(solido, tu + 0.1, tv, HL + 5.5, tu + 0.2, tv, HL + 5.5, 0.05, 6, cMetalO, null);
          for (const dv of [-0.15, 0.15]) twu(solido, tu + 0.45, tv + dv, HL + 6.3, tu, tv + dv * 4, hp - 0.33, 0.012, 3, cHueco, null);
          twu(solido, tu - 0.2, tv, HL + 5.0, tu - 0.2, tv, HL, 0.05, 8, cTuboO, null);
          twu(solido, tu - 0.2, tv, HL + 0.15, cu0, pv + s * 0.4, HL + 0.15, 0.05, 6, cTuboO, null);
          pz.poste = [tu, tv, hp - 0.2];
        });

        // ================= el agua que corre: pulsos sobre los tubos (ramales, colector, tanque → casa, tubería a la ciudad)
        const DASH = [], dash = nueva();
        const camino = (pts, rr, info, vel = 2.2, s0 = 0) => {
          let s = s0;
          for (let k = 0; k + 1 < pts.length; k++) {
            const [ua, va, ha] = pts[k], [ub, vb, hb] = pts[k + 1], L = Math.hypot(ub - ua, vb - va, hb - ha);
            twu(red, ua, va, ha, ub, vb, hb, rr, 14, cTubo, null);
            if (k > 0) twu(red, ua - (ub - ua) / L * 0.15, va - (vb - va) / L * 0.15, ha - (hb - ha) / L * 0.15, ua + (ub - ua) / L * 0.15, va + (vb - va) / L * 0.15, ha + (hb - ha) / L * 0.15, rr * 1.25, 14, cTuboO, cTuboO);
            const vert = Math.abs(hb - ha) > 0.5 * L;
            const du = (ub - ua) / (L || 1), dv = (vb - va) / (L || 1), wn = rr * 1.05, n = Math.max(1, Math.floor(L / 1.2));
            if (vert) { s += L; continue; }
            for (let q = 0; q < n; q++) {
              const f0 = (q + 0.12) / n, f1 = (q + 0.88) / n, P = (f) => [ua + (ub - ua) * f, va + (vb - va) * f, ha + (hb - ha) * f];
              const A = P(f0), B = P(f1), i0 = dash.pos.length / 3;
              for (const [a, e] of [[A, -1], [B, -1], [B, 1], [A, 1]]) { const Q = E(a[0] - dv * e * wn, a[1] + du * e * wn, a[2] + rr + 0.02); dash.pos.push(Q[0], Q[1], Q[2]); dash.col.push(0, 0, 0); }
              dash.idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
              DASH.push(Object.assign({ i0, s: s + L * (q + 0.5) / n, vel, u: (A[0] + B[0]) / 2 }, info));
            }
            s += L;
          }
          return s;
        };
        const soportes = (u0, v0, u1, v1, paso, h) => { const L = Math.hypot(u1 - u0, v1 - v0), n = Math.floor(L / paso);
          for (let k = 1; k < n; k++) { const f = k / n, u = u0 + (u1 - u0) * f, v = v0 + (v1 - v0) * f; cw(equipo, u - 0.25, u + 0.25, v - 0.35, v + 0.35, HL, h - 0.25, cConcreto, { tope: cConcretoO }); } };
        // el colector (v = 0) desde el pozo más lejano hasta el tanque
        const uMin = Math.min(...POZOS.map((z) => z.pu + 2.2)) - 1;
        const uTq = TQ[0] - TQ_R;
        camino([[uMin, 0, HT], [uTq - 1.2, 0, HT], [uTq - 1.2, 0, HL + TQ_H - 0.8], [uTq + 0.2, 0, HL + TQ_H - 0.8]], 0.34, { tipo: "colector" }, 2.6);
        soportes(uMin, 0, uTq - 1.2, 0, 4, HT);
        // los ramales: de cada pozo al colector
        POZOS.forEach((pz) => {
          const { pu, pv, i } = pz, ju = pu + 2.2;
          pz.ju = ju;
          camino([[ju, pv, pz.hT], [ju, pv - Math.sign(pv) * 0.4, HT], [ju, Math.sign(pv) * 0.5, HT]], 0.16, { tipo: "ramal", pozo: i }, 2.2, 0);
          soportes(ju, pv, ju, Math.sign(pv) * 0.5, 3.5, HT);
          cilU(equipo, ju, 0, HT - 0.42, HT + 0.42, 0.44, 14, cTuboO, cTuboO);      // la junta en el colector
        });
        // del tanque a la casa de máquinas, y la tubería de bombeo hacia la ciudad (sale por el borde y se entierra)
        const uT1 = TQ[0] + TQ_R;
        camino([[uT1, 0, HL + 0.9], [CM.u0, 0, HL + 0.9]], 0.38, { tipo: "casa" }, 2.4);
        const UF = PAD.u1 - 4;
        camino([[CM.u1, 1.5, HL + 1.1], [CM.u1 + 3, 1.5, HL + 1.1], [UF, 1.5, HL + 1.1]], 0.5, { tipo: "ciudad" }, 3.0);
        soportes(CM.u1 + 3, 1.5, UF, 1.5, 4.5, HL + 1.1);
        cw(equipo, UF - 1.4, UF + 1.6, 1.5 - 1.6, 1.5 + 1.6, HL, HL + 1.8, cConcreto, { tope: cConcretoO });  // la caja donde se entierra
        cw(equipo, UF - 1.5, UF + 1.7, 1.5 - 1.7, 1.5 + 1.7, HL + 1.8, HL + 1.95, cConcretoO);
        for (let u = CM.u1 + 6; u < UF - 2; u += 9) { cilU(red, u, 1.5, HL + 1.1 - 0.66, HL + 1.1 - 0.62, 0.66, 14, cTuboO, null); }

        // ================= el tanque circular (a ras de suelo, de concreto)
        { const [tu, tv] = TQ, hT1 = HL + TQ_H;
          cilU(equipo, tu, tv, HL, HL + 0.4, TQ_R + 0.35, 40, cConcretoO, null);
          cilU(equipo, tu, tv, HL + 0.4, hT1, TQ_R, 48, cTanque, null);
          for (let k = 0; k < 16; k++) { const a = TAU * k / 16;                                         // las costillas
            twu(equipo, tu + (TQ_R + 0.12) * Math.cos(a), tv + (TQ_R + 0.12) * Math.sin(a), HL + 0.4, tu + (TQ_R + 0.12) * Math.cos(a), tv + (TQ_R + 0.12) * Math.sin(a), hT1, 0.18, 6, cTanqueO, null); }
          cilU(equipo, tu, tv, hT1, hT1 + 0.3, TQ_R + 0.25, 48, cTanqueO, null);
          cilU(equipo, tu, tv, hT1 + 0.3, hT1 + 0.9, TQ_R + 0.25, 48, cLosa, cLosa, TQ_R * 0.25);       // la losa, un poco abovedada
          cw(equipo, tu + 2.5, tu + 3.7, tv - 3.6, tv - 2.4, hT1 + 0.5, hT1 + 1.0, cMetal, { tope: cMetalO });   // la escotilla
          for (const [du, dv] of [[-3, 3], [3, 4], [0, 0]]) {                                             // respiraderos
            cilU(equipo, tu + du, tv + dv, hT1 + 0.6, hT1 + 1.6, 0.18, 10, cMetal, null);
            cilU(equipo, tu + du, tv + dv, hT1 + 1.6, hT1 + 1.8, 0.38, 12, cMetalO, cMetalO, 0.05); }
          // la escalera (largueros y peldaños) por el lado −v y su baranda arriba
          const la = 1.5 * Math.PI + 0.35, lr = TQ_R + 0.5, lu = tu + lr * Math.cos(la), lv = tv + lr * Math.sin(la), tx = -Math.sin(la), ty = Math.cos(la);
          for (const d of [-0.3, 0.3]) twu(equipo, lu + tx * d, lv + ty * d, HL, lu + tx * d, lv + ty * d, hT1 + 1.9, 0.035, 4, cMetal, null);
          for (let hh = HL + 0.3; hh < hT1 + 0.9; hh += 0.32) twu(equipo, lu - tx * 0.3, lv - ty * 0.3, hh, lu + tx * 0.3, lv + ty * 0.3, hh, 0.022, 3, cMetal, null);
          { const R = TQ_R - 0.2, n = 10, a0 = la - 0.45;
            for (let k = 0; k < n; k++) { const b0 = a0 + 0.9 * k / n, b1 = a0 + 0.9 * (k + 1) / n;
              twu(equipo, tu + R * Math.cos(b0), tv + R * Math.sin(b0), hT1 + 1.9, tu + R * Math.cos(b1), tv + R * Math.sin(b1), hT1 + 1.9, 0.03, 4, cMetal, null);
              twu(equipo, tu + R * Math.cos(b0), tv + R * Math.sin(b0), hT1 + 0.9, tu + R * Math.cos(b0), tv + R * Math.sin(b0), hT1 + 1.9, 0.025, 4, cMetal, null); } }
          // el rebose y la válvula de la salida
          twu(equipo, tu + TQ_R * 0.7, tv + TQ_R * 0.72, hT1 - 0.4, tu + TQ_R * 0.7, tv + TQ_R * 0.72, HL + 0.2, 0.14, 10, cTuboO, null);
          cw(equipo, uT1 + 1.2, uT1 + 2.0, -0.4, 0.4, HL + 0.5, HL + 1.4, cMotorO, { tope: cMotor });
          luces.push([tu, tv - TQ_R - 0.8, hT1 + 2.1, 0.6]);
          twu(equipo, tu, tv - TQ_R - 0.4, HL, tu, tv - TQ_R - 0.4, hT1 + 2.2, 0.06, 8, cMetal, cHueco);
        }

        // ================= la casa de máquinas (block, losa con pretil, ventanales, portón, banco de transformadores)
        { const { u0, u1, v0, v1, h } = CM, cm = cBlock.clone().multiplyScalar(0.96 + 0.06 * hz(50, 1));
          cw(solido, u0, u1, v0, v1, HL, HL + h, cm, { sinTope: true });
          cw(solido, u0 - 0.08, u1 + 0.08, v0 - 0.08, v1 + 0.08, HL, HL + 0.6, cZocalo, { sinTope: true });
          for (let hh = HL + 0.8; hh < HL + h - 0.1; hh += 0.4) for (const [vv, s] of [[v0 - 0.015, -1], [v1 + 0.015, 1]])
            quad(marcas, [[u0, vv, hh], [u1, vv, hh], [u1, vv, hh + 0.025], [u0, vv, hh + 0.025]], cm.clone().multiplyScalar(0.82), haciaV(s));
          for (const uu of [u0 + 0.1, (u0 + u1) / 2, u1 - 0.1]) for (const vv of [v0 - 0.12, v1 + 0.12]) cw(solido, uu - 0.2, uu + 0.2, vv - 0.12, vv + 0.12, HL, HL + h, cBlock.clone().multiplyScalar(0.85));
          cw(techos, u0 - 0.4, u1 + 0.4, v0 - 0.4, v1 + 0.4, HL + h, HL + h + 0.25, cLosa);
          for (const [a0, a1, b0, b1] of [[u0 - 0.4, u1 + 0.4, v0 - 0.4, v0 - 0.15], [u0 - 0.4, u1 + 0.4, v1 + 0.15, v1 + 0.4], [u0 - 0.4, u0 - 0.15, v0 - 0.4, v1 + 0.4], [u1 + 0.15, u1 + 0.4, v0 - 0.4, v1 + 0.4]])
            cw(techos, a0, a1, b0, b1, HL + h + 0.25, HL + h + 0.75, cConcreto, { tope: cConcretoO });
          for (const uu of [u0 + 4, u1 - 4]) cw(techos, uu - 0.7, uu + 0.7, -0.7, 0.7, HL + h + 0.25, HL + h + 1.1, cMetal, { tope: cMetalO });
          // ventanales altos en los dos lados largos (de noche encendidos)
          for (const [vv, s] of [[v0 - 0.06, -1], [v1 + 0.06, 1]]) for (let uu = u0 + 2.2; uu < u1 - 1.5; uu += 3.2) {
            const Q = [[uu - 1.0, vv, HL + 2.8], [uu + 1.0, vv, HL + 2.8], [uu + 1.0, vv, HL + 4.6], [uu - 1.0, vv, HL + 4.6]];
            cw(solido, uu - 1.12, uu + 1.12, vv - s * 0.02, vv + s * 0.06, HL + 2.7, HL + 2.8, cZocalo);
            if (noche) quad(vid, Q, cVidrio, haciaV(s)); else quad(solido, Q, cVidrioA, haciaV(s));
            for (const dd of [-0.5, 0, 0.5]) quad(marcas, [[uu + dd - 0.03, vv + s * 0.02, HL + 2.8], [uu + dd + 0.03, vv + s * 0.02, HL + 2.8], [uu + dd + 0.03, vv + s * 0.02, HL + 4.6], [uu + dd - 0.03, vv + s * 0.02, HL + 4.6]], cMetal, haciaV(s));
          }
          // el portón de lámina (lado −v, hacia el acceso) y la puerta
          quad(solido, [[u0 + 2.4, v0 - 0.08, HL + 0.05], [u0 + 6.4, v0 - 0.08, HL + 0.05], [u0 + 6.4, v0 - 0.08, HL + 3.6], [u0 + 2.4, v0 - 0.08, HL + 3.6]], cPuerta.clone().lerp(cMetal, 0.5), haciaV(-1));
          for (let hh = HL + 0.3; hh < HL + 3.5; hh += 0.3) quad(marcas, [[u0 + 2.45, v0 - 0.1, hh], [u0 + 6.35, v0 - 0.1, hh], [u0 + 6.35, v0 - 0.1, hh + 0.03], [u0 + 2.45, v0 - 0.1, hh + 0.03]], cMetalO, haciaV(-1));
          luces.push([u0 + 4.4, v0 - 0.6, HL + 4.1, 0.9]);
          cw(equipo, u0 + 4.1, u0 + 4.7, v0 - 0.5, v0, HL + 3.9, HL + 4.2, cHueco);
          luces.push([u1 + 0.5, 4.5, HL + 4.1, 0.8]);
          cw(equipo, u1, u1 + 0.45, 4.2, 4.8, HL + 3.9, HL + 4.2, cHueco);
          // el banco de transformadores en su patio cercado (lado +v)
          const bu0 = u0 + 3, bu1 = u1 - 3, bv0 = v1 + 3, bv1 = v1 + 9;
          cw(equipo, bu0, bu1, bv0, bv1, HL, HL + 0.25, cConcreto, { tope: cConcretoO });
          for (let k = 0; k < 3; k++) { const uu = bu0 + 2 + k * (bu1 - bu0 - 4) / 2, vv = (bv0 + bv1) / 2;
            cw(equipo, uu - 0.9, uu + 0.9, vv - 1.1, vv + 1.1, HL + 0.25, HL + 2.2, cTrafo, { tope: cTrafo.clone().multiplyScalar(0.85) });
            for (let j = -2; j <= 2; j++) cw(equipo, uu - 1.05, uu - 0.9, vv + j * 0.4 - 0.08, vv + j * 0.4 + 0.08, HL + 0.5, HL + 2.0, cTrafo.clone().multiplyScalar(0.8));
            for (const dv of [-0.5, 0, 0.5]) cilU(equipo, uu, vv + dv, HL + 2.2, HL + 2.7, 0.08, 8, cPorcel, cPorcel);
          }
          const lados = [[bu0 - 1, bv0 - 1, bu1 + 1, bv0 - 1], [bu1 + 1, bv0 - 1, bu1 + 1, bv1 + 1], [bu1 + 1, bv1 + 1, bu0 - 1, bv1 + 1], [bu0 - 1, bv1 + 1, bu0 - 1, bv0 - 1]];
          for (const [ua, va, ub, vb] of lados) { const L = Math.hypot(ub - ua, vb - va), n = Math.round(L / 2.2);
            for (let q = 0; q <= n; q++) { const u = ua + (ub - ua) * q / n, v = va + (vb - va) * q / n; twu(solido, u, v, HL, u, v, HL + 2.2, 0.04, 6, cMetal, null); }
            twu(solido, ua, va, HL + 2.2, ub, vb, HL + 2.2, 0.03, 4, cMetal, null);
            for (let s = 0.3; s < L; s += 0.6) { const du = (ub - ua) / L, dv = (vb - va) / L;
              twu(solido, ua + du * s, va + dv * s, HL + 0.1, ua + du * Math.min(L, s + 0.6), va + dv * Math.min(L, s + 0.6), HL + 2.2, 0.008, 3, cMetalO, null); } }
          // la línea que llega: postes por el borde +v, catenarias al banco
          const hp = HL + 10;
          const PL = [[PAD.u1 - 2, 30], [72, 30], [56, 24], [(bu0 + bu1) / 2, bv1 + 2]];
          PL.forEach(([u, v]) => { cilU(solido, u, v, HL, hp, 0.2, 12, cConcreto, cConcretoO, 0.13);
            cw(solido, u - 0.08, u + 0.08, v - 1.2, v + 1.2, hp - 0.5, hp - 0.38, cConcretoO);
            for (const dv of [-1.0, 0, 1.0]) cilU(solido, u, v + dv, hp - 0.38, hp - 0.08, 0.07, 8, cPorcel, cPorcel); });
          const vano = (A, B, hA, hB) => { for (const dv of [-1.0, 0, 1.0]) { const n = 10, pts = [];
            for (let i = 0; i <= n; i++) { const f = i / n; pts.push([A[0] + (B[0] - A[0]) * f, A[1] + dv + (B[1] - A[1]) * f, hA + (hB - hA) * f - 0.8 * 4 * f * (1 - f)]); }
            for (let i = 0; i < n; i++) twu(solido, ...pts[i], ...pts[i + 1], 0.02, 3, cHueco, null); } };
          for (let k = 0; k + 1 < PL.length; k++) vano(PL[k], PL[k + 1], hp - 0.1, hp - 0.1);
          vano(PL[PL.length - 1], [(bu0 + bu1) / 2, (bv0 + bv1) / 2], hp - 0.1, HL + 2.7);
          // la red a los pozos: una línea de postes por el camino de adentro con bajadas a cada poste de pozo
          const PI = [[CM.u0 - 6, ROAD_IN + 3], [-6, ROAD_IN + 3], [-28, ROAD_IN + 3], [-60, ROAD_IN + 3]];
          vano(PL[PL.length - 1], PI[0], hp - 0.1, hp - 0.1);
          PI.forEach(([u, v]) => { cilU(solido, u, v, HL, hp, 0.18, 12, cConcreto, cConcretoO, 0.12);
            cw(solido, u - 0.08, u + 0.08, v - 1.2, v + 1.2, hp - 0.5, hp - 0.38, cConcretoO);
            for (const dv of [-1.0, 0, 1.0]) cilU(solido, u, v + dv, hp - 0.38, hp - 0.08, 0.07, 8, cPorcel, cPorcel); });
          for (let k = 0; k + 1 < PI.length; k++) vano(PI[k], PI[k + 1], hp - 0.1, hp - 0.1);
          POZOS.forEach((pz) => { let best = PI[0], d = 1e9; for (const q of PI) { const dd = Math.abs(q[0] - pz.poste[0]); if (dd < d) { d = dd; best = q; } }
            const n = 10, A = [best[0], best[1], hp - 0.1], B = pz.poste;
            for (let i = 0; i < n; i++) { const f0 = i / n, f1 = (i + 1) / n, P = (f) => [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, A[2] + (B[2] - A[2]) * f - 0.6 * 4 * f * (1 - f)];
              twu(solido, ...P(f0), ...P(f1), 0.02, 3, cHueco, null); } });
        }

        // ================= árboles genéricos por los bordes (lejos de pozos, tubos y caminos)
        for (let i = 0; i < 46; i++) {
          const lado = i % 4;
          const u = lado < 2 ? PAD.u0 + 3 + (PAD.u1 - PAD.u0 - 6) * hz(i, 60) : (lado === 2 ? PAD.u0 + 2 + 6 * hz(i, 61) : 60 + 28 * hz(i, 62));
          const v = lado === 0 ? PAD.v1 - 2 - 5 * hz(i, 63) : lado === 1 ? ROAD_OUT - 4 - 2.5 * hz(i, 64) : -40 + 80 * hz(i, 65);
          if (POZOS.some((z) => Math.hypot(u - z.pu + 3, v - z.pv) < 10)) continue;
          if (Math.abs(v - ROAD_IN) < 4 || Math.abs(v - ROAD_OUT) < 4 || Math.abs(v) < 4 || Math.abs(v - 1.5) < 4) continue;
          if (u > TQ[0] - TQ_R - 4 && u < CM.u1 + 6 && v > -TQ_R - 4 && v < CM.v1 + 12) continue;
          if (Math.abs(v - 30) < 3 && u > 50 || Math.hypot(u - 56, v - 24) < 4) continue;
          const ht = 3 + 3.5 * hz(i, 66), rc = 2.2 + 1.6 * hz(i, 67);
          twu(plantas, u, v, HL, u, v, HL + ht, 0.22, 8, cTronco, null);
          gema(plantas, E(u, v, HL + ht + rc * 0.5), rc * M, rc * 0.85 * M, rc * M, hz(i, 68) * TAU, (hz(i, 69) < 0.5 ? cHoja : cHoja2).clone().multiplyScalar(0.85 + 0.25 * hz(i, 70)), true);
        }

        // ================= el pozo surgente: la boca abierta, el domo de agua que rebosa, las gotas y el charco
        const S = surg.pz, hB = surg.hB, hBoca = hB + 0.75;
        // la boca abierta (el ademe que asoma, con su brida) — se queda; el motor la tapa en `hoy`
        cilU(equipo, S.pu, S.pv, hB + 0.12, hBoca, S.R * 0.75, 20, cMetalO, null);
        cilU(equipo, S.pu, S.pv, hBoca - 0.1, hBoca, S.R * 0.95, 20, cMetal, null);
        const mDomo = aparte((a) => {
          gema(a, E(S.pu, S.pv, hBoca), S.R * 0.85 * M, 0.55 * M, S.R * 0.85 * M, 0, cAgua, true);
          cilU(a, S.pu, S.pv, hB + 0.12, hBoca, S.R * 0.95 + 0.06, 20, cEspuma, null, S.R * 0.95 + 0.04);   // la lámina que rebosa por fuera
          cilU(a, S.pu, S.pv, hB - 0.02, hB + 0.12, 1.45, 24, cAguaCh, null, S.R + 0.2);                 // y corre por la base
        }, S.pu, S.pv, hB, { desfase: 3 }, 5, mAgua);
        const mCharco = aparte((a) => {
          const R0 = 3.4, n = 28, C = E(S.pu, S.pv, HL + 0.07);
          for (let k = 0; k < n; k++) { const a0 = TAU * k / n, a1 = TAU * (k + 1) / n, r0 = R0 * (0.85 + 0.3 * hz(k, 80)), r1 = R0 * (0.85 + 0.3 * hz((k + 1) % n, 80));
            cara(a, [C, E(S.pu + r0 * Math.cos(a0), S.pv + r0 * Math.sin(a0), HL + 0.07), E(S.pu + r1 * Math.cos(a1), S.pv + r1 * Math.sin(a1), HL + 0.07), C], cAguaCh, [0, 1, 0]); }
        }, S.pu, S.pv, HL + 0.07, { desfase: 4 }, 3, mAgua);
        // las ondas del charco (anillos que crecen; tres, desfasados)
        const ondas = [0, 1, 2].map(() => aparte((a) => {
          const n = 32;
          for (let k = 0; k < n; k++) { const a0 = TAU * k / n, a1 = TAU * (k + 1) / n;
            cara(a, [E(S.pu + Math.cos(a0), S.pv + Math.sin(a0), HL + 0.1), E(S.pu + Math.cos(a1), S.pv + Math.sin(a1), HL + 0.1), E(S.pu + 0.94 * Math.cos(a1), S.pv + 0.94 * Math.sin(a1), HL + 0.1), E(S.pu + 0.94 * Math.cos(a0), S.pv + 0.94 * Math.sin(a0), HL + 0.1)], cEspuma, [0, 1, 0]); }
        }, S.pu, S.pv, HL + 0.1, { desfase: 5 }, 4, mAgua));
        // las gotas que salpican desde la boca (cada una con su fase fija)
        const gGota = (() => { const a = nueva(); gema(a, [0, 0, 0], 0.09, 0.12, 0.09, 0, cAgua, false); return malla.geometria(a); })();
        const matGota = malla.material({}); mAgua.push(matGota);
        const NG = 18, gotas = [];
        for (let j = 0; j < NG; j++) { const m = new THREE.Mesh(gGota, matGota); m.frustumCulled = false; m.renderOrder = 6; m.scale.setScalar(M); scene.add(m);
          gotas.push({ m, f0: hz(j, 90), an: TAU * (j / NG + 0.3 * hz(j, 91)), alc: 0.9 + 1.1 * hz(j, 92), alto: 0.25 + 0.4 * hz(j, 93) }); }

        // ================= las mallas fijas
        poner(suelo, { desfase: 2 }, 2);
        poner(marcas, { desfase: 3 }, 3);
        poner(solido, { desfase: 1 }, 3);
        poner(techos, {}, 3);
        poner(plantas, {}, 3);
        poner(equipo, {}, 3);
        poner(red, {}, 4, mAgua);
        const mVid = poner(vid, { desfase: 3 }, 4, []);
        const gDash = malla.geometria(dash), matDash = malla.material({ desfase: 4 });
        const mDash = new THREE.Mesh(gDash, matDash); mDash.frustumCulled = false; mDash.renderOrder = 5; scene.add(mDash); mAgua.push(matDash);
        const colDash = gDash.attributes.color.array;
        const lTop = sombra(0, 1, 0), cFondo = cTubo.clone().multiplyScalar(lTop), cFlujo = cAgua.clone().multiplyScalar(lTop);
        // en el colector, desde dónde corre en `antes` (abajo del ramal del surgente) y desde dónde en `hoy` (abajo del primero)
        const juS = S.pu + 2.2, juMin = Math.min(...POZOS.map((z) => z.ju));
        for (const D of DASH) if (D.tipo === "colector") { D.antes = D.u >= juS - 0.5 ? 1 : 0; D.hoy = D.u >= juMin - 0.5 ? 1 : 0; }

        // ================= la gente: vecinos que pasan por el camino de afuera, sin rol
        const NP = clamp(p.personas | 0, 0, 6);
        const camisas = [tonos.secundario.clone(), tonos.medio.clone(), tonos.bien.clone(), lin(COL.costa).multiplyScalar(0.85), tonos.mal.clone(), lin(COL.tierra_alta).multiplyScalar(0.8)];
        const GENTE = []; for (let i = 0; i < NP; i++) GENTE.push({ f0: hz(i, 100), vel: 0.9 + 0.4 * hz(i, 101), dir: i % 2 ? -1 : 1, carril: (i % 2 ? 0.9 : -0.9) + 0.3 * (hz(i, 102) - 0.5) });
        const flP = NP ? ctx.flota("persona", NP, { tamano: K * 1.25, lev: 0, orden: 6, semilla: p.semilla % 991, color: (i) => camisas[(i + p.semilla) % camisas.length], pose: () => "caminar" }) : null;

        // ================= las luces de noche: puntos que brillan y sus charcos de luz
        const NL = luces.length, gP = new THREE.BufferGeometry(), posP = new Float32Array(NL * 3), aP = new Float32Array(NL * 2);
        luces.forEach(([u, v, h, a], j) => { posP.set(E(u, v, h), j * 3); aP[j * 2] = noche ? a : 0; aP[j * 2 + 1] = 2.2; });
        gP.setAttribute("position", new THREE.BufferAttribute(posP, 3)); gP.setAttribute("aK", new THREE.BufferAttribute(aP, 2));
        const matP = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 }, uTam: { value: M }, cA: { value: cLuz } },
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: "attribute vec2 aK; uniform float uPx, uTam; varying vec2 vK; void main(){ vK = aK; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
            " gl_PointSize = aK.x > 0.0 ? clamp(aK.y * uTam * uPx / max(1e-3, -mv.z), 2.0, 48.0) : 0.0; }",
          fragmentShader: "uniform vec3 cA; varying vec2 vK; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;" +
            " vec3 c = cA; vec3 s = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c));" +
            " float a = vK.x * (exp(-r * r * 6.0) + 0.6 * exp(-r * r * 40.0)); gl_FragColor = vec4(s * a, a); }" });
        const mP = new THREE.Points(gP, matP); mP.frustumCulled = false; mP.renderOrder = 9; scene.add(mP);
        if (noche) { const ch = nueva();
          luces.forEach(([u, v, h]) => { const q = ch.pos.length / 3, R = Math.min(8, h * 1.3), n = 18, c0 = cLuz.clone().multiplyScalar(0.14), hh = HL + 0.2;
            const C = E(u, v, hh); ch.pos.push(C[0], C[1], C[2]); ch.col.push(c0.r, c0.g, c0.b);
            for (let i = 0; i < n; i++) { const P = E(u + R * Math.cos(TAU * i / n), v + R * Math.sin(TAU * i / n), hh); ch.pos.push(P[0], P[1], P[2]); ch.col.push(0, 0, 0); }
            for (let i = 0; i < n; i++) ch.idx.push(q, q + 1 + i, q + 1 + ((i + 1) % n)); });
          const mCh = new THREE.Mesh(malla.geometria(ch), malla.material({ aditivo: true, desfase: 5 })); mCh.frustumCulled = false; mCh.renderOrder = 5; scene.add(mCh); }

        return { id: p.id, K, M, r, ux, uy, E, W, mats, mAgua, vidrio: mVid ? mVid.material : null, BV: noche ? 1.7 : 1.0,
          DASH, colDash, gDash, cFondo, cFlujo, motores, surg, mDomo, mCharco, ondas, gotas, S, hBoca, gP, matP,
          flP, GENTE, hoy0: p.epoca === "hoy", cambia: p.cambia_desde };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.3 * kb;
        for (const m of s.mAgua) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.6 * kb;
        if (s.vidrio) s.vidrio.uniforms.uBrillo.value = s.BV * (1 + 0.2 * kb);
        // ---- la época: kH = 0 antes, 1 hoy (con cambia_desde, de antes a hoy en 1.5 s)
        const C = s.cambia, hayC = !s.hoy0 && C !== null && C !== undefined;
        const kH = s.hoy0 ? 1 : hayC ? clamp((t - C) / 1.5, 0, 1) : 0;
        // los ventiladores: el giro es la integral de la velocidad (arrancan en 2 s desde el cambio)
        const d = 2.0;
        const giro = (w) => { if (s.hoy0) return w * t; if (!hayC || t < C) return 0; const x = t - C; return x < d ? w * x * x / (2 * d) : w * (d / 2 + (x - d)); };
        for (const mo of s.motores) mo.mVen.rotation.set(0, mo.fase + giro(mo.w) + s.r, 0);
        // el surgente: el motor aparece (0.6–1.4 s tras el cambio); el domo se hunde (0–1 s); el charco se seca (0.3–1.8 s)
        const kM = s.hoy0 ? 1 : hayC ? clamp((t - C - 0.6) / 0.8, 0, 1) : 0;
        const kD = s.hoy0 ? 0 : hayC ? 1 - clamp((t - C) / 1.0, 0, 1) : 1;
        const kC = s.hoy0 ? 0 : hayC ? 1 - clamp((t - C - 0.3) / 1.5, 0, 1) : 1;
        if (s.surg.mMotor) { s.surg.mMotor.visible = kM > 0.001; s.surg.mMotor.scale.set(1, Math.max(1e-3, kM), 1); }
        s.motores[0].mVen.visible = kM > 0.98;
        const pul = 1 + 0.06 * Math.sin(t * 5.1) + 0.04 * Math.sin(t * 8.3 + 1);
        s.mDomo.visible = kD > 0.001; s.mDomo.scale.set(1, Math.max(1e-3, kD * pul), 1);
        s.mCharco.visible = kC > 0.001; s.mCharco.scale.set(Math.max(1e-3, 0.35 + 0.65 * kC), 1, Math.max(1e-3, 0.35 + 0.65 * kC));
        s.ondas.forEach((m, k) => { const f = (((t * 0.45 + k / 3) % 1) + 1) % 1, R = (0.9 + 2.3 * f) * kC;
          m.visible = kC > 0.05 && f < 0.92; m.scale.set(Math.max(1e-3, R), 1, Math.max(1e-3, R)); });
        // las gotas: un arco desde la boca, cada una en su fase (seek puro)
        const P0 = s.E(s.S.pu, s.S.pv, s.hBoca + 0.2);
        for (const g of s.gotas) {
          const f = (((t * 0.9 + g.f0) % 1) + 1) % 1, rr = (0.25 + g.alc * f) * s.M, hh = (g.alto * 4 * f * (1 - f) - 0.6 * f * f) * s.M;
          const du = Math.cos(g.an), dv = Math.sin(g.an), dx = du * s.ux - dv * s.uy, dy = du * s.uy + dv * s.ux;
          g.m.position.set(P0[0] + dx * rr, P0[1] + hh, P0[2] - dy * rr);
          g.m.visible = kD > 0.3; g.m.scale.setScalar(s.M * Math.max(0.2, kD));
        }
        // ---- el agua que corre: pulsos sobre los tubos
        for (const D of s.DASH) {
          let amp;
          if (D.tipo === "ramal") amp = D.pozo === 0 ? 1 : kH;
          else if (D.tipo === "colector") amp = Math.max(D.antes, D.hoy * kH);
          else amp = 1;
          const f = (((D.s / 6 - t * D.vel / 6) % 1) + 1) % 1, a = amp * (0.3 + 0.7 * Math.pow(0.5 + 0.5 * Math.cos(2 * Math.PI * f), 3));
          const c0 = s.cFondo, c1 = s.cFlujo, rr = c0.r + (c1.r - c0.r) * a, gg = c0.g + (c1.g - c0.g) * a, bb = c0.b + (c1.b - c0.b) * a;
          for (let j = 0; j < 4; j++) { const o = (D.i0 + j) * 3; s.colDash[o] = rr; s.colDash[o + 1] = gg; s.colDash[o + 2] = bb; }
        }
        s.gDash.attributes.color.needsUpdate = true;
        // ---- la gente: vecinos que van y vienen por el camino de afuera (posición = función de t)
        if (s.flP) {
          const U0 = -78, U1 = 90, Lr = U1 - U0;
          s.GENTE.forEach((g, i) => {
            const f = (((t * g.vel / Lr + g.f0) % 1) + 1) % 1, u = g.dir > 0 ? U0 + Lr * f : U1 - Lr * f, v = ROAD_OUT + g.carril;
            const [x, y] = s.W(u, v), dx = g.dir * s.ux, dy = g.dir * s.uy;
            s.flP.poner(i, x, y, dx, dy, 1, 0, g.vel);
          });
          s.flP.listo();
        }
        s.matP.uniforms.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
