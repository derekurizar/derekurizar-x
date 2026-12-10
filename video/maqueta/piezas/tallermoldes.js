// Pieza «tallermoldes» (ficha: tallermoldes.json; reglas: scripts/maqueta_tipos/tallermoldes.py): el taller de moldes de una
// alfombra de aserrín, genérico y sin marcas ni familia real. Centrado en `lugar`, orientado por `rumbo` (u: hacia el frente
// abierto; v: a su izquierda). METROS.
// - EL CUARTO (v > 0): una habitación pequeña de una casa vista en corte (muro del fondo y muro izquierdo enteros, con
//   ventana enrejada; el frente y el tabique hacia el patio cortados a media rodilla). Adentro: la MESA DE DIBUJO con su
//   lámpara y el pliego de cartón donde el boceto se traza línea por línea (fase «boceto»); el BANCO DE CALADO con la lámina
//   (`material`: cartón o plywood) y la SIERRA CALADORA eléctrica (cable al tomacorriente) que recorre el contorno de cada
//   figura: la figura queda hueca y su recorte cae a una caja (fase «calado»); los MOLDES de distintos tamaños (centro,
//   guardas, esquineras) recostados contra el muro (o colgados, `moldes`), una pila en el piso y una repisa con rollos.
// - EL PATIO (v < 0): torta, muro de block con la puerta de la casa; costales y el montón de aserrín crudo, el CERNIDOR que
//   se menea y deja caer el fino, los RECIPIENTES del tinte (agua caliente que humea y pasa al color, fase «tenido»), una
//   estufa con su olla y los MONTONES de colores que crecen sobre su plástico; escobas y macetas.
// - CON VIDA (seek puro): `personas` (de ellas, `mujeres` con el objeto mujer) dibujan, calan, menean el tinte, ciernen,
//   extienden un montón y llevan una palangana; vapor, llama y polvo. De noche (ES.noche) se encienden la ventana, la
//   lámpara de la mesa y los focos de pared, con su charco de luz.
// LA FASE MANDA: con un evento que escribe «boceto», «calado» o «tenido», esa fase; si no, el parámetro del mismo nombre.
// Publica MAQ.TALLERMOLDES.piezas[id] = {sierra(t), fases} y sus lugares (tallermoldes.py). Sin colores escritos; sin texto.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const BASE = 0.1;                       // el piso: un plano publicado a 0.1 m (tallermoldes.py)
  const MEDIDAS = { uB: -3, uF: 3, vL: 7, vP: -7 };
  // el diseño genérico (coordenadas −1…1): el círculo del centro, ocho pétalos y cuatro esquinas (el mismo en boceto y lámina)
  const elipse = (cx, cy, rx, ry, a, n = 16) => {
    const P = [], ca = Math.cos(a), sa = Math.sin(a);
    for (let i = 0; i < n; i++) { const t = TAU * i / n, x = rx * Math.cos(t), y = ry * Math.sin(t); P.push([cx + x * ca - y * sa, cy + x * sa + y * ca]); }
    return P;
  };
  const rombo = (cx, cy, r) => [[cx + r, cy], [cx, cy + r * 1.3], [cx - r, cy], [cx, cy - r * 1.3]];
  const DISENO = (() => {
    const S = [elipse(0, 0, 0.2, 0.2, 0, 20)];
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; S.push(elipse(0.52 * Math.cos(a), 0.52 * Math.sin(a), 0.24, 0.09, a, 14)); }
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) S.push(rombo(0.82 * sx, 0.8 * sy, 0.11));
    return S;
  })();
  const MOTIVO = {
    centro: DISENO,
    guarda: (() => { const S = []; for (let i = 0; i < 6; i++) { const x = -0.83 + 0.333 * i; S.push(i % 2 ? elipse(x, 0, 0.1, 0.45, 0, 12) : rombo(x, 0, 0.11)); } return S; })(),
    esquina: (() => { const S = [elipse(-0.45, -0.45, 0.3, 0.3, 0, 14)]; for (let k = 0; k < 3; k++) { const a = k * Math.PI / 4; S.push(elipse(-0.45 + 0.85 * Math.cos(a), -0.45 + 0.85 * Math.sin(a), 0.22, 0.09, a, 12)); } return S; })(),
  };
  MAQ.TALLERMOLDES = MAQ.TALLERMOLDES || { MEDIDAS, DISENO, MOTIVO, piezas: {} };

  MAQ.PIEZAS.tallermoldes = {
    orden: 8,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const ico1 = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      // ---- los tonos (todos del estilo)
      const cBaldosa = tonos.pavimento.clone().lerp(tonos.techo, 0.25).multiplyScalar(oscuro ? 1.15 : 0.95);
      const cTorta = tonos.pavimento.clone().lerp(tonos.calle, 0.35).multiplyScalar(oscuro ? 1.0 : 0.92);
      const cTierra = lin(COL.tierra_media).lerp(tonos.arena, 0.35).multiplyScalar(oscuro ? 0.95 : 0.85);
      const cRepello = tonos.muro.clone().lerp(lin(COL.costa), 0.2);
      const cCorte = tonos.muro.clone().lerp(tonos.asfalto, 0.25).multiplyScalar(0.92);
      const cBlock = tonos.muro.clone().lerp(tonos.pavimento, 0.35);
      const cZocalo = tonos.muro.clone().lerp(tonos.asfalto, 0.45);
      const cHueco = tonos.suelo.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.25);
      const cHierro = tonos.asfalto.clone().lerp(tonos.linea, 0.3).multiplyScalar(0.8);
      const cMetal = tonos.asfalto.clone().lerp(tonos.pavimento, 0.45);
      const cMadera = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.55) : tonos.linea.clone().lerp(tonos.techo, 0.45);
      const cTabla = cMadera.clone().lerp(lin(COL.tierra_media), 0.45).multiplyScalar(oscuro ? 1.05 : 1.1);
      const cCarton = lin(COL.tierra_alta).lerp(lin(COL.tierra_media), 0.35).lerp(tonos.arena, 0.2).multiplyScalar(oscuro ? 0.85 : 1.0);
      const cPlywood = lin(COL.tierra_alta).lerp(lin(COL.costa), 0.35).multiplyScalar(oscuro ? 0.85 : 1.0);
      const cPliego = lin(COL.costa).lerp(tonos.arena, 0.3);
      const cLapiz = tonos.asfalto.clone().multiplyScalar(0.35);
      const cAserrin = lin(COL.tierra_alta).lerp(tonos.arena, 0.5).multiplyScalar(oscuro ? 0.9 : 1.0);
      const cCostal = lin(COL.tierra_alta).lerp(lin(COL.tierra_media), 0.3).multiplyScalar(oscuro ? 0.7 : 0.92);
      const cPlastico = tonos.secundario.clone().lerp(tonos.asfalto, 0.5).multiplyScalar(0.8);
      const cRecip = tonos.secundario.clone().lerp(tonos.muro, 0.35);
      const cHerramienta = tonos.secundario.clone().lerp(tonos.asfalto, 0.35);
      const cLuz = lin(COL.luces);
      const cApagado = tonos.muro.clone().lerp(lin(COL.costa), 0.5).multiplyScalar(0.85);
      const cVapor = tonos.muro.clone().lerp(lin(COL.costa), 0.6);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.12).multiplyScalar(oscuro ? 1.5 : 0.9);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
      const cLamina = tonos.techo.clone().lerp(tonos.asfalto, 0.35).lerp(lin(COL.costa), 0.2);
      const cVecino = [tonos.muro.clone().lerp(lin(COL.tierra_alta), 0.3), tonos.muro.clone().lerp(lin(COL.costa), 0.4), tonos.muro.clone().lerp(tonos.techo, 0.25)];
      // los colores del aserrín (lo protagonista): azul, morado, rojo, naranja, verde y el acento
      const TINTES = [tonos.agua.clone().lerp(tonos.secundario, 0.15), tonos.mal.clone().lerp(tonos.agua, 0.5), tonos.mal.clone(), tonos.medio.clone(), tonos.bien.clone(), tonos.acento.clone()];
      const UP = [0, 1, 0];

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
      const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

      return piezas.map((p, np) => {
        const M = metros(1), G = MEDIDAS;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const D2 = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const R3 = (du, dv, up = 0) => { const [dx, dy] = D2(du, dv); return [dx, up, -dy]; };
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.suelo(x, y) + (h + BASE) * M, -y]; };
        const lit = noche;
        const plywood = p.material === "plywood", cLam = plywood ? cPlywood : cCarton, grosor = plywood ? 0.018 : 0.006;
        const nCol = clamp(p.colores | 0, 3, 6), nRec = Math.min(nCol, 4);
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        const caja = (acc, u0, u1, v0, v1, h0, h1, col, colTapa) => {
          cara(acc, [E(u0, v0, h1), E(u1, v0, h1), E(u1, v1, h1), E(u0, v1, h1)], colTapa || col, UP);
          cara(acc, [E(u0, v0, h0), E(u0, v1, h0), E(u0, v1, h1), E(u0, v0, h1)], col, R3(-1, 0));
          cara(acc, [E(u1, v0, h0), E(u1, v1, h0), E(u1, v1, h1), E(u1, v0, h1)], col, R3(1, 0));
          cara(acc, [E(u0, v0, h0), E(u1, v0, h0), E(u1, v0, h1), E(u0, v0, h1)], col, R3(0, -1));
          cara(acc, [E(u0, v1, h0), E(u1, v1, h0), E(u1, v1, h1), E(u0, v1, h1)], col, R3(0, 1));
        };
        // un cilindro vertical (u, v), de h0 a h1, radios r0 abajo y r1 arriba; `tapa`: color de la tapa (o nada)
        const cil = (acc, u, v, h0, h1, r0, r1, seg, col, tapa) => {
          for (let i = 0; i < seg; i++) {
            const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg, am = (a0 + a1) / 2;
            cara(acc, [E(u + r0 * Math.cos(a0), v + r0 * Math.sin(a0), h0), E(u + r0 * Math.cos(a1), v + r0 * Math.sin(a1), h0), E(u + r1 * Math.cos(a1), v + r1 * Math.sin(a1), h1), E(u + r1 * Math.cos(a0), v + r1 * Math.sin(a0), h1)], col, R3(Math.cos(am), Math.sin(am)));
            if (tapa) cara(acc, [E(u, v, h1), E(u + r1 * Math.cos(a0), v + r1 * Math.sin(a0), h1), E(u + r1 * Math.cos(a1), v + r1 * Math.sin(a1), h1), E(u + r1 * Math.cos(a1), v + r1 * Math.sin(a1), h1)], tapa, UP);
          }
        };
        // un polígono plano (lista [u, v]) a la altura h, en abanico (cada triángulo es una cara de 6 índices)
        const plano = (acc, pts, h, col) => {
          let cu = 0, cv = 0; for (const q of pts) { cu += q[0]; cv += q[1]; } cu /= pts.length; cv /= pts.length;
          const C = E(cu, cv, h);
          for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], B = E(b[0], b[1], h); cara(acc, [C, E(a[0], a[1], h), B, B], col, UP); }
          return pts.length;
        };
        const conLuz = (acc, v, fn) => { const q = acc.pos.length / 3; fn(); malla.marcarLuz(acc, q, v); };

        const piso = malla.nueva(), muros = malla.nueva(), madera = malla.nueva(), fierro = malla.nueva(), cosas = malla.nueva();
        const lam = malla.nueva(), veg = malla.nueva(), luces = malla.nueva(), charcos = malla.nueva();
        const brillos = [], focos = [];

        // ================= el piso: baldosa en el cuarto, torta en el patio, tierra al frente
        for (let i = 0; i < 15; i++) for (let j = 0; j < 17; j++) {
          const a0 = G.uB + 0.4 * i, a1 = a0 + 0.4, b0 = 0.15 + 0.4 * j, b1 = Math.min(G.vL, b0 + 0.4);
          if (b0 >= G.vL) continue;
          cara(piso, [E(a0 + 0.012, b0 + 0.012, 0), E(a1 - 0.012, b0 + 0.012, 0), E(a1 - 0.012, b1 - 0.012, 0), E(a0 + 0.012, b1 - 0.012, 0)], cBaldosa.clone().multiplyScalar((i + j) % 2 ? 0.9 : 1.0).multiplyScalar(0.95 + 0.08 * hz(i * 31 + j, 1)), UP);
        }
        cara(piso, [E(G.uB, 0, -0.004), E(G.uF, 0, -0.004), E(G.uF, G.vL, -0.004), E(G.uB, G.vL, -0.004)], cBaldosa.clone().multiplyScalar(0.6), UP);   // las juntas
        for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) {
          const a0 = G.uB + 1.5 * i, a1 = a0 + 1.5, b0 = G.vP + 1.4 * j, b1 = b0 + 1.4;
          cara(piso, [E(a0 + 0.015, b0 + 0.015, 0), E(a1 - 0.015, b0 + 0.015, 0), E(a1 - 0.015, b1 - 0.015, 0), E(a0 + 0.015, b1 - 0.015, 0)], cTorta.clone().multiplyScalar(0.9 + 0.12 * hz(i * 13 + j, 2)), UP);
        }
        cara(piso, [E(G.uB, G.vP, -0.004), E(G.uF, G.vP, -0.004), E(G.uF, 0, -0.004), E(G.uB, 0, -0.004)], cTorta.clone().multiplyScalar(0.7), UP);
        cara(piso, [E(G.uF + 0.15, G.vP - 0.2, -BASE + 0.01), E(G.uF + 3.5, G.vP - 0.2, -BASE + 0.01), E(G.uF + 3.5, G.vL + 0.2, -BASE + 0.01), E(G.uF + 0.15, G.vL + 0.2, -BASE + 0.01)], cTierra, UP);
        cara(piso, [E(G.uF + 0.15, G.vP - 0.2, -BASE), E(G.uF + 0.15, G.vL + 0.2, -BASE), E(G.uF + 0.15, G.vL + 0.2, 0), E(G.uF + 0.15, G.vP - 0.2, 0)], cZocalo, R3(1, 0));

        // ================= los muros del cuarto: el fondo y el izquierdo enteros (2.7 m), el frente y el tabique cortados
        const HM = 2.7, HC = 0.35;
        caja(muros, G.uB - 0.2, G.uB, 0, G.vL + 0.2, 0, HM, cRepello, cCorte);
        caja(muros, G.uB, G.uF + 0.15, G.vL, G.vL + 0.2, 0, HM, cRepello, cCorte);
        caja(muros, G.uB, G.uB + 0.02, 0.15, G.vL, 0, 0.12, cZocalo);
        caja(muros, G.uB, G.uF, G.vL - 0.02, G.vL, 0, 0.12, cZocalo);
        caja(muros, G.uF, G.uF + 0.15, 0, G.vL, 0, HC, cRepello, cCorte);                         // el frente cortado
        caja(muros, G.uB, -0.2, 0, 0.15, 0, HC, cRepello, cCorte);                                // el tabique, con su puerta
        caja(muros, 0.9, G.uF, 0, 0.15, 0, HC, cRepello, cCorte);
        // la ventana enrejada del muro izquierdo (encendida de noche) y la puerta del fondo del cuarto
        conLuz(luces, lit ? 1 : 0, () => {
          cara(luces, [E(-0.9, G.vL - 0.015, 1.0), E(0.7, G.vL - 0.015, 1.0), E(0.7, G.vL - 0.015, 2.1), E(-0.9, G.vL - 0.015, 2.1)], lit ? cLuz.clone().multiplyScalar(0.7) : cHueco, R3(0, -1));
        });
        for (const [a, b] of [[-0.98, -0.9], [0.7, 0.78]]) caja(madera, a, b, G.vL - 0.06, G.vL - 0.01, 0.95, 2.18, cMadera);
        caja(madera, -0.98, 0.78, G.vL - 0.07, G.vL - 0.01, 0.92, 1.0, cMadera);
        caja(madera, -0.98, 0.78, G.vL - 0.06, G.vL - 0.01, 2.1, 2.18, cMadera);
        for (let k = 1; k < 6; k++) { const u = -0.9 + 1.6 * k / 6; tubo(fierro, E(u, G.vL - 0.04, 1.0), E(u, G.vL - 0.04, 2.1), 0.01 * M, 4, cHierro); }
        tubo(fierro, E(-0.9, G.vL - 0.04, 1.55), E(0.7, G.vL - 0.04, 1.55), 0.01 * M, 4, cHierro);
        caja(madera, G.uB + 0.005, G.uB + 0.05, 5.9, 6.9, 0, 2.1, cMadera.clone().multiplyScalar(0.85));
        // el foco de pared del cuarto y el del patio (encendidos de noche, con su charco)
        const focoPared = (u, v, h) => {
          tubo(fierro, E(G.uB + 0.01, v, h + 0.2), E(u, v, h + 0.2), 0.015 * M, 5, cHierro);
          tubo(fierro, E(u, v, h + 0.2), E(u, v, h + 0.08), 0.01 * M, 4, cHierro);
          conLuz(luces, lit ? 1 : 0, () => gema(luces, ico1, E(u, v, h), 0.07 * M, 0.085 * M, 0.07 * M, 0, lit ? cLuz : cApagado, lit ? 1 : 0.2));
          focos.push([u, v]); if (lit) brillos.push(E(u, v, h));
        };
        focoPared(G.uB + 0.35, 3.6, 2.25);
        focoPared(G.uB + 0.35, -3.4, 2.05);
        caja(cosas, G.uB, G.uB + 0.03, 0.85, 0.95, 0.38, 0.48, cApagado);                         // el tomacorriente

        // ================= la repisa del fondo con rollos de cartón y botes
        for (const h of [1.35, 1.8]) {
          caja(madera, G.uB, G.uB + 0.32, 4.7, 6.7 - 0.9, h, h + 0.03, cTabla);
          for (const v of [4.8, 5.7]) caja(fierro, G.uB, G.uB + 0.25, v - 0.015, v + 0.015, h - 0.12, h, cHierro);
        }
        for (let i = 0; i < 5; i++) {                                                             // rollos acostados
          const v0 = 4.75 + 0.02 * i, R0 = 0.05 + 0.015 * hz(i, 3), u = G.uB + 0.06 + 0.06 * (i % 4), h = 1.38 + R0 + (i > 3 ? 0.1 : 0);
          tubo(cosas, E(u, v0, h), E(u, v0 + 0.95, h), R0 * M, 10, cCarton.clone().multiplyScalar(0.85 + 0.2 * hz(i, 4)));
        }
        for (let i = 0; i < 4; i++) cil(cosas, G.uB + 0.16, 4.85 + 0.22 * i, 1.83, 1.83 + 0.14 + 0.05 * hz(i, 5), 0.055, 0.055, 10, TINTES[i % nCol].clone().lerp(cMetal, 0.55), cMetal);

        // ================= la mesa de dibujo, el pliego de cartón, la lámpara y el boceto (fase «boceto»)
        const mesaU = [-1.25, -0.15], mesaV = [4.6, 6.2], hMesa = 0.78;
        caja(madera, mesaU[0], mesaU[1], mesaV[0], mesaV[1], hMesa - 0.04, hMesa, cTabla, cTabla.clone().multiplyScalar(1.08));
        for (const u of [mesaU[0] + 0.06, mesaU[1] - 0.06]) for (const v of [mesaV[0] + 0.06, mesaV[1] - 0.06]) caja(madera, u - 0.03, u + 0.03, v - 0.03, v + 0.03, 0, hMesa - 0.04, cMadera);
        caja(madera, mesaU[0] + 0.06, mesaU[1] - 0.06, mesaV[0] + 0.05, mesaV[0] + 0.08, 0.15, 0.2, cMadera);
        const pl = { cu: -0.75, cv: 5.3, hu: 0.36, hv: 0.52 };
        caja(lam, pl.cu - pl.hu, pl.cu + pl.hu, pl.cv - pl.hv, pl.cv + pl.hv, hMesa, hMesa + 0.004, cCarton, cPliego);
        caja(lam, mesaU[1] - 0.22, mesaU[1] - 0.04, mesaV[0] + 0.1, mesaV[0] + 0.62, hMesa, hMesa + 0.006, cPliego.clone().multiplyScalar(0.92));   // otros pliegos
        tubo(cosas, E(-0.3, 4.75, hMesa + 0.01), E(-0.3, 5.35, hMesa + 0.01), 0.008 * M, 5, cMetal);                       // la regla
        tubo(cosas, E(-0.42, 5.9, hMesa + 0.008), E(-0.36, 6.05, hMesa + 0.008), 0.005 * M, 5, cHerramienta);             // un lápiz
        // la lámpara de la mesa (base, brazo, pantalla; de noche encendida)
        const lu = -0.28, lv = 6.05;
        cil(fierro, lu, lv, hMesa, hMesa + 0.03, 0.09, 0.09, 12, cHerramienta, cHerramienta);
        tubo(fierro, E(lu, lv, hMesa + 0.03), E(lu - 0.12, lv - 0.05, hMesa + 0.42), 0.012 * M, 6, cHierro);
        tubo(fierro, E(lu - 0.12, lv - 0.05, hMesa + 0.42), E(lu - 0.3, lv - 0.25, hMesa + 0.5), 0.012 * M, 6, cHierro);
        cil(fierro, lu - 0.32, lv - 0.27, hMesa + 0.38, hMesa + 0.5, 0.11, 0.05, 12, cHerramienta);
        conLuz(luces, lit ? 1 : 0, () => gema(luces, ico1, E(lu - 0.32, lv - 0.27, hMesa + 0.39), 0.045 * M, 0.03 * M, 0.045 * M, 0, lit ? cLuz : cApagado, lit ? 1 : 0.2));
        if (lit) { brillos.push(E(lu - 0.32, lv - 0.27, hMesa + 0.36)); focos.push([pl.cu, pl.cv, 1.6]); }
        // el boceto: el marco y el diseño, línea por línea (cada tramo es una cara)
        const bocetoAcc = malla.nueva(), bocetoN = [];
        {
          const w = 0.006, mapa = (q) => [pl.cu + q[1] * pl.hu * 0.86, pl.cv + q[0] * pl.hv * 0.86], h = hMesa + 0.006;
          const linea = (A, B) => {
            const du = B[0] - A[0], dv = B[1] - A[1], l = Math.hypot(du, dv) || 1, nu = -dv / l * w, nv = du / l * w;
            cara(bocetoAcc, [E(A[0] + nu, A[1] + nv, h), E(B[0] + nu, B[1] + nv, h), E(B[0] - nu, B[1] - nv, h), E(A[0] - nu, A[1] - nv, h)], cLapiz, UP);
          };
          const marco = [[-0.97, -0.97], [0.97, -0.97], [0.97, 0.97], [-0.97, 0.97]].map(mapa);
          for (let i = 0; i < 4; i++) { const A = marco[i], B = marco[(i + 1) % 4]; for (let k = 0; k < 6; k++) linea([A[0] + (B[0] - A[0]) * k / 6, A[1] + (B[1] - A[1]) * k / 6], [A[0] + (B[0] - A[0]) * (k + 1) / 6, A[1] + (B[1] - A[1]) * (k + 1) / 6]); }
          for (const sh of DISENO) { const P = sh.map(mapa); for (let i = 0; i < P.length; i++) { linea(P[i], P[(i + 1) % P.length]); bocetoN.push(mapa(sh[(i + 1) % sh.length])); } }
        }
        const NB = bocetoAcc.idx.length / 6;
        const matBo = malla.material({ desfase: 4 }); mats.push(matBo);
        const meshBo = new THREE.Mesh(malla.geometria(bocetoAcc), matBo); meshBo.frustumCulled = false; meshBo.renderOrder = 4; scene.add(meshBo);

        // ================= el banco de calado y la lámina (fase «calado»)
        const bU = [-0.95, 0.0], bV = [1.3, 3.3], hBanco = 0.85;
        caja(madera, bU[0], bU[1], bV[0], bV[1], hBanco - 0.06, hBanco, cTabla, cTabla.clone().multiplyScalar(1.06));
        for (const u of [bU[0] + 0.07, bU[1] - 0.07]) for (const v of [bV[0] + 0.07, bV[1] - 0.07]) caja(madera, u - 0.04, u + 0.04, v - 0.04, v + 0.04, 0, hBanco - 0.06, cMadera);
        caja(madera, bU[0] + 0.07, bU[1] - 0.07, bV[0] + 0.1, bV[1] - 0.1, 0.25, 0.28, cTabla.clone().multiplyScalar(0.9));   // el entrepaño
        for (let i = 0; i < 3; i++) caja(lam, bU[0] + 0.12, bU[1] - 0.12, bV[0] + 0.2, bV[1] - 0.25, 0.28 + 0.02 * i, 0.29 + 0.02 * i, cLam.clone().multiplyScalar(0.85 + 0.08 * i));
        for (const v of [bV[0] + 0.1, bV[1] - 0.1]) {                                              // las prensas
          caja(fierro, bU[0] + 0.02, bU[0] + 0.12, v - 0.03, v + 0.03, hBanco - 0.12, hBanco + 0.03, cHerramienta);
          tubo(fierro, E(bU[0] + 0.07, v, hBanco - 0.18), E(bU[0] + 0.07, v, hBanco - 0.1), 0.012 * M, 6, cHierro);
        }
        const sl = { cu: -0.48, cv: 2.3, hu: 0.38, hv: 0.62 }, hL = hBanco + grosor;
        caja(lam, sl.cu - sl.hu, sl.cu + sl.hu, sl.cv - sl.hv, sl.cv + sl.hv, hBanco, hL, plywood ? cPlywood.clone().multiplyScalar(0.8) : cLam.clone().multiplyScalar(0.85), cLam);
        if (plywood) for (let k = 1; k < 3; k++) { const h = hBanco + grosor * k / 3; cara(lam, [E(sl.cu + sl.hu + 0.001, sl.cv - sl.hv, h - 0.0012), E(sl.cu + sl.hu + 0.001, sl.cv + sl.hv, h - 0.0012), E(sl.cu + sl.hu + 0.001, sl.cv + sl.hv, h + 0.0012), E(sl.cu + sl.hu + 0.001, sl.cv - sl.hv, h + 0.0012)], cMadera, R3(1, 0)); }
        // las figuras en la lámina (en orden): el contorno que la sierra va abriendo, el hueco y su recorte en la caja
        const mapaL = (q) => [sl.cu + q[1] * sl.hu * 0.86, sl.cv + q[0] * sl.hv * 0.86];
        const figs = DISENO.map((sh) => sh.map(mapaL));
        const corteAcc = malla.nueva(), huecoAcc = malla.nueva(), recorteAcc = malla.nueva();
        const nCorte = [0], nHueco = [0];
        const cajaR = { u: 0.45, v: 3.0 };
        figs.forEach((P, j) => {
          const w = 0.005;
          for (let i = 0; i < P.length; i++) {
            const A = P[i], B = P[(i + 1) % P.length], du = B[0] - A[0], dv = B[1] - A[1], l = Math.hypot(du, dv) || 1, nu = -dv / l * w, nv = du / l * w;
            cara(corteAcc, [E(A[0] + nu, A[1] + nv, hL + 0.002), E(B[0] + nu, B[1] + nv, hL + 0.002), E(B[0] - nu, B[1] - nv, hL + 0.002), E(A[0] - nu, A[1] - nv, hL + 0.002)], cHueco, UP);
          }
          nCorte.push(nCorte[j] + P.length);
          plano(huecoAcc, P, hL + 0.003, cTabla.clone().multiplyScalar(0.5));
          nHueco.push(nHueco[j] + P.length);
          // el recorte: la misma figura, caída en la caja de los recortes (encima de las anteriores)
          let cu = 0, cv = 0; for (const q of P) { cu += q[0]; cv += q[1]; } cu /= P.length; cv /= P.length;
          const ang = hz(j, 6) * TAU, ca = Math.cos(ang), sa = Math.sin(ang), ou = cajaR.u + 0.12 * (hz(j, 7) - 0.5), ov = cajaR.v + 0.12 * (hz(j, 8) - 0.5);
          plano(recorteAcc, P.map((q) => [ou + (q[0] - cu) * ca - (q[1] - cv) * sa, ov + (q[0] - cu) * sa + (q[1] - cv) * ca]), 0.2 + 0.004 * j, cLam.clone().multiplyScalar(0.95 + 0.08 * hz(j, 9)));
        });
        const mkDR = (acc, orden, op) => { const mat = malla.material(op || { desfase: 4 }); mats.push(mat); const m = new THREE.Mesh(malla.geometria(acc), mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); return m; };
        const meshCorte = mkDR(corteAcc, 5, { desfase: 5 }), meshHueco = mkDR(huecoAcc, 4, { desfase: 4 }), meshRecorte = mkDR(recorteAcc, 4, { desfase: 3 });
        // la caja de los recortes (sin tapa) junto al banco
        {
          const a = 0.25, h = 0.22;
          for (const [u0, u1, v0, v1] of [[cajaR.u - a, cajaR.u + a, cajaR.v - a, cajaR.v - a + 0.02], [cajaR.u - a, cajaR.u + a, cajaR.v + a - 0.02, cajaR.v + a], [cajaR.u - a, cajaR.u - a + 0.02, cajaR.v - a, cajaR.v + a], [cajaR.u + a - 0.02, cajaR.u + a, cajaR.v - a, cajaR.v + a]]) caja(cosas, u0, u1, v0, v1, 0, h, cCarton.clone().multiplyScalar(0.8));
          cara(cosas, [E(cajaR.u - a, cajaR.v - a, 0.02), E(cajaR.u + a, cajaR.v - a, 0.02), E(cajaR.u + a, cajaR.v + a, 0.02), E(cajaR.u - a, cajaR.v + a, 0.02)], cCarton.clone().multiplyScalar(0.55), UP);
        }
        // el cable de la sierra: del tomacorriente al canto del banco (fijo); el último tramo lo pone `en`
        {
          const P = [E(G.uB + 0.03, 0.9, 0.4), E(G.uB + 0.4, 0.95, 0.02), E(-1.6, 1.15, 0.02), E(-1.05, 1.25, 0.02), E(-0.98, 1.32, 0.5), E(-0.95, 1.35, hBanco + 0.01)];
          for (let i = 0; i < P.length - 1; i++) tubo(fierro, P[i], P[i + 1], 0.009 * M, 5, cLapiz);
        }
        const finCable = E(-0.95, 1.35, hBanco + 0.01);

        // ================= los moldes hechos: recostados contra el muro (o colgados) y una pila en el piso
        const colgados = p.moldes === "colgados";
        const molde = (acc, kind, vc, w, h, th, ub, z0, k) => {
          // la placa: s a lo largo del muro, t hacia arriba por la placa, n hacia afuera; recostada con ángulo th
          const st = Math.sin(th), ct = Math.cos(th);
          const P = (s, t, n) => E(ub - t * st + n * ct, vc + s, z0 + t * ct + n * st);
          const nF = R3(ct, 0, st), col = cLam.clone().multiplyScalar(0.88 + 0.14 * hz(k, 10)), e = grosor * 1.2;
          cara(acc, [P(-w / 2, 0, e), P(w / 2, 0, e), P(w / 2, h, e), P(-w / 2, h, e)], col, nF);
          cara(acc, [P(-w / 2, h, 0), P(w / 2, h, 0), P(w / 2, h, e), P(-w / 2, h, e)], col.clone().multiplyScalar(plywood ? 0.8 : 0.9), UP);
          for (const s of [-w / 2, w / 2]) cara(acc, [P(s, 0, 0), P(s, h, 0), P(s, h, e), P(s, 0, e)], col.clone().multiplyScalar(0.8), R3(0, Math.sign(s)));
          for (const sh of MOTIVO[kind]) {
            const Q = sh.map((q) => [q[0] * w / 2 * 0.84, h / 2 + q[1] * h / 2 * 0.8]);
            let cs = 0, ctt = 0; for (const q of Q) { cs += q[0]; ctt += q[1]; } cs /= Q.length; ctt /= Q.length;
            const C = P(cs, ctt, e + 0.003);
            for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length], B = P(b[0], b[1], e + 0.003); cara(acc, [C, P(a[0], a[1], e + 0.003), B, B], cHueco, nF); }
          }
          if (colgados) tubo(acc, P(0, h - 0.04, -0.01), P(0, h - 0.04, e + 0.04), 0.006 * M, 4, cHierro);
        };
        const uW = G.uB + 0.01;
        const LISTA = colgados
          ? [["centro", 1.6, 1.25, 1.2, 0.0, 1.0], ["centro", 3.3, 1.0, 0.9, 0.0, 1.2], ["guarda", 2.4, 2.0, 0.45, 0.0, 0.45], ["esquina", 0.8, 0.45, 0.45, 0.0, 1.5], ["esquina", 4.15, 0.45, 0.45, 0.0, 1.35], ["esquina", 4.15, 0.45, 0.45, 0.0, 0.7]]
          : [["centro", 1.45, 1.4, 1.2, 0.16, 0], ["centro", 3.35, 1.15, 1.0, 0.15, 0], ["guarda", 2.3, 2.1, 0.45, 0.13, 0.0], ["guarda", 2.5, 1.9, 0.42, 0.12, 0.0], ["esquina", 0.85, 0.48, 0.48, 0.1, 0], ["esquina", 1.4, 0.48, 0.48, 0.1, 0], ["esquina", 3.9, 0.45, 0.45, 0.1, 0], ["esquina", 4.35, 0.45, 0.45, 0.1, 0]];
        let capa = 0, centroMolde = null;
        LISTA.forEach(([kind, vc, w, h, th, z0], k) => {
          if (!colgados && k > 0 && LISTA[k - 1][0] !== kind) capa++;
          const ub = colgados ? uW + 0.005 : uW + h * Math.sin(th) + 0.03 + 0.07 * capa;
          molde(lam, kind, vc, w, h, th, ub, colgados ? z0 : 0.004, k);
          if (!centroMolde) centroMolde = [ub, vc];
        });
        // la pila de moldes en el piso, en la esquina del frente
        for (let i = 0; i < 6; i++) {
          const ang = 0.25 * (hz(i, 11) - 0.5), w = 0.9 - 0.08 * i, d = 0.7 - 0.05 * i, cu = 2.1 + 0.05 * (hz(i, 12) - 0.5), cv = 6.15 + 0.05 * (hz(i, 13) - 0.5);
          const ca = Math.cos(ang), sa = Math.sin(ang), Pt = (a, b) => [cu + a * ca - b * sa, cv + a * sa + b * ca];
          const Q = [Pt(-d / 2, -w / 2), Pt(d / 2, -w / 2), Pt(d / 2, w / 2), Pt(-d / 2, w / 2)], h0 = i * (grosor + 0.004), h1 = h0 + grosor + 0.003;
          const col = cLam.clone().multiplyScalar(0.85 + 0.15 * hz(i, 14));
          cara(lam, Q.map((q) => E(q[0], q[1], h1)), col, UP);
          for (let e = 0; e < 4; e++) { const a = Q[e], b = Q[(e + 1) % 4]; cara(lam, [E(a[0], a[1], h0), E(b[0], b[1], h0), E(b[0], b[1], h1), E(a[0], a[1], h1)], col.clone().multiplyScalar(0.75), R3((a[0] + b[0]) / 2 - cu, (a[1] + b[1]) / 2 - cv)); }
          if (i === 5) for (const sh of MOTIVO.centro) { const P2 = sh.map((q) => { const [a, b] = Pt(q[1] * d / 2 * 0.8, q[0] * w / 2 * 0.8); return [a, b]; }); plano(lam, P2, h1 + 0.002, cHueco); }
        }

        // ================= el patio: muro de block al fondo con la puerta de la casa, muro bajo a la derecha
        caja(muros, G.uB - 0.2, G.uB, G.vP - 0.2, 0, 0, 2.3, cBlock, cZocalo);
        for (let h = 0.2; h < 2.3; h += 0.2) cara(muros, [E(G.uB + 0.003, G.vP, h - 0.01), E(G.uB + 0.003, 0, h - 0.01), E(G.uB + 0.003, 0, h + 0.01), E(G.uB + 0.003, G.vP, h + 0.01)], cBlock.clone().multiplyScalar(0.82), R3(1, 0));
        for (const v of [-2.4, -4.8]) caja(muros, G.uB, G.uB + 0.12, v - 0.12, v + 0.12, 0, 2.36, cBlock.clone().multiplyScalar(0.9));
        caja(madera, G.uB + 0.005, G.uB + 0.05, -6.85, -6.0, 0, 2.05, cMadera.clone().multiplyScalar(0.8));     // la puerta de la casa
        caja(muros, G.uB, G.uF + 0.15, G.vP - 0.2, G.vP, 0, 1.2, cBlock, cZocalo);
        for (const u of [-1.0, 1.0, G.uF]) caja(muros, u - 0.1, u + 0.1, G.vP - 0.24, G.vP + 0.04, 0, 1.3, cBlock.clone().multiplyScalar(0.9));
        caja(muros, G.uF, G.uF + 0.15, G.vP, 0, 0, 0.15, cZocalo);                                  // el sardinel del frente del patio

        // ---- los costales de aserrín y el montón crudo
        const costal = (u, v, h, a, k) => gema(cosas, ico1, E(u, v, h + 0.17), 0.42 * M, 0.17 * M, 0.27 * M, a, cCostal.clone().multiplyScalar(0.88 + 0.16 * hz(k, 15)));
        costal(-2.6, -0.55, 0, 0.1, 1); costal(-2.6, -1.1, 0, -0.1, 2); costal(-2.55, -0.8, 0.3, 0.05, 3); costal(-2.1, -0.4, 0, 1.5, 4);
        const monte = (acc, u, v, R, h, col, k, seg = 16) => {
          for (let i = 0; i < seg; i++) {
            const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg, f0 = 1 + 0.12 * (hz(k * 37 + i, 16) - 0.5), f1 = 1 + 0.12 * (hz(k * 37 + (i + 1) % seg, 16) - 0.5);
            const A = E(u + R * f0 * Math.cos(a0), v + R * f0 * Math.sin(a0), 0.005), B = E(u + R * f1 * Math.cos(a1), v + R * f1 * Math.sin(a1), 0.005);
            const A2 = E(u + 0.55 * R * f0 * Math.cos(a0), v + 0.55 * R * f0 * Math.sin(a0), h * 0.72), B2 = E(u + 0.55 * R * f1 * Math.cos(a1), v + 0.55 * R * f1 * Math.sin(a1), h * 0.72), T = E(u, v, h);
            cara(acc, [A, B, B2, A2], col.clone().multiplyScalar(0.95 + 0.08 * hz(k * 37 + i, 17)), R3(Math.cos(a0), Math.sin(a0), 0.6));
            cara(acc, [A2, B2, T, T], col, R3(Math.cos(a0), Math.sin(a0), 2));
          }
        };
        monte(cosas, -1.1, -0.75, 0.6, 0.42, cAserrin.clone().multiplyScalar(0.85), 1);
        // ---- el cernidor: el aserrín fino que cae debajo (montón) y la palangana
        const cer = { u: 0.32, v: -1.7, h: 0.82 };
        monte(cosas, cer.u + 0.04, cer.v, 0.42, 0.16, cAserrin.clone().lerp(lin(COL.costa), 0.15), 2);
        // ---- los recipientes del tinte (recipientes genéricos) con agua caliente; la estufa con su olla
        const rec = [];
        for (let i = 0; i < nRec; i++) {
          const u = -2.25, v = -1.95 - 0.95 * i, r0 = 0.3, r1 = 0.36, h = 0.62;
          cil(cosas, u, v, 0, h, r0, r1, 18, cRecip.clone().multiplyScalar(0.92 + 0.1 * hz(i, 18)));
          for (const hh of [0.18, 0.46]) cil(cosas, u, v, hh, hh + 0.04, r0 + (r1 - r0) * hh / h + 0.012, r0 + (r1 - r0) * (hh + 0.04) / h + 0.012, 18, cRecip.clone().multiplyScalar(0.75));
          // el borde por dentro (la cara de adentro, más oscura)
          for (let k = 0; k < 18; k++) {
            const a0 = TAU * k / 18, a1 = TAU * (k + 1) / 18, ri = r1 - 0.02;
            cara(cosas, [E(u + ri * Math.cos(a0), v + ri * Math.sin(a0), h * 0.82), E(u + ri * Math.cos(a1), v + ri * Math.sin(a1), h * 0.82), E(u + ri * Math.cos(a1), v + ri * Math.sin(a1), h), E(u + ri * Math.cos(a0), v + ri * Math.sin(a0), h)], cRecip.clone().multiplyScalar(0.5), R3(-Math.cos((a0 + a1) / 2), -Math.sin((a0 + a1) / 2)));
            cara(cosas, [E(u + ri * Math.cos(a0), v + ri * Math.sin(a0), h), E(u + r1 * Math.cos(a0), v + r1 * Math.sin(a0), h), E(u + r1 * Math.cos(a1), v + r1 * Math.sin(a1), h), E(u + ri * Math.cos(a1), v + ri * Math.sin(a1), h)], cRecip.clone().multiplyScalar(1.05), UP);
          }
          rec.push({ u, v, r: r1 - 0.025, h: h * 0.82 });
        }
        const est = { u: -2.3, v: -5.85 };
        caja(fierro, est.u - 0.28, est.u + 0.28, est.v - 0.28, est.v + 0.28, 0.42, 0.5, cMetal.clone().multiplyScalar(0.7), cMetal.clone().multiplyScalar(0.55));
        for (const du of [-0.24, 0.24]) for (const dv of [-0.24, 0.24]) tubo(fierro, E(est.u + du, est.v + dv, 0), E(est.u + du, est.v + dv, 0.42), 0.015 * M, 5, cHierro);
        for (let k = 0; k < 4; k++) { const a = TAU * k / 4 + 0.4; tubo(fierro, E(est.u + 0.16 * Math.cos(a), est.v + 0.16 * Math.sin(a), 0.5), E(est.u + 0.2 * Math.cos(a), est.v + 0.2 * Math.sin(a), 0.54), 0.012 * M, 4, cHierro); }
        cil(cosas, est.u, est.v, 0.54, 0.86, 0.24, 0.25, 18, cMetal, cHueco);
        for (const s of [-1, 1]) tubo(fierro, E(est.u, est.v + s * 0.25, 0.8), E(est.u, est.v + s * 0.31, 0.8), 0.015 * M, 5, cHierro);
        cil(cosas, est.u, est.v, 0.8, 0.82, 0.235, 0.235, 18, tonos.agua.clone().lerp(TINTES[0], 0.4), tonos.agua.clone().lerp(TINTES[0], 0.4));
        // el tanque de gas genérico junto a la estufa, con su manguera
        cil(fierro, est.u + 0.2, est.v - 0.6, 0, 0.75, 0.16, 0.16, 16, cHerramienta.clone().lerp(tonos.muro, 0.3), cHerramienta);
        tubo(fierro, E(est.u + 0.2, est.v - 0.6, 0.75), E(est.u + 0.05, est.v - 0.28, 0.45), 0.01 * M, 4, cLapiz);
        // ---- los montones de colores sobre su plástico (crecen con «tenido»)
        const mont = [];
        for (let j = 0; j < nCol; j++) {
          const u = j < 3 ? 0.95 : 2.15, v = -3.3 - 1.3 * (j % 3);
          const a = 0.2 * (hz(j, 19) - 0.5), ca = Math.cos(a), sa = Math.sin(a), Pt = (x, y) => E(u + x * ca - y * sa, v + x * sa + y * ca, 0.006);
          cara(cosas, [Pt(-0.6, -0.6), Pt(0.6, -0.6), Pt(0.6, 0.6), Pt(-0.6, 0.6)], cPlastico.clone().multiplyScalar(0.9 + 0.15 * hz(j, 20)), UP);
          mont.push({ u, v });
        }
        // ---- escobas y palas recostadas en el muro de la derecha; macetas
        for (let i = 0; i < 3; i++) {
          const u = 1.7 + 0.3 * i, A = E(u, G.vP + 0.45, 0), B = E(u + 0.05, G.vP + 0.03, 1.35);
          tubo(madera, A, B, 0.015 * M, 6, cMadera);
          if (i < 2) caja(cosas, u - 0.15, u + 0.15, G.vP + 0.38, G.vP + 0.52, 0, 0.22, cCostal.clone().lerp(tonos.medio, 0.2));
          else caja(cosas, u - 0.12, u + 0.12, G.vP + 0.42, G.vP + 0.5, 0, 0.3, cMetal);
        }
        for (let i = 0; i < 3; i++) {
          const u = -0.4 + 0.55 * i, v = G.vP + 0.4;
          cil(cosas, u, v, 0, 0.3, 0.13, 0.18, 12, tonos.techo.clone().lerp(tonos.mal, 0.3).multiplyScalar(0.9));
          gema(veg, ico1, E(u, v, 0.5), 0.26 * M, 0.25 * M, 0.26 * M, hz(i, 21) * 3, cCopa.clone().multiplyScalar(0.9 + 0.2 * hz(i, 22)));
        }

        // ================= afuera: techos de los vecinos y árboles detrás del muro
        for (let i = 0; i < 4; i++) {
          const v0 = G.vP - 0.5 + 3.8 * i, v1 = v0 + 3.4, h = 2.9 + 0.8 * hz(i, 23), col = cVecino[i % 3];
          caja(muros, G.uB - 7.5, G.uB - 0.5, v0, v1, 0, h, col);
          for (let k = 0; k < 6; k++) { const a = v0 + (v1 - v0) * k / 6, b = v0 + (v1 - v0) * (k + 1) / 6; cara(muros, [E(G.uB - 7.8, a, h + 0.1), E(G.uB - 0.2, a, h + 0.45), E(G.uB - 0.2, b, h + 0.45), E(G.uB - 7.8, b, h + 0.1)], (k % 2 ? tonos.techo : cLamina).clone().multiplyScalar(0.9), UP); }
        }
        const arbol = (u, v, k) => {
          const h = 5 + 2.5 * hz(k, 30), Rr = 1.8 + 0.9 * hz(k, 31);
          tubo(veg, E(u, v, -0.1), E(u + 0.3 * (hz(k, 32) - 0.5), v, h * 0.62), 0.15 * M * (h / 6), 8, cTronco);
          for (let i = 0; i < 6; i++) {
            const a = TAU * i / 6 + hz(k, 33) * 3, d = i === 5 ? 0 : Rr * 0.55;
            gema(veg, ico1, E(u + d * Math.cos(a), v + d * Math.sin(a), h * 0.68 + (i === 5 ? Rr * 0.45 : 0.25 * Rr * hz(k * 7 + i, 34))), Rr * (0.62 + 0.2 * hz(k * 7 + i, 35)) * M, Rr * 0.5 * M, Rr * (0.6 + 0.2 * hz(k * 7 + i, 36)) * M, a, cCopa.clone().multiplyScalar(0.82 + 0.3 * hz(k * 7 + i, 37)));
          }
        };
        arbol(G.uB - 9, -3.5, 1); arbol(G.uB - 9.5, 4.2, 2);

        // ================= los charcos de luz (de noche)
        if (lit) for (const [u, v, rr0] of focos) {
          const n = 22, rr = rr0 || 2.6, q0 = charcos.pos.length / 3, C = E(u + (rr0 ? 0 : 0.8), v, 0.02), cc = cLuz.clone().multiplyScalar(0.18);
          charcos.pos.push(...C); charcos.col.push(cc.r, cc.g, cc.b);
          for (let i = 0; i <= n; i++) { const a = TAU * i / n, P = E(u + (rr0 ? 0 : 0.8) + rr * Math.cos(a), v + rr * Math.sin(a), 0.02); charcos.pos.push(...P); charcos.col.push(0, 0, 0); }
          for (let i = 0; i < n; i++) charcos.idx.push(q0, q0 + 1 + i, q0 + 2 + i);
        }

        // ================= las mallas fijas
        poner(piso, { desfase: 2, textura: 0.35 }, 2);
        poner(muros, { textura: 0.3 }, 3);
        poner(madera, {}, 3);
        poner(fierro, {}, 3);
        poner(lam, { desfase: 3 }, 3);
        poner(cosas, { desfase: 1 }, 4);
        poner(veg, {}, 3);
        if (luces.idx.length) { const mL = malla.material({ luz: true }); mats.push(mL); malla.poner(luces, mL, 4); malla.encender(mL, lit ? 1 : 0); if (lit) mL.uniforms.uBrillo.value = 1.6; }
        if (charcos.idx.length) { const mC = malla.material({ aditivo: true, desfase: 5 }); mats.push(mC); malla.poner(charcos, mC, 5); }
        const uPx = { value: 1 }, uT = { value: 0 };
        if (brillos.length) {
          const g = new THREE.BufferGeometry(), pos = new Float32Array(brillos.length * 3);
          brillos.forEach((b, i) => pos.set(b, i * 3));
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
          const mB = new THREE.ShaderMaterial({ uniforms: { uPx, uTam: { value: 2.2 * M }, cA: { value: cLuz.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx, uTam; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uTam * uPx / max(1e-3, -mv.z), 1.5, 40.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.5 * exp(-r * r * 4.0); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          const m = new THREE.Points(g, mB); m.frustumCulled = false; m.renderOrder = 9; scene.add(m);
        }
        // las partículas (vapor que sube, aserrín que cae, polvo del corte): su lugar es función de uT, nada se acumula
        const particulas = (bases, { vel, sube, abre, tam, color, alfa, orden = 8 }) => {
          const g = new THREE.BufferGeometry(), n = bases.length, pos = new Float32Array(n * 3), fa = new Float32Array(n), dd = new Float32Array(n * 3);
          bases.forEach((b, i) => { pos.set(b, i * 3); fa[i] = hz(i * 3 + 1, 50); const a = hz(i * 3 + 2, 51) * TAU; dd.set([Math.cos(a), 0, Math.sin(a)], i * 3); });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 1)); g.setAttribute("aD", new THREE.BufferAttribute(dd, 3));
          const U = { uPx, uT, uVel: { value: vel }, uSube: { value: sube * M }, uAbre: { value: abre * M }, uTam: { value: tam * M }, cA: { value: color.clone() }, uAl: { value: alfa } };
          const mat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false,
            vertexShader: "uniform float uPx, uTam, uT, uVel, uSube, uAbre; attribute float aF; attribute vec3 aD; varying float vA; void main(){ float f = fract(uT * uVel + aF); vec3 q = position + vec3(aD.x * uAbre * f, uSube * f, aD.z * uAbre * f); vec4 mv = modelViewMatrix * vec4(q, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uTam * (0.7 + 0.9 * f * step(0.0, uSube)) * uPx / max(1e-3, -mv.z), 1.0, 60.0); vA = sin(3.14159 * f); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uAl; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uAl * vA * exp(-r * r * 3.0); gl_FragColor = vec4(srgb(cA), a); }" });
          const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m);
          return m;
        };
        const basesVapor = [];
        for (const q of rec) for (let i = 0; i < 9; i++) basesVapor.push(E(q.u + 0.15 * (hz(i + q.v * 10, 52) - 0.5), q.v + 0.15 * (hz(i + q.v * 10, 53) - 0.5), q.h + 0.05));
        for (let i = 0; i < 10; i++) basesVapor.push(E(est.u + 0.12 * (hz(i, 54) - 0.5), est.v + 0.12 * (hz(i, 55) - 0.5), 0.88));
        particulas(basesVapor, { vel: 0.22, sube: 1.1, abre: 0.25, tam: 0.22, color: cVapor, alfa: oscuro ? 0.22 : 0.32 });
        const basesCae = [];
        for (let i = 0; i < 36; i++) basesCae.push(E(cer.u + 0.4 * (hz(i, 56) - 0.5), cer.v + 0.55 * (hz(i, 57) - 0.5), cer.h - 0.04));
        const cae = particulas(basesCae, { vel: 1.4, sube: -0.62, abre: 0.05, tam: 0.03, color: cAserrin, alfa: 0.95, orden: 7 });
        const polvo = particulas(Array.from({ length: 14 }, () => [0, 0, 0]), { vel: 1.1, sube: 0.12, abre: 0.14, tam: 0.025, color: cAserrin, alfa: 0.9, orden: 7 });

        // ================= lo que se mueve: la sierra, el cable, el cernidor, el palo, la palangana, la llama, los montones
        const T3 = (x, y, z) => [x * M, y * M, z * M];
        const geoLocal = (fn) => { const a = malla.nueva(); fn(a); return a; };
        const mallaDe = (acc, orden = 6, op) => { const mat = malla.material(op || {}); mats.push(mat); const m = new THREE.Mesh(malla.geometria(acc), mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); return m; };
        const cajaL = (a, x0, x1, y0, y1, z0, z1, col, colTapa) => {
          const V = (x, y, z) => T3(x, y, z);
          cara(a, [V(x0, y1, z0), V(x1, y1, z0), V(x1, y1, z1), V(x0, y1, z1)], colTapa || col, UP);
          cara(a, [V(x0, y0, z0), V(x0, y1, z0), V(x0, y1, z1), V(x0, y0, z1)], col, [-1, 0, 0]);
          cara(a, [V(x1, y0, z0), V(x1, y1, z0), V(x1, y1, z1), V(x1, y0, z1)], col, [1, 0, 0]);
          cara(a, [V(x0, y0, z0), V(x1, y0, z0), V(x1, y1, z0), V(x0, y1, z0)], col, [0, 0, -1]);
          cara(a, [V(x0, y0, z1), V(x1, y0, z1), V(x1, y1, z1), V(x0, y1, z1)], col, [0, 0, 1]);
        };
        const sierra = mallaDe(geoLocal((a) => {                    // la sierra caladora (x: hacia donde corta)
          cajaL(a, -0.09, 0.1, 0, 0.012, -0.045, 0.045, cMetal, cMetal.clone().multiplyScalar(1.1));            // la zapata
          cajaL(a, -0.12, 0.08, 0.012, 0.12, -0.035, 0.035, cHerramienta, cHerramienta.clone().multiplyScalar(1.1));   // el motor
          cajaL(a, -0.12, 0.05, 0.155, 0.185, -0.018, 0.018, cHerramienta.clone().multiplyScalar(0.7));                // el mango
          cajaL(a, -0.12, -0.09, 0.12, 0.17, -0.018, 0.018, cHerramienta.clone().multiplyScalar(0.7));
          cajaL(a, 0.02, 0.05, 0.12, 0.17, -0.018, 0.018, cHerramienta.clone().multiplyScalar(0.7));
          cajaL(a, -0.16, -0.12, 0.05, 0.08, -0.012, 0.012, cLapiz);                                               // la salida del cable
          cajaL(a, 0.05, 0.062, -0.07, 0.03, -0.0015, 0.0015, cMetal.clone().lerp(lin(COL.costa), 0.4));           // la hoja
        }), 6);
        const cableU = mallaDe(geoLocal((a) => tubo(a, T3(0, 0, 0), T3(1, 0, 0), 0.009 * M, 5, cLapiz)), 6);
        const cernidor = mallaDe(geoLocal((a) => {                  // el cernidor: marco de madera, la malla y el aserrín encima
          for (const s of [-1, 1]) { cajaL(a, -0.3, 0.3, -0.04, 0.05, s * 0.4 - 0.02, s * 0.4 + 0.02, cMadera); cajaL(a, s * 0.3 - 0.02, s * 0.3 + 0.02, -0.04, 0.05, -0.4, 0.4, cMadera); }
          cara(a, [T3(-0.29, -0.02, -0.39), T3(0.29, -0.02, -0.39), T3(0.29, -0.02, 0.39), T3(-0.29, -0.02, 0.39)], cHierro.clone().multiplyScalar(0.9), UP);
          for (let k = -6; k <= 6; k++) cara(a, [T3(-0.29, -0.018, k * 0.06 - 0.003), T3(0.29, -0.018, k * 0.06 - 0.003), T3(0.29, -0.018, k * 0.06 + 0.003), T3(-0.29, -0.018, k * 0.06 + 0.003)], cHierro.clone().multiplyScalar(0.6), UP);
          gema(a, ico1, T3(0, 0.0, 0), 0.22 * M, 0.04 * M, 0.3 * M, 0, cAserrin);
        }), 6);
        const palo = mallaDe(geoLocal((a) => tubo(a, T3(0, 0, 0), T3(0, 1, 0), 0.018 * M, 6, cMadera)), 6);
        const palangana = mallaDe(geoLocal((a) => {
          const n = 14;
          for (let i = 0; i < n; i++) {
            const a0 = TAU * i / n, a1 = TAU * (i + 1) / n, am = (a0 + a1) / 2;
            cara(a, [T3(0.14 * Math.cos(a0), 0, 0.14 * Math.sin(a0)), T3(0.14 * Math.cos(a1), 0, 0.14 * Math.sin(a1)), T3(0.22 * Math.cos(a1), 0.13, 0.22 * Math.sin(a1)), T3(0.22 * Math.cos(a0), 0.13, 0.22 * Math.sin(a0))], cRecip, [Math.cos(am), 0, Math.sin(am)]);
          }
          gema(a, ico1, T3(0, 0.12, 0), 0.18 * M, 0.05 * M, 0.18 * M, 0, cAserrin.clone().lerp(lin(COL.costa), 0.15));
        }), 6);
        const llama = (() => {
          const a = malla.nueva(); conLuz(a, 1, () => { for (let k = 0; k < 6; k++) { const an = TAU * k / 6; gema(a, ico1, T3(0.12 * Math.cos(an), 0.03, 0.12 * Math.sin(an)), 0.03 * M, 0.06 * M, 0.03 * M, 0, cLuz.clone().lerp(tonos.medio, 0.5), 1); } });
          const mat = malla.material({ luz: true }); mats.push(mat); const m = new THREE.Mesh(malla.geometria(a), mat); m.frustumCulled = false; m.renderOrder = 6; scene.add(m); malla.encender(mat, 1);
          const [x, y] = W2(est.u, est.v); m.position.set(x, ctx.suelo(x, y) + (BASE + 0.5) * M, -y); return m;
        })();
        // el agua y el color de cada recipiente; los montones (crecen con «tenido»)
        const agua = rec.map((q, i) => {
          const disco = (col) => mallaDe(geoLocal((a) => { for (let k = 0; k < 18; k++) { const a0 = TAU * k / 18, a1 = TAU * (k + 1) / 18; cara(a, [T3(0, 0, 0), T3(q.r * Math.cos(a0), 0, q.r * Math.sin(a0)), T3(q.r * Math.cos(a1), 0, q.r * Math.sin(a1)), T3(q.r * Math.cos(a1), 0, q.r * Math.sin(a1))], col, UP); } }), 5);
          const [x, y] = W2(q.u, q.v), z = ctx.suelo(x, y) + (BASE + q.h) * M;
          const w = disco(tonos.agua.clone().lerp(cRecip, 0.3)), c = disco(TINTES[i].clone().multiplyScalar(0.85));
          for (const m of [w, c]) m.position.set(x, z, -y);
          return { w, c };
        });
        const montones = mont.map((q, j) => {
          const a = malla.nueva(), seg = 18;
          for (let i = 0; i < seg; i++) {
            const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg, f0 = 1 + 0.12 * (hz(j * 41 + i, 60) - 0.5), f1 = 1 + 0.12 * (hz(j * 41 + (i + 1) % seg, 60) - 0.5);
            const A = T3(0.48 * f0 * Math.cos(a0), 0, -0.48 * f0 * Math.sin(a0)), B = T3(0.48 * f1 * Math.cos(a1), 0, -0.48 * f1 * Math.sin(a1));
            const A2 = T3(0.26 * f0 * Math.cos(a0), 0.17, -0.26 * f0 * Math.sin(a0)), B2 = T3(0.26 * f1 * Math.cos(a1), 0.17, -0.26 * f1 * Math.sin(a1)), Tp = T3(0, 0.24, 0);
            const col = TINTES[j].clone();
            cara(a, [A, B, B2, A2], col.clone().multiplyScalar(0.92 + 0.1 * hz(j * 41 + i, 61)), [Math.cos(a0), 0.6, -Math.sin(a0)]);
            cara(a, [A2, B2, Tp, Tp], col, [Math.cos(a0), 2, -Math.sin(a0)]);
          }
          const m = mallaDe(a, 5); const [x, y] = W2(q.u, q.v); m.position.set(x, ctx.suelo(x, y) + (BASE + 0.008) * M, -y); m.rotation.y = r;
          return m;
        });

        // ================= la gente: los roles
        const nP = clamp(p.personas | 0, 2, 6), nMu = clamp(p.mujeres | 0, 0, nP);
        const ROLES = ["dibuja", "cala", "tine", "cierne", "extiende", "lleva"];
        const PREF = [1, 3, 4, 2, 0, 5];
        const esMujer = new Set(PREF.filter((i) => i < nP).slice(0, nMu));
        const roles = [];
        for (let i = 0; i < nP; i++) roles.push({ i, rol: ROLES[i], mujer: esMujer.has(i), est: { u: 0, v: 0, du: 1, dv: 0, pose: "de_pie", vel: 0 } });
        const flH = roles.filter((q) => !q.mujer), flM = roles.filter((q) => q.mujer);
        const fH = flH.length ? ctx.flota("persona", flH.length, { tamano: 1, orden: 6, semilla: (p.semilla * 11 + np * 5) % 997, pose: (i) => flH[i].est.pose }) : null;
        const fM = flM.length ? ctx.flota("mujer", flM.length, { tamano: 1, orden: 6, semilla: (p.semilla * 13 + np * 7) % 991, pose: (i) => flM[i].est.pose }) : null;

        const S = { id: p.id, p, M, r, W2, D2, E, mats, uPx, uT, meshBo, NB, bocetoN, meshCorte, meshHueco, meshRecorte, nCorte, nHueco, figs, sl, hL, bV, bU,
          sierra, cableU, finCable, polvo, cernidor, cer, cae, palo, palangana, llama, agua, montones, rec, mont, nRec, nCol, roles, flH, flM, fH, fM, est, pl, hMesa, hBanco };
        MAQ.TALLERMOLDES.piezas[p.id] = { sierra: () => S.puntaSierra || null, fases: () => S.fases || null, molde_centro: centroMolde };
        return S;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      const lee = (id, nombre, defecto) => {
        const escrita = ctx.faseEscrita ? ctx.faseEscrita(id, nombre) : false, f = ctx.fase ? ctx.fase(id, nombre) : 0;
        return clamp(escrita || f > 0 ? f : defecto, 0, 1);
      };
      const lisa = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo && !(m.uniforms.uBrillo.value > 1.5)) m.uniforms.uBrillo.value = 1 + 0.35 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        const M = s.M, fBo = lee(s.id, "boceto", s.p.boceto), fCa = lee(s.id, "calado", s.p.calado), fTe = lee(s.id, "tenido", s.p.tenido);
        s.fases = { boceto: fBo, calado: fCa, tenido: fTe };
        // ---- el boceto: las líneas que ya están
        const nb = Math.round(fBo * s.NB);
        s.meshBo.geometry.setDrawRange(0, 6 * nb);
        // ---- el calado: figuras ya huecas, el contorno que se abre y la sierra en su punta
        const NF = s.figs.length, kf = fCa * NF, j = Math.min(NF - 1, Math.floor(kf)), fr = fCa >= 1 ? 1 : kf - j;
        const hechas = fCa >= 1 ? NF : j, P = s.figs[j];
        const corte = fCa >= 1 ? s.nCorte[NF] : s.nCorte[j] + Math.floor(fr * P.length);
        s.meshCorte.geometry.setDrawRange(0, 6 * corte);
        s.meshHueco.geometry.setDrawRange(0, 6 * s.nHueco[hechas]);
        s.meshRecorte.geometry.setDrawRange(0, 6 * s.nHueco[hechas]);
        const cortando = fCa > 0 && fCa < 1;
        let su, sv, ang;
        if (cortando) {
          const x = fr * P.length, i0 = Math.floor(x) % P.length, i1 = (i0 + 1) % P.length, g = x - Math.floor(x);
          su = P[i0][0] + (P[i1][0] - P[i0][0]) * g; sv = P[i0][1] + (P[i1][1] - P[i0][1]) * g;
          const [dx, dy] = s.D2(P[i1][0] - P[i0][0], P[i1][1] - P[i0][1]); ang = Math.atan2(dy, dx);
        } else { su = s.bU[1] - 0.18; sv = s.bV[1] - 0.2; const [dx, dy] = s.D2(1, 0); ang = Math.atan2(dy, dx) + 0.5; }
        const vib = cortando ? 0.0025 * Math.sin(t * 97) : 0;
        {
          const [x, y] = s.W2(su, sv), z = ctx.suelo(x, y) + (0.1 + (cortando ? s.hL : s.hBanco) + vib) * M;
          // con la sierra en el corte, la zapata se apoya en la lámina y la hoja cae dentro del corte (el centro de la hoja es su punta)
          const ca = Math.cos(ang), sa = Math.sin(ang), off = cortando ? 0.056 * M : 0;
          s.sierra.position.set(x - ca * off, z, -(y - sa * off)); s.sierra.rotation.set(0, ang, 0);
          s.puntaSierra = { x, y, cortando };
          // el último tramo del cable: del canto del banco a la cola de la sierra
          const cx = x - ca * (off + 0.16 * M), cy = y - sa * (off + 0.16 * M), A = s.finCable, B = [cx, z + 0.065 * M, -cy];
          const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], L = Math.hypot(...d) || 1e-6;
          s.cableU.position.set(A[0], A[1], A[2]); s.cableU.scale.set(L, 1, 1);
          s.cableU.quaternion.setFromUnitVectors(new ctx.THREE.Vector3(1, 0, 0), new ctx.THREE.Vector3(d[0] / L, d[1] / L, d[2] / L));
          s.polvo.visible = cortando;
          if (cortando) s.polvo.position.set(x, z + 0.005 * M, -y);
        }
        // ---- el tinte: los recipientes pasan al color; los montones crecen
        s.agua.forEach((q, i) => { const k = 0.1 + 0.5 * i / s.nRec; const tin = fTe >= k; q.c.visible = tin; q.w.visible = !tin; });
        s.montones.forEach((m, jj) => {
          const a = 0.35 + 0.5 * jj / s.nCol, g = lisa(a, a + 0.2, fTe);
          m.visible = g > 0.01; m.scale.set(0.35 + 0.65 * g, Math.max(0.01, g), 0.35 + 0.65 * g);
        });
        // ---- la llama tiembla
        s.llama.scale.set(1, 0.85 + 0.25 * Math.abs(Math.sin(t * 9.3) * Math.cos(t * 5.1)), 1);
        // ---- la gente
        const rq = (nm) => s.roles.find((q) => q.rol === nm);
        for (const q of s.roles) {
          const e = q.est;
          if (q.rol === "dibuja") Object.assign(e, { u: -1.62, v: s.pl.cv, du: 1, dv: 0, pose: { nombre: "sentado_escribir", mesa: s.hMesa, papel: false }, vel: 0 });
          else if (q.rol === "cala") Object.assign(e, { u: -1.35, v: 2.3, du: 1, dv: 0, pose: { nombre: "clasificar", mesa: s.hBanco }, vel: 0 });
          else if (q.rol === "tine") { const R0 = s.rec[Math.min(1, s.nRec - 1)]; Object.assign(e, { u: R0.u + 0.75, v: R0.v + 0.5, du: -0.75, dv: -0.5, pose: "atender", vel: 0 }); }
          else if (q.rol === "cierne") Object.assign(e, { u: s.cer.u - 0.62, v: s.cer.v, du: 1, dv: 0, pose: { nombre: "empujar", alto: s.cer.h }, vel: 0 });
          else if (q.rol === "extiende") Object.assign(e, { u: s.mont[0].u - 0.72, v: s.mont[0].v, du: 1, dv: 0, pose: { nombre: "cuclillas", alto: 0.15 }, vel: 0 });
          else {
            const A = [s.cer.u + 0.6, s.cer.v + 0.4], B = [1.55, -3.95], L = Math.hypot(B[0] - A[0], B[1] - A[1]), vel = 0.8, per = 2 * L / vel + 3;
            const c = ((t / per + 0.3) % 1) * per, ida = L / vel;
            let f, sg, quieto = false;
            if (c < ida) { f = c / ida; sg = 1; } else if (c < ida + 1.5) { f = 1; sg = 1; quieto = true; } else if (c < 2 * ida + 1.5) { f = 1 - (c - ida - 1.5) / ida; sg = -1; } else { f = 0; sg = -1; quieto = true; }
            Object.assign(e, { u: A[0] + (B[0] - A[0]) * f, v: A[1] + (B[1] - A[1]) * f, du: (B[0] - A[0]) * sg, dv: (B[1] - A[1]) * sg, pose: quieto ? "de_pie" : "caminar", vel: quieto ? 0 : vel, lleva: sg > 0 });
          }
        }
        const ubica = (fl, arr) => {
          if (!fl) return;
          arr.forEach((q, i) => { const e = q.est, [x, y] = s.W2(e.u, e.v), [dx, dy] = s.D2(e.du, e.dv), l = Math.hypot(dx, dy) || 1; fl.poner(i, x, y, dx / l, dy / l, 1, 0, e.vel); });
          fl.listo();
        };
        ubica(s.fH, s.flH); ubica(s.fM, s.flM);
        // el cernidor: en manos de quien cierne, se menea de lado; sin esa persona, apoyado en el montón y quieto
        {
          const q = rq("cierne"), men = q ? 0.09 * Math.sin(TAU * t / 0.62) : 0;
          const [x, y] = s.W2(s.cer.u, s.cer.v + men), z = ctx.suelo(x, y) + (0.1 + (q ? s.cer.h : 0.3)) * M;
          s.cernidor.position.set(x, z, -y); s.cernidor.rotation.set(0, s.r, q ? 0 : 0.35);
          s.cae.visible = !!q;
        }
        // el palo que menea el tinte: de la mano de quien tiñe al agua, dando vueltas
        {
          const q = rq("tine");
          if (!q) s.palo.visible = false;
          else {
            const R0 = s.rec[Math.min(1, s.nRec - 1)], a = TAU * t / 2.4, pu = R0.u + 0.12 * Math.cos(a), pv = R0.v + 0.12 * Math.sin(a);
            const [x0, y0] = s.W2(pu, pv), z0 = ctx.suelo(x0, y0) + (0.1 + R0.h - 0.25) * M;
            const e = q.est, l = Math.hypot(e.du, e.dv) || 1, hu = e.u + e.du / l * 0.38, hv = e.v + e.dv / l * 0.38, [x1, y1] = s.W2(hu, hv), z1 = ctx.suelo(x1, y1) + (0.1 + 1.05) * M;
            const d = [x1 - x0, z1 - z0, -(y1 - y0)], L = Math.hypot(...d);
            s.palo.visible = true; s.palo.position.set(x0, z0, -y0); s.palo.scale.set(1, L / M, 1);
            s.palo.quaternion.setFromUnitVectors(new ctx.THREE.Vector3(0, 1, 0), new ctx.THREE.Vector3(d[0] / L, d[1] / L, d[2] / L));
          }
        }
        // la palangana: en manos de quien lleva (de ida, llena); si no, en el piso junto al cernidor
        {
          const q = rq("lleva");
          if (q && q.est.lleva) {
            const e = q.est, l = Math.hypot(e.du, e.dv) || 1, u = e.u + e.du / l * 0.34, v = e.v + e.dv / l * 0.34, [x, y] = s.W2(u, v);
            s.palangana.position.set(x, ctx.suelo(x, y) + (0.1 + 0.9) * M, -y);
          } else { const [x, y] = s.W2(s.cer.u + 0.55, s.cer.v - 0.75); s.palangana.position.set(x, ctx.suelo(x, y) + 0.1 * M, -y); }
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
