// Pieza «paseocayala» (ficha: paseocayala.json; reglas: scripts/maqueta_tipos/paseocayala.py): el Paseo Cayalá sobre su
// traza de OpenStreetMap (set de ciudad `cayala`), como escenario completo y de cerca. Python resuelve el centro, las casas
// (cada huella de OSM partida en una fila de casas o extruida), la plaza, el salón cívico, el mercado, la iglesia, las
// vías peatonales y compartidas, el mobiliario y la obra. Aquí solo se dibuja, según la época:
//   hoy  · calles y plazas de piedra (losas y adoquín, sin rotular), casas de fachada blanca y techo de teja con ventanas,
//          vitrinas y portales con columnas que abren a las tiendas (pisos y techos ILUSTRATIVOS: ninguna fuente los cuenta),
//          el salón cívico sobre una pirámide de gradas con escalinata y alfardas, pórtico de SEIS columnas y frontón blanco,
//          el mercado (nave con portal alrededor y linternilla), la iglesia (nave, fachada con columnas, arcos ciegos,
//          crucero, cúpula sobre tambor y campanario genérico), faroles de cuello curvo, bancas, puestos y árboles en maceta;
//   obra · tierra movida en la huella del paseo, zanjas con su bordo por donde irán las calles, montones, tubos y bloques,
//          volteos y obreros genéricos. Sin iglesia, sin rótulos.
// CON VIDA (puro de t): gente que camina por las vías (va y viene), se sienta en las bancas y compra en los puestos; en la
// obra, obreros con su pose y volteos que dan vueltas. De noche: ventanas, vitrinas y faroles encendidos con su charco, el
// pórtico del salón y la fachada de la iglesia bañados de luz.
// «resaltar» la pieza aviva el paseo; con `elemento` «<id>.salon-civico» (1), «<id>.mercado» (2), «<id>.iglesia» (3) o
// «<id>.plaza» (4), solo ese.
// TRANSFORMAR (epocas: true): con un «transformar» de «obra» a «hoy» sobre ella (ctx.cuadro.epoca[id]), la obra se queda
// hasta que las casas suben una a una del centro hacia afuera; luego la piedra, el mobiliario, la iglesia y la gente.
// Publica MAQ.PASEOCAYALA.piezas[id] = {centro, salon, iglesia, mercado, plaza, crecer(t) → 0–1 de lo de hoy}.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const ease = (u) => u * u * (3 - 2 * u);
  MAQ.PASEOCAYALA = { piezas: {} };

  MAQ.PIEZAS.paseocayala = {
    orden: 9,
    epocas: true,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, clamp } = ctx;
      const noche = !!ES.noche, dia = !!ES.dia, M = ctx.metros(1);
      const alt = (x, y) => ctx.altura(x, y);
      // ---- los tonos (todos del estilo)
      const cMuro = tonos.muro.clone().lerp(lin(COL.costa), dia ? 0.35 : 0.12).multiplyScalar(dia ? 1.04 : 1.12);
      const cMuroB = cMuro.clone().multiplyScalar(1.06);
      const cZoc = cMuro.clone().lerp(tonos.arena, 0.35).multiplyScalar(0.8);
      const cTeja = tonos.techo.clone().multiplyScalar(dia ? 1.0 : 1.1);
      const cPiedra = tonos.pavimento.clone().lerp(tonos.arena, 0.4).multiplyScalar(dia ? 1.0 : 1.15);
      const cVia = cPiedra.clone().lerp(tonos.asfalto, 0.18).multiplyScalar(0.93);
      const cPlaza = cPiedra.clone().lerp(lin(COL.costa), 0.18);
      const cGrada = cMuro.clone().lerp(tonos.arena, 0.45).multiplyScalar(0.92);
      const cVidrio = tonos.asfalto.clone().lerp(lin(COL.mar), 0.3).multiplyScalar(dia ? 0.62 : 0.7);
      const cHueco = tonos.asfalto.clone().multiplyScalar(0.45);
      const cLuz = lin(COL.luces || COL.luz), cAc = lin(COL.acento);
      const cMetal = tonos.linea.clone().lerp(tonos.asfalto, 0.3).multiplyScalar(0.8);
      const cMadera = lin(COL.tierra_media).lerp(lin(COL.tierra_alta || COL.tierra_media), 0.35).multiplyScalar(0.8);
      const cHoja = tonos.verde.clone().lerp(tonos.bien, 0.3).multiplyScalar(dia ? 0.85 : 1.25);
      const cTierra = lin(COL.tierra_media).lerp(tonos.pavimento, 0.12).multiplyScalar(dia ? 0.95 : 1.1);
      const cTierraO = cTierra.clone().multiplyScalar(0.62), cTierraC = cTierra.clone().lerp(tonos.arena, 0.35);
      const cConc = tonos.pavimento.clone().lerp(lin(COL.costa), 0.35);
      const cTubo = tonos.medio.clone().lerp(lin(COL.costa), 0.3);
      const toldos = [tonos.mal, tonos.bien, lin(COL.mar), tonos.medio, tonos.secundario].map((c) => c.clone().lerp(cMuro, 0.15).multiplyScalar(0.85));
      const camisas = [tonos.mal.clone(), lin(COL.mar).multiplyScalar(0.9), tonos.bien.clone(), lin(COL.costa), tonos.medio.clone(), lin(COL.tierra_media), tonos.secundario.clone()]
        .map((x) => (dia ? x.multiplyScalar(0.75) : x.lerp(lin(COL.costa), 0.25).multiplyScalar(1.2)));
      const ico = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;

      // ---- geometría: E = (este, norte, alto) → three; un marco local F (u adelante por `ang`, v a su izquierda, h arriba)
      const E = (x, y, z) => [x, z, -y];
      const marco = (x, y, ang, z0) => ({ x, y, z0, c: Math.cos(ang), s: Math.sin(ang) });
      const P = (F, u, v, h) => E(F.x + (u * F.c - v * F.s) * M, F.y + (u * F.s + v * F.c) * M, F.z0 + h * M);
      const R = (F, du, dv, dh) => [du * F.c - dv * F.s, dh, -(du * F.s + dv * F.c)];
      const pon = (acc, V, col, ref, f = 1) => {
        const [A, B, C] = V, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
        if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const l = sombra(nx, ny, nz) * f, q = acc.pos.length / 3;
        for (const v of V) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
        if (V.length === 4) acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3); else acc.idx.push(q, q + 1, q + 2);
      };
      const quad = (acc, F, pts, col, ref, f) => pon(acc, pts.map((a) => P(F, a[0], a[1], a[2])), col, ref ? R(F, ref[0], ref[1], ref[2]) : null, f);
      const caja = (acc, F, a0, a1, b0, b1, h0, h1, col, op = {}) => {
        quad(acc, F, [[a0, b0, h1], [a1, b0, h1], [a1, b1, h1], [a0, b1, h1]], op.tope || col, [0, 0, 1]);
        quad(acc, F, [[a0, b0, h0], [a1, b0, h0], [a1, b0, h1], [a0, b0, h1]], col, [0, -1, 0]);
        quad(acc, F, [[a0, b1, h0], [a1, b1, h0], [a1, b1, h1], [a0, b1, h1]], col, [0, 1, 0]);
        quad(acc, F, [[a0, b0, h0], [a0, b1, h0], [a0, b1, h1], [a0, b0, h1]], col, [-1, 0, 0]);
        quad(acc, F, [[a1, b0, h0], [a1, b1, h0], [a1, b1, h1], [a1, b0, h1]], col, [1, 0, 0]);
      };
      const cil = (acc, F, u, v, h0, h1, r0, r1, seg, col, tapa) => {
        for (let i = 0; i < seg; i++) {
          const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg, am = (a0 + a1) / 2;
          quad(acc, F, [[u + r0 * Math.cos(a0), v + r0 * Math.sin(a0), h0], [u + r0 * Math.cos(a1), v + r0 * Math.sin(a1), h0],
            [u + r1 * Math.cos(a1), v + r1 * Math.sin(a1), h1], [u + r1 * Math.cos(a0), v + r1 * Math.sin(a0), h1]], col, [Math.cos(am), Math.sin(am), (r0 - r1) * 0.5]);
          if (tapa) pon(acc, [P(F, u + r1 * Math.cos(a0), v + r1 * Math.sin(a0), h1), P(F, u + r1 * Math.cos(a1), v + r1 * Math.sin(a1), h1), P(F, u, v, h1)], tapa, R(F, 0, 0, 1));
        }
      };
      // un tubo acostado a lo largo de u (de u0 a u1), con su eje en (v, h)
      const tubo = (acc, F, u0, u1, v, h, r, seg, col) => {
        for (let i = 0; i < seg; i++) {
          const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg, am = (a0 + a1) / 2;
          quad(acc, F, [[u0, v + r * Math.cos(a0), h + r * Math.sin(a0)], [u1, v + r * Math.cos(a0), h + r * Math.sin(a0)],
            [u1, v + r * Math.cos(a1), h + r * Math.sin(a1)], [u0, v + r * Math.cos(a1), h + r * Math.sin(a1)]], col, [0, Math.cos(am), Math.sin(am)]);
        }
      };
      // media esfera (una cúpula): radio r, alto rh, sobre (u, v, h)
      const domo = (acc, F, u, v, h, r, rh, seg, anillos, col) => {
        for (let j = 0; j < anillos; j++) {
          const b0 = (Math.PI / 2) * j / anillos, b1 = (Math.PI / 2) * (j + 1) / anillos;
          for (let i = 0; i < seg; i++) {
            const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg, am = (a0 + a1) / 2, bm = (b0 + b1) / 2;
            const Q = (a, b) => [u + r * Math.cos(b) * Math.cos(a), v + r * Math.cos(b) * Math.sin(a), h + rh * Math.sin(b)];
            const cc = col.clone().multiplyScalar(i % 2 ? 0.97 : 1.03);   // los gajos de la cúpula
            quad(acc, F, [Q(a0, b0), Q(a1, b0), Q(a1, b1), Q(a0, b1)], cc, [Math.cos(am) * Math.cos(bm), Math.sin(am) * Math.cos(bm), Math.sin(bm)]);
          }
        }
      };
      // un techo de teja sobre la caja [a0, a1]×[b0, b1] a la altura h: «hip» (cuatro aguas, cumbrera a lo largo de u) o «dos»
      // (dos aguas con hastiales del color del muro); el alero sale `al` m; las hiladas de teja como bandas de tono
      const techo = (acc, F, a0, a1, b0, b1, h, alto, tipo, col, al, colH) => {
        a0 -= al; a1 += al; b0 -= al; b1 += al;
        const W = b1 - b0, bm = (b0 + b1) / 2, hip = tipo === "hip", d = hip ? Math.min(W / 2, (a1 - a0) / 2) : 0;
        const r0 = a0 + d, r1 = a1 - d, hr = h + alto, N = 4;
        for (const sd of [-1, 1]) {           // los dos faldones largos, en bandas (hiladas)
          const be = sd < 0 ? b0 : b1;
          for (let k = 0; k < N; k++) {
            const f0 = k / N, f1 = (k + 1) / N, L = (f) => [a0 + (r0 - a0) * f, a1 + (r1 - a1) * f], [p0, q0] = L(f0), [p1, q1] = L(f1);
            const v0 = be + (bm - be) * f0, v1 = be + (bm - be) * f1, h0 = h + alto * f0, h1 = h + alto * f1;
            quad(acc, F, [[p0, v0, h0], [q0, v0, h0], [q1, v1, h1], [p1, v1, h1]], col.clone().multiplyScalar(k % 2 ? 0.94 : 1.03), [0, sd * alto, W / 2]);
          }
        }
        for (const sd of [-1, 1]) {           // las puntas: faldón (hip) o hastial (dos)
          const ae = sd < 0 ? a0 : a1, ar = sd < 0 ? r0 : r1;
          if (hip) pon(acc, [P(F, ae, b0, h), P(F, ae, b1, h), P(F, ar, bm, hr)], col.clone().multiplyScalar(0.98), R(F, sd * alto, 0, d || 1));
          else pon(acc, [P(F, ae + sd * al, b0 + al, h), P(F, ae + sd * al, b1 - al, h), P(F, ae + sd * al, bm, hr - alto * al / (W / 2))], colH || cMuro, R(F, sd, 0, 0));
        }
        // la cumbrera
        if (r1 > r0) caja(acc, F, r0, r1, bm - 0.18, bm + 0.18, hr - 0.05, hr + 0.16, col.clone().multiplyScalar(0.82));
      };
      // una ventana (o vitrina, o puerta) sobre la cara v = vf (normal ±v) o u = uf (normal ±u): quad 6 cm afuera; de noche
      // las encendidas emiten (marcarLuz)
      const vano = (acc, F, eje, f, sg, a0, a1, h0, h1, prendida, col) => {
        const d = f + sg * 0.06, q = acc.pos.length / 3;
        const pts = eje === "v" ? [[a0, d, h0], [a1, d, h0], [a1, d, h1], [a0, d, h1]] : [[d, a0, h0], [d, a1, h0], [d, a1, h1], [d, a0, h1]];
        const lit = noche && prendida;
        quad(acc, F, pts, lit ? cLuz.clone().multiplyScalar(0.92) : col || cVidrio, eje === "v" ? [0, sg, 0] : [sg, 0, 0]);
        malla.marcarLuz(acc, q, lit ? 1 : 0);
      };
      // un arco ciego (o una puerta en arco): rectángulo + medio punto, sobre la cara u = uf (normal sg·u) o v = vf
      const arco = (acc, F, eje, f, sg, c0, c1, h0, h1, prendida, col) => {
        const r = (c1 - c0) / 2, cm = (c0 + c1) / 2, d = f + sg * 0.07, lit = noche && prendida, cc = lit ? cLuz.clone().multiplyScalar(0.85) : col || cHueco;
        const Q = (c, h) => (eje === "v" ? [c, d, h] : [d, c, h]), ref = eje === "v" ? [0, sg, 0] : [sg, 0, 0];
        const q = acc.pos.length / 3;
        quad(acc, F, [Q(c0, h0), Q(c1, h0), Q(c1, h1), Q(c0, h1)], cc, ref);
        for (let i = 0; i < 8; i++) { const a0 = Math.PI * i / 8, a1 = Math.PI * (i + 1) / 8;
          pon(acc, [P(F, ...Q(cm, h1)), P(F, ...Q(cm + r * Math.cos(a0), h1 + r * Math.sin(a0))), P(F, ...Q(cm + r * Math.cos(a1), h1 + r * Math.sin(a1)))], cc, R(F, ...ref)); }
        malla.marcarLuz(acc, q, lit ? 1 : 0);
      };
      const bola = (acc, x, y, z, ru, rh, col, k, sem) => {
        const c = new THREE.Color();
        for (let i = 0; i < ico.length; i += 9) {
          const vs = [];
          for (let j = 0; j < 9; j += 3) {
            const w = 1 + 0.16 * (hash(k * 131 + ((i + j) % 97) + sem, 5) - 0.5);
            vs.push([x + ico[i + j] * ru * w * M, z + Math.max(-0.15, ico[i + j + 1]) * rh * w * M, -(y - ico[i + j + 2] * ru * w * M)]);
          }
          const e1 = [vs[1][0] - vs[0][0], vs[1][1] - vs[0][1], vs[1][2] - vs[0][2]], e2 = [vs[2][0] - vs[0][0], vs[2][1] - vs[0][1], vs[2][2] - vs[0][2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const cx = (vs[0][0] + vs[1][0] + vs[2][0]) / 3 - x, cy = (vs[0][1] + vs[1][1] + vs[2][1]) / 3 - z, cz = (vs[0][2] + vs[1][2] + vs[2][2]) / 3 + y;
          if (nx * cx + ny * cy + nz * cz < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const n = Math.hypot(nx, ny, nz) || 1;
          c.copy(col).multiplyScalar(sombra(nx / n, ny / n, nz / n) * (0.88 + 0.22 * hash(k * 977 + i + sem, 6)));
          const q = acc.pos.length / 3;
          for (const X of vs) { acc.pos.push(X[0], X[1], X[2]); acc.col.push(c.r, c.g, c.b); }
          acc.idx.push(q, q + 1, q + 2);
        }
      };
      // una cinta sobre el suelo a lo largo de una polilínea plana [x0, y0, x1, y1…], de ancho w, desplazada d, a lev m
      const cintaSuelo = (acc, flat, w, d, lev, col, var_) => {
        const pts = []; for (let i = 0; i + 1 < flat.length; i += 2) pts.push([flat[i], flat[i + 1]]);
        const base = acc.pos.length / 3;
        pts.forEach((q, i) => {
          const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          const nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L, cc = var_ ? col.clone().multiplyScalar(var_(i)) : col;
          for (const s of [1, -1]) { const x = q[0] + nx * (d + s * w / 2) * M, y = q[1] + ny * (d + s * w / 2) * M;
            const k = sombra(0, 1, 0); acc.pos.push(...E(x, y, alt(x, y) + lev * M)); acc.col.push(cc.r * k, cc.g * k, cc.b * k); }
          if (i) { const qq = base + 2 * i; acc.idx.push(qq - 2, qq - 1, qq, qq - 1, qq + 1, qq); }
        });
        return pts;
      };
      // el bordo de una zanja (un prisma triangular a lo largo de la polilínea, a un lado)
      const bordo = (acc, flat, d, w, h, col) => {
        const pts = []; for (let i = 0; i + 1 < flat.length; i += 2) pts.push([flat[i], flat[i + 1]]);
        for (let i = 0; i + 1 < pts.length; i++) {
          const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
          const G = (q, o, z) => { const x = q[0] + nx * o * M, y = q[1] + ny * o * M; return E(x, y, alt(x, y) + z * M); };
          const cc = col.clone().multiplyScalar(0.9 + 0.2 * hash(i, 41));
          for (const s of [-1, 1]) pon(acc, [G(a, d - s * w / 2, 0.2), G(b, d - s * w / 2, 0.2), G(b, d, h), G(a, d, h)], cc, [-s * nx, 1, s * ny]);
        }
      };

      return piezas.map((p, np) => {
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const [cx, cy] = p.centro, RR = p.radio_m;
        const evs = (ctx.M.eventos || []).filter((e) => e.tipo === "transformar" && e.pieza === p.id);
        const conObra = p.epoca === "obra" || evs.some((e) => e.de === "obra" || e.a === "obra");
        const conHoy = p.epoca === "hoy" || evs.length > 0;
        const NG = Math.min(120, (p.ngrupos || 0) + 1);
        const gDe = (g) => 1 + ((g - 1) % (NG));
        const hoy = malla.nueva(), vent = malla.nueva(), piedra = malla.nueva(), vias = malla.nueva(), plazaA = malla.nueva();
        const salA = malla.nueva(), salV = malla.nueva(), merA = malla.nueva(), merV = malla.nueva(), iglA = malla.nueva(), iglV = malla.nueva();
        const mueb = malla.nueva(), muebL = malla.nueva(), luzA = malla.nueva(), obra = malla.nueva();
        const grupos = [];   // {g, H, ord}
        const charcos = [];
        const sueloMin = (F, L, W) => {   // el suelo más bajo bajo una huella (marco sin z0)
          let m = Infinity;
          for (const [u, v] of [[-L / 2, -W / 2], [L / 2, -W / 2], [L / 2, W / 2], [-L / 2, W / 2], [0, 0]]) m = Math.min(m, alt(F.x + (u * F.c - v * F.s) * M, F.y + (u * F.s + v * F.c) * M));
          return m;
        };

        if (conHoy) {
          // ================= la piel de piedra: celdas de 6 m (adoquín), las vías (losas) y la plaza (losas grandes)
          const ps = p.paso;
          for (const [i, j] of p.celdas) {
            const x0 = cx + i * ps, y0 = cy + j * ps, cc = cPiedra.clone().multiplyScalar(0.95 + 0.08 * hz(i * 977 + j, 3)), k = sombra(0, 1, 0);
            const q = piedra.pos.length / 3;
            for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const x = x0 + a * ps * M, y = y0 + b * ps * M; piedra.pos.push(...E(x, y, alt(x, y) + 0.34 * M)); piedra.col.push(cc.r * k, cc.g * k, cc.b * k); }
            piedra.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
          for (const v of p.vias) {
            const w = v.clase === "peatonal" ? 7 : 8;
            cintaSuelo(vias, v.pts, w, 0, 0.4, cVia, (i) => 0.96 + 0.06 * hz(i * 31 + v.L, 4));
            if (v.clase === "compartida") for (const s of [-1, 1]) cintaSuelo(vias, v.pts, 0.28, s * 2.7, 0.43, cPlaza.clone().multiplyScalar(1.08));   // la zona de carros, apenas marcada
            else for (const s of [-1, 1]) cintaSuelo(vias, v.pts, 0.5, s * (w / 2 - 0.25), 0.43, cGrada);                                                 // la orilla de piedra
          }
          // la plaza: un disco de losas con un anillo de otro tono (a ras del suelo, anillo a anillo)
          {
            const [px, py, pr] = p.plaza, NS = 40, rs = [0, pr * 0.35, pr * 0.55, pr * 0.62, pr + 3];
            for (let r = 0; r + 1 < rs.length; r++) for (let i = 0; i < NS; i++) {
              const a0 = TAU * i / NS, a1 = TAU * (i + 1) / NS, cc = r === 2 ? cGrada.clone().multiplyScalar(0.92) : cPlaza.clone().multiplyScalar(r % 2 ? 0.98 : 1.03);
              const G = (rr, a) => { const x = px + rr * Math.cos(a) * M, y = py + rr * Math.sin(a) * M; return E(x, y, alt(x, y) + 0.46 * M); };
              pon(plazaA, [G(rs[r], a0), G(rs[r + 1], a0), G(rs[r + 1], a1), G(rs[r], a1)], cc, [0, 1, 0]);
            }
          }

          // ================= las casas: fila de casas de fachada blanca, techo de teja, ventanas por piso, vitrinas y portales
          const altoMax = {};
          p.casas.forEach((cs, n) => {
            const [x, y, ang, L, W, pisos, tipo, lado, kv, g0] = cs, g = gDe(g0);
            const F0 = marco(x, y, ang, 0), z0 = sueloMin(F0, L, W) - 0.4 * M, F = marco(x, y, ang, z0);
            const d0 = hoy.pos.length / 3, dv = vent.pos.length / 3;
            const H = 4.2 + (pisos - 1) * 3.4 + 0.4, muro = cMuro.clone().multiplyScalar(0.95 + 0.08 * kv).lerp(tonos.arena, kv > 0.82 ? 0.12 : 0);
            const a0 = -L / 2, a1 = L / 2, b0 = -W / 2, b1 = W / 2;
            caja(hoy, F, a0 - 0.08, a1 + 0.08, b0 - 0.08, b1 + 0.08, 0, 0.9, cZoc);
            caja(hoy, F, a0, a1, b0, b1, 0.9, H, muro);
            caja(hoy, F, a0 - 0.22, a1 + 0.22, b0 - 0.22, b1 + 0.22, H - 0.05, H + 0.3, cMuroB);   // la cornisa
            caja(hoy, F, a0 - 0.12, a1 + 0.12, b0 - 0.12, b1 + 0.12, 4.0, 4.25, cMuroB);          // la imposta del primer piso
            if (tipo === "plano") {
              for (const [p0, p1, q0, q1] of [[a0, a1, b0, b0 + 0.3], [a0, a1, b1 - 0.3, b1], [a0, a0 + 0.3, b0, b1], [a1 - 0.3, a1, b0, b1]]) caja(hoy, F, p0, p1, q0, q1, H + 0.3, H + 1.1, muro);
              caja(hoy, F, a0 + 0.3, a1 - 0.3, b0 + 0.3, b1 - 0.3, H + 0.25, H + 0.32, muro.clone().multiplyScalar(0.82));
            } else techo(hoy, F, a0, a1, b0, b1, H + 0.3, Math.min(4.2, W * (tipo === "hip" ? 0.32 : 0.28)), tipo, cTeja.clone().multiplyScalar(0.94 + 0.1 * hz(n, 5)), 0.55, muro);
            // las ventanas por piso en las cuatro caras; la planta baja con vitrinas (o puertas)
            for (const [eje, f, sg, c0, c1] of [["v", b1, 1, a0, a1], ["v", b0, -1, a0, a1], ["u", a1, 1, b0, b1], ["u", a0, -1, b0, b1]]) {
              const largo = c1 - c0;
              for (let pi = 0; pi < pisos; pi++) {
                const baja = pi === 0, paso = baja ? 3.8 : 3.0, nV = Math.floor((largo - 1.2) / paso);
                if (nV < 1) continue;
                const off = c0 + (largo - nV * paso) / 2;
                for (let k = 0; k < nV; k++) {
                  const m = off + paso * (k + 0.5), w = baja ? 2.5 : 1.15, h0 = baja ? 0.95 : 4.25 + (pi - 1) * 3.4 + 0.95, h1 = baja ? 3.5 : h0 + 1.7;
                  vano(vent, F, eje, f, sg, m - w / 2, m + w / 2, h0, h1, hz(n * 61 + pi * 13 + k + (eje === "v" ? 0 : 500) + sg * 7, 7) < (baja ? 0.75 : 0.5));
                  if (!baja) caja(hoy, F, ...(eje === "v" ? [m - w / 2 - 0.12, m + w / 2 + 0.12, sg > 0 ? f : f - 0.22, sg > 0 ? f + 0.22 : f] : [sg > 0 ? f : f - 0.22, sg > 0 ? f + 0.22 : f, m - w / 2 - 0.12, m + w / 2 + 0.12]), h0 - 0.16, h0, cMuroB);
                  else if (eje === "v" && hz(n * 7 + k, 9) < 0.3 && lado !== sg) {   // un toldo sobre la vitrina
                    const tc = toldos[Math.floor(hz(n * 3 + k, 10) * toldos.length)];
                    quad(hoy, F, [[m - 1.4, f + sg * 0.05, 3.75], [m + 1.4, f + sg * 0.05, 3.75], [m + 1.4, f + sg * 1.3, 3.2], [m - 1.4, f + sg * 1.3, 3.2]], tc, [0, sg * 0.4, 1]);
                  }
                }
              }
            }
            // el portal: columnas sobre el lado `lado` (las tiendas abren a él) con su viga y su techo
            if (lado) {
              const fv = lado > 0 ? b1 : b0, vc = fv + lado * 2.6, nC = Math.max(2, Math.round(L / 3.4));
              for (let k = 0; k <= nC; k++) {
                const u = a0 + 0.35 + (L - 0.7) * k / nC;
                caja(hoy, F, u - 0.32, u + 0.32, vc - 0.32, vc + 0.32, 0, 0.35, cZoc);
                cil(hoy, F, u, vc, 0.35, 3.55, 0.24, 0.21, 12, cMuroB);
                caja(hoy, F, u - 0.3, u + 0.3, vc - 0.3, vc + 0.3, 3.55, 3.75, cMuroB);
              }
              caja(hoy, F, a0, a1, Math.min(fv, vc + lado * 0.35), Math.max(fv, vc + lado * 0.35), 3.75, 4.25, cMuroB);
              quad(hoy, F, [[a0, fv, 4.25], [a1, fv, 4.25], [a1, vc + lado * 0.5, 4.25], [a0, vc + lado * 0.5, 4.25]], cTeja, [0, 0, 1]);
            }
            malla.marcarGrupo(hoy, d0, g); malla.marcarGrupo(vent, dv, g);
            altoMax[g] = Math.max(altoMax[g] || 0, H + 5);
          });
          // los edificios de planta irregular: extruidos con pretil, cornisa y ventanas por piso
          for (const q of p.poligonos) {
            const pts = []; for (let i = 0; i + 1 < q.pts.length; i += 2) pts.push([q.pts[i], q.pts[i + 1]]);
            const g = gDe(q.g), d0 = hoy.pos.length / 3, dv = vent.pos.length / 3;
            let zb = Infinity; for (const a of pts) zb = Math.min(zb, alt(a[0], a[1]));
            zb -= 0.4 * M;
            const H = 4.2 + (q.pisos - 1) * 3.4 + 0.4, muro = cMuro.clone().multiplyScalar(0.95 + 0.08 * q.k);
            let area = 0; for (let k = 0; k < pts.length; k++) { const a = pts[k], b = pts[(k + 1) % pts.length]; area += a[0] * b[1] - b[0] * a[1]; }
            const sgn = area > 0 ? 1 : -1;
            for (let k = 0; k < pts.length; k++) {
              const a = pts[k], b = pts[(k + 1) % pts.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.5) continue;
              const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), F = marco((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, ang, zb);
              const out = -sgn;   // hacia afuera: a la derecha del recorrido antihorario
              quad(hoy, F, [[-L / 2, 0, 0], [L / 2, 0, 0], [L / 2, 0, 0.9], [-L / 2, 0, 0.9]], cZoc, [0, out, 0]);
              quad(hoy, F, [[-L / 2, 0, 0.9], [L / 2, 0, 0.9], [L / 2, 0, H + 1.0], [-L / 2, 0, H + 1.0]], muro, [0, out, 0]);
              quad(hoy, F, [[-L / 2, out * 0.2, H - 0.1], [L / 2, out * 0.2, H - 0.1], [L / 2, out * 0.2, H + 0.25], [-L / 2, out * 0.2, H + 0.25]], cMuroB, [0, out, 0]);
              for (let pi = 0; pi < q.pisos; pi++) {
                const baja = pi === 0, paso = baja ? 3.8 : 3.0, nV = Math.floor((L - 1.2) / paso);
                for (let j = 0; j < nV; j++) {
                  const m = -L / 2 + (L - nV * paso) / 2 + paso * (j + 0.5), w = baja ? 2.5 : 1.15, h0 = baja ? 0.95 : 4.25 + (pi - 1) * 3.4 + 0.95;
                  vano(vent, F, "v", 0, out, m - w / 2, m + w / 2, h0, baja ? 3.5 : h0 + 1.7, hz(k * 37 + pi * 11 + j + q.g * 101, 8) < 0.55);
                }
              }
            }
            const shape = pts.map((a) => new THREE.Vector2(a[0], a[1]));
            const tris = THREE.ShapeUtils.triangulateShape(shape, []);
            const cT = muro.clone().multiplyScalar(0.8);
            for (const [i0, i1, i2] of tris) pon(hoy, [i0, i1, i2].map((i) => E(pts[i][0], pts[i][1], zb + (H + 0.2) * M)), cT, [0, 1, 0]);
            malla.marcarGrupo(hoy, d0, g); malla.marcarGrupo(vent, dv, g);
            altoMax[g] = Math.max(altoMax[g] || 0, H + 2);
          }
          for (const g in altoMax) {
            const gi = +g;
            // el orden en que sube cada grupo con la obra: del centro hacia afuera (la casa más cercana del grupo)
            let dmin = Infinity;
            for (const cs of p.casas) if (gDe(cs[9]) === gi) dmin = Math.min(dmin, Math.hypot(cs[0] - cx, cs[1] - cy));
            for (const q of p.poligonos) if (gDe(q.g) === gi) dmin = Math.min(dmin, Math.hypot(q.pts[0] - cx, q.pts[1] - cy));
            grupos.push({ g: gi, H: altoMax[g], ord: clamp((isFinite(dmin) ? dmin / RR : 0.5) * 0.85 + 0.15 * hz(gi, 11), 0, 1) });
          }

          // ================= el salón cívico: pirámide de gradas, escalinata con alfardas, pórtico de seis columnas y frontón
          {
            const [sx, sy, sa] = p.salon, F0 = marco(sx, sy, sa, 0), z0 = sueloMin(F0, 34, 30) - 0.3 * M, F = marco(sx, sy, sa, z0);
            const NT = 7, ht = 0.86, HP = NT * ht;
            for (let i = 0; i < NT; i++) {   // las gradas: cada una 2 m más atrás al frente y 1 m más adentro a los lados
              const cc = cGrada.clone().multiplyScalar(i % 2 ? 0.95 : 1.02);
              caja(salA, F, -17, 17 - i * 1.9, -15 + i * 0.85, 15 - i * 0.85, i * ht, (i + 1) * ht, cc, { tope: cc.clone().multiplyScalar(1.06) });
            }
            // la escalinata del centro (escalones finos) y sus alfardas inclinadas
            const ue = 17 - (NT - 1) * 1.9, NE = NT * 4;
            for (let k = 0; k < NE; k++) { const h1 = (k + 1) * HP / NE, u1 = 17.6 - (17.6 - ue) * (k + 1) / NE;
              caja(salA, F, u1 - 0.1, u1 + (17.6 - ue) / NE + 0.05, -3.2, 3.2, 0, h1, cMuroB); }
            for (const s of [-1, 1]) {
              const vA = s * 3.2, vB = s * 4.2;
              quad(salA, F, [[17.8, vA, 0], [ue - 0.4, vA, HP + 0.5], [ue - 0.4, vB, HP + 0.5], [17.8, vB, 0.3]], cMuroB, [0.4, 0, 1]);
              quad(salA, F, [[17.8, s > 0 ? vB : vA, 0], [ue - 0.4, s > 0 ? vB : vA, 0], [ue - 0.4, s > 0 ? vB : vA, HP + 0.5], [17.8, s > 0 ? vB : vA, 0.3]], cGrada, [0, s, 0]);
            }
            // la sala y el pórtico, sobre la plataforma
            const hb = HP, Hc = 8.4, uc = ue - 1.6;
            caja(salA, F, -16.5, uc + 1.2, -8.8, 8.8, hb, hb + 0.45, cMuroB);                          // el estilóbato
            caja(salA, F, -16, uc - 4.6, -8, 8, hb, hb + 11.2, cMuro);                                  // la sala
            caja(salA, F, -16.2, uc - 4.4, -8.2, 8.2, hb + 10.6, hb + 11.2, cMuroB);
            for (let k = 0; k < 6; k++) {                                                              // las seis columnas
              const v = -7 + 2.8 * k;
              caja(salA, F, uc - 0.75, uc + 0.75, v - 0.75, v + 0.75, hb + 0.45, hb + 0.85, cMuroB);
              cil(salA, F, uc, v, hb + 0.85, hb + 0.85 + Hc - 0.9, 0.56, 0.47, 16, cMuro.clone().multiplyScalar(1.02));
              cil(salA, F, uc, v, hb + Hc - 0.05, hb + Hc + 0.25, 0.5, 0.72, 16, cMuroB);
              caja(salA, F, uc - 0.8, uc + 0.8, v - 0.8, v + 0.8, hb + Hc + 0.25, hb + Hc + 0.55, cMuroB);
            }
            const hE = hb + Hc + 0.55;
            caja(salA, F, -16.2, uc + 1.0, -8.6, 8.6, hE, hE + 1.0, cMuroB);                         // el arquitrabe y el friso
            caja(salA, F, -16.4, uc + 1.25, -8.85, 8.85, hE + 1.0, hE + 1.45, cMuro);                 // la cornisa
            // el frontón: un tímpano blanco con su marco, y el techo de dos aguas a lo largo de la sala
            const hF = hE + 1.45, aF = 3.4;
            pon(salA, [P(F, uc + 1.0, -8.6, hF), P(F, uc + 1.0, 8.6, hF), P(F, uc + 1.0, 0, hF + aF)], cMuroB, R(F, 1, 0, 0));
            for (const s of [-1, 1]) quad(salA, F, [[uc + 1.3, s * 9.0, hF], [uc + 1.3, 0, hF + aF + 0.35], [uc + 0.9, 0, hF + aF + 0.35], [uc + 0.9, s * 9.0, hF]], cMuro.clone().multiplyScalar(0.96), [1, 0, 0]);
            techo(salA, F, -16.4, uc + 1.0, -8.85, 8.85, hF, aF, "dos", cTeja, 0.25, cMuroB);
            // la puerta y las ventanas altas de la sala
            arco(salV, F, "u", uc - 4.6, 1, -1.8, 1.8, hb + 0.5, hb + 5.2, true, cHueco);
            for (const s of [-1, 1]) for (let k = 0; k < 4; k++) arco(salV, F, "v", s * 8, s, -14 + k * 3.6, -12.4 + k * 3.6, hb + 3, hb + 7.5, true, cHueco);
            if (noche) charcos.push([...P(F, uc + 6, 0, 0), 12, 1.2], [...P(F, uc - 2, 0, hb + 0.5), 7, 1.0]);
          }

          // ================= el mercado: nave con portal alrededor, techo de teja y linternilla con ventanas
          if (p.mercado) {
            const [mx, my, ma, mL, mW] = p.mercado, F0 = marco(mx, my, ma, 0), z0 = sueloMin(F0, mL, mW) - 0.4 * M, F = marco(mx, my, ma, z0);
            const a0 = -mL / 2, a1 = mL / 2, b0 = -mW / 2, b1 = mW / 2, ins = 2.8;
            caja(merA, F, a0 + ins, a1 - ins, b0 + ins, b1 - ins, 0, 7.6, cMuro);
            caja(merA, F, a0 + ins - 0.2, a1 - ins + 0.2, b0 + ins - 0.2, b1 - ins + 0.2, 0, 0.9, cZoc);
            // el portal: columnas en el perímetro, viga y techo inclinado de teja
            for (const [eje, f, c0, c1] of [["v", b1, a0, a1], ["v", b0, a0, a1], ["u", a1, b0, b1], ["u", a0, b0, b1]]) {
              const n = Math.max(2, Math.round((c1 - c0) / 3.6));
              for (let k = 0; k <= n; k++) { const c = c0 + 0.4 + (c1 - c0 - 0.8) * k / n, fi = f - Math.sign(f) * 0.4;
                if (eje === "v") cil(merA, F, c, fi, 0, 4.1, 0.26, 0.23, 12, cMuroB); else cil(merA, F, fi, c, 0, 4.1, 0.26, 0.23, 12, cMuroB); }
              const sg = Math.sign(f);
              if (eje === "v") { caja(merA, F, c0, c1, sg > 0 ? f - 0.8 : f, sg > 0 ? f : f + 0.8, 4.1, 4.6, cMuroB);
                quad(merA, F, [[c0, f, 4.6], [c1, f, 4.6], [c1 - ins, f - sg * ins, 5.6], [c0 + ins, f - sg * ins, 5.6]], cTeja, [0, sg, 1]);
                for (let k = 0; k < Math.floor((c1 - c0 - 2 * ins) / 4.2); k++) { const m = c0 + ins + 2.1 + 4.2 * k; arco(merV, F, "v", f - sg * ins, sg, m - 1.2, m + 1.2, 0.3, 2.8, hz(k, 12) < 0.7, cHueco); }
              } else { caja(merA, F, sg > 0 ? f - 0.8 : f, sg > 0 ? f : f + 0.8, c0, c1, 4.1, 4.6, cMuroB);
                quad(merA, F, [[f, c0, 4.6], [f, c1, 4.6], [f - sg * ins, c1 - ins, 5.6], [f - sg * ins, c0 + ins, 5.6]], cTeja, [sg, 0, 1]);
                arco(merV, F, "u", f - sg * ins, sg, -2, 2, 0.3, 3.6, true, cHueco); }
            }
            techo(merA, F, a0 + ins, a1 - ins, b0 + ins, b1 - ins, 7.6, 2.6, "hip", cTeja, 0.5);
            const lL = (mL - 2 * ins) * 0.6, lW = Math.max(3, (mW - 2 * ins) * 0.32);
            caja(merA, F, -lL / 2, lL / 2, -lW / 2, lW / 2, 8.6, 10.4, cMuro);
            for (const s of [-1, 1]) for (let k = 0; k < Math.floor(lL / 2.2); k++) vano(merV, F, "v", s * lW / 2, s, -lL / 2 + 0.6 + k * 2.2, -lL / 2 + 1.8 + k * 2.2, 8.9, 10.0, true);
            techo(merA, F, -lL / 2, lL / 2, -lW / 2, lW / 2, 10.4, 1.4, "hip", cTeja.clone().multiplyScalar(0.95), 0.4);
          }

          // ================= la iglesia: nave, fachada con columnas y frontón, arcos, crucero, cúpula y campanario
          {
            const [ix, iy, ia] = p.iglesia, F0 = marco(ix, iy, ia, 0), z0 = sueloMin(F0, 44, 20) - 0.3 * M, F = marco(ix, iy, ia, z0);
            // el atrio (dos escalones) y la nave
            caja(iglA, F, 9, 21, -10, 10, 0, 0.35, cPlaza, { tope: cPlaza.clone().multiplyScalar(1.04) });
            caja(iglA, F, 9, 13, -8.5, 8.5, 0.35, 0.7, cGrada);
            caja(iglA, F, -18, 11, -7, 7, 0, 0.9, cZoc);
            caja(iglA, F, -18, 11, -6.9, 6.9, 0.9, 14, cMuro);
            caja(iglA, F, -18.2, 11, -7.2, 7.2, 13.6, 14.2, cMuroB);
            techo(iglA, F, -18, 9.6, -7, 7, 14.2, 4.4, "dos", cTeja, 0.35);
            for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {   // los arcos de la nave (ventanas en arco) y sus pilastras
              const u = -4 + k * 3.8;
              arco(iglV, F, "v", s * 6.9, s, u - 0.8, u + 0.8, 6.5, 10.2, true, cHueco);
              caja(iglA, F, u + 1.6, u + 2.2, s > 0 ? 6.9 : -7.25, s > 0 ? 7.25 : -6.9, 0.9, 13.6, cMuroB);
            }
            // la fachada: más alta que la nave, cuatro columnas adosadas, entablamento, cuerpo alto y frontón
            caja(iglA, F, 10.6, 12, -7.6, 7.6, 0, 17.4, cMuroB);
            for (const v of [-5.4, -1.9, 1.9, 5.4]) { cil(iglA, F, 12.3, v, 0.7, 11.4, 0.5, 0.44, 16, cMuro); caja(iglA, F, 11.8, 12.9, v - 0.6, v + 0.6, 11.4, 11.8, cMuroB); }
            caja(iglA, F, 11.9, 13.1, -7.9, 7.9, 11.8, 13.0, cMuro);
            pon(iglA, [P(F, 12.05, -7.6, 17.4), P(F, 12.05, 7.6, 17.4), P(F, 12.05, 0, 20.6)], cMuroB, R(F, 1, 0, 0));
            for (const s of [-1, 1]) quad(iglA, F, [[12.3, s * 8.0, 17.3], [12.3, 0, 20.9], [11.6, 0, 20.9], [11.6, s * 8.0, 17.3]], cMuro.clone().multiplyScalar(0.95), [1, 0, 0.3]);
            arco(iglV, F, "u", 12, 1, -1.7, 1.7, 0.7, 5.4, true, cHueco);                     // la puerta en arco
            for (const s of [-1, 1]) arco(iglV, F, "u", 12, 1, s * 3.7 - 0.7, s * 3.7 + 0.7, 1.2, 4.6, false, cHueco);
            arco(iglV, F, "u", 12, 1, -1.2, 1.2, 13.8, 15.6, true, cHueco);                   // la ventana del coro
            // el crucero y la cúpula sobre su tambor (con ventanas) y su linternilla
            caja(iglA, F, -17, -7, -11, 11, 0, 13, cMuro);
            caja(iglA, F, -17.2, -6.8, -11.2, 11.2, 12.6, 13.2, cMuroB);
            techo(iglA, F, -17, -7, -11, 11, 13.2, 3.4, "hip", cTeja, 0.35);
            const ud = -12;
            cil(iglA, F, ud, 0, 13, 18.6, 5.3, 5.3, 24, cMuro);
            cil(iglA, F, ud, 0, 18.6, 19.1, 5.7, 5.7, 24, cMuroB, cMuroB);
            for (let k = 0; k < 8; k++) { const a = TAU * (k + 0.5) / 8, Fd = marco(F.x + (ud * F.c) * M, F.y + (ud * F.s) * M, ia + a, z0);
              arco(iglV, Fd, "u", 5.3, 1, -0.6, 0.6, 15, 17.4, true, cHueco); }
            domo(iglA, F, ud, 0, 19.1, 5.5, 6.2, 24, 8, cMuro.clone().lerp(tonos.arena, 0.2));
            cil(iglA, F, ud, 0, 25.1, 27.0, 1.1, 1.1, 12, cMuroB, cMuroB);
            cil(iglA, F, ud, 0, 27.0, 28.4, 1.2, 0.08, 12, cMuro);
            // el campanario (genérico): fuste, cornisas, cuerpo de campanas con vanos y remate
            const tu = 8.4, tv = 9.6, tb = 2.8;
            caja(iglA, F, tu - tb, tu + tb, tv - tb, tv + tb, 0, 19, cMuro);
            caja(iglA, F, tu - tb - 0.3, tu + tb + 0.3, tv - tb - 0.3, tv + tb + 0.3, 18.6, 19.3, cMuroB);
            caja(iglA, F, tu - tb + 0.3, tu + tb - 0.3, tv - tb + 0.3, tv + tb - 0.3, 19.3, 24.6, cMuro);
            caja(iglA, F, tu - tb, tu + tb, tv - tb, tv + tb, 24.6, 25.2, cMuroB);
            for (const [eje, f, sg] of [["u", tu + tb - 0.3, 1], ["u", tu - tb + 0.3, -1], ["v", tv + tb - 0.3, 1], ["v", tv - tb + 0.3, -1]])
              arco(iglV, F, eje, f, sg, (eje === "u" ? tv : tu) - 1.0, (eje === "u" ? tv : tu) + 1.0, 20.2, 22.9, false, cHueco);
            for (const [eje, f, sg] of [["u", tu + tb, 1], ["u", tu - tb, -1], ["v", tv + tb, 1], ["v", tv - tb, -1]])
              arco(iglV, F, eje, f, sg, (eje === "u" ? tv : tu) - 0.7, (eje === "u" ? tv : tu) + 0.7, 9, 12.5, true, cHueco);
            cil(iglA, F, tu, tv, 25.2, 26.6, 2.3, 2.3, 16, cMuro);
            domo(iglA, F, tu, tv, 26.6, 2.4, 2.6, 16, 5, cMuro.clone().lerp(tonos.arena, 0.2));
            cil(iglA, F, tu, tv, 29.2, 30.6, 0.35, 0.05, 8, cMetal);
            if (noche) charcos.push([...P(F, 15, 0, 0.4), 11, 1.1]);
          }

          // ================= el mobiliario: faroles de cuello curvo, bancas, puestos y árboles en maceta
          const dm = mueb.pos.length / 3, dmL = muebL.pos.length / 3;
          for (const [x, y, a] of p.faroles) {
            const F = marco(x, y, a, alt(x, y) + 0.35 * M);
            cil(mueb, F, 0, 0, 0, 0.55, 0.2, 0.14, 8, cMetal);
            cil(mueb, F, 0, 0, 0.55, 3.9, 0.075, 0.06, 6, cMetal);
            // el cuello: cinco tramos que se curvan hacia la vía y bajan a la linterna
            let pu = 0, ph = 3.9;
            for (let k = 1; k <= 5; k++) { const th = Math.PI * 0.95 * k / 5, nu = 0.55 * Math.sin(th) + 0.12 * k, nh = 3.9 + 0.55 * Math.sin(th * 0.9) - 0.06 * k;
              const Fk = marco(F.x + pu * F.c * M, F.y + pu * F.s * M, a, F.z0), du = nu - pu, dh = nh - ph, Lk = Math.hypot(du, dh);
              const r = 0.045, nx = -dh / Lk * r, nz = du / Lk * r;
              for (const s of [-1, 1]) quad(mueb, Fk, [[0 + nx, s * r, ph + nz], [du + nx, s * r, nh + nz], [du - nx, s * r, nh - nz], [0 - nx, s * r, ph - nz]], cMetal, [0, s, 0]);
              quad(mueb, Fk, [[nx, -r, ph + nz], [du + nx, -r, nh + nz], [du + nx, r, nh + nz], [nx, r, ph + nz]], cMetal, [nx, 0, nz]);
              pu = nu; ph = nh; }
            const ul = pu;
            cil(mueb, F, ul, 0, ph - 0.12, ph + 0.02, 0.05, 0.05, 6, cMetal);
            cil(mueb, F, ul, 0, ph - 0.2, ph - 0.12, 0.3, 0.18, 8, cMetal, cMetal);                // el sombrero
            const q = muebL.pos.length / 3;
            cil(muebL, F, ul, 0, ph - 0.72, ph - 0.2, 0.16, 0.24, 8, noche ? cLuz : cVidrio.clone().lerp(cMuro, 0.35));
            malla.marcarLuz(muebL, q, noche ? 1 : 0);
            if (noche) charcos.push([...P(F, ul, 0, -0.3), 6.5, 0.85]);
          }
          for (const [x, y, a] of p.bancas) {
            const F = marco(x, y, a, alt(x, y) + 0.38 * M);
            for (const u of [-0.75, 0.75]) caja(mueb, F, u - 0.05, u + 0.05, -0.25, 0.25, 0, 0.42, cMetal);
            for (let k = 0; k < 3; k++) caja(mueb, F, -0.95, 0.95, -0.24 + k * 0.17, -0.1 + k * 0.17, 0.42, 0.47, cMadera.clone().multiplyScalar(0.95 + 0.05 * k));
            caja(mueb, F, -0.95, 0.95, -0.3, -0.25, 0.55, 0.9, cMadera);
          }
          for (const [x, y, a] of p.puestos) {
            const F = marco(x, y, a, alt(x, y) + 0.4 * M), tc = toldos[Math.floor(hz(Math.round(x * 3 + y), 13) * toldos.length)];
            for (const [u, v] of [[-1.3, -0.9], [1.3, -0.9], [-1.3, 0.9], [1.3, 0.9]]) caja(mueb, F, u - 0.05, u + 0.05, v - 0.05, v + 0.05, 0, 2.3, cMetal);
            caja(mueb, F, -1.25, 1.25, -0.55, 0.55, 0, 0.95, cMadera);
            for (let k = 0; k < 5; k++) caja(mueb, F, -1.05 + k * 0.45, -0.7 + k * 0.45, -0.35, 0.3, 0.95, 1.15 + 0.12 * hz(k + x, 14), toldos[(k + 2) % toldos.length].clone().lerp(cMuro, 0.3));
            for (let k = 0; k < 4; k++) quad(mueb, F, [[-1.5 + k * 0.75, -1.15, 2.35], [-0.75 + k * 0.75, -1.15, 2.35], [-0.75 + k * 0.75, 0, 2.75], [-1.5 + k * 0.75, 0, 2.75]], k % 2 ? cMuroB : tc, [0, -0.4, 1]);
            for (let k = 0; k < 4; k++) quad(mueb, F, [[-1.5 + k * 0.75, 1.15, 2.35], [-0.75 + k * 0.75, 1.15, 2.35], [-0.75 + k * 0.75, 0, 2.75], [-1.5 + k * 0.75, 0, 2.75]], k % 2 ? cMuroB : tc, [0, 0.4, 1]);
          }
          p.arboles.forEach(([x, y], k) => {
            const F = marco(x, y, 0, alt(x, y) + 0.4 * M);
            caja(mueb, F, -0.85, 0.85, -0.85, 0.85, 0, 0.7, cGrada);
            caja(mueb, F, -0.7, 0.7, -0.7, 0.7, 0.7, 0.72, cTierra);
            cil(mueb, F, 0, 0, 0.7, 3.2, 0.16, 0.12, 8, cMadera);
            bola(mueb, x, y, F.z0 + 4.2 * M, 2.1 + 0.4 * hz(k, 15), 1.7, cHoja, k, sem);
          });
          malla.marcarGrupo(mueb, dm, NG + 1); malla.marcarGrupo(muebL, dmL, NG + 1);
        }

        // ================= la obra (genérica): tierra movida, zanjas con su bordo, montones, tubos y bloques
        if (conObra) {
          const ps = p.paso;
          for (const [i, j] of p.celdas) {
            const x0 = cx + i * ps, y0 = cy + j * ps, cc = cTierra.clone().multiplyScalar(0.84 + 0.26 * hz(i * 331 + j, 16)), k = sombra(0, 1, 0);
            const q = obra.pos.length / 3;
            for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const x = x0 + a * ps * M, y = y0 + b * ps * M; obra.pos.push(...E(x, y, alt(x, y) + 0.3 * M)); obra.col.push(cc.r * k, cc.g * k, cc.b * k); }
            obra.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
          p.vias.forEach((v, n) => {
            cintaSuelo(obra, v.pts, 1.5, 0, 0.36, cTierraO, (i) => 0.9 + 0.15 * hz(n * 17 + i, 17));
            bordo(obra, v.pts, 1.9, 1.6, 0.75, cTierraC);
          });
          p.montones.forEach(([x, y, ru, h], k) => {
            bola(obra, x, y, alt(x, y) + 0.1 * M, ru, h, cTierraC.clone().multiplyScalar(0.92 + 0.12 * hz(k, 18)), 300 + k, sem);
            const F = marco(x + (ru + 3) * M, y, hz(k, 19) * TAU, alt(x + (ru + 3) * M, y) + 0.3 * M);
            if (k % 3 === 0) for (let r = 0; r < 2; r++) for (let c = 0; c < 3 - r; c++) tubo(obra, F, -2.5, 2.5, (c - 1 + r * 0.5) * 0.72, 0.36 + r * 0.62, 0.34, 12, cTubo);
            else if (k % 3 === 1) for (let c = 0; c < 4; c++) caja(obra, F, -0.6 + (c % 2) * 1.3, 0.6 + (c % 2) * 1.3, -0.6 + Math.floor(c / 2) * 1.4, 0.6 + Math.floor(c / 2) * 1.4, 0, 0.9 + 0.3 * hz(k * 7 + c, 20), cConc, { tope: cConc.clone().multiplyScalar(1.08) });
          });
        }

        // ================= las mallas
        const G = NG + 2;
        const mHoyMat = malla.material({ grupos: G, textura: 0.25, lejos: 0.4 }), mVentMat = malla.material({ grupos: G, luz: true, desfase: 1 });
        const mPiedra = malla.material({ desfase: 1, textura: 0.6, juntas: 1.4 }), mVias = malla.material({ desfase: 2, textura: 0.5, juntas: 0.9 });
        const mPlaza = malla.material({ desfase: 3, textura: 0.4, juntas: 2.4 });
        const mSal = malla.material({ textura: 0.15, lejos: 0.4 }), mMer = malla.material({ textura: 0.2, lejos: 0.4 }), mIgl = malla.material({ textura: 0.15, lejos: 0.4 });
        const mSalV = malla.material({ luz: true, desfase: 1 }), mMerV = malla.material({ luz: true, desfase: 1 }), mIglV = malla.material({ luz: true, desfase: 1 });
        const mMueb = malla.material({ grupos: G }), mMuebL = malla.material({ grupos: G, luz: true });
        const mObra = malla.material({ desfase: 1, textura: 1 });
        const ms = {};
        const pone = (k, acc, mat, orden) => { if (acc.pos.length) ms[k] = malla.poner(acc, mat, orden); };
        pone("piedra", piedra, mPiedra, 2); pone("vias", vias, mVias, 3); pone("plaza", plazaA, mPlaza, 3);
        pone("hoy", hoy, mHoyMat, 4); pone("vent", vent, mVentMat, 5);
        pone("sal", salA, mSal, 4); pone("salV", salV, mSalV, 5); pone("mer", merA, mMer, 4); pone("merV", merV, mMerV, 5);
        pone("igl", iglA, mIgl, 4); pone("iglV", iglV, mIglV, 5); pone("mueb", mueb, mMueb, 5); pone("muebL", muebL, mMuebL, 6);
        pone("obra", obra, mObra, 2);
        for (const m of [mVentMat, mSalV, mMerV, mIglV, mMuebL]) malla.encender(m, noche ? 1 : 0);
        // los charcos de luz (de noche): faroles, el pórtico del salón y la fachada de la iglesia
        for (const [X, Y, Z, rr, kk] of charcos) {
          const n = 16, q = luzA.pos.length / 3, col = cLuz.clone().multiplyScalar(0.34 * kk);
          luzA.pos.push(X, Y + 0.45 * M, Z); luzA.col.push(col.r, col.g, col.b);
          for (const [f, a] of [[0.5, 0.55], [1, 0]]) for (let i = 0; i < n; i++) { const t0 = TAU * i / n;
            luzA.pos.push(X + rr * f * Math.cos(t0) * M, Y + 0.45 * M, Z + rr * f * Math.sin(t0) * M); luzA.col.push(col.r * a, col.g * a, col.b * a); }
          for (let i = 0; i < n; i++) { const j = (i + 1) % n; luzA.idx.push(q, q + 1 + i, q + 1 + j, q + 1 + i, q + 1 + n + i, q + 1 + n + j, q + 1 + i, q + 1 + n + j, q + 1 + j); }
        }
        if (luzA.pos.length) ms.luz = malla.poner(luzA, malla.material({ aditivo: true, desfase: 6 }), 6);
        for (const m of [mHoyMat, mSal, mMer, mIgl, mPlaza, mPiedra, mVias]) m.uniforms.cTinte.value.copy(cAc);

        // ================= lo que se mueve: gente (hoy) y obreros y volteos (obra)
        const viasP = p.vias.map((v) => { const pts = []; for (let i = 0; i + 1 < v.pts.length; i += 2) pts.push([v.pts[i], v.pts[i + 1]]);
          const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, s, L: s[s.length - 1], peat: v.clase === "peatonal" }; })
          .filter((v) => v.L > 12);
        const gente = [];
        const NGt = conHoy ? clamp(p.gente | 0, 0, 40) : 0;
        if (NGt) {
          const nSit = Math.min(p.bancas.length, Math.round(NGt * 0.25)), nBuy = Math.min(p.puestos.length * 3, Math.round(NGt * 0.25));
          const nWalk = NGt - nSit - nBuy, orden = viasP.map((v, k) => k).sort((a, b) => (viasP[b].peat - viasP[a].peat) || (viasP[b].L - viasP[a].L));
          for (let i = 0; i < nWalk && orden.length; i++) {
            const k = orden[i % Math.min(orden.length, Math.max(4, Math.ceil(orden.length * 0.7)))];
            gente.push({ via: k, s0: hz(i, 21) * viasP[k].L * 2, v: 1.0 + 0.45 * hz(i, 22), d: (hz(i, 23) - 0.5) * 4.2, pose: "caminar" });
          }
          // en la plaza: gente que la cruza (va y viene de orilla a orilla)
          for (let i = 0; i < Math.min(4, Math.round(nWalk * 0.2)); i++) gente.push({ plaza: true, a: hz(i, 24) * TAU, v: 1.1 + 0.3 * hz(i, 25), f0: hz(i, 26), pose: "caminar" });
          for (let i = 0; i < nSit; i++) { const [x, y, a] = p.bancas[i]; gente.push({ x, y, a: a + Math.PI / 2, pose: { nombre: "sentado", banco: false }, quieto: true, dx: -0.45 + 0.9 * (i % 2) }); }
          for (let i = 0; i < nBuy; i++) {
            const [x, y, a] = p.puestos[i % p.puestos.length], j = Math.floor(i / p.puestos.length);
            if (j === 0) gente.push({ x, y, a, off: [0, 1.6], cara: -Math.PI / 2, pose: "atender", quieto: true });
            else gente.push({ x, y, a, off: [(j - 1.5) * 0.9, -2.0], cara: Math.PI / 2, pose: j === 1 ? "hablar" : "de_pie", quieto: true });
          }
        }
        if (conObra) {
          for (let i = 0; i < clamp(Math.round((p.gente | 0) * 0.5) + 2, 0, 16); i++) {
            const mo = p.montones.length ? p.montones[i % p.montones.length] : [cx, cy, 4, 2], an = hz(i, 27) * TAU, r = mo[2] + 1.5 + 2 * hz(i, 28);
            const pose = ["rastrillar", "cargar", "caminar", "de_pie", "cuclillas", "rastrillar"][i % 6];
            gente.push({ obra: true, x: mo[0] + Math.cos(an) * r, y: mo[1] + Math.sin(an) * r, a: an + Math.PI, pose, amp: pose === "caminar" ? 6 : pose === "rastrillar" ? 1.0 : 0, fase: hz(i, 29) * TAU });
          }
        }
        const flP = gente.length ? ctx.flota("persona", gente.length, { tamano: 1.45, lev: 0.38, orden: 6, semilla: (p.semilla * 13 + np * 7) % 991,
          color: (i) => camisas[(i + Math.floor(hz(1, 30) * camisas.length)) % camisas.length], pose: (i) => gente[i].pose || "caminar" }) : null;
        const NV = conObra ? clamp(p.volteos | 0, 0, 6) : 0;
        const volteos = []; for (let i = 0; i < NV; i++) volteos.push({ r: RR * (0.3 + 0.35 * hz(i, 31)), w: (hz(i, 32) < 0.5 ? 1 : -1) * (4.5 / (RR * 0.5)), f0: hz(i, 33) * TAU, e: 0.65 + 0.3 * hz(i, 34), rot: hz(i, 35) * TAU });
        const flV = NV && MAQ.OBJETOS.volteo ? ctx.flota("volteo", NV, { tamano: 1.15, orden: 6, semilla: p.semilla % 991, pose: "rodar" }) : null;

        const est = { id: p.id, p, ms, mHoyMat, mVentMat, mMueb, mMuebL, mSal, mMer, mIgl, mPlaza, mPiedra, mVias, grupos, NG, conHoy, conObra, gente, flP, viasP, volteos, flV,
          cx, cy, RR, kPrev: null };
        MAQ.PASEOCAYALA.piezas[p.id] = { centro: [cx, cy], salon: p.salon, iglesia: p.iglesia, mercado: p.mercado, plaza: p.plaza,
          crecer: (t) => MAQ.PIEZAS.paseocayala._estado(t, est, ctx).kHoy };
        return est;
      });
    },

    // el estado de las épocas en t: kHoy (0–1 lo de hoy), u (avance de un «transformar»), kObra (0–1 la obra)
    _estado(t, s, ctx) {
      const { clamp } = ctx, EP = ctx.cuadro && ctx.cuadro.epoca && ctx.cuadro.epoca[s.id];
      if (!EP) return { u: null, kHoy: s.p.epoca === "hoy" ? 1 : 0, kObra: s.p.epoca === "obra" ? 1 : 0, EP: null };
      const aHoy = EP.a === "hoy", deHoy = EP.de === "hoy", u = EP.u;
      const kObra = EP.a === "obra" ? clamp(EP.tierra * 1.2, 0, 1) * (deHoy ? 1 : 1) : EP.de === "obra" ? 1 - ease(clamp((u - 0.72) / 0.14, 0, 1)) : 0;
      return { u: aHoy ? u : null, kHoy: aHoy ? ease(clamp((u - 0.3) / 0.6, 0, 1)) : deHoy ? 1 - EP.viejo : 0, kObra, EP, aHoy, deHoy };
    },

    en(t, lista, ctx) {
      const { clamp, malla } = ctx, M = ctx.metros(1);
      for (const s of lista) {
        const st = MAQ.PIEZAS.paseocayala._estado(t, s, ctx), ms = s.ms;
        // ---- lo de hoy: sin obra, todo o nada; con un «transformar» a «hoy», cada grupo de casas sube en su turno
        const grow = (a, d) => (st.aHoy ? ease(clamp((st.u - a) / d, 0, 1)) : st.deHoy ? 1 - st.EP.viejo : st.kHoy);
        const kCasas = (g) => grow(0.32 + 0.4 * g.ord, 0.14);
        const kPiedra = grow(0.7, 0.12), kMueb = grow(0.8, 0.1), kSal = grow(0.3, 0.16), kMer = grow(0.5, 0.16), kIgl = grow(0.82, 0.14);
        const firma = s.conHoy ? [kPiedra, kMueb, kSal, kMer, kIgl, ...s.grupos.map(kCasas)].map((v) => v.toFixed(3)).join() : "";
        if (s.conHoy && firma !== s.kPrev) {
          s.kPrev = firma;
          let alguna = false;
          for (const g of s.grupos) { const k = kCasas(g); alguna = alguna || k > 0.001;
            malla.hundir(s.mHoyMat, g.g, (1 - k) * g.H * M); malla.hundir(s.mVentMat, g.g, (1 - k) * g.H * M); }
          if (ms.hoy) ms.hoy.visible = alguna; if (ms.vent) ms.vent.visible = alguna;
          malla.hundir(s.mMueb, s.NG + 1, (1 - kMueb) * 12 * M); malla.hundir(s.mMuebL, s.NG + 1, (1 - kMueb) * 12 * M);
          if (ms.mueb) ms.mueb.visible = kMueb > 0.001; if (ms.muebL) ms.muebL.visible = kMueb > 0.001;
          for (const [k, kk, H] of [["sal", kSal, 30], ["salV", kSal, 30], ["mer", kMer, 16], ["merV", kMer, 16], ["igl", kIgl, 32], ["iglV", kIgl, 32]])
            if (ms[k]) { ms[k].visible = kk > 0.001; ms[k].position.y = -(1 - kk) * H * M; }
          for (const k of ["piedra", "vias", "plaza"]) if (ms[k]) { ms[k].visible = kPiedra > 0.001; ms[k].position.y = -(1 - kPiedra) * 2 * M; }
          if (ms.luz) ms.luz.visible = kMueb > 0.5;
        }
        // ---- la obra: se queda hasta que la piedra la tapa
        const kO = s.conObra ? st.kObra : 0;
        if (ms.obra) { ms.obra.visible = kO > 0.001; ms.obra.position.y = -(1 - kO) * 3 * M; }
        // ---- resaltar: el paseo entero o un elemento (1 salón, 2 mercado, 3 iglesia, 4 plaza)
        const b = ctx.cuadro.brillo[s.id], kp = b ? clamp((b - 1) / 0.9, 0, 1) : 0, el = [0, 0, 0, 0, 0];
        for (const e of ctx.cuadro.elementos[s.id] || []) if (e.i >= 0 && e.i < 5) el[e.i] = Math.max(el[e.i], clamp(e.k, 0, 1));
        const kA = Math.max(kp, el[0]);
        s.mHoyMat.uniforms.uTinte.value = 0.12 * kA; s.mPiedra.uniforms.uTinte.value = 0.08 * kA; s.mVias.uniforms.uTinte.value = 0.08 * kA;
        s.mSal.uniforms.uTinte.value = Math.max(0.12 * kA, 0.4 * el[1]); s.mSal.uniforms.uBrillo.value = 1 + 0.25 * el[1];
        s.mMer.uniforms.uTinte.value = Math.max(0.12 * kA, 0.4 * el[2]); s.mMer.uniforms.uBrillo.value = 1 + 0.25 * el[2];
        s.mIgl.uniforms.uTinte.value = Math.max(0.12 * kA, 0.4 * el[3]); s.mIgl.uniforms.uBrillo.value = 1 + 0.25 * el[3];
        s.mPlaza.uniforms.uTinte.value = Math.max(0.08 * kA, 0.45 * el[4]);
        // ---- la gente: camina por las vías (va y viene), cruza la plaza, se sienta, compra; los obreros con su pose
        if (s.flP) {
          const kG = st.aHoy ? ease(clamp((st.u - 0.86) / 0.1, 0, 1)) : st.kHoy;
          s.gente.forEach((g, i) => {
            if (g.obra) {
              const ca = Math.cos(g.a), sa = Math.sin(g.a), ph = t * (g.pose === "caminar" ? 0.2 : 0.5) + g.fase;
              const off = g.amp * Math.sin(ph), vel = g.amp * Math.cos(ph) * (g.pose === "caminar" ? 0.2 : 0.5), sg = vel >= 0 ? 1 : -1;
              const k = kO > 0.4 ? 1 : 0;
              s.flP.poner(i, g.x + ca * off * M, g.y + sa * off * M, g.pose === "caminar" ? ca * sg : ca, g.pose === "caminar" ? sa * sg : sa, k, 0, Math.abs(vel));
              return;
            }
            const k = kG > 0.5 ? 1 : 0;
            if (g.via !== undefined) {
              const V = s.viasP[g.via], L = V.L, w = (((g.s0 + g.v * t) % (2 * L)) + 2 * L) % (2 * L), ida = w < L, u = ida ? w : 2 * L - w;
              let j = 0; while (j < V.s.length - 2 && V.s[j + 1] < u) j++;
              const a = V.pts[j], b2 = V.pts[j + 1], lg = Math.max(1e-6, V.s[j + 1] - V.s[j]), f = clamp((u - V.s[j]) / lg, 0, 1);
              const dx = (b2[0] - a[0]) / lg, dy = (b2[1] - a[1]) / lg, sg = ida ? 1 : -1;
              const d = g.d * sg;
              s.flP.poner(i, a[0] + (b2[0] - a[0]) * f - dy * d * M, a[1] + (b2[1] - a[1]) * f + dx * d * M, dx * sg, dy * sg, k, 0, g.v);
            } else if (g.plaza) {
              const [px, py, pr] = s.p.plaza, Lp = 2 * pr * 0.8, w = (((g.f0 * 2 * Lp + g.v * t) % (2 * Lp)) + 2 * Lp) % (2 * Lp), ida = w < Lp, u = (ida ? w : 2 * Lp - w) - Lp / 2;
              const dx = Math.cos(g.a), dy = Math.sin(g.a), sg = ida ? 1 : -1;
              s.flP.poner(i, px + dx * u * M + (-dy) * 1.2 * sg * M, py + dy * u * M + dx * 1.2 * sg * M, dx * sg, dy * sg, k, 0, g.v);
            } else {
              const a = g.a, ca = Math.cos(a), sa = Math.sin(a);
              let x = g.x, y = g.y, dx = ca, dy = sa;
              if (g.off) { x += (g.off[0] * ca - g.off[1] * sa) * M; y += (g.off[0] * sa + g.off[1] * ca) * M; const c2 = a + g.cara; dx = Math.cos(c2); dy = Math.sin(c2); }
              else if (g.dx !== undefined) { const ab = a - Math.PI / 2; x += Math.cos(ab) * g.dx * M; y += Math.sin(ab) * g.dx * M; }
              s.flP.poner(i, x, y, dx, dy, k, 0, 0);
            }
          });
          s.flP.listo();
        }
        // ---- los volteos: dan vueltas por la obra (posición = función de t)
        if (s.flV) {
          s.volteos.forEach((v, i) => {
            const a = v.f0 + v.w * t, cr = Math.cos(v.rot), sr = Math.sin(v.rot);
            const lx = Math.cos(a) * v.r, ly = Math.sin(a) * v.r * v.e, tx = -Math.sin(a) * v.r * Math.sign(v.w), ty = Math.cos(a) * v.r * v.e * Math.sign(v.w);
            s.flV.poner(i, s.cx + (lx * cr - ly * sr) * M, s.cy + (lx * sr + ly * cr) * M, tx * cr - ty * sr, tx * sr + ty * cr, kO > 0.4 ? 1 : 0, 0, 4.5);
          });
          s.flV.listo();
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
