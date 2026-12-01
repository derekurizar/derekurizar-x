// Pieza «escenaacordonada» (ficha: escenaacordonada.json; reglas: scripts/maqueta_tipos/escenaacordonada.py): una cuadra
// GENÉRICA de colonia con un tramo de calle ACORDONADO, centrada en `lugar` (el centro del cordón) y orientada por `rumbo`
// (u: a lo largo de la calle; v: a su izquierda). Todo en METROS locales × `tamano`.
// El lugar: la calle de asfalto con parches y un túmulo, banquetas con bordillo y tragantes; casas de block de uno y dos
// niveles (lámina con piedras encima o terraza con pretil, tinaco y varillas; puertas de metal, ventanas con balcón de
// hierro, portones, un balcón; una en obra), UNA tienda de barrio con su persiana a medio subir y estanterías, postes de
// concreto con crucetas, cables, acometidas, un transformador y lámparas; dos árboles; carros estacionados; la calle que
// cruza en la esquina. Sin rótulos, letras ni números en nada.
// EL CORDÓN (u = ±9.3): cinta amarilla lisa tendida de un poste a conos con su paral, de banqueta a banqueta. Dentro, la
// calle queda VACÍA salvo los marcadores (tiendas y banderitas sin números) y la mesa plegable del puesto de mando.
// Junto al cordón: patrullas pick-up genéricas (sin colores ni rótulos; baliza que destella y, de noche, tiñe la calle), una
// moto, agentes de pie cuidando la cinta; dentro, técnicos con ropa de campo genérica: uno fotografía (destello), uno se
// agacha a poner marcadores, uno anota en una tabla y uno en la mesa. Detrás de la cinta: vecinos en grupos y en su puerta,
// y periodistas con cámara. Opcional: una ambulancia genérica que se va y un agente de tránsito con conos en la esquina que
// desvía los carros. NUNCA dibuja el hecho, un cuerpo, un bulto, una silueta, sangre ni un arma.
// Las FASES (las escribe el evento `acordonar` o el genérico `fase`: llegar, acordonar, procesar, desviar, retirar). La fase
// manda: una fase que algún evento de la maqueta nombra vale lo que se escribe (0 antes de que llegue); la que nadie nombra
// queda cumplida (retirar: la ambulancia se queda). Lo cumplido queda y sigue vivo. Seek puro: todo sale de t.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const BASE = 0.05;                              // el piso de la pieza sobre el suelo del mundo (la regla lo publica)
  const U0 = -46, U1 = 62, V0 = -17, V1 = 17;     // la huella
  const CA = 4, BQ = 5.8, HB = 0.15;              // media calle · borde de las banquetas (fachadas) · alto de la banqueta
  const XU0 = 41, XU1 = 49, XB0 = 39.2, XB1 = 50.8;   // la calle que cruza (arroyo) y sus banquetas
  const UC = 9.3;                                 // las dos líneas del cordón (u = ±UC)
  const FASES = ["llegar", "acordonar", "procesar", "desviar", "retirar"];
  const MESA = [5.0, -2.8];
  const NSEG = 26;                                // tramos de la cinta entre dos amarres
  const AMB = [-28, 2.6];
  // las patrullas: [u, v, rumbo final (rad), de dónde llegan (+1 = desde −u)]
  const PATS = [[-14.5, -1.0, 0.18, 1], [14.5, 1.0, Math.PI - 0.16, -1], [-18.5, 2.4, 0.3, 1]];
  const MOTO = [-12.6, 3.1, 0.55];
  // los puestos de los agentes junto a la cinta [u, v] (miran hacia afuera del cordón)
  const POSTA = [[-10.3, -3.0], [10.3, 3.0], [-10.4, 0.6], [10.4, -0.8], [-10.9, 3.3], [10.9, -3.2], [-10.0, -4.9], [10.0, 4.9]];
  const PRENSA = [[-12.2, -3.3], [-11.3, 1.1], [12.1, -2.4], [12.6, 4.7]];
  // las cintas: [puntos de amarre (u, v, alto)]; el primero es el poste
  const CINTAS = [
    [[-UC, -4.35, 1.05 + HB], [-UC, -1.5, 1.1], [-UC, 1.7, 1.1], [-UC, 4.9, 1.1 + HB]],
    [[UC, 4.35, 1.05 + HB], [UC, 1.5, 1.1], [UC, -1.7, 1.1], [UC, -4.9, 1.1 + HB]]];
  const enBanq = (u, v) => (u >= XU0 && u <= XU1) || Math.abs(v) <= CA ? 0 : HB;   // ¿sobre una banqueta? → su alto
  MAQ.ESCENAACORDONADA = { FASES, UC, MESA, AMB, piezas: {} };

  MAQ.PIEZAS.escenaacordonada = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      const ico1 = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      const c = new THREE.Color();
      // ---- los tonos (todos del estilo)
      const cAsf = tonos.asfalto.clone().lerp(tonos.pavimento, 0.22).multiplyScalar(oscuro ? 1.05 : 1);
      const cBanq = tonos.pavimento.clone().lerp(tonos.arena, 0.25).multiplyScalar(oscuro ? 1.15 : 1.0);
      const cJunta = cBanq.clone().multiplyScalar(0.8);
      const cBord = cBanq.clone().lerp(tonos.muro, 0.3).multiplyScalar(oscuro ? 1.3 : 1.08);
      const cCorte = tonos.pavimento.clone().multiplyScalar(oscuro ? 1.25 : 0.82);
      const cPatio = lin(COL.tierra_media).lerp(tonos.arena, 0.4).multiplyScalar(oscuro ? 0.9 : 0.85);
      const cMuroBase = tonos.muro.clone();
      const MUROS = [cMuroBase.clone().lerp(lin(COL.costa), 0.3), cMuroBase.clone().lerp(tonos.arena, 0.5), cMuroBase.clone().lerp(tonos.secundario, 0.22),
        cMuroBase.clone().lerp(lin(COL.tierra_alta), 0.35), cMuroBase.clone().lerp(tonos.techo, 0.22), cMuroBase.clone().multiplyScalar(0.9),
        cMuroBase.clone().lerp(tonos.verde, 0.18)];
      const cBlock = tonos.pavimento.clone().lerp(tonos.asfalto, 0.3).multiplyScalar(oscuro ? 1.2 : 1);
      const cZoc = tonos.muro.clone().lerp(tonos.asfalto, 0.45).multiplyScalar(0.82);
      const PUERTAS = [tonos.asfalto.clone().lerp(tonos.linea, 0.3), tonos.secundario.clone().lerp(tonos.asfalto, 0.45), tonos.techo.clone().lerp(tonos.asfalto, 0.45),
        lin(COL.tierra_media).lerp(tonos.asfalto, 0.4)];
      const cVidrio = tonos.agua.clone().lerp(tonos.asfalto, 0.55).multiplyScalar(oscuro ? 1.2 : 0.85);
      const cHueco = tonos.suelo.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.3);
      const cReja = tonos.linea.clone().lerp(tonos.asfalto, 0.3).multiplyScalar(oscuro ? 1.8 : 1);
      const cLamina = tonos.pavimento.clone().lerp(tonos.asfalto, 0.25).multiplyScalar(oscuro ? 1.15 : 1.02);
      const cOxido = lin(COL.tierra_media).lerp(tonos.techo, 0.4).multiplyScalar(oscuro ? 0.9 : 0.85);
      const cTinaco = tonos.linea.clone().lerp(tonos.asfalto, 0.25).multiplyScalar(oscuro ? 1.9 : 1);
      const cConc = tonos.pavimento.clone().lerp(tonos.muro, 0.5).multiplyScalar(oscuro ? 1.2 : 0.95);
      const cCable = tonos.linea.clone().lerp(tonos.asfalto, 0.3).multiplyScalar(oscuro ? 1.6 : 0.7);
      const cMetal = tonos.asfalto.clone().lerp(tonos.pavimento, 0.5);
      const cOscuro = tonos.linea.clone().lerp(tonos.asfalto, 0.4);
      const cLuz = lin(COL.luces);
      const cRojo = tonos.mal.clone();
      const cCinta = tonos.medio.clone().lerp(cLuz, 0.25).multiplyScalar(oscuro ? 1.15 : 1.05);
      const cCono = tonos.mal.clone().lerp(tonos.medio, 0.5);
      const cBlanco = lin(COL.costa).lerp(tonos.arena, 0.06).multiplyScalar(oscuro ? 0.95 : 1.04);
      const cAcento = lin(COL.acento).multiplyScalar(oscuro ? 1 : 0.95);
      const cPat = tonos.muro.clone().lerp(lin(COL.costa), 0.55).multiplyScalar(oscuro ? 1.0 : 1.02);
      const cPatO = cPat.clone().lerp(tonos.asfalto, 0.55);
      const cLlanta = tonos.asfalto.clone().multiplyScalar(oscuro ? 0.5 : 0.25);
      const cRin = tonos.muro.clone().lerp(tonos.asfalto, 0.4);
      const cMadera = lin(COL.tierra_alta).lerp(lin(COL.tierra_media), 0.55).multiplyScalar(oscuro ? 0.75 : 0.95);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.12).multiplyScalar(oscuro ? 1.5 : dia ? 0.85 : 0.95);
      const cTierra = lin(COL.tierra_media).lerp(tonos.arena, 0.3).multiplyScalar(0.7);
      const cUnif = tonos.linea.clone().lerp(tonos.secundario, 0.25).multiplyScalar(oscuro ? 1.6 : 1);
      const cTec = tonos.arena.clone().lerp(tonos.muro, 0.35).multiplyScalar(oscuro ? 1.1 : 0.88);
      const cPapel = lin(COL.costa).lerp(tonos.arena, 0.35);
      const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const D2 = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.suelo(x, y) + (h + BASE) * M, -y]; };
        const TL = (a, b, h) => [a, h, -b];                       // ejes de un vehículo (metros; la malla se escala con M)
        const VD = (s) => [-uy * s, 0, -ux * s];
        // ---- caras con la luz horneada
        const cara = (acc, P, col, ref) => {
          const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
          if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
          for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
          acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        };
        const caja = (acc, T, a0, a1, b0, b1, c0, c1, col, op = {}) => {
          const C = T((a0 + a1) / 2, (b0 + b1) / 2, (c0 + c1) / 2);
          const caras = [[[a0, b0, c1], [a1, b0, c1], [a1, b1, c1], [a0, b1, c1]], [[a0, b0, c0], [a1, b0, c0], [a1, b0, c1], [a0, b0, c1]],
            [[a0, b1, c0], [a1, b1, c0], [a1, b1, c1], [a0, b1, c1]], [[a0, b0, c0], [a0, b1, c0], [a0, b1, c1], [a0, b0, c1]],
            [[a1, b0, c0], [a1, b1, c0], [a1, b1, c1], [a1, b0, c1]], [[a0, b0, c0], [a1, b0, c0], [a1, b1, c0], [a0, b1, c0]]];
          caras.forEach((q, k) => {
            if ((k === 0 && op.sinTope) || (k === 5 && !op.fondo)) return;
            const V = q.map((a) => T(a[0], a[1], a[2])), m = [0, 1, 2].map((j) => (V[0][j] + V[1][j] + V[2][j] + V[3][j]) / 4 - C[j]);
            cara(acc, V, k === 0 && op.tope ? op.tope : col, m);
          });
        };
        const cj = (acc, u0, u1, v0, v1, h0, h1, col, op) => caja(acc, E, Math.min(u0, u1), Math.max(u0, u1), Math.min(v0, v1), Math.max(v0, v1), h0, h1, col, op);
        const bl = (acc, a0, a1, b0, b1, h0, h1, col, op) => caja(acc, TL, a0, a1, b0, b1, h0, h1, col, op);
        const losa = (acc, u0, u1, v0, v1, h, cu, cv, col) => {
          const nu = Math.max(1, Math.round((u1 - u0) / cu)), nv = Math.max(1, Math.round((v1 - v0) / cv)), l = sombra(0, 1, 0);
          for (let i = 0, k = 0; i < nu; i++) for (let j = 0; j < nv; j++, k++) {
            const a = u0 + (u1 - u0) * i / nu, b = u0 + (u1 - u0) * (i + 1) / nu, e = v0 + (v1 - v0) * j / nv, f = v0 + (v1 - v0) * (j + 1) / nv;
            const cc = col((a + b) / 2, (e + f) / 2, k), q = acc.pos.length / 3;
            for (const [uu, vv] of [[a, e], [b, e], [b, f], [a, f]]) { const P = E(uu, vv, h); acc.pos.push(P[0], P[1], P[2]); acc.col.push(cc.r * l, cc.g * l, cc.b * l); }
            acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
        };
        const gema = (acc, P, rx, ry, rz, rot, col, plana = 0, esc = M) => {
          const cr = Math.cos(rot), sr = Math.sin(rot), v = [];
          for (let i = 0; i < ico1.length; i += 3) {
            const x = ico1[i] * rx * esc, y = ico1[i + 1] * ry * esc, z = ico1[i + 2] * rz * esc;
            v.push(P[0] + x * cr - z * sr, P[1] + y, P[2] + x * sr + z * cr);
          }
          for (let i = 0; i < v.length; i += 9) {
            const e1 = [v[i + 3] - v[i], v[i + 4] - v[i + 1], v[i + 5] - v[i + 2]], e2 = [v[i + 6] - v[i], v[i + 7] - v[i + 1], v[i + 8] - v[i + 2]];
            let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
            const n = Math.hypot(nx, ny, nz) || 1, sb = sombra(nx / n, Math.abs(ny / n), nz / n);
            c.copy(col).multiplyScalar(plana + (1 - plana) * sb);
            const q = acc.pos.length / 3;
            for (let j = 0; j < 9; j += 3) { acc.pos.push(v[i + j], v[i + j + 1], v[i + j + 2]); acc.col.push(c.r, c.g, c.b); }
            acc.idx.push(q, q + 1, q + 2);
          }
        };
        // un tubo de A a B (coordenadas de three) de radio rr (mismas unidades)
        const tubo = (acc, A, B, rr, seg, col, tapa) => {
          const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
          let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
          const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
          const o = (q) => [0, 1, 2].map((j) => (Math.cos(q) * p1[j] + Math.sin(q) * p2[j]) * rr), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
          for (let i = 0; i < seg; i++) {
            const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg, va = o(t0), vb = o(t1);
            cara(acc, [S(A, va), S(A, vb), S(B, vb), S(B, va)], col, o((t0 + t1) / 2));
            if (tapa) { cara(acc, [S(B, va), S(B, vb), B, B], tapa, a); cara(acc, [S(A, va), S(A, vb), A, A], tapa, a.map((x) => -x)); }
          }
        };
        const tw = (acc, u0, v0, h0, u1, v1, h1, rr, seg, col, tapa) => tubo(acc, E(u0, v0, h0), E(u1, v1, h1), rr * M, seg, col, tapa);
        const cil = (acc, u, v, h0, h1, rr, seg, col, tapa) => tw(acc, u, v, h0, u, v, h1, rr, seg, col, tapa);
        // un cable colgado de A a B (u, v, h) con su comba
        const cable = (acc, A, B, comba, rr, col) => {
          const n = 10; let P = E(A[0], A[1], A[2]);
          for (let i = 1; i <= n; i++) {
            const s = i / n, Q = E(A[0] + (B[0] - A[0]) * s, A[1] + (B[1] - A[1]) * s, A[2] + (B[2] - A[2]) * s - comba * 4 * s * (1 - s));
            tubo(acc, P, Q, rr * M, 4, col, null); P = Q;
          }
        };
        const mats = [], vivos = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        const suelo = malla.nueva(), rayas = malla.nueva(), muros = malla.nueva(), solido = malla.nueva(), techo = malla.nueva();
        const huecos = malla.nueva(), focos = malla.nueva(), veg = malla.nueva(), hierro = malla.nueva(), cables = malla.nueva();
        const brillos = [], charcos = [];

        // ================= el piso: la calle, la que cruza, las banquetas, los patios de atrás
        losa(suelo, U0, U1, -CA, CA, 0, 2, 2, (u, v, k) => c.copy(cAsf).multiplyScalar(0.93 + 0.07 * hz(Math.floor(u / 4) * 131 + Math.floor(v / 4), 11) + 0.03 * hz(k, 12)).clone());
        for (const [v0, v1] of [[V0, -CA], [CA, V1]]) losa(suelo, XU0, XU1, v0, v1, 0, 2, 2, (u, v, k) => c.copy(cAsf).multiplyScalar(0.94 + 0.06 * hz(k + 900, 13)).clone());
        cj(solido, U0, U1, V0, V1, -BASE, 0, cCorte, { sinTope: true });
        // parches de asfalto y tragantes (fuera del cordón), un túmulo con franjas
        for (const [pu, pv, pl, pw] of [[-31, -1.5, 3.2, 1.8], [-21, 2.1, 1.6, 1.2], [24, -2.2, 2.6, 1.5], [33, 1.2, 1.4, 1.1], [56, -0.8, 2.0, 1.4]])
          losa(rayas, pu - pl / 2, pu + pl / 2, pv - pw / 2, pv + pw / 2, 0.006, pl, pw, () => cAsf.clone().multiplyScalar(oscuro ? 0.8 : 0.86));
        for (const [tu, s] of [[-37, 1], [-17, -1], [21, 1], [35, -1]]) cj(huecos, tu - 0.45, tu + 0.45, s * (CA - 0.35), s * (CA - 0.02), 0, 0.012, cHueco);
        for (const tu of [-36]) {
          cj(solido, tu - 0.55, tu + 0.55, -CA, CA, 0, 0.09, cAsf.clone().multiplyScalar(1.06));
          for (let v = -CA + 0.3; v < CA; v += 1.2) cj(solido, tu - 0.56, tu + 0.56, v, v + 0.55, 0.06, 0.092, cCinta.clone().multiplyScalar(0.85));
        }
        // las banquetas: a lo largo de la calle y en las cuatro esquinas, con su bordillo y sus juntas
        const banqueta = (u0, u1, v0, v1) => {
          cj(solido, u0, u1, v0, v1, 0, HB, cCorte, { tope: cBanq });
          for (let u = u0 + 1.5; u < u1 - 0.2; u += 1.5) losa(rayas, u - 0.02, u + 0.02, v0, v1, HB + 0.004, 0.04, 6, () => cJunta);
        };
        for (const s of [-1, 1]) {
          for (const [a, b] of [[U0, XB0], [XB1, U1]]) {
            banqueta(a, b, s * CA, s * BQ);
            cj(solido, a, b, s * (CA - 0.02), s * (CA + 0.14), 0, HB + 0.02, cBord);
          }
          for (const [a, b] of [[XB0, XU0], [XU1, XB1]]) {
            banqueta(a, b, s * BQ, s * V1);
            cj(solido, a === XB0 ? XU0 - 0.14 : XU1 - 0.02, a === XB0 ? XU0 + 0.02 : XU1 + 0.14, s * CA, s * V1, 0, HB + 0.02, cBord);
          }
        }
        // los patios de atrás de los lotes (tierra apisonada)
        for (const s of [-1, 1]) for (const [a, b] of [[U0, XB0], [XB1, U1]]) cj(solido, a, b, s * BQ, s * V1, 0, HB, cCorte, { tope: cPatio });

        // ================= las casas (lotes de 6–9.5 m a los dos lados), una tienda y una casa en obra
        const lotes = [];
        for (const s of [-1, 1]) for (const [a, b] of [[U0, XB0], [XB1, U1]]) {
          let u = a;
          while (u < b - 3) {
            let w = 6 + 3.5 * hz(lotes.length, 1);
            if (b - (u + w) < 4.5) w = b - u;
            lotes.push({ u0: u, u1: u + w, s, k: lotes.length }); u += w;
          }
        }
        const puertas = [];
        const ventanaReja = (u0, u1, s, h0, h1, k, piso) => {
          const luzOn = noche && hz(k, 20) < (piso ? 0.55 : 0.68), vF = s * BQ;
          const col = luzOn ? cLuz.clone().multiplyScalar(0.4 + 0.2 * hz(k, 21)) : cVidrio.clone().multiplyScalar(0.9 + 0.2 * hz(k, 22));
          cj(luzOn ? focos : huecos, u0, u1, vF, vF - s * 0.02, h0, h1, col);
          cj(solido, u0 - 0.1, u1 + 0.1, vF, vF - s * 0.16, h0 - 0.1, h0, cBlock.clone().lerp(cBlanco, 0.3));                // el alféizar
          cj(solido, u0 - 0.06, u1 + 0.06, vF, vF - s * 0.06, h1, h1 + 0.1, cBlock.clone().lerp(cBlanco, 0.2));              // el dintel
          // el balcón de hierro: barrotes y dos travesaños, un poco afuera
          const n = Math.max(3, Math.round((u1 - u0) / 0.16));
          for (let i = 0; i <= n; i++) { const uu = u0 + (u1 - u0) * i / n; cj(hierro, uu - 0.015, uu + 0.015, vF - s * 0.07, vF - s * 0.1, h0, h1, cReja); }
          for (const hh of [h0 + 0.02, (h0 + h1) / 2, h1 - 0.03]) cj(hierro, u0, u1, vF - s * 0.06, vF - s * 0.11, hh - 0.02, hh + 0.02, cReja);
          if (luzOn && hz(k, 23) < 0.4) brillos.push(E((u0 + u1) / 2, vF - s * 0.5, (h0 + h1) / 2));
        };
        const tienda = (L, cM, H) => {
          const { u0, u1, s } = L, a0 = u0 + 0.06, a1 = u1 - 0.06, D = 9, uc = (a0 + a1) / 2, ab = 1.7, hA = HB + 2.45, F = s * BQ, R = 1.3;
          const vv = (d) => s * (BQ + d);
          cj(muros, a0, a1, vv(R), vv(D), HB, HB + H, cM);
          cj(muros, a0, uc - ab, vv(0), vv(R), HB, HB + H, cM); cj(muros, uc + ab, a1, vv(0), vv(R), HB, HB + H, cM);
          cj(muros, uc - ab, uc + ab, vv(0), vv(R), hA, HB + H, cM);
          // el interior: el fondo, estanterías con cajas de colores sin marca y el mostrador
          const luz = noche;
          cj(luz ? focos : huecos, uc - ab, uc + ab, vv(R - 0.02), vv(R), HB, hA, luz ? cLuz.clone().multiplyScalar(0.5) : cHueco.clone().multiplyScalar(1.6));
          cj(solido, uc - ab, uc + ab, vv(0.02), vv(R), HB, HB + 0.02, cBanq.clone().multiplyScalar(0.8));
          for (let f = 0; f < 4; f++) {
            const hh = HB + 0.45 + f * 0.48;
            cj(solido, uc - ab + 0.1, uc + ab - 0.1, vv(R - 0.35), vv(R - 0.02), hh, hh + 0.03, cMadera);
            for (let b = 0; b < 9; b++) {
              const w = 0.22 + 0.12 * hz(f * 20 + b, 2), uu = uc - ab + 0.2 + b * 0.36;
              if (uu + w > uc + ab - 0.15) break;
              const cc = [tonos.mal, tonos.medio, tonos.bien, tonos.secundario, cBlanco, tonos.techo][Math.floor(hz(f * 20 + b, 3) * 6)].clone().multiplyScalar(0.85);
              cj(solido, uu, uu + w, vv(R - 0.3), vv(R - 0.06), hh + 0.03, hh + 0.2 + 0.18 * hz(f * 20 + b, 4), cc);
            }
          }
          cj(solido, uc - ab + 0.15, uc + ab - 0.15, vv(0.12), vv(0.65), HB, HB + 1.0, cMadera.clone().multiplyScalar(0.85), { tope: cMadera });
          cj(solido, uc - 0.5, uc + 0.4, vv(0.25), vv(0.55), HB + 1.0, HB + 1.3, cVidrio.clone().lerp(cBlanco, 0.4));   // la vitrina del mostrador
          // la persiana a medio subir: el tambor enrollado y la cortina con costillas
          cj(solido, uc - ab - 0.08, uc + ab + 0.08, F, F - s * 0.32, hA, hA + 0.36, cMetal.clone().multiplyScalar(0.9));
          const hp = hA - 0.55;
          cj(hierro, uc - ab, uc + ab, F - s * 0.04, F - s * 0.08, hp, hA, cMetal.clone().multiplyScalar(1.05));
          for (let hh = hp + 0.08; hh < hA; hh += 0.1) cj(hierro, uc - ab, uc + ab, F - s * 0.08, F - s * 0.1, hh, hh + 0.025, cMetal.clone().multiplyScalar(0.85));
          for (const e of [-1, 1]) cj(solido, uc + e * ab - 0.05, uc + e * ab + 0.05, F, F - s * 0.1, HB, hA, cMetal);
          // la franja pintada encima (sin letras) y un foco
          cj(solido, a0 + 0.2, a1 - 0.2, F, F - s * 0.03, hA + 0.5, hA + 1.05, cAcento.clone().lerp(cM, 0.55));
          if (luz) { brillos.push(E(uc, vv(0.6), HB + 1.8)); brillos.push(E(uc, F - s * 1.0, hA + 0.2)); charcos.push([uc, s * (BQ - 1.6), 4.2, 0.18]); }
          puertas.push({ u: uc + ab * 0.6, s, tienda: true });
          return D;
        };
        const casa = (L) => {
          const { u0, u1, s, k } = L, a0 = u0 + 0.06, a1 = u1 - 0.06, w = a1 - a0;
          const vv = (d) => s * (BQ + d), F = s * BQ, cM = MUROS[Math.floor(hz(k, 5) * MUROS.length)].clone().multiplyScalar(0.94 + 0.1 * hz(k, 6));
          const esTienda = s < 0 && u0 <= -21 && u1 > -21;
          let tipo = esTienda ? 9 : (hz(k, 7) < 0.25 ? 0 : hz(k, 7) < 0.47 ? 1 : hz(k, 7) < 0.8 ? 2 : hz(k, 7) < 0.92 ? 3 : 4);
          if (u1 - u0 < 6.3 && tipo === 3) tipo = 2;
          const H1 = 2.9 + 0.35 * hz(k, 8), dos = tipo === 2 || tipo === 3, H = dos ? H1 + 2.75 : H1, D = esTienda ? 9 : 9 + 2 * hz(k, 9);
          if (esTienda) tienda(L, cM, H1);
          else {
            cj(muros, a0, a1, vv(0), vv(D), HB, HB + H, cM);
            cj(solido, a0, a1, F, F - s * 0.04, HB, HB + 0.45, cZoc);
            // la puerta de metal (con su marco y dos costillas) y, si cabe, el portón del garaje
            const conPorton = w > 7.4 && hz(k, 10) < 0.6;
            const ud = conPorton ? a0 + 0.8 : a0 + 0.8 + (w - 2.6) * hz(k, 11), cP = PUERTAS[Math.floor(hz(k, 12) * PUERTAS.length)];
            cj(solido, ud - 0.08, ud + 1.08, F, F - s * 0.05, HB, HB + 2.28, cBlock.clone().lerp(cBlanco, 0.25));
            cj(solido, ud, ud + 1.0, F - s * 0.05, F - s * 0.07, HB, HB + 2.2, cP);
            for (const hh of [0.75, 1.5]) cj(solido, ud + 0.06, ud + 0.94, F - s * 0.07, F - s * 0.085, HB + hh, HB + hh + 0.04, cP.clone().multiplyScalar(0.8));
            cj(hierro, ud + 0.8, ud + 0.88, F - s * 0.07, F - s * 0.12, HB + 1.0, HB + 1.08, cMetal);
            puertas.push({ u: ud + 0.5, s });
            let libre0 = ud + 1.3, libre1 = a1 - 0.3;
            if (conPorton) {
              const pu0 = a1 - 3.1, pu1 = a1 - 0.4;
              cj(solido, pu0, pu1, F - s * 0.02, F - s * 0.06, HB, HB + 2.4, cP.clone().lerp(cMetal, 0.4));
              for (let hh = 0.25; hh < 2.4; hh += 0.3) cj(solido, pu0 + 0.05, pu1 - 0.05, F - s * 0.06, F - s * 0.08, HB + hh, HB + hh + 0.05, cP.clone().lerp(cMetal, 0.4).multiplyScalar(0.82));
              libre1 = pu0 - 0.3;
            }
            if (libre1 - libre0 > 1.3) { const wv = Math.min(1.6, libre1 - libre0 - 0.2), uv = libre0 + (libre1 - libre0 - wv) / 2; ventanaReja(uv, uv + wv, s, HB + 1.0, HB + 2.15, k * 10 + 1, false); }
            if (dos) {
              cj(solido, a0, a1, F, F - s * 0.12, HB + H1 - 0.22, HB + H1 + 0.05, cM.clone().multiplyScalar(1.07));     // la solera
              const nv = w > 7.2 ? 2 : 1;
              for (let j = 0; j < nv; j++) {
                const wv = 1.4, uv = a0 + (w / nv) * (j + 0.5) - wv / 2;
                ventanaReja(uv, uv + wv, s, HB + H1 + 0.9, HB + H1 + 2.05, k * 10 + 2 + j, true);
              }
              if (tipo === 3) {   // el balcón volado con su baranda
                const b0 = a0 + w * 0.2, b1 = a0 + w * 0.2 + Math.min(3.2, w * 0.55);
                cj(solido, b0, b1, F, F - s * 0.9, HB + H1 - 0.1, HB + H1 + 0.06, cM.clone().multiplyScalar(1.04));
                for (let uu = b0 + 0.05; uu <= b1 - 0.04; uu += 0.18) cj(hierro, uu - 0.015, uu + 0.015, F - s * 0.84, F - s * 0.87, HB + H1 + 0.06, HB + H1 + 1.0, cReja);
                cj(hierro, b0, b1, F - s * 0.82, F - s * 0.9, HB + H1 + 0.98, HB + H1 + 1.04, cReja);
                for (const e of [b0, b1]) cj(hierro, e - 0.02, e + 0.02, F, F - s * 0.9, HB + H1 + 0.98, HB + H1 + 1.04, cReja);
              }
            }
          }
          const HT = esTienda ? H1 : H;
          if (tipo === 0) {
            // la lámina: el remate del frente, el techo inclinado hacia atrás con sus costillas y unas piedras encima
            cj(muros, a0, a1, F, vv(0.15), HB + HT, HB + HT + 0.35, cM);
            const cl = hz(k, 13) < 0.4 ? cOxido : cLamina, h0 = HB + HT + 0.38, h1 = HB + HT - 0.3;
            const P = (uu, d) => E(uu, vv(d), h0 + (h1 - h0) * (d + 0.35) / (D + 0.65));
            cara(techo, [P(a0 - 0.1, -0.35), P(a1 + 0.1, -0.35), P(a1 + 0.1, D + 0.3), P(a0 - 0.1, D + 0.3)], cl);
            for (let uu = a0; uu < a1; uu += 0.32) {
              const Q = (d, dh) => { const e = E(uu, vv(d), h0 + (h1 - h0) * (d + 0.35) / (D + 0.65) + dh); return e; };
              cara(techo, [Q(-0.35, 0.025), E(uu + 0.06, vv(-0.35), h0 + 0.025), E(uu + 0.06, vv(D + 0.3), h1 + 0.025), Q(D + 0.3, 0.025)], cl.clone().multiplyScalar(1.12));
            }
            for (let i = 0; i < 3; i++) { const d = 1 + (D - 2) * hz(k * 3 + i, 14), uu = a0 + 0.5 + (w - 1) * hz(k * 3 + i, 15); gema(techo, E(uu, vv(d), h0 + (h1 - h0) * (d + 0.35) / (D + 0.65) + 0.1), 0.22, 0.14, 0.2, hz(i, 16) * 3, cBlock.clone().multiplyScalar(0.9)); }
          } else {
            // la terraza: el pretil, el tinaco negro y, a veces, varillas que esperan el otro piso
            cj(muros, a0, a1, F, vv(0.15), HB + HT, HB + HT + 0.55, cM.clone().multiplyScalar(1.03), { tope: cBlock.clone().lerp(cBlanco, 0.25) });
            for (const e of [a0, a1 - 0.15]) cj(muros, e, e + 0.15, vv(0.15), vv(D), HB + HT, HB + HT + 0.45, cM.clone().multiplyScalar(0.95));
            const tu = a0 + 1.2 + (w - 2.4) * hz(k, 17), td = D - 1.6;
            cil(solido, tu, vv(td), HB + HT, HB + HT + 0.25, 0.62, 16, cBlock, cBlock);
            cil(solido, tu, vv(td), HB + HT + 0.25, HB + HT + 1.35, 0.55, 16, cTinaco, cTinaco.clone().multiplyScalar(0.85));
            if (tipo === 4 || hz(k, 18) < 0.3) for (const e of [a0 + 0.12, (a0 + a1) / 2, a1 - 0.12]) for (const d of [0.12, D * 0.55]) {
              if (tipo === 4) cj(solido, e - 0.11, e + 0.11, vv(d - 0.11), vv(d + 0.11), HB + HT, HB + HT + 1.3, cBlock);
              for (const o of [-0.05, 0.05]) tw(hierro, e + o, vv(d), HB + HT + (tipo === 4 ? 1.3 : 0.2), e + o, vv(d), HB + HT + (tipo === 4 ? 1.85 : 0.75), 0.012, 4, cOxido, null);
            }
            if (tipo === 4) {   // la casa en obra: medio muro de block del segundo nivel
              cj(solido, a0 + 0.23, (a0 + a1) / 2 - 0.11, vv(0), vv(0.15), HB + HT, HB + HT + 1.0, cBlock);
              for (let hh = 0.2; hh < 1; hh += 0.2) cj(rayas, a0 + 0.23, (a0 + a1) / 2 - 0.11, F - s * 0.003, F, HB + HT + hh, HB + HT + hh + 0.012, cBlock.clone().multiplyScalar(0.8));
            }
          }
          return { a0, a1, H: HT, D };
        };
        const casas = lotes.map((L) => Object.assign(L, casa(L)));

        // ================= los postes de concreto, sus crucetas, los cables, las acometidas y las lámparas
        const POSTES = [[-40, -1], [-24, -1], [-UC, -1], [8, -1], [26, -1], [53, -1], [-33, 1], [-16, 1], [UC, 1], [25, 1], [37, 1], [57, 1]];
        const lamparas = [];
        const vP = (s) => s * (CA + 0.35);
        for (const [pu, s] of POSTES) {
          const v = vP(s);
          cil(solido, pu, v, HB, HB + 3, 0.15, 12, cConc, null);
          cil(solido, pu, v, HB + 3, HB + 6, 0.13, 12, cConc, null);
          cil(solido, pu, v, HB + 6, HB + 9, 0.11, 12, cConc, cConc);
          cj(solido, pu - 0.06, pu + 0.06, v - 0.8, v + 0.8, HB + 8.3, HB + 8.45, cConc.clone().multiplyScalar(0.92));
          for (const o of [-0.65, 0, 0.65]) cil(solido, pu, v + o, HB + 8.45, HB + 8.62, 0.04, 8, cBlanco.clone().multiplyScalar(0.85), null);
          cj(solido, pu - 0.08, pu + 0.08, v - 0.08, v + 0.08, HB + 6.05, HB + 6.25, cOscuro);   // la caja del cable de abajo
          if ((Math.round(pu) + (s > 0 ? 1 : 0)) % 2 === 0 || Math.abs(pu) === UC) {
            tw(solido, pu, v, HB + 7.0, pu, v - s * 1.6, HB + 7.4, 0.04, 6, cMetal, null);
            cj(noche ? focos : solido, pu - 0.18, pu + 0.18, v - s * 1.4, v - s * 1.9, HB + 7.28, HB + 7.4, noche ? cLuz : cMetal.clone().multiplyScalar(1.2));
            lamparas.push([pu, v - s * 1.65]);
            if (noche) { brillos.push(E(pu, v - s * 1.65, HB + 7.15)); charcos.push([pu, v - s * 2.2, 7.5, 0.34]); }
          }
        }
        // el transformador del poste (lado +v)
        cil(solido, 25.35, vP(1), HB + 6.6, HB + 7.6, 0.33, 14, cMetal.clone().multiplyScalar(1.1), cMetal);
        for (const s of [-1, 1]) {
          const ps = POSTES.filter((q) => q[1] === s).sort((a, b) => a[0] - b[0]);
          for (let i = 0; i + 1 < ps.length; i++) {
            const A = ps[i][0], B = ps[i + 1][0], L = B - A;
            for (const o of [-0.65, 0, 0.65]) cable(cables, [A, vP(s) + o, HB + 8.62], [B, vP(s) + o, HB + 8.62], 0.012 * L + 0.1, 0.022, cCable);
            cable(cables, [A, vP(s), HB + 6.15], [B, vP(s), HB + 6.15], 0.015 * L + 0.15, 0.035, cCable);
          }
        }
        // acometidas: del poste a la fachada de la casa más cercana
        for (const [pu, s] of POSTES) {
          const cs = casas.filter((q) => q.s === s && q.a1 > pu - 9 && q.a0 < pu + 9 && Math.abs((q.a0 + q.a1) / 2 - pu) > 1.5).slice(0, 2);
          for (const q of cs) cable(cables, [pu, vP(s), HB + 6.1], [(q.a0 + q.a1) / 2, s * (BQ - 0.05), HB + Math.min(q.H, 3.2) - 0.25], 0.25, 0.015, cCable);
        }

        // ================= los árboles de la banqueta (las copas se mecen)
        const arboles = [];
        for (const [au, s, k] of [[-30, -1, 0], [20.5, 1, 1]]) {
          const av = s * (CA + 0.9);
          cj(solido, au - 0.55, au + 0.55, av - 0.55, av + 0.55, HB, HB + 0.04, cTierra);
          const ht = 2.4 + 0.6 * hz(k, 27);
          cil(veg, au, av, HB, HB + ht, 0.16, 12, cTronco, null);
          const copa = malla.nueva(), Pv = E(au, av, HB + ht);
          for (let b = 0; b < 3; b++) {
            const a = TAU * (b / 3 + hz(b + k * 5, 28) * 0.2);
            tubo(copa, Pv, E(au + 1.0 * Math.cos(a), av + 1.0 * Math.sin(a), HB + ht + 1.2), 0.07 * M, 4, cTronco, null);
          }
          for (let i = 0; i < 16; i++) {
            const a = TAU * hz(i + k * 40, 29), rr = 1.9 * Math.sqrt(hz(i + k * 40, 30)), hh = HB + ht + 1.3 + 1.4 * hz(i + k * 40, 31), sz = 0.9 + 0.7 * hz(i + k * 40, 32);
            gema(copa, E(au + rr * Math.cos(a), av + rr * Math.sin(a), hh), sz, sz * 0.72, sz, hz(i, 33) * 3, cCopa.clone().multiplyScalar(0.82 + 0.3 * hz(i + k * 40, 34)), 0.25);
          }
          const g = malla.geometria(copa); g.translate(-Pv[0], -Pv[1], -Pv[2]);
          const mat = malla.material(); mats.push(mat);
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 3; m.position.set(Pv[0], Pv[1], Pv[2]); scene.add(m);
          arboles.push({ m, f: hz(k, 35) * TAU, ax: [ux, -uy] });
        }

        // ================= las mallas fijas
        poner(suelo, { desfase: 2, textura: 0.6 }, 2);
        poner(rayas, { desfase: 3 }, 2);
        poner(muros, { lejos: 0.3 }, 3);
        poner(techo, {}, 3);
        poner(solido, { desfase: 1 }, 3);
        poner(hierro, { desfase: 2 }, 3);
        poner(cables, {}, 3);
        poner(veg, {}, 3);
        poner(huecos, { desfase: 2 }, 3);
        const matFoc = poner(focos, { desfase: 3 }, 4); if (matFoc) matFoc.uniforms.uBrillo.value = noche ? 1.7 : 1;

        // ================= lo que se mueve: geometrías locales (metros), mallas que se colocan en cada cuadro
        const matMov = malla.material(); mats.push(matMov);
        const geos = {};
        const geo = (clave, hacer) => { if (!geos[clave]) { const acc = malla.nueva(); hacer(acc); geos[clave] = malla.geometria(acc); } return geos[clave]; };
        const mm = (g, mat = matMov, orden = 4) => { const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = orden; return m; };
        const llanta = (acc) => {   // radio 0.4, eje a lo largo de b
          tubo(acc, [0, 0, -0.14], [0, 0, 0.14], 0.4, 16, cLlanta, cLlanta);
          tubo(acc, [0, 0, -0.15], [0, 0, 0.15], 0.22, 12, cRin, cRin);
        };
        // la sombra de contacto de un vehículo propio (un rectángulo suave bajo él)
        const KS = ctx.CFG.sombra_contacto || (dia ? 0.4 : 0.22);
        const matSom = new THREE.ShaderMaterial({ uniforms: { uK: { value: KS * 0.8 } }, transparent: true, depthWrite: false,
          vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader: "uniform float uK; varying vec2 vUv; void main(){ vec2 q = abs(vUv - 0.5) * 2.0; float a = uK * (1.0 - smoothstep(0.6, 1.0, max(q.x, q.y))); gl_FragColor = vec4(0.0, 0.0, 0.0, a); }" });
        const sombraDe = (l, w) => { const g = new THREE.PlaneGeometry(l, w); g.rotateX(-Math.PI / 2); g.translate(0, 0.03, 0); const m = new THREE.Mesh(g, matSom); m.renderOrder = 3; m.frustumCulled = false; return m; };
        // la pick-up genérica (5.6 × 2.0 m; sin rótulos ni colores; barra de luces en el techo y defensa de tubo)
        const pickup = (acc) => {
          const cB = cPat, cO = cPatO, cN = cLlanta.clone().lerp(cMetal, 0.35), cF = noche ? cLuz.clone() : cBlanco.clone().lerp(cVidrio, 0.25);
          bl(acc, -2.8, 2.8, -0.98, 0.98, 0.5, 1.05, cB);
          bl(acc, 1.55, 2.8, -0.95, 0.95, 1.05, 1.16, cB);
          bl(acc, -0.35, 1.5, -0.93, 0.93, 1.05, 1.86, cB, { tope: cB.clone().multiplyScalar(1.04) });
          cara(acc, [TL(1.5, -0.88, 1.12), TL(1.5, 0.88, 1.12), TL(1.22, 0.84, 1.82), TL(1.22, -0.84, 1.82)], cVidrio, [1, 0.4, 0]);
          for (const z of [-1, 1]) {
            const zz = z * 0.94, R = [0, 0, -z];
            cara(acc, [TL(-0.2, zz, 1.16), TL(0.62, zz, 1.16), TL(0.62, zz, 1.74), TL(-0.2, zz, 1.74)], cVidrio, R);
            cara(acc, [TL(0.72, zz, 1.16), TL(1.36, zz, 1.16), TL(1.18, zz, 1.74), TL(0.72, zz, 1.74)], cVidrio, R);
            bl(acc, 0.64, 0.68, z > 0 ? 0.97 : -0.99, z > 0 ? 0.99 : -0.97, 0.55, 1.8, cO);
            bl(acc, 1.25, 1.42, z > 0 ? 0.93 : -1.12, z > 0 ? 1.12 : -0.93, 1.42, 1.6, cN);
            bl(acc, -2.8, -0.38, z > 0 ? 0.88 : -0.98, z > 0 ? 0.98 : -0.88, 1.05, 1.5, cB, { tope: cO });
            for (const x of [1.75, -1.75]) bl(acc, x - 0.62, x + 0.62, z > 0 ? 0.97 : -1.01, z > 0 ? 1.01 : -0.97, 0.5, 0.92, cN);
            bl(acc, -0.3, 1.5, z > 0 ? 0.9 : -1.06, z > 0 ? 1.06 : -0.9, 0.42, 0.52, cN);
            bl(acc, -2.8, 2.8, z > 0 ? 0.985 : -1.0, z > 0 ? 1.0 : -0.985, 0.72, 0.8, cO);                     // la franja baja (sin color)
          }
          bl(acc, -2.8, -2.7, -0.88, 0.88, 1.05, 1.48, cO);
          bl(acc, -2.7, -0.4, -0.88, 0.88, 0.98, 1.06, cN);
          bl(acc, 2.8, 2.95, -0.98, 0.98, 0.42, 0.7, cN); bl(acc, -2.95, -2.8, -0.98, 0.98, 0.42, 0.66, cN);
          bl(acc, 2.8, 2.84, -0.42, 0.42, 0.74, 1.0, cN);
          for (const z of [-0.6, 0.6]) tubo(acc, TL(2.95, z, 0.45), TL(3.1, z, 1.05), 0.035, 6, cN, null);
          tubo(acc, TL(3.1, -0.65, 1.05), TL(3.1, 0.65, 1.05), 0.035, 6, cN, null);
          for (const z of [-0.72, 0.72]) {
            bl(acc, 2.8, 2.86, z - 0.16, z + 0.16, 0.8, 0.98, cF);
            bl(acc, -2.86, -2.8, z - 0.1, z + 0.1, 0.95, 1.25, noche ? cRojo.clone().multiplyScalar(1.4) : cRojo.clone().multiplyScalar(0.8));
          }
          bl(acc, 0.3, 0.8, -0.72, 0.72, 1.86, 1.93, cOscuro);   // la base de la barra de luces
          tubo(acc, TL(-0.3, 0.7, 1.86), TL(-0.3, 0.7, 2.6), 0.008, 4, cOscuro, null);   // la antena
        };
        const lente = (acc, b0, b1, col) => bl(acc, 0.34, 0.76, b0, b1, 1.93, 2.06, col);
        const matLR = [], matLW = [];
        const NP = clamp(p.patrullas | 0, 1, 3), pats = [];
        for (let i = 0; i < NP; i++) {
          const g = new THREE.Group(); g.rotation.order = "YXZ"; scene.add(g);
          g.add(mm(geo("pickup", pickup)));
          const mR = malla.material(), mW = malla.material(); mats.push(mR, mW); matLR.push(mR); matLW.push(mW);
          g.add(mm(geo("lenteR", (a) => lente(a, -0.68, -0.06, cRojo)), mR, 5));
          g.add(mm(geo("lenteW", (a) => lente(a, 0.06, 0.68, cBlanco)), mW, 5));
          g.add(sombraDe(6.2, 2.4));
          const ruedas = [];
          for (const x of [1.75, -1.75]) for (const z of [-0.86, 0.86]) { const w = mm(geo("llanta", llanta)); w.position.set(x, 0.4, z); g.add(w); ruedas.push(w); }
          const [pu, pv, pr, de] = PATS[i];
          pats.push({ g, ruedas, u: pu, v: pv, r: pr, de, mR, mW, f0: hz(i, 50) });
        }
        // la ambulancia genérica (caja, cabina, franja neutra, barra de luces; sin letras ni cruz)
        let amb = null;
        if (p.ambulancia) {
          const g = new THREE.Group(); g.rotation.order = "YXZ"; scene.add(g);
          g.add(mm(geo("ambulancia", (acc) => {
            bl(acc, -2.75, 2.75, -0.85, 0.85, 0.32, 0.6, cOscuro);
            bl(acc, -2.9, 0.75, -1.05, 1.05, 0.55, 2.75, cBlanco, { tope: cBlanco.clone().multiplyScalar(1.06) });
            bl(acc, 0.75, 1.75, -1.0, 1.0, 0.55, 2.2, cBlanco.clone().multiplyScalar(0.97), { tope: cBlanco });
            bl(acc, 1.75, 2.9, -1.0, 1.0, 0.55, 1.2, cBlanco.clone().multiplyScalar(0.97), { tope: cBlanco.clone().multiplyScalar(1.02) });
            cara(acc, [TL(1.75, -0.95, 2.18), TL(2.3, -0.95, 1.22), TL(2.3, 0.95, 1.22), TL(1.75, 0.95, 2.18)], cVidrio.clone().multiplyScalar(0.7), [1, 0.5, 0]);
            for (const s of [-1, 1]) {
              bl(acc, -2.9, 0.75, s < 0 ? -1.07 : 1.05, s < 0 ? -1.05 : 1.07, 1.12, 1.4, cMetal.clone().multiplyScalar(1.1));
              bl(acc, 0.9, 1.65, s < 0 ? -1.02 : 1.0, s < 0 ? -1.0 : 1.02, 1.4, 2.0, cVidrio.clone().multiplyScalar(0.7));
              bl(acc, -0.6, 0.2, s < 0 ? -1.08 : 1.05, s < 0 ? -1.05 : 1.08, 1.6, 2.2, cVidrio.clone().multiplyScalar(0.75));
              bl(acc, -0.75, -0.72, s < 0 ? -1.08 : 1.05, s < 0 ? -1.05 : 1.08, 0.62, 2.5, cOscuro);
              bl(acc, 1.1, 1.3, s < 0 ? -1.16 : 1.0, s < 0 ? -1.0 : 1.16, 1.75, 1.95, cOscuro);
            }
            bl(acc, -2.94, -2.9, -0.02, 0.02, 0.6, 2.65, cOscuro);
            for (const s of [-1, 1]) bl(acc, -2.94, -2.9, s * 0.25 - 0.18, s * 0.25 + 0.18, 1.7, 2.3, cVidrio.clone().multiplyScalar(0.7));
            bl(acc, -3.05, -2.88, -1.0, 1.0, 0.4, 0.6, cOscuro); bl(acc, 2.88, 3.02, -1.0, 1.0, 0.4, 0.62, cOscuro);
            for (const s of [-1, 1]) bl(acc, 2.9, 2.94, s * 0.78 - 0.16, s * 0.78 + 0.16, 0.85, 1.05, noche ? cLuz : cVidrio.clone().lerp(cBlanco, 0.5));
            bl(acc, 0.85, 1.55, -0.85, 0.85, 2.2, 2.3, cOscuro);
          })));
          const mR = malla.material(), mW = malla.material(); mats.push(mR, mW);
          g.add(mm(geo("ambR", (a) => bl(a, 0.95, 1.45, -0.8, -0.1, 2.3, 2.44, cRojo)), mR, 5));
          g.add(mm(geo("ambW", (a) => bl(a, 0.95, 1.45, 0.1, 0.8, 2.3, 2.44, cBlanco)), mW, 5));
          g.add(sombraDe(6.2, 2.5));
          const ruedas = [];
          for (const x of [1.85, -1.85]) for (const z of [-0.9, 0.9]) { const w = mm(geo("llanta", llanta)); w.position.set(x, 0.4, z); g.add(w); ruedas.push(w); }
          amb = { g, ruedas, mR, mW };
        }
        // el cono con su paral (de donde se amarra la cinta) y el cono suelto de tránsito
        const cono = (acc, paral) => {
          bl(acc, -0.22, 0.22, -0.22, 0.22, 0, 0.04, cOscuro);
          const n = 14;
          for (let i = 0; i < n; i++) {
            const a0 = TAU * i / n, a1 = TAU * (i + 1) / n;
            for (const [h0, h1, r0, r1, col] of [[0.04, 0.3, 0.17, 0.12, cCono], [0.3, 0.42, 0.12, 0.095, cBlanco], [0.42, 0.7, 0.095, 0.035, cCono]]) {
              const P = [TL(r0 * Math.cos(a0), r0 * Math.sin(a0), h0), TL(r0 * Math.cos(a1), r0 * Math.sin(a1), h0), TL(r1 * Math.cos(a1), r1 * Math.sin(a1), h1), TL(r1 * Math.cos(a0), r1 * Math.sin(a0), h1)];
              cara(acc, P, col, [Math.cos((a0 + a1) / 2), 0.3, -Math.sin((a0 + a1) / 2)]);
            }
          }
          if (paral) { tubo(acc, [0, 0.6, 0], [0, 1.18, 0], 0.022, 8, cBlanco, cBlanco); bl(acc, -0.035, 0.035, -0.035, 0.035, 1.05, 1.14, cCono); }
        };
        const matCono = malla.material(); mats.push(matCono); vivos.push(matCono);
        // los paradores de la cinta
        const paral = [];
        CINTAS.forEach((C, ci) => C.forEach((A, j) => {
          if (j === 0) return;
          const m = mm(geo("paral", (a) => cono(a, true)), matCono, 4); scene.add(m);
          paral.push({ m, ci, j, u: A[0], v: A[1], h: A[2] - 1.1 });
        }));
        // la cinta: una tira que se tiende (vértices que se recolocan en cada cuadro) con su comba y su aleteo
        const cintas = [];
        const matCinta = malla.material({ desfase: 1 }); mats.push(matCinta); vivos.push(matCinta);
        CINTAS.forEach((C) => {
          const largos = [0]; for (let j = 1; j < C.length; j++) largos.push(largos[j - 1] + Math.hypot(C[j][0] - C[j - 1][0], C[j][1] - C[j - 1][1]));
          const NV = (C.length - 1) * NSEG + 1, acc = { pos: new Array(NV * 6).fill(0), col: [], idx: [] };
          for (let i = 0; i < NV; i++) { const l = 0.9 + 0.1 * ((i >> 1) % 2); for (let k = 0; k < 2; k++) acc.col.push(cCinta.r * l * (k ? 0.92 : 1.05), cCinta.g * l * (k ? 0.92 : 1.05), cCinta.b * l * (k ? 0.92 : 1.05)); }
          for (let i = 0; i + 1 < NV; i++) { const q = 2 * i; acc.idx.push(q, q + 1, q + 3, q, q + 3, q + 2); }
          const g = malla.geometria(acc), m = new THREE.Mesh(g, matCinta); m.frustumCulled = false; m.renderOrder = 5; scene.add(m);
          cintas.push({ C, largos, L: largos[largos.length - 1], NV, g, m });
        });
        // los marcadores (tiendas en A y banderitas; sin números) y la mesa plegable del puesto de mando
        const NM = clamp(p.marcadores | 0, 0, 8), marcas = [];
        for (let k = 0; marcas.length < NM && k < 300; k++) {
          const u = -6.6 + 13.2 * hz(k, 60), v = -3.1 + 6.2 * hz(k, 61);
          if (Math.abs(u - MESA[0]) < 1.8 && v < -1.2) continue;
          if (marcas.some((q) => Math.hypot(q.u - u, q.v - v) < 1.6)) continue;
          marcas.push({ u, v, ban: marcas.length % 3 === 2, rot: hz(k, 62) * TAU });
        }
        marcas.sort((a, b) => a.u - b.u);
        const matMarca = malla.material(); mats.push(matMarca); vivos.push(matMarca);
        const gTienda = geo("tiendita", (acc) => {
          const w = 0.13, hh = 0.24, l = 0.12;
          for (const s of [-1, 1]) cara(acc, [TL(-l, s * w, 0), TL(l, s * w, 0), TL(l, 0, hh), TL(-l, 0, hh)], cAcento, [0, 0.6, -s]);
          for (const s of [-1, 1]) cara(acc, [TL(s * l, -w, 0), TL(s * l, w, 0), TL(s * l, 0, hh), TL(s * l, 0, hh)], cAcento.clone().multiplyScalar(0.8), [s, 0, 0]);
        });
        const gBandera = geo("banderita", (acc) => {
          tubo(acc, [0, 0, 0], [0, 0.55, 0], 0.012, 6, cBlanco, null);
          bl(acc, 0.01, 0.2, -0.004, 0.004, 0.4, 0.54, cAcento);
        });
        marcas.forEach((q) => { q.m = mm(q.ban ? gBandera : gTienda, matMarca, 5); scene.add(q.m); });
        const gMesa = geo("mesa", (acc) => {
          bl(acc, -0.62, 0.62, -0.32, 0.32, 0.72, 0.76, cBlanco.clone().lerp(cMetal, 0.3), { fondo: true });
          for (const b of [-0.26, 0.26]) { tubo(acc, TL(-0.52, b, 0), TL(0.5, b, 0.72), 0.018, 6, cMetal, null); tubo(acc, TL(0.52, b, 0), TL(-0.5, b, 0.72), 0.018, 6, cMetal, null); }
          bl(acc, -0.5, -0.05, -0.2, 0.12, 0.76, 0.9, cOscuro, { tope: cOscuro.clone().multiplyScalar(1.3) });      // el maletín
          bl(acc, -0.3, -0.24, -0.04, 0.04, 0.9, 0.93, cMetal);
          for (let i = 0; i < 3; i++) bl(acc, 0.05 + 0.17 * i, 0.2 + 0.17 * i, -0.05 - 0.04 * i, 0.18 - 0.04 * i, 0.76, 0.78 + 0.012 * i, cPapel.clone().multiplyScalar(0.92 + 0.05 * i));   // sobres de embalaje
          bl(acc, 0.35, 0.55, 0.1, 0.27, 0.76, 0.86, cTierra.clone().lerp(cPapel, 0.4));                                  // una caja de cartón
        });
        const mesa = mm(gMesa, matMov, 4); scene.add(mesa);
        // los conos de tránsito en la esquina
        const NCT = 5, conosT = [];
        if (p.transito) for (let i = 0; i < NCT; i++) { const m = mm(geo("cono", (a) => cono(a, false)), matCono, 4); scene.add(m); conosT.push({ m, v: -3.2 + 6.4 * i / (NCT - 1) }); }
        // los charcos de luz (de noche: lámparas, la tienda) y las manchas que tiñe la baliza en la calle
        const disco = (n = 28) => { const g = new THREE.CircleGeometry(1, n); g.rotateX(-Math.PI / 2); return g; };
        const matCharco = (col, k) => new THREE.ShaderMaterial({ uniforms: { cA: { value: col.clone() }, uK: { value: k } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12,
          vertexShader: "varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader: sRGB + "uniform vec3 cA; uniform float uK; varying vec2 vP; void main(){ float r = length(vP); float a = uK * exp(-r * r * 3.2) * (1.0 - smoothstep(0.85, 1.0, r)); gl_FragColor = vec4(srgb(cA) * a, a); }" });
        if (noche) for (const [cu, cv, R, k] of charcos) {
          const m = new THREE.Mesh(disco(), matCharco(cLuz, k)), P = E(cu, cv, Math.abs(cv) > CA ? HB + 0.02 : 0.02);
          m.position.set(P[0], P[1], P[2]); m.scale.setScalar(R * M); m.renderOrder = 4; m.frustumCulled = false; scene.add(m);
        }
        const manchas = [];
        if (noche) for (let i = 0; i < NP + (amb ? 1 : 0); i++) {
          const m = new THREE.Mesh(disco(), matCharco(cRojo, 0)); m.renderOrder = 4; m.frustumCulled = false; scene.add(m); manchas.push(m);
        }
        // el destello de la cámara del fotógrafo: un resplandor en el suelo (de día y de noche)
        const flashSuelo = new THREE.Mesh(disco(), matCharco(cBlanco.clone().lerp(cLuz, 0.3), 0)); flashSuelo.renderOrder = 4; flashSuelo.frustumCulled = false; scene.add(flashSuelo);

        // ---- los puntos de luz fijos (de noche) y los vivos (balizas, destello)
        const uPx = { value: 1 }, uT = { value: 0 };
        if (brillos.length) {
          const g = new THREE.BufferGeometry(), pos = new Float32Array(brillos.length * 3), fa = new Float32Array(brillos.length);
          brillos.forEach((b, i) => { pos.set(b, i * 3); fa[i] = hz(i, 36); });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 1));
          const mB = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uTam: { value: 2.6 * M }, cA: { value: cLuz.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx, uTam, uT; attribute float aF; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uTam * uPx / max(1e-3, -mv.z), 1.5, 34.0); vA = 0.9 + 0.06 * sin(uT * 3.1 + aF * 40.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.5 * vA * exp(-r * r * 4.5); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          const mb = new THREE.Points(g, mB); mb.frustumCulled = false; mb.renderOrder = 9; scene.add(mb);
        }
        // vivos: por patrulla 2 (roja y clara), la moto 1, la ambulancia 2, el destello 1
        const NVIV = NP * 2 + 1 + 2 + 1;
        const gV = new THREE.BufferGeometry(), posV = new Float32Array(NVIV * 3), aV = new Float32Array(NVIV * 2);
        gV.setAttribute("position", new THREE.BufferAttribute(posV, 3)); gV.setAttribute("aK", new THREE.BufferAttribute(aV, 2));
        const matV = new THREE.ShaderMaterial({ uniforms: { uPx, uTam: { value: M }, cA: { value: cBlanco.clone().lerp(cLuz, 0.25) }, cB: { value: cRojo.clone() } },
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: "attribute vec2 aK; uniform float uPx, uTam; varying vec2 vK; void main(){ vK = aK; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
            " float m = aK.y > 1.5 ? 5.0 : 2.6; gl_PointSize = aK.x > 0.0 ? clamp(m * uTam * uPx / max(1e-3, -mv.z), 2.0, 90.0) : 0.0; }",
          fragmentShader: sRGB + "uniform vec3 cA, cB; varying vec2 vK; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;" +
            " vec3 c = vK.y > 0.5 && vK.y < 1.5 ? cB : cA; float a = vK.x * (exp(-r * r * 5.0) + 0.7 * exp(-r * r * 40.0)); gl_FragColor = vec4(srgb(c) * a, a); }" });
        const mV = new THREE.Points(gV, matV); mV.frustumCulled = false; mV.renderOrder = 9; scene.add(mV);

        // ================= la gente
        const PG = 1.1;
        const B = (l, h, w, x, y, z) => new THREE.BoxGeometry(l, h, w).translate(x, y, z);
        const gorra = [{ geo: new THREE.CylinderGeometry(0.14, 0.145, 0.08, 14).translate(0, 1.71, 0), color: cOscuro.clone(), grupo: "cabeza" },
          { geo: B(0.13, 0.016, 0.2, 0.15, 1.68, 0), color: cOscuro.clone(), grupo: "cabeza" }];
        const camaraFoto = [{ geo: B(0.12, 0.09, 0.15, 0.34, 1.46, 0), color: cOscuro.clone(), grupo: "torso" },
          { geo: new THREE.CylinderGeometry(0.04, 0.04, 0.1, 12).rotateZ(Math.PI / 2).translate(0.44, 1.46, 0), color: cOscuro.clone().multiplyScalar(0.7), grupo: "torso" }];
        const camaraTv = [{ geo: B(0.44, 0.22, 0.14, 0.08, 1.56, 0.27), color: cOscuro.clone(), grupo: "torso" },
          { geo: new THREE.CylinderGeometry(0.06, 0.07, 0.16, 12).rotateZ(Math.PI / 2).translate(0.37, 1.56, 0.27), color: cOscuro.clone().multiplyScalar(0.7), grupo: "torso" },
          { geo: B(0.12, 0.05, 0.05, 0.02, 1.7, 0.27), color: cOscuro.clone(), grupo: "torso" }];
        const tabla = [{ geo: B(0.02, 0.32, 0.24, 0, 0, 0).rotateZ(-0.7).translate(0.36, 1.12, 0), color: cMadera.clone(), grupo: "torso" },
          { geo: B(0.01, 0.26, 0.2, 0, 0, 0).rotateZ(-0.7).translate(0.375, 1.13, 0), color: cPapel.clone(), grupo: "torso" }];
        const NA = clamp(p.agentes | 0, 2, 8), NT = clamp(p.tecnicos | 0, 0, 4), NV = clamp(p.vecinos | 0, 0, 16), NPR = clamp(p.prensa | 0, 0, 4);
        const pose = { ag: new Array(NA).fill("de_pie"), tec: new Array(4).fill("de_pie"), ve: new Array(Math.max(1, NV)).fill("de_pie"), tr: ["de_pie"] };
        const flAg = ctx.flota("persona", NA, { tamano: K * PG, orden: 6, semilla: (p.semilla * 13 + np * 7) % 991, pieza: p.id, pose: (i) => pose.ag[i], color: () => cUnif.clone(), adjuntos: gorra });
        // técnicos: [0] fotografía, [1] pone marcadores, [2] anota en la tabla, [3] en la mesa
        const flFoto = NT >= 1 ? ctx.flota("persona", 1, { tamano: K * PG, orden: 6, semilla: (p.semilla * 3 + 11) % 991, pieza: p.id, pose: () => pose.tec[0], color: () => cTec.clone(), adjuntos: camaraFoto }) : null;
        const flTabla = NT >= 3 ? ctx.flota("persona", 1, { tamano: K * PG, orden: 6, semilla: (p.semilla * 5 + 17) % 991, pieza: p.id, pose: () => pose.tec[2], color: () => cTec.clone().multiplyScalar(0.92), adjuntos: tabla }) : null;
        const NTO = (NT >= 2 ? 1 : 0) + (NT >= 4 ? 1 : 0);
        const flTec = NTO ? ctx.flota("persona", NTO, { tamano: K * PG, orden: 6, semilla: (p.semilla * 7 + 23) % 991, pieza: p.id, pose: (i) => pose.tec[i === 0 ? 1 : 3], color: (i) => cTec.clone().multiplyScalar(0.96 + 0.08 * i) }) : null;
        const flPr = NPR ? ctx.flota("persona", NPR, { tamano: K * PG, orden: 6, semilla: (p.semilla * 11 + 31) % 991, pieza: p.id, pose: "de_pie", color: (i, vars) => vars[(i * 3 + 1) % vars.length], adjuntos: camaraTv }) : null;
        const flVe = NV ? ctx.flota("persona", NV, { tamano: K * PG, orden: 6, semilla: (p.semilla * 17 + np * 3 + 2) % 997, pieza: p.id, pose: (i) => pose.ve[i], color: (i, vars) => vars[Math.floor(hz(i, 41) * vars.length) % vars.length] }) : null;
        const flTr = p.transito ? ctx.flota("persona", 1, { tamano: K * PG, orden: 6, semilla: (p.semilla * 19 + 5) % 983, pieza: p.id, pose: () => pose.tr[0], color: () => cUnif.clone().lerp(cBlanco, 0.15), adjuntos: gorra }) : null;
        const flMoto = p.moto ? ctx.flota("moto", 1, { tamano: K, orden: 4, pieza: p.id, color: () => cPatO.clone() }) : null;
        const NCP = 4, NCX = 1, NCD = p.transito ? 2 : 0;
        const flCar = ctx.flota("carro", NCP + NCX + NCD, { tamano: K, orden: 4, pieza: p.id, semilla: p.semilla % 97 });
        // los vecinos: dónde terminan (detrás de la cinta, en las banquetas; dos en su puerta) y de dónde parten (más cerca)
        const VE = [];
        const portales = puertas.filter((q) => Math.abs(q.u) > 13 && Math.abs(q.u) < 34 && !q.tienda);
        const nPuerta = NV >= 6 ? 2 : NV >= 3 ? 1 : 0;
        for (let i = 0, k = 0; VE.length < NV - nPuerta && k < 400; k++) {
          const lado = VE.length % 2 ? 1 : -1, s = hz(k, 63) < 0.5 ? 1 : -1, u = lado * (11.8 + 12 * hz(k, 64)), v = s * (CA + 0.45 + 1.1 * hz(k, 65));
          if (VE.some((q) => Math.hypot(q.u - u, q.v - v) < 0.95)) continue;
          const nino = hz(k, 66) < 0.18;
          VE.push({ u, v, u0: lado * (4.5 + 4 * hz(k, 67)), v0: v * 0.55 + (hz(k, 68) - 0.5), k: nino ? 0.64 : 1, habla: hz(k, 69) < 0.35, f: hz(k, 70), lev: HB }); i++;
        }
        for (let j = 0; j < nPuerta && portales.length; j++) {
          const q = portales[Math.floor(hz(j, 71) * portales.length) % portales.length];
          VE.push({ u: q.u, v: q.s * (BQ - 0.25), u0: q.u, v0: q.s * (BQ - 0.25), k: 1, habla: false, f: hz(j, 72), lev: HB, puerta: true });
        }
        // los puntos de los técnicos
        const RUTA_FOTO = [[-4.0, -1.6], [2.4, -2.1], [3.6, 1.8], [-2.6, 2.4], [-5.6, 0.2]];
        const RUTA_TABLA = [[-1.2, -3.0], [3.8, 0.6], [-3.4, 1.0]];
        const st = { id: p.id, M, K, W2, D2, E, mats, vivos, uPx, uT, arboles, pats, amb, paral, cintas, marcas, mesa, conosT, manchas, flashSuelo, gV, posV, aV, NP,
          flAg, flFoto, flTabla, flTec, flPr, flVe, flTr, flMoto, flCar, NCP, NCX, NCD, pose, NA, NT, NV, NPR, VE, RUTA_FOTO, RUTA_TABLA, hz, noche,
          yaw: r, transito: !!p.transito, matLR, matLW };
        // ¿qué fases nombra algún evento de esta maqueta? (las demás quedan cumplidas; retirar, sin cumplir)
        const evs = ((ctx.M && ctx.M.eventos) || []).filter((e) => e.pieza === p.id && ((e.tipo === "acordonar" && e.fase) || (e.tipo === "fase" && FASES.includes(e.nombre))));
        st.manda = new Set(evs.map((e) => e.tipo === "fase" ? e.nombre : e.fase));
        MAQ.ESCENAACORDONADA.piezas[p.id] = { W2, E, M, lugares: { centro: [0, 0], cinta: [-UC, 0], mesa: MESA.slice(), esquina: [45, 0] } };
        return st;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      const s3 = (x) => { const v = clamp(x, 0, 1); return v * v * (3 - 2 * v); };
      const fr = (x) => ((x % 1) + 1) % 1;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo && !(m.uniforms.uBrillo.value > 1.45)) m.uniforms.uBrillo.value = 1 + 0.2 * kb;
        for (const m of s.vivos) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.6 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        const F = {};
        for (const n of FASES) F[n] = s.manda.has(n) ? clamp(ctx.fase(s.id, n), 0, 1) : (n === "retirar" ? 0 : 1);
        const { W2, D2, E, M } = s;
        const PT = (u, v, h) => E(u, v, h);
        const ponerG = (g, u, v, h, yaw, k = 1) => { const P = PT(u, v, h); g.position.set(P[0], P[1], P[2]); g.rotation.y = s.yaw + yaw; g.scale.setScalar(M * k); g.visible = k > 0.001; };
        let iv = 0;
        const vivo = (P, a, tipo) => { s.posV.set(P, iv * 3); s.aV[iv * 2] = a; s.aV[iv * 2 + 1] = tipo; iv++; };
        const kNoche = s.noche ? 1 : 0.55;
        for (const a of s.arboles) { const w = 0.018 * Math.sin(TAU * t / 5.3 + a.f) + 0.008 * Math.sin(TAU * t / 2.1 + a.f * 2); a.m.rotation.set(w * a.ax[1], 0, w * a.ax[0]); }

        // ---- llegar: las patrullas entran por la calle y frenan; la baliza destella
        const puertaPat = [];
        s.pats.forEach((P, i) => {
          const q = s3((F.llegar - 0.06 * i) / 0.55), d = 1 - (1 - q) * (1 - q);          // frena al final
          const L = 34, A = [P.u - P.de * L, P.de > 0 ? -1.0 : 1.0], C = [P.u - P.de * L * 0.35, A[1]], Bf = [P.u, P.v];
          const bz = (a, b, c2, x) => (1 - x) * (1 - x) * a + 2 * (1 - x) * x * b + x * x * c2;
          const u = bz(A[0], C[0], Bf[0], d), v = bz(A[1], C[1], Bf[1], d);
          const du = 2 * (1 - d) * (C[0] - A[0]) + 2 * d * (Bf[0] - C[0]), dv = 2 * (1 - d) * (C[1] - A[1]) + 2 * d * (Bf[1] - C[1]);
          const yaw = d >= 0.999 ? P.r : Math.atan2(dv, du) * (1 - s3((d - 0.85) / 0.15)) + P.r * s3((d - 0.85) / 0.15);
          const vis = F.llegar > 0.06 * i + 0.001;
          ponerG(P.g, u, v, 0, yaw, vis ? 1 : 0);
          for (const w of P.ruedas) w.rotation.z = -d * L / 0.4;
          // la baliza: roja y clara alternadas (dos golpes cada una)
          const f = fr(t * 0.9 + P.f0), onR = (f < 0.1 || (f > 0.16 && f < 0.26)) ? 1 : 0, onW = (f > 0.5 && f < 0.6) || (f > 0.66 && f < 0.76) ? 1 : 0;
          P.mR.uniforms.uBrillo.value = vis ? (onR ? 2.2 : 0.75) : 1; P.mW.uniforms.uBrillo.value = vis ? (onW ? 1.9 : 0.8) : 1;
          const lp = (a, b2, h) => { const x = u + (a * Math.cos(yaw) - b2 * Math.sin(yaw)), y = v + (a * Math.sin(yaw) + b2 * Math.cos(yaw)); return PT(x, y, h); };
          vivo(lp(0.55, -0.4, 2.1), vis && onR ? 0.95 * kNoche : 0, 1);
          vivo(lp(0.55, 0.4, 2.1), vis && onW ? 0.9 * kNoche : 0, 0);
          if (s.manchas[i]) {
            const m = s.manchas[i], Q = PT(u, v, 0.03); m.position.set(Q[0], Q[1], Q[2]); m.scale.setScalar(6.5 * M); m.visible = vis;
            m.material.uniforms.uK.value = (onR ? 0.34 : 0) + (onW ? 0.22 : 0);
            m.material.uniforms.cA.value.copy(onR ? ctx.tonos.mal : ctx.lin(ctx.COL.luces));
          }
          puertaPat.push([u + 0.3 * Math.cos(yaw), v + (P.de > 0 ? -1.4 : 1.4)]);
        });
        // la moto (llega con la primera patrulla)
        if (s.flMoto) {
          const q = s3((F.llegar - 0.1) / 0.45), d = 1 - (1 - q) * (1 - q), u = MOTO[0] - 26 * (1 - d), v = MOTO[1] * (0.4 + 0.6 * d);
          const yaw = MOTO[2] * s3((d - 0.8) / 0.2), [x, y] = W2(u, v), [dx, dy] = D2(Math.cos(yaw), Math.sin(yaw));
          const vis = F.llegar > 0.1;
          s.flMoto.poner(0, x, y, dx, dy, vis ? 1 : 0, 0, vis && d < 1 ? 6 * (1 - d) : 0);
          s.flMoto.listo();
          const f = fr(t * 1.1 + 0.37);
          vivo(PT(u - 0.7 * Math.cos(yaw), v - 0.7 * Math.sin(yaw), 1.45), vis && f < 0.12 ? 0.8 * kNoche : 0, 1);
        } else vivo([0, 0, 0], 0, 0);
        // ---- retirar: la ambulancia se va despacio (sin sirena dibujada)
        if (s.amb) {
          const q = s3(F.retirar), u = AMB[0] - 42 * q * q, vis = u > U0 - 2;
          ponerG(s.amb.g, u, AMB[1], 0, Math.PI, vis ? 1 : 0);
          for (const w of s.amb.ruedas) w.rotation.z = (42 * q * q) / 0.4;
          const f = fr(t * 0.75 + 0.2), onR = f < 0.2, onW = f > 0.5 && f < 0.7;
          s.amb.mR.uniforms.uBrillo.value = onR ? 2.1 : 0.8; s.amb.mW.uniforms.uBrillo.value = onW ? 1.9 : 0.85;
          vivo(PT(u - 1.2, AMB[1] + 0.4, 2.55), vis && onR ? 0.8 * kNoche : 0, 1);
          vivo(PT(u - 1.2, AMB[1] - 0.4, 2.55), vis && onW ? 0.75 * kNoche : 0, 0);
          const m = s.manchas[s.NP];
          if (m) { const Q = PT(u, AMB[1], 0.03); m.position.set(Q[0], Q[1], Q[2]); m.scale.setScalar(5.5 * M); m.visible = vis; m.material.uniforms.uK.value = onR ? 0.26 : onW ? 0.16 : 0; m.material.uniforms.cA.value.copy(onR ? ctx.tonos.mal : ctx.lin(ctx.COL.luces)); }
        } else { vivo([0, 0, 0], 0, 0); vivo([0, 0, 0], 0, 0); }

        // ---- acordonar: los parales aparecen, la cinta se tiende de poste a poste, los vecinos retroceden
        const ac = F.acordonar, lam = s3((ac - 0.15) / 0.7);
        const puntaCinta = [];
        s.cintas.forEach((Ci, ci) => {
          const pos = Ci.g.attributes.position.array, Lv = lam * Ci.L, n = Ci.NV;
          let tip = null;
          for (let i = 0; i < n; i++) {
            const j = Math.min(Ci.C.length - 2, Math.floor(i / NSEG)), sl = i === n - 1 ? 1 : (i - j * NSEG) / NSEG;
            let dist = Ci.largos[j] + (Ci.largos[j + 1] - Ci.largos[j]) * sl, A = Ci.C[j], Bp = Ci.C[j + 1], ss = sl;
            if (dist > Lv) {   // lo que no se ha tendido queda recogido en la punta
              dist = Lv; let jj = 0; while (jj < Ci.C.length - 2 && Ci.largos[jj + 1] < Lv) jj++;
              A = Ci.C[jj]; Bp = Ci.C[jj + 1]; ss = (Lv - Ci.largos[jj]) / Math.max(1e-3, Ci.largos[jj + 1] - Ci.largos[jj]);
            }
            const span = Math.hypot(Bp[0] - A[0], Bp[1] - A[1]), tens = dist >= Lv - 1e-4 && lam < 1 ? 0.3 : 1;
            const u = A[0] + (Bp[0] - A[0]) * ss, v = A[1] + (Bp[1] - A[1]) * ss, bell = 4 * ss * (1 - ss);
            const ola = Math.sin(TAU * t / 1.7 + v * 1.3 + ci * 2) * 0.03 * bell + Math.sin(TAU * t / 0.9 + v * 2.7) * 0.012 * bell;
            const h = A[2] + (Bp[2] - A[2]) * ss - 0.035 * span * bell * tens + ola;
            const giro = 0.4 * bell * Math.sin(TAU * t / 1.3 + v * 1.9 + ci), wd = 0.1;
            const C0 = E(u, v, h), du = (Bp[0] - A[0]) / (span || 1), dv = (Bp[1] - A[1]) / (span || 1);
            const ld = D2(-dv, du), lado = [ld[0] * M, 0, -ld[1] * M];   // horizontal, perpendicular a la tira
            const o = [lado[0] * Math.sin(giro) * wd, M * Math.cos(giro) * wd, lado[2] * Math.sin(giro) * wd];
            pos.set([C0[0] + o[0], C0[1] + o[1], C0[2] + o[2], C0[0] - o[0], C0[1] - o[1], C0[2] - o[2]], i * 6);
            if (i === n - 1 || (dist >= Lv && !tip)) tip = [u, v];
          }
          Ci.g.attributes.position.needsUpdate = true;
          Ci.m.visible = lam > 0.002;
          puntaCinta.push(tip);
        });
        s.paral.forEach((q) => {
          const Ci = s.cintas[q.ci], sj = Ci.largos[q.j] / Ci.L, k = s3((ac - (0.15 + 0.7 * sj - 0.1)) / 0.08);
          ponerG(q.m, q.u, q.v, q.h, 0, k);
        });
        // ---- los agentes: bajan de su patrulla, van a su puesto; dos tienden la cinta; luego cuidan el cordón mirando afuera
        for (let i = 0; i < s.NA; i++) {
          const [pu, pv] = POSTA[i], pi = i % s.NP, [su, sv] = puertaPat[pi] || [pu, pv];
          const t0 = 0.55 + 0.05 * i, q = s3((F.llegar - t0) / 0.3), vis = F.llegar > t0;
          let u = su + (pu - su) * q, v = sv + (pv - sv) * q, du = pu - su, dv = pv - sv, anda = q > 0 && q < 1 ? 1.3 : 0;
          if (i < 2 && puntaCinta[i]) {   // el que tiende su cinta camina con la punta
            const w = s3((ac - 0.1) / 0.06) * (1 - s3((ac - 0.86) / 0.08)), [tu, tv] = puntaCinta[i];
            if (w > 0) {
              const ou = u, ov = v; u = ou + (tu + (i ? 0.45 : -0.45) - ou) * w; v = ov + (tv - ov) * w;
              if (ac > 0.15 && ac < 0.85) { const Ci = s.cintas[i]; du = 0; dv = Ci.C[Ci.C.length - 1][1] - Ci.C[0][1]; anda = 0.9; }
            }
          }
          if (!anda) { du = pu < 0 ? -1 : 1; dv = 0.25 * Math.sin(0.25 * t + i); s.pose.ag[i] = i % 3 === 2 ? "hablar" : "de_pie"; } else s.pose.ag[i] = "caminar";
          const l = Math.hypot(du, dv) || 1, [x, y] = W2(u, v), [dx, dy] = D2(du / l, dv / l);
          s.flAg.poner(i, x, y, dx, dy, vis ? 1 : 0, 0, anda, { lev: enBanq(u, v) * s.K });
        }
        s.flAg.listo();
        // ---- los vecinos: antes del cordón, más cerca; con la cinta retroceden detrás de ella; miran y cambian de peso
        if (s.flVe) {
          s.VE.forEach((g, i) => {
            const q = g.puerta ? 1 : s3((ac - 0.25 - 0.3 * g.f) / 0.35), u = g.u0 + (g.u - g.u0) * q, v = g.v0 + (g.v - g.v0) * q;
            const anda = q > 0 && q < 1;
            let du, dv;
            if (anda) { du = g.u - g.u0; dv = g.v - g.v0; } else { du = -u + 2 * Math.sin(0.2 * t + g.f * TAU); dv = -v * 0.6 + 1.5 * Math.sin(0.13 * t + g.f * 9); }
            s.pose.ve[i] = anda ? "caminar" : g.habla ? "hablar" : "de_pie";
            const l = Math.hypot(du, dv) || 1, [x, y] = W2(u, v), [dx, dy] = D2(du / l, dv / l);
            s.flVe.poner(i, x, y, dx, dy, g.k, 0, anda ? 1.1 : 0, { lev: enBanq(u, v) * s.K });
          });
          s.flVe.listo();
        }
        // ---- la prensa: detrás del cordón, con la cámara al hombro, mira hacia adentro
        if (s.flPr) {
          for (let i = 0; i < s.NPR; i++) {
            const [u, v] = PRENSA[i], du = -u, dv = -v * 0.5 + 0.8 * Math.sin(0.17 * t + i * 2), l = Math.hypot(du, dv) || 1;
            const [x, y] = W2(u, v), [dx, dy] = D2(du / l, dv / l);
            s.flPr.poner(i, x, y, dx, dy, 1, 0, 0, { lev: enBanq(u, v) * s.K });
          }
          s.flPr.listo();
        }

        // ---- procesar: los técnicos entran al cordón y trabajan; la mesa se arma; los marcadores salen uno a uno
        const pr = F.procesar, entra = s3(pr / 0.35);
        const ENTRADA = [12.5, 0.4];
        // recorrido cíclico (puntos con su espera; camina a 0.9 m/s): → {u, v, du, dv, quieto, tq (segundos quieto)}
        const ronda = (pts, espera, off) => {
          const seg = pts.map((P, j) => { const Q = pts[(j + 1) % pts.length]; return Math.hypot(Q[0] - P[0], Q[1] - P[1]) / 0.9; });
          const T = seg.reduce((a, b) => a + b, 0) + espera * pts.length;
          let m = ((t + off) % T + T) % T;
          for (let j = 0; j < pts.length; j++) {
            const P = pts[j], Q = pts[(j + 1) % pts.length];
            if (m < espera) return { u: P[0], v: P[1], du: -P[0] * 0.3 + (Q[0] - P[0]) * 0.1, dv: -P[1] * 0.5, quieto: true, tq: m };
            m -= espera;
            if (m < seg[j]) { const x = m / seg[j]; return { u: P[0] + (Q[0] - P[0]) * x, v: P[1] + (Q[1] - P[1]) * x, du: Q[0] - P[0], dv: Q[1] - P[1], quieto: false, tq: 0 }; }
            m -= seg[j];
          }
          return { u: pts[0][0], v: pts[0][1], du: 1, dv: 0, quieto: true, tq: 0 };
        };
        const ponerTec = (fl, i, R, poseQ, poseA) => {
          const u = ENTRADA[0] + (R.u - ENTRADA[0]) * entra, v = ENTRADA[1] + (R.v - ENTRADA[1]) * entra, anda = entra < 1 && pr > 0 ? true : !R.quieto;
          const du = entra < 1 ? R.u - ENTRADA[0] : R.du, dv = entra < 1 ? R.v - ENTRADA[1] : R.dv, l = Math.hypot(du, dv) || 1;
          const [x, y] = W2(u, v), [dx, dy] = D2(du / l, dv / l);
          fl.poner(i, x, y, dx, dy, pr > 0 ? 1 : 0, 0, anda ? 0.9 : 0, { lev: enBanq(u, v) * s.K });
          return anda ? poseA : poseQ;
        };
        let flash = 0, flashP = null;
        if (s.flFoto) {
          const R = ronda(s.RUTA_FOTO, 3.2, s.hz(1, 80) * 10);
          // apunta al marcador más cercano
          if (R.quieto && s.marcas.length) { let mj = s.marcas[0], md = 1e9; for (const q of s.marcas) { const d = Math.hypot(q.u - R.u, q.v - R.v); if (d < md) { md = d; mj = q; } } R.du = mj.u - R.u; R.dv = mj.v - R.v; }
          s.pose.tec[0] = ponerTec(s.flFoto, 0, R, { nombre: "empujar", alto: 1.45 }, "caminar");
          s.flFoto.listo();
          if (R.quieto && entra >= 1 && pr > 0.4) for (const tf of [1.1, 2.3]) { const d = R.tq - tf; if (d >= 0 && d < 0.16) { flash = Math.max(flash, 1 - d / 0.16); const l = Math.hypot(R.du, R.dv) || 1; flashP = [R.u + 0.45 * R.du / l, R.v + 0.45 * R.dv / l]; } }
        }
        if (s.flTec) {
          let i = 0;
          if (s.NT >= 2) {   // el de los marcadores: se agacha junto a cada uno
            const pts = s.marcas.length ? s.marcas.map((q) => [q.u - 0.55, q.v + 0.2]) : [[-3, 0], [3, 0]];
            const R = ronda(pts, 4.5, s.hz(2, 81) * 10);
            if (R.quieto) { R.du = 1; R.dv = -0.3; }
            s.pose.tec[1] = ponerTec(s.flTec, i++, R, { nombre: "cuclillas", alto: 0.22 }, "caminar");
          }
          if (s.NT >= 4) {   // el de la mesa
            const R = { u: MESA[0], v: MESA[1] + 0.75, du: 0, dv: -1, quieto: true, tq: 0 };
            s.pose.tec[3] = ponerTec(s.flTec, i++, R, { nombre: "clasificar", mesa: 0.76 }, "caminar");
          }
          s.flTec.listo();
        }
        if (s.flTabla) {
          const R = ronda(s.RUTA_TABLA, 5.0, s.hz(3, 82) * 10);
          s.pose.tec[2] = ponerTec(s.flTabla, 0, R, { nombre: "empujar", alto: 1.1 }, { nombre: "empujar", alto: 1.1 });
          s.flTabla.listo();
        }
        vivo(flashP ? PT(flashP[0], flashP[1], 1.6) : [0, 0, 0], flash * (s.noche ? 1 : 0.85), 2);
        if (flashP) { const Q = PT(flashP[0], flashP[1], 0.03); s.flashSuelo.position.set(Q[0], Q[1], Q[2]); }
        s.flashSuelo.scale.setScalar(3.2 * M); s.flashSuelo.visible = flash > 0.01;
        s.flashSuelo.material.uniforms.uK.value = flash * (s.noche ? 0.55 : 0.3);
        ponerG(s.mesa, MESA[0], MESA[1], 0, 0, s3((pr - 0.15) / 0.2));
        s.marcas.forEach((q, j) => {
          const t0 = 0.35 + 0.5 * j / Math.max(1, s.marcas.length), k = s3((pr - t0) / 0.05);
          ponerG(q.m, q.u, q.v, 0, q.rot, k * (q.ban ? 1.15 : 1.35));
        });

        // ---- desviar: el agente de tránsito va a la esquina, pone los conos y los carros doblan
        const dv_ = s.transito ? F.desviar : 0;
        if (s.flTr) {
          const q = s3(dv_ / 0.3), u = 34 + (42.4 - 34) * q, v = -4.7 + (4.7 - 1.6) * q;
          const anda = q > 0 && q < 1, [x, y] = W2(u, v), [dx, dy] = D2(anda ? 1 : 0.9, anda ? 0.35 : 0.25 * Math.sin(0.4 * t));
          s.pose.tr[0] = anda ? "caminar" : dv_ > 0.5 ? "gesticular" : "de_pie";
          s.flTr.poner(0, x, y, dx, dy, dv_ > 0 ? 1 : 0, 0, anda ? 1.2 : 0, { lev: enBanq(u, v) * s.K });
          s.flTr.listo();
        }
        s.conosT.forEach((cq, i) => ponerG(cq.m, 40.0, cq.v, 0, 0, s3((dv_ - 0.2 - 0.07 * i) / 0.06)));
        // los carros: estacionados, los que pasan por la calle de la esquina y los que doblan (desviados)
        const fc = s.flCar;
        const PARQ = [[-34, -3.1, 1], [-41, -3.1, 1], [22, 3.1, -1], [30, -3.1, 1]];
        PARQ.forEach(([u, v, d], i) => { const [x, y] = W2(u, v), [dx, dy] = D2(d, 0); fc.poner(i, x, y, dx, dy, 1, 0, 0); });
        for (let i = 0; i < s.NCX; i++) {   // la calle que cruza: uno en cada sentido
          const dir = i ? 1 : -1, L = 40, vel = 6.5, sd = ((t * vel + s.hz(i, 83) * L) % L + L) % L;
          const v = dir > 0 ? -20 + sd : 20 - sd, u = dir > 0 ? 47 : 43, kk = s3((Math.min(sd, L - sd)) / 3);
          const [x, y] = W2(u, v), [dx, dy] = D2(0, dir);
          fc.poner(s.NCP + i, x, y, dx, dy, Math.abs(v) < V1 + 0.5 ? kk : 0, 0, vel);
        }
        for (let i = 0; i < s.NCD; i++) {   // vienen por la calle desde la esquina de allá, ven los conos y doblan
          const Lr = 13.5, La = Math.PI / 2 * 2.5, Lc = 13.5, Lt = Lr + La + Lc, T = 7.5, vel = Lt / T;
          const sd = (((t + i * T * 0.5 + s.hz(i, 84) * 2) % T) + T) % T * vel;
          let u, v, du, dv;
          if (sd < Lr) { u = 63 - sd; v = 2.0; du = -1; dv = 0; }
          else if (sd < Lr + La) { const a = (sd - Lr) / 2.5; u = 49.5 - 2.5 * Math.sin(a); v = 4.5 - 2.5 * Math.cos(a); du = -Math.cos(a); dv = Math.sin(a); }
          else { u = 47; v = 4.5 + (sd - Lr - La); du = 0; dv = 1; }
          const kk = s3(Math.min(sd, Lt - sd) / 3) * s3((dv_ - 0.5) / 0.2), [x, y] = W2(u, v), [dx, dy] = D2(du, dv);
          fc.poner(s.NCP + s.NCX + i, x, y, dx, dy, v < V1 + 0.5 && u < U1 + 1 ? kk : 0, sd < Lr && sd > Lr - 4 ? 0.8 : 0, vel);
        }
        fc.listo();
        s.gV.attributes.position.needsUpdate = true; s.gV.attributes.aK.needsUpdate = true;
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
