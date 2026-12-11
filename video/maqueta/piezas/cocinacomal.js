// Pieza «cocinacomal» (ficha: cocinacomal.json; reglas: scripts/maqueta_tipos/cocinacomal.py): la cocina de una casa rural
// genérica abierta como maqueta, donde se tortea. Centrada en `lugar` (el centro de la cocina) y orientada por `rumbo` (u:
// hacia donde mira el FRENTE abierto; v: a su izquierda). Todo en METROS locales × `tamano`.
// Genérica: sin lugar real, sin nombres, sin personas reales, sin ropa de ningún pueblo, sin texto ni cifras.
// - Lo verificado: una mujer palmea la masa con las dos manos y echa la tortilla al comal; el comal circular de barro sobre
//   el fuego de leños (aquí un fogón de barro alzado, con su boca y los leños que entran); alguien aviva el fuego; la
//   tortilla se voltea en el comal y se infla; las tortillas se apilan sobre una servilleta en una canastilla.
// - Lo genérico (sin afirmar): los muros de adobe, el techo de lámina de una sola agua (tiznado), la mesa con la masa en un
//   guacal, el tablero con ollas, la tinaja, la leña; afuera el patio, la milpa, los árboles, las casas de la aldea con su
//   humo y los cerros. La segunda y la tercera mujer son genéricas (la fuente describe a una sola que hace todo).
// - Corte de maqueta: el muro del frente llega a la cintura y la mitad del frente del techo es solo armazón.
// Lo que se mueve (puro de t): la tortilla que se palmea en las manos, el vuelo al comal, el volteo (y el inflado) en el
// comal y el vuelo al canasto, en un ciclo de 6 s por tortilla (tres en el comal, desfasadas); las brasas, el humo de la
// cocina y de los techos; la gente con su pose; un vecino hacha leña. El CANASTO cuenta: muestra `canasto_n` tortillas
// (la fracción, una tortilla partida); con la fase «canasto» (evento `fase`, 0–1) LA FASE MANDA: muestra canasto_n × fase
// (antes de que el evento empiece, su `de`). Igual el inflado: `inflar` (0–1) o la fase «inflar».
// La gente (C3D22): con `personajes: true` es de la biblioteca: tortillera la que palmea, campesina las otras dos y
// los vecinos campesino y campesina; sin él, `mujer` y `persona` sin rostro, como antes.
// De noche: las brasas y la boca del fogón alumbran, el foco de la cocina y las ventanas de la aldea se encienden.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  // la traza (la misma en cocinacomal.py)
  const R_LUGAR = 70, R0 = 73;
  const HB = 2.75, HF = 2.15, UB = -2.6, UF = 2.4, VR = -3.2, VL = 3.4;     // el techo de una agua: 2.75 m atrás, 2.15 m al frente
  const hR = (u) => HB - (HB - HF) * (u - UB) / (UF - UB);
  const COMAL = [-2.0, 0.9], H_COMAL = 0.79, R_COMAL = 0.42;
  const CANASTO = [-0.75, 0.72], H_CAN = 0.47;
  const MANOS = [-1.78, -1.0], H_MANOS = 0.84;
  const H_TOPE = H_CAN + 0.018;    // la primera tortilla del canasto
  const R_TORT = 0.11, TH = 0.009, NMAX = 30, CICLO = 6;
  const SLOTS = [0, 1, 2].map((j) => { const a = 0.5 + TAU * j / 3; return [COMAL[0] + 0.2 * Math.cos(a), COMAL[1] + 0.2 * Math.sin(a)]; });
  const PARCELAS = [{ u0: -17, u1: -6, v0: -22, v1: -6 }, { u0: -17, u1: -6, v0: 8, v1: 22 }, { u0: 7, u1: 20, v0: 12, v1: 27 }, { u0: 8, u1: 19, v0: -26, v1: -13 }];
  const CASAS = [[-22, -11, 0.3], [-25, 10, -0.2], [-37, -24, 0.6], [-40, 21, 0.1], [-52, -3, -0.4], [-14, -31, 1.2], [-13, 31, -1.0], [-58, 31, 0.5], [-60, -33, 0.2], [2, -38, 1.5], [3, 40, -1.4]];
  const lisa = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const fr = (x) => x - Math.floor(x);

  MAQ.PIEZAS.cocinacomal = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const ico = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const ico1 = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      const c = new THREE.Color();
      // ---- los tonos (todos del estilo)
      const cPasto = tonos.verde.clone().lerp(tonos.campo, 0.35).multiplyScalar(oscuro ? 1.0 : 0.78);
      const cTierra = lin(COL.tierra_media).lerp(tonos.calle, 0.3).multiplyScalar(oscuro ? 0.9 : 0.66);
      const cApis = tonos.calle.clone().lerp(lin(COL.tierra_media), 0.5).lerp(tonos.arena, 0.15).multiplyScalar(oscuro ? 1 : 0.86);
      const cPiso = cApis.clone().multiplyScalar(0.8);
      const cCerro = tonos.verde.clone().lerp(lin(COL.tierra_media), 0.3).lerp(tonos.campo2, 0.2).multiplyScalar(oscuro ? 0.95 : 0.7);
      const cCerroAlto = cCerro.clone().lerp(tonos.campo, 0.3).multiplyScalar(1.05);
      const cMonte = tonos.verde.clone().lerp(tonos.campo2, 0.25).multiplyScalar(oscuro ? 1.05 : 0.62);
      const cMaiz = tonos.verde.clone().lerp(tonos.campo2, 0.18).multiplyScalar(oscuro ? 1.35 : dia ? 0.95 : 1.05);
      const cAdobe = tonos.muro.clone().lerp(lin(COL.tierra_media), 0.45).lerp(tonos.arena, 0.15);
      const cJunta = cAdobe.clone().lerp(tonos.linea, 0.35);
      const cCorte = cAdobe.clone().lerp(lin(COL.luz), 0.3);
      const cTizne = tonos.linea.clone().lerp(tonos.muro, 0.15);
      const cMadera = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.55) : tonos.linea.clone().lerp(tonos.techo, 0.45);
      const cTabla = cMadera.clone().lerp(lin(COL.tierra_media), 0.35).multiplyScalar(oscuro ? 1.15 : 1.1);
      const cTronco = cMadera.clone().lerp(tonos.muro, 0.25);
      const cLamina = tonos.pavimento.clone().lerp(tonos.muro, 0.35).lerp(tonos.asfalto, 0.2).multiplyScalar(oscuro ? 1.1 : 1.0);
      const cOxido = cLamina.clone().lerp(lin(COL.tierra_media), 0.55).multiplyScalar(0.85);
      const cLamTizne = cLamina.clone().lerp(tonos.linea, 0.55);
      const cHueco = tonos.suelo.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.22);
      const cPiedra = tonos.muro.clone().lerp(tonos.asfalto, 0.45);
      const cBarro = lin(COL.tierra_media).lerp(lin(COL.tierra_alta), 0.3).multiplyScalar(0.85);
      const cBarroFog = cBarro.clone().lerp(tonos.muro, 0.25).multiplyScalar(0.95);
      const cComal = cBarro.clone().lerp(tonos.asfalto, 0.55).multiplyScalar(0.7);
      const cMetal = tonos.pavimento.clone().lerp(tonos.muro, 0.5).multiplyScalar(1.05);
      const cMasa = tonos.arena.clone().lerp(lin(COL.luz), 0.45).lerp(tonos.secundario, 0.08);
      const cTort = cMasa.clone().multiplyScalar(0.98), cTostado = cMasa.clone().lerp(lin(COL.tierra_media), 0.4).multiplyScalar(0.9);
      const cMancha = cTostado.clone().lerp(tonos.linea, 0.35);
      const cCanasto = tonos.arena.clone().lerp(lin(COL.tierra_media), 0.45).multiplyScalar(0.92);
      const cServ = lin(COL.acento).multiplyScalar(oscuro ? 1.0 : 0.95);
      const cCalabaza = lin(COL.tierra_alta).lerp(tonos.arena, 0.3).multiplyScalar(0.85);
      const cLuz = lin(COL.luces), cHumo = tonos.muro.clone().lerp(lin(COL.costa), 0.5);
      const cBrasa = cLuz.clone().lerp(tonos.mal, 0.45);
      const UP = [0, 1, 0];
      const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

      // ---- caras con la luz horneada (4 puntos; ref = hacia dónde es «afuera»; sin ref, hacia arriba)
      const cara = (acc, P, col, ref) => {
        const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
        if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
        for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
        acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
      };
      const tubo = (acc, A, B, r, seg, col, r2) => {
        const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
        let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
        const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
        const o = (t, rr) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
        const rb = r2 === undefined ? r : r2;
        for (let i = 0; i < seg; i++) {
          const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg;
          cara(acc, [S(A, o(t0, r)), S(A, o(t1, r)), S(B, o(t1, rb)), S(B, o(t0, rb))], col, o((t0 + t1) / 2, 1));
        }
      };
      const disco = (acc, C, r, seg, col) => {
        for (let i = 0; i < seg; i++) {
          const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg;
          cara(acc, [C, [C[0] + r * Math.cos(a0), C[1], C[2] + r * Math.sin(a0)], [C[0] + r * Math.cos(a1), C[1], C[2] + r * Math.sin(a1)], [C[0] + r * Math.cos(a1), C[1], C[2] + r * Math.sin(a1)]], col, UP);
        }
      };
      const gema = (acc, tri, P, rx, ry, rz, rot, col, plana = 0) => {
        const cr = Math.cos(rot), sr = Math.sin(rot), cc = new THREE.Color();
        for (let i = 0; i < tri.length; i += 9) {
          const v = [];
          for (let j = 0; j < 9; j += 3) { const x = tri[i + j] * rx, y = tri[i + j + 1] * ry, z = tri[i + j + 2] * rz; v.push([P[0] + x * cr - z * sr, P[1] + y, P[2] + x * sr + z * cr]); }
          const e1 = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1;
          cc.copy(col).multiplyScalar(plana + (1 - plana) * sombra(nx / n, Math.abs(ny / n), nz / n));
          const q = acc.pos.length / 3;
          for (const w of v) { acc.pos.push(w[0], w[1], w[2]); acc.col.push(cc.r, cc.g, cc.b); }
          acc.idx.push(q, q + 1, q + 2);
        }
      };
      // un cuenco (media esfera hueca) de radio r y alto h, con su borde: guacal, olla abierta
      const cuenco = (acc, B, r, h, col, seg = 16) => {
        const anillos = 5;
        for (let k = 0; k < anillos; k++) for (let i = 0; i < seg; i++) {
          const b0 = (Math.PI / 2) * k / anillos, b1 = (Math.PI / 2) * (k + 1) / anillos, a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg;
          const Q = (b, a) => [B[0] + r * Math.sin(b) * Math.cos(a), B[1] + h * (1 - Math.cos(b)), B[2] + r * Math.sin(b) * Math.sin(a)];
          cara(acc, [Q(b0, a0), Q(b0, a1), Q(b1, a1), Q(b1, a0)], col.clone().multiplyScalar(0.9 + 0.12 * (k % 2)), [Math.cos((a0 + a1) / 2), -0.3, Math.sin((a0 + a1) / 2)]);
        }
      };

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const D2 = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const Y0 = ctx.altura(p.x, p.y);
        const P3 = (u, v, h) => { const [x, y] = W2(u, v); return [x, Y0 + h * M, -y]; };
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.altura(x, y) + h * M, -y]; };
        const ES0 = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.suelo(x, y) + h * M, -y]; };
        const dirL = (du, dv) => { const [dx, dy] = D2(du, dv); return [dx, 0, -dy]; };
        const rotL = (du, dv) => { const [dx, dy] = D2(du, dv); return Math.atan2(-dy, dx); };
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        const suelo = malla.nueva(), cerros = malla.nueva(), monte = malla.nueva(), solido = malla.nueva(), lamina = malla.nueva();
        const milpa = malla.nueva(), huecos = malla.nueva(), focos = malla.nueva(), fuego = malla.nueva();
        const brillos = [], humos = [];
        const aldea = p.aldea !== false;
        // una caja alineada con la cocina (u0..u1, v0..v1, h0..h1 en metros sobre el piso)
        const caja = (acc, u0, u1, v0, v1, h0, h1, col, sinTope, base) => {
          const F = base || P3, C = [(u0 + u1) / 2, (v0 + v1) / 2];
          const fz = [[[u0, v0], [u1, v0]], [[u1, v0], [u1, v1]], [[u1, v1], [u0, v1]], [[u0, v1], [u0, v0]]];
          for (const [[pa, pb], [qa, qb]] of fz) cara(acc, [F(pa, pb, h0), F(qa, qb, h0), F(qa, qb, h1), F(pa, pb, h1)], col, dirL((pa + qa) / 2 - C[0], (pb + qb) / 2 - C[1]));
          if (!sinTope) cara(acc, [F(u0, v0, h1), F(u1, v0, h1), F(u1, v1, h1), F(u0, v1, h1)], col.clone().multiplyScalar(1.05), UP);
        };

        // ================= el suelo: pasto, el patio apisonado, la tierra de las parcelas
        const enParcela = (u, v) => PARCELAS.some((q) => u >= q.u0 && u <= q.u1 && v >= q.v0 && v <= q.v1);
        const patioD = (u, v) => Math.hypot((u - 1.5) / 1.3, v / 1.1);
        {
          const G = 2, RG = R0 + 6, Nn = Math.round(2 * RG / G), q0 = suelo.pos.length / 3;
          for (let i = 0; i <= Nn; i++) for (let j = 0; j <= Nn; j++) {
            const u = -RG + i * G, v = -RG + j * G, n1 = ruido(u, v, 9, 3), n2 = ruido(u, v, 2.6, 4);
            c.copy(cPasto).multiplyScalar(0.84 + 0.22 * n1 + 0.1 * n2);
            if (enParcela(u, v)) c.copy(cTierra).multiplyScalar(0.88 + 0.16 * n1 + 0.08 * n2);
            c.lerp(cApis.clone().multiplyScalar(0.9 + 0.15 * n2), 1 - lisa(7, 11, patioD(u, v)));
            const P = E(u, v, 0.03); suelo.pos.push(...P); suelo.col.push(c.r, c.g, c.b);
          }
          for (let i = 0; i < Nn; i++) for (let j = 0; j < Nn; j++) {
            const a = q0 + i * (Nn + 1) + j, b = a + 1, d = a + Nn + 1, e = d + 1;
            suelo.idx.push(a, d, b, b, d, e);
          }
          // el piso de tierra de la cocina (junto al fogón, más oscuro de hollín y, de noche, tibio)
          const g = 0.2, u0 = UB, v0 = VR, nu = Math.round((UF - UB) / g), nv = Math.round((VL - VR) / g), q1 = solido.pos.length / 3;
          const l0 = sombra(0, 1, 0);
          for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
            const u = u0 + i * g, v = v0 + j * g, dF = Math.hypot(u - COMAL[0], v - (COMAL[1] + 1.0));
            c.copy(cPiso).multiplyScalar(0.86 + 0.16 * ruido(u, v, 0.8, 7) + 0.06 * ruido(u, v, 0.3, 8));
            c.multiplyScalar(0.72 + 0.28 * lisa(0.4, 1.6, dF));
            if (noche) c.lerp(cLuz, 0.5 * (1 - lisa(0.3, 2.6, dF)));
            const P = P3(u, v, 0.05); solido.pos.push(...P); solido.col.push(c.r * l0, c.g * l0, c.b * l0);
          }
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
            const a = q1 + i * (nv + 1) + j, b = a + 1, d = a + nv + 1, e = d + 1;
            solido.idx.push(a, d, b, b, d, e);
          }
        }

        // ================= los muros de adobe: bloques con su junta, tiznados arriba del fogón; el del frente a la cintura (corte)
        const T2 = 0.14;    // medio grueso del muro
        const tizne = (u, v, h) => { const d = Math.hypot(u - COMAL[0], v - COMAL[1]); return clamp((1 - lisa(0.6, 2.6, d)) * lisa(0.6, 2.2, h), 0, 1); };
        // una cara de muro de A a B (u, v) desplazada `off` hacia su normal (nu, nv), de h0 a top(u)
        const caraMuro = (A, B, nu, nv, top, h0, k0) => {
          const L = Math.hypot(B[0] - A[0], B[1] - A[1]), du = (B[0] - A[0]) / L, dv = (B[1] - A[1]) / L, ref = dirL(nu, nv);
          const at = (s, h, o) => P3(A[0] + du * s + nu * o, A[1] + dv * s + nv * o, h);
          const tp = (s) => top(A[0] + du * s, A[1] + dv * s);
          // el respaldo (la junta) en una pieza por tramo de 0.5 m
          const nS = Math.max(1, Math.round(L / 0.5));
          for (let i = 0; i < nS; i++) { const s0 = L * i / nS, s1 = L * (i + 1) / nS; cara(solido, [at(s0, h0, T2), at(s1, h0, T2), at(s1, tp(s1), T2), at(s0, tp(s0), T2)], cJunta, ref); }
          // los bloques (0.42 × 0.2 m, a soga, hilada sí hilada no corrida)
          const BL = 0.42, BH = 0.2, J = 0.018;
          for (let row = 0; ; row++) {
            const z0 = h0 + row * BH; let algo = false;
            const sh = (row % 2) * BL * 0.5;
            for (let s = -sh; s < L; s += BL) {
              const s0 = Math.max(0, s) + J, s1 = Math.min(L, s + BL) - J; if (s1 - s0 < 0.05) continue;
              const t0 = tp(s0), t1 = tp(s1); if (z0 + 0.04 > Math.min(t0, t1)) continue;
              algo = true;
              const z1a = Math.min(z0 + BH - J, t0 - 0.005), z1b = Math.min(z0 + BH - J, t1 - 0.005);
              const k = row * 131 + Math.round(s * 7) + k0;
              const um = A[0] + du * (s0 + s1) / 2 + nu * T2, vm = A[1] + dv * (s0 + s1) / 2 + nv * T2;
              const cc = cAdobe.clone().multiplyScalar(0.86 + 0.2 * hz(k, 20)).lerp(cTizne, 0.85 * tizne(um, vm, z0) * (nu * nu + nv * nv > 0 && (nu > 0 || Math.abs(nv) > 0) ? 1 : 1));
              cara(solido, [at(s0, z0 + J, T2 + 0.012), at(s1, z0 + J, T2 + 0.012), at(s1, z1b, T2 + 0.012), at(s0, z1a, T2 + 0.012)], cc, ref);
            }
            if (!algo) break;
          }
        };
        // un muro entero: centro de A a B, normal interior (nu, nv), con su tope y sus cabezas
        const muro = (A, B, nu, nv, top, k0, cabezas) => {
          caraMuro([A[0] + nu * 0, A[1]], [B[0], B[1]], nu, nv, top, 0.05, k0);
          caraMuro([A[0], A[1]], [B[0], B[1]], -nu, -nv, top, 0.05, k0 + 5000);
          const L = Math.hypot(B[0] - A[0], B[1] - A[1]), du = (B[0] - A[0]) / L, dv = (B[1] - A[1]) / L, nS = Math.max(1, Math.round(L / 0.5));
          for (let i = 0; i < nS; i++) {
            const s0 = L * i / nS, s1 = L * (i + 1) / nS, a = [A[0] + du * s0, A[1] + dv * s0], b = [A[0] + du * s1, A[1] + dv * s1];
            const ta = top(a[0], a[1]) + 0.01, tb = top(b[0], b[1]) + 0.01;
            cara(solido, [P3(a[0] + nu * T2, a[1] + nv * T2, ta), P3(b[0] + nu * T2, b[1] + nv * T2, tb), P3(b[0] - nu * T2, b[1] - nv * T2, tb), P3(a[0] - nu * T2, a[1] - nv * T2, ta)], cCorte, UP);
          }
          for (const [Q, sg] of cabezas || []) {
            const t = top(Q[0], Q[1]);
            cara(solido, [P3(Q[0] + nu * T2, Q[1] + nv * T2, 0.05), P3(Q[0] - nu * T2, Q[1] - nv * T2, 0.05), P3(Q[0] - nu * T2, Q[1] - nv * T2, t), P3(Q[0] + nu * T2, Q[1] + nv * T2, t)], cCorte.clone().multiplyScalar(0.92), dirL(du * sg, dv * sg));
          }
        };
        const topTecho = (u) => hR(u) - 0.02, topCorte = () => 0.75;
        muro([UB, VR - T2], [UB, VL + T2], 1, 0, (u) => topTecho(u), 10, []);                                   // el de atrás
        muro([UB, VL], [UF, VL], 0, -1, (u) => topTecho(u), 20, [[[UF, VL], 1]]);                              // el de la izquierda
        muro([UB, VR], [UF, VR], 0, 1, (u) => topTecho(u), 30, [[[UF, VR], 1]]);                               // el de la derecha
        muro([UF, VR + T2], [UF, 1.85], -1, 0, topCorte, 40, [[[UF, 1.85], 1]]);                                // el del frente, a la cintura
        muro([UF, 2.95], [UF, VL - T2], -1, 0, topCorte, 50, [[[UF, 2.95], -1]]);
        // los horcones del frente (sostienen la solera del techo) y la solera
        for (const v of [VR, 1.85, 2.95, VL]) { tubo(solido, P3(UF, v, 0.7), P3(UF, v, hR(UF) + 0.02), 0.06 * M, 10, cMadera); }
        tubo(solido, P3(UF, VR - 0.3, hR(UF) + 0.06), P3(UF, VL + 0.3, hR(UF) + 0.06), 0.055 * M, 8, cMadera);
        // el umbral de la puerta (piedra plana)
        caja(solido, UF - 0.2, UF + 0.25, 1.9, 2.9, 0.0, 0.08, cPiedra);

        // ================= el techo de una agua: lámina acanalada (tiznada por dentro) sobre la mitad de atrás; armazón al frente
        {
          const u0 = UB - 0.4, u1 = -1.1, vA = VR - 0.4, vB = VL + 0.4, ns = Math.round((vB - vA) / 0.11), nu = 6;
          for (let j = 0; j < ns; j++) {
            const va = vA + (vB - vA) * j / ns, vb = vA + (vB - vA) * (j + 1) / ns, hoja = Math.floor(j / 8);
            for (let i = 0; i < nu; i++) {
              const ua = u0 + (u1 - u0) * i / nu, ub = u0 + (u1 - u0) * (i + 1) / nu;
              const tz = clamp(1 - lisa(0.5, 2.4, Math.hypot((ua + ub) / 2 - COMAL[0], (va + vb) / 2 - COMAL[1])), 0, 1);
              const base = (hz(hoja, 21) < 0.25 ? cOxido : cLamina).clone().lerp(cLamTizne, 0.55 * tz);
              cara(lamina, [P3(ua, va, hR(ua) + 0.08 + (j % 2) * 0.025), P3(ua, vb, hR(ua) + 0.08 + ((j + 1) % 2) * 0.025), P3(ub, vb, hR(ub) + 0.08 + ((j + 1) % 2) * 0.025), P3(ub, va, hR(ub) + 0.08 + (j % 2) * 0.025)], base.multiplyScalar(j % 2 ? 0.88 : 1.03), null);
            }
          }
          // los traslapes (un borde más oscuro cada hoja) y el filo del corte
          for (let j = 0; j < ns; j += 8) { const v = vA + (vB - vA) * j / ns; tubo(lamina, P3(u0, v, hR(u0) + 0.11), P3(u1, v, hR(u1) + 0.11), 0.015 * M, 4, cLamina.clone().multiplyScalar(0.7)); }
          tubo(lamina, P3(u1, vA, hR(u1) + 0.1), P3(u1, vB, hR(u1) + 0.1), 0.02 * M, 4, cLamina.clone().multiplyScalar(0.75));
          // las vigas (de atrás al frente) y las costaneras (de lado a lado)
          for (const v of [VR, -1.0, 1.2, VL]) tubo(solido, P3(UB - 0.3, v, hR(UB - 0.3) + 0.0), P3(UF + 0.35, v, hR(UF + 0.35) + 0.0), 0.045 * M, 6, cMadera.clone().multiplyScalar(0.92 + 0.12 * hz(Math.round(v * 10), 22)));
          for (const u of [-1.9, -0.8, 0.9]) tubo(solido, P3(u, VR - 0.35, hR(u) + 0.05), P3(u, VL + 0.35, hR(u) + 0.05), 0.035 * M, 6, cMadera);
          // el foco colgado de la costanera (de noche, encendido)
          const F = P3(0.9, 0.2, hR(0.9) - 0.5);
          tubo(solido, P3(0.9, 0.2, hR(0.9) + 0.03), F, 0.008 * M, 4, tonos.linea);
          gema(noche ? focos : solido, ico1, [F[0], F[1] - 0.06 * M, F[2]], 0.05 * M, 0.07 * M, 0.05 * M, 0, noche ? cLuz.clone() : cMetal.clone().lerp(lin(COL.luz), 0.4), noche ? 0.9 : 0.2);
          if (noche) brillos.push({ P: [F[0], F[1] - 0.06 * M, F[2]], k: 1.2 });
        }

        // ================= el fogón de barro alzado: el comal, la olla, la boca con las brasas y los leños que entran
        {
          const fu0 = UB + 0.15, fu1 = -1.55, fv0 = -0.55, fv1 = 1.9, H = 0.72;
          caja(solido, fu0, fu1, fv0, fv1, 0.05, H, cBarroFog);
          caja(solido, fu0 - 0.03, fu1 + 0.04, fv0 - 0.04, fv1 + 0.04, H, H + 0.05, cBarroFog.clone().multiplyScalar(1.08));     // la tapa, un poco más ancha
          // el comal: un disco de barro con su borde, sobre la tapa; las brasas se ven por la orilla
          const Cm = P3(COMAL[0], COMAL[1], H_COMAL);
          disco(solido, Cm, R_COMAL * M, 24, cComal);
          tubo(solido, [Cm[0], Cm[1] - 0.025 * M, Cm[2]], [Cm[0], Cm[1] + 0.008 * M, Cm[2]], R_COMAL * M, 24, cComal.clone().multiplyScalar(0.8), (R_COMAL + 0.01) * M);
          disco(solido, P3(COMAL[0], COMAL[1], H + 0.052), (R_COMAL + 0.06) * M, 24, cTizne);
          // la olla de barro en la otra hornilla
          { const B = P3(-2.0, -0.08, H + 0.05); tubo(solido, B, [B[0], B[1] + 0.22 * M, B[2]], 0.15 * M, 14, cBarro, 0.2 * M); tubo(solido, [B[0], B[1] + 0.22 * M, B[2]], [B[0], B[1] + 0.3 * M, B[2]], 0.2 * M, 14, cBarro, 0.14 * M); disco(solido, [B[0], B[1] + 0.3 * M, B[2]], 0.14 * M, 14, cBarro.clone().multiplyScalar(0.45)); }
          // la boca del fogón (hacia +v) y lo que arde adentro
          cara(huecos, [P3(-2.2, fv1 + 0.005, 0.12), P3(-1.8, fv1 + 0.005, 0.12), P3(-1.8, fv1 + 0.005, 0.5), P3(-2.2, fv1 + 0.005, 0.5)], cHueco, dirL(0, 1));
          for (let i = 0; i < 8; i++) gema(fuego, oct, P3(-2.0 + (hz(i, 48) - 0.5) * 0.3, fv1 + 0.02 + 0.04 * hz(i, 49), 0.18 + 0.12 * hz(i, 50)), (0.04 + 0.03 * hz(i, 51)) * M, (0.06 + 0.08 * hz(i, 52)) * M, (0.03 + 0.02 * hz(i, 51)) * M, hz(i, 53) * 3, cBrasa.clone().multiplyScalar(0.8 + 0.4 * hz(i, 54)), 0.7);
          for (let i = 0; i < 6; i++) { const a = (i - 2.5) * 0.12; gema(fuego, oct, P3(COMAL[0] + (R_COMAL + 0.03) * Math.cos(a * 6 + 1.6), COMAL[1] + (R_COMAL + 0.03) * Math.sin(a * 6 + 1.6), H + 0.06), 0.025 * M, 0.02 * M, 0.025 * M, i, cBrasa.clone().multiplyScalar(0.7), 0.7); }
          for (let i = 0; i < 3; i++) { const o = (i - 1) * 0.12; tubo(solido, P3(-2.0 + o, fv1 - 0.3, 0.22 + 0.04 * (i % 2)), P3(-2.0 + o * 1.6, fv1 + 0.85 + 0.1 * hz(i, 47), 0.1), 0.045 * M, 7, cTronco.clone().multiplyScalar(0.8 + 0.3 * hz(i, 46))); }
          brillos.push({ P: P3(-2.0, fv1 + 0.25, 0.3), k: noche ? 2.0 : 0.6 });
          brillos.push({ P: P3(COMAL[0], COMAL[1], H + 0.1), k: noche ? 1.3 : 0.3 });
          humos.push({ P: P3(COMAL[0], COMAL[1], H_COMAL + 0.1), f: hz(1, 55), s: 0.55, sube: 3.2, k: 1 });
          humos.push({ P: P3(-2.0, fv1 + 0.1, 0.55), f: hz(2, 55), s: 0.4, sube: 2.4, k: 0.7 });
          // la leña apilada adentro, junto al muro de la izquierda
          for (let i = 0; i < 12; i++) { const a = (i % 4) * 0.15, b = Math.floor(i / 4) * 0.13; tubo(solido, P3(0.55 + 0.06 * hz(i, 56), VL - 0.22 - a, 0.1 + b), P3(1.75, VL - 0.22 - a + 0.05 * hz(i, 57), 0.1 + b), 0.06 * M, 7, cTronco.clone().multiplyScalar(0.8 + 0.3 * hz(i, 58))); }
        }

        // ================= la mesa con la masa: el guacal, la jícara con agua, la tabla
        {
          const mu0 = UB + 0.2, mu1 = -1.25, mv0 = -2.15, mv1 = -1.0, H = 0.76;
          caja(solido, mu0, mu1, mv0, mv1, H - 0.05, H, cTabla);
          for (const [u, v] of [[mu0 + 0.06, mv0 + 0.06], [mu1 - 0.06, mv0 + 0.06], [mu0 + 0.06, mv1 - 0.06], [mu1 - 0.06, mv1 - 0.06]]) caja(solido, u - 0.035, u + 0.035, v - 0.035, v + 0.035, 0.05, H - 0.05, cMadera);
          caja(solido, mu0 + 0.06, mu1 - 0.06, mv0 + 0.04, mv0 + 0.08, 0.25, 0.3, cMadera.clone().multiplyScalar(0.9));
          // el guacal (media calabaza) con la masa
          const G = P3(-2.0, -1.72, H);
          cuenco(solido, G, 0.21 * M, 0.15 * M, cCalabaza);
          tubo(solido, [G[0], G[1] + 0.15 * M, G[2]], [G[0], G[1] + 0.165 * M, G[2]], 0.21 * M, 16, cCalabaza.clone().multiplyScalar(1.1));
          gema(solido, ico1, [G[0], G[1] + 0.13 * M, G[2]], 0.17 * M, 0.07 * M, 0.17 * M, 0.3, cMasa.clone().multiplyScalar(0.95), 0.25);
          // unas bolitas de masa listas para palmear
          for (let i = 0; i < 4; i++) gema(solido, ico1, P3(-1.55 - 0.1 * i, -1.25 - 0.05 * (i % 2), H + 0.035), 0.04 * M, 0.035 * M, 0.04 * M, i, cMasa, 0.25);
          // la jícara con agua (para mojarse las manos)
          const J = P3(-2.3, -1.2, H);
          cuenco(solido, J, 0.1 * M, 0.07 * M, cCalabaza.clone().multiplyScalar(0.9), 12);
          disco(solido, [J[0], J[1] + 0.055 * M, J[2]], 0.085 * M, 12, tonos.agua ? tonos.agua.clone() : lin(COL.mar));
        }

        // ================= el canasto con su servilleta sobre un banco: ahí se juntan las tortillas
        {
          const [cu, cv] = CANASTO;
          caja(solido, cu - 0.2, cu + 0.2, cv - 0.2, cv + 0.2, H_CAN - 0.05, H_CAN - 0.01, cTabla.clone().multiplyScalar(1.05));
          for (const [a, b] of [[-0.16, -0.16], [0.16, -0.16], [-0.16, 0.16], [0.16, 0.16]]) caja(solido, cu + a - 0.025, cu + a + 0.025, cv + b - 0.025, cv + b + 0.025, 0.05, H_CAN - 0.05, cMadera);
          // la canastilla tejida: bandas que se alternan, su borde y su fondo
          const B = P3(cu, cv, H_CAN);
          for (let k = 0; k < 5; k++) {
            const h0 = k * 0.026, h1 = (k + 1) * 0.026;
            tubo(solido, [B[0], B[1] + h0 * M, B[2]], [B[0], B[1] + h1 * M, B[2]], (0.17 + 0.012 * k) * M, 20, cCanasto.clone().multiplyScalar(k % 2 ? 0.8 : 1.0), (0.17 + 0.012 * (k + 1)) * M);
          }
          tubo(solido, [B[0], B[1] + 0.13 * M, B[2]], [B[0], B[1] + 0.145 * M, B[2]], 0.232 * M, 20, cCanasto.clone().multiplyScalar(0.7));
          disco(solido, [B[0], B[1] + 0.006 * M, B[2]], 0.17 * M, 20, cCanasto.clone().multiplyScalar(0.75));
          // la servilleta: el fondo dentro y cuatro puntas que cuelgan por fuera del borde
          disco(solido, [B[0], B[1] + 0.012 * M, B[2]], 0.165 * M, 20, cServ);
          for (let k = 0; k < 4; k++) {
            const a = TAU * k / 4 + 0.4, ca = Math.cos(a), sa = Math.sin(a), na = [-sa, ca];
            const q = (rr, w, h) => P3(cu + rr * ca + w * na[0], cv + rr * sa + w * na[1], H_CAN + h);
            cara(solido, [q(0.12, -0.11, 0.03), q(0.12, 0.11, 0.03), q(0.235, 0.13, 0.15), q(0.235, -0.13, 0.15)], cServ.clone().multiplyScalar(0.95), dirL(ca, sa));
            cara(solido, [q(0.235, -0.13, 0.15), q(0.235, 0.13, 0.15), q(0.27, 0.0, 0.03), q(0.27, 0.0, 0.03)], cServ.clone().multiplyScalar(0.85), dirL(ca, sa));
          }
        }

        // ================= el tablero con ollas y jarros en el muro de la derecha, la tinaja, un banco
        {
          caja(solido, -1.0, 0.7, VR + T2, VR + T2 + 0.32, 1.33, 1.38, cTabla.clone().multiplyScalar(0.9));
          for (const u of [-0.9, 0.6]) caja(solido, u - 0.02, u + 0.02, VR + T2, VR + T2 + 0.28, 1.12, 1.33, cMadera);
          for (const [u, rr, hh, met] of [[-0.75, 0.1, 0.2, 0], [-0.4, 0.13, 0.22, 0], [-0.05, 0.09, 0.16, 1], [0.25, 0.11, 0.24, 0], [0.52, 0.08, 0.15, 1]]) {
            const B = P3(u, VR + T2 + 0.16, 1.38);
            tubo(solido, B, [B[0], B[1] + hh * M, B[2]], rr * M, 12, (met ? cMetal : cBarro).clone().multiplyScalar(0.9 + 0.2 * hz(Math.round(u * 9), 59)), rr * 1.1 * M);
          }
          const B = P3(0.6, VR + 0.55, 0.05);
          tubo(solido, B, [B[0], B[1] + 0.3 * M, B[2]], 0.17 * M, 14, cBarro.clone().multiplyScalar(1.1), 0.24 * M);
          tubo(solido, [B[0], B[1] + 0.3 * M, B[2]], [B[0], B[1] + 0.55 * M, B[2]], 0.24 * M, 14, cBarro.clone().multiplyScalar(1.1), 0.1 * M);
          tubo(solido, [B[0], B[1] + 0.55 * M, B[2]], [B[0], B[1] + 0.62 * M, B[2]], 0.1 * M, 14, cBarro, 0.12 * M);
          caja(solido, 1.0, 1.5, -1.7, -1.35, 0.38, 0.43, cTabla);
          for (const u of [1.05, 1.45]) caja(solido, u - 0.02, u + 0.02, -1.68, -1.37, 0.05, 0.38, cMadera);
        }

        // ================= afuera: leña contra el muro, el tronco de rajar, la milpa, los árboles, la aldea, los cerros
        for (let i = 0; i < 15; i++) { const a = (i % 5) * 0.17, b = Math.floor(i / 5) * 0.16; tubo(solido, E(-2.3 + 0.06 * hz(i, 61), VL + T2 + 0.12 + a, 0.1 + b), E(-0.7, VL + T2 + 0.12 + a + 0.05 * hz(i, 62), 0.1 + b), 0.07 * M, 7, cTronco.clone().multiplyScalar(0.8 + 0.3 * hz(i, 63))); }
        { const B = E(1.8, 5.6, 0.0); tubo(solido, B, [B[0], B[1] + 0.45 * M, B[2]], 0.22 * M, 12, cTronco.clone().multiplyScalar(0.9)); disco(solido, [B[0], B[1] + 0.45 * M, B[2]], 0.22 * M, 12, cTronco.clone().lerp(tonos.arena, 0.4)); }

        const mata = (acc, u, v, k) => {
          const B = E(u, v, 0.03), Hm = 1.8 + 0.6 * hz(k, 6), phi = hz(k, 7) * TAU;
          const top = [B[0], B[1] + Hm * M, B[2]];
          const cc = cMaiz.clone().multiplyScalar(0.82 + 0.28 * hz(k, 10));
          tubo(acc, B, top, 0.035 * M, 3, cMaiz.clone().lerp(tonos.campo2, 0.3), 0.018 * M);
          for (let h = 0; h < 4; h++) {
            const f = (h + 0.5) / 4, hb = 0.35 + f * (Hm - 0.6), a = phi + (h % 2 ? Math.PI : 0) + (hz(k * 7 + h, 11) - 0.5) * 0.8;
            const L = (0.95 - 0.4 * Math.abs(f - 0.4)) * (0.9 + 0.2 * hz(k * 7 + h, 12));
            const [dx, dy] = D2(Math.cos(a), Math.sin(a)), d = [dx, 0, -dy], nrm = [dy, 0, dx], w = 0.065 * M;
            const at = (s, up) => [B[0] + d[0] * s * M, B[1] + (hb + up) * M, B[2] + d[2] * s * M];
            const P0 = at(0.02, 0), P1 = at(L * 0.42, L * 0.26), P2 = at(L * 0.9, L * 0.02);
            cara(acc, [[P0[0] - nrm[0] * w * 0.5, P0[1], P0[2] - nrm[2] * w * 0.5], [P0[0] + nrm[0] * w * 0.5, P0[1], P0[2] + nrm[2] * w * 0.5], [P1[0] + nrm[0] * w, P1[1], P1[2] + nrm[2] * w], [P1[0] - nrm[0] * w, P1[1], P1[2] - nrm[2] * w]], cc.clone().multiplyScalar(0.92 + 0.12 * f), null);
            cara(acc, [[P1[0] - nrm[0] * w, P1[1], P1[2] - nrm[2] * w], [P1[0] + nrm[0] * w, P1[1], P1[2] + nrm[2] * w], P2, P2], cc.clone().multiplyScalar(0.85), null);
          }
        };
        {
          let k = 5000;
          for (const q of PARCELAS) for (let a = q.u0 + 0.6; a <= q.u1 - 0.3; a += 1.25) for (let b = q.v0 + 0.6; b <= q.v1 - 0.3; b += 1.6) {
            k++; mata(milpa, a + (hz(k, 1) - 0.5) * 0.3, b + (hz(k, 2) - 0.5) * 0.2, k);
          }
        }
        const arbol = (B, Ht, k) => {
          const top = [B[0], B[1] + Ht * M, B[2]];
          tubo(solido, B, top, 0.18 * M, 8, cTronco, 0.1 * M);
          for (let b = 0; b < 5; b++) {
            const a = hz(k * 5 + b, 64) * TAU, hb = Ht * (0.6 + 0.08 * b), rr = 1.1 + 0.8 * hz(k * 5 + b, 65);
            const Q = [B[0] + Math.cos(a) * rr * M, B[1] + (hb + 0.5) * M, B[2] + Math.sin(a) * rr * M];
            gema(monte, ico1, Q, (1.4 + 0.5 * hz(k, 66)) * M, (1.0 + 0.3 * hz(k, 67)) * M, (1.3 + 0.5 * hz(k, 68)) * M, hz(k * 5 + b, 69) * 3, cMonte.clone().multiplyScalar(0.85 + 0.3 * hz(k * 5 + b, 70)), 0.2);
          }
          gema(monte, ico1, [top[0], top[1] + 0.4 * M, top[2]], 1.6 * M, 1.2 * M, 1.6 * M, hz(k, 71), cMonte.clone().multiplyScalar(1.05), 0.2);
        };
        const ARB = [[-9, -7], [-8, 8], [9, -9], [-30, -2], [-32, 30], [-45, -14], [-46, 10], [-20, 40], [-22, -40], [26, 4], [24, -40], [30, 36], [-64, 14], [-62, -18], [44, -24], [46, 22]];
        ARB.forEach(([u, v], i) => arbol(E(u + (hz(i, 72) - 0.5) * 3, v + (hz(i, 73) - 0.5) * 3, -0.1), 5 + 2.5 * hz(i, 74), i));

        // ---- la aldea: casas genéricas de adobe y lámina con su puerta, su ventana y el humo que sale del techo
        const casasA = [];
        if (aldea) CASAS.forEach(([u0, v0, a0], i) => {
          const a = a0 + (hz(i, 75) - 0.5) * 0.5, fx = Math.cos(a), fy = Math.sin(a);
          const Lc = (du, dv) => [u0 + du * fx - dv * fy, v0 + du * fy + dv * fx];
          const Q = (du, dv, h) => { const [u, v] = Lc(du, dv); return E(u, v, h); };
          const cu = 2.3 + 0.5 * hz(i, 81), cv = 3.0 + 0.8 * hz(i, 82), hw = 2.3, ri = 3.2;
          const muros = [[[cu, -cv], [cu, cv], [1, 0]], [[-cu, cv], [-cu, -cv], [-1, 0]], [[-cu, -cv], [cu, -cv], [0, -1]], [[cu, cv], [-cu, cv], [0, 1]]];
          const cM = cAdobe.clone().multiplyScalar(0.85 + 0.25 * hz(i, 83));
          for (const [A, B, n] of muros) {
            const L = Math.hypot(B[0] - A[0], B[1] - A[1]), ns = Math.round(L / 0.6), ref = dirL(n[0] * fx - n[1] * fy, n[0] * fy + n[1] * fx);
            for (let j = 0; j < ns; j++) {
              const f0 = j / ns, f1 = (j + 1) / ns, pa = [A[0] + (B[0] - A[0]) * f0, A[1] + (B[1] - A[1]) * f0], pb = [A[0] + (B[0] - A[0]) * f1, A[1] + (B[1] - A[1]) * f1];
              const ha = n[1] !== 0 ? hw + (ri - hw) * (1 - Math.abs(pa[0]) / cu) : hw, hb = n[1] !== 0 ? hw + (ri - hw) * (1 - Math.abs(pb[0]) / cu) : hw;
              cara(solido, [Q(pa[0], pa[1], 0), Q(pb[0], pb[1], 0), Q(pb[0], pb[1], hb), Q(pa[0], pa[1], ha)], cM.clone().multiplyScalar(0.9 + 0.14 * hz(i * 50 + j, 76)), ref);
            }
            // el zócalo, más oscuro
            cara(solido, [Q(A[0] + n[0] * 0.03, A[1] + n[1] * 0.03, 0), Q(B[0] + n[0] * 0.03, B[1] + n[1] * 0.03, 0), Q(B[0] + n[0] * 0.03, B[1] + n[1] * 0.03, 0.35), Q(A[0] + n[0] * 0.03, A[1] + n[1] * 0.03, 0.35)], cM.clone().lerp(tonos.linea, 0.3), ref);
          }
          for (const sg of [-1, 1]) {
            const uE = sg * (cu + 0.45), hE = hw - 0.45 * (ri - hw) / cu, ns = Math.round(2 * (cv + 0.35) / 0.12);
            for (let j = 0; j < ns; j++) {
              const va = -cv - 0.35 + 2 * (cv + 0.35) * j / ns, vb = -cv - 0.35 + 2 * (cv + 0.35) * (j + 1) / ns;
              cara(lamina, [Q(uE, va, hE), Q(uE, vb, hE), Q(0, vb, ri + 0.04), Q(0, va, ri + 0.04)], (hz(i * 7 + Math.floor(j / 7), 77) < 0.25 ? cOxido : cLamina).clone().multiplyScalar(j % 2 ? 0.9 : 1.02), null);
            }
          }
          const dn = dirL(fx, fy), luzV = noche && hz(i, 78) < 0.8;
          cara(luzV ? focos : huecos, [Q(cu + 0.02, -0.45, 0.02), Q(cu + 0.02, 0.45, 0.02), Q(cu + 0.02, 0.45, 1.95), Q(cu + 0.02, -0.45, 1.95)], luzV ? cLuz.clone().multiplyScalar(0.55) : cHueco, dn);
          cara(luzV ? focos : huecos, [Q(cu + 0.02, 1.3, 1.0), Q(cu + 0.02, 2.1, 1.0), Q(cu + 0.02, 2.1, 1.55), Q(cu + 0.02, 1.3, 1.55)], luzV ? cLuz.clone().multiplyScalar(0.42) : cHueco, dn);
          if (luzV) brillos.push({ P: Q(cu + 0.8, 0, 1.1), k: 0.7 });
          // el humo del fogón sale por el techo (casi todas tortean a esa hora: no se afirma cuántas)
          if (hz(i, 80) < 0.85) humos.push({ P: Q(-0.6, (hz(i, 84) - 0.5) * cv, ri + 0.15), f: hz(i, 85), s: 1.5, sube: 9, k: 0.9 });
          casasA.push({ Lc, fx, fy, cu, cv });
        });

        // ---- los cerros verdes alrededor (un anillo de lomas con monte en las faldas)
        function cerroH(a, rr) {
          const x = (rr - R0) / 160; if (x <= 0 || x >= 1) return 0;
          let hm = 0; for (let o = 1; o <= 3; o++) { const ph = hz(o, 90) * TAU; hm += (Math.sin(a * (o * 2 + 1) + ph) * 0.5 + 0.5) / o; }
          const pico = 18 + 34 * hm / 1.83;
          return pico * Math.pow(Math.sin(Math.PI * Math.min(1, x * 1.35)), 1.3) * (x < 0.74 ? 1 : 1 - lisa(0.74, 1, x));
        }
        {
          const NA = 120, NRr = 18, q0 = cerros.pos.length / 3;
          for (let i = 0; i <= NA; i++) for (let j = 0; j <= NRr; j++) {
            const a = TAU * i / NA, rr = R0 + 160 * j / NRr, u = Math.cos(a) * rr, v = Math.sin(a) * rr;
            const h = cerroH(a, rr), dh = cerroH(a, rr + 4) - cerroH(a, rr - 4);
            const n1 = ruido(u, v, 25, 91), n2 = ruido(u, v, 8, 92);
            c.copy(cCerro).lerp(cCerroAlto, clamp(h / 40, 0, 1)).lerp(cMonte, 0.45 * lisa(0.45, 0.85, n1)).multiplyScalar(0.88 + 0.18 * n2);
            if (j === 0) c.lerp(cPasto, 0.6);
            const l = sombra(-Math.cos(a) * dh / 8, 1, Math.sin(a) * dh / 8);
            const P = ES0(u, v, 0.02 + h); cerros.pos.push(...P); cerros.col.push(c.r * l, c.g * l, c.b * l);
          }
          for (let i = 0; i < NA; i++) for (let j = 0; j < NRr; j++) {
            const a = q0 + i * (NRr + 1) + j, b = a + 1, d = a + NRr + 1, e = d + 1;
            cerros.idx.push(a, b, d, b, e, d);
          }
          for (let i = 0; i < 240; i++) {
            const a = hz(i, 93) * TAU, rr = R0 + 6 + 120 * Math.sqrt(hz(i, 94)), h = cerroH(a, rr);
            const B = ES0(Math.cos(a) * rr, Math.sin(a) * rr, h), s = 1.6 + 2.2 * hz(i, 95);
            gema(monte, ico, [B[0], B[1] + 0.6 * s * M, B[2]], 1.2 * s * M, 0.9 * s * M, 1.1 * s * M, hz(i, 96) * 3, cMonte.clone().multiplyScalar(0.75 + 0.35 * hz(i, 97)), 0.2);
          }
        }

        // ================= las mallas fijas
        poner(suelo, { desfase: 2 }, 2);
        poner(cerros, { desfase: 1, lejos: 0.4 }, 2);
        poner(solido, {}, 3); poner(lamina, {}, 3); poner(monte, {}, 3); poner(milpa, {}, 3);
        poner(huecos, { desfase: 2 }, 4);
        const matFoc = poner(focos, { desfase: 3 }, 4); if (matFoc) matFoc.uniforms.uBrillo.value = 1.7;
        const matFuego = malla.material({}); malla.poner(fuego, matFuego, 4);

        // ================= las tortillas que se mueven: una malla por tortilla (cara cruda arriba, la tostada abajo; un domo
        // que se infla con scale.y). Cada sector va completo (tapa, fondo y canto) para partir la última del canasto
        const SEG = 18;
        const tortilla = (cruda, tostada) => {
          const acc = malla.nueva(), R = R_TORT * M, h = TH * M / 2, dome = 0.006 * M;
          for (let i = 0; i < SEG; i++) {
            const a0 = TAU * i / SEG, a1 = TAU * (i + 1) / SEG, ca = (a, rr, y) => [Math.cos(a) * rr, y, Math.sin(a) * rr];
            const ct = cruda.clone().multiplyScalar(0.95 + 0.08 * hz(i, 120));
            const cb = (hz(i, 121) < 0.35 ? cMancha : tostada).clone().multiplyScalar(0.95 + 0.08 * hz(i, 122));
            const q = acc.pos.length / 3;
            const top = [[0, h + dome, 0], ca(a0, R * 0.55, h + dome * 0.7), ca(a1, R * 0.55, h + dome * 0.7), ca(a0, R, h), ca(a1, R, h)];
            const lt = sombra(0, 1, 0), lb = sombra(0, 1, 0) * 0.92;
            const push = (P, col, l) => { acc.pos.push(P[0], P[1], P[2]); acc.col.push(col.r * l, col.g * l, col.b * l); };
            // tapa: centro y anillo
            push(top[0], ct, lt); push(top[1], ct, lt); push(top[2], ct, lt); push(top[3], ct, lt * 0.97); push(top[4], ct, lt * 0.97);
            acc.idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 4, q + 1, q + 4, q + 3);
            // fondo (la cara tostada)
            const b0 = acc.pos.length / 3;
            push([0, -h, 0], cb, lb); push(ca(a0, R, -h), cb, lb); push(ca(a1, R, -h), cb, lb);
            acc.idx.push(b0, b0 + 1, b0 + 2);
            // el canto
            const k0 = acc.pos.length / 3, cc = cruda.clone().lerp(tostada, 0.5);
            push(ca(a0, R, -h), cc, lt * 0.85); push(ca(a1, R, -h), cc, lt * 0.85); push(ca(a1, R, h), cc, lt * 0.85); push(ca(a0, R, h), cc, lt * 0.85);
            acc.idx.push(k0, k0 + 1, k0 + 2, k0, k0 + 2, k0 + 3);
          }
          return malla.geometria(acc);
        };
        const POR_SEG = 18;    // índices por sector (9 tapa + 3 fondo + 6 canto)
        const matTort = malla.material({});
        const geoComal = tortilla(cTort, cTostado), geoPila = tortilla(cTostado.clone().lerp(cTort, 0.5), cTostado);
        const nueva = (geo, orden) => { const m = new THREE.Mesh(geo, matTort); m.frustumCulled = false; m.renderOrder = orden; m.visible = false; scene.add(m); return m; };
        const mComal = [0, 1, 2].map(() => nueva(geoComal, 5));
        const mMano = nueva(tortilla(cTort, cTort.clone().multiplyScalar(0.96)), 5);
        const mPila = [];
        for (let i = 0; i <= NMAX; i++) {
          const g = i === NMAX ? geoPila : tortilla(cTostado.clone().lerp(cTort, 0.35 + 0.3 * hz(i, 123)), cTostado);
          const m = nueva(g, 5);
          const [x, y] = W2(CANASTO[0] + (hz(i, 124) - 0.5) * 0.025, CANASTO[1] + (hz(i, 125) - 0.5) * 0.025);
          m.position.set(x, Y0 + (H_TOPE + i * TH) * M, -y); m.rotation.y = hz(i, 126) * TAU;
          mPila.push(m);
        }

        // ================= el brillo del fuego y de las luces (tiembla) y el humo (del comal, de la boca y de los techos)
        const uPx = { value: 1 }, uT = { value: 0 };
        if (brillos.length) {
          const g = new THREE.BufferGeometry(), pos = new Float32Array(brillos.length * 3), fa = new Float32Array(brillos.length * 2);
          brillos.forEach((b, i) => { pos.set(b.P, i * 3); fa[i * 2] = hz(i, 140); fa[i * 2 + 1] = b.k; });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 2));
          const mB = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uTam: { value: 2.6 * M }, cA: { value: cLuz.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx, uTam, uT; attribute vec2 aF; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uTam * uPx / max(1e-3, -mv.z), 1.5, 40.0); vA = aF.y * (0.8 + 0.12 * sin(uT * 7.3 + aF.x * 40.0) + 0.08 * sin(uT * 2.9 + aF.x * 17.0)); }",
            fragmentShader: sRGB + "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.5 * vA * exp(-r * r * 4.5); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          const m = new THREE.Points(g, mB); m.frustumCulled = false; m.renderOrder = 9; scene.add(m);
        }
        if (humos.length) {
          const NPh = 10, n = humos.length * NPh, g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), fa = new Float32Array(n * 4);
          humos.forEach((h, i) => { for (let j = 0; j < NPh; j++) { const q = i * NPh + j; pos.set(h.P, q * 3); fa.set([h.f, j / NPh, h.s, h.sube * h.k], q * 4); } });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 4));
          const vi = D2(0.8, 0.35);     // el humo se va hacia el frente abierto y un poco a la izquierda
          const mH = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uM: { value: M }, uV: { value: new THREE.Vector2(vi[0], -vi[1]) }, cA: { value: cHumo.clone() }, uK: { value: noche ? 0.14 : 0.36 } },
            transparent: true, depthWrite: false,
            vertexShader: "uniform float uPx, uT, uM; uniform vec2 uV; attribute vec4 aF; varying float vA; void main(){ float a = fract(uT / 7.0 + aF.x + aF.y); float s = aF.z; vec3 p = position + vec3(uV.x * a * a * 2.5 * s, a * aF.w, uV.y * a * a * 2.5 * s) * uM + vec3(sin(uT * 0.7 + aF.y * 9.0), 0.0, cos(uT * 0.6 + aF.y * 7.0)) * 0.12 * a * s * uM; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp((0.3 + 1.9 * a) * s * uM * uPx / max(1e-3, -mv.z), 1.0, 90.0); vA = (1.0 - a) * smoothstep(0.0, 0.12, a); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * vA * exp(-r * r * 2.6); if (a < 0.004) discard; gl_FragColor = vec4(srgb(cA), a); }" });
          const m = new THREE.Points(g, mH); m.frustumCulled = false; m.renderOrder = 8; scene.add(m);
        }

        // ================= la gente: 1 tortea en la mesa, 2 voltea en el comal y junta en el canasto, 3 aviva el fuego
        const nP = clamp(p.personas | 0, 1, 3);
        const roles = [{ u: -1.78, v: -0.5, mira: [0, -1], pose: { nombre: "clasificar", mesa: 0.76, periodo: 0.6, fase: 0 } }];
        if (nP >= 2) roles.push({ u: -1.22, v: 1.5, mira: [-0.78, -0.62], pose: "atender" });
        if (nP >= 3) roles.push({ u: -2.0, v: 2.75, mira: [0, -1], pose: "cuclillas" });
        // C3D22: con `personajes: true` la gente es de la biblioteca design/personajes/ (la que tortea, tortillera; las
        // otras dos, campesina; los vecinos, campesino); sin él, `mujer` y `persona` sin rostro, como antes
        const PJ = p.personajes === true && !!MAQ.GENTE;   // opt-in: el video de las tortillas (2026-12-07) no cambia
        const opCasa = { tamano: K, orden: 6, semilla: (p.semilla * 11 + np * 5) % 997, pose: (i) => roles[i].pose };
        const flCasa = PJ ? MAQ.GENTE.flota(ctx, (j) => (j === 0 ? "tortillera" : "campesina"), roles.length, opCasa)
          : ctx.flota("mujer", roles.length, opCasa);
        const vecG = [];
        if (aldea) casasA.forEach((cv, i) => { if (i === 0 || i === 3) vecG.push({ hacha: i === 0, Lc: cv.Lc, fx: cv.fx, fy: cv.fy, cv: cv.cv, cu: cv.cu }); });
        const opVec = { tamano: K, orden: 6, semilla: (p.semilla * 13 + np * 7) % 991,
          pose: (i) => (vecG[i].hacha ? { nombre: "hachar", periodo: 2.4 + 0.4 * hz(i, 81) } : "de_pie") };
        const flVec = !vecG.length ? null : PJ ? MAQ.GENTE.flota(ctx, (j) => (vecG[j].hacha ? "campesino" : "campesina"), vecG.length, opVec)
          : ctx.flota("persona", vecG.length, opVec);

        // los eventos `fase` que mueven esta pieza: antes de que empiecen, su `de` (la fase manda, nada salta)
        const pend = (nombre) => ((ctx.M && ctx.M.eventos) || []).filter((e) => e.tipo === "fase" && e.pieza === p.id && e.nombre === nombre).sort((a, b) => a.t - b.t)[0] || null;
        return { id: p.id, p, M, mats, matFuego, matTort, uPx, uT, W2, D2, Y0, roles, flCasa, vecG, flVec, hz, mComal, mMano, mPila, evCan: pend("canasto"), evInf: pend("inflar") };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo && !(m.uniforms.uBrillo.value > 1.5)) m.uniforms.uBrillo.value = 1 + 0.1 * kb;
        s.matTort.uniforms.uBrillo.value = 1 + 0.45 * kb;
        s.matFuego.uniforms.uBrillo.value = 1.6 + 0.35 * Math.sin(t * 9.1) + 0.2 * Math.sin(t * 23.7 + 1.3) + 0.15 * Math.sin(t * 5.3 + 0.7);
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        // ---- la fase manda: lo escrito en este cuadro; si su evento aún no empieza, su `de`; si no hay evento, el parámetro
        const lee = (nombre, ev, par) => {
          if (ctx.faseEscrita && ctx.faseEscrita(s.id, nombre)) return clamp(ctx.fase(s.id, nombre), 0, 1);
          if (ev && t < ev.t) return clamp(+ev.de || 0, 0, 1);
          return par;
        };
        const nCan = clamp(s.p.canasto_n * lee("canasto", s.evCan, 1), 0, NMAX);
        const inf = lee("inflar", s.evInf, clamp(+s.p.inflar || 0, 0, 1));
        // ---- el canasto: nCan tortillas; la fracción, una tortilla partida (sus sectores)
        const nE = Math.floor(nCan + 1e-6), fr0 = nCan - nE;
        s.mPila.forEach((m, i) => {
          if (i < nE) { m.visible = true; m.geometry.setDrawRange(0, Infinity); }
          else if (i === nE && fr0 > 0.02) { m.visible = true; m.geometry.setDrawRange(0, Math.max(1, Math.round(fr0 * 18)) * 18); }
          else m.visible = false;
        });
        const tope = H_TOPE + nE * TH + (fr0 > 0.02 ? TH : 0);
        // ---- el ciclo de cada tortilla del comal (seek puro): vuela de las manos, se cuece, se voltea, se infla, va al canasto
        const P3 = (u, v, h) => { const [x, y] = s.W2(u, v); return [x, s.Y0 + h * s.M, -y]; };
        let enVuelo = false;
        s.mComal.forEach((m, j) => {
          const ph = fr(t / CICLO + j / 3 + 0.17), sl = SLOTS[j];
          let u, v, h, flip = 0, puff = 0, giro = j * 1.7;
          if (ph < 0.1) {               // de las manos al comal
            const a = ph / 0.1, w = a * a * (3 - 2 * a);
            u = MANOS[0] + (sl[0] - MANOS[0]) * w; v = MANOS[1] + (sl[1] - MANOS[1]) * w;
            h = H_MANOS + (H_COMAL + 0.01 - H_MANOS) * w + 0.35 * Math.sin(Math.PI * a); giro += 3 * a; enVuelo = true;
          } else if (ph < 0.88) {       // en el comal: se voltea a la mitad y después se infla
            u = sl[0]; v = sl[1]; h = H_COMAL + 0.01;
            const f = clamp((ph - 0.42) / 0.06, 0, 1); flip = Math.PI * f * f * (3 - 2 * f);
            h += 0.08 * Math.sin(Math.PI * f);
            puff = inf * Math.sin(Math.PI * clamp((ph - 0.56) / 0.3, 0, 1));
          } else {                      // del comal al canasto
            const a = (ph - 0.88) / 0.12, w = a * a * (3 - 2 * a);
            u = sl[0] + (CANASTO[0] - sl[0]) * w; v = sl[1] + (CANASTO[1] - sl[1]) * w;
            h = H_COMAL + 0.01 + (tope + 0.006 - H_COMAL - 0.01) * w + 0.3 * Math.sin(Math.PI * a); flip = Math.PI;
          }
          const P = P3(u, v, h);
          m.visible = true; m.position.set(P[0], P[1], P[2]);
          m.rotation.set(flip, giro, 0, "YXZ");
          m.scale.set(1, 1 + 5 * puff, 1);
        });
        // ---- la que se palmea en las manos de la primera mujer (gira y sube un poco a cada palmada)
        {
          const pal = fr(t / 0.6), P = P3(MANOS[0], MANOS[1] + 0.03 * Math.sin(TAU * pal), H_MANOS + 0.04 + 0.03 * Math.abs(Math.sin(TAU * pal)));
          s.mMano.visible = !enVuelo; s.mMano.position.set(P[0], P[1], P[2]);
          s.mMano.rotation.set(0.25 * Math.sin(TAU * pal), t * 2.1, 0.2 * Math.cos(TAU * pal), "YXZ");
          const k = 0.75 + 0.25 * fr(t / CICLO * 3 + 0.17 + 0.9);   // crece mientras se palmea (de bolita a tortilla)
          s.mMano.scale.set(k, 1.4 - 0.4 * k, k);
        }
        // ---- la gente
        s.roles.forEach((q, i) => {
          const [x, y] = s.W2(q.u, q.v), [dx, dy] = s.D2(q.mira[0], q.mira[1]);
          s.flCasa.poner(i, x, y, dx, dy, 1, 0, 0);
        });
        s.flCasa.listo();
        if (s.flVec) {
          s.vecG.forEach((g, i) => {
            const [u, v] = g.hacha ? g.Lc(-0.3, -g.cv - 1.8) : g.Lc(g.cu + 1.2, -1.0), [du, dv] = g.hacha ? [-g.fy, g.fx] : [g.fx, g.fy];
            const [x, y] = s.W2(u, v), [dx, dy] = s.D2(du, dv);
            s.flVec.poner(i, x, y, dx, dy, 1, 0, 0);
          });
          s.flVec.listo();
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
