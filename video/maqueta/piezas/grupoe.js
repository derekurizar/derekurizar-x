// Pieza «grupoe» (ficha: grupoe.json; reglas: scripts/maqueta_tipos/grupoe.py): el escenario de un GRUPO E GENÉRICO de las
// tierras bajas mayas (esquema; ninguna medida afirmada salvo la plataforma de ≈ 5 m sobre la plaza). Centrada en `lugar`
// (el centro de la plaza) y orientada por `rumbo` (u: hacia el ORIENTE del conjunto; v: hacia su NORTE). Metros × `tamano`
// en planta; las alturas no escalan.
// - La PIRÁMIDE al poniente: radial, cuatro cuerpos escalonados de estuco claro (sin pintura) con su moldura, una
//   escalinata remetida por lado (la muesca se lee en planta) y mascarones de estuco GENÉRICOS a los lados de cada
//   escalinata (un panel con ceja, ojos hundidos, nariz y orejeras; sin iconografía). Su cima, plana, es el punto de vista.
// - La PLAZA: un piso de estuco gastado con parches de pasto, con su escalón; una ESTELA lisa en pie al pie de la
//   escalinata del oriente.
// - La PLATAFORMA al oriente: alargada de norte a sur, 5 m sobre la plaza, con su escalinata hacia la plaza. Encima, los
//   TRES TEMPLOS (norte, central, sur; genéricos, sin alto ni separación afirmados): basamento de dos cuerpos con su
//   escalinata al poniente y un cuarto con su vano y su techo. FASE «templos» (ctx.fase(id, "templos"), 0–1; la fase
//   manda; sin evento, el parámetro `templos`, que por `epoca` es 0 en el Preclásico y 1 en el Clásico): suben de la
//   plataforma uno tras otro (norte, central, sur), con su peso (kit animar).
// - La SELVA baja de Petén alrededor (`selva`): un dosel en grumos hasta un horizonte llano (también al oriente), con
//   claros según `densidad_selva`, copas emergentes, árboles de orilla con el tronco a la vista, palmas y matas.
// - Con vida (puro de t): guacamayas rojas que vuelan en círculo sobre el dosel (no sobre la plaza) y un pavo ocelado que
//   camina y picotea en la orilla del claro (nunca en la plaza); de noche, luciérnagas en la orilla. Sin personas.
// Publica MAQ.GRUPOE.piezas[id] = {W2, E, estado()} (estado: {templos}). Sin colores escritos; sin texto en el 3D.
(function (MAQ) {
  const UP = -40, NCP = 4, DZP = 2.75, BP0 = 15, PASO_P = 2.6, TALUD_P = 1.4;        // = grupoe.py
  const UPL = 36, BWL = 11, TWL = 8.5, BLL = 44, TLL = 41.5, HPL = 5, HPZ = 0.25, PLAZA_U = [-62, 52], PLAZA_V = 50, VT = 30, DOSEL = 21;
  const WS = 3.0, US0 = 13.5;            // medio ancho de la escalinata de la pirámide; dónde arranca (u, desde el centro, × T)
  MAQ.GRUPOE = MAQ.GRUPOE || { piezas: {} };

  function hS(T, u, v) {               // = grupoe.py → hS
    let z = 0;
    if (u >= PLAZA_U[0] * T && u <= PLAZA_U[1] * T && Math.abs(v) <= PLAZA_V * T) z = HPZ;
    for (let j = 0; j < NCP; j++) {
      const b = (BP0 - PASO_P * j) * T, t = b - TALUD_P * T, z0 = DZP * j, z1 = DZP * (j + 1), d = Math.max(Math.abs(u - UP * T), Math.abs(v));
      if (d <= t) z = Math.max(z, z1); else if (d <= b) z = Math.max(z, z1 - (z1 - z0) * (d - t) / (b - t));
    }
    const fu = Math.max(0, Math.abs(u - UPL * T) - TWL * T) / ((BWL - TWL) * T), fv = Math.max(0, Math.abs(v) - TLL * T) / ((BLL - TLL) * T), f = Math.max(fu, fv);
    if (f <= 1) z = Math.max(z, f > 0 ? HPZ + (HPL - HPZ) * (1 - f) : HPL);
    return z;
  }

  MAQ.PIEZAS.grupoe = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia, TAU = 2 * Math.PI;
      const plano = ES.modo === 4;
      // ---- los tonos (todos del estilo). `contraste` (0–1, SOLO en el estilo plano, donde todo es del color del fondo):
      // la piedra (plaza, plataforma, pirámide y templos) sube hacia la línea clara del estilo y la selva baja hacia el
      // fondo, para que las líneas de visión y el disco del sol se separen. Con 0, o en otro estilo, los de siempre.
      const tonosDe = (CT) => {
        const cHoja = tonos.verde.clone().lerp(tonos.campo2, 0.35).multiplyScalar((dia ? 0.78 : oscuro ? 1.25 : 0.9) * (1 - 0.5 * CT));
        const cHoja2 = tonos.bien.clone().lerp(tonos.campo, 0.55).multiplyScalar((dia ? 0.72 : oscuro ? 0.75 : 0.8) * (1 - 0.5 * CT));
        const cHueco = cHoja.clone().multiplyScalar(0.55);
        const cEstuco = tonos.arena.clone().lerp(tonos.muro, 0.25).lerp(tonos.pavimento, 0.1).multiplyScalar(oscuro ? 1.1 : 1.08).lerp(tonos.linea, 0.5 * CT);
        const cMancha = cEstuco.clone().lerp(tonos.linea, 0.18 * (1 - CT)).multiplyScalar(0.84 + 0.08 * CT);
        const cPiedra = tonos.muro.clone().lerp(tonos.arena, 0.4).multiplyScalar(oscuro ? 1.05 : 0.9).lerp(tonos.linea, 0.35 * CT);
        const cMusgo = tonos.verde.clone().lerp(tonos.campo2, 0.5).multiplyScalar(0.8 * (1 - 0.3 * CT));
        const cTierra = lin(COL.tierra_media).lerp(tonos.arena, 0.45).multiplyScalar((oscuro ? 0.9 : 0.82) * (1 - 0.3 * CT));
        const cPasto = tonos.campo.clone().lerp(tonos.campo2, 0.4).multiplyScalar(1 - 0.25 * CT);
        const cHondo = cEstuco.clone().multiplyScalar(0.42).lerp(tonos.linea, 0.3 * (1 - CT));
        const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.55) : tonos.linea.clone().lerp(tonos.arena, 0.35);
        const cPalma = tonos.bien.clone().lerp(tonos.campo, 0.35).multiplyScalar((oscuro ? 0.85 : 0.82) * (1 - 0.45 * CT));
        return { cHoja, cHoja2, cHueco, cEstuco, cMancha, cPiedra, cMusgo, cTierra, cPasto, cHondo, cTronco, cPalma };
      };
      const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const liso = (a, b, x) => { const v = clamp((x - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
      const AN = MAQ.ANIMAR;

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
        const cr = Math.cos(rot), sr = Math.sin(rot), c = new THREE.Color();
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
      const lamina = (acc, P, C) => {
        const R = P.length, Cn = P[0].length, q0 = acc.pos.length / 3;
        for (let i = 0; i < R; i++) for (let j = 0; j < Cn; j++) {
          const a = P[Math.max(0, i - 1)][j], b = P[Math.min(R - 1, i + 1)][j], c = P[i][Math.max(0, j - 1)], d = P[i][Math.min(Cn - 1, j + 1)];
          const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const l = sombra(nx / n, ny / n, nz / n), col = C[i][j];
          acc.pos.push(...P[i][j]); acc.col.push(col.r * l, col.g * l, col.b * l);
        }
        for (let i = 0; i + 1 < R; i++) for (let j = 0; j + 1 < Cn; j++) {
          const a = q0 + i * Cn + j, b = a + 1, c = a + Cn, d = c + 1;
          acc.idx.push(a, c, b, b, c, d);
        }
      };
      const ejes = (a, b, p0, k) => { const out = [0]; let x = 0; while (x < b) { x += p0 + k * x; out.push(Math.min(x, b)); }
        const neg = []; x = 0; while (x > a) { x -= p0 + k * -x; neg.push(Math.max(x, a)); } return neg.reverse().concat(out); };

      return piezas.map((p, np) => {
        const M = metros(1), T = p.tamano || 1;
        const CT = plano ? clamp(+p.contraste || 0, 0, 1) : 0;
        const { cHoja, cHoja2, cHueco, cEstuco, cMancha, cPiedra, cMusgo, cTierra, cPasto, cHondo, cTronco, cPalma } = tonosDe(CT);
        const SEG = CT > 0 ? [] : null;      // las aristas del plano (contraste): [x0, y0, z0, x1, y1, z1, …] en three
        const rect = (seg, u0, v0, u1, v1, z) => { if (!seg) return; const Q = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
          for (let i = 0; i < 4; i++) seg.push(...E(Q[i][0], Q[i][1], z), ...E(Q[(i + 1) % 4][0], Q[(i + 1) % 4][1], z)); };
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const base0 = ctx.suelo(p.x, p.y);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, base0 + h * M, -y]; };
        // una dirección local (du, dv, dz) → la de la escena (para `ref` de las caras)
        const D = (du, dv, dz) => [du * ux - dv * uy, dz, -(du * uy + dv * ux)];
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const hs = (u, v) => hS(T, u, v);
        const clasico = p.epoca === "clasico";
        // `desgaste` (0–1, opcional): sin él, el de su época (0 en el Preclásico, 1 en el Clásico) y la plaza de siempre; con
        // él, la plaza en LOSAS con juntas y grietas, pasto y musgo que las cubren, piedras caídas al pie de la plataforma y
        // de la pirámide, y raíces y matas en la orilla del claro (0 = losas limpias; 1 = ruina cubierta a medias)
        const DG = p.desgaste == null ? null : clamp(+p.desgaste, 0, 1), WG = DG == null ? (clasico ? 1 : 0) : DG;
        // el estuco: fresco y parejo en el Preclásico; en el Clásico (o con desgaste), gastado (manchas y musgo en lo bajo)
        const tonoEstuco = (u, v, z, k) => {
          const m = ruido(u + z * 2, v - z * 3, 7, 20), g = hz(k, 21);
          let c = cEstuco.clone().multiplyScalar(0.92 + 0.12 * g);
          c.lerp(cMancha, (0.22 + 0.33 * WG) * liso(0.5, 0.95, m));
          if (WG > 0) c.lerp(cMusgo, 0.25 * WG * liso(0.6, 1, m) * (1 - liso(0, 4, z)));
          return c;
        };
        const nueva = () => malla.nueva(), mats = [];
        const poner = (acc, op, orden) => { const mat = malla.material(op || {}); mats.push(mat); return { mat, mesh: malla.poner(acc, mat, orden) }; };

        // ===================== la pirámide del poniente =====================
        const pir = nueva(), mold = nueva();
        const HP = NCP * DZP, uc = UP * T, ws = WS * T;
        const CU = []; for (let j = 0; j < NCP; j++) { const b = (BP0 - PASO_P * j) * T; CU.push({ b, t: b - TALUD_P * T, z0: DZP * j, z1: DZP * (j + 1) }); }
        const tTop = CU[NCP - 1].t, us0 = US0 * T;
        const uS = (z) => us0 - z * (us0 - tTop) / HP;           // la escalinata remetida: dónde está a la altura z (desde el centro)
        let kb = 0;
        // los 4 lados: (a, b) = el eje hacia afuera y el lateral (en u, v locales, desde el centro de la pirámide)
        const LADOS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
        const LP = (s, q, d, z) => { const [a0, a1] = LADOS[s]; return [uc + a0 * d - a1 * q, a1 * d + a0 * q, z]; };   // (lado, lateral, distancia, z) → (u, v, z)
        // una franja inclinada de un lado: de la arista de abajo (d0 a z0) a la de arriba (d1 a z1), entre q0 y q1, en paños
        const franja = (acc, s, q0, q1, d0, z0, d1, z1, nfz, out) => {
          const nq = Math.max(1, Math.round((q1 - q0) / 2.4));
          for (let i = 0; i < nfz; i++) for (let j = 0; j < nq; j++) {
            const f0 = i / nfz, f1 = (i + 1) / nfz, a = q0 + (q1 - q0) * j / nq, b = q0 + (q1 - q0) * (j + 1) / nq;
            const dA = d0 + (d1 - d0) * f0, dB = d0 + (d1 - d0) * f1, zA = z0 + (z1 - z0) * f0, zB = z0 + (z1 - z0) * f1;
            const P = [LP(s, a, dA, zA), LP(s, b, dA, zA), LP(s, b, dB, zB), LP(s, a, dB, zB)];
            const c = tonoEstuco(P[0][0], P[0][1], zA, ++kb);
            cara(acc, P.map((q) => E(q[0], q[1], q[2])), c, out);
          }
        };
        for (let s = 0; s < 4; s++) {
          const [a0, a1] = LADOS[s], out = D(a0, a1, 0.55), outH = D(a0, a1, 0);
          for (let j = 0; j < NCP; j++) {
            const c = CU[j], zm = c.z1 - 0.38;
            // el talud, partido por la muesca de la escalinata (|q| < ws)
            for (const [q0, q1] of [[-c.b, -ws], [ws, c.b]]) {
              const qa = q0 < 0 ? q0 : q0, qb = q1;
              // las esquinas del talud se cierran en diagonal: el paño va de ±b abajo a ±t arriba
              const n = Math.max(1, Math.round((qb - qa) / 2.4));
              for (let k = 0; k < n; k++) {
                const fa = k / n, fb = (k + 1) / n;
                const qA0 = qa + (qb - qa) * fa, qB0 = qa + (qb - qa) * fb;
                const tp = c.t + 0.25 * T, sc = (q) => (Math.abs(q) > ws + 1e-6 ? Math.sign(q) * (ws + (Math.abs(q) - ws) * (tp - ws) / (c.b - ws)) : q);
                const P = [LP(s, qA0, c.b, c.z0), LP(s, qB0, c.b, c.z0), LP(s, sc(qB0), c.t + 0.25 * T, zm), LP(s, sc(qA0), c.t + 0.25 * T, zm)];
                cara(pir, P.map((q) => E(q[0], q[1], q[2])), tonoEstuco(P[0][0], P[0][1], c.z0, ++kb), out);
              }
              // la moldura: una banda vertical que sobresale arriba del talud
              const qm0 = q0 < 0 ? -c.t - 0.25 * T : ws, qm1 = q0 < 0 ? -ws : c.t + 0.25 * T;
              const Pm = [LP(s, qm0, c.t + 0.25 * T, zm), LP(s, qm1, c.t + 0.25 * T, zm), LP(s, qm1, c.t + 0.25 * T, c.z1), LP(s, qm0, c.t + 0.25 * T, c.z1)];
              cara(mold, Pm.map((q) => E(q[0], q[1], q[2])), cEstuco.clone().multiplyScalar(1.06), outH);
              const Pt = [LP(s, qm0, c.t + 0.25 * T, c.z1), LP(s, qm1, c.t + 0.25 * T, c.z1), LP(s, qm1, c.t, c.z1), LP(s, qm0, c.t, c.z1)];
              cara(mold, Pt.map((q) => E(q[0], q[1], q[2] + 0.01)), cEstuco.clone().multiplyScalar(1.1), [0, 1, 0]);
            }
            // la terraza (lo alto del cuerpo, entre su tope y la base del siguiente), con la muesca
            if (j < NCP - 1) {
              const bN = CU[j + 1].b;
              for (const [q0, q1] of [[-c.t, -ws], [ws, c.t]]) {
                const P = [LP(s, q0, c.t, c.z1), LP(s, q1, c.t, c.z1), LP(s, Math.sign(q1) * Math.max(ws, Math.abs(q1) * bN / c.t), bN, c.z1), LP(s, Math.sign(q0) * Math.max(ws, Math.abs(q0) * bN / c.t), bN, c.z1)];
                const P2 = q0 < 0 ? [LP(s, -c.t, c.t, c.z1), LP(s, -ws, c.t, c.z1), LP(s, -ws, bN, c.z1), LP(s, -bN, bN, c.z1)] : [LP(s, ws, c.t, c.z1), LP(s, c.t, c.t, c.z1), LP(s, bN, bN, c.z1), LP(s, ws, bN, c.z1)];
                cara(pir, P2.map((q) => E(q[0], q[1], q[2] + 0.005)), tonoEstuco(P[0][0], P[0][1], c.z1, ++kb).multiplyScalar(1.05), [0, 1, 0]);
              }
            }
            // las paredes de la muesca: de la escalinata (uS) al talud, entre z0 y z1 del cuerpo
            for (const sg of [-1, 1]) {
              const q = sg * ws, lat = D(-a1 * sg, a0 * sg, 0);
              const latIn = [-lat[0], 0, -lat[2]];
              const P = [LP(s, q, uS(c.z0), c.z0), LP(s, q, c.b, c.z0), LP(s, q, c.t + 0.25 * T, zm), LP(s, q, uS(zm), zm)];
              cara(pir, P.map((w) => E(w[0], w[1], w[2])), tonoEstuco(P[0][0], P[0][1], c.z0, ++kb).multiplyScalar(0.86), latIn);
              const P2 = [LP(s, q, uS(zm), zm), LP(s, q, c.t + 0.25 * T, zm), LP(s, q, c.t + 0.25 * T, c.z1), LP(s, q, uS(c.z1), c.z1)];
              cara(pir, P2.map((w) => E(w[0], w[1], w[2])), tonoEstuco(P[0][0], P[0][1], c.z1, ++kb).multiplyScalar(0.86), latIn);
            }
          }
          // la escalinata: peldaños de ≈ 0.33 m
          const n = Math.round(HP / 0.33), rz = HP / n;
          for (let i = 0; i < n; i++) {
            const zb = i * rz, zt = (i + 1) * rz, dA = uS(zb) + 0.02, dB = uS(zt);
            const c = tonoEstuco(dA, s, zt, 900 + s * 100 + i).multiplyScalar(1.04);
            cara(pir, [LP(s, -ws, dA, zt), LP(s, ws, dA, zt), LP(s, ws, dB, zt), LP(s, -ws, dB, zt)].map((q) => E(q[0], q[1], q[2])), c.clone().multiplyScalar(1.1), [0, 1, 0]);
            cara(pir, [LP(s, -ws, dA, zb), LP(s, ws, dA, zb), LP(s, ws, dA, zt), LP(s, -ws, dA, zt)].map((q) => E(q[0], q[1], q[2])), c.clone().multiplyScalar(0.86), outH);
          }
          // el pie de la escalinata: el piso de la muesca, del borde a la primera huella
          cara(pir, [LP(s, -ws, CU[0].b, HPZ + 0.01), LP(s, ws, CU[0].b, HPZ + 0.01), LP(s, ws, uS(0), HPZ + 0.01), LP(s, -ws, uS(0), HPZ + 0.01)].map((q) => E(q[0], q[1], q[2])), cEstuco.clone().multiplyScalar(0.95), [0, 1, 0]);
        }
        // la cima: el piso de estuco y su borde
        {
          const t = tTop;
          const nn = 4;
          for (let i = 0; i < nn; i++) for (let j = 0; j < nn; j++) {
            const a = -t + 2 * t * i / nn, b = -t + 2 * t * (i + 1) / nn, c = -t + 2 * t * j / nn, d = -t + 2 * t * (j + 1) / nn;
            cara(pir, [E(uc + a, c, HP + 0.01), E(uc + b, c, HP + 0.01), E(uc + b, d, HP + 0.01), E(uc + a, d, HP + 0.01)], tonoEstuco(uc + a, c, HP, ++kb).multiplyScalar(1.08), [0, 1, 0]);
          }
        }
        // los mascarones: a los dos lados de cada escalinata, sobre el segundo cuerpo (genéricos: panel, ceja, ojos, nariz, orejeras)
        const masc = nueva();
        const cMasc = cEstuco.clone().multiplyScalar(1.12), cMascS = cEstuco.clone().multiplyScalar(0.7);
        // una caja en ejes del lado s: centro (q, d, z), medios (eq lateral, ed hacia afuera, ez alto)
        const cajaL = (acc, s, q, d, z, eq, ed, ez, col) => {
          const [a0, a1] = LADOS[s], V = (qq, dd, zz) => { const w = LP(s, qq, dd, zz); return E(w[0], w[1], w[2]); };
          const q0 = q - eq, q1 = q + eq, d0 = d - ed, d1 = d + ed, z0 = z - ez, z1 = z + ez;
          cara(acc, [V(q0, d1, z0), V(q1, d1, z0), V(q1, d1, z1), V(q0, d1, z1)], col, D(a0, a1, 0));
          cara(acc, [V(q0, d0, z1), V(q1, d0, z1), V(q1, d1, z1), V(q0, d1, z1)], col.clone().multiplyScalar(1.06), [0, 1, 0]);
          cara(acc, [V(q0, d0, z0), V(q0, d1, z0), V(q0, d1, z1), V(q0, d0, z1)], col.clone().multiplyScalar(0.85), D(a1, -a0, 0));
          cara(acc, [V(q1, d0, z0), V(q1, d1, z0), V(q1, d1, z1), V(q1, d0, z1)], col.clone().multiplyScalar(0.85), D(-a1, a0, 0));
          cara(acc, [V(q0, d0, z0), V(q1, d0, z0), V(q1, d1, z0), V(q0, d1, z0)], col.clone().multiplyScalar(0.6), [0, -1, 0]);
        };
        for (let s = 0; s < 4; s++) for (const sg of [-1, 1]) {
          const c = CU[1], zm = (c.z0 + c.z1) / 2 - 0.1, dB = c.b - (c.b - c.t) * ((zm - c.z0) / (c.z1 - c.z0)), q = sg * (ws + 2.4 * T);
          const k = 2000 + s * 10 + (sg + 1);
          const col = cMasc.clone().multiplyScalar(0.94 + 0.08 * hz(k, 1)).lerp(cMancha, clasico ? 0.35 : 0.05);
          cajaL(masc, s, q, dB + 0.5, zm, 1.7 * T, 0.55, 0.95, col);                                // el panel
          cajaL(masc, s, q, dB + 1.15, zm + 0.62, 1.45 * T, 0.18, 0.15, col.clone().multiplyScalar(1.05));   // la ceja
          for (const e of [-1, 1]) cajaL(masc, s, q + e * 0.6 * T, dB + 1.06, zm + 0.22, 0.32 * T, 0.03, 0.2, cMascS);   // los ojos hundidos
          cajaL(masc, s, q, dB + 1.25, zm - 0.05, 0.28 * T, 0.28, 0.3, col.clone().multiplyScalar(1.02));    // la nariz
          cajaL(masc, s, q, dB + 1.12, zm - 0.6, 1.0 * T, 0.12, 0.1, col.clone().multiplyScalar(0.92));      // la boca
          for (const e of [-1, 1]) {                                                                  // las orejeras
            cajaL(masc, s, q + e * 1.95 * T, dB + 0.75, zm + 0.05, 0.25 * T, 0.32, 0.55, col.clone().multiplyScalar(0.97));
            cajaL(masc, s, q + e * 1.95 * T, dB + 1.12, zm - 0.55, 0.18 * T, 0.12, 0.18, col.clone().multiplyScalar(1.04));
          }
        }
        // la estela lisa en pie, al pie de la escalinata del oriente (con su laja de asiento)
        {
          const us = uc + (BP0 + 4.5) * T;
          cajaL(masc, 0, 0, us - uc, HPZ + 0.08, 0.9, 0.9, 0.08, cPiedra.clone().multiplyScalar(0.95));
          cajaL(masc, 0, 0, us - uc, HPZ + 0.16 + 1.25, 0.62, 0.22, 1.25, cPiedra.clone().lerp(cEstuco, 0.3));
          cajaL(masc, 0, 0, us - uc, HPZ + 2.62, 0.56, 0.2, 0.08, cPiedra.clone().lerp(cEstuco, 0.3).multiplyScalar(1.08));
        }
        // el contorno de la pirámide en el plano (contraste): la base y el tope de cada cuerpo y la cima
        for (const c of CU) { rect(SEG, uc - c.b, -c.b, uc + c.b, c.b, c.z0 + (c.z0 ? 0.02 : HPZ + 0.03)); rect(SEG, uc - c.t - 0.25 * T, -c.t - 0.25 * T, uc + c.t + 0.25 * T, c.t + 0.25 * T, c.z1 + 0.02); }

        // un bloque de piedra caído (girado en planta e inclinado): centro (u, v), medios (a, b, c), sobre el piso z
        const bloque = (acc, u, v, z, a, b, c, yaw, tilt, col) => {
          const cy = Math.cos(yaw), sy = Math.sin(yaw), ct = Math.cos(tilt), st2 = Math.sin(tilt), C0 = E(u, v, z + c * 0.85);
          const Pt = (i, j, k) => { const x = i * a, y = j * b * ct - k * c * st2, zz = j * b * st2 + k * c * ct; return E(u + x * cy - y * sy, v + x * sy + y * cy, z + c * 0.85 + zz); };
          const F = [[[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1], 0.9], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1], 0.82],
            [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1], 0.88], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1], 0.84],
            [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1], 1.06]];
          for (const f of F) { const P = f.slice(0, 4).map((q) => Pt(q[0], q[1], q[2])), m = [0, 1, 2].map((j) => (P[0][j] + P[1][j] + P[2][j] + P[3][j]) / 4 - C0[j]);
            cara(acc, P, col.clone().multiplyScalar(f[4]), m); }
        };

        // ===================== la plaza =====================
        const suelo = nueva(), veg0 = nueva();   // veg0: lo que crece y lo caído (con desgaste)
        {
          const pu0 = PLAZA_U[0] * T, pu1 = PLAZA_U[1] * T, pv = PLAZA_V * T, nu = 48, nv = 40, Pp = [], Cp = [];
          for (let j = 0; j <= nv; j++) {
            const v = -pv + 2 * pv * j / nv, f = [], fc = [];
            for (let i = 0; i <= nu; i++) {
              const u = pu0 + (pu1 - pu0) * i / nu, borde = Math.min(u - pu0, pu1 - u, pv - Math.abs(v));
              const pasto = liso(0.6, 0.95, 0.5 * ruido(u, v, 5, 30) + 0.25 * ruido(u, v, 2.2, 34) + 0.5 * (1 - liso(0, 9, borde)) + 0.15 * WG);
              let c = cEstuco.clone().multiplyScalar(0.9 + 0.08 * ruido(u, v, 3, 31)).lerp(cMancha, (0.18 + 0.22 * WG) * ruido(u, v, 11, 32)).lerp(cPasto, 0.75 * pasto);
              // con desgaste, lo que se ve bajo las losas: la junta (estuco hondo) con tierra y pasto que sale
              if (DG != null) c = cEstuco.clone().multiplyScalar(0.62).lerp(cTierra, 0.3).lerp(cPasto, 0.3 + 0.6 * DG * liso(0.35, 0.75, ruido(u, v, 6, 35)));
              f.push(E(u, v, HPZ)); fc.push(c);
            }
            Pp.push(f); Cp.push(fc);
          }
          lamina(suelo, Pp, Cp);
          rect(SEG, pu0, -pv, pu1, pv, HPZ + 0.03);
          if (DG != null) {
            // las LOSAS: hiladas de ≈ 3.2 × 2.4 m con junta, cuatrapeadas, cada una con su tono y sus esquinas levantadas; con el
            // desgaste, más manchas, musgo en las juntas, losas que faltan (asoma el pasto), grietas y matas en lo roto
            const LU = 3.2 * T, LV = 2.4 * T, jn = 0.09, losa = nueva(), gri = nueva();
            const nI = Math.floor((pu1 - pu0) / LU), nJ = Math.floor(2 * pv / LV);
            for (let j = 0; j < nJ; j++) for (let i = -1; i < nI + 1; i++) {
              const off = (j % 2) * 0.5 * LU, a0 = Math.max(pu0, pu0 + i * LU + off), a1 = Math.min(pu1, pu0 + (i + 1) * LU + off), b0 = -pv + j * LV, b1 = b0 + LV;
              if (a1 - a0 < 0.4) continue;
              const um = (a0 + a1) / 2, vm = (b0 + b1) / 2;
              if (hs(um, vm) > HPZ + 0.05 || hs(a0, b0) > HPZ + 0.05 || hs(a1, b1) > HPZ + 0.05 || hs(a0, b1) > HPZ + 0.05 || hs(a1, b0) > HPZ + 0.05) continue;   // bajo la pirámide o la plataforma
              const kk = 5000 + j * 211 + i, borde = Math.min(um - pu0, pu1 - um, pv - Math.abs(vm));
              const roto = DG * (0.7 * ruido(um, vm, 14, 36) + 0.3 * hz(kk, 1)) + 0.35 * DG * (1 - liso(0, 10, borde));
              if (roto > 0.62) continue;                                              // la losa que falta
              const lev = 0.04 + 0.05 * DG * hz(kk, 2), dz = (q) => lev + DG * 0.06 * (hz(kk, 3 + q) - 0.5);
              const m = 0.6 * ruido(um, vm, 9, 37) + 0.4 * ruido(um, vm, 26, 38), cl = liso(0.45, 0.8, ruido(um, vm, 18, 39));   // manchas grandes y parches de pasto
              const col = cEstuco.clone().multiplyScalar(0.86 + 0.16 * hz(kk, 8)).lerp(cMancha, (0.2 + 0.6 * DG) * liso(0.3, 0.85, m))
                .lerp(cMusgo, 0.6 * DG * Math.max(liso(0.5, 0.9, roto + 0.3 * m), cl)).lerp(cPasto, 0.45 * DG * Math.max(liso(0.5, 0.62, roto), cl * 0.8));
              const A = [a0 + jn, b0 + jn], B = [a1 - jn, b0 + jn], Cq = [a1 - jn, b1 - jn], Dq = [a0 + jn, b1 - jn];
              cara(losa, [E(A[0], A[1], HPZ + dz(0)), E(B[0], B[1], HPZ + dz(1)), E(Cq[0], Cq[1], HPZ + dz(2)), E(Dq[0], Dq[1], HPZ + dz(3))], col, [0, 1, 0]);
              // el canto de la losa (se lee de cerca, sobre todo en la levantada)
              cara(losa, [E(A[0], A[1], HPZ), E(B[0], B[1], HPZ), E(B[0], B[1], HPZ + dz(1)), E(A[0], A[1], HPZ + dz(0))], col.clone().multiplyScalar(0.7), D(0, -1, 0));
              cara(losa, [E(Dq[0], Dq[1], HPZ), E(A[0], A[1], HPZ), E(A[0], A[1], HPZ + dz(0)), E(Dq[0], Dq[1], HPZ + dz(3))], col.clone().multiplyScalar(0.75), D(-1, 0, 0));
              // la grieta: un quiebre de tres tramos de canto a canto
              if (hz(kk, 9) < 0.15 + 0.5 * DG) {
                const z = HPZ + lev + 0.012, w = 0.05 + 0.04 * DG, hor = hz(kk, 10) < 0.5;
                let P0 = hor ? [a0 + jn, b0 + LV * (0.2 + 0.6 * hz(kk, 11))] : [a0 + (a1 - a0) * (0.2 + 0.6 * hz(kk, 11)), b0 + jn];
                for (let s = 1; s <= 3; s++) {
                  const P1 = hor ? [a0 + jn + (a1 - a0 - 2 * jn) * s / 3, b0 + LV * (0.15 + 0.7 * hz(kk, 11 + s))] : [a0 + (a1 - a0) * (0.15 + 0.7 * hz(kk, 11 + s)), b0 + jn + (LV - 2 * jn) * s / 3];
                  const du = P1[0] - P0[0], dv = P1[1] - P0[1], l = Math.hypot(du, dv) || 1, nu2 = -dv / l * w / 2, nv2 = du / l * w / 2;
                  cara(gri, [E(P0[0] - nu2, P0[1] - nv2, z), E(P1[0] - nu2, P1[1] - nv2, z), E(P1[0] + nu2, P1[1] + nv2, z), E(P0[0] + nu2, P0[1] + nv2, z)], cHondo, [0, 1, 0]);
                  P0 = P1;
                }
              }
            }
            poner(losa, { desfase: 1 }, 2); poner(gri, { desfase: 1 }, 3);
            // matas y pasto alto que salen de lo roto y de las juntas (más hacia las orillas)
            const NM = Math.round(60 + 420 * DG);
            for (let k = 0, n = 0; k < NM * 4 && n < NM; k++) {
              const u = pu0 + (pu1 - pu0) * hz(k, 140), v = (hz(k, 141) - 0.5) * 2 * pv;
              if (hs(u, v) > HPZ + 0.05) continue;
              const borde = Math.min(u - pu0, pu1 - u, pv - Math.abs(v)), q = DG * (0.6 * ruido(u, v, 14, 36) + 0.4 * hz(k, 142)) + 0.35 * DG * (1 - liso(0, 10, borde));
              if (q < 0.45 && hz(k, 143) > 0.12) continue;
              gema(veg0, E(u, v, HPZ + 0.15), (0.35 + 0.6 * hz(k, 144)) * M, (0.22 + 0.35 * hz(k, 145) * (0.5 + DG)) * M, (0.35 + 0.5 * hz(k, 146)) * M, TAU * hz(k, 147),
                cMusgo.clone().lerp(cPasto, 0.5 * hz(k, 148)).multiplyScalar(0.9 + 0.3 * hz(k, 149)));
              n++;
            }
          }
          // el escalón de la plaza (su canto de 0.25 m)
          const canto = (a, b, out) => cara(suelo, [E(a[0], a[1], 0), E(b[0], b[1], 0), E(b[0], b[1], HPZ), E(a[0], a[1], HPZ)], cEstuco.clone().multiplyScalar(0.8), out);
          canto([pu0, -pv], [pu1, -pv], D(0, -1, 0)); canto([pu1, -pv], [pu1, pv], D(1, 0, 0)); canto([pu1, pv], [pu0, pv], D(0, 1, 0)); canto([pu0, pv], [pu0, -pv], D(-1, 0, 0));
        }

        // ===================== la plataforma del oriente =====================
        const plat = nueva();
        {
          const cu = UPL * T, bw = BWL * T, tw = TWL * T, bl = BLL * T, tl = TLL * T, z0 = HPZ, z1 = HPL;
          const O = [[cu + bw, -bl], [cu + bw, bl], [cu - bw, bl], [cu - bw, -bl]], I = [[cu + tw, -tl], [cu + tw, tl], [cu - tw, tl], [cu - tw, -tl]];
          const NR = [[1, 0], [0, 1], [-1, 0], [0, -1]];
          const ws2 = 4.5 * T;
          for (let k = 0; k < 4; k++) {
            const k1 = (k + 1) % 4, out = D(NR[k][0], NR[k][1], 0.5);
            const largo = Math.hypot(O[k1][0] - O[k][0], O[k1][1] - O[k][1]), nc = Math.max(1, Math.round(largo / 3)), nf = 3;
            for (let i = 0; i < nf; i++) for (let j = 0; j < nc; j++) {
              const at = (s, f) => { const a = [O[k][0] + (O[k1][0] - O[k][0]) * s, O[k][1] + (O[k1][1] - O[k][1]) * s], b = [I[k][0] + (I[k1][0] - I[k][0]) * s, I[k][1] + (I[k1][1] - I[k][1]) * s];
                return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, z0 + (z1 - z0) * f]; };
              const P = [at(j / nc, i / nf), at((j + 1) / nc, i / nf), at((j + 1) / nc, (i + 1) / nf), at(j / nc, (i + 1) / nf)];
              if (k === 2 && Math.abs((P[0][1] + P[1][1]) / 2) < ws2) continue;   // detrás de la escalinata
              cara(plat, P.map((q) => E(q[0], q[1], q[2])), tonoEstuco(P[0][0], P[0][1], P[0][2], ++kb).multiplyScalar(0.97), out);
            }
          }
          // lo alto: un piso de estuco gastado con pasto
          const nu = 8, nv = 30;
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
            const a = cu - tw + 2 * tw * i / nu, b = cu - tw + 2 * tw * (i + 1) / nu, c = -tl + 2 * tl * j / nv, d = -tl + 2 * tl * (j + 1) / nv;
            const col = tonoEstuco(a, c, z1, ++kb).lerp(cPasto, 0.45 * liso(0.45, 0.9, ruido(a, c, 8, 33)));
            cara(plat, [E(a, c, z1), E(b, c, z1), E(b, d, z1), E(a, d, z1)], col, [0, 1, 0]);
          }
          // la escalinata hacia la plaza, con sus alfardas
          const uTop = cu - tw, uFoot = cu - bw - 3.2 * T, n = Math.round((z1 - z0) / 0.3), rz = (z1 - z0) / n, ru = (uTop - uFoot) / n;
          for (let i = 0; i < n; i++) {
            const uA = uFoot + i * ru, zb = z0 + i * rz, zt = z0 + (i + 1) * rz, c = tonoEstuco(uA, 0, zt, 3000 + i);
            cara(plat, [E(uA, -ws2, zt), E(uA + ru + 0.01, -ws2, zt), E(uA + ru + 0.01, ws2, zt), E(uA, ws2, zt)], c.clone().multiplyScalar(1.1), [0, 1, 0]);
            cara(plat, [E(uA, -ws2, zb), E(uA, ws2, zb), E(uA, ws2, zt), E(uA, -ws2, zt)], c.clone().multiplyScalar(0.85), D(-1, 0, 0));
          }
          for (const sg of [-1, 1]) {
            const vA = sg * ws2, vB = sg * (ws2 + 1.0 * T), lat = D(0, sg, 0), za = z0 + 0.5, zbT = z1 + 0.4;
            const c = cEstuco.clone().multiplyScalar(0.98);
            cara(plat, [E(uFoot, vA, za), E(uTop, vA, zbT), E(uTop, vB, zbT), E(uFoot, vB, za)], c.clone().multiplyScalar(1.08), [0, 1, 0]);
            cara(plat, [E(uFoot, vB, z0), E(uTop, vB, z0), E(uTop, vB, zbT), E(uFoot, vB, za)], c.clone().multiplyScalar(0.85), lat);
            cara(plat, [E(uFoot, vA, z0), E(uTop, vA, z0), E(uTop, vA, zbT), E(uFoot, vA, za)], c.clone().multiplyScalar(0.8), [-lat[0], 0, -lat[2]]);
            cara(plat, [E(uFoot, vA, z0), E(uFoot, vB, z0), E(uFoot, vB, za), E(uFoot, vA, za)], c.clone().multiplyScalar(0.9), D(-1, 0, 0));
          }
          rect(SEG, cu - bw, -bl, cu + bw, bl, z0 + 0.03); rect(SEG, cu - tw, -tl, cu + tw, tl, z1 + 0.03);
        }

        // ===================== lo caído (con desgaste): piedras al pie de la plataforma y de la pirámide =====================
        if (DG != null && DG > 0) {
          const cai = nueva();
          const piedra = (k) => cPiedra.clone().lerp(cEstuco, 0.35 * hz(k, 31)).lerp(cMusgo, 0.45 * DG * hz(k, 32)).multiplyScalar(0.85 + 0.25 * hz(k, 33));
          const suelta = (k, u, v) => {
            const s = 0.7 + 0.8 * hz(k, 34), a = (0.4 + 0.35 * hz(k, 35)) * s, b = (0.3 + 0.25 * hz(k, 36)) * s, c = (0.18 + 0.2 * hz(k, 37)) * s;
            bloque(cai, u, v, hs(u, v) - 0.06, a, b, c, TAU * hz(k, 38), 0.35 * (hz(k, 39) - 0.5), piedra(k));
          };
          // al pie del talud de la plataforma (de cara a la plaza y en sus cabeceras), fuera de la escalinata
          const nP = Math.round(110 * DG);
          for (let k = 0; k < nP; k++) {
            const kk = 6000 + k, lado = hz(kk, 40);
            let u, v;
            if (lado < 0.7) { v = (hz(kk, 41) - 0.5) * 2 * (BLL - 2) * T; if (Math.abs(v) < 6 * T) v += Math.sign(v || 1) * 6 * T; u = (UPL - BWL) * T - 0.6 - 3.5 * Math.pow(hz(kk, 42), 1.6); }
            else { u = (UPL + (hz(kk, 41) - 0.5) * 2 * (BWL - 1)) * T; v = (hz(kk, 43) < 0.5 ? -1 : 1) * ((BLL * T) + 0.6 + 3 * Math.pow(hz(kk, 42), 1.6)); }
            suelta(kk, u, v);
          }
          // al pie de la pirámide (en sus cuatro lados, fuera de las escalinatas) y en montones en las esquinas, donde el talud cedió
          const nQ = Math.round(130 * DG);
          for (let k = 0; k < nQ; k++) {
            const kk = 7000 + k, s = Math.floor(4 * hz(kk, 44)), [a0, a1] = LADOS[s];
            let q = (hz(kk, 45) - 0.5) * 2 * (BP0 + 1) * T; if (Math.abs(q) < ws + 1.2) q = Math.sign(q || 1) * (ws + 1.2 + 2 * hz(kk, 46));
            const d = BP0 * T + 0.5 + 4 * Math.pow(hz(kk, 47), 1.7), u = uc + a0 * d - a1 * q, v = a1 * d + a0 * q;
            suelta(kk, u, v);
          }
          for (let e = 0; e < 4; e++) {                       // los montones de las esquinas (escombro que se derrama)
            const sx = e % 2 ? 1 : -1, sy = e < 2 ? 1 : -1, n = Math.round(14 * DG);
            for (let k = 0; k < n; k++) {
              const kk = 7600 + e * 40 + k, r = 1 + 4.5 * Math.pow(hz(kk, 48), 1.3), an = TAU * hz(kk, 49);
              const u = uc + sx * (BP0 - 1) * T + Math.cos(an) * r, v = sy * (BP0 - 1) * T + Math.sin(an) * r;
              const z = Math.max(HPZ, hs(u, v)) - 0.1;
              gema(cai, E(u, v, z + 0.2), (0.5 + 0.6 * hz(kk, 50)) * M, (0.35 + 0.35 * hz(kk, 51)) * M, (0.45 + 0.5 * hz(kk, 52)) * M, TAU * hz(kk, 53), piedra(kk));
            }
          }
          // matas en las terrazas de la pirámide y en lo alto de la plataforma (lo que crece en la piedra)
          const nV = Math.round(70 * DG);
          for (let k = 0; k < nV; k++) {
            const kk = 7900 + k, j = Math.floor(NCP * hz(kk, 54)), c = CU[j], s = Math.floor(4 * hz(kk, 55)), [a0, a1] = LADOS[s];
            let q = (hz(kk, 56) - 0.5) * 2 * c.t; if (Math.abs(q) < ws + 0.3) continue;
            const d = j < NCP - 1 ? CU[j + 1].b + (c.t - CU[j + 1].b) * hz(kk, 57) : c.t * hz(kk, 57), u = uc + a0 * d - a1 * q, v = a1 * d + a0 * q;
            gema(veg0, E(u, v, c.z1 + 0.18), (0.4 + 0.5 * hz(kk, 58)) * M, (0.3 + 0.4 * hz(kk, 59)) * M, (0.4 + 0.4 * hz(kk, 60)) * M, TAU * hz(kk, 61), cMusgo.clone().multiplyScalar(0.95 + 0.25 * hz(kk, 62)));
          }
          for (let k = 0; k < Math.round(40 * DG); k++) {
            const kk = 8100 + k, u = (UPL + (hz(kk, 63) - 0.5) * 2 * (TWL - 0.8)) * T, v = (hz(kk, 64) - 0.5) * 2 * (TLL - 1) * T;
            gema(veg0, E(u, v, HPL + 0.2), (0.45 + 0.6 * hz(kk, 65)) * M, (0.3 + 0.45 * hz(kk, 66)) * M, (0.45 + 0.5 * hz(kk, 67)) * M, TAU * hz(kk, 68), cMusgo.clone().lerp(cPasto, 0.3).multiplyScalar(0.95 + 0.25 * hz(kk, 69)));
          }
          poner(cai, {}, 3);
        }

        // ===================== los tres templos (cada uno su malla: suben con la fase) =====================
        const TEMPLOS = [{ v: VT * T, e: 1, n: "norte" }, { v: 0, e: 1.15, n: "central" }, { v: -VT * T, e: 1, n: "sur" }];
        const tem = TEMPLOS.map((Tm, it) => {
          const acc = nueva(), cu = UPL * T + 0.6 * T, cv = Tm.v, e = Tm.e;
          const zb = HPL, h1 = 1.4 * e, h2 = 1.2 * e, bu = 5.6 * T * e, bv = 6.2 * T * e, sg = SEG ? [] : null;
          rect(sg, cu - bu, cv - bv, cu + bu, cv + bv, zb + 0.04); rect(sg, cu - bu + 1.6 * T, cv - bv + 1.6 * T, cu + bu - 1.6 * T, cv + bv - 1.6 * T, zb + h1 + h2 + 0.03);
          // el basamento: dos cuerpos en talud con su moldura
          const cuerpo = (bu0, bv0, tu0, tv0, z0, z1) => {
            const O = [[cu + bu0, cv - bv0], [cu + bu0, cv + bv0], [cu - bu0, cv + bv0], [cu - bu0, cv - bv0]], I = [[cu + tu0, cv - tv0], [cu + tu0, cv + tv0], [cu - tu0, cv + tv0], [cu - tu0, cv - tv0]];
            const NR = [[1, 0], [0, 1], [-1, 0], [0, -1]];
            for (let k = 0; k < 4; k++) {
              const k1 = (k + 1) % 4, out = D(NR[k][0], NR[k][1], 0.5);
              const nc = Math.max(1, Math.round(Math.hypot(O[k1][0] - O[k][0], O[k1][1] - O[k][1]) / 2.2));
              for (let j = 0; j < nc; j++) {
                const at = (s, f) => [O[k][0] + (O[k1][0] - O[k][0]) * s + ((I[k][0] + (I[k1][0] - I[k][0]) * s) - (O[k][0] + (O[k1][0] - O[k][0]) * s)) * f,
                  O[k][1] + (O[k1][1] - O[k][1]) * s + ((I[k][1] + (I[k1][1] - I[k][1]) * s) - (O[k][1] + (O[k1][1] - O[k][1]) * s)) * f, z0 + (z1 - z0) * f];
                const P = [at(j / nc, 0), at((j + 1) / nc, 0), at((j + 1) / nc, 1), at(j / nc, 1)];
                cara(acc, P.map((q) => E(q[0], q[1], q[2])), tonoEstuco(P[0][0], P[0][1], z0, 4000 + it * 200 + k * 20 + j), out);
              }
            }
            cara(acc, [E(cu - tu0, cv - tv0, z1), E(cu + tu0, cv - tv0, z1), E(cu + tu0, cv + tv0, z1), E(cu - tu0, cv + tv0, z1)], tonoEstuco(cu, cv, z1, 4100 + it).multiplyScalar(1.08), [0, 1, 0]);
          };
          cuerpo(bu, bv, bu - 0.5 * T, bv - 0.5 * T, zb - 0.2, zb + h1);
          cuerpo(bu - 1.2 * T, bv - 1.2 * T, bu - 1.6 * T, bv - 1.6 * T, zb + h1, zb + h1 + h2);
          // su escalinata al poniente (hacia la plaza y la pirámide)
          {
            const wsT = 1.5 * T * e, uTop = cu - (bu - 1.6 * T), uFoot = cu - bu - 1.6 * T, z0 = zb, z1 = zb + h1 + h2, n = Math.round((z1 - z0) / 0.3), rz = (z1 - z0) / n, ru = (uTop - uFoot) / n;
            for (let i = 0; i < n; i++) {
              const uA = uFoot + i * ru, zt = z0 + (i + 1) * rz, zq = z0 + i * rz, c = tonoEstuco(uA, cv, zt, 4300 + it * 50 + i);
              cara(acc, [E(uA, cv - wsT, zt), E(uA + ru + 0.01, cv - wsT, zt), E(uA + ru + 0.01, cv + wsT, zt), E(uA, cv + wsT, zt)], c.clone().multiplyScalar(1.1), [0, 1, 0]);
              cara(acc, [E(uA, cv - wsT, zq), E(uA, cv + wsT, zq), E(uA, cv + wsT, zt), E(uA, cv - wsT, zt)], c.clone().multiplyScalar(0.85), D(-1, 0, 0));
            }
            for (const sg of [-1, 1]) {
              const v0 = cv + sg * wsT, v1 = cv + sg * (wsT + 0.35 * T), c = cEstuco.clone().multiplyScalar(0.95);
              cara(acc, [E(uFoot, v0, z0 + 0.3), E(uTop, v0, z1 + 0.3), E(uTop, v1, z1 + 0.3), E(uFoot, v1, z0 + 0.3)], c, [0, 1, 0]);
              cara(acc, [E(uFoot, v1, z0), E(uTop, v1, z0), E(uTop, v1, z1 + 0.3), E(uFoot, v1, z0 + 0.3)], c.clone().multiplyScalar(0.85), D(0, sg, 0));
              cara(acc, [E(uFoot, v0, z0), E(uTop, v0, z0), E(uTop, v0, z1 + 0.3), E(uFoot, v0, z0 + 0.3)], c.clone().multiplyScalar(0.8), D(0, -sg, 0));
            }
          }
          // el cuarto: muros con su vano al poniente, el techo con su moldura y una crestería baja (genérica)
          {
            const z0 = zb + h1 + h2, hm = 2.6 * e, qu = 3.4 * T * e, qv = 4.4 * T * e, gr = 0.7, puerta = 1.1 * T * e, hp = 1.9;
            const muro = (a, b, out, adentro) => {   // adentro: [du, dv] locales hacia el interior (solo el muro con vano)
              const L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dy = (b[1] - a[1]) / L;
              const seg = adentro ? [[0, L / 2 - puerta], [L / 2 + puerta, L]] : [[0, L]];
              const col = tonoEstuco(a[0], a[1], z0, 4500 + it * 10).multiplyScalar(1.02);
              const Q = (sx, z, o) => E(a[0] + dx * sx + (o ? adentro[0] * o : 0), a[1] + dy * sx + (o ? adentro[1] * o : 0), z);
              for (const [s0, s1] of seg) cara(acc, [Q(s0, z0), Q(s1, z0), Q(s1, z0 + hm), Q(s0, z0 + hm)], col, out);
              if (adentro) {
                const m0 = L / 2 - puerta, m1 = L / 2 + puerta;
                cara(acc, [Q(m0, z0 + hp), Q(m1, z0 + hp), Q(m1, z0 + hm), Q(m0, z0 + hm)], col, out);                 // el dintel
                cara(acc, [Q(m0, z0 + 0.01, gr), Q(m1, z0 + 0.01, gr), Q(m1, z0 + hp, gr), Q(m0, z0 + hp, gr)], cHondo.clone().multiplyScalar(noche ? 0.6 : 1), out);   // el fondo oscuro
                for (const [sx, sg] of [[m0, 1], [m1, -1]])                                                                // las jambas
                  cara(acc, [Q(sx, z0), Q(sx, z0, gr), Q(sx, z0 + hp, gr), Q(sx, z0 + hp)], col.clone().multiplyScalar(0.8), D(dx * sg, dy * sg, 0));
                cara(acc, [Q(m0, z0 + hp), Q(m1, z0 + hp), Q(m1, z0 + hp, gr), Q(m0, z0 + hp, gr)], cHondo, [0, -1, 0]);
              }
            };
            const A = [cu - qu, cv - qv], B = [cu - qu, cv + qv], C = [cu + qu, cv + qv], Dd = [cu + qu, cv - qv];
            muro(B, A, D(-1, 0, 0), [1, 0]);       // el frente, al poniente, con el vano
            muro(A, Dd, D(0, -1, 0), null); muro(Dd, C, D(1, 0, 0), null); muro(C, B, D(0, 1, 0), null);
            // el techo: losa con moldura que sobresale y su cara de arriba
            const zt = z0 + hm, ro = 0.35 * T, rh = 0.55;
            rect(sg, cu - qu - ro, cv - qv - ro, cu + qu + ro, cv + qv + ro, zt + rh + 0.03);
            const R = [[cu - qu - ro, cv - qv - ro], [cu - qu - ro, cv + qv + ro], [cu + qu + ro, cv + qv + ro], [cu + qu + ro, cv - qv - ro]];
            const NR = [D(-1, 0, 0), D(0, 1, 0), D(1, 0, 0), D(0, -1, 0)];
            for (let k = 0; k < 4; k++) { const a = R[k], b = R[(k + 1) % 4];
              cara(acc, [E(a[0], a[1], zt), E(b[0], b[1], zt), E(b[0], b[1], zt + rh), E(a[0], a[1], zt + rh)], cEstuco.clone().multiplyScalar(1.04), NR[k]); }
            cara(acc, [E(R[0][0], R[0][1], zt + rh), E(R[3][0], R[3][1], zt + rh), E(R[2][0], R[2][1], zt + rh), E(R[1][0], R[1][1], zt + rh)], tonoEstuco(cu, cv, zt, 4600 + it).multiplyScalar(1.1), [0, 1, 0]);
            cara(acc, [E(R[0][0], R[0][1], zt), E(R[1][0], R[1][1], zt), E(R[2][0], R[2][1], zt), E(R[3][0], R[3][1], zt)], cHondo, [0, -1, 0]);
            // un segundo cuerpo del techo, más chico (el remate)
            const r2u = qu * 0.7, r2v = qv * 0.75, z2 = zt + rh, h3 = 0.9 * e;
            const R2 = [[cu - r2u, cv - r2v], [cu - r2u, cv + r2v], [cu + r2u, cv + r2v], [cu + r2u, cv - r2v]];
            for (let k = 0; k < 4; k++) { const a = R2[k], b = R2[(k + 1) % 4];
              cara(acc, [E(a[0], a[1], z2), E(b[0], b[1], z2), E(b[0] + (cu - b[0]) * 0.15, b[1] + (cv - b[1]) * 0.15, z2 + h3), E(a[0] + (cu - a[0]) * 0.15, a[1] + (cv - a[1]) * 0.15, z2 + h3)], tonoEstuco(a[0], a[1], z2, 4700 + it * 10 + k), NR[k]); }
            const r3 = R2.map((q) => [q[0] + (cu - q[0]) * 0.15, q[1] + (cv - q[1]) * 0.15]);
            cara(acc, [E(r3[0][0], r3[0][1], z2 + h3), E(r3[3][0], r3[3][1], z2 + h3), E(r3[2][0], r3[2][1], z2 + h3), E(r3[1][0], r3[1][1], z2 + h3)], cEstuco.clone().multiplyScalar(1.1), [0, 1, 0]);
          }
          const H = h1 + h2 + 2.6 * e + 0.55 + 0.9 * e;
          const { mat, mesh } = poner(acc, {}, 3);
          mesh.visible = false;
          const ar = sg && sg.length ? ctx.aristas(sg, { color: COL.linea, px: 1.2 + 1.6 * CT, alfa: 0, orden: 8 }) : null;
          return { mesh, mat, H, v: cv, ar };
        });

        // ===================== la selva =====================
        const selva = p.selva !== false, dens = clamp(p.densidad_selva == null ? 0.9 : p.densidad_selva, 0, 1);
        const CU0 = -92 * T, CU1 = 82 * T, CV = 80 * T;               // el claro
        const enClaro = (u, v) => Math.max(CU0 - u, u - CU1, Math.abs(v) - CV) + 9 * (ruido(u, v, 24, 14) - 0.5);
        const jungla = (u, v) => {
          let z = DOSEL - 2 + 4.5 * ruido(u, v, 80, 11) + 3.4 * Math.pow(ruido(u, v, 12, 12), 1.4) + 1.5 * ruido(u, v, 5, 13);
          const hueco = liso(dens - 0.02, dens + 0.12, ruido(u, v, 34, 9) * 0.75 + 0.25 * ruido(u, v, 9, 8));
          return z - 9 * hueco;
        };
        const cubre = (u, v) => liso(0, 10, enClaro(u, v));
        const dosel = (u, v) => { const s = hs(u, v), c = cubre(u, v); return { z: s - 2.6 + (jungla(u, v) - s + 2.6) * c, c }; };
        const tonoDosel = (u, v) => {
          const g = ruido(u, v, 12, 12), n = ruido(u, v, 45, 18), h = ruido(u, v, 34, 9) * 0.75 + 0.25 * ruido(u, v, 9, 8);
          return cHueco.clone().lerp(cHoja, liso(0.15, 0.6, g)).lerp(cHoja2, 0.45 * liso(0.55, 0.95, g) + 0.25 * n)
            .multiplyScalar((0.88 + 0.2 * ruido(u, v, 5, 19)) * (1 - 0.35 * liso(dens, dens + 0.12, h)));
        };
        // el suelo del claro (pasto y tierra; sin selva, hasta lejos)
        const claro = nueva(), veg = nueva();
        {
          const R0 = selva ? 1 : 3.2, u0 = CU0 * R0 - 20, u1 = CU1 * R0 + 20, v0 = CV * R0 + 20, nu = 56, nv = 52, Pc = [], Cc = [];
          for (let j = 0; j <= nv; j++) {
            const v = -v0 + 2 * v0 * j / nv, f = [], fc = [];
            for (let i = 0; i <= nu; i++) {
              const u = u0 + (u1 - u0) * i / nu;
              f.push(E(u, v, 0.06));
              fc.push(cTierra.clone().lerp(cPasto, 0.5 + 0.45 * ruido(u, v, 10, 25)).multiplyScalar(0.86 + 0.18 * ruido(u, v, 3, 26)));
            }
            Pc.push(f); Cc.push(fc);
          }
          lamina(claro, Pc, Cc);
        }
        const ARB = [], PAL = [];
        if (selva) {
          // el dosel fino (alrededor del claro) y el grueso (hasta el horizonte llano)
          const IU0 = CU0 - 90, IU1 = CU1 + 90, IV = CV + 90, paso = Math.max(3.5, Math.sqrt((IU1 - IU0) * 2 * IV / 12000));
          const nIu = Math.ceil((IU1 - IU0) / paso), nIv = Math.ceil(2 * IV / paso), dI = nueva(), Pi = [], Ci = [];
          for (let j = 0; j <= nIv; j++) {
            const v = -IV + 2 * IV * j / nIv, f = [], fc = [];
            for (let i = 0; i <= nIu; i++) { const u = IU0 + (IU1 - IU0) * i / nIu, d = dosel(u, v); f.push(E(u, v, d.z)); fc.push(tonoDosel(u, v)); }
            Pi.push(f); Ci.push(fc);
          }
          lamina(dI, Pi, Ci);
          const fald = nueva();
          const filo = (pts) => { for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1];
            cara(fald, [E(a[0], a[1], a[2] - 7), E(b[0], b[1], b[2] - 7), E(b[0], b[1], b[2]), E(a[0], a[1], a[2])], cHueco, null); } };
          const bordeI = (n, fu) => { const pts = []; for (let k = 0; k <= n; k++) { const [u, v] = fu(k / n); pts.push([u, v, dosel(u, v).z]); } filo(pts); };
          bordeI(nIu, (f) => [IU0 + (IU1 - IU0) * f, -IV]); bordeI(nIu, (f) => [IU0 + (IU1 - IU0) * f, IV]);
          bordeI(nIv, (f) => [IU0, -IV + 2 * IV * f]); bordeI(nIv, (f) => [IU1, -IV + 2 * IV * f]);
          const Rr = 1700, ejU = ejes(-Rr, Rr, 12, 0.035), ejV = ejes(-Rr, Rr, 12, 0.035), dO = nueva(), Po = [], Co = [];
          const dentro = (u, v) => u > IU0 + 35 && u < IU1 - 35 && Math.abs(v) < IV - 35;
          for (const v of ejV) {
            const f = [], fc = [];
            for (const u of ejU) {
              const borde = 1 - liso(Rr - 240, Rr, Math.max(Math.abs(u), Math.abs(v)));
              f.push(E(u, v, dentro(u, v) ? -6 : jungla(u, v) * (0.4 + 0.6 * borde) - 0.6)); fc.push(tonoDosel(u, v).multiplyScalar(0.92 + 0.08 * borde));
            }
            Po.push(f); Co.push(fc);
          }
          lamina(dO, Po, Co);
          poner(dO, {}, 1); poner(dI, {}, 2); poner(fald, {}, 2);
          // árboles de la orilla del claro: tronco a la vista y copa en grumos que se junta con el dosel
          for (let k = 0, n = 0; k < 900 && n < 120; k++) {
            const lado = hz(k, 60); let u, v;
            if (lado < 0.5) { v = (hz(k, 61) < 0.5 ? -1 : 1) * (CV - 4 + 10 * hz(k, 62)); u = CU0 + (CU1 - CU0) * hz(k, 63); }
            else { u = hz(k, 61) < 0.5 ? CU0 + 4 - 10 * hz(k, 62) : CU1 - 4 + 10 * hz(k, 62); v = (hz(k, 63) - 0.5) * 2 * CV; }
            const e = enClaro(u, v); if (e < -7 || e > 6) continue;
            if (hz(k, 64) < 0.2) PAL.push([u, v, k]); else ARB.push([u, v, k]);
            n++;
          }
          for (const [u, v, k] of ARB) {
            const top = Math.max(DOSEL - 4, dosel(u, v).z), al = top - 3.5, P = E(u, v, -0.3), Tt = E(u, v, al);
            tubo(veg, P, Tt, (0.3 + 0.18 * hz(k, 70)) * M, 12, cTronco.clone().multiplyScalar(0.9 + 0.2 * hz(k, 71)));
            tubo(veg, E(u, v, al * 0.62), E(u + 2.6 * (hz(k, 79) - 0.5), v + 2.6 * (hz(k, 78) - 0.5), al * 0.85), 0.14 * M, 6, cTronco);
            for (let j = 0; j < 5; j++) { const an = TAU * (j / 5 + hz(k, 72)), rr = j ? 3.4 : 0;
              gema(veg, [Tt[0] + Math.cos(an) * rr * M, Tt[1] + (j ? -0.4 : 1.4) * M, Tt[2] + Math.sin(an) * rr * M], 4.4 * M, 2.4 * M, 4.0 * M, an,
                cHoja.clone().lerp(cHoja2, 0.35 * hz(k, 73 + j)).multiplyScalar(0.88 + 0.22 * hz(k, 77 + j))); }
            if (DG) for (let j = 0, nr = 3 + Math.round(3 * DG); j < nr; j++) {   // las raíces que se abren sobre el suelo (con desgaste)
              const an = TAU * (j / nr + hz(k, 95)), L = (1.2 + 2.4 * hz(k, 96 + j) * (0.5 + DG)), r0 = (0.3 + 0.18 * hz(k, 70)) * 0.8;
              const B = [u + Math.cos(an) * r0 * 0.6, v + Math.sin(an) * r0 * 0.6], Cm = [u + Math.cos(an + 0.2) * L * 0.5, v + Math.sin(an + 0.2) * L * 0.5], Ef = [u + Math.cos(an - 0.15) * L, v + Math.sin(an - 0.15) * L];
              tubo(veg, E(B[0], B[1], 0.9), E(Cm[0], Cm[1], 0.22), 0.16 * M, 7, cTronco.clone().multiplyScalar(0.85));
              tubo(veg, E(Cm[0], Cm[1], 0.22), E(Ef[0], Ef[1], 0.04), 0.09 * M, 6, cTronco.clone().multiplyScalar(0.8));
            }
            for (let j = 0; j < 3; j++)   // matas al pie
              gema(veg, E(u + 3 * (hz(k, 80 + j) - 0.5), v + 3 * (hz(k, 83 + j) - 0.5), 0.5), (0.9 + 0.6 * hz(k, 86 + j)) * M, 0.8 * M, 1.0 * M, TAU * hz(k, 89 + j), cMusgo.clone().multiplyScalar(1.05 + 0.15 * hz(k, 92 + j)));
          }
          for (const [u, v, k] of PAL) {   // palmas (corozo, genéricas) en la orilla
            const al = 6 + 5 * hz(k, 50), lean = 0.14 * (hz(k, 51) - 0.5), P = E(u, v, -0.2), Tt = E(u + lean * al, v + lean * al * 0.6, al);
            tubo(veg, P, Tt, 0.22 * M, 12, cTronco);
            for (let j = 0; j < 9; j++) { const an = TAU * j / 9 + hz(k, 52), Lh = 2.8 + 0.7 * hz(k, 53 + j);
              gema(veg, [Tt[0] + Math.cos(an) * Lh * 0.75 * M, Tt[1] - 0.5 * M, Tt[2] + Math.sin(an) * Lh * 0.75 * M], Lh * M, 0.12 * M, 0.45 * M, -an, cPalma.clone().multiplyScalar(0.85 + 0.3 * hz(k, 63 + j))); }
          }
          // emergentes: copas que sobresalen del dosel
          for (let k = 0, ne = 0; k < 1200 && ne < 230; k++) {
            const rad = 130 + 1100 * Math.pow(hz(k, 100), 1.4), an = TAU * hz(k, 101), u = rad * Math.cos(an), v = rad * Math.sin(an);
            const d = dosel(u, v); if (d.c < 0.95 || ruido(u, v, 60, 102) < 0.3) continue;
            const Tt = E(u, v, d.z + 1.4), s = 1 + 0.5 * hz(k, 103), c0 = cHoja2.clone().lerp(cHoja, 0.4 * hz(k, 104)).multiplyScalar(1.06);
            for (let j = 0; j < 3; j++) { const a2 = TAU * (j / 3 + hz(k, 105)), rr = j ? 3.4 * s : 0;
              gema(veg, [Tt[0] + Math.cos(a2) * rr * M, Tt[1] + (j ? 0 : 1.6 * s) * M, Tt[2] + Math.sin(a2) * rr * M], 5.2 * s * M, 2.6 * s * M, 4.8 * s * M, a2, c0.clone().multiplyScalar(0.9 + 0.2 * hz(k, 106 + j))); }
            ne++;
          }
        }
        // con desgaste, la orilla del claro se cierra: matas y renuevos que bajan del monte (sin entrar a la plaza)
        if (selva && DG) for (let k = 0, n = 0, NO = Math.round(220 * DG); k < NO * 5 && n < NO; k++) {
          const kk = 9000 + k, lado = hz(kk, 150); let u, v;
          if (lado < 0.5) { u = CU0 + (CU1 - CU0) * hz(kk, 151); v = (hz(kk, 152) < 0.5 ? -1 : 1) * (CV - 16 * hz(kk, 153)); }
          else { v = (hz(kk, 151) - 0.5) * 2 * CV; u = hz(kk, 152) < 0.5 ? CU0 + 16 * hz(kk, 153) : CU1 - 16 * hz(kk, 153); }
          const e = enClaro(u, v); if (e < -14 || e > 2) continue;
          if (u > PLAZA_U[0] * T - 1 && u < PLAZA_U[1] * T + 1 && Math.abs(v) < PLAZA_V * T + 1) continue;
          const s2 = (0.7 + 1.1 * hz(kk, 154)) * (0.8 + 0.4 * liso(-14, 0, e));
          gema(veg, E(u, v, 0.3 + 0.4 * s2), s2 * M, (0.6 + 0.5 * hz(kk, 155)) * s2 * M, s2 * (0.8 + 0.4 * hz(kk, 156)) * M, TAU * hz(kk, 157),
            cHoja.clone().lerp(cMusgo, 0.5 * hz(kk, 158)).multiplyScalar(0.9 + 0.25 * hz(kk, 159)));
          n++;
        }
        // matas y pasto alto sueltos en el claro (fuera de la plaza)
        for (let k = 0; k < 160; k++) {
          const u = CU0 + (CU1 - CU0) * hz(k, 110), v = (hz(k, 111) - 0.5) * 2 * CV;
          if (u > PLAZA_U[0] * T - 2 && u < PLAZA_U[1] * T + 2 && Math.abs(v) < PLAZA_V * T + 2) continue;
          if (selva && enClaro(u, v) > -4) continue;
          gema(veg, E(u, v, 0.35), (0.7 + 0.8 * hz(k, 112)) * M, (0.5 + 0.4 * hz(k, 113)) * M, (0.7 + 0.6 * hz(k, 114)) * M, TAU * hz(k, 115), cMusgo.clone().lerp(cPasto, 0.4).multiplyScalar(0.9 + 0.25 * hz(k, 116)));
        }

        // ===================== las mallas fijas =====================
        poner(claro, { desfase: 1 }, 2);
        poner(suelo, { desfase: 1 }, 2);
        poner(pir, {}, 2);
        poner(mold, {}, 3);
        poner(masc, {}, 3);
        poner(plat, {}, 2);
        poner(veg, {}, 3);
        if (veg0.pos.length) poner(veg0, {}, 3);
        // el contorno de lo fijo en el plano (contraste): pirámide, plaza y plataforma en la línea clara del estilo
        if (SEG && SEG.length) ctx.aristas(SEG, { color: COL.linea, px: 1.2 + 1.6 * CT, alfa: 0.55 + 0.4 * CT, orden: 8 });

        // ===================== con vida: guacamayas sobre el dosel y un pavo ocelado en la orilla =====================
        const NG = selva && !noche ? 3 : 0;
        const flG = NG ? ctx.flota("guacamaya", NG, { tamano: 2.2, lev: 0, orden: 6, semilla: p.semilla % 991, pose: "volar", pieza: p.id }) : null;
        const flPv = selva ? ctx.flota("pavo_ocelado", 1, { tamano: 1.3, lev: 0, orden: 6, semilla: (p.semilla * 3) % 991, pieza: p.id,
          pose: (i, t) => { const c = ((t + 1.3) % 9) / 9; return c < 0.55 ? "caminar" : "comer"; } }) : null;
        // el pavo: va y viene por la orilla sur del claro (lejos de la plaza), anda 0.3 m/s y se detiene a picotear
        const PV = { u0: -40 * T, u1: -5 * T, v: -(CV - 6) };
        // luciérnagas en la orilla del claro (de noche)
        let gP = null, matP = null, aK = null, NF = 0;
        if (noche) {
          NF = 70;
          const pos = new Float32Array(NF * 3); aK = new Float32Array(NF);
          for (let i = 0; i < NF; i++) {
            const lado = hz(i, 130); let u, v;
            if (lado < 0.5) { u = CU0 + (CU1 - CU0) * hz(i, 131); v = (hz(i, 132) < 0.5 ? -1 : 1) * (CV - 14 * hz(i, 133)); }
            else { v = (hz(i, 131) - 0.5) * 2 * CV; u = hz(i, 132) < 0.5 ? CU0 + 14 * hz(i, 133) : CU1 - 14 * hz(i, 133); }
            pos.set(E(u, v, 0.8 + 3 * hz(i, 134)), i * 3);
          }
          gP = new THREE.BufferGeometry(); gP.setAttribute("position", new THREE.BufferAttribute(pos, 3)); gP.setAttribute("aK", new THREE.BufferAttribute(aK, 1));
          matP = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 }, uTam: { value: M }, cA: { value: lin(COL.luces) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "attribute float aK; uniform float uPx, uTam; varying float vK; void main(){ vK = aK; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aK > 0.0 ? clamp(0.6 * uTam * uPx / max(1e-3, -mv.z), 1.5, 18.0) : 0.0; }",
            fragmentShader: "uniform vec3 cA; varying float vK; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; vec3 c = cA; vec3 s = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); float a = min(vK, 1.0) * (exp(-r * r * 6.0) + 0.6 * exp(-r * r * 40.0)); gl_FragColor = vec4(s * a, a); }" });
          const mP = new THREE.Points(gP, matP); mP.frustumCulled = false; mP.renderOrder = 9; scene.add(mP);
        }
        const st = { id: p.id, p, mats, M, T, CT, ux, uy, W2, E, base0, tem, flG, flPv, PV, NG, gP, matP, aK, NF, CV, estado: { templos: 0 }, t0: Object.assign({}, p.t0_fases || {}), AN };
        MAQ.GRUPOE.piezas[p.id] = { W2, E, estado: () => Object.assign({}, st.estado) };
        return st;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const p = s.p;
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.4 * kb;
        // la fase «templos»: la fase manda; sin evento, el parámetro (y nada antes del primer evento `fase` de ese nombre)
        let fT;
        if (ctx.faseEscrita && ctx.faseEscrita(s.id, "templos")) fT = clamp(+ctx.fase(s.id, "templos") || 0, 0, 1);
        else { const a = s.t0.templos; fT = a !== undefined && t < a ? 0 : clamp(+p.templos || 0, 0, 1); }
        s.estado.templos = fT;
        s.tem.forEach((Tm, i) => {
          // uno tras otro (norte, central, sur): cada uno sube en el 60 % de la fase, con su peso
          const u = clamp((fT - 0.2 * i) / 0.6, 0, 1);
          const k = s.AN ? s.AN.entraSale(u) : u * u * (3 - 2 * u);
          Tm.mesh.visible = k > 0.002;
          Tm.mesh.position.y = -(1 - k) * (Tm.H + 0.3) * s.M;
          if (Tm.ar) Tm.ar.mat.uniforms.uAlfa.value = (0.55 + 0.4 * s.CT) * ctx.suave(0.9, 1, k);   // su contorno, cuando ya subió
        });
        // las guacamayas: en círculo sobre el dosel del norte del claro, en bandada suelta
        if (s.flG) {
          for (let i = 0; i < s.NG; i++) {
            const w = 0.11, a = w * t + 0.55 * i + 0.3 * Math.sin(0.4 * t + i), R = (34 + 6 * i) * s.T;
            const cu = -20 * s.T, cv = s.CV + 30 * s.T;
            const u = cu + R * Math.cos(a), v = cv + 0.6 * R * Math.sin(a), z = DOSEL + 12 + 2.5 * i + 1.2 * Math.sin(0.9 * t + 2 * i);
            const du = -Math.sin(a), dv = 0.6 * Math.cos(a), dx = du * s.ux - dv * s.uy, dy = du * s.uy + dv * s.ux, l = Math.hypot(dx, dy) || 1;
            const [x, y] = s.W2(u, v);
            s.flG.poner(i, x, y, dx / l, dy / l, 1, 0, 4, { z: s.base0 + z * s.M });
          }
          s.flG.listo();
        }
        // el pavo ocelado: va y viene por la orilla (puro de t: camina el 55 % de cada ciclo de 9 s y picotea el resto)
        if (s.flPv) {
          const ciclo = 9, tt = t + 1.3, n = Math.floor(tt / ciclo), c = (tt - n * ciclo) / ciclo, andar = 0.55 * ciclo, L = s.PV.u1 - s.PV.u0;
          const d = 0.3 * (n * andar + Math.min(c * ciclo, andar)), m = ((d % (2 * L)) + 2 * L) % (2 * L);
          const uu = m < L ? s.PV.u0 + m : s.PV.u1 - (m - L), sg = m < L ? 1 : -1;
          const [x, y] = s.W2(uu, s.PV.v);
          s.flPv.poner(0, x, y, sg * s.ux, sg * s.uy, 1, 0, c < 0.55 ? 0.3 : 0, { z: s.base0 + 0.06 * s.M });
          s.flPv.listo();
        }
        if (s.gP) {
          for (let i = 0; i < s.NF; i++) { const w = 1.3 + 0.9 * ctx.hash(i, 180), f = 2 * Math.PI * ctx.hash(i, 181); s.aK[i] = Math.pow(Math.max(0, Math.sin(w * t + f)), 6); }
          s.gP.attributes.aK.needsUpdate = true;
          s.matP.uniforms.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
