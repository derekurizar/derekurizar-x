// Pieza «zonasespiral» (ficha: zonasespiral.json; reglas: scripts/maqueta_tipos/zonasespiral.py): la Ciudad de Guatemala
// ENTERA vista de 1.5 a 9 km. Sus zonas son LÁMINAS teñidas con borde de tinta que se encienden en el acento (la fase
// «encender» las prende en orden numérico; `resaltar` con `elemento: "<id>.zona-N"` aviva una); el límite del municipio va
// en una línea más gruesa; una ESPIRAL idealizada nace en la zona 1 y se dibuja hacia afuera contra las agujas del reloj
// (la fase «espiral», 0–1) con una flecha en la punta. Dos vestidos: «hoy» (el valle con su relieve, las vías de OSM, techos
// bajos genéricos donde hay calles y carros y buses que circulan; fuera del límite todo sigue, apagado) y «lamina» (el
// plano: relieve claro, sin edificios ni vías). Su SUELO cubre el municipio aunque el set del mundo solo cubra el centro
// (el relieve lo publica el resolver como `_alturas`: ctx.altura ya lo trae). Con `vecinos` (opcional) el suelo sigue hasta
// Mixco, Villa Nueva y los de al lado: sus vías y techos van apagados como lo de fuera hasta que la fase «vecinos» los
// enciende uno por uno (de golpe, con su borde fino de tinta y un destello en el acento que se apaga); un velo que aclara
// el suelo de cada vecino encendido lo deja igual que el de adentro. `zonas_tenue` baja el tinte de las 22 zonas.
// En la lámina (2026-12-06) el vecino se lee aparte: conserva su tono, lleva sus calles de OSM en tinta fina y su borde
// (a medias hasta que se enciende); la isla de la 19 queda fuera de su velo y de su destello.
// Sin texto en el 3D. Seek puro: todo sale de t.
(function (MAQ) {
  const NZ = 24;                       // zonas visibles como máximo (hoy hay 22)
  const NVM = 6;                       // vecinos como máximo (los que sabe el resolver)
  const LARGO_REF = 390000;            // m de troncales y primarias en la caja de siempre: con vecinos, los carros crecen con lo que se agrega
  const BUS_M = 540;                   // m de calzada por bus (26 en los ≈ 14 km de la Aguilar Batres de siempre)
  const NIS = 128;                     // (2026-12-06) aristas de la isla (la 19) que el velo de un vecino deja fuera
  // (2026-12-06) en la lámina, las vías de cada vecino en tinta fina (las colonias alrededor de una zona): ancho px y alfa
  const VIAS_LAMINA = { trunk: [1.6, 0.7], primary: [1.3, 0.6], secondary: [1.0, 0.46], tertiary: [0.75, 0.34] };
  // el velo de los vecinos: ACLARA lo que ya está dibujado (dst · (1 + src)) donde el vecino está encendido; apagado no hace nada
  const VERT_VELO = `attribute float aV; uniform float uKV[${NVM}]; uniform float uBV[${NVM}]; varying float vK, vB; varying vec3 vPos;
    void main(){ float k = 0.0, b = 0.0; for (int i = 0; i < ${NVM}; i++) if (float(i) == aV) { k = uKV[i]; b = uBV[i]; }
      vK = k; vB = b; vPos = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  // (2026-12-05) uV: el tono propio de cada zona (± 7 %): dos zonas encendidas juntas no se funden en una mancha
  // y uOff: la lámina se acerca uOff m a la cámara POR SU RAYO (en pantalla no se mueve): gana a los lomos del relieve que su
  // rejilla no sigue (sin eso asoman manchas del suelo dentro de una zona encendida); lo alto (techos, vías) sigue encima
  const VERT_TINTA = `attribute float aZ, aSh; uniform float uK[${NZ}]; uniform float uB[${NZ}]; uniform float uV[${NZ}]; uniform float uOff; varying float vK, vB, vSh, vV; varying vec3 vPos;
    void main(){ float k = 0.0, b = 0.0, v = 0.0; for (int i = 0; i < ${NZ}; i++) if (float(i) == aZ) { k = uK[i]; b = uB[i]; v = uV[i]; }
      vK = k; vB = b; vV = v; vSh = aSh; vec4 wp = modelMatrix * vec4(position, 1.0); wp.xyz += normalize(cameraPosition - wp.xyz) * uOff;
      vPos = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`;

  // ---- geometría plana
  function dentroPol(x, y, P) {
    let c = false;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const a = P[i], b = P[j];
      if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / ((b[1] - a[1]) || 1e-12) + a[0]) c = !c;
    }
    return c;
  }
  function recorte(P, eje, v, menor) {      // Sutherland-Hodgman contra x|y ≤ v (menor) o ≥ v
    const out = [], n = P.length;
    for (let i = 0; i < n; i++) {
      const a = P[i], b = P[(i + 1) % n], da = menor ? a[eje] - v : v - a[eje], db = menor ? b[eje] - v : v - b[eje];
      if (da <= 0) out.push(a);
      if ((da < 0) !== (db < 0) && da !== db) { const u = da / (da - db); out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); }
    }
    return out;
  }
  // un polígono en celdas de una rejilla fija (lado g, origen gx0, gy0): lo de adentro, cuadros enteros; el borde, recortado.
  // Los vértices sobre las líneas de la rejilla los comparten las celdas vecinas: la lámina sigue el relieve sin grietas
  function teselar(P, g, gx0, gy0, emitir) {
    let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
    for (const q of P) { bx0 = Math.min(bx0, q[0]); by0 = Math.min(by0, q[1]); bx1 = Math.max(bx1, q[0]); by1 = Math.max(by1, q[1]); }
    const i0 = Math.floor((bx0 - gx0) / g), i1 = Math.floor((bx1 - gx0) / g), j0 = Math.floor((by0 - gy0) / g), j1 = Math.floor((by1 - gy0) / g);
    const W = i1 - i0 + 1, Hh = j1 - j0 + 1, borde = new Uint8Array(W * Hh);
    for (let k = 0; k < P.length; k++) {
      const a = P[k], b = P[(k + 1) % P.length];
      const ca = Math.max(0, Math.floor((Math.min(a[0], b[0]) - gx0) / g) - i0), cb = Math.min(W - 1, Math.floor((Math.max(a[0], b[0]) - gx0) / g) - i0);
      const ra = Math.max(0, Math.floor((Math.min(a[1], b[1]) - gy0) / g) - j0), rb = Math.min(Hh - 1, Math.floor((Math.max(a[1], b[1]) - gy0) / g) - j0);
      for (let r = ra; r <= rb; r++) for (let c = ca; c <= cb; c++) borde[r * W + c] = 1;
    }
    for (let r = 0; r < Hh; r++) {
      const cy0 = gy0 + (j0 + r) * g, cy1 = cy0 + g, yc = cy0 + g / 2, cruces = [];
      for (let k = 0; k < P.length; k++) { const a = P[k], b = P[(k + 1) % P.length];
        if ((a[1] > yc) !== (b[1] > yc)) cruces.push(a[0] + (yc - a[1]) * (b[0] - a[0]) / (b[1] - a[1])); }
      cruces.sort((u, v) => u - v);
      let pc = 0;
      for (let c = 0; c < W; c++) {
        const cx0 = gx0 + (i0 + c) * g, cx1 = cx0 + g, xc = cx0 + g / 2;
        while (pc < cruces.length && cruces[pc] < xc) pc++;
        if (!borde[r * W + c]) { if (pc % 2 === 1) emitir([[cx0, cy0], [cx1, cy0], [cx1, cy1], [cx0, cy1]], true, i0 + c, j0 + r); continue; }
        let Q = recorte(P, 0, cx0, false); if (Q.length > 2) Q = recorte(Q, 0, cx1, true);
        if (Q.length > 2) Q = recorte(Q, 1, cy0, false); if (Q.length > 2) Q = recorte(Q, 1, cy1, true);
        if (Q.length > 2) emitir(Q, false, i0 + c, j0 + r);
      }
    }
  }
  const pares = (f) => { const o = []; for (let i = 0; i + 1 < f.length; i += 2) o.push([f[i], f[i + 1]]); return o; };

  MAQ.PIEZAS.zonasespiral = {
    orden: 6,
    armar(ctx, piezas) {
      const { THREE, COL, lin, tonos, malla, ES, hash, clamp, scene, GLSL_COMUN } = ctx;
      return piezas.map((p, ip) => {
        const H = (x, y) => ctx.altura(x, y), seed = 7919 * (ip + 1);
        const [cx0, cy0, cx1, cy1] = p.caja, PASO = p.paso, NX = p.nx, NY = p.ny, CEL = p.celdas;
        const cod = (i, j) => CEL.charCodeAt(clamp(j, 0, NY - 1) * NX + clamp(i, 0, NX - 1)) - 48;
        const urb = (x, y) => { const fi = clamp((x - cx0) / PASO, 0, NX - 1.001), fj = clamp((y - cy0) / PASO, 0, NY - 1.001), i = Math.floor(fi), j = Math.floor(fj), u = fi - i, v = fj - j;
          const g = (a, b) => (cod(a, b) % 10) / 9; return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v; };
        const MUNI = pares(p.municipio), ISLAS = [];
        for (const z of p.zonas) if (z.n === 19) for (const f of z.polis) ISLAS.push(pares(f));
        const dentro = (x, y) => dentroPol(x, y, MUNI) || ISLAS.some((P) => dentroPol(x, y, P));
        const dentroCel = (x, y) => cod(Math.round((x - cx0) / PASO), Math.round((y - cy0) / PASO)) >= 10;
        const lamina = p.vestido === "lamina";
        // los vecinos (vacío: la pieza de siempre): sus polígonos ya recortados a la caja, con su caja para descartar rápido
        const VEC = (p.vecinos || []).slice(0, NVM), NV = VEC.length;
        const VP = VEC.map((v) => ({ polis: v.polis.map(pares), bb: v.bb }));
        const enVecino = (x, y) => {
          for (let vi = 0; vi < NV; vi++) { const b = VP[vi].bb; if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue;
            for (const P of VP[vi].polis) if (dentroPol(x, y, P)) return vi; }
          return -1;
        };
        const ten = p.zonas_tenue === undefined ? 1 : p.zonas_tenue;

        // ---- el SUELO: el valle con su relieve, de un tono (hoy: tierra y mancha urbana; lámina: papel claro)
        const papel = tonos.suelo.clone().lerp(lin(COL.costa), ES.noche ? 0.22 : 0.42);
        const cU = tonos.techo.clone().lerp(tonos.calle, 0.4), tmp = new THREE.Color();
        // cuánto está dentro del municipio (0–1, bilineal en la rejilla de la pieza): el tono cambia sin escalones
        const dentroK = (x, y) => { const fi = clamp((x - cx0) / PASO, 0, NX - 1.001), fj = clamp((y - cy0) / PASO, 0, NY - 1.001), i = Math.floor(fi), j = Math.floor(fj), u = fi - i, v = fj - j;
          const g = (a, b) => (cod(a, b) >= 10 ? 1 : 0); return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v; };
        function colorSuelo(x, y, d) {
          const e = d * 0.6, dx = (H(x + e, y) - H(x - e, y)) / (2 * e), dn = (H(x, y + e) - H(x, y - e)) / (2 * e), L = Math.hypot(dx, 1, dn);
          const sh = 0.5 + 0.5 * ctx.sombra(-dx / L, 1 / L, dn / L) / 1.12, k = dentroK(x, y);
          if (lamina) return tmp.copy(papel).multiplyScalar(sh * (0.86 + 0.14 * k));
          const u = urb(x, y);
          tmp.copy(tonos.suelo).lerp(cU, 0.42 * Math.pow(u, 0.8));
          return tmp.multiplyScalar(sh * (0.78 + 0.22 * k));
        }
        const RS = ctx.rejillaSuelo;
        const BX = RS ? [RS.X0, RS.Y1 - RS.alto * RS.CY, RS.X0 + RS.ancho * RS.CX, RS.Y1] : null;   // la caja del suelo del mundo
        const inner = p.suelo_propio && BX ? [Math.max(cx0, BX[0]), Math.max(cy0, BX[1]), Math.min(cx1, BX[2]), Math.min(cy1, BX[3])] : null;
        const conInner = !!(inner && inner[2] > inner[0] && inner[3] > inner[1]);
        function placa(x0, y0, nx, ny, d, saltar, desfase, lev) {
          const acc = malla.nueva();
          for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
            const x = x0 + i * d, y = y0 + j * d, c = colorSuelo(x, y, d);
            acc.pos.push(x, H(x, y) + lev, -y); acc.col.push(c.r, c.g, c.b);
          }
          for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
            const xa = x0 + i * d, ya = y0 + j * d;
            if (saltar && saltar(xa, ya) && saltar(xa + d, ya) && saltar(xa, ya + d) && saltar(xa + d, ya + d)) continue;
            const a = j * nx + i, b = a + 1, c2 = a + nx, e = c2 + 1; acc.idx.push(a, b, c2, b, e, c2);
          }
          const mat = malla.material({ desfase, textura: lamina ? 0.25 : 0.55 });
          return malla.poner(acc, mat, 1);
        }
        if (conInner) {
          // (2026-12-05) UNA sola malla. Dentro de la caja del set, en los MISMOS nodos y con la misma diagonal que el suelo del
          // mundo, 0.6 m encima (el resolver no deja el relieve de la pieza por debajo del del mundo ahí): no asoma nada del
          // suelo de abajo, tampoco su borde que se funde con el agua del exterior. Fuera, la rejilla de la pieza, cosida a la
          // de dentro en las líneas de la caja (una rejilla de ejes irregulares): sin dos placas que se crucen en el borde, la
          // tinta no dibuja ninguna costura
          const ejes = (a0, n, d, f0, f1, nodos) => {
            const L = [];
            for (let k = 0; k < n; k++) { const v = a0 + k * d; if (v < f0 - 0.3 * d) L.push(v); }
            L.push(f0);
            for (const v of nodos) if (v > f0 + 0.05 && v < f1 - 0.05) L.push(v);
            L.push(f1);
            for (let k = 0; k < n; k++) { const v = a0 + k * d; if (v > f1 + 0.3 * d) L.push(v); }
            return L;
          };
          const nodX = [], nodY = [];
          for (let i = 0; i < RS.ancho; i++) nodX.push(RS.X0 + (i + 0.5) * RS.CX);
          for (let j = RS.alto - 1; j >= 0; j--) nodY.push(RS.Y1 - (j + 0.5) * RS.CY);
          const XS = ejes(cx0, NX, PASO, inner[0], inner[2], nodX), YS = ejes(cy0, NY, PASO, inner[1], inner[3], nodY);
          const acc = malla.nueva(), nX = XS.length;
          for (const y of YS) for (const x of XS) {
            const fuera = Math.max(inner[0] - x, x - inner[2], inner[1] - y, y - inner[3], 0);
            const c = colorSuelo(x, y, RS.CX + (PASO - RS.CX) * ctx.suave(0, 800, fuera));
            acc.pos.push(x, H(x, y) + 0.6, -y); acc.col.push(c.r, c.g, c.b);
          }
          // a = SO, b = SE, c2 = NO, e = NE: la diagonal SO–NE, la del suelo del mundo
          for (let r = 0; r < YS.length - 1; r++) for (let q = 0; q < nX - 1; q++) { const a = r * nX + q, b = a + 1, c2 = a + nX, e = c2 + 1; acc.idx.push(a, b, e, a, e, c2); }
          malla.poner(acc, malla.material({ textura: lamina ? 0.25 : 0.55 }), 1);
        } else {
          // sin suelo propio (o sin la rejilla del mundo): la placa de la pieza alrededor; dentro, el suelo del set
          const [wx0, wy0, wx1, wy1] = ctx.caja, tapa = [wx0 + 400, wy0 + 400, wx1 - 400, wy1 - 400];
          placa(cx0, cy0, NX, NY, PASO, (x, y) => x > tapa[0] && x < tapa[2] && y > tapa[1] && y < tapa[3], 0, 0.4);
        }

        // ---- las LÁMINAS de las zonas: un solo cuerpo, un índice de zona por vértice (uK: encendida, uB: resalte)
        const G = 45, tp = [], tz = [], ts = [], ti = [];   // 45 m: la lámina sigue el relieve (con 90 asomaban sus lomos)
        // la celda (de G m) → la zona que la llena (su índice) o los trozos de las zonas que la parten: dónde cae cada techo
        const RZ = new Map(), claveZ = (ci, cj) => (ci + 4096) * 65536 + cj + 4096;
        const zonaEn = (x, y) => { const v = RZ.get(claveZ(Math.floor((x - cx0) / G), Math.floor((y - cy0) / G)));
          if (v === undefined) return -1; if (typeof v === "number") return v;
          for (const q of v) if (dentroPol(x, y, q[1])) return q[0]; return -1; };
        p.zonas.forEach((z, zi) => {
          for (const f of z.polis) teselar(pares(f), G, cx0, cy0, (Q, cuadro, ci, cj) => {
            const kz = claveZ(ci, cj), v = RZ.get(kz);
            if (cuadro) RZ.set(kz, zi); else if (typeof v !== "number") { if (v) v.push([zi, Q]); else RZ.set(kz, [[zi, Q]]); }
            const base = tp.length / 3;
            for (const q of Q) {
              const x = q[0], y = q[1], e = 30, dx = (H(x + e, y) - H(x - e, y)) / (2 * e), dn = (H(x, y + e) - H(x, y - e)) / (2 * e), L = Math.hypot(dx, 1, dn);
              tp.push(x, H(x, y) + 2.5, -y); tz.push(zi); ts.push(0.62 + 0.38 * ctx.sombra(-dx / L, 1 / L, dn / L) / 1.12);
            }
            if (cuadro) ti.push(base, base + 1, base + 2, base, base + 2, base + 3);
            else for (const t of THREE.ShapeUtils.triangulateShape(Q.map((q) => new THREE.Vector2(q[0], q[1])), [])) ti.push(base + t[0], base + t[1], base + t[2]);
          });
        });
        const gT = new THREE.BufferGeometry();
        gT.setAttribute("position", new THREE.BufferAttribute(new Float32Array(tp), 3));
        gT.setAttribute("aZ", new THREE.BufferAttribute(new Float32Array(tz), 1));
        gT.setAttribute("aSh", new THREE.BufferAttribute(new Float32Array(ts), 1));
        gT.setIndex(tp.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(ti), 1) : new THREE.BufferAttribute(new Uint16Array(ti), 1));
        const cApag = lamina ? papel.clone().lerp(lin(COL.linea), 0.35) : lin(COL.linea);
        const uV = new Array(NZ).fill(0);
        p.zonas.forEach((z, i) => { if (i < NZ) uV[i] = (hash(seed + 101 * z.n, 17) - 0.5) * 0.14; });
        // (2026-12-05) encendida = el acento LLENO (≈ 80 % sobre el suelo: se lee de 2.6 a 9 km, también en contorno), con apenas
        // la luz del relieve y su tono propio; apagada = la tinta tenue de siempre. Al encenderse destella; resaltada, se aclara
        const matT = new THREE.ShaderMaterial({
          uniforms: { ...ctx.uComun(), uK: { value: new Array(NZ).fill(0) }, uB: { value: new Array(NZ).fill(0) }, uV: { value: uV }, uOff: { value: 3.5 },
            cApag: { value: cApag }, cAcento: { value: lin(COL.acento) }, uAA: { value: lamina ? 0.2 : 0.08 }, uAE: { value: ES.noche ? 0.62 : 0.8 }, uTen: { value: ten },
            // de noche emite a medias: lo bastante para leerse sobre la ciudad oscura, sin que el resplandor lo lave en blanco
            uEmi: { value: ES.noche ? 0.45 : 0.85 }, uFl: { value: ES.noche ? 0.18 : 0.32 } },
          vertexShader: VERT_TINTA, transparent: true, depthWrite: false, side: THREE.DoubleSide,
          polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
          fragmentShader: GLSL_COMUN + `uniform vec3 cApag, cAcento; uniform float uAA, uAE, uTen, uEmi, uFl; varying float vK, vB, vSh, vV; varying vec3 vPos;
            void main(){ float k = vK, b = vB, fl = 4.0 * k * (1.0 - k), on = max(k, b);
              vec3 cOn = cAcento * (0.8 + 0.2 * vSh) * (1.0 + vV), c = mix(cApag * vSh, cOn, on);
              c = mix(c, vec3(1.0), uFl * fl + 0.25 * b * k);
              c *= mix(vec3(1.0), vec3(1.0) / max(uHora, vec3(0.05)), uEmi * on);   // lo encendido emite: la hora no lo apaga
              float a = clamp(mix(uAA * uTen, uAE * (0.5 + 0.5 * uTen), max(k, 0.7 * b)) + 0.1 * b, 0.0, 0.95);   // uTen = 1: el tinte de siempre
              gl_FragColor = vec4(salida(niebla(c, vPos, gl_FragCoord.xy), gl_FragCoord.xy), a); }` });
        const mT = new THREE.Mesh(gT, matT); mT.frustumCulled = false; mT.renderOrder = 5; scene.add(mT);

        // ---- los BORDES de tinta: una cinta para todas las zonas (su s = el índice de la zona)
        const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b, fondoClaro = lum(lamina ? papel : tonos.suelo) > 0.16;
        const tinta = fondoClaro ? (lamina ? papel : tonos.suelo).clone().multiplyScalar(0.22) : lin(COL.linea);
        const ptsB = [];
        p.zonas.forEach((z, zi) => { for (const f of z.polis) { const P = pares(f); P.push(P[0]);
          for (const q of ctx.pegar(P.map((q, k) => [q[0], q[1], zi, k === P.length - 1 ? 1 : 0]), 60, 4)) ptsB.push(q); } });
        const matB = new THREE.ShaderMaterial({
          uniforms: { ...ctx.uComun(), uAncho: { value: 1 }, uK: { value: new Array(NZ).fill(0) }, uB: { value: new Array(NZ).fill(0) },
            cTinta: { value: tinta }, cAcento: { value: lin(COL.acento) }, uTenB: { value: 0.3 + 0.7 * ten } },
          vertexShader: ctx.VERT_CINTA, transparent: true, depthWrite: false, depthTest: false,
          fragmentShader: `uniform float uK[${NZ}]; uniform float uB[${NZ}]; uniform vec3 cTinta, cAcento; uniform float uTenB; varying float vLado, vS;
            void main(){ float k = 0.0, b = 0.0; for (int i = 0; i < ${NZ}; i++) if (abs(float(i) - vS) < 0.5) { k = uK[i]; b = uB[i]; }
              vec3 c = mix(cTinta, cAcento, max(4.0 * k * (1.0 - k), 0.8 * b * (1.0 - k)));   // encendida, en tinta: dos encendidas no se funden
              float a = (0.82 + 0.18 * k + 0.25 * b) * uTenB * smoothstep(0.0, 0.5, 1.0 - abs(vLado));
              c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); gl_FragColor = vec4(c, min(1.0, a)); }` });
        const mB = new THREE.Mesh(ctx.geoCinta(ptsB), matB); mB.frustumCulled = false; mB.renderOrder = 7; scene.add(mB);
        ctx.registrarCinta(matB, 1.5);

        // ---- el LÍMITE del municipio, más grueso (resaltar la pieza lo aviva)
        const ML = MUNI.concat([MUNI[0]]);
        // una cinta propia con su color ya lineal (la tinta sale del suelo): el núcleo le ajusta el ancho a la distancia
        const cintaTinta = (pts, col, ancho, alfa, orden) => {
          const m = new THREE.ShaderMaterial({ uniforms: { ...ctx.uComun(), uAncho: { value: 1 }, cColor: { value: col }, uAlfa: { value: alfa } },
            vertexShader: ctx.VERT_CINTA, transparent: true, depthWrite: false, depthTest: false,
            fragmentShader: `uniform vec3 cColor; uniform float uAlfa; varying float vLado, vS;
              void main(){ float a = uAlfa * smoothstep(0.0, 0.5, 1.0 - abs(vLado)); vec3 c = cColor;
                c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); gl_FragColor = vec4(c, a); }` });
          const me = new THREE.Mesh(ctx.geoCinta(pts), m); me.frustumCulled = false; me.renderOrder = orden; scene.add(me);
          return ctx.registrarCinta(m, ancho, alfa);
        };
        ctx.linea(p.id, cintaTinta(ctx.pegar(ML.map((q) => [q[0], q[1]]), 60, 5), tinta, 2.6, 0.95, 8));
        for (const P of ISLAS) cintaTinta(ctx.pegar(P.concat([P[0]]).map((q) => [q[0], q[1]]), 60, 5), tinta, 2.6, 0.95, 8);
        // un HALO en el acento bajo una línea (el límite que «resaltar» con elemento «<id>.limite» hace pulsar; el destello
        // de un vecino que se enciende): alfa 0 hasta que algo lo pide
        const cintaHalo = (pts, ancho, orden) => {
          const m = new THREE.ShaderMaterial({ uniforms: { ...ctx.uComun(), uAncho: { value: 1 }, cColor: { value: lin(COL.acento) }, uAlfa: { value: 0 } },
            vertexShader: ctx.VERT_CINTA, transparent: true, depthWrite: false, depthTest: false,
            blending: ES.aditivo ? THREE.AdditiveBlending : THREE.NormalBlending,
            fragmentShader: `uniform vec3 cColor; uniform float uAlfa; varying float vLado, vS;
              void main(){ if (uAlfa < 0.003) discard; float a = uAlfa * pow(1.0 - abs(vLado), 1.8); vec3 c = cColor;
                c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); gl_FragColor = vec4(c, a); }` });
          const me = new THREE.Mesh(ctx.geoCinta(pts), m); me.frustumCulled = false; me.renderOrder = orden; scene.add(me);
          ctx.registrarCinta(m, ancho, 0); return m;
        };
        const haloLim = cintaHalo(ctx.pegar(ML.map((q) => [q[0], q[1]]), 60, 5), 9, 7);
        // la CALZADA Aguilar Batres avivada («resaltar» con elemento «<id>.calzada» o la fase-pulso «calzada»): su halo y su
        // línea en el acento, de punta a punta (también lo que queda fuera de la caja del set); quieta y apagada hasta entonces
        let calz = null;
        if (p.calzada && p.calzada.length > 1) {
          const pts = ctx.pegar(p.calzada.map((q) => [q[0], q[1]]), 60, 6);
          // el núcleo, el acento aclarado sobre una orla de tinta: se lee también sobre las zonas encendidas (que ya son del acento)
          calz = { halo: cintaHalo(pts, 20, 7), orla: cintaTinta(pts, tinta, 9, 0, 9),
            linea: cintaTinta(pts, lin(COL.acento).clone().lerp(new THREE.Color(1, 1, 1), 0.6), 4.4, 0, 10) };
        }

        // ---- los VECINOS: el velo que aclara su suelo cuando se encienden, su borde fino de tinta y su destello
        let matV = null; const bordesV = [], halosV = [], viasL = [];
        if (NV) {
          const GV = 140, e = GV * 0.5, vp = [], va = [], vx = [];
          // el velo va por ENCIMA de todo el relieve de su celda (lo más alto de cinco muestras): nada del suelo lo atraviesa
          const hV = (x, y) => Math.max(H(x, y), H(x + e, y), H(x - e, y), H(x, y + e), H(x, y - e)) + 3;
          VP.forEach((v, vi) => { for (const P of v.polis) teselar(P, GV, cx0, cy0, (Q, cuadro) => {
            const base = vp.length / 3;
            for (const q of Q) { vp.push(q[0], hV(q[0], q[1]), -q[1]); va.push(vi); }
            if (cuadro) vx.push(base, base + 1, base + 3, base + 1, base + 2, base + 3);
            else for (const t of THREE.ShapeUtils.triangulateShape(Q.map((q) => new THREE.Vector2(q[0], q[1])), [])) vx.push(base + t[0], base + t[1], base + t[2]);
          }); });
          const gV = new THREE.BufferGeometry();
          gV.setAttribute("position", new THREE.BufferAttribute(new Float32Array(vp), 3));
          gV.setAttribute("aV", new THREE.BufferAttribute(new Float32Array(va), 1));
          gV.setIndex(vp.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(vx), 1) : new THREE.BufferAttribute(new Uint16Array(vx), 1));
          // lo de fuera del límite va × 0.78 (lámina: × 0.86) en lineal: en la salida (sRGB) es × 0.893 (× 0.934); el velo lo devuelve.
          // (2026-12-06) En la lámina NO: el vecino encendido conserva su tono (el de fuera) y se lee APARTE de la capital, con su
          // borde y sus calles; así la 19 se lee como una isla dentro de Mixco
          const lift = lamina ? 0 : Math.pow(1 / 0.78, 1 / 2.2) - 1;
          // (2026-12-06) la isla de la 19 (de la capital, dentro de Mixco) queda fuera del velo: ni se aclara dos veces ni destella
          // con el vecino. Sus aristas (submuestreadas si pasan de NIS) y su caja, para descartar rápido
          const isE = [], isBB = new THREE.Vector4(1, 1, -1, -1), nIs = ISLAS.reduce((a, P) => a + P.length, 0), pIs = Math.max(1, Math.ceil(nIs / (NIS - 8)));
          for (const P of ISLAS) {
            const Q = P.filter((_, k) => k % pIs === 0); if (Q.length < 3 || isE.length + Q.length > NIS) continue;
            for (let k = 0; k < Q.length; k++) { const a = Q[k], b = Q[(k + 1) % Q.length]; isE.push(new THREE.Vector4(a[0], a[1], b[0], b[1])); }
            const xs = Q.map((q) => q[0]), ys = Q.map((q) => q[1]);
            if (isBB.x > isBB.z) isBB.set(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys));
            else isBB.set(Math.min(isBB.x, ...xs), Math.min(isBB.y, ...ys), Math.max(isBB.z, ...xs), Math.max(isBB.w, ...ys));
          }
          const nE = isE.length; while (isE.length < NIS) isE.push(new THREE.Vector4());
          matV = new THREE.ShaderMaterial({
            uniforms: { ...ctx.uComun(), uKV: { value: new Array(NVM).fill(0) }, uBV: { value: new Array(NVM).fill(0) }, uLift: { value: lift }, cAcento: { value: lin(COL.acento) },
              uIs: { value: isE }, uNIs: { value: nE }, uIsBB: { value: isBB } },
            vertexShader: VERT_VELO, transparent: true, depthWrite: false, side: THREE.DoubleSide,
            polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
            blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor,
            blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
            fragmentShader: GLSL_COMUN + `uniform float uLift; uniform vec3 cAcento; uniform vec4 uIs[${NIS}]; uniform float uNIs; uniform vec4 uIsBB; varying float vK, vB; varying vec3 vPos;
              bool enIsla(vec2 p){ if (p.x < uIsBB.x || p.x > uIsBB.z || p.y < uIsBB.y || p.y > uIsBB.w) return false;
                bool c = false; for (int i = 0; i < ${NIS}; i++) { if (float(i) >= uNIs) break; vec4 e = uIs[i];
                  if ((e.y > p.y) != (e.w > p.y) && p.x < (e.z - e.x) * (p.y - e.y) / (e.w - e.y) + e.x) c = !c; }
                return c; }
              void main(){ if (enIsla(vec2(vPos.x, -vPos.z))) discard; float fg = smoothstep(uNiebla.x, uNiebla.y, distance(vPos, cameraPosition));
                vec3 s = (vec3(uLift * vK) + cAcento * 0.45 * vB) * (1.0 - fg);
                if (max(s.r, max(s.g, s.b)) < 0.002) discard; gl_FragColor = vec4(s, 1.0); }` });
          const mV = new THREE.Mesh(gV, matV); mV.frustumCulled = false; mV.renderOrder = 2; scene.add(mV);
          VEC.forEach((v) => {
            const pts = [];
            // en la lámina, sin lo que corre sobre el límite de la capital (lo dibuja la línea gruesa; si no, una costura doble)
            for (const f of (lamina && v.bordes_l ? v.bordes_l : v.bordes)) { const P = pares(f); for (const q of ctx.pegar(P.map((q, k) => [q[0], q[1], undefined, k === P.length - 1 ? 1 : 0]), 60, 5)) pts.push(q); }
            if (pts.length < 2) { bordesV.push(null); halosV.push(null); return; }
            halosV.push(cintaHalo(pts, 7, 7));
            if (!p.bordes_vecinos) { bordesV.push(null); return; }
            const m = new THREE.ShaderMaterial({ uniforms: { ...ctx.uComun(), uAncho: { value: 1 }, cColor: { value: tinta }, cAcento: { value: lin(COL.acento) }, uAlfa: { value: 0 }, uP: { value: 0 } },
              vertexShader: ctx.VERT_CINTA, transparent: true, depthWrite: false, depthTest: false,
              fragmentShader: `uniform vec3 cColor, cAcento; uniform float uAlfa, uP; varying float vLado, vS;
                void main(){ if (uAlfa < 0.003) discard; float a = uAlfa * smoothstep(0.0, 0.5, 1.0 - abs(vLado)); vec3 c = mix(cColor, cAcento, uP);
                  c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); gl_FragColor = vec4(c, a); }` });
            const me = new THREE.Mesh(ctx.geoCinta(pts), m); me.frustumCulled = false; me.renderOrder = 8; scene.add(me);
            ctx.registrarCinta(m, lamina ? 2.1 : 1.5, 0); bordesV.push(m);
          });
          // (2026-12-06) en la lámina, las calles de OSM de cada vecino en tinta fina: la trama de sus colonias alrededor de la
          // capital y de su isla (la 19); apagadas a medias hasta que el vecino se enciende, como las del vestido hoy
          if (lamina && p.vias_vecinos) for (const cl of ["tertiary", "secondary", "primary", "trunk"]) {
            const V = p.vias_vecinos[cl]; if (!V) continue;
            V.slice(0, NV).forEach((lst, vi) => {
              const pts = [];
              for (const f of lst) { const P = pares(f); for (const q of ctx.pegar(P.map((q, k) => [q[0], q[1], undefined, k === P.length - 1 ? 1 : 0]), 70, 3)) pts.push(q); }
              if (pts.length < 2) return;
              const [w, a] = VIAS_LAMINA[cl];
              viasL.push({ cn: cintaTinta(pts, tinta, w, 0, 6), a, vi });
            });
          }
        }

        // ---- la ESPIRAL: una cinta que se descubre hasta uDib (la fase «espiral») con su punta más clara, y una flecha
        const ESP = p.espiral, LESP = ESP[ESP.length - 1][2];
        const colEsp = COL[p.color_espiral] || COL.secundario;
        const FRAG_ESP = `uniform vec3 cColor; uniform float uAlfa, uDib, uPunta, uHalo; varying float vLado, vS;
          void main(){ if (vS > uDib) discard; float e = 1.0 - abs(vLado), a = uHalo > 0.5 ? pow(e, 2.2) * uAlfa : smoothstep(0.0, 0.5, e) * uAlfa;
            vec3 c = mix(cColor, vec3(1.0), 0.4 * (1.0 - smoothstep(0.0, uPunta, uDib - vS)));
            c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); gl_FragColor = vec4(c, a); }`;
        const gE = ctx.geoCinta(ctx.pegar(ESP.map((q) => [q[0], q[1], q[2]]), 40, 9)), capasE = [];
        for (const halo of [true, false]) {
          const m = new THREE.ShaderMaterial({ uniforms: { ...ctx.uComun(), uAncho: { value: 1 }, cColor: { value: lin(colEsp) }, uAlfa: { value: halo ? (ES.aditivo ? 0.45 : 0.22) : 1 },
            uDib: { value: -1 }, uPunta: { value: LESP * 0.03 }, uHalo: { value: halo ? 1 : 0 } },
            vertexShader: ctx.VERT_CINTA, fragmentShader: FRAG_ESP, transparent: true, depthWrite: false, depthTest: false,
            blending: halo && ES.aditivo ? THREE.AdditiveBlending : THREE.NormalBlending });
          const me = new THREE.Mesh(gE, m); me.frustumCulled = false; me.renderOrder = halo ? 9 : 10; scene.add(me);
          ctx.registrarCinta(m, halo ? 7 : 3.0); capasE.push(m);
        }
        // la flecha: una punta plana (de 0 a 1 hacia +x) que se escala a la distancia para medir siempre lo mismo en pantalla
        const aF = malla.nueva(), cF = lin(colEsp);
        for (const q of [[1, 0, 0], [-0.35, 0, -0.62], [-0.05, 0, 0], [1, 0, 0], [-0.05, 0, 0], [-0.35, 0, 0.62]]) { aF.pos.push(q[0], q[1], q[2]); aF.col.push(cF.r, cF.g, cF.b); }
        aF.idx.push(0, 1, 2, 3, 4, 5);
        const matF = malla.material({ desfase: 0 }); matF.depthTest = false;
        const flecha = malla.poner(aF, matF, 11); flecha.visible = false;
        const enEsp = (s) => { let lo = 0, hi = ESP.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ESP[m][2] <= s) lo = m; else hi = m; }
          const a = ESP[lo], b = ESP[hi], u = clamp((s - a[2]) / ((b[2] - a[2]) || 1)); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, b[0] - a[0], b[1] - a[1]]; };

        // ---- vestido HOY: las vías (dentro, en su tono; fuera, apagadas), los techos bajos y lo que circula
        let carros = null, buses = null, matTechos = null, matsZ = null;
        const lineas = [], viasV = [], techosV = [];
        if (!lamina) {
          const estilo = { trunk: [ES.noche ? "luces" : "costa", 2.0, 0.95], primary: [ES.noche ? "luces" : "costa", 1.5, 0.88],
            secondary: ["costa", 1.1, 0.68], tertiary: [ES.noche ? "costa" : "linea", 0.8, 0.45] };
          for (const cl of ["tertiary", "secondary", "primary", "trunk"]) {
            const V = p.vias[cl]; if (!V) continue;
            for (const lado of ["dentro", "fuera"]) {
              const pts = [];
              for (const f of V[lado]) { const P = pares(f); for (const q of ctx.pegar(P.map((q, k) => [q[0], q[1], undefined, k === P.length - 1 ? 1 : 0]), 70, 3)) pts.push(q); }
              if (pts.length < 2) continue;
              const [c, w, a] = estilo[cl];
              ctx.cinta(pts, COL[c] || COL.linea, w, a * (lado === "dentro" ? 1 : 0.42), 6, { oculta: false });
              if (cl === "trunk" || cl === "primary") for (const f of V[lado]) lineas.push(pares(f));
            }
            // las de cada vecino: apagadas como las de fuera hasta que se encienden (su alfa lo pone `en`)
            if (NV && V.vecinos) V.vecinos.slice(0, NV).forEach((lst, vi) => {
              const pts = [];
              for (const f of lst) { const P = pares(f); for (const q of ctx.pegar(P.map((q, k) => [q[0], q[1], undefined, k === P.length - 1 ? 1 : 0]), 70, 3)) pts.push(q); }
              if (pts.length < 2) return;
              const [c, w, a] = estilo[cl];
              viasV.push({ cn: ctx.cinta(pts, COL[c] || COL.linea, w, a * 0.42, 6, { oculta: false }), a, vi });
              if (cl === "trunk" || cl === "primary") for (const f of lst) lineas.push(pares(f));
            });
          }
          // los techos: una rejilla con azar fijo, más densa donde hay más calles; manzanas alineadas por barrio (≈ 900 m)
          const accT = malla.nueva(), accL = malla.nueva(), GT = 95;
          const cMuro = tonos.muro, cTecho = [tonos.techo, tonos.techo.clone().lerp(tonos.muro, 0.35), tonos.techo.clone().multiplyScalar(0.82)];
          const cLuz = tonos.muro.clone().lerp(lin(COL.luces), 0.75);
          // cada vecino: A = como lo de fuera (la mitad de los techos, más oscuros) · B = como lo de adentro; `en` muestra uno u otro
          for (let vi = 0; vi < NV; vi++) techosV.push({ A: [malla.nueva(), malla.nueva()], B: [malla.nueva(), malla.nueva()], mA: [], mB: [] });
          // los de cada zona (2026-12-05): una malla por zona, que se tiñe en el acento cuando la zona se enciende (la zona se lee llena)
          const TZ = p.zonas.map(() => [malla.nueva(), malla.nueva()]);
          let n = 0;
          for (let y = cy0 + GT / 2; y < cy1; y += GT) for (let x = cx0 + GT / 2; x < cx1; x += GT) {
            const i = Math.round((x - cx0) / GT), j = Math.round((y - cy0) / GT), h1 = hash(seed + i, j), u = urb(x, y);
            const adentro = dentroCel(x, y), vi = !adentro && NV ? enVecino(x, y) : -1;
            const pr = p.techos * Math.pow(u, 1.3) * (adentro || vi >= 0 ? 1.0 : 0.5);
            if (h1 > pr || u < 0.12) continue;
            const bi = Math.floor(x / 900), bj = Math.floor(y / 900), rumbo = (hash(seed + 31 * bi, 17 * bj) - 0.5) * 0.9;
            const px = x + (hash(seed + i, j + 7) - 0.5) * GT * 0.5, py = y + (hash(seed + i + 3, j) - 0.5) * GT * 0.5;
            const largo = 16 + 26 * hash(i + 11, seed + j), ancho = 10 + 14 * hash(i, seed + j + 5), alto = 3.5 + 5.5 * Math.pow(hash(i + 2, j + seed), 2);
            const z = H(px, py) - ctx.suelo(px, py), luz = ES.noche && hash(i + 5, j + 9 + seed) < 0.45, kl = 0.55 + 0.45 * hash(j, i + seed);
            const casa = (accT2, accL2, k) => {
              const cm = tmp.copy(luz ? cLuz : cMuro).multiplyScalar(k).clone(), ct = cTecho[(i + 3 * j) % 3].clone().multiplyScalar(k);
              const acc = luz ? accL2 : accT2, desde = acc.pos.length / 3;
              malla.caja(acc, px, py, largo, ancho, 0, alto, rumbo, cm, { z, colorTapa: ct });
              if (luz) malla.marcarLuz(acc, desde, kl);
            };
            if (vi >= 0) {
              const TV = techosV[vi];
              casa(TV.B[0], TV.B[1], 1);
              if (h1 <= pr * 0.5) casa(TV.A[0], TV.A[1], 0.72);
            } else if (adentro) { const zi = zonaEn(px, py); if (zi >= 0) casa(TZ[zi][0], TZ[zi][1], 1); else casa(accT, accL, 1); }
            else casa(accT, accL, 0.72);
            n++;
          }
          const matT0 = malla.material({ desfase: 1 });
          if (accT.pos.length) malla.poner(accT, matT0, 3);
          if (accL.pos.length || techosV.length) matTechos = malla.material({ desfase: 1, luz: true });
          if (accL.pos.length) malla.poner(accL, matTechos, 3);
          const cTz = lin(COL.acento);
          matsZ = TZ.map((A) => { const ms = [];
            for (const [acc, luz] of [[A[0], false], [A[1], true]]) if (acc.pos.length) {
              const m = malla.material({ desfase: 1, luz }); m.uniforms.cTinte.value.copy(cTz); malla.poner(acc, m, 3); ms.push(m); }
            return ms; });
          for (const TV of techosV) for (const [acc, lista] of [[TV.A, TV.mA], [TV.B, TV.mB]]) {
            if (acc[0].pos.length) lista.push(malla.poner(acc[0], matT0, 3));
            if (acc[1].pos.length) lista.push(malla.poner(acc[1], matTechos, 3));
          }
          // lo que circula: carros por las troncales y primarias, buses por la calzada (ilustran; no son un conteo)
          const pre = (P) => { const s = [0]; for (let k = 1; k < P.length; k++) s.push(s[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1])); return { P, s, L: s[s.length - 1] }; };
          const LIN = lineas.map(pre).filter((l) => l.L > 300), TOT = LIN.reduce((a, l) => a + l.L, 0), acum = [];
          LIN.reduce((a, l) => { acum.push(a + l.L); return a + l.L; }, 0);
          const NC = Math.round(p.carros * 340 * (NV ? Math.min(2, Math.max(1, TOT / LARGO_REF)) : 1));
          if (NC > 0 && LIN.length) {
            carros = { f: ctx.flota("carro", NC, { tamano: 3.2, luces: ES.noche, pieza: p.id }), v: [] };
            for (let i = 0; i < NC; i++) {
              const r = hash(seed + i, 3) * TOT; let li = 0; while (li < acum.length - 1 && acum[li] < r) li++;
              carros.v.push({ l: LIN[li], s0: hash(seed + i, 5) * LIN[li].L, dir: hash(seed + i, 9) < 0.5 ? 1 : -1, vel: 11 + 9 * hash(seed + i, 13) });
            }
          }
          const CZ = p.calzada.length > 1 ? pre(p.calzada.map((q) => [q[0], q[1]])) : null, NB = Math.round(p.carros * 26);
          // con vecinos, también por la Calzada Roosevelt hacia Mixco (y la Aguilar Batres llega a Villa Nueva)
          const RZ = NV && p.roosevelt && p.roosevelt.length > 1 ? pre(p.roosevelt.map((q) => [q[0], q[1]])) : null;
          const NBa = CZ ? (NV ? Math.round(p.carros * CZ.L / BUS_M) : NB) : 0, NBr = RZ ? Math.round(p.carros * RZ.L / BUS_M) : 0;
          if (NBa + NBr > 0) {
            buses = { f: ctx.flota("bus", NBa + NBr, { tamano: 3.2, luces: ES.noche, pieza: p.id }), v: [] };
            for (let i = 0; i < NBa; i++) buses.v.push({ l: CZ, s0: (i + 0.5) / NBa * CZ.L, dir: i % 2 ? 1 : -1, vel: 9 + 4 * hash(seed + i, 21) });
            for (let i = 0; i < NBr; i++) buses.v.push({ l: RZ, s0: (i + 0.5) / NBr * RZ.L, dir: i % 2 ? 1 : -1, vel: 9 + 4 * hash(seed + i, 23) });
          }
        }
        // las zonas apagadas: su orden numérico para «encender»
        const apagadas = p.zonas.map((z, i) => ({ n: z.n, i })).filter((q) => p.encendidas.indexOf(q.n) < 0).sort((a, b) => a.n - b.n);
        // los vecinos que la fase «vecinos» enciende: los que no empiezan encendidos, en el orden de la lista
        const vApag = []; VEC.forEach((v, vi) => { if (!v.enc) vApag.push(vi); });
        return { p, matT, matB, capasE, flecha, enEsp, LESP, apagadas, carros, buses, matTechos, matsZ, ten, calz, haloLim, NV, matV, bordesV, halosV, viasV, viasL, techosV, vApag, lamina };
      });
    },
    en(t, lista, ctx) {
      const { suave, clamp } = ctx;
      for (const s of lista) {
        const p = s.p, F = ((ctx.cuadro.fases || {})[p.id]) || {};
        // la fase manda: si un evento la escribió vale lo escrito; si no, lo del parámetro
        const fEnc = F.encender !== undefined ? F.encender : 0, fEsp = F.espiral !== undefined ? F.espiral : p.espiral_ini;
        const K = s.matT.uniforms.uK.value, B = s.matT.uniforms.uB.value;
        K.fill(0); B.fill(0);
        p.zonas.forEach((z, i) => { if (p.encendidas.indexOf(z.n) >= 0) K[i] = 1; });
        const n = s.apagadas.length;
        s.apagadas.forEach((q, j) => { K[q.i] = suave(j / n, (j + 1) / n, fEnc); });
        for (const el of (ctx.cuadro.elementos || {})[p.id] || []) if (el.i >= 0 && el.i < B.length) B[el.i] = Math.max(B[el.i], el.k);
        const br = ctx.cuadro.brillo[p.id]; if (br) for (let i = 0; i < p.zonas.length; i++) B[i] = Math.max(B[i], 0.5 * (br - 1));
        // las fases-pulso (0 → 1: sube y se apaga): sirven donde el núcleo no publica lugares (fuera de la caja del set), sin marca
        const pulso = (nombre) => { const f = F[nombre]; return f > 0 && f < 1 ? Math.sin(Math.PI * f) : 0; };
        p.zonas.forEach((z, i) => { if (i < NZ) { const f = pulso("zona-" + z.n); if (f > 0) B[i] = Math.max(B[i], f); } });
        for (let i = 0; i < K.length; i++) { s.matB.uniforms.uK.value[i] = K[i]; s.matB.uniforms.uB.value[i] = B[i]; }
        if (s.matsZ) s.matsZ.forEach((ms, i) => { for (const m of ms) m.uniforms.uTinte.value = 0.5 * K[i] * (0.5 + 0.5 * s.ten); });
        // la calzada: «resaltar» con elemento «<id>.calzada» o la fase-pulso «calzada»
        let kCal = pulso("calzada");
        for (const el of (ctx.cuadro.elementos || {})[p.id] || []) if (el.i === p.elem_calzada) kCal = Math.max(kCal, el.k);
        if (s.calz) { s.calz.halo.uniforms.uAlfa.value = 0.6 * kCal; s.calz.orla.mat.uniforms.uAlfa.value = 0.9 * kCal; s.calz.linea.mat.uniforms.uAlfa.value = kCal; }
        // el límite: «resaltar» con elemento «<id>.limite» (o un cruce) lo hace pulsar con su halo
        let kLim = 0; const hlV = new Array(NVM).fill(0);
        for (const el of (ctx.cuadro.elementos || {})[p.id] || []) {
          if (el.i === p.elem_limite) kLim = Math.max(kLim, el.k);
          else if (el.i >= p.elem_vecino && el.i < p.elem_vecino + NVM) hlV[el.i - p.elem_vecino] = Math.max(hlV[el.i - p.elem_vecino], el.k);
        }
        // o la fase «limite» (0 → 1: un pulso que sube y se apaga; sirve aunque el límite quede fuera de la caja del set, donde
        // el núcleo no publica sus lugares). Igual «municipio-<vecino>» aviva ese vecino
        kLim = Math.max(kLim, pulso("limite"));
        (p.vecinos || []).forEach((v, vi) => { if (vi < NVM) hlV[vi] = Math.max(hlV[vi], pulso("municipio-" + v.id)); });
        s.haloLim.uniforms.uAlfa.value = 0.75 * kLim;
        // los vecinos: la fase «vecinos» enciende los apagados en el orden de la lista, cada uno de golpe (el primer 30 % de
        // su tramo) y con un destello en el acento que se apaga antes de que empiece el siguiente; luego quedan quietos
        if (s.NV) {
          const fV = F.vecinos !== undefined ? F.vecinos : 0, nA = s.vApag.length;
          const KV = new Array(NVM).fill(0), PV = new Array(NVM).fill(0);
          p.vecinos.forEach((v, vi) => { if (v.enc) KV[vi] = 1; });
          s.vApag.forEach((vi, j) => {
            const a = j / nA, b = (j + 0.3) / nA, c = (j + 1) / nA;
            KV[vi] = suave(a, b, fV); PV[vi] = KV[vi] * (1 - suave(b, c, fV));
          });
          for (let vi = 0; vi < s.NV; vi++) {
            // el municipio entero destella en el acento cuando se enciende (y cuando se resalta): así se lee «municipio por municipio»
            s.matV.uniforms.uKV.value[vi] = KV[vi]; s.matV.uniforms.uBV.value[vi] = Math.max(hlV[vi], 0.7 * PV[vi]);
            // en la lámina el borde del vecino apagado ya se ve a medias (como sus calles): con `vecinos` Mixco se distingue
            const bm = s.bordesV[vi]; if (bm) { bm.uniforms.uAlfa.value = s.lamina ? 0.32 + 0.6 * KV[vi] : 0.9 * KV[vi]; bm.uniforms.uP.value = Math.max(PV[vi], hlV[vi]) * 0.8; }
            const hm = s.halosV[vi]; if (hm) hm.uniforms.uAlfa.value = 0.6 * Math.max(PV[vi], hlV[vi]);
            const TV = s.techosV[vi]; if (TV) { const on = KV[vi] >= 0.5; for (const m of TV.mA) m.visible = !on; for (const m of TV.mB) m.visible = on; }
          }
          for (const w of s.viasV) w.cn.mat.uniforms.uAlfa.value = w.a * (0.42 + 0.58 * KV[w.vi]);
          for (const w of s.viasL) w.cn.mat.uniforms.uAlfa.value = w.a * (0.42 + 0.58 * KV[w.vi]);
        }
        // la espiral y su flecha
        const dib = clamp(fEsp) * s.LESP;
        for (const m of s.capasE) m.uniforms.uDib.value = dib > 0 ? dib : -1;
        s.flecha.visible = dib > s.LESP * 0.01;
        if (s.flecha.visible) {
          const [x, y, dx, dy] = s.enEsp(dib), tam = 26 * (ctx.cuadro.dist || 4000) / (ctx.cuadro.pxKm || 1500);
          s.flecha.position.set(x, ctx.altura(x, y) + 10, -y); s.flecha.rotation.set(0, Math.atan2(dy, dx), 0); s.flecha.scale.setScalar(tam);
        }
        // lo que circula: posición = función de t (sin acumular)
        for (const C of [s.carros, s.buses]) {
          if (!C) continue;
          C.v.forEach((c, i) => {
            const L = c.l.L, sv = (((c.s0 + c.dir * c.vel * t) % L) + L) % L, P = c.l.P, S = c.l.s;
            let lo = 0, hi = S.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m] <= sv) lo = m; else hi = m; }
            const a = P[lo], b = P[hi], u = clamp((sv - S[lo]) / ((S[hi] - S[lo]) || 1)), dx0 = (b[0] - a[0]) * c.dir, dy0 = (b[1] - a[1]) * c.dir, d = Math.hypot(dx0, dy0) || 1;
            const dx = dx0 / d, dy = dy0 / d, x = a[0] + (b[0] - a[0]) * u + dy * 5, y = a[1] + (b[1] - a[1]) * u - dx * 5;
            C.f.poner(i, x, y, dx, dy, 1);
          });
          C.f.listo();
        }
        if (s.matTechos) ctx.malla.encender(s.matTechos, 1);
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
