// Pieza «manglarcosta» (ficha: manglarcosta.json; reglas: scripts/maqueta_tipos/manglarcosta.py): un ESQUEMA GENÉRICO de la
// costa del Pacífico con su manglar, sin lugar real, sin texto, sin marcas. Centrada en `lugar` (el BORDE del manglar) y
// orientada por `rumbo` (u: del mar hacia tierra; v: a su izquierda). Todo en METROS × `tamano`.
// La disposición verificada (visual-orilla-h01/h02): MAR → PLAYA de arena negra → BARRA estrecha con la ALDEA (casas
// aisladas y dispersas, genéricas) → ESTERO (canal turbio, con su bocabarra a un lado) → MANGLAR en la otra orilla del canal
// (tramos densos con huecos en el borde; rojo con raíces zancudas, blanco de tronco limpio, negro con neumatóforos y
// botoncillo hacia tierra, el orden del INAB) → TIERRA FIRME.
// - LA MAREA (fase «marea», que manda: ctx.faseEscrita; si no, el parámetro): el nivel del estero y del mar sube y baja
//   (ilustrativo, sin cota); con marea baja queda al aire el lodo del borde y la costra clara de las raíces.
// - EL OLEAJE (fase «oleaje»): olas chicas (H < 0.7 m) que cruzan el estero y se meten entre las raíces; su altura baja
//   PAREJA, tramo a tramo: exp(−κ·d), con la pérdida en 100 m de 13 % (densidad 0) a 66 % (densidad 1) (mecanismo-h01), y se
//   acaba donde se acaba el agua. Su línea de espuma se apaga con ella. La rompiente del mar está siempre.
// - ABRIR (fase «abrir»): las copas de una faja de 36 m (lugar «corte») se desvanecen: se ven raíces, agua y ola desde arriba.
// - CON VIDA (todo función de t): rompiente que sube por la playa, cayucos que reman y se mecen, flotadores del trasmallo que
//   suben con la ola, una lancha de fibra que navega lejos con su estela, pescadores y vecinos (personajes de la biblioteca)
//   que caminan por la barra y la playa. De noche (ES.noche): ventanas encendidas y la luz de la lancha.
// Publica MAQ.MANGLARCOSTA = {suelo, nivel, kappa, olaEstero, piezas[id]: {marea, oleaje, abrir, nivel}}. Sin colores escritos.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const BW = 70, UT = 160, LV = 300, LVT = 420, VB0 = 170, VB1 = 215, ZL = 0.12, ZA = 0.8, ZM0 = 0.22, ZM1 = 0.9, ZE = 0.03, ZB = 2.22;
  const H_MUELLE = 1.35, MUELLE_V = -12, MUELLE_L = 15, MUELLE_W = 1.7, ZC = 18;
  // los cangrejeros: [u, v, hacia du, hacia dv] (el primero es el lugar «cangrejera»; lo mismo que manglarcosta.py)
  const CANG = [[-0.2, -2.0, 1, -0.35], [0.5, -10.2, 1, 0.4], [-0.4, 3.8, 1, -0.2]];
  // el oleaje del estero: largo de onda ≈ 5.2 m, periodo 2.6 s, amplitud AE (con oleaje 1: de cresta a valle 2·AE = 0.54 m)
  const KE = TAU / 5.2, WE = TAU / 2.6, AE = 0.27;
  // la rompiente del mar: largo ≈ 16 m, periodo 5.5 s
  const KS = TAU / 16, WS = TAU / 5.5;
  const sv = (x) => { const s = Math.max(0, Math.min(1, x)); return s * s * (3 - 2 * s); };
  const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const bocaK = (v, boca) => {
    if (!boca || v < VB0 - 14 || v > VB1 + 14) return 1;
    if (v < VB0) return 1 - sv((v - (VB0 - 14)) / 14);
    if (v > VB1) return sv((v - VB1) / 14);
    return 0;
  };
  const nivel = (m) => ZL + ZA * cl(m);
  // el suelo de la pieza (m sobre el del mundo): lo mismo que manglarcosta.py
  const suelo = (u, v, We, F, boca) => {
    const UO = -We - BW;
    if (u < -We) {
      const x = u - UO;
      let hb;
      if (x < 0) hb = Math.max(ZE, ZL + 0.045 * x);
      else if (x < 26) hb = ZL + (ZB - ZL) * sv(x / 26);
      else if (x < 56) hb = ZB + 0.1 * Math.sin(0.21 * x) * Math.sin(0.037 * v);
      else hb = ZB - (ZB - ZE) * sv((x - 56) / 14);
      return ZE + (Math.max(ZE, hb) - ZE) * bocaK(v, boca);
    }
    if (u < -3) return ZE;
    if (u < 0) return ZE + (ZM0 - ZE) * sv((u + 3) / 3);
    if (u <= F) { const q = u / F; return ZM0 + (ZM1 - ZM0) * Math.pow(q, 1.3) + 0.04 * Math.sin(0.13 * u + 0.07 * v) * Math.sin(0.05 * v); }
    return ZM1 + 0.6 * sv((u - F) / 14) + 0.12 * Math.sin(0.03 * u) * Math.sin(0.021 * v);
  };
  // cuánto frena el bosque: pérdida de altura en 100 m de 13 % (densidad 0) a 66 % (densidad 1), pareja (exponencial)
  const kappa = (dens) => -Math.log(1 - (0.13 + 0.53 * cl(dens))) / 100;
  // la ola del estero en (u, v): [h (m), dh/du] con su envolvente; `env` 0–1 (la cuenta la pone quien llama)
  const olaEstero = (u, v, t, A, env) => {
    const ph = KE * (u + 1.2 * Math.sin(0.021 * v)) - WE * t, s = 0.5 + 0.5 * Math.sin(ph);
    return [A * env * (2 * s * s - 0.75), 2 * A * env * s * Math.cos(ph) * KE, s];
  };
  const PUB = MAQ.MANGLARCOSTA = { suelo, nivel, kappa, olaEstero, constantes: { BW, LV, VB0, VB1, ZL, ZA, H_MUELLE, MUELLE_V, MUELLE_L }, piezas: {} };

  MAQ.PIEZAS.manglarcosta = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const cTA = lin(COL.tierra_alta), cTM = lin(COL.tierra_media), cCosta = lin(COL.costa);
      const lumi = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
      const aLum = (c, L) => { const l = lumi(c); return l > 1e-5 ? c.multiplyScalar(L / l) : c; };
      // ---- los tonos (todos del estilo)
      const cArena = aLum(lin(COL.linea).lerp(cTA, 0.3).lerp(tonos.asfalto, 0.3), oscuro ? 0.075 : 0.06);
      const cArenaC = cArena.clone().lerp(tonos.arena, 0.12).multiplyScalar(1.3), cMojada = cArena.clone().multiplyScalar(0.62).lerp(tonos.agua, 0.1);
      const cZacate = tonos.verde.clone().lerp(tonos.arena, 0.35).multiplyScalar(0.7);
      const cLodo = aLum(cTM.clone().lerp(tonos.asfalto, 0.45).lerp(cTA, 0.2), oscuro ? 0.06 : 0.05), cLodoM = cLodo.clone().multiplyScalar(0.7).lerp(tonos.agua, 0.08);
      const cHojas = cLodo.clone().lerp(cTA, 0.3).multiplyScalar(1.2);
      const cPasto = tonos.verde.clone().lerp(tonos.campo2, 0.35).multiplyScalar(0.85), cPasto2 = cPasto.clone().lerp(tonos.arena, 0.25);
      const cRojoC = tonos.verde.clone().lerp(tonos.asfalto, 0.22).multiplyScalar(0.62), cBlancoC = tonos.verde.clone().lerp(tonos.campo2, 0.4).multiplyScalar(0.82);
      const cNegroC = tonos.verde.clone().lerp(tonos.muro, 0.16).lerp(tonos.asfalto, 0.15).multiplyScalar(0.58), cBotonC = tonos.verde.clone().lerp(tonos.campo2, 0.55).lerp(tonos.arena, 0.15).multiplyScalar(0.72);
      const cArbol = tonos.verde.clone().multiplyScalar(0.78);
      const cCorteza = cTA.clone().lerp(tonos.asfalto, 0.45).multiplyScalar(0.72), cRaiz = cCorteza.clone().lerp(cTM, 0.25).multiplyScalar(1.05);
      const cCostra = tonos.muro.clone().lerp(tonos.arena, 0.4).lerp(cTA, 0.15).multiplyScalar(0.82);
      const cBlancoT = cCorteza.clone().lerp(tonos.muro, 0.3), cNegroT = cCorteza.clone().multiplyScalar(0.7);
      const cProp = tonos.verde.clone().lerp(cTA, 0.45).multiplyScalar(0.75), cNeumo = cCorteza.clone().lerp(tonos.muro, 0.25);
      const cMadera = cTA.clone().lerp(tonos.arena, 0.45).multiplyScalar(0.72), cMaderaO = cMadera.clone().multiplyScalar(0.7), cMaderaG = cMadera.clone().lerp(tonos.muro, 0.35);
      const MUROS = [tonos.muro.clone(), tonos.muro.clone().lerp(tonos.arena, 0.35), tonos.muro.clone().lerp(tonos.secundario, 0.22), tonos.muro.clone().lerp(cTM, 0.3)].map((c) => c.multiplyScalar(0.95));
      const TECHOS = [tonos.techo.clone(), tonos.asfalto.clone().lerp(tonos.muro, 0.45), tonos.arena.clone().lerp(cTA, 0.3).multiplyScalar(0.85)];
      const cPuerta = cTA.clone().lerp(tonos.asfalto, 0.5).multiplyScalar(0.55);
      const cVentana = noche ? lin(COL.luces) : tonos.asfalto.clone().multiplyScalar(0.35).lerp(tonos.agua, 0.1);
      const cRed = tonos.asfalto.clone().lerp(tonos.agua, 0.35).lerp(tonos.verde, 0.15).multiplyScalar(0.7), cFlot = tonos.secundario.clone().lerp(tonos.muro, 0.35);
      const cCasco = tonos.muro.clone().lerp(cCosta, 0.15), cFranja = tonos.secundario.clone().multiplyScalar(0.9), cInterior = cCasco.clone().multiplyScalar(0.78), cMotor = tonos.asfalto.clone().multiplyScalar(0.6);
      const cBlanco = [lin(COL.linea), cCosta.clone(), tonos.muro.clone()].reduce((a, b) => (lumi(b) > lumi(a) ? b : a));
      const cEsp = cBlanco.clone().lerp(cCosta, 0.2);
      const cEst = tonos.agua.clone().lerp(tonos.verde, 0.35).lerp(tonos.arena, 0.22).multiplyScalar(noche ? 0.85 : 0.72);
      const cOrilla = tonos.agua.clone().lerp(tonos.verde, 0.3).lerp(tonos.muro, 0.12).multiplyScalar(noche ? 0.9 : 0.78);
      const cMedio = tonos.agua.clone().lerp(tonos.arena, noche ? 0 : 0.08).multiplyScalar(noche ? 0.8 : 0.68);
      const cProf = tonos.agua.clone().lerp(tonos.asfalto, 0.18).lerp(tonos.arena, noche ? 0 : 0.1).multiplyScalar(noche ? 0.55 : 0.5);
      const cFondo = lin(COL.fondo2 || COL.fondo).lerp(lin(COL.fondo), 0.5);
      const cHoriz = noche ? cMar0().lerp(cFondo, 0.45).multiplyScalar(0.85) : cMar0().lerp(tonos.arena, 0.18).multiplyScalar(0.62);
      function cMar0() { return tonos.agua.clone().multiplyScalar(0.8); }
      // LECTURA (parámetro `lectura`): las zancudas del borde, más oscuras que el agua del estero; las redes, claras sobre la arena negra
      const cRaizO = aLum(cRaiz.clone().lerp(tonos.asfalto, 0.35), Math.min(lumi(cRaiz) * 0.7, lumi(cEst) * 0.5));
      const cRedC = cBlanco.clone().lerp(tonos.muro, 0.3).lerp(tonos.agua, 0.12).multiplyScalar(0.78), cCuerda = cFlot.clone().lerp(cBlanco, 0.25);

      // ---- un acumulador con arreglos tipados (posición, color y, si hace falta, luz)
      const crecer = (arr, need) => { let L = arr.length; while (L < need) L *= 2; const b = new arr.constructor(L); b.set(arr); return b; };
      const Acc = (luz) => ({ P: new Float32Array(3 * 4096), C: new Float32Array(3 * 4096), L: luz ? new Float32Array(4096) : null, I: new Uint32Array(8192), n: 0, m: 0 });
      const vt = (a, x, y, z, r, g, b, l, lz) => {
        if ((a.n + 1) * 3 > a.P.length) { a.P = crecer(a.P, (a.n + 1) * 3); a.C = crecer(a.C, (a.n + 1) * 3); if (a.L) a.L = crecer(a.L, a.n + 1); }
        const j = a.n * 3; a.P[j] = x; a.P[j + 1] = y; a.P[j + 2] = z; a.C[j] = r * l; a.C[j + 1] = g * l; a.C[j + 2] = b * l;
        if (a.L) a.L[a.n] = lz || 0;
        return a.n++;
      };
      const tr = (a, i, j, k) => { if (a.m + 3 > a.I.length) a.I = crecer(a.I, a.m + 3); a.I[a.m++] = i; a.I[a.m++] = j; a.I[a.m++] = k; };
      const geoAcc = (a) => {
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.BufferAttribute(a.P.slice(0, a.n * 3), 3));
        g.setAttribute("color", new THREE.BufferAttribute(a.C.slice(0, a.n * 3), 3));
        if (a.L) g.setAttribute("aLuz", new THREE.BufferAttribute(a.L.slice(0, a.n), 1));
        g.setIndex(new THREE.BufferAttribute(a.I.slice(0, a.m), 1));
        return g;
      };
      // una cara de 4 puntos (three) con su luz horneada; ref: hacia dónde es «afuera»
      const q4 = (a, P, c, ref, lz) => {
        const [A0, B, , D] = P, e1 = [B[0] - A0[0], B[1] - A0[1], B[2] - A0[2]], e2 = [D[0] - A0[0], D[1] - A0[1], D[2] - A0[2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
        if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const l = sombra(nx, ny, nz), q = a.n;
        for (const v of P) vt(a, v[0], v[1], v[2], c.r, c.g, c.b, l, lz);
        tr(a, q, q + 1, q + 2); tr(a, q, q + 2, q + 3);
      };
      const t3 = (a, P, c, ref) => {
        const e1 = [P[1][0] - P[0][0], P[1][1] - P[0][1], P[1][2] - P[0][2]], e2 = [P[2][0] - P[0][0], P[2][1] - P[0][1], P[2][2] - P[0][2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
        if (ref && nx * ref[0] + ny * ref[1] + nz * ref[2] < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const l = sombra(nx, ny, nz), q = a.n;
        for (const v of P) vt(a, v[0], v[1], v[2], c.r, c.g, c.b, l);
        tr(a, q, q + 1, q + 2);
      };
      // un tubo por una polilínea (three), con anillos compartidos; colf(i, P) → el color del anillo
      const tubo = (a, pts, r0, r1, lados, colf) => {
        const n = pts.length, base = a.n; let p1 = null;
        for (let i = 0; i < n; i++) {
          const A0 = pts[Math.max(0, i - 1)], B0 = pts[Math.min(n - 1, i + 1)];
          let tx = B0[0] - A0[0], ty = B0[1] - A0[1], tz = B0[2] - A0[2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
          let ax, ay, az;
          if (p1) { const d = p1[0] * tx + p1[1] * ty + p1[2] * tz; ax = p1[0] - d * tx; ay = p1[1] - d * ty; az = p1[2] - d * tz; }
          else if (Math.abs(ty) < 0.9) { ax = tz; ay = 0; az = -tx; } else { ax = 1 - tx * tx; ay = -tx * ty; az = -tx * tz; }
          const al = Math.hypot(ax, ay, az) || 1; ax /= al; ay /= al; az /= al; p1 = [ax, ay, az];
          const bx = ty * az - tz * ay, by = tz * ax - tx * az, bz = tx * ay - ty * ax;
          const r = r0 + (r1 - r0) * i / Math.max(1, n - 1), c = colf(i, pts[i]);
          for (let k = 0; k < lados; k++) {
            const an = TAU * k / lados, cs = Math.cos(an), sn = Math.sin(an), nx = cs * ax + sn * bx, ny = cs * ay + sn * by, nz = cs * az + sn * bz;
            vt(a, pts[i][0] + nx * r, pts[i][1] + ny * r, pts[i][2] + nz * r, c.r, c.g, c.b, sombra(nx, ny, nz));
          }
        }
        for (let i = 0; i < n - 1; i++) for (let k = 0; k < lados; k++) { const k2 = (k + 1) % lados, q = base + i * lados; tr(a, q + k, q + k2, q + lados + k2); tr(a, q + k, q + lados + k2, q + lados + k); }
      };
      // una copa grumosa (esfera de paralelos y meridianos, indexada): más oscura por abajo
      const bola = (a, C, rx, ry, rz, col, colAb, sem, nm = 9, np = 6) => {
        const base = a.n;
        for (let i = 0; i <= np; i++) {
          const th = Math.PI * i / np;
          for (let j = 0; j <= nm; j++) {
            const ph = TAU * j / nm, jj = j % nm, k = (i > 0 && i < np) ? 1 + 0.32 * (hash(sem * 131 + i * 17 + jj, 9) - 0.5) : 1;
            const nx = Math.sin(th) * Math.cos(ph), ny = Math.cos(th), nz = Math.sin(th) * Math.sin(ph);
            const w = cl(0.55 - ny * 0.9), l = sombra(nx, ny, nz) * (0.86 + 0.2 * hash(sem * 7 + i * 31 + jj, 11));
            vt(a, C[0] + rx * nx * k, C[1] + ry * ny * k, C[2] + rz * nz * k, col.r + (colAb.r - col.r) * w, col.g + (colAb.g - col.g) * w, col.b + (colAb.b - col.b) * w, l);
          }
        }
        for (let i = 0; i < np; i++) for (let j = 0; j < nm; j++) { const a0 = base + i * (nm + 1) + j, b0 = a0 + nm + 1; tr(a, a0, b0, b0 + 1); tr(a, a0, b0 + 1, a0 + 1); }
      };

      const out = piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K, lec = cl(+p.lectura || 0);
        const cRz = cRaiz.clone().lerp(cRaizO, lec), cRedP = cRed.clone().lerp(cRedC, lec);
        const pies = [];   // los pies de las zancudas del borde (u, v): ahí la ola deja su collar de espuma (con lectura)
        const We = cl(+p.ancho_estero_m || 45, 25, 100), F = cl(+p.ancho_franja_m || 90, 30, 200), dens = cl(+p.densidad_raices), boca = p.boca !== false;
        const UO = -We - BW, kap = kappa(dens);
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = (p.semilla | 0) * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const base0 = ctx.suelo ? ctx.suelo(p.x, p.y) : ctx.altura(p.x, p.y);
        const W = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, h) => { const [x, y] = W(u, v); return [x, base0 + h * M, -y]; };
        const dirW = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const U3 = [ux, 0, -uy], V3 = [-uy, 0, -ux];
        const sl = (u, v) => suelo(u, v, We, F, boca);
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const mats = [];
        const poner = (a, op, orden) => { if (!a.m) return null; const mat = malla.material(op || {}); const m = new THREE.Mesh(geoAcc(a), mat); m.frustumCulled = false; m.renderOrder = orden || 3; scene.add(m); mats.push(mat); return m; };
        const vDe = (x, VM) => VM * x * (0.45 + 0.55 * x * x);
        const levRef = nivel(0.5);

        // ================= EL SUELO: playa y barra de arena negra, fondo del estero, lodo del manglar, tierra firme
        const colSuelo = (u, v, h) => {
          const n = ruido(u, v, 7, 1), g = ruido(u, v, 1.8, 2), m = ruido(u * 0.7, v, 22, 3);
          if (u < -We) {
            const x = u - UO;
            if (h < ZL + ZA + 0.05 && x < 30) return cMojada.clone().lerp(cArena, sv((h - ZL - ZA * 0.6) / (ZA * 0.5))).multiplyScalar(0.92 + 0.12 * g);
            let c = cArena.clone().lerp(cArenaC, cl((n - 0.45) * 1.4, 0, 0.7));
            // la cresta de la barra: arena seca con manchas de zacate ralo (genérico)
            if (x > 24 && x < 62) c.lerp(cZacate, cl((m - 0.5) * 2.2, 0, 0.75) * sv((x - 24) / 6) * (1 - sv((x - 56) / 6)));
            if (h < ZL + ZA + 0.1) c.lerp(cLodoM, 0.5);
            return c.multiplyScalar(0.9 + 0.14 * g);
          }
          if (u < 0) return cLodoM.clone().multiplyScalar(0.85 + 0.2 * g);
          if (u <= F + 4) {
            const q = u / F, seco = sv((h - ZL - ZA - 0.02) / 0.15);
            return cLodoM.clone().lerp(cLodo, 0.4 + 0.6 * q).lerp(cHojas, 0.35 * cl((n - 0.4) * 2) * q).lerp(cPasto2, 0.5 * seco * sv((q - 0.85) / 0.15)).multiplyScalar((0.62 + 0.38 * sv(1 - q * 3)) * (0.88 + 0.2 * g));
          }
          return cPasto.clone().lerp(cPasto2, cl((n - 0.4) * 1.6, 0, 0.7)).lerp(cHojas, 0.4 * (1 - sv((u - F) / 10))).multiplyScalar(0.9 + 0.15 * g);
        };
        {
          const a = Acc(false), us = [];
          const pushU = (u0, u1, du) => { for (let u = u0; u < u1 - 1e-6; u += du) us.push(u); };
          pushU(UO - 30, UO - 4, 6.5); pushU(UO - 4, UO + 30, 1); pushU(UO + 30, -We - 16, 2); pushU(-We - 16, -We + 1, 1);
          pushU(-We + 1, -4, 5); pushU(-4, 2, 0.75); pushU(2, F, 1.5); pushU(F, F + 18, 2); pushU(F + 18, F + UT + 0.01, 6); us.push(F + UT);
          const NV = 260, vs = Array.from({ length: NV + 1 }, (_, j) => vDe(2 * j / NV - 1, LVT));
          const NC = vs.length;
          for (const u of us) for (const v of vs) {
            const h = sl(u, v), c = colSuelo(u, v, h), P = E(u, v, h);
            const dhu = (sl(u + 0.5, v) - sl(u - 0.5, v)), dhv = (sl(u, v + 0.5) - sl(u, v - 0.5));
            const nx = -dhu * U3[0] - dhv * V3[0], nz = -dhu * U3[2] - dhv * V3[2], nn = Math.hypot(nx, 1, nz);
            vt(a, P[0], P[1], P[2], c.r, c.g, c.b, sombra(nx / nn, 1 / nn, nz / nn));
          }
          for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < NC - 1; j++) { const q = i * NC + j, b = q + NC; tr(a, q, b, b + 1); tr(a, q, b + 1, q + 1); }
          poner(a, { textura: 0.35 }, 1);
        }

        // ================= EL MAR LEJANO (quieto; sube despacio mar adentro para que el horizonte se funda con el cielo)
        const U40 = UO - 40, D0 = 120, PM = 0.075, C2 = 1.2e-5;
        const hMar = (u) => { const d = Math.max(0, U40 - u); return (d < D0 ? PM * d * d / (2 * D0) : PM * (d - D0 / 2)) + C2 * d * d; };
        const colMar = (u, v) => { const d = Math.max(0, UO - u);
          return cOrilla.clone().lerp(cMedio, sv(d / 14)).lerp(cProf, sv((d - 10) / 90)).lerp(cHoriz, sv((d - 160) / 620))
            .multiplyScalar((noche ? 1 : 0.72) * (0.95 + 0.07 * ruido(u, v, 30, 130))); };
        const marF = Acc(false), lMar = sombra(0, 1, 0);
        const marRed = (u0, u1, v0, v1, cu, cv, dh) => {
          const nu = Math.max(1, Math.round((u1 - u0) / cu)), nv = Math.max(1, Math.round((v1 - v0) / cv)), q0 = marF.n;
          for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const uu = u0 + (u1 - u0) * i / nu, vv = v0 + (v1 - v0) * j / nv, P = E(uu, vv, levRef + hMar(uu) - (dh || 0)), c = colMar(uu, vv);
            vt(marF, P[0], P[1], P[2], c.r, c.g, c.b, lMar); }
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a0 = q0 + i * (nv + 1) + j, b = a0 + nv + 1; tr(marF, a0, b, b + 1); tr(marF, a0, b + 1, a0 + 1); }
        };
        const UW0 = UO - 110, VM = LVT + 60;
        marRed(UO - 400, UW0 + 8, -1400, 1400, 10, 20, 0.06);
        marRed(UO - 4200, UO - 400, -4200, 4200, 150, 300);
        marRed(UO - 9000, UO - 4200, -16000, 16000, 400, 1000);
        for (const [v0, v1] of [[-16000, -4200], [4200, 16000]]) marRed(UO - 4200, UO - 400, v0, v1, 300, 1000);
        for (const [v0, v1] of [[-16000, -1400], [1400, 16000]]) marRed(UO - 400, UO + 0.6, v0, v1, 40, 1000);
        for (const [v0, v1] of [[-1400, -VM + 2], [VM - 2, 1400]]) marRed(UW0, UO + 2, v0, v1, 6, 40);
        const mMarF = poner(marF, { desfase: 1 }, 1);

        // ================= las superficies de agua que se mueven (una red que se rehace cada cuadro)
        const red = (uList, vList, op, orden) => {
          const NU = uList.length, NVv = vList.length, n = NU * NVv, g = new THREE.BufferGeometry();
          const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), idx = new Uint32Array((NU - 1) * (NVv - 1) * 6);
          let k = 0;
          for (let i = 0; i < NU - 1; i++) for (let j = 0; j < NVv - 1; j++) { const a0 = i * NVv + j, b = a0 + NVv; idx[k++] = a0; idx[k++] = b; idx[k++] = b + 1; idx[k++] = a0; idx[k++] = b + 1; idx[k++] = a0 + 1; }
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
          const XY = new Float32Array(n * 2), G = new Float32Array(n), NZ = new Float32Array(n);
          for (let i = 0; i < NU; i++) for (let j = 0; j < NVv; j++) { const q = i * NVv + j, [x, y] = W(uList[i], vList[j]); XY[q * 2] = x; XY[q * 2 + 1] = -y; G[q] = sl(uList[i], vList[j]); NZ[q] = ruido(uList[i], vList[j], 4, 77); }
          const mat = malla.material(op); mats.push(mat); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m);
          return { g, pos, col, NU, NVv, us: uList, vs: vList, XY, G, NZ, m };
        };
        // la rompiente: de 110 m mar adentro hasta la orilla (y por la bocabarra hasta el estero)
        const usM = []; for (let u = UW0; u < UO - 30; u += 4) usM.push(u); for (let u = UO - 30; u < UO + 14; u += 0.8) usM.push(u); for (let u = UO + 14; u <= -We + 2.01; u += 3) usM.push(u);
        const vsM = Array.from({ length: 191 }, (_, j) => vDe(2 * j / 190 - 1, VM));
        const rMar = red(usM, vsM, { desfase: 1 }, 2);
        // el estero y el agua entre las raíces
        const usE = []; for (let u = -We - 3; u < -6; u += 1.1) usE.push(u); for (let u = -6; u <= F + 2.01; u += 0.8) usE.push(u);
        const vsE = Array.from({ length: 181 }, (_, j) => vDe(2 * j / 180 - 1, LVT));
        const rEst = red(usE, vsE, { desfase: 1 }, 2);
        // por cada vértice del estero: la envolvente de la ola (entra por el lado del canal y baja pareja dentro del bosque) y la sombra
        const ENV = new Float32Array(rEst.NU * rEst.NVv), SOMB = new Float32Array(rEst.NU * rEst.NVv);
        for (let i = 0; i < rEst.NU; i++) for (let j = 0; j < rEst.NVv; j++) {
          const u = usE[i], q = i * rEst.NVv + j;
          ENV[q] = u < 0 ? sv((u + We - 1) / 8) : Math.exp(-kap * u);
          SOMB[q] = 1 - 0.45 * sv((u + 1) / 6);
        }

        // ================= EL MANGLAR
        const accT = Acc(false), accC = Acc(false), accCC = Acc(false), accN = Acc(false);
        // LOS CANGREJEROS (parámetro `cangrejeros`, visual-manglar-h06): quien saca cangrejo a mano en el barro, entre las
        // zancudas del borde, de cara a las raíces, con su canasto al lado. Mismos lugares que publica manglarcosta.py.
        const CJ = CANG.slice(0, cl(p.cangrejeros | 0, 0, 3)).map((c, i) => ({ lugar: c.slice(0, 2), mira: c.slice(2, 4), i }));
        const levAlta = ZL + ZA;
        // la costra clara solo en lo que la marea deja al aire; con lectura, la raíz se queda oscura y la costra se aclara menos
        const colRaiz = (base) => (i, P) => { const h = (P[1] - base0) / M; if (h < levAlta * 0.92) { const k = (0.55 + 0.45 * hash(Math.floor(P[0] * 3.1) * 977 + Math.floor(P[2] * 2.7), 5)) * (1 - 0.6 * lec); return base.clone().lerp(cCostra, k); } return base; };
        const arco = (u0, v0, h0, u1, v1, h1, alto, n) => {   // un arco (bezier cuadrático) de (u0, v0, h0) a (u1, v1, h1), con su lomo a `alto`
          const pm = [(u0 + u1) / 2 + (u1 - u0) * -0.15, (v0 + v1) / 2 + (v1 - v0) * -0.15, Math.max(h0, h1) + alto], pts = [];
          for (let i = 0; i <= n; i++) { const s = i / n, a = (1 - s) * (1 - s), b = 2 * s * (1 - s), c = s * s;
            pts.push(E(a * u0 + b * pm[0] + c * u1, a * v0 + b * pm[1] + c * v1, a * h0 + b * pm[2] + c * h1)); }
          return pts;
        };
        const copas = (aC, u0, v0, base, H, nb, rr, col, colAb, s) => {
          for (let b = 0; b < nb; b++) {
            const an = TAU * (b / nb + hz(s, 40 + b) * 0.3), rd = b === 0 ? 0 : rr * (0.55 + 0.5 * hz(s, 50 + b));
            const R = rr * (0.75 + 0.45 * hz(s, 60 + b)), hc = base + H * (0.74 + 0.16 * hz(s, 70 + b));
            bola(aC, E(u0 + Math.cos(an) * rd, v0 + Math.sin(an) * rd, hc), R * M, R * (0.6 + 0.15 * hz(s, 80 + b)) * M, R * M, col, colAb, s * 13 + b);
          }
        };
        const mangleRojo = (u0, v0, s, detalle, heroe) => {
          // kb: cuánto pesa la lectura en este árbol (todo en el borde, la mitad al fondo de la franja roja): zancos más altos,
          // más abiertos, más gruesos y más oscuros; el número de raíces no cambia (la densidad es la de siempre)
          const kb = lec * (1 - 0.5 * sv((u0 - 8) / 20));
          const g = sl(u0, v0), H = heroe ? 10 : 6.5 + 4 * hz(s, 1), hb = g + 1.5 + 1.0 * hz(s, 2) + 0.7 * kb;
          const lu = (hz(s, 3) - 0.5) * 0.6, lv = (hz(s, 4) - 0.5) * 0.6, top = g + 0.55 * H, corte = Math.abs(v0) < ZC;
          const aC = corte ? accCC : accC;
          // el tronco: nace arriba del lodo, sostenido por las raíces
          tubo(accT, [E(u0, v0, hb - 0.4), E(u0 + lu * 0.5, v0 + lv * 0.5, (hb + top) / 2), E(u0 + lu, v0 + lv, top)], 0.17 * (1 + 0.3 * kb) * M, 0.11 * M, kb > 0.3 ? 9 : 7, () => cCorteza);
          const cRzA = cRaiz.clone().lerp(cRaizO, kb), gr = 1 + 0.9 * kb, ld = kb > 0.3 ? 7 : 5;
          if (detalle) {
            const nR = Math.round((heroe ? 9 : 6) + 9 * dens);
            for (let k = 0; k < nR; k++) {
              const an = TAU * (k + 0.5 * hz(s, 10 + k)) / nR, rO = 1.3 + 1.3 * hz(s, 20 + k) + (heroe ? 0.4 : 0) + 0.9 * kb, hs = hb - 0.25 + 1.1 * hz(s, 30 + k);
              const fr = (hs - (hb - 0.4)) / Math.max(0.1, top - hb), su = u0 + lu * fr * 0.5, svv = v0 + lv * fr * 0.5;
              const eu = u0 + Math.cos(an) * rO, ev = v0 + Math.sin(an) * rO, ge = sl(eu, ev) - 0.15;
              const pts = arco(su + Math.cos(an) * 0.1, svv + Math.sin(an) * 0.1, hs, eu, ev, ge, 0.35 + 0.3 * hz(s, 35 + k) + 0.35 * kb, kb > 0.3 ? 9 : 6);
              tubo(accT, pts, 0.065 * gr * M, 0.04 * gr * M, ld, colRaiz(cRzA));
              if (kb > 0.05 && u0 < 16 && eu > -3) pies.push([eu, ev, 0.3 + 0.12 * gr]);
              if (dens > 0.25 && hz(s, 90 + k) < 0.3 + 0.4 * dens) {   // raíz de segundo orden: sale del arco y llega más lejos
                const P = pts[3], hm = (P[1] - base0) / M, mu = u0 + Math.cos(an) * rO * 0.55, mv = v0 + Math.sin(an) * rO * 0.55;
                const a2 = an + (hz(s, 95 + k) - 0.5) * 0.9, r2 = rO + 0.7 + 0.8 * hz(s, 97 + k), fu = u0 + Math.cos(a2) * r2, fv = v0 + Math.sin(a2) * r2;
                tubo(accT, arco(mu, mv, hm, fu, fv, sl(fu, fv) - 0.15, 0.25 + 0.2 * kb, kb > 0.3 ? 6 : 4), 0.042 * (1 + 0.7 * kb) * M, 0.03 * (1 + 0.7 * kb) * M, kb > 0.3 ? 6 : 4, colRaiz(cRzA));
                if (kb > 0.05 && u0 < 16 && fu > -3) pies.push([fu, fv, 0.25 + 0.1 * gr]);
              }
            }
          }
          // ramas a las copas y raíces aéreas que bajan desde ellas hasta el lodo
          const nr = 4, rr = heroe ? 2.4 : 1.7 + 0.6 * hz(s, 5);
          for (let b = 0; b < nr; b++) {
            const an = TAU * (b + hz(s, 110 + b)) / nr, rd = rr * (0.5 + 0.35 * hz(s, 120 + b)), hc = g + H * (0.72 + 0.1 * hz(s, 130 + b));
            const bu = u0 + lu + Math.cos(an) * rd, bv = v0 + lv + Math.sin(an) * rd;
            tubo(accT, [E(u0 + lu, v0 + lv, top - 0.2), E(u0 + lu + Math.cos(an) * rd * 0.5, v0 + lv + Math.sin(an) * rd * 0.5, (top + hc) / 2 + 0.2), E(bu, bv, hc)], 0.08 * M, 0.045 * M, 5, () => cCorteza);
            if (detalle && b < 2 + Math.round(dens) && hz(s, 140 + b) < 0.4 + 0.5 * dens) {
              const hu = u0 + lu + Math.cos(an) * rd * 0.75, hv = v0 + lv + Math.sin(an) * rd * 0.75, h1 = (top + hc) / 2 + 0.15, eg = sl(hu * 1.0 + Math.cos(an) * 0.4, hv + Math.sin(an) * 0.4) - 0.15;
              tubo(accT, [E(hu, hv, h1), E(hu + Math.cos(an) * 0.15, hv + Math.sin(an) * 0.15, (h1 + eg) * 0.5), E(hu + Math.cos(an) * 0.4, hv + Math.sin(an) * 0.4, eg)], 0.035 * (1 + 0.6 * kb) * M, 0.03 * (1 + 0.6 * kb) * M, 4, colRaiz(cCorteza.clone().lerp(cRaizO, 0.6 * kb)));
            }
          }
          copas(aC, u0 + lu, v0 + lv, g, H, heroe ? 6 : 4 + (hz(s, 6) < 0.5 ? 1 : 0), rr, cRojoC, cRojoC.clone().multiplyScalar(0.55), s);
          // los propágulos: lápices largos que cuelgan de las copas del borde
          if (detalle && u0 < 14) {
            const npg = heroe ? 14 : 7;
            for (let k = 0; k < npg; k++) {
              const an = TAU * hz(s, 150 + k), rd = rr * (0.4 + 0.7 * hz(s, 160 + k)), hh = g + H * (0.66 + 0.05 * hz(s, 170 + k));
              const pu = u0 + lu + Math.cos(an) * rd, pv = v0 + lv + Math.sin(an) * rd;
              tubo(corte ? accCC : accC, [E(pu, pv, hh), E(pu + 0.02, pv, hh - 0.4)], 0.028 * M, 0.018 * M, 3, () => cProp);
            }
          }
        };
        const mangleBlanco = (u0, v0, s) => {
          const g = sl(u0, v0), H = 6 + 3 * hz(s, 1), top = g + 0.5 * H, lu = (hz(s, 3) - 0.5) * 0.5, lv = (hz(s, 4) - 0.5) * 0.5, rr = 1.5 + 0.5 * hz(s, 5);
          tubo(accT, [E(u0, v0, g - 0.1), E(u0 + lu * 0.5, v0 + lv * 0.5, (g + top) / 2), E(u0 + lu, v0 + lv, top)], 0.15 * M, 0.1 * M, 6, () => cBlancoT);
          for (let b = 0; b < 3; b++) { const an = TAU * (b + hz(s, 110 + b)) / 3, rd = rr * 0.6, hc = g + H * 0.78;
            tubo(accT, [E(u0 + lu, v0 + lv, top - 0.2), E(u0 + lu + Math.cos(an) * rd, v0 + lv + Math.sin(an) * rd, hc)], 0.07 * M, 0.04 * M, 4, () => cBlancoT); }
          copas(Math.abs(v0) < ZC ? accCC : accC, u0 + lu, v0 + lv, g, H, 4, rr, cBlancoC, cBlancoC.clone().multiplyScalar(0.6), s);
        };
        const mangleNegro = (u0, v0, s, detalle) => {
          const g = sl(u0, v0), H = 6 + 3.5 * hz(s, 1), top = g + 0.45 * H, lu = (hz(s, 3) - 0.5) * 0.7, lv = (hz(s, 4) - 0.5) * 0.7, rr = 1.6 + 0.6 * hz(s, 5);
          tubo(accT, [E(u0, v0, g - 0.1), E(u0 + lu * 0.5, v0 + lv * 0.5, (g + top) / 2), E(u0 + lu, v0 + lv, top)], 0.16 * M, 0.1 * M, 6, () => cNegroT);
          for (let b = 0; b < 3; b++) { const an = TAU * (b + hz(s, 110 + b)) / 3, rd = rr * 0.6, hc = g + H * 0.76;
            tubo(accT, [E(u0 + lu, v0 + lv, top - 0.2), E(u0 + lu + Math.cos(an) * rd, v0 + lv + Math.sin(an) * rd, hc)], 0.07 * M, 0.04 * M, 4, () => cNegroT); }
          copas(Math.abs(v0) < ZC ? accCC : accC, u0 + lu, v0 + lv, g, H, 4, rr, cNegroC, cNegroC.clone().multiplyScalar(0.6), s);
          if (detalle) {   // los neumatóforos: lápices cortos verticales alrededor del tronco (2–20 cm)
            const nn = Math.round(16 + 22 * dens);
            for (let k = 0; k < nn; k++) {
              const an = TAU * hz(s, 200 + k), rd = 0.5 + 2.6 * Math.sqrt(hz(s, 210 + k)), pu = u0 + Math.cos(an) * rd, pv = v0 + Math.sin(an) * rd, gg = sl(pu, pv), hh = 0.05 + 0.17 * hz(s, 220 + k);
              tubo(accN, [E(pu, pv, gg - 0.02), E(pu, pv, gg + hh)], 0.022 * M, 0.012 * M, 3, () => cNeumo);
            }
          }
        };
        const botoncillo = (u0, v0, s) => {
          const g = sl(u0, v0), H = 3 + 2 * hz(s, 1), ns = 2 + Math.floor(3 * hz(s, 2)), rr = 1.1 + 0.4 * hz(s, 3);
          for (let k = 0; k < ns; k++) { const an = TAU * (k + hz(s, 10 + k)) / ns, rd = 0.5 + 0.5 * hz(s, 20 + k);
            tubo(accT, [E(u0, v0, g - 0.05), E(u0 + Math.cos(an) * rd, v0 + Math.sin(an) * rd, g + H * 0.6)], 0.07 * M, 0.04 * M, 4, () => cCorteza); }
          copas(Math.abs(v0) < ZC ? accCC : accC, u0, v0, g - H * 0.2, H, 3, rr, cBotonC, cBotonC.clone().multiplyScalar(0.62), s);
        };
        // el reparto: rejilla con azar fijo; la zonación por la distancia al borde; huecos en el borde (tramos densos con huecos)
        {
          const c0 = 4.6 - 1.2 * dens, hueco = (v) => Math.sin(0.071 * v + 0.9) * Math.sin(0.023 * v + 2.1) > 0.42 && Math.abs(v + 6) > 14;
          const HU = [1.5, -6];
          mangleRojo(HU[0], HU[1], 9001, true, true);
          const libre = CJ.map((c) => c.lugar);   // el claro de cada cangrejero entre las zancudas del borde
          let s = 0;
          for (let u = -1.6; u < F + 1; ) {
            const q0 = u / F, cu = q0 < 0.4 ? c0 : c0 * 1.3;
            for (let v = -LVT + 10; v < LVT - 10; ) {
              const far = Math.abs(v) > LV - 20, cv = far ? c0 * 1.6 : cu;
              s++;
              const uu = u + cu * (0.15 + 0.7 * hz(s, 901)) - (u < 0 ? 0.2 * cu : 0), vv = v + cv * (0.15 + 0.7 * hz(s, 902));
              v += cv;
              if (uu > F + 1 || (uu < 9 && hueco(vv)) || Math.hypot(uu - HU[0], vv - HU[1]) < 2.6 || libre.some((c) => Math.hypot(uu - c[0], vv - c[1]) < 2.1)) continue;
              const q = uu / F + 0.12 * (hz(s, 903) - 0.5), det = Math.abs(vv) < 230 && !far;
              if (far) { if (q < 0.62) { const g = sl(uu, vv); tubo(accT, [E(uu, vv, g), E(uu, vv, g + 4)], 0.14 * M, 0.1 * M, 4, () => cCorteza); copas(accC, uu, vv, g, 7 + 3 * hz(s, 1), 3, 1.9, q < 0.38 ? cRojoC : cBlancoC, cRojoC.clone().multiplyScalar(0.55), s); }
                else if (q < 0.85) { const g = sl(uu, vv); copas(accC, uu, vv, g, 7, 3, 1.9, cNegroC, cNegroC.clone().multiplyScalar(0.55), s); }
                else { const g = sl(uu, vv); copas(accC, uu, vv, g - 0.8, 4, 2, 1.3, cBotonC, cBotonC.clone().multiplyScalar(0.6), s); }
                continue; }
              if (q < 0.38) mangleRojo(uu, vv, s, det, false);
              else if (q < 0.62) mangleBlanco(uu, vv, s);
              else if (q < 0.85) mangleNegro(uu, vv, s, det);
              else botoncillo(uu, vv, s);
            }
            u += cu;
          }
        }
        poner(accT, {}, 3); poner(accN, {}, 3);
        const mCopa = poner(accC, {}, 3);
        // la faja que se abre: copas con un material opaco y otro que se desvanece (fase «abrir»)
        let corte = null;
        if (accCC.m) {
          const gC = geoAcc(accCC), mo = malla.material({}), mt = malla.material({ alfa: 0.5 }); mats.push(mo, mt);
          const a1 = new THREE.Mesh(gC, mo), a2 = new THREE.Mesh(gC, mt); a1.frustumCulled = a2.frustumCulled = false; a1.renderOrder = 3; a2.renderOrder = 6; a2.visible = false;
          scene.add(a1); scene.add(a2); corte = { mo: a1, mt: a2, mat: mt };
        }

        // ================= LA ALDEA EN LA BARRA: casas aisladas y dispersas, genéricas; árboles, cercas y redes
        const accA = Acc(true), accR = Acc(false);
        const cajaL = (a, cu, cv, h0, h1, L, Wd, ang, col, colTop) => {   // caja (u, v, h), L a lo largo de `ang` (rad, en u-v)
          const ca = Math.cos(ang), sa = Math.sin(ang), P = (s, t, h) => E(cu + ca * s - sa * t, cv + sa * s + ca * t, h), l = L / 2, w = Wd / 2;
          const ctr = E(cu, cv, (h0 + h1) / 2);
          const fc = (Q) => { const m = [(Q[0][0] + Q[2][0]) / 2 - ctr[0], (Q[0][1] + Q[2][1]) / 2 - ctr[1], (Q[0][2] + Q[2][2]) / 2 - ctr[2]]; return m; };
          const caras = [[P(l, -w, h0), P(l, w, h0), P(l, w, h1), P(l, -w, h1)], [P(-l, w, h0), P(-l, -w, h0), P(-l, -w, h1), P(-l, w, h1)],
            [P(l, w, h0), P(-l, w, h0), P(-l, w, h1), P(l, w, h1)], [P(-l, -w, h0), P(l, -w, h0), P(l, -w, h1), P(-l, -w, h1)]];
          for (const Q of caras) q4(a, Q, col, fc(Q));
          q4(a, [P(-l, -w, h1), P(l, -w, h1), P(l, w, h1), P(-l, w, h1)], colTop || col, [0, 1, 0]);
        };
        const casas = [], arboles = [];
        if (p.aldea !== false) {
          let s = 300;
          // dos hileras desfasadas, con azar y separación mínima: casas aisladas y dispersas, nunca una trama
          for (let v = -250, k = 0; v < LV - 30; v += 13, k++) {
            s++;
            const vv = v + 9 * (hz(s, 1) - 0.5), x = (k % 2 ? 28 : 41) + 11 * hz(s, 2);
            if (hz(s, 3) < 0.28 || (boca && vv > VB0 - 32 && vv < VB1 + 32) || (Math.abs(vv - MUELLE_V) < 7 && x > 44)) continue;
            if (casas.some((c) => Math.hypot(c.u - UO - x, c.v - vv) < 13)) continue;
            casas.push({ u: UO + x, v: vv, ang: (hz(s, 4) < 0.5 ? 0 : Math.PI / 2) + (hz(s, 5) - 0.5) * 0.5, L: 5.5 + 2.5 * hz(s, 6), Wd: 4 + 1.5 * hz(s, 7), s });
          }
          for (const C of casas) {
            const { u, v, ang, L, Wd, s } = C, g = sl(u, v), hw = 2.5, col = MUROS[Math.floor(hz(s, 8) * MUROS.length) % MUROS.length], ct = TECHOS[Math.floor(hz(s, 9) * TECHOS.length) % TECHOS.length];
            const ca = Math.cos(ang), sa = Math.sin(ang), P = (a, b, h) => E(u + ca * a - sa * b, v + sa * a + ca * b, h);
            cajaL(accA, u, v, g - 0.3, g + 0.35, L + 0.12, Wd + 0.12, ang, col.clone().multiplyScalar(0.72));   // zócalo
            cajaL(accA, u, v, g + 0.35, g + hw, L, Wd, ang, col);
            // el techo de dos aguas con alero, y los hastiales
            const l = L / 2 + 0.5, w = Wd / 2 + 0.55, hr = g + hw + 1.2 + 0.2 * hz(s, 10), he = g + hw - 0.15;
            q4(accA, [P(-l, -w, he), P(l, -w, he), P(l, 0, hr), P(-l, 0, hr)], ct, [0, 1, 0]);
            q4(accA, [P(-l, w, he), P(l, w, he), P(l, 0, hr), P(-l, 0, hr)], ct, [0, 1, 0]);
            q4(accA, [P(-l, -w, he - 0.08), P(l, -w, he - 0.08), P(l, -w, he), P(-l, -w, he)], ct.clone().multiplyScalar(0.7));
            q4(accA, [P(-l, w, he - 0.08), P(l, w, he - 0.08), P(l, w, he), P(-l, w, he)], ct.clone().multiplyScalar(0.7));
            for (const sg of [-1, 1]) t3(accA, [P(sg * L / 2, -Wd / 2, g + hw), P(sg * L / 2, Wd / 2, g + hw), P(sg * L / 2, 0, hr - 0.05)], col, E(u + ca * sg * 5, v + sa * sg * 5, g + hw).map((c, i) => c - E(u, v, g + hw)[i]));
            // puerta y ventanas en el frente (−w) y una ventana a un costado; de noche, encendidas (luz)
            const fz = -Wd / 2 - 0.03, ven = (a0, a1, h0, h1, lado) => { const on = noche && hz(s, 20 + Math.round(a0 * 10)) < 0.7;
              const c = on ? cVentana : cVentana.clone(), Q = lado ? [P(lado * (L / 2 + 0.03), a0, h0), P(lado * (L / 2 + 0.03), a1, h0), P(lado * (L / 2 + 0.03), a1, h1), P(lado * (L / 2 + 0.03), a0, h1)]
                : [P(a0, fz, h0), P(a1, fz, h0), P(a1, fz, h1), P(a0, fz, h1)];
              q4(accA, Q, c, null, on ? 1 : 0); };
            q4(accA, [P(-0.45, fz, g + 0.35), P(0.45, fz, g + 0.35), P(0.45, fz, g + 2.1), P(-0.45, fz, g + 2.1)], cPuerta);
            ven(-L / 2 + 0.7, -L / 2 + 1.6, g + 1.1, g + 1.9, 0); ven(L / 2 - 1.6, L / 2 - 0.7, g + 1.1, g + 1.9, 0); ven(-0.5, 0.5, g + 1.1, g + 1.9, 1); ven(-0.6, 0.4, g + 1.1, g + 1.9, -1);
            { const bz = Wd / 2 + 0.03, on = noche && hz(s, 29) < 0.6;   // una ventana atrás
              q4(accA, [P(-0.6, bz, g + 1.1), P(0.4, bz, g + 1.1), P(0.4, bz, g + 1.9), P(-0.6, bz, g + 1.9)], cVentana, null, on ? 1 : 0); }
            // una enramada al frente (postes y techo inclinado) en la mitad de las casas
            if (hz(s, 11) < 0.5) {
              const d = 2.6, l2 = Math.min(L / 2, 2.8);
              for (const a of [-l2, l2]) tubo(accA, [P(a, -Wd / 2 - d, g - 0.1), P(a, -Wd / 2 - d, g + 2.25)], 0.07 * M, 0.06 * M, 5, () => cMadera);
              q4(accA, [P(-l2 - 0.3, -Wd / 2 - d - 0.3, g + 2.2), P(l2 + 0.3, -Wd / 2 - d - 0.3, g + 2.2), P(l2 + 0.3, -Wd / 2, g + hw - 0.05), P(-l2 - 0.3, -Wd / 2, g + hw - 0.05)], ct.clone().lerp(cMadera, 0.4), [0, 1, 0]);
              C.banca = [-0.8, -Wd / 2 - 1.2];
              cajaL(accA, u + ca * -0.8 - sa * (-Wd / 2 - 1.2), v + sa * -0.8 + ca * (-Wd / 2 - 1.2), g + 0.38, g + 0.44, 1.6, 0.36, ang, cMaderaG);
              for (const a of [-0.6, 0.6]) cajaL(accA, u + ca * (-0.8 + a) - sa * (-Wd / 2 - 1.2), v + sa * (-0.8 + a) + ca * (-Wd / 2 - 1.2), g - 0.05, g + 0.38, 0.08, 0.3, ang, cMaderaO);
            }
            // cerca de palos alrededor del patio en una de cada tres
            if (hz(s, 12) < 0.35) {
              const cw = Wd / 2 + 5, cl2 = L / 2 + 3;
              const borde = [[-cl2, -cw], [cl2, -cw], [cl2, cw], [-cl2, cw], [-cl2, -cw + 2.5]];
              for (let e = 0; e < borde.length - 1; e++) { const [a0, b0] = borde[e], [a1, b1] = borde[e + 1], n = Math.max(1, Math.round(Math.hypot(a1 - a0, b1 - b0) / 1.8));
                for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n, b = b0 + (b1 - b0) * k / n, gp = sl(u + ca * a - sa * b, v + sa * a + ca * b);
                  tubo(accA, [P(a, b, gp - 0.1), P(a + 0.03, b, gp + 1.1 + 0.2 * hz(s, 40 + k + e * 9))], 0.045 * M, 0.04 * M, 4, () => cMaderaO); }
                tubo(accA, [P(a0, b0, sl(u, v) + 0.85), P(a1, b1, sl(u, v) + 0.85)], 0.025 * M, 0.025 * M, 3, () => cMaderaG); }
            }
            // redes tendidas en palos (la mitad de las casas con redes)
            if (p.redes !== false && hz(s, 13) < 0.5) {
              const b0 = Wd / 2 + 2.2 + 1.5 * hz(s, 14), a0 = -3 - 0.8 * lec, a1 = 3.5 + 0.8 * lec, hp = 1.9 + 0.3 * lec, fl = 1 + 0.7 * lec;
              for (const a of [a0, (a0 + a1) / 2, a1]) tubo(accA, [P(a, b0, sl(u, v) - 0.1), P(a, b0, sl(u, v) + hp + 0.1)], 0.05 * M, 0.045 * M, 5, () => cMadera);
              const n = 14;
              for (let k = 0; k < n; k++) { const a = a0 + (a1 - a0) * k / n, a2 = a0 + (a1 - a0) * (k + 1) / n, sg = (x) => 0.22 * Math.sin(Math.PI * (((x - a0) / ((a1 - a0) / 2)) % 1));
                q4(accR, [P(a, b0 + 0.02, sl(u, v) + 0.25), P(a2, b0 + 0.02, sl(u, v) + 0.25), P(a2, b0 + 0.02, sl(u, v) + hp - sg(a2)), P(a, b0 + 0.02, sl(u, v) + hp - sg(a))], cRedP);
                if (k % 2 === 0) cajaL(accA, u + ca * a - sa * b0, v + sa * a + ca * b0, sl(u, v) + hp - sg(a) - 0.06 * fl, sl(u, v) + hp - sg(a) + 0.06 * fl, 0.16 * fl, 0.12 * fl, ang, cFlot); }
              if (lec > 0.05) {   // la relinga de arriba (con su comba) y la de los plomos abajo: el contorno de la red se lee de lejos
                const top = [], bot = [], sg = (x) => 0.22 * Math.sin(Math.PI * (((x - a0) / ((a1 - a0) / 2)) % 1));
                for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; top.push(P(a, b0 + 0.03, sl(u, v) + hp - sg(a))); bot.push(P(a, b0 + 0.03, sl(u, v) + 0.25)); }
                tubo(accA, top, 0.03 * fl * M, 0.03 * fl * M, 4, () => cCuerda); tubo(accA, bot, 0.035 * fl * M, 0.035 * fl * M, 4, () => cMaderaO);
              }
              C.red = [(a0 + a1) / 2, b0 + 1.1];
            }
          }
          // árboles genéricos entre las casas y en la tierra firme
          let s2 = 700;
          for (let v = -260; v < LV - 20; v += 9) { s2++; if (boca && v > VB0 - 20 && v < VB1 + 20) continue; if (hz(s2, 1) < 0.38) continue;
            const au = UO + 25 + 33 * hz(s2, 2), av = v + 6 * (hz(s2, 3) - 0.5);
            if (casas.some((c) => Math.hypot(c.u - au, c.v - av) < 7.5) || (Math.abs(av - MUELLE_V) < 5 && au > -We - 14)) continue;
            arboles.push([au, av, s2]); }
          // matas bajas y zacate en la cresta (genérico)
          let s4 = 1300;
          for (let v = -260; v < LV - 20; v += 3.5) { s4++; if ((boca && v > VB0 - 18 && v < VB1 + 18) || hz(s4, 1) < 0.45) continue;
            const mu = UO + 22 + 38 * hz(s4, 2), mv = v + 3 * (hz(s4, 3) - 0.5);
            if (casas.some((c) => Math.hypot(c.u - mu, c.v - mv) < 5.5)) continue;
            const gm = sl(mu, mv), R = 0.5 + 0.7 * hz(s4, 4);
            bola(accA, E(mu, mv, gm + R * 0.35), R * M, R * 0.6 * M, R * M, cZacate.clone().lerp(cArbol, 0.5), cZacate.clone().multiplyScalar(0.55), s4, 7, 4); }
        }
        { let s3 = 900; for (let v = -300; v < 300; v += 22) { s3++; if (hz(s3, 1) < 0.5) continue; arboles.push([F + 14 + 120 * hz(s3, 2), v, s3]); } }
        for (const [u, v, s] of arboles) {
          const g = sl(u, v), H = 5 + 3 * hz(s, 4);
          tubo(accA, [E(u, v, g - 0.1), E(u + 0.2, v, g + H * 0.5)], 0.16 * M, 0.11 * M, 6, () => cCorteza);
          copas(accA, u + 0.2, v, g, H, 4, 1.8 + 0.6 * hz(s, 5), cArbol, cArbol.clone().multiplyScalar(0.55), s);
        }

        // ================= EL MUELLE DE PALOS en la orilla del estero (lado de la barra)
        const mu0 = -We - 8, mu1 = -We + MUELLE_L;
        {
          let k = 0;
          for (let u = mu0 + 0.3; u <= mu1 + 0.01; u += 2) for (const sg of [-1, 1]) {
            k++;
            const v = MUELLE_V + sg * (MUELLE_W / 2 - 0.05), inc = (hz(k, 501) - 0.5) * 0.25;
            tubo(accA, [E(u, v, Math.min(sl(u, v), 0.5) - 0.3), E(u + inc, v + sg * 0.05, H_MUELLE + 0.35 + 0.5 * hz(k, 502))], (0.1 + 0.03 * hz(k, 503)) * M, 0.08 * M, 6, () => cMaderaO);
          }
          for (const sg of [-1, 1]) cajaL(accA, (mu0 + mu1) / 2, MUELLE_V + sg * (MUELLE_W / 2 - 0.12), H_MUELLE - 0.28, H_MUELLE - 0.08, mu1 - mu0, 0.14, 0, cMaderaO);
          let j = 0;
          for (let u = mu0; u < mu1 - 0.1; u += 0.27) { j++;
            const c = cMadera.clone().lerp(cMaderaG, hz(j, 511)).multiplyScalar(0.9 + 0.2 * hz(j, 512));
            cajaL(accA, u + 0.12, MUELLE_V + (hz(j, 513) - 0.5) * 0.08, H_MUELLE - 0.08, H_MUELLE + 0.01 * hz(j, 514), 0.23, MUELLE_W + 0.1 * hz(j, 515), (hz(j, 516) - 0.5) * 0.05, c); }
        }

        // ================= LAS LANCHAS DE FIBRA del lado del mar (varadas y una que navega)
        const lancha = (a, P) => {   // P(x, y, z) en metros del bote (x a proa, y arriba, z a estribor) → three
          const XS = [-3.4, -2.8, -1.8, -0.6, 0.6, 1.6, 2.4, 3.0, 3.4], ww = (x) => x <= 0.6 ? 0.8 + 0.05 * sv((x + 3.4) / 2) : 0.85 * Math.sqrt(Math.max(0, 1 - Math.pow((x - 0.6) / 2.95, 2)));
          const yt = (x) => 0.75 + 0.22 * sv((x - 1) / 2.4), yb = (x) => 0.12 * sv((x - 2) / 1.4);
          const sec = (x) => { const w = Math.max(0.02, ww(x)); return [[-w, yt(x)], [-w, yt(x) - 0.16], [-0.82 * w, 0.24], [0, yb(x)], [0.82 * w, 0.24], [w, yt(x) - 0.16], [w, yt(x)]]; };
          for (let i = 0; i < XS.length - 1; i++) {
            const A = sec(XS[i]), B = sec(XS[i + 1]);
            for (let k = 0; k < 6; k++) {
              const c = (k === 0 || k === 5) ? cFranja : cCasco, zm = (A[k][0] + A[k + 1][0]) / 2;
              q4(a, [P(XS[i], A[k][1], A[k][0]), P(XS[i + 1], B[k][1], B[k][0]), P(XS[i + 1], B[k + 1][1], B[k + 1][0]), P(XS[i], A[k + 1][1], A[k + 1][0])], c, (() => { const o = P(0, 0.4, 0), m = P((XS[i] + XS[i + 1]) / 2, (A[k][1] + A[k + 1][1]) / 2, zm * 1.6); return [m[0] - o[0], m[1] - o[1], m[2] - o[2]]; })());
            }
            // el piso y la borda por dentro
            const wa = ww(XS[i]) * 0.8, wb = ww(XS[i + 1]) * 0.8;
            q4(a, [P(XS[i], 0.32, -wa), P(XS[i + 1], 0.32, -wb), P(XS[i + 1], 0.32, wb), P(XS[i], 0.32, wa)], cInterior, [0, 1, 0]);
          }
          const w0 = ww(-3.4), A0 = sec(-3.4);   // el espejo de popa
          for (let k = 0; k < 6; k++) if (A0[k][0] * A0[k + 1][0] >= 0 || k === 2 || k === 3) q4(a, [P(-3.4, A0[k][1], A0[k][0]), P(-3.4, A0[k + 1][1], A0[k + 1][0]), P(-3.4, 0.32, A0[k + 1][0] * 0.3), P(-3.4, 0.32, A0[k][0] * 0.3)], cCasco, (() => { const o = P(0, 0, 0), m = P(-4, 0, 0); return [m[0] - o[0], m[1] - o[1], m[2] - o[2]]; })());
          q4(a, [P(-3.4, 0.32, -w0), P(-3.4, 0.32, w0), P(-3.4, 0.75, w0), P(-3.4, 0.75, -w0)], cCasco, (() => { const o = P(0, 0, 0), m = P(-4, 0, 0); return [m[0] - o[0], m[1] - o[1], m[2] - o[2]]; })());
          const bx = (x0, x1, y0, y1, z0, z1, c) => {
            const C = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]].map((q) => P(q[0], q[1], q[2])), o = P((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
            const F4 = [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7]];
            for (const f of F4) { const Q = f.map((i) => C[i]), m = [(Q[0][0] + Q[2][0]) / 2 - o[0], (Q[0][1] + Q[2][1]) / 2 - o[1], (Q[0][2] + Q[2][2]) / 2 - o[2]]; q4(a, Q, c, m); }
          };
          bx(-1.2, -0.95, 0.32, 0.58, -0.78, 0.78, cInterior.clone().multiplyScalar(0.9)); bx(0.9, 1.15, 0.32, 0.6, -0.78, 0.78, cInterior.clone().multiplyScalar(0.9));
          bx(-3.85, -3.35, 0.7, 1.2, -0.2, 0.2, cMotor); bx(-3.75, -3.5, -0.35, 0.72, -0.06, 0.06, cMotor); bx(-3.8, -3.45, -0.45, -0.3, -0.1, 0.1, cMotor);
        };
        const ponerLancha = (u0, v0, du, dv, h0, pend) => {
          const fr = [du, dv], rr = [dv, -du];
          lancha(accA, (x, y, z) => E(u0 + fr[0] * x + rr[0] * z, v0 + fr[1] * x + rr[1] * z, h0 + y + pend * x));
        };
        const NLM = cl(p.lanchas_mar | 0, 0, 3);
        const varadas = [[UO + 17, 12, -1, 0.25], [UO + 19.5, 24, -0.95, -0.3]];
        for (let i = 0; i < Math.min(2, NLM); i++) {
          const [u, v, du, dv] = varadas[i], n = Math.hypot(du, dv), g = sl(u, v), pend = (sl(u + du / n, v + dv / n) - sl(u - du / n, v - dv / n)) / 2;
          ponerLancha(u, v, du / n, dv / n, g - 0.08, pend);
        }
        let navega = null;
        if (NLM >= 3) {
          const a = Acc(true);
          lancha(a, (x, y, z) => [x * M, y * M, z * M]);
          const q0 = a.n, cl3 = noche ? lin(COL.luces) : cInterior;
          for (const [dx, dy, dz] of [[-3.3, 1.35, 0]]) { const o = [dx * M, dy * M, dz * M], d = 0.09 * M;
            for (const [x, y, z] of [[-d, 0, -d], [d, 0, -d], [d, 0, d], [-d, 0, d], [0, d * 1.6, 0]]) vt(a, o[0] + x, o[1] + y, o[2] + z, cl3.r, cl3.g, cl3.b, 1, noche ? 1 : 0); }
          tr(a, q0, q0 + 1, q0 + 4); tr(a, q0 + 1, q0 + 2, q0 + 4); tr(a, q0 + 2, q0 + 3, q0 + 4); tr(a, q0 + 3, q0, q0 + 4);
          const mat = malla.material({ luz: true }); mats.push(mat);
          const m = new THREE.Mesh(geoAcc(a), mat); m.frustumCulled = false; m.renderOrder = 4; scene.add(m);
          navega = { m, u: UO - 72, vel: 5, ph: 0.47 };
        }
        const mAldea = poner(accA, { luz: true }, 3);
        poner(accR, { alfa: 0.82 }, 4);

        // ================= EL TRASMALLO: una línea de flotadores en el estero, entre dos palos
        const flot = [];
        let mFlot = null, gFlot = null, FL = null;
        if (p.redes !== false) {
          const a0 = [-We * 0.78, 46], a1 = [-We * 0.28, 82], NF = 26;
          for (let k = 0; k < NF; k++) { const s = (k + 1) / (NF + 1); flot.push([a0[0] + (a1[0] - a0[0]) * s + 1.4 * Math.sin(Math.PI * s), a0[1] + (a1[1] - a0[1]) * s]); }
          const a = Acc(false);
          FL = new Float32Array(NF * 6 * 3);
          for (let k = 0; k < NF; k++) { const q = a.n; for (let j = 0; j < 6; j++) vt(a, 0, 0, 0, cFlot.r, cFlot.g, cFlot.b, sombra(j === 4 ? 0 : (j === 5 ? 0 : Math.cos(j * TAU / 4)), j === 4 ? 1 : j === 5 ? -1 : 0.3, j < 4 ? Math.sin(j * TAU / 4) : 0));
            for (let j = 0; j < 4; j++) { tr(a, q + j, q + (j + 1) % 4, q + 4); tr(a, q + (j + 1) % 4, q + j, q + 5); } }
          gFlot = geoAcc(a);
          const mat = malla.material({}); mats.push(mat); mFlot = new THREE.Mesh(gFlot, mat); mFlot.frustumCulled = false; mFlot.renderOrder = 4; scene.add(mFlot);
        }
        // los dos palos que sostienen el trasmallo
        if (p.redes !== false) { const aP = Acc(false); for (const [u, v] of [[-We * 0.78, 46], [-We * 0.28, 82]]) tubo(aP, [E(u, v, ZE - 0.2), E(u + 0.05, v, 2.1)], 0.06 * M, 0.05 * M, 5, () => cMaderaO); poner(aP, {}, 3); }

        // ================= LA GENTE (personajes de la biblioteca) y los cayucos
        const PJ = p.personajes !== false && !!MAQ.GENTE;
        const roles = [];   // {tipo, pose, f(t) → [u, v, du, dv, vel]}
        const fijo = (u, v, du, dv) => () => [u, v, du, dv, 0];
        const vaiven = (u0, v0, u1, v1, vel, ph) => (t) => {
          const L = Math.hypot(u1 - u0, v1 - v0) || 1, q = ((t * vel / L + ph) % 2 + 2) % 2, ida = q < 1, s = ida ? q : 2 - q;
          const du = (u1 - u0) / L * (ida ? 1 : -1), dv = (v1 - v0) / L * (ida ? 1 : -1);
          return [u0 + (u1 - u0) * s, v0 + (v1 - v0) * s, du, dv, vel];
        };
        const NP = cl(p.pescadores | 0, 0, 8);
        const conRed = casas.find((c) => c.red), conBanca = casas.find((c) => c.banca);
        const enCasa = (C, a, b) => { const ca = Math.cos(C.ang), sa = Math.sin(C.ang); return [C.u + ca * a - sa * b, C.v + sa * a + ca * b]; };
        const LP = [
          { pose: "de_pie", f: fijo(mu1 - 1.0, MUELLE_V + 0.3, 1, 0) },
          { pose: "cuclillas", f: fijo(mu1 - 4.5, MUELLE_V - 0.35, 0, 1) },
          { pose: "cuclillas", f: (() => { const [u, v] = conRed ? enCasa(conRed, conRed.red[0], conRed.red[1]) : [UO + 40, -70]; return fijo(u, v, 0, 1); })() },
          { pose: "caminar", f: vaiven(UO + 23.5, -150, UO + 23.5, 120, 1.1, 0.35) },
          { pose: "de_pie", f: fijo(UO + 15.5, 15.5, -1, 0.2) },
          { pose: "caminar", f: vaiven(UO + 11.5, -120, UO + 11.5, 140, 1.0, 0.62) },
          { pose: "sentado", f: (() => { const C = conBanca; if (!C) return fijo(UO + 42, -20, -1, 0); const [u, v] = enCasa(C, C.banca[0], C.banca[1] - 0.25); const ca = Math.cos(C.ang), sa = Math.sin(C.ang); return fijo(u, v, sa, -ca); })() },
          { pose: "caminar", f: vaiven(UO + 57, 110, UO + 57, -200, 0.95, 1.1) },
        ];
        for (let i = 0; i < NP; i++) roles.push({ tipo: "pescador", ...LP[i] });
        if (p.aldea !== false && casas.length) {
          const NVc = cl(p.vecinos | 0, 0, 6), TV = ["campesina", "nina", "nino"];
          for (let i = 0; i < NVc; i++) {
            const C = casas[(2 + i * 3) % casas.length], [u, v] = enCasa(C, (i % 2 ? 1.6 : -1.4), -C.Wd / 2 - 2.2 - 0.8 * (i % 2));
            roles.push({ tipo: TV[i % 3], pose: i % 3 === 0 ? "hablar" : i === 4 ? "caminar" : "de_pie", f: i === 4 ? vaiven(u, v, u - 6, v + 18, 0.8, 0.2) : fijo(u, v, Math.sin(C.ang + 0.6 * i), -Math.cos(C.ang + 0.6 * i)) });
          }
        }
        // los cangrejeros: de cara a las raíces; con el barro al aire (o casi), en cuclillas con las manos en el lodo; con el
        // agua arriba de los tobillos, de pie e inclinados, las manos al ras del agua (la pose sigue a la marea de cada cuadro)
        const vivo = { lev: nivel(cl(+p.marea)) };
        const KCJ = K * (1 + 0.35 * lec);
        for (const C of CJ) {
          const [u, v] = C.lugar, [du, dv] = C.mira, g = sl(u, v), per = 1.6 + 0.5 * hz(C.i, 801), fa = hz(C.i, 802);
          roles.push({ tipo: C.i === 1 ? "campesina" : "pescador", f: fijo(u, v, du, dv), pose: () => {
            const pr = (vivo.lev - g) / KCJ;
            return pr < 0.14 ? { nombre: "cuclillas", alto: 0.1 + Math.max(0, pr), periodo: per, fase: fa }
              : { nombre: "clasificar", mesa: Math.min(0.85, pr + 0.08), periodo: per, fase: fa };
          } });
        }
        // su canasto, al lado (tejido: costillas y aros), con los cangrejos que ya sacó asomando arriba
        const cCang = cTA.clone().lerp(tonos.secundario, 0.35).lerp(tonos.asfalto, 0.2).multiplyScalar(0.78), cPinza = cCang.clone().lerp(cBlanco, 0.25);
        if (CJ.length) {
          const aK = Acc(false), kc = 1 + 0.35 * lec;
          for (const C of CJ) {
            const [u0, v0] = C.lugar, [du, dv] = C.mira, n = Math.hypot(du, dv) || 1, pu = -dv / n, pv = du / n, sg = C.i % 2 ? -1 : 1;
            const bu = u0 + sg * pu * 0.75 * kc - du / n * 0.25, bv = v0 + sg * pv * 0.75 * kc - dv / n * 0.25, g = sl(bu, bv), R0 = 0.17 * kc, R1 = 0.22 * kc, HB = 0.36 * kc;
            tubo(aK, [E(bu, bv, g - 0.03), E(bu, bv, g + HB * 0.5), E(bu, bv, g + HB)], R0 * M, R1 * M, 14, (i) => (i === 1 ? cMadera.clone().multiplyScalar(0.85) : cMadera));
            for (let k = 0; k < 10; k++) {   // las costillas del tejido
              const an = TAU * k / 10, ca = Math.cos(an), sa = Math.sin(an);
              tubo(aK, [E(bu + ca * (R0 + 0.008), bv + sa * (R0 + 0.008), g), E(bu + ca * (R1 + 0.008), bv + sa * (R1 + 0.008), g + HB)], 0.012 * M, 0.012 * M, 3, () => cMaderaO);
            }
            for (const fh of [0.33, 0.66, 1]) {   // los aros
              const r = R0 + (R1 - R0) * fh + 0.012, pts = [];
              for (let k = 0; k <= 16; k++) { const an = TAU * k / 16; pts.push(E(bu + Math.cos(an) * r, bv + Math.sin(an) * r, g + HB * fh)); }
              tubo(aK, pts, 0.016 * M, 0.016 * M, 4, () => cMaderaG);
            }
            q4(aK, [E(bu - R1 * 0.9, bv - R1 * 0.9, g + HB * 0.9), E(bu + R1 * 0.9, bv - R1 * 0.9, g + HB * 0.9), E(bu + R1 * 0.9, bv + R1 * 0.9, g + HB * 0.9), E(bu - R1 * 0.9, bv + R1 * 0.9, g + HB * 0.9)], cMaderaO.clone().multiplyScalar(0.5), [0, 1, 0]);
            for (let k = 0; k < 6; k++) {   // los cangrejos del canasto
              const an = TAU * hz(C.i * 40 + k, 811), rd = R1 * 0.55 * Math.sqrt(hz(C.i * 40 + k, 812)), cu = bu + Math.cos(an) * rd, cv = bv + Math.sin(an) * rd;
              bola(aK, E(cu, cv, g + HB * 0.93 + 0.02 * k / 6), 0.055 * kc * M, 0.03 * kc * M, 0.045 * kc * M, cCang, cCang.clone().multiplyScalar(0.6), C.i * 50 + k, 8, 4);
            }
          }
          poner(aK, {}, 3);
        }
        // los cangrejos sueltos en el barro del borde: corren de lado entre las zancudas y se esconden cuando el agua los tapa
        const cangs = [];
        if (CJ.length) {
          const aC = Acc(false), kc = 1 + 0.6 * lec, cb = cCang.clone().multiplyScalar(0.6);
          bola(aC, [0, 0.035, 0], 0.07, 0.03, 0.055, cCang, cb, 77, 10, 5);
          for (const sg of [-1, 1]) {
            for (let k = 0; k < 4; k++) { const x0 = -0.035 + 0.025 * k, z0 = sg * 0.045;
              tubo(aC, [[x0, 0.035, z0], [x0 + 0.005, 0.05, z0 + sg * 0.06], [x0 + 0.01, 0.0, z0 + sg * 0.1]], 0.007, 0.005, 3, () => cb); }
            tubo(aC, [[0.05, 0.035, sg * 0.03], [0.09, 0.045, sg * 0.05]], 0.009, 0.009, 3, () => cCang);
            bola(aC, [0.1, 0.045, sg * 0.055], 0.025, 0.014, 0.018, cPinza, cCang, 78 + sg, 6, 4);
          }
          const gC = geoAcc(aC), mC = malla.material({}); mats.push(mC);
          const NCG = 4 * CJ.length;
          for (let k = 0; k < NCG; k++) {
            const C = CJ[k % CJ.length], an = TAU * hz(k, 821), rd = 1.0 + 1.6 * hz(k, 822);
            const u = Math.max(-0.4, C.lugar[0] + 0.9 + Math.cos(an) * rd * 0.6), v = C.lugar[1] + Math.sin(an) * rd;
            const m = new THREE.Mesh(gC, mC); m.frustumCulled = false; m.renderOrder = 4; m.scale.setScalar(kc * M); scene.add(m);
            cangs.push({ m, u, v, amp: 0.25 + 0.35 * hz(k, 823), per: 3 + 3 * hz(k, 824), fa: hz(k, 825), rum: TAU * hz(k, 826) });
          }
        }
        const KG = K * (1 + 0.35 * lec);   // la gente y los cayucos, a escala de lectura (esquema) con lectura 1: +35 %
        const opG = { tamano: KG, orden: 6, semilla: (p.semilla | 0) % 991, pose: (j, tc) => (typeof roles[j].pose === "function" ? roles[j].pose(tc) : roles[j].pose) };
        const flG = roles.length ? (PJ ? MAQ.GENTE.flota(ctx, (j) => roles[j].tipo, roles.length, opG) : ctx.flota("persona", roles.length, opG)) : null;
        const NCY = cl(p.cayucos | 0, 0, 4), cay = [];
        for (let i = 0; i < NCY; i++) cay.push(i === 0 ? { quieto: true, u: mu1 - 3, v: MUELLE_V + MUELLE_W / 2 + 0.75 + 0.3 * lec } : { u: -We * (0.32 + 0.3 * hz(i, 601)), v0: -60 + 55 * i, vel: 0.9 + 0.4 * hz(i, 602), dir: i % 2 ? 1 : -1 });
        const flCay = NCY ? ctx.flota("cayuco", NCY, { tamano: KG, orden: 5, semilla: ((p.semilla | 0) + 3) % 991, pose: (i) => (cay[i].quieto ? "quieto" : "remar") }) : null;

        // ================= LOS COLLARES DE ESPUMA (con lectura): al pie de cada zancuda del borde, la cresta que pasa deja un
        // anillo de espuma que crece con ella y se apaga con la ola (la misma envolvente pareja, tramo a tramo)
        let col = null;
        if (pies.length) {
          const NS = 8, a = Acc(false), lz = sombra(0, 1, 0);
          for (let k = 0; k < pies.length; k++) { const q = a.n;
            for (let j = 0; j < 2 * NS; j++) { const c = j < NS ? cEsp : cEsp.clone().lerp(cEst, 0.45); vt(a, 0, 0, 0, c.r, c.g, c.b, lz); }
            for (let j = 0; j < NS; j++) { const j2 = (j + 1) % NS; tr(a, q + j, q + NS + j, q + NS + j2); tr(a, q + j, q + NS + j2, q + j2); } }
          const g = geoAcc(a), mat = malla.material({ desfase: 1 }); mats.push(mat);
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 4; scene.add(m);
          const G = Float32Array.from(pies, (pp) => sl(pp[0], pp[1])), R0 = Float32Array.from(pies, (pp, k) => pp[2] * (0.8 + 0.4 * hz(k, 701)));
          const CS = Array.from({ length: NS }, (_, j) => [Math.cos(TAU * j / NS), Math.sin(TAU * j / NS)]);
          col = { g, NS, G, R0, CS, pies };
        }
        // la lancha que navega: envuelve a lo largo de la costa; k = cuánto se ve (se desvanece en los extremos)
        const vNav = (t) => { if (!navega) return [0, 0]; const Lr = 2 * (LVT + 40), f = (((navega.ph * Lr + navega.vel * t) % Lr) + Lr) % Lr; return [-(LVT + 40) + f, sv(f / 30) * sv((Lr - f) / 30)]; };
        return { id: p.id, K, M, E, W, ux, uy, U3, V3, dirW, We, F, UO, kap, dens, boca, sem, hz, base0, levRef, mats, rMar, rEst, ENV, SOMB, mMarF, corte, mCopa, mAldea,
          roles, flG, cay, flCay, vivo, cangs, sl, flot, gFlot, navega, vNav, noche, lec, col, marea0: cl(+p.marea), oleaje0: cl(+p.oleaje), abrir0: cl(+p.abrir),
          cO: cOrilla, cMe: cMedio, cP: cProf, cE: cEsp.clone().multiplyScalar(noche ? 0.55 : 1), cEs: cEst, cLo: cLodoM };
      });
      return out;
    },

    en(t, lista, ctx) {
      const { sombra } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? cl((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.3 * kb;
        // ---- las fases mandan (un evento `fase` las sube o las baja); sin evento, el parámetro
        const fase = (n, d) => cl(ctx.faseEscrita && ctx.faseEscrita(s.id, n) ? ctx.fase(s.id, n) : d);
        const fM = fase("marea", s.marea0), fO = fase("oleaje", s.oleaje0), fA = fase("abrir", s.abrir0);
        const lev = nivel(fM), { E, W, M, U3, V3, We, UO, base0, kap } = s;
        PUB.piezas[s.id] = { marea: fM, oleaje: fO, abrir: fA, nivel: lev, kappa: kap };
        s.vivo.lev = lev;   // lo lee la pose de los cangrejeros en este mismo cuadro (se reescribe cada cuadro: puro de t)
        // ---- los cangrejos sueltos: de lado, a saltos cortos, fuera del agua (escondidos si la marea los tapa)
        for (const c of s.cangs) {
          const ph = TAU * (t / c.per + c.fa), mv = c.amp * (Math.sin(ph) + 0.35 * Math.sin(2.3 * ph)), dr = [Math.cos(c.rum + Math.PI / 2), Math.sin(c.rum + Math.PI / 2)];
          const u = c.u + dr[0] * mv, v = c.v + dr[1] * mv, g = s.sl(u, v), seco = cl((g - lev + 0.015) / 0.03);
          const [x, y] = W(u, v), [dx, dy] = s.dirW(Math.cos(c.rum), Math.sin(c.rum));
          c.m.visible = seco > 0.05;
          c.m.position.set(x, base0 + g * M, -y); c.m.rotation.set(0, Math.atan2(dy, dx), 0);
        }
        s.mMarF.position.y = (lev - s.levRef) * M;
        const noche = s.noche;
        // ---- la rompiente del mar: olas que avanzan, crecen, rompen en espuma y suben por la playa
        {
          const R = s.rMar, AS = 0.3 + 0.3 * fO, nb = s.navega, ub = nb ? nb.u : 0, [vb, kb2] = s.vNav(t);
          for (let i = 0; i < R.NU; i++) {
            const u = R.us[i], x = u - UO, d = Math.max(0, -x);
            const lejos = sv((x + 110) / 30), sh = x < -14 ? 0.65 + 0.35 * sv((x + 70) / 56) : x < 0 ? 1 - 0.55 * sv((x + 14) / 14) : 0.45 - 0.25 * sv(x / 10);
            const A = AS * lejos * sh, rompe = sv((x + 22) / 8) * (1 - sv((x - 6) / 6));
            for (let j = 0; j < R.NVv; j++) {
              const q = i * R.NVv + j, v = R.vs[j], ph = KS * (u + 2.5 * Math.sin(0.013 * v + 0.4)) - WS * t, sn = Math.sin(ph), ss = 0.5 + 0.5 * sn;
              const h = A * (2 * ss * ss - 0.75) + A * 0.3 * rompe * Math.pow(ss, 6), z = lev + h;
              R.pos[q * 3] = R.XY[q * 2]; R.pos[q * 3 + 1] = base0 + z * M; R.pos[q * 3 + 2] = R.XY[q * 2 + 1];
              const dh = 1.2 * A * ss * Math.cos(ph) * KS, nx = -dh * U3[0], nz = -dh * U3[2], nn = Math.hypot(nx, 1, nz), l = sombra(nx / nn, 1 / nn, nz / nn);
              let fo = rompe * Math.pow(ss, 7) * (0.45 + 0.55 * R.NZ[q]) * (0.6 + 0.4 * fO);
              const dd = z - R.G[q]; if (dd < 0.3) fo = Math.max(fo, (1 - cl(dd / 0.3)) * (0.45 + 0.5 * R.NZ[q]) * (0.6 + 0.4 * ss));
              if (nb && Math.abs(u - ub) < 12) { const db = vb - v; if (db > 0 && db < 45) { const w = 0.8 + 0.12 * db, e = 1 - cl(Math.abs(Math.abs(u - ub) - w * 0.7) / (0.6 + 0.04 * db)); fo = Math.max(fo, e * (1 - db / 45) * 0.8 * kb2); } }
              const k0 = sv(d / 14), k1 = sv((d - 10) / 90), mul = (noche ? 1 : 0.72) * (0.95 + 0.07 * R.NZ[q]);
              let r = s.cO.r + (s.cMe.r - s.cO.r) * k0, g = s.cO.g + (s.cMe.g - s.cO.g) * k0, bb = s.cO.b + (s.cMe.b - s.cO.b) * k0;
              r += (s.cP.r - r) * k1; g += (s.cP.g - g) * k1; bb += (s.cP.b - bb) * k1;
              r *= mul * l; g *= mul * l; bb *= mul * l; fo = cl(fo);
              R.col[q * 3] = r + (s.cE.r - r) * fo; R.col[q * 3 + 1] = g + (s.cE.g - g) * fo; R.col[q * 3 + 2] = bb + (s.cE.b - bb) * fo;
            }
          }
          R.g.attributes.position.needsUpdate = true; R.g.attributes.color.needsUpdate = true;
        }
        // ---- el estero y el agua entre las raíces: la marea sube y baja; la ola chica entra y baja pareja dentro del bosque
        {
          const R = s.rEst, A = AE * fO;
          for (let i = 0; i < R.NU; i++) {
            const u = R.us[i];
            for (let j = 0; j < R.NVv; j++) {
              const q = i * R.NVv + j, v = R.vs[j], dd = lev - R.G[q], df = cl(dd / 0.12), env = s.ENV[q] * df;
              let h = 0, dh = 0, ss = 0;
              if (A > 0 && env > 0.002) { const o = olaEstero(u, v, t, A, env); h = o[0]; dh = o[1]; ss = o[2]; }
              const z = lev + h - (u < -We ? 0.02 : 0);   // bajo el mar en la bocabarra: sin parpadeo
              R.pos[q * 3] = R.XY[q * 2]; R.pos[q * 3 + 1] = base0 + z * M; R.pos[q * 3 + 2] = R.XY[q * 2 + 1];
              const dv = 0.35 * dh, nx = -dv * U3[0], nz = -dv * U3[2], nn = Math.hypot(nx, 1, nz), l = sombra(nx / nn, 1 / nn, nz / nn);   // pendiente suave: son olas chicas
              const sh = s.SOMB[q] * (0.92 + 0.12 * R.NZ[q]), bajo = 1 - cl(dd / 0.25);
              let r = s.cEs.r * sh, g = s.cEs.g * sh, bb = s.cEs.b * sh;
              r += (s.cLo.r - r) * bajo * 0.5; g += (s.cLo.g - g) * bajo * 0.5; bb += (s.cLo.b - bb) * bajo * 0.5;
              r *= l; g *= l; bb *= l;
              // la línea de espuma de cada cresta: se apaga con la ola (pareja, tramo a tramo)
              const fo = A > 0 ? cl(Math.pow(ss, 14) * env * fO * 0.85 * (0.55 + 0.45 * R.NZ[q])) : 0;
              R.col[q * 3] = r + (s.cE.r - r) * fo; R.col[q * 3 + 1] = g + (s.cE.g - g) * fo; R.col[q * 3 + 2] = bb + (s.cE.b - bb) * fo;
            }
          }
          R.g.attributes.position.needsUpdate = true; R.g.attributes.color.needsUpdate = true;
        }
        // ---- la faja que se abre
        if (s.corte) {
          s.corte.mo.visible = fA <= 0.002; s.corte.mt.visible = fA > 0.002 && fA < 0.998;
          s.corte.mat.uniforms.uAlfa.value = 1 - fA;
        }
        // ---- el agua bajo un punto (u, v): la del estero o la del mar
        const aguaEn = (u, v) => {
          if (u >= -We - 2) { const env = u < 0 ? sv((u + We - 1) / 8) : Math.exp(-kap * u); return fO > 0 ? olaEstero(u, v, t, AE * fO, env)[0] : 0; }
          return 0;
        };
        // ---- los flotadores del trasmallo: suben y bajan con la ola
        if (s.gFlot) {
          const P = s.gFlot.attributes.position, d = 0.16 * (1 + 0.7 * s.lec) * M;
          s.flot.forEach(([u, v], k) => {
            const c = E(u, v, lev + aguaEn(u, v) + 0.03);
            const V = [[d, 0, 0], [0, 0, d], [-d, 0, 0], [0, 0, -d], [0, d * 0.7, 0], [0, -d * 0.5, 0]];
            for (let j = 0; j < 6; j++) P.setXYZ(k * 6 + j, c[0] + V[j][0], c[1] + V[j][1], c[2] + V[j][2]);
          });
          P.needsUpdate = true;
        }
        // ---- los collares de espuma al pie de las zancudas: crecen con la cresta que pasa y se esconden bajo el agua sin ola
        if (s.col) {
          const C = s.col, P = C.g.attributes.position, NS = C.NS, A = AE * fO;
          for (let k = 0; k < C.pies.length; k++) {
            const [u, v] = C.pies[k], dd = lev - C.G[k];
            let f = 0, h = 0;
            if (A > 0 && dd > 0.02) { const o = olaEstero(u, v, t, A, Math.exp(-kap * Math.max(0, u)) * cl(dd / 0.12)); h = o[0]; f = Math.pow(o[2], 3) * cl(fO * 1.4) * Math.exp(-kap * Math.max(0, u)); }
            const r0 = C.R0[k] * 0.35 * M, r1 = C.R0[k] * (0.6 + 1.2 * f) * M, c = E(u, v, lev + h + (f > 0.04 ? 0.025 : -0.12));
            for (let j = 0; j < NS; j++) { const [cs, sn] = C.CS[j], [dx, dy] = s.dirW(cs, sn);
              P.setXYZ(k * 2 * NS + j, c[0] + dx * r0, c[1], c[2] - dy * r0); P.setXYZ(k * 2 * NS + NS + j, c[0] + dx * r1, c[1], c[2] - dy * r1); }
          }
          P.needsUpdate = true;
        }
        // ---- la lancha que navega lejos (envuelve a lo largo de la costa)
        if (s.navega) {
          const N = s.navega, [v, k] = s.vNav(t), P = E(N.u, v, lev + 0.02), [dx, dy] = s.dirW(0, 1);
          N.m.position.set(P[0], P[1], P[2]); N.m.rotation.set(0.03 * Math.sin(t * 1.1), Math.atan2(-dy, dx), 0.04 * Math.sin(t * 0.8 + 1), "YXZ");
          N.m.scale.setScalar(Math.max(1e-4, k));
        }
        // ---- los cayucos: uno amarrado al muelle; los demás reman a lo largo del estero
        if (s.flCay) {
          s.cay.forEach((C, i) => {
            let u, v, du = 1, dv = 0, vel = 0, k = 1;
            if (C.quieto) { u = C.u; v = C.v; }
            else {
              const Lr = 2 * (LV - 40), f = ((((C.v0 + LV - 40) + C.dir * C.vel * t) % Lr) + Lr) % Lr;
              v = -(LV - 40) + f; u = C.u; du = 0; dv = C.dir; vel = C.vel;
              k = sv((f) / 12) * sv((Lr - f) / 12);
            }
            const [x, y] = W(u, v), [dx, dy] = s.dirW(du, dv), z = base0 + (lev + aguaEn(u, v)) * M;
            s.flCay.poner(i, x, y, dx, dy, k, 0, vel, { z });
          });
          s.flCay.listo();
        }
        // ---- la gente
        if (s.flG) {
          s.roles.forEach((R, j) => {
            const [u, v, du, dv, vel] = R.f(t), [x, y] = W(u, v), [dx, dy] = s.dirW(du, dv);
            s.flG.poner(j, x, y, dx, dy, 1, 0, vel);
          });
          s.flG.listo();
        }
      }
    },
  };

})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
