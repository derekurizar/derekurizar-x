// Pieza «tallerbarrilete» (ficha: tallerbarrilete.json; reglas: scripts/maqueta_tipos/tallerbarrilete.py): el taller de un
// barrilete gigante, genérico y sin marcas. Un patio con piso de torta, techado con lámina sobre cerchas, focos colgados y,
// en el suelo, el LIENZO redondo (`diametro_m`) con el diseño trazado y a medio colorear con pliegos de papel de china.
// Centrada en `lugar` (el centro del lienzo) y orientada por `rumbo` (u: hacia el muro del fondo, la casa; v: a su izquierda).
// METROS (sin `tamano`: el diámetro manda).
// - EL LIENZO: un disco de papel base (no un círculo perfecto: el borde ondula poco), la traza del diseño (anillos y
//   radios: un diseño genérico de anillos y gajos, no el de un grupo real) y, encima, los PLIEGOS (0.54 × 0.76 m, cada uno
//   con su giro y su tono) que llenan el diseño por secciones: doce gajos, uno tras otro, en bustrofedón (fase «colorear»).
//   El FORRO: una banda de lazo por dentro del borde y la PITA encima, que avanzan alrededor (fase «forro»).
// - EL TALLER: la mesa de la goma (tablones sobre caballetes) con cubetas y montones de pliegos de colores; más montones en
//   el piso; el haz de cañas secas contra el muro del fondo (apiladas sobre tacos) y unas cuantas recostadas en la esquina.
// - EL LUGAR: el piso del patio (una torta con su sardinel), el techo de lámina a un agua sobre cerchas y postes, los
//   focos que cuelgan de las cerchas, el muro de la casa al fondo (puerta y ventanas), muros de block a los lados con sus
//   pilastras, techos de los vecinos y árboles detrás.
// - CON VIDA (seek puro): `gente` (de ellas, `mujeres` con el objeto mujer) pegan pliegos en cuclillas en el frente de lo
//   coloreado (se corren con él), una forra el borde, dos preparan en la mesa de la goma, uno lleva pliegos de la mesa al
//   frente y otro mira el diseño y señala; con la fase «canas» entra alguien con un haz de cañas al hombro y lo deja en la
//   pila. De noche (ES.noche, o `noche` > 0 en un mundo de día) se encienden los focos (con su charco de luz; la fila que el
//   techo no cubre cuelga de un cable de muro a muro) y las ventanas de la casa; con `noche`, el patio queda en penumbra.
// LA FASE MANDA: con un evento que escribe «colorear», «forro» o «canas», esa fase; si no, el parámetro del mismo nombre.
// Publica MAQ.TALLERBARRILETE.piezas[id] = {R, frente(t)} y sus lugares (lienzo, borde, canas, mesa-goma, entrada).
// Sin colores escritos (ctx.tonos, ctx.COL); sin texto ni marcas.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const BASE = 0.1;                       // el piso del patio: un plano publicado a 0.1 m (tallerbarrilete.py)
  const RINGS = [0.16, 0.34, 0.52, 0.7, 0.86, 1.0];
  const SECT = [1, 8, 12, 8, 16, 24];
  const GAJOS = 12;
  const A0 = Math.PI / 2;                 // el primer gajo que se colorea (a la izquierda del lienzo visto desde el frente)
  const AF0 = Math.PI;                    // donde empieza el forro (el borde del frente)
  const lisa = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const medidas = (D) => {                // las medidas del patio (la misma cuenta en tallerbarrilete.py)
    const R = D / 2;
    return { R, uB: R + 4.2, uF: -(R + 6), vS: R + 4.4, uRF: -(R + 2.6), hF: 5.4, hB: 6.2, vHaz: -0.3 * R, mesa: [0.3, R + 2.3] };
  };
  const polil = (pts) => { const S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, S, L: S[S.length - 1] }; };
  const enPol = (P, s) => {
    s = Math.max(0, Math.min(P.L, s));
    let k = 1; while (k < P.S.length - 1 && P.S[k] < s) k++;
    const a = P.pts[k - 1], b = P.pts[k], l = (P.S[k] - P.S[k - 1]) || 1, f = (s - P.S[k - 1]) / l;
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, (b[0] - a[0]) / l, (b[1] - a[1]) / l];
  };
  MAQ.TALLERBARRILETE = MAQ.TALLERBARRILETE || { medidas, RINGS, SECT, GAJOS, piezas: {} };

  MAQ.PIEZAS.tallerbarrilete = {
    orden: 8,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const ico1 = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      // ---- los tonos (todos del estilo)
      const cTorta = tonos.pavimento.clone().lerp(tonos.calle, 0.35).multiplyScalar(oscuro ? 1.0 : 0.95);
      const cTierra = lin(COL.tierra_media).lerp(tonos.arena, 0.35).multiplyScalar(oscuro ? 0.95 : 0.85);
      const cBlock = tonos.muro.clone().lerp(tonos.pavimento, 0.35);
      const cRepello = tonos.muro.clone().lerp(lin(COL.costa), 0.25);
      const cZocalo = tonos.muro.clone().lerp(tonos.asfalto, 0.45);
      const cLamina = tonos.techo.clone().lerp(tonos.asfalto, 0.35).lerp(lin(COL.costa), 0.2);
      const cHierro = tonos.asfalto.clone().lerp(tonos.linea, 0.3).multiplyScalar(0.8);
      const cMadera = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.55) : tonos.linea.clone().lerp(tonos.techo, 0.45);
      const cTabla = cMadera.clone().lerp(lin(COL.tierra_media), 0.45).multiplyScalar(oscuro ? 1.05 : 1.1);
      const cCana = lin(COL.tierra_alta).lerp(tonos.arena, 0.45).multiplyScalar(oscuro ? 0.95 : 0.85);
      const cNudo = cCana.clone().multiplyScalar(0.62);
      const cPita = lin(COL.tierra_alta).lerp(tonos.linea, 0.3).multiplyScalar(oscuro ? 0.9 : 0.7);
      const cPapel = lin(COL.costa).lerp(tonos.arena, 0.2);
      const cTraza = tonos.asfalto.clone().multiplyScalar(0.4);
      const cTinta = tonos.asfalto.clone().multiplyScalar(0.35);
      const cGoma = lin(COL.costa).lerp(tonos.arena, 0.5).multiplyScalar(0.95);
      const cCubeta = tonos.secundario.clone().lerp(tonos.muro, 0.4);
      const cHueco = tonos.suelo.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.22);
      const cLuz = lin(COL.luces);
      const cFocoOff = tonos.muro.clone().lerp(lin(COL.costa), 0.5).multiplyScalar(0.85);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.12).multiplyScalar(oscuro ? 1.5 : 0.9);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
      const cVecino = [tonos.muro.clone().lerp(lin(COL.tierra_alta), 0.3), tonos.muro.clone().lerp(lin(COL.costa), 0.4), tonos.muro.clone().lerp(tonos.techo, 0.25)];
      // el papel de china: los colores del diseño (lo protagonista: el acento entra aquí)
      const corinto = tonos.mal.clone().lerp(cTinta, 0.5);
      const PAL = [tonos.acento.clone(), tonos.mal.clone(), tonos.medio.clone(), lin(COL.costa).lerp(tonos.secundario, 0.6), tonos.bien.clone(), tonos.secundario.clone(), corinto, cTinta.clone().lerp(tonos.secundario, 0.25)];
      const colorDe = (k, s) => {
        if (k === 0) return PAL[0];
        if (k === 1) return s % 2 ? PAL[1] : PAL[2];
        if (k === 2) return s % 2 ? PAL[3] : PAL[4];
        if (k === 3) return s % 3 === 0 ? PAL[0] : PAL[5];
        if (k === 4) return s % 2 ? PAL[6] : PAL[2];
        return s % 2 ? PAL[7] : PAL[0];
      };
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
        const M = metros(1), D = clamp(p.diametro_m, 4, 22), G = medidas(D), R = G.R;
        // la noche del taller (`noche` 0–1): los focos encendidos sobre el lienzo y el patio en penumbra alrededor, aunque el
        // mundo sea de día (con ES.noche la hora ya oscurece: solo se encienden)
        const nN = clamp(+p.noche || 0, 0, 1), lit = noche || nN > 0, kP = noche ? 1 : 1 - 0.6 * nN;
        const apaga = (acc, k) => { if (k < 1) for (let i = 0; i < acc.col.length; i++) acc.col[i] *= k; };
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const D2 = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const R3 = (du, dv) => { const [dx, dy] = D2(du, dv); return [dx, 0, -dy]; };
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.suelo(x, y) + (h + BASE) * M, -y]; };
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        // una caja en el marco local (u, v): de u0 a u1, de v0 a v1, de h0 a h1 (m sobre el piso)
        const caja = (acc, u0, u1, v0, v1, h0, h1, col, colTapa) => {
          cara(acc, [E(u0, v0, h1), E(u1, v0, h1), E(u1, v1, h1), E(u0, v1, h1)], colTapa || col, UP);
          cara(acc, [E(u0, v0, h0), E(u0, v1, h0), E(u0, v1, h1), E(u0, v0, h1)], col, R3(-1, 0));
          cara(acc, [E(u1, v0, h0), E(u1, v1, h0), E(u1, v1, h1), E(u1, v0, h1)], col, R3(1, 0));
          cara(acc, [E(u0, v0, h0), E(u1, v0, h0), E(u1, v0, h1), E(u0, v0, h1)], col, R3(0, -1));
          cara(acc, [E(u0, v1, h0), E(u1, v1, h0), E(u1, v1, h1), E(u0, v1, h1)], col, R3(0, 1));
        };
        // una caja girada (centro, medio largo a lo largo de `ang`, medio ancho), de h0 a h1
        const cajaG = (acc, cu, cv, a, b, ang, h0, h1, col, colTapa) => {
          const ca = Math.cos(ang), sa = Math.sin(ang), P = (s, t) => [cu + ca * s - sa * t, cv + sa * s + ca * t];
          const Q = [P(-a, -b), P(a, -b), P(a, b), P(-a, b)];
          cara(acc, Q.map((q) => E(q[0], q[1], h1)), colTapa || col, UP);
          for (let i = 0; i < 4; i++) {
            const q0 = Q[i], q1 = Q[(i + 1) % 4], mu = (q0[0] + q1[0]) / 2 - cu, mv = (q0[1] + q1[1]) / 2 - cv;
            cara(acc, [E(q0[0], q0[1], h0), E(q1[0], q1[1], h0), E(q1[0], q1[1], h1), E(q0[0], q0[1], h1)], col, R3(mu, mv));
          }
        };
        const conLuz = (acc, v, fn) => { const q = acc.pos.length / 3; fn(); malla.marcarLuz(acc, q, v); };

        const piso = malla.nueva(), muros = malla.nueva(), techo = malla.nueva(), fierro = malla.nueva(), madera = malla.nueva();
        const veg = malla.nueva(), papel = malla.nueva(), cosas = malla.nueva(), luces = malla.nueva(), charcos = malla.nueva();
        const brillos = [];

        // ================= el patio: la torta con su sardinel y un poco de tierra al frente
        {
          const u0 = G.uF, u1 = G.uB, v0 = -G.vS, v1 = G.vS, nu = Math.ceil((u1 - u0) / 2), nv = Math.ceil((v1 - v0) / 2);
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {        // losas de 2 m con su tono
            const a0 = u0 + (u1 - u0) * i / nu, a1 = u0 + (u1 - u0) * (i + 1) / nu, b0 = v0 + (v1 - v0) * j / nv, b1 = v0 + (v1 - v0) * (j + 1) / nv;
            cara(piso, [E(a0, b0, 0), E(a1, b0, 0), E(a1, b1, 0), E(a0, b1, 0)], cTorta.clone().multiplyScalar(0.9 + 0.12 * hz(i * 97 + j, 1)), UP);
          }
          for (let i = 1; i < nu; i++) { const a = u0 + (u1 - u0) * i / nu; cara(piso, [E(a - 0.02, v0, 0.004), E(a + 0.02, v0, 0.004), E(a + 0.02, v1, 0.004), E(a - 0.02, v1, 0.004)], cTorta.clone().multiplyScalar(0.7), UP); }
          for (let j = 1; j < nv; j++) { const b = v0 + (v1 - v0) * j / nv; cara(piso, [E(u0, b - 0.02, 0.004), E(u1, b - 0.02, 0.004), E(u1, b + 0.02, 0.004), E(u0, b + 0.02, 0.004)], cTorta.clone().multiplyScalar(0.7), UP); }
          cara(piso, [E(u0, v0, -BASE), E(u0, v1, -BASE), E(u0, v1, 0), E(u0, v0, 0)], cZocalo, R3(-1, 0));   // el sardinel del frente
          // la tierra al frente (por donde entra quien trae las cañas)
          cara(piso, [E(u0 - 7, v0, -BASE + 0.01), E(u0, v0, -BASE + 0.01), E(u0, v1, -BASE + 0.01), E(u0 - 7, v1, -BASE + 0.01)], cTierra, UP);
        }

        // ================= los muros: la casa al fondo y block a los lados (con pilastras y su remate)
        const HC = 3.2;                                                 // la casa del fondo: un nivel
        caja(muros, G.uB, G.uB + 6.5, -G.vS - 0.15, G.vS + 0.15, 0, HC, cRepello);
        caja(muros, G.uB - 0.04, G.uB, -G.vS, G.vS, 0, 0.5, cZocalo);   // su zócalo
        for (let i = 0; i < 14; i++) {                                   // su techo de lámina, a un agua hacia atrás
          const v0 = -G.vS - 0.4 + (2 * G.vS + 0.8) * i / 14, v1 = -G.vS - 0.4 + (2 * G.vS + 0.8) * (i + 1) / 14;
          cara(muros, [E(G.uB - 0.4, v0, HC + 0.55), E(G.uB + 7, v0, HC + 0.05), E(G.uB + 7, v1, HC + 0.05), E(G.uB - 0.4, v1, HC + 0.55)], cLamina.clone().multiplyScalar(i % 2 ? 0.9 : 1.0), UP);
        }
        // puerta y ventanas de la casa (mirando al patio; de noche, encendidas)
        const vPuerta = G.vS - 2.6, vVent = [G.vS - 5.6, -1.5, -G.vS + 3.2].filter((v) => Math.abs(v - vPuerta) > 2.2);
        conLuz(luces, lit ? 1 : 0, () => {
          const cV = lit ? cLuz.clone().multiplyScalar(0.75) : cHueco;
          cara(luces, [E(G.uB - 0.03, vPuerta - 0.5, 0), E(G.uB - 0.03, vPuerta + 0.5, 0), E(G.uB - 0.03, vPuerta + 0.5, 2.1), E(G.uB - 0.03, vPuerta - 0.5, 2.1)], lit ? cLuz.clone().multiplyScalar(0.55) : cHueco, R3(-1, 0));
          for (const v of vVent) cara(luces, [E(G.uB - 0.03, v - 0.7, 1.0), E(G.uB - 0.03, v + 0.7, 1.0), E(G.uB - 0.03, v + 0.7, 2.1), E(G.uB - 0.03, v - 0.7, 2.1)], cV, R3(-1, 0));
        });
        for (const v of [vPuerta, ...vVent]) {                            // marcos y barrotes
          const w = v === vPuerta ? 0.5 : 0.7, h0 = v === vPuerta ? 0 : 1.0, h1 = 2.1;
          caja(madera, G.uB - 0.08, G.uB - 0.02, v - w - 0.08, v - w, h0, h1 + 0.08, cMadera);
          caja(madera, G.uB - 0.08, G.uB - 0.02, v + w, v + w + 0.08, h0, h1 + 0.08, cMadera);
          caja(madera, G.uB - 0.08, G.uB - 0.02, v - w - 0.08, v + w + 0.08, h1, h1 + 0.1, cMadera);
          if (v !== vPuerta) for (let k = 1; k < 5; k++) tubo(fierro, E(G.uB - 0.06, v - w + 2 * w * k / 5, 1.0), E(G.uB - 0.06, v - w + 2 * w * k / 5, 2.1), 0.012 * M, 4, cHierro);
        }
        for (const sg of [1, -1]) {                                      // los muros de block de los lados
          const vw = sg * G.vS, H = 2.7, ext = G.uF + 1.5;
          caja(muros, ext, G.uB, Math.min(vw, vw + sg * 0.15), Math.max(vw, vw + sg * 0.15), 0, H, cBlock);
          caja(muros, ext - 0.05, G.uB, Math.min(vw, vw + sg * 0.15) - 0.03, Math.max(vw, vw + sg * 0.15) + 0.03, H, H + 0.1, cZocalo);
          for (let u = ext; u <= G.uB - 0.2; u += 3) caja(muros, u - 0.12, u + 0.12, Math.min(vw, vw + sg * 0.15) - sg * 0.12 * (sg > 0 ? 1 : 1), Math.max(vw, vw + sg * 0.15) + 0.04, 0, H + 0.12, cBlock.clone().multiplyScalar(0.88));
          for (let h = 0.2; h < H; h += 0.2) {                            // las hiladas del block, del lado del patio
            const vv = vw - sg * 0.004;
            cara(muros, [E(ext, vv, h - 0.012), E(G.uB, vv, h - 0.012), E(G.uB, vv, h + 0.012), E(ext, vv, h + 0.012)], cBlock.clone().multiplyScalar(0.8), R3(0, -sg));
          }
        }

        // ================= el techo: lámina a un agua sobre cerchas y postes; focos colgados
        const cubre = clamp(p.techo, 0, 1), uR0 = G.uB - cubre * (G.uB - G.uRF);
        const hT = (u) => G.hF + (G.hB - G.hF) * (u - G.uRF) / (G.uB - G.uRF);   // la altura de la lámina en u
        const focos = [];
        const nT = Math.max(3, Math.ceil(2 * G.vS / 6) + 1), vT = [];
        for (let i = 0; i < nT; i++) vT.push(-G.vS + 0.25 + (2 * G.vS - 0.5) * i / (nT - 1));
        const FU = [-0.55, 0, 0.55], filaCubierta = (fu) => cubre > 0.02 && fu * R >= uR0 + 0.5;
        // un foco: su cable de bajada, el socket y la bombilla (encendida de noche, con su brillo)
        const foco = (u, v, hb, hf) => {
          tubo(fierro, E(u, v, hb), E(u, v, hf + 0.12), 0.008 * M, 4, cTinta);
          caja(fierro, u - 0.04, u + 0.04, v - 0.04, v + 0.04, hf + 0.06, hf + 0.14, cTinta);
          conLuz(luces, lit ? 1 : 0, () => gema(luces, ico1, E(u, v, hf), 0.075 * M, 0.09 * M, 0.075 * M, 0, lit ? cLuz : cFocoOff, lit ? 1 : 0.2));
          focos.push([u, v, hf]);
          if (lit) brillos.push(E(u, v, hf));
        };
        if (cubre > 0.02) {
          const nP = Math.max(2, Math.round((G.uB - uR0) / 1.5));
          for (const v of vT) {
            for (const u of [uR0, G.uB - 0.3]) tubo(fierro, E(u, v, 0), E(u, v, hT(u) - 0.05), 0.08 * M, 12, cHierro);   // postes
            caja(fierro, uR0 - 0.12, uR0 + 0.12, v - 0.12, v + 0.12, 0, 0.18, cZocalo);
            // la cercha: cuerda de arriba bajo la lámina, cuerda de abajo 0.6 m más abajo, montantes y diagonales
            const top = (u) => hT(u) - 0.1, bot = (u) => hT(u) - 0.7;
            tubo(fierro, E(uR0, v, top(uR0)), E(G.uB, v, top(G.uB)), 0.045 * M, 6, cHierro);
            tubo(fierro, E(uR0, v, bot(uR0)), E(G.uB, v, bot(G.uB)), 0.045 * M, 6, cHierro);
            for (let k = 0; k <= nP; k++) {
              const u = uR0 + (G.uB - uR0) * k / nP, u2 = uR0 + (G.uB - uR0) * (k + 1) / nP;
              tubo(fierro, E(u, v, bot(u)), E(u, v, top(u)), 0.025 * M, 5, cHierro);
              if (k < nP) tubo(fierro, E(u, v, bot(u)), E(u2, v, top(u2)), 0.022 * M, 5, cHierro);
            }
          }
          for (let k = 0; k <= nP; k++) {                                  // costaneras de lado a lado
            const u = uR0 + (G.uB - uR0) * k / nP;
            caja(madera, u - 0.04, u + 0.04, -G.vS - 0.3, G.vS + 0.3, hT(u) - 0.1, hT(u) - 0.02, cHierro.clone().lerp(cMadera, 0.4));
          }
          // la lámina acanalada: franjas de 0.38 m de dos tonos (arriba) y su cara de abajo, más oscura
          const nS = Math.round((2 * G.vS + 0.8) / 0.38);
          for (let i = 0; i < nS; i++) {
            const v0 = -G.vS - 0.4 + (2 * G.vS + 0.8) * i / nS, v1 = -G.vS - 0.4 + (2 * G.vS + 0.8) * (i + 1) / nS, ua = uR0 - 0.4, ub = G.uB + 0.1;
            const k = (i % 2 ? 0.86 : 1.0) * (0.95 + 0.08 * hz(i, 2));
            cara(techo, [E(ua, v0, hT(ua) + (i % 2 ? 0.0 : 0.03)), E(ub, v0, hT(ub) + (i % 2 ? 0.0 : 0.03)), E(ub, v1, hT(ub) + (i % 2 ? 0.03 : 0.0)), E(ua, v1, hT(ua) + (i % 2 ? 0.03 : 0.0))], cLamina.clone().multiplyScalar(k), UP);
            cara(techo, [E(ua, v0, hT(ua) - 0.01), E(ub, v0, hT(ub) - 0.01), E(ub, v1, hT(ub) - 0.01), E(ua, v1, hT(ua) - 0.01)], cLamina.clone().multiplyScalar(0.45 * k), [0, -1, 0]);
          }
          cara(techo, [E(uR0 - 0.4, -G.vS - 0.4, hT(uR0 - 0.4) - 0.15), E(uR0 - 0.4, G.vS + 0.4, hT(uR0 - 0.4) - 0.15), E(uR0 - 0.4, G.vS + 0.4, hT(uR0 - 0.4) + 0.04), E(uR0 - 0.4, -G.vS - 0.4, hT(uR0 - 0.4) + 0.04)], cHierro.clone().multiplyScalar(1.2), R3(-1, 0));
          // los focos: de las cerchas de adentro, sobre el lienzo, colgando de su cable
          for (let i = 1; i < vT.length - 1; i++) for (const fu of FU) {
            if (!filaCubierta(fu)) continue;
            const u = fu * R, v = vT[i], hb = hT(u) - 0.7, hf = hb - 1.1 - 0.3 * hz(i * 7 + fu * 10, 3);
            foco(u, v, hb, hf);
          }
        }
        // de noche, la fila de focos que el techo no cubre cuelga de un cable de muro a muro (sobre dos tubos en las pilastras)
        if (lit) for (const fu of FU) {
          if (filaCubierta(fu)) continue;
          const u = fu * R, Hc = 4.3, caida = 0.45, zc = (v) => Hc - caida * (1 - (v / G.vS) * (v / G.vS));
          for (const sg of [1, -1]) {
            const vp = sg * (G.vS + 0.08);
            tubo(fierro, E(u, vp, 2.6), E(u, vp, Hc + 0.12), 0.05 * M, 8, cHierro);
            caja(fierro, u - 0.1, u + 0.1, vp - 0.1, vp + 0.1, 2.72, 2.84, cZocalo);
          }
          const nC = 18;
          for (let k = 0; k < nC; k++) {
            const va = -G.vS + 2 * G.vS * k / nC, vb = -G.vS + 2 * G.vS * (k + 1) / nC;
            tubo(fierro, E(u, va, zc(va)), E(u, vb, zc(vb)), 0.012 * M, 4, cTinta);
          }
          for (let i = 1; i < vT.length - 1; i++) {
            const v = vT[i], hb = zc(v), hf = hb - 0.5 - 0.25 * hz(i * 7 + fu * 10, 3);
            foco(u, v, hb, hf);
          }
        }
        // el charco de luz de cada foco en el piso (de noche; más ancho y más fuerte con `noche` en un mundo de día)
        if (lit) for (const [u, v] of focos) {
          const n = 22, rr = 4.2, q0 = charcos.pos.length / 3, C = E(u, v, 0.07), cc = cLuz.clone().multiplyScalar(noche ? 0.2 : 0.2 - 0.14 * nN);
          charcos.pos.push(...C); charcos.col.push(cc.r, cc.g, cc.b);
          for (let i = 0; i <= n; i++) { const a = TAU * i / n, P = E(u + rr * Math.cos(a), v + rr * Math.sin(a), 0.07); charcos.pos.push(...P); charcos.col.push(0, 0, 0); }
          for (let i = 0; i < n; i++) charcos.idx.push(q0, q0 + 1 + i, q0 + 2 + i);
        }

        // ================= el lienzo: el papel base (un disco que ondula apenas) y la traza del diseño
        const rad = (a) => R * (1 + 0.012 * Math.sin(3 * a + 6 * hz(1, 4)) + 0.008 * Math.sin(7 * a + 6 * hz(2, 4)));
        {
          const n = 120, C = E(0, 0, 0.012);
          for (let i = 0; i < n; i++) {
            const a0 = TAU * i / n, a1 = TAU * (i + 1) / n, P0 = E(rad(a0) * Math.cos(a0), rad(a0) * Math.sin(a0), 0.012), P1 = E(rad(a1) * Math.cos(a1), rad(a1) * Math.sin(a1), 0.012);
            cara(papel, [C, P0, P1, P1], cPapel.clone().multiplyScalar(0.96 + 0.06 * hz(i, 5)), UP);
          }
          const w = Math.max(0.03, 0.0035 * D);
          RINGS.slice(0, -1).forEach((f) => {                            // los anillos de la traza
            for (let i = 0; i < 120; i++) {
              const a0 = TAU * i / 120, a1 = TAU * (i + 1) / 120, r0 = f * R - w / 2, r1 = f * R + w / 2;
              cara(papel, [E(r0 * Math.cos(a0), r0 * Math.sin(a0), 0.016), E(r1 * Math.cos(a0), r1 * Math.sin(a0), 0.016), E(r1 * Math.cos(a1), r1 * Math.sin(a1), 0.016), E(r0 * Math.cos(a1), r0 * Math.sin(a1), 0.016)], cTraza, UP);
            }
          });
          for (let k = 1; k < RINGS.length; k++) for (let s = 0; s < SECT[k]; s++) {   // los radios de cada anillo
            const a = TAU * s / SECT[k], ca = Math.cos(a), sa = Math.sin(a), r0 = RINGS[k - 1] * R, r1 = RINGS[k] * R * (k === RINGS.length - 1 ? 0.99 : 1);
            cara(papel, [E(r0 * ca + sa * w / 2, r0 * sa - ca * w / 2, 0.016), E(r1 * ca + sa * w / 2, r1 * sa - ca * w / 2, 0.016), E(r1 * ca - sa * w / 2, r1 * sa + ca * w / 2, 0.016), E(r0 * ca - sa * w / 2, r0 * sa + ca * w / 2, 0.016)], cTraza, UP);
          }
        }
        // ---- los pliegos: una rejilla de 0.5 × 0.7 m dentro del disco, cada uno con su giro y su tono, ordenados por gajo
        // (doce, desde A0) y, dentro del gajo, del centro al borde y de vuelta (bustrofedón): el frente avanza sin saltos
        const pliegos = [];
        {
          const su = 0.5, sv = 0.7, nu = Math.ceil(R / su) + 1, nv = Math.ceil(R / sv) + 1;
          for (let i = -nu; i <= nu; i++) for (let j = -nv; j <= nv; j++) {
            const u = i * su + (j % 2 ? su / 2 : 0), v = j * sv, rr = Math.hypot(u, v), a = Math.atan2(v, u);
            if (rr > rad(a) - 0.18) continue;
            let k = 0; while (k < RINGS.length - 1 && rr > RINGS[k] * R) k++;
            const aa = ((a % TAU) + TAU) % TAU, s = Math.floor(aa / (TAU / SECT[k])) % SECT[k];
            const g = Math.floor((((a - A0) % TAU) + TAU) % TAU / (TAU / GAJOS));
            pliegos.push({ u, v, rr, k, s, g, key: g * 1000 + (g % 2 ? R - rr : rr) * 10 + hz(i * 131 + j, 6) * 2 });
          }
          pliegos.sort((A, B) => A.key - B.key);
        }
        const accPl = malla.nueva();
        pliegos.forEach((q, n) => {
          const ang = (hz(n, 7) - 0.5) * 0.14, ca = Math.cos(ang), sa = Math.sin(ang), a = 0.27, b = 0.38, h = 0.02 + 0.0015 * (n % 5);
          const P = (s, t) => E(q.u + ca * s - sa * t, q.v + sa * s + ca * t, h);
          const base = colorDe(q.k, q.s), sombreo = hz(n, 8) < 0.06 ? 0.8 : 0.95 + 0.08 * hz(n, 9);
          cara(accPl, [P(-a, -b), P(a, -b), P(a, b), P(-a, b)], base.clone().multiplyScalar(sombreo), UP);
        });
        const matPl = malla.material({ desfase: 3 }); mats.push(matPl);
        const meshPl = new THREE.Mesh(malla.geometria(accPl), matPl); meshPl.frustumCulled = false; meshPl.renderOrder = 3; scene.add(meshPl);
        // ---- el forro (una banda de lazo por dentro del borde) y la pita encima: avanzan alrededor desde AF0
        const NF = 144, accFo = malla.nueva(), accPi = malla.nueva();
        for (let i = 0; i < NF; i++) {
          const a0 = AF0 - TAU * i / NF, a1 = AF0 - TAU * (i + 1) / NF, R0 = rad(a0), R1 = rad(a1);
          const cc = cPita.clone().multiplyScalar(0.9 + 0.15 * hz(i, 10));
          cara(accFo, [E((R0 - 0.34) * Math.cos(a0), (R0 - 0.34) * Math.sin(a0), 0.03), E((R0 - 0.02) * Math.cos(a0), (R0 - 0.02) * Math.sin(a0), 0.03), E((R1 - 0.02) * Math.cos(a1), (R1 - 0.02) * Math.sin(a1), 0.03), E((R1 - 0.34) * Math.cos(a1), (R1 - 0.34) * Math.sin(a1), 0.03)], cc, UP);
          tubo(accPi, E((R0 - 0.06) * Math.cos(a0), (R0 - 0.06) * Math.sin(a0), 0.06), E((R1 - 0.06) * Math.cos(a1), (R1 - 0.06) * Math.sin(a1), 0.06), 0.028 * M, 6, cPita.clone().multiplyScalar(0.8));
        }
        const matFo = malla.material({ desfase: 4 }); mats.push(matFo);
        const meshFo = new THREE.Mesh(malla.geometria(accFo), matFo); meshFo.frustumCulled = false; meshFo.renderOrder = 4; scene.add(meshFo);
        const meshPi = new THREE.Mesh(malla.geometria(accPi), matFo); meshPi.frustumCulled = false; meshPi.renderOrder = 4; scene.add(meshPi);

        // ================= la mesa de la goma, las cubetas y los montones de pliegos
        const [mu, mv] = G.mesa;
        caja(madera, mu - 1.25, mu + 1.25, mv - 0.45, mv + 0.45, 0.8, 0.85, cTabla, cTabla.clone().multiplyScalar(1.08));
        for (let k = 0; k < 3; k++) cara(madera, [E(mu - 1.25, mv - 0.45 + 0.3 * k + 0.01, 0.852), E(mu + 1.25, mv - 0.45 + 0.3 * k + 0.01, 0.852), E(mu + 1.25, mv - 0.45 + 0.3 * k + 0.02, 0.852), E(mu - 1.25, mv - 0.45 + 0.3 * k + 0.02, 0.852)], cMadera.clone().multiplyScalar(0.6), UP);
        for (const du of [-0.95, 0.95]) for (const dv of [-0.35, 0.35]) {          // caballetes
          tubo(madera, E(mu + du, mv + dv, 0.8), E(mu + du - 0.18, mv + dv * 1.1, 0), 0.035 * M, 5, cMadera);
          tubo(madera, E(mu + du, mv + dv, 0.8), E(mu + du + 0.18, mv + dv * 1.1, 0), 0.035 * M, 5, cMadera);
        }
        const cubeta = (acc, u, v, h0, s = 1) => {
          const n = 14, r0 = 0.13 * s, r1 = 0.16 * s, hh = 0.3 * s;
          for (let i = 0; i < n; i++) {
            const a0 = TAU * i / n, a1 = TAU * (i + 1) / n, am = (a0 + a1) / 2;
            cara(acc, [E(u + r0 * Math.cos(a0), v + r0 * Math.sin(a0), h0), E(u + r0 * Math.cos(a1), v + r0 * Math.sin(a1), h0), E(u + r1 * Math.cos(a1), v + r1 * Math.sin(a1), h0 + hh), E(u + r1 * Math.cos(a0), v + r1 * Math.sin(a0), h0 + hh)], cCubeta, R3(Math.cos(am), Math.sin(am)));
            cara(acc, [E(u, v, h0 + hh * 0.8), E(u + r1 * 0.92 * Math.cos(a0), v + r1 * 0.92 * Math.sin(a0), h0 + hh * 0.8), E(u + r1 * 0.92 * Math.cos(a1), v + r1 * 0.92 * Math.sin(a1), h0 + hh * 0.8), E(u + r1 * 0.92 * Math.cos(a1), v + r1 * 0.92 * Math.sin(a1), h0 + hh * 0.8)], cGoma, UP);
          }
          tubo(acc, E(u - r1, v, h0 + hh), E(u, v, h0 + hh + 0.12 * s), 0.008 * M, 4, cHierro);
          tubo(acc, E(u, v, h0 + hh + 0.12 * s), E(u + r1, v, h0 + hh), 0.008 * M, 4, cHierro);
        };
        cubeta(cosas, mu - 0.8, mv + 0.1, 0.85); cubeta(cosas, mu + 0.75, mv - 0.1, 0.85); cubeta(cosas, mu + 1.6, mv + 0.55, 0);
        cubeta(cosas, mu - 1.7, mv + 0.3, 0); cubeta(cosas, mu - 1.95, mv - 0.1, 0, 0.9);
        const monton = (u, v, h0, capas, ang, k) => {                    // un montón de pliegos doblados, de varios colores
          let h = h0;
          for (let i = 0; i < capas; i++) {
            const e = 0.02 + 0.04 * hz(k * 17 + i, 11), col = PAL[Math.floor(hz(k * 17 + i, 12) * PAL.length) % PAL.length];
            cajaG(cosas, u + 0.03 * (hz(k * 17 + i, 13) - 0.5), v + 0.03 * (hz(k * 17 + i, 14) - 0.5), 0.26, 0.37, ang + 0.1 * (hz(k * 17 + i, 15) - 0.5), h, h + e, col.clone().multiplyScalar(0.8), col);
            h += e;
          }
        };
        monton(mu, mv + 0.05, 0.85, 4, 0.1, 1); monton(mu + 0.3, mv - 0.15, 0.85, 3, -0.2, 2);
        [[-2.6, 0.2], [-3.4, -0.2], [-3.0, 0.75], [-4.2, 0.4], [-2.4, 1.1]].forEach(([du, dv], i) => monton(mu + du, mv + dv, 0, 4 + Math.floor(hz(i, 16) * 5), hz(i, 17) * 3, 10 + i));
        // un banco junto a la mesa
        caja(madera, mu + 1.8, mu + 3.0, mv - 0.15, mv + 0.15, 0.42, 0.46, cTabla);
        for (const du of [1.9, 2.9]) caja(madera, mu + du - 0.03, mu + du + 0.03, mv - 0.12, mv + 0.12, 0, 0.42, cMadera);

        // ================= el haz de cañas secas: apiladas contra el muro del fondo sobre tacos, y unas recostadas en la esquina
        const LH = Math.min(7.5, G.vS - 0.8), hazU = G.uB - 0.95, hazV = G.vHaz;
        for (const dv of [-LH * 0.4, 0, LH * 0.4]) caja(madera, hazU - 0.55, hazU + 0.55, hazV + dv - 0.08, hazV + dv + 0.08, 0, 0.12, cMadera);
        const pila = [];
        for (let fila = 0, n = 0; fila < 5; fila++) for (let j = 0; j < 7 - fila; j++, n++) {
          const rr = 0.05 + 0.02 * hz(n, 18), du = (j - (6 - fila) / 2) * 0.14, h = 0.12 + rr + fila * 0.12;
          const d0 = (hz(n, 19) - 0.5) * 0.6, d1 = (hz(n, 20) - 0.5) * 0.6;
          tubo(madera, E(hazU + du, hazV - LH / 2 + d0, h), E(hazU + du, hazV + LH / 2 + d1, h), rr * M, 6, cCana.clone().multiplyScalar(0.86 + 0.2 * hz(n, 21)));
          pila.push(h);
        }
        const topPila = 0.12 + 4 * 0.12 + 0.12;
        for (const dv of [-LH * 0.3, LH * 0.3]) tubo(cosas, E(hazU, hazV + dv, topPila + 0.02), E(hazU, hazV + dv, topPila + 0.03), 0.4 * M, 8, cPita);   // amarres
        for (let i = 0; i < 9; i++) {                                    // recostadas en la esquina del muro
          const v = -G.vS + 0.6 + 0.22 * i + 0.1 * hz(i, 22), u0 = G.uB - 1.5 - 0.4 * hz(i, 23), top = 4.0 + 0.6 * hz(i, 24);
          const A = E(u0, v, 0), B = E(G.uB - 0.08, v + 0.15 * (hz(i, 25) - 0.5), top), rr = (0.045 + 0.02 * hz(i, 26)) * M;
          tubo(madera, A, B, rr, 6, cCana.clone().multiplyScalar(0.88 + 0.18 * hz(i, 27)));
          for (let k = 1; k < 7; k++) { const f = k / 7, P = [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, A[2] + (B[2] - A[2]) * f], Q = [A[0] + (B[0] - A[0]) * (f + 0.01), A[1] + (B[1] - A[1]) * (f + 0.01), A[2] + (B[2] - A[2]) * (f + 0.01)]; tubo(madera, P, Q, rr * 1.15, 6, cNudo); }
        }

        // ================= el entorno: techos de los vecinos detrás de los muros y árboles
        for (const sg of [1, -1]) for (let i = 0; i < 3; i++) {
          const u0 = G.uF + 2 + i * (G.uB - G.uF) / 3, u1 = u0 + (G.uB - G.uF) / 3 - 1.2, v0 = sg * (G.vS + 1.2), v1 = sg * (G.vS + 7 + 2 * hz(i + sg, 28));
          const h = 2.9 + 0.8 * hz(i * 3 + sg, 29), col = cVecino[(i + (sg > 0 ? 0 : 1)) % 3];
          caja(muros, u0, u1, Math.min(v0, v1), Math.max(v0, v1), 0, h, col);
          for (let k = 0; k < 6; k++) { const a = Math.min(v0, v1) + Math.abs(v1 - v0) * k / 6, b = Math.min(v0, v1) + Math.abs(v1 - v0) * (k + 1) / 6; cara(muros, [E(u0 - 0.3, a, h + 0.3), E(u1 + 0.3, a, h + 0.3), E(u1 + 0.3, b, h + 0.3), E(u0 - 0.3, b, h + 0.3)], (i % 2 ? tonos.techo : cLamina).clone().multiplyScalar(k % 2 ? 0.88 : 1), UP); }
        }
        const arbol = (u, v, k) => {
          const h = 5 + 2.5 * hz(k, 30), Rr = 1.9 + 1.0 * hz(k, 31);
          tubo(veg, E(u, v, -0.1), E(u + 0.3 * (hz(k, 32) - 0.5), v, h * 0.62), 0.16 * M * (h / 6), 7, cTronco);
          for (let i = 0; i < 6; i++) {
            const a = TAU * i / 6 + hz(k, 33) * 3, d = i === 5 ? 0 : Rr * 0.55;
            gema(veg, ico1, E(u + d * Math.cos(a), v + d * Math.sin(a), h * 0.68 + (i === 5 ? Rr * 0.45 : 0.25 * Rr * hz(k * 7 + i, 34))), Rr * (0.62 + 0.2 * hz(k * 7 + i, 35)) * M, Rr * 0.5 * M, Rr * (0.6 + 0.2 * hz(k * 7 + i, 36)) * M, a, cCopa.clone().multiplyScalar(0.82 + 0.3 * hz(k * 7 + i, 37)), 0.15);
          }
        };
        arbol(G.uB + 9, -G.vS * 0.4, 1); arbol(G.uB + 8, G.vS * 0.7, 2); arbol(G.uF - 4, G.vS + 3, 3);

        // ================= las mallas fijas (con `noche`, lo que no es el lienzo ni lo que emite queda en penumbra)
        for (const acc of [muros, techo, fierro, madera, veg, cosas]) apaga(acc, kP);
        apaga(papel, 1 - 0.1 * nN);
        poner(piso, { desfase: 2, textura: 0.4 }, 2);
        poner(muros, { textura: 0.3 }, 3);
        poner(techo, {}, 3);
        poner(fierro, {}, 3);
        poner(madera, {}, 3);
        poner(veg, {}, 3);
        poner(papel, { desfase: 2 }, 3);
        poner(cosas, { desfase: 1 }, 4);
        if (luces.idx.length) { const mL = malla.material({ luz: true }); mats.push(mL); malla.poner(luces, mL, 4); malla.encender(mL, lit ? 1 : 0); if (lit) mL.uniforms.uBrillo.value = 1.6; }
        // la penumbra alrededor (`noche` en un mundo de día): un disco que MULTIPLICA lo que tiene debajo (el piso del patio, la
        // tierra y el suelo del mundo): casi nada sobre el lienzo, oscuro en el patio y de vuelta a nada a 40 m del borde
        if (nN > 0 && !noche) {
          const kOut = 1 - 0.7 * nN, RA = [0, R * 0.6, R * 0.95, R + 1.5, R + 4, R + 8, R + 16, R + 24, R + 32, R + 40], nA = 64;
          const kDe = (r) => {
            if (r <= R * 0.95) return 1 - 0.1 * nN;
            const a = lisa(R * 0.95, R + 5, r), b = lisa(R + 22, R + 40, r);
            return (1 - 0.1 * nN) + (kOut - (1 - 0.1 * nN)) * a + (1 - kOut) * b;
          };
          const pos = [], kk = [], idx = [];
          for (let j = 0; j < RA.length; j++) for (let i = 0; i < nA; i++) {
            const a = TAU * i / nA, P = E(RA[j] * Math.cos(a), RA[j] * Math.sin(a), 0.006);
            pos.push(P[0], P[1], P[2]); kk.push(kDe(RA[j]));
          }
          for (let j = 0; j < RA.length - 1; j++) for (let i = 0; i < nA; i++) {
            const a = j * nA + i, b = j * nA + (i + 1) % nA, c = (j + 1) * nA + i, d = (j + 1) * nA + (i + 1) % nA;
            idx.push(a, c, d, a, d, b);
          }
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
          g.setAttribute("aK", new THREE.BufferAttribute(new Float32Array(kk), 1));
          g.setIndex(idx);
          const mP = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide,
            polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
            blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor,
            blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
            vertexShader: "attribute float aK; varying float vK; void main(){ vK = aK; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
            fragmentShader: "varying float vK; void main(){ gl_FragColor = vec4(vec3(vK), 1.0); }" });
          const mPen = new THREE.Mesh(g, mP); mPen.frustumCulled = false; mPen.renderOrder = 2; scene.add(mPen);
        }
        if (charcos.idx.length) { const mC = malla.material({ aditivo: true, desfase: 5 }); mats.push(mC); malla.poner(charcos, mC, 5); }
        const uPx = { value: 1 }, uT = { value: 0 };
        if (brillos.length) {
          const g = new THREE.BufferGeometry(), pos = new Float32Array(brillos.length * 3), fa = new Float32Array(brillos.length);
          brillos.forEach((b, i) => { pos.set(b, i * 3); fa[i] = hz(i, 40); });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 1));
          const mB = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uTam: { value: 2.4 * M }, cA: { value: cLuz.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx, uTam, uT; attribute float aF; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uTam * uPx / max(1e-3, -mv.z), 1.5, 40.0); vA = 0.9 + 0.05 * sin(uT * 5.1 + aF * 40.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.55 * vA * exp(-r * r * 4.0); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          const m = new THREE.Points(g, mB); m.frustumCulled = false; m.renderOrder = 9; scene.add(m);
        }

        // ================= lo que se mueve con las personas: cubetas de mano, el rollo de pliegos y el haz al hombro
        const mallaDe = (acc, orden = 6) => { const mat = malla.material(); mats.push(mat); const m = new THREE.Mesh(malla.geometria(acc), mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); return m; };
        const T = (x, y, z) => [x * M, y * M, z * M];
        const geoLocal = (fn) => { const a = malla.nueva(); fn(a); return a; };
        const cubetaMano = () => mallaDe(geoLocal((a) => {
          const n = 12;
          for (let i = 0; i < n; i++) {
            const a0 = TAU * i / n, a1 = TAU * (i + 1) / n, am = (a0 + a1) / 2;
            cara(a, [T(0.11 * Math.cos(a0), 0, 0.11 * Math.sin(a0)), T(0.11 * Math.cos(a1), 0, 0.11 * Math.sin(a1)), T(0.14 * Math.cos(a1), 0.24, 0.14 * Math.sin(a1)), T(0.14 * Math.cos(a0), 0.24, 0.14 * Math.sin(a0))], cCubeta, [Math.cos(am), 0, Math.sin(am)]);
            cara(a, [T(0, 0.2, 0), T(0.13 * Math.cos(a0), 0.2, 0.13 * Math.sin(a0)), T(0.13 * Math.cos(a1), 0.2, 0.13 * Math.sin(a1)), T(0.13 * Math.cos(a1), 0.2, 0.13 * Math.sin(a1))], cGoma, UP);
          }
        }));
        const cubetas = [cubetaMano(), cubetaMano(), cubetaMano()];
        const rollo = mallaDe(geoLocal((a) => {                          // los pliegos que lleva quien camina (en las manos, al frente)
          for (let i = 0; i < 4; i++) { const col = PAL[(i * 3 + 1) % PAL.length], y = 0.02 * i; cara(a, [T(-0.18, y, -0.26), T(0.18, y, -0.26), T(0.18, y, 0.26), T(-0.18, y, 0.26)], col, UP); cara(a, [T(-0.18, y - 0.02, -0.26), T(0.18, y - 0.02, -0.26), T(0.18, y - 0.02, 0.26), T(-0.18, y - 0.02, 0.26)], col.clone().multiplyScalar(0.6), [0, -1, 0]); }
        }));
        const haz = mallaDe(geoLocal((a) => {                            // el haz de cañas al hombro (a lo largo de x)
          for (let i = 0; i < 6; i++) {
            const y = 0.06 * (i % 3) - 0.06, z = 0.06 * Math.floor(i / 3) - 0.03, x0 = -3.1 - 0.3 * hz(i, 41), x1 = 2.4 + 0.3 * hz(i, 42);
            tubo(a, T(x0, y, z), T(x1, y, z), 0.04 * M, 6, cCana.clone().multiplyScalar(0.88 + 0.2 * hz(i, 43)));
          }
          for (const x of [-1.2, 1.0]) tubo(a, T(x, 0, 0), T(x + 0.06, 0, 0), 0.13 * M, 8, cPita);
        }));

        // ================= la gente: los roles (frente del color, forro, mesa, quien lleva pliegos, quien señala, el borde)
        const nG = clamp(p.gente | 0, 4, 12), nMu = clamp(p.mujeres | 0, 0, nG);
        const PREF = [1, 3, 5, 7, 2, 9, 11, 4, 6, 0, 8, 10];
        const esMujer = new Set(PREF.filter((i) => i < nG).slice(0, nMu));
        const roles = [];
        const base = ["frenteA", "mesa", "forro", "frenteB", "lleva", "mesa2", "senala"];
        for (let i = 0; i < nG; i++) roles.push({ i, rol: i < base.length ? base[i] : "borde", mujer: esMujer.has(i), est: { u: 0, v: 0, du: 1, dv: 0, pose: "de_pie", vel: 0 } });
        const angBorde = [2.3, 4.0, 5.3, 0.9, 3.2];
        const flH = roles.filter((q) => !q.mujer), flM = roles.filter((q) => q.mujer);
        const poseDe = (q) => q.est.pose;
        const fH = flH.length ? ctx.flota("persona", flH.length, { tamano: 1, orden: 6, semilla: (p.semilla * 11 + np * 5) % 997, pose: (i) => poseDe(flH[i]) }) : null;
        const fM = flM.length ? ctx.flota("mujer", flM.length, { tamano: 1, orden: 6, semilla: (p.semilla * 13 + np * 7) % 991, pose: (i) => poseDe(flM[i]) }) : null;
        const cargador = { est: { pose: "caminar" } };
        const fC = ctx.flota("persona", 1, { tamano: 1, orden: 6, semilla: (p.semilla * 17 + np * 3 + 2) % 983, pose: () => cargador.est.pose });
        const rutaC = polil([[G.uF - 6.5, -(G.vS - 1.7)], [G.uF + 1, -(G.vS - 1.7)], [hazU - 1.3, -(G.vS - 1.7)], [hazU - 1.0, hazV - LH / 2 - 0.4]]);

        const S = { id: p.id, p, M, R, G, W2, D2, mats, uPx, uT, pliegos, meshPl, meshFo, meshPi, NF, roles, flH, flM, fH, fM, fC, cargador, rutaC,
          cubetas, rollo, haz, hazU, hazV, LH, topPila, angBorde };
        MAQ.TALLERBARRILETE.piezas[p.id] = { R, frente: (t) => S.frente || null };
        return S;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      const lee = (id, nombre, defecto) => {
        const escrita = ctx.faseEscrita ? ctx.faseEscrita(id, nombre) : false, f = ctx.fase ? ctx.fase(id, nombre) : 0;
        return clamp(escrita || f > 0 ? f : defecto, 0, 1);
      };
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo && !(m.uniforms.uBrillo.value > 1.5)) m.uniforms.uBrillo.value = 1 + 0.35 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        const fCol = lee(s.id, "colorear", s.p.colorear), fFo = lee(s.id, "forro", s.p.forro), fCa = lee(s.id, "canas", s.p.canas);
        // los pliegos y el forro que ya están
        const N = s.pliegos.length, n = Math.round(fCol * N);
        s.meshPl.geometry.setDrawRange(0, 6 * n);
        const nf = Math.round(fFo * s.NF);
        s.meshFo.geometry.setDrawRange(0, 6 * nf); s.meshPi.geometry.setDrawRange(0, 36 * nf);
        // el frente del color: el promedio de los pliegos alrededor del último puesto (para que no salte de uno en uno)
        const frente = (k) => {
          let su = 0, sv = 0, c = 0;
          for (let j = Math.max(0, k - 6); j <= Math.min(N - 1, k + 6); j++) { su += s.pliegos[j].u; sv += s.pliegos[j].v; c++; }
          return c ? [su / c, sv / c] : [0, 0];
        };
        const fA = frente(Math.min(N - 1, n)), fB = frente(Math.max(0, n - 40));
        s.frente = { u: fA[0], v: fA[1], n, N };
        const sobreLienzo = (pt, k) => {                                // un poco hacia afuera del frente, mirando hacia él
          const rr = Math.hypot(pt[0], pt[1]) || 1, ou = pt[0] / rr, ov = pt[1] / rr, tu = -ov, tv = ou, d = 0.75;
          const u = pt[0] + tu * d * k + ou * 0.25, v = pt[1] + tv * d * k + ov * 0.25;
          return { u, v, du: pt[0] - u, dv: pt[1] - v };
        };
        const aF = Math.PI - 2 * Math.PI * fFo, Rr = s.R;
        const [mu, mv] = s.G.mesa;
        const ciclo = (q, per) => ((t / per + q * 0.37) % 1 + 1) % 1;
        for (const q of s.roles) {
          const e = q.est;
          if (q.rol === "frenteA" || q.rol === "frenteB") {
            const o = sobreLienzo(q.rol === "frenteA" ? fA : fB, q.rol === "frenteA" ? 1 : -1);
            Object.assign(e, o, { pose: { nombre: "cuclillas", alto: 0.12 }, vel: 0 });
          } else if (q.rol === "forro") {
            const u = (Rr + 0.5) * Math.cos(aF), v = (Rr + 0.5) * Math.sin(aF);
            Object.assign(e, { u, v, du: -u, dv: -v, pose: { nombre: "cuclillas", alto: 0.12 }, vel: 0 });
          } else if (q.rol === "mesa" || q.rol === "mesa2") {
            const du = q.rol === "mesa" ? -0.45 : 0.55;
            Object.assign(e, { u: mu + du, v: mv - 0.85, du: 0, dv: 1, pose: { nombre: "clasificar", mesa: 0.85 }, vel: 0 });
          } else if (q.rol === "lleva") {
            const A = [mu - 1.0, mv - 0.9], o = sobreLienzo(fA, 1), B = [o.u + (o.u > 0 ? -0.3 : 0.3), o.v - 0.6];
            const L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, vel = 0.75, per = 2 * L / vel + 4;
            const c = ciclo(q.i, per) * per, ida = L / vel;
            let f, sg, quieto = false;
            if (c < ida) { f = c / ida; sg = 1; } else if (c < ida + 2) { f = 1; sg = 1; quieto = true; } else if (c < 2 * ida + 2) { f = 1 - (c - ida - 2) / ida; sg = -1; } else { f = 0; sg = -1; quieto = true; }
            const u = A[0] + (B[0] - A[0]) * f, v = A[1] + (B[1] - A[1]) * f;
            Object.assign(e, { u, v, du: (B[0] - A[0]) * sg, dv: (B[1] - A[1]) * sg, pose: quieto ? "de_pie" : "caminar", vel: quieto ? 0 : vel, lleva: sg > 0 && !(quieto && f === 1) });
          } else if (q.rol === "senala") {
            const a = Math.PI + 0.55, u = (Rr + 1.4) * Math.cos(a), v = (Rr + 1.4) * Math.sin(a);
            Object.assign(e, { u, v, du: -u, dv: -v, pose: "gesticular", vel: 0 });
          } else {
            const a = s.angBorde[(q.i - 7) % s.angBorde.length], u = (Rr + 0.45) * Math.cos(a), v = (Rr + 0.45) * Math.sin(a);
            Object.assign(e, { u, v, du: -u, dv: -v, pose: { nombre: "cuclillas", alto: 0.1 }, vel: 0 });
          }
        }
        const ubica = (fl, arr) => {
          if (!fl) return;
          arr.forEach((q, i) => { const e = q.est, [x, y] = s.W2(e.u, e.v), [dx, dy] = s.D2(e.du, e.dv), l = Math.hypot(dx, dy) || 1; fl.poner(i, x, y, dx / l, dy / l, 1, 0, e.vel); });
          fl.listo();
        };
        ubica(s.fH, s.flH); ubica(s.fM, s.flM);
        // las cubetas de mano junto a los del frente y al forro; los pliegos en las manos de quien lleva
        const junto = (m, q, lado) => {
          if (!q) { m.visible = false; return; }
          const e = q.est, l = Math.hypot(e.du, e.dv) || 1, fu = e.du / l, fv = e.dv / l, u = e.u + fu * 0.25 - fv * lado * 0.5, v = e.v + fv * 0.25 + fu * lado * 0.5, [x, y] = s.W2(u, v);
          m.visible = true; m.position.set(x, ctx.altura(x, y) + 0.025 * s.M, -y);
        };
        const rq = (nm) => s.roles.find((q) => q.rol === nm);
        junto(s.cubetas[0], rq("frenteA"), 1); junto(s.cubetas[1], rq("frenteB"), -1); junto(s.cubetas[2], rq("forro"), 1);
        {
          const q = rq("lleva");
          if (q && q.est.lleva) {
            const e = q.est, l = Math.hypot(e.du, e.dv) || 1, u = e.u + e.du / l * 0.32, v = e.v + e.dv / l * 0.32, [x, y] = s.W2(u, v), [dx, dy] = s.D2(e.du, e.dv);
            s.rollo.visible = true; s.rollo.position.set(x, ctx.altura(x, y) + 1.02 * s.M, -y); s.rollo.rotation.y = Math.atan2(dy, dx);
          } else s.rollo.visible = false;
        }
        // quien trae las cañas: entra con el haz al hombro, camina hasta la pila y lo deja encima
        if (fCa <= 0) { s.fC.poner(0, 0, 0, 1, 0, 0, 0, 0); s.fC.listo(); s.haz.visible = false; }
        else {
          const camina = ctx.suave(0, 0.82, fCa), [u, v, du, dv] = enPol(s.rutaC, camina * s.rutaC.L), anda = fCa < 0.82;
          s.cargador.est.pose = anda ? "caminar" : "de_pie";
          const [x, y] = s.W2(u, v), [dx, dy] = s.D2(anda ? du : 0, anda ? dv : 1);
          s.fC.poner(0, x, y, dx, dy, 1, 0, anda ? 0.9 : 0); s.fC.listo();
          // el haz: al hombro (derecho) mientras camina; de 0.85 a 1 baja a la pila, a lo largo de ella
          const baja = ctx.suave(0.85, 1, fCa), [hdx, hdy] = s.D2(du, dv), lado = [-hdy * 0.2, hdx * 0.2];
          const xa = x + lado[0] * s.M, ya = y + lado[1] * s.M, za = ctx.altura(x, y) + 1.5 * s.M;
          const [xb, yb] = s.W2(s.hazU, s.hazV), zb = ctx.altura(xb, yb) + (s.topPila + 0.12) * s.M;
          const ra = Math.atan2(hdy, hdx), [vx, vy] = s.D2(0, 1), rb = Math.atan2(vy, vx);
          let dr = rb - ra; while (dr > Math.PI) dr -= 2 * Math.PI; while (dr < -Math.PI) dr += 2 * Math.PI;
          s.haz.visible = true;
          s.haz.position.set(xa + (xb - xa) * baja, za + (zb - za) * baja, -(ya + (yb - ya) * baja));
          s.haz.rotation.y = ra + dr * baja;
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
