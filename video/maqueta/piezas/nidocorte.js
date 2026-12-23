// Pieza «nidocorte» (ficha: nidocorte.json; reglas: scripts/maqueta_tipos/nidocorte.py): un bloque de ARENA DE PLAYA
// cortado de frente (esquema, METROS reales × `tamano`) con el nido de una tortuga marina enterrado al centro del corte.
// - ARRIBA: la superficie de arena oscura con el RASTRO de la hembra (franja de 0.75 m, huellas de aleta alternadas y poco
//   hondas, sin surco de cola) que llega del lado del mar (l+) hasta la arena removida sobre el nido y vuelve; al fondo,
//   matas bajas de vegetación de playa (genéricas, escasas).
// - EN EL CORTE: un HOYO SIMPLE (no botella): el cuello relleno de arena suelta y la CÁMARA al fondo (`profundidad_cm`,
//   `ancho_cm`) abierta en media cáscara, con los HUEVOS blancos apilados (cantidad ilustrativa: `huevos`). Una REGLA sin
//   números a un lado: rayas cada 10 cm, la de 30 cm en el acento y un corchete a la altura de la cámara.
// - LAS FASES (la fase manda: si un evento la escribe en el cuadro, vale lo escrito):
//   «abrir»   (o `abierto`): una tapa de arena que cubre el corte baja y se hunde en el suelo: aparece el nido;
//   «calentar» (o `calor`, `calentar_desde`/`calentar_s`): un TINTE baja desde la superficie, de frío (azul) a caliente
//             (rojo), hasta envolver la cámara. Ilustrativo: sin grados, sin perfil por capa;
//   «sombra»  (o `sombra`, `sombra_desde`/`sombra_s`): cuatro postes suben y un techo de malla oscura se extiende sobre el
//             bloque; el tinte se enfría y retrocede hacia arriba.
// - CON VIDA: granos de arena que el viento arrastra sobre la superficie y que se escurren por el borde del corte; el
//   tinte respira apenas (todo función de t). Sin luces propias: la playa de noche queda a oscuras.
// Publica MAQ.NIDOCORTE.piezas[id] (marco local, constantes y estado(t)) y, en su .py, los lugares superficie, a-30cm,
// camara, regla, rastro y los del entorno (mar, duna, fondo-izq, fondo-der). Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin); sin texto ni números en el 3D.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const LU = 1.8, VB = 2.4, H = 1.0;                   // medio ancho del corte, fondo del bloque, alto del corte (m)
  const TECHO = 1.2, ANCHO_RASTRO = 0.75;             // la malla de sombra y el rastro
  const SECA = -0.16;                                  // `capas`: hasta dónde llega la arena seca (m bajo la superficie)
  // `sensor` y `umbrales` (la misma cuenta en nidocorte.py): la sonda junto a la cámara (l = ru + SL), su cable sube por el
  // corte y va por la superficie hasta el MEDIDOR, una columna en (GL, GF) cuyo líquido sube con el calor (de ZB a ZT sobre
  // la superficie); las muescas 29 y 35 quedan a la altura del calor `umbral_29`/`umbral_35` y su punta, MUESCA m a la
  // izquierda (hacia el nido): ahí ancla la capa sus cifras. El sol (`sol`) va arriba a la izquierda, detrás del corte.
  const SL = 0.075, GL = 1.3, GF = -0.22, ZB = 0.12, ZT = 0.86, MUESCA = 0.17;
  const SOL = [-1.15, -1.5, 1.15], RSOL = 0.2;            // más bajo: no se sale por arriba ni queda bajo la caja de una marca (2026-12-11)
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const SRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
  // la geometría del nido (metros; z = 0 en la superficie, negativo hacia abajo). La misma cuenta vive en nidocorte.py
  const nido = (pcm, acm) => {
    const P = Math.min(0.6, Math.max(0.3, pcm / 100)), A = Math.min(0.45, Math.max(0.25, acm / 100));
    const hc = Math.min(0.26, 0.5 * P);                 // alto de la cámara
    return { P, A, hc, zc: -P + hc / 2, ru: A / 2, rz: hc / 2 + 0.02, rv: A / 2 * 0.9, cuello: A * 0.84, regla: -(A / 2 + 0.24) };
  };
  // el rastro: dos franjas (sube del mar y vuelve), polilíneas en (l, f)
  const RASTROS = [
    [[LU + 0.1, -1.95], [1.0, -1.85], [0.25, -1.6], [-0.3, -1.2], [-0.25, -0.75], [-0.05, -0.5]],
    [[0.12, -0.42], [0.55, -0.55], [1.15, -0.6], [LU + 0.1, -0.62]],
  ];
  MAQ.NIDOCORTE = { LU, VB, H, TECHO, SECA, SL, GL, GF, ZB, ZT, MUESCA, SOL, nido, RASTROS, piezas: {} };

  MAQ.PIEZAS.nidocorte = {
    orden: 8,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      MAQ.NIDOCORTE.piezas = {};
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      // ---- los tonos (todos del estilo): arena volcánica oscura
      const cArena = tonos.arena.clone().lerp(tonos.asfalto, 0.7).lerp(tonos.linea, oscuro ? 0 : 0.25).multiplyScalar(oscuro ? 1.05 : 0.62);
      const cArena2 = cArena.clone().lerp(tonos.linea, 0.18);
      const cGrano = cArena.clone().lerp(tonos.muro, 0.35);
      const cRelleno = cArena.clone().lerp(tonos.arena, 0.4).multiplyScalar(1.22);
      const cHondo = cArena.clone().lerp(tonos.linea, 0.4).multiplyScalar(0.32);
      // los huevos, siempre del tono CLARO del estilo (en «plano» el muro es oscuro y salían grises: 2026-12-11)
      const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
      const cClaro = lum(tonos.muro) >= lum(tonos.linea) ? tonos.muro : tonos.linea;
      const cHuevo = cClaro.clone().lerp(C("luces", "costa"), 0.08).multiplyScalar(oscuro ? 1.35 : 1.3);
      const cMadera = C("tierra_alta").lerp(tonos.techo, 0.35).multiplyScalar(oscuro ? 1.0 : 0.8);
      const cRaya = tonos.linea.clone().lerp(tonos.muro, oscuro ? 0.7 : 0.1);
      const cAcento = tonos.acento.clone();
      const cMalla = tonos.asfalto.clone().lerp(tonos.linea, 0.2).multiplyScalar(oscuro ? 0.55 : 0.42);
      const cVeg = tonos.verde.clone().lerp(tonos.campo2, 0.25).multiplyScalar(oscuro ? 1.05 : 0.8);
      const cFrio = tonos.agua.clone().lerp(C("costa"), 0.2).multiplyScalar(oscuro ? 1.7 : 1.35);
      const cTibio = tonos.medio.clone(), cCalor = tonos.mal.clone(), cSombra = tonos.asfalto.clone().multiplyScalar(0.35);
      const ico = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K, N = nido(p.profundidad_cm, p.ancho_cm);
        // `nido_l`: el nido (hoyo, huevos, regla, sensor y la arena removida) corrido L0 m a lo largo del corte (0 = al centro)
        const L0 = clamp(+p.nido_l || 0, -0.6, 0.6);
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const y0 = ctx.suelo(p.x, p.y);
        // marco local: l a lo largo del corte (a la izquierda de rumbo), f hacia rumbo (el corte en f = 0, el bloque detrás)
        const W2 = (l, f) => [p.x + (f * ux - l * uy) * M, p.y + (f * uy + l * ux) * M];
        const E = (l, f, z) => { const [x, y] = W2(l, f); return [x, y0 + (H + z) * M, -y]; };
        const wd = (dl, df, dz) => [df * ux - dl * uy, dz, -(df * uy + dl * ux)];
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const q = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (q(ix, iy) * (1 - sx) + q(ix + 1, iy) * sx) * (1 - sy) + (q(ix, iy + 1) * (1 - sx) + q(ix + 1, iy + 1) * sx) * sy;
        };
        const mats = [];
        const nueva = () => malla.nueva();
        const solido = nueva(), veg = nueva(), regla = nueva(), marca = nueva(), huevos = nueva();
        const cara = (acc, Pq, col, ref) => {
          const [A, B, , Dd] = Pq, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [Dd[0] - A[0], Dd[1] - A[1], Dd[2] - A[2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
          if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const lz = sombra(nx, ny, nz), q = acc.pos.length / 3;
          for (const v of Pq) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * lz, col.g * lz, col.b * lz); }
          acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        };
        const caja = (acc, l0, l1, f0, f1, z0, z1, col, E_ = E) => {
          const P = E_;
          cara(acc, [P(l0, f0, z1), P(l1, f0, z1), P(l1, f1, z1), P(l0, f1, z1)], col, [0, 1, 0]);
          cara(acc, [P(l0, f0, z0), P(l1, f0, z0), P(l1, f0, z1), P(l0, f0, z1)], col, wd(0, -1, 0));
          cara(acc, [P(l1, f1, z0), P(l0, f1, z0), P(l0, f1, z1), P(l1, f1, z1)], col, wd(0, 1, 0));
          cara(acc, [P(l0, f1, z0), P(l0, f0, z0), P(l0, f0, z1), P(l0, f1, z1)], col, wd(-1, 0, 0));
          cara(acc, [P(l1, f0, z0), P(l1, f1, z0), P(l1, f1, z1), P(l1, f0, z1)], col, wd(1, 0, 0));
        };
        const cil = (acc, l, f, z0, z1, R, n, col, E_ = E) => {
          for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n, am = (a0 + a1) / 2;
            cara(acc, [E_(l + R * Math.cos(a0), f + R * Math.sin(a0), z0), E_(l + R * Math.cos(a1), f + R * Math.sin(a1), z0),
              E_(l + R * Math.cos(a1), f + R * Math.sin(a1), z1), E_(l + R * Math.cos(a0), f + R * Math.sin(a0), z1)], col, wd(Math.cos(am), Math.sin(am), 0)); }
        };
        const solid = (acc, arr, Pw, rx, ry, rz, rot, col) => {
          const cr = Math.cos(rot), sr = Math.sin(rot), c = new THREE.Color();
          for (let i = 0; i < arr.length; i += 9) {
            const w = [];
            for (let j = 0; j < 9; j += 3) { const x = arr[i + j] * rx, y = arr[i + j + 1] * ry, z = arr[i + j + 2] * rz; w.push([Pw[0] + (x * cr - z * sr) * M, Pw[1] + y * M, Pw[2] + (x * sr + z * cr) * M]); }
            const e1 = [w[1][0] - w[0][0], w[1][1] - w[0][1], w[1][2] - w[0][2]], e2 = [w[2][0] - w[0][0], w[2][1] - w[0][1], w[2][2] - w[0][2]];
            let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
            const n = Math.hypot(nx, ny, nz) || 1;
            const cx = (w[0][0] + w[1][0] + w[2][0]) / 3 - Pw[0], cy = (w[0][1] + w[1][1] + w[2][1]) / 3 - Pw[1], cz = (w[0][2] + w[1][2] + w[2][2]) / 3 - Pw[2];
            if (nx * cx + ny * cy + nz * cz < 0) { nx = -nx; ny = -ny; nz = -nz; }
            c.copy(col).multiplyScalar(sombra(nx / n, ny / n, nz / n));
            const q = acc.pos.length / 3;
            for (const x of w) { acc.pos.push(x[0], x[1], x[2]); acc.col.push(c.r, c.g, c.b); }
            acc.idx.push(q, q + 1, q + 2);
          }
        };

        // ================= el rastro y la superficie
        const RAS = p.rastro ? RASTROS.map((R) => R.map(([l, f]) => [Math.abs(l) < LU ? l + L0 : l, f])) : [];
        const HUELLAS = [];                                  // [l, f, dl, df (eje largo), lado]
        const segs = [];
        for (const R of RAS) {
          let s = 0, k = 0;
          for (let i = 0; i + 1 < R.length; i++) {
            const [a, b] = [R[i], R[i + 1]], dl = b[0] - a[0], df = b[1] - a[1], L = Math.hypot(dl, df);
            segs.push([a[0], a[1], dl / L, df / L, L]);
            for (; s < L; s += 0.17, k++) {
              const side = k % 2 ? 1 : -1, nl = -df / L, nf = dl / L, j = 0.03 * (hz(k + 31 * i, 3) - 0.5);
              HUELLAS.push([a[0] + dl / L * s + nl * side * (0.25 + j), a[1] + df / L * s + nf * side * (0.25 + j), dl / L, df / L, side, nl, nf]);
            }
            s -= L;
          }
        }
        const distRastro = (l, f) => {
          let d = 9;
          for (const [a, b, dl, df, L] of segs) { const t = clamp((l - a) * dl + (f - b) * df, 0, L); d = Math.min(d, Math.hypot(l - a - dl * t, f - b - df * t)); }
          return d;
        };
        const zTop = (l, f) => {
          let z = 0.006 * (ruido(l, f, 0.35, 5) - 0.5) + 0.003 * (ruido(l, f, 0.09, 6) - 0.5);
          // la arena removida sobre el nido (genérica, sin forma del hoyo del cuerpo)
          const dn = Math.hypot((l - L0 - 0.02) / 0.55, (f + 0.38) / 0.38);
          if (dn < 1.2) z += 0.018 * (1 - liso(0.6, 1.2, dn)) * (0.6 + 0.8 * ruido(l, f, 0.12, 7)) - 0.008 * (1 - liso(0, 0.6, dn));
          if (RAS.length) {
            const d = distRastro(l, f);
            if (d < ANCHO_RASTRO / 2 + 0.06) {
              z -= 0.004 * (1 - liso(0.15, ANCHO_RASTRO / 2, d));                       // el plastrón alisa el centro
              z += 0.006 * liso(ANCHO_RASTRO / 2 - 0.08, ANCHO_RASTRO / 2, d) * (1 - liso(ANCHO_RASTRO / 2, ANCHO_RASTRO / 2 + 0.06, d));
              for (const hh of HUELLAS) {
                const dl = l - hh[0], df = f - hh[1]; if (dl * dl + df * df > 0.04) continue;
                // la marca de la aleta: alargada en diagonal hacia afuera, poco honda
                const ax = hh[2] * 0.6 + hh[5] * hh[4] * 0.8, ay = hh[3] * 0.6 + hh[6] * hh[4] * 0.8, an = Math.hypot(ax, ay);
                const a1 = (dl * ax + df * ay) / an, a2 = (-dl * ay + df * ax) / an, q = (a1 / 0.11) ** 2 + (a2 / 0.035) ** 2;
                if (q < 1.6) z -= 0.015 * (1 - liso(0.5, 1.6, q));
              }
            }
          }
          return z;
        };
        // una rejilla con sombreado horneado; devuelve sus datos para el tinte
        const rejilla = (nI, nJ, Pl, colDe, ref, prof) => {
          const n = (nI + 1) * (nJ + 1), pos = new Float32Array(n * 3), col = new Float32Array(n * 3), aD = new Float32Array(n), aF = new Float32Array(n), loc = [];
          for (let j = 0; j <= nJ; j++) for (let i = 0; i <= nI; i++) { const k = j * (nI + 1) + i, q = Pl(i / nI, j / nJ); loc.push(q); pos.set(E(q[0], q[1], q[2]), k * 3); aD[k] = prof ? -q[2] : 0; aF[k] = prof ? -100 : -q[1]; }
          const idx = [];
          for (let j = 0; j < nJ; j++) for (let i = 0; i < nI; i++) { const a = j * (nI + 1) + i, b = a + 1, c = a + nI + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
          const nor = new Float32Array(n * 3);
          for (let j = 0; j <= nJ; j++) for (let i = 0; i <= nI; i++) {
            const k = j * (nI + 1) + i, i0 = Math.max(0, i - 1), i1 = Math.min(nI, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(nJ, j + 1);
            const A = (ii, jj) => pos.subarray((jj * (nI + 1) + ii) * 3, (jj * (nI + 1) + ii) * 3 + 3);
            const e1 = [A(i1, j)[0] - A(i0, j)[0], A(i1, j)[1] - A(i0, j)[1], A(i1, j)[2] - A(i0, j)[2]], e2 = [A(i, j1)[0] - A(i, j0)[0], A(i, j1)[1] - A(i, j0)[1], A(i, j1)[2] - A(i, j0)[2]];
            let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
            const ln = Math.hypot(nx, ny, nz) || 1; nx /= ln; ny /= ln; nz /= ln;
            if (nx * ref[0] + ny * ref[1] + nz * ref[2] < 0) { nx = -nx; ny = -ny; nz = -nz; }
            nor.set([nx, ny, nz], k * 3);
            const c = colDe(loc[k]), lz = sombra(nx, ny, nz);
            col.set([c.r * lz, c.g * lz, c.b * lz], k * 3);
          }
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
          const mat = malla.material({ textura: 0.15 }); mats.push(mat);
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 3; scene.add(m);
          return { pos, nor, idx, aD, aF, n };
        };
        const grano = (l, z, k) => 0.9 + 0.14 * hz(Math.round(l * 160) * 977 + Math.round(z * 160), k) + 0.06 * (ruido(l, z, 0.3, k + 1) - 0.5);
        // el hoyo en el corte: ¿dentro de la cámara (media cáscara hacia adentro)? ¿del cuello relleno?
        const enCamara = (l, z) => (((l - L0) / N.ru) ** 2 + ((z - N.zc) / N.rz) ** 2);
        const enCuello = (l, z) => Math.abs(l - L0) < N.cuello / 2 + 0.012 * Math.sin(z * 40) && z > N.zc && z < -0.02;
        const fondoCamara = (l, z) => { const q = enCamara(l, z); return q < 1 ? -N.rv * Math.sqrt(1 - q) : 0; };
        // las CAPAS de la arena (`capas`): seca y clara arriba (con un borde ondulado), una franja húmeda que la separa y,
        // abajo, la arena húmeda que oscurece con la profundidad, con láminas finas horizontales. Sin `capas`, como antes.
        const zSeca = (u) => SECA + 0.035 * (ruido(u, 0, 0.45, 90) - 0.5) * 2;
        const estrato = (c, u, z) => {
          if (!p.capas) return c;
          const zs = zSeca(u);
          if (z > zs + 0.012) return c.lerp(cRelleno, 0.8).multiplyScalar(1.28 + 0.06 * ruido(u, z, 0.2, 91));
          if (z > zs - 0.012) return c.lerp(cHondo, 0.55);                                  // el frente de humedad
          const k = clamp((zs - z) / (H + zs), 0, 1), lam = 0.5 + 0.5 * Math.sin((z + 0.02 * ruido(u, 0, 0.5, 92)) * TAU / 0.11);
          return c.lerp(cHondo, 0.2 + 0.35 * k).multiplyScalar(0.8 - 0.08 * k - 0.07 * liso(0.75, 1, lam));
        };
        const capas = [];
        // la cara del corte (f = 0 y la cámara hundida hacia el bloque)
        capas.push(rejilla(150, 100, (a, b) => { const l = -LU + 2 * LU * a, z = -H * b, zz = b === 0 ? zTop(l, 0) : z; return [l, fondoCamara(l, z), zz]; },
          ([l, f, z]) => {
            if (f < -0.002) { const k = clamp(-f / N.rv, 0, 1); return cArena.clone().lerp(cHondo, 0.6 + 0.4 * k).multiplyScalar(grano(l, z, 11)); }
            { const q = enCamara(l, z), dc = Math.abs(Math.abs(l - L0) - N.cuello / 2);   // el borde del hoyo: un óvalo de arena
              // húmeda y oscura (≈ 2 cm de grueso) alrededor de la cámara, y un halo húmedo que se desvanece hacia afuera
              if ((q >= 1 && q < 1.32) || (z > N.zc && z < -0.01 && dc < 0.012)) return cHondo.clone().lerp(cArena, 0.18).multiplyScalar(0.82 * grano(l, z, 10));
              if (q >= 1.32 && q < 2.1) { const w = 1 - liso(1.32, 2.1, q);
                return estrato(cArena.clone().lerp(cArena2, ruido(l, z, 0.5, 13)).multiplyScalar(grano(l, z, 14)), l, z).lerp(cHondo, 0.42 * w); } }
            if (enCuello(l, z)) return cRelleno.clone().multiplyScalar(grano(l, z, 12) * (0.96 + 0.1 * (hz(Math.round(l * 70) + 7, Math.round(z * 70)) > 0.86 ? 1 : 0)));
            return estrato(cArena.clone().lerp(cArena2, ruido(l, z, 0.5, 13)).multiplyScalar(grano(l, z, 14)), l, z);
          }, wd(0, 1, 0), true));
        // los costados y el fondo del bloque
        capas.push(rejilla(60, 40, (a, b) => [LU, -VB * a, b === 0 ? zTop(LU, -VB * a) : -H * b], ([l, f, z]) => estrato(cArena.clone().lerp(cArena2, ruido(f, z, 0.5, 15)).multiplyScalar(grano(f, z, 16)), f, z), wd(1, 0, 0), true));
        capas.push(rejilla(60, 40, (a, b) => [-LU, -VB * a, b === 0 ? zTop(-LU, -VB * a) : -H * b], ([l, f, z]) => estrato(cArena.clone().lerp(cArena2, ruido(f, z, 0.5, 17)).multiplyScalar(grano(f, z, 18)), f, z), wd(-1, 0, 0), true));
        capas.push(rejilla(60, 30, (a, b) => [-LU + 2 * LU * a, -VB, b === 0 ? zTop(-LU + 2 * LU * a, -VB) : -H * b], ([l, f, z]) => cArena.clone().multiplyScalar(grano(l, z, 19)), wd(0, -1, 0), true));
        // la superficie
        capas.push(rejilla(140, 100, (a, b) => { const l = -LU + 2 * LU * a, f = -VB * b; return [l, f, zTop(l, f)]; }, ([l, f, z]) => {
          let c = cArena.clone().lerp(cArena2, ruido(l, f, 0.6, 20)).multiplyScalar(grano(l, f, 21) * 1.04);
          if (z < -0.004) c = c.lerp(cHondo, clamp((-z - 0.004) / 0.014, 0, 1) * 0.45);
          if (z > 0.008) c = c.lerp(cRelleno, 0.4);
          return c;
        }, [0, 1, 0], false));
        capas.forEach((c, i) => { c.top = i === capas.length - 1; });

        // ================= los huevos (cantidad ilustrativa), apilados desde el fondo de la cámara
        const NH = clamp(p.huevos | 0, 0, 120), RE = 0.027, HV = [];
        for (let i = 0; i < 4000 && HV.length < NH; i++) {
          const l = L0 + (2 * hz(i, 40) - 1) * (N.ru - RE), z = -N.P + RE + (N.hc * 0.95) * Math.pow(hz(i, 41), 1.4), f = -(RE * 1.05 + (N.rv - 2 * RE) * hz(i, 42));
          const q = enCamara(l, z); if (q > 1) continue;
          if (-f + RE > N.rv * Math.sqrt(Math.max(0, 1 - q)) * 0.98) continue;
          if ((((l - L0) / (N.ru - RE * 0.9)) ** 2 + ((z - N.zc) / (N.rz - RE * 0.9)) ** 2) > 1) continue;
          if (HV.some((h) => (h[0] - l) ** 2 + (h[1] - f) ** 2 + (h[2] - z) ** 2 < (2.2 * RE) ** 2)) continue;
          HV.push([l, f, z]);
        }
        HV.sort((a, b) => a[2] - b[2]);
        HV.forEach(([l, f, z], i) => solid(huevos, ico, E(l, f, z), RE, RE * 0.97, RE, TAU * hz(i, 43), cHuevo.clone().multiplyScalar(0.95 + 0.08 * hz(i, 44)).multiplyScalar(0.9 + 0.14 * clamp((z - (-N.P)) / N.hc, 0, 1))));

        // ================= la regla sin números (rayas cada 10 cm; 30 cm en el acento; corchete en la cámara)
        const RL_ = N.regla + L0, zR = -Math.min(H - 0.06, N.P + 0.14);
        if (p.escala) {
          // la escala LEGIBLE: más ancha, en tramos de 10 cm alternos (claro y madera, como una mira de topógrafo), una raya
          // cada 10 cm que la cruza entera y asoma hacia el nido, la de 30 cm en el acento y el corchete de la cámara
          const RW = 0.032, n10 = Math.ceil(-zR * 10 - 1e-6);
          caja(regla, RL_ - RW, RL_ + RW, 0.004, 0.022, zR, 0.07, cMadera.clone().multiplyScalar(0.8));
          caja(regla, RL_ - RW - 0.012, RL_ + RW + 0.012, 0.0, 0.03, 0.055, 0.085, cMadera);          // el cabezal
          for (let i = 0; i < n10; i++) {
            const z1 = -i / 10, z0 = Math.max(zR, -(i + 1) / 10);
            caja(regla, RL_ - RW + 0.004, RL_ + RW - 0.004, 0.0, 0.026, z0 + 0.003, z1 - 0.003, i % 2 ? cMadera.clone().multiplyScalar(1.05) : cRaya);
          }
          for (let cm = 0; cm <= Math.round(-zR * 100); cm += 10) {
            const z = -cm / 100, es30 = cm === 30, largo = es30 ? Math.min(0.17, -N.regla - N.cuello / 2 - 0.02) : (cm % 50 === 0 ? 0.11 : 0.075);
            caja(es30 ? marca : regla, RL_ - RW - 0.008, RL_ + RW + largo, -0.002, 0.03, z - (es30 ? 0.009 : 0.006), z + (es30 ? 0.009 : 0.006), es30 ? cAcento : cRaya.clone().lerp(tonos.asfalto, oscuro ? 0 : 0.5));
          }
        } else caja(regla, RL_ - 0.018, RL_ + 0.018, 0.004, 0.024, zR, 0.07, cMadera);
        if (!p.escala) for (let cm = 0; cm <= Math.round(-zR * 100); cm += 10) {
          const z = -cm / 100, es30 = cm === 30, largo = es30 ? Math.min(0.17, -N.regla - N.cuello / 2 - 0.02) : (cm % 50 === 0 ? 0.07 : 0.05);
          caja(es30 ? marca : regla, RL_ - 0.018, RL_ + 0.018 + largo, 0.002, 0.027, z - (es30 ? 0.008 : 0.005), z + (es30 ? 0.008 : 0.005), es30 ? cAcento : cRaya);
        }
        { const za = N.zc + N.rz - 0.02, zb = -N.P, lr = RL_ + (p.escala ? 0.12 : 0.06);           // el corchete de la cámara
          caja(regla, lr, lr + 0.012, 0.002, 0.02, zb, za, cRaya); caja(regla, lr, lr + 0.05, 0.002, 0.02, za - 0.006, za, cRaya); caja(regla, lr, lr + 0.05, 0.002, 0.02, zb, zb + 0.006, cRaya); }

        // ================= vegetación de playa al fondo (genérica, escasa): matas rastreras
        if (p.vegetacion) {
          for (let i = 0, k = 0; i < 200 && k < 14; i++) {
            const l = -LU + 0.15 + (2 * LU - 0.3) * hz(i, 50), f = -VB + 0.1 + 0.55 * hz(i, 51);
            if (RAS.length && distRastro(l, f) < 0.5) continue;
            const B = E(l, f, zTop(l, f));
            for (let h = 0; h < 7; h++) {
              const a = TAU * hz(i * 9 + h, 52), d = 0.04 + 0.14 * hz(i * 9 + h, 53);
              const Pw = [B[0] + (Math.cos(a) * d) * M, B[1] + (0.02 + 0.05 * hz(i + h, 54)) * M, B[2] + Math.sin(a) * d * M];
              solid(veg, oct, Pw, 0.06 + 0.04 * hz(i + h, 55), 0.025, 0.035, a, cVeg.clone().multiplyScalar(0.8 + 0.35 * hz(i * 3 + h, 56)));
            }
            k++;
          }
        }

        // ================= un tubo (cable, varilla) por una polilínea [[l, f, z]]: anillos de n lados
        const tubo = (acc, pts, R, n, col, E_ = E) => {
          for (let i = 0; i + 1 < pts.length; i++) {
            const a = pts[i], b = pts[i + 1], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(d[0], d[1], d[2]) || 1;
            const t = [d[0] / L, d[1] / L, d[2] / L], ref = Math.abs(t[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
            let u = [t[1] * ref[2] - t[2] * ref[1], t[2] * ref[0] - t[0] * ref[2], t[0] * ref[1] - t[1] * ref[0]];
            const lu = Math.hypot(u[0], u[1], u[2]); u = [u[0] / lu, u[1] / lu, u[2] / lu];
            const v = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
            const P = (q, ang) => { const c = Math.cos(ang) * R, s_ = Math.sin(ang) * R; return E_(q[0] + u[0] * c + v[0] * s_, q[1] + u[1] * c + v[1] * s_, q[2] + u[2] * c + v[2] * s_); };
            for (let k = 0; k < n; k++) {
              const a0 = TAU * k / n, a1 = TAU * (k + 1) / n, am = (a0 + a1) / 2;
              const nr = [u[0] * Math.cos(am) + v[0] * Math.sin(am), u[1] * Math.cos(am) + v[1] * Math.sin(am), u[2] * Math.cos(am) + v[2] * Math.sin(am)];
              cara(acc, [P(a, a0), P(a, a1), P(b, a1), P(b, a0)], col, wd(nr[0], nr[1], nr[2]));
            }
          }
        };
        const cMetal = tonos.linea.clone().lerp(tonos.muro, 0.5).multiplyScalar(oscuro ? 1.1 : 0.85);
        const cCable = tonos.asfalto.clone().lerp(tonos.linea, oscuro ? 0.45 : 0.1).multiplyScalar(oscuro ? 1.0 : 0.7);
        const cVidrio = cClaro.clone().multiplyScalar(oscuro ? 0.95 : 0.92);
        const equipo = nueva();
        // ================= el SENSOR (`sensor`): una sonda a la altura de los huevos, junto a la cámara, y su cable que sube
        // por el corte hasta la superficie y corre sobre la arena hasta el medidor (o hasta una cajita registradora)
        const lS = L0 + N.ru + SL, zS = N.zc;
        if (p.sensor) {
          tubo(equipo, [[lS, 0.012, zS - 0.045], [lS, 0.012, zS + 0.045]], 0.016, 12, cMetal);                 // la sonda
          solid(equipo, ico, E(lS, 0.012, zS - 0.045), 0.016, 0.016, 0.016, 0, cMetal);
          solid(equipo, ico, E(lS, 0.012, zS + 0.05), 0.019, 0.012, 0.019, 0, cCable);                           // el casquillo
          const sube = [[lS, 0.012, zS + 0.055]];
          for (let i = 1; i <= 10; i++) { const z = zS + 0.055 + (-(zS + 0.055) + 0.012) * i / 10; sube.push([lS + 0.012 * Math.sin(i * 1.3), 0.012, z]); }
          const fin = p.umbrales ? [GL - 0.06, GF + 0.03] : [0.62, -0.1];
          const sobre = [];
          for (let i = 1; i <= 12; i++) { const a = i / 12, l = lS + (fin[0] - lS) * a, f = 0.012 + (fin[1] - 0.012) * a - 0.06 * Math.sin(Math.PI * a);
            sobre.push([l, f, zTop(l, f) + 0.008]); }
          tubo(equipo, sube.concat(sobre), 0.0055, 8, cCable);
          if (!p.umbrales) {                                                                                     // la registradora
            caja(equipo, 0.58, 0.72, -0.16, -0.06, zTop(0.65, -0.11) - 0.01, zTop(0.65, -0.11) + 0.055, cCable);
            caja(equipo, 0.6, 0.7, -0.15, -0.07, zTop(0.65, -0.11) + 0.055, zTop(0.65, -0.11) + 0.062, cMetal);
          }
        }
        // ================= el MEDIDOR (`umbrales`): una columna de vidrio sobre una estaca, su líquido sube con el calor; dos
        // muescas, la de 29 (tibia) y la de 35 (caliente), a la altura del calor `umbral_29` y `umbral_35`. Sin números.
        const z29 = ZB + (ZT - ZB) * p.umbral_29, z35 = ZB + (ZT - ZB) * p.umbral_35, zg = zTop(GL, GF);
        let mLiq = null, matLiq = null;
        if (p.umbrales) {
          caja(equipo, GL - 0.05, GL + 0.05, GF - 0.035, GF - 0.015, zg - 0.08, ZT + 0.1, cMadera);                 // la tablilla
          caja(equipo, GL - 0.06, GL + 0.06, GF - 0.04, GF - 0.01, ZT + 0.08, ZT + 0.11, cMadera.clone().multiplyScalar(0.9));
          tubo(equipo, [[GL, GF, zg - 0.02], [GL, GF, ZB - 0.02]], 0.012, 12, cMetal);                               // el pie
          solid(equipo, ico, E(GL, GF, ZB - 0.03), 0.034, 0.034, 0.034, 0, cVidrio);                                 // el bulbo
          // el vidrio en anillos finos (deja ver el líquido): tapa y costillas
          for (let i = 0; i <= 8; i++) { const z = ZB + (ZT - ZB) * i / 8; tubo(equipo, [[GL, GF, z - 0.004], [GL, GF, z + 0.004]], 0.028, 14, cVidrio); }
          tubo(equipo, [[GL, GF, ZT], [GL, GF, ZT + 0.03]], 0.03, 14, cMetal);
          for (const [z, col, ancho] of [[z29, cTibio, 0.026], [z35, cCalor, 0.03]]) {
            caja(equipo, GL - MUESCA, GL - 0.02, GF - 0.016, GF + 0.016, z - ancho / 2, z + ancho / 2, col);         // la muesca
            caja(equipo, GL + 0.02, GL + 0.075, GF - 0.016, GF + 0.016, z - ancho / 2, z + ancho / 2, col);          // y su cola
            solid(equipo, oct, E(GL - MUESCA, GF, z), 0.034, 0.034, 0.034, Math.PI / 4, col);
            tubo(equipo, [[GL, GF, z - ancho / 2], [GL, GF, z + ancho / 2]], 0.036, 14, col);                         // su anillo
          }
          // el líquido: un cilindro de 12 lados de ZB a ZT que se escala con el calor (en `en`)
          const liq = nueva();
          tubo(liq, [[0, 0, 0], [0, 0, 1]], 0.018, 12, tonos.linea.clone(), (l, f, z) => { const w = E(GL + l, GF + f, ZB + z * (ZT - ZB)); return [w[0], w[1] - (y0 + (H + ZB) * M), w[2]]; });
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(liq.pos), 3)); g.setIndex(liq.idx);
          matLiq = new THREE.ShaderMaterial({ uniforms: { cA: { value: cFrio.clone() } },
            vertexShader: "void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
            fragmentShader: SRGB + "uniform vec3 cA; void main(){ gl_FragColor = vec4(srgb(cA), 1.0); }" });
          mLiq = new THREE.Mesh(g, matLiq); mLiq.frustumCulled = false; mLiq.renderOrder = 7; mLiq.position.y = y0 + (H + ZB) * M; scene.add(mLiq);
        }
        // ================= el SOL (`sol`): un disco bajo y estilizado detrás del corte con sus rayos, y el calor que baja de él
        // en cintas onduladas que bajan hasta la superficie (todo se enciende con el calor; las ondas corren con t)
        let mSol = null, uSol = { value: 0 };
        if (p.sol) {
          const cSol = cTibio.clone().lerp(cCalor, 0.35).multiplyScalar(1.15), cRayo = cTibio.clone().multiplyScalar(1.1);
          const pos = [], col = [], aS = [], idx = [];
          const V = (l, f, z, c, s) => { pos.push(...E(l, f, z)); col.push(c.r, c.g, c.b); aS.push(s); return pos.length / 3 - 1; };
          const [sl, sf, sz] = SOL;
          { const o = V(sl, sf, sz, cSol, -1);                                                                         // el disco
            for (let i = 0; i < 32; i++) { const a0 = TAU * i / 32, a1 = TAU * (i + 1) / 32;
              const b = V(sl + RSOL * Math.cos(a0), sf, sz + RSOL * Math.sin(a0), cSol, -1), c = V(sl + RSOL * Math.cos(a1), sf, sz + RSOL * Math.sin(a1), cSol, -1);
              idx.push(o, b, c); } }
          for (let i = 0; i < 12; i++) {                                                                                // los rayos
            const a = TAU * i / 12 + 0.13, r0 = RSOL * 1.25, r1 = RSOL * (i % 2 ? 1.75 : 2.05), w = 0.035;
            const ca = Math.cos(a), sa = Math.sin(a), q = [-sa * w, ca * w];
            const A = V(sl + ca * r0 + q[0], sf, sz + sa * r0 + q[1], cRayo, -1), B = V(sl + ca * r0 - q[0], sf, sz + sa * r0 - q[1], cRayo, -1), C2 = V(sl + ca * r1, sf, sz + sa * r1, cRayo, -1);
            idx.push(A, B, C2);
          }
          for (let k = 0; k < 5; k++) {                                                                                 // el calor que baja
            const l0 = -0.75 + 0.42 * k, ft = -0.9 + 0.12 * hz(k, 95), z0 = sz - RSOL * 2.3 - 0.06 * hz(k, 96), z1 = 0.04, n = 28, w = 0.016;
            for (let i = 0; i <= n; i++) {
              const s_ = i / n, z = z0 + (z1 - z0) * s_, l = l0 + (sl - l0) * (1 - s_) * 0.25 + 0.035 * Math.sin(s_ * 14 + k * 1.7);
              V(l - w, ft + (0 - ft) * 0.3 * s_, z, cRayo, s_); V(l + w, ft + (0 - ft) * 0.3 * s_, z, cRayo, s_);
              if (i) { const b = pos.length / 3 - 4; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
            }
          }
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(col), 3));
          g.setAttribute("aS", new THREE.BufferAttribute(new Float32Array(aS), 1)); g.setIndex(idx);
          const matSol = new THREE.ShaderMaterial({ uniforms: { uSol, uT: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
            vertexShader: "attribute vec3 color; attribute float aS; varying vec3 vC; varying float vS; void main(){ vC = color; vS = aS; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
            fragmentShader: SRGB + "uniform float uSol, uT; varying vec3 vC; varying float vS; void main(){ float a = 1.0;" +
              " if (vS >= 0.0) { float o = 0.5 + 0.5 * sin(vS * 26.0 - uT * 5.0); a = (0.25 + 0.75 * o) * smoothstep(0.0, 0.12, vS) * (1.0 - smoothstep(0.85, 1.0, vS)) * 0.85; }" +
              " gl_FragColor = vec4(srgb(vC), a * uSol); }" });
          mSol = new THREE.Mesh(g, matSol); mSol.frustumCulled = false; mSol.renderOrder = 11; scene.add(mSol);
        }

        // ================= la tapa del corte (fase «abrir»): una losa de arena delante de la cara
        const tapa = nueva();
        { const Et = (l, f, z) => E(l, f, z);
          caja(tapa, -LU - 0.004, LU + 0.004, 0.0, 0.05, -H, 0.012, cArena.clone().multiplyScalar(0.92), Et);
          for (let i = 0; i < 26; i++) { const l = -LU + 0.1 + (2 * LU - 0.2) * hz(i, 60), z = -0.08 - (H - 0.16) * hz(i, 61);
            solid(tapa, oct, E(l, 0.05, z), 0.04 + 0.05 * hz(i, 62), 0.025, 0.012, 0, cArena2.clone().multiplyScalar(0.9)); } }

        // ================= el techo de sombra (fase «sombra»): postes que suben y una malla oscura que se extiende
        const postes = nueva(), PL = [[-LU + 0.12, 0.08], [LU - 0.12, 0.08], [-LU + 0.12, -VB + 0.1], [LU - 0.12, -VB + 0.1]];
        const Ep = (l, f, z) => { const w = E(l, f, z); return [w[0], w[1] - (y0 + H * M), w[2]]; };    // origen en la superficie
        for (const [l, f] of PL) { cil(postes, l, f, -0.05, TECHO, 0.035, 12, cMadera, Ep); }
        for (const [a, b] of [[0, 1], [2, 3], [0, 2], [1, 3]]) {
          const [l0, f0] = PL[a], [l1, f1] = PL[b];
          caja(postes, Math.min(l0, l1) - 0.025, Math.max(l0, l1) + 0.025, Math.min(f0, f1) - 0.025, Math.max(f0, f1) + 0.025, TECHO - 0.05, TECHO, cMadera.clone().multiplyScalar(0.9), Ep);
        }

        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        poner(solido, {}, 3); poner(veg, {}, 4); poner(regla, { desfase: 3 }, 6); poner(huevos, {}, 5); poner(equipo, { desfase: 2 }, 6);
        const matMarca = poner(marca, { desfase: 3 }, 6); if (matMarca) matMarca.uniforms.uBrillo.value = 1.25;
        // la tapa y los postes van en su propia malla (se mueven enteros)
        const malla1 = (acc, orden) => {
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(acc.pos), 3)); g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(acc.col), 3)); g.setIndex(acc.idx);
          const mat = malla.material({}); mats.push(mat);
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); return m;
        };
        const mTapa = malla1(tapa, 7), mPostes = malla1(postes, 6);
        mPostes.position.y = y0 + H * M;
        // la malla de sombra: una rejilla que se extiende desde el fondo hacia el corte (se recalcula por cuadro)
        const SI = 24, SJ = 18, nS = (SI + 1) * (SJ + 1);
        const gS = new THREE.BufferGeometry(), posS = new Float32Array(nS * 3), colS = new Float32Array(nS * 3), idxS = [];
        for (let j = 0; j < SJ; j++) for (let i = 0; i < SI; i++) { const a = j * (SI + 1) + i, b = a + 1, c = a + SI + 1, d = c + 1; idxS.push(a, c, b, b, c, d); }
        { const lz = sombra(0, 1, 0); for (let k = 0; k < nS; k++) { const v = 0.9 + 0.12 * hz(k, 70); colS.set([cMalla.r * lz * v, cMalla.g * lz * v, cMalla.b * lz * v], k * 3); } }
        gS.setAttribute("position", new THREE.BufferAttribute(posS, 3)); gS.setAttribute("color", new THREE.BufferAttribute(colS, 3)); gS.setIndex(idxS);
        const matS = malla.material({}); matS.side = THREE.DoubleSide; mats.push(matS);
        const mS = new THREE.Mesh(gS, matS); mS.frustumCulled = false; mS.renderOrder = 8; scene.add(mS);

        // ================= el tinte de calor: una piel sobre el corte, los costados y la superficie (shader propio, sin grados)
        const uT = { value: 0 }, uFrente = { value: 0 }, uK = { value: 0 }, uVis = { value: 0 }, uSom = { value: 0 }, uFS = { value: 1 };
        const matT = new THREE.ShaderMaterial({
          uniforms: { uT, uFrente, uK, uVis, uSom, uFS, uNoche: { value: noche ? 0.8 : 1.0 },
            cFrio: { value: cFrio }, cTibio: { value: cTibio }, cCalor: { value: cCalor }, cSombra: { value: cSombra } },
          transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
          vertexShader: "attribute float aD, aF; varying float vD, vF; void main(){ vD = aD; vF = aF; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader: SRGB + "uniform vec3 cFrio, cTibio, cCalor, cSombra; uniform float uT, uFrente, uK, uVis, uSom, uFS, uNoche; varying float vD, vF;" +
            "void main(){ float d = vD; float w = (1.0 - smoothstep(uFrente - 0.07, uFrente + 0.07, d)) * smoothstep(0.0, 0.12, uK);" +
            " float g = clamp(1.0 - d / max(uFrente, 0.02), 0.0, 1.0);" +
            " vec3 warm = mix(cTibio, cCalor, smoothstep(0.15, 0.85, g) * smoothstep(0.2, 0.9, uK));" +
            " vec3 c = mix(cFrio, warm, w); float a = (0.3 + 0.36 * w) * (1.0 + 0.07 * w * sin(uT * 2.1 + d * 24.0));" +
            " float sh = uSom * step(uFS, vF); c = mix(c, cSombra, 0.55 * sh); a = max(a * (1.0 - 0.3 * sh), 0.42 * sh);" +
            " gl_FragColor = vec4(srgb(c), a * uVis * uNoche); }",
        });
        const pieles = [];
        for (const c of capas) {
          const pos = new Float32Array(c.n * 3);
          for (let k = 0; k < c.n; k++) for (let e = 0; e < 3; e++) pos[k * 3 + e] = c.pos[k * 3 + e] + c.nor[k * 3 + e] * (c.top ? 0.014 : 0.004) * M;
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aD", new THREE.BufferAttribute(c.aD, 1)); g.setAttribute("aF", new THREE.BufferAttribute(c.aF, 1)); g.setIndex(c.idx);
          const m = new THREE.Mesh(g, matT); m.frustumCulled = false; m.renderOrder = 9; scene.add(m); pieles.push(m);
        }

        // ================= los granos que se mueven (viento sobre la superficie; se escurren por el borde del corte)
        const uPx = { value: 1 };
        const NV = 70, NE = 24, nG = NV + NE;
        const gG = new THREE.BufferGeometry();
        gG.setAttribute("position", new THREE.BufferAttribute(new Float32Array(nG * 3), 3)); gG.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(nG), 1));
        const matG = new THREE.ShaderMaterial({ uniforms: { uPx, uS: { value: 0.012 * M }, cA: { value: cGrano.clone().multiplyScalar(noche ? 0.8 : 1.1) } }, transparent: true, depthWrite: false,
          vertexShader: "uniform float uPx, uS; attribute float aA; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.003 ? clamp(uS * uPx / max(1e-3, -mv.z), 1.2, 6.0) : 0.0; vA = aA; }",
          fragmentShader: SRGB + "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; gl_FragColor = vec4(srgb(cA), vA * (1.0 - smoothstep(0.5, 1.0, r))); }" });
        const mG = new THREE.Points(gG, matG); mG.frustumCulled = false; mG.renderOrder = 10; scene.add(mG);
        const GV = [], GE = [];
        for (let i = 0; i < NV; i++) GV.push({ f: -0.1 - (VB - 0.2) * hz(i, 80), f0: hz(i, 81), T: 3 + 3 * hz(i, 82), sz: hz(i, 83) });
        for (let i = 0; i < NE; i++) GE.push({ l: -LU + 0.1 + (2 * LU - 0.2) * hz(i, 84), f0: hz(i, 85), T: 2.2 + 2 * hz(i, 86) });

        // ---- el estado (la fase manda): abrir, calentar, sombra
        const fase = (t, nombre, base, desde, dur) => {
          if (ctx.cuadro && ctx.faseEscrita && ctx.faseEscrita(p.id, nombre)) return clamp(ctx.fase(p.id, nombre), 0, 1);
          if (desde !== null && desde !== undefined) return clamp(base + (1 - base) * liso(desde, desde + Math.max(0.3, dur || 3), t), 0, 1);
          return clamp(base, 0, 1);
        };
        const estado = (t) => {
          const abrir = fase(t, "abrir", p.abierto, null, 0);
          const calor = fase(t, "calentar", p.calor, p.calentar_desde, p.calentar_s);
          const somb = fase(t, "sombra", p.sombra, p.sombra_desde, p.sombra_s);
          const frente = (N.P + 0.14) * calor * (1 - 0.55 * somb), k = calor * (1 - 0.6 * somb);
          return { abrir, calor, sombra: somb, frente, k };
        };
        const st = { id: p.id, K, M, E, W2, wd, y0, N, mats, matMarca, uT, uFrente, uK, uVis, uSom, uFS, uPx, mTapa, mPostes, mS, posS, gS, SI, SJ,
          gG, GV, GE, NV, NE, zTop, hz, estado, HUEVOS: HV.length, mSol, uSol, mLiq, matLiq, cFrio, cTibio, cCalor,
          u29: p.umbral_29, u35: p.umbral_35, sensor: p.sensor ? { l: lS, f: 0.012, z: zS } : null, L0,
          medidor: p.umbrales ? { l: GL, f: GF, z29, z35 } : null };
        MAQ.NIDOCORTE.piezas[p.id] = st;
        return st;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo && m !== s.matMarca) m.uniforms.uBrillo.value = 1 + 0.3 * kb;
        const S = s.estado(t);
        s.uT.value = t; s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        // la tapa baja y se hunde en el suelo
        const ka = liso(0, 1, S.abrir);
        s.mTapa.position.y = -H * s.M * 1.02 * ka; s.mTapa.visible = ka < 0.999;
        s.uVis.value = liso(0.55, 1, S.abrir);
        s.uFrente.value = S.frente; s.uK.value = S.k;
        // la sombra: los postes suben, la malla se extiende del fondo hacia el corte
        const kp = liso(0, 0.35, S.sombra), kc = liso(0.25, 1, S.sombra);
        s.mPostes.visible = kp > 0.001; s.mPostes.scale.y = Math.max(0.001, kp);
        s.mS.visible = kc > 0.001;
        if (kc > 0.001) {
          const f0 = -VB + 0.05, f1 = f0 + (VB + 0.1) * kc, P = s.posS;
          for (let j = 0; j <= s.SJ; j++) for (let i = 0; i <= s.SI; i++) {
            const l = -LU + 0.06 + (2 * LU - 0.12) * i / s.SI, f = f0 + (f1 - f0) * j / s.SJ;
            const z = TECHO + 0.005 - 0.05 * Math.sin(Math.PI * i / s.SI) * Math.sin(Math.PI * clamp((f + VB) / (VB + 0.1), 0, 1)) + 0.006 * Math.sin(t * 1.7 + l * 3 + f * 2);
            P.set(s.E(l, f, z), (j * (s.SI + 1) + i) * 3);
          }
          s.gS.attributes.position.needsUpdate = true;
        }
        // en la superficie, la sombra cae bajo la malla ya extendida: aF = −f, sombreado donde −f ≥ −(borde de la malla)
        s.uFS.value = kc > 0.001 ? -(-VB + 0.05 + (VB + 0.1) * kc) : 1e3;
        s.uSom.value = kc * (0.3 + 0.7 * kc);
        // el sol se enciende con el calor (la fase manda) y sus ondas corren hacia abajo
        if (s.mSol) { const ks = liso(0.02, 0.3, S.calor) * (1 - 0.5 * liso(0.2, 1, S.sombra)); s.mSol.visible = ks > 0.001; s.uSol.value = ks; s.mSol.material.uniforms.uT.value = t; }
        // el líquido del medidor sube con el calor que llega (el mismo `k` del tinte: la sombra lo baja); su color pasa de
        // frío a tibio en la muesca de 29 y a caliente en la de 35
        if (s.mLiq) {
          const k = clamp(S.k, 0, 1);
          s.mLiq.scale.y = Math.max(0.02, 0.04 + 0.96 * k);
          const c = s.matLiq.uniforms.cA.value;
          if (k < s.u29) c.copy(s.cFrio).lerp(s.cTibio, liso(0, s.u29, k) * 0.6);
          else if (k < s.u35) c.copy(s.cFrio).lerp(s.cTibio, 0.6 + 0.4 * liso(s.u29, s.u29 + 0.05, k));
          else c.copy(s.cTibio).lerp(s.cCalor, liso(s.u35, s.u35 + 0.04, k));
        }
        // los granos
        const Pg = s.gG.attributes.position.array, Ag = s.gG.attributes.aA.array;
        s.GV.forEach((g, i) => {
          const fr = ((g.f0 + t / g.T) % 1 + 1) % 1, l = LU - 2 * LU * fr, f = g.f + 0.05 * Math.sin(t * 1.3 + i);
          const z = s.zTop(l, f) + 0.006 + 0.012 * Math.abs(Math.sin(fr * 9 + i));
          Pg.set(s.E(l, f, z), i * 3); Ag[i] = 0.75 * liso(0, 0.08, fr) * (1 - liso(0.9, 1, fr));
        });
        s.GE.forEach((g, i) => {
          const fr = ((g.f0 + t / g.T) % 1 + 1) % 1, z = 0.01 - (H + 0.02) * fr * fr, k = s.NV + i;
          Pg.set(s.E(g.l + 0.01 * Math.sin(i * 3.1), 0.012 + 0.04 * fr, z), k * 3); Ag[k] = 0.7 * liso(0, 0.05, fr) * (1 - liso(0.85, 1, fr)) * liso(0.6, 1, S.abrir);
        });
        s.gG.attributes.position.needsUpdate = true; s.gG.attributes.aA.needsUpdate = true;
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
