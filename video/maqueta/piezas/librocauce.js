// Pieza «librocauce» (ficha: librocauce.json; reglas y trazo: scripts/maqueta_tipos/librocauce.py): un libro MODERNO y
// genérico sobre una mesa larga; se abre, se resalta un párrafo ilegible y de la página sale un cauce SECO que se
// desenrolla por el tablero, con una fila de mojones lisos en su orilla. Escala de MAQUETA; nada de esto es de nadie.
// Ejes locales (los de three, girados por `rumbo`): x = por la mesa (del libro al extremo), y = arriba desde el TABLERO,
// z = a la derecha de quien lee (que está en −x). El LIBRO vive en su propio grupo: bx = derecha de quien lee, bz = hacia él.
// FASES (ctx.fase(id, …), 0–1; la fase manda; sin evento, su parámetro):
//   «abrir»: la tapa gira y pasan nueve hojas · «articulo»: el resaltado recorre el párrafo · «cauce»: la tira de terreno se
//   desenrolla como un pliego (su reverso es papel) y detrás brotan piedras y pasto · «mojones» (parámetro `levantados`):
//   suben de la tierra en orden. Las tres últimas piden el libro abierto; un mojón pide que el cauce haya pasado por su sitio.
// Solo, puro de t: el pasto seco se mece. Nunca hay agua. Sin texto: los renglones son manchas. Sin colores escritos.
// Publica MAQ.LIBROCAUCE.piezas[id] = {estado()}.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const TH = 3.4;                                  // el alto del tablero (el mismo del .py)
  const W = 3.4, D = 4.6, T = 1.2, TAPA = 0.1;     // la hoja, el grueso del bloque, la tapa
  const NH = 9, PAG = TAPA + T / 2 + 0.014;        // hojas que pasan; la cara de la página abierta
  const WI = -1.9, WD = 2.6, MW = 2.05;            // la tira de terreno: sus dos cantos y la fila de mojones
  const R0 = 0.24, GR = 0.075;                     // el rollo: su alma y el grueso de cada vuelta
  const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const s3 = (x) => { const v = cl(x); return v * v * (3 - 2 * v); };
  const mix = (a, b, k) => a + (b - a) * k;

  const VERT = `attribute vec3 color; attribute vec4 aQ; varying vec3 vCol, vPos; varying vec4 vQ; uniform float uT;
    void main(){ vCol = color; vQ = aQ; vec3 p = position;
      if (aQ.z > 550.0) { float a = aQ.x * aQ.x; p.x += a * 0.06 * sin(uT * 1.6 + aQ.y); p.z += a * 0.05 * sin(uT * 2.1 + aQ.y * 1.7); }   // el pasto
      vec4 w = modelMatrix * vec4(p, 1.0); vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
  // aQ = (a, b, tipo, extra). tipo < 0: liso, `extra` = lo que emite · 0–200: página (u del lomo, v de arriba abajo) · 400:
  // terreno (s, w; extra = cuánto es lecho) · 500: madera (a lo largo, a lo ancho; extra = semilla) · 600: pasto (alto, fase)
  const FRAG = `
    uniform vec3 uLuzP[3]; uniform vec3 cVela, cTintaP, cLecho, cGrieta, cPlaca, cMarca, cVeta; uniform float uVelaK, uAmb, uRad, uBri, uArt, uPag;
    varying vec3 vCol, vPos; varying vec4 vQ;
    float h1(float a, float b){ return fract(sin(a * 127.1 + b * 311.7) * 43758.5453); }
    vec2 h2(vec2 p){ return vec2(h1(p.x, p.y), h1(p.y + 17.0, p.x + 5.0)); }
    float caja(vec2 q, vec2 a, vec2 b, vec2 w){ vec2 i = smoothstep(a - w, a + w, q) * (1.0 - smoothstep(b - w, b + w, q)); return i.x * i.y; }
    // el borde entre placas de barro: (distancia a la grieta, azar de la placa)
    vec2 placas(vec2 p){ vec2 n = floor(p), f = fract(p), mg = vec2(0.0), mr = vec2(0.0); float md = 9.0, id = 0.0;
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)), o = h2(n + g) * 0.86 + 0.07, r = g + o - f; float d = dot(r, r); if (d < md) { md = d; mr = r; mg = g; id = h1(n.x + g.x + 3.0, n.y + g.y); } }
      float e = 9.0; for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { vec2 g = mg + vec2(float(i), float(j)), o = h2(n + g) * 0.86 + 0.07, r = g + o - f, d = r - mr; if (dot(d, d) > 1e-4) e = min(e, dot(0.5 * (mr + r), normalize(d))); }
      return vec2(e, id); }
    const float Y0 = 0.115, DY = 0.034;
    float vacio(float i, float sd){ if (abs(sd - uPag) < 0.5) { if (i == 12.0 || i == 19.0) return 1.0; if (i > 12.0 && i < 19.0) return 0.0; } return step(0.84, h1(i, sd + 9.0)); }
    float renglones(vec2 q, float sd, vec2 w){
      float tinta = caja(q, vec2(0.13, 0.060), vec2(0.42, 0.070), w) * 0.7;                                  // el encabezado
      tinta = max(tinta, caja(q, vec2(0.80, 0.945), vec2(0.86, 0.957), w) * 0.8);                             // el folio, una mancha
      float f = (q.y - Y0) / DY, i = floor(f), g = f - i;
      if (i >= 0.0 && i < 24.0 && q.x > 0.13 && q.x < 0.88 && vacio(i, sd) < 0.5) {
        float antes = max(vacio(i - 1.0, sd), step(i, 0.5)), sig = max(vacio(i + 1.0, sd), step(22.5, i));
        float fin = sig > 0.5 ? 0.38 + 0.36 * h1(i, sd + 2.0) : 0.88, neg = antes * step(q.x, 0.31);             // cada bloque abre con una mancha en negrita
        float pal = max(step(0.16, h1(floor(q.x * 58.0 + h1(i, sd) * 9.0), i + sd * 31.0)), 0.0);
        float alto = 0.15 + 0.07 * h1(floor(q.x * 130.0), i + sd) + 0.09 * neg, wy = w.y / DY;
        float r = (1.0 - smoothstep(alto - wy, alto + wy, abs(g - 0.5))) * mix(pal, 1.0, neg * 0.6) * step(q.x, fin);
        tinta = max(tinta, mix(r, 0.36 * step(q.x, fin), smoothstep(0.35, 0.9, wy)) * mix(0.82, 1.0, neg));
      }
      return tinta;
    }
    void main(){
      vec3 c = vCol; float em = 0.0;
      if (vQ.z < 0.0) em = vQ.w;
      else if (vQ.z < 250.0) {
        float sd = vQ.z; if (!gl_FrontFacing) sd += 100.0;
        vec2 q = vQ.xy, w = max(fwidth(q) * 0.7, vec2(1e-4));
        c *= 0.97 + 0.05 * ruido2(q * vec2(40.0, 60.0) + sd);
        if (uArt > 0.0 && abs(sd - uPag) < 0.5) {            // el marcador: renglón por renglón, con su orilla irregular
          float f = (q.y - Y0) / DY, i = floor(f) - 13.0;
          if (i >= 0.0 && i < 6.0) { float a = clamp(uArt * 6.0 - i, 0.0, 1.0), x1 = 0.105 + 0.80 * a + 0.012 * (h1(i, 4.0) - 0.5);
            float k = smoothstep(0.105, 0.112, q.x) * (1.0 - smoothstep(x1 - 0.006, x1, q.x)) * step(0.001, a);
            float g = fract(f), o = 1.0 - smoothstep(0.44, 0.5, abs(g - 0.5) + 0.03 * ruido2(vec2(q.x * 30.0, i)));
            c = mix(c, cMarca, k * mix(0.62, 0.92, o)); }
        }
        c = mix(c, cTintaP, 0.86 * renglones(q, sd, w));
      } else if (vQ.z < 450.0) {
        vec2 q = vQ.xy; float bed = vQ.w, w = max(fwidth(q.x), fwidth(q.y));
        float gr = ruido2(q * 7.0) * 0.6 + ruido2(q * 23.0) * 0.4; c *= 0.82 + 0.34 * gr;
        vec2 qq = q + 0.09 * vec2(ruido2(q * 3.1), ruido2(q * 3.1 + 7.0));
        vec2 v = placas(qq * 2.1), u = placas(qq * 5.6 + 11.0);
        vec3 l = cLecho * (0.84 + 0.26 * v.y) * (0.93 + 0.14 * gr);
        float a1 = 0.035 + 0.05 * ruido2(q * 1.3), wa = w * 2.1;
        l = mix(l, cPlaca, 0.55 * (1.0 - smoothstep(a1, a1 + 0.13, v.x)));                                    // el canto de la placa, reseco y levantado
        l = mix(l, cGrieta, 0.5 * (1.0 - smoothstep(0.03, 0.03 + w * 6.0 + 0.02, u.x)) * (1.0 - smoothstep(0.02, 0.07, w)));   // las grietas finas
        l = mix(l, cGrieta, (1.0 - smoothstep(a1 * 0.75, a1 * 0.75 + wa + 0.012, v.x)) * min(1.0, 0.1 / max(wa, 0.02)));
        c = mix(c, l, smoothstep(0.15, 0.6, bed));
        float m = 0.0; for (int i = 0; i < 3; i++) m = max(m, 1.0 - smoothstep(0.02, 0.05 + w, abs(bed - 0.22 - 0.17 * float(i) + 0.05 * (gr - 0.5))));
        c = mix(c, cPlaca, 0.42 * m);                                                                         // las marcas del nivel viejo en la orilla
      } else if (vQ.z < 550.0) {
        vec2 q = vQ.xy; float n = ruido2(vec2(q.x * 0.55 + vQ.w * 13.0, q.y * 5.0 + vQ.w)) * 0.6 + ruido2(vec2(q.x * 1.6, q.y * 17.0 + vQ.w * 3.0)) * 0.4;
        float w = fwidth(q.y), ve = abs(fract(n * 5.0) - 0.5) * 2.0;
        c = mix(c, cVeta, 0.30 * smoothstep(0.55, 0.95, ve) * (1.0 - smoothstep(0.05, 0.3, w))); c *= 0.92 + 0.16 * n;
      }
      float k = 0.0; for (int i = 0; i < 3; i++) { float d = distance(vPos, uLuzP[i]) / uRad; k += exp(-d * d); }
      vec3 luz = min(vec3(uAmb) * uHora + cVela * (uVelaK * min(k, 1.1)), vec3(1.2)) / max(uHora, vec3(0.05));
      vec3 e = c / max(uHora, vec3(0.05));
      gl_FragColor = vec4(salida(niebla(mix(c * luz, e, clamp(em, 0.0, 1.0)) * uBri, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0);
    }`;

  MAQ.LIBROCAUCE = { TH, piezas: {} };
  MAQ.PIEZAS.librocauce = {
    orden: 34,
    armar(ctx, lista) {
      const { THREE, scene, tonos, lin, COL } = ctx, A = MAQ.ANIMAR;
      return lista.map((p, np) => {
        const noche = !!ctx.ES.noche, giro = p.rumbo * Math.PI / 180, K = p.tamano * ctx.metros(1), hz = (i, k) => ctx.hash(i + p.semilla * 131 + np * 17, k);
        const cg = Math.cos(giro), sg = Math.sin(giro), con = (k) => p[k] !== false;
        const raiz = new THREE.Group();
        raiz.position.set(p.x, ctx.suelo(p.x, p.y) + TH * K, -p.y); raiz.rotation.y = giro; raiz.scale.setScalar(K); scene.add(raiz);
        const shM = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return ctx.sombra((x * cg + z * sg) / l, y / l, (-x * sg + z * cg) / l); };
        const shB = (x, y, z) => shM(-z, y, x);          // la misma luz para el grupo del libro (bx → z, bz → −x)
        let sh = shM;

        // ---------- los colores: todos mezclados de los del estilo
        const C = (k) => lin(COL[k]), m2 = (a, b, k) => a.clone().lerp(b, k);
        const blanco = C("costa"), tinta = ctx.ES.modo === 1 || ctx.ES.modo === 4 ? C("exterior").multiplyScalar(0.6) : tonos.linea.clone();
        const calido = C("tierra_alta"), oro = C("tierra_media"), verde = C("tierra_baja"), azul = C("mar"), azulH = C("mar_hondo"), acento = C("acento");
        const papel = m2(blanco, oro, 0.05), papelV = m2(papel, calido, 0.1), tapaC = m2(azulH, tinta, 0.3), guarda = m2(tapaC, papel, 0.35);
        const madera = m2(calido, tinta, 0.42), maderaO = m2(calido, tinta, 0.68), maderaC = m2(calido, tinta, 0.26);
        const muro = m2(m2(papel, calido, 0.2), tinta, 0.18), metal = m2(papel, tinta, 0.72);
        const tierra = m2(calido, tinta, 0.34), tierraO = m2(calido, tinta, 0.56), arena = m2(m2(oro, papel, 0.42), calido, 0.3);
        const paja = m2(m2(oro, papel, 0.25), calido, 0.12), pasto = m2(m2(verde, oro, 0.55), tinta, 0.22), piedra = m2(m2(papel, tinta, 0.4), calido, 0.12), mojonC = m2(blanco, tinta, 0.05);

        // ---------- el material (uno para todo) y los acumuladores
        const LAMP = [1.0, 13.5, 26.0], LZ = -5.7, hayLuz = con("lamparas");
        const U = { ...ctx.uComun(), uLuzP: { value: LAMP.map(() => new THREE.Vector3()) }, cVela: { value: m2(C("luces"), blanco, 0.35) }, cTintaP: { value: m2(tinta, azulH, 0.2) },
          cLecho: { value: arena }, cGrieta: { value: m2(calido, tinta, 0.78) }, cPlaca: { value: m2(arena, blanco, 0.55) }, cMarca: { value: acento }, cVeta: { value: maderaO },
          uVelaK: { value: noche && hayLuz ? 0.75 : 0 }, uAmb: { value: noche ? (hayLuz ? 0.8 : 1.05) : 1.16 }, uRad: { value: 8.5 * K }, uBri: { value: 1 }, uArt: { value: 0 }, uPag: { value: NH } };
        const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: ctx.GLSL_COMUN + FRAG, side: THREE.DoubleSide });
        const nueva = () => ({ pos: [], col: [], q: [], idx: [] });
        const v = (acc, P, c, k, q) => { acc.pos.push(P[0], P[1], P[2]); acc.col.push(c.r * k, c.g * k, c.b * k); if (q) acc.q.push(q[0], q[1], q[2], q[3]); else acc.q.push(0, 0, -1, 0); return acc.pos.length / 3 - 1; };
        const geo = (acc) => { const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n);
          g.setAttribute("position", f(acc.pos, 3)); g.setAttribute("color", f(acc.col, 3)); g.setAttribute("aQ", f(acc.q, 4)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(acc.idx), 1)); return g; };
        const poner = (acc, padre) => { const m = new THREE.Mesh(geo(acc), mat); m.frustumCulled = false; m.renderOrder = 3; (padre || raiz).add(m); return m; };
        const cara = (acc, P, c, n, em = 0, Q = null) => { const k = em ? 1 : sh(n[0], n[1], n[2]), a = P.map((x, i) => v(acc, x, c, k, Q ? Q[i] : em ? [0, 0, -1, em] : null)); acc.idx.push(a[0], a[1], a[2], a[0], a[2], a[3]); };
        const cj = (acc, x0, x1, y0, y1, z0, z1, c, tapa, mad) => {       // mad = [eje largo (0 x · 1 y · 2 z), semilla]: con veta
          const qd = (P) => mad ? P.map((a) => { const l = a[mad[0]], o = mad[0] === 0 ? a[2] + a[1] : mad[0] === 1 ? a[0] + a[2] : a[0] + a[1]; return [l, o, 500, mad[1]]; }) : null, F = (P, col, n) => cara(acc, P, col, n, 0, qd(P));
          F([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], tapa || c, [0, 1, 0]);
          F([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], c, [0, 0, 1]); F([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], c, [0, 0, -1]);
          F([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], c, [1, 0, 0]); F([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], c, [-1, 0, 0]);
        };
        const cjg = (acc, cx, cz, l, a, y0, y1, g, c, tapa) => {
          const G = Math.cos(g), S = Math.sin(g), R = (x, y, z) => [cx + x * G + z * S, y, cz - x * S + z * G], N = (x, z) => [x * G + z * S, 0, -x * S + z * G], x = l / 2, z = a / 2;
          cara(acc, [R(-x, y1, z), R(x, y1, z), R(x, y1, -z), R(-x, y1, -z)], tapa || c, [0, 1, 0]);
          cara(acc, [R(-x, y0, z), R(x, y0, z), R(x, y1, z), R(-x, y1, z)], c, N(0, 1)); cara(acc, [R(x, y0, -z), R(-x, y0, -z), R(-x, y1, -z), R(x, y1, -z)], c, N(0, -1));
          cara(acc, [R(x, y0, z), R(x, y0, -z), R(x, y1, -z), R(x, y1, z)], c, N(1, 0)); cara(acc, [R(-x, y0, -z), R(-x, y0, z), R(-x, y1, z), R(-x, y1, -z)], c, N(-1, 0));
        };
        const torno = (acc, cx, cy, cz, per, seg, c, em = 0) => {
          for (let j = 0; j + 1 < per.length; j++) { const [r0, y0] = per[j], [r1, y1] = per[j + 1], cc = per[j][2] || c, nr = y1 - y0, ny = r0 - r1;
            for (let i = 0; i < seg; i++) { const a = TAU * i / seg, b = TAU * (i + 1) / seg, m = (a + b) / 2, P = (r, y, t) => [cx + r * Math.cos(t), cy + y, cz + r * Math.sin(t)];
              cara(acc, [P(r0, y0, b), P(r0, y0, a), P(r1, y1, a), P(r1, y1, b)], cc, [nr * Math.cos(m), ny, nr * Math.sin(m)], em); } }
        };
        const tubo = (acc, pts, r, seg, c) => {
          for (let j = 0; j + 1 < pts.length; j++) { const a = pts[j], b = pts[j + 1], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, e = d.map((x) => x / l);
            let u = Math.abs(e[1]) < 0.9 ? [e[2], 0, -e[0]] : [1, 0, 0]; const ul = Math.hypot(...u); u = u.map((x) => x / ul);
            const w = [e[1] * u[2] - e[2] * u[1], e[2] * u[0] - e[0] * u[2], e[0] * u[1] - e[1] * u[0]], ra = Array.isArray(r) ? r[j] : r, rb = Array.isArray(r) ? r[j + 1] : r;
            const o = (t) => [0, 1, 2].map((i) => Math.cos(t) * u[i] + Math.sin(t) * w[i]);
            for (let i = 0; i < seg; i++) { const n0 = o(TAU * i / seg), n1 = o(TAU * (i + 1) / seg), S = (P, n, q) => [P[0] + n[0] * q, P[1] + n[1] * q, P[2] + n[2] * q];
              cara(acc, [S(a, n0, ra), S(a, n1, ra), S(b, n1, rb), S(b, n0, rb)], c, o(TAU * (i + 0.5) / seg)); } }
        };

        // ================= LA SALA: piso, estantería a la izquierda, ventanales al fondo
        const sala = nueva(), mesa = nueva(), cosas = nueva(), sombras = [];
        const tomo = (acc, eje, a, g, y, al, f0, f1, c) => { if (eje) cj(acc, a, a + g, y, y + al, f0, f1, c, papelV); else cj(acc, f0, f1, y, y + al, a, a + g, c, papelV); };
        if (con("sala")) {
          const X0 = -24, X1 = 44, Z0 = -16, Z1 = 24, AL = 13;
          cj(sala, X0, X1, -TH - 0.1, -TH + 0.02, Z0, Z1, maderaO); const suelo = m2(m2(papel, tinta, 0.6), calido, 0.3);
          for (let i = 0; i < 20; i++) { const z0 = Z0 + 2 * i; for (let j = 0; j < 4; j++) { const a = X0 + 17 * j - (i % 2) * 8 , x0 = Math.max(X0, a), x1 = Math.min(X1, a + (j === 3 ? 34 : 17)) - 0.05;
            cj(sala, x0, x1, -TH + 0.02, -TH + 0.07, z0 + 0.02, z0 + 1.97, m2(suelo, tinta, 0.22 * hz(i * 5 + j, 1)), null, [0, i * 7 + j]); } }
          cj(sala, X0, X1, -TH, AL, Z0 - 0.4, Z0, muro); cj(sala, X1, X1 + 0.4, -TH, AL, Z0, Z1, muro);
          // la estantería: costados, tablas y tomos modernos
          const ZF = Z0 + 1.7, colores = [tapaC, m2(calido, tinta, 0.4), m2(papel, tinta, 0.12), m2(verde, tinta, 0.5), m2(papel, calido, 0.3), m2(azul, tinta, 0.35)];
          for (let x = -21; x <= 42.1; x += 7) cj(sala, x - 0.12, x + 0.12, -TH, 9.6, Z0, ZF + 0.1, maderaC, null, [1, x]);
          for (let k = 0; k < 5; k++) { const y = -TH + 0.5 + 2.5 * k; cj(sala, -21, 42, y - 0.16, y, Z0, ZF, maderaC, null, [0, k]);
            for (let q = 0; q < 9; q++) { let x = -20.8 + 7 * q, n = k * 900 + q * 60; const tope = x + 6.5 - (hz(n, 2) > 0.6 ? 2.2 * hz(n, 3) : 0);
              while (x < tope && k < 5) { const g = 0.24 + 0.34 * hz(n, 4), al = 1.35 + 0.75 * hz(n, 5); if (hz(n, 6) > 0.05) tomo(sala, 1, x, g, y, al, Z0 + 0.1, ZF - 0.15 - 0.25 * hz(n, 7), m2(colores[Math.floor(hz(Math.floor(n / 3), 8) * 6) % 6], tinta, 0.05 + 0.2 * hz(n, 9))); x += g + 0.03; n++; } } }
          cj(sala, -21.2, 42.2, 9.4, 9.8, Z0, ZF + 0.2, maderaC, null, [0, 9]);
          // los ventanales del fondo
          const vid = noche ? m2(azulH, tinta, 0.6) : m2(blanco, azul, 0.22);
          for (const zc of [-9, 0, 9, 18]) { cj(sala, X1 - 0.2, X1, 0.2, 10.6, zc - 3.5, zc + 3.5, maderaO); cara(sala, [[X1 - 0.24, 0.6, zc - 3.1], [X1 - 0.24, 0.6, zc + 3.1], [X1 - 0.24, 10.2, zc + 3.1], [X1 - 0.24, 10.2, zc - 3.1]], vid, [-1, 0, 0], noche ? 0.4 : 0.75);
            cj(sala, X1 - 0.34, X1 - 0.2, 0.6, 10.2, zc - 0.09, zc + 0.09, maderaO); for (const y of [3.6, 7]) cj(sala, X1 - 0.34, X1 - 0.2, y - 0.08, y + 0.08, zc - 3.1, zc + 3.1, maderaO); }
          cj(sala, X1 - 0.12, X1, -TH, -TH + 0.7, Z0, Z1, maderaO);
        }

        // ================= LA MESA: tablas a lo largo, canto, faldón, patas; y sus sillas
        const MX0 = -5.6, MX1 = 30.6, MZ = 7, NT = 8;
        for (let i = 0; i < NT; i++) { const z0 = -MZ + 2 * MZ * i / NT, z1 = z0 + 2 * MZ / NT - 0.03, corte = MX0 + (MX1 - MX0) * (0.3 + 0.4 * hz(i, 12));
          [[MX0, corte - 0.015], [corte + 0.015, MX1]].forEach(([a, b], j) => cj(mesa, a, b, -0.34, 0, z0, z1, m2(madera, hz(i * 2 + j, 13) < 0.7 ? maderaC : maderaO, 0.4 * hz(i * 2 + j, 14)), null, [0, i * 2 + j + 1])); }
        for (const s of [-1, 1]) cj(mesa, MX0 + 0.8, MX1 - 0.8, -1.05, -0.34, s * (MZ - 0.8) - 0.1, s * (MZ - 0.8) + 0.1, maderaO, null, [0, 30]);
        for (const x of [MX0 + 0.8, MX1 - 0.8]) cj(mesa, x - 0.1, x + 0.1, -1.05, -0.34, -MZ + 0.8, MZ - 0.8, maderaO, null, [2, 31]);
        for (const x of [MX0 + 1.1, 12.5, MX1 - 1.1]) for (const s of [-1, 1]) cj(mesa, x - 0.38, x + 0.38, -TH + 0.06, -0.34, s * (MZ - 1) - 0.38, s * (MZ - 1) + 0.38, maderaO, null, [1, x]);
        const silla = (x, z, d) => { const y0 = -TH + 0.06, as = m2(tapaC, tinta, 0.15); for (const a of [-1, 1]) { cj(mesa, x + a * 0.95 - 0.09, x + a * 0.95 + 0.09, y0, -1.5, z - 0.95, z - 0.77, maderaO); cj(mesa, x + a * 0.95 - 0.09, x + a * 0.95 + 0.09, y0, -1.5, z + 0.77, z + 0.95, maderaO); const zb = z + d * 1.0; cj(mesa, x + a * 0.95 - 0.09, x + a * 0.95 + 0.09, -1.5, 0.95, zb - 0.09, zb + 0.09, maderaO); }
          cj(mesa, x - 1.08, x + 1.08, -1.62, -1.42, z - 1.05, z + 1.05, maderaC, as); const zb = z + d * 1.0; for (const y of [-0.55, 0.15, 0.72]) cj(mesa, x - 0.95, x + 0.95, y - 0.17, y + 0.17, zb - 0.06, zb + 0.06, maderaC, null, [0, 5]); };
        for (const x of [5.5, 10, 17.5, 22]) silla(x, -8.3, -1); for (const x of [8, 13.5, 19, 24.5]) silla(x, 8.5, 1);

        // ================= LAS COSAS DE LA MESA
        const bombillas = nueva();
        if (hayLuz) for (const x of LAMP) { // lámpara de mesa: base, vástago, brazo y pantalla cónica
          torno(cosas, x, 0, LZ, [[0.62, 0], [0.62, 0.1], [0.55, 0.16], [0.07, 0.18], [0.07, 3.0], [0, 3.05]], 24, metal); tubo(cosas, [[x, 2.95, LZ], [x, 3.12, LZ + 0.5], [x, 3.0, LZ + 1.0]], 0.06, 8, metal);
          torno(cosas, x, 2.35, LZ + 1.0, [[0.86, 0], [0.34, 0.6], [0.14, 0.74], [0, 0.76]], 28, noche ? m2(tapaC, C("luces"), 0.2) : tapaC); torno(bombillas, x, 2.36, LZ + 1.0, [[0, 0.02], [0.8, 0.02]], 24, noche ? m2(C("luces"), blanco, 0.4) : papelV, noche ? 1 : 0);
          sombras.push([x, LZ, 0.8, 0.8]); }
        if (con("utiles")) {
          for (const [cx, cz, y, g, l, a, h, c] of [[-3.6, -5.3, 0, 0.1, 2.5, 3.0, 0.62, m2(calido, tinta, 0.35)], [-3.5, -5.25, 0.62, -0.16, 2.2, 2.7, 0.45, m2(papel, tinta, 0.2)]]) {
            cjg(cosas, cx, cz, l, a, y, y + 0.06, g, c); cjg(cosas, cx + 0.05, cz, l - 0.2, a - 0.2, y + 0.06, y + h - 0.06, g, papelV); cjg(cosas, cx, cz, l, a, y + h - 0.06, y + h, g, c); cjg(cosas, cx - l / 2 * Math.cos(g), cz + l / 2 * Math.sin(g), 0.07, a, y, y + h, g, c);
            for (let j = 1; j < 5; j++) cjg(cosas, cx + 0.05, cz, l - 0.18, a - 0.18, y + h * j / 5, y + h * j / 5 + 0.015, g, m2(papelV, tinta, 0.3)); }
          sombras.push([-3.55, -5.3, 1.6, 1.8]);
          for (const [cx, cz, g, y, sd] of [[-3.1, 5.5, 0.22, 0.012, 31], [-2.5, 5.35, -0.12, 0.02, 32]]) { const G = Math.cos(g), S = Math.sin(g), R = (q, w) => [cx + q * G + w * S, y, cz - q * S + w * G], k = sh(0, 1, 0), q0 = cosas.pos.length / 3;
            // la hoja suelta se lee desde −x: v de arriba (x+) abajo (x−)
            [[1.45, -1.05, 0, 0], [1.45, 1.05, 1, 0], [-1.45, 1.05, 1, 1], [-1.45, -1.05, 0, 1]].forEach(([a, b, u, w]) => v(cosas, R(a, b), papel, k, [u, w, sd, 0])); cosas.idx.push(q0, q0 + 2, q0 + 1, q0, q0 + 3, q0 + 2); }
          tubo(cosas, [[-1.9, 0.1, 4.6], [-0.2, 0.1, 5.5]], 0.075, 6, acento); tubo(cosas, [[-0.2, 0.1, 5.5], [0.02, 0.1, 5.62]], [0.075, 0.012], 6, paja);
        }
        if (con("sala")) poner(sala); poner(mesa); poner(cosas); if (hayLuz) poner(bombillas).userData.sinSombra = true;

        // ---------- las sombras de contacto
        const libroG = new THREE.Group(); libroG.rotation.y = -Math.PI / 2; raiz.add(libroG);
        const KS = (ctx.CFG.sombra_contacto || 0.28) + 0.1;
        const gradS = (ov, y, padre) => { const pos = [], al = [], idx = []; for (const [x, z, rx, rz] of ov) { const q = pos.length / 3; pos.push(x, y, z); al.push(1); const n = 28;
          for (const [f, a] of [[0.72, 0.9], [1.3, 0]]) for (let i = 0; i < n; i++) { const t = TAU * i / n, e = (c) => Math.sign(c) * Math.pow(Math.abs(c), 0.7); pos.push(x + e(Math.cos(t)) * rx * f, y, z + e(Math.sin(t)) * rz * f); al.push(a); }
          for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(q, q + 1 + i, q + 1 + j, q + 1 + i, q + 1 + n + i, q + 1 + n + j, q + 1 + i, q + 1 + n + j, q + 1 + j); } }
          const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(al), 1)); g.setIndex(idx);
          const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uK: { value: KS } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
            vertexShader: "attribute float aA; varying float vA; void main(){ vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: "uniform float uK; varying float vA; void main(){ gl_FragColor = vec4(0.0, 0.0, 0.0, uK * vA); }" }));
          m.frustumCulled = false; m.renderOrder = 4; padre.add(m); return m; };
        if (sombras.length) gradS(sombras, 0.03, raiz);
        const somD = gradS([[1.8, 0, 2.05, 2.75]], 0.032, libroG), somI = gradS([[-1.8, 0, 2.05, 2.75]], 0.033, libroG);

        // ================= EL LIBRO: se rehace para cada valor de «abrir» (función pura de él)
        const dip = (s, h) => -Math.min(h * 0.6, 0.3) * Math.exp(-s / 0.2);
        const armarLibro = (f) => {
          sh = shB;
          const acc = nueva(), kC = s3(f / 0.3), qs = []; for (let i = 0; i < NH; i++) qs.push(cl((f - 0.22 - 0.06 * i) / 0.27));
          let hD = T, hI = 0, nD = 0, nI = -1; const paso = T / 2 / NH;
          qs.forEach((q, i) => { hD -= paso * s3(q / 0.3); hI += paso * s3((q - 0.7) / 0.3); if (q > 0) nD = i + 1; if (q >= 1) nI = i; });
          const plancha = (x0, y0, ang, L, c, ci, ZD) => { const u = [Math.cos(ang), Math.sin(ang)], n = [Math.sin(ang) * TAPA, -Math.cos(ang) * TAPA], a = [x0, y0], b = [x0 + u[0] * L, y0 + u[1] * L], a2 = [a[0] + n[0], a[1] + n[1]], b2 = [b[0] + n[0], b[1] + n[1]], z = ZD, P = (q, w) => [q[0], q[1], w];
            cara(acc, [P(a, z), P(b, z), P(b, -z), P(a, -z)], c, [-n[0], -n[1], 0]); cara(acc, [P(a2, z), P(b2, z), P(b2, -z), P(a2, -z)], ci, [n[0], n[1], 0]);
            cara(acc, [P(a, z), P(b, z), P(b2, z), P(a2, z)], c, [0, 0, 1]); cara(acc, [P(a, -z), P(b, -z), P(b2, -z), P(a2, -z)], c, [0, 0, -1]); cara(acc, [P(b, z), P(b, -z), P(b2, -z), P(b2, z)], c, [u[0], u[1], 0]); };
          const ZT = D / 2 + 0.13, xs = mix(-0.09, 0.15, kC), Hs = mix(T + 2 * TAPA, 0.3, kC), al = Math.PI / 2 * (1 + kC), xh = xs + Math.cos(al) * Hs, yh = Math.sin(al) * Hs;
          cj(acc, xs, W + 0.17, 0, TAPA, -ZT, ZT, tapaC, guarda);
          plancha(xs, 0, al, Hs, tapaC, guarda, ZT); plancha(xh, Math.max(yh, 0.0), Math.PI * kC, W + 0.17 + (0.15 - xs) * 0.5, tapaC, guarda, ZT);
          const monton = (s, h, sd) => { if (h < 0.004) return; const N = 22, y0 = TAPA, k = sh(0, 1, 0), X = (i) => { const u = i / N; return W * u * u * (3 - 2 * u) * 0.4 + W * u * 0.6; };
            const q0 = acc.pos.length / 3; for (let i = 0; i <= N; i++) { const a = X(s > 0 ? i : N - i), y = y0 + h + dip(a, h); for (const z of [1, -1]) v(acc, [s * a, y, z * D / 2], papel, k * (1 - 0.35 * Math.exp(-a / 0.16)), [a / W, z > 0 ? 1 : 0, sd, 0]);
              if (i) { const q = q0 + 2 * i; acc.idx.push(q - 2, q, q + 1, q - 2, q + 1, q - 1); } }
            const NL = Math.max(1, Math.round(h / 0.045));
            for (let j = 0; j < NL; j++) { const f0 = j / NL, f1 = (j + 1) / NL, c = m2(papelV, tinta, j % 2 ? 0.2 : 0.02 + 0.06 * hz(j, 30));
              for (const z of [1, -1]) for (let i = 0; i < N; i++) { const a = X(i), b = X(i + 1), Y = (x, q) => y0 + (h + dip(x, h)) * q; cara(acc, [[s * a, Y(a, f0), z * D / 2], [s * b, Y(b, f0), z * D / 2], [s * b, Y(b, f1), z * D / 2], [s * a, Y(a, f1), z * D / 2]], c, [0, 0, z]); }
              cara(acc, [[s * W, y0 + h * f0, D / 2], [s * W, y0 + h * f0, -D / 2], [s * W, y0 + h * f1, -D / 2], [s * W, y0 + h * f1, D / 2]], c, [s, 0, 0]); } };
          monton(1, hD, nD); monton(-1, hI, nI < 0 ? 100 : 100 + nI);
          qs.forEach((q, i) => { if (q <= 0 || q >= 1) return; const N = 18, y0 = TAPA + mix(hD, hI, s3(q)) + 0.012 + 0.004 * (NH - i), q0 = acc.pos.length / 3; let x = 0, y = y0;
            for (let j = 0; j <= N; j++) { const s = W * j / N, an = cl(Math.PI * s3(q) + 1.15 * Math.sin(Math.PI * q) * (0.5 - j / N), 0, Math.PI);
              if (j) { x += Math.cos(an) * W / N; y += Math.sin(an) * W / N; }
              const nx = -Math.sin(an), ny = Math.cos(an), k = ny >= 0 ? sh(nx, ny, 0) : sh(-nx, -ny, 0), yy = y + dip(s, 0.5) * Math.abs(Math.cos(an));
              for (const z of [1, -1]) v(acc, [x, Math.max(yy, TAPA + 0.02), z * D / 2], papel, k, [j / N, z > 0 ? 1 : 0, i, 0]);
              if (j) { const g = q0 + 2 * j; acc.idx.push(g - 2, g, g + 1, g - 2, g + 1, g - 1); } } });
          // la cinta: sale del canto de abajo y cae a la mesa
          { const yc = TAPA + Math.min(hD, T / 2) - 0.02, B = [[D / 2 - 0.02, yc], [D / 2 + 0.17, yc - 0.03], [D / 2 + 0.24, yc * 0.45], [D / 2 + 0.34, 0.03], [D / 2 + 0.95, 0.018]];
            for (let i = 0; i + 1 < B.length; i++) { const [z0, y0] = B[i], [z1, y1] = B[i + 1], x = 0.34 + 0.1 * i, x2 = 0.34 + 0.1 * (i + 1); cara(acc, [[x, y0, z0], [x + 0.2, y0, z0], [x2 + 0.2, y1, z1], [x2, y1, z1]], acento, [0, z1 - z0, y0 - y1]); } }
          sh = shM;
          return { acc, kC };
        };
        const libro = new THREE.Mesh(geo(armarLibro(0).acc), mat); libro.frustumCulled = false; libro.renderOrder = 3; libroG.add(libro);

        // ================= EL CAUCE: una tira de terreno sobre el trazo que manda el resolver
        const E = p.eje, NE = E.length - 1, dS = p.eje_paso, LG = NE * dS;
        const en = (s) => { const f = cl(s / dS, 0, NE - 1e-6), i = Math.floor(f), u = f - i, a = E[i], b = E[i + 1], q0 = E[Math.max(0, i - 1)], q1 = E[Math.min(NE, i + 2)];
          const dx = q1[0] - q0[0], dz = q1[1] - q0[1], l = Math.hypot(dx, dz) || 1; return { x: mix(a[0], b[0], u), z: mix(a[1], b[1], u), tx: dx / l, tz: dz / l }; };   // N = (−tz, tx): hacia +w
        const rs = (x, y, k) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), w = fy * fy * (3 - 2 * fy), q = (a, b) => hz(a + 1000 + 97 * (b + 60), k); return mix(mix(q(i, j), q(i + 1, j), u), mix(q(i, j + 1), q(i + 1, j + 1), u), w); };
        const ancho = (s) => mix(0.14, 1, s3((s + 0.1) / 5));
        const piso = (s) => { const x = en(s).x; return PAG * (1 - s3((x - 2.5) / 2.7)) + 0.012; };       // de la página al tablero
        const centroL = (s) => 0.16 * Math.sin(s * 0.75) + 0.08 * Math.sin(s * 1.9 + 1);
        const lecho = (s, w) => 1 - s3((Math.abs(w - centroL(s)) - 0.74 - 0.16 * rs(s * 1.1, w > 0 ? 3 : 9, 60)) / 0.5);
        const alto = (s, w) => { const b = lecho(s, w), o = 0.44 + 0.1 * (rs(s * 0.9, w * 1.1, 61) - 0.5) + 0.05 * (rs(s * 3.1, w * 3.1, 62) - 0.5), f = 0.13 + 0.05 * (rs(s * 1.6, w * 2.2, 63) - 0.5); return Math.max(0.06, mix(o, f, b)) * mix(0.25, 1, s3(s / 5)); };
        const NS = 400, WC = []; for (let i = 0; i <= 44; i++) WC.push(mix(WI, WD, i / 44)); const NW = WC.length;
        const tira = nueva(), Vt = [];                  // Vt: [s, w, h, cara (0 terreno · 1 canto · 2 reverso)]
        const eS = Array.from({ length: NS + 1 }, (_, i) => LG * i / NS);
        const nrm = (s, w) => { const e = en(s), k = 0.05, hs = (alto(s + k, w) - alto(s - k, w)) / (2 * k), hw = (alto(s, w + k) - alto(s, w - k)) / (2 * k); return shM(-hs * e.tx + hw * e.tz, 1, -hs * e.tz - hw * e.tx); };
        eS.forEach((s, i) => WC.forEach((w, j) => { const h = alto(s, w), b = lecho(s, w), g = rs(s * 0.8, w * 0.9, 64), c = m2(m2(tierra, paja, 0.45), pasto, 0.7 * s3((g - 0.3) / 0.45));
          v(tira, [0, 0, 0], c, nrm(s, w), [s, w, 400, b]); Vt.push([s, w, h, 0]); if (i && j) { const q = i * NW + j; tira.idx.push(q - NW - 1, q - NW, q, q - NW - 1, q, q - 1); } }));
        const capas = [[1, tierraO], [0.72, tierra], [0.44, m2(arena, tierra, 0.4)], [0.2, tierraO], [0, tierraO]];
        for (const w of [WI, WD]) for (let l = 0; l + 1 < capas.length; l++) { const q0 = tira.pos.length / 3; eS.forEach((s, i) => { const e = en(s), d = w > 0 ? 1 : -1, k = shM(-e.tz * d, 0, e.tx * d), H = alto(s, w);
            for (const q of [l, l + 1]) { const f = capas[q][0], on = 1 + 0.16 * (rs(s * 2, q, 65) - 0.5); v(tira, [0, 0, 0], capas[l][1], k * (0.95 + 0.1 * hz(i, 66))); Vt.push([s, w, H * (f > 0 && f < 1 ? f * on : f), 1]); } if (i) { const q = q0 + 2 * i; tira.idx.push(q - 2, q - 1, q + 1, q - 2, q + 1, q); } }); }
        for (const [s, d] of [[0, -1], [LG, 1]]) for (let l = 0; l + 1 < capas.length; l++) { const q0 = tira.pos.length / 3, e = en(s), k = shM(e.tx * d, 0, e.tz * d); WC.forEach((w, j) => { const H = alto(s, w); for (const q of [l, l + 1]) { v(tira, [0, 0, 0], capas[l][1], k); Vt.push([s, w, H * capas[q][0], 1]); } if (j) { const q = q0 + 2 * j; tira.idx.push(q - 2, q - 1, q + 1, q - 2, q + 1, q); } }); }
        const iRev = Vt.length; eS.forEach((s, i) => [WI, 0, WD].forEach((w, j) => { v(tira, [0, 0, 0], papelV, 1); Vt.push([s, w, -0.004, 2]); if (i && j) { const q = iRev + i * 3 + j; tira.idx.push(q - 4, q - 3, q, q - 4, q, q - 1); } }));
        const mTira = poner(tira), colT = Float32Array.from(tira.col);
        const base = Vt.map(([s, w, h]) => { const e = en(s), a = w * ancho(s); return [e.x - e.tz * a, piso(s) + h, e.z + e.tx * a]; });
        const sitio = (s, w) => { const e = en(s), a = w * ancho(s); return { x: e.x - e.tz * a, y: piso(s) + alto(s, w), z: e.z + e.tx * a, e, a: ancho(s) }; };

        // ---------- lo que brota detrás del frente: piedras, matas de pasto ralo y arbustos secos
        const brotes = [], suelto = nueva(), pastoA = nueva();
        const brote = (acc, s, w, dib) => { const q0 = acc.pos.length / 3; dib(); brotes.push({ acc, q0, q1: acc.pos.length / 3, s, S: sitio(s, w) }); };
        const roca = (r, i, c) => { const seg = 7, an = [[-0.35, 0.8], [0.12, 1], [0.5, 0.72], [0.72, 0]], g = TAU * hz(i, 70), ax = 0.75 + 0.5 * hz(i, 71), P = (j, k) => { const t = TAU * (k % seg) / seg + g, q = r * an[j][1] * (0.82 + 0.36 * hz(i * 9 + (k % seg) + j * 3, 72)); return [Math.cos(t) * q * ax, r * an[j][0], Math.sin(t) * q / ax]; };
          for (let j = 0; j < 3; j++) for (let k = 0; k < seg; k++) { const a = P(j, k + 1), b = P(j, k), d = P(j + 1, k), e = P(j + 1, k + 1), t = TAU * (k + 0.5) / seg + g; cara(suelto, [a, b, d, e], c, [Math.cos(t), [0.1, 0.7, 2.6][j], Math.sin(t)]); } };
        for (let i = 0; i < 430; i++) { const s = 0.5 + (LG - 0.7) * (i + hz(i, 73)) / 430, lado = hz(i, 74) < 0.5 ? -1 : 1, m = hz(i, 75), w = m < 0.62 ? centroL(s) + lado * (0.55 + 0.5 * hz(i, 76)) : m < 0.85 ? centroL(s) + lado * 0.6 * hz(i, 76) : lado < 0 ? -1.2 - 0.6 * hz(i, 76) : 1.25 + 0.45 * hz(i, 76);
          const r = (0.045 + 0.13 * Math.pow(hz(i, 77), 2.4)) * mix(0.5, 1, ancho(s)); brote(suelto, s, w, () => roca(r, i, m2(piedra, hz(i, 78) < 0.5 ? arena : tinta, 0.1 + 0.3 * hz(i, 79)))); }
        for (let i = 0; i < 640; i++) { const s = 1.2 + (LG - 1.5) * (i + hz(i, 80)) / 640, izq = hz(i, 81) < 0.45, w = izq ? mix(WI + 0.1, -1.12, hz(i, 82)) : mix(1.2, WD - 0.1, hz(i, 82)); if (!izq && Math.abs(w - MW) < 0.27) continue; if (rs(s * 0.8, w * 0.9, 64) < 0.24 + 0.2 * hz(i, 83)) continue;
          const H = (0.16 + 0.26 * hz(i, 84)) * mix(0.4, 1, ancho(s)), c = m2(paja, pasto, 0.75 * hz(i, 85)), n = 7 + Math.floor(5 * hz(i, 86));
          brote(pastoA, s, w, () => { for (let k = 0; k < n; k++) { const a = TAU * hz(i * 13 + k, 87), l = H * (0.65 + 0.5 * hz(i * 13 + k, 88)), ab = 0.25 + 0.5 * hz(i * 13 + k, 89), ux = Math.cos(a), uz = Math.sin(a), g = 0.016, x0 = ux * 0.035, z0 = uz * 0.035, q0 = pastoA.pos.length / 3, kk = shM(ux * 0.4, 1, uz * 0.4), fa = TAU * hz(i, 90);
              const B = [[x0 - uz * g, 0, z0 + ux * g, 0], [x0 + uz * g, 0, z0 - ux * g, 0], [x0 + ux * ab * l * 0.35 + uz * g * 0.7, l * 0.6, z0 + uz * ab * l * 0.35 - ux * g * 0.7, 0.6], [x0 + ux * ab * l * 0.35 - uz * g * 0.7, l * 0.6, z0 + uz * ab * l * 0.35 + ux * g * 0.7, 0.6], [x0 + ux * ab * l, l, z0 + uz * ab * l, 1]];
              for (const b of B) v(pastoA, b, m2(tierraO, c, 0.35 + 0.65 * b[3]), kk, [b[3], fa, 600, 0]); pastoA.idx.push(q0, q0 + 1, q0 + 2, q0, q0 + 2, q0 + 3, q0 + 3, q0 + 2, q0 + 4); } }); }
        for (let i = 0; i < 15; i++) { const s = 5.5 + (LG - 6.5) * (i + 0.7 * hz(i, 91)) / 15, w = i % 4 === 3 ? 1.45 : mix(-1.72, -1.3, hz(i, 92)), c = m2(maderaO, arena, 0.25);
          brote(suelto, s, w, () => { const rama = (P, a, el, l, r, n) => { const Q = [P[0] + Math.cos(a) * Math.cos(el) * l, P[1] + Math.sin(el) * l, P[2] + Math.sin(a) * Math.cos(el) * l]; tubo(suelto, [P, Q], [r, r * 0.6], 5, c); if (n) for (let k = 0; k < 3; k++) rama(Q, a + (k - 1) * 0.95 + 0.6 * (hz(i * 31 + n * 7 + k, 93) - 0.5), cl(el + 0.5 * (hz(i * 31 + n * 7 + k, 94) - 0.6), 0.25, 1.4), l * 0.7, r * 0.6, n - 1); };
            for (let k = 0; k < 3; k++) rama([0, -0.03, 0], TAU * (k / 3 + 0.2 * hz(i, 95)), 1.05 + 0.25 * hz(i + k, 96), 0.24 + 0.1 * hz(i, 97), 0.026, 2); }); }
        const mSuelto = poner(suelto), mPasto = poner(pastoA); mPasto.userData.sinSombra = true;
        for (const b of brotes) { b.m = b.acc === suelto ? mSuelto : mPasto; b.o = b.acc.pos; }

        // ================= LOS MOJONES: de sección cuadrada con las esquinas matadas, cabeza redondeada y zócalo; lisos
        const hitos = nueva(), fe = p.hito_esc || 1, moj = p.hitos.map((s, i) => { const S = sitio(s, MW), q0 = hitos.pos.length / 3, t = Math.atan2(S.e.tz, S.e.tx), h = 1.08 * fe * (0.985 + 0.03 * hz(i, 98)), c = m2(mojonC, tinta, 0.05 * hz(i, 99));
          const oct = (r) => [[r, -r * 0.62], [r, r * 0.62], [r * 0.62, r], [-r * 0.62, r], [-r, r * 0.62], [-r, -r * 0.62], [-r * 0.62, -r], [r * 0.62, -r]].map(([a, b]) => [a * Math.cos(t) - b * Math.sin(t), a * Math.sin(t) + b * Math.cos(t)]);
          const per = [[0.215, -0.08, 1], [0.215, 0.09, 1], [0.165, 0.1, 0], [0.142, h - 0.13, 0], [0.128, h - 0.055, 0], [0.085, h - 0.012, 0], [0.001, h, 0]].map(([r, y, z]) => [r * fe, y, z]);
          for (let j = 0; j + 1 < per.length; j++) { const A0 = oct(per[j][0]), B0 = oct(per[j + 1][0]), nr = per[j + 1][1] - per[j][1], ny = per[j][0] - per[j + 1][0];
            for (let k = 0; k < 8; k++) { const l = (k + 1) % 8, mx = (A0[k][0] + A0[l][0]) / 2, mz = (A0[k][1] + A0[l][1]) / 2, d = Math.hypot(mx, mz) || 1;
              cara(hitos, [[A0[l][0], per[j][1], A0[l][1]], [A0[k][0], per[j][1], A0[k][1]], [B0[k][0], per[j + 1][1], B0[k][1]], [B0[l][0], per[j + 1][1], B0[l][1]]], per[j][2] ? m2(c, tinta, 0.22) : c, [mx / d * nr, ny, mz / d * nr]); } }
          return { s, S, h, q0, q1: hitos.pos.length / 3 }; });
        const oH = Float32Array.from(hitos.pos), mHitos = poner(hitos);
        const polvo = MAQ.PARTICULAS ? MAQ.PARTICULAS.nube(ctx, 220, "polvo") : null;

        // ---------- desenrollar: dónde cae cada punto de la tira cuando el frente va por sF
        const desenrollar = (f) => {
          const sF = f * LG, g = mTira.geometry, P = g.attributes.position.array, Q = g.attributes.color.array, e = en(sF), yF = piso(sF), nace = s3(f / 0.05), lleno = f >= 1;
          const R = Math.sqrt(R0 * R0 + (LG - sF) * GR / Math.PI) * nace, aF = ancho(sF), tope = ancho(sF + 0.4);
          for (let i = 0; i < Vt.length; i++) { const [s, w, h, tipo] = Vt[i], o = i * 3, d = s - sF;
            if (lleno || d <= 0) { const b = base[i]; P[o] = b[0]; P[o + 1] = b[1]; P[o + 2] = b[2]; Q[o] = colT[o]; Q[o + 1] = colT[o + 1]; Q[o + 2] = colT[o + 2]; continue; }
            // el rollo: espiral de Arquímedes; el relieve se aplasta al enrollarse (la cara de tierra queda por dentro)
            const rho = Math.sqrt(Math.max(0.0025, R * R - d * GR / Math.PI * nace * nace)), a = (R - rho) * TAU / (GR * Math.max(0.02, nace)), hh = h * Math.max(0.05, 1 - s3(d / 0.7)), r = rho - hh, al = Math.sin(a) * r, y = yF + R - Math.cos(a) * r;
            const l = w * mix(aF, Math.min(ancho(s), tope), cl(d / 0.4)) * mix(0.3, 1, nace);
            P[o] = e.x + e.tx * al - e.tz * l; P[o + 1] = y; P[o + 2] = e.z + e.tz * al + e.tx * l;
            const k = tipo === 2 ? shM(e.tx * Math.sin(a), -Math.cos(a), e.tz * Math.sin(a)) : 0.72; Q[o] = colT[o] * k; Q[o + 1] = colT[o + 1] * k; Q[o + 2] = colT[o + 2] * k; }
          g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true;
          const cola = 1.6;                              // al final, lo último brota con el frente ya quieto: el avance de los brotes va un poco delante
          const sB = f * (LG + cola);
          for (const b of brotes) { const k = cl((sB - b.s - 0.25) / (cola - 0.25)), r = b.s > sF || k <= 0 ? 0 : k >= 1 ? 1 : A.sobrepaso(k, 1.4), X = b.m.geometry.attributes.position.array, S = b.S;
            for (let i = b.q0; i < b.q1; i++) { const o = i * 3; X[o] = S.x + b.o[o] * r; X[o + 1] = S.y + b.o[o + 1] * r - (r ? 0 : 0.02); X[o + 2] = S.z + b.o[o + 2] * r; } }
          mSuelto.geometry.attributes.position.needsUpdate = mPasto.geometry.attributes.position.needsUpdate = true;
        };
        // un mojón sube de la tierra: lo que aún está bajo ella se recorta en su ras
        const levantar = (av) => { const X = mHitos.geometry.attributes.position.array;
          moj.forEach((m, i) => { const r = av[i] >= 1 ? 1 : av[i] <= 0 ? 0 : A.sobrepaso(av[i], 0.9), S = m.S, baja = (1 - r) * (m.h + 0.02);
            for (let q = m.q0; q < m.q1; q++) { const o = q * 3, on = r > 0 ? 1 : 0; X[o] = S.x + oH[o] * on; X[o + 1] = S.y + Math.max(oH[o + 1] - baja, -0.08) * on - (on ? 0 : 0.1); X[o + 2] = S.z + oH[o + 2] * on; } });
          mHitos.geometry.attributes.position.needsUpdate = true; };
        raiz.updateMatrixWorld(true); LAMP.forEach((x, i) => U.uLuzP.value[i].set(x, 2.2, LZ + 1.6).applyMatrix4(raiz.matrixWorld));

        const s = { id: p.id, p, K, U, LG, cg, sg, libro, geo, armarLibro, fLibro: -1, somI, somD, KS, mTira, mSuelto, mPasto, mHitos, moj, polvo, desenrollar, levantar, fCauce: -1, firmaM: "", estado: {} };
        MAQ.LIBROCAUCE.piezas[p.id] = { estado: () => Object.assign({}, s.estado) };
        return s;
      });
    },
    en(t, lista, ctx) {
      for (const s of lista) {
        const p = s.p, fz = (n, q = n) => cl(ctx.faseEscrita(s.id, n) ? +ctx.fase(s.id, n) || 0 : +p[q] || 0);
        const fA = fz("abrir"), listo = fA > 0.985, fR = listo ? fz("articulo") : 0, fC = listo ? fz("cauce") : 0, fM = listo ? fz("mojones", "levantados") : 0;
        const b = ctx.cuadro.brillo[s.id]; s.U.uBri.value = 1 + 0.2 * (b ? cl((b - 1) / 0.9, 0, 1.2) : 0);
        // las mallas dependen solo de sus fases: se guarda la última para no repetir la cuenta
        if (s.fLibro !== fA) { const L = s.armarLibro(fA); s.libro.geometry.dispose(); s.libro.geometry = s.geo(L.acc); s.fLibro = fA; s.kC = L.kC; }
        s.libro.position.x = s.somD.position.x = -(W / 2) * (1 - s.kC);
        s.somI.visible = s.kC > 0.55; s.somI.material.uniforms.uK.value = s.KS * s3((s.kC - 0.55) / 0.45);
        s.U.uArt.value = fR;
        const hay = fC > 0.0005; s.mTira.visible = s.mSuelto.visible = s.mPasto.visible = hay;
        if (hay && s.fCauce !== fC) { s.desenrollar(fC); s.fCauce = fC; }
        // los mojones, en orden; cada uno espera a que el cauce haya pasado por su sitio
        const n = s.moj.length, d = Math.min(0.5, 2.4 / n), av = s.moj.map((m, i) => fC * s.LG < m.s + 0.25 && fC < 1 ? 0 : cl((fM - i / Math.max(1, n - 1) * (1 - d)) / d));
        s.mHitos.visible = hay && fM > 0; const fi = av.join(); if (s.mHitos.visible && s.firmaM !== fi) { s.levantar(av); s.firmaM = fi; }
        if (s.polvo) { s.polvo.limpiar(); if (s.mHitos.visible && fM < 1) s.moj.forEach((m, i) => { const u = av[i]; if (u <= 0 || u >= 1) return;
            s.polvo.rafaga(u, { x: p.x + (s.cg * m.S.x + s.sg * m.S.z) * s.K, y: p.y + (s.sg * m.S.x - s.cg * m.S.z) * s.K, lev: 0.45 * p.tamano, radio_m: 0.42 * p.tamano, alto_m: 0.35 * p.tamano, dur: 1, cuantas: 14, semilla: i + 1, k: 0.7 }); });
          s.polvo.listo(); }
        s.estado = { abrir: fA, articulo: fR, cauce: fC, mojones: fM, levantados: av.filter((u) => u >= 1).length };
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
