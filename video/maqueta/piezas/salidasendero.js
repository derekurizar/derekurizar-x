// Pieza «salidasendero» (ficha: salidasendero.json; reglas: scripts/maqueta_tipos/salidasendero.py): el punto donde EMPIEZA
// EL SENDERO a un volcán GENÉRICO. Centrada en `lugar` (el medio del parqueo) y orientada por `rumbo` (u: del parqueo hacia
// el volcán; v: a su izquierda). METROS. Sin lugar real, sin logos, sin texto legible, sin personas reales.
// - EL PARQUEO de tierra con sus huellas de llanta, topes de tronco por puesto y piedras de orilla; 0–4 FURGONES (objeto
//   `furgon`, genérico, sin librea) estacionados de trompa; el camino de tierra por donde llegan.
// - EL TOLDO de lona sobre cuatro postes con sus vientos y, debajo, LA MESA DE REGISTRO con la lista (una tabla oscura:
//   el registro que consta es digital, nada en papel), una cajita de brazaletes, una jarra y una hielera; bastones
//   apoyados en un poste. De noche, un foco colgado con su charco de luz.
// - EL LETRERO en blanco (dos postes, tablero con marco y tejadito) junto al inicio del sendero, una banca de troncos y
//   piedras que marcan la boca del sendero.
// - LOS GRUPOS (0–4) que esperan: gente con mochila en corro alrededor de su guía (ropa genérica); alguno sentado en su
//   mochila. LOS CAMINANTES: una fila que sube por el sendero entre las milpas (de noche, con su lámpara de cabeza).
// - FASE «registro» (ctx.fase(id, "registro"), 0–1; la fase manda; sin evento, el parámetro `registro`): un guía revisa la
//   lista de pie tras la mesa y otro, sentado, firma; la lista se aviva en el acento. En 0, los dos de pie junto a la mesa.
// - ALREDEDOR: milpas por parcelas (milpa alta, milpa nueva, rastrojo), un cerco de postes, el bosque genérico que sube por
//   la falda y EL CONO quieto al fondo (sin humo ni ceniza: nada de eso pasa), con el sendero que lo sube en zigzag.
// Publica MAQ.SALIDASENDERO: hSuelo(u, v), SENDERO y piezas[id] = {W, estado: {registro}}. Seek puro (todo de t).
// Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin).
(function (MAQ) {
  const U0 = -90, U1 = 2200, VV = 700, CU = 1500, RC = 640, HC = 620, RCR = 46, TAU = 2 * Math.PI;
  const SENDERO = [[12, 0], [24, 2.5], [40, -1.5], [58, 3], [80, -3], [104, 2], [132, -5], [170, 4], [215, -6], [270, 5],
    [330, -8], [400, 6], [480, -10], [560, 8], [650, -12], [760, 10], [860, -40], [900, 30], [960, -50],
    [1010, 40], [1060, -44], [1100, 30]];
  const hFalda = (u) => { if (u <= 40) return 0; if (u >= 640) return 34 + (u - 640) * 0.03; const s = (u - 40) / 600; return 34 * s * s * (3 - 2 * s); };
  const hCono = (u, v) => { const d = Math.hypot(u - CU, v); if (d >= RC) return 0; const q = 1 - d / RC; let h = HC * Math.pow(q, 1.25); if (d < RCR) h -= 34 * (1 - (d / RCR) * (d / RCR)); return h; };
  const hSuelo = (u, v) => hFalda(u) + hCono(u, v);
  const fr = (x) => x - Math.floor(x);
  const linea = (pts) => {
    const L = [0];
    for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return { pts, L, largo: L[L.length - 1], en(s) {
      s = Math.max(0, Math.min(this.largo, s));
      let i = 1; while (i < pts.length - 1 && L[i] < s) i++;
      const a = pts[i - 1], b = pts[i], l = (L[i] - L[i - 1]) || 1, f = (s - L[i - 1]) / l;
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, (b[0] - a[0]) / l, (b[1] - a[1]) / l];
    } };
  };
  const distLinea = (u, v, pts) => {
    let m = 1e9;
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
      const f = Math.max(0, Math.min(1, ((u - ax) * dx + (v - ay) * dy) / l2));
      m = Math.min(m, Math.hypot(u - ax - f * dx, v - ay - f * dy));
    }
    return m;
  };
  const SEN = linea(SENDERO);
  // los puestos del parqueo (v de cada furgón) y los grupos que esperan ([u, v] del centro del corro)
  const PUESTOS = [-6.6, -2.2, 2.2, 6.6], U_FURGON = -14.5;
  const CORROS = [[7.5, 2.2], [-3.2, 5.6], [8.6, 9.8], [-3.4, -3.8]];
  const MESA = { u0: 1.2, u1: 4.8, v0: -10.0, v1: -9.2, h: 0.76 };

  MAQ.SALIDASENDERO = { hSuelo, hFalda, hCono, SENDERO, CU, RC, HC, piezas: {} };

  MAQ.PIEZAS.salidasendero = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      // ---- los tonos (todos del estilo)
      const cTierraM = lin(COL.tierra_media), cTierraA = lin(COL.tierra_alta);
      const cTierra = cTierraM.clone().lerp(tonos.arena, 0.35).multiplyScalar(oscuro ? 0.85 : 0.95), cTierraO = cTierra.clone().multiplyScalar(0.74);
      const cHuella = cTierra.clone().multiplyScalar(0.66);
      const cPasto = tonos.campo.clone().lerp(tonos.verde, 0.4), cPasto2 = tonos.campo2.clone().lerp(tonos.verde, 0.25);
      const cSurco = cTierraM.clone().lerp(cTierraA, 0.3).multiplyScalar(0.78);
      const cRastrojo = tonos.arena.clone().lerp(cTierraA, 0.35).multiplyScalar(0.9);
      const cBosque = tonos.verde.clone().multiplyScalar(0.55).lerp(cTierraM, 0.12);
      const cCeniza = tonos.asfalto.clone().lerp(cTierraA, 0.35).multiplyScalar(oscuro ? 1.15 : 0.9), cCeniza2 = cCeniza.clone().lerp(tonos.arena, 0.25);
      const cMilpa = tonos.verde.clone().lerp(tonos.campo2, 0.3), cMilpaN = tonos.verde.clone().lerp(tonos.campo, 0.4).multiplyScalar(1.05);
      const cMilpaS = tonos.arena.clone().lerp(tonos.verde, 0.25), cEspiga = tonos.arena.clone().lerp(cTierraA, 0.15);
      const cHoja = tonos.verde.clone().multiplyScalar(0.7), cHoja2 = tonos.verde.clone().lerp(cTierraM, 0.2).multiplyScalar(0.78), cHoja3 = tonos.verde.clone().lerp(tonos.campo2, 0.3).multiplyScalar(0.62);
      const cTronco = cTierraA.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.7);
      const cCamino = tonos.calle.clone().lerp(tonos.arena, 0.35).lerp(cTierraM, 0.3);
      const cMadera = cTierraA.clone().lerp(cTierraM, 0.55).multiplyScalar(oscuro ? 0.8 : 0.95), cMaderaO = cMadera.clone().multiplyScalar(0.62), cMaderaC = cMadera.clone().lerp(tonos.arena, 0.4);
      const cPalo = cTierraA.clone().lerp(tonos.arena, 0.3).multiplyScalar(0.75);
      const cPiedra = tonos.arena.clone().lerp(tonos.asfalto, 0.4);
      const cLona = tonos.secundario.clone().lerp(tonos.muro, 0.25), cLonaO = cLona.clone().multiplyScalar(0.7);
      const cMesa = tonos.muro.clone().lerp(tonos.secundario, 0.12).multiplyScalar(0.95), cMetal = tonos.asfalto.clone().multiplyScalar(oscuro ? 0.8 : 0.45);
      const cTablero = tonos.muro.clone().lerp(tonos.arena, 0.2).multiplyScalar(1.02), cPlast = tonos.muro.clone().lerp(tonos.agua, 0.25);
      const cLista = tonos.asfalto.clone().lerp(tonos.linea, 0.3).multiplyScalar(oscuro ? 1.3 : 0.8), cAcento = lin(COL.acento);
      const cBraz = [tonos.mal.clone(), tonos.medio.clone(), tonos.bien.clone(), tonos.agua.clone()];
      const cAlambre = tonos.asfalto.clone().lerp(tonos.muro, 0.3);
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
          if (k === 5 && !op.fondo) return;
          const V = q.map((a) => X(a[0], a[1], a[2])), m = [0, 1, 2].map((j) => (V[0][j] + V[1][j] + V[2][j] + V[3][j]) / 4 - C[j]);
          cara(acc, V, k === 0 && op.tope ? op.tope : (k === 1 || k === 2) && op.frente ? op.frente : col, m);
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
          if (tapa) cara(acc, [S(B, va), S(B, vb), B, B], tapa, a);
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
      const nueva = () => malla.nueva();

      return piezas.map((p, np) => {
        const M = metros(1);
        const r = (+p.rumbo || 0) * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = (p.semilla | 0) * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const base0 = ctx.altura(p.x, p.y);
        const W = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, h) => { const [x, y] = W(u, v); return [x, base0 + h * M, -y]; };
        const Eg = (u, v, h) => E(u, v, hSuelo(u, v) + h);           // sobre el suelo de la pieza
        const dirW = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const twu = (acc, u0, v0, h0, u1, v1, h1, rr, seg, col, tapa) => tubo(acc, E(u0, v0, h0), E(u1, v1, h1), rr * M, seg, col, tapa);
        const quad = (acc, P4, col, ref) => cara(acc, P4.map(([u, v, h]) => E(u, v, h)), col, ref || [0, 1, 0]);
        // una caja en ejes de la pieza girada `a` (rad) sobre su centro (u, v), desde h0
        const caja = (acc, u, v, a, lu, lv, h0, h1, col, op) => { const c = Math.cos(a), s = Math.sin(a);
          bx(acc, (x, y, z) => E(u + x * c - z * s, v + x * s + z * c, y), -lu / 2, lu / 2, h0, h1, -lv / 2, lv / 2, col, op); };
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const m = new THREE.Mesh(malla.geometria(acc), malla.material(op || {})); m.frustumCulled = false; m.renderOrder = orden || 3; scene.add(m); mats.push(m.material); return m; };
        const suelo = nueva(), solido = nueva(), plantas = nueva(), milpa = nueva(), lejos = nueva();

        // las zonas
        const enParqueo = (u, v) => u > -26 && u < 11 && Math.abs(v) < 17;
        const enPlaza = (u, v) => u > -26 && u < 19 && v > -16 && v < 14;
        const dSen = (u, v) => (u < 1150 ? distLinea(u, v, SENDERO) : 1e9);
        const parcela = (u, v) => {       // la parcela de milpa: [tipo 0 alta · 1 nueva · 2 rastrojo, giro de surcos]
          const iu = Math.floor((u + 40) / 26), iv = Math.floor((v + 200) / 22), h = hz(iu * 131 + iv, 7);
          return [h < 0.55 ? 0 : h < 0.82 ? 1 : 2, hz(iu * 131 + iv, 8) < 0.7 ? 0 : Math.PI / 2, iu, iv];
        };
        const enMilpa = (u, v) => u > -40 && u < 150 && Math.abs(v) < 122 && (Math.abs(v) > 19 || u > 19) && !enPlaza(u, v);

        // ================= el suelo: una malla con su relieve (plano, falda y cono), sombreada por su pendiente
        { const Us = [], Vs = [];
          for (let u = U0; u < 140; u += 2) Us.push(u); for (let u = 140; u < 420; u += 6) Us.push(u); for (let u = 420; u <= U1; u += 18) Us.push(u);
          for (let v = -VV; v < -200; v += 18) Vs.push(v); for (let v = -200; v < -60; v += 5) Vs.push(v); for (let v = -60; v < 60; v += 2) Vs.push(v);
          for (let v = 60; v < 200; v += 5) Vs.push(v); for (let v = 200; v <= VV; v += 18) Vs.push(v);
          const q0 = suelo.pos.length / 3, nV = Vs.length, c = new THREE.Color();
          for (const u of Us) for (const v of Vs) {
            const h = hSuelo(u, v), e = 0.8, dhu = (hSuelo(u + e, v) - hSuelo(u - e, v)) / (2 * e), dhv = (hSuelo(u, v + e) - hSuelo(u, v - e)) / (2 * e);
            const [nx, ny] = dirW(-dhu, -dhv), nn = Math.hypot(nx, ny, 1), l = sombra(nx / nn, 1 / nn, -ny / nn);
            const n1 = ruido(u, v, 30, 3), n2 = ruido(u, v, 7, 4), d = Math.hypot(u - CU, v), qc = d < RC ? 1 - d / RC : 0;
            c.copy(cPasto).lerp(cPasto2, n1);
            if (u > 140 || Math.abs(v) > 122) c.lerp(cBosque, clamp((u - 120) / 60, 0, 1) * 0.85 + (Math.abs(v) > 122 ? 0.5 : 0));
            if (enMilpa(u, v)) { const [tp] = parcela(u, v); c.copy(tp === 2 ? cRastrojo : cSurco).lerp(cPasto, tp === 1 ? 0.3 : 0.12).multiplyScalar(0.9 + 0.15 * n2); }
            if (qc > 0) { // la falda del cono: el bosque raleando, la ceniza arriba y sus cárcavas
              const ang = Math.atan2(v, u - CU), surco = 0.5 + 0.5 * Math.sin(ang * 46 + 3 * ruido(u, v, 60, 5));
              const kc = clamp((qc - 0.3) / 0.2, 0, 1);
              c.lerp(cCeniza.clone().lerp(cCeniza2, surco * 0.6), kc);
            }
            if (enPlaza(u, v)) c.copy(cTierra).lerp(cPasto, clamp(1 - Math.min(u + 26, 19 - u, v + 16, 14 - v) / 3, 0, 1) * 0.6 + 0.1 * n2).multiplyScalar(0.9 + 0.14 * n2);
            if (u < -24 && Math.abs(v) < 3.2) c.copy(cCamino).multiplyScalar(0.9 + 0.1 * n2);   // el camino de tierra que llega
            const P = E(u, v, h); suelo.pos.push(P[0], P[1], P[2]); suelo.col.push(c.r * l, c.g * l, c.b * l);
          }
          for (let i = 0; i < Us.length - 1; i++) for (let j = 0; j < nV - 1; j++) { const a = q0 + i * nV + j, b = a + nV; suelo.idx.push(a, b, b + 1, a, b + 1, a + 1); }
        }
        // una tira sobre el suelo de la pieza (el sendero, el camino, las huellas): sigue el relieve
        const tira = (acc, pts, ancho, col, k0, paso, hO) => {
          for (let i = 1; i < pts.length; i++) {
            const [a0, b0] = pts[i - 1], [a1, b1] = pts[i], L = Math.hypot(a1 - a0, b1 - b0), n = Math.max(1, Math.ceil(L / paso));
            const nu = -(b1 - b0) / (L || 1), nv = (a1 - a0) / (L || 1);
            for (let j = 0; j < n; j++) {
              const f0 = j / n, f1 = (j + 1) / n, P0 = [a0 + (a1 - a0) * f0, b0 + (b1 - b0) * f0], P1 = [a0 + (a1 - a0) * f1, b0 + (b1 - b0) * f1];
              const lw = (u) => ancho * (u > 300 ? 1.8 : 1), w0 = lw(P0[0]) * (0.85 + 0.3 * hz(k0 + i * 97 + j, 20)), w1 = lw(P1[0]) * (0.85 + 0.3 * hz(k0 + i * 97 + j + 1, 20));
              const c = col.clone().multiplyScalar(0.93 + 0.1 * hz(k0 + i * 97 + j, 21)), o = (u) => hO + (u > 140 ? 0.25 + 0.0012 * u : 0);
              const g = (u, v) => hSuelo(u, v) + o(u);
              const Q = [[P0[0] - nu * w0 / 2, P0[1] - nv * w0 / 2], [P1[0] - nu * w1 / 2, P1[1] - nv * w1 / 2], [P1[0] + nu * w1 / 2, P1[1] + nv * w1 / 2], [P0[0] + nu * w0 / 2, P0[1] + nv * w0 / 2]];
              quad(acc, Q.map(([u, v]) => [u, v, g(u, v)]), c);
            }
          }
        };
        tira(suelo, SENDERO.filter((q) => q[0] < 400), 1.7, cCamino, 100, 1.5, 0.05);
        tira(lejos, SENDERO.filter((q) => q[0] >= 330), 2.2, cCamino.clone().lerp(tonos.arena, 0.3), 300, 8, 0.4);
        tira(suelo, [[U0, 0], [-60, 1.5], [-26, 0]], 4.6, cCamino, 500, 2, 0.04);
        // las huellas de llanta del parqueo (de la entrada a cada puesto) y los surcos de las milpas
        PUESTOS.forEach((pv, j) => { for (const s of [-0.75, 0.75]) tira(suelo, [[-25, s * 0.9], [-21, pv * 0.6 + s], [-17, pv + s], [U_FURGON + 1, pv + s]], 0.3, cHuella, 700 + j * 17 + (s > 0 ? 7 : 0), 1, 0.03); });
        for (let i = 0; i < 260; i++) { // pisadas y piedritas en la plaza de tierra
          const u = -24 + 42 * hz(i, 30), v = -15 + 28 * hz(i, 31), a = TAU * hz(i, 32), l = 0.14, w = 0.06, c = Math.cos(a), s = Math.sin(a), h = 0.04;
          quad(suelo, [[u - c * l - s * w, v - s * l + c * w, h], [u + c * l - s * w, v + s * l + c * w, h], [u + c * l + s * w, v + s * l - c * w, h], [u - c * l + s * w, v - s * l - c * w, h]], cTierraO);
        }

        // ================= el parqueo: piedras de orilla y topes de tronco por puesto
        for (let i = 0; i < 90; i++) {
          const f = i / 90, per = 2 * (37 + 34); let d = f * per, u, v;
          if (d < 37) { u = -26 + d; v = -17; } else if ((d -= 37) < 34) { u = 11; v = -17 + d; } else if ((d -= 34) < 37) { u = 11 - d; v = 17; } else { d -= 37; u = -26; v = 17 - d; }
          if ((u < -25 && Math.abs(v) < 4) || (u > 10 && v > -8 && v < 12) || (v < -16 && u > -1 && u < 8)) continue;   // las bocas: el camino, el sendero y el toldo
          const rr = 0.25 + 0.3 * hz(i, 40);
          gema(solido, E(u + 0.4 * (hz(i, 41) - 0.5), v + 0.4 * (hz(i, 42) - 0.5), rr * 0.3), rr * M, rr * 0.55 * M, rr * 0.8 * M, TAU * hz(i, 43), cPiedra.clone().multiplyScalar(0.8 + 0.3 * hz(i, 44)));
        }
        PUESTOS.forEach((pv, j) => { const u = U_FURGON - 3.4; twu(solido, u, pv - 0.9, 0.12, u, pv + 0.9, 0.12, 0.12, 10, cTronco.clone().lerp(tonos.arena, 0.25 + 0.1 * hz(j, 45)), cMaderaC); });

        // ================= el toldo de registro: lona sobre cuatro postes con sus vientos
        const luces = [];
        const TL = { u0: 0, u1: 6, v0: -13, v1: -7 }, hTf = 2.75, hTb = 2.35;
        const hT = (v) => hTb + (hTf - hTb) * (v - TL.v0) / (TL.v1 - TL.v0);
        for (const [u, v] of [[TL.u0, TL.v0], [TL.u0, TL.v1], [TL.u1, TL.v0], [TL.u1, TL.v1]]) {
          twu(solido, u, v, 0, u, v, hT(v) + 0.08, 0.05, 12, cMetal, cMetal);
          twu(solido, u, v, hT(v), u + (u < 3 ? -1.3 : 1.3), v + (v < -10 ? -1.1 : 1.1), 0, 0.012, 4, cAlambre, null);
          gema(solido, E(u + (u < 3 ? -1.3 : 1.3), v + (v < -10 ? -1.1 : 1.1), 0.05), 0.12 * M, 0.08 * M, 0.12 * M, u + v, cPiedra);
        }
        { const nu = 6, nv = 5;
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
            const u0 = TL.u0 + (TL.u1 - TL.u0) * i / nu, u1 = TL.u0 + (TL.u1 - TL.u0) * (i + 1) / nu, v0 = TL.v0 + (TL.v1 - TL.v0) * j / nv, v1 = TL.v0 + (TL.v1 - TL.v0) * (j + 1) / nv;
            const sag = (u, v) => -0.14 * Math.sin(Math.PI * (u - TL.u0) / (TL.u1 - TL.u0)) * Math.sin(Math.PI * (v - TL.v0) / (TL.v1 - TL.v0));
            const Q = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => [u, v, hT(v) + sag(u, v)]);
            quad(solido, Q, cLona.clone().multiplyScalar(0.94 + 0.08 * ((i + j) % 2)), [0, 1, 0]);
            quad(solido, Q.map(([u, v, h]) => [u, v, h - 0.015]), cLonaO, [0, -1, 0]);
          }
          // el faldón de la lona al frente y a los lados, con su ondita
          for (let i = 0; i < 12; i++) { const u0 = TL.u0 + 6 * i / 12, u1 = u0 + 0.5, h = hT(TL.v1);
            quad(solido, [[u0, TL.v1, h], [u1, TL.v1, h], [u1, TL.v1 + 0.02, h - 0.28 - 0.05 * (i % 2)], [u0, TL.v1 + 0.02, h - 0.28 - 0.05 * (i % 2)]], cLonaO.clone().multiplyScalar(1.1), [0, 0, 1]); }
          // el foco colgado al centro (de noche se enciende)
          twu(solido, 3, -10, hT(-10) - 0.12, 3, -10, hT(-10) - 0.55, 0.008, 4, cMetal, null);
          luces.push([3, -10, hT(-10) - 0.6, 1.0]);
        }
        // la mesa plegable, la cajita de brazaletes, la jarra, la hielera y los bastones apoyados
        bx(solido, (x, y, z) => E(x, z, y), MESA.u0, MESA.u1, MESA.h - 0.04, MESA.h, MESA.v0, MESA.v1, cMesa, { tope: cMesa.clone().multiplyScalar(1.08), fondo: true });
        bx(solido, (x, y, z) => E(x, z, y), MESA.u0, MESA.u1, MESA.h - 0.2, MESA.h - 0.04, MESA.v0 + 0.01, MESA.v0 + 0.03, cMesa.clone().multiplyScalar(0.85));
        for (const [u, v] of [[MESA.u0 + 0.1, MESA.v0 + 0.08], [MESA.u0 + 0.1, MESA.v1 - 0.08], [MESA.u1 - 0.1, MESA.v0 + 0.08], [MESA.u1 - 0.1, MESA.v1 - 0.08]]) twu(solido, u, v, 0, u, v, MESA.h - 0.04, 0.02, 8, cMetal, null);
        caja(solido, 4.2, -9.55, 0.1, 0.26, 0.18, MESA.h, MESA.h + 0.09, cPlast, { tope: cPlast.clone().multiplyScalar(0.7) });
        for (let i = 0; i < 6; i++) { const c = cBraz[i % 4]; twu(solido, 4.12 + 0.03 * (i % 3), -9.6 + 0.05 * (i >> 1) - 0.02, MESA.h + 0.09, 4.12 + 0.03 * (i % 3), -9.6 + 0.05 * (i >> 1) + 0.02, MESA.h + 0.095, 0.02, 8, c, c); }
        twu(solido, 1.55, -9.45, MESA.h, 1.55, -9.45, MESA.h + 0.26, 0.07, 14, cPlast.clone().lerp(tonos.agua, 0.3), cPlast);
        caja(solido, 5.4, -12.2, 0.2, 0.62, 0.42, 0, 0.42, cPlast.clone().lerp(tonos.secundario, 0.3), { tope: tonos.muro.clone() });
        for (let i = 0; i < 5; i++) twu(solido, 0.25 + 0.12 * i, -12.65, 0, 0.05 + 0.03 * i, -12.95, 1.35 + 0.05 * hz(i, 46), 0.02, 6, cPalo.clone().multiplyScalar(0.9 + 0.2 * hz(i, 47)), cPalo);
        // la lista (una tabla oscura sobre la mesa: el registro; se aviva en el acento con la fase)
        const listaAcc = nueva();
        caja(listaAcc, 2.4, -9.6, -0.15, 0.32, 0.24, MESA.h, MESA.h + 0.02, cLista, { tope: cLista.clone().multiplyScalar(1.4) });
        caja(listaAcc, 3.5, -9.62, 0.12, 0.3, 0.22, MESA.h, MESA.h + 0.015, cLista, { tope: cLista.clone().multiplyScalar(1.2) });

        // ================= el letrero en blanco, la banca de troncos y las piedras de la boca del sendero
        { const lu = 14, v0 = 3.2, v1 = 5.8;
          for (const v of [v0, v1]) twu(solido, lu, v, -0.3, lu, v, 2.55, 0.07, 10, cMadera, cMaderaC);
          bx(solido, (x, y, z) => E(x, z, y), lu - 0.05, lu + 0.05, 1.15, 2.3, v0 - 0.1, v1 + 0.1, cMaderaO);
          for (const [h0, h1] of [[1.1, 1.18], [2.27, 2.35]]) bx(solido, (x, y, z) => E(x, z, y), lu - 0.09, lu + 0.09, h0, h1, v0 - 0.18, v1 + 0.18, cMaderaO);
          for (const [b0, b1] of [[v0 - 0.18, v0 - 0.08], [v1 + 0.08, v1 + 0.18]]) bx(solido, (x, y, z) => E(x, z, y), lu - 0.09, lu + 0.09, 1.1, 2.35, b0, b1, cMaderaO);
          // la cara blanca del tablero, hacia el parqueo (sin nada escrito)
          quad(solido, [[lu - 0.06, v0, 1.2], [lu - 0.06, v1, 1.2], [lu - 0.06, v1, 2.25], [lu - 0.06, v0, 2.25]], cTablero, [-ux, 0, uy]);
          // el tejadito de dos aguas
          for (const s of [-1, 1]) quad(solido, [[lu, v0 - 0.4, 2.62], [lu, v1 + 0.4, 2.62], [lu + s * 0.45, v1 + 0.4, 2.42], [lu + s * 0.45, v0 - 0.4, 2.42]], cMaderaO.clone().multiplyScalar(0.9), [0, 1, 0]);
        }
        twu(solido, 16.5, -4.6, 0.42, 16.5, -1.6, 0.42, 0.2, 12, cTronco.clone().lerp(tonos.arena, 0.3), cMaderaC);
        for (const v of [-4.2, -2.0]) twu(solido, 16.5, v, 0, 16.5, v, 0.3, 0.17, 10, cTronco, cMaderaC);
        for (let i = 0; i < 16; i++) { const s = i % 2 ? 1 : -1, u = 12 + 1.2 * (i >> 1), v = SEN.en(u - 12)[1] + s * (1.4 + 0.3 * hz(i, 48)), rr = 0.2 + 0.25 * hz(i, 49);
          gema(solido, Eg(u, v, rr * 0.3), rr * M, rr * 0.6 * M, rr * 0.8 * M, TAU * hz(i, 50), cPiedra.clone().multiplyScalar(0.85 + 0.25 * hz(i, 51))); }

        // ================= el cerco de postes y alambre a la orilla de las milpas
        for (const s of [-1, 1]) { const v = s * 18.6, us = []; for (let u = -38; u <= 17; u += 2.6) us.push(u);
          us.forEach((u, i) => twu(solido, u, v, 0, u + 0.03 * (hz(i, 52) - 0.5), v, 1.25 + 0.1 * hz(i, 53), 0.05, 6, cPalo, cMaderaC));
          for (const h of [0.55, 0.95]) for (let i = 1; i < us.length; i++) twu(solido, us[i - 1], v, h, us[i], v, h - 0.03, 0.008, 3, cAlambre, null); }

        // ================= las milpas: matas por surco (milpa alta con espiga, milpa nueva, rastrojo)
        const mataMaiz = (u, v, alto, rot, k, joven) => {
          const c0 = (joven ? cMilpaN : cMilpa).clone().multiplyScalar(0.82 + 0.3 * hz(k, 60)), cs = joven ? c0 : cMilpaS;
          const P0 = Eg(u, v, 0), w = 0.035 * M, a = rot + hz(k, 61), ca = Math.cos(a), sa = Math.sin(a);
          const top = Eg(u + 0.08 * (hz(k, 62) - 0.5), v + 0.08 * (hz(k, 63) - 0.5), alto);
          // la caña: dos tiras cruzadas
          for (const g of [0, Math.PI / 2]) { const gx = Math.cos(a + g) * w, gz = Math.sin(a + g) * w, q = milpa.pos.length / 3;
            milpa.pos.push(P0[0] - gx, P0[1], P0[2] - gz, P0[0] + gx, P0[1], P0[2] + gz, top[0], top[1], top[2]);
            for (let j = 0; j < 3; j++) milpa.col.push(cs.r * 0.85, cs.g * 0.85, cs.b * 0.85);
            milpa.idx.push(q, q + 1, q + 2); }
          // las hojas: arcos que salen de la caña y caen (2 triángulos cada una)
          const nh = joven ? 3 : 5;
          for (let h = 0; h < nh; h++) { const y = alto * (0.25 + 0.6 * h / nh), b = a + h * 2.4, L = (joven ? 0.45 : 0.75) * (1 - 0.25 * h / nh) * M;
            const A = Eg(u, v, y), mx = Math.cos(b), mz = Math.sin(b), mid = [A[0] + mx * L * 0.55, A[1] + 0.18 * M, A[2] + mz * L * 0.55], tip = [A[0] + mx * L, A[1] - 0.12 * M, A[2] + mz * L];
            const px = -mz * 0.06 * M, pz = mx * 0.06 * M, q = milpa.pos.length / 3, cl = c0.clone().multiplyScalar(0.85 + 0.25 * ((h + k) % 2));
            milpa.pos.push(A[0], A[1], A[2], mid[0] + px, mid[1], mid[2] + pz, mid[0] - px, mid[1], mid[2] - pz, tip[0], tip[1], tip[2]);
            for (let j = 0; j < 4; j++) milpa.col.push(cl.r, cl.g, cl.b);
            milpa.idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
          if (!joven) { const q = milpa.pos.length / 3; // la espiga
            milpa.pos.push(top[0] - 0.05 * M, top[1], top[2], top[0] + 0.05 * M, top[1], top[2], top[0], top[1] + 0.35 * M, top[2]);
            for (let j = 0; j < 3; j++) milpa.col.push(cEspiga.r, cEspiga.g, cEspiga.b); milpa.idx.push(q, q + 1, q + 2); }
        };
        { let k = 0;
          for (let u = -39; u < 150; u += 1.1) for (let v = -120; v < 120; v += 1.2) {
            k++;
            const uu = u + 0.3 * (hz(k, 64) - 0.5), vv = v + 0.3 * (hz(k, 65) - 0.5);
            if (!enMilpa(uu, vv) || dSen(uu, vv) < 4.5) continue;
            const [tp, giro, iu, iv] = parcela(uu, vv);
            const uL = (uu + 40) - iu * 26, vL = (vv + 200) - iv * 22;
            if (uL < 1.2 || vL < 1.2) continue;                      // la vereda entre parcelas
            const surco = giro ? fr(uu / 1.1) : fr(vv / 1.2);
            if (tp === 2) { if (hz(k, 66) < 0.08) gema(plantas, Eg(uu, vv, 0.12), 0.25 * M, 0.15 * M, 0.25 * M, k, cRastrojo.clone().multiplyScalar(0.8)); continue; }
            if (surco > 0.92) continue;
            mataMaiz(uu, vv, tp === 0 ? 1.9 + 0.6 * hz(k, 67) : 0.7 + 0.3 * hz(k, 67), giro, k, tp === 1);
          }
        }

        // ================= el bosque: árboles cerca (con detalle) y lejos (más simples, en la falda del cono)
        const arbol = (acc, u, v, alto, k, fino) => {
          const h0 = hSuelo(u, v);
          if (fino) twu(acc, u, v, h0 - 0.2, u, v, h0 + alto * 0.5, 0.05 * alto * 0.5 + 0.08, 8, cTronco, null);
          const nc = fino ? 2 + Math.floor(3 * hz(k, 80)) : 1;
          const cc = [cHoja, cHoja2, cHoja3][Math.floor(3 * hz(k, 86))];
          for (let c = 0; c < nc; c++) { const a = TAU * hz(k * 5 + c, 81), dd = alto * 0.14 * hz(k * 5 + c, 82), rr = alto * (fino ? 0.24 + 0.1 * hz(k * 5 + c, 83) : 0.32);
            gema(acc, E(u + dd * Math.cos(a), v + dd * Math.sin(a), h0 + alto * (0.6 + 0.16 * hz(k * 5 + c, 84))), rr * M, rr * (fino ? 0.8 : 1.3) * M, rr * M, hz(k * 5 + c, 85) * TAU, cc.clone().multiplyScalar(0.8 + 0.3 * hz(k * 5 + c, 87)), fino); }
        };
        for (let i = 0; i < 5200; i++) {   // cerca: de las milpas a u = 520, y a los lados de las milpas
          const u = -60 + 580 * hz(i, 90), v = (hz(i, 91) - 0.5) * 2 * 520;
          if (u < 150 && Math.abs(v) < 126) continue;
          if (dSen(u, v) < 4 || ruido(u, v, 40, 92) < 0.22) continue;
          arbol(plantas, u, v, 9 + 10 * hz(i, 93), i, true);
        }
        for (let i = 0; i < 4200; i++) {   // lejos: la falda y el pie del cono (el bosque ralea cuesta arriba)
          const u = 520 + 1100 * hz(i, 94), v = (hz(i, 95) - 0.5) * 2 * VV, d = Math.hypot(u - CU, v);
          if (d < RC * (0.66 + 0.1 * ruido(u, v, 90, 96)) || dSen(u, v) < 6) continue;
          arbol(lejos, u, v, 12 + 10 * hz(i, 97), 20000 + i, false);
        }
        // árboles sueltos y matas alrededor de la plaza y en las veredas
        for (let i = 0; i < 60; i++) { const s = i % 2 ? 1 : -1, u = -60 + 80 * hz(i, 98), v = s * (22 + 160 * hz(i, 99));
          if (enMilpa(u, v) && hz(i, 100) < 0.7) continue; arbol(plantas, u, v, 7 + 8 * hz(i, 101), 40000 + i, true); }

        // ================= las mallas fijas
        poner(suelo, { desfase: 1 }, 1);
        poner(lejos, { lejos: 0.4 }, 2);
        poner(solido, { desfase: 1 }, 3);
        poner(plantas, {}, 3);
        poner(milpa, {}, 3);
        const geoL = malla.geometria(listaAcc), mL = new THREE.Mesh(geoL, malla.material({ desfase: 1 })); mL.frustumCulled = false; mL.renderOrder = 4; scene.add(mL); mats.push(mL.material);
        const colL0 = Float32Array.from(geoL.attributes.color.array);

        // ================= los furgones (objeto furgon, quietos, de trompa contra los topes)
        const NF = p.sin_furgones ? 0 : clamp(p.furgones | 0, 0, 4);
        const flF = NF ? ctx.flota("furgon", NF, { tamano: 1, orden: 5, luces: true, pieza: p.id, pose: "quieto", semilla: (p.semilla | 0) % 991,
          color: (i, vs) => vs[(i * 3 + (p.semilla | 0)) % vs.length] }) : null;

        // ================= la gente: guías y grupos que esperan, los dos del registro y los que suben
        const PJ = p.personajes !== false && !!MAQ.GENTE;
        const camisas = [tonos.mal.clone(), tonos.medio.clone(), tonos.bien.clone(), lin(COL.costa).multiplyScalar(0.85), tonos.muro.clone().multiplyScalar(0.9), tonos.secundario.clone()];
        const TUR = ["universitario", "universitaria", "migrante_joven", "joven_urbano"], GUI = ["vecino_urbano", "vecina_urbana"];
        const gente = (n, reparto, op) => (PJ ? MAQ.GENTE.flota(ctx, reparto, n, op)
          : ctx.flota("persona", n, Object.assign({}, op, { color: op.color || ((i) => camisas[(i * 5 + (p.semilla | 0)) % camisas.length]) })));
        // los grupos: [u, v, mira (du, dv), es guía, sentado]
        const NG = clamp(p.grupos | 0, 0, 4), CORRO = [];
        for (let g = 0; g < NG; g++) {
          const [cu, cv] = CORROS[g], n = 4 + Math.floor(3 * hz(g, 110));
          for (let m = 0; m < n; m++) {
            const a = TAU * m / n + 0.4 * hz(g * 13 + m, 111), R = (m === 0 ? 1.6 : 1.3 + 0.5 * hz(g * 13 + m, 112));
            const u = cu + R * Math.cos(a), v = cv + R * Math.sin(a);
            CORRO.push({ u, v, du: -Math.cos(a), dv: -Math.sin(a), guia: m === 0, sienta: m > 0 && hz(g * 13 + m, 113) < 0.16, k: g * 13 + m });
          }
        }
        const conMoch = (tipo) => (!tipo || tipo === "persona" || tipo === "joven_urbano" ? 1 : 0);
        const poseCorro = (j, tc, tipo) => { const c = CORRO[j]; if (!c) return null;
          if (c.guia) return { nombre: fr(tc / 9 + hz(c.k, 114)) < 0.55 ? "gesticular" : "hablar" };
          if (c.sienta) return { nombre: "sentado", sobre_mochila: 1, mochila: conMoch(tipo) };
          return { nombre: fr(tc / 11 + hz(c.k, 115)) < 0.25 ? "hablar" : "de_pie", mochila: conMoch(tipo) }; };
        const flC = CORRO.length ? gente(CORRO.length, (j) => (CORRO[j].guia ? GUI[CORRO[j].k % 2] : TUR[Math.floor(4 * hz(CORRO[j].k, 116))]),
          { tamano: 1, lev: 0, orden: 6, pieza: p.id, semilla: (p.semilla | 0) % 991, pose: poseCorro }) : null;
        // los dos del registro (guías): 0 revisa la lista, 1 firma
        const estReg = { k: 0 };
        const poseReg = (j) => (estReg.k > 0 ? (j === 0 ? { nombre: "clasificar", mesa: MESA.h } : { nombre: "sentado_escribir", mesa: MESA.h, papel: false })
          : (j === 0 ? { nombre: "de_pie" } : { nombre: "hablar" }));
        const flR = gente(2, (j) => GUI[(j + (p.semilla | 0)) % 2], { tamano: 1, lev: 0, orden: 6, pieza: p.id, semilla: ((p.semilla | 0) + 5) % 991, pose: poseReg });
        // los caminantes: una fila con su guía adelante que sube por el sendero (de noche, con lámpara de cabeza)
        const NC = clamp(p.caminantes | 0, 0, 8);
        const flW = NC ? gente(NC, (j) => (j === 0 ? GUI[0] : TUR[Math.floor(4 * hz(j, 117))]), { tamano: 1, lev: 0, orden: 6, pieza: p.id, semilla: ((p.semilla | 0) + 9) % 991,
          pose: (j, tc, tipo) => ({ nombre: "caminar", mochila: conMoch(tipo) }) }) : null;

        // ================= las luces de noche (puntos que brillan) y el charco del foco
        const NLT = luces.length + NC, gP = new THREE.BufferGeometry(), posP = new Float32Array(Math.max(1, NLT) * 3), aP = new Float32Array(Math.max(1, NLT) * 2);
        gP.setAttribute("position", new THREE.BufferAttribute(posP, 3)); gP.setAttribute("aK", new THREE.BufferAttribute(aP, 2));
        const matP = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 }, uTam: { value: M }, cA: { value: cLuz } },
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: "attribute vec2 aK; uniform float uPx, uTam; varying vec2 vK; void main(){ vK = aK; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
            " gl_PointSize = aK.x > 0.0 ? clamp(aK.y * uTam * uPx / max(1e-3, -mv.z), 2.0, 48.0) : 0.0; }",
          fragmentShader: "uniform vec3 cA; varying vec2 vK; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;" +
            " vec3 c = cA; vec3 s = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c));" +
            " float a = vK.x * (exp(-r * r * 6.0) + 0.6 * exp(-r * r * 40.0)); gl_FragColor = vec4(s * a, a); }" });
        const mP = new THREE.Points(gP, matP); mP.frustumCulled = false; mP.renderOrder = 9; scene.add(mP);
        luces.forEach(([u, v, h, a], j) => { posP.set(E(u, v, h), j * 3); aP[j * 2] = noche ? a : 0; aP[j * 2 + 1] = 2.0; });
        if (noche) { const ch = nueva();
          luces.forEach(([u, v, h]) => { const q = ch.pos.length / 3, R = Math.min(8, h * 2.6), n = 22, c0 = cLuz.clone().multiplyScalar(0.2);
            const C0 = E(u, v, 0.06); ch.pos.push(...C0); ch.col.push(c0.r, c0.g, c0.b);
            for (let i = 0; i < n; i++) { const Pk = E(u + R * Math.cos(TAU * i / n), v + R * Math.sin(TAU * i / n), 0.06); ch.pos.push(...Pk); ch.col.push(0, 0, 0); }
            for (let i = 0; i < n; i++) ch.idx.push(q, q + 1 + i, q + 1 + ((i + 1) % n)); });
          // la lona encendida por dentro: un brillo tenue bajo el toldo
          const q = ch.pos.length / 3, cB = cLuz.clone().multiplyScalar(0.08);
          for (const [u, v] of [[TL.u0, TL.v0], [TL.u1, TL.v0], [TL.u1, TL.v1], [TL.u0, TL.v1]]) { const Pk = E(u, v, hT(v) - 0.03); ch.pos.push(...Pk); ch.col.push(cB.r, cB.g, cB.b); }
          ch.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          const mC = new THREE.Mesh(malla.geometria(ch), malla.material({ aditivo: true, desfase: 5 })); mC.frustumCulled = false; mC.renderOrder = 5; scene.add(mC); }

        const st = { id: p.id, p, W, E, M, dirW, flF, NF, flC, CORRO, flR, estReg, flW, NC, posP, aP, gP, matP, luces, mats, noche, hz, geoL, colL0, cAcento };
        MAQ.SALIDASENDERO.piezas[p.id] = { W, estado: { registro: 0 } };
        return st;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.35 * kb;
        const { W, M, dirW, p } = s, Y = (u, v, h) => s.E(u, v, h)[1];
        // ---- la fase «registro» (la fase manda; sin evento, el parámetro)
        const k = ctx.faseEscrita && ctx.faseEscrita(s.id, "registro") ? clamp(+ctx.fase(s.id, "registro") || 0, 0, 1) : clamp(p.registro === undefined ? 1 : +p.registro, 0, 1);
        s.estReg.k = k; MAQ.SALIDASENDERO.piezas[s.id].estado.registro = k;
        { const c = s.geoL.attributes.color, a = c.array, kk = 0.75 * k * (0.85 + 0.15 * Math.sin(t * 2.4));
          for (let i = 0; i < a.length; i += 3) { const l = (s.colL0[i] + s.colL0[i + 1] + s.colL0[i + 2]) / 3 + 0.15;
            a[i] = s.colL0[i] + (s.cAcento.r * l * 2 - s.colL0[i]) * kk; a[i + 1] = s.colL0[i + 1] + (s.cAcento.g * l * 2 - s.colL0[i + 1]) * kk; a[i + 2] = s.colL0[i + 2] + (s.cAcento.b * l * 2 - s.colL0[i + 2]) * kk; }
          c.needsUpdate = true; }
        // ---- los furgones
        if (s.flF) { for (let i = 0; i < s.NF; i++) { const v = PUESTOS[(i + (s.NF < 3 ? 1 : 0)) % 4], [x, y] = W(U_FURGON, v), [dx, dy] = dirW(-1, 0);
          s.flF.poner(i, x, y, dx, dy, 1, 0, 0, { z: Y(U_FURGON, v, 0) }); } s.flF.listo(); }
        // ---- los grupos que esperan
        if (s.flC) { s.CORRO.forEach((c, j) => { const [x, y] = W(c.u, c.v), [dx, dy] = dirW(c.du, c.dv); s.flC.poner(j, x, y, dx, dy, 1, 0, 0, { z: Y(c.u, c.v, 0) }); }); s.flC.listo(); }
        // ---- los dos del registro: el que revisa, de pie tras la mesa; el que firma, sentado frente a ella
        { const R0 = k > 0 ? [2.3, -10.55, 0, 1] : [1.6, -10.7, 0.3, 1], R1 = k > 0 ? [3.6, -8.55, 0, -1] : [4.9, -8.1, -0.6, -0.5];
          [R0, R1].forEach(([u, v, du, dv], j) => { const [x, y] = W(u, v), [dx, dy] = dirW(du, dv); s.flR.poner(j, x, y, dx, dy, 1, 0, 0, { z: Y(u, v, 0) }); }); s.flR.listo(); }
        // ---- los caminantes: suben en fila del inicio a 150 m (aparecen en el inicio y se pierden entre la milpa alta)
        if (s.flW) {
          const VEL = 0.95, LW = 150, GAP = 2.3, T = LW / VEL + GAP * s.NC / VEL + 6;
          const s0 = fr(t / T + 0.13) * T * VEL;
          for (let j = 0; j < s.NC; j++) {
            const sj = s0 - GAP * j, kk = clamp(Math.min(sj / 1.5, (LW - sj) / 2), 0, 1);
            if (sj < 0 || sj > LW) { s.flW.poner(j, 0, 0, 1, 0, 0); s.aP[(s.luces.length + j) * 2] = 0; continue; }
            const [u, v, du, dv] = SEN.en(sj), uu = u + 0.35 * Math.sin(j * 1.7), h = hSuelo(uu, v);
            const [x, y] = W(uu, v), [dx, dy] = dirW(du, dv);
            s.flW.poner(j, x, y, dx, dy, Math.max(1e-3, kk), 0, VEL, { z: Y(uu, v, h) });
            s.posP.set(s.E(uu + du * 0.15, v + dv * 0.15, h + 1.68), (s.luces.length + j) * 3);
            s.aP[(s.luces.length + j) * 2] = s.noche ? 0.6 * kk : 0; s.aP[(s.luces.length + j) * 2 + 1] = 0.7;
          }
          s.flW.listo(); s.gP.attributes.position.needsUpdate = true; s.gP.attributes.aK.needsUpdate = true;
        }
        s.matP.uniforms.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
