// Pieza «puentecrecida» (ficha: puentecrecida.json; reglas: scripts/maqueta_tipos/puentecrecida.py): de cerca, un río ancho
// y pedregoso de varios cauces en un valle seco, un puente de carretera de concreto de dos carriles que lo cruza y un barrio
// de casas sencillas en la vega de una orilla. GENÉRICO: sin lugar real, sin rótulos, sin marcas, sin material afirmado.
// Centrada en `lugar` (el medio del puente) y orientada por `rumbo` (u: la carretera, de la orilla alta a la vega; v: a su
// izquierda, aguas abajo hacia +v). Todo en METROS × `tamano`.
// - EL RÍO: lecho de grava con barras y bolones, tres cauces que serpentean; el agua turbia sube de `nivel` a `nivel_final`
//   (desde `crece_desde`, en `crece_s`): tapa las barras, junta los cauces e inunda la vega; vetas de limo que bajan más
//   rápido cuanto más crece (posición = función de t).
// - EL PUENTE: losa con vigas, bordillos y barandas sobre pilas dobles con cabezal y estribos, terraplenes de acceso,
//   carretera asfaltada con su raya; en `cae_puente_s` el tramo central se hunde, cae (un extremo primero) y salpica; quedan
//   las varillas en los bordes del hueco. Ilustra: ni el material ni la forma de caer de un puente real.
// - EL BARRIO: `casas` casas sencillas (piso, zócalo, paredes, techo de una caída, puerta, ventanas, corredor, tonel,
//   tendedero, muro de patio) en calles de tierra; desde `arrastra_s` el agua se lleva `arrastra_casas` de la orilla (se
//   inclinan, flotan aguas abajo y se hunden; queda el piso).
// - LOS VECINOS: desde `salen_s` salen por su puerta y se alejan del río hacia lo alto; de noche con linterna.
// - LOS VEHÍCULOS: `carros` (carro, camión, carro) llegan y frenan antes del hueco; sin `cae_puente_s` cruzan el puente.
// - EL VALLE: monte seco, matas, árboles ralos y cerros al fondo (genéricos, sin flora afirmada).
// - DE NOCHE (ES.noche): faros, ventanas (`ventanas`; por defecto siguen a `linternas`; con `ventanas_s` arrancan apagadas y
//   se encienden casa por casa en ≈ 1 s) y linternas encendidas; el agua turbia, más clara que el suelo.
// Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin). Seek puro: todo sale de t.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const W2 = 45, SL = 9, SE = 6, LV = 300, UT = 200, UE = 200, HB = 6, HE0 = 3.6, HE1 = 6.5, HD = 8.4, LOSA = 0.35, VIGA = 1.15, BH = 5.2;
  const UB = W2 + SL + 3, SPAN = 2 * UB / 5, PIL = [-1.5, -0.5, 0.5, 1.5].map((k) => k * SPAN), UC = SPAN / 2;
  const UW0 = -(UB + 30), UR0 = UB + 60, UMIN = -(W2 + SL + UT), UMAX = W2 + SE + UE;
  const c01 = (x) => Math.max(0, Math.min(1, x));
  const sm = (x) => { const f = c01(x); return f * f * (3 - 2 * f); };
  const hE = (d) => HE0 + (HE1 - HE0) * sm((d - 25) / 70);
  const CH = [[-0.55, 7, 0.0, 1.3], [0.05, 9, 2.1, 0.4], [0.6, 6, 4.2, 2.7]];
  const cCh = (k, v) => W2 * CH[k][0] + 6 * Math.sin(v / 47 + CH[k][2]) + 3 * Math.sin(v / 19 + CH[k][3]);
  const hBar = (u, v) => 2.3 + 0.7 * Math.sin(u / 9 + v / 23) + 0.5 * Math.sin(v / 11 - u / 17);
  const dCauce = (u, v) => { let d = 1e9; for (let k = 0; k < 3; k++) d = Math.min(d, Math.abs(u - cCh(k, v)) / CH[k][1]); return d; };
  const hBed = (u, v) => 0.35 + (hBar(u, v) - 0.35) * sm((dCauce(u, v) - 0.35) / 1.1);
  const hG = (u, v) => {
    if (u < -W2 - SL) return HB;
    if (u < -W2) { const b = hBed(-W2, v); return b + (HB - b) * sm((-W2 - u) / SL); }
    if (u <= W2) return hBed(u, v);
    if (u < W2 + SE) { const b = hBed(W2, v); return b + (HE0 - b) * sm((u - W2) / SE); }
    return hE(u - W2 - SE);
  };
  const hRoad = (u) => u <= UW0 ? HB : u < -UB ? HB + (HD - HB) * sm((u - UW0) / (-UB - UW0)) : u <= UB ? HD
    : u < UR0 ? HD + (hE(UR0 - W2 - SE) - HD) * sm((u - UB) / (UR0 - UB)) : hE(u - W2 - SE);
  const hw = (n) => 0.3 + (HB - 0.6) * n;
  const fr = (x) => x - Math.floor(x);
  // el nivel 0–1 en t y lo que ha corrido el agua hasta t (m): la integral de la velocidad 1.2 + 4.5·n (pura de t)
  const nivelEn = (p, t) => { const n0 = +p.nivel, n1 = p.nivel_final == null ? n0 : +p.nivel_final;
    return p.crece_desde == null ? n0 : n0 + (n1 - n0) * sm((t - p.crece_desde) / Math.max(0.5, +p.crece_s || 6)); };
  const faseEn = (p, t) => {
    const n0 = +p.nivel, n1 = p.nivel_final == null ? n0 : +p.nivel_final;
    let S = 0;
    if (p.crece_desde != null) { const c = +p.crece_desde, d = Math.max(0.5, +p.crece_s || 6), x = (t - c) / d;
      S = x <= 0 ? 0 : x < 1 ? d * (x * x * x - x * x * x * x / 2) : d * 0.5 + (t - c - d); }
    return 1.2 * t + 4.5 * (n0 * t + (n1 - n0) * S);
  };
  // las casas: columnas (c) a lo largo de v y tres filas (r) en la vega; la fila 0 es la de la orilla
  const FILA_U = [W2 + SE + 5, W2 + SE + 21, W2 + SE + 37], CALLE_U = [W2 + SE + 13, W2 + SE + 13, W2 + SE + 29];
  const ESC_U = W2 + SE + 82;   // lo alto adonde se alejan los vecinos
  const linea = (pts) => {
    const L = [0];
    for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return { pts, L, largo: L[L.length - 1], en(s) {
      s = Math.max(0, Math.min(this.largo, s));
      let i = 1; while (i < pts.length - 1 && L[i] < s) i++;
      const a = pts[i - 1], b = pts[i], l = (L[i] - L[i - 1]) || 1, f = (s - L[i - 1]) / l;
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, (b[0] - a[0]) / l, (b[1] - a[1]) / l];
    } };
  };

  MAQ.PIEZAS.puentecrecida = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      // ---- los tonos (todos del estilo)
      const cTM = lin(COL.tierra_media), cTA = lin(COL.tierra_alta);
      // el agua: café turbio cargado de arena (visual-rio-hondo-h02), más claro que el suelo y distinto de la grava gris
      const cRio = cTM.clone().lerp(cTA, 0.38).multiplyScalar(oscuro ? 1.05 : 1.12);
      const cRioH = cRio.clone().lerp(cTM, 0.35).multiplyScalar(0.9), cRioL = cRio.clone().lerp(cTA, 0.3);
      const cVeta = cTM.clone().lerp(tonos.arena, 0.6), cEspuma = tonos.arena.clone().lerp(tonos.muro, 0.6);
      const cGrava = tonos.arena.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.85), cGravaM = cGrava.clone().lerp(tonos.asfalto, 0.25).multiplyScalar(0.8);
      const cPiedra = tonos.arena.clone().lerp(tonos.asfalto, 0.42), cPiedraC = tonos.arena.clone().lerp(tonos.muro, 0.4);
      const cSeco = tonos.arena.clone().lerp(cTM, 0.35).lerp(tonos.campo2, 0.2), cSeco2 = tonos.campo2.clone().lerp(tonos.arena, 0.45);
      const cTalud = cTM.clone().lerp(tonos.arena, 0.35).multiplyScalar(0.9), cCorte = cTM.clone().multiplyScalar(0.7);
      const cMata = tonos.verde.clone().lerp(tonos.arena, 0.35).multiplyScalar(0.72), cMata2 = tonos.verde.clone().lerp(cTM, 0.4).multiplyScalar(0.7);
      const cHojaSeca = tonos.arena.clone().lerp(tonos.verde, 0.35).multiplyScalar(0.85), cTronco = cTA.clone().lerp(tonos.asfalto, 0.45).multiplyScalar(0.7);
      const cZac = tonos.arena.clone().lerp(tonos.verde, 0.25), cZacP = tonos.arena.clone().lerp(tonos.muro, 0.2);
      const cCerro = cTM.clone().lerp(tonos.arena, 0.3).lerp(tonos.campo2, 0.25), cCerro2 = cTA.clone().lerp(tonos.verde, 0.25).multiplyScalar(0.85);
      const cAsf = tonos.asfalto.clone().lerp(tonos.pavimento, oscuro ? 0.22 : 0.1);
      const cRayaC = lin(ES.modo === 4 ? COL.linea : COL.luces), cRayaB = lin(ES.modo === 4 ? COL.linea : COL.costa);
      const cHombro = tonos.arena.clone().lerp(tonos.asfalto, 0.4);
      const cConc = tonos.pavimento.clone().lerp(tonos.muro, 0.35).multiplyScalar(oscuro ? 1.1 : 1.0), cConcO = cConc.clone().multiplyScalar(0.7);
      const cVarilla = tonos.asfalto.clone().lerp(tonos.mal, 0.3).multiplyScalar(0.7);
      const cCalle = tonos.calle.clone().lerp(cTM, 0.5), cPatio = tonos.calle.clone().lerp(cTM, 0.7).multiplyScalar(0.92);
      const cMuros = [tonos.muro.clone().multiplyScalar(0.95), tonos.pavimento.clone().lerp(tonos.muro, 0.55), tonos.muro.clone().lerp(tonos.arena, 0.4),
        tonos.muro.clone().lerp(tonos.secundario, 0.25), tonos.muro.clone().lerp(cTM, 0.3), tonos.medio.clone().lerp(tonos.muro, 0.6)];
      const cTecho = tonos.pavimento.clone().lerp(tonos.muro, 0.25).lerp(lin(COL.costa), 0.12).multiplyScalar(oscuro ? 1.15 : 1.0);
      const cTechoO = tonos.mal.clone().lerp(cTM, 0.6).lerp(tonos.medio, 0.15).multiplyScalar(oscuro ? 0.9 : 0.8);
      const cHueco = tonos.suelo.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.22), cVidrio = tonos.asfalto.clone().lerp(lin(COL.costa), 0.25).multiplyScalar(0.5);
      const cMadera = cTA.clone().lerp(cTM, 0.55).multiplyScalar(oscuro ? 0.78 : 0.92), cPuerta = cMadera.clone().multiplyScalar(0.7);
      const cTonel = tonos.secundario.clone().lerp(tonos.muro, 0.2), cRopa = [tonos.mal.clone().lerp(tonos.muro, 0.3), tonos.bien.clone().lerp(tonos.muro, 0.3), tonos.medio.clone().lerp(tonos.muro, 0.3), lin(COL.costa).lerp(tonos.muro, 0.4)];
      const cLuz = lin(COL.luces), cAcento = lin(COL.acento);
      const OCT = [new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array, new THREE.OctahedronGeometry(1, 1).toNonIndexed().attributes.position.array];

      // ---- caras con la luz horneada (4 puntos; ref = hacia dónde es «afuera»)
      const cara = (acc, P, col, ref) => {
        const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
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
          cara(acc, V, k === 0 && op.tope ? op.tope : (k === 3 || k === 4) && op.lados ? op.lados : col, m);
        });
      };
      const tubo = (acc, A, B, r, seg, col, tapa) => {
        const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
        let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
        const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
        const o = (t) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * r), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
        for (let i = 0; i < seg; i++) {
          const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg, va = o(t0), vb = o(t1);
          cara(acc, [S(A, va), S(A, vb), S(B, vb), S(B, va)], col, o((t0 + t1) / 2));
          if (tapa) cara(acc, [S(B, va), S(B, vb), B, B], tapa, a);
        }
      };
      const gema = (acc, P, rx, ry, rz, rot, col, fino) => {
        const oct = OCT[fino ? 1 : 0], cr = Math.cos(rot), sr = Math.sin(rot), c = new THREE.Color();
        for (let i = 0; i < oct.length; i += 9) {
          const v = [];
          for (let j = 0; j < 9; j += 3) { const x = oct[i + j] * rx, y = oct[i + j + 1] * ry, z = oct[i + j + 2] * rz; v.push([P[0] + x * cr - z * sr, P[1] + y, P[2] + x * sr + z * cr]); }
          const e1 = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; c.copy(col).multiplyScalar(sombra(nx / n, Math.abs(ny / n), nz / n));
          const q = acc.pos.length / 3;
          for (const w of v) { acc.pos.push(w[0], w[1], w[2]); acc.col.push(c.r, c.g, c.b); }
          acc.idx.push(q, q + 1, q + 2);
        }
      };
      const XL = (x, y, z) => [x, y, z];
      const nueva = () => malla.nueva();
      const shPuntos = (cA, aditivo) => new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 }, uTam: { value: 1 }, cA: { value: cA } },
        transparent: true, depthWrite: false, blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending,
        vertexShader: "attribute vec2 aK; uniform float uPx, uTam; varying vec2 vK; void main(){ vK = aK; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
          " gl_PointSize = aK.x > 0.0 ? clamp(aK.y * uTam * uPx / max(1e-3, -mv.z), 2.0, 48.0) : 0.0; }",
        fragmentShader: "uniform vec3 cA; varying vec2 vK; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;" +
          " vec3 c = cA; vec3 s = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c));" +
          " float a = vK.x * (exp(-r * r * 6.0) + 0.6 * exp(-r * r * 40.0)); gl_FragColor = vec4(s * a, a); }" });

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const base0 = ctx.altura(p.x, p.y);
        const W = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, h) => { const [x, y] = W(u, v); return [x, base0 + h * M, -y]; };
        const XW = (x, y, z) => E(x, z, y);
        const cw = (acc, u0, u1, v0, v1, h0, h1, col, op) => bx(acc, XW, u0, u1, h0, h1, v0, v1, col, op);
        const twu = (acc, u0, v0, h0, u1, v1, h1, rr, seg, col, tapa) => tubo(acc, E(u0, v0, h0), E(u1, v1, h1), rr * M, seg, col, tapa);
        const quad = (acc, P4, col, ref) => cara(acc, P4.map(([u, v, h]) => E(u, v, h)), col, ref || [0, 1, 0]);
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const losa = (acc, u0, u1, v0, v1, cu, cv, hf, colf) => {
          const nu = Math.max(1, Math.round((u1 - u0) / cu)), nv = Math.max(1, Math.round((v1 - v0) / cv)), q0 = acc.pos.length / 3;
          const hh = (u, v) => hf(u, v), d = 0.8;
          for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
            const uu = u0 + (u1 - u0) * i / nu, vv = v0 + (v1 - v0) * j / nv, h0 = hh(uu, vv), P = E(uu, vv, h0), c = colf(uu, vv, h0);
            const gu = (hh(uu + d, vv) - hh(uu - d, vv)) / (2 * d), gv = (hh(uu, vv + d) - hh(uu, vv - d)) / (2 * d);
            const wx = -(gu * ux - gv * uy), wy = -(gu * uy + gv * ux), n = Math.hypot(wx, 1, wy), l = sombra(wx / n, 1 / n, -wy / n);
            acc.pos.push(P[0], P[1], P[2]); acc.col.push(c.r * l, c.g * l, c.b * l);
          }
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = q0 + i * (nv + 1) + j, b = a + nv + 1; acc.idx.push(a, b, b + 1, a, b + 1, a + 1); }
        };
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const m = new THREE.Mesh(malla.geometria(acc), malla.material(op || {})); m.frustumCulled = false; m.renderOrder = orden || 3; scene.add(m); mats.push(m.material); return m; };
        const VENT = noche && (p.ventanas == null ? p.linternas !== false : !!p.ventanas), VS = p.ventanas_s == null ? null : +p.ventanas_s, KG = K * clamp(+p.gente_tamano || 1, 1, 2.5);
        const NC = clamp(p.casas | 0, 4, 30), NV = clamp(p.vecinos | 0, 0, 12), NA = clamp(p.arrastra_casas | 0, 0, 3), NVH = clamp(p.carros | 0, 0, 3);
        const suelo = nueva(), solido = nueva(), plantas = nueva(), pasto = nueva(), asf = nueva(), rayas = nueva(), concreto = nueva(), cerros = nueva(), focos = nueva();
        const brillos = [];

        // ================= las casas (lugares): columnas a lo largo de v, tres filas en la vega
        const casas = [];
        for (let c = 0; casas.length < NC; c++) for (let f = 0; f < 3 && casas.length < NC; f++) {
          const k = c * 3 + f, w = 6 + 2.4 * hz(k, 10), d = 5.6 + 1.4 * hz(k, 11);
          casas.push({ k, c, f, u: FILA_U[f] + (hz(k, 12) - 0.5) * 1.6, v: -26 - 15 * c + (hz(k, 13) - 0.5) * 2.4, w, d, h: 2.5 + 0.4 * hz(k, 14), frente: f === 0 ? 1 : -1 });
        }
        // las que se lleva el agua: las de la orilla más cerca de 7 m aguas arriba del centro del barrio (lo que mira
        // <id>.barrio con azimut rumbo + 300…330: quedan al centro del cuadro); el mismo cálculo que el lugar «casa» del .py
        const vObj = -26 - 15 * (Math.max(1, Math.floor((NC - 1) / 3)) / 2) - 7;
        const arr = casas.filter((q) => q.f === 0 && q.c >= 1).sort((a, b) => Math.abs(-26 - 15 * a.c - vObj) - Math.abs(-26 - 15 * b.c - vObj) || a.c - b.c).slice(0, NA);
        arr.forEach((q, j) => { q.arr = j; });
        const VMIN = Math.min(...casas.map((q) => q.v)) - 10;
        const enBarrio = (u, v) => u > W2 + SE - 2 && u < FILA_U[2] + 8 && v < -15 && v > VMIN;
        const enCarretera = (u, v) => Math.abs(v) < 8 + (u > UB && u < UR0 ? 1.6 * (hRoad(u) - hG(u, 0)) : u < -UB && u > UW0 ? 1.6 * (hRoad(u) - HB) : 0);

        // ================= el lecho, las orillas y la tierra
        losa(suelo, -W2 - SL, W2 + SE, -LV, LV, 1.6, 3.2, hG, (u, v, h) => {
          const n = ruido(u, v, 6, 3), dc = dCauce(u, v);
          if (u < -W2 || u > W2) return cTalud.clone().lerp(cGrava, 0.35 * ruido(u, v, 9, 4)).multiplyScalar(0.88 + 0.16 * n);
          return cGravaM.clone().lerp(cGrava, sm((dc - 0.3) / 1.2)).lerp(cPiedraC, 0.25 * ruido(u, v, 14, 5)).multiplyScalar(0.86 + 0.18 * n);
        });
        losa(suelo, UMIN, -W2 - SL, -LV, LV, 8, 8, () => HB, (u, v) => cSeco.clone().lerp(cSeco2, ruido(u, v, 30, 6)).multiplyScalar(0.88 + 0.14 * ruido(u, v, 7, 7)));
        losa(suelo, W2 + SE, UMAX, -LV, LV, 4, 6, hG, (u, v) => {
          const b = cSeco.clone().lerp(cSeco2, ruido(u, v, 26, 8)).multiplyScalar(0.88 + 0.14 * ruido(u, v, 7, 9));
          return enBarrio(u, v) ? b.lerp(cPatio, 0.5) : b;
        });
        // los cortes del borde de la pieza (que no se vea hueca)
        for (const v of [-LV, LV]) for (let u = UMIN; u < UMAX; u += 4) {
          const u1 = Math.min(UMAX, u + 4);
          quad(suelo, [[u, v, -0.2], [u1, v, -0.2], [u1, v, hG(u1, v)], [u, v, hG(u, v)]], cCorte, [0, v > 0 ? -1 : 1, 0]);
        }
        for (const u of [UMIN, UMAX]) quad(suelo, [[u, -LV, -0.2], [u, LV, -0.2], [u, LV, hG(u, LV)], [u, -LV, hG(u, -LV)]], cCorte, [u > 0 ? 1 : -1, 0, 0]);
        // las calles de tierra del barrio y los pasos entre casas
        const tierra = (u0, u1, v0, v1, col, k) => losa(suelo, u0, u1, v0, v1, 1.5, 3, (u, v) => hG(u, v) + 0.04, (u, v) => col.clone().multiplyScalar(0.9 + 0.12 * ruido(u, v, 3, k)));
        tierra(CALLE_U[0] - 3.2, CALLE_U[0] + 3.2, VMIN, -12, cCalle, 11);
        tierra(CALLE_U[2] - 2.6, CALLE_U[2] + 2.6, VMIN, -12, cCalle, 12);
        for (let c = 0; c <= Math.ceil(NC / 3); c++) tierra(CALLE_U[0], ESC_U + 4, -26 - 15 * c + 6, -26 - 15 * c + 9, cCalle, 13 + c);

        // ================= las piedras y bolones del lecho
        for (let i = 0; i < 700; i++) {
          const u = (hz(i, 20) - 0.5) * 2 * (W2 + 2), v = (hz(i, 21) - 0.5) * 2 * (LV - 5), h = hG(u, v);
          if (h < 0.9 && hz(i, 22) < 0.7) continue;
          const big = hz(i, 23) < 0.07, rr = big ? 0.8 + 1.0 * hz(i, 24) : 0.15 + 0.4 * hz(i, 24);
          gema(solido, E(u, v, h + rr * 0.25), rr * M, rr * 0.55 * M, rr * 0.8 * M, TAU * hz(i, 25), (hz(i, 26) < 0.5 ? cPiedra : cPiedraC).clone().multiplyScalar(0.78 + 0.3 * hz(i, 27)), big);
        }
        // palos varados en las orillas del lecho
        for (let i = 0; i < 26; i++) {
          const s = hz(i, 28) < 0.5 ? -1 : 1, u = s * (W2 - 3 * hz(i, 29)), v = (hz(i, 30) - 0.5) * 2 * 260, a = TAU * hz(i, 31), L = 3 + 4 * hz(i, 32), h = hG(u, v) + 0.15;
          twu(solido, u - Math.cos(a) * L / 2, v - Math.sin(a) * L / 2, h, u + Math.cos(a) * L / 2, v + Math.sin(a) * L / 2, h + 0.1, 0.12 + 0.08 * hz(i, 33), 8, cTronco.clone().lerp(tonos.arena, 0.35), cMadera);
        }

        // ================= el monte seco: zacate, matas, árboles ralos
        const manojo = (u, v, h0, alto, nb, k, cb, ct) => {
          for (let b = 0; b < nb; b++) {
            const a = TAU * hz(k * 13 + b, 90), dd = 0.3 * hz(k * 13 + b, 91), uu = u + dd * Math.cos(a), vv = v + dd * Math.sin(a);
            const inc = 0.35 * alto * hz(k * 13 + b, 92), ia = TAU * hz(k * 13 + b, 93), hh = alto * (0.65 + 0.4 * hz(k * 13 + b, 94)), w = 0.06;
            const tu = uu + inc * Math.cos(ia), tv = vv + inc * Math.sin(ia), c0 = cb.clone().multiplyScalar(0.8 + 0.25 * hz(k * 13 + b, 95));
            const P = [E(uu - w * Math.sin(ia), vv + w * Math.cos(ia), h0), E(uu + w * Math.sin(ia), vv - w * Math.cos(ia), h0), E(tu, tv, h0 + hh)];
            const q = pasto.pos.length / 3;
            for (let j = 0; j < 3; j++) { const c = j < 2 ? c0 : ct; pasto.pos.push(P[j][0], P[j][1], P[j][2]); pasto.col.push(c.r * 0.92, c.g * 0.92, c.b * 0.92); }
            pasto.idx.push(q, q + 1, q + 2);
          }
        };
        const mata = (u, v, h, R, k) => { const nc = 2 + Math.floor(2 * hz(k, 70));
          for (let c = 0; c < nc; c++) { const a = TAU * hz(k * 7 + c, 71), dd = R * 0.5 * hz(k * 7 + c, 72), rr = R * (0.6 + 0.4 * hz(k * 7 + c, 73));
            gema(plantas, E(u + dd * Math.cos(a), v + dd * Math.sin(a), h + rr * 0.5), rr * M, rr * 0.7 * M, rr * M, hz(k * 7 + c, 74) * TAU, (hz(k, 75) < 0.5 ? cMata : cMata2).clone().multiplyScalar(0.8 + 0.3 * hz(k * 7 + c, 76)), R > 1); } };
        const arbol = (u, v, h0, alto, k) => {
          twu(plantas, u, v, h0, u + 0.4 * (hz(k, 79) - 0.5), v, h0 + alto * 0.55, 0.05 * alto * 0.5 + 0.1, 8, cTronco, null);
          const nc = 3 + Math.floor(3 * hz(k, 80));
          for (let c = 0; c < nc; c++) { const a = TAU * hz(k * 5 + c, 81), dd = alto * 0.22 * hz(k * 5 + c, 82), rr = alto * (0.18 + 0.08 * hz(k * 5 + c, 83));
            gema(plantas, E(u + dd * Math.cos(a), v + dd * Math.sin(a), h0 + alto * (0.62 + 0.14 * hz(k * 5 + c, 84))), rr * M, rr * 0.55 * M, rr * M, hz(k * 5 + c, 85) * TAU, (hz(k, 86) < 0.5 ? cHojaSeca : cMata).clone().multiplyScalar(0.8 + 0.3 * hz(k * 5 + c, 87)), true); }
        };
        for (let i = 0; i < 1100; i++) {
          const u = UMIN + (UMAX - UMIN) * hz(i, 100), v = (hz(i, 101) - 0.5) * 2 * (LV - 4);
          if (u > -W2 - SL + 1 && u < W2 + SE + 1) continue;
          if (enCarretera(u, v) || (enBarrio(u, v) && hz(i, 102) < 0.85)) continue;
          const h = u < 0 ? HB : hG(u, v), q = hz(i, 103);
          if (q < 0.55) manojo(u, v, h, 0.5 + 0.6 * hz(i, 104), 6, i, cZac, cZacP);
          else if (q < 0.9) mata(u, v, h, 0.6 + 1.0 * hz(i, 105), i);
          else if (!enBarrio(u, v) || hz(i, 106) < 0.3) arbol(u, v, h, 5 + 5 * hz(i, 107), i);
        }
        // matas y zacate en los taludes de las orillas
        for (let i = 0; i < 260; i++) {
          const s = hz(i, 110) < 0.55 ? -1 : 1, u = s < 0 ? -W2 - SL * hz(i, 111) : W2 + SE * hz(i, 111), v = (hz(i, 112) - 0.5) * 2 * (LV - 5);
          if (Math.abs(v) < 9) continue;
          manojo(u, v, hG(u, v), 0.5 + 0.7 * hz(i, 113), 6, 5000 + i, cZac, cZacP);
        }

        // ================= los cerros secos al fondo y a los lados (genéricos)
        const cerro = (cu, cv, R, H, k) => {
          const NA = 28, NR = 7, q0 = cerros.pos.length / 3;
          const alt = (a, f) => H * Math.pow(1 - f * f, 1.25) * (0.82 + 0.3 * hash(k * 31 + Math.round(a * NA / TAU) % NA, 7 + Math.round(f * NR)));
          for (let j = 0; j <= NR; j++) for (let i = 0; i < NA; i++) {
            const f = j / NR, a = TAU * i / NA, rr = R * f * (0.85 + 0.25 * Math.sin(a * 3 + k)), h = j === NR ? -0.5 : alt(a, f);
            const P = E(cu + rr * Math.cos(a), cv + rr * Math.sin(a), h);
            const c = cCerro.clone().lerp(cCerro2, c01(0.6 * hash(k * 17 + i, j) + 0.4 * f)).multiplyScalar(0.92 + 0.1 * hash(k + i * 3, j + 9));
            const l = sombra(Math.cos(a + r) * 0.5 * f + 0.1, 0.85, -Math.sin(a + r) * 0.5 * f);
            cerros.pos.push(P[0], P[1], P[2]); cerros.col.push(c.r * l, c.g * l, c.b * l);
          }
          for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const a = q0 + j * NA + i, b = q0 + j * NA + (i + 1) % NA, c = a + NA, d = b + NA; cerros.idx.push(a, c, d, a, d, b); }
        };
        for (let i = 0; i < 9; i++) cerro(-360 + 90 * i + 30 * (hz(i, 120) - 0.5), LV + 70 + 90 * hz(i, 121), 90 + 70 * hz(i, 122), 30 + 45 * hz(i, 123), 200 + i);
        for (let i = 0; i < 4; i++) { cerro(UMIN - 70 - 40 * hz(i, 124), -200 + 140 * i, 80 + 50 * hz(i, 125), 25 + 30 * hz(i, 126), 300 + i); cerro(UMAX + 70 + 40 * hz(i, 127), -200 + 140 * i, 80 + 50 * hz(i, 128), 25 + 30 * hz(i, 129), 400 + i); }

        // ================= la carretera: terraplenes, asfalto, hombros y rayas
        const tiraU = (acc, u0, u1, v0, v1, hf, col, paso) => {
          for (let u = u0; u < u1 - 1e-6; u += paso) { const ua = u, ub = Math.min(u1, u + paso);
            quad(acc, [[ua, v0, hf(ua, v0)], [ub, v0, hf(ub, v0)], [ub, v1, hf(ub, v1)], [ua, v1, hf(ua, v1)]], col); }
        };
        // los terraplenes de acceso (taludes del borde de la losa al suelo)
        for (const [a, b] of [[UW0 - 4, -UB], [UB, UR0 + 4]]) for (const s of [-1, 1]) for (let u = a; u < b; u += 3) {
          const u1 = Math.min(b, u + 3), t0 = hRoad(u), t1 = hRoad(u1);
          const w0 = 5.6 + 1.6 * Math.max(0, t0 - hG(u, s * 6)), w1 = 5.6 + 1.6 * Math.max(0, t1 - hG(u1, s * 6));
          quad(suelo, [[u, s * 5.6, t0 - 0.02], [u1, s * 5.6, t1 - 0.02], [u1, s * w1, hG(u1, s * w1) - 0.3], [u, s * w0, hG(u, s * w0) - 0.3]], cTalud.clone().multiplyScalar(0.92 + 0.08 * hz(Math.round(u), s + 40)), [0, 0.6, s]);
        }
        const hR = (u) => hRoad(u) + (Math.abs(u) <= UB ? 0.02 : 0.05);
        const tramos = [[UMIN, -UC], [UC, UMAX]];
        for (const [a, b] of tramos) {
          tiraU(asf, a, b, -3.6, 3.6, (u) => hR(u), cAsf, 3);
          tiraU(suelo, a, b, -5.4, -3.6, (u) => hR(u) - 0.01, cHombro, 3);
          tiraU(suelo, a, b, 3.6, 5.4, (u) => hR(u) - 0.01, cHombro, 3);
          tiraU(rayas, a, b, 3.2, 3.35, (u) => hR(u) + 0.03, cRayaB, 3); tiraU(rayas, a, b, -3.35, -3.2, (u) => hR(u) + 0.03, cRayaB, 3);
          for (let u = a; u < b - 1; u += 6) tiraU(rayas, u, Math.min(b, u + 3), -0.08, 0.08, (uu) => hR(uu) + 0.03, cRayaC, 3);
        }

        // ================= el puente fijo: losa, vigas, bordillos y barandas de los tramos que quedan; pilas y estribos
        const tablero = (acc, Xf, x0, x1, cond) => {   // en ejes (x a lo largo, y relativo al tope de la losa, z = −v)
          bx(acc, Xf, x0, x1, -LOSA, 0, -BH, BH, cConc, { tope: cConc, fondo: true });
          for (const z of [-3.2, 0, 3.2]) bx(acc, Xf, x0, x1, -LOSA - VIGA, -LOSA, z - 0.32, z + 0.32, cConcO, { fondo: true });
          for (const s of [-1, 1]) {
            bx(acc, Xf, x0, x1, 0, 0.32, s > 0 ? BH - 1 : -BH, s > 0 ? BH : -BH + 1, cConc, { tope: cConc.clone().multiplyScalar(1.06) });
            bx(acc, Xf, x0, x1, 0.86, 1.04, s * (BH - 0.5) - 0.12, s * (BH - 0.5) + 0.12, cConc.clone().multiplyScalar(1.04));
            bx(acc, Xf, x0, x1, 0.55, 0.64, s * (BH - 0.5) - 0.06, s * (BH - 0.5) + 0.06, cConcO);
            for (let x = x0 + 0.6; x < x1 - 0.3; x += 2.2) bx(acc, Xf, x - 0.1, x + 0.1, 0.32, 0.88, s * (BH - 0.5) - 0.1, s * (BH - 0.5) + 0.1, cConc.clone().multiplyScalar(0.92));
            bx(acc, Xf, x0, x1, -0.5, -LOSA + 0.02, s * BH - 0.04, s * BH + 0.04, cConcO);   // la gotera del borde
          }
          if (cond) cond(acc, Xf);
        };
        const Xb = (u0) => (x, y, z) => E(u0 + x, -z, HD + y);
        tablero(concreto, Xb(0), -UB, -UC, null);
        tablero(concreto, Xb(0), UC, UB, null);
        // las varillas que asoman en los bordes del hueco (dentro del tramo central mientras está en su sitio)
        for (const s of [-1, 1]) for (let i = 0; i < 12; i++) {
          const z = -BH + 0.6 + (2 * BH - 1.2) * i / 11, L = 0.7 + 1.0 * hz(i + s * 50, 140), y = -0.1 - 0.14 * (i % 2);
          tubo(solido, Xb(0)(s * UC, y, z), Xb(0)(s * (UC - L), y - 0.5 - 0.5 * hz(i, 141), z + 0.3 * (hz(i, 142) - 0.5)), 0.06 * M, 6, cVarilla, null);
        }
        // las pilas: dos columnas con su cabezal, del lecho a las vigas
        for (const up of PIL) {
          const yC = HD - LOSA - VIGA;
          for (const v of [-2.8, 2.8]) twu(concreto, up, v, hG(up, v) - 0.6, up, v, yC - 0.9, 0.7, 16, cConc.clone().multiplyScalar(0.86), null);
          cw(concreto, up - 0.9, up + 0.9, -4.6, 4.6, yC - 0.9, yC, cConc.clone().multiplyScalar(0.8), { fondo: true });
          cw(concreto, up - 1.3, up + 1.3, -3.6, 3.6, hG(up, 0) - 0.6, hG(up, 0) + 0.25, cConcO);   // la zapata que asoma
        }
        // los estribos y sus aleros
        for (const s of [-1, 1]) {
          const u = s * UB, hb = (s < 0 ? HB : hG(u, 0)) - 1.2;
          cw(concreto, s < 0 ? u - 1.2 : u, s < 0 ? u : u + 1.2, -5.8, 5.8, hb, HD - LOSA, cConcO, { tope: cConc });
          for (const v of [-5.8, 5.8]) twu(concreto, u, v, hb, u + s * 5, v + Math.sign(v) * 2.2, hb, 0.25, 4, cConcO, null);
        }

        // ================= las casas (las que se quedan van fijas; las que el agua se lleva son mallas propias)
        const casaGeo = (q, acc, foc) => {
          const { w, d, h, frente: fs, k } = q, hd = d / 2, hw2 = w / 2, cm = cMuros[Math.floor(hz(k, 40) * cMuros.length)].clone().multiplyScalar(0.92 + 0.12 * hz(k, 41));
          const cz = cm.clone().multiplyScalar(0.72), oxid = hz(k, 42) < 0.35, ct = q.arr !== undefined ? cTecho.clone().lerp(cAcento, 0.7) : (oxid ? cTechoO : cTecho).clone().multiplyScalar(0.9 + 0.15 * hz(k, 43));
          bx(acc, XL, -hd - 0.2, hd + 0.2, -0.4, 0.15, -hw2 - 0.2, hw2 + 0.2, cConc.clone().multiplyScalar(0.9));          // el piso
          bx(acc, XL, -hd, hd, 0.15, 0.6, -hw2, hw2, cz, { sinTope: true });                                                 // el zócalo
          bx(acc, XL, -hd + 0.02, hd - 0.02, 0.6, h - 0.2, -hw2 + 0.02, hw2 - 0.02, cm, { sinTope: true });                 // las paredes
          bx(acc, XL, -hd, hd, h - 0.2, h, -hw2, hw2, cm.clone().multiplyScalar(0.84));                                      // la solera
          for (const x of [-hd, hd]) for (const z of [-hw2, hw2]) bx(acc, XL, x - 0.12, x + 0.12, 0.15, h, z - 0.12, z + 0.12, cm.clone().multiplyScalar(0.9));   // las columnas de esquina
          // el techo de una caída: alto al frente, bajo atrás; con aleros y canales
          const yF = h + 0.75, yA = h + 0.15, xF = fs * (hd + 0.55), xA = -fs * (hd + 0.45), zz = hw2 + 0.35;
          const yAt = (x) => yA + (yF - yA) * (x - xA) / (xF - xA);
          cara(acc, [[xA, yA, -zz], [xF, yF, -zz], [xF, yF, zz], [xA, yA, zz]], ct, [0, 1, 0]);
          cara(acc, [[xA, yA - 0.06, -zz], [xF, yF - 0.06, -zz], [xF, yF - 0.06, zz], [xA, yA - 0.06, zz]], ct.clone().multiplyScalar(0.55), [0, -1, 0]);
          for (let z = -zz + 0.3; z < zz - 0.1; z += 0.6) cara(acc, [[xA, yA + 0.03, z - 0.05], [xF, yF + 0.03, z - 0.05], [xF, yF + 0.03, z + 0.05], [xA, yA + 0.03, z + 0.05]], ct.clone().multiplyScalar(1.1), [0, 1, 0]);
          for (const z of [-zz, zz]) cara(acc, [[xA, yA - 0.06, z], [xF, yF - 0.06, z], [xF, yF, z], [xA, yA, z]], ct.clone().multiplyScalar(0.7), [0, 0, Math.sign(z)]);
          // el hastial (lo que sube de la pared al techo a cada lado)
          for (const z of [-hw2, hw2]) cara(acc, [[-hd, h, z], [hd, h, z], [hd, yAt(hd), z], [-hd, yAt(-hd), z]], cm.clone().multiplyScalar(0.95), [0, 0, Math.sign(z)]);
          cara(acc, [[fs * hd, h, -hw2], [fs * hd, h, hw2], [fs * hd, yAt(fs * hd), hw2], [fs * hd, yAt(fs * hd), -hw2]], cm, [fs, 0, 0]);
          cara(acc, [[-fs * hd, h, -hw2], [-fs * hd, h, hw2], [-fs * hd, yAt(-fs * hd), hw2], [-fs * hd, yAt(-fs * hd), -hw2]], cm, [-fs, 0, 0]);
          // la puerta y las ventanas del frente; una ventana de lado
          const xf = fs * (hd + 0.02), zp = (hz(k, 44) - 0.5) * (w - 2.4);
          bx(acc, XL, xf - 0.05, xf + 0.05, 0.15, 2.2, zp - 0.5, zp + 0.5, cPuerta, { lados: cPuerta });
          bx(acc, XL, xf - 0.07, xf + 0.07, 2.2, 2.32, zp - 0.6, zp + 0.6, cm.clone().multiplyScalar(0.75));
          const ventana = (x, z, nx, nz, on) => {
            const P = (dz, y) => [x + nx * 0.035 + (nx ? 0 : dz), y, z + nz * 0.035 + (nz ? 0 : dz)];
            const cv = on ? cLuz : cVidrio, A = on ? foc : acc;
            // con `ventanas_s` la ventana encendida va sobre su vidrio oscuro: antes de encenderse se ve el vidrio
            if (on && VS != null) cara(acc, [P(-0.6, 1.0), P(0.6, 1.0), P(0.6, 2.0), P(-0.6, 2.0)], cVidrio, [nx, 0, nz]);
            const Q = on && VS != null ? (dz, y) => { const v = P(dz, y); return [v[0] + nx * 0.012, v[1], v[2] + nz * 0.012]; } : P;
            cara(A, [Q(-0.6, 1.0), Q(0.6, 1.0), Q(0.6, 2.0), Q(-0.6, 2.0)], cv, [nx, 0, nz]);
            const fx = x + nx * 0.06;
            if (nx) { bx(acc, XL, fx - 0.06, fx + 0.06, 0.92, 1.0, z - 0.7, z + 0.7, cm.clone().multiplyScalar(0.7)); bx(acc, XL, fx - 0.04, fx + 0.04, 1.0, 2.0, z - 0.03, z + 0.03, cHueco); bx(acc, XL, fx - 0.04, fx + 0.04, 1.48, 1.52, z - 0.6, z + 0.6, cHueco); }
            else { bx(acc, XL, x - 0.7, x + 0.7, 0.92, 1.0, z + nz * 0.06 - 0.06, z + nz * 0.06 + 0.06, cm.clone().multiplyScalar(0.7)); bx(acc, XL, x - 0.03, x + 0.03, 1.0, 2.0, z + nz * 0.06 - 0.04, z + nz * 0.06 + 0.04, cHueco); }
            if (on) brillos.push([q, x + nx * 0.5, 1.5, z + nz * 0.5]);
          };
          const zv = zp > 0 ? zp - 2.0 : zp + 2.0;
          ventana(fs * hd, Math.max(-hw2 + 0.8, Math.min(hw2 - 0.8, zv)), fs, 0, VENT && hz(k, 45) < 0.7);
          ventana(0, hw2, 0, 1, VENT && hz(k, 46) < 0.4);
          // el corredor del frente (techito sobre dos postes) en algunas
          if (hz(k, 47) < 0.45) {
            const x0 = fs * hd, x1 = fs * (hd + 1.8), y0 = h + 0.05, y1 = h - 0.25;
            cara(acc, [[x0, y0, zp - 1.6], [x1, y1, zp - 1.6], [x1, y1, zp + 1.6], [x0, y0, zp + 1.6]], ct, [0, 1, 0]);
            cara(acc, [[x0, y0 - 0.05, zp - 1.6], [x1, y1 - 0.05, zp - 1.6], [x1, y1 - 0.05, zp + 1.6], [x0, y0 - 0.05, zp + 1.6]], ct.clone().multiplyScalar(0.5), [0, -1, 0]);
            for (const z of [zp - 1.45, zp + 1.45]) bx(acc, XL, x1 - fs * 0.15 - 0.06, x1 - fs * 0.15 + 0.06, 0.15, y1, z - 0.06, z + 0.06, cMadera);
          }
          // el tonel del agua junto a la casa
          if (hz(k, 48) < 0.6) { const tz = -Math.sign(zp || 1) * (hw2 - 0.5), tx = fs * (hd + 0.5); tubo(acc, [tx, 0.15, tz], [tx, 1.05, tz], 0.3, 12, cTonel, cTonel.clone().multiplyScalar(0.8)); }
          // el muro bajo del patio de atrás
          if (hz(k, 49) < 0.5) { const xb = -fs * (hd + 3.5); bx(acc, XL, Math.min(xb, -fs * hd) - 0.0, Math.max(xb, -fs * hd), 0, 1.2, hw2 - 0.1, hw2 + 0.1, cz); bx(acc, XL, xb - 0.1, xb + 0.1, 0, 1.2, -hw2, hw2, cz); }
          // el tendedero con ropa
          if (hz(k, 50) < 0.45) {
            const xt = -fs * (hd + 2.0), z0 = -hw2 + 0.6, z1 = hw2 - 0.6;
            for (const z of [z0, z1]) tubo(acc, [xt, 0, z], [xt, 1.9, z], 0.04, 6, cMadera, null);
            tubo(acc, [xt, 1.85, z0], [xt, 1.85, z1], 0.012, 4, cHueco, null);
            for (let i = 0; i < 4; i++) { const z = z0 + 0.5 + (z1 - z0 - 1) * i / 3, cr = cRopa[(i + k) % 4];
              cara(acc, [[xt, 1.85, z - 0.25], [xt, 1.85, z + 0.25], [xt, 1.25 + 0.2 * hz(k * 4 + i, 51), z + 0.25], [xt, 1.25 + 0.2 * hz(k * 4 + i, 51), z - 0.25]], cr, [1, 0, 0]);
              cara(acc, [[xt - 0.01, 1.85, z - 0.25], [xt - 0.01, 1.85, z + 0.25], [xt - 0.01, 1.25 + 0.2 * hz(k * 4 + i, 51), z + 0.25], [xt - 0.01, 1.25 + 0.2 * hz(k * 4 + i, 51), z - 0.25]], cr, [-1, 0, 0]); }
          }
        };
        const matCasa = malla.material({ desfase: 1 }); mats.push(matCasa);
        const matFoc = malla.material({ desfase: 1 }); matFoc.uniforms.uBrillo.value = VENT ? 1.7 : 1;
        for (const q of casas) {
          const a = nueva(), fo = nueva(), nb0 = brillos.length;
          casaGeo(q, a, fo);
          q.h0 = hG(q.u, q.v);
          const mk = (acc, mat) => { if (!acc.idx.length) return null; const m = new THREE.Mesh(malla.geometria(acc), mat); m.frustumCulled = false; m.renderOrder = 3; m.scale.setScalar(M);
            const P0 = E(q.u, q.v, q.h0); m.position.set(P0[0], P0[1], P0[2]); m.rotation.set(0, r, 0, "YXZ"); scene.add(m); return m; };
          q.m = mk(a, matCasa); q.mf = mk(fo, matFoc);
          q.brillos = brillos.slice(nb0).map((b, i) => nb0 + i);
          q.tOn = VS == null ? -1e9 : VS + 1.0 * hz(q.k, 57);   // se enciende al azar dentro de ≈ 1 s desde `ventanas_s`
          // lo que queda donde estuvo la que se lleva el agua: el piso roto y escombro
          if (q.arr !== undefined) {
            cw(solido, q.u - q.d / 2 - 0.2, q.u + q.d / 2 + 0.2, q.v - q.w / 2 - 0.2, q.v + q.w / 2 + 0.2, q.h0 - 0.45, q.h0 + 0.08, cConc.clone().multiplyScalar(0.75));
            for (let i = 0; i < 10; i++) gema(solido, E(q.u + (hz(i + q.k * 10, 52) - 0.5) * q.d, q.v + (hz(i + q.k * 10, 53) - 0.5) * q.w, q.h0 + 0.15), (0.2 + 0.3 * hz(i, 54)) * M, 0.15 * M, (0.2 + 0.3 * hz(i, 55)) * M, i, cConc.clone().multiplyScalar(0.7 + 0.2 * hz(i, 56)));
          }
        }

        // ================= las mallas fijas
        poner(suelo, { desfase: 2 }, 2);
        poner(cerros, { desfase: 2 }, 1);
        poner(asf, { desfase: 1 }, 2);
        poner(rayas, {}, 3);
        poner(concreto, {}, 3);
        poner(solido, { desfase: 1 }, 3);
        poner(plantas, {}, 3);
        poner(pasto, {}, 3);

        // ================= el tramo central del puente (cae): ejes locales en metros, origen en su extremo oeste, tope de la losa
        const tc = nueva();
        tablero(tc, XL, 0, 2 * UC, null);
        bx(tc, XL, 0.05, 2 * UC - 0.05, 0.005, 0.03, -3.6, 3.6, cAsf, { tope: cAsf });
        for (let x = 1.5; x < 2 * UC - 2; x += 6) bx(tc, XL, x, x + 3, 0.03, 0.045, -0.08, 0.08, cRayaC, { tope: cRayaC });
        for (const z of [-3.3, 3.2]) bx(tc, XL, 0.05, 2 * UC - 0.05, 0.03, 0.045, z, z + 0.15, cRayaB, { tope: cRayaB });
        const mTC = new THREE.Mesh(malla.geometria(tc), malla.material({})); mTC.frustumCulled = false; mTC.renderOrder = 3; mTC.scale.setScalar(M); scene.add(mTC); mats.push(mTC.material);

        // ================= el agua: una lámina turbia que sube (se mueve en y); manchas que siguen la corriente
        const ag = nueva(), aUV = [];
        { const u0 = -W2 - SL, u1 = UMAX, v0 = -LV, v1 = LV, nu = Math.round((u1 - u0) / 4), nv = Math.round((v1 - v0) / 8), q0 = ag.pos.length / 3, l = sombra(0, 1, 0);
          for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
            const u = u0 + (u1 - u0) * i / nu, v = v0 + (v1 - v0) * j / nv, P = E(u, v, 0), um = u + 6 * Math.sin(v / 37 + 1.3);
            const f = c01(1 - Math.abs(u) / W2), c = cRioL.clone().lerp(cRio, c01(f * 3)).lerp(cRioH, c01(f - 0.4) * 1.1).multiplyScalar(0.95 + 0.06 * ruido(um, v * 0.4, 9, 61));
            ag.pos.push(P[0], P[1] - base0, P[2]); ag.col.push(c.r * l, c.g * l, c.b * l); aUV.push(u, v);
          }
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = q0 + i * (nv + 1) + j, b = a + nv + 1; ag.idx.push(a, b, b + 1, a, b + 1, a + 1); }
          // el canto del agua en los bordes de la pieza
          for (const v of [-LV, LV]) { const q = ag.pos.length / 3, A = E(u0, v, 0), B = E(u1, v, 0), A2 = E(u0, v, -7), B2 = E(u1, v, -7), c = cRioH.clone().multiplyScalar(0.7);
            for (const P of [A, B, B2, A2]) { ag.pos.push(P[0], P[1] - base0, P[2]); ag.col.push(c.r, c.g, c.b); } aUV.push(u0, v, u1, v, u1, v, u0, v); ag.idx.push(q, q + 1, q + 2, q, q + 2, q + 3); }
        }
        // el agua se mueve en el shader: vetas largas de limo, borbollones y espuma que bajan con la corriente (uFase = lo
        // que ha corrido el agua hasta t, pura de t) y la estela de espuma aguas abajo de cada pila. De noche el agua turbia
        // guarda algo de luz (uAuto): se lee café y más clara que el suelo, nunca gris como la grava.
        const gAg = malla.geometria(ag); gAg.setAttribute("aUV", new THREE.BufferAttribute(new Float32Array(aUV), 2));
        const matAg = new THREE.ShaderMaterial({ uniforms: { ...ctx.uComun(), uFase: { value: 0 }, uB: { value: noche ? 1.0 : 1.05 }, uB0: { value: noche ? 1.0 : 1.05 },
            uAuto: { value: noche ? 0.4 : (oscuro ? 0.2 : 0) }, uEsp: { value: 0.5 }, cEsp: { value: cEspuma.clone() }, uPil: { value: PIL.slice() } },
          side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
          vertexShader: "attribute vec3 color; attribute vec2 aUV; varying vec3 vCol, vPos; varying vec2 vUV; void main(){ vCol = color; vUV = aUV;" +
            " vPos = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader: ctx.GLSL_COMUN + "uniform float uFase, uB, uAuto, uEsp; uniform vec3 cEsp; uniform float uPil[4]; varying vec3 vCol, vPos; varying vec2 vUV;" +
            " void main(){ float u = vUV.x, y = vUV.y;" +
            " float a = ruido2(vec2(u * 0.10, (y - uFase * 0.9) * 0.03)), b = ruido2(vec2(u * 0.7 + 11.0, (y - uFase * 1.15) * 0.06));" +
            " float d = ruido2(vec2(u * 1.25 + 5.0, (y - uFase * 1.35) * 0.45)), e = ruido2(vec2(u * 0.22 + 3.0, (y - uFase) * 0.07 + 9.0));" +
            " vec3 c = vCol * (0.8 + 0.32 * a + 0.14 * (d - 0.5)) * (1.0 - 0.12 * smoothstep(0.55, 0.8, e));" +
            " float esp = smoothstep(0.72, 0.92, b) * (0.35 + 0.65 * d);" +
            " float st = 0.0; for (int i = 0; i < 4; i++) { float du = abs(u - uPil[i]), dv = y - 3.0;" +
            "   st = max(st, step(0.0, dv) * exp(-du * du / (1.2 + 0.09 * dv)) * exp(-dv / 26.0) * (0.55 + 0.45 * ruido2(vec2(du * 1.6, (y - uFase * 1.5) * 0.5)))); }" +
            " c = mix(c, cEsp, clamp((esp * 0.38 + st * 0.7) * uEsp, 0.0, 0.6));" +
            " c *= uB; c *= mix(vec3(1.0), vec3(1.0) / max(uHora, vec3(0.05)), uAuto);" +
            " gl_FragColor = vec4(salida(niebla(c, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }" });
        const mAg = new THREE.Mesh(gAg, matAg); mAg.frustumCulled = false; mAg.renderOrder = 2; scene.add(mAg);
        // las vetas de limo y espuma que bajan (cintas cortas y curvas)
        const ND = 190, NSV = 8, NVV = (NSV + 1) * 2, gD = new THREE.BufferGeometry(), posD = new Float32Array(ND * NVV * 3), colD = new Float32Array(ND * NVV * 3), idxD = [];
        const VET = [];
        for (let i = 0; i < ND; i++) {
          VET.push([i % 3, (hz(i, 160) - 0.5) * 1.6, hz(i, 161) * 2 * LV, 3 + 5 * hz(i, 162), 0.7 + 0.6 * hz(i, 163), 0.12 + 0.14 * hz(i, 164), (hz(i, 165) - 0.5) * 2.4, TAU * hz(i, 166), (hz(i, 167) - 0.5) * 2 * (W2 - 2)]);
          for (let k = 0; k < NSV; k++) { const a = i * NVV + k * 2; idxD.push(a, a + 2, a + 3, a, a + 3, a + 1); }
        }
        gD.setAttribute("position", new THREE.BufferAttribute(posD, 3)); gD.setAttribute("color", new THREE.BufferAttribute(colD, 3)); gD.setIndex(idxD);
        const mD = new THREE.Mesh(gD, malla.material({ aditivo: true, desfase: 3 })); mD.frustumCulled = false; mD.renderOrder = 5; scene.add(mD);

        // ================= la salpicadura cuando el tramo cae al agua
        const NSP = 120, gS = new THREE.BufferGeometry(), posS = new Float32Array(NSP * 3), aS = new Float32Array(NSP * 2), SPL = [];
        for (let i = 0; i < NSP; i++) SPL.push([2 * UC * (0.35 + 0.65 * hz(i, 170)), (hz(i, 171) - 0.5) * 9, 4 + 9 * hz(i, 172), (hz(i, 173) - 0.5) * 7, (hz(i, 174) - 0.5) * 7, 0.6 + 0.9 * hz(i, 175)]);
        gS.setAttribute("position", new THREE.BufferAttribute(posS, 3)); gS.setAttribute("aK", new THREE.BufferAttribute(aS, 2));
        const matS = shPuntos(cEspuma, true); matS.uniforms.uTam.value = M;
        const mS = new THREE.Points(gS, matS); mS.frustumCulled = false; mS.renderOrder = 8; scene.add(mS);
        // la espuma que rodea a la casa que el agua se lleva (puntos en su contorno, al nivel del agua)
        const NEP = 44, NEQ = Math.max(1, arr.length) * NEP, gE = new THREE.BufferGeometry(), posE = new Float32Array(NEQ * 3), aE = new Float32Array(NEQ * 2);
        gE.setAttribute("position", new THREE.BufferAttribute(posE, 3)); gE.setAttribute("aK", new THREE.BufferAttribute(aE, 2));
        const matE = shPuntos(cEspuma, true); matE.uniforms.uTam.value = M;
        const mE = new THREE.Points(gE, matE); mE.frustumCulled = false; mE.renderOrder = 8; scene.add(mE);

        // ================= los vehículos
        const VEH = ["carro", "camion", "carro"], DIRV = [1, -1, 1], STOP = [-UC - 7, UC + 9, -UC - 14.5], VELV = [12, 10, 12], RET = [1.1, 1.7, 2.1];
        const veh = [];
        for (let i = 0; i < NVH; i++) veh.push({ i, fl: ctx.flota(VEH[i], 1, { tamano: K, orden: 5, luces: true, semilla: (p.semilla + i * 7) % 991, pieza: p.id, color: (j, vs) => vs[(i * 3 + p.semilla) % vs.length] }) });

        // ================= los vecinos: salen por su puerta y se alejan del río hacia lo alto
        const quedan = casas.filter((q) => q.arr === undefined);
        const VEC = [];
        for (let i = 0; i < NV && quedan.length; i++) {
          const q = quedan[(i * 2 + (i >= quedan.length / 2 ? 1 : 0)) % quedan.length], lado = (i % 2 ? 1 : -1) * 0.5;
          const ud = q.u + q.frente * (q.d / 2 + 0.7), vd = q.v + (hz(q.k, 44) - 0.5) * (q.w - 2.4) + lado, cu = CALLE_U[q.f];
          const vg = -26 - 15 * q.c + 7.5 + (hz(i, 180) - 0.5) * 1.2, ue = ESC_U + 6 * (hz(i, 181) - 0.3), ve = vg - 4 + 9 * (hz(i, 182) - 0.5);
          VEC.push({ i, q, R: linea([[ud, vd], [cu + (hz(i, 183) - 0.5), vd], [cu + (hz(i, 184) - 0.5), vg], [ue, vg + 0.6 * (hz(i, 185) - 0.5)], [ue + 2, ve]]),
            t0: 0.4 * i + 0.3 * hz(i, 186), vel: 2.0 + 0.6 * hz(i, 187), pd: [ud + q.frente * 0.6, vd + lado * 1.2] });
        }
        // camisas claras: sin linternas ni ventanas, los vecinos se leen de noche por el contraste con el suelo oscuro
        const camisas = [tonos.secundario.clone(), lin(COL.costa), tonos.medio.clone().lerp(tonos.secundario, 0.35), tonos.muro.clone().lerp(tonos.secundario, 0.5),
          tonos.mal.clone().lerp(tonos.secundario, 0.3), cTA.clone().lerp(tonos.secundario, 0.4)];
        const LINT = noche && p.linternas !== false;
        const adj = LINT ? [{ geo: new THREE.BoxGeometry(0.2, 0.07, 0.07).translate(0.1, 0.82, 0.255), color: cLuz, grupo: "antebrazo_d", luz: 1 }] : [];
        const flV = VEC.length ? ctx.flota("persona", VEC.length, { tamano: KG, lev: 0, orden: 6, semilla: (p.semilla + 21) % 991, pieza: p.id, color: (i) => camisas[(i + p.semilla) % camisas.length], adjuntos: adj }) : null;

        // ================= las luces de noche: ventanas (fijas) y linternas (se mueven)
        const NB = brillos.length + (LINT ? VEC.length : 0), gP = new THREE.BufferGeometry(), posP = new Float32Array(Math.max(1, NB) * 3), aP = new Float32Array(Math.max(1, NB) * 2);
        gP.setAttribute("position", new THREE.BufferAttribute(posP, 3)); gP.setAttribute("aK", new THREE.BufferAttribute(aP, 2));
        const matP = shPuntos(cLuz, true); matP.uniforms.uTam.value = M;
        const mP = new THREE.Points(gP, matP); mP.frustumCulled = false; mP.renderOrder = 9; scene.add(mP);

        return { id: p.id, p, M, r, ux, uy, W, E, base0, casas, arr, mTC, mAg, matAg, NEP, posE, aE, gE, matE, VET, ND, NSV, NVV, posD, colD, gD, cVeta, SPL, NSP, posS, aS, gS, matS,
          veh, DIRV, STOP, VELV, RET, VEC, flV, LINT, brillos, NB, posP, aP, gP, matP, mats, noche, hz,
          KG, VMIN: p.vecinos_min == null ? 0.05 : clamp(+p.vecinos_min, 0, 0.15) };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = (m.userData.b0 || 1) * (1 + 0.35 * kb);
        const { p, E, W, M, r, ux, uy, base0 } = s;
        const dirW = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const zDe = (h) => base0 + h * M;
        const uPx = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        // ---- el nivel del agua
        const n = nivelEn(p, t);
        let H = hw(n);
        // cuando se lleva la casa, el agua ya llegó a su patio (la crecida alcanza la vega 1.2 s antes de `arrastra_s`)
        const ARR = p.arrastra_s == null ? null : +p.arrastra_s;
        if (ARR != null && s.arr.length) H = Math.max(H, (s.arr[0].h0 + 0.55) * sm((t - ARR + 1.2) / 1.0));
        s.mAg.position.set(0, base0 + H * M, 0);
        const fase = faseEn(p, t);
        s.matAg.uniforms.uFase.value = fase; s.matAg.uniforms.uEsp.value = 0.35 + 0.65 * sm((H - 1.8) / 2.5);
        s.matAg.uniforms.uB.value = s.matAg.uniforms.uB0.value * (1 + 0.35 * kb);
        // ---- las vetas: en los cauces cuando el río va bajo, por todo el ancho cuando crece; más rápidas cuanto más crece
        const kf = sm((H - 2.0) / 1.8);
        for (let i = 0; i < s.ND; i++) {
          const [ch, of, v0, L, vf, w, cv, fv, uL] = s.VET[i];
          const ff = fr((v0 + vf * fase) / (2 * LV)), v = -LV + 2 * LV * ff;
          const uc = cCh(ch, v) + of * CH[ch][1] * 0.6, u0 = uc + (uL - uc) * kf, ul = u0 + 0.8 * Math.sin(v / 23 + fv);
          const seco = hBed(ul, v) > H - 0.05 ? 0 : 1;
          const a = seco * Math.min(1, ff * 20, (1 - ff) * 20) * (s.noche ? 0.2 + 0.1 * n : 0.14 + 0.1 * n) * (0.6 + 0.4 * Math.sin(i * 1.7 + t * 0.6));
          for (let k = 0; k <= s.NSV; k++) {
            const q = k / s.NSV, bb = Math.sin(Math.PI * q), vv = v + (q - 0.5) * L, uu = ul + cv * (bb - 0.5) + 0.25 * cv * Math.sin(TAU * q + fv);
            const du = cv * Math.PI * Math.cos(Math.PI * q) / L, nn = Math.hypot(1, du) || 1, ww = w * (0.25 + 0.75 * bb);
            const o = (s.NVV * i + k * 2) * 3, P0 = E(uu - ww / nn, vv + ww * du / nn, H + 0.03), P1 = E(uu + ww / nn, vv - ww * du / nn, H + 0.03), ak = a * bb, c = s.cVeta;
            s.posD.set(P0, o); s.posD.set(P1, o + 3);
            s.colD.set([c.r * ak, c.g * ak, c.b * ak, c.r * ak, c.g * ak, c.b * ak], o);
          }
        }
        s.gD.attributes.position.needsUpdate = true; s.gD.attributes.color.needsUpdate = true;
        // ---- el tramo central: se hunde, un extremo cae primero, luego el otro; salpica al tocar el agua
        const CAE = p.cae_puente_s == null ? null : +p.cae_puente_s;
        { const tau = CAE == null ? -1 : t - CAE, L = 2 * UC;
          const sag = sm(tau / 0.25), fe = Math.pow(c01((tau - 0.25) / 0.75), 2), fw = Math.pow(c01((tau - 0.45) / 0.75), 2);
          // el extremo oeste resbala del cabezal y queda en alto; el este se va al agua: la losa queda inclinada, asomando
          // con su baranda, y arriba el hueco entre los dos tramos que quedan (se ve desde aguas arriba)
          const hW = HD - 0.3 * sag - 1.7 * fw, hEe = HD - 0.3 * sag - (HD - 1.1) * fe;
          const th = -Math.asin(clamp((hW - hEe) / L, -0.99, 0.99)), uW = -UC + 1.7 * fw;
          const P0 = E(uW, 0, hW); s.mTC.position.set(P0[0], P0[1], P0[2]); s.mTC.rotation.set(0.07 * fe, r, th, "YXZ");
          // la salpicadura
          const ts = tau - 1.0;
          for (let i = 0; i < s.NSP; i++) {
            const [x, z, vy, vx, vz, sz] = s.SPL[i], tt = ts + 0.15 * (x / L - 0.5);
            if (CAE == null || tt < 0 || tt > 1.6) { s.aS[i * 2] = 0; continue; }
            const uu = -UC + x * Math.cos(th) + vx * tt, vv = -z + vz * tt, hh = H + 0.2 + vy * tt - 4.9 * tt * tt;
            if (hh < H) { s.aS[i * 2] = 0; continue; }
            s.posS.set(E(uu, vv, hh), i * 3); s.aS[i * 2] = (s.noche ? 0.32 : 0.6) * (1 - tt / 1.6); s.aS[i * 2 + 1] = sz;
          }
          s.gS.attributes.position.needsUpdate = true; s.gS.attributes.aK.needsUpdate = true; s.matS.uniforms.uPx.value = uPx;
        }
        // ---- las casas que el agua se lleva: se inclinan hacia el río, flotan aguas abajo, giran y se hunden
        for (const q of s.arr) {
          if (!q.m) continue;
          const a = ARR == null ? -1 : t - ARR - 1.6 * q.arr + 0.8;
          let u = q.u, v = q.v, h = q.h0, rz = 0, rx = 0, yaw = 0, vis = true, ke = 0;
          if (a > 0) {
            const f1 = sm(a / 1.0), f2 = c01((a - 0.6) / 5.8), g2 = sm(f2);
            rz = 0.3 * f1 * (1 - 0.55 * g2) + 0.07 * Math.sin(a * 1.4) * g2; rx = 0.09 * Math.sin(a * 1.1 + q.k) * f1;
            u = q.u - 2.4 * f1 - (q.u - (W2 - 10 - 6 * q.arr)) * g2; v = q.v + (Math.max(-15, q.v + 26) - q.v) * g2;
            yaw = 1.0 * g2 * (q.arr % 2 ? -1 : 1);
            const hf = Math.max(q.h0 - 0.5, H - 1.0);   // a flote: el agua le llega a medio zócalo
            h = q.h0 + (hf - q.h0) * f1 - 4.2 * Math.pow(f2, 1.8);
            vis = f2 < 1; ke = f1 * (1 - sm((f2 - 0.75) / 0.25));
          }
          for (const m of [q.m, q.mf]) {
            if (!m) continue;
            const P0 = E(u, v, h); m.position.set(P0[0], P0[1], P0[2]); m.rotation.set(rx, r + yaw, rz * q.frente, "YXZ"); m.visible = vis;
          }
          // la espuma en su contorno, al nivel del agua (cuando el agua la rodea)
          const cy = Math.cos(yaw), sy = Math.sin(yaw);
          for (let j = 0; j < s.NEP; j++) {
            const o = q.arr * s.NEP + j, ang = TAU * j / s.NEP + 0.35 * Math.sin(t * 1.7 + j), rr = 1.0 + 0.25 * s.hz(j + q.k * 50, 190);
            const du = Math.cos(ang) * (q.d / 2 + 0.6) * rr, dv = Math.sin(ang) * (q.w / 2 + 0.6) * rr;
            s.posE.set(E(u + du * cy - dv * sy, v + du * sy + dv * cy + 0.8 * Math.sin(t * 2.3 + j * 1.9), H + 0.15), o * 3);
            s.aE[o * 2] = ke * (s.noche ? 0.4 : 0.6) * (0.6 + 0.4 * Math.sin(t * 3.1 + j * 2.7)); s.aE[o * 2 + 1] = 1.1 + 0.9 * s.hz(j + q.k * 50, 191);
          }
        }
        s.gE.attributes.position.needsUpdate = true; s.gE.attributes.aK.needsUpdate = true; s.matE.uniforms.uPx.value = uPx;
        // ---- los vehículos: llegan y frenan antes del hueco; sin caída, cruzan el puente de ida y vuelta
        for (const c of s.veh) {
          const i = c.i, d = s.DIRV[i], v0 = s.VELV[i], lv = -1.8 * d;
          let u, vel, fren = 0;
          if (CAE == null) {
            const Lr = UMAX - UMIN + 60, q = ((((0.31 * i + 0.17) * Lr + v0 * t) % Lr) + Lr) % Lr;
            u = d > 0 ? UMIN - 30 + q : UMAX + 30 - q; vel = v0;
          } else {
            const T = CAE + s.RET[i], tb = 2 * 15 / v0, a = v0 / tb, tau = T - t;
            if (tau <= 0) { u = s.STOP[i]; vel = 0; fren = 1; }
            else if (tau < tb) { u = s.STOP[i] - d * 0.5 * a * tau * tau; vel = a * tau; fren = 1; }
            else { u = s.STOP[i] - d * (15 + v0 * (tau - tb)); vel = v0; }
          }
          const k = c01(Math.min(u - UMIN, UMAX - u) / 8);
          const [x, y] = W(u, lv), [dx, dy] = dirW(d, 0);
          c.fl.poner(0, x, y, dx, dy, Math.max(k, 0), fren, vel * M / ctx.metros(1), { z: zDe(hRoad(u) + (Math.abs(u) <= UB ? 0.02 : 0.05)) });
          c.fl.listo();
        }
        // ---- los vecinos: salen por su puerta y se alejan hacia lo alto; allí se quedan de pie mirando al río
        const SAL = p.salen_s == null ? null : +p.salen_s;
        let nl = s.brillos.length;
        if (s.flV) {
          s.VEC.forEach((g, i) => {
            let pt, vel = 0, k = 1;
            if (SAL == null) { pt = [g.pd[0], g.pd[1], g.q.frente, 0]; }
            else {
              const tl = t - SAL - g.t0;
              if (tl < 0) { pt = [g.R.pts[0][0], g.R.pts[0][1], g.q.frente, 0]; k = 0; }
              else { const ss = g.vel * tl; pt = g.R.en(ss); vel = ss < g.R.largo ? g.vel : 0; k = c01(tl / 0.4); if (vel === 0) { pt[2] = -1; pt[3] = 0.15 * ((i % 3) - 1); } }
            }
            const h = hG(pt[0], pt[1]);
            const [x, y] = W(pt[0], pt[1]), [dx, dy] = dirW(pt[2], pt[3]);
            // m545: un vecino nunca mide en pantalla menos que `vecinos_min` del ALTO del cuadro (se perdían a tamaño de
            // teléfono): crece lo justo según a qué distancia lo ve la cámara de este cuadro (hasta 1.6 veces), sin moverse
            if (s.VMIN > 0) {
              const cp = ctx.camera.position, dC = Math.max(1e-6, Math.hypot(x - cp.x, ctx.suelo(x, y) - cp.y, -y - cp.z));
              const px = 1.75 * s.KG * ctx.metros(1) * (ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360))) / dC;
              k *= Math.min(1.6, Math.max(1, s.VMIN * ctx.H / Math.max(1e-6, px)));
            }
            s.flV.poner(i, x, y, dx, dy, Math.max(1e-3, k), 0, vel, { z: zDe(h) });
            if (s.LINT) {
              const nn = Math.hypot(pt[2], pt[3]) || 1, Pl = E(pt[0] + pt[2] / nn * 0.35 - pt[3] / nn * 0.25, pt[1] + pt[3] / nn * 0.35 + pt[2] / nn * 0.25, h + 0.85);
              s.posP.set(Pl, nl * 3); s.aP[nl * 2] = k > 0.01 ? 1 : 0; s.aP[nl * 2 + 1] = 1.1; nl++;
            }
          });
          s.flV.listo();
        }
        // ---- las ventanas encendidas (siguen a su casa; la que se va se apaga al tocar el agua); con `ventanas_s`, cada casa
        //      enciende las suyas en su `tOn` (al azar dentro de ≈ 1 s): antes se ve el vidrio oscuro
        for (const q of s.casas) if (q.mf) q.mf.visible = (!q.m || q.m.visible) && t >= q.tOn;
        s.brillos.forEach((bq, j) => {
          const [q, x, y, z] = bq, m = q.m;
          const fo = s.noche && m && m.visible ? c01((t - q.tOn) / 0.12) : 0;
          if (m) { const P = new ctx.THREE.Vector3(x, y, z).applyMatrix4(new ctx.THREE.Matrix4().compose(m.position, m.quaternion, m.scale)); s.posP.set([P.x, P.y, P.z], j * 3); }
          const sumerg = q.arr !== undefined && t > (p.arrastra_s == null ? 1e9 : +p.arrastra_s + 1.6 * q.arr + 2.5) ? 0 : 1;
          s.aP[j * 2] = fo * sumerg * (0.8 + 0.2 * Math.sin(t * 0.7 + j)); s.aP[j * 2 + 1] = 1.6;
        });
        s.gP.attributes.position.needsUpdate = true; s.gP.attributes.aK.needsUpdate = true; s.matP.uniforms.uPx.value = uPx;
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
