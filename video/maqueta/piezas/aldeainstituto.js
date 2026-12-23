// Pieza «aldeainstituto» (ficha: aldeainstituto.json; reglas: scripts/maqueta_tipos/aldeainstituto.py): LA SECUNDARIA
// LEJOS, en METROS × `tamano`, centrada en `lugar` (la loma, a medio camino) y orientada por `rumbo` (u: de la aldea a la
// cabecera; v: a su izquierda). La aldea en u = −D/2, la cabecera en u = +D/2 (D = `distancia_m`).
// - LA ALDEA: casas genéricas, la mayoría de block (columnas y solera a la vista) y alguna de adobe (muro grueso de tierra y
//   corredor), sin afirmar el material del techo (un techo liso de tono neutro); milpas en parcelas con su cerco de postes
//   y alambre, árboles de patio y los VECINOS (personajes de la biblioteca) que caminan o platican.
// - LA ESCUELA PRIMARIA, chica: tres aulas en fila con corredor y TECHO DE LÁMINA (costillas), patio de tierra con su cerco
//   y su portón; niños en el patio y la maestra. De ahí salen (`salen_s`) jóvenes con mochila por la VEREDA hasta la PARADA
//   (una caseta) junto al camino.
// - EL CAMINO de tierra: sale de la aldea, sube la LOMA en `curvas` medias ondas entre pinos y baja a la cabecera por su calle
//   principal. EL BUS de pasajeros (genérico, ni escolar ni gratuito) llega a la parada en `bus_s`, suben `suben`, sigue
//   por el camino y se detiene junto a la plaza; quienes subieron bajan y entran al instituto.
// - LA CABECERA: cuadrícula de 4 × 4 manzanas con casas en hilera de uno y dos niveles, la PLAZA (kiosco, bancas, árboles),
//   la IGLESIA genérica con su atrio, el MERCADO (galera con puestos y vendedoras) y el INSTITUTO de nivel medio, genérico:
//   muro con portón, aulas en fila en L con corredor de columnas y patio con cancha y estudiantes.
// - De noche: ventanas de algunas casas, focos de los corredores, el mercado, la puerta de la iglesia, el alumbrado de la
//   cabecera y los faros del bus. La sierra al fondo. Sin texto, rótulos, marcas ni cifras: nada mide la distancia.
// - LA ALDEA LLENA (2026-12-15): huertos y milpas chicas ENTRE las casas (`milpas`), cercos de palos o de alambre en los
//   solares (`cercos`), ropa tendida en los patios (`ropa_tendida`), gallinas, y la TIENDA chica junto a la parada (`tienda`):
//   ventanilla con reja y mostrador, alero de lámina, banca y cajas, la tendera y gente frente a ella. El bus se lee de lejos
//   (`bus_tamano`, `bus_color`: el acento) y su arranque lo puede mandar un evento `fase` «arrancar» (con su sfx) o `arranca_s`.
// Publica MAQ.ALDEAINSTITUTO.piezas[id] = {bus(t) → {x, y, s, vis}, ...}. Seek puro: todo lo que se mueve es función de t.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const ALDEA_R = [82, 68], CAB_H = 88, U_PARADA = 62, V_PARADA = -7.5, CARRIL = 1.6, X_PUERTA = 4.95, L_BUS = 11.6;
  const U_TIENDA = 73, V_TIENDA = -14.5;               // la tienda, desde el centro de la aldea (junto a la parada)
  MAQ.ALDEAINSTITUTO = { ALDEA_R, CAB_H, U_TIENDA, V_TIENDA, piezas: {} };

  MAQ.PIEZAS.aldeainstituto = {
    orden: 8,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      const cTierraM = lin(COL.tierra_media), cTierraA = lin(COL.tierra_alta), cLuz = lin(COL.luces);
      const cTierra = cTierraM.clone().lerp(tonos.arena, 0.3).multiplyScalar(oscuro ? 0.95 : 0.9);
      const cCamino = cTierraM.clone().lerp(tonos.arena, 0.5).multiplyScalar(oscuro ? 1.05 : 0.98);
      const cRodada = cCamino.clone().multiplyScalar(0.84);
      const cPasto = tonos.campo.clone().lerp(tonos.verde, 0.35), cPasto2 = tonos.campo2.clone().lerp(tonos.verde, 0.2);
      const cBosque = tonos.verde.clone().lerp(tonos.campo2, 0.45).multiplyScalar(0.8);
      const cCalle = tonos.calle.clone().lerp(tonos.pavimento, 0.35), cBanq = tonos.pavimento.clone().lerp(tonos.muro, 0.3);
      const cPlaza = tonos.pavimento.clone().lerp(tonos.arena, 0.25), cPatio = tonos.pavimento.clone().lerp(tonos.muro, 0.15).multiplyScalar(0.95);
      const cRaya = tonos.muro.clone().lerp(tonos.techo, 0.2).multiplyScalar(1.1);
      const cBlock = tonos.muro.clone().lerp(tonos.pavimento, 0.35), cBlock2 = tonos.muro.clone().lerp(tonos.arena, 0.3);
      const cAdobe = cTierraA.clone().lerp(tonos.arena, 0.45), cRepello = tonos.muro.clone();
      const cZoc = tonos.muro.clone().lerp(tonos.asfalto, 0.5), cCol = tonos.pavimento.clone().lerp(tonos.asfalto, 0.25);
      const cTecho = tonos.techo.clone().lerp(tonos.asfalto, 0.25), cTecho2 = tonos.techo.clone().lerp(tonos.mal, 0.2).multiplyScalar(0.85);
      const cLamina = tonos.pavimento.clone().lerp(tonos.muro, 0.45).multiplyScalar(oscuro ? 1.05 : 0.95);
      const cPuerta = cTierraA.clone().lerp(tonos.asfalto, 0.45).multiplyScalar(0.8), cVent = tonos.linea.clone().lerp(tonos.agua, 0.2).multiplyScalar(0.7);
      const cVentL = cLuz.clone().multiplyScalar(0.9);
      const cFachadas = [tonos.muro.clone(), tonos.muro.clone().lerp(tonos.arena, 0.4), tonos.muro.clone().lerp(tonos.secundario, 0.25),
        tonos.muro.clone().lerp(tonos.bien, 0.18), tonos.muro.clone().lerp(tonos.mal, 0.15), tonos.muro.clone().lerp(tonos.agua, 0.2)];
      const cEscuela = tonos.muro.clone().lerp(tonos.agua, 0.18), cEscuelaZ = tonos.agua.clone().lerp(tonos.muro, 0.4).multiplyScalar(0.8);
      const cInst = tonos.muro.clone().lerp(tonos.secundario, 0.15), cInstZ = tonos.secundario.clone().lerp(tonos.asfalto, 0.3).multiplyScalar(0.9);
      const cIglesia = tonos.muro.clone().lerp(tonos.arena, 0.15).multiplyScalar(1.05);
      const cTronco = cTierraA.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.7), cHoja = tonos.verde.clone().multiplyScalar(0.72), cHoja2 = tonos.verde.clone().lerp(cTierraM, 0.25).multiplyScalar(0.8);
      const cPino = tonos.verde.clone().lerp(tonos.campo2, 0.3).multiplyScalar(dia ? 0.6 : oscuro ? 1.0 : 0.75), cPino2 = cPino.clone().lerp(tonos.bien, 0.12).multiplyScalar(1.15);
      const cMilpa = tonos.bien.clone().lerp(tonos.campo, 0.5).multiplyScalar(oscuro ? 0.75 : 0.62), cMilpa2 = cMilpa.clone().lerp(tonos.arena, 0.3);
      const cSurco = cTierraM.clone().lerp(tonos.asfalto, 0.25).multiplyScalar(0.8);
      const cPoste = cTierraA.clone().lerp(tonos.arena, 0.3).multiplyScalar(0.72), cAlambre = tonos.muro.clone().lerp(tonos.asfalto, 0.5);
      const cMetal = tonos.linea.clone().lerp(tonos.muro, 0.35);
      const cToldos = [tonos.secundario.clone(), tonos.mal.clone().lerp(tonos.muro, 0.3), tonos.bien.clone().lerp(tonos.muro, 0.35), tonos.agua.clone().lerp(tonos.muro, 0.3), tonos.medio.clone().lerp(tonos.muro, 0.3)];
      const cSierra = [0, 1].map((j) => cTierraA.clone().lerp(tonos.verde, 0.5 - 0.12 * j).lerp(tonos.agua, 0.2 + 0.2 * j).multiplyScalar((oscuro ? 1.1 : 0.85) * (1 + 0.1 * j)));
      const OCT = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const liso = (a, b, x) => { const v = clamp((x - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };

      // ---- caras con la luz horneada
      const cara = (acc, P, col, ref) => {
        const [A, Bq, , D] = P, e1 = [Bq[0] - A[0], Bq[1] - A[1], Bq[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
        if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
        for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
        acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
      };
      const bx = (acc, X, a0, a1, h0, h1, b0, b1, col, op = {}) => {
        const C = X((a0 + a1) / 2, (h0 + h1) / 2, (b0 + b1) / 2);
        const F = [[[a0, h1, b0], [a1, h1, b0], [a1, h1, b1], [a0, h1, b1]], [[a0, h0, b0], [a1, h0, b0], [a1, h0, b1], [a0, h0, b1]],
          [[a0, h0, b1], [a1, h0, b1], [a1, h1, b1], [a0, h1, b1]], [[a0, h0, b0], [a0, h0, b1], [a0, h1, b1], [a0, h1, b0]],
          [[a1, h0, b0], [a1, h0, b1], [a1, h1, b1], [a1, h1, b0]], [[a0, h0, b0], [a1, h0, b0], [a1, h1, b0], [a0, h1, b0]]];
        F.forEach((q, k) => {
          if ((k === 0 && op.sinTope) || (k === 1 && !op.fondo)) return;
          const V = q.map((a) => X(a[0], a[1], a[2])), m = [0, 1, 2].map((j) => (V[0][j] + V[1][j] + V[2][j] + V[3][j]) / 4 - C[j]);
          cara(acc, V, k === 0 && op.tope ? op.tope : col, m);
        });
      };
      const tubo = (acc, A, Bp, r, seg, col, tapa) => {
        const d = [Bp[0] - A[0], Bp[1] - A[1], Bp[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
        let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
        const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
        const o = (t) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * r), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
        for (let i = 0; i < seg; i++) {
          const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg, va = o(t0), vb = o(t1);
          cara(acc, [S(A, va), S(A, vb), S(Bp, vb), S(Bp, va)], col, o((t0 + t1) / 2));
          if (tapa) cara(acc, [S(Bp, va), S(Bp, vb), Bp, Bp], tapa, a);
        }
      };
      const cono = (acc, P, r, h, seg, col) => {
        const T = [P[0], P[1] + h, P[2]];
        for (let i = 0; i < seg; i++) {
          const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg, am = (a0 + a1) / 2;
          const A = [P[0] + r * Math.cos(a0), P[1], P[2] + r * Math.sin(a0)], B = [P[0] + r * Math.cos(a1), P[1], P[2] + r * Math.sin(a1)];
          cara(acc, [A, B, T, T], col, [Math.cos(am), r / h, Math.sin(am)]);
          cara(acc, [A, B, P, P], col.clone().multiplyScalar(0.55), [0, -1, 0]);
        }
      };
      const gema = (acc, P, rx, ry, rz, rot, col) => {
        const cr = Math.cos(rot), sr = Math.sin(rot), c = new THREE.Color();
        for (let i = 0; i < OCT.length; i += 9) {
          const v = [];
          for (let j = 0; j < 9; j += 3) { const x = OCT[i + j] * rx, y = OCT[i + j + 1] * ry, z = OCT[i + j + 2] * rz; v.push([P[0] + x * cr - z * sr, P[1] + y, P[2] + x * sr + z * cr]); }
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
      const nueva = () => malla.nueva();

      return piezas.map((p, np) => {
        const K = clamp(+p.tamano || 1, 0.6, 2), M = metros(1) * K;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = (p.semilla | 0) * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const D = +p.D || 600, wL = +p.w || 190, VV = Math.max(230, 0.42 * D);
        const MILP = clamp(p.milpas !== undefined && p.milpas !== null ? +p.milpas : 0.6, 0, 1), CERCOS = p.cercos !== false, ROPA = p.ropa_tendida !== false, TIENDA = p.tienda !== false;
        const BT = clamp(+p.bus_tamano || 1.3, 1, 2), BUS_ACENTO = p.bus_color !== "variante";
        const CA = -D / 2, CC = D / 2;
        const W = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const gnd = (u, v) => { const [x, y] = W(u, v); return ctx.altura(x, y); };
        const E = (u, v, h) => { const [x, y] = W(u, v); return [x, ctx.altura(x, y) + h * M, -y]; };
        const marco = (u0, v0, ang, b0) => {
          const ca = Math.cos(ang), sa = Math.sin(ang);
          return (a, h, b) => { const [x, y] = W(u0 + a * ca - b * sa, v0 + a * sa + b * ca); return [x, b0 + h * M, -y]; };
        };
        // el suelo más bajo bajo una huella (para que nada flote en una ladera)
        const baseMin = (u, v, A2, B2, ang) => { const ca = Math.cos(ang), sa = Math.sin(ang); let m = 1e9;
          for (const [a, b] of [[-A2, -B2], [A2, -B2], [A2, B2], [-A2, B2], [0, 0]]) m = Math.min(m, gnd(u + a * ca - b * sa, v + a * sa + b * ca)); return m; };
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const m = new THREE.Mesh(malla.geometria(acc), malla.material(op || {})); m.frustumCulled = false; m.renderOrder = orden || 3; scene.add(m); mats.push(m.material); return m; };

        // ================= el camino: su eje en metros locales, el largo y los puntos a un lado
        const EJ = p.eje, NE = EJ.length, SE = [0];
        for (let i = 1; i < NE; i++) SE.push(SE[i - 1] + Math.hypot(EJ[i][0] - EJ[i - 1][0], EJ[i][1] - EJ[i - 1][1]));
        const LT = SE[NE - 1];
        const enEje = (s, d) => {                            // → [u, v, tu, tv]: d > 0 a la izquierda de quien va a la cabecera
          const ss = clamp(s, 0, LT); let lo = 0, hi = NE - 1;
          while (hi - lo > 1) { const m = (lo + hi) >> 1; if (SE[m] <= ss) lo = m; else hi = m; }
          const f = (ss - SE[lo]) / Math.max(1e-6, SE[hi] - SE[lo]);
          const a = EJ[Math.max(0, lo - 1)], b = EJ[Math.min(NE - 1, hi + 1)];
          let tu = b[0] - a[0], tv = b[1] - a[1]; const n = Math.hypot(tu, tv) || 1; tu /= n; tv /= n;
          const u = EJ[lo][0] + (EJ[hi][0] - EJ[lo][0]) * f, v = EJ[lo][1] + (EJ[hi][1] - EJ[lo][1]) * f;
          return [u - tv * d, v + tu * d, tu, tv];
        };
        const sDeU = (uq) => { let best = 0, bd = 1e9; for (let i = 0; i < NE; i++) { const d = Math.abs(EJ[i][0] - uq); if (d < bd) { bd = d; best = i; } } return SE[best]; };
        const distEje = (u, v) => { let m = 1e9; for (let i = 0; i < NE; i += 1) { const d = (EJ[i][0] - u) ** 2 + (EJ[i][1] - v) ** 2; if (d < m) m = d; } return Math.sqrt(m); };
        const VER = p.vereda;
        const distPol = (P, u, v) => { let m = 1e9; for (let i = 0; i + 1 < P.length; i++) { const [ax, ay] = P[i], [bx2, by] = P[i + 1], dx = bx2 - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
          const tt = clamp(((u - ax) * dx + (v - ay) * dy) / L2, 0, 1); m = Math.min(m, Math.hypot(u - ax - dx * tt, v - ay - dy * tt)); } return m; };

        // zonas (para que nada se encime)
        const ESC = { u0: CA + 25, u1: CA + 55, v0: -40, v1: -16 };                       // el lote de la escuela
        const enEsc = (u, v, m) => u > ESC.u0 - m && u < ESC.u1 + m && v > ESC.v0 - m && v < ESC.v1 + m;
        const PAR = [CA + U_PARADA + 2, V_PARADA - 1];                                      // la caseta de la parada
        const dAldea = (u, v) => Math.hypot((u - CA) / ALDEA_R[0], v / ALDEA_R[1]);
        const enCab = (u, v, m) => Math.abs(u - CC) < CAB_H + m && Math.abs(v) < CAB_H + m;
        const TIE = [CA + U_TIENDA, V_TIENDA];                                            // la tienda (su centro)
        const enTie = (u, v, m) => TIENDA && Math.hypot(u - TIE[0], v - TIE[1]) < 6.5 + m;

        // ================= el suelo: una lámina sobre el relieve (la loma, plana en los pueblos)
        const suelo = nueva(), U0 = CA - 200, U1 = CC + CAB_H + 140, PASO = 6;
        const NU = Math.ceil((U1 - U0) / PASO), NV = Math.ceil(2 * VV / PASO);
        const bosque = (u, v) => ruido(u, v, 60, 3);
        const loma = (u) => (Math.abs(u) < wL + 20 ? 1 : 0);
        const Pg = [], Cg = [];
        for (let j = 0; j <= NV; j++) {
          const v = -VV + j * 2 * VV / NV, fila = [], filc = [];
          for (let i = 0; i <= NU; i++) {
            const u = U0 + i * (U1 - U0) / NU, n1 = ruido(u, v, 25, 4), n2 = ruido(u, v, 7, 5);
            let c = cPasto.clone().lerp(cPasto2, 0.5 * n1).multiplyScalar(0.9 + 0.14 * n2);
            const bq = bosque(u, v), da = dAldea(u, v);
            if (loma(u) && bq > 0.45) c.lerp(cBosque, 0.6 * liso(0.45, 0.65, bq));
            if (da < 1.15) c.lerp(cTierra, 0.45 * (1 - liso(0.8, 1.15, da)) * (0.6 + 0.6 * n1));
            if (enCab(u, v, 6)) c.lerp(cTierra, 0.35);
            fila.push(E(u, v, 0.03)); filc.push(c);
          }
          Pg.push(fila); Cg.push(filc);
        }
        lamina(suelo, Pg, Cg);

        // ================= el camino de tierra (con huellas de rodada); en la cabecera, la calle
        const camino = nueva();
        const Pc = [], Cc = [], DS = 3, NR = Math.ceil(LT / DS), uCab = CC - CAB_H;
        for (let i = 0; i <= NR; i++) {
          const s = Math.min(LT, i * DS), fila = [], filc = [];
          const [uu] = enEje(s, 0), enC = uu > uCab - 2;
          for (const [d, kc] of [[-4.2, 0.92], [-3.2, 1.0], [-1.9, 0.86], [-1.2, 1.02], [0, 1.04], [1.2, 1.02], [1.9, 0.86], [3.2, 1.0], [4.2, 0.92]]) {
            const [a, b] = enEje(s, d);
            fila.push(E(a, b, Math.abs(d) > 4 ? 0.06 : 0.12));
            const c = enC ? cCalle.clone().multiplyScalar(0.95 + 0.08 * ruido(a, b, 3, 6)) : (kc < 0.9 ? cRodada : cCamino).clone().multiplyScalar(kc * (0.92 + 0.12 * ruido(a, b, 4, 7)));
            filc.push(Math.abs(d) > 4 && !enC ? c.lerp(cPasto, 0.45) : c);
          }
          Pc.push(fila); Cc.push(filc);
        }
        lamina(camino, Pc, Cc);
        // la vereda: un sendero de tierra apisonada de 1.4 m
        for (let i = 0; i + 1 < VER.length; i++) {
          const [a0, b0] = VER[i], [a1, b1] = VER[i + 1], dx = a1 - a0, dy = b1 - b0, L = Math.hypot(dx, dy) || 1, nx = -dy / L * 0.75, ny = dx / L * 0.75;
          const n = Math.ceil(L / 1.5);
          for (let k = 0; k < n; k++) {
            const f0 = k / n, f1 = (k + 1) / n, P = (f, s) => E(a0 + dx * f + nx * s, b0 + dy * f + ny * s, 0.09);
            cara(camino, [P(f0, -1), P(f1, -1), P(f1, 1), P(f0, 1)], cCamino.clone().lerp(cTierra, 0.4).multiplyScalar(0.95 + 0.1 * hz(i * 50 + k, 8)), [0, 1, 0]);
          }
        }

        // ================= la cabecera: calles, banquetas y manzanas
        const calles = nueva(), solido = nueva(), plantas = nueva();
        const LIN = [-88, -44, 0, 44, 88];
        for (const c of LIN) {                     // calles a lo largo de u (v = c) y a lo largo de v (u' = c)
          if (c !== 0) for (let u = -CAB_H - 4; u < CAB_H + 4; u += 4) cara(calles, [E(CC + u, c - 4, 0.1), E(CC + u + 4, c - 4, 0.1), E(CC + u + 4, c + 4, 0.1), E(CC + u, c + 4, 0.1)], cCalle.clone().multiplyScalar(0.93 + 0.1 * hz(u * 7 + c, 9)), [0, 1, 0]);
          for (let v = -CAB_H - 4; v < CAB_H + 4; v += 4) cara(calles, [E(CC + c - 4, v, 0.1), E(CC + c + 4, v, 0.1), E(CC + c + 4, v + 4, 0.1), E(CC + c - 4, v + 4, 0.1)], cCalle.clone().multiplyScalar(0.93 + 0.1 * hz(v * 5 + c, 10)), [0, 1, 0]);
        }
        const manzana = (i, j) => ({ u0: CC - 88 + 44 * i + 4, u1: CC - 88 + 44 * (i + 1) - 4, v0: -88 + 44 * j + 4, v1: -88 + 44 * (j + 1) - 4 });
        for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {             // banqueta alrededor de cada manzana
          const m = manzana(i, j), X = marco(0, 0, 0, gnd(m.u0, m.v0));
          for (const [a0, a1, b0, b1] of [[m.u0, m.u1, m.v0, m.v0 + 1.3], [m.u0, m.u1, m.v1 - 1.3, m.v1], [m.u0, m.u0 + 1.3, m.v0, m.v1], [m.u1 - 1.3, m.u1, m.v0, m.v1]])
            bx(calles, X, a0, a1, 0.05, 0.22, b0, b1, cBanq);
        }

        // ---- piezas comunes: ventana (con luz de noche), puerta, techos
        const luces = [];                                     // [u, v, h, tam, k]: los puntos que brillan de noche
        const ventana = (acc, X, a, h0, h1, b, w, lit, cMarco) => {
          const q0 = acc.pos.length / 3;
          bx(acc, X, a - w / 2, a + w / 2, h0, h1, b - 0.05, b + 0.02, lit ? cVentL : cVent);
          if (lit) malla.marcarLuz(acc, q0, 0.85);
          bx(acc, X, a - w / 2 - 0.08, a + w / 2 + 0.08, h0 - 0.1, h0, b - 0.1, b + 0.02, cMarco || cZoc);
        };
        const techo2 = (acc, X, A2, B2, hh, cum, al, col) => {           // dos aguas con la cumbrera a lo largo de a
          for (const s of [-1, 1]) cara(acc, [X(-A2 - al, hh - 0.12, s * (B2 + al)), X(A2 + al, hh - 0.12, s * (B2 + al)), X(A2 + al, cum, 0), X(-A2 - al, cum, 0)], col.clone().multiplyScalar(s > 0 ? 1 : 0.93), [0, 1, 0]);
        };
        const muroTri = (acc, X, A2, B2, hh, cum, col) => {
          for (const s of [-1, 1]) cara(acc, [X(s * A2, hh, -B2), X(s * A2, hh, B2), X(s * A2, cum - 0.05, 0.001), X(s * A2, cum - 0.05, -0.001)], col, X(s * 5, 0, 0).map((q, j) => q - X(0, 0, 0)[j]));
        };
        const techo1 = (acc, X, a0, a1, b0, b1, hAlto, hBajo, col, grosor = 0.12) => {   // una agua: alto en b1, bajo en b0
          cara(acc, [X(a0, hBajo, b0), X(a1, hBajo, b0), X(a1, hAlto, b1), X(a0, hAlto, b1)], col, [0, 1, 0]);
          cara(acc, [X(a0, hBajo - grosor, b0), X(a1, hBajo - grosor, b0), X(a1, hBajo, b0), X(a0, hBajo, b0)], col.clone().multiplyScalar(0.7), null);
          cara(acc, [X(a0, hAlto - grosor, b1), X(a1, hAlto - grosor, b1), X(a1, hAlto, b1), X(a0, hAlto, b1)], col.clone().multiplyScalar(0.7), null);
        };
        const costillas = (acc, X, a0, a1, b0, b1, hAlto, hBajo, col) => {   // la lámina acanalada: costillas a lo largo de la pendiente
          for (let a = a0 + 0.2; a < a1; a += 0.42) cara(acc, [X(a, hBajo + 0.035, b0), X(a + 0.1, hBajo + 0.035, b0), X(a + 0.1, hAlto + 0.035, b1), X(a, hAlto + 0.035, b1)], col.clone().multiplyScalar(1.12), [0, 1, 0]);
        };
        // una casa de la aldea o de las orillas: block (columnas y solera a la vista) o adobe (muro grueso y corredor)
        const casaRural = (c) => {
          const A2 = c.la / 2, B2 = c.lb / 2, g = baseMin(c.u, c.v, A2 + 0.5, B2 + 0.5, c.ang) - 0.15 * M, X = marco(c.u, c.v, c.ang, g);
          const adobe = c.tipo === "adobe", hh = adobe ? 2.7 : 2.6 + 0.3 * hz(c.k, 20), cm = adobe ? cAdobe.clone().multiplyScalar(0.92 + 0.12 * hz(c.k, 21)) : (c.k % 3 === 0 ? cBlock : c.k % 3 === 1 ? cBlock2 : cRepello).clone().multiplyScalar(0.92 + 0.1 * hz(c.k, 22));
          bx(solido, X, -A2 - 0.1, A2 + 0.1, 0, 0.55, -B2 - 0.1, B2 + 0.1, cZoc);
          bx(solido, X, -A2, A2, 0.55, hh, -B2, B2, cm);
          if (!adobe) {                                     // columnas en las esquinas y la solera de arriba (block)
            for (const sa of [-1, 1]) for (const sb of [-1, 1]) bx(solido, X, sa * A2 - 0.12, sa * A2 + 0.12, 0.5, hh + 0.02, sb * B2 - 0.12, sb * B2 + 0.12, cCol);
            bx(solido, X, -A2 - 0.04, A2 + 0.04, hh - 0.22, hh + 0.02, -B2 - 0.04, B2 + 0.04, cCol);
            // las hiladas: líneas tenues cada 0.4 m en el frente
            for (let h = 0.95; h < hh - 0.3; h += 0.4) bx(solido, X, -A2 + 0.14, A2 - 0.14, h, h + 0.025, -B2 - 0.03, -B2 - 0.01, cm.clone().multiplyScalar(0.86));
          }
          const tl = (c.k % 2 ? cTecho : cTecho2).clone().multiplyScalar(0.9 + 0.12 * hz(c.k, 23));
          if (c.techo === 1) techo1(solido, X, -A2 - 0.4, A2 + 0.4, -B2 - 0.6, B2 + 0.4, hh + 0.55, hh - 0.05, tl);
          else { const cum = hh + 0.8 + 0.2 * hz(c.k, 24); techo2(solido, X, A2, B2, hh, cum, 0.45, tl); muroTri(solido, X, A2, B2, hh, cum, cm.clone().multiplyScalar(0.95)); }
          bx(solido, X, -0.45 + c.pu, 0.45 + c.pu, 0.55, 2.4, -B2 - 0.05, -B2 + 0.02, cPuerta);
          for (const s of [-1, 1]) { if (Math.abs(s * A2 * 0.55 - c.pu) < 1.2) continue; ventana(solido, X, s * A2 * 0.55, 1.2, 2.0, -B2, adobe ? 0.6 : 1.0, noche && hz(c.k * 3 + s, 25) < 0.5); }
          if (adobe) {                                      // el corredor: un alero sobre horcones
            techo1(solido, X, -A2, A2, -B2 - 2.0, -B2, hh - 0.1, hh - 0.55, tl.clone().multiplyScalar(0.95), 0.08);
            for (const a of [-A2 + 0.2, 0.0, A2 - 0.2]) if (Math.abs(a - c.pu) > 0.7) tubo(solido, X(a, 0.4, -B2 - 1.85), X(a, hh - 0.5, -B2 - 1.85), 0.09 * M, 6, cPoste);
          }
          if (c.pila) bx(solido, X, A2 + 0.3, A2 + 1.5, 0, 0.85, -B2 + 0.3, -B2 + 1.1, cCol);       // una pila junto a la casa
          if (noche && hz(c.k, 26) < 0.35) luces.push([c.u + (c.pu * Math.cos(c.ang) + (B2 + 0.6) * Math.sin(c.ang)), c.v + (c.pu * Math.sin(c.ang) - (B2 + 0.6) * Math.cos(c.ang)), 2.4, 0.8, 0.7]);
        };
        // el cerco de postes y dos hilos a lo largo de una polilínea
        const cerco = (P, paso, alto) => {
          for (let i = 0; i + 1 < P.length; i++) {
            const [a0, b0] = P[i], [a1, b1] = P[i + 1], L = Math.hypot(a1 - a0, b1 - b0), n = Math.max(1, Math.round(L / paso));
            for (let k = 0; k <= n; k++) {
              if (k === n && i + 2 < P.length) continue;
              const u = a0 + (a1 - a0) * k / n, v = b0 + (b1 - b0) * k / n, g = gnd(u, v), [x, y] = W(u, v);
              tubo(solido, [x, g - 0.1 * M, -y], [x, g + alto * (0.95 + 0.1 * hz(i * 40 + k, 27)) * M, -y], 0.06 * M, 5, cPoste);
              if (k < n) { const u2 = a0 + (a1 - a0) * (k + 1) / n, v2 = b0 + (b1 - b0) * (k + 1) / n, g2 = gnd(u2, v2), [x2, y2] = W(u2, v2);
                for (const h of [alto * 0.45, alto * 0.85]) tubo(solido, [x, g + h * M, -y], [x2, g2 + h * M, -y2], 0.012 * M, 3, cAlambre); }
            }
          }
        };
        // el cerco de palos: varas paradas muy juntas, de alto desparejo, amarradas a dos travesaños
        const cercoPalos = (P, alto, k0) => {
          for (let i = 0; i + 1 < P.length; i++) {
            const [a0, b0] = P[i], [a1, b1] = P[i + 1], L = Math.hypot(a1 - a0, b1 - b0), n = Math.max(2, Math.round(L / 0.32));
            for (let k = 0; k <= n; k++) {
              const kk = k0 * 997 + i * 131 + k, f = k / n, u = a0 + (a1 - a0) * f, v = b0 + (b1 - b0) * f, g = gnd(u, v), [x, y] = W(u, v);
              const al = alto * (0.82 + 0.3 * hz(kk, 270)), lad = (hz(kk, 271) - 0.5) * 0.12;
              tubo(solido, [x, g - 0.1 * M, -y], [x + lad * M, g + al * M, -y + lad * 0.5 * M], 0.035 * M, 4, cPoste.clone().multiplyScalar(0.82 + 0.3 * hz(kk, 272)));
            }
            const g0 = gnd(a0, b0), g1 = gnd(a1, b1), [x0, y0] = W(a0, b0), [x1, y1] = W(a1, b1);
            for (const h of [alto * 0.3, alto * 0.72]) tubo(solido, [x0, g0 + h * M, -y0], [x1, g1 + h * M, -y1], 0.03 * M, 4, cPoste.clone().multiplyScalar(0.75));
          }
        };
        // la ropa tendida: dos postes, el alambre y prendas de colores (camisas, pantalones, sábanas, toallas)
        const cRopa = [tonos.mal.clone().lerp(tonos.muro, 0.25), tonos.agua.clone().lerp(tonos.muro, 0.2), tonos.medio.clone().lerp(tonos.muro, 0.2),
          tonos.secundario.clone().lerp(tonos.muro, 0.3), tonos.muro.clone().multiplyScalar(1.08), tonos.bien.clone().lerp(tonos.muro, 0.35)];
        const tendedero = (X, a0, a1, b, k) => {
          for (const a of [a0, a1]) bx(solido, X, a - 0.05, a + 0.05, -0.1, 2.0, b - 0.05, b + 0.05, cPoste);
          tubo(solido, X(a0, 1.9, b), X(a1, 1.9, b), 0.012 * M, 3, cAlambre);
          const n = 3 + Math.floor(3 * hz(k, 280));
          for (let q = 0; q < n; q++) {
            const am = a0 + (a1 - a0) * (q + 0.5) / n, w = Math.min((a1 - a0) / n * 0.42, 0.25 + 0.2 * hz(k * 7 + q, 281)), largo = 0.5 + 0.55 * hz(k * 7 + q, 282);
            bx(solido, X, am - w, am + w, 1.88 - largo, 1.88, b - 0.025, b + 0.025, cRopa[(k + q) % cRopa.length].clone().multiplyScalar(0.85 + 0.25 * hz(k * 7 + q, 283)));
          }
        };
        const arbol = (u, v, alto, k) => {
          const g = gnd(u, v), [x, y] = W(u, v), R = alto * (0.3 + 0.1 * hz(k, 30));
          tubo(plantas, [x, g - 0.2 * M, -y], [x, g + alto * 0.6 * M, -y], 0.04 * alto * M, 8, cTronco);
          gema(plantas, [x, g + alto * 0.72 * M, -y], R * M, R * 0.75 * M, R * M, hz(k, 31) * 3, hz(k, 32) < 0.5 ? cHoja : cHoja2);
          gema(plantas, [x + 0.25 * R * M, g + alto * 0.9 * M, -y + 0.2 * R * M], R * 0.7 * M, R * 0.55 * M, R * 0.7 * M, hz(k, 33) * 3, cHoja.clone().multiplyScalar(1.1));
        };
        const pino = (u, v, alto, k) => {
          const g = gnd(u, v), [x, y] = W(u, v), P = [x, g, -y], T = 4 + (k % 2), rb = alto * (0.26 + 0.06 * hz(k, 34));
          tubo(plantas, [P[0], P[1] - 0.3 * M, P[2]], [P[0], P[1] + alto * 0.45 * M, P[2]], 0.012 * alto * M, 6, cTronco);
          for (let j = 0; j < T; j++) {
            const y0 = alto * (0.22 + 0.62 * j / T), rr = rb * (1 - 0.68 * j / T), hh = alto * (0.42 - 0.04 * j);
            cono(plantas, [P[0], P[1] + y0 * M, P[2]], rr * M, hh * M, 9, (j % 2 ? cPino2 : cPino).clone().multiplyScalar(0.92 + 0.14 * hz(k, 35 + j)));
          }
        };

        // ================= LA ESCUELA PRIMARIA: tres aulas en fila, corredor, techo de lámina, patio, cerco y portón
        {
          const g = baseMin((ESC.u0 + ESC.u1) / 2, -36, 14, 4, 0) - 0.1 * M, X = marco(0, 0, 0, g);
          const a0 = CA + 28, a1 = CA + 52, b0 = -39.5, b1 = -32.5, hh = 3.2;
          bx(solido, X, a0 - 0.1, a1 + 0.1, 0, 0.45, b0 - 0.1, b1 + 2.6, cZoc, { tope: cBanq });            // la plataforma con el corredor
          bx(solido, X, a0, a1, 0.45, hh, b0, b1, cEscuela);
          bx(solido, X, a0 - 0.02, a1 + 0.02, 0.45, 1.4, b1 - 0.02, b1 + 0.03, cEscuelaZ);                     // el zócalo pintado del frente
          for (let k = 0; k < 3; k++) {
            const am = a0 + 4 + 8 * k;
            bx(solido, X, am - 2.6, am - 1.6, 0.45, 2.5, b1, b1 + 0.06, cPuerta);
            bx(solido, X, am - 0.6, am + 3.2, 1.5, 2.6, b1, b1 + 0.06, cVent);
            for (let a = am - 0.6; a <= am + 3.2; a += 0.42) bx(solido, X, a, a + 0.04, 1.5, 2.6, b1 + 0.05, b1 + 0.09, cMetal);   // los barrotes
            if (k) bx(solido, X, am - 4.12, am - 3.88, 0.45, hh, b1, b1 + 0.08, cCol);
          }
          techo1(solido, X, a0 - 0.5, a1 + 0.5, b1 + 2.7, b0 - 0.6, hh + 0.75, hh - 0.05, cLamina);
          costillas(solido, X, a0 - 0.5, a1 + 0.5, b1 + 2.7, b0 - 0.6, hh + 0.75, hh - 0.05, cLamina);
          for (let a = a0 + 0.2; a <= a1; a += 4) tubo(solido, X(a, 0.45, b1 + 2.3), X(a, hh - 0.02, b1 + 2.3), 0.09 * M, 8, cCol);   // los pilares del corredor
          // el patio de tierra, el asta y el cerco con su portón
          const gp = gnd(CA + 40, -24);
          for (let u = ESC.u0; u < ESC.u1; u += 2) for (let v = -29.5; v < ESC.v1; v += 2) cara(calles, [E(u, v, 0.08), E(u + 2, v, 0.08), E(u + 2, v + 2, 0.08), E(u, v + 2, 0.08)], cTierra.clone().lerp(tonos.arena, 0.3).multiplyScalar(0.92 + 0.1 * hz(u * 13 + v, 36)), [0, 1, 0]);
          const [xa, ya] = W(CA + 30, -24); tubo(solido, [xa, gp, -ya], [xa, gp + 6 * M, -ya], 0.05 * M, 8, cMetal);
          cerco([[ESC.u0, ESC.v0], [ESC.u0, ESC.v1], [CA + 48.5, ESC.v1]], 2.2, 1.6);
          cerco([[CA + 51.5, ESC.v1], [ESC.u1, ESC.v1], [ESC.u1, ESC.v0], [ESC.u0, ESC.v0]], 2.2, 1.6);
          for (const a of [CA + 48.5, CA + 51.5]) { const [x, y] = W(a, ESC.v1); tubo(solido, [x, gnd(a, ESC.v1), -y], [x, gnd(a, ESC.v1) + 2.1 * M, -y], 0.08 * M, 8, cMetal); }
          if (noche) luces.push([CA + 40, b1 + 1.6, hh - 0.3, 0.9, 0.8]);
        }
        // ================= LA PARADA: una caseta de tres paredes con banca, junto al camino
        {
          const [, , tu, tv] = enEje(sDeU(PAR[0]), 0), ang = Math.atan2(tv, tu), g = gnd(PAR[0], PAR[1]) - 0.05 * M, X = marco(PAR[0], PAR[1], ang, g);
          bx(solido, X, -1.8, 1.8, 0, 0.18, -1.0, 0.9, cBanq);
          bx(solido, X, -1.7, 1.7, 0.18, 2.3, -0.95, -0.8, cBlock2);
          for (const s of [-1, 1]) bx(solido, X, s * 1.7 - 0.08, s * 1.7 + 0.08, 0.18, 2.3, -0.95, 0.6, cBlock2);
          techo1(solido, X, -2.0, 2.0, 1.0, -1.15, 2.55, 2.35, cLamina, 0.06);
          bx(solido, X, -1.4, 1.4, 0.45, 0.55, -0.75, -0.35, cPoste);
        }

        // ================= LA TIENDA: block con ventanilla de reja y mostrador, alero de lámina, banca, cajas y tonel
        const TI = (() => {
          if (!TIENDA) return null;
          const [eu, ev] = enEje(sDeU(TIE[0]), 0), ang = Math.atan2(ev - TIE[1], eu - TIE[0]) + Math.PI / 2;
          const A2 = 3.3, B2 = 2.6, hh = 2.9, g = baseMin(TIE[0], TIE[1], A2 + 2.5, B2 + 2.5, ang) - 0.1 * M, X = marco(TIE[0], TIE[1], ang, g);
          const ca = Math.cos(ang), sa = Math.sin(ang), UV = (a, b) => [TIE[0] + a * ca - b * sa, TIE[1] + a * sa + b * ca];
          const cm = cBlock2.clone().lerp(tonos.secundario, 0.12), cInt = cVent.clone().lerp(cPuerta, 0.5).multiplyScalar(0.7);
          const cFranja = cToldos[(p.semilla | 0) % cToldos.length].clone().multiplyScalar(0.95);
          const W0 = -1.7, W1 = 1.0, D0 = 1.6, D1 = 2.6;                          // la ventanilla y la puerta (a lo largo del frente)
          bx(solido, X, -A2 - 0.1, A2 + 0.1, 0, 0.3, -B2, B2 + 0.1, cZoc, { tope: cBanq });            // el piso
          bx(solido, X, -A2 - 0.3, A2 + 0.3, 0, 0.14, -B2 - 2.4, -B2, cZoc, { tope: cBanq.clone().multiplyScalar(0.95) });   // la banqueta del frente
          bx(solido, X, -A2, A2, 0.3, hh, B2 - 0.2, B2, cm);                                  // atrás
          for (const sA of [-1, 1]) bx(solido, X, sA * A2 - 0.1, sA * A2 + 0.1, 0.3, hh, -B2, B2, cm);   // los lados
          // el frente, en partes alrededor de la ventanilla y la puerta
          for (const [a0, a1, h0, h1] of [[-A2, W0, 0.3, hh], [W1, D0, 0.3, hh], [D1, A2, 0.3, hh], [W0, W1, 0.3, 1.05], [W0, W1, 2.2, hh], [D0, D1, 2.3, hh]])
            bx(solido, X, a0, a1, h0, h1, -B2, -B2 + 0.2, cm);
          bx(solido, X, -A2 - 0.02, A2 + 0.02, 0.3, 0.95, -B2 - 0.03, -B2 + 0.01, cZoc);           // el zócalo
          bx(solido, X, -A2 - 0.03, A2 + 0.03, 2.3, hh, -B2 - 0.05, -B2 + 0.01, cFranja);           // la franja pintada (sin texto)
          for (const sA of [-1, 1]) for (const sB of [-1, 1]) bx(solido, X, sA * A2 - 0.14, sA * A2 + 0.14, 0.3, hh + 0.02, sB * B2 - 0.14, sB * B2 + 0.14, cCol);
          bx(solido, X, W0 - 0.1, W1 + 0.1, 1.0, 1.08, -B2 - 0.45, -B2 + 0.3, cPoste);              // el mostrador
          for (let a = W0 + 0.12; a < W1 - 0.05; a += 0.22) bx(solido, X, a, a + 0.035, 1.08, 2.2, -B2 - 0.02, -B2 + 0.02, cMetal);   // la reja
          bx(solido, X, D0, D1, 0.3, 2.3, -B2 + 0.05, -B2 + 0.12, cPuerta.clone().multiplyScalar(0.8));   // la puerta abierta (el vano oscuro)
          // adentro: el piso, la pared del fondo y los estantes con mercadería de colores
          bx(solido, X, -A2 + 0.1, A2 - 0.1, 0.3, 0.33, -B2 + 0.2, B2 - 0.2, cInt);
          const q0 = solido.pos.length / 3;
          bx(solido, X, -A2 + 0.1, A2 - 0.1, 0.3, hh, B2 - 0.25, B2 - 0.2, noche ? cVentL.clone().multiplyScalar(0.8) : cInt.clone().multiplyScalar(1.3));
          if (noche) malla.marcarLuz(solido, q0, 0.6);
          for (const h of [0.9, 1.5, 2.1]) {
            bx(solido, X, -A2 + 0.3, A2 - 0.3, h - 0.05, h, B2 - 0.75, B2 - 0.25, cPoste.clone().multiplyScalar(0.8));
            for (let a = -A2 + 0.4, q = 0; a < A2 - 0.5; a += 0.28, q++) {
              const kq = q * 7 + Math.round(h * 10), al = 0.2 + 0.18 * hz(kq, 310);
              bx(solido, X, a, a + 0.22, h, h + al, B2 - 0.65, B2 - 0.35, cToldos[(kq + (p.semilla | 0)) % cToldos.length].clone().multiplyScalar(0.7 + 0.4 * hz(kq, 311)));
            }
          }
          // el techo de lámina (cae hacia atrás) y el alero del frente sobre dos horcones
          techo1(solido, X, -A2 - 0.4, A2 + 0.4, B2 + 0.5, -B2, hh + 0.05, hh + 0.55, cLamina);
          costillas(solido, X, -A2 - 0.4, A2 + 0.4, B2 + 0.5, -B2, hh + 0.05, hh + 0.55, cLamina);
          techo1(solido, X, -A2 - 0.3, A2 + 0.3, -B2 - 2.3, -B2, hh + 0.2, hh - 0.35, cLamina.clone().multiplyScalar(0.95), 0.06);
          costillas(solido, X, -A2 - 0.3, A2 + 0.3, -B2 - 2.3, -B2, hh + 0.2, hh - 0.35, cLamina.clone().multiplyScalar(0.95));
          for (const a of [-A2, A2]) tubo(solido, X(a, 0.3, -B2 - 2.15), X(a, hh - 0.36, -B2 - 2.15), 0.08 * M, 8, cPoste);
          // la banca de tablas contra el lado, el tonel de agua y las cajas apiladas junto a la puerta
          const Xs = marco(...UV(-A2 - 0.55, -0.6), ang + Math.PI / 2, g);
          bx(solido, Xs, -1.1, 1.1, 0.42, 0.48, -0.2, 0.2, cPoste); for (const a of [-0.9, 0.9]) bx(solido, Xs, a - 0.05, a + 0.05, 0, 0.42, -0.15, 0.15, cPoste.clone().multiplyScalar(0.8));
          tubo(solido, X(-A2 - 0.7, 0, -B2 - 1.0), X(-A2 - 0.7, 0.95, -B2 - 1.0), 0.32 * M, 14, tonos.agua.clone().lerp(tonos.muro, 0.3).multiplyScalar(0.8), cVent);
          for (let q = 0; q < 5; q++) { const a = D1 + 0.15 + 0.45 * (q % 2), h = 0.3 + 0.32 * Math.floor(q / 2);
            bx(solido, X, a, a + 0.42, h, h + 0.3, -B2 - 0.7, -B2 - 0.3, cToldos[(q + 2 + (p.semilla | 0)) % cToldos.length].clone().lerp(cPoste, 0.35)); }
          if (noche) luces.push([...UV(-0.3, -B2 - 1.2), hh - 0.45, 1.0, 0.9]);
          return { ang, A2, B2, UV, ca, sa };
        })();

        // ================= LA ALDEA: casas, milpas con cerco, árboles
        const NC = clamp(p.casas | 0, 10, 40), CAS = [];
        const libreAldea = (u, v, R) => distEje(u, v) > R + 6 && !enEsc(u, v, R + 2) && distPol(VER, u, v) > R + 2.5 && Math.hypot(u - PAR[0], v - PAR[1]) > R + 4 && !enTie(u, v, R + 1.5);
        for (let k = 0; k < 900 && CAS.length < NC; k++) {
          const a = TAU * hz(k, 40), rr = Math.sqrt(0.05 + 0.95 * hz(k, 41)) * 0.95, u = CA + Math.cos(a) * ALDEA_R[0] * rr, v = Math.sin(a) * ALDEA_R[1] * rr;
          const adobe = hz(k, 42) < 0.22, la = adobe ? 6 + 2 * hz(k, 43) : 6.5 + 3 * hz(k, 43), lb = adobe ? 4.5 + 1.2 * hz(k, 44) : 5 + 2 * hz(k, 44), R = Math.max(la, lb) * 0.6;
          if (!libreAldea(u, v, R) || CAS.some((c) => Math.hypot(c.u - u, c.v - v) < c.R + R + 4)) continue;
          // de frente al camino (más o menos)
          const [eu, ev] = enEje(sDeU(u), 0), ang = Math.atan2(ev - v, eu - u) + Math.PI / 2 + (hz(k, 45) - 0.5) * 0.4;
          CAS.push({ u, v, la, lb, R, ang, k, tipo: adobe ? "adobe" : "block", techo: hz(k, 46) < 0.55 ? 1 : 2, pu: (hz(k, 47) - 0.5) * la * 0.4, pila: hz(k, 48) < 0.3 });
        }
        for (const c of CAS) casaRural(c);
        // los cercos de los solares (con `cercos`: casi todos, de palos o de alambre; sin él, uno de cada tres) y la ropa tendida
        const SOL = [];
        CAS.forEach((c, i) => { const ca = Math.cos(c.ang), sa = Math.sin(c.ang), P = (a, b) => [c.u + a * ca - b * sa, c.v + a * sa + b * ca];
          const A = c.la / 2 + 3, B = c.lb / 2 + 4, F0 = -c.lb / 2 - 1.5, esq = [P(-A, F0), P(-A, B), P(A, B), P(A, F0)];
          const ok = libreAldea(...P(0, B), 1) && (!CERCOS || esq.every((q) => libreAldea(q[0], q[1], 0.3) && !CAS.some((o) => o !== c && Math.hypot(o.u - q[0], o.v - q[1]) < o.R + 0.8)));
          if (ROPA && hz(c.k, 284) < 0.6) {                    // el tendedero atrás de la casa (dentro del solar)
            const b = c.lb / 2 + 2.2, a0 = -c.la / 2 + 0.3, a1 = Math.min(c.la / 2 - 0.3, a0 + 4.5);
            if (libreAldea(...P((a0 + a1) / 2, b), 0.5)) tendedero(marco(c.u, c.v, c.ang, baseMin(c.u, c.v, c.la / 2, c.lb / 2 + 2.5, c.ang)), a0, a1, b, c.k);
          }
          if (!(CERCOS ? ok : i % 3 === 0 && ok)) return;
          if (CERCOS && hz(c.k, 285) < 0.5) cercoPalos(esq, 1.4, c.k); else cerco(esq, 2.4, 1.3);
          SOL.push({ c, A, B, F0 });
        });
        // el patio de tierra apisonada de cada solar cercado y matas (arbustos, chilacayote, flores) junto al cerco
        for (const o of SOL) {
          const c = o.c, ca = Math.cos(c.ang), sa = Math.sin(c.ang), P = (a, b) => [c.u + a * ca - b * sa, c.v + a * sa + b * ca];
          for (let a = -o.A; a < o.A - 0.01; a += 2) for (let b = o.F0; b < o.B - 0.01; b += 2) {
            const a1 = Math.min(o.A, a + 2), b1 = Math.min(o.B, b + 2);
            cara(calles, [E(...P(a, b), 0.07), E(...P(a1, b), 0.07), E(...P(a1, b1), 0.07), E(...P(a, b1), 0.07)], cTierra.clone().lerp(cPasto, 0.25 + 0.3 * hz(c.k * 50 + Math.round(a * 3 + b * 7), 330)).multiplyScalar(0.95 + 0.08 * hz(c.k + Math.round(a + b), 331)), [0, 1, 0]);
          }
          for (let q = 0; q < 5; q++) {
            const kk = c.k * 13 + q, lado = q % 3, f = hz(kk, 332) * 2 - 1;
            const [u, v] = lado === 0 ? P(f * (o.A - 0.6), o.B - 0.6) : P((lado === 1 ? -1 : 1) * (o.A - 0.6), o.F0 + (0.5 + 0.5 * f) * (o.B - o.F0));
            const g = gnd(u, v), [x, y] = W(u, v), r0 = 0.5 + 0.5 * hz(kk, 333);
            gema(plantas, [x, g + r0 * 0.6 * M, -y], r0 * M, r0 * 0.8 * M, r0 * M, hz(kk, 334) * 3, (hz(kk, 335) < 0.5 ? cHoja2 : cBosque).clone().multiplyScalar(0.95 + 0.2 * hz(kk, 336)));
          }
        }
        // las milpas: parcelas alrededor de la aldea con surcos, matas de maíz y cerco
        const MIL = [];
        for (let k = 0; k < 200 && MIL.length < 6; k++) {
          const a = TAU * hz(k, 50), rr = 0.95 + 0.4 * hz(k, 51), u = CA + Math.cos(a) * ALDEA_R[0] * rr, v = Math.sin(a) * ALDEA_R[1] * rr;
          const la = 18 + 10 * hz(k, 52), lb = 13 + 7 * hz(k, 53), R = Math.hypot(la, lb) / 2;
          if (distEje(u, v) < R + 6 || enEsc(u, v, R) || distPol(VER, u, v) < R + 2 || enTie(u, v, R) || CAS.some((c) => Math.hypot(c.u - u, c.v - v) < c.R + R + 1)) continue;
          if (MIL.some((m) => Math.hypot(m.u - u, m.v - v) < m.R + R + 3)) continue;
          MIL.push({ u, v, la, lb, R, ang: (hz(k, 54) - 0.5) * 0.8, k });
        }
        // entre las casas (`milpas`): huertos y milpas chicas en los solares libres
        const HUE = [], NH = Math.round(MILP * 26);
        for (let k = 0; k < 2500 && HUE.length < NH; k++) {
          const a = TAU * hz(k, 290), rr = Math.sqrt(0.04 + 0.96 * hz(k, 291)) * 1.08, u = CA + Math.cos(a) * ALDEA_R[0] * rr, v = Math.sin(a) * ALDEA_R[1] * rr;
          const la = 5 + 6 * hz(k, 292), lb = 4 + 4 * hz(k, 293), R = Math.hypot(la, lb) / 2;
          if (!libreAldea(u, v, R * 0.8) || CAS.some((c) => Math.hypot(c.u - u, c.v - v) < c.R + R + 1.2) || MIL.some((m) => Math.hypot(m.u - u, m.v - v) < m.R + R + 1)) continue;
          if (SOL.some((o) => Math.hypot(o.c.u - u, o.c.v - v) < Math.min(o.A, o.B) + R * 0.6)) continue;
          if (HUE.some((m) => Math.hypot(m.u - u, m.v - v) < m.R + R + 1.5)) continue;
          // de frente al camino, como las casas
          const [eu, ev] = enEje(sDeU(u), 0), ang = Math.atan2(ev - v, eu - u) + (hz(k, 294) - 0.5) * 0.5;
          HUE.push({ u, v, la, lb, R, ang, k: 3000 + k, huerto: hz(k, 295) < 0.5 });
        }
        const matas = (m, paso) => {
          const ca = Math.cos(m.ang), sa = Math.sin(m.ang), P = (a, b) => [m.u + a * ca - b * sa, m.v + a * sa + b * ca], A2 = m.la / 2, B2 = m.lb / 2;
          for (let b = -B2 + 0.5; b < B2; b += 1.0) {                           // los surcos
            for (let f = 0; f < 1; f += 0.25) { const Pa = P(-A2 + m.la * f, b - 0.25), Pb = P(-A2 + m.la * (f + 0.25), b - 0.25), Pc2 = P(-A2 + m.la * (f + 0.25), b + 0.25), Pd = P(-A2 + m.la * f, b + 0.25);
              cara(calles, [E(...Pa, 0.08), E(...Pb, 0.08), E(...Pc2, 0.08), E(...Pd, 0.08)], cSurco, [0, 1, 0]); }
            for (let a = -A2 + 0.5; a < A2; a += paso) {                        // las matas
              const kk = m.k * 1000 + Math.round((a + 50) * 3) * 37 + Math.round((b + 50) * 5);
              if (hz(kk, 55) < 0.08) continue;
              const [u, v] = P(a + (hz(kk, 56) - 0.5) * 0.25, b), g = gnd(u, v), [x, y] = W(u, v), al = (1.7 + 0.6 * hz(kk, 57)) * M;
              const cm = (hz(kk, 58) < 0.5 ? cMilpa : cMilpa2).clone().multiplyScalar(0.9 + 0.2 * hz(kk, 59));
              tubo(plantas, [x, g, -y], [x, g + al, -y], 0.035 * M, 4, cm.clone().multiplyScalar(0.85));
              for (let j = 0; j < 3; j++) { const an = TAU * hz(kk, 60 + j), L = 0.55 * M;
                gema(plantas, [x + Math.cos(an) * L * 0.6, g + al * (0.4 + 0.18 * j), -y + Math.sin(an) * L * 0.6], L, 0.05 * M, 0.11 * M, -an, cm); }
              gema(plantas, [x, g + al + 0.12 * M, -y], 0.06 * M, 0.18 * M, 0.06 * M, 0, cMilpa2.clone().lerp(tonos.arena, 0.4));
            }
          }
          return P;
        };
        for (const m of MIL) { const P = matas(m, 0.9), A2 = m.la / 2, B2 = m.lb / 2;
          cerco([P(-A2 - 1, -B2 - 1), P(A2 + 1, -B2 - 1), P(A2 + 1, B2 + 1), P(-A2 - 1, B2 + 1), P(-A2 - 1, -B2 - 1)], 2.5, 1.3); }
        const cHortaliza = [tonos.verde.clone().multiplyScalar(0.95), tonos.bien.clone().lerp(tonos.verde, 0.5), tonos.verde.clone().lerp(tonos.arena, 0.3), tonos.verde.clone().lerp(tonos.agua, 0.25).multiplyScalar(0.85)];
        for (const m of HUE) {
          const ca = Math.cos(m.ang), sa = Math.sin(m.ang), P = (a, b) => [m.u + a * ca - b * sa, m.v + a * sa + b * ca], A2 = m.la / 2, B2 = m.lb / 2;
          if (!m.huerto) matas(m, 0.8);
          else {                                                                 // camellones de tierra con hortalizas en hilera
            const X = marco(m.u, m.v, m.ang, gnd(m.u, m.v) - 0.05 * M);
            for (let b = -B2 + 0.6, fila = 0; b < B2 - 0.4; b += 1.25, fila++) {
              bx(calles, X, -A2 + 0.3, A2 - 0.3, 0, 0.28, b - 0.42, b + 0.42, cSurco.clone().multiplyScalar(1.05 + 0.1 * hz(m.k + fila, 296)), { tope: cTierra.clone().lerp(cSurco, 0.6) });
              const ch = cHortaliza[(m.k + fila) % cHortaliza.length];
              for (let a = -A2 + 0.6; a < A2 - 0.4; a += 0.45) {
                const kk = m.k * 500 + fila * 61 + Math.round(a * 10), r0 = 0.2 + 0.12 * hz(kk, 297);
                if (hz(kk, 298) < 0.1) continue;
                const Q = X(a, 0.3 + r0 * 0.5, b); gema(plantas, Q, r0 * M, r0 * 0.75 * M, r0 * M, hz(kk, 299) * 3, ch.clone().multiplyScalar(0.85 + 0.3 * hz(kk, 300)));
              }
            }
          }
          if (CERCOS) { const Q = [P(-A2 - 0.6, -B2 - 0.6), P(A2 + 0.6, -B2 - 0.6), P(A2 + 0.6, B2 + 0.6), P(-A2 - 0.6, B2 + 0.6), P(-A2 - 0.6, -B2 - 0.6)];
            if (hz(m.k, 301) < 0.55) cercoPalos(Q, 1.1, m.k); else cerco(Q, 2.0, 1.2); }
        }
        // árboles de patio en la aldea
        for (let k = 0, n = 0; k < 300 && n < 22; k++) {
          const a = TAU * hz(k, 64), rr = Math.sqrt(hz(k, 65)) * 1.15, u = CA + Math.cos(a) * ALDEA_R[0] * rr, v = Math.sin(a) * ALDEA_R[1] * rr;
          if (!libreAldea(u, v, 2.5) || CAS.some((c) => Math.hypot(c.u - u, c.v - v) < c.R + 2.5) || MIL.some((m) => Math.hypot(m.u - u, m.v - v) < m.R + 1) || HUE.some((m) => Math.hypot(m.u - u, m.v - v) < m.R + 0.5)) continue;
          arbol(u, v, 5 + 4 * hz(k, 66), k); n++;
        }

        // ================= LA LOMA: pinos en grupos entre la aldea y la cabecera (y en los cerros de atrás)
        for (let k = 0, n = 0; k < 4000 && n < 520; k++) {
          const u = U0 + 20 + (U1 - U0 - 40) * hz(k, 70), v = -VV + 15 + (2 * VV - 30) * hz(k, 71);
          const enLoma = Math.abs(u) < wL + 25;
          if (!enLoma && Math.abs(v) < 110) continue;
          if (dAldea(u, v) < 1.5 || enCab(u, v, 35) || distEje(u, v) < 9) continue;
          if (ruido(u, v, 60, 3) < (enLoma ? 0.36 : 0.5)) continue;
          pino(u, v, 9 + 8 * hz(k, 72), k); n++;
        }

        // ================= LA CABECERA: casas en hilera por manzana, la plaza, la iglesia, el mercado, el instituto
        const ESP = { "2,2": "plaza", "2,3": "iglesia", "3,2": "mercado", "2,1": "instituto" };
        const casaCab = (u, v, ang, la, lb, k) => {
          const A2 = la / 2, B2 = lb / 2, g = gnd(u, v), X = marco(u, v, ang, g), dos = hz(k, 80) < 0.3, hh = dos ? 6.0 : 3.2 + 0.4 * hz(k, 81);
          const cm = cFachadas[(k + (p.semilla | 0)) % cFachadas.length].clone().multiplyScalar(0.9 + 0.12 * hz(k, 82));
          bx(solido, X, -A2, A2, 0, 0.6, -B2, B2, cZoc);
          bx(solido, X, -A2, A2, 0.6, hh, -B2, B2, cm, { tope: cm.clone().multiplyScalar(0.8) });
          bx(solido, X, -A2, A2, hh, hh + 0.45, -B2, -B2 + 0.2, cm.clone().multiplyScalar(0.92));             // el pretil del frente
          if (hz(k, 83) < 0.45) techo1(solido, X, -A2 + 0.1, A2 - 0.1, -B2 + 0.3, B2, hh + 0.9, hh + 0.2, cTecho.clone().multiplyScalar(0.9 + 0.12 * hz(k, 84)), 0.08);
          bx(solido, X, -0.5, 0.5, 0.2, 2.3, -B2 - 0.05, -B2 + 0.02, cPuerta);
          ventana(solido, X, A2 * 0.5, 1.1, 2.2, -B2, Math.min(1.2, la * 0.22), noche && hz(k, 85) < 0.45);
          if (dos) { ventana(solido, X, -A2 * 0.45, 3.9, 5.0, -B2, 1.0, noche && hz(k, 86) < 0.45); ventana(solido, X, A2 * 0.45, 3.9, 5.0, -B2, 1.0, noche && hz(k, 87) < 0.45);
            bx(solido, X, -A2, A2, 3.2, 3.35, -B2 - 0.25, -B2, cm.clone().multiplyScalar(0.8)); }
        };
        let kc = 0;
        for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
          if (ESP[i + "," + j]) continue;
          const m = manzana(i, j);
          // cuatro lados: casas de frente a la calle de cada lado
          for (const [lado, L0, L1] of [["s", m.u0, m.u1], ["n", m.u0, m.u1], ["o", m.v0, m.v1], ["e", m.v0, m.v1]]) {
            let a = L0 + (lado === "o" || lado === "e" ? 12 : 0.6);
            const fin = L1 - (lado === "o" || lado === "e" ? 12 : 0.6);
            while (a < fin - 4) {
              const la = Math.min(fin - a, 6 + 3.5 * hz(kc, 88)), lb = 9 + 1.5 * hz(kc, 89), am = a + la / 2;
              if (hz(kc, 90) < 0.12) { a += la; kc++; continue; }                           // un solar vacío
              if (lado === "s") casaCab(am, m.v0 + 1.4 + lb / 2, 0, la - 0.15, lb, kc);
              else if (lado === "n") casaCab(am, m.v1 - 1.4 - lb / 2, Math.PI, la - 0.15, lb, kc);
              else if (lado === "o") casaCab(m.u0 + 1.4 + lb / 2, am, -Math.PI / 2, la - 0.15, lb, kc);
              else casaCab(m.u1 - 1.4 - lb / 2, am, Math.PI / 2, la - 0.15, lb, kc);
              a += la; kc++;
            }
          }
          if (hz(i * 4 + j, 91) < 0.7) arbol((m.u0 + m.u1) / 2, (m.v0 + m.v1) / 2, 6 + 3 * hz(i * 4 + j, 92), 500 + i * 4 + j);
        }
        // casas sueltas en las orillas de la cabecera
        for (let k = 0, n = 0; k < 300 && n < 18; k++) {
          const a = TAU * hz(k, 93), rr = CAB_H + 14 + 40 * hz(k, 94), u = CC + Math.cos(a) * rr, v = Math.sin(a) * rr;
          if (distEje(u, v) < 12 || Math.abs(u) < wL * 0.6) continue;
          casaRural({ u, v, la: 6.5 + 3 * hz(k, 95), lb: 5 + 2 * hz(k, 96), ang: a + Math.PI / 2, k: 900 + k, tipo: hz(k, 97) < 0.15 ? "adobe" : "block", techo: hz(k, 98) < 0.5 ? 1 : 2, pu: 0, pila: false });
          n++;
        }
        // ---- la plaza: piso, caminos en cruz, arriates, kiosco, bancas y árboles
        {
          const m = manzana(2, 2), g = gnd(CC + 22, 22), X = marco(0, 0, 0, g), cu = (m.u0 + m.u1) / 2, cv = (m.v0 + m.v1) / 2;
          bx(calles, X, m.u0, m.u1, 0.02, 0.24, m.v0, m.v1, cPlaza);
          for (const [a0, a1, b0, b1] of [[m.u0 + 2, cu - 2, m.v0 + 2, cv - 2], [cu + 2, m.u1 - 2, m.v0 + 2, cv - 2], [m.u0 + 2, cu - 2, cv + 2, m.v1 - 2], [cu + 2, m.u1 - 2, cv + 2, m.v1 - 2]]) {
            bx(calles, X, a0, a1, 0.24, 0.42, b0, b1, cBanq, { tope: cPasto.clone().multiplyScalar(0.9) });
            arbol((a0 + a1) / 2, (b0 + b1) / 2, 6 + 2 * hz(a0, 99), 600 + Math.round(a0 + b0));
          }
          // el kiosco: base octagonal, ocho pilares y techo en punta
          const P0 = E(cu, cv, 0.24), n = 12, R = 3.6;
          for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n;
            const Pa = E(cu + R * Math.cos(a0), cv + R * Math.sin(a0), 0.24), Pb = E(cu + R * Math.cos(a1), cv + R * Math.sin(a1), 0.24);
            const Qa = E(cu + R * Math.cos(a0), cv + R * Math.sin(a0), 0.9), Qb = E(cu + R * Math.cos(a1), cv + R * Math.sin(a1), 0.9);
            cara(solido, [Pa, Pb, Qb, Qa], cBanq.clone().multiplyScalar(0.9), [Math.cos((a0 + a1) / 2), 0, -Math.sin((a0 + a1) / 2)]);
            cara(solido, [Qa, Qb, E(cu, cv, 0.9), E(cu, cv, 0.9)], cBanq, [0, 1, 0]);
            const Ta = E(cu + (R + 0.5) * Math.cos(a0), cv + (R + 0.5) * Math.sin(a0), 3.9), Tb = E(cu + (R + 0.5) * Math.cos(a1), cv + (R + 0.5) * Math.sin(a1), 3.9);
            cara(solido, [Ta, Tb, E(cu, cv, 5.6), E(cu, cv, 5.6)], cTecho2, [Math.cos((a0 + a1) / 2), 1, -Math.sin((a0 + a1) / 2)]);
            if (i % 2 === 0) tubo(solido, E(cu + (R - 0.3) * Math.cos(a0), cv + (R - 0.3) * Math.sin(a0), 0.9), E(cu + (R - 0.3) * Math.cos(a0), cv + (R - 0.3) * Math.sin(a0), 3.95), 0.12 * M, 8, cRepello);
          }
          void P0;
          for (const [a, b, an] of [[cu - 9, cv - 1.2, 0], [cu + 9, cv + 1.2, Math.PI], [cu - 1.2, cv + 9, -Math.PI / 2], [cu + 1.2, cv - 9, Math.PI / 2]]) {
            const Xb = marco(a, b, an, g); bx(solido, Xb, -1, 1, 0.24, 0.68, -0.25, 0.25, cPoste); bx(solido, Xb, -1, 1, 0.68, 1.1, 0.18, 0.28, cPoste);
          }
          if (noche) for (const [a, b] of [[m.u0 + 1, m.v0 + 1], [m.u1 - 1, m.v0 + 1], [m.u0 + 1, m.v1 - 1], [m.u1 - 1, m.v1 - 1]]) luces.push([a, b, 4.2, 1.0, 0.9]);
          if (noche) luces.push([cu, cv, 3.6, 1.2, 0.8]);
        }
        // ---- la iglesia genérica: atrio, nave de dos aguas y fachada con dos campanarios
        {
          const m = manzana(2, 3), g = gnd(CC + 22, 66), X = marco(0, 0, 0, g), cu = (m.u0 + m.u1) / 2;
          bx(calles, X, m.u0, m.u1, 0.02, 0.4, m.v0, m.v0 + 9, cPlaza.clone().multiplyScalar(0.95));
          for (const [a0, a1] of [[m.u0, cu - 2.5], [cu + 2.5, m.u1]]) bx(solido, X, a0, a1, 0.4, 1.1, m.v0, m.v0 + 0.35, cIglesia.clone().multiplyScalar(0.9));
          const Xn = marco(cu, m.v0 + 22, Math.PI / 2, g);                              // la nave: a lo largo de v
          bx(solido, Xn, -12, 12, 0, 9, -6, 6, cIglesia);
          techo2(solido, Xn, 12, 6, 9, 12.5, 0.4, cTecho2);
          for (let a = -10; a <= 10; a += 4) for (const s of [-1, 1]) bx(solido, Xn, a - 0.6, a + 0.6, 4.5, 7.5, s * 6 - 0.06, s * 6 + 0.06, cVent);
          for (let a = -11; a <= 11; a += 4) for (const s of [-1, 1]) bx(solido, Xn, a - 0.35, a + 0.35, 0, 9.1, s * 6 - 0.4, s * 6 + 0.4, cIglesia.clone().multiplyScalar(0.92));   // contrafuertes
          // la fachada (de cara a la plaza, v = m.v0 + 10)
          const fv = m.v0 + 10, Xf = marco(cu, fv, 0, g);
          bx(solido, Xf, -7.5, 7.5, 0, 12, 0, 1.2, cIglesia.clone().multiplyScalar(1.03));
          cara(solido, [Xf(-5, 12, 0), Xf(5, 12, 0), Xf(0, 15, 0), Xf(0, 15, 0)], cIglesia.clone().multiplyScalar(1.03), [0, 0, 1]);
          cara(solido, [Xf(-5, 12, 1.2), Xf(5, 12, 1.2), Xf(0, 15, 1.2), Xf(0, 15, 1.2)], cIglesia, null);
          cara(solido, [Xf(-5, 12, 0), Xf(0, 15, 0), Xf(0, 15, 1.2), Xf(-5, 12, 1.2)], cIglesia.clone().multiplyScalar(0.9), null);
          cara(solido, [Xf(5, 12, 0), Xf(0, 15, 0), Xf(0, 15, 1.2), Xf(5, 12, 1.2)], cIglesia.clone().multiplyScalar(0.9), null);
          for (const s of [-1, 1]) {                                                        // campanarios
            bx(solido, Xf, s * 6 - 1.6, s * 6 + 1.6, 12, 17, -0.2, 2.2, cIglesia.clone().multiplyScalar(1.06));
            bx(solido, Xf, s * 6 - 0.7, s * 6 + 0.7, 13.6, 16.0, -0.24, -0.18, cVent);
            cara(solido, [Xf(s * 6 - 1.7, 17, -0.3), Xf(s * 6 + 1.7, 17, -0.3), Xf(s * 6, 19.2, 1.0), Xf(s * 6, 19.2, 1.0)], cTecho2, [0, 0.5, -1]);
            cara(solido, [Xf(s * 6 + 1.7, 17, -0.3), Xf(s * 6 + 1.7, 17, 2.3), Xf(s * 6, 19.2, 1.0), Xf(s * 6, 19.2, 1.0)], cTecho2.clone().multiplyScalar(0.9), [1, 0.5, 0]);
            cara(solido, [Xf(s * 6 - 1.7, 17, -0.3), Xf(s * 6 - 1.7, 17, 2.3), Xf(s * 6, 19.2, 1.0), Xf(s * 6, 19.2, 1.0)], cTecho2.clone().multiplyScalar(0.9), [-1, 0.5, 0]);
          }
          const q0 = solido.pos.length / 3;
          bx(solido, Xf, -1.4, 1.4, 0.4, 4.4, -0.06, 0.02, noche ? cVentL : cPuerta);
          if (noche) malla.marcarLuz(solido, q0, 0.7);
          bx(solido, Xf, -1.0, 1.0, 7.2, 9.0, -0.06, 0.02, cVent);
          for (let k = 0; k < 4; k++) arbol(m.u0 + 3 + (k % 2) * (m.u1 - m.u0 - 6), m.v0 + 30 + 4 * Math.floor(k / 2), 6, 700 + k);
          if (noche) luces.push([cu, fv - 1.5, 4.5, 1.1, 0.8]);
        }
        // ---- el mercado: una galera de dos aguas sobre columnas, con puestos y toldos
        const PUESTOS = [];
        {
          const m = manzana(3, 2), g = gnd(CC + 66, 22), X = marco(0, 0, 0, g), cu = (m.u0 + m.u1) / 2, cv = (m.v0 + m.v1) / 2;
          bx(calles, X, m.u0 + 1.3, m.u1 - 1.3, 0.02, 0.3, m.v0 + 1.3, m.v1 - 1.3, cPatio);
          const Xg = marco(cu, cv, 0, g), A2 = 15, B2 = 14, hh = 5.2, cum = 8.2;
          for (let a = -A2; a <= A2 + 0.01; a += 6) for (const b of [-B2, 0, B2]) tubo(solido, Xg(a, 0.3, b), Xg(a, hh, b), 0.18 * M, 10, cCol);
          techo2(solido, Xg, A2, B2, hh, cum, 0.8, cLamina);
          for (const s of [-1, 1]) costillas(solido, Xg, -A2 - 0.8, A2 + 0.8, s * (B2 + 0.8), 0.001 * s, cum - 0.02, hh - 0.14, cLamina);
          muroTri(solido, Xg, A2, B2, hh, cum, cLamina.clone().multiplyScalar(0.85));
          for (let fila = 0; fila < 4; fila++) for (let a = -A2 + 2.5; a < A2 - 1; a += 3.4) {
            const b = -B2 + 3 + fila * 7.3, k = fila * 20 + Math.round(a + 20), Xp = marco(cu + a, cv + b, 0, g);
            bx(solido, Xp, -1.4, 1.4, 0.3, 1.1, -0.8, 0.8, cPoste.clone().multiplyScalar(0.9 + 0.2 * hz(k, 100)), { tope: cBanq });
            const ct = cToldos[(k + (p.semilla | 0)) % cToldos.length].clone().multiplyScalar(0.85 + 0.2 * hz(k, 101));
            for (const s of [-1, 1]) tubo(solido, Xp(s * 1.35, 1.1, 0.75), Xp(s * 1.35, 2.35, 0.75), 0.04 * M, 5, cMetal);
            techo1(solido, Xp, -1.5, 1.5, -1.1, 0.9, 2.4, 2.1, ct, 0.05);
            for (let j = 0; j < 4; j++) gema(solido, Xp(-0.9 + 0.6 * j, 1.25, -0.1), 0.22 * M, 0.15 * M, 0.22 * M, j, cToldos[(k + j) % cToldos.length].clone().lerp(cMilpa, 0.4));
            PUESTOS.push([cu + a, cv + b + 1.3, k]);
          }
          if (noche) for (let a = -A2 + 3; a < A2; a += 6) for (const b of [-7, 7]) luces.push([cu + a, cv + b, hh - 0.4, 0.8, 0.85]);
        }
        // ---- EL INSTITUTO: muro con portón, aulas en L con corredor de columnas, patio con cancha
        const INST = (() => {
          const m = manzana(2, 1), g = gnd(CC + 22, -22), X = marco(0, 0, 0, g);
          const pu = CC + 22;                                                               // el portón (en el muro norte, v = m.v1)
          bx(calles, X, m.u0 + 0.3, m.u1 - 0.3, 0.02, 0.3, m.v0 + 0.3, m.v1 - 0.3, cPatio);
          // la cancha: rayas en el patio
          const c0 = [m.u0 + 3, m.u1 - 11], c1 = [m.v0 + 11, m.v1 - 4];
          for (const [a0, a1, b0, b1] of [[c0[0], c0[1], c1[0], c1[0] + 0.12], [c0[0], c0[1], c1[1] - 0.12, c1[1]], [c0[0], c0[0] + 0.12, c1[0], c1[1]], [c0[1] - 0.12, c0[1], c1[0], c1[1]],
            [(c0[0] + c0[1]) / 2 - 0.06, (c0[0] + c0[1]) / 2 + 0.06, c1[0], c1[1]]]) bx(calles, X, a0, a1, 0.3, 0.33, b0, b1, cRaya);
          for (const a of [c0[0] + 0.5, c0[1] - 0.5]) { const cv = (c1[0] + c1[1]) / 2; tubo(solido, X(a, 0.3, cv), X(a, 3.3, cv), 0.07 * M, 8, cMetal); bx(solido, X, a - 0.05, a + 0.05, 2.9, 3.9, cv - 0.9, cv + 0.9, cRepello); }
          // el muro perimetral, con el portón de barrotes
          const hm = 2.3;
          for (const [a0, a1, b0, b1] of [[m.u0, m.u1, m.v0, m.v0 + 0.25], [m.u0, m.u0 + 0.25, m.v0, m.v1], [m.u1 - 0.25, m.u1, m.v0, m.v1], [m.u0, pu - 3, m.v1 - 0.25, m.v1], [pu + 3, m.u1, m.v1 - 0.25, m.v1]]) {
            bx(solido, X, a0, a1, 0.25, hm, b0, b1, cInst); bx(solido, X, a0 - 0.05, a1 + 0.05, hm, hm + 0.12, b0 - 0.05, b1 + 0.05, cInstZ); }
          for (const a of [pu - 3, pu + 3]) bx(solido, X, a - 0.3, a + 0.3, 0.25, hm + 0.5, m.v1 - 0.4, m.v1 + 0.1, cInstZ);
          for (let a = pu + 3.1; a < pu + 5.8; a += 0.25) bx(solido, X, a, a + 0.04, 0.3, 2.2, m.v1 - 0.55, m.v1 - 0.49, cMetal);   // el portón, abierto: su hoja corrida tras el muro
          bx(solido, X, pu + 3.1, pu + 5.8, 2.1, 2.2, m.v1 - 0.57, m.v1 - 0.47, cMetal);
          // las aulas: una fila al sur y un ala al este, con su corredor
          const hh = 3.4;
          const ala = (Xa, L, n) => {           // aulas a lo largo de a (0..L), fondo b = −7, frente b = 0, corredor hasta b = 2.6
            bx(solido, Xa, 0, L, 0, 0.35, -7.1, 2.7, cZoc, { tope: cBanq });
            bx(solido, Xa, 0, L, 0.35, hh, -7, 0, cInst);
            bx(solido, Xa, -0.02, L + 0.02, 0.35, 1.2, -0.02, 0.03, cInstZ);
            for (let k = 0; k < n; k++) {
              const a = k * L / n;
              if (k) bx(solido, Xa, a - 0.15, a + 0.15, 0.35, hh, -0.02, 0.1, cCol);
              bx(solido, Xa, a + 0.8, a + 1.8, 0.35, 2.5, 0, 0.06, cPuerta);
              bx(solido, Xa, a + 2.4, a + L / n - 0.8, 1.4, 2.7, 0, 0.06, cVent);
              for (let x = a + 2.4; x <= a + L / n - 0.8; x += 0.45) bx(solido, Xa, x, x + 0.04, 1.4, 2.7, 0.05, 0.09, cMetal);
            }
            techo1(solido, Xa, -0.4, L + 0.4, 3.0, -7.6, hh + 0.9, hh - 0.05, cTecho.clone().lerp(cLamina, 0.5));
            for (let a = 0.3; a <= L; a += 3.5) tubo(solido, Xa(a, 0.35, 2.3), Xa(a, hh - 0.02, 2.3), 0.13 * M, 12, cCol);
            bx(solido, Xa, -0.3, L + 0.3, hh - 0.35, hh, 2.1, 2.5, cCol);                     // la viga del corredor
            if (noche) for (let a = L / (2 * n); a < L; a += L / n) luces.push([Xa.u(a, 1.2), Xa.v(a, 1.2), hh - 0.3, 0.8, 0.85]);
          };
          const marcoUV = (u0, v0, ang) => { const f = marco(u0, v0, ang, g), ca = Math.cos(ang), sa = Math.sin(ang);
            f.u = (a, b) => u0 + a * ca - b * sa; f.v = (a, b) => v0 + a * sa + b * ca; return f; };
          ala(marcoUV(m.u0 + 0.6, m.v0 + 7.6, 0), m.u1 - m.u0 - 8.2, 5);                    // la fila sur: frente hacia el norte
          return { m, pu, c0, c1, g };
        })();
        // el ala este del instituto (dirección y dos aulas): bloque simple de frente al patio
        {
          const m = INST.m, X = marco(0, 0, 0, INST.g), a0 = m.u1 - 7.2, a1 = m.u1 - 0.6, b0 = m.v0 + 11, b1 = m.v1 - 5;
          bx(solido, X, a0 - 2.7, a1, 0, 0.35, b0, b1, cZoc, { tope: cBanq });
          bx(solido, X, a0, a1, 0.35, 3.4, b0, b1, cInst);
          bx(solido, X, a0 - 0.03, a0 + 0.02, 0.35, 1.2, b0, b1, cInstZ);
          for (let b = b0 + 1; b < b1 - 2; b += 5) { bx(solido, X, a0 - 0.06, a0, 0.35, 2.5, b, b + 1, cPuerta); bx(solido, X, a0 - 0.06, a0, 1.4, 2.7, b + 1.8, b + 4, cVent); }
          cara(solido, [X(a0 - 3.0, 3.35, b0 - 0.4), X(a0 - 3.0, 3.35, b1 + 0.4), X(a1 + 0.4, 4.3, b1 + 0.4), X(a1 + 0.4, 4.3, b0 - 0.4)], cTecho.clone().lerp(cLamina, 0.5), [0, 1, 0]);
          for (let b = b0 + 0.3; b <= b1; b += 3.5) tubo(solido, X(a0 - 2.4, 0.35, b), X(a0 - 2.4, 3.35, b), 0.13 * M, 12, cCol);
        }
        // ---- el alumbrado de la cabecera (postes; de noche, su luz)
        for (const c of [-44, 0, 44]) for (let a = -CAB_H + 10; a < CAB_H; a += 30) {
          const u = CC + a, v = c - 5, [x, y] = W(u, v), g = gnd(u, v);
          tubo(solido, [x, g, -y], [x, g + 6 * M, -y], 0.08 * M, 6, cMetal);
          if (noche) luces.push([u, v + 0.6, 5.9, 1.0, 0.9]);
        }

        // ================= la sierra al fondo (detrás de la aldea, la loma y la cabecera)
        const sierra = nueva();
        [[VV + 160, 170, 0.9], [VV + 380, 260, 0.75]].forEach(([vR, alto, kk], j) => {
          const filas = [], colores = [];
          for (const [dv, fh] of [[-120, 0], [-50, 0.55], [0, 1]]) {
            const f = [], c = [];
            for (let u = U0 - 600; u <= U1 + 600; u += 30) {
              const cima = alto * (0.55 + 0.3 * ruido(u, j * 97, 300, 120 + j) + 0.15 * ruido(u, j * 31, 100, 124 + j));
              const vv = vR + dv + 25 * (ruido(u, j, 160, 128) - 0.5);
              f.push(E(u, vv, -2 + (cima + 2) * fh)); c.push(cSierra[j].clone().multiplyScalar(kk * (0.92 + 0.12 * fh)));
            }
            filas.push(f); colores.push(c);
          }
          lamina(sierra, filas, colores);
        });

        // ================= las mallas fijas
        poner(sierra, {}, 1);
        poner(suelo, { desfase: 0 }, 2);
        poner(camino, { desfase: 3 }, 2);
        poner(calles, { desfase: 2 }, 3);
        poner(solido, noche ? { luz: true } : {}, 4);
        poner(plantas, {}, 4);

        // ================= las luces que brillan de noche (puntos)
        let gP = null, matP = null;
        if (noche && luces.length) {
          gP = new THREE.BufferGeometry(); const pos = new Float32Array(luces.length * 3), aK = new Float32Array(luces.length * 2);
          luces.forEach(([u, v, h, tam, kl], i) => { pos.set(E(u, v, h), i * 3); aK[i * 2] = kl; aK[i * 2 + 1] = tam; });
          gP.setAttribute("position", new THREE.BufferAttribute(pos, 3)); gP.setAttribute("aK", new THREE.BufferAttribute(aK, 2));
          matP = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 }, uTam: { value: M }, cA: { value: cLuz } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "attribute vec2 aK; uniform float uPx, uTam; varying vec2 vK; void main(){ vK = aK; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
              " gl_PointSize = clamp(aK.y * uTam * uPx / max(1e-3, -mv.z), 2.0, 40.0); }",
            fragmentShader: "uniform vec3 cA; varying vec2 vK; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;" +
              " vec3 c = cA; vec3 s = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c));" +
              " float a = vK.x * (exp(-r * r * 6.0) + 0.6 * exp(-r * r * 40.0)); gl_FragColor = vec4(s * a, a); }" });
          const mP = new THREE.Points(gP, matP); mP.frustumCulled = false; mP.renderOrder = 9; scene.add(mP);
        }

        // ================= EL BUS: llega a la parada en bus_s, espera a que suban, sigue a la cabecera y se queda junto a la plaza
        const LANE = CARRIL + 0.6 * (BT - 1);                                             // el bus grande va un poco más al centro
        const sPuerta = sDeU(CA + U_PARADA + 1.2), sBus = sPuerta - X_PUERTA * BT, sFin = sDeU(CC + 26), LBUS = Math.max(1, sFin - sBus);
        const V1 = 9, V2 = Math.max(10, LBUS / 24);
        // ================= LA GENTE
        const NS = clamp(p.estudiantes_salen | 0, 0, 12), NSU = p.bus === false ? 0 : clamp(p.suben | 0, 0, Math.min(6, NS));
        const t0 = +p.salen_s || 0, VEL = 1.45;
        const G = [];                       // {tipo, pos(t) → {u, v, du, dv, vel, k, pose}}
        // --- los que salen de la escuela: del patio (junto al portón) por la vereda hasta su lugar en la parada
        const vereda = (VER.slice(2)).map((q) => [q[0], q[1]]);
        const S = [];
        for (let j = 0; j < NS; j++) {
          const a0 = [CA + 44 + (j % 4) * 1.3 - 1, -22 - Math.floor(j / 4) * 1.4 + (hz(j, 110) - 0.5) * 0.4];
          const lugarPar = [PAR[0] - 3.2 + (j % 5) * 1.15 + (hz(j, 111) - 0.5) * 0.3, PAR[1] + 2.0 - Math.floor(j / 5) * 0.9];
          const P = [a0].concat(vereda.slice(0, vereda.length - 1), [lugarPar]);
          const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
          const vj = VEL * (0.9 + 0.2 * hz(j, 112)), ts = t0 + 0.75 * j;
          S.push({ P, L, vj, ts, ta: ts + L[L.length - 1] / vj, tipo: j % 2 === 0 ? "estudiante" : "universitario" });
        }
        const llegaUltimo = S.length ? Math.max(...S.map((s) => s.ta)) : t0 + 8;
        const tB = p.bus === false ? 1e9 : (p.bus_s !== undefined && p.bus_s !== null && +p.bus_s >= 0 ? +p.bus_s : Math.max(llegaUltimo + 1.5, 2));
        // quién sube y cuándo (los primeros en llegar)
        const orden = S.map((s, j) => j).sort((a, b) => S[a].ta - S[b].ta);
        const PUERTA = enEje(sPuerta, -LANE - 1.25 * BT - 0.3);
        let tUlt = tB + 1.0;
        orden.slice(0, NSU).forEach((j, i) => { const s = S[j]; s.tb = Math.max(tB + 1.0 + 1.0 * i, s.ta + 0.3, tUlt + 0.8); tUlt = s.tb; });
        const aS = p.arranca_s !== undefined && p.arranca_s !== null && +p.arranca_s >= 0 ? +p.arranca_s : null;
        const tD = aS !== null ? Math.max(aS, tB + 2, tUlt + 1.2) : Math.max(tB + 4, tUlt + 2.2), Td = LBUS / V2 * Math.PI / 2, tE = tD + Td;
        // «la fase manda»: un evento `fase` «arrancar» (0 → 1) lleva al bus de la parada a la cabecera; sin él, el reloj (tD → tE)
        const faseArr = () => (ctx.faseEscrita && ctx.faseEscrita(p.id, "arrancar") ? clamp(ctx.fase(p.id, "arrancar"), 0, 1) : null);
        // al llegar, bajan y caminan del bus al portón del instituto y a su lugar en el patio
        const finS = (sFin + X_PUERTA * BT), BAJA = enEje(finS, -LANE - 1.25 * BT - 0.3);
        orden.slice(0, NSU).forEach((j, i) => {
          const s = S[j], td = tE + 1.2 + 0.9 * i, dest = [INST.pu - 4 + 2.2 * i, INST.m.v1 - 9 - (i % 2) * 1.5];
          const P = [[BAJA[0], BAJA[1]], [INST.pu + (i % 3 - 1) * 0.8, INST.m.v1 + 0.6], [INST.pu + (i % 3 - 1) * 0.8, INST.m.v1 - 2], dest];
          const L = [0]; for (let k = 1; k < P.length; k++) L.push(L[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]));
          s.baja = { td, P, L };
        });
        const enPol = (P, L, d) => { const dd = clamp(d, 0, L[L.length - 1]); let k = 1; while (k < L.length - 1 && L[k] < dd) k++;
          const f = (dd - L[k - 1]) / Math.max(1e-6, L[k] - L[k - 1]), tu = P[k][0] - P[k - 1][0], tv = P[k][1] - P[k - 1][1], n = Math.hypot(tu, tv) || 1;
          return [P[k - 1][0] + tu * f, P[k - 1][1] + tv * f, tu / n, tv / n]; };
        S.forEach((s, j) => G.push({ tipo: s.tipo, pos: (t) => {
          const Lf = s.L[s.L.length - 1];
          if (t < s.ts) { const q = enPol(s.P, s.L, 0); return { u: q[0], v: q[1], du: 0.3, dv: 1, vel: 0, k: 1, pose: hz(j, 113) < 0.5 ? "hablar" : "de_pie" }; }
          if (s.tb !== undefined && t >= s.tb) {
            const fa = faseArr();
            if (s.baja && t >= s.baja.td && (fa === null || fa >= 1)) {   // baja en la cabecera y entra al instituto
              const d = (t - s.baja.td) * s.vj, Lb = s.baja.L[s.baja.L.length - 1], q = enPol(s.baja.P, s.baja.L, d), anda = d < Lb;
              return { u: q[0], v: q[1], du: anda ? q[2] : 0, dv: anda ? q[3] : 1, vel: anda ? s.vj : 0, k: clamp((t - s.baja.td) / 0.4, 0, 1), pose: anda ? "caminar" : "hablar" };
            }
            // sube: de su lugar a la puerta, y adentro
            const f = clamp((t - s.tb) / 1.3, 0, 1), q0 = s.P[s.P.length - 1], u = q0[0] + (PUERTA[0] - q0[0]) * f, v = q0[1] + (PUERTA[1] - q0[1]) * f;
            const du = PUERTA[0] - q0[0], dv = PUERTA[1] - q0[1], n = Math.hypot(du, dv) || 1;
            return { u, v, du: du / n, dv: dv / n, vel: f < 1 ? 1.2 : 0, k: 1 - ctx.suave(0.8, 1, f), pose: "caminar" };
          }
          const d = (t - s.ts) * s.vj, q = enPol(s.P, s.L, d), anda = d < Lf;
          if (anda) return { u: q[0], v: q[1], du: q[2], dv: q[3], vel: s.vj, k: 1, pose: "caminar" };
          const [, , tu, tv] = enEje(sDeU(q[0]), 0);
          return { u: q[0], v: q[1], du: -tv, dv: tu, vel: 0, k: 1, pose: hz(j, 114) < 0.4 ? "hablar" : "de_pie" };   // esperan de cara al camino
        } }));
        // --- la escuela: niños que juegan en el patio y la maestra en el corredor
        for (let j = 0; j < 5; j++) {
          const cu = CA + 30 + 4 * (j % 3), cv = -25 + 2 * Math.floor(j / 3), R = 1.8 + 0.8 * hz(j, 120), w = (0.6 + 0.3 * hz(j, 121)) * (j % 2 ? 1 : -1), f0 = TAU * hz(j, 122);
          G.push({ tipo: j % 2 ? "nino" : "nina", pos: (t) => { const a = f0 + w * t; return { u: cu + R * Math.cos(a), v: cv + R * Math.sin(a) * 0.7, du: -Math.sin(a) * Math.sign(w), dv: Math.cos(a) * 0.7 * Math.sign(w), vel: Math.abs(w) * R, k: 1, pose: "caminar" }; } });
        }
        G.push({ tipo: "maestra", pos: () => ({ u: CA + 37, v: -31, du: 0, dv: 1, vel: 0, k: 1, pose: "gesticular" }) });
        // --- los vecinos de la aldea: unos caminan entre dos casas, otros platican en una puerta o trabajan en la milpa
        const NVZ = clamp(p.vecinos | 0, 0, 12);
        for (let j = 0; j < NVZ; j++) {
          const tipo = ["campesino", "campesina", "anciana", "campesina", "campesino", "anciano"][j % 6];
          const modo = j % 3, c1 = CAS[(j * 5) % Math.max(1, CAS.length)], c2 = CAS[(j * 5 + 3) % Math.max(1, CAS.length)];
          if (!c1) continue;
          const frente = (c) => [c.u + (c.lb / 2 + 1.6) * Math.sin(c.ang), c.v - (c.lb / 2 + 1.6) * Math.cos(c.ang)];
          if (modo === 0 && c2 && c2 !== c1) {
            const A = frente(c1), B = frente(c2), L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, vel = 1.1, per = 2 * L / vel + 6, ph = per * hz(j, 130);
            G.push({ tipo, pos: (t) => { const q = ((t + ph) % per + per) % per, ida = q < per / 2, w = ida ? q : q - per / 2, d = clamp((w - 1.5) * vel, 0, L), f = d / L, anda = d > 0 && d < L;
              const du = (B[0] - A[0]) / L * (ida ? 1 : -1), dv = (B[1] - A[1]) / L * (ida ? 1 : -1), u0 = ida ? A[0] : B[0], v0 = ida ? A[1] : B[1];
              return { u: u0 + du * f * L, v: v0 + dv * f * L, du, dv, vel: anda ? vel : 0, k: 1, pose: anda ? "caminar" : "de_pie" }; } });
          } else if (modo === 1 || !MIL.length) {
            const A = frente(c1), off = j % 2 ? 0.7 : -0.7;
            G.push({ tipo, pos: () => ({ u: A[0] + off * Math.cos(c1.ang), v: A[1] + off * Math.sin(c1.ang), du: -off * Math.cos(c1.ang), dv: -off * Math.sin(c1.ang), vel: 0, k: 1, pose: "hablar" }) });
          } else {
            const m = MIL[j % MIL.length], ca = Math.cos(m.ang), sa = Math.sin(m.ang), a = (hz(j, 131) - 0.5) * m.la * 0.6, b = (hz(j, 132) - 0.5) * m.lb * 0.6 + 0.5;
            G.push({ tipo: j % 2 ? "campesino" : tipo, pos: () => ({ u: m.u + a * ca - b * sa, v: m.v + a * sa + b * ca, du: ca, dv: sa, vel: 0, k: 1, pose: "rastrillar" }) });
          }
        }
        // --- la tienda: la tendera en la ventanilla y gente frente a ella (unos platican, otro compra, un niño llega y se va)
        if (TI) {
          const at = (a, b) => TI.UV(a, b), haciaTienda = [-TI.sa, TI.ca], haciaCamino = [TI.sa, -TI.ca];
          const quieto = (tipo, a, b, dir, pose) => { const [u, v] = at(a, b); G.push({ tipo, pos: () => ({ u, v, du: dir[0], dv: dir[1], vel: 0, k: 1, pose }) }); };
          quieto("comerciante", -0.35, -TI.B2 + 0.75, haciaCamino, "atender");
          quieto("campesina", -0.6, -TI.B2 - 0.95, haciaTienda, "atender");
          quieto("anciano", 1.1, -TI.B2 - 1.5, [haciaTienda[0] * 0.6 - TI.ca * 0.8, haciaTienda[1] * 0.6 - TI.sa * 0.8], "hablar");
          quieto("campesino", 0.3, -TI.B2 - 2.0, [-haciaTienda[0] * 0.3 + TI.ca, -haciaTienda[1] * 0.3 + TI.sa], "hablar");
          { const [u, v] = at(-TI.A2 - 0.55, -0.6); G.push({ tipo: "anciana", pos: () => ({ u, v, du: -TI.ca, dv: -TI.sa, vel: 0, k: 1, pose: "sentado" }) }); }
          // el niño: de una casa a la tienda y de vuelta, en un ciclo
          const c0 = CAS.length ? CAS.reduce((m, c) => (Math.hypot(c.u - TIE[0], c.v - TIE[1]) < Math.hypot(m.u - TIE[0], m.v - TIE[1]) ? c : m), CAS[0]) : null;
          if (c0) {
            const A = [c0.u + (c0.lb / 2 + 1.6) * Math.sin(c0.ang), c0.v - (c0.lb / 2 + 1.6) * Math.cos(c0.ang)], B = at(0.9, -TI.B2 - 0.9), L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, vel = 1.3, per = 2 * L / vel + 8;
            G.push({ tipo: "nino", pos: (t) => { const q = ((t + 3) % per + per) % per, ida = q < L / vel + 4, w = ida ? q : q - (L / vel + 4), d = clamp(w * vel, 0, L), anda = d < L;
              const du = (B[0] - A[0]) / L * (ida ? 1 : -1), dv = (B[1] - A[1]) / L * (ida ? 1 : -1), o = ida ? A : B;
              return anda ? { u: o[0] + du * d, v: o[1] + dv * d, du, dv, vel, k: 1, pose: "caminar" } : { u: o[0] + du * L, v: o[1] + dv * L, du: haciaTienda[0], dv: haciaTienda[1], vel: 0, k: 1, pose: "de_pie" }; } });
          }
        }
        // --- el instituto: estudiantes en grupos que platican, algunos caminan por el patio
        const NI = clamp(p.estudiantes_instituto | 0, 0, 30);
        for (let j = 0; j < NI; j++) {
          const tipo = j % 2 ? "universitario" : "estudiante", grupo = Math.floor(j / 3), enG = j % 3;
          const gc = [INST.c0[0] + 3 + ((grupo * 7.3) % (INST.c0[1] - INST.c0[0] - 6)), INST.c1[0] + 2 + ((grupo * 4.1) % (INST.c1[1] - INST.c1[0] - 4))];
          if (j % 5 === 4) {           // camina de ida y vuelta por el corredor del patio
            const A = [INST.m.u0 + 3, INST.m.v0 + 11.5 + (j % 3)], B = [INST.m.u1 - 11, A[1]], L = B[0] - A[0], vel = 1.2, per = 2 * L / vel, ph = per * hz(j, 140);
            G.push({ tipo, pos: (t) => { const q = ((t + ph) % per + per) % per, ida = q < per / 2, d = ida ? q * vel : L - (q - per / 2) * vel;
              return { u: A[0] + d, v: A[1], du: ida ? 1 : -1, dv: 0, vel, k: 1, pose: "caminar" }; } });
          } else {
            const an = TAU * enG / 3 + hz(grupo, 141), u = gc[0] + 0.8 * Math.cos(an), v = gc[1] + 0.8 * Math.sin(an);
            G.push({ tipo, pos: () => ({ u, v, du: -Math.cos(an), dv: -Math.sin(an), vel: 0, k: 1, pose: enG === 0 ? "gesticular" : enG === 1 ? "hablar" : "de_pie" }) });
          }
        }
        // --- la cabecera: vendedoras en el mercado y gente que cruza la plaza
        PUESTOS.filter((q, i) => i % 3 === 0).slice(0, 4).forEach(([u, v], i) => G.push({ tipo: "vendedora_mercado", pos: () => ({ u, v, du: 0, dv: -1, vel: 0, k: 1, pose: "atender" }) }));
        for (let j = 0; j < 4; j++) {
          const m = manzana(2, 2), cu = (m.u0 + m.u1) / 2, cv = (m.v0 + m.v1) / 2, horiz = j % 2 === 0;
          const A = horiz ? [m.u0 + 1, cv + (j < 2 ? -0.8 : 0.8)] : [cu + (j < 2 ? -0.8 : 0.8), m.v0 + 1], L = horiz ? m.u1 - m.u0 - 2 : m.v1 - m.v0 - 2, vel = 1.1, per = 2 * L / vel, ph = per * hz(j, 150);
          const tipo = ["campesina", "anciano", "campesino", "anciana"][j];
          G.push({ tipo, pos: (t) => { const q = ((t + ph) % per + per) % per, ida = q < per / 2, d = ida ? q * vel : L - (q - per / 2) * vel;
            let u = horiz ? A[0] + d : A[0], v = horiz ? A[1] : A[1] + d;
            if (Math.hypot(u - cu, v - cv) < 4.6) { if (horiz) v = cv + Math.sign(A[1] - cv || 1) * Math.sqrt(Math.max(0, 4.6 ** 2 - (u - cu) ** 2)); else u = cu + Math.sign(A[0] - cu || 1) * Math.sqrt(Math.max(0, 4.6 ** 2 - (v - cv) ** 2)); }
            return { u, v, du: horiz ? (ida ? 1 : -1) : 0, dv: horiz ? 0 : (ida ? 1 : -1), vel, k: 1, pose: "caminar" }; } });
        }
        const PJ = p.personajes !== false && !!MAQ.GENTE;
        // --- las gallinas de los patios: dan unos pasos en círculo y picotean (puro de t)
        const GAL = [];
        SOL.slice(0, 5).forEach((o, i) => { for (let q = 0; q < 2; q++) {
          const c = o.c, a = (hz(c.k * 3 + q, 320) - 0.5) * c.la, b = -c.lb / 2 - 0.8 - 0.6 * q, ca = Math.cos(c.ang), sa = Math.sin(c.ang);
          GAL.push({ cu: c.u + a * ca - b * sa, cv: c.v + a * sa + b * ca, R: 0.5 + 0.4 * hz(i * 2 + q, 321), f0: TAU * hz(i * 2 + q, 322), per: 4 + 3 * hz(i * 2 + q, 323), sg: q ? 1 : -1 }); } });
        const galEn = (g, t) => { const n = Math.floor(t / g.per), r = t - n * g.per, anda = r < 1.2, w = 0.25 / g.R, ang = g.f0 + g.sg * w * (n * 1.2 + Math.min(r, 1.2));
          return { u: g.cu + g.R * Math.cos(ang), v: g.cv + g.R * Math.sin(ang), du: -Math.sin(ang) * g.sg, dv: Math.cos(ang) * g.sg, vel: anda ? 0.25 : 0, pose: anda ? "caminar" : "comer" }; };
        const flGal = GAL.length && MAQ.OBJETOS.gallina ? ctx.flota("gallina", GAL.length, { tamano: K, orden: 6, pieza: p.id, semilla: (p.semilla | 0) % 991, pose: (j, tc) => galEn(GAL[j], tc).pose }) : null;
        const camisas = [tonos.mal.clone(), tonos.medio.clone(), tonos.bien.clone(), tonos.secundario.clone(), tonos.muro.clone().multiplyScalar(0.9), cTierraA.clone().multiplyScalar(0.8)];
        const poseDe = (j, tc) => { const o = G[j].pos(tc); return o.pose; };
        const flG = G.length ? (PJ ? MAQ.GENTE.flota(ctx, (j) => G[j].tipo, G.length, { tamano: K, orden: 6, pieza: p.id, semilla: (p.semilla | 0) % 991, pose: (j, tc) => poseDe(j, tc) })
          : ctx.flota("persona", G.length, { tamano: K, orden: 6, pieza: p.id, semilla: (p.semilla | 0) % 991, color: (i) => camisas[(i * 3 + (p.semilla | 0)) % camisas.length],
            pose: (j, tc) => { const n = poseDe(j, tc); return { nombre: n, mochila: G[j].tipo === "estudiante" || G[j].tipo === "universitario" ? 1 : 0 }; } })) : null;
        const flB = p.bus === false ? null : ctx.flota("buspasajeros", 1, { tamano: K * BT, orden: 5, luces: true, pieza: p.id, semilla: (p.semilla | 0) % 991,
          pose: (i, tc) => (MAQ.ALDEAINSTITUTO.piezas[p.id].bus(tc).vel > 0.05 ? "marcha" : "quieto"), color: (i, vs) => (BUS_ACENTO ? tonos.acento.clone() : vs[(p.semilla | 0) % vs.length]) });
        // dónde va el bus en t (puro): s a lo largo del camino y su velocidad
        const busEn = (t) => {
          let s, vel;
          const fa = t >= tB ? faseArr() : null;
          const FR = Math.min(30, sBus), Ta = 2 * FR / V1;
          if (t < tB - Ta) { s = sBus - FR - V1 * (tB - Ta - t); vel = V1; }
          else if (t < tB) { const tau = (tB - t) / Ta; s = sBus - FR * tau * tau; vel = V1 * tau; }
          else if (fa !== null) { s = sBus + LBUS * (1 - Math.cos(Math.PI * fa)) / 2; vel = fa > 0 && fa < 1 ? LBUS * Math.PI / (2 * Td) * Math.sin(Math.PI * fa) : 0; }
          else if (t < tD) { s = sBus; vel = 0; }
          else if (t < tE) { const tau = (t - tD) / Td; s = sBus + LBUS * (1 - Math.cos(Math.PI * tau)) / 2; vel = LBUS * Math.PI / (2 * Td) * Math.sin(Math.PI * tau); }
          else { s = sFin; vel = 0; }
          const [u, v, tu, tv] = enEje(Math.max(0, s), -LANE), [x, y] = W(u, v), [dx, dy] = [tu * ux - tv * uy, tu * uy + tv * ux];
          return { s, u, v, x, y, dx, dy, vel, k: clamp((s + 6) / 6, 0, 1) };
        };
        MAQ.ALDEAINSTITUTO.piezas[p.id] = { bus: busEn, tB, tD, tE, viaje_s: Td, salen_s: t0, bus_tamano: BT };
        return { id: p.id, M, W, ux, uy, G, flG, flB, busEn, mats, matP, GAL, flGal, galEn };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.35 * kb;
        if (s.matP) s.matP.uniforms.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        if (s.flG) {
          s.G.forEach((g, j) => {
            const o = g.pos(t), [x, y] = s.W(o.u, o.v), dx = o.du * s.ux - o.dv * s.uy, dy = o.du * s.uy + o.dv * s.ux, n = Math.hypot(dx, dy) || 1;
            s.flG.poner(j, x, y, dx / n, dy / n, o.k, 0, o.vel);
          });
          s.flG.listo();
        }
        if (s.flGal) { s.GAL.forEach((g, j) => { const o = s.galEn(g, t), [x, y] = s.W(o.u, o.v), dx = o.du * s.ux - o.dv * s.uy, dy = o.du * s.uy + o.dv * s.ux; s.flGal.poner(j, x, y, dx, dy, 1, 0, o.vel); }); s.flGal.listo(); }
        if (s.flB) { const q = s.busEn(t); s.flB.poner(0, q.x, q.y, q.dx, q.dy, q.k, q.vel < 0.5 && q.vel > 0 ? 1 : 0, q.vel); s.flB.listo(); }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
