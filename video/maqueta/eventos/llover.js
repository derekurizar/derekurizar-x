// Evento «llover» (ficha: llover.json; reglas: scripts/maqueta_tipos/llover.py): lluvia que cae durante días sobre un
// polígono del mapa (un temporal, un huracán que se queda): nubes bajas que derivan despacio sobre el área, cortinas de
// lluvia que caen de su panza en celdas (no pareja) y el suelo que se tiñe de claro a fuerte a medida que se acumula el
// agua; una sub-área (`area_max`, el máximo) se tiñe antes y más. Los milímetros van en la capa 2D, nunca aquí.
// Cómo: una malla en rejilla sobre la caja del área, posada en el suelo que se ve, con la distancia (con signo) de cada
// vértice al borde del área y al del máximo y su turno de mojarse; el shader enciende lo que ya «acumuló» (sale de t).
// Las nubes y las gotas son puntos: su posición sale de t − e.t y de ctx.hash; lo que se mueve corre con un reloj que solo
// avanza mientras dura el evento y frena al acabar (A1): luego todo queda quieto, y el tinte se queda (`queda`).
// La rejilla del tinte cae sobre los MISMOS vértices de la malla del relieve (una celda de cada dos, M.relieve): así el
// tinte sigue el relieve exagerado y ninguna cumbre lo atraviesa de cerca; lleva la luz del relieve (ctx.sombra) para
// que las laderas se lean. `bruma` (0–1) apaga la capa baja (las nubes y el blanco del suelo): con 0 quedan solo las
// cortinas de lluvia y un tinte de agua transparente que deja leer el relieve y los lagos.
// m533: el área también como la frontera del país o una lista de departamentos (varios anillos: llover.py manda `anillos`,
// su `borde` de afuera y las `costuras` entre vecinos); `espesar` (0–1) hace que la lluvia empiece rala y se espese.
// Seek puro. Sin colores escritos (ctx.COL / ctx.lin), sin texto ni números en el 3D.
(function (MAQ) {
  const SRGB = "c = mix(c * 12.92, 1.055 * pow(c, vec3(0.41666)) - 0.055, step(0.0031308, c));";
  const NNUB = 240, NLLU = 1600;
  const TAU = 0.45;                       // s: cómo frena lo que se mueve al terminar el evento

  function dentro(x, y, an) {
    const n = an.length / 2; let c = false;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const xi = an[2 * i], yi = an[2 * i + 1], xj = an[2 * j], yj = an[2 * j + 1];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / ((yj - yi) || 1e-12) + xi) c = !c;
    }
    return c;
  }
  function distAnillo(x, y, an) {
    const n = an.length / 2; let best = Infinity;
    for (let i = 0; i < n; i++) {
      const ax = an[2 * i], ay = an[2 * i + 1], bx = an[2 * ((i + 1) % n)], by = an[2 * ((i + 1) % n) + 1];
      const dx = bx - ax, dy = by - ay, u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / ((dx * dx + dy * dy) || 1e-12)));
      const d = Math.hypot(x - ax - u * dx, y - ay - u * dy); if (d < best) best = d;
    }
    return best;
  }
  // m533: la distancia a una lista de lados sueltos [x0, y0, x1, y1, …] (el borde de afuera de varios anillos)
  function distLados(x, y, sg) {
    let best = Infinity;
    for (let i = 0; i + 3 < sg.length; i += 4) {
      const ax = sg[i], ay = sg[i + 1], dx = sg[i + 2] - ax, dy = sg[i + 3] - ay;
      const u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / ((dx * dx + dy * dy) || 1e-12)));
      const d = Math.hypot(x - ax - u * dx, y - ay - u * dy); if (d < best) best = d;
    }
    return best;
  }
  function ruidoDe(hash, k) {             // ruido de valor suave en el plano, fijo por k
    return (x, y) => {
      const ix = Math.floor(x), iy = Math.floor(y), tx = x - ix, ty = y - iy;
      const v = (a, b) => hash((a & 4095) * 4099 + (b & 4095), k);
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
    };
  }

  function armarUno(ctx, e) {
    // m533: donde una pieza publica relieve (un cono, una ladera), el mojado se posa en la superficie REAL (ctx.relieveVisto:
    // el suelo que se ve + el relieve exacto en el punto); sin relieve de pieza, la superficie de la malla, como siempre
    const { THREE, ES, lin, COL, tonos } = ctx, S = ctx.rejillaRelieve && ctx.rejillaRelieve.length && ctx.relieveVisto ? ctx.relieveVisto : ctx.superficieVista(ctx.altura);
    const sem = (e.semilla || 1) * 7919 + 29, hz = (i, k) => ctx.hash(i + sem, k);
    const an = e.anillo, mx = e.anillo_max && e.anillo_max.length >= 6 ? e.anillo_max : null;
    const [x0, y0, x1, y1] = e.caja, lado = Math.max(x1 - x0, y1 - y0, 1);
    const B = e.bruma == null ? 1 : Math.max(0, Math.min(1, e.bruma));
    // m533: el área puede ser VARIOS anillos (la frontera del país, unos departamentos): dentro = dentro de alguno; la
    // distancia al borde, a los lados que dan afuera (`borde`); lo que cae en la rendija entre dos departamentos vecinos
    // (a menos de un paso de una `costura`) cuenta como dentro. Con un solo polígono (`area`), como siempre.
    const ANS = e.anillos && e.anillos.length ? e.anillos : null, BOR = e.borde && e.borde.length ? e.borde : null, COS = e.costura && e.costura.length ? e.costura : null;
    const enArea0 = ANS ? (x, y) => { for (const a of ANS) if (dentro(x, y, a)) return true; return false; } : (x, y) => dentro(x, y, an);
    const distArea = BOR ? (x, y) => distLados(x, y, BOR) : (x, y) => distAnillo(x, y, an);
    const E = e.espesar == null ? 0 : Math.max(0, Math.min(1, e.espesar));
    // la rejilla: alineada a los vértices de la malla del relieve (centros de celda, una de cada dos) si el mundo la tiene
    const R = ctx.M && ctx.M.relieve, P = R && R.proyeccion, C = R && R.caja;
    let paso = Math.max(0.15, lado / 130), gx0 = null, gy0 = null, pasoX = paso, pasoY = paso;
    if (P && C && R.ancho && !ES.cubos) {
      const RX0 = (C.lon_min - P.lon0) * P.km_lon, RY1 = (C.lat_max - P.lat0) * P.km_lat;
      const CX = ((C.lon_max - P.lon0) * P.km_lon - RX0) / R.ancho, CY = (RY1 - (C.lat_min - P.lat0) * P.km_lat) / R.alto;
      let m = 2; while (lado / (m * Math.max(CX, CY)) > 280) m += 2;          // tope de vértices: múltiplos del paso de la malla
      const sx = m * CX, sy = m * CY; paso = Math.max(sx, sy);
      gx0 = RX0 + 0.5 * CX + Math.floor((x0 - 2 * sx - RX0 - 0.5 * CX) / sx) * sx;
      gy0 = RY1 - 0.5 * CY - Math.ceil((RY1 - 0.5 * CY - (y0 - 2 * sy)) / sy) * sy;
      pasoX = sx; pasoY = sy;
    }
    const mar = paso * 2;
    const PX = gx0 == null ? paso : pasoX, PY = gy0 == null ? paso : pasoY;
    const GX0 = gx0 == null ? x0 - mar : gx0, GY0 = gy0 == null ? y0 - mar : gy0;
    const NX = Math.ceil((x1 + mar - GX0) / PX) + 1, NY = Math.ceil((y1 + mar - GY0) / PY) + 1, N = NX * NY;
    const noche = !!ES.noche, I = e.intensidad == null ? 0.7 : e.intensidad;
    const lev = (ES.cubos ? 0.12 : 0.07) + 0.03;
    const r1 = ruidoDe(hz, 71), r2 = ruidoDe(hz, 72), esc = Math.max(1.5, lado * 0.09);
    // ---- el suelo que se moja: rejilla con distancia al borde, al máximo y turno
    const pos = new Float32Array(N * 3), aD = new Float32Array(N), aM = new Float32Array(N), aQ = new Float32Array(N), aK = new Float32Array(N);
    let hMax = -1e9, hMin = 1e9;
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const n = j * NX + i, x = GX0 + i * PX, y = GY0 + j * PY;
      const ins = enArea0(x, y) || (COS !== null && distLados(x, y, COS) < 0.75 * paso), d = distArea(x, y), h = S(x, y);
      aD[n] = Math.max(-4, Math.min(8, (ins ? d : -d) / paso));
      if (mx) { const im = dentro(x, y, mx), dm = distAnillo(x, y, mx); aM[n] = Math.max(-6, Math.min(6, (im ? dm : -dm) / (paso * 3))); }
      else aM[n] = -6;
      // el turno: lo hondo (los valles juntan el agua) y las manchas de las celdas de lluvia se mojan primero
      const nv = 0.6 * r1(x / esc, y / esc) + 0.4 * r2(x / (esc * 0.45), y / (esc * 0.45));
      aQ[n] = nv;
      pos[3 * n] = x; pos[3 * n + 1] = h + lev; pos[3 * n + 2] = -y;
      if (ins) { hMax = Math.max(hMax, h); hMin = Math.min(hMin, h); }
    }
    if (hMax < -1e8) { hMax = S((x0 + x1) / 2, (y0 + y1) / 2); hMin = hMax; }
    for (let n = 0; n < N; n++) {          // lo bajo suma al turno: el agua baja y se junta
      const h = pos[3 * n + 1] - lev, bajo = hMax > hMin ? 1 - (h - hMin) / (hMax - hMin) : 0.5;
      aQ[n] = Math.max(0, Math.min(1, 0.65 * aQ[n] + 0.35 * bajo));
    }
    // la luz del relieve en cada vértice (la normal de la rejilla, que es la de la malla): las laderas se leen bajo el tinte
    const k0 = ctx.sombra ? ctx.sombra(0, 1, 0) : 1;
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const n = j * NX + i, H = (a, b) => pos[3 * (Math.min(NY - 1, Math.max(0, b)) * NX + Math.min(NX - 1, Math.max(0, a))) + 1];
      const gx = (H(i + 1, j) - H(i - 1, j)) / (2 * PX), gy = (H(i, j + 1) - H(i, j - 1)) / (2 * PY);
      const nx = -gx, ny = 1, nz = gy, l = Math.hypot(nx, ny, nz);          // three: z = −y del mapa
      aK[n] = ctx.sombra ? Math.max(0.35, Math.min(1.4, ctx.sombra(nx / l, ny / l, nz / l) / (k0 || 1))) : 1;
    }
    const idx = [];
    for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) {
      const a = j * NX + i, b = a + 1, c = a + NX, d = c + 1;
      if (Math.max(aD[a], aD[b], aD[c], aD[d]) <= -2) continue;
      idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aD", new THREE.BufferAttribute(aD, 1));
    g.setAttribute("aM", new THREE.BufferAttribute(aM, 1));
    g.setAttribute("aQ", new THREE.BufferAttribute(aQ, 1));
    g.setAttribute("aK", new THREE.BufferAttribute(aK, 1));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
    const acento = e.tinte === "acento";
    const base = acento ? lin(COL.acento) : lin(COL.costa).lerp(lin(ES.modo === 4 ? COL.mar_hondo : COL.mar), 0.35);
    const cClaro = base.clone().lerp(lin(COL.luz), (acento ? 0.45 : 0.4) * (0.15 + 0.85 * B)).multiplyScalar(noche ? 0.8 : 1.0);
    const cFuerte = (acento ? lin(COL.acento) : lin(COL.costa)).clone().multiplyScalar(noche ? 1.05 : 0.95);
    const cMax = (acento ? lin(COL.acento).lerp(lin(COL.luces || COL.luz), 0.2) : lin(COL.costa).lerp(lin(COL.acento), 0.18));
    const cBorde = cFuerte.clone().lerp(lin(COL.luz), 0.35);
    const matS = new THREE.ShaderMaterial({
      uniforms: { ...ctx.uComun(), uLlP: { value: 0 }, uAlfa: { value: 0 }, uEsc: { value: esc },
        cClaro: { value: cClaro }, cFuerte: { value: cFuerte }, cMax: { value: cMax }, cBorde: { value: cBorde }, uI: { value: I },
        uB: { value: B } },
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6,
      vertexShader: `attribute float aD, aM, aQ, aK; varying float vD, vM, vQ, vK; varying vec3 vPos;
        void main(){ vD = aD; vM = aM; vQ = aQ; vK = aK; vPos = (modelMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: ctx.GLSL_COMUN + `uniform float uLlP, uAlfa, uEsc, uI, uB; uniform vec3 cClaro, cFuerte, cMax, cBorde;
        varying float vD, vM, vQ, vK; varying vec3 vPos;
        float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hh(i), hh(i + vec2(1.0, 0.0)), f.x), mix(hh(i + vec2(0.0, 1.0)), hh(i + vec2(1.0, 1.0)), f.x), f.y); }
        void main(){
          vec2 p = vec2(vPos.x, -vPos.z);
          float g = vn(p / (uEsc * 0.18)) * 0.6 + vn(p / (uEsc * 0.06)) * 0.4;      // grano de charcos fijos en el mundo
          float dentro = smoothstep(-0.6, 1.2, vD);
          float enMax = smoothstep(-0.6, 0.8, vM);
          // cuánto acumuló este punto: el área entera sube con uLlP; el máximo, antes y más; lo bajo y las celdas, primero
          float acum = clamp(uLlP * (0.75 + 0.5 * vQ + 0.12 * (g - 0.5)) + 0.28 * enMax * uLlP, 0.0, 1.25);
          float a = uAlfa * dentro * smoothstep(0.02, 0.35, acum) * (0.28 + 0.42 * clamp(acum, 0.0, 1.0) * (0.6 + 0.4 * uI) + 0.18 * enMax * uLlP);
          float filo = (1.0 - smoothstep(0.0, 1.6, abs(vD - 0.6))) * smoothstep(0.05, 0.4, uLlP);   // el borde del área, fino
          a *= 0.5 + 0.5 * uB;                                  // sin bruma: un tinte de agua, transparente
          a = max(a, uAlfa * 0.55 * filo);
          if (a < 0.004) discard;
          vec3 c = mix(cClaro, cFuerte, smoothstep(0.15, 1.0, acum));
          c = mix(c, cMax, enMax * smoothstep(0.35, 1.0, uLlP) * 0.75);
          c = mix(c, cBorde, 0.6 * filo);
          c *= 0.9 + 0.2 * g;
          c *= mix(1.0, vK, 0.45 + 0.5 * (1.0 - uB));           // la luz del relieve: el tinte sigue las laderas
          gl_FragColor = vec4(salida(niebla(c, vPos, gl_FragCoord.xy), gl_FragCoord.xy), clamp(a, 0.0, 0.92)); }` });
    const suelo = new THREE.Mesh(g, matS); suelo.frustumCulled = false; suelo.renderOrder = 4; suelo.visible = false; ctx.scene.add(suelo);

    // ---- nubes (0) y gotas (1): puntos dentro del área
    const nNub = B <= 0.001 ? 0 : Math.max(Math.round(40 * B), Math.round(NNUB * B * (0.35 + 0.65 * (e.nubes == null ? 0.6 : e.nubes))));
    const nLlu = Math.max(200, Math.round(NLLU * (0.3 + 0.7 * I) * (1 + 0.6 * E)));   // m533: con `espesar`, gotas de más para el final
    const NP = nNub + nLlu;
    const muestra = (k, a, b) => {          // un punto dentro del área (rechazo fijo por hash)
      for (let r = 0; r < 40; r++) {
        const x = x0 + (x1 - x0) * hz(k * 41 + r, a), y = y0 + (y1 - y0) * hz(k * 41 + r, b);
        if (enArea0(x, y)) return [x, y];
      }
      return [(x0 + x1) / 2, (y0 + y1) / 2];
    };
    const relieve = Math.max(0.02 * lado, hMax - hMin);
    const techo = hMax + 0.06 * lado + 0.15 * relieve;       // la base de las nubes: bajas, apenas sobre lo más alto
    const geo = new THREE.BufferGeometry(), F = (k) => new THREE.BufferAttribute(new Float32Array(NP * k), k);
    geo.setAttribute("position", F(3)); for (const a of ["aTam", "aAlfa", "aTono", "aForma", "aRot"]) geo.setAttribute(a, F(1));
    const A = geo.attributes, info = new Float32Array(NP * 4);
    const viento = 2 * Math.PI * hz(3, 5), vx = Math.cos(viento), vy = Math.sin(viento);
    for (let j = 0; j < nNub; j++) {        // bocanadas: una capa baja y gruesa, más densa sobre el máximo
      let [x, y] = muestra(j, 11, 12);
      if (mx && hz(j, 13) < 0.3) { for (let r = 0; r < 20; r++) { const q = muestra(j * 7 + r + 900, 14, 15); if (dentro(q[0], q[1], mx)) { [x, y] = q; break; } } }
      info[4 * j] = x; info[4 * j + 1] = y; info[4 * j + 2] = techo + (0.02 + 0.05 * hz(j, 16)) * lado; info[4 * j + 3] = hz(j, 17);
      A.position.setXYZ(j, x, info[4 * j + 2], -y);
      A.aForma.setX(j, 0); A.aTono.setX(j, hz(j, 18)); A.aRot.setX(j, 6.283 * hz(j, 19));
      A.aTam.setX(j, (0.07 + 0.08 * hz(j, 20)) * lado);
    }
    for (let k = 0; k < nLlu; k++) {        // gotas: caen de la panza de las nubes al suelo, en cortinas (celdas)
      const i = nNub + k, [x, y] = muestra(k + 5000, 21, 22);
      const enM = mx && dentro(x, y, mx) ? 1 : 0;
      const celda = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(x / esc * 2.3 + 1.1) * Math.cos(y / esc * 1.7 - 0.4), 1.3);
      info[4 * i] = x; info[4 * i + 1] = y; info[4 * i + 2] = techo; info[4 * i + 3] = S(x, y);
      A.aForma.setX(i, 1); A.aTono.setX(i, hz(k, 23)); A.aRot.setX(i, Math.min(1, celda + 0.35 * enM));
      A.aTam.setX(i, (0.022 + 0.014 * hz(k, 24)) * lado);
      A.position.setXYZ(i, x, info[4 * i + 3], -y);
    }
    const cNube = lin(COL.luz).lerp(lin(COL.linea), noche ? 0.55 : 0.2);
    const cGota = lin(COL.costa).lerp(lin(COL.luz), noche ? 0.6 : 0.45);
    const matP = new THREE.ShaderMaterial({
      uniforms: { uPx: { value: 1 }, uNoche: { value: noche ? 1 : 0 }, cNube: { value: cNube },
        cSombra: { value: cNube.clone().lerp(lin(COL.linea), 0.55) }, cGota: { value: cGota } },
      transparent: true, depthWrite: false, depthTest: true, blending: THREE.NormalBlending,
      vertexShader: `attribute float aTam, aAlfa, aTono, aForma, aRot; uniform float uPx;
        varying float vAlfa, vTono, vForma, vRot;
        void main(){ vAlfa = aAlfa; vTono = aTono; vForma = aForma; vRot = aRot;
          vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
          float px = aTam * uPx / max(0.001, -mv.z);
          float lo = aForma < 0.5 ? 12.0 : 7.0, hi = aForma < 0.5 ? 180.0 : 30.0;
          gl_PointSize = aAlfa > 0.003 ? clamp(px, lo, hi) : 0.0; }`,
      fragmentShader: `uniform vec3 cNube, cSombra, cGota; uniform float uNoche;
        varying float vAlfa, vTono, vForma, vRot;
        void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d) * 2.0; vec3 c; float a;
          if (vForma < 0.5) {                        // bocanada de nube baja: blanda, rizada, la panza gris de agua
            float rz = r * (1.0 + 0.14 * sin(atan(d.y, d.x) * 5.0 + vRot) + 0.06 * sin(atan(d.y, d.x) * 9.0 - vRot));
            if (rz > 1.0) discard; a = (exp(-rz * rz * 2.2) - 0.1) * 0.95;
            c = mix(cSombra, cNube, smoothstep(-0.4, 0.35, -d.y)) * (0.85 + 0.2 * vTono) * (uNoche > 0.5 ? 0.45 : 1.0);
          } else {                                   // una gota: un trazo fino y algo inclinado (la cortina)
            float q = abs(d.x + 0.12 * d.y) * 10.0; a = exp(-q * q) * (1.0 - smoothstep(0.32, 0.5, abs(d.y))) * (0.5 + 0.5 * (0.5 - d.y));
            c = cGota * (0.85 + 0.25 * vTono) * (uNoche > 0.5 ? 0.75 : 1.0);
          }
          a *= vAlfa; if (a < 0.004) discard;
          ${SRGB} gl_FragColor = vec4(c, clamp(a, 0.0, 1.0)); }` });
    const pts = new THREE.Points(geo, matP); pts.frustumCulled = false; pts.renderOrder = 12; pts.visible = false; ctx.scene.add(pts);
    return { suelo, matS, pts, matP, A, info, nNub, nLlu, vx, vy, lado, techo, I, hz, B, E };
  }

  MAQ.EVENTOS.llover = {
    orden: 43,
    armar(ctx, lista) { return { lista, uno: lista.map((e) => armarUno(ctx, e)) }; },
    inicio(t, st) { if (st) for (const U of st.uno) { U.suelo.visible = false; U.pts.visible = false; } },
    aplicar(t, e, ctx, st) {
      if (!st || t < e.t) return;
      const U = st.uno[st.lista.indexOf(e)]; if (!U) return;
      const { suave } = ctx, D = Math.max(0.5, e.dur || 0), tr = t - e.t, queda = e.queda !== false;
      const reloj = Math.min(tr, D) + TAU * (1 - Math.exp(-Math.max(0, tr - D) / TAU));   // corre y frena al acabar
      const vivo = 1 - suave(D, D + 0.7, tr);                                              // la lluvia para al terminar
      const fuera = queda ? 1 : 1 - suave(D + 0.2, D + 1.2, tr);
      // el suelo: se acumula durante el evento (rápido al principio, y sigue), y se queda
      const p = suave(0, 1, Math.min(1, tr / D)), acum = 0.15 + 0.85 * (1 - Math.pow(1 - p, 1.4));
      U.matS.uniforms.uLlP.value = tr <= 0 ? 0 : acum * suave(0, Math.min(0.6, 0.15 * D), tr);
      U.matS.uniforms.uAlfa.value = fuera;
      U.suelo.visible = fuera > 0.003;
      // nubes: entran en 0.25 D, derivan despacio con el viento (puro de reloj) y se aclaran al terminar
      const A = U.A, inf = U.info, deriva = 0.012 * U.lado * reloj, entra = suave(0, Math.max(0.3, 0.2 * D), tr);
      const aNube = entra * (0.2 + 0.8 * vivo) * (queda ? 1 : fuera) * U.B;
      for (let j = 0; j < U.nNub; j++) {
        const ola = 0.004 * U.lado * Math.sin(reloj * 0.6 + 6.283 * inf[4 * j + 3]);
        A.position.setXYZ(j, inf[4 * j] + U.vx * deriva + ola, inf[4 * j + 2], -(inf[4 * j + 1] + U.vy * deriva));
        A.aAlfa.setX(j, 0.82 * aNube * suave(0, 0.6, entra + 0.4 * inf[4 * j + 3] - 0.2));
      }
      // gotas: caen (con el reloj) desde la base de la nube; más densas en unas celdas y sobre el máximo
      const aLl = suave(0.1 * D, 0.1 * D + Math.max(0.3, 0.15 * D), tr) * vivo;
      // m533: `espesar` (0–1): la lluvia empieza rala (menos gotas, más tenues) y se espesa hasta el final (más que sin él)
      const wE = Math.min(1, Math.max(0, tr / D)), kDens = U.E > 0 ? (1 - 0.6 * U.E) + 1.5 * U.E * wE : 1;
      const kAlfa = U.E > 0 ? 1 - 0.3 * U.E * (1 - wE) : 1;
      for (let k = 0; k < U.nLlu; k++) {
        const i = U.nNub + k, x = inf[4 * i], y = inf[4 * i + 1], top = inf[4 * i + 2], bas = inf[4 * i + 3];
        const f = (U.hz(k, 26) + reloj * (1.5 + 0.9 * U.hz(k, 27))) % 1;
        const sx = U.vx * 0.02 * U.lado * f, sy = U.vy * 0.02 * U.lado * f;      // la cortina se inclina con el viento
        A.position.setXYZ(i, x + sx, top - (top - bas) * f, -(y + sy));
        const on = U.hz(k, 25) < (0.45 + 0.55 * U.I) * kDens ? 1 : 0;
        A.aAlfa.setX(i, 0.8 * aLl * kAlfa * on * A.aRot.getX(i) * (1 - suave(0.86, 1, f)) * suave(0, 0.06, f));
      }
      if (aNube > 0.003 || aLl > 0.003) {
        U.pts.visible = true; U.matP.uniforms.uPx.value = ctx.cuadro ? ctx.cuadro.pxKm : 1;
        A.position.needsUpdate = true; A.aAlfa.needsUpdate = true;
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
