// Pieza «trailerhacinado» (ficha: trailerhacinado.json; reglas: scripts/maqueta_tipos/trailerhacinado.py): un tractocamión
// GENÉRICO (sin marca, modelo, color de empresa, placas ni rótulos) con su remolque cerrado tipo caja seca, sobre su tramo:
// - entorno «carretera_montana»: carretera de dos carriles con su raya central, acotamientos, cuneta, talud y cerros con
//   monte tropical detrás; del lado de la cámara, la defensa metálica y un llano con árboles y matas.
// - entorno «patio_autos»: un llano seco a pleno sol, el camión parado en un terreno de grava; detrás, la malla ciclónica y un
//   patio de autos en filas sobre el suelo (genéricos sin marca, nunca apilados: carrocería, cabina con parabrisas, cuatro
//   ruedas con rin); delante, una calle, postes y una vía de tren.
// EL CORTE (`corte` 0–1; la fase «corte» manda): el costado izquierdo del remolque se abate hacia afuera, bisagra abajo,
// hasta quedar como rampa, y deja ver a la gente DE PIE, APRETADA, sin ventanas (con `personajes`, por defecto, gente de la
// biblioteca design/personajes/ —migrantes sin su mochila y gente de a pie por papel—, repartida por la semilla; con
// `personajes: false`, personas genéricas sin rostro ni traje, como antes; `gente` ilustra, no cuenta). LA MARCHA: `fase` 0 = viaja (las ruedas giran y el tramo corre: raya, postes, monte cercano;
// el camión se mece y la gente se balancea), 1 = detenido; `detener_t` frena en 3 s desde ese segundo y lo deja quieto.
// `intermitentes` parpadean (de día y de noche); `calor` = reverberación del aire sobre el asfalto; `frio` = la unidad de frío
// al frente del remolque, sobre la cabina (carcasa con rejillas, apagada: sin vaho ni luz); `respiraderos` = rejillas chicas arriba del costado. De noche: faros, plafones ámbar,
// calaveras y, en el patio, las lámparas de los postes. Seek puro (todo de t; el azar es ctx.hash). Sin colores escritos.
// Marco local (METROS × tamano): f hacia `rumbo` (la cabina), l a su izquierda (el costado que se abre), h arriba; la
// geometría vive en un THREE.Group (posición = lugar, giro = rumbo) con ejes locales (f, h, −l).
(function (MAQ) {
  const TAU = 2 * Math.PI, SH = 2.75, V = 11, BRAKE = 3, LV = 200, P2 = 96;
  const RR = 0.52, RW = 0.28;                         // la llanta: radio y ancho
  const T0 = -14.0, T1 = 2.2, HF = 1.3, HR = 4.1, TW = 1.3;   // el remolque: atrás, frente, piso, techo, medio ancho
  const RC = { carretera_montana: 1.9, patio_autos: 13.0 };
  const fr = (x) => x - Math.floor(x);
  const sm = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / ((b - a) || 1e-9))); return v * v * (3 - 2 * v); };
  // cuánto ha corrido el tramo en t (m) y a qué velocidad (m/s): de la fase base y del frenón de `detener_t`
  const marcha = (p, t) => {
    const v0 = V * (1 - Math.min(1, Math.max(0, p.fase || 0)));
    const T = p.detener_t;
    if (T === null || T === undefined || t < T) return [v0 * t, v0];
    const tau = t - T;
    if (tau < BRAKE) return [v0 * T + v0 * (tau - tau * tau / (2 * BRAKE)), v0 * (1 - tau / BRAKE)];
    return [v0 * T + v0 * BRAKE / 2, 0];
  };
  MAQ.TRAILERHACINADO = { SH, V, BRAKE, marcha, piezas: {} };

  MAQ.PIEZAS.trailerhacinado = {
    orden: 9,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      // ---- los tonos (todos del estilo)
      const cTierraM = lin(COL.tierra_media), cTierraA = lin(COL.tierra_alta), cLuzC = lin(COL.luces), cCosta = lin(COL.costa);
      const cAsf = tonos.asfalto.clone().multiplyScalar(oscuro ? 0.9 : 0.78), cAsf2 = cAsf.clone().lerp(tonos.arena, 0.12);
      const cRaya = tonos.central.clone(), cBorde = tonos.raya.clone();
      const cGrava = tonos.arena.clone().lerp(tonos.asfalto, 0.35), cConc = tonos.pavimento.clone().lerp(tonos.muro, 0.4);
      const cTalud = cTierraA.clone().lerp(cTierraM, 0.4), cTalud2 = cTierraM.clone().lerp(tonos.arena, 0.3);
      const cMonte = tonos.verde.clone().lerp(tonos.campo2, 0.3), cMonte2 = tonos.campo.clone().lerp(tonos.verde, 0.6);
      const cHoja = tonos.verde.clone().multiplyScalar(0.74), cHoja2 = tonos.verde.clone().lerp(cTierraM, 0.2).multiplyScalar(0.82), cMata = tonos.verde.clone().multiplyScalar(0.62);
      const cTronco = cTierraA.clone().lerp(tonos.asfalto, 0.45).multiplyScalar(0.7);
      const cSeco = tonos.arena.clone().lerp(cTierraM, 0.3), cSeco2 = tonos.arena.clone().lerp(cTierraA, 0.25).multiplyScalar(0.95);
      const cPastoS = tonos.arena.clone().lerp(tonos.campo2, 0.3), cMatS = tonos.campo2.clone().lerp(tonos.arena, 0.45).multiplyScalar(0.8);
      // el camión: blanco hueso de caja genérica, tractor gris, chasis oscuro, llantas negras, vidrio oscuro
      const cCaja = tonos.muro.clone().lerp(cCosta, 0.25).multiplyScalar(oscuro ? 0.9 : 1.02), cCajaO = cCaja.clone().multiplyScalar(0.82);
      const cRiel = tonos.muro.clone().lerp(tonos.asfalto, 0.35), cDentro = tonos.linea.clone().lerp(tonos.muro, 0.22).multiplyScalar(oscuro ? 0.6 : 0.42);
      const cPiso = cTierraA.clone().lerp(tonos.linea, 0.45).multiplyScalar(0.7);
      const cTrac = tonos.muro.clone().lerp(tonos.secundario, 0.2).lerp(tonos.asfalto, 0.25), cTracO = cTrac.clone().multiplyScalar(0.78);
      const cChasis = tonos.asfalto.clone().multiplyScalar(oscuro ? 0.7 : 0.38), cLlanta = tonos.asfalto.clone().multiplyScalar(oscuro ? 0.5 : 0.24);
      const cRin = tonos.muro.clone().lerp(tonos.asfalto, 0.4), cCromo = tonos.muro.clone().lerp(cCosta, 0.4).multiplyScalar(1.05);
      const cVidrio = tonos.linea.clone().lerp(tonos.agua, 0.3).multiplyScalar(oscuro ? 0.7 : 0.45);
      const cAmbar = cLuzC.clone(), cRoja = tonos.mal.clone(), cFaro = tonos.muro.clone().lerp(cLuzC, 0.35);
      const cMetal = tonos.muro.clone().lerp(tonos.asfalto, 0.5), cMadera = cTierraA.clone().lerp(cTierraM, 0.5).multiplyScalar(0.8);
      const cAutos = [tonos.mal, tonos.medio, tonos.bien, tonos.secundario, tonos.muro, cTierraA, cCosta].map((c) => c.clone().lerp(cTierraM, 0.35).multiplyScalar(0.85));
      const OCT = [new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array, new THREE.OctahedronGeometry(1, 1).toNonIndexed().attributes.position.array];
      const camisas = [tonos.mal, tonos.medio, tonos.bien, cCosta, tonos.muro, tonos.secundario, cTierraA].map((c) => c.clone().multiplyScalar(0.9));

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K, r = p.rumbo * Math.PI / 180, cr = Math.cos(r), sr = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const base0 = ctx.suelo ? ctx.suelo(p.x, p.y) : ctx.altura(p.x, p.y);
        const MONTE = p.entorno !== "patio_autos", rc = RC[MONTE ? "carretera_montana" : "patio_autos"];
        // de local (f, l) al mundo (x, y) y la luz con la normal local girada al mundo
        const W = (f, l) => [p.x + ((f + SH) * cr - l * sr) * M, p.y + ((f + SH) * sr + l * cr) * M];
        const luzN = (nx, ny, nz) => sombra(nx * cr + nz * sr, ny, -nx * sr + nz * cr);
        // ---- primitivas en ejes locales three (f, h, −l)
        const L3 = (f, l, h) => [f, h, -l];
        const cara = (acc, P, col, ref, kk = 1) => {
          const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
          if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const s = luzN(nx, ny, nz) * kk, q = acc.pos.length / 3;
          for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * s, col.g * s, col.b * s); }
          acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        };
        // caja local: f0..f1, l0..l1, h0..h1 (op.tope: color de la tapa; op.sinFondo)
        const caja = (acc, f0, f1, l0, l1, h0, h1, col, op = {}) => {
          const x0 = f0, x1 = f1, y0 = h0, y1 = h1, z0 = -l1, z1 = -l0;
          const C = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
          const F = [[[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]],
            [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]],
            [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]];
          F.forEach((q, k) => {
            if (k === 5 && !op.fondo) return;
            const m = [0, 1, 2].map((j) => (q[0][j] + q[1][j] + q[2][j] + q[3][j]) / 4 - C[j]);
            cara(acc, q, k === 0 && op.tope ? op.tope : (k === 4 && op.frente ? op.frente : col), m);
          });
        };
        // caja girada en planta (centro f, l; medio largo a, medio ancho b; giro g en rad)
        const cajaG = (acc, f, l, a, b, h0, h1, g, col, tope) => {
          const c = Math.cos(g), s = Math.sin(g), Pp = (x, y, h) => L3(f + x * c - y * s, l + x * s + y * c, h);
          const ctr = L3(f, l, (h0 + h1) / 2);
          const quads = [[[-a, -b, h1], [a, -b, h1], [a, b, h1], [-a, b, h1]], [[-a, -b, h0], [a, -b, h0], [a, -b, h1], [-a, -b, h1]],
            [[a, -b, h0], [a, b, h0], [a, b, h1], [a, -b, h1]], [[a, b, h0], [-a, b, h0], [-a, b, h1], [a, b, h1]], [[-a, b, h0], [-a, -b, h0], [-a, -b, h1], [-a, b, h1]]];
          quads.forEach((q, k) => { const P = q.map(([x, y, h]) => Pp(x, y, h)); const m = [0, 1, 2].map((j) => (P[0][j] + P[1][j] + P[2][j] + P[3][j]) / 4 - ctr[j]); cara(acc, P, k === 0 && tope ? tope : col, m); });
        };
        const tubo = (acc, A, B, rr, seg, col, tapa) => {
          const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
          let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
          const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
          const o = (t) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
          for (let i = 0; i < seg; i++) {
            const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg, va = o(t0), vb = o(t1);
            cara(acc, [S(A, va), S(A, vb), S(B, vb), S(B, va)], col, o((t0 + t1) / 2));
            if (tapa) { cara(acc, [S(B, va), S(B, vb), B, B], tapa, a); cara(acc, [S(A, vb), S(A, va), A, A], tapa, a.map((x) => -x)); }
          }
        };
        const tuboL = (acc, f0, l0, h0, f1, l1, h1, rr, seg, col, tapa) => tubo(acc, L3(f0, l0, h0), L3(f1, l1, h1), rr, seg, col, tapa);
        const gema = (acc, f, l, h, rx, ry, rz, rot, col, fino) => {
          const oct = OCT[fino ? 1 : 0], c0 = Math.cos(rot), s0 = Math.sin(rot), c = new THREE.Color(), P = L3(f, l, h);
          for (let i = 0; i < oct.length; i += 9) {
            const v = [];
            for (let j = 0; j < 9; j += 3) { const x = oct[i + j] * rx, y = oct[i + j + 1] * ry, z = oct[i + j + 2] * rz; v.push([P[0] + x * c0 - z * s0, P[1] + y, P[2] + x * s0 + z * c0]); }
            const e1 = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
            let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
            const n = Math.hypot(nx, ny, nz) || 1; c.copy(col).multiplyScalar(luzN(nx / n, Math.abs(ny / n), nz / n));
            const q = acc.pos.length / 3;
            for (const w of v) { acc.pos.push(w[0], w[1], w[2]); acc.col.push(c.r, c.g, c.b); }
            acc.idx.push(q, q + 1, q + 2);
          }
        };
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        // una losa de suelo en (f, l) con su altura y su color por vértice
        const losa = (acc, f0, f1, l0, l1, cf, cl, hf, colf) => {
          const nu = Math.max(1, Math.round((f1 - f0) / cf)), nv = Math.max(1, Math.round((l1 - l0) / cl)), q0 = acc.pos.length / 3;
          const H = (f, l) => hf(f, l);
          for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
            const f = f0 + (f1 - f0) * i / nu, l = l0 + (l1 - l0) * j / nv, h = H(f, l);
            const gf = (H(f + 0.5, l) - H(f - 0.5, l)), gl = (H(f, l + 0.5) - H(f, l - 0.5));
            const nn = Math.hypot(gf, 1, gl) || 1, s = luzN(-gf / nn, 1 / nn, gl / nn), c = colf(f, l, h);
            acc.pos.push(f, h, -l); acc.col.push(c.r * s, c.g * s, c.b * s);
          }
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = q0 + i * (nv + 1) + j, b = a + nv + 1; acc.idx.push(a, b + 1, b, a, a + 1, b + 1); }
        };
        const nueva = () => malla.nueva();
        const mats = [];
        const raiz = new THREE.Group(); raiz.position.set(p.x, base0, -p.y); raiz.rotation.y = r; raiz.scale.setScalar(M); scene.add(raiz);
        const grupo = (padre) => { const g = new THREE.Group(); (padre || raiz).add(g); return g; };
        const poner = (acc, padre, op, orden) => {
          if (!acc.idx.length) return null;
          const m = new THREE.Mesh(malla.geometria(acc), malla.material(op || {})); m.frustumCulled = false; m.renderOrder = orden || 3;
          (padre || raiz).add(m); mats.push(m.material); return m;
        };
        const mundo = grupo(), corre = grupo(), camion = grupo(raiz);
        camion.position.x = SH; corre.position.x = 0;
        const cuerpo = grupo(camion);
        const luces = [];   // puntos que brillan: [f, l, h, tamaño, clase] en ejes del camión (clase: faro · ambar · roja · int · poste)

        // ======================================================================== EL TRAMO
        const fijo = nueva(), fijoV = nueva(), suelo = nueva(), rueda = nueva(), arb = nueva(), malla1 = nueva();
        const arbol = (acc, f, l, h0, alto, k, tropical) => {
          tuboL(acc, f, l, h0 - 0.2, f, l, h0 + alto * 0.55, 0.05 * alto * 0.5 + 0.1, 6, cTronco, null);
          const nc = 2 + Math.floor(2 * hz(k, 80));
          for (let c = 0; c < nc; c++) {
            const a = TAU * hz(k * 5 + c, 81), dd = alto * 0.16 * hz(k * 5 + c, 82), rr = alto * (0.24 + 0.1 * hz(k * 5 + c, 83));
            const col = (tropical ? (hz(k, 86) < 0.5 ? cHoja : cHoja2) : (hz(k, 86) < 0.5 ? cMatS : cSeco2)).clone().multiplyScalar(0.82 + 0.3 * hz(k * 5 + c, 87));
            gema(acc, f + dd * Math.cos(a), l + dd * Math.sin(a), h0 + alto * (0.62 + 0.16 * hz(k * 5 + c, 84)), rr, rr * (tropical ? 0.72 : 0.5), rr, hz(k * 5 + c, 85) * TAU, col, alto > 9);
          }
        };
        const mata = (acc, f, l, h, R, k, col) => {
          const nc = 2 + Math.floor(2 * hz(k, 70));
          for (let c = 0; c < nc; c++) { const a = TAU * hz(k * 7 + c, 71), dd = R * 0.5 * hz(k * 7 + c, 72), rr = R * (0.6 + 0.4 * hz(k * 7 + c, 73));
            gema(acc, f + dd * Math.cos(a), l + dd * Math.sin(a), h + rr * 0.5, rr, rr * 0.7, rr, hz(k * 7 + c, 74) * TAU, col.clone().multiplyScalar(0.8 + 0.3 * hz(k * 7 + c, 76)), false); }
        };
        // la planta de hoja ancha (platanillo genérico): un tallo y hojas largas en abanico
        const platanillo = (acc, f, l, h0, alto, k) => {
          tuboL(acc, f, l, h0, f, l, h0 + alto * 0.6, 0.09, 6, cHoja2.clone().lerp(cTronco, 0.4), null);
          const nh = 5;
          for (let i = 0; i < nh; i++) {
            const a = TAU * (i / nh + hz(k, 90)), L = alto * (0.55 + 0.2 * hz(k * 9 + i, 91)), w = 0.35 * alto * 0.25;
            const ca = Math.cos(a), sa = Math.sin(a), h1 = h0 + alto * 0.6, tipF = f + ca * L, tipL = l + sa * L, hT = h1 + alto * 0.1 - 0.5 * L * L / alto;
            const mF = f + ca * L * 0.5, mL = l + sa * L * 0.5, hM = h1 + alto * 0.22;
            const col = cHoja.clone().lerp(tonos.campo2, 0.25).multiplyScalar(0.85 + 0.25 * hz(k * 9 + i, 92));
            cara(acc, [L3(f, l, h1), L3(mF - sa * w, mL + ca * w, hM), L3(tipF, tipL, hT), L3(mF + sa * w, mL - ca * w, hM)], col, [0, 1, 0]);
          }
        };
        const hTalud = (l) => (l > -4.6 ? 0 : 9 * sm(-4.6, -15, l));
        const HFAR = (f, l) => 9 + (55 + 30 * ruido(f, 0, 90, 300)) * sm(-40, -150, l) * (0.55 + 0.45 * ruido(f, l, 60, 301));
        if (MONTE) {
          // --- la carretera: asfalto con su textura, líneas de orilla (continuas) y la raya central (corre con el tramo)
          losa(suelo, -LV, LV, rc - 4.4, rc + 4.4, 8, 1.1, () => 0.04, (f, l) => cAsf.clone().lerp(cAsf2, ruido(f, l, 6, 2)).multiplyScalar(0.94 + 0.1 * ruido(f, l, 1.5, 3)).lerp(cAsf.clone().multiplyScalar(0.85), Math.abs(l - rc - 1.75) < 0.6 || Math.abs(l - rc + 1.75) < 0.6 ? 0.4 : 0));
          for (const s of [-1, 1]) caja(fijo, -LV, LV, rc + s * 3.6 - 0.08, rc + s * 3.6 + 0.08, 0.04, 0.055, cBorde);
          // acotamiento de grava, cuneta de concreto y el talud cortado que sube a la loma
          losa(suelo, -LV, LV, rc + 4.4, rc + 5.8, 10, 0.7, () => 0.03, (f, l) => cGrava.clone().multiplyScalar(0.9 + 0.14 * ruido(f, l, 2, 4)));
          losa(suelo, -LV, LV, -3.6, rc - 4.4, 10, 0.5, () => 0.03, (f, l) => cGrava.clone().multiplyScalar(0.88 + 0.14 * ruido(f, l, 2, 5)));
          caja(fijo, -LV, LV, -4.5, -3.6, 0.0, 0.08, cConc, { tope: cConc.clone().multiplyScalar(0.8) });
          caja(fijo, -LV, LV, -4.62, -4.5, 0.0, 0.3, cConc);
          // --- la defensa metálica (viga continua; sus postes corren con el tramo)
          const lD = rc + 5.3;
          caja(fijo, -LV, LV, lD - 0.05, lD + 0.05, 0.52, 0.8, cMetal, { tope: cMetal.clone().multiplyScalar(1.15) });
          caja(fijo, -LV, LV, lD - 0.02, lD + 0.06, 0.6, 0.72, cMetal.clone().multiplyScalar(0.8));
          // --- el llano de la cámara (+l) y el talud con la loma (−l)
          losa(suelo, -LV, LV, rc + 5.8, 170, 10, 6, (f, l) => 0.02 + 0.6 * sm(rc + 12, 60, l) * ruido(f, l, 40, 6), (f, l) => cMonte.clone().lerp(cMonte2, ruido(f, l, 22, 7)).multiplyScalar(0.88 + 0.14 * ruido(f, l, 5, 8)));
          losa(suelo, -LV, LV, -40, -4.62, 8, 0.9, (f, l) => hTalud(l), (f, l, h) => {
            const k = sm(-4.6, -13, l), cap = sm(0.2, 0.8, 0.5 + 0.5 * Math.sin(h * 2.3 + 1.5 * ruido(f, l, 9, 9)));
            return cTalud.clone().lerp(cTalud2, cap * (1 - sm(-12.5, -15.5, l))).lerp(cMonte, sm(-13, -16.5, l)).lerp(cMonte2, sm(-18, -40, l) * ruido(f, l, 18, 10)).multiplyScalar(0.86 + 0.16 * ruido(f, l, 3, 11) * k + 0.06);
          });
          losa(suelo, -LV, LV, -230, -40, 10, 8, HFAR, (f, l, h) => cMonte2.clone().lerp(cMonte, ruido(f, l, 30, 12)).lerp(cHoja2, sm(20, 70, h) * 0.5).multiplyScalar(0.84 + 0.18 * ruido(f, l, 9, 13)));
          // los cerros lejanos con su monte: árboles fijos (lejos no corren)
          for (let i = 0; i < 230; i++) {
            const f = (hz(i, 20) - 0.5) * 2 * (LV - 10), l = -44 - 150 * Math.pow(hz(i, 21), 0.8), h = HFAR(f, l);
            arbol(arb, f, l, h, 9 + 9 * hz(i, 22), 5000 + i, true);
          }
          for (let i = 0; i < 60; i++) {
            const f = (hz(i, 23) - 0.5) * 2 * (LV - 10), l = 70 + 90 * hz(i, 24);
            arbol(arb, f, l, 0.4, 8 + 7 * hz(i, 25), 6000 + i, true);
          }
          // --- lo que corre con el tramo (un patrón que se repite cada P2 m; el grupo se corre −(s mod P)): la raya central,
          // los postes de la defensa y los delineadores, el monte del talud y del llano cercano
          const cor = nueva(), corA = nueva();
          for (let f = -LV; f < LV + P2; f += 12) caja(cor, f, f + 4.5, rc - 0.07, rc + 0.07, 0.04, 0.056, cRaya);
          for (let f = -LV; f < LV + P2; f += 4) { caja(cor, f - 0.08, f + 0.08, lD + 0.05, lD + 0.21, 0, 0.82, cMetal.clone().multiplyScalar(0.7)); }
          for (let f = -LV + 2; f < LV + P2; f += 24) for (const l of [-3.75]) { caja(cor, f - 0.06, f + 0.06, l - 0.06, l + 0.06, 0, 1.0, cConc); caja(cor, f - 0.065, f + 0.065, l - 0.065, l + 0.065, 0.82, 0.92, cAmbar); }
          for (let rep = 0; rep * P2 < 2 * LV + P2; rep++) {
            const f0 = -LV + rep * P2;
            for (let i = 0; i < 12; i++) {   // árboles y platanillos sobre el talud y la loma cercana
              const f = f0 + P2 * hz(i, 30), l = -14 - 25 * hz(i, 31);
              if (hz(i, 32) < 0.6) arbol(corA, f, l, hTalud(l), 8 + 8 * hz(i, 33), 100 + i, true); else platanillo(corA, f, l, hTalud(l), 3.2 + 1.8 * hz(i, 34), 200 + i);
            }
            for (let i = 0; i < 26; i++) { const f = f0 + P2 * hz(i, 49), l = -5.5 - 8 * hz(i, 50); if (ruido(f, l, 7, 51) < 0.45) continue; mata(corA, f, l, hTalud(l) - 0.1, 0.35 + 0.5 * hz(i, 52), 700 + i, hz(i, 53) < 0.5 ? cMonte2 : cHoja2); }
            for (let i = 0; i < 16; i++) { const f = f0 + P2 * hz(i, 35), l = -9.5 - 6 * hz(i, 36); mata(corA, f, l, hTalud(l), 0.5 + 0.7 * hz(i, 37), 300 + i, hz(i, 38) < 0.5 ? cMata : cHoja2); }
            for (let i = 0; i < 9; i++) {    // del lado de la cámara: árboles sueltos, platanillos y matas más allá de la defensa
              const f = f0 + P2 * hz(i, 40), l = rc + 12 + 26 * hz(i, 41);
              if (hz(i, 42) < 0.55) arbol(corA, f, l, 0.1, 6 + 6 * hz(i, 43), 400 + i, true); else platanillo(corA, f, l, 0.05, 2.6 + 1.6 * hz(i, 44), 500 + i);
            }
            for (let i = 0; i < 14; i++) { const f = f0 + P2 * hz(i, 45), l = rc + 6.2 + 8 * hz(i, 46); mata(corA, f, l, 0.05, 0.35 + 0.5 * hz(i, 47), 600 + i, hz(i, 48) < 0.5 ? cMata : cHoja2); }
          }
          poner(cor, corre, { desfase: 3 }, 3); poner(corA, corre, {}, 3);
        } else {
          // ================= el llano seco junto al patio de autos
          const lC = rc;
          losa(suelo, -LV, LV, -230, 170, 10, 4, () => 0.02, (f, l) => cSeco.clone().lerp(cSeco2, ruido(f, l, 26, 50)).lerp(cGrava, Math.abs(l) < 8 ? 0.55 * (1 - sm(5, 8, Math.abs(l))) : 0).multiplyScalar(0.88 + 0.14 * ruido(f, l, 4, 51)));
          // la calle (asfalto gastado, líneas) y el terreno de grava donde quedó el camión, con huellas de llanta
          losa(suelo, -LV, LV, lC - 4, lC + 4, 8, 1, () => 0.05, (f, l) => cAsf.clone().lerp(cAsf2, 0.4 + 0.5 * ruido(f, l, 5, 52)).multiplyScalar(0.95 + 0.1 * ruido(f, l, 1.2, 53)));
          for (const s of [-1, 1]) caja(fijo, -LV, LV, lC + s * 3.5 - 0.07, lC + s * 3.5 + 0.07, 0.05, 0.062, cBorde);
          for (let i = 0; i < 2; i++) losa(suelo, -40, 40, -1.3 + i * 2.1 - 0.3, -1.3 + i * 2.1 + 0.3, 4, 0.6, () => 0.035, (f, l) => cGrava.clone().multiplyScalar(0.72 + 0.1 * ruido(f, l, 2, 54)));
          // la vía del tren del lado de la cámara: balasto, durmientes y rieles
          const lT = lC + 11;
          caja(fijo, -LV, LV, lT - 1.9, lT + 1.9, 0.0, 0.32, cGrava.clone().multiplyScalar(0.8), { tope: cGrava.clone().multiplyScalar(0.92) });
          for (let f = -LV + 0.3; f < LV; f += 0.65) caja(fijo, f - 0.11, f + 0.11, lT - 1.3, lT + 1.3, 0.32, 0.46, cMadera.clone().multiplyScalar(0.8 + 0.25 * hz(Math.round(f * 3), 55)));
          for (const s of [-1, 1]) { caja(fijo, -LV, LV, lT + s * 0.72 - 0.04, lT + s * 0.72 + 0.04, 0.46, 0.6, cMetal); caja(fijo, -LV, LV, lT + s * 0.72 - 0.06, lT + s * 0.72 + 0.06, 0.46, 0.49, cMetal.clone().multiplyScalar(0.7)); }
          // la malla ciclónica detrás del camión: postes, travesaño, la malla (translúcida) y su alambre de púas
          const lF = -7.5;
          for (let f = -LV + 1; f < LV; f += 3) tuboL(fijo, f, lF, 0, f, lF, 2.25, 0.04, 6, cMetal, cMetal);
          tuboL(fijo, -LV, lF, 2.1, LV, lF, 2.1, 0.03, 6, cMetal, null);
          for (const h of [2.32, 2.45]) tuboL(fijo, -LV, lF + 0.1, h, LV, lF + 0.1, h, 0.01, 4, cMetal, null);
          caja(malla1, -LV, LV, lF - 0.01, lF + 0.01, 0.05, 2.1, cMetal.clone().multiplyScalar(0.9));
          // el patio: hileras de autos en el suelo (uno junto al otro, nunca apilados), en pares espalda con espalda y pasillos
          // de tierra; cada auto genérico sin marca: carrocería con defensas, la cabina de vidrio con parabrisas y medallón
          // inclinados y el techo del color del auto, y sus cuatro ruedas (llanta con rin) que se leen a 25–40 m
          const cVidA = cVidrio.clone().multiplyScalar(0.85), cDef = cChasis.clone().multiplyScalar(1.5), cCal = tonos.mal.clone().multiplyScalar(0.8);
          const auto = (f, l, g, k, seg) => {
            const col = cAutos[Math.floor(hz(k, 60) * cAutos.length) % cAutos.length].clone().multiplyScalar(0.82 + 0.3 * hz(k, 61));
            const a = 2.2 + 0.18 * hz(k, 62), b = 0.86, alto = hz(k, 63) < 0.25 ? 0.12 : 0;   // algún auto más alto (camioneta)
            const c = Math.cos(g), s = Math.sin(g), Pp = (x, y, h) => L3(f + x * c - y * s, l + x * s + y * c, h);
            const h0 = 0.3, h1 = 0.76 + alto, h2 = 1.36 + alto * 1.6;
            cajaG(fijo, f, l, a, b, h0, h1, g, col, col.clone().multiplyScalar(1.12));                       // la carrocería
            for (const sx of [-1, 1]) cajaG(fijo, f + sx * (a + 0.03) * c, l + sx * (a + 0.03) * s, 0.07, b + 0.03, h0 + 0.02, h0 + 0.2, g, cDef, cDef);   // defensas
            cajaG(fijo, f - (a - 0.02) * c, l - (a - 0.02) * s, 0.03, b * 0.7, h1 - 0.16, h1 - 0.06, g, cCal, cCal);   // calaveras atrás
            // la cabina: base de x0 a x1, techo de x2 a x3 (parabrisas adelante, medallón atrás)
            const x0 = -1.15 + 0.1 * hz(k, 64), x1 = 0.85, x2 = -0.75, x3 = 0.2, bb = b * 0.95, bt = b * 0.8;
            const ctr = Pp((x0 + x1) / 2, 0, (h1 + h2) / 2), Q = (q) => q.map(([x, y, h]) => Pp(x, y, h));
            const car = (q, cc) => { const P = Q(q); cara(fijo, P, cc, [0, 1, 2].map((j) => (P[0][j] + P[1][j] + P[2][j] + P[3][j]) / 4 - ctr[j])); };
            car([[x2, -bt, h2], [x3, -bt, h2], [x3, bt, h2], [x2, bt, h2]], col.clone().multiplyScalar(1.15));   // el techo
            car([[x1, -bb, h1], [x1, bb, h1], [x3, bt, h2], [x3, -bt, h2]], cVidA);                               // el parabrisas
            car([[x0, bb, h1], [x0, -bb, h1], [x2, -bt, h2], [x2, bt, h2]], cVidA);                               // el medallón
            for (const sy of [-1, 1]) {
              car([[x0, sy * bb, h1], [x1, sy * bb, h1], [x3, sy * bt, h2], [x2, sy * bt, h2]], cVidrio);          // las ventanas
              const xm = (x0 + x1) / 2 - 0.1;   // el poste de en medio, del color del auto
              car([[xm - 0.07, sy * (bb + 0.005), h1], [xm + 0.07, sy * (bb + 0.005), h1], [xm + 0.05, sy * (bt + 0.005), h2], [xm - 0.09, sy * (bt + 0.005), h2]], col);
            }
            // las cuatro ruedas: llanta oscura con su rin claro hacia afuera
            for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
              const x = sx * (a - 0.68), A = Pp(x, sy * (b - 0.12), 0.33), B = Pp(x, sy * (b + 0.06), 0.33);
              tubo(fijo, A, B, 0.33, seg, cLlanta, null);
              // la cara de afuera: el anillo de la llanta y el rin (un disco claro), girados con la rueda
              const e = Pp(0, sy, 0), o = Pp(0, 0, 0), n = [e[0] - o[0], e[1] - o[1], e[2] - o[2]], ex = Pp(1, 0, 0), ux = [ex[0] - o[0], ex[1] - o[1], ex[2] - o[2]];
              const pt = (ang, rr, dd) => [B[0] + (Math.cos(ang) * ux[0]) * rr + n[0] * dd, B[1] + Math.sin(ang) * rr, B[2] + (Math.cos(ang) * ux[2]) * rr + n[2] * dd];
              for (let q = 0; q < seg; q++) {
                const t0 = TAU * q / seg, t1 = TAU * (q + 1) / seg;
                cara(fijo, [pt(t0, 0.33, 0), pt(t1, 0.33, 0), pt(t1, 0.2, 0), pt(t0, 0.2, 0)], cLlanta, n);
                cara(fijo, [pt(t0, 0.2, 0.01), pt(t1, 0.2, 0.01), pt(t1, 0.05, 0.02), pt(t0, 0.05, 0.02)], cRin, n);
              }
            }
          };
          let ka = 0;
          const filas = [-11.6, -16.9, -28.2, -33.5, -44.8, -50.1];
          filas.forEach((l, row) => {
            const ancho = row < 2 ? 56 : row < 4 ? 50 : 44, seg = row < 2 ? 10 : row < 4 ? 8 : 6, frente = row % 2 ? 1 : -1;
            for (let f = -ancho; f < ancho; f += 2.75 + 0.35 * hz(ka, 59)) {
              ka++; if (hz(ka, 65) < 0.1) continue;                  // un lugar vacío de vez en cuando
              const g = Math.PI / 2 * frente + (hz(ka, 67) - 0.5) * 0.1;
              auto(f + (hz(ka, 68) - 0.5) * 0.3, l + (hz(ka, 66) - 0.5) * 0.4, g, ka, seg);
            }
          });
          { const f0 = 34, f1 = 64, l0 = -78, l1 = -66;   // la bodega de lámina al fondo del patio
            caja(fijo, f0, f1, l0, l1, 0, 6.2, cMetal.clone().lerp(cSeco, 0.35));
            for (let f = f0; f <= f1; f += 0.8) caja(fijo, f - 0.05, f + 0.05, l1, l1 + 0.04, 0, 6.2, cMetal.clone().lerp(cSeco, 0.2).multiplyScalar(0.85));
            cajaG(fijo, (f0 + f1) / 2, l0 + 3, (f1 - f0) / 2 + 0.3, 3.4, 6.2, 6.5, 0, cMetal.clone().multiplyScalar(0.9), cMetal.clone().multiplyScalar(1.05));
            cajaG(fijo, (f0 + f1) / 2, l1 - 3, (f1 - f0) / 2 + 0.3, 3.4, 6.2, 6.8, 0, cMetal.clone().multiplyScalar(0.9), cMetal.clone().multiplyScalar(1.1)); }
          // postes de luz a lo largo de la calle (lámpara encendida de noche)
          for (let f = -LV + 15; f < LV; f += 45) {
            const l = lC - 5.2;
            tuboL(fijo, f, l, 0, f, l, 9, 0.13, 10, cMadera, cMadera); tuboL(fijo, f, l, 8.6, f, l + 2.4, 8.7, 0.05, 6, cMetal, null);
            caja(fijoV, f - 0.35, f + 0.35, l + 2.1, l + 2.6, 8.45, 8.6, cMetal);
            luces.push([f - SH, l + 2.35, 8.4, 2.8, "poste"]);
          }
          for (const h of [8.2, 7.6]) tuboL(fijo, -LV + 15, lC - 5.2, h, LV, lC - 5.2, h, 0.012, 4, cTronco, null);
          // pasto seco en mechones, matorral y algún árbol ralo
          for (let i = 0; i < 260; i++) {
            const f = (hz(i, 70) - 0.5) * 2 * (LV - 5), q = hz(i, 72), l = q < 0.4 ? -6.6 - 0.8 * hz(i, 73) : q < 0.75 ? lC + 4.3 + 2.4 * hz(i, 73) : -6 + 14 * hz(i, 73);
            if (q >= 0.75 && Math.abs(f) < 16 && Math.abs(l) < 2.2) continue;
            mata(fijoV, f, l, 0.02, 0.18 + 0.3 * hz(i, 74), 7000 + i, hz(i, 75) < 0.5 ? cPastoS : cMatS);
          }
          for (let i = 0; i < 110; i++) {
            const f = (hz(i, 76) - 0.5) * 2 * (LV - 5), l = lT + 3 + 90 * hz(i, 77);
            if (hz(i, 78) < 0.25) arbol(arb, f, l, 0.02, 4 + 3 * hz(i, 79), 8000 + i, false); else mata(arb, f, l, 0.02, 0.4 + 0.8 * hz(i, 80), 8100 + i, hz(i, 81) < 0.5 ? cMatS : cPastoS);
          }
          // lo que corre (si el camión viaja por aquí): la raya central
          const cor = nueva();
          for (let f = -LV; f < LV + P2; f += 12) caja(cor, f, f + 4.5, lC - 0.07, lC + 0.07, 0.05, 0.064, cRaya);
          poner(cor, corre, { desfase: 3 }, 3);
        }
        poner(suelo, mundo, { desfase: 2, textura: 0.4 }, 2);
        poner(fijo, mundo, { desfase: 1 }, 3);
        poner(fijoV, mundo, {}, 3);
        poner(arb, mundo, {}, 3);
        if (malla1.idx.length) poner(malla1, mundo, { alfa: 0.38 }, 4);

        // ======================================================================== EL CAMIÓN (en ejes de `camion`: f desde el origen de la geometría)
        const tr = nueva(), rem = nueva(), dent = nueva(), lucesA = nueva(), intA = nueva();
        // --- el chasis del tractor: largueros, defensa, tanques de combustible, quinta rueda, escalones, guardafangos
        for (const s of [-1, 1]) caja(tr, -0.8, 8.25, s * 0.38, s * 0.52, 0.72, 1.05, cChasis);
        for (const f of [-0.6, 1.0, 3.2, 5.4, 7.6]) caja(tr, f - 0.06, f + 0.06, -0.52, 0.52, 0.76, 0.98, cChasis);
        caja(tr, -0.2, 1.9, -0.95, 0.95, 0.98, 1.04, cChasis);                 // la plataforma
        caja(tr, 0.45, 1.55, -0.55, 0.55, 1.04, 1.13, cMetal);                 // la quinta rueda
        caja(tr, 8.2, 8.55, -1.25, 1.25, 0.5, 0.98, cCromo, { tope: cCromo.clone().multiplyScalar(1.1), frente: cCromo.clone().multiplyScalar(0.95) });
        for (const s of [-1, 1]) {
          tubo(tr, L3(3.55, s * 0.92, 0.82), L3(5.05, s * 0.92, 0.82), 0.33, 14, cCromo, cCromo.clone().multiplyScalar(0.85));
          for (const f of [3.75, 4.85]) caja(tr, f - 0.04, f + 0.04, s * 0.6, s * 1.26, 0.48, 1.16, cChasis);
          caja(tr, 5.2, 5.8, s * 0.95 - 0.3, s * 0.95 + 0.3, 0.55, 0.62, cMetal); caja(tr, 5.2, 5.8, s * 0.95 - 0.3, s * 0.95 + 0.3, 0.9, 0.97, cMetal);
          // guardafangos de las llantas motrices y del eje delantero (cuartos de caja inclinados)
          caja(tr, -0.55, 2.05, s * 0.6, s * 1.32, 1.06, 1.1, cChasis.clone().multiplyScalar(1.3));
          caja(tr, 6.6, 7.85, s * 1.02, s * 1.3, 1.05, 1.15, cTracO);
          // los escapes verticales detrás de la cabina y el filtro de aire
          tuboL(tr, 2.85, s * 1.05, 1.2, 2.85, s * 1.05, 4.15, 0.075, 12, cCromo, cChasis);
          tuboL(tr, 2.85, s * 1.05, 3.5, 2.85, s * 1.05, 3.95, 0.09, 12, cCromo.clone().multiplyScalar(0.9), null);
          tuboL(tr, 6.55, s * 1.16, 1.36, 6.55, s * 1.16, 2.25, 0.17, 12, cTracO, cTrac);
        }
        // --- la cabina con dormitorio y su alerón, el cofre largo con la parrilla, el parabrisas, puertas y espejos
        caja(tr, 3.0, 4.65, -1.22, 1.22, 1.2, 3.25, cTrac, { tope: cTracO });
        // el alerón del techo hasta la altura de la caja (con `frio`, más bajo: la unidad de frío asoma sobre la cabina)
        cajaG(tr, 3.8, 0, 0.82, 1.18, 3.25, p.frio ? 3.42 : 3.92, 0, cTrac, cTracO);
        caja(tr, 4.65, 6.3, -1.2, 1.2, 1.2, 3.05, cTrac, { tope: cTracO });
        // el parabrisas inclinado (dos paños) y las ventanas de las puertas
        for (const s of [-1, 1]) {
          cara(tr, [L3(6.32, s * 0.04, 2.05), L3(6.32, s * 1.12, 2.05), L3(6.08, s * 1.1, 2.95), L3(6.08, s * 0.04, 2.95)], cVidrio, [1, 0.3, 0]);
          cara(tr, [L3(5.0, s * 1.215, 2.1), L3(6.05, s * 1.215, 2.1), L3(5.85, s * 1.215, 2.85), L3(5.0, s * 1.215, 2.85)], cVidrio, [0, 0, -s]);
          caja(tr, 4.95, 4.98, s * 1.2, s * 1.23, 1.3, 2.95, cTracO);         // la junta de la puerta
          caja(tr, 5.6, 5.75, s * 1.22, s * 1.25, 1.85, 1.9, cCromo);          // la manija
          // el espejo con su brazo
          tuboL(tr, 6.15, s * 1.2, 2.45, 6.1, s * 1.55, 2.45, 0.025, 6, cChasis, null);
          caja(tr, 6.0, 6.12, s * 1.5, s * 1.68, 2.0, 2.65, cChasis);
          // las ventanitas del dormitorio
          caja(tr, 3.6, 4.1, s * 1.22, s * 1.23, 2.45, 2.75, cVidrio);
        }
        cara(tr, [L3(6.3, -1.2, 3.05), L3(6.3, 1.2, 3.05), L3(6.07, 1.12, 2.98), L3(6.07, -1.12, 2.98)], cTracO, [0.3, 1, 0]);
        // el cofre: sube en rampa hacia la cabina, con salpicaderas y la parrilla al frente
        caja(tr, 6.3, 8.15, -0.98, 0.98, 1.15, 1.85, cTrac, { tope: cTrac.clone().multiplyScalar(1.06) });
        cara(tr, [L3(6.3, -0.98, 1.85), L3(6.3, 0.98, 1.85), L3(6.3, 0.95, 2.02), L3(6.3, -0.95, 2.02)], cTracO, [1, 0, 0]);
        cara(tr, [L3(6.3, -0.95, 2.02), L3(6.3, 0.95, 2.02), L3(8.15, 0.98, 1.85), L3(8.15, -0.98, 1.85)], cTrac.clone().multiplyScalar(1.08), [0.08, 1, 0]);
        caja(tr, 8.15, 8.22, -0.62, 0.62, 1.12, 1.92, cCromo);                  // el marco de la parrilla
        for (let i = 0; i < 7; i++) { const h = 1.2 + i * 0.1; caja(tr, 8.22, 8.25, -0.55, 0.55, h, h + 0.04, cChasis); }
        for (const s of [-1, 1]) caja(tr, 6.6, 8.1, s * 0.98, s * 1.28, 1.15, 1.35, cTrac);   // salpicaderas
        // los faros y las luces de gálibo de la cabina (partes que encienden)
        const l0A = lucesA.pos.length / 3;
        for (const s of [-1, 1]) { caja(lucesA, 8.16, 8.24, s * 0.72, s * 0.98, 1.3, 1.5, cFaro); luces.push([8.3, s * 0.85, 1.4, 1.1, "faro"]); }
        for (const l of [-0.5, -0.25, 0, 0.25, 0.5]) { caja(lucesA, 6.2, 6.3, l - 0.05, l + 0.05, 3.06, 3.12, cAmbar); luces.push([6.28, l, 3.1, 0.45, "ambar"]); }
        malla.marcarLuz(lucesA, l0A, 1);
        // --- el remolque: la caja (sin el costado izquierdo, que se abate), los rieles, costillas, puertas traseras, patas, defensa
        const fA = T0, fB = T1;
        caja(rem, fA, fB, -TW, TW, HR - 0.08, HR, cCaja, { tope: cCaja.clone().multiplyScalar(1.05) });       // el techo
        caja(rem, fA, fB, -TW, -TW + 0.05, HF, HR, cCaja);                     // el costado derecho
        caja(rem, fB - 0.05, fB, -TW, TW, HF, HR, cCaja);                      // el frente
        caja(rem, fA, fB, -TW - 0.03, TW + 0.03, HF - 0.14, HF + 0.02, cRiel, { tope: cRiel });   // el riel de abajo (el piso)
        caja(rem, fA, fB, -TW - 0.03, TW + 0.03, HR - 0.14, HR + 0.01, cRiel, { tope: cCaja });   // el riel de arriba
        for (let f = fA + 1.2; f < fB - 0.3; f += 1.22) caja(rem, f - 0.04, f + 0.04, -TW - 0.035, -TW, HF + 0.02, HR - 0.14, cCajaO);   // costillas del costado derecho
        for (const l of [-TW + 0.04, TW - 0.04]) caja(rem, fB - 0.02, fB + 0.04, l - 0.04, l + 0.04, HF, HR, cCajaO);
        // el bastidor de abajo: largueros, travesaños, las patas de apoyo y la defensa trasera, loderas
        for (const s of [-1, 1]) caja(rem, fA + 0.2, -0.95, s * 0.42, s * 0.52, HF - 0.42, HF - 0.14, cChasis);
        for (let f = fA + 0.8; f < -1.0; f += 0.9) caja(rem, f - 0.04, f + 0.04, -1.2, 1.2, HF - 0.3, HF - 0.18, cChasis);
        for (const s of [-1, 1]) { caja(rem, -1.62, -1.48, s * 0.95, s * 1.09, 0.25, HF - 0.18, cMetal); caja(rem, -1.72, -1.38, s * 0.86, s * 1.18, 0.18, 0.25, cMetal); }
        tuboL(rem, -1.55, -0.95, 0.7, -1.55, 0.95, 0.7, 0.03, 6, cMetal, null);
        caja(rem, fA - 0.05, fA + 0.12, -1.15, 1.15, 0.42, 0.56, cChasis);
        for (const s of [-1, 1]) caja(rem, fA + 0.12, fA + 0.2, s * 0.85, s * 0.95, 0.56, HF - 0.18, cChasis);
        caja(rem, -13.0, -10.9, -0.6, 0.6, 0.95, HF - 0.14, cChasis);      // el carro deslizante de los ejes
        for (const s of [-1, 1]) { caja(rem, fA + 0.55, fA + 0.6, s * 0.75, s * 1.25, 0.25, 0.95, cChasis); caja(rem, -0.95, -0.9, s * 0.62, s * 1.3, 0.25, 1.05, cChasis); }
        // las puertas traseras: dos hojas, bisagras, cuatro barras de cierre con sus manijas
        caja(rem, fA - 0.06, fA, -TW, TW, HF, HR, cCaja.clone().multiplyScalar(0.95));
        caja(rem, fA - 0.09, fA - 0.03, -0.02, 0.02, HF + 0.05, HR - 0.1, cCajaO);
        for (const l of [-1.0, -0.55, 0.55, 1.0]) {
          tuboL(rem, fA - 0.12, l, HF + 0.1, fA - 0.12, l, HR - 0.15, 0.025, 6, cMetal, null);
          caja(rem, fA - 0.2, fA - 0.1, l - 0.03, l + 0.2, HF + 0.85, HF + 0.92, cMetal);
        }
        for (const s of [-1, 1]) for (const h of [HF + 0.4, HF + 1.4, HF + 2.4]) caja(rem, fA - 0.1, fA - 0.02, s * TW - 0.08, s * TW + 0.02 * s, h, h + 0.16, cMetal);
        // la unidad de frío al frente (apagada, sin vaho ni luz): la carcasa gris montada arriba del frente del remolque, que
        // asoma sobre la cabina; al frente, su marco y dos rejillas grandes del condensador con sus lamas; a los costados,
        // persianas; abajo, la caja de control y el tanque de diésel de la unidad bajo el remolque. Lee «caja refrigerada».
        if (p.frio) {
          const fF = fB + 0.74, cU = cMetal.clone().lerp(cCaja, 0.35), cUO = cU.clone().multiplyScalar(0.78), cRej = cChasis.clone().multiplyScalar(1.1), cLama = cU.clone().multiplyScalar(0.62);
          caja(rem, fB, fF - 0.06, -0.94, 0.94, 2.0, 3.98, cU, { tope: cU.clone().multiplyScalar(1.1) });                 // la carcasa
          cajaG(rem, fF - 0.1, 0, 0.1, 0.9, 3.86, 3.96, 0, cUO, cU.clone().multiplyScalar(1.05));                           // el bisel de arriba
          caja(rem, fF - 0.06, fF, -0.94, 0.94, 2.0, 3.86, cUO);                                                             // el marco del frente
          for (const [h0, h1] of [[2.12, 2.92], [3.02, 3.76]]) {                                                            // las dos rejillas
            caja(rem, fF, fF + 0.02, -0.8, 0.8, h0, h1, cRej);
            for (let h = h0 + 0.07; h < h1 - 0.04; h += 0.1) caja(rem, fF + 0.02, fF + 0.045, -0.78, 0.78, h, h + 0.035, cLama);
            for (const l of [-0.4, 0, 0.4]) caja(rem, fF + 0.02, fF + 0.05, l - 0.025, l + 0.025, h0, h1, cUO);
          }
          for (const sl of [-1, 1]) {                                                                                         // persianas de los costados
            for (let h = 2.25; h < 3.75; h += 0.16) caja(rem, fB + 0.12, fF - 0.14, sl * 0.94 - 0.012, sl * 0.94 + 0.012, h, h + 0.07, cLama);
            caja(rem, fB, fF, sl * 0.94 - 0.02, sl * 0.94 + 0.02, 1.98, 2.06, cUO);
          }
          caja(rem, fF - 0.02, fF + 0.08, 0.35, 0.75, 1.62, 1.98, cChasis.clone().multiplyScalar(1.4));                      // la caja de control
          caja(rem, fB, fF - 0.1, -0.5, 0.5, 1.4, 2.0, cUO);                                                                 // la base de la unidad
          // el tanque de diésel de la unidad, bajo el remolque (lado izquierdo), con sus abrazaderas
          tuboL(rem, -5.1, 0.78, 0.6, -3.6, 0.78, 0.6, 0.26, 14, cMetal.clone().multiplyScalar(1.1), cMetal);
          for (const f of [-4.8, -3.9]) caja(rem, f - 0.04, f + 0.04, 0.48, 1.06, 0.38, HF - 0.42, cChasis);
        }
        // los respiraderos chicos arriba del costado derecho (y en el izquierdo, que se abate)
        if (p.respiraderos) for (const f of [fB - 1.0, -6, fA + 1.0]) caja(rem, f - 0.22, f + 0.22, -TW - 0.03, -TW - 0.01, HR - 0.5, HR - 0.32, cChasis);
        // las luces del remolque: gálibo ámbar a lo largo y en las esquinas, calaveras rojas atrás
        const l0R = lucesA.pos.length / 3;
        for (const f of [fA + 0.4, -6, fB - 0.4]) for (const s of [-1, 1]) { caja(lucesA, f - 0.08, f + 0.08, s * (TW + 0.03) - 0.02, s * (TW + 0.03) + 0.02, HF - 0.12, HF - 0.04, cAmbar); luces.push([f, s * (TW + 0.05), HF - 0.08, 0.6, "ambar"]); }
        for (const s of [-1, 1]) { caja(lucesA, fB - 0.04, fB + 0.04, s * 1.1, s * 1.22, HR - 0.1, HR - 0.02, cAmbar); luces.push([fB + 0.06, s * 1.16, HR - 0.06, 0.6, "ambar"]); }
        for (const s of [-1, 1]) { caja(lucesA, fA - 0.07, fA - 0.03, s * 1.12 - 0.05, s * 1.12 + 0.05, HR - 0.12, HR - 0.04, cRoja); luces.push([fA - 0.1, s * 1.12, HR - 0.08, 0.5, "roja"]); }
        for (const s of [-1, 1]) for (const h of [0.7]) { caja(lucesA, fA - 0.1, fA - 0.04, s * 1.0 - 0.12, s * 1.0 + 0.12, h - 0.08, h + 0.08, cRoja); luces.push([fA - 0.15, s * 1.0, h, 0.5, "roja"]); }
        for (const l of [-0.3, 0, 0.3]) caja(lucesA, fA - 0.07, fA - 0.03, l - 0.05, l + 0.05, HR - 0.1, HR - 0.04, cRoja);
        malla.marcarLuz(lucesA, l0R, 1);
        // las intermitentes (cuatro esquinas): parpadean
        const l0I = intA.pos.length / 3;
        for (const s of [-1, 1]) {
          caja(intA, 8.12, 8.24, s * 1.0, s * 1.24, 1.12, 1.27, cAmbar); luces.push([8.3, s * 1.12, 1.2, 0.9, "int"]);
          caja(intA, fA - 0.1, fA - 0.04, s * 1.0 - 0.12, s * 1.0 + 0.12, 0.92, 1.08, cAmbar); luces.push([fA - 0.15, s * 1.0, 1.0, 0.9, "int"]);
          caja(intA, 6.6, 6.75, s * 1.29, s * 1.31, 1.18, 1.28, cAmbar); luces.push([6.68, s * 1.33, 1.23, 0.5, "int"]);
        }
        malla.marcarLuz(intA, l0I, 1);
        // --- adentro: el piso de tablas, las paredes y el techo por dentro (oscuros, sin ventanas)
        caja(dent, fA + 0.01, fB - 0.06, -TW + 0.05, TW - 0.02, HF, HF + 0.04, cPiso);
        for (let i = 0; i < 9; i++) { const l = -TW + 0.05 + i * 0.28; caja(dent, fA + 0.02, fB - 0.07, l, l + 0.012, HF + 0.04, HF + 0.045, cPiso.clone().multiplyScalar(0.7)); }
        caja(dent, fA + 0.01, fB - 0.06, -TW + 0.05, -TW + 0.07, HF + 0.04, HR - 0.08, cDentro);
        caja(dent, fB - 0.07, fB - 0.05, -TW + 0.05, TW, HF + 0.04, HR - 0.08, cDentro);
        caja(dent, fA + 0.01, fA + 0.03, -TW + 0.05, TW, HF + 0.04, HR - 0.08, cDentro);
        caja(dent, fA + 0.01, fB - 0.05, -TW + 0.05, TW, HR - 0.1, HR - 0.08, cDentro.clone().multiplyScalar(0.8));
        for (let f = fA + 0.6; f < fB - 0.3; f += 1.22) { caja(dent, f - 0.04, f + 0.04, -TW + 0.07, -TW + 0.12, HF + 0.04, HR - 0.1, cDentro.clone().multiplyScalar(1.25)); caja(dent, f - 0.04, f + 0.04, -TW + 0.07, TW, HR - 0.18, HR - 0.1, cDentro.clone().multiplyScalar(1.2)); }
        caja(dent, fA + 0.04, fB - 0.07, -TW + 0.07, -TW + 0.1, HF + 0.04, HF + 0.3, cDentro.clone().multiplyScalar(1.4));   // el zoclo
        poner(tr, cuerpo, {}, 3); poner(rem, cuerpo, {}, 3); poner(dent, cuerpo, {}, 3);
        const matL = malla.material({ luz: true }), matI = malla.material({ luz: true });
        const mkL = (acc, mat) => { const m = new THREE.Mesh(malla.geometria(acc), mat); m.frustumCulled = false; m.renderOrder = 4; cuerpo.add(m); return m; };
        mkL(lucesA, matL); mkL(intA, matI); mats.push(matL, matI);
        malla.encender(matL, noche ? 1 : 0);

        // --- el costado que se abate (bisagra abajo, en l = +TW, h = HF): ejes relativos a la bisagra
        const par = nueva(), parIn = nueva(), fc = (fA + fB) / 2, LP = HR - 0.14 - (HF + 0.02);
        const cajaP = (acc, f0, f1, d0, d1, h0, h1, col) => caja(acc, f0 - fc, f1 - fc, d0, d1, h0, h1, col);   // (f, l relativo, h relativo)
        cajaP(par, fA + 0.02, fB - 0.06, -0.05, 0, 0, LP, cCaja);                                   // la lámina
        for (let f = fA + 1.2; f < fB - 0.3; f += 1.22) cajaP(par, f - 0.04, f + 0.04, 0, 0.035, 0.02, LP - 0.02, cCajaO);   // costillas
        cajaP(par, fA + 0.02, fB - 0.06, 0, 0.03, 0, 0.08, cRiel); cajaP(par, fA + 0.02, fB - 0.06, 0, 0.03, LP - 0.08, LP, cRiel);
        if (p.respiraderos) for (const f of [fB - 1.0, -6, fA + 1.0]) cajaP(par, f - 0.22, f + 0.22, 0.01, 0.03, LP - 0.42, LP - 0.24, cChasis);
        cajaP(parIn, fA + 0.04, fB - 0.08, -0.07, -0.05, 0.02, LP - 0.02, cDentro);                // su cara de adentro
        for (let f = fA + 0.6; f < fB - 0.3; f += 1.22) cajaP(parIn, f - 0.04, f + 0.04, -0.11, -0.07, 0.02, LP - 0.02, cDentro.clone().multiplyScalar(1.25));
        const pared = grupo(cuerpo); pared.position.set(fc, HF + 0.02, -TW);
        poner(par, pared, {}, 3); poner(parIn, pared, {}, 3);

        // --- las llantas: una geometría (llanta con su dibujo, rin con birlos), una malla por llanta que gira
        const geoLl = (() => { const a = nueva(), n = 18;
          for (let i = 0; i < n; i++) {
            const a0 = TAU * i / n, a1 = TAU * (i + 1) / n, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1), cm = Math.cos((a0 + a1) / 2), smn = Math.sin((a0 + a1) / 2);
            const col = cLlanta.clone().multiplyScalar(i % 2 ? 1 : 0.7);
            cara(a, [[RR * c0, RR * s0, -RW / 2], [RR * c1, RR * s1, -RW / 2], [RR * c1, RR * s1, RW / 2], [RR * c0, RR * s0, RW / 2]], col, [cm, smn, 0]);
            for (const z of [-RW / 2, RW / 2]) {
              const ri = RR * 0.62;
              cara(a, [[RR * c0, RR * s0, z], [RR * c1, RR * s1, z], [ri * c1, ri * s1, z], [ri * c0, ri * s0, z]], cLlanta.clone().multiplyScalar(1.15), [0, 0, z]);
              cara(a, [[ri * c0, ri * s0, z * 0.7], [ri * c1, ri * s1, z * 0.7], [0, 0, z * 0.7], [0, 0, z * 0.7]], (i % 3 === 0 ? cRin.clone().multiplyScalar(0.75) : cRin), [0, 0, z]);
            }
          }
          for (let i = 0; i < 6; i++) { const g = TAU * i / 6; for (const z of [-RW / 2 * 0.72, RW / 2 * 0.72]) { const x = 0.2 * Math.cos(g), y = 0.2 * Math.sin(g); caja(a, x - 0.025, x + 0.025, -z - 0.012, -z + 0.012, y - 0.025, y + 0.025, cChasis); } }
          caja(a, -0.07, 0.07, -0.07, 0.07, -0.07, 0.07, cCromo);
          return malla.geometria(a); })();
        const matR = malla.material({}); mats.push(matR);
        const llantas = [];
        const ponLl = (f, l) => { const m = new THREE.Mesh(geoLl, matR); m.frustumCulled = false; m.renderOrder = 3; m.position.set(f, RR, -l); camion.add(m); llantas.push(m); };
        for (const s of [-1, 1]) ponLl(7.2, s * 1.05);
        for (const f of [0.15, 1.45, -11.3, -12.6]) for (const s of [-1, 1]) { ponLl(f, s * 0.8); ponLl(f, s * 1.11); }
        // los ejes y los tambores
        const ej = nueva();
        for (const f of [7.2, 0.15, 1.45, -11.3, -12.6]) tuboL(ej, f, -0.95, RR, f, 0.95, RR, 0.06, 8, cChasis, null);
        for (const f of [-11.3, -12.6]) for (const s of [-1, 1]) caja(ej, f - 0.03, f + 0.03, s * 0.45, s * 0.55, RR, 1.16, cChasis);
        for (const f of [0.15, 1.45]) for (const s of [-1, 1]) caja(ej, f - 0.03, f + 0.03, s * 0.4, s * 0.5, RR, 0.74, cChasis);
        // las loderas
        for (const f of [-0.75, -14.0 + 0.1]) for (const s of [-1, 1]) caja(ej, f - 0.02, f + 0.02, s * 0.62, s * 1.25, 0.18, 0.75, cChasis.clone().multiplyScalar(0.8));
        poner(ej, camion, {}, 3);

        // ======================================================================== LA GENTE (de pie, apretada)
        const NG = Math.max(0, Math.min(200, p.gente | 0));
        const COLS = NG > 140 ? 6 : NG > 80 ? 5 : NG > 30 ? 4 : 3, FILAS = Math.max(1, Math.ceil(NG / COLS));
        const PUESTO = [];
        const largoIn = (fB - 0.25) - (fA + 0.3);
        for (let i = 0; i < NG; i++) {
          const fi = Math.floor(i / COLS), ci = i % COLS;
          const f = fA + 0.3 + largoIn * (fi + 0.5) / FILAS + (hz(i, 120) - 0.5) * 0.16, l = -TW + 0.32 + (2 * TW - 0.6) * (ci + 0.5 * (fi % 2 ? 0.6 : 0.4)) / COLS + (hz(i, 121) - 0.5) * 0.1;
          const g = hz(i, 122) < 0.5 ? (hz(i, 123) - 0.5) * 1.2 + (hz(i, 124) < 0.5 ? 0 : Math.PI) : Math.PI / 2 + (hz(i, 123) - 0.5) * 1.6 + (hz(i, 124) < 0.5 ? 0 : Math.PI);
          PUESTO.push([f, Math.min(TW - 0.22, Math.max(-TW + 0.27, l)), g, hz(i, 125) * TAU]);
        }
        // m849: con personajes, una mezcla por la semilla (sin mochilas: van apretados; la mujer sin el niño, el mayor sin su costal)
        const REP = [[0.3, "migrante_joven"], [0.5, "migrante_mujer"], [0.6, "migrante_mayor"], [0.75, "joven_urbano"], [0.85, "vecino_urbano"], [0.95, "vecina_urbana"], [1, "campesino"]];
        const quien = (i) => { const u = hz(i, 127); for (const [c, t] of REP) if (u < c) return t; return "persona"; };
        const colG = (i) => camisas[Math.floor(hash(i + sem, 126) * camisas.length) % camisas.length];
        const flG = !NG ? null : p.personajes !== false && MAQ.GENTE
          ? MAQ.GENTE.flota(ctx, quien, NG, { tamano: K * 0.97, lev: 0, orden: 6, semilla: p.semilla % 991, color: colG,
            pose: (i, tc, tipo) => (tipo === "persona" ? "de_pie" : { nombre: "de_pie", carga: 0, nino: 0, costal: 0 }) })
          : ctx.flota("persona", NG, { tamano: K * 0.97, lev: 0, orden: 6, semilla: p.semilla % 991, color: colG, pose: "de_pie" });

        // ======================================================================== LAS LUCES QUE BRILLAN (puntos) Y LA REVERBERACIÓN
        const NLT = luces.length, gP = new THREE.BufferGeometry(), posP = new Float32Array(NLT * 3), aP = new Float32Array(NLT * 2), colP = new Float32Array(NLT * 3);
        gP.setAttribute("position", new THREE.BufferAttribute(posP, 3)); gP.setAttribute("aK", new THREE.BufferAttribute(aP, 2)); gP.setAttribute("color", new THREE.BufferAttribute(colP, 3));
        const matP = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 }, uTam: { value: M } }, vertexColors: true,
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: "attribute vec2 aK; uniform float uPx, uTam; varying vec2 vK; varying vec3 vC; void main(){ vK = aK; vC = color; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
            " gl_PointSize = aK.x > 0.0 ? clamp(aK.y * uTam * uPx / max(1e-3, -mv.z), 2.0, 64.0) : 0.0; }",
          fragmentShader: "varying vec2 vK; varying vec3 vC; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;" +
            " vec3 c = vC; vec3 s = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c));" +
            " float a = vK.x * (exp(-r * r * 6.0) + 0.6 * exp(-r * r * 40.0)); gl_FragColor = vec4(s * a, a); }" });
        const mP = new THREE.Points(gP, matP); mP.frustumCulled = false; mP.renderOrder = 9; camion.add(mP);
        luces.forEach(([f, l, h, tam, cl], j) => {
          const enMundo = cl === "poste";
          posP.set(enMundo ? [f + SH - SH, h, -l] : [f, h, -l], j * 3); aP[j * 2 + 1] = tam;
          const c = cl === "roja" ? cRoja : cl === "faro" ? cFaro.clone().lerp(cLuzC, 0.3) : cl === "poste" ? cLuzC : cAmbar;
          colP.set([c.r, c.g, c.b], j * 3);
        });
        // los charcos de luz de noche: faros al frente sobre el asfalto y las lámparas de los postes
        const farosOn = noche && (p.fase || 0) < 1 && (p.detener_t === null || p.detener_t === undefined);
        if (noche) {
          const ch = nueva();
          const charco = (acc, f, l, R, Rl, c0) => { const q = acc.pos.length / 3, n = 20; acc.pos.push(f, 0.08, -l); acc.col.push(c0.r, c0.g, c0.b);
            for (let i = 0; i < n; i++) { acc.pos.push(f + R * Math.cos(TAU * i / n), 0.08, -(l + Rl * Math.sin(TAU * i / n))); acc.col.push(0, 0, 0); }
            for (let i = 0; i < n; i++) acc.idx.push(q, q + 1 + i, q + 1 + ((i + 1) % n)); };
          if (farosOn) charco(ch, 8.5 + 9, 0, 10, 3.2, cLuzC.clone().multiplyScalar(0.22));
          const mC = new THREE.Mesh(malla.geometria(ch), malla.material({ aditivo: true, desfase: 5 })); mC.frustumCulled = false; mC.renderOrder = 5; camion.add(mC);
          if (!MONTE) { const c2 = nueva(); luces.forEach(([f, l, h, , cl]) => { if (cl === "poste") charco(c2, f + SH, l, 7, 7, cLuzC.clone().multiplyScalar(0.2)); });
            const m2 = new THREE.Mesh(malla.geometria(c2), malla.material({ aditivo: true, desfase: 5 })); m2.frustumCulled = false; m2.renderOrder = 5; mundo.add(m2); }
        }
        // la reverberación del calor: cintas tenues y onduladas sobre el suelo, que suben y se deshacen (función de t)
        let calor = null;
        if (p.calor) {
          const NC = 46, NS = 12, gC = new THREE.BufferGeometry(), posC = new Float32Array(NC * (NS + 1) * 2 * 3), colC = new Float32Array(NC * (NS + 1) * 2 * 3), idxC = [];
          for (let i = 0; i < NC; i++) for (let k = 0; k < NS; k++) { const a = i * (NS + 1) * 2 + k * 2; idxC.push(a, a + 2, a + 3, a, a + 3, a + 1); }
          gC.setAttribute("position", new THREE.BufferAttribute(posC, 3)); gC.setAttribute("color", new THREE.BufferAttribute(colC, 3)); gC.setIndex(idxC);
          const mCal = new THREE.Mesh(gC, malla.material({ aditivo: true, desfase: 6 })); mCal.frustumCulled = false; mCal.renderOrder = 8; mundo.add(mCal);
          const CB = [];
          for (let i = 0; i < NC; i++) CB.push([(hz(i, 140) - 0.5) * 70, (hz(i, 141) < 0.5 ? -6 + 12 * hz(i, 142) : rc - 4 + 8 * hz(i, 142)), 5 + 7 * hz(i, 143), 2.4 + 2.6 * hz(i, 144), TAU * hz(i, 145)]);
          calor = { NC, NS, gC, posC, colC, CB, col: cCosta.clone().lerp(tonos.arena, 0.5) };
        }

        const estado = { id: p.id, p, M, base0, cr, sr, W, raiz, corre, camion, cuerpo, pared, llantas, flG, PUESTO, NG, matI, matL, matP, aP, luces, mats, calor, noche, farosOn };
        MAQ.TRAILERHACINADO.piezas[p.id] = { estado: (t) => { const [s, v] = marcha(p, t); return { recorrido_m: s, vel: v, corte: estado.corteAhora || 0 }; },
          lugares: { cabina: [5.6, 0], remolque: [-5.9, 1.3], puerta: [-14.4, 0] } };
        return estado;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.35 * kb;
        const p = s.p, [rec, vel] = marcha(p, t), mov = clamp(vel / V, 0, 1);
        // la fase manda: si un evento escribió «corte» en este cuadro, vale lo escrito; si no, el parámetro
        const kc = ctx.faseEscrita && ctx.faseEscrita(s.id, "corte") ? ctx.fase(s.id, "corte") : (p.corte || 0);
        s.corteAhora = kc;
        // el tramo corre hacia atrás (patrón cada P2 m)
        s.corre.position.x = -(((rec % P2) + P2) % P2);
        // las llantas giran con lo recorrido; el camión se mece al rodar
        for (const m of s.llantas) m.rotation.z = -rec / RR;
        const meceH = mov * (0.025 * Math.sin(t * 7.1) + 0.015 * Math.sin(t * 3.3 + 1)), meceR = mov * 0.006 * Math.sin(t * 2.3);
        s.cuerpo.position.y = meceH; s.cuerpo.rotation.x = meceR;
        // el costado se abate hacia afuera (bisagra abajo) hasta quedar como rampa
        s.pared.rotation.x = -kc * 1.95;
        // intermitentes: parpadeo de 1 s, de día y de noche
        const blink = p.intermitentes ? sm(0.0, 0.08, fr(t * 1.0)) * (1 - sm(0.45, 0.53, fr(t * 1.0))) : 0;
        ctx.malla.encender(s.matI, blink);
        s.luces.forEach(([, , , , cl], j) => { s.aP[j * 2] = cl === "int" ? blink * 1.1 : (s.noche ? (cl === "faro" ? (s.farosOn ? 1.0 : 0) : cl === "poste" ? 0.9 : 0.75) : 0); });
        s.matP.uniforms.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        // los puntos de los postes viven en el mundo: los dejo en los ejes del camión restando su corrimiento
        // la gente: de pie, apretada; se balancea con el camión y respira; solo se ve con el costado abierto
        if (s.flG) {
          const vis = kc > 0.02 ? 1 : 0, cr = s.cr, sr = s.sr, M = s.M;
          s.PUESTO.forEach(([f, l, g, ph], i) => {
            const sway = mov * 0.05 * Math.sin(t * 2.3 + ph) + 0.012 * Math.sin(t * 0.9 + ph);
            const [x, y] = s.W(f + 0.02 * Math.sin(t * 1.7 + ph) * mov, l + sway), gg = g + 0.08 * Math.sin(t * 0.5 + ph);
            const dx = Math.cos(gg) * cr - Math.sin(gg) * sr, dy = Math.cos(gg) * sr + Math.sin(gg) * cr;
            s.flG.poner(i, x, y, dx, dy, vis, 0, 0, { z: s.base0 + (HF + 0.04 + meceH) * M });
          });
          s.flG.listo();
        }
        // la reverberación: cada cinta sube, ondula y se apaga
        if (s.calor) {
          const C = s.calor;
          for (let i = 0; i < C.NC; i++) {
            const [f0, l0, L, per, ph] = C.CB[i], u = fr(t / per + ph / TAU), h = 0.15 + 1.6 * u, a = Math.sin(Math.PI * u) * (s.noche ? 0.02 : 0.06);
            for (let k = 0; k <= C.NS; k++) {
              const q = k / C.NS, f = f0 - SH + (q - 0.5) * L, w = 0.06 + 0.04 * Math.sin(TAU * q + t * 3 + ph), dh = 0.07 * Math.sin(q * 9 + t * 5.3 + ph);
              const o = (i * (C.NS + 1) * 2 + k * 2) * 3, ak = a * Math.sin(Math.PI * q);
              C.posC.set([f + SH, h + dh - w, -l0, f + SH, h + dh + w, -l0], o);
              C.colC.set([C.col.r * ak, C.col.g * ak, C.col.b * ak, C.col.r * ak, C.col.g * ak, C.col.b * ak], o);
            }
          }
          C.gC.attributes.position.needsUpdate = true; C.gC.attributes.color.needsUpdate = true;
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
