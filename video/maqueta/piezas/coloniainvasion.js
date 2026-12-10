// Pieza «coloniainvasion» (ficha: coloniainvasion.json; reglas y disposición: scripts/maqueta_tipos/coloniainvasion.py): la
// orilla GENÉRICA de una ciudad con un terreno de lotes trazados que se llena. Todo en METROS, en el marco del bloque (u hacia
// `rumbo`, v a su izquierda). La disposición (lotes, calles, camino, vereda, loma) llega HECHA del resolver: aquí no se
// recalcula. Nada afirma un sitio, una colonia, un año ni un número (Esquema); sin texto ni números en el 3D.
// - EL SUELO: pasto de monte con su ruido de tono, la tierra de la lotificación, la loma (el relieve que publica el resolver:
//   ctx.altura) con pasto seco y calvas de tierra, y el pavimento de la ciudad.
// - LA CIUDAD al fondo: dos filas de edificios de 1–6 plantas (ventanas con marco, cortinas de local, pretil, tinacos), la
//   banqueta, la avenida de asfalto con su raya y sus carros (flota «carro»), postes de metal.
// - LA LOTIFICACIÓN: lotes de 6 × 12 m (cada uno con su tono de tierra), rayas de cal en sus linderos, estacas en las
//   esquinas, calles de tierra con huellas, el camino de acceso y postes de luz de madera; la vereda de tierra que sube a la loma.
// - Fase «proyecto»: suben, hilera por hilera, las casas IGUALES del proyecto (block pintado, zócalo, techo de lámina a dos
//   aguas, puerta, ventanas con marco, grada).
// - Fase «invadir»: por el camino bajan familias (hombres con bulto, palos o lámina; mujeres con su bulto —objeto mujer—;
//   niños) que se meten por las calles; en los lotes baldíos, lote a lote, primero los palos y luego la champa (paredes de
//   lámina, madera, nylon o cartón, techo de láminas con piedras, cortina, fogón, tonel, cerco, tendedero). Antes de cada una,
//   un vecino mide con cordel con otro (`miden`) y luego clava los palos en cuclillas; después se queda en su lote.
// - Fase «consolidar»: parte de las champas pasa a casitas de block (castillos, solera, hiladas, ventana con barrotes,
//   varillas que esperan otra planta, tinaco).
// - Fase «salen»: unas familias con sus bultos salen por la vereda hacia la loma (`salen_por` «camino»: por el camino, al sur).
// - Vida: carros en la avenida, gente que camina por las calles, niños en los patios, humo de los fogones. De noche
//   (ES.noche): ventanas, puertas y postes encendidos (malla.marcarLuz y puntos con su charco).
// La fase manda: ctx.fase(id, nombre) si un evento la escribe; si no, `<fase>_s`/`<fase>_dur`; si no, su valor (0–1).
// Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin); azar fijo con ctx.hash; todo función pura de t.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const s3 = (x) => { const v = Math.max(0, Math.min(1, x)); return v * v * (3 - 2 * v); };
  const fr = (x) => ((x % 1) + 1) % 1;
  // una polilínea [[u, v], …] → {L, at(d) → {u, v, du, dv}}
  const poli = (pts) => {
    const S = [0];
    for (let k = 1; k < pts.length; k++) S.push(S[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
    const L = S[S.length - 1];
    return { L, pts, at(d) {
      d = Math.max(0, Math.min(L, d)); let k = 1; while (k < pts.length - 1 && d > S[k]) k++;
      const a = pts[k - 1], b = pts[k], l = Math.max(1e-6, S[k] - S[k - 1]), q = (d - S[k - 1]) / l;
      return { u: a[0] + (b[0] - a[0]) * q, v: a[1] + (b[1] - a[1]) * q, du: (b[0] - a[0]) / l, dv: (b[1] - a[1]) / l };
    } };
  };
  MAQ.COLONIAINVASION = { piezas: {}, poli };
  MAQ.PIEZAS.coloniainvasion = {
    orden: 9,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      // ---- los tonos (todos del estilo)
      const cPasto = tonos.campo.clone().lerp(tonos.verde, 0.35);
      const cSeco = cPasto.clone().lerp(tonos.arena, 0.38);
      const cTierra = tonos.arena.clone().lerp(lin(COL.tierra_media), 0.5).multiplyScalar(oscuro ? 0.95 : 0.9);
      const cCalle = tonos.calle.clone().lerp(cTierra, 0.45).multiplyScalar(0.86);
      const cHuella = cCalle.clone().multiplyScalar(0.8);
      const cCal = tonos.muro.clone().lerp(tonos.pavimento, 0.15).multiplyScalar(oscuro ? 1.0 : 1.04);
      const cOsc = tonos.asfalto.clone().lerp(tonos.linea, 0.1).multiplyScalar(oscuro ? 1.0 : 0.5);
      const cMetal = tonos.asfalto.clone().lerp(tonos.pavimento, 0.45);
      const cMadera = lin(COL.tierra_alta).lerp(lin(COL.tierra_media), 0.55).multiplyScalar(oscuro ? 0.75 : 0.85);
      const cConc = tonos.pavimento.clone().lerp(tonos.muro, 0.35);
      const cBlock = tonos.pavimento.clone().lerp(tonos.muro, 0.25).multiplyScalar(0.86);
      const cZinc = tonos.pavimento.clone().lerp(tonos.techo, 0.25).lerp(tonos.muro, 0.2);
      const cAsf = tonos.asfalto.clone().multiplyScalar(oscuro ? 1.0 : 0.92);
      const cBanq = tonos.pavimento.clone().lerp(tonos.muro, 0.2);
      const cProy = tonos.muro.clone().lerp(tonos.secundario, 0.14);
      const cZocalo = cProy.clone().lerp(cOsc, 0.35);
      const cPuerta = tonos.secundario.clone().lerp(cOsc, 0.45);
      const cCarton = tonos.arena.clone().lerp(lin(COL.tierra_alta), 0.4);
      const cPiedra = tonos.pavimento.clone().lerp(cOsc, 0.35);
      const cHumo = tonos.muro.clone().lerp(tonos.pavimento, 0.5);
      const cVidrio = noche ? lin(COL.luces).lerp(lin(COL.luz || COL.luces), 0.3) : tonos.agua.clone().lerp(tonos.linea, 0.3).multiplyScalar(0.72);
      const cFoco = lin(COL.luces);
      const LAM = [cZinc, cZinc.clone().multiplyScalar(0.84), cZinc.clone().lerp(lin(COL.tierra_media), 0.5), tonos.asfalto.clone().lerp(tonos.pavimento, 0.5)];
      const NYL = [tonos.asfalto.clone().multiplyScalar(oscuro ? 0.9 : 0.55), tonos.agua.clone().lerp(tonos.muro, 0.3), tonos.secundario.clone().lerp(tonos.muro, 0.25), tonos.medio.clone().lerp(tonos.muro, 0.3)];
      const MUROS = [tonos.muro.clone(), tonos.muro.clone().lerp(tonos.secundario, 0.25), tonos.muro.clone().lerp(lin(COL.costa), 0.3),
        tonos.muro.clone().lerp(lin(COL.tierra_alta), 0.3), tonos.muro.clone().lerp(tonos.medio, 0.22), tonos.muro.clone().lerp(tonos.bien, 0.2)];
      const ROPA = [tonos.mal.clone(), tonos.medio.clone(), tonos.bien.clone(), lin(COL.costa).multiplyScalar(0.85), tonos.secundario.clone()];
      const oct0 = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const oct1 = new THREE.OctahedronGeometry(1, 1).toNonIndexed().attributes.position.array;

      // ---- caras con la luz horneada (ref = hacia dónde es «afuera»)
      const cara = (acc, P, col, ref) => {
        const [A, B, , Dd] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [Dd[0] - A[0], Dd[1] - A[1], Dd[2] - A[2]];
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
          cara(acc, V, k === 0 && op.tope ? op.tope : col, m);
        });
      };
      const tubo = (acc, A, B, r, seg, col, tapa) => {
        const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
        let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
        const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
        const o = (t, rr) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
        for (let i = 0; i < seg; i++) {
          const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg;
          cara(acc, [S(A, o(t0, r)), S(A, o(t1, r)), S(B, o(t1, r)), S(B, o(t0, r))], col, o((t0 + t1) / 2, 1));
          if (tapa) cara(acc, [S(B, o(t0, r)), S(B, o(t1, r)), B, B], tapa, a);
        }
      };
      const gema = (acc, P, rx, ry, rz, rot, col, fino) => {
        const oct = fino ? oct1 : oct0, cr = Math.cos(rot), sr = Math.sin(rot), c = new THREE.Color();
        for (let i = 0; i < oct.length; i += 9) {
          const v = [];
          for (let j = 0; j < 9; j += 3) { const x = oct[i + j] * rx, y = Math.max(0, oct[i + j + 1]) * ry, z = oct[i + j + 2] * rz; v.push([P[0] + x * cr - z * sr, P[1] + y, P[2] + x * sr + z * cr]); }
          const e1 = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; c.copy(col).multiplyScalar(sombra(nx / n, Math.abs(ny / n), nz / n));
          const q = acc.pos.length / 3;
          for (const w of v) { acc.pos.push(w[0], w[1], w[2]); acc.col.push(c.r, c.g, c.b); }
          acc.idx.push(q, q + 1, q + 2);
        }
      };

      return piezas.map((p, np) => {
        const M = metros(1), D = p.D, H = D.H, VA = D.vA;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const base0 = ctx.suelo(p.x, p.y);
        const W = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const Dw = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const refE = (du, dv) => { const [a, b] = Dw(du, dv); return [a, 0, -b]; };
        const E = (u, v, h) => { const [x, y] = W(u, v); return [x, base0 + h * M, -y]; };
        const XW = (x, y, z) => E(x, z, y);
        const cw = (acc, u0, u1, v0, v1, h0, h1, col, op) => bx(acc, XW, Math.min(u0, u1), Math.max(u0, u1), h0, h1, Math.min(v0, v1), Math.max(v0, v1), col, op);
        const twu = (acc, u0, v0, h0, u1, v1, h1, rr, seg, col, tapa) => tubo(acc, E(u0, v0, h0), E(u1, v1, h1), rr * M, seg, col, tapa);
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const losa = (acc, u0, u1, v0, v1, h, cu, cv, colf) => {
          const nu = Math.max(1, Math.round((u1 - u0) / cu)), nv = Math.max(1, Math.round((v1 - v0) / cv)), l = sombra(0, 1, 0);
          for (let i = 0, k = 0; i < nu; i++) for (let j = 0; j < nv; j++, k++) {
            const a = u0 + (u1 - u0) * i / nu, b = u0 + (u1 - u0) * (i + 1) / nu, e = v0 + (v1 - v0) * j / nv, f = v0 + (v1 - v0) * (j + 1) / nv;
            const cc = colf((a + b) / 2, (e + f) / 2, k), q = acc.pos.length / 3;
            for (const [uu, vv] of [[a, e], [b, e], [b, f], [a, f]]) { const P = E(uu, vv, h); acc.pos.push(P[0], P[1], P[2]); acc.col.push(cc.r * l, cc.g * l, cc.b * l); }
            acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
        };
        const conLuz = (acc, v, fn) => { const d0 = acc.pos.length / 3; malla.marcarLuz(acc, d0, 0); fn(); malla.marcarLuz(acc, d0, v); };
        const lomaH = (u, v) => {
          const d = Math.hypot((u - D.uL) / D.RUl, (v - D.vL) / D.RVl); if (d >= 1) return 0;
          const c = Math.cos(0.5 * Math.PI * d); return D.alto * c * c;
        };
        const alt = (u, v) => { const [x, y] = W(u, v); return (ctx.altura(x, y) - base0) / M; };
        // el marco de un lote: a a lo ancho (u), b desde el frente (la calle) hacia adentro
        const LT = (lt) => {
          const U = (a) => lt.u + a, V = (b) => lt.v + lt.fv * (6 - b);
          return {
            U, V, P: (a, b, h) => E(U(a), V(b), h),
            box: (acc, a0, a1, b0, b1, h0, h1, col, op) => cw(acc, U(a0), U(a1), V(b0), V(b1), h0, h1, col, op),
            tubo: (acc, a0, b0, h0, a1, b1, h1, rr, seg, col, tapa) => twu(acc, U(a0), V(b0), h0, U(a1), V(b1), h1, rr, seg, col, tapa),
            dir: (da, db) => refE(da, -lt.fv * db),        // dirección (en la escena) hacia +a y +b
            uv: (a, b) => [U(a), V(b)],
            duv: (da, db) => [da, -lt.fv * db],
          };
        };
        const out = { id: p.id, p, M, W, Dw, E, ux, uy, H };

        // ================= EL SUELO: una malla de todo el bloque (la loma con el relieve que se pisa)
        const calles = p.calles, trans = p.trans, uFin = p.u_fin;
        const vTop = calles.length ? calles[0].v + 3.5 : D.vz1, vBot = calles.length ? calles[calles.length - 1].v - 3.5 : D.vz1;
        const NG = Math.round(clamp(p.L / 3, 60, 150)), NV = NG + 1, paso = p.L / NG;
        const gPos = new Float32Array(NV * NV * 3), gCol = new Float32Array(NV * NV * 3), gIdx = [];
        const cT = new THREE.Color(), lUp = sombra(0, 1, 0);
        for (let j = 0; j < NV; j++) for (let i = 0; i < NV; i++) {
          const u = -H + i * paso, v = -H + j * paso, k = j * NV + i;
          const [x, y] = W(u, v), z = ctx.altura(x, y) + 0.02 * M;
          gPos[k * 3] = x; gPos[k * 3 + 1] = z; gPos[k * 3 + 2] = -y;
          const e = 0.8, dhu = (lomaH(u + e, v) - lomaH(u - e, v)) / (2 * e), dhv = (lomaH(u, v + e) - lomaH(u, v - e)) / (2 * e);
          const dx = dhu * ux - dhv * uy, dy = dhu * uy + dhv * ux, nn = Math.hypot(dx, 1, dy);
          const l0 = sombra(-dx / nn, 1 / nn, dy / nn), l = Math.max(0.35, l0 + 1.2 * (l0 - lUp));
          cT.copy(cPasto).multiplyScalar(0.82 + 0.22 * ruido(u, v, 17, 11) + 0.08 * ruido(u, v, 4, 12));
          const dl = Math.hypot((u - D.uL) / D.RUl, (v - D.vL) / D.RVl);
          if (dl < 1.15) {
            cT.lerp(cSeco.clone().multiplyScalar(0.86 + 0.2 * ruido(u, v, 9, 13)), s3((1.15 - dl) / 0.3));
            const cal = s3((ruido(u, v, 7, 14) - 0.6) / 0.1) * s3((1 - dl) / 0.2);
            if (cal > 0) cT.lerp(cTierra.clone().multiplyScalar(0.95 + 0.1 * ruido(u, v, 2, 15)), cal * 0.8);
          }
          const kz = s3((u - (D.uz0 - 3)) / 3) * s3((uFin + 3 - u) / 3) * s3((v - (vBot - 2)) / 3) * s3((vTop + 2 - v) / 3);
          if (kz > 0) cT.lerp(cTierra.clone().multiplyScalar(0.9 + 0.12 * ruido(u, v, 5, 16)), kz);
          const kc = s3((v - (VA + 4)) / 2);
          if (kc > 0) cT.lerp(cBanq.clone().multiplyScalar(0.88 + 0.1 * ruido(u, v, 6, 17)), kc);
          gCol[k * 3] = cT.r * l; gCol[k * 3 + 1] = cT.g * l; gCol[k * 3 + 2] = cT.b * l;
        }
        for (let j = 0; j < NG; j++) for (let i = 0; i < NG; i++) { const a = j * NV + i; gIdx.push(a, a + 1, a + NV + 1, a, a + NV + 1, a + NV); }
        const geoS = new THREE.BufferGeometry();
        geoS.setAttribute("position", new THREE.BufferAttribute(gPos, 3)); geoS.setAttribute("color", new THREE.BufferAttribute(gCol, 3));
        geoS.setIndex(new THREE.BufferAttribute(new Uint32Array(gIdx), 1));
        const matS = malla.material({ desfase: 1 });
        const mS = new THREE.Mesh(geoS, matS); mS.frustumCulled = false; mS.renderOrder = 2; scene.add(mS);

        const lotesG = malla.nueva(), callesG = malla.nueva(), rayas = malla.nueva(), fijo = malla.nueva(), ciu = malla.nueva();
        const LUCES = [], charcos = [];
        // ---- las calles de tierra (con sus huellas), el camino y la vereda
        const tonoCalle = (u, v, k) => cCalle.clone().multiplyScalar(0.9 + 0.12 * ruido(u, v, 7, 21) + 0.04 * hz(k, 22));
        for (const c of calles) {
          losa(callesG, c.u0, c.u1, c.v - 3.5, c.v + 3.5, 0.08, 3, 3.5, tonoCalle);
          for (const dv of [-1.2, 1.2]) losa(rayas, c.u0, c.u1, c.v + dv - 0.22, c.v + dv + 0.22, 0.1, 6, 0.44, (u, v, k) => cHuella.clone().multiplyScalar(0.94 + 0.08 * hz(k, 23)));
        }
        for (const c of trans) losa(callesG, c.u - 3.5, c.u + 3.5, c.v0 - 3.5, c.v1 + 3.5, 0.075, 3.5, 3, tonoCalle);
        const UC = D.uc;
        losa(callesG, UC - 4, UC + 4, -H + 3, VA - 5, 0.085, 4, 3, tonoCalle);
        for (const du of [-1.5, 1.5]) losa(rayas, UC + du - 0.25, UC + du + 0.25, -H + 3, VA - 5, 0.105, 0.5, 6, (u, v, k) => cHuella.clone().multiplyScalar(0.92 + 0.08 * hz(k, 24)));
        // la vereda: una cinta de tierra pisada que se acuesta en el relieve
        const VER = p.vereda;
        const verG = malla.nueva();
        for (let k = 0; k + 1 < VER.length; k++) {
          const [a, b] = [VER[k], VER[k + 1]], dl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nu = -(b[1] - a[1]) / dl, nv = (b[0] - a[0]) / dl;
          const w = 0.85, pts = [[a[0] + nu * w, a[1] + nv * w], [b[0] + nu * w, b[1] + nv * w], [b[0] - nu * w, b[1] - nv * w], [a[0] - nu * w, a[1] - nv * w]];
          const cc = cTierra.clone().lerp(cCal, 0.18).multiplyScalar(0.92 + 0.1 * hz(k, 25)), l = sombra(0, 1, 0), q = verG.pos.length / 3;
          for (const [uu, vv] of pts) { const P = E(uu, vv, alt(uu, vv) + 0.09); verG.pos.push(P[0], P[1], P[2]); verG.col.push(cc.r * l, cc.g * l, cc.b * l); }
          verG.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        }

        // ---- los lotes: su tierra, las rayas de cal de los linderos y las estacas
        const LOTS = p.lotes.map((q, i) => ({ i, u: q[0], v: q[1], fv: q[2], tipo: q[3], s: q[4], c: q[5], vec: q[6], calle: q[7] }));
        LOTS.forEach((lt) => {
          const Q = LT(lt), tono = cTierra.clone().multiplyScalar(0.92 + 0.16 * hz(lt.i, 30)).lerp(cSeco, 0.22 + 0.2 * hz(lt.i, 31));
          const u0 = lt.u - 3, u1 = lt.u + 3, v0 = Math.min(Q.V(0), Q.V(12)), v1 = Math.max(Q.V(0), Q.V(12));
          losa(lotesG, u0, u1, v0, v1, 0.05, 3, 3, (u, v, k) => tono.clone().multiplyScalar(0.94 + 0.1 * ruido(u, v, 2.5, 32)));
          const lc = (a0, a1, b0, b1) => losa(rayas, Q.U(a0), Q.U(a1), Math.min(Q.V(b0), Q.V(b1)), Math.max(Q.V(b0), Q.V(b1)), 0.11, 6, 12, () => cCal);
          lc(-3.0, -2.84, 0.1, 11.95); lc(2.84, 3.0, 0.1, 11.95); lc(-3.0, 3.0, 11.84, 11.97);
          for (const a of [-2.92, 2.92]) {
            Q.box(fijo, a - 0.05, a + 0.05, 0.25, 0.35, 0.0, 0.6, cMadera);
            Q.box(fijo, a - 0.06, a + 0.06, 0.24, 0.36, 0.5, 0.62, cCal);
          }
        });
        // ---- el monte: matas y zacate alto donde no hay lotes, calles ni loma
        for (let k = 0; k < Math.round(p.L * 0.7); k++) {
          const u = -H + 3 + (p.L - 6) * hz(k, 33), v = -H + 3 + (VA - 8 + H - 3) * hz(k, 34);
          const enLotes = u > D.uz0 - 4 && u < uFin + 4 && v > vBot - 4 && v < vTop + 4, enCamino = Math.abs(u - UC) < 6;
          const dl = Math.hypot((u - D.uL) / D.RUl, (v - D.vL) / D.RVl);
          if (enLotes || enCamino || dl < 1.0 || VER.some((q) => Math.hypot(q[0] - u, q[1] - v) < 3)) continue;
          const c = cPasto.clone().lerp(cSeco, 0.4 * hz(k, 35)).multiplyScalar(0.62 + 0.25 * hz(k, 36)), rr = 0.6 + 1.1 * hz(k, 37);
          gema(fijo, E(u, v, 0.02), rr * 1.2 * M, rr * (0.7 + 0.5 * hz(k, 38)) * M, rr * M, hz(k, 39) * 3, c, hz(k, 40) < 0.3);
        }
        // ---- los postes de luz de madera: en las calles de fila y en el camino
        const poste = (u, v, su, sv) => {
          twu(fijo, u, v, 0, u, v, 7.2, 0.13, 7, cMadera, cMadera);
          twu(fijo, u - sv * 0.8, v + su * 0.8, 6.8, u + sv * 0.8, v - su * 0.8, 6.8, 0.05, 4, cMadera, null);
          twu(fijo, u, v, 6.4, u + su * 1.5, v + sv * 1.5, 6.95, 0.04, 4, cMetal, null);
          cw(fijo, u + su * 1.7 - 0.25, u + su * 1.7 + 0.25, v + sv * 1.7 - 0.16, v + sv * 1.7 + 0.16, 6.75, 7.0, cOsc);
          LUCES.push([E(u + su * 1.7, v + sv * 1.7, 6.7), 0.85]); charcos.push([u + su * 2.4, v + sv * 2.4, 6.5]);
        };
        calles.forEach((c, k) => { for (let u = c.u0 + 12 + 6 * (k % 2); u < c.u1 - 4; u += 30) poste(u, c.v + 4.1, 0, -1); });
        for (let v = vBot - 10; v < VA - 12; v += 34) poste(UC + 4.7, v, -1, 0);

        // ================= LA CIUDAD al fondo: banqueta, avenida, edificios en dos filas
        losa(callesG, -H, H, VA - 5, VA + 5, 0.09, 8, 5, (u, v, k) => cAsf.clone().multiplyScalar(0.94 + 0.08 * ruido(u, v, 9, 40)));
        for (let u = -H + 2; u < H - 4; u += 9) losa(rayas, u, u + 4, VA - 0.12, VA + 0.12, 0.115, 4, 0.24, () => cCal);
        cw(ciu, -H, H, VA + 5, VA + 8, 0, 0.18, cBanq, { tope: cBanq.clone().multiplyScalar(1.04) });
        for (const [a0, a1] of [[-H, UC - 4], [UC + 4, H]]) cw(ciu, a0, a1, VA - 7.2, VA - 5, 0, 0.12, cBanq.clone().multiplyScalar(0.95));
        const huecos = [UC]; for (let u = UC + 88; u < H - 20; u += 88) huecos.push(u);
        const enHueco = (u0, u1) => huecos.some((g) => u1 > g - 6 && u0 < g + 6);
        for (const g of huecos) losa(callesG, g - 5, g + 5, VA + 5, H, 0.09, 5, 6, (u, v, k) => cAsf.clone().multiplyScalar(0.92 + 0.08 * hz(k, 41)));
        const ventana = (acc, P, col, ref, on) => conLuz(acc, on ? 1 : 0, () => cara(acc, P, col, ref));
        const edif = (u0, u1, v0, v1, pisos, i, cara0) => {
          const hh = pisos * 3.0 + 0.4, cM = MUROS[Math.floor(hz(i, 42) * MUROS.length) % MUROS.length].clone().multiplyScalar(0.9 + 0.14 * hz(i, 43));
          cw(ciu, u0, u1, v0, v1, 0, hh, cM, { tope: cConc.clone().multiplyScalar(0.95) });
          if (pisos >= 2) {
            for (const [a0, a1, b0, b1] of [[u0, u1, v0, v0 + 0.2], [u0, u1, v1 - 0.2, v1], [u0, u0 + 0.2, v0, v1], [u1 - 0.2, u1, v0, v1]])
              cw(ciu, a0, a1, b0, b1, hh, hh + 0.7, cM.clone().multiplyScalar(0.92));
            if (hz(i, 44) < 0.5) { const tu = u0 + 1.5 + (u1 - u0 - 3) * hz(i, 45), tv = (v0 + v1) / 2; twu(ciu, tu, tv, hh, tu, tv, hh + 1.1, 0.55, 12, cOsc.clone().lerp(cMetal, 0.4), cOsc); }
          } else {
            cara(ciu, [E(u0 - 0.3, v0 - 0.4, hh + 0.5), E(u1 + 0.3, v0 - 0.4, hh + 0.5), E(u1 + 0.3, v1 + 0.3, hh + 0.05), E(u0 - 0.3, v1 + 0.3, hh + 0.05)], LAM[Math.floor(hz(i, 46) * 3)], [0, 1, 0]);
          }
          if (!cara0) return;
          const ext = refE(0, -1), w = u1 - u0, nw = Math.max(1, Math.floor((w - 1) / 3));
          for (let f = 0; f < pisos; f++) for (let n = 0; n < nw; n++) {
            const a = u0 + (w - nw * 3) / 2 + n * 3 + 0.75, h0 = f * 3 + 0.9, h1 = h0 + 1.4;
            if (f === 0 && n === 0 && hz(i, 47) < 0.55) {
              cara(ciu, [E(a - 0.3, v0 - 0.03, 0.18), E(a + 2.3, v0 - 0.03, 0.18), E(a + 2.3, v0 - 0.03, 2.6), E(a - 0.3, v0 - 0.03, 2.6)], cMetal.clone().multiplyScalar(0.85), ext);
              continue;
            }
            cara(ciu, [E(a - 0.1, v0 - 0.02, h0 - 0.1), E(a + 1.6, v0 - 0.02, h0 - 0.1), E(a + 1.6, v0 - 0.02, h1 + 0.1), E(a - 0.1, v0 - 0.02, h1 + 0.1)], cM.clone().multiplyScalar(0.72), ext);
            ventana(ciu, [E(a, v0 - 0.05, h0), E(a + 1.5, v0 - 0.05, h0), E(a + 1.5, v0 - 0.05, h1), E(a, v0 - 0.05, h1)], cVidrio, ext, noche && hz(i * 31 + f * 7 + n, 48) < 0.6);
          }
        };
        {
          let u = -H + 1, i = 0;
          const vf = VA + 8.6;
          while (u < H - 6) {
            const w = 8 + 8 * hz(i, 50), u1 = Math.min(H - 1, u + w);
            if (!enHueco(u, u1) && u1 - u > 5) {
              const d1 = 10 + 5 * hz(i, 51);
              edif(u, u1 - 0.6, vf, vf + d1, 1 + Math.floor(3.4 * hz(i, 52)), i, true);
              const vb = vf + d1 + 1.2;
              if (H - 1 - vb > 7) edif(u + 0.4, u1 - 1, vb, H - 1, 2 + Math.floor(4.5 * hz(i, 53)), i + 500, true);
            }
            u = u1 + (enHueco(u, u1) ? 0.2 : 0.4); i++;
          }
        }
        // postes de metal de la avenida (del lado de la ciudad)
        for (let u = -H + 10; u < H - 6; u += 28) {
          if (enHueco(u - 1, u + 1)) continue;
          twu(ciu, u, VA + 5.6, 0.18, u, VA + 5.6, 8.2, 0.09, 8, cMetal, cMetal);
          twu(ciu, u, VA + 5.6, 8.0, u, VA + 3.2, 8.4, 0.05, 4, cMetal, null);
          cw(ciu, u - 0.3, u + 0.3, VA + 2.8, VA + 3.4, 8.2, 8.45, cOsc);
          LUCES.push([E(u, VA + 3.1, 8.15), 1.0]); charcos.push([u, VA + 2.4, 8]);
        }

        // ================= las mallas fijas
        const matLot = malla.material({ desfase: 2 }), matCal = malla.material({ desfase: 4 }), matCalles = malla.material({ desfase: 3 });
        malla.poner(lotesG, matLot, 2); malla.poner(callesG, matCalles, 3); malla.poner(rayas, matCal, 3); malla.poner(verG, matCalles, 3);
        const matF = malla.material({ desfase: 1 }); malla.poner(fijo, matF, 3);
        const matCiu = malla.material({ desfase: 1, luz: true }); malla.encender(matCiu, noche ? 1 : 0);
        malla.marcarLuz(ciu, ciu.pos.length / 3, 0);
        malla.poner(ciu, matCiu, 3);

        // ================= lo que sube o se cambia: cada casa o champa es su propia malla (crece en y desde su pie)
        const matG = malla.material({ desfase: 1, luz: true }); malla.encender(matG, noche ? 1 : 0);
        const parte = (acc, lt) => {
          const P0 = E(lt.u, lt.v, 0);
          for (let k = 0; k < acc.pos.length; k += 3) { acc.pos[k] -= P0[0]; acc.pos[k + 1] -= P0[1]; acc.pos[k + 2] -= P0[2]; }
          if (!acc.luz) malla.marcarLuz(acc, 0, 0);
          malla.marcarLuz(acc, acc.pos.length / 3, 0);
          const m = new THREE.Mesh(malla.geometria(acc), matG); m.frustumCulled = false; m.renderOrder = 3;
          m.position.set(P0[0], P0[1], P0[2]); m.visible = false; scene.add(m); return m;
        };
        // ---- la casa del PROYECTO: la misma en cada lote (sin azar)
        const casaP = (lt) => {
          const g = malla.nueva(), Q = LT(lt);
          const a0 = -2.3, a1 = 2.3, b0 = 2.4, b1 = 9.4, hm = 2.55, hc = hm + 1.05, bm = (b0 + b1) / 2;
          Q.box(g, a0 - 0.07, a1 + 0.07, b0 - 0.07, b1 + 0.07, 0, 0.4, cZocalo);
          Q.box(g, a0, a1, b0, b1, 0.4, hm, cProy);
          for (const aa of [a0, a1]) cara(g, [Q.P(aa, b0, hm), Q.P(aa, b1, hm), Q.P(aa, bm, hc), Q.P(aa, bm, hc)], cProy.clone().multiplyScalar(0.96), Q.dir(aa < 0 ? -1 : 1, 0));
          for (const bA of [b0 - 0.5, b1 + 0.5]) {
            cara(g, [Q.P(a0 - 0.22, bA, hm - 0.14), Q.P(a1 + 0.22, bA, hm - 0.14), Q.P(a1 + 0.22, bm, hc + 0.04), Q.P(a0 - 0.22, bm, hc + 0.04)], cZinc.clone().multiplyScalar(bA < bm ? 1.0 : 0.9), [0, 1, 0]);
            for (let q = 1; q < 9; q++) { const aq = a0 - 0.22 + (a1 - a0 + 0.44) * q / 9; Q.tubo(g, aq, bA, hm - 0.12, aq, bm, hc + 0.06, 0.03, 4, cZinc.clone().multiplyScalar(0.74), null); }
          }
          Q.tubo(g, a0 - 0.22, bm, hc + 0.06, a1 + 0.22, bm, hc + 0.06, 0.08, 6, cZinc.clone().multiplyScalar(0.82), null);
          const ext = Q.dir(0, -1), fp = b0 - 0.03;
          cara(g, [Q.P(-0.55, fp, 0.4), Q.P(0.55, fp, 0.4), Q.P(0.55, fp, 2.4), Q.P(-0.55, fp, 2.4)], cProy.clone().multiplyScalar(0.7), ext);
          cara(g, [Q.P(-0.45, fp - 0.02, 0.4), Q.P(0.45, fp - 0.02, 0.4), Q.P(0.45, fp - 0.02, 2.3), Q.P(-0.45, fp - 0.02, 2.3)], cPuerta, ext);
          for (const [w0, w1] of [[-1.95, -0.9], [0.9, 1.95]]) {
            cara(g, [Q.P(w0 - 0.1, fp, 1.0), Q.P(w1 + 0.1, fp, 1.0), Q.P(w1 + 0.1, fp, 2.15), Q.P(w0 - 0.1, fp, 2.15)], cConc, ext);
            ventana(g, [Q.P(w0, fp - 0.02, 1.1), Q.P(w1, fp - 0.02, 1.1), Q.P(w1, fp - 0.02, 2.05), Q.P(w0, fp - 0.02, 2.05)], cVidrio, ext, noche && hz(lt.i, 60) < 0.85);
          }
          Q.box(g, -0.9, 0.9, b0 - 1.0, b0, 0, 0.2, cConc);
          return parte(g, lt);
        };
        // ---- una pared de champa entre dos palos: lámina, madera, nylon o cartón (ref: hacia afuera)
        const pared = (acc, Q, A, B, hA, hB, mat, k, ref) => {
          const [a0, b0] = A, [a1, b1] = B, h0 = 0.04, L0 = Math.hypot(a1 - a0, b1 - b0) || 1;
          const nA = ref[0], nB = ref[1], out2 = (a, b, h, d) => Q.P(a + nA * d, b + nB * d, h), rf = Q.dir(nA, nB);
          if (mat === 0 || mat === 3) {
            const col = mat === 0 ? LAM[k % LAM.length].clone().multiplyScalar(0.9 + 0.15 * hz(k, 70)) : cCarton.clone().multiplyScalar(0.9 + 0.15 * hz(k, 71));
            cara(acc, [Q.P(a0, b0, h0), Q.P(a1, b1, h0), Q.P(a1, b1, hB), Q.P(a0, b0, hA)], col, rf);
            if (mat === 0) {
              const nr = Math.max(2, Math.round(L0 / 0.5));
              for (let q = 1; q < nr; q++) {
                const f = q / nr, a = a0 + (a1 - a0) * f, b = b0 + (b1 - b0) * f, hT = hA + (hB - hA) * f, da = (a1 - a0) / L0 * 0.03, db = (b1 - b0) / L0 * 0.03;
                cara(acc, [out2(a - da, b - db, h0, 0.025), out2(a + da, b + db, h0, 0.025), out2(a + da, b + db, hT, 0.025), out2(a - da, b - db, hT, 0.025)], col.clone().multiplyScalar(0.72), rf);
              }
            } else {
              const f0 = 0.2 + 0.4 * hz(k, 72), f1 = f0 + 0.3, hP0 = 0.5 + 0.4 * hz(k, 73), hP1 = hP0 + 0.7;
              cara(acc, [out2(a0 + (a1 - a0) * f0, b0 + (b1 - b0) * f0, hP0, 0.02), out2(a0 + (a1 - a0) * f1, b0 + (b1 - b0) * f1, hP0, 0.02),
                out2(a0 + (a1 - a0) * f1, b0 + (b1 - b0) * f1, hP1, 0.02), out2(a0 + (a1 - a0) * f0, b0 + (b1 - b0) * f0, hP1, 0.02)], LAM[1].clone().multiplyScalar(0.9), rf);
            }
          } else if (mat === 1) {
            cara(acc, [Q.P(a0, b0, h0), Q.P(a1, b1, h0), Q.P(a1, b1, hB), Q.P(a0, b0, hA)], cOsc.clone().multiplyScalar(0.8), rf);
            const n = 5;
            for (let q = 0; q < n; q++) {
              const c = cMadera.clone().multiplyScalar(0.78 + 0.3 * hz(k * 11 + q, 74));
              const z0 = h0 + (Math.min(hA, hB) - h0) * q / n, z1 = h0 + (Math.min(hA, hB) - h0) * (q + 0.86) / n;
              const zA1 = q === n - 1 ? hA : z1, zB1 = q === n - 1 ? hB : z1;
              cara(acc, [out2(a0, b0, z0, 0.03), out2(a1, b1, z0, 0.03), out2(a1, b1, zB1, 0.03), out2(a0, b0, zA1, 0.03)], c, rf);
            }
          } else {
            const col = NYL[(k + Math.floor(hz(k, 75) * 4)) % NYL.length], sag = 0.08 + 0.06 * hz(k, 76), hm = (h0 + Math.min(hA, hB)) / 2;
            cara(acc, [out2(a0, b0, h0, 0.01), out2(a1, b1, h0, 0.01), out2(a1, b1, hm, sag), out2(a0, b0, hm, sag)], col, rf);
            cara(acc, [out2(a0, b0, hm, sag), out2(a1, b1, hm, sag), out2(a1, b1, hB, 0.01), out2(a0, b0, hA, 0.01)], col.clone().multiplyScalar(1.06), rf);
          }
        };
        // ---- la CHAMPA de un lote baldío: palos (su malla) y cuerpo (paredes, techo y lo de afuera)
        const champa = (lt) => {
          const i = lt.i, pal = malla.nueva(), cue = malla.nueva(), Q = LT(lt);
          const wa = 3.3 + 1.3 * hz(i, 11), db = 3.0 + 1.5 * hz(i, 12);
          const a0 = -2.55 + (5.1 - wa) * hz(i, 13), a1 = a0 + wa, b0 = 1.6 + 1.8 * hz(i, 14), b1 = b0 + db;
          const hf = 2.1 + 0.35 * hz(i, 15), hb = hf - 0.3 - 0.2 * hz(i, 16), hR = (b) => hf + (hb - hf) * (b - b0) / db;
          const aw = 0.8, ad = a0 + 0.35 + (wa - 1.15 - aw + 0.8) * hz(i, 17) * 0.8, ac = (a0 + a1) / 2, bc = (b0 + b1) / 2;
          const postes = [[a0, b0], [a1, b0], [a1, b1], [a0, b1], [ad, b0], [ad + aw, b0]];
          if (wa > 4) postes.push([ac, b1]);
          postes.forEach(([a, b], k) => {
            const c = cMadera.clone().multiplyScalar(0.78 + 0.32 * hz(i * 7 + k, 18)), la = 0.05 * (hz(i * 7 + k, 19) - 0.5);
            Q.tubo(pal, a, b, 0, a + la, b + la, hR(b) + 0.1 + 0.08 * hz(i * 7 + k, 20), 0.06, 5, c, cMadera);
          });
          const mats = [0, 1, 2, 3].map((k) => { const x = hz(i * 5 + k, 21); return x < 0.42 ? 0 : x < 0.64 ? 1 : x < 0.86 ? 2 : 3; });
          // frente (con el hueco de la puerta), derecha, fondo, izquierda
          pared(cue, Q, [a0, b0], [ad, b0], hf, hf, mats[0], i * 5, [0, -1]);
          pared(cue, Q, [ad + aw, b0], [a1, b0], hf, hf, mats[0], i * 5, [0, -1]);
          cara(cue, [Q.P(ad, b0, 1.95), Q.P(ad + aw, b0, 1.95), Q.P(ad + aw, b0, hf), Q.P(ad, b0, hf)], LAM[0], Q.dir(0, -1));
          pared(cue, Q, [a1, b0], [a1, b1], hf, hb, mats[1], i * 5 + 1, [1, 0]);
          pared(cue, Q, [a1, b1], [a0, b1], hb, hb, mats[2], i * 5 + 2, [0, 1]);
          pared(cue, Q, [a0, b1], [a0, b0], hb, hf, mats[3], i * 5 + 3, [-1, 0]);
          // adentro, oscuro (y de noche, a veces, un foco)
          conLuz(cue, noche && hz(i, 22) < 0.45 ? 1 : 0, () => cara(cue, [Q.P(ad - 0.1, b0 + 0.6, 0.04), Q.P(ad + aw + 0.1, b0 + 0.6, 0.04), Q.P(ad + aw + 0.1, b0 + 0.6, 1.95), Q.P(ad - 0.1, b0 + 0.6, 1.95)],
            noche && hz(i, 22) < 0.45 ? cFoco.clone().multiplyScalar(0.75) : cOsc.clone().multiplyScalar(0.6), Q.dir(0, -1)));
          if (hz(i, 23) < 0.35) cara(cue, [Q.P(ad, b0 - 0.02, 0.15), Q.P(ad + aw * 0.6, b0 - 0.02, 0.15), Q.P(ad + aw * 0.6, b0 - 0.02, 1.95), Q.P(ad, b0 - 0.02, 1.95)], NYL[Math.floor(hz(i, 24) * 4) % 4], Q.dir(0, -1));
          // el techo: dos láminas (la segunda encima) con sus costillas y piedras
          const am = a0 + wa * (0.45 + 0.1 * hz(i, 25)), bA = b0 - 0.4, bB = b1 + 0.3, hT = (b) => hR(b) + 0.08;
          [[a0 - 0.3, am + 0.1, 0], [am - 0.1, a1 + 0.3, 0.03]].forEach(([s0, s1, dz], k) => {
            const col = LAM[(Math.floor(hz(i, 26 + k) * 4)) % 4].clone().multiplyScalar(0.92 + 0.12 * hz(i, 28 + k));
            cara(cue, [Q.P(s0, bA, hT(bA) + dz), Q.P(s1, bA, hT(bA) + dz), Q.P(s1, bB, hT(bB) + dz), Q.P(s0, bB, hT(bB) + dz)], col, [0, 1, 0]);
            for (let q = 1; q < 5; q++) { const aq = s0 + (s1 - s0) * q / 5; Q.tubo(cue, aq, bA, hT(bA) + dz + 0.015, aq, bB, hT(bB) + dz + 0.015, 0.025, 3, col.clone().multiplyScalar(0.75), null); }
          });
          for (let q = 0, nq = 2 + Math.floor(2 * hz(i, 30)); q < nq; q++) {
            const a = a0 + wa * (0.15 + 0.7 * hz(i * 3 + q, 31)), b = b0 + db * (0.15 + 0.7 * hz(i * 3 + q, 32));
            gema(cue, Q.P(a, b, hT(b) + 0.04), 0.2 * M, 0.16 * M, 0.17 * M, hz(i, 33 + q) * 3, cPiedra.clone().multiplyScalar(0.85 + 0.25 * hz(i * 3 + q, 36)));
          }
          if (hz(i, 37) < 0.3) {   // un nylon sobre el techo que cuelga por un lado
            const col = NYL[Math.floor(hz(i, 38) * 4) % 4], s0 = a0 + wa * 0.3, s1 = a1 + 0.32;
            cara(cue, [Q.P(s0, bA + 0.5, hT(bA + 0.5) + 0.07), Q.P(s1, bA + 0.5, hT(bA + 0.5) + 0.07), Q.P(s1, bB - 0.4, hT(bB - 0.4) + 0.07), Q.P(s0, bB - 0.4, hT(bB - 0.4) + 0.07)], col, [0, 1, 0]);
            cara(cue, [Q.P(s1, bA + 0.5, hT(bA + 0.5) + 0.07), Q.P(s1, bB - 0.4, hT(bB - 0.4) + 0.07), Q.P(s1 + 0.05, bB - 0.4, hT(bB - 0.4) - 0.7), Q.P(s1 + 0.05, bA + 0.5, hT(bA + 0.5) - 0.7)], col.clone().multiplyScalar(0.92), Q.dir(1, 0));
          }
          // afuera: fogón (con su brasa de noche), tonel, cerco de palos, tendedero
          let fog = null;
          if (hz(i, 39) < 0.42) {
            const af = a1 < 1.9 ? a1 + 0.65 : a0 > -1.9 ? a0 - 0.65 : ac, bf = af === ac ? b0 - 0.9 : b0 + 0.8;
            for (let q = 0; q < 3; q++) { const an = q * TAU / 3 + hz(i, 40); gema(cue, Q.P(af + 0.22 * Math.cos(an), bf + 0.22 * Math.sin(an), 0.03), 0.13 * M, 0.14 * M, 0.12 * M, an, cPiedra); }
            Q.box(cue, af - 0.24, af + 0.24, bf - 0.24, bf + 0.24, 0.17, 0.2, cOsc);
            conLuz(cue, noche ? 1 : 0, () => cara(cue, [Q.P(af - 0.12, bf - 0.12, 0.08), Q.P(af + 0.12, bf - 0.12, 0.08), Q.P(af + 0.12, bf + 0.12, 0.08), Q.P(af - 0.12, bf + 0.12, 0.08)], noche ? cFoco : cOsc, [0, 1, 0]));
            fog = [af, bf];
          }
          if (hz(i, 41) < 0.45) {
            const at = a0 + 0.35 > -2.6 ? a0 + 0.35 : a1 - 0.35, bt = b0 - 0.45, c = hz(i, 42) < 0.6 ? tonos.agua.clone().lerp(tonos.muro, 0.25) : cMetal;
            Q.tubo(cue, at, bt, 0, at, bt, 0.88, 0.28, 10, c, c.clone().multiplyScalar(0.8));
          }
          if (hz(i, 43) < 0.38) {
            const ae = ad + aw / 2;
            for (let a = -2.8; a <= 2.81; a += 0.7) {
              if (Math.abs(a - ae) < 0.7) continue;
              Q.box(cue, a - 0.04, a + 0.04, 0.32, 0.4, 0, 1.0 + 0.15 * hz(i * 13 + Math.round(a * 10), 44), cMadera.clone().multiplyScalar(0.75 + 0.3 * hz(i * 13 + Math.round(a * 10), 45)));
            }
            for (const h of [0.45, 0.85]) {
              Q.tubo(cue, -2.8, 0.36, h, ae - 0.7, 0.36, h, 0.012, 3, cMetal, null);
              Q.tubo(cue, ae + 0.7, 0.36, h, 2.8, 0.36, h, 0.012, 3, cMetal, null);
            }
          }
          if (hz(i, 46) < 0.3 && b1 < 10.4) {
            const bt = (b1 + 11.8) / 2, ta = -2.2, tb = 2.2;
            for (const a of [ta, tb]) Q.box(cue, a - 0.04, a + 0.04, bt - 0.04, bt + 0.04, 0, 1.7, cMadera);
            Q.tubo(cue, ta, bt, 1.62, tb, bt, 1.62, 0.012, 3, cMetal, null);
            for (let q = 0; q < 3; q++) {
              const a = ta + 0.5 + q * 1.2 + 0.3 * hz(i * 3 + q, 47), c = ROPA[Math.floor(hz(i * 3 + q, 48) * ROPA.length) % ROPA.length];
              cara(cue, [Q.P(a, bt, 1.0), Q.P(a + 0.55, bt, 1.0), Q.P(a + 0.55, bt, 1.6), Q.P(a, bt, 1.6)], c, Q.dir(0, -1));
            }
          }
          return { pal: parte(pal, lt), cue: parte(cue, lt), ch: { a0, a1, b0, b1, ad, aw, fog } };
        };
        // ---- la CASITA DE BLOCK que reemplaza a una champa (consolidar)
        const casita = (lt) => {
          const i = lt.i, g = malla.nueva(), Q = LT(lt);
          const wa = 4.4 + 0.9 * hz(i, 81), db = 4.8 + 1.8 * hz(i, 82);
          const a0 = clamp(-wa / 2 + (hz(i, 83) - 0.5) * (5.5 - wa), -2.75, 2.75 - wa), a1 = a0 + wa;
          const b0 = 1.0 + 1.2 * hz(i, 84), b1 = b0 + db, hm = 2.45 + 0.25 * hz(i, 85);
          const pint = hz(i, 86) < 0.35, cM = pint ? MUROS[Math.floor(hz(i, 87) * MUROS.length) % MUROS.length].clone() : cBlock.clone().multiplyScalar(0.92 + 0.12 * hz(i, 88));
          Q.box(g, a0, a1, b0, b1, 0, hm - 0.2, cM);
          for (const [a, b] of [[a0, b0], [a1, b0], [a1, b1], [a0, b1]]) Q.box(g, a - 0.12, a + 0.12, b - 0.12, b + 0.12, 0, hm, cConc);
          Q.box(g, a0 - 0.05, a1 + 0.05, b0 - 0.05, b1 + 0.05, hm - 0.22, hm, cConc);
          const ext = Q.dir(0, -1), fp = b0 - 0.015;
          if (!pint) for (let h = 0.4; h < hm - 0.3; h += 0.4) {
            cara(g, [Q.P(a0 + 0.12, fp, h), Q.P(a1 - 0.12, fp, h), Q.P(a1 - 0.12, fp, h + 0.03), Q.P(a0 + 0.12, fp, h + 0.03)], cM.clone().multiplyScalar(0.8), ext);
            for (const aa of [a0 - 0.015, a1 + 0.015]) cara(g, [Q.P(aa, b0 + 0.12, h), Q.P(aa, b1 - 0.12, h), Q.P(aa, b1 - 0.12, h + 0.03), Q.P(aa, b0 + 0.12, h + 0.03)], cM.clone().multiplyScalar(0.8), Q.dir(aa < a0 ? -1 : 1, 0));
          }
          const bA = b0 - 0.4, bB = b1 + 0.2, hT = (b) => hm + 0.42 - 0.34 * (b - bA) / (bB - bA), col = LAM[hz(i, 89) < 0.5 ? 0 : 2];
          cara(g, [Q.P(a0 - 0.2, bA, hT(bA)), Q.P(a1 + 0.2, bA, hT(bA)), Q.P(a1 + 0.2, bB, hT(bB)), Q.P(a0 - 0.2, bB, hT(bB))], col, [0, 1, 0]);
          for (let q = 1; q < 7; q++) { const aq = a0 - 0.2 + (wa + 0.4) * q / 7; Q.tubo(g, aq, bA, hT(bA) + 0.015, aq, bB, hT(bB) + 0.015, 0.025, 3, col.clone().multiplyScalar(0.75), null); }
          const ad = hz(i, 90) < 0.5 ? a0 + 0.5 : a1 - 1.4, aw0 = ad < 0 ? ad + 1.5 : a0 + 0.5;
          cara(g, [Q.P(ad, fp - 0.02, 0.02), Q.P(ad + 0.9, fp - 0.02, 0.02), Q.P(ad + 0.9, fp - 0.02, 2.1), Q.P(ad, fp - 0.02, 2.1)], cPuerta.clone().lerp(cMetal, 0.3 * hz(i, 91)), ext);
          if (aw0 + 1.1 < a1 - 0.2 && Math.abs(aw0 - ad) > 1.0) {
            cara(g, [Q.P(aw0 - 0.08, fp - 0.01, 0.9), Q.P(aw0 + 1.18, fp - 0.01, 0.9), Q.P(aw0 + 1.18, fp - 0.01, 2.0), Q.P(aw0 - 0.08, fp - 0.01, 2.0)], cConc, ext);
            ventana(g, [Q.P(aw0, fp - 0.03, 0.98), Q.P(aw0 + 1.1, fp - 0.03, 0.98), Q.P(aw0 + 1.1, fp - 0.03, 1.92), Q.P(aw0, fp - 0.03, 1.92)], cVidrio, ext, noche && hz(i, 92) < 0.7);
            for (let q = 1; q < 4; q++) Q.tubo(g, aw0 + 1.1 * q / 4, fp - 0.06, 0.98, aw0 + 1.1 * q / 4, fp - 0.06, 1.92, 0.016, 3, cOsc, null);
          }
          if (hz(i, 93) < 0.4) for (const [a, b] of [[a0, b0], [a1, b0], [a1, b1], [a0, b1]]) for (const d of [-0.05, 0.05]) Q.tubo(g, a + d, b, hm, a + d, b, hm + 0.75, 0.018, 3, cMetal.clone().lerp(cMadera, 0.4), null);
          if (hz(i, 94) < 0.28) { const at = a0 + wa * 0.7, bt = b1 - 1.0; Q.box(g, at - 0.5, at + 0.5, bt - 0.5, bt + 0.5, hT(bt), hT(bt) + 0.15, cConc); Q.tubo(g, at, bt, hT(bt) + 0.15, at, bt, hT(bt) + 1.05, 0.45, 12, cOsc.clone().lerp(cMetal, 0.3), cOsc); }
          return parte(g, lt);
        };
        const PROY = [], CHAMPAS = [];
        LOTS.forEach((lt) => {
          if (lt.tipo === 0) PROY.push({ m: casaP(lt), s: lt.s });
          else {
            const c = champa(lt);
            CHAMPAS.push({ lt, s: lt.s, cc: lt.c, pal: c.pal, cue: c.cue, ch: c.ch, casa: lt.c >= 0 ? casita(lt) : null, kb: 0, kc: 0 });
          }
        });
        Object.assign(out, { PROY, CHAMPAS, LOTS, matG, mats: [matS, matLot, matF, matCiu, matG, matCalles] });

        // ================= la gente (flotas de objetos articulados; la mujer con el objeto mujer)
        const PG = 1.25, VEL = 1.05;
        const cBulto = tonos.secundario.clone().lerp(tonos.muro, 0.45), cBulto2 = tonos.medio.clone().lerp(tonos.muro, 0.4);
        const ADJ = {
          HB: [{ geo: new THREE.SphereGeometry(0.27, 10, 8).scale(1.15, 0.72, 0.85).translate(-0.04, 1.63, 0.2), color: cBulto, grupo: "torso" },
            { geo: new THREE.SphereGeometry(0.09, 6, 5).translate(0.12, 1.75, 0.2), color: cBulto.clone().multiplyScalar(0.8), grupo: "torso" }],
          HP: [0, 1, 2].map((k) => ({ geo: new THREE.CylinderGeometry(0.035, 0.035, 2.7, 5).rotateZ(-1.32).translate(0.05, 1.6 + 0.05 * k, 0.17 + 0.05 * k), color: cMadera.clone().multiplyScalar(0.85 + 0.1 * k), grupo: "torso" })),
          HL: [{ geo: new THREE.BoxGeometry(1.75, 0.03, 0.72).translate(0.05, 1.86, 0), color: cZinc, grupo: "cabeza" },
            { geo: new THREE.BoxGeometry(1.75, 0.03, 0.05).translate(0.05, 1.885, -0.18), color: cZinc.clone().multiplyScalar(0.75), grupo: "cabeza" },
            { geo: new THREE.BoxGeometry(1.75, 0.03, 0.05).translate(0.05, 1.885, 0.18), color: cZinc.clone().multiplyScalar(0.75), grupo: "cabeza" }],
          MB: [{ geo: new THREE.SphereGeometry(0.29, 10, 8).scale(0.7, 0.95, 1.0).translate(-0.27, 1.18, 0), color: cBulto2, grupo: "torso" },
            { geo: new THREE.BoxGeometry(0.04, 0.05, 0.42).translate(0.12, 1.4, 0), color: cBulto2.clone().multiplyScalar(0.8), grupo: "torso" }],
        };
        const cnt = { HB: 0, HP: 0, HL: 0, MB: 0, N: 0, V: 0, VM: 0 };
        const toma = (fl, k) => ({ fl, i: cnt[fl]++, k: k || 1 });
        const hombre = (g, kk) => { const x = hz(g, kk); return x < 0.45 ? "HB" : x < 0.72 ? "HP" : "HL"; };
        const familia = (g, k0, conCarga) => {
          const m = [Object.assign(toma(conCarga ? hombre(g, k0) : "HB"), { off: 0, lat: -0.42 })];
          if (hz(g, k0 + 1) < 0.85) m.push(Object.assign(toma("MB"), { off: 0.9, lat: 0.4 }));
          const nk = hz(g, k0 + 2) < 0.3 ? 0 : hz(g, k0 + 2) < 0.78 ? 1 : 2;
          for (let j = 0; j < nk; j++) m.push(Object.assign(toma("N", 0.6), { off: 1.9 + 0.85 * j, lat: j ? -0.3 : 0.3 }));
          return m;
        };
        // las familias que llegan: del fondo de la ciudad, por el camino, a una calle y a su lote
        const bald = LOTS.filter((lt) => lt.tipo === 1).sort((a, b) => a.s - b.s);
        const NF = clamp(p.familias | 0, 1, 40), LLEGAN = [];
        for (let g = 0; g < NF && bald.length; g++) {
          const lt = bald[Math.min(bald.length - 1, Math.floor((g + 0.5) / NF * bald.length))], c = calles[lt.calle] || calles[0];
          const ul = UC + 1.3;
          const path = poli([[ul, H - 2], [ul, c.v - 1.0], [lt.u, c.v - 1.0], [lt.u, lt.v + lt.fv * 4.5]]);
          LLEGAN.push({ path, ph: (g + 0.37 * hz(g, 100)) / NF, m: familia(g, 101, p.cargan) });
        }
        // las que salen: de la punta de la vereda hacia la loma (o, con salen_por «camino», por el camino hacia el sur)
        const vereda = poli(VER), salida = p.salen_por === "camino" ? poli([[UC + 1.3, (vTop + vBot) / 2], [UC + 1.3, -H + 3]]) : vereda, NS = clamp(p.familias_salen | 0, 0, 10), SALEN = [];
        for (let g = 0; g < NS; g++) {
          const m = familia(g + 50, 110, false).map((e, j) => Object.assign(e, {
            o0: [3.2 * (hz(g * 5 + j, 111) - 0.5) - 1.5, 4.5 * (hz(g * 5 + j, 112) - 0.5)], o1: [3.0 * (hz(g * 5 + j, 113) - 0.5), 3.0 * (hz(g * 5 + j, 114) - 0.5)] }));
          SALEN.push({ off: g * 4.2, m });
        }
        // los vecinos de los lotes (y quien les ayuda a medir), los niños en los patios
        const VEC = [];
        CHAMPAS.forEach((c) => {
          if (!c.lt.vec) return;
          const i = c.lt.i, x = hz(i, 120);
          const quien = x < 0.42 ? "VM" : x < 0.56 ? "N" : "V";
          const e = Object.assign(toma(quien, quien === "N" ? 0.6 : 1), { c, nino: quien === "N", ocio: hz(i, 121), ph: hz(i, 122) });
          if (!e.nino && hz(i, 123) < 0.55) e.ayuda = toma(quien === "V" ? (hz(i, 124) < 0.6 ? "VM" : "V") : "V");
          VEC.push(e);
        });
        // los que caminan por las calles cuando el terreno ya se pobló
        const NA = clamp(Math.round(NF / 3), 2, 10), AND = [];
        for (let k = 0; k < NA && calles.length; k++) {
          const c = calles[k % calles.length], x = hz(k, 130), quien = x < 0.4 ? "VM" : x < 0.6 ? "N" : "V";
          AND.push(Object.assign(toma(quien, quien === "N" ? 0.6 : 1), { path: poli([[c.u0 + 3, c.v + 2.2], [c.u1 - 2, c.v + 2.2]]), ph: hz(k, 131) }));
        }
        const POSE = {}, FL = {};
        const color = (k) => (i, vars) => vars[Math.floor(hz(i, k) * vars.length) % vars.length];
        for (const [fl, n] of Object.entries(cnt)) {
          POSE[fl] = new Array(Math.max(1, n)).fill("de_pie");
          if (!n) continue;
          const obj = fl === "MB" || fl === "VM" ? "mujer" : "persona", adj = p.cargan && ADJ[fl] ? ADJ[fl] : undefined;
          FL[fl] = ctx.flota(obj, n, { tamano: PG, orden: 6, pieza: p.id, semilla: (p.semilla * 31 + np * 7 + fl.length * 13 + fl.charCodeAt(0)) % 991,
            pose: (i) => POSE[fl][i] || "de_pie", color: color(140 + fl.charCodeAt(0)), adjuntos: adj });
        }
        // el cordel de quien mide: una caja de un metro que se estira entre dos manos
        const cordG = malla.nueva(); bx(cordG, (x, y, z) => [x, y, z], -0.5, 0.5, -0.5, 0.5, -0.5, 0.5, cCal);
        const geoCord = malla.geometria(cordG), matMov = malla.material();
        VEC.forEach((e) => { if (p.miden) { const m = new THREE.Mesh(geoCord, matMov); m.frustumCulled = false; m.renderOrder = 4; m.visible = false; scene.add(m); e.cord = m; } });
        // el humo de los fogones
        const matHumo = malla.material({ alfa: 0.38 }), humoG = malla.nueva(); gema(humoG, [0, 0, 0], 1, 1, 1, 0.3, cHumo, true);
        const geoHumo = malla.geometria(humoG), HUMO = [];
        CHAMPAS.filter((c) => c.ch.fog && c.lt.vec).slice(0, 14).forEach((c, k) => {
          const pf = [0, 1, 2].map(() => { const m = new THREE.Mesh(geoHumo, matHumo); m.frustumCulled = false; m.renderOrder = 7; m.visible = false; scene.add(m); return m; });
          HUMO.push({ c, pf, ph: hz(k, 150) });
        });
        // los carros de la avenida y los árboles
        const NC = clamp(Math.round(p.L / 40), 4, 12);
        const flC = MAQ.OBJETOS.carro ? ctx.flota("carro", NC, { tamano: 1, orden: 5, semilla: (p.semilla * 7 + 3) % 97 }) : null;
        const CAR = []; for (let k = 0; k < NC; k++) CAR.push({ dir: k % 2 ? -1 : 1, vel: 8 + 4 * hz(k, 160), ph: hz(k, 161) });
        const ARB = [], lejos = (u, v, d) => VER.every((q) => Math.hypot(q[0] - u, q[1] - v) > d);
        for (let u = -H + 8; u < H - 6; u += 10 + 7 * hz(Math.round(u), 170)) if (Math.abs(u - UC) > 7) ARB.push([u, -H + 4.5 + 2.5 * hz(Math.round(u), 171), 1]);
        for (let v = -H + 14; v < VA - 12; v += 12 + 8 * hz(Math.round(v), 172)) ARB.push([-H + 5 + 2 * hz(Math.round(v), 173), v, 1]);
        for (let k = 0; k < 40 && ARB.length < 200; k++) {
          const u = uFin + 8 + (H - 6 - uFin - 8) * hz(k, 174), v = -H + 12 + (vBot - 6 + H - 12) * hz(k, 175);
          const dl = Math.hypot((u - D.uL) / D.RUl, (v - D.vL) / D.RVl);
          if (dl > 1.05 && v < vBot - 4) ARB.push([u, v, 0.9 + 0.3 * hz(k, 176)]);
        }
        for (let k = 0; k < 24; k++) {
          const a = TAU * hz(k, 177), d = 0.3 + 0.6 * hz(k, 178), u = D.uL + D.RUl * d * Math.cos(a), v = D.vL + D.RVl * d * Math.sin(a);
          if (lejos(u, v, 6) && u > uFin + 6) ARB.push([u, v, 1.0 + 0.3 * hz(k, 179)]);
          if (ARB.length > 210) break;
        }
        for (let u = -H + 6; u < H - 4; u += 20) if (!enHueco(u - 2, u + 2)) ARB.push([u, VA + 6.6, 0.8]);
        const flA = ARB.length && MAQ.OBJETOS.arbol ? ctx.flota("arbol", ARB.length, { tamano: 1.3, lev: 0.04, orden: 5, semilla: (p.semilla * 3 + 1) % 97 }) : null;
        Object.assign(out, { LLEGAN, SALEN, VEC, AND, POSE, FL, HUMO, flC, CAR, ARB, flA, vereda, salida, PG, VEL, LT });

        // ================= de noche: charcos y puntos de luz
        if (noche && charcos.length) {
          const charco = malla.nueva();
          for (const [u, v, R] of charcos) {
            const nn = 22, q = charco.pos.length / 3, nucleo = cFoco.clone().multiplyScalar(0.18);
            const C = E(u, v, 0.14); charco.pos.push(C[0], C[1], C[2]); charco.col.push(nucleo.r, nucleo.g, nucleo.b);
            for (let i = 0; i < nn; i++) { const a = TAU * i / nn, P = E(u + R * Math.cos(a), v + R * Math.sin(a), 0.14); charco.pos.push(P[0], P[1], P[2]); charco.col.push(0, 0, 0); }
            for (let i = 0; i < nn; i++) charco.idx.push(q, q + 1 + i, q + 1 + ((i + 1) % nn));
          }
          const mC = new THREE.Mesh(malla.geometria(charco), malla.material({ aditivo: true, desfase: 5 })); mC.frustumCulled = false; mC.renderOrder = 5; scene.add(mC);
        }
        const NL = Math.max(1, LUCES.length), gP = new THREE.BufferGeometry(), posP = new Float32Array(NL * 3), aP = new Float32Array(NL);
        LUCES.forEach(([P, a], j) => { posP.set(P, j * 3); aP[j] = noche ? a : 0; });
        gP.setAttribute("position", new THREE.BufferAttribute(posP, 3)); gP.setAttribute("aK", new THREE.BufferAttribute(aP, 1));
        const matP = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 }, uTam: { value: M }, cA: { value: cFoco } },
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: "attribute float aK; uniform float uPx, uTam; varying float vK; void main(){ vK = aK; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
            " gl_PointSize = aK > 0.0 ? clamp(3.0 * uTam * uPx / max(1e-3, -mv.z), 2.0, 64.0) : 0.0; }",
          fragmentShader: "uniform vec3 cA; varying float vK; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;" +
            " vec3 s = mix(cA * 12.92, 1.055 * pow(max(cA, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, cA));" +
            " float a = vK * (exp(-r * r * 6.0) + 0.6 * exp(-r * r * 40.0)); gl_FragColor = vec4(s * a, a); }" });
        const mP = new THREE.Points(gP, matP); mP.frustumCulled = false; mP.renderOrder = 9; scene.add(mP);
        Object.assign(out, { matP });
        MAQ.COLONIAINVASION.piezas[p.id] = { W, E, D, lotes: LOTS, vereda, camino: poli(p.camino), estado: (lt) => CHAMPAS.find((c) => c.lt.i === lt) || null };
        return out;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const p = s.p;
        // ---- las fases: el evento manda; si no, el segundo propio; si no, su valor
        const fase = (nom) => (ctx.faseEscrita && ctx.faseEscrita(s.id, nom)) ? clamp(+ctx.fase(s.id, nom) || 0, 0, 1)
          : (p[nom + "_s"] !== null && p[nom + "_s"] !== undefined ? clamp((t - p[nom + "_s"]) / Math.max(0.1, p[nom + "_dur"]), 0, 1) : clamp(+p[nom] || 0, 0, 1));
        const fP = fase("proyecto"), fI = fase("invadir"), fC = fase("consolidar"), fS = fase("salen");
        // ---- el resalte
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.25 * kb;
        s.matP.uniforms.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        const ver = (m, k) => { if (!m) return; m.visible = k > 0.002; m.scale.set(1, Math.max(1e-3, k), 1); };
        // ---- las casas del proyecto, hilera por hilera
        for (const c of s.PROY) ver(c.m, s3((fP - c.s) / 0.15));
        // ---- las champas (primero los palos) y las casitas de block que las reemplazan
        for (const c of s.CHAMPAS) {
          const kp = s3((fI - c.s) / 0.035), kbb = s3((fI - c.s - 0.025) / 0.07);
          const kc = c.casa ? Math.min(kbb, s3((fC - c.cc) / 0.12)) : 0;
          ver(c.pal, kp * (1 - kc)); ver(c.cue, kbb * (1 - kc)); if (c.casa) ver(c.casa, kc);
          c.kb = kbb; c.kc = kc;
        }
        const pon = (e, u, v, du, dv, k, vel, pose) => {
          const fl = s.FL[e.fl]; if (!fl) return;
          s.POSE[e.fl][e.i] = pose;
          const [x, y] = s.W(u, v), [dx, dy] = s.Dw(du, dv);
          fl.poner(e.i, x, y, dx, dy, Math.max(0, k) * e.k, 0, vel);
        };
        // ---- las familias que llegan por el camino (mientras dura «invadir»)
        const kG = s3(fI / 0.03) * (1 - s3((fI - 0.94) / 0.05));
        for (const g of s.LLEGAN) {
          const per = g.path.L + 30, d0 = fr(t * s.VEL / per + g.ph) * per;
          for (const m of g.m) {
            const d = d0 - m.off, a = g.path.at(d), dentro = d >= 0 && d <= g.path.L;
            const k = dentro ? kG * s3(d / 0.8) * s3((g.path.L - d) / 0.8) : 0;
            pon(m, a.u - a.dv * m.lat, a.v + a.du * m.lat, a.du, a.dv, k, s.VEL, "caminar");
          }
        }
        // ---- los vecinos: miden (con cordel), clavan los palos y se quedan en su lote
        for (const e of s.VEC) {
          const c = e.c, ch = c.ch, Q = s.LT(c.lt), sI = c.s, t0 = p.miden ? sI - 0.06 : sI - 0.01;
          const ka = s3((fI - t0) / 0.012);
          let st = fI < t0 ? 0 : fI < sI ? 1 : fI < sI + 0.1 ? 2 : 3;
          if (e.nino && st < 3) st = 0;
          let A = [0, 0.5], dA = [1, 0], pose = "de_pie", vel = 0, k = st ? (e.nino ? s3((fI - sI - 0.1) / 0.02) : ka) : 0;
          if (st === 1) { A = [-2.7, 0.55]; dA = [1, 0]; pose = { nombre: "cuclillas", alto: 0.15 }; }
          else if (st === 2) {
            const izq = ch.a0 - 0.5 > -2.9; A = izq ? [ch.a0 - 0.45, ch.b0 + 0.35] : [ch.a1 + 0.45, ch.b0 + 0.35]; dA = izq ? [1, 0] : [-1, 0];
            pose = { nombre: "cuclillas", alto: 0.45 };
          } else if (st === 3) {
            if (e.nino) {
              const w = Math.sin(t * 0.8 + e.ph * TAU), dw = Math.cos(t * 0.8 + e.ph * TAU);
              A = [-0.3 + 1.9 * w, Math.max(0.6, ch.b0 - 0.8)]; dA = [dw >= 0 ? 1 : -1, 0]; pose = Math.abs(dw) > 0.25 ? "caminar" : "de_pie"; vel = Math.abs(dw) > 0.25 ? 0.8 : 0;
            } else if (ch.fog && e.ocio < 0.35) { A = [ch.fog[0] + 0.55, ch.fog[1]]; dA = [-1, 0]; pose = { nombre: "cuclillas", quieto: 1 }; }
            else { A = [ch.ad + 1.0, Math.max(0.7, ch.b0 - 0.9)]; dA = e.ayuda ? [-1, -0.3] : [0, -1]; pose = e.ayuda || e.ocio < 0.65 ? "hablar" : "de_pie"; }
          }
          const [u, v] = Q.uv(A[0], A[1]), [du, dv] = Q.duv(dA[0], dA[1]);
          pon(e, u, v, du, dv, k, vel, pose);
          if (e.ayuda) {
            let B = [2.7, 0.55], dB = [-1, 0], pB = "de_pie", kh = st ? ka : 0;
            if (st === 2) { B = [ch.ad + 0.4, Math.max(0.6, ch.b0 - 1.1)]; dB = [0, -1]; pB = "rastrillar"; }
            else if (st === 3) { B = [ch.ad + 0.2, Math.max(0.7, ch.b0 - 1.2)]; dB = [1, 0.3]; pB = "hablar"; }
            const [ub, vb] = Q.uv(B[0], B[1]), [dub, dvb] = Q.duv(dB[0], dB[1]);
            pon(e.ayuda, ub, vb, dub, dvb, kh, 0, pB);
          }
          if (e.cord) {
            const vis = st === 1 && ka > 0.5;
            e.cord.visible = vis;
            if (vis) {
              const P0 = s.E(...Q.uv(-2.25, 0.55), 0.2 * s.PG), P1 = e.ayuda ? s.E(...Q.uv(2.35, 0.62), 0.95 * s.PG) : s.E(...Q.uv(2.92, 0.3), 0.55);
              const dx = P1[0] - P0[0], dy = P1[1] - P0[1], dz = P1[2] - P0[2], L = Math.hypot(dx, dy, dz) || 1;
              e.cord.position.set((P0[0] + P1[0]) / 2, (P0[1] + P1[1]) / 2, (P0[2] + P1[2]) / 2);
              e.cord.rotation.set(0, -Math.atan2(dz, dx), Math.asin(dy / L), "YZX");
              e.cord.scale.set(L, 0.03 * s.M, 0.03 * s.M);
            }
          }
        }
        // ---- los que caminan por las calles (desde que el terreno se puebla)
        const kA = s3((fI - 0.25) / 0.08);
        for (const e of s.AND) {
          const L = e.path.L, per = 2 * L / s.VEL + 6, q = fr(t / per + e.ph), ida = q < 0.5, qq = clamp(((ida ? q : q - 0.5) - 0.03) / 0.44, 0, 1);
          const d = ida ? qq * L : (1 - qq) * L, a = e.path.at(d), anda = qq > 0 && qq < 1;
          pon(e, a.u, a.v, ida ? a.du : -a.du, ida ? a.dv : -a.dv, kA, anda ? s.VEL : 0, anda ? "caminar" : "hablar");
        }
        // ---- las familias que salen por la vereda hacia la loma (o por el camino)
        const Lv = s.salida.L, ks = s3(fS / 0.03), adv = fS * Math.min(Lv + 6 + 4.2 * s.SALEN.length, 1.45 * Math.max(1, p.salen_dur));
        for (const g of s.SALEN) for (const m of g.m) {
          const d = adv - g.off - m.off, a = s.salida.at(d), w0 = 1 - s3(d / 3), w1 = s3((d - Lv + 2) / 2), anda = d > 0 && d < Lv;
          const u = a.u - a.dv * m.lat + m.o0[0] * w0 + m.o1[0] * w1, v = a.v + a.du * m.lat + m.o0[1] * w0 + m.o1[1] * w1;
          pon(m, u, v, a.du, a.dv, fS > 0 ? ks : 0, anda ? 1.3 : 0, anda ? "caminar" : "de_pie");
        }
        for (const fl of Object.values(s.FL)) fl.listo();
        // ---- el humo de los fogones (de las champas que siguen en pie)
        for (const h of s.HUMO) {
          const c = h.c, on = c.kb > 0.95 && c.kc < 0.3, Q = s.LT(c.lt);
          h.pf.forEach((m, j) => {
            m.visible = on;
            if (!on) return;
            const q = fr(t * 0.2 + j / 3 + h.ph), [u, v] = Q.uv(c.ch.fog[0] + 0.5 * q, c.ch.fog[1] + 0.2 * q), P = s.E(u, v, 0.4 + 3.4 * q);
            m.position.set(P[0], P[1], P[2]); m.rotation.set(0, q * 2 + j, 0);
            m.scale.setScalar(Math.max(1e-4, (0.22 + 0.75 * q) * (q < 0.75 ? 1 : (1 - q) / 0.25) * s.M));
          });
        }
        // ---- los carros de la avenida
        if (s.flC) {
          const Lc = 2 * s.H + 30;
          s.CAR.forEach((c, i) => {
            const d = fr(t * c.vel / Lc + c.ph) * Lc, u = c.dir > 0 ? -s.H - 15 + d : s.H + 15 - d, v = s.p.D.vA - 2.4 * c.dir;
            const [x, y] = s.W(u, v), [dx, dy] = s.Dw(c.dir, 0);
            s.flC.poner(i, x, y, dx, dy, Math.abs(u) < s.H - 2 ? 1 : 0, 0, c.vel);
          });
          s.flC.listo();
        }
        if (s.flA) { s.ARB.forEach(([u, v, k], i) => { const [x, y] = s.W(u, v); s.flA.poner(i, x, y, 1, 0, k, 0, 0); }); s.flA.listo(); }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
