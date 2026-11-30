// Pieza «pozobombeo» (ficha: pozobombeo.json; reglas: scripts/maqueta_tipos/pozobombeo.py): un pozo mecánico de agua de
// ciudad, GENÉRICO (sin logo, sin nombre, sin la forma de un pozo real), de cerca. Centrada en `lugar` (el centro del predio; el pozo queda 31 m atrás, el tanque 2 m adelante)
// y orientada por `rumbo` (u: del pozo hacia el tanque y las casas; v: a su izquierda). Todo en METROS × `tamano`.
// - EL PREDIO: grama, patio de grava cercado con malla y portón, camino de acceso de terracería.
// - EL POZO: base de concreto, cabezal de descarga y motor eléctrico vertical con aletas y su ventilador (gira con luz) bajo un
//   techo de lámina en cuatro postes; la descarga con válvula de compuerta (volante), válvula de retención y manómetro.
// - LA CASETA de bombeo (cuarto eléctrico): block con zócalo, losa con pretil, puerta, ventana, el tablero de arranque afuera
//   con su piloto y la tubería conduit al motor; una lámpara sobre la puerta.
// - EL TRANSFORMADOR DE POSTE: poste de concreto con crucetas, aisladores, cortacircuitos y tres transformadores; la línea
//   llega por dos postes desde el borde y baja en conduit a la caseta.
// - EL TANQUE ELEVADO: cuatro patas de acero con riostras en X, plataforma con baranda, tanque cilíndrico con techo cónico,
//   escalera, tubo de subida y de bajada, y una regla de NIVEL en dos caras (la franja sube y baja: ilustrativa, sin número).
// - EL SECTOR DE CASAS: una calle con diez casas genéricas (block, losa, tinaco), su tubo de reparto y las acometidas.
// - CON VIDA (todo función de t): con luz el ventilador gira, el agua corre en pulsos azules por la descarga y el reparto, el
//   tanque se mantiene lleno y las lámparas y ventanas (de noche) encendidas. Desde `para_desde` la bomba para (el ventilador
//   se frena en 2 s), la lámpara se apaga, la descarga deja de correr y el tanque se vacía en `vaciado_s` (el reparto se
//   apaga con él). Con `vuelve_desde`, todo vuelve. Un operario de pie junto a la caseta y otro que llega por el camino.
// Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin); sin texto. «resaltar» la pieza aviva todo; el agua, más.
(function (MAQ) {
  const HL = 0.3, TAU = 2 * Math.PI, UC = 28;                // UC: el centro del predio (el `lugar`) en u
  const PAD = { u0: -36, u1: 92, v0: -38, v1: 38 };          // la grama
  const CER = { u0: -26, u1: 14, v0: -16, v1: 16 };          // el patio cercado
  const CAS = { u0: -21, u1: -13, v0: -5, v1: 5, h: 3.4 };   // la caseta
  const POZO = [-3, 0], TQ = [26, 0], TQ_H0 = 15, TQ_R = 3.8, TQ_H1 = 20.5;
  const TR = [-9, 11];                                       // el poste del transformador
  const CALLE_U0 = 40, CALLE_U1 = 92, CASAS_U = [46, 56, 66, 76, 86], CASA_V = 10.5;
  const GATE = [-12, -6];                                    // el portón (u) en el lado v0 de la cerca
  const ROAD_V = -22;
  MAQ.PIEZAS.pozobombeo = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      // ---- los tonos (todos del estilo)
      const cPasto = tonos.campo.clone().lerp(tonos.verde, 0.35), cPasto2 = tonos.campo2.clone();
      const cGrava = tonos.pavimento.clone().lerp(tonos.arena, 0.35).multiplyScalar(0.9);
      const cTierra = lin(COL.tierra_media).lerp(tonos.arena, 0.4).multiplyScalar(0.85);
      const cCalle = tonos.calle.clone().multiplyScalar(dia ? 0.9 : 1), cBanq = tonos.pavimento.clone().lerp(tonos.muro, 0.3);
      const cMuros = [tonos.muro.clone(), tonos.muro.clone().lerp(lin(COL.tierra_alta), 0.25), tonos.muro.clone().lerp(lin(COL.costa), 0.3),
        tonos.muro.clone().lerp(tonos.secundario, 0.18), tonos.muro.clone().lerp(tonos.verde, 0.15)];
      const cBlock = tonos.muro.clone().lerp(tonos.pavimento, 0.45);
      const cZocalo = tonos.muro.clone().lerp(tonos.asfalto, 0.45), cLosa = tonos.pavimento.clone().lerp(tonos.muro, 0.4).multiplyScalar(0.9);
      const cConcreto = tonos.pavimento.clone().lerp(tonos.muro, 0.35), cConcretoO = cConcreto.clone().multiplyScalar(0.72);
      const cTubo = tonos.asfalto.clone().lerp(tonos.pavimento, 0.55).multiplyScalar(dia ? 1.05 : 1.15), cTuboO = cTubo.clone().multiplyScalar(0.7);
      const cHueco = tonos.linea.clone().lerp(tonos.asfalto, 0.5).multiplyScalar(0.55);
      const cMetal = tonos.linea.clone().lerp(tonos.pavimento, 0.35), cMetalO = cMetal.clone().multiplyScalar(0.7);
      const cMotor = tonos.secundario.clone().lerp(tonos.linea, 0.25), cMotorO = cMotor.clone().multiplyScalar(0.72);
      const cAcero = tonos.linea.clone().lerp(tonos.asfalto, 0.35).multiplyScalar(0.85);
      const cTanque = tonos.muro.clone().lerp(tonos.linea, 0.3).lerp(lin(COL.costa), 0.12), cTanqueO = cTanque.clone().multiplyScalar(0.78);
      const cLamina = tonos.techo.clone().lerp(tonos.linea, 0.3), cLaminaO = cLamina.clone().multiplyScalar(0.75);
      const cVidrio = lin(COL.luces).lerp(lin(COL.costa), 0.25), cVidrioA = tonos.agua.clone().lerp(tonos.linea, 0.4).multiplyScalar(0.5);
      const cPuerta = lin(COL.tierra_alta).lerp(tonos.asfalto, 0.35).multiplyScalar(0.75);
      const cTronco = lin(COL.tierra_alta).lerp(tonos.asfalto, 0.4).multiplyScalar(0.7);
      const cHoja = tonos.verde.clone().multiplyScalar(0.8), cHoja2 = tonos.verde.clone().lerp(lin(COL.tierra_media), 0.25).multiplyScalar(0.85);
      const cPorcel = tonos.linea.clone().lerp(tonos.muro, 0.3), cTrafo = tonos.pavimento.clone().lerp(tonos.linea, 0.35);
      const cAgua = tonos.agua.clone().lerp(lin(COL.costa), 0.45).multiplyScalar(oscuro ? 2.4 : 1.35);
      const cRegla = tonos.asfalto.clone().lerp(tonos.linea, 0.15).multiplyScalar(0.6);
      const cLuz = lin(COL.luces), cPiloto = tonos.bien.clone();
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
        const nueva = () => malla.nueva();
        const mats = [], mAgua = [];
        const poner = (acc, op, orden, lista) => { if (!acc.idx.length) return null; const m = new THREE.Mesh(malla.geometria(acc), malla.material(op || {})); m.frustumCulled = false; m.renderOrder = orden || 3; scene.add(m); (lista || mats).push(m.material); return m; };
        const suelo = nueva(), solido = nueva(), techos = nueva(), plantas = nueva(), red = nueva(), equipo = nueva(), vid = nueva(), vidOff = nueva(), marcas = nueva();
        const luces = [];      // [u, v, h, alfa]

        // ================= el predio: grama con faldón, el patio de grava, el camino de acceso
        losa(suelo, PAD.u0, PAD.u1, PAD.v0, PAD.v1, 4, 4, () => HL, (u, v) => cPasto.clone().lerp(cPasto2, ruido(u, v, 18, 3)).multiplyScalar(0.9 + 0.12 * ruido(u, v, 5, 4)));
        const cFaldon = lin(COL.tierra_media).lerp(tonos.arena, 0.3).multiplyScalar(0.7);
        for (const s of [-1, 1]) {
          quad(solido, [[s < 0 ? PAD.u0 : PAD.u1, PAD.v0, 0], [s < 0 ? PAD.u0 : PAD.u1, PAD.v1, 0], [s < 0 ? PAD.u0 : PAD.u1, PAD.v1, HL], [s < 0 ? PAD.u0 : PAD.u1, PAD.v0, HL]], cFaldon, haciaU(s));
          quad(solido, [[PAD.u0, s < 0 ? PAD.v0 : PAD.v1, 0], [PAD.u1, s < 0 ? PAD.v0 : PAD.v1, 0], [PAD.u1, s < 0 ? PAD.v0 : PAD.v1, HL], [PAD.u0, s < 0 ? PAD.v0 : PAD.v1, HL]], cFaldon, haciaV(s));
        }
        losa(suelo, CER.u0, CER.u1, CER.v0, CER.v1, 2, 2, () => HL + 0.04, (u, v) => cGrava.clone().multiplyScalar(0.88 + 0.16 * ruido(u, v, 1.5, 5)));
        losa(suelo, PAD.u0, GATE[1] + 1, ROAD_V - 2.6, ROAD_V + 2.6, 2, 1.3, () => HL + 0.05, (u, v) => cTierra.clone().multiplyScalar(0.86 + 0.16 * ruido(u, v, 2, 6) - (Math.abs(Math.abs(v - ROAD_V) - 1.1) < 0.35 ? 0.1 : 0)));
        losa(suelo, GATE[0] - 0.5, GATE[1] + 0.5, ROAD_V + 2.6, CER.v0, 1.5, 1.5, () => HL + 0.05, (u, v) => cTierra.clone().multiplyScalar(0.9 + 0.12 * ruido(u, v, 2, 7)));

        // ================= la cerca de malla: postes, tubo superior, la malla (rombos insinuados) y el portón abierto
        { const lados = [[CER.u0, CER.v0, CER.u1, CER.v0], [CER.u1, CER.v0, CER.u1, CER.v1], [CER.u1, CER.v1, CER.u0, CER.v1], [CER.u0, CER.v1, CER.u0, CER.v0]];
          const hc = 2.2;
          lados.forEach(([ua, va, ub, vb], k) => {
            const L = Math.hypot(ub - ua, vb - va), n = Math.round(L / 2.5);
            const tramos = k === 0 ? [[ua, GATE[0]], [GATE[1], ub]] : null;
            for (let q = 0; q <= n; q++) { const u = ua + (ub - ua) * q / n, v = va + (vb - va) * q / n;
              if (k === 0 && u > GATE[0] + 0.1 && u < GATE[1] - 0.1) continue;
              twu(solido, u, v, HL, u, v, HL + hc, 0.04, 8, cMetal, cMetalO); }
            const segs = tramos ? tramos.map(([a, b]) => [a, va, b, vb]) : [[ua, va, ub, vb]];
            for (const [a0, b0, a1, b1] of segs) {
              twu(solido, a0, b0, HL + hc, a1, b1, HL + hc, 0.035, 6, cMetal, null);
              twu(solido, a0, b0, HL + 0.15, a1, b1, HL + 0.15, 0.02, 4, cMetal, null);
              // la malla: un velo de alambre (rayas diagonales cortas)
              const LL = Math.hypot(a1 - a0, b1 - b0), du = (a1 - a0) / LL, dv = (b1 - b0) / LL;
              for (let s = 0.3; s < LL; s += 0.6) for (const sg of [-1, 1]) {
                const A = [a0 + du * s, b0 + dv * s], B = [a0 + du * (s + sg * 0.6), b0 + dv * (s + sg * 0.6)];
                if (s + sg * 0.6 < 0 || s + sg * 0.6 > LL) continue;
                twu(solido, A[0], A[1], HL + 0.15, B[0], B[1], HL + hc, 0.008, 3, cMetalO, null);
              }
            }
          });
          // el portón: dos hojas abiertas hacia afuera
          for (const [ue, s] of [[GATE[0], 1], [GATE[1], -1]]) {
            const L = (GATE[1] - GATE[0]) / 2, eu = ue + s * L * Math.cos(1.1), ev = CER.v0 - L * Math.sin(1.1);
            twu(solido, ue, CER.v0, HL + 0.1, eu, ev, HL + 0.1, 0.04, 6, cMetal, null);
            twu(solido, ue, CER.v0, HL + 2.0, eu, ev, HL + 2.0, 0.04, 6, cMetal, null);
            twu(solido, eu, ev, HL + 0.1, eu, ev, HL + 2.0, 0.04, 6, cMetal, null);
            for (let f = 0.25; f < 1; f += 0.25) twu(solido, ue + (eu - ue) * f, CER.v0 + (ev - CER.v0) * f, HL + 0.1, ue + (eu - ue) * f, CER.v0 + (ev - CER.v0) * f, HL + 2.0, 0.015, 4, cMetal, null);
            twu(solido, ue, CER.v0, HL, ue, CER.v0, HL + 2.4, 0.07, 10, cMetal, cMetalO);
          }
        }

        // ================= la caseta de bombeo (cuarto eléctrico)
        { const { u0, u1, v0, v1, h } = CAS, cm = cBlock.clone().multiplyScalar(0.95 + 0.08 * hz(1, 10));
          cw(solido, u0, u1, v0, v1, HL, HL + h, cm, { sinTope: true });
          cw(solido, u0 - 0.06, u1 + 0.06, v0 - 0.06, v1 + 0.06, HL, HL + 0.5, cZocalo, { sinTope: true });
          // las hiladas del block (líneas finas)
          for (let hh = HL + 0.7; hh < HL + h - 0.1; hh += 0.4) {
            quad(marcas, [[u1 + 0.015, v0, hh], [u1 + 0.015, v1, hh], [u1 + 0.015, v1, hh + 0.025], [u1 + 0.015, v0, hh + 0.025]], cm.clone().multiplyScalar(0.8), haciaU(1));
            quad(marcas, [[u0, v0 - 0.015, hh], [u1, v0 - 0.015, hh], [u1, v0 - 0.015, hh + 0.025], [u0, v0 - 0.015, hh + 0.025]], cm.clone().multiplyScalar(0.8), haciaV(-1));
          }
          cw(techos, u0 - 0.35, u1 + 0.35, v0 - 0.35, v1 + 0.35, HL + h, HL + h + 0.2, cLosa);
          for (const [a0, a1, b0, b1] of [[u0 - 0.35, u1 + 0.35, v0 - 0.35, v0 - 0.15], [u0 - 0.35, u1 + 0.35, v1 + 0.15, v1 + 0.35], [u0 - 0.35, u0 - 0.15, v0 - 0.35, v1 + 0.35], [u1 + 0.15, u1 + 0.35, v0 - 0.35, v1 + 0.35]])
            cw(techos, a0, a1, b0, b1, HL + h + 0.2, HL + h + 0.6, cConcreto, { tope: cConcretoO });
          // el respiradero del techo
          cw(techos, -18.5, -17.3, -1, 0.4, HL + h + 0.2, HL + h + 0.9, cMetal, { tope: cMetalO });
          // la puerta de lámina (hacia el portón) con su marco
          const pu = -17;
          cw(solido, pu - 0.75, pu + 0.75, v0 - 0.08, v0, HL + 0.05, HL + 2.3, cZocalo);
          quad(solido, [[pu - 0.6, v0 - 0.1, HL + 0.05], [pu + 0.6, v0 - 0.1, HL + 0.05], [pu + 0.6, v0 - 0.1, HL + 2.2], [pu - 0.6, v0 - 0.1, HL + 2.2]], cPuerta.clone().lerp(cMetal, 0.4), haciaV(-1));
          for (let hh = HL + 0.4; hh < HL + 2.1; hh += 0.35) quad(marcas, [[pu - 0.55, v0 - 0.12, hh], [pu + 0.55, v0 - 0.12, hh], [pu + 0.55, v0 - 0.12, hh + 0.03], [pu - 0.55, v0 - 0.12, hh + 0.03]], cMetalO, haciaV(-1));
          // ventanas con balcón de hierro: una hacia el pozo y una al lado
          for (const [U, V, s, eje] of [[u1, 0, 1, "u"], [-14.8, v0, -1, "v"]]) {
            const P = eje === "u" ? (dv, dh) => [U + 0.06, V + dv, HL + dh] : (du, dh) => [U + du, V - 0.06, HL + dh];
            const ref = eje === "u" ? haciaU(s) : haciaV(s);
            quad(vid, [P(-0.8, 1.4), P(0.8, 1.4), P(0.8, 2.4), P(-0.8, 2.4)], cVidrio, ref);
            quad(vidOff, [P(-0.8, 1.4), P(0.8, 1.4), P(0.8, 2.4), P(-0.8, 2.4)], cVidrioA, ref);
            for (let k = -2; k <= 2; k++) { const a = P(k * 0.35, 1.4), b = P(k * 0.35, 2.4); twu(solido, a[0], a[1], a[2], b[0], b[1], b[2], 0.025, 4, cMetal, null); }
          }
          // el tablero de arranque afuera (gabinete gris), su piloto y el conduit al motor
          cw(equipo, u1, u1 + 0.35, 2.2, 3.6, HL + 0.9, HL + 2.4, cMetal, { tope: cMetalO });
          quad(marcas, [[u1 + 0.36, 2.25, HL + 1.62], [u1 + 0.36, 3.55, HL + 1.62], [u1 + 0.36, 3.55, HL + 1.65], [u1 + 0.36, 2.25, HL + 1.65]], cMetalO, haciaU(1));
          twu(equipo, u1 + 0.17, 3.0, HL + 0.9, u1 + 0.17, 3.0, HL + 0.25, 0.06, 8, cTuboO, null);
          twu(equipo, u1 + 0.17, 3.0, HL + 0.25, POZO[0] - 1.6, 1.0, HL + 0.25, 0.06, 8, cTuboO, null);
          twu(equipo, POZO[0] - 1.6, 1.0, HL + 0.25, POZO[0] - 1.6, 1.0, HL + 1.6, 0.06, 8, cTuboO, null);
          twu(equipo, POZO[0] - 1.6, 1.0, HL + 1.6, POZO[0] - 0.6, 0.4, HL + 1.6, 0.05, 8, cTuboO, null);
          luces.push([-17, v0 - 0.5, HL + 2.75, 0.85, "caseta"]);
          cw(equipo, -17.25, -16.75, v0 - 0.45, v0, HL + 2.55, HL + 2.8, cHueco);
        }
        // el piloto del tablero (verde con luz, oscuro sin ella): una gema aparte
        const gPil = (() => { const a = nueva(); gema(a, [0, 0, 0], 0.09, 0.09, 0.09, 0, cPiloto, true); return malla.geometria(a); })();
        const mPil = new THREE.Mesh(gPil, malla.material({})); mPil.frustumCulled = false; mPil.renderOrder = 5; mPil.scale.setScalar(M); scene.add(mPil);
        { const P = E(CAS.u1 + 0.4, 2.5, HL + 2.1); mPil.position.set(P[0], P[1], P[2]); }

        // ================= el pozo: base, cabezal, motor vertical con aletas, techo de lámina, la descarga
        const [pu, pv] = POZO, hB = HL + 0.5, hD = hB + 0.9, hM = hD + 1.4;
        { cw(equipo, pu - 1.3, pu + 1.3, pv - 1.3, pv + 1.3, HL, hB, cConcreto, { tope: cConcretoO });
          cilU(equipo, pu, pv, hB, hB + 0.12, 0.62, 20, cMetalO, cMetalO);                      // la brida del ademe
          cilU(equipo, pu, pv, hB + 0.12, hD, 0.46, 20, cMotorO, null);                          // el cabezal de descarga
          cilU(equipo, pu, pv, hD - 0.08, hD + 0.04, 0.62, 20, cMetalO, cMetalO);
          cilU(equipo, pu, pv, hD + 0.04, hM, 0.55, 24, cMotor, null);                           // el motor
          for (let k = 0; k < 18; k++) { const a = TAU * k / 18, c = Math.cos(a), s = Math.sin(a);
            twu(equipo, pu + 0.55 * c, pv + 0.55 * s, hD + 0.12, pu + 0.55 * c, pv + 0.55 * s, hM - 0.1, 0.045, 4, cMotorO, null); }
          cilU(equipo, pu, pv, hM, hM + 0.08, 0.6, 24, cMotorO, null);
          cilU(equipo, pu, pv, hM + 0.08, hM + 0.42, 0.6, 24, cMetal, null, 0.5);               // la tapa del ventilador
          disco(equipo, pu, pv, hM + 0.42, 0.5, 24, cHueco);
          cw(equipo, pu + 0.5, pu + 0.85, pv - 0.25, pv + 0.25, hD + 0.4, hD + 0.85, cMotorO, { tope: cMotor });   // la caja de conexiones
          // el techo de lámina en cuatro postes (de un agua), con sus costillas
          for (const [du, dv] of [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]]) twu(solido, pu + du, pv + dv, HL, pu + du, pv + dv, HL + (du < 0 ? 4.3 : 3.9), 0.07, 10, cMetal, cMetalO);
          const h0 = HL + 4.0, h1 = HL + 4.45;
          quad(techos, [[pu + 2.6, pv - 2.6, h0], [pu + 2.6, pv + 2.6, h0], [pu - 2.6, pv + 2.6, h1], [pu - 2.6, pv - 2.6, h1]], cLamina, [0, 1, 0]);
          quad(techos, [[pu + 2.6, pv - 2.6, h0 - 0.06], [pu + 2.6, pv + 2.6, h0 - 0.06], [pu - 2.6, pv + 2.6, h1 - 0.06], [pu - 2.6, pv - 2.6, h1 - 0.06]], cLaminaO, [0, -1, 0]);
          for (let dv = -2.4; dv <= 2.45; dv += 0.4) quad(techos, [[pu + 2.6, pv + dv - 0.04, h0 + 0.03], [pu + 2.6, pv + dv + 0.04, h0 + 0.03], [pu - 2.6, pv + dv + 0.04, h1 + 0.03], [pu - 2.6, pv + dv - 0.04, h1 + 0.03]], cLaminaO, [0, 1, 0]);
          // el polipasto (viga sobre el motor)
          twu(solido, pu - 2.2, pv, HL + 4.15, pu + 2.2, pv, HL + 3.95, 0.07, 8, cMetalO, null);
          // la descarga: codo, válvula de retención, de compuerta con volante, manómetro, y sale hacia el tanque
          const hT = hB + 0.5;
          twu(red, pu + 0.4, pv, hT, pu + 1.6, pv, hT, 0.2, 14, cTubo, null);
          cw(equipo, pu + 1.6, pu + 2.3, pv - 0.3, pv + 0.3, hT - 0.32, hT + 0.32, cMotorO, { tope: cMotor });       // retención
          twu(red, pu + 2.3, pv, hT, pu + 3.0, pv, hT, 0.2, 14, cTubo, null);
          for (const uu of [pu + 1.6, pu + 2.3, pu + 3.0, pu + 3.8]) cilU(equipo, uu, pv, hT, hT, 0.3, 14, cMetalO, null);
          for (const uu of [pu + 1.6, pu + 2.3, pu + 3.0, pu + 3.8]) twu(equipo, uu - 0.05, pv, hT, uu + 0.05, pv, hT, 0.3, 14, cMetalO, cMetalO);
          cw(equipo, pu + 3.0, pu + 3.8, pv - 0.26, pv + 0.26, hT - 0.3, hT + 0.45, cMotorO, { tope: cMotor });       // compuerta
          twu(equipo, pu + 3.4, pv, hT + 0.45, pu + 3.4, pv, hT + 1.0, 0.04, 6, cMetal, null);
          for (let k = 0; k < 14; k++) { const a0 = TAU * k / 14, a1 = TAU * (k + 1) / 14;                            // el volante
            twu(equipo, pu + 3.4 + 0.32 * Math.cos(a0), pv + 0.32 * Math.sin(a0), hT + 1.0, pu + 3.4 + 0.32 * Math.cos(a1), pv + 0.32 * Math.sin(a1), hT + 1.0, 0.03, 4, cMetalO, null); }
          for (const a of [0, Math.PI / 2]) twu(equipo, pu + 3.4 - 0.32 * Math.cos(a), pv - 0.32 * Math.sin(a), hT + 1.0, pu + 3.4 + 0.32 * Math.cos(a), pv + 0.32 * Math.sin(a), hT + 1.0, 0.02, 4, cMetalO, null);
          twu(equipo, pu + 1.0, pv, hT + 0.2, pu + 1.0, pv, hT + 0.6, 0.025, 6, cMetal, null);                         // manómetro
          twu(equipo, pu + 1.0, pv - 0.04, hT + 0.75, pu + 1.0, pv + 0.04, hT + 0.75, 0.15, 14, cPorcel, cPorcel);
        }

        // ================= el agua que corre (pulsos sobre los tubos): descarga (bomba) y reparto (tanque)
        const DASH = [], dash = nueva();
        const camino = (pts, rr, tipo, vel = 2.2, s0 = 0, conTubo = true) => {
          let s = s0;
          for (let k = 0; k + 1 < pts.length; k++) {
            const [ua, va, ha] = pts[k], [ub, vb, hb] = pts[k + 1], L = Math.hypot(ub - ua, vb - va, hb - ha);
            if (conTubo) {
              twu(red, ua, va, ha, ub, vb, hb, rr, 14, cTubo, null);
              if (k > 0) twu(red, ua - (ub - ua) / L * 0.15, va - (vb - va) / L * 0.15, ha - (hb - ha) / L * 0.15, ua + (ub - ua) / L * 0.15, va + (vb - va) / L * 0.15, ha + (hb - ha) / L * 0.15, rr * 1.25, 14, cTuboO, cTuboO);
            }
            const vert = Math.abs(hb - ha) > 0.5 * L;
            const du = (ub - ua) / (L || 1), dv = (vb - va) / (L || 1), wn = rr * 1.05, n = Math.max(1, Math.floor(L / 1.0));
            for (let q = 0; q < n; q++) {
              const f0 = (q + 0.1) / n, f1 = (q + 0.9) / n;
              const P = (f) => [ua + (ub - ua) * f, va + (vb - va) * f, ha + (hb - ha) * f];
              const A = P(f0), B = P(f1), i0 = dash.pos.length / 3;
              if (vert) {
                // en un tubo vertical, el guion va por la cara que da al pozo y a un lado (dos tiras)
                for (const [eu, ev] of [[-1, 0], [0, -1]]) { const j0 = dash.pos.length / 3;
                  for (const [a, e] of [[A, -1], [B, -1], [B, 1], [A, 1]]) { const Q = E(a[0] + eu * (rr + 0.02) + (ev ? e * wn : 0), a[1] + ev * (rr + 0.02) + (eu ? e * wn : 0), a[2]); dash.pos.push(Q[0], Q[1], Q[2]); dash.col.push(0, 0, 0); }
                  dash.idx.push(j0, j0 + 1, j0 + 2, j0, j0 + 2, j0 + 3); DASH.push({ i0: j0, s: s + L * (q + 0.5) / n, tipo, vel }); }
                continue;
              }
              for (const [a, e] of [[A, -1], [B, -1], [B, 1], [A, 1]]) { const Q = E(a[0] - dv * e * wn, a[1] + du * e * wn, a[2] + rr + 0.02); dash.pos.push(Q[0], Q[1], Q[2]); dash.col.push(0, 0, 0); }
              dash.idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
              DASH.push({ i0, s: s + L * (q + 0.5) / n, tipo, vel });
            }
            s += L;
          }
          return s;
        };
        // la descarga del pozo al tanque (a flor de tierra, en soportes) y la subida por el centro del tanque
        const [tu, tv] = TQ, hP = HL + 0.8;
        const sD = camino([[pu + 3.8, pv, hB + 0.5], [pu + 5.0, pv, hP], [tu - 1.0, tv, hP], [tu, tv, hP], [tu, tv, HL + TQ_H0]], 0.22, "bomba", 2.4);
        for (let u = pu + 7; u < tu - 2; u += 4) { cw(equipo, u - 0.2, u + 0.2, pv - 0.35, pv + 0.35, HL, hP - 0.2, cConcreto, { tope: cConcretoO }); }
        // la bajada del tanque y el reparto hacia la calle
        const hR = HL + 0.45, vR = -1.2;
        const sR = camino([[tu + 1.2, tv + 0.9, HL + TQ_H0], [tu + 1.2, tv + 0.9, hR], [tu + 6, vR, hR], [CALLE_U0, vR, hR], [CALLE_U1 - 2, vR, hR]], 0.2, "reparto", 2.0);
        void sD;
        // las acometidas a cada casa (desde el tubo de la calle)
        CASAS_U.forEach((uc, i) => { for (const s of [-1, 1]) {
          const s0 = sR - (CALLE_U1 - 2 - uc);
          camino([[uc - 1.5, vR, hR], [uc - 1.5, s * (CASA_V - 3.6), HL + 0.3]], 0.09, "reparto", 1.6, s0 + i, true);
          cw(equipo, uc - 1.9, uc - 1.1, s * (CASA_V - 3.9) - 0.3, s * (CASA_V - 3.9) + 0.3, HL, HL + 0.35, cConcreto, { tope: cConcretoO });   // el contador
        } });

        // ================= el tanque elevado
        { const hp = HL + TQ_H0, L = 3.0;
          const pata = [[-L, -L], [L, -L], [L, L], [-L, L]];
          pata.forEach(([du, dv]) => {
            cw(equipo, tu + du * 1.15 - 0.6, tu + du * 1.15 + 0.6, tv + dv * 1.15 - 0.6, tv + dv * 1.15 + 0.6, HL, HL + 0.5, cConcreto, { tope: cConcretoO });
            twu(equipo, tu + du * 1.15, tv + dv * 1.15, HL + 0.5, tu + du, tv + dv, hp, 0.18, 12, cAcero, null);
          });
          const nivelH = [HL + 0.5, HL + 5.3, HL + 10.1, hp];
          for (let k = 0; k < 4; k++) {
            const [a, b] = [pata[k], pata[(k + 1) % 4]];
            const at = (P, f) => { const s = 1.15 - 0.15 * (f - HL - 0.5) / (hp - HL - 0.5); return [tu + P[0] * s, tv + P[1] * s, f]; };
            for (let j = 0; j < 3; j++) {
              const h0 = nivelH[j], h1 = nivelH[j + 1], A0 = at(a, h0), B0 = at(b, h0), A1 = at(a, h1), B1 = at(b, h1);
              twu(equipo, A0[0], A0[1], h0, B1[0], B1[1], h1, 0.05, 6, cAcero, null);
              twu(equipo, B0[0], B0[1], h0, A1[0], A1[1], h1, 0.05, 6, cAcero, null);
              if (j > 0) twu(equipo, A0[0], A0[1], h0, B0[0], B0[1], h0, 0.08, 8, cAcero, null);
            }
          }
          // la plataforma con baranda
          cw(equipo, tu - TQ_R - 0.9, tu + TQ_R + 0.9, tv - TQ_R - 0.9, tv + TQ_R + 0.9, hp, hp + 0.25, cAcero, { tope: cMetalO });
          { const R = TQ_R + 0.8, n = 28;
            for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n;
              twu(equipo, tu + R * Math.cos(a0), tv + R * Math.sin(a0), hp + 1.3, tu + R * Math.cos(a1), tv + R * Math.sin(a1), hp + 1.3, 0.035, 4, cMetal, null);
              if (i % 2 === 0) twu(equipo, tu + R * Math.cos(a0), tv + R * Math.sin(a0), hp + 0.25, tu + R * Math.cos(a0), tv + R * Math.sin(a0), hp + 1.3, 0.03, 4, cMetal, null); } }
          // el tanque: cuerpo con anillos, techo cónico, escotilla y respiradero
          cilU(equipo, tu, tv, hp + 0.25, HL + TQ_H1, TQ_R, 32, cTanque, null);
          for (let hh = hp + 1.2; hh < HL + TQ_H1; hh += 1.25) cilU(equipo, tu, tv, hh, hh + 0.08, TQ_R + 0.04, 32, cTanqueO, null);
          cilU(equipo, tu, tv, HL + TQ_H1, HL + TQ_H1 + 1.6, TQ_R + 0.15, 32, cTanqueO, null, 0.25);
          cilU(equipo, tu, tv, HL + TQ_H1 + 1.6, HL + TQ_H1 + 2.1, 0.25, 12, cMetal, cMetalO);
          // la escalera por una pata (largueros y peldaños) y por el tanque
          const lu = tu - L - 0.6, lv = tv - L - 0.6;
          for (const dv of [-0.25, 0.25]) twu(equipo, lu - 0.4, lv + dv, HL, lu, lv + dv, hp, 0.03, 4, cMetal, null);
          for (let hh = HL + 0.35; hh < hp; hh += 0.35) { const f = (hh - HL) / (hp - HL); twu(equipo, lu - 0.4 + 0.4 * f, lv - 0.25, hh, lu - 0.4 + 0.4 * f, lv + 0.25, hh, 0.02, 3, cMetal, null); }
          const la = 1.25 * Math.PI, lr = TQ_R + 0.05, lu2 = tu + lr * Math.cos(la), lv2 = tv + lr * Math.sin(la);
          for (const d of [-0.25, 0.25]) twu(equipo, lu2 - Math.sin(la) * d, lv2 + Math.cos(la) * d, hp + 0.25, lu2 - Math.sin(la) * d, lv2 + Math.cos(la) * d, HL + TQ_H1 + 0.6, 0.03, 4, cMetal, null);
          for (let hh = hp + 0.6; hh < HL + TQ_H1 + 0.5; hh += 0.35) twu(equipo, lu2 - Math.sin(la) * 0.25, lv2 + Math.cos(la) * 0.25, hh, lu2 + Math.sin(la) * 0.25, lv2 - Math.cos(la) * 0.25, hh, 0.02, 3, cMetal, null);
        }
        // la regla del nivel (dos caras: hacia el pozo y hacia −v): el fondo oscuro y la franja que sube (malla aparte, escalada)
        const reglas = [];
        const hN0 = HL + TQ_H0 + 0.6, hN1 = HL + TQ_H1 - 0.4;
        for (const ang of [Math.PI, 1.5 * Math.PI]) {
          const R = TQ_R + 0.06, cu = tu + R * Math.cos(ang), cv = tv + R * Math.sin(ang), tx = -Math.sin(ang), ty = Math.cos(ang);
          const ref = [Math.cos(ang) * ux - Math.sin(ang) * uy, 0.05, -(Math.cos(ang) * uy + Math.sin(ang) * ux)];
          quad(marcas, [[cu - tx * 0.55, cv - ty * 0.55, hN0 - 0.15], [cu + tx * 0.55, cv + ty * 0.55, hN0 - 0.15], [cu + tx * 0.55, cv + ty * 0.55, hN1 + 0.15], [cu - tx * 0.55, cv - ty * 0.55, hN1 + 0.15]], cRegla, ref);
          for (let k = 1; k < 5; k++) { const hh = hN0 + (hN1 - hN0) * k / 5; quad(marcas, [[cu - tx * 0.62, cv - ty * 0.62, hh - 0.03], [cu - tx * 0.4, cv - ty * 0.4, hh - 0.03], [cu - tx * 0.4, cv - ty * 0.4, hh + 0.03], [cu - tx * 0.62, cv - ty * 0.62, hh + 0.03]], cMetal, ref); }
          const a = nueva(), R2 = R + 0.03, c2u = tu + R2 * Math.cos(ang), c2v = tv + R2 * Math.sin(ang);
          const P0 = E(c2u, c2v, hN0);
          const loc = (u, v, h) => { const Q = E(u, v, h); return [Q[0] - P0[0], Q[1] - P0[1], Q[2] - P0[2]]; };
          cara(a, [loc(c2u - tx * 0.38, c2v - ty * 0.38, hN0), loc(c2u + tx * 0.38, c2v + ty * 0.38, hN0), loc(c2u + tx * 0.38, c2v + ty * 0.38, hN0 + 1), loc(c2u - tx * 0.38, c2v - ty * 0.38, hN0 + 1)], cAgua, ref);
          const m = new THREE.Mesh(malla.geometria(a), malla.material({ desfase: 4 })); m.frustumCulled = false; m.renderOrder = 5; scene.add(m); mAgua.push(m.material);
          m.position.set(P0[0], P0[1], P0[2]);
          reglas.push(m);
        }

        // ================= el transformador de poste y la línea que llega
        { const [tru, trv] = TR, hp = HL + 11;
          const poste = (u, v, h, cruz) => {
            cilU(solido, u, v, HL, h, 0.2, 12, cConcreto, cConcretoO, 0.13);
            for (const hc of cruz) { cw(solido, u - 0.08, u + 0.08, v - 1.2, v + 1.2, hc - 0.12, hc, cConcretoO);
              for (const dv of [-1.0, 0, 1.0]) { cilU(solido, u, v + dv, hc, hc + 0.3, 0.07, 8, cPorcel, cPorcel); } }
          };
          poste(tru, trv, hp, [hp - 0.4]);
          // los cortacircuitos y la plataforma con tres transformadores
          cw(solido, tru - 0.08, tru + 0.08, trv - 1.0, trv + 1.0, hp - 1.6, hp - 1.45, cConcretoO);
          for (const dv of [-0.8, 0, 0.8]) twu(solido, tru + 0.05, trv + dv, hp - 1.45, tru + 0.05, trv + dv, hp - 0.95, 0.05, 6, cPorcel, null);
          cw(solido, tru + 0.15, tru + 1.3, trv - 1.4, trv + 1.4, HL + 6.0, HL + 6.12, cMetalO);
          for (const dv of [-0.9, 0, 0.9]) {
            cilU(solido, tru + 0.75, trv + dv, HL + 6.12, HL + 7.2, 0.36, 16, cTrafo, cTrafo.clone().multiplyScalar(0.8));
            for (let hh = HL + 6.3; hh < HL + 7.1; hh += 0.25) cilU(solido, tru + 0.75, trv + dv, hh, hh + 0.05, 0.39, 16, cTrafo.clone().multiplyScalar(0.85), null);
            cilU(solido, tru + 0.75, trv + dv, HL + 7.2, HL + 7.45, 0.05, 8, cPorcel, cPorcel);
            twu(solido, tru + 0.75, trv + dv, HL + 7.45, tru + 0.05, trv + dv * 0.9, hp - 1.45, 0.012, 3, cHueco, null);
          }
          // la bajada en conduit a la caseta (por el poste y enterrada, asoma junto a la caseta)
          twu(solido, tru - 0.25, trv, HL + 5.9, tru - 0.25, trv, HL, 0.06, 8, cTuboO, null);
          twu(solido, CAS.u1 - 0.5, CAS.v1 + 0.1, HL, CAS.u1 - 0.5, CAS.v1 + 0.1, HL + 2.6, 0.06, 8, cTuboO, null);
          // la línea: dos postes más hacia el borde y tres conductores con catenaria
          const P2 = [-22, 25], P3 = [-35, 34];
          poste(P2[0], P2[1], hp, [hp - 0.4]); poste(P3[0], P3[1], hp, [hp - 0.4]);
          const vano = (A, B) => { for (const dv of [-1.0, 0, 1.0]) {
            const n = 10, pts = [];
            for (let i = 0; i <= n; i++) { const f = i / n; pts.push([A[0] + (B[0] - A[0]) * f, A[1] + dv + (B[1] - A[1]) * f, hp - 0.1 - 0.9 * 4 * f * (1 - f)]); }
            for (let i = 0; i < n; i++) twu(solido, ...pts[i], ...pts[i + 1], 0.02, 3, cHueco, null);
          } };
          vano(TR, P2); vano(P2, P3);
          // la línea sigue fuera del predio (un tramo corto)
          vano(P3, [-48, 41]);
        }

        // ================= la calle del sector y sus casas (block, losa, tinaco), banquetas y faroles
        losa(suelo, CALLE_U0, CALLE_U1, -3.2, 3.2, 2, 1.6, () => HL + 0.05, (u, v) => cCalle.clone().multiplyScalar(0.9 + 0.1 * ruido(u, v, 4, 8)));
        for (const s of [-1, 1]) losa(suelo, CALLE_U0, CALLE_U1, s < 0 ? -5 : 3.2, s < 0 ? -3.2 : 5, 2, 1.8, () => HL + 0.15, () => cBanq);
        losa(suelo, tu + 4, CALLE_U0, -2.2, 2.2, 3, 2.2, () => HL + 0.04, (u, v) => cTierra.clone().multiplyScalar(0.9 + 0.1 * ruido(u, v, 3, 9)));
        const casas = [];
        CASAS_U.forEach((uc, i) => { for (const s of [-1, 1]) casas.push({ uc, s, i: casas.length }); });
        casas.forEach(({ uc, s, i }) => {
          const w = 8 + 1.4 * hz(i, 20), d = 6.5 + 1.5 * hz(i, 21), dos = hz(i, 22) < 0.3, h = dos ? 5.6 : 2.9 + 0.3 * hz(i, 23);
          const cm = cMuros[Math.floor(hz(i, 24) * cMuros.length)].clone().multiplyScalar(0.94 + 0.1 * hz(i, 25));
          const vf = s * (CASA_V - 3.4), vt = vf + s * d;
          cw(solido, uc - w / 2, uc + w / 2, vf, vt, HL, HL + h, cm, { tope: cLosa });
          cw(solido, uc - w / 2 - 0.04, uc + w / 2 + 0.04, vf - 0.04 * s, vt + 0.04 * s, HL, HL + 0.45, cZocalo, { sinTope: true });
          cw(techos, uc - w / 2 - 0.12, uc + w / 2 + 0.12, vf - s * 0.12, vt + s * 0.12, HL + h, HL + h + 0.15, cLosa);
          if (dos) cw(techos, uc - w / 2 - 0.12, uc + w / 2 + 0.12, vf - s * 0.12, vt + s * 0.12, HL + 2.8, HL + 2.95, cLosa);
          // el tinaco en la azotea y su base
          const tcu = uc + (hz(i, 26) - 0.5) * (w - 2.4), tcv = vt - s * 1.3;
          cw(techos, tcu - 0.7, tcu + 0.7, tcv - 0.7, tcv + 0.7, HL + h + 0.15, HL + h + 0.45, cConcreto);
          cilU(techos, tcu, tcv, HL + h + 0.45, HL + h + 1.65, 0.6, 16, cHueco.clone().lerp(tonos.secundario, 0.35), null, 0.55);
          disco(techos, tcu, tcv, HL + h + 1.65, 0.55, 16, cHueco.clone().lerp(tonos.secundario, 0.25));
          // la puerta y las ventanas de la fachada (de noche, la mayoría encendidas: se apagan con la luz)
          const fv = vf - s * 0.03, pu2 = uc + (hz(i, 27) - 0.5) * (w - 3);
          quad(solido, [[pu2 - 0.5, fv, HL + 0.05], [pu2 + 0.5, fv, HL + 0.05], [pu2 + 0.5, fv, HL + 2.1], [pu2 - 0.5, fv, HL + 2.1]], cPuerta, haciaV(-s));
          const pisos = dos ? [HL + 1.0, HL + 3.8] : [HL + 1.0];
          pisos.forEach((h0, kp) => {
            for (const uu of [uc - w / 2 + 1.4, uc + w / 2 - 1.4]) {
              if (kp === 0 && Math.abs(uu - pu2) < 1.3) continue;
              const enc = noche && hz(i * 7 + kp * 3 + (uu > uc ? 1 : 0), 28) < 0.78, V = fv - s * 0.1;
              cw(solido, uu - 0.72, uu + 0.72, fv, fv - s * 0.08, h0 - 0.08, h0 + 1.22, cZocalo);
              const Q = [[uu - 0.6, V, h0], [uu + 0.6, V, h0], [uu + 0.6, V, h0 + 1.1], [uu - 0.6, V, h0 + 1.1]];
              if (enc) { quad(vid, Q, cVidrio, haciaV(-s)); quad(vidOff, Q, cVidrioA, haciaV(-s)); } else quad(solido, Q, cVidrioA, haciaV(-s));
              for (const dd of [-0.3, 0, 0.3]) quad(solido, [[uu + dd - 0.025, V - s * 0.02, h0], [uu + dd + 0.025, V - s * 0.02, h0], [uu + dd + 0.025, V - s * 0.02, h0 + 1.1], [uu + dd - 0.025, V - s * 0.02, h0 + 1.1]], cMetal, haciaV(-s));
            }
          });
          // un árbol en algunos patios de atrás
          if (hz(i, 29) < 0.6) { const ua = uc + (hz(i, 30) - 0.5) * 6, va = vt + s * (2.5 + 1.5 * hz(i, 31)), ht = 2.4 + 1.6 * hz(i, 32), rc = 1.8 + 1.0 * hz(i, 33);
            twu(plantas, ua, va, HL, ua, va, HL + ht, 0.18, 8, cTronco, null);
            gema(plantas, E(ua, va, HL + ht + rc * 0.5), rc * M, rc * 0.8 * M, rc * M, hz(i, 34) * TAU, (hz(i, 35) < 0.5 ? cHoja : cHoja2).clone().multiplyScalar(0.9 + 0.2 * hz(i, 36)), true); }
        });
        // los faroles de la calle y la lámpara del pozo
        for (const [u, s] of [[50, -1], [70, 1], [88, -1]]) {
          const v = s * 4.6;
          twu(solido, u, v, HL + 0.15, u, v, HL + 6, 0.08, 10, cMetal, cHueco);
          twu(solido, u, v, HL + 6, u, v - s * 1.2, HL + 6.1, 0.05, 6, cMetal, null);
          cw(solido, u - 0.2, u + 0.2, v - s * 1.45, v - s * 1.0, HL + 5.85, HL + 6.1, cHueco);
          luces.push([u, v - s * 1.2, HL + 5.8, 0.85, "calle"]);
        }
        { const lu = 7, lv = -9;
          twu(solido, lu, lv, HL, lu, lv, HL + 6.5, 0.08, 10, cMetal, cHueco);
          twu(solido, lu, lv, HL + 6.5, lu - 1.3, lv + 1.0, HL + 6.6, 0.05, 6, cMetal, null);
          cw(solido, lu - 1.55, lu - 1.05, lv + 0.8, lv + 1.2, HL + 6.35, HL + 6.6, cHueco);
          luces.push([lu - 1.3, lv + 1.0, HL + 6.3, 1.0, "pozo"]); }
        // árboles sueltos en el predio (lejos de la línea y del tanque)
        for (let i = 0; i < 18; i++) {
          const zona = i % 3;
          const u = zona === 0 ? -34 + 6 * hz(i, 40) : zona === 1 ? 2 + 30 * hz(i, 41) : -30 + 40 * hz(i, 42);
          const v = zona === 0 ? -12 + 20 * hz(i, 43) : zona === 1 ? (hz(i, 44) < 0.5 ? -1 : 1) * (22 + 12 * hz(i, 45)) : -36 + 6 * hz(i, 46);
          if (Math.hypot(u - TR[0], v - TR[1]) < 6 || (u > CER.u0 - 1 && u < CER.u1 + 1 && v > CER.v0 - 1 && v < CER.v1 + 1) || Math.abs(v - ROAD_V) < 4) continue;
          const ht = 3 + 3 * hz(i, 47), rc = 2.2 + 1.5 * hz(i, 48);
          twu(plantas, u, v, HL, u, v, HL + ht, 0.22, 8, cTronco, null);
          gema(plantas, E(u, v, HL + ht + rc * 0.5), rc * M, rc * 0.85 * M, rc * M, hz(i, 49) * TAU, (hz(i, 50) < 0.5 ? cHoja : cHoja2).clone().multiplyScalar(0.85 + 0.25 * hz(i, 51)), true);
        }

        // ================= las mallas fijas
        poner(suelo, { desfase: 2 }, 2);
        poner(marcas, { desfase: 3 }, 3);
        poner(solido, { desfase: 1 }, 3);
        poner(techos, {}, 3);
        poner(plantas, {}, 3);
        poner(equipo, {}, 3);
        poner(red, {}, 4, mAgua);
        const mVid = poner(vid, { desfase: 3 }, 4, []), mVidOff = poner(vidOff, { desfase: 3 }, 4, []);
        const gDash = malla.geometria(dash), matDash = malla.material({ desfase: 4 });
        const mDash = new THREE.Mesh(gDash, matDash); mDash.frustumCulled = false; mDash.renderOrder = 5; scene.add(mDash); mAgua.push(matDash);
        const colDash = gDash.attributes.color.array;
        const lTop = sombra(0, 1, 0), cFondo = cTubo.clone().multiplyScalar(lTop), cFlujo = cAgua.clone().multiplyScalar(lTop);

        // ================= el ventilador del motor (gira con luz): aspas bajo la rejilla, malla aparte
        const gVen = (() => { const a = nueva();
          for (let k = 0; k < 5; k++) { const a0 = TAU * k / 5;
            tubo(a, [0, 0, 0], [0.42 * Math.cos(a0), 0, 0.42 * Math.sin(a0)], 0.07, 4, cMetal, null); }
          tubo(a, [0, -0.03, 0], [0, 0.06, 0], 0.12, 12, cMetalO, cMetalO);
          const g = malla.geometria(a); g.scale(M, M, M); return g; })();
        const mVen = new THREE.Mesh(gVen, malla.material({})); mVen.frustumCulled = false; mVen.renderOrder = 4; scene.add(mVen); mats.push(mVen.material);
        { const P = E(pu, pv, hM + 0.46); mVen.position.set(P[0], P[1], P[2]); }
        // la rejilla sobre el ventilador (fija)
        { const a = nueva();
          for (let k = -4; k <= 4; k++) twu(a, pu + k * 0.11, pv - Math.sqrt(Math.max(0, 0.25 - (k * 0.11) ** 2)), hM + 0.56, pu + k * 0.11, pv + Math.sqrt(Math.max(0, 0.25 - (k * 0.11) ** 2)), hM + 0.56, 0.012, 3, cMetalO, null);
          poner(a, {}, 5); }

        // ================= la gente: el operario de pie junto a la caseta, el que llega por el camino, vecinos en la calle
        const NP = clamp(p.personas | 0, 0, 4);
        const camisas = [tonos.secundario.clone(), tonos.medio.clone(), tonos.bien.clone(), lin(COL.costa).multiplyScalar(0.85), tonos.mal.clone()];
        const RUTA = [[-34, ROAD_V + 0.8], [(GATE[0] + GATE[1]) / 2, ROAD_V + 0.8], [(GATE[0] + GATE[1]) / 2, CER.v0 + 2.5], [-12.4, -7.6]];
        const rutaL = []; { let s = 0; rutaL.push(0); for (let k = 1; k < RUTA.length; k++) { s += Math.hypot(RUTA[k][0] - RUTA[k - 1][0], RUTA[k][1] - RUTA[k - 1][1]); rutaL.push(s); } }
        const GENTE = [["fijo", -15.2, -6.9, 1, 0.4, "de_pie"], ["llega"], ["calle", 0.2, 1.1, 1], ["calle", 0.7, 0.9, -1]].slice(0, NP);
        const flP = NP ? ctx.flota("persona", NP, { tamano: K * 1.25, lev: 0, orden: 6, semilla: p.semilla % 991, color: (i) => camisas[(i + p.semilla) % camisas.length],
          pose: (i) => GENTE[i][0] === "fijo" ? GENTE[i][5] : GENTE[i][0] === "calle" ? "caminar" : null }) : null;

        // ================= las luces de noche (lámparas y faroles): puntos que brillan y sus charcos de luz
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
        let mCh = null;
        if (noche) { const ch = nueva();
          luces.forEach(([u, v, h]) => { const q = ch.pos.length / 3, R = Math.min(8, h * 1.3), n = 18, c0 = cLuz.clone().multiplyScalar(0.14), hh = HL + 0.2;
            const C = E(u, v, hh); ch.pos.push(C[0], C[1], C[2]); ch.col.push(c0.r, c0.g, c0.b);
            for (let i = 0; i < n; i++) { const P = E(u + R * Math.cos(TAU * i / n), v + R * Math.sin(TAU * i / n), hh); ch.pos.push(P[0], P[1], P[2]); ch.col.push(0, 0, 0); }
            for (let i = 0; i < n; i++) ch.idx.push(q, q + 1 + i, q + 1 + ((i + 1) % n)); });
          mCh = new THREE.Mesh(malla.geometria(ch), malla.material({ aditivo: true, desfase: 5 })); mCh.frustumCulled = false; mCh.renderOrder = 5; scene.add(mCh); }

        return { id: p.id, K, M, r, ux, uy, E, W, mats, mAgua, vidrio: mVid ? mVid.material : null, mVid, mVidOff, BV: noche ? 1.7 : 1.0,
          DASH, colDash, gDash, cFondo, cFlujo, reglas, hN0, hN1, mVen, mPil, gP, aP, luces, mCh, matP, noche, flP, GENTE, RUTA, rutaL,
          para: p.para_desde, vuelve: p.vuelve_desde, vac: p.vaciado_s };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.3 * kb;
        for (const m of s.mAgua) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.6 * kb;
        // ---- ¿hay luz? (sin para_desde, siempre; con vuelve_desde, otra vez desde ahí)
        const P = s.para, V = s.vuelve, hayP = P !== null && P !== undefined, hayV = hayP && V !== null && V !== undefined && V > P;
        const luz = !hayP || t < P || (hayV && t >= V);
        // el giro del ventilador: integral de la velocidad (frena en 2 s, arranca en 2 s)
        const w = 9.0, d = 2.0;
        let ang;
        if (!hayP || t < P) ang = w * t;
        else { const x = Math.min(t - P, d); ang = w * (P + x - x * x / (2 * d));
          if (hayV && t >= V) { const y = t - V; ang += y < d ? w * y * y / (2 * d) : w * (d / 2 + (y - d)); } }
        s.mVen.rotation.set(0, ang + s.r, 0);
        // la bomba: amplitud de los pulsos de la descarga (rampa de 0.6 s)
        const kB = !hayP ? 1 : t < P ? 1 : hayV && t >= V ? clamp((t - V) / 0.6, 0, 1) : clamp(1 - (t - P) / 0.6, 0, 1);
        // el nivel del tanque (ilustrativo): lleno con luz, se vacía en vaciado_s sin ella, vuelve a llenarse
        const LL = 0.82, L0 = 0.06, vac = Math.max(0, s.vac);
        let nivel = LL + 0.03 * Math.sin(t * 0.7);
        if (hayP && t >= P) {
          const nP = LL + 0.03 * Math.sin(P * 0.7), baja = (x) => vac > 0 ? nP - (nP - L0) * clamp(x / vac, 0, 1) : L0;
          nivel = baja(t - P);
          if (hayV && t >= V) { const nV = baja(V - P), f = clamp((t - V) / Math.max(4, vac * 1.5), 0, 1); nivel = nV + (LL - nV) * (f * f * (3 - 2 * f)); }
        }
        const kR = clamp((nivel - L0) / 0.2, 0, 1);
        for (const m of s.reglas) m.scale.set(1, Math.max(1e-3, nivel * (s.hN1 - s.hN0)), 1);
        // ---- el agua que corre: pulsos azules (descarga con la bomba; reparto mientras el tanque tenga agua)
        for (const D of s.DASH) {
          const amp = D.tipo === "bomba" ? kB : kR;
          const f = (((D.s / 6 - t * D.vel / 6) % 1) + 1) % 1, a = amp * (0.3 + 0.7 * Math.pow(0.5 + 0.5 * Math.cos(2 * Math.PI * f), 3));
          const c0 = s.cFondo, c1 = s.cFlujo;
          const rr = c0.r + (c1.r - c0.r) * a, gg = c0.g + (c1.g - c0.g) * a, bb = c0.b + (c1.b - c0.b) * a;
          for (let j = 0; j < 4; j++) { const o = (D.i0 + j) * 3; s.colDash[o] = rr; s.colDash[o + 1] = gg; s.colDash[o + 2] = bb; }
        }
        s.gDash.attributes.color.needsUpdate = true;
        // ---- las luces: lámparas, faroles, ventanas y el piloto, con la luz
        for (let j = 0; j < s.luces.length; j++) s.aP[j * 2] = s.noche && luz ? s.luces[j][3] : 0;
        s.gP.attributes.aK.needsUpdate = true;
        if (s.mCh) s.mCh.visible = luz;
        if (s.mVid) s.mVid.visible = luz;
        if (s.mVidOff) s.mVidOff.visible = !luz;
        if (s.vidrio) s.vidrio.uniforms.uBrillo.value = s.BV * (1 + 0.2 * kb);
        s.mPil.visible = luz;
        // ---- la gente
        if (s.flP) {
          const dirW = (du, dv) => [du * s.ux - dv * s.uy, du * s.uy + dv * s.ux];
          s.GENTE.forEach((g, i) => {
            if (g[0] === "fijo") { const [x, y] = s.W(g[1], g[2]), [dx, dy] = dirW(g[3], g[4]); s.flP.poner(i, x, y, dx, dy, 1, 0, 0); }
            else if (g[0] === "llega") {
              const v = 1.3, Ltot = s.rutaL[s.rutaL.length - 1], q = Math.min(Ltot, Math.max(0, t) * v);
              let k = 1; while (k < s.RUTA.length - 1 && s.rutaL[k] < q) k++;
              const A = s.RUTA[k - 1], B = s.RUTA[k], f = (q - s.rutaL[k - 1]) / Math.max(1e-6, s.rutaL[k] - s.rutaL[k - 1]);
              const u = A[0] + (B[0] - A[0]) * f, vv = A[1] + (B[1] - A[1]) * f, L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1;
              const llego = q >= Ltot;
              const [x, y] = s.W(u, vv), [dx, dy] = llego ? dirW(1, 0.6) : dirW((B[0] - A[0]) / L, (B[1] - A[1]) / L);
              s.flP.poner(i, x, y, dx, dy, 1, 0, llego ? 0 : v);
            } else {
              const T = 50 / g[2], f = (((t / T + g[1]) % 1) + 1) % 1, u = g[3] > 0 ? CALLE_U0 + 1 + 50 * f : CALLE_U1 - 1 - 50 * f, vv = g[3] * 4.1;
              const [x, y] = s.W(u, vv), [dx, dy] = dirW(g[3], 0); s.flP.poner(i, x, y, dx, dy, 1, 0, g[2]);
            }
          });
          s.flP.listo();
        }
        s.matP.uniforms.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
