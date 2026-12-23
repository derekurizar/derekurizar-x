// Pieza «trazanueva» (ficha: trazanueva.json; reglas: scripts/maqueta_tipos/trazanueva.py): una ciudad colonial NUEVA en su
// fundación, genérica (sin lugar real), sobre un valle abierto de pasto y potreros con una barranca en un borde. Centrada en
// `lugar` (el centro de la plaza mayor) y orientada por `rumbo` (u: hacia el ORIENTE de la traza; v: hacia su NORTE). METROS ×
// `tamano`. Manzanas de `manzana_m` y calles de 12 m; `calles` calles de norte a sur y otras tantas de oriente a poniente.
// - EL VALLE: pasto con potreros cercados (postes y dos hilos), árboles sueltos, los dos caminos de tierra que entran (con sus
//   rodadas) y, con `barranca`, una barranca honda con bosque en sus orillas y un hilo de agua al fondo.
// - FASES (ctx.fase(id, …), 0–1; la fase manda; sin evento, su parámetro; con un evento `fase` de esa fase, nada antes de él):
//   «trazar»: las calles se DIBUJAN como líneas de tinta sobre el pasto (primero las de norte a sur, luego las de oriente a
//   poniente, una tras otra en un solo recorrido), con la tierra de la calle debajo, una estaca en cada esquina de manzana y
//   los medidores en la punta tendiendo un cordel (genéricos: ninguna fuente dice cómo se marcaba la traza).
//   «plazas»: la plaza mayor (vacía) y luego las plazas de barrio se marcan: el suelo apisonado crece desde su centro y un
//   contorno de tinta las rodea.
//   «edificios»: los cuatro frentes de la plaza, de una planta y genéricos, SUBEN del suelo en orden: el palacio (poniente,
//   crujías alrededor de un patio), el ayuntamiento con su portal (norte), la catedral EN OBRA (planta de cruz, muros gruesos
//   que apenas se levantan, pilares truncos, piedra y vigas apiladas) con el palacio arzobispal (oriente) y el portal de
//   comercio (sur).
//   «poblar»: los solares brotan lote a lote del centro hacia afuera: pocas casas de adobe enlucido con teja y tapia, muchos
//   ranchos de paja con paredes de caña, tabla o bajareque (con su cocina, su patio y su humo), solares vacíos con cerca de
//   postes y potreros; en 1 la ciudad sigue A MEDIAS (las manzanas de afuera quedan con pasto).
// - CON VIDA (seek puro): los medidores caminan con la punta del trazo; en «poblar», una FILA por camino (vecinos con bultos,
//   mulas cargadas de madera con su arriero, carretas de bueyes con su boyero) que desde el primer instante de la fase cruza
//   la entrada y se reparte por las calles transversales; vecinos de pie en sus solares; humo de los fogones. De noche
//   (ES.noche) se encienden puertas de ranchos, ventanas de casas y las puertas de los frentes. `tamano_gente` agranda las
//   figuras (y sus pasos) para que se lean a 1–1.5 km, con ropa clara y una sombra al pie.
// La pieza PUBLICA sus lugares, los caminos «<id>.camino-1|2|ronda» y el piso del valle (trazanueva.py), y en
// MAQ.TRAZANUEVA.piezas[id] = {W2, E, PASO, lo, hi, variante, estado()} lo que va dibujado. Sin colores escritos; sin texto en el 3D.
// VARIANTE «pueblo_indios» (2026-12-11; sin ella, la ciudad de siempre, cuadro por cuadro): un pueblo de indios del siglo XVI.
//   «trazar» dibuja primero las DOS CALLES EN CRUZ (los ejes) que se cortan en el centro de la plaza y luego las 0–6
//   `secundarias`; la plaza son las 2 × 2 manzanas del centro, con una cruz grande en su centro (sube al marcarla). Sin
//   medidores, estacas, mulas ni carretas (ninguna fuente los sostiene). «edificios»: la iglesia de adobe EN OBRA (media nave
//   con teja, la otra con el maderamen y un andamio) con su atrio tapiado y una capilla de horcones y paja en una esquina, el
//   convento pegado (claustro con su corredor, la crujía del frente de dos plantas) y el cabildo con su portal, en ese orden.
//   «acento» (o `acento`) tiñe la iglesia del acento. «poblar»: ranchos de varas o bajareque con techo de paja y milpa en los
//   solares; las familias llegan en la fila por las calles de la cruz (`llegan`: la parte que llega; mujeres y hombres
//   genéricos, la mitad con bulto) y `frailes` de hábito sobrio (sin orden) andan por la plaza y esperan en el atrio.
//   `familias` (0–20; 0 = como antes): grupos de 3–5 (mujer, hombre y niños, genéricos, sin herramientas) que se quedan en el
//   patio de su rancho o en la plaza: en cuclillas al fogón (con su humo), hablando en corro (un niño da vueltas) o de pie en
//   fila. trazanueva.py lleva la misma cuenta y las publica como partes con gente (la medida de la escena las cuenta).
//   `asiento` (0–1; 0 = como antes): el asiento antiguo antes de trazar (el sitio no es terreno virgen): ranchos de paja y milpa
//   sembrada sin orden de calles alrededor de la plaza y junto a la entrada; cada cosa se hunde con lo que la quita (la tinta de
//   su calle, la plaza, el frente, el solar que brota) y lo de los solares que no se pueblan se queda. Las familias y la fila se
//   ven desde el cuadro 0.
(function (MAQ) {
  const TAU = 2 * Math.PI, CW = 12, MG = 300, DB = 95, WB = 34, HB = 22, BASE = 0.12;
  const GP = 120, WP = 6, NCH = 8, GPC = GP / NCH;         // grupos de «poblar», cuántos suben a la vez, trozos de malla
  const LADOS = ["oriente", "norte", "poniente", "sur"];
  const lisa = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const polil = (pts) => { const S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, S, L: S[S.length - 1] }; };
  const enPol = (P, s) => {
    s = Math.max(0, Math.min(P.L, s));
    let k = 1; while (k < P.S.length - 1 && P.S[k] < s) k++;
    const a = P.pts[k - 1], b = P.pts[k], l = (P.S[k] - P.S[k - 1]) || 1, f = (s - P.S[k - 1]) / l;
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, (b[0] - a[0]) / l, (b[1] - a[1]) / l];
  };
  const dPol = (u, v, pts) => {
    let d = 1e9;
    for (let i = 0; i + 1 < pts.length; i++) {
      const [a, b] = pts[i], [c, e] = pts[i + 1], du = c - a, dv = e - b, l2 = du * du + dv * dv || 1;
      const f = Math.max(0, Math.min(1, ((u - a) * du + (v - b) * dv) / l2));
      d = Math.min(d, Math.hypot(u - a - du * f, v - b - dv * f));
    }
    return d;
  };
  const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
  // la tinta del trazo: se ve hasta uDib (la fase) y la punta brilla mientras se dibuja
  const FRAG_TINTA = sRGB + `uniform vec3 cColor, cPunta; uniform float uAlfa, uDib, uFade, uPunta; varying float vLado, vS;
    void main(){ if (vS > uDib) discard; float e = smoothstep(0.0, 0.5, 1.0 - abs(vLado));
      float h = uPunta * exp(-pow((uDib - vS) / 0.006, 2.0));
      vec3 c = mix(cColor, cPunta, h); float a = min(1.0, uAlfa * uFade * e + 0.6 * h * e);
      gl_FragColor = vec4(srgb(c), a); }`;

  MAQ.TRAZANUEVA = MAQ.TRAZANUEVA || { piezas: {} };
  MAQ.PIEZAS.trazanueva = {
    orden: 8,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      const ico = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const ico1 = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      const c = new THREE.Color();
      // ---- los tonos (todos del estilo)
      const cTierra = lin(COL.tierra_media).lerp(tonos.arena, 0.35).multiplyScalar(oscuro ? 0.95 : 0.85);
      const cPasto = tonos.campo.clone().lerp(lin(COL.tierra_alta), 0.18), cPasto2 = tonos.campo2.clone().lerp(tonos.verde, 0.3);
      const cPotrero = tonos.verde.clone().lerp(tonos.campo2, 0.35).multiplyScalar(oscuro ? 1.05 : 0.9);
      const cCalle = tonos.calle.clone().lerp(cTierra, 0.55).multiplyScalar(oscuro ? 1.0 : 0.95);
      const cPlaza = tonos.arena.clone().lerp(tonos.calle, 0.45).multiplyScalar(oscuro ? 1.05 : 1.0);
      const cPatio = cCalle.clone().lerp(cTierra, 0.3).multiplyScalar(0.96), cVacio = cTierra.clone().lerp(cPasto, 0.35);
      const cTalud = lin(COL.tierra_media).lerp(tonos.linea, 0.22).multiplyScalar(oscuro ? 1.0 : 0.82);
      const cBosque = tonos.verde.clone().lerp(tonos.linea, 0.18).multiplyScalar(oscuro ? 1.2 : 0.7);
      const cPaja = lin(COL.tierra_alta).lerp(tonos.medio, 0.3).multiplyScalar(oscuro ? 0.92 : 0.86);
      const cTeja = tonos.mal.clone().lerp(lin(COL.tierra_media), 0.5).multiplyScalar(oscuro ? 0.9 : 0.85);
      const cCana = lin(COL.tierra_alta).lerp(tonos.arena, 0.4).multiplyScalar(oscuro ? 0.9 : 0.8);
      const cAdobe = tonos.muro.clone().lerp(lin(COL.tierra_media), 0.38).lerp(tonos.arena, 0.15);
      const cBajareque = cAdobe.clone().lerp(cTierra, 0.4).multiplyScalar(0.9);
      const cEnlucido = tonos.muro.clone().lerp(lin(COL.costa), 0.35);
      const cPiedra = tonos.muro.clone().lerp(tonos.asfalto, 0.35), cZocalo = cPiedra.clone().multiplyScalar(0.78);
      const cHueco = tonos.suelo.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.22);
      const cMadera = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.55) : tonos.linea.clone().lerp(tonos.techo, 0.45);
      const cTabla = cMadera.clone().lerp(lin(COL.tierra_media), 0.45).multiplyScalar(oscuro ? 1.05 : 1.1);
      const cEstaca = cTabla.clone().lerp(lin(COL.costa), 0.35);
      const cMula = lin(COL.tierra_media).lerp(tonos.linea, 0.55).multiplyScalar(oscuro ? 1.2 : 0.72);
      const cBuey = lin(COL.tierra_alta).lerp(tonos.muro, 0.4).multiplyScalar(oscuro ? 1.0 : 0.9);
      const cSaco = lin(COL.tierra_alta).lerp(tonos.arena, 0.5).multiplyScalar(0.9);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.12).multiplyScalar(oscuro ? 1.5 : dia ? 0.85 : 0.95);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
      const cAgua = tonos.agua.clone().lerp(lin(COL.costa), 0.15);
      const cLuz = lin(COL.luces), cHumo = tonos.muro.clone().lerp(lin(COL.costa), 0.5), cTinta = tonos.acento.clone();
      const neg = (d) => [-d[0], -d[1], -d[2]], UP = [0, 1, 0];

      // ---- caras con la luz horneada (4 puntos; ref = hacia dónde es «afuera»; sin ref, hacia arriba). Un acumulador con
      // `s` (los que se revelan con una fase) guarda por vértice acc.sv o el valor de `sv` (uno por punto)
      const cara = (acc, P, col, ref, sv) => {
        const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
        if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
        P.forEach((v, i) => { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); if (acc.s) acc.s.push(sv ? sv[i] : acc.sv); });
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
          for (const w of v) { acc.pos.push(w[0], w[1], w[2]); acc.col.push(cc.r, cc.g, cc.b); if (acc.s) acc.s.push(acc.sv); }
          acc.idx.push(q, q + 1, q + 2);
        }
      };
      // el material de lo que se REVELA con una fase (calles, estacas, plazas): se ve donde su s ≤ uDib
      const nuevoRev = () => ({ pos: [], col: [], idx: [], s: [], sv: 0 });
      const matRev = (desfase) => new THREE.ShaderMaterial({
        uniforms: { ...ctx.uComun(), uBrillo: { value: 1 }, uDib: { value: 2 } }, side: THREE.DoubleSide,
        polygonOffset: desfase !== 0, polygonOffsetFactor: -desfase, polygonOffsetUnits: -desfase * 2,
        vertexShader: "attribute vec3 color; attribute float aS; varying vec3 vCol, vPos; varying float vS; void main(){ vCol = color; vS = aS; vPos = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: ctx.GLSL_COMUN + "uniform float uBrillo, uDib; varying vec3 vCol, vPos; varying float vS; void main(){ if (vS > uDib) discard; vec3 c = vCol * uBrillo; gl_FragColor = vec4(salida(niebla(c, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }" });
      const ponerRev = (acc, desfase, orden) => {
        if (!acc.idx.length) return null;
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(acc.pos), 3));
        g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(acc.col), 3));
        g.setAttribute("aS", new THREE.BufferAttribute(new Float32Array(acc.s), 1));
        g.setIndex(acc.pos.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(acc.idx), 1) : new THREE.BufferAttribute(new Uint16Array(acc.idx), 1));
        const mat = matRev(desfase), m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = orden; m.userData.sinSombra = true; scene.add(m);
        return mat;
      };
      // una cinta de tinta que se dibuja hasta uDib (ancho en px: el núcleo lo ajusta a la distancia)
      const cintaTinta = (pts, ancho, alfa, orden) => {
        if (pts.length < 2) return null;
        const mat = new THREE.ShaderMaterial({ uniforms: { ...ctx.uComun(), uAncho: { value: ancho }, cColor: { value: cTinta.clone() }, cPunta: { value: cLuz.clone() },
          uAlfa: { value: alfa }, uDib: { value: 2 }, uFade: { value: 1 }, uPunta: { value: 0 } },
          vertexShader: ctx.VERT_CINTA, fragmentShader: FRAG_TINTA, transparent: true, depthWrite: false,
          polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12 });   // gana a la tierra de la calle (que se adelanta con su desfase)
        const m = new THREE.Mesh(ctx.geoCinta(pts), mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m);
        return ctx.registrarCinta(mat, ancho, alfa);
      };

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K;
        // la escala de las figuras (gente, bultos, mulas, carretas; 1 = la de siempre): agrandadas para leerse de lejos, con sus
        // pasos, sus distancias y su velocidad en proporción; con más de 1, ropa clara y una sombra al pie (contraste sobre el pasto)
        const TG = clamp(+p.tamano_gente || 1, 1, 12), CLARO = TG > 1.01;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const D2 = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.suelo(x, y) + (h + BASE) * M, -y]; };
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        // el marco de un edificio: s a lo largo de `ang` (radianes en el plano local u, v), t a su izquierda
        const marco = (cu, cv, ang, lev = 0) => {
          const a = ang + r, ax = Math.cos(a), ay = Math.sin(a), [cx, cy] = W2(cu, cv), y0 = ctx.suelo(cx, cy) + (lev + BASE) * M;
          const F = (s, t, y) => [cx + (ax * s - ay * t) * M, y0 + y * M, -(cy + (ay * s + ax * t) * M)];
          const al = Math.cos(ang), bl = Math.sin(ang), L2 = (s, t) => [cu + al * s - bl * t, cv + bl * s + al * t];
          return { F, L2, S: [ax, 0, -ay], T: [-ay, 0, -ax] };
        };
        const mats = [];
        const mk = (acc, op, orden, padre) => {
          if (!acc.idx.length) return null;
          const mat = malla.material(op || {}); mats.push(mat);
          const m = new THREE.Mesh(malla.geometria(acc), mat); m.frustumCulled = false; m.renderOrder = orden; (padre || scene).add(m);
          return { mat, m };
        };
        // ---- la traza (PI: el pueblo de indios, las calles en cruz por los ejes y sus secundarias cada PASO)
        const PI = p.variante === "pueblo_indios", mz = p.manzana_m, PASO = mz + CW, h2 = mz / 2;
        const SEC = PI ? clamp(p.secundarias === undefined || p.secundarias === null ? 4 : p.secundarias | 0, 0, 6) : 0;
        const mPos = Math.ceil(SEC / 2), mNeg = Math.floor(SEC / 2), CAL = [];
        for (let k = -mNeg; k <= mPos; k++) CAL.push(k * PASO);
        const N = PI ? CAL.length : clamp(p.calles | 0, 4, 14), B = N - 1, cI = Math.floor(B / 2);
        const lo = PI ? -(Math.max(mNeg, 1) + 1) * PASO + CW / 2 : (-cI - 0.5) * PASO - CW / 2;
        const hi = PI ? (Math.max(mPos, 1) + 1) * PASO - CW / 2 : (B - cI - 0.5) * PASO + CW / 2;
        const calle = PI ? (k) => CAL[k] : (k) => (k - cI - 0.5) * PASO, A0 = PI ? lo : calle(0), A1 = PI ? hi : calle(N - 1), SP = A1 - A0;
        const HP = PASO - CW / 2;                                              // PI: el medio lado de la plaza (2 × 2 manzanas)
        const oM = Math.max(1, Math.floor(B / 4 + 0.5)), aM = Math.max(1, Math.floor(oM / 2 + 0.5));
        const PBd = { norte: [aM, oM], oriente: [oM, -aM], sur: [-aM, -oM], poniente: [-oM, aM] };
        const plazasB = PI ? [] : ["norte", "sur", "oriente", "poniente"].slice(0, clamp(p.plazas_barrio | 0, 0, 4)).map((k) => ({ k, di: PBd[k][0], dj: PBd[k][1] }));
        const FRENTES = { "-1,0": 0, "0,1": 1, "1,0": 2, "0,-1": 3 };       // palacio, ayuntamiento, catedral, portal
        const esPlazaB = (di, dj) => plazasB.some((q) => q.di === di && q.dj === dj);
        const V0 = lo - MG, V1 = hi + MG;
        const lb = Math.max(0, LADOS.indexOf(p.lado_barranca || "norte"));
        const xb = (u, v) => (lb === 0 || lb === 2) ? v : u;
        const db = (u, v) => lb === 0 ? u - hi : lb === 1 ? v - hi : lb === 2 ? lo - u : lo - v;
        const f1 = (p.semilla * 0.61) % TAU, f2 = (p.semilla * 1.37) % TAU;
        const offB = (x) => 18 * Math.sin(TAU * x / 520 + f1) + 9 * Math.sin(TAU * x / 190 + f2);
        const dBar = (u, v) => p.barranca ? Math.abs(db(u, v) - DB - offB(xb(u, v))) : 1e9;
        const prof = (u, v) => -HB * (1 - lisa(5, WB, dBar(u, v)));
        const caminos = (p.caminos_uv || []).map((cm) => cm.map((q) => [q[0], q[1]]));
        const enTraza = (u, v, m = 0) => u > lo - m && u < hi + m && v > lo - m && v < hi + m;

        // ================= el valle: una malla de vértices (pasto, potreros, la barranca tallada)
        const suelo = malla.nueva(), sendas = malla.nueva(), veg = malla.nueva(), cercas = malla.nueva(), agua = malla.nueva();
        let cerca = null;
        {
          const NSg = Math.ceil((V1 - V0) / 16), CS = (V1 - V0) / NSg, q0 = suelo.pos.length / 3;
          const FW = 140, FH = 118;
          for (let i = 0; i <= NSg; i++) for (let j = 0; j <= NSg; j++) {
            const u = V0 + i * CS, v = V0 + j * CS, h = p.barranca ? prof(u, v) : 0;
            const gu = p.barranca ? (prof(u + 2, v) - prof(u - 2, v)) / 4 : 0, gv = p.barranca ? (prof(u, v + 2) - prof(u, v - 2)) / 4 : 0;
            const n1 = ruido(u, v, 70, 3), n2 = ruido(u, v, 18, 4);
            c.copy(cPasto).lerp(cPasto2, n1).multiplyScalar(0.92 + 0.14 * n2);
            if (!enTraza(u, v, 20)) {                                         // los potreros del valle, cada uno de su tono
              const fi = Math.floor((u - V0) / FW), fj = Math.floor((v - V0) / FH), kf = hz(fi * 31 + fj, 5);
              c.lerp(kf < 0.35 ? cPotrero : kf < 0.6 ? cPasto2 : cPasto, 0.55 * lisa(20, 60, Math.max(lo - u, u - hi, lo - v, v - hi)));
            }
            const kb = clamp(-h / HB, 0, 1);
            if (kb > 0.02) c.lerp(cTalud, lisa(0.05, 0.5, kb)).lerp(cBosque, lisa(0.55, 0.95, kb) * 0.7);
            c.lerp(tonos.campo, lisa(MG * 0.75, MG, Math.max(lo - u, u - hi, lo - v, v - hi)) * 0.6);
            const [gx, gy] = D2(gu, gv), nn = Math.hypot(gx, 1, gy), l = sombra(-gx / nn, 1 / nn, gy / nn);
            const P = E(u, v, h); suelo.pos.push(...P); suelo.col.push(c.r * l, c.g * l, c.b * l);
          }
          for (let i = 0; i < NSg; i++) for (let j = 0; j < NSg; j++) {
            const a = q0 + i * (NSg + 1) + j, b = a + 1, d = a + NSg + 1, e = d + 1;
            suelo.idx.push(a, d, b, b, d, e);
          }
          // el agua al fondo de la barranca
          if (p.barranca) {
            const n = Math.ceil((V1 - V0) / 12);
            for (let i = 0; i < n; i++) {
              const pt = (x, w) => { const dd = DB + offB(x) + w; return lb === 0 ? [hi + dd, x] : lb === 1 ? [x, hi + dd] : lb === 2 ? [lo - dd, x] : [x, lo - dd]; };
              const x0 = V0 + (V1 - V0) * i / n, x1 = V0 + (V1 - V0) * (i + 1) / n, w0 = 3 + 1.5 * ruido(x0, 0, 40, 6), w1 = 3 + 1.5 * ruido(x1, 0, 40, 6);
              const Q = [pt(x0, -w0), pt(x1, -w1), pt(x1, w1), pt(x0, w0)].map(([u, v]) => E(u, v, -HB + 1.2));
              cara(agua, Q, cAgua.clone().multiplyScalar(0.92 + 0.12 * hz(i, 7)), UP);
            }
          }
          // los dos caminos de tierra que entran, con sus rodadas
          const franja = (acc, pts, w, col, lev, k, desv = 0) => {
            const n = pts.length, L = [], R = [];
            for (let i = 0; i < n; i++) {
              const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], du = b[0] - a[0], dv = b[1] - a[1], l = Math.hypot(du, dv) || 1;
              const nu = -dv / l, nv = du / l, ww = w * (0.9 + 0.2 * hz(k * 131 + i, 31)) / 2;
              L.push([pts[i][0] + nu * (desv + ww), pts[i][1] + nv * (desv + ww)]); R.push([pts[i][0] + nu * (desv - ww), pts[i][1] + nv * (desv - ww)]);
            }
            for (let i = 0; i + 1 < n; i++) cara(acc, [E(...L[i], lev), E(...R[i], lev), E(...R[i + 1], lev), E(...L[i + 1], lev)], col.clone().multiplyScalar(0.92 + 0.14 * hz(k * 131 + i, 32)), null);
          };
          const remuestra = (pts, paso) => { const P = polil(pts), n = Math.max(1, Math.round(P.L / paso)), out = []; for (let i = 0; i <= n; i++) { const q = enPol(P, P.L * i / n); out.push([q[0], q[1]]); } return out; };
          caminos.forEach((cm, i) => {
            const pts = remuestra(cm, 6);
            franja(sendas, pts, 5.5, cCalle.clone().lerp(cTierra, 0.2), 0.04, 10 + i);
            for (const d of [-1.1, 1.1]) franja(sendas, pts, 0.45, cCalle.clone().multiplyScalar(0.72), 0.055, 20 + i * 2 + (d > 0 ? 1 : 0), d);
          });
          // los potreros del valle cercados: postes y dos hilos por tramo (la mitad de las orillas)
          cerca = (acc, a, b, paso, k, alto = 1.35) => {
            const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 2) return;
            const du = (b[0] - a[0]) / L, dv = (b[1] - a[1]) / L, n = Math.max(1, Math.round(L / paso));
            for (let i = 0; i <= n; i++) {
              const u = a[0] + du * L * i / n, v = a[1] + dv * L * i / n, ww = 0.09, hh = alto * (0.92 + 0.12 * hz(k * 53 + i, 33));
              cara(acc, [E(u - dv * ww, v + du * ww, -0.1), E(u + dv * ww, v - du * ww, -0.1), E(u + dv * ww, v - du * ww, hh), E(u - dv * ww, v + du * ww, hh)], cMadera.clone().multiplyScalar(0.85 + 0.25 * hz(k * 53 + i, 34)), null);
            }
            const [x0, y0] = W2(a[0], a[1]), [x1, y1] = W2(b[0], b[1]), ref = [-(y1 - y0), 0, -(x1 - x0)];
            for (const y of [0.62, 1.12]) cara(acc, [E(a[0], a[1], y), E(b[0], b[1], y), E(b[0], b[1], y + 0.06), E(a[0], a[1], y + 0.06)], cMadera.clone().multiplyScalar(0.7), ref);
          };
          const libreCerca = (u, v) => !enTraza(u, v, 22) && caminos.every((cm) => dPol(u, v, cm) > 7) && dBar(u, v) > WB + 14 && Math.max(Math.abs(u - (lo + hi) / 2), Math.abs(v - (lo + hi) / 2)) < (hi - lo) / 2 + MG - 25;
          let kc = 0;
          for (let fu = V0 + FW; fu < V1; fu += FW) for (let fv = V0; fv < V1; fv += FH) {
            if (hz(Math.round(fu) * 7 + Math.round(fv), 35) < 0.45) continue;
            const a = [fu, fv], b = [fu, Math.min(V1, fv + FH)];
            const segs = 8; for (let s = 0; s < segs; s++) { const pa = [a[0], a[1] + (b[1] - a[1]) * s / segs], pb = [a[0], a[1] + (b[1] - a[1]) * (s + 1) / segs]; if (libreCerca((pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2)) cerca(cercas, pa, pb, 7, kc++); }
          }
          for (let fv = V0 + FH; fv < V1; fv += FH) for (let fu = V0; fu < V1; fu += FW) {
            if (hz(Math.round(fv) * 13 + Math.round(fu), 36) < 0.45) continue;
            const a = [fu, fv], b = [Math.min(V1, fu + FW), fv];
            const segs = 8; for (let s = 0; s < segs; s++) { const pa = [a[0] + (b[0] - a[0]) * s / segs, a[1]], pb = [a[0] + (b[0] - a[0]) * (s + 1) / segs, a[1]]; if (libreCerca((pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2)) cerca(cercas, pa, pb, 7, kc++); }
          }
        }
        // ---- árboles: sueltos en el valle y espesos en las orillas de la barranca
        const arbol = (acc, u, v, k, esc = 1, h0 = 0) => {
          const h = (5 + 3.5 * hz(k, 34)) * esc, R = (2 + 1.4 * hz(k, 35)) * esc;
          tubo(acc, E(u, v, h0 - 0.3), E(u + 0.3 * (hz(k, 36) - 0.5), v, h0 + h * 0.6), 0.18 * M * esc, 5, cTronco);
          for (let i = 0; i < 3; i++) {
            const a = TAU * i / 3 + hz(k, 37) * 3, d = R * 0.42;
            gema(acc, ico, E(u + d * Math.cos(a), v + d * Math.sin(a), h0 + h * 0.66 + 0.3 * R * hz(k * 7 + i, 38)),
              R * (0.7 + 0.2 * hz(k * 7 + i, 39)) * M, R * 0.6 * M, R * (0.7 + 0.2 * hz(k * 7 + i, 40)) * M, a, cCopa.clone().multiplyScalar(0.8 + 0.3 * hz(k * 7 + i, 41)), 0.15);
          }
        };
        {
          let n = 0;
          for (let i = 0; i < 900 && n < 85; i++) {
            const u = V0 + (V1 - V0) * hz(i, 42), v = V0 + (V1 - V0) * hz(i, 43);
            if (enTraza(u, v, 30) || dBar(u, v) < WB + 10 || caminos.some((cm) => dPol(u, v, cm) < 9)) continue;
            arbol(veg, u, v, 600 + i); n++;
          }
          if (p.barranca) for (let i = 0; i < 150; i++) {
            const x = V0 + (V1 - V0) * (i + 0.5 * hz(i, 44)) / 150, w = (hz(i, 45) < 0.5 ? -1 : 1) * (WB * (0.45 + 0.75 * hz(i, 46))), dd = DB + offB(x) + w;
            const [u, v] = lb === 0 ? [hi + dd, x] : lb === 1 ? [x, hi + dd] : lb === 2 ? [lo - dd, x] : [x, lo - dd];
            if (enTraza(u, v, 25)) continue;
            arbol(veg, u, v, 900 + i, 0.9 + 0.3 * hz(i, 47), prof(u, v));
          }
        }

        // ================= el recorrido de los medidores: las calles de norte a sur (serpenteando), luego las de oriente a poniente
        const lineas = [], ruta = [];
        let Lr = 0;
        if (PI) {                                                                // primero la cruz (los ejes), luego las secundarias
          const orden = [["ns", mNeg], ["eo", mNeg]];
          for (let k = 0; k < N; k++) if (k !== mNeg) orden.push(["ns", k]);
          for (let k = 0; k < N; k++) if (k !== mNeg) orden.push(["eo", k]);
          let prev = null;
          orden.forEach(([eje, k], m) => {
            const dir = m % 2 === 0 ? 1 : -1, a = calle(k);
            const P0 = eje === "ns" ? [a, dir > 0 ? A0 : A1] : [dir > 0 ? A0 : A1, a], P1 = eje === "ns" ? [a, dir > 0 ? A1 : A0] : [dir > 0 ? A1 : A0, a];
            if (prev) Lr += Math.hypot(P0[0] - prev[0], P0[1] - prev[1]);
            lineas.push({ eje, k, dir, q0: Lr }); ruta.push(P0, P1); Lr += SP; prev = P1;
          });
        } else {
        for (let k = 0; k < N; k++) {
          const dir = k % 2 === 0 ? 1 : -1;
          lineas.push({ eje: "ns", k, dir, q0: Lr });
          ruta.push([calle(k), dir > 0 ? A0 : A1], [calle(k), dir > 0 ? A1 : A0]);
          Lr += SP + (k < N - 1 ? PASO : 0);
        }
        const finNorte = (N - 1) % 2 === 0;
        for (let m = 0; m < N; m++) {
          const j = finNorte ? N - 1 - m : m, dir = m % 2 === 0 ? -1 : 1;     // la primera, de oriente a poniente
          lineas.push({ eje: "eo", k: j, dir, q0: Lr });
          ruta.push([dir > 0 ? A0 : A1, calle(j)], [dir > 0 ? A1 : A0, calle(j)]);
          Lr += SP + (m < N - 1 ? PASO : 0);
        }
        }
        const RUTA = polil(ruta), PT = RUTA.L;
        const sDe = (ln, x) => (ln.q0 + (x - (ln.dir > 0 ? A0 : A1)) * ln.dir) / PT;   // la fracción del recorrido en la coordenada x de la línea

        // ================= las calles: tierra que aparece bajo la tinta, una estaca en cada esquina de manzana
        const calles = nuevoRev(), estacas = nuevoRev();
        for (const ln of lineas) {
          const a = calle(ln.k), w = CW / 2, x0 = PI ? A0 : A0 - w, x1 = PI ? A1 : A1 + w;
          if (ln.eje === "ns") {
            const P = [E(a - w, x0, 0.05), E(a + w, x0, 0.05), E(a + w, x1, 0.05), E(a - w, x1, 0.05)];
            cara(calles, P, cCalle.clone().multiplyScalar(0.94 + 0.1 * hz(ln.k, 50)), null, [sDe(ln, x0), sDe(ln, x0), sDe(ln, x1), sDe(ln, x1)]);
          } else if (PI) {                                                      // entre las de norte a sur y hasta el borde
            const cortes = [A0]; for (let i = 0; i < N; i++) cortes.push(calle(i) - w, calle(i) + w); cortes.push(A1);
            for (let i = 0; i + 1 < cortes.length; i += 2) {
              const u0 = cortes[i], u1 = cortes[i + 1]; if (u1 - u0 < 0.5) continue;
              cara(calles, [E(u0, a - w, 0.05), E(u1, a - w, 0.05), E(u1, a + w, 0.05), E(u0, a + w, 0.05)], cCalle.clone().multiplyScalar(0.92 + 0.12 * hz(ln.k * 31 + i, 51)), null, [sDe(ln, u0), sDe(ln, u1), sDe(ln, u1), sDe(ln, u0)]);
            }
          } else {
            for (let i = 0; i < B; i++) {
              const u0 = calle(i) + w, u1 = calle(i + 1) - w;
              cara(calles, [E(u0, a - w, 0.05), E(u1, a - w, 0.05), E(u1, a + w, 0.05), E(u0, a + w, 0.05)], cCalle.clone().multiplyScalar(0.92 + 0.12 * hz(ln.k * 31 + i, 51)), null, [sDe(ln, u0), sDe(ln, u1), sDe(ln, u1), sDe(ln, u0)]);
            }
          }
        }
        if (!PI) {
          const ww = 0.11, hE = 1.5;
          for (const ln of lineas) {
            if (ln.eje !== "ns") continue;
            for (let j = 0; j < N; j++) for (const du of [-CW / 2, CW / 2]) for (const dv of [-CW / 2, CW / 2]) {
              const u = calle(ln.k) + du, v = calle(j) + dv;
              if (u <= lo + 1 || u >= hi - 1 || v <= lo + 1 || v >= hi - 1) continue;
              estacas.sv = sDe(ln, calle(j)) + 0.0015;
              const col = cEstaca.clone().multiplyScalar(0.9 + 0.2 * hz(ln.k * 97 + j, 52)), hh = hE * (0.9 + 0.2 * hz(ln.k * 91 + j, 53));
              const Fp = (a, b, y) => E(u + a, v + b, y);
              cara(estacas, [Fp(-ww, -ww, -0.2), Fp(ww, -ww, -0.2), Fp(ww, -ww, hh), Fp(-ww, -ww, hh)], col, [0, 0, 1]);
              cara(estacas, [Fp(ww, ww, -0.2), Fp(-ww, ww, -0.2), Fp(-ww, ww, hh), Fp(ww, ww, hh)], col, [0, 0, -1]);
              cara(estacas, [Fp(ww, -ww, -0.2), Fp(ww, ww, -0.2), Fp(ww, ww, hh), Fp(ww, -ww, hh)], col.clone().multiplyScalar(0.85), [1, 0, 0]);
              cara(estacas, [Fp(-ww, ww, -0.2), Fp(-ww, -ww, -0.2), Fp(-ww, -ww, hh), Fp(-ww, ww, hh)], col.clone().multiplyScalar(0.85), [-1, 0, 0]);
            }
          }
        }
        // la tinta del trazo (una cinta para todas las calles, con su s = la fracción del recorrido)
        const ptsTinta = [];
        for (const ln of lineas) {
          const a = calle(ln.k), n = Math.max(2, Math.round(SP / (PASO / 2)));
          for (let i = 0; i <= n; i++) {
            const x = ln.dir > 0 ? A0 + SP * i / n : A1 - SP * i / n, [u, v] = ln.eje === "ns" ? [a, x] : [x, a], [X, Y] = W2(u, v);
            ptsTinta.push({ v: new THREE.Vector3(X, ctx.suelo(X, Y) + (BASE + 0.4) * M, -Y), s: sDe(ln, x), salto: i === n });
          }
        }
        const tinta = cintaTinta(ptsTinta, 2.4, 0.92, 7);
        if (tinta) ctx.linea(p.id, tinta);

        // ================= las plazas: la mayor y las de barrio; el suelo apisonado crece desde el centro y un contorno las rodea
        const plazas = nuevoRev(), ptsPlaza = [];
        const listaPl = PI ? [{ di: 0, dj: 0, w0: 0.0, w1: 1.0, hh: HP }]
          : [{ di: 0, dj: 0, w0: 0.0, w1: 0.38, hh: h2 }].concat(plazasB.map((q, m) => { const sp = 0.6 / plazasB.length; return { di: q.di, dj: q.dj, w0: 0.4 + m * sp, w1: 0.4 + (m + 0.95) * sp, hh: h2 }; }));
        for (const pl of listaPl) {
          const cu = pl.di * PASO, cv = pl.dj * PASO, n = PI ? 12 : 8, f0 = pl.w0 + 0.03, f1 = pl.w0 + (pl.w1 - pl.w0) * 0.85, hh = pl.hh;
          for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
            const us = [-hh + 2 * hh * i / n, -hh + 2 * hh * (i + 1) / n], vs = [-hh + 2 * hh * j / n, -hh + 2 * hh * (j + 1) / n];
            const Q = [[us[0], vs[0]], [us[1], vs[0]], [us[1], vs[1]], [us[0], vs[1]]];
            cara(plazas, Q.map(([a, b]) => E(cu + a, cv + b, 0.07)), cPlaza.clone().multiplyScalar(0.95 + 0.08 * ruido(cu + us[0], cv + vs[0], 20, 54)), null,
              Q.map(([a, b]) => f0 + (f1 - f0) * Math.max(Math.abs(a), Math.abs(b)) / hh));
          }
          const cont = [[hh, -hh], [hh, hh], [-hh, hh], [-hh, -hh], [hh, -hh]], per = polil(cont), nn = 40;
          for (let i = 0; i <= nn; i++) {
            const [a, b] = enPol(per, per.L * i / nn), [X, Y] = W2(cu + a * 0.985, cv + b * 0.985);
            ptsPlaza.push({ v: new THREE.Vector3(X, ctx.suelo(X, Y) + (BASE + 0.45) * M, -Y), s: pl.w0 + (pl.w1 - pl.w0) * i / nn, salto: i === nn });
          }
        }
        const tintaP = cintaTinta(ptsPlaza, 1.6, 0.85, 7);

        // ================= techos y muros (en un marco B: s a lo largo, t a la izquierda, y hacia arriba)
        const bloque = (acc, Bm, s0, s1, t0, t1, y0, y1, col, tapa = true) => {
          const F = Bm.F;
          cara(acc, [F(s0, t1, y0), F(s1, t1, y0), F(s1, t1, y1), F(s0, t1, y1)], col, Bm.T);
          cara(acc, [F(s1, t0, y0), F(s0, t0, y0), F(s0, t0, y1), F(s1, t0, y1)], col, neg(Bm.T));
          cara(acc, [F(s1, t1, y0), F(s1, t0, y0), F(s1, t0, y1), F(s1, t1, y1)], col.clone().multiplyScalar(0.97), Bm.S);
          cara(acc, [F(s0, t0, y0), F(s0, t1, y0), F(s0, t1, y1), F(s0, t0, y1)], col.clone().multiplyScalar(0.97), neg(Bm.S));
          if (tapa) cara(acc, [F(s0, t0, y1), F(s1, t0, y1), F(s1, t1, y1), F(s0, t1, y1)], col, UP);
        };
        // techo a dos aguas (cumbrera a lo largo de s), con sus piñones en `muros`, su alero y, si `canales`, las hiladas de teja
        const techo2 = (acT, acM, Bm, s0, s1, t0, t1, y, sube, ov, col, colM, canales = 0) => {
          const F = Bm.F, tm = (t0 + t1) / 2, hw = (t1 - t0) / 2, yR = y + sube, pend = sube / hw, ye = y - ov * pend;
          for (const sg of [1, -1]) {
            const te = sg > 0 ? t1 + ov : t0 - ov, fuera = sg > 0 ? Bm.T : neg(Bm.T);
            cara(acT, [F(s0 - ov, te, ye), F(s1 + ov, te, ye), F(s1 + ov, tm, yR), F(s0 - ov, tm, yR)], col, null);
            cara(acT, [F(s0 - ov, te, ye - 0.18), F(s1 + ov, te, ye - 0.18), F(s1 + ov, te, ye), F(s0 - ov, te, ye)], col.clone().multiplyScalar(0.62), fuera);
            if (canales) for (let s = s0 - ov + canales / 2; s < s1 + ov; s += canales)
              cara(acT, [F(s - 0.09, te, ye + 0.05), F(s + 0.09, te, ye + 0.05), F(s + 0.09, tm, yR + 0.05), F(s - 0.09, tm, yR + 0.05)], col.clone().multiplyScalar(0.8), null);
          }
          for (const ss of [s0, s1]) cara(acM, [F(ss, t0, y), F(ss, t1, y), F(ss, tm, yR), F(ss, tm, yR)], colM.clone().multiplyScalar(0.95), ss === s1 ? Bm.S : neg(Bm.S));
          for (const sg of [1, -1]) cara(acT, [F(s0 - ov, tm, yR + 0.12), F(s1 + ov, tm, yR + 0.12), F(s1 + ov, tm + sg * 0.3, yR - 0.04), F(s0 - ov, tm + sg * 0.3, yR - 0.04)], col.clone().multiplyScalar(0.72), null);
        };
        // techo de paja a cuatro aguas, con su fleco oscuro en el alero
        const techo4 = (acT, Bm, s0, s1, t0, t1, y, sube, ov, col) => {
          const F = Bm.F, tm = (t0 + t1) / 2, hw = (t1 - t0) / 2 + ov, yR = y + sube, ye = y - 0.15;
          const sa = s0 - ov, sb = s1 + ov, ta = t0 - ov, tb = t1 + ov, r0 = Math.min(sa + hw, (sa + sb) / 2), r1 = Math.max(sb - hw, (sa + sb) / 2);
          cara(acT, [F(sa, tb, ye), F(sb, tb, ye), F(r1, tm, yR), F(r0, tm, yR)], col, null);
          cara(acT, [F(sb, ta, ye), F(sa, ta, ye), F(r0, tm, yR), F(r1, tm, yR)], col.clone().multiplyScalar(0.96), null);
          cara(acT, [F(sb, tb, ye), F(sb, ta, ye), F(r1, tm, yR), F(r1, tm, yR)], col.clone().multiplyScalar(0.92), null);
          cara(acT, [F(sa, ta, ye), F(sa, tb, ye), F(r0, tm, yR), F(r0, tm, yR)], col.clone().multiplyScalar(0.92), null);
          const cf = col.clone().multiplyScalar(0.58);
          cara(acT, [F(sa, tb, ye - 0.3), F(sb, tb, ye - 0.3), F(sb, tb, ye), F(sa, tb, ye)], cf, Bm.T);
          cara(acT, [F(sb, ta, ye - 0.3), F(sa, ta, ye - 0.3), F(sa, ta, ye), F(sb, ta, ye)], cf, neg(Bm.T));
          cara(acT, [F(sb, tb, ye - 0.3), F(sb, ta, ye - 0.3), F(sb, ta, ye), F(sb, tb, ye)], cf, Bm.S);
          cara(acT, [F(sa, ta, ye - 0.3), F(sa, tb, ye - 0.3), F(sa, tb, ye), F(sa, ta, ye)], cf, neg(Bm.S));
        };
        // un vano (puerta o ventana) en la cara t = tf (o s = sf si eje "s") de un marco: oscuro, o encendido de noche
        const vano = (acH, acL, Bm, s, t, w, y0, y1, luz, ref) => {
          const F = Bm.F, dst = acL && luz ? acL : acH;
          const d = acL && luz ? acL.pos.length / 3 : -1;
          cara(dst, [F(s - w, t, y0), F(s + w, t, y0), F(s + w, t, y1), F(s - w, t, y1)], acL && luz ? cLuz.clone().multiplyScalar(0.65) : cHueco, ref || Bm.T);
          if (d >= 0) malla.marcarLuz(dst, d, 1);
        };

        // ================= los cuatro frentes de la plaza (cada uno un grupo que sube con su turno de «edificios»)
        const brillos = [], humos = [];      // {P, a}: a = la fracción de «poblar» desde la que se ve (−1: siempre; −2…: frente)
        const frentes = [];
        const ANG = [-Math.PI / 2, Math.PI, Math.PI / 2, 0];                         // la cara a la plaza queda en t = +h2
        const CEN = [[-PASO, 0], [0, PASO], [PASO, 0], [0, -PASO]];
        const nuevoF = () => ({ muros: malla.nueva(), techos: malla.nueva(), solido: malla.nueva(), suelo: malla.nueva(), huecos: malla.nueva(), focos: malla.nueva() });
        const crujia = (A, Bm, s0, s1, t0, t1, H, colM, k, puertas = [], ventanas = 0, canales = 1.1) => {
          bloque(A.solido, Bm, s0 - 0.25, s1 + 0.25, t0 - 0.25, t1 + 0.25, -0.3, 0.7, cZocalo);
          bloque(A.muros, Bm, s0, s1, t0, t1, 0.7, H, colM.clone().multiplyScalar(0.96 + 0.06 * hz(k, 60)), false);
          bloque(A.solido, Bm, s0 - 0.2, s1 + 0.2, t0 - 0.2, t1 + 0.2, H - 0.35, H, cEnlucido.clone().multiplyScalar(1.04), false);
          techo2(A.techos, A.muros, Bm, s0, s1, t0, t1, H, (t1 - t0) * 0.28, 0.9, cTeja.clone().multiplyScalar(0.94 + 0.08 * hz(k, 61)), colM, canales);
          for (const ps of puertas) { vano(A.huecos, A.focos, Bm, ps, t1 + 0.04, 1.6, 0, Math.min(H - 0.8, 4.2), noche, Bm.T); bloque(A.solido, Bm, ps - 2.1, ps + 2.1, t1, t1 + 0.35, 0, Math.min(H - 0.5, 4.6), cPiedra, true); if (noche) brillos.push({ P: Bm.F(ps, t1 + 1.2, 1.6), a: -2 - A.idx }); }
          if (ventanas) for (let s = s0 + 3; s < s1 - 2; s += ventanas) {
            if (puertas.some((ps) => Math.abs(ps - s) < 3.2)) continue;
            vano(A.huecos, A.focos, Bm, s, t1 + 0.03, 0.75, 1.9, 3.6, noche && hz(k * 13 + Math.round(s), 62) < 0.35, Bm.T);
            bloque(A.solido, Bm, s - 0.95, s + 0.95, t1, t1 + 0.22, 1.75, 1.9, cPiedra, true);
          }
        };
        const portal = (A, Bm, s0, s1, t0, t1, H, k) => {                         // portal: pilares, viga y techo de teja en tejaván
          const n = Math.max(2, Math.round((s1 - s0) / 4.2));
          for (let i = 0; i <= n; i++) {
            const s = s0 + (s1 - s0) * i / n;
            bloque(A.solido, Bm, s - 0.42, s + 0.42, t1 - 0.84, t1, -0.2, 0.5, cZocalo);
            bloque(A.muros, Bm, s - 0.32, s + 0.32, t1 - 0.74, t1 - 0.1, 0.5, H - 0.5, cEnlucido.clone().multiplyScalar(0.98), false);
          }
          bloque(A.solido, Bm, s0 - 0.4, s1 + 0.4, t1 - 0.9, t1 + 0.05, H - 0.5, H, cEnlucido, true);
          const F = Bm.F, ye = H - 0.1, yi = H + 1.1;
          cara(A.techos, [F(s0 - 0.6, t1 + 0.6, ye), F(s1 + 0.6, t1 + 0.6, ye), F(s1 + 0.6, t0, yi), F(s0 - 0.6, t0, yi)], cTeja.clone().multiplyScalar(0.95), null);
          cara(A.techos, [F(s0 - 0.6, t1 + 0.6, ye - 0.18), F(s1 + 0.6, t1 + 0.6, ye - 0.18), F(s1 + 0.6, t1 + 0.6, ye), F(s0 - 0.6, t1 + 0.6, ye)], cTeja.clone().multiplyScalar(0.6), Bm.T);
          for (let s = s0; s < s1; s += 1.1) cara(A.techos, [F(s - 0.08, t1 + 0.6, ye + 0.05), F(s + 0.08, t1 + 0.6, ye + 0.05), F(s + 0.08, t0, yi + 0.05), F(s - 0.08, t0, yi + 0.05)], cTeja.clone().multiplyScalar(0.8), null);
          cara(A.suelo, [F(s0, t0, 0.06), F(s1, t0, 0.06), F(s1, t1, 0.06), F(s0, t1, 0.06)], cPiedra.clone().lerp(cPlaza, 0.5), null);
        };
        const tapia = (A, Bm, pts, H, k) => {                                         // tapia de adobe con su caballete de teja
          for (let i = 0; i + 1 < pts.length; i++) {
            const [sa, ta] = pts[i], [sb, tb] = pts[i + 1], F = Bm.F, al = Math.atan2(tb - ta, sb - sa), nx = -Math.sin(al) * 0.35, ny = Math.cos(al) * 0.35;
            cara(A.muros, [F(sa + nx, ta + ny, -0.2), F(sb + nx, tb + ny, -0.2), F(sb + nx, tb + ny, H), F(sa + nx, ta + ny, H)], cAdobe.clone().multiplyScalar(0.95 + 0.08 * hz(k + i, 63)), null);
            cara(A.muros, [F(sa - nx, ta - ny, -0.2), F(sb - nx, tb - ny, -0.2), F(sb - nx, tb - ny, H), F(sa - nx, ta - ny, H)], cAdobe.clone().multiplyScalar(0.9), null);
            cara(A.techos, [F(sa + nx * 1.6, ta + ny * 1.6, H - 0.1), F(sb + nx * 1.6, tb + ny * 1.6, H - 0.1), F(sb, tb, H + 0.35), F(sa, ta, H + 0.35)], cTeja, null);
            cara(A.techos, [F(sa - nx * 1.6, ta - ny * 1.6, H - 0.1), F(sb - nx * 1.6, tb - ny * 1.6, H - 0.1), F(sb, tb, H + 0.35), F(sa, ta, H + 0.35)], cTeja.clone().multiplyScalar(0.9), null);
          }
        };
        const patio = (A, Bm, s0, s1, t0, t1, col) => { const F = Bm.F; cara(A.suelo, [F(s0, t0, 0.05), F(s1, t0, 0.05), F(s1, t1, 0.05), F(s0, t1, 0.05)], col, null); };
        if (!PI) for (let fi = 0; fi < 4; fi++) {
          const A = nuevoF(); A.idx = fi;
          const Bm = marco(CEN[fi][0], CEN[fi][1], ANG[fi]), e = h2 - 1.5, k = 700 + fi * 50;
          let H = 6;
          if (fi === 0) {                                                        // el palacio: crujías alrededor de un patio
            patio(A, Bm, -e, e, -e, e, cPatio);
            crujia(A, Bm, -e, e, e - 12, e, 6.2, cEnlucido, k, [0], 3.6);
            crujia(A, Bm, -e, e, -e, -e + 11, 5.6, cEnlucido, k + 1, [], 0);
            crujia(A, Bm, -e, -e + 11, -e + 11, e - 12, 5.6, cEnlucido, k + 2, [], 0);
            crujia(A, Bm, e - 11, e, -e + 11, e - 12, 5.6, cEnlucido, k + 3, [], 0);
            for (let i = 0; i < 4; i++) arbol(A.solido, Bm.L2(-12 + 8 * i, -6 + 4 * (i % 2))[0], Bm.L2(-12 + 8 * i, -6 + 4 * (i % 2))[1], k * 3 + i, 0.75);
            H = 7.5;
          } else if (fi === 1) {                                                 // el ayuntamiento con su portal
            patio(A, Bm, -e, e, -e, e, cPatio);
            portal(A, Bm, -e + 6, e - 6, e - 7, e, 5.2, k);
            crujia(A, Bm, -e + 4, e - 4, e - 19, e - 7, 6.4, cEnlucido, k, [-14, 14], 3.4);
            crujia(A, Bm, -e + 4, -e + 16, -e + 6, e - 19, 5.4, cEnlucido, k + 1, [], 0);
            tapia(A, Bm, [[-e + 16, -e + 1], [e - 1, -e + 1], [e - 1, e - 19]], 2.6, k);
            H = 7.6;
          } else if (fi === 2) {                                                 // la catedral EN OBRA y el palacio arzobispal
            patio(A, Bm, -e, e, -e, e, cTierra.clone().lerp(cPatio, 0.5));
            // la catedral: planta de cruz latina, nave a lo largo de −t desde la fachada (en t = e − 4), con su eje en s = −12
            const sE = -12, fT = e - 4, bT = -e + 6, hw = 13, tr0 = bT + (fT - bT) * 0.18, tr1 = tr0 + 15, hwT = 22;
            const tramoMuro = (a, b, eje, fijo, alto, kk) => {                   // un muro grueso en obra: hiladas de altura desigual
              const n = Math.max(1, Math.round(Math.abs(b - a) / 3.4));
              for (let i = 0; i < n; i++) {
                const x0 = a + (b - a) * i / n, x1 = a + (b - a) * (i + 1) / n, hh = alto * (0.55 + 0.6 * hz(kk * 41 + i, 64));
                if (eje === "t") bloque(A.muros, Bm, fijo - 1.1, fijo + 1.1, Math.min(x0, x1), Math.max(x0, x1), -0.3, hh, cPiedra.clone().multiplyScalar(0.9 + 0.16 * hz(kk * 41 + i, 65)));
                else bloque(A.muros, Bm, Math.min(x0, x1), Math.max(x0, x1), fijo - 1.1, fijo + 1.1, -0.3, hh, cPiedra.clone().multiplyScalar(0.9 + 0.16 * hz(kk * 41 + i, 65)));
              }
            };
            tramoMuro(fT, tr1, "t", sE - hw, 2.6, 1); tramoMuro(fT, tr1, "t", sE + hw, 2.6, 2);
            tramoMuro(tr0, bT, "t", sE - hw, 2.4, 3); tramoMuro(tr0, bT, "t", sE + hw, 2.4, 4);
            tramoMuro(sE - hwT, sE - hw, "s", tr1, 2.2, 5); tramoMuro(sE + hw, sE + hwT, "s", tr1, 2.2, 6);
            tramoMuro(sE - hwT, sE - hw, "s", tr0, 2.2, 7); tramoMuro(sE + hw, sE + hwT, "s", tr0, 2.2, 8);
            tramoMuro(tr0, tr1, "t", sE - hwT, 2.0, 9); tramoMuro(tr0, tr1, "t", sE + hwT, 2.0, 10);
            tramoMuro(sE - hw, sE + hw, "s", bT, 2.4, 11);
            tramoMuro(sE - hw, sE - 3.2, "s", fT, 4.4, 12); tramoMuro(sE + 3.2, sE + hw, "s", fT, 4.4, 13);
            for (let t = fT - 8; t > bT + 4; t -= 7.5) for (const sg of [-1, 1]) {  // pilares truncos de las naves
              const hh = 1.2 + 2.4 * hz(Math.round(t) * 3 + sg, 66);
              bloque(A.muros, Bm, sE + sg * 5.5 - 1.0, sE + sg * 5.5 + 1.0, t - 1.0, t + 1.0, -0.3, hh, cPiedra.clone().multiplyScalar(0.95));
            }
            patio(A, Bm, sE - hw + 1, sE + hw - 1, bT + 1, fT - 1, cTierra.clone().multiplyScalar(0.9));
            // piedra labrada y vigas apiladas junto a la obra
            for (let i = 0; i < 14; i++) {
              const [u0, v0] = Bm.L2(sE + hw + 3 + 6 * hz(i, 67), fT - 6 - 40 * hz(i, 68));
              gema(A.solido, ico, E(u0, v0, 0.5), (0.9 + 0.6 * hz(i, 69)) * M, 0.6 * M, (0.8 + 0.5 * hz(i, 70)) * M, hz(i, 71) * 3, cPiedra.clone().multiplyScalar(0.85 + 0.25 * hz(i, 72)), 0.2);
            }
            for (let i = 0; i < 3; i++) for (let j = 0; j < 4 - i; j++) {
              const s = sE - hw - 6, t = -8 + 0.6 * j + 0.3 * i;
              tubo(A.solido, Bm.F(s - 5, t, 0.25 + 0.42 * i), Bm.F(s + 5, t, 0.25 + 0.42 * i), 0.2 * M, 6, cMadera.clone().multiplyScalar(0.9 + 0.15 * hz(i * 5 + j, 73)));
            }
            // el palacio arzobispal (al otro lado del eje): crujía a la plaza y otra de fondo, con su tapia
            crujia(A, Bm, 12, e, e - 11, e, 5.8, cEnlucido, k, [24], 3.6);
            crujia(A, Bm, e - 11, e, e - 34, e - 11, 5.2, cEnlucido, k + 1, [], 0);
            tapia(A, Bm, [[12, e - 11], [12, e - 34], [e - 11, e - 34]], 2.4, k);
            H = 5;
          } else {                                                               // el portal de comercio
            patio(A, Bm, -e, e, -e, e, cPatio.clone().lerp(cPasto, 0.25));
            portal(A, Bm, -e + 1, e - 1, e - 6, e, 4.8, k);
            const nT = 8, ancho = (2 * e - 2) / nT;
            for (let i = 0; i < nT; i++) crujia(A, Bm, -e + 1 + ancho * i + 0.15, -e + 1 + ancho * (i + 1) - 0.15, e - 16, e - 6, 5.4 + 0.5 * hz(i, 74), cEnlucido.clone().lerp(cAdobe, 0.25 * hz(i, 75)), k + i, [-e + 1 + ancho * (i + 0.5)], 0, 1.1);
            tapia(A, Bm, [[-e + 1, e - 16], [-e + 1, -e + 1], [e - 1, -e + 1], [e - 1, e - 16]], 2.4, k);
            for (let i = 0; i < 3; i++) arbol(A.solido, ...Bm.L2(-20 + 20 * i, -14 + 6 * hz(i, 76)), k * 3 + i, 0.8);
            H = 7;
          }
          const g = new THREE.Group(); scene.add(g);
          const mf = [mk(A.suelo, { desfase: 3 }, 2, g), mk(A.muros, { lejos: 0.4 }, 3, g), mk(A.techos, { lejos: 0.4 }, 3, g), mk(A.solido, { desfase: 1 }, 3, g),
            mk(A.huecos, { desfase: 2 }, 3, g), mk(A.focos, { desfase: 3, luz: true }, 4, g)].filter(Boolean);
          frentes.push({ g, H: H + 3, mf, w0: 0.24 * fi, dw: 0.28 });
        }
        // ================= PI: la iglesia con su atrio (y la capilla de paja), el convento pegado y el cabildo; la cruz de la plaza
        const cerrarF = (A, H, w0, dw, idx) => {
          const g = new THREE.Group(); scene.add(g);
          const mf = [mk(A.suelo, { desfase: 3 }, 2, g), mk(A.muros, { lejos: 0.4 }, 3, g), mk(A.techos, { lejos: 0.4 }, 3, g), mk(A.solido, { desfase: 1 }, 3, g),
            mk(A.huecos, { desfase: 2 }, 3, g), mk(A.focos, { desfase: 3, luz: true }, 4, g)].filter(Boolean);
          if (idx !== undefined) frentes.push({ g, H: H + 3, mf, w0, dw });
          return { g, H: H + 3, mf };
        };
        let cruz = null, matsIgl = [];
        if (PI) {
          const e = h2 - 1.5, wN = 6.5, sC = -e + 11.5, tF = e - Math.max(14, Math.min(30, 0.45 * e)), tB = Math.max(-e + 2, tF - 50);
          const sV0 = sC + wN + 0.4, sV1 = Math.min(e - 1, sV0 + 42), tV0 = Math.max(-e + 1, tF - 40);
          const cuI = 1.5 * PASO, cvI = 0.5 * PASO;
          const Bm = marco(cuI, cvI, Math.PI / 2);                 // s: al norte · t: hacia la plaza (poniente)
          const Bn = marco(cuI, cvI, Math.PI), tc = -sC;          // s' = t (la nave hacia la plaza) · t' = −s
          const Bn2 = marco(cuI, cvI, 0), Bmr = marco(cuI, cvI, -Math.PI / 2);   // s'' = −t, t'' = s · s''' = −s, t''' = −t
          const HN = 7.2, cAdI = cAdobe.clone().lerp(cEnlucido, 0.22), F = Bm.F;
          // ---- la iglesia (grupo 0): de adobe EN OBRA, con su atrio tapiado y una capilla de horcones y paja
          {
            const A = nuevoF(); A.idx = 0; const k = 800;
            patio(A, Bm, -e, e, -e, e, cTierra.clone().lerp(cPatio, 0.5));
            const sA1 = Math.min(e - 0.5, sC + wN + 10);
            patio(A, Bm, -e + 0.5, sA1, tF + 0.6, e - 0.5, cPlaza.clone().lerp(cPatio, 0.35));
            tapia(A, Bm, [[sC + 3, e - 0.5], [sA1, e - 0.5], [sA1, tF + 0.2]], 1.7, k);
            tapia(A, Bm, [[sC - 3, e - 0.5], [-e + 0.5, e - 0.5], [-e + 0.5, tF - 2], [sC - wN - 0.6, tF - 2]], 1.7, k + 20);
            for (const sg of [-1, 1]) bloque(A.solido, Bm, sC + sg * 3 - 0.55, sC + sg * 3 + 0.55, e - 1.05, e + 0.05, -0.2, 2.6, cAdI.clone().multiplyScalar(1.05));
            // la nave: zócalo, muros de adobe, la cornisa y los contrafuertes del lado de afuera
            bloque(A.solido, Bn, tB - 0.35, tF + 0.35, tc - wN - 0.35, tc + wN + 0.35, -0.3, 0.6, cZocalo);
            bloque(A.muros, Bn, tB, tF, tc - wN, tc + wN, 0.6, HN, cAdI, false);
            bloque(A.solido, Bn, tB - 0.2, tF + 0.2, tc - wN - 0.2, tc + wN + 0.2, HN - 0.3, HN, cEnlucido, false);
            for (let x = tB + 3; x < tF - 2; x += 7.5) bloque(A.muros, Bn, x - 0.7, x + 0.7, tc + wN, tc + wN + 1.3, -0.2, HN - 1.2, cAdI.clone().multiplyScalar(0.92));
            for (let x = tB + 6.7; x < tF - 3; x += 7.5) vano(A.huecos, A.focos, Bn, x, tc + wN + 0.03, 0.55, 4.3, 5.9, noche && hz(Math.round(x), 150) < 0.5, Bn.T);
            // el techo: la mitad del fondo con teja; la del frente, el maderamen al aire (pares, hilera y tirantes) y un andamio
            const sMid = tB + (tF - tB) * 0.55, yR = HN + wN * 0.55;
            techo2(A.techos, A.muros, Bn, tB, sMid, tc - wN, tc + wN, HN, wN * 0.55, 0.8, cTeja.clone().multiplyScalar(0.95), cAdI, 1.1);
            tubo(A.solido, Bn.F(sMid, tc, yR), Bn.F(tF, tc, yR), 0.16 * M, 6, cMadera);
            for (let x = sMid + 0.9; x < tF - 0.3; x += 1.45) for (const sg of [-1, 1]) tubo(A.solido, Bn.F(x, tc + sg * (wN + 0.5), HN - 0.3), Bn.F(x, tc, yR + 0.1), 0.09 * M, 5, cMadera.clone().multiplyScalar(0.92 + 0.12 * hz(Math.round(x * 3) + sg, 151)));
            for (let x = sMid + 2; x < tF - 1; x += 4.4) tubo(A.solido, Bn.F(x, tc - wN, HN - 0.2), Bn.F(x, tc + wN, HN - 0.2), 0.11 * M, 5, cTabla);
            for (let x = sMid; x <= tF + 0.1; x += (tF - sMid) / 6) tubo(A.solido, Bn.F(x, tc + wN + 2.0, -0.2), Bn.F(x, tc + wN + 2.0, HN + 0.8), 0.07 * M, 5, cMadera);
            for (const y of [2.8, 5.6]) bloque(A.solido, Bn, sMid - 0.3, tF + 0.3, tc + wN + 1.45, tc + wN + 2.5, y, y + 0.14, cTabla.clone().multiplyScalar(1.05));
            // la fachada a la plaza: un muro más grueso con su piñón, la puerta con su marco de piedra y una ventana alta
            bloque(A.muros, Bm, sC - wN - 0.6, sC + wN + 0.6, tF - 0.2, tF + 0.6, -0.3, HN + 0.6, cAdI.clone().multiplyScalar(1.04));
            const yG = HN + 0.6, yP = yG + wN * 0.62 + 0.8;
            for (const t of [tF + 0.6, tF - 0.2]) cara(A.muros, [F(sC - wN - 0.6, t, yG), F(sC + wN + 0.6, t, yG), F(sC, t, yP), F(sC, t, yP)], cAdI.clone().multiplyScalar(1.04), t > tF ? Bm.T : neg(Bm.T));
            for (const sg of [-1, 1]) cara(A.solido, [F(sC + sg * (wN + 0.6), tF - 0.2, yG), F(sC + sg * (wN + 0.6), tF + 0.6, yG), F(sC, tF + 0.6, yP), F(sC, tF - 0.2, yP)], cEnlucido, null);
            bloque(A.solido, Bm, sC - 2.3, sC + 2.3, tF + 0.6, tF + 0.85, -0.2, 5.1, cPiedra);
            vano(A.huecos, A.focos, Bm, sC, tF + 0.9, 1.5, 0, 4.4, noche, Bm.T);
            vano(A.huecos, A.focos, Bm, sC, tF + 0.64, 0.75, 5.7, 7.0, noche, Bm.T);
            if (noche) brillos.push({ P: Bm.F(sC, tF + 2.2, 1.6), a: -2 });
            // en la obra: adobes apilados y vigas detrás de la nave
            for (let i = 0; i < 8; i++) {
              const s0 = sC - wN + 1 + (i % 4) * 2.6, t0 = Math.max(-e + 1.2, tB - 4.5) + Math.floor(i / 4) * 1.9, n = 2 + Math.floor(3 * hz(i, 152));
              bloque(A.solido, Bm, s0, s0 + 1.7, t0, t0 + 1.1, -0.1, 0.36 * n, cAdobe.clone().multiplyScalar(0.88 + 0.16 * hz(i, 153)));
            }
            for (let i = 0; i < 3; i++) for (let j = 0; j < 4 - i; j++) {
              const s = sC + wN + 0.2 - 0.6 * j - 0.3 * i, t = Math.max(-e + 2, tB - 2.5);
              tubo(A.solido, Bm.F(s - 0.2, t - 5.5, 0.25 + 0.42 * i), Bm.F(s, t + 4.5, 0.25 + 0.42 * i), 0.2 * M, 6, cMadera.clone().multiplyScalar(0.9 + 0.15 * hz(i * 5 + j, 154)));
            }
            // la capilla del atrio: horcones de madera y techo de paja (en una esquina)
            {
              const s0 = -e + 1.8, s1 = -e + 7.2, t0 = e - 6.2, t1 = e - 2;
              for (const [s, t] of [[s0, t0], [s1, t0], [s0, t1], [s1, t1], [(s0 + s1) / 2, t0]]) tubo(A.solido, Bm.F(s, t, -0.2), Bm.F(s, t, 2.7), 0.13 * M, 6, cMadera.clone().multiplyScalar(1.05));
              techo4(A.techos, Bm, s0, s1, t0, t1, 2.6, 2.0, 0.6, cPaja.clone().multiplyScalar(0.95));
              cara(A.suelo, [F(s0 - 0.6, t0 - 0.6, 0.12), F(s1 + 0.6, t0 - 0.6, 0.12), F(s1 + 0.6, t1 + 0.6, 0.12), F(s0 - 0.6, t1 + 0.6, 0.12)], cPatio.clone().multiplyScalar(0.9), null);
            }
            for (const [s, t, kk] of [[sA1 - 3.5, e - 5, 1], [sC + wN + 4, tF + 5, 2]]) arbol(A.solido, ...Bm.L2(s, t), k * 3 + kk, 0.7);
            const fz0 = cerrarF(A, HN + wN, 0, 0.34, 0);
            matsIgl = fz0.mf.map((x) => x.mat);
          }
          // ---- el convento (grupo 1), pegado a la nave: la crujía del frente de dos plantas, las otras de una, el claustro con su corredor
          {
            const A = nuevoF(); A.idx = 1; const k = 850, d = 7.5;
            patio(A, Bm, sV0, sV1 - d, tV0 + d, tF - d, cPatio.clone().lerp(cPasto, 0.3));
            crujia(A, Bm, sV0, sV1, tF - d, tF, 8.0, cEnlucido, k, [sV0 + 5.5], 3.6);
            bloque(A.solido, Bm, sV0 - 0.15, sV1 + 0.15, tF - 0.1, tF + 0.24, 4.0, 4.3, cEnlucido.clone().multiplyScalar(1.05), true);
            for (let s = sV0 + 3; s < sV1 - 2; s += 3.6) vano(A.huecos, A.focos, Bm, s, tF + 0.03, 0.6, 5.3, 6.8, noche && hz(Math.round(s), 155) < 0.4, Bm.T);
            crujia(A, Bm, sV0, sV1, tV0, tV0 + d, 4.8, cEnlucido.clone().lerp(cAdobe, 0.3), k + 1, [], 0);
            crujia(A, Bn, tV0 + d, tF - d, -sV1, -sV1 + d, 4.8, cEnlucido.clone().lerp(cAdobe, 0.3), k + 2, [], 0);
            portal(A, Bn2, -(tF - d), -(tV0 + d), sV0, sV0 + 3, 3.6, k + 3);
            portal(A, Bmr, -(sV1 - d), -(sV0 + 3), -(tF - d), -(tF - d) + 3, 3.6, k + 4);
            arbol(A.solido, ...Bm.L2((sV0 + 3 + sV1 - d) / 2, (tV0 + tF) / 2), k * 3, 0.7);
            for (let i = 0; i < 10 && sV1 + 4 < e - 2; i++) {                  // la huerta, si queda manzana al norte
              const s = sV1 + 3 + (e - sV1 - 5) * hz(i, 156), t = -e + 4 + (2 * e - 8) * (i + 0.5) / 10;
              arbol(A.solido, ...Bm.L2(s, t), k * 5 + i, 0.6 + 0.2 * hz(i, 157));
            }
            cerrarF(A, 8, 0.33, 0.34, 1);
          }
          // ---- el cabildo (grupo 2), al norte de la plaza: su portal, una crujía con puertas y el patio tapiado
          {
            const A = nuevoF(); A.idx = 2; const k = 900, Bc = marco(-0.5 * PASO, 1.5 * PASO, Math.PI);
            patio(A, Bc, -16, 16, -e + 3, e, cPatio);
            portal(A, Bc, -13, 13, e - 6, e, 4.8, k);
            crujia(A, Bc, -15, 15, e - 16, e - 6, 5.8, cEnlucido.clone().lerp(cAdobe, 0.2), k, [-8, 8], 3.4);
            crujia(A, Bc, -15, -5, -e + 4, -e + 12, 4.6, cAdobe.clone().lerp(cEnlucido, 0.3), k + 1, [-10], 0);
            tapia(A, Bc, [[-15, e - 16], [-15, -e + 4], [15, -e + 4], [15, e - 16]], 2.2, k);
            for (let i = 0; i < 4; i++) arbol(A.solido, ...Bc.L2((i < 2 ? -1 : 1) * (21 + 4 * hz(i, 158)), -e + 6 + (2 * e - 14) * hz(i, 159)), k * 3 + i, 0.75);
            cerrarF(A, 7, 0.66, 0.34, 2);
          }
          // ---- la cruz grande en el centro de la plaza (sube con «plazas»)
          {
            const A = nuevoF(), Bx = marco(0, 0, 0);
            bloque(A.solido, Bx, -3.2, 3.2, -3.2, 3.2, -0.2, 0.5, cPiedra);
            bloque(A.solido, Bx, -2.2, 2.2, -2.2, 2.2, 0.5, 1.05, cPiedra.clone().multiplyScalar(1.06));
            bloque(A.solido, Bx, -1.2, 1.2, -1.2, 1.2, 1.05, 1.6, cPiedra.clone().multiplyScalar(1.1));
            bloque(A.muros, Bx, -0.38, 0.38, -0.38, 0.38, 1.6, 11.5, cMadera.clone().multiplyScalar(1.2));
            bloque(A.muros, Bx, -2.6, 2.6, -0.36, 0.36, 8.1, 8.85, cMadera.clone().multiplyScalar(1.2));
            cruz = cerrarF(A, 12, 0, 1);
          }
        }

        // un rancho: paredes de caña, bajareque o tabla, horcones en las esquinas, techo de paja a cuatro o dos aguas, su puerta y,
        // si `cocina`, un rancho chico detrás con su humo. → dónde quedó la puerta (s)
        const rancho = (T, Bm, sC, tF, L, Wd, k, aP, cocina) => {
          const F = Bm.F, tC = tF - Wd, mat = hz(k, 93) * (PI ? 0.78 : 1), colM = (mat < 0.45 ? cCana : mat < 0.8 ? cBajareque : cTabla).clone().multiplyScalar(0.9 + 0.14 * hz(k, 94));
          if (mat >= 0.45 && mat < 0.8) bloque(T.solido, Bm, sC - L - 0.1, sC + L + 0.1, tC - Wd - 0.1, tF + 0.1, -0.2, 0.35, cZocalo);
          bloque(T.muros, Bm, sC - L, sC + L, tF - 2 * Wd, tF, 0, 2.2, colM, false);
          for (const [s, t] of [[sC - L, tF], [sC + L, tF], [sC - L, tF - 2 * Wd], [sC + L, tF - 2 * Wd]]) bloque(T.solido, Bm, s - 0.1, s + 0.1, t - 0.1, t + 0.1, 0, 2.3, cMadera, false);
          if (hz(k, 95) < 0.55) techo4(T.techos, Bm, sC - L, sC + L, tF - 2 * Wd, tF, 2.2, 2.1, 0.7, cPaja.clone().multiplyScalar(0.9 + 0.14 * hz(k, 96)));
          else techo2(T.techos, T.muros, Bm, sC - L, sC + L, tF - 2 * Wd, tF, 2.2, 1.9, 0.75, cPaja.clone().multiplyScalar(0.9 + 0.14 * hz(k, 96)), colM);
          const sp = sC + (hz(k, 97) - 0.5) * (L - 0.8), on = noche && hz(k, 98) < 0.65;
          vano(T.huecos, T.focos, Bm, sp, tF + 0.03, 0.45, 0, 1.8, on, Bm.T);
          if (on) brillos.push({ P: F(sp, tF + 0.6, 0.9), a: aP });
          if (cocina && hz(k, 99) < 0.6) {                                    // la cocina: un rancho chico detrás, con su humo
            const s2 = sC + (hz(k, 100) < 0.5 ? -1 : 1) * (L + 2.5), t2 = tC - 5;
            if (Math.abs(s2) < h2 / 2 - 3.5) {
              bloque(T.muros, Bm, s2 - 1.7, s2 + 1.7, t2 - 1.4, t2 + 1.4, 0, 1.9, cCana.clone().multiplyScalar(0.85 + 0.15 * hz(k, 101)), false);
              techo4(T.techos, Bm, s2 - 1.7, s2 + 1.7, t2 - 1.4, t2 + 1.4, 1.9, 1.6, 0.45, cPaja.clone().multiplyScalar(0.85));
              humos.push({ P: F(s2, t2, 3.4), f: hz(k, 102), a: aP });
              if (noche) brillos.push({ P: F(s2, t2 + 1.8, 0.6), a: aP });
            }
          }
          return sp;
        };
        // ================= los solares de las manzanas: casas, ranchos, solares vacíos y potreros (suben lote a lote con «poblar»)
        // una milpa: surcos de matas (dos hojas cruzadas que se abren hacia arriba), entre s0–s1 y t0–t1 de un marco
        const milpa = (acc, Bm, s0, s1, t0, t1, k, ds = 1.9, dt = 2.1) => {
          const F = Bm.F, cM = tonos.verde.clone().lerp(tonos.campo2, 0.35).multiplyScalar(oscuro ? 1.2 : 0.95);
          let n = 0;
          for (let t = t0 + dt / 2; t < t1; t += dt) for (let s = s0 + ds / 2; s < s1; s += ds) {
            const kk = k * 977 + (n++), h = 1.5 + 0.7 * hz(kk, 160), a = hz(kk, 161) * Math.PI, w = 0.5 + 0.25 * hz(kk, 162), js = s + 0.3 * (hz(kk, 163) - 0.5);
            const col = cM.clone().multiplyScalar(0.82 + 0.3 * hz(kk, 164));
            for (const b of [a, a + Math.PI / 2]) {
              const cs = Math.cos(b), sn = Math.sin(b);
              cara(acc, [F(js - cs * 0.08, t - sn * 0.08, -0.05), F(js + cs * 0.08, t + sn * 0.08, -0.05), F(js + cs * w, t + sn * w, h), F(js - cs * w, t - sn * w, h)], col, null);
            }
          }
        };
        const sw = h2, solares = [];
        if (PI) {                                                                // el pueblo: todas las manzanas menos la plaza, la iglesia y el cabildo
          const iMin = -(Math.max(mNeg, 1) + 1), iMax = Math.max(mPos, 1) + 1, ext = Math.max(-iMin - 0.5, iMax - 0.5);
          for (let i = iMin; i < iMax; i++) for (let j = iMin; j < iMax; j++) {
            if ((i === -1 || i === 0) && (j === -1 || j === 0)) continue;
            if ((i === 1 && j === 0) || (i === -1 && j === 1)) continue;
            const cu = (i + 0.5) * PASO, cv = (j + 0.5) * PASO, dB = clamp((Math.max(Math.abs(i + 0.5), Math.abs(j + 0.5)) - 1.5) / Math.max(1, ext - 1.5), 0, 1);
            for (let q = 0; q < 4; q++) {
              const qi = q % 2, qj = Math.floor(q / 2), k = 2000 + ((i + 10) * 17 + (j + 10)) * 4 + q;
              const su = cu + (qi ? 1 : -1) * sw / 2, sv = cv + (qj ? 1 : -1) * sw / 2;
              const x = hz(k, 80), pOcc = 0.78 - 0.4 * dB, pLib = 0.3 * dB * dB;
              const tipo = x < pOcc ? "rancho" : x < pOcc + 0.1 ? "vacio" : x < 1 - pLib ? "milpa" : "libre";
              if (tipo === "libre") continue;
              solares.push({ k, su, sv, sgu: qi ? 1 : -1, sgv: qj ? 1 : -1, tipo, d: Math.hypot(su, sv) + 160 * hz(k, 82) });
            }
          }
        } else
        for (let i = 0; i < B; i++) for (let j = 0; j < B; j++) {
          const di = i - cI, dj = j - cI;
          if (Math.abs(di) + Math.abs(dj) <= 1 || esPlazaB(di, dj)) continue;
          const dB = Math.max(Math.abs(di), Math.abs(dj)) / Math.max(1, Math.max(cI, B - 1 - cI));
          for (let q = 0; q < 4; q++) {
            const qi = q % 2, qj = Math.floor(q / 2), k = 2000 + (i * 17 + j) * 4 + q;
            const su = di * PASO + (qi ? 1 : -1) * sw / 2, sv = dj * PASO + (qj ? 1 : -1) * sw / 2;
            const x = hz(k, 80), pOcc = 0.8 - 0.52 * dB, pLib = 0.45 * dB * dB;
            let tipo = x < pOcc ? (hz(k, 81) < 0.07 + 0.25 * (1 - dB) ? "casa" : "rancho") : x < pOcc + 0.17 ? "vacio" : x < 1 - pLib ? "potrero" : "libre";
            if (tipo === "libre") continue;
            solares.push({ k, su, sv, sgu: qi ? 1 : -1, sgv: qj ? 1 : -1, tipo, d: Math.hypot(su, sv) + 160 * hz(k, 82) });
          }
        }
        solares.sort((a, b) => a.d - b.d);
        solares.forEach((sl, n) => { sl.g = 1 + Math.min(GP - 1, Math.floor(n * GP / solares.length)); sl.ch = Math.floor((sl.g - 1) / GPC); });
        // PI · las FAMILIAS (`familias`, 0–20; defecto 0: la pieza de siempre): grupos de 3–5 (dos adultos y niños, genéricos, sin
        // herramientas ni mulas) que se quedan en su solar o en la plaza haciendo algo: en cuclillas al fogón, hablando, de pie.
        // ¿Quiénes? Las de la plaza (≈ 1 de cada 4, hasta 4) y, de los ranchos más cerca del centro (el mismo orden en que brotan),
        // uno de cada tantos. La misma cuenta vive en trazanueva.py (sus `_cosas`, para que la medida de la escena las cuente).
        const nFam = PI ? clamp(p.familias | 0, 0, 20) : 0, nFamP = nFam >= 2 ? Math.min(4, Math.max(1, Math.round(nFam / 4))) : 0, nFamS = nFam - nFamP;
        const familias = [];
        if (nFamS > 0) {
          const ranchos = solares.filter((sl) => sl.tipo === "rancho"), pool = ranchos.slice(0, Math.min(ranchos.length, Math.max(3 * nFamS, 12)));
          for (let f = 0; f < Math.min(nFamS, pool.length); f++) pool[Math.floor(f * pool.length / Math.min(nFamS, pool.length))].fam = f;
        }
        const actFam = (f, plaza) => { const x = hz(f, 171); return plaza ? (x < 0.6 ? "hablar" : "pie") : (x < 0.42 ? "fogon" : x < 0.76 ? "hablar" : "pie"); };
        // PI · el ASIENTO antiguo (`asiento` 0–1; defecto 0: la pieza de siempre). El sitio no es terreno virgen (visual-traza-h10):
        // antes de trazar ya hay ranchos de troncos, varas y paja (h01) y milpa sembrada (h09) junto a la entrada y alrededor de
        // donde irá la plaza, sin orden de calles. «trazar» quita lo que queda bajo una calle cuando la tinta pasa, «plazas» lo de
        // la plaza, «edificios» lo del solar de la iglesia y del cabildo, y «poblar» cada cosa cuando brota el solar donde está;
        // lo que cae en un solar que no se puebla (las manzanas del borde) se queda. Las familias se ven desde el primer cuadro.
        const ASI = PI ? clamp(+p.asiento || 0, 0, 1) : 0;
        const asA = { suelo: malla.nueva(), muros: malla.nueva(), techos: malla.nueva(), solido: malla.nueva(), huecos: malla.nueva(), focos: malla.nueva() };
        const asiR = [];                                                          // el rancho viejo donde vive cada familia
        const trozos = Array.from({ length: NCH }, () => ({ suelo: malla.nueva(), muros: malla.nueva(), techos: malla.nueva(), solido: malla.nueva(), huecos: malla.nueva(), focos: malla.nueva() }));
        const enLote = [];                                                       // vecinos de pie en su solar
        for (const sl of solares) {
          const T = trozos[sl.ch], ks = Object.keys(T), d0 = {};
          for (const kk of ks) d0[kk] = T[kk].pos.length / 3;
          const k = sl.k, aP = (sl.g - 1 + WP * 0.8) / (GP + WP);
          // el frente del solar: una de sus dos orillas a la calle; el marco del solar mira hacia allá (t = +sw/2 es la calle)
          const porU = hz(k, 83) < 0.5, ang = porU ? (sl.sgu > 0 ? -Math.PI / 2 : Math.PI / 2) : (sl.sgv > 0 ? 0 : Math.PI);
          const Bm = marco(sl.su, sl.sv, ang), F = Bm.F, e = sw / 2 - 0.6;
          // la orilla lateral a la calle queda en s = +e o −e según el lado
          const sCalle = (porU ? Math.sin(ang) * sl.sgv : Math.cos(ang) * sl.sgu) > 0 ? 1 : -1;
          const cercaS = (a, b) => cerca(T.solido, Bm.L2(...a), Bm.L2(...b), 5.5, k * 7 + Math.round(a[0] + a[1]), 1.3);
          if (sl.tipo === "rancho" || sl.tipo === "casa") {
            const casa = sl.tipo === "casa";
            const L = casa ? 6 + 2.5 * hz(k, 84) : 2.6 + 1.1 * hz(k, 84), Wd = casa ? 2.9 + 0.4 * hz(k, 85) : 1.8 + 0.4 * hz(k, 85);
            const sC = casa ? (hz(k, 86) - 0.5) * (2 * e - 2 * L - 6) : -sCalle * (2 + (e - L - 6) * hz(k, 86)), tF = casa ? e - 0.2 : e - 4 - 2 * hz(k, 87), tC = tF - Wd;
            patio(T, Bm, sC - L - 4, sC + L + 4, tC - 9, e - 0.5, cPatio.clone().multiplyScalar(0.94 + 0.1 * hz(k, 88)));
            if (casa) {
              bloque(T.solido, Bm, sC - L - 0.2, sC + L + 0.2, tC - Wd - 0.2, tF + 0.2, -0.3, 0.6, cZocalo);
              bloque(T.muros, Bm, sC - L, sC + L, tF - 2 * Wd, tF, 0.6, 3.3, cEnlucido.clone().lerp(cAdobe, 0.3 * hz(k, 89)), false);
              bloque(T.solido, Bm, sC - L - 0.15, sC + L + 0.15, tF - 2 * Wd - 0.15, tF + 0.15, 3.05, 3.3, cEnlucido.clone().multiplyScalar(1.05), false);
              techo2(T.techos, T.muros, Bm, sC - L, sC + L, tF - 2 * Wd, tF, 3.3, Wd * 0.62, 0.6, cTeja.clone().multiplyScalar(0.9 + 0.12 * hz(k, 90)), cEnlucido);
              const sp = sC + (hz(k, 91) - 0.5) * L;
              vano(T.huecos, T.focos, Bm, sp, tF + 0.03, 0.75, 0, 2.3, false, Bm.T);
              for (const sv of [sp - 2.6, sp + 2.6]) if (Math.abs(sv - sC) < L - 0.8) {
                const d = T.focos.pos.length / 3, on = noche && hz(k + Math.round(sv * 3), 92) < 0.6;
                vano(T.huecos, T.focos, Bm, sv, tF + 0.03, 0.5, 1.1, 2.3, on, Bm.T);
                if (on) brillos.push({ P: F(sv, tF + 0.6, 1.7), a: aP });
              }
              tapia(T, Bm, [[sC + L + 0.3, e], [e, e], [e, -e], [-e, -e], [-e, e], [sC - L - 0.3, e]], 1.9, k);
            } else {
              const sp = rancho(T, Bm, sC, tF, L, Wd, k, aP, true);
              // otra familia: un rancho más que da a la calle de al lado (en la mitad del solar lejos de la calle del frente)
              if (hz(k, 112) < 0.6) {
                const ang2 = porU ? (sl.sgv > 0 ? 0 : Math.PI) : (sl.sgu > 0 ? -Math.PI / 2 : Math.PI / 2), B2 = marco(sl.su, sl.sv, ang2);
                const lejos = (Math.cos(ang2) * -Math.sin(ang) + Math.sin(ang2) * Math.cos(ang)) > 0 ? -1 : 1;
                const L2 = 2.4 + 1.0 * hz(k, 113), W2d = 1.7 + 0.4 * hz(k, 114), s2 = lejos * (3 + (e - L2 - 8) * hz(k, 115)), t2 = e - 3.5 - 2 * hz(k, 116);
                patio(T, B2, s2 - L2 - 3, s2 + L2 + 3, t2 - 2 * W2d - 4, e - 0.5, cPatio.clone().multiplyScalar(0.9 + 0.1 * hz(k, 117)));
                rancho(T, B2, s2, t2, L2, W2d, k + 5003, aP, hz(k, 118) < 0.5);
              }
              // cerca de postes a las dos calles, con su entrada frente a la puerta
              cercaS([-e, e], [sp - 1.6, e]); cercaS([sp + 1.6, e], [e, e]);
              cercaS([sCalle * e, e], [sCalle * e, -e]);
              if (PI && hz(k, 119) < 0.55) milpa(T.solido, Bm, -e + 1.5, -e + 1.5 + (2 * e - 3) * (0.45 + 0.3 * hz(k, 120)), -e + 1.5, -e + 9 + 4 * hz(k, 121), k + 7);
              if (sl.fam !== undefined) {                                        // su familia: en el patio del frente, del lado de la calle de al lado
                const fs = sCalle * 0.55 * e, ft = 0.35 * e, [fu, fv] = Bm.L2(fs, ft), [gu, gv] = Bm.L2(fs, ft + 1);
                const act = actFam(sl.fam, false);
                familias.push({ f: sl.fam, u: fu, v: fv, du: gu - fu, dv: gv - fv, aP, act });
                if (ASI > 0) { const [ru, rv] = Bm.L2(sC, tC); asiR.push({ u: ru, v: rv, ang: ang + 0.35 * (hz(k, 185) - 0.5), L: 2.3 + 0.8 * hz(k, 186), Wd: 1.7 + 0.3 * hz(k, 187), k: k + 9001 }); }
                if (act === "fogon") {                                           // el fogón: tres piedras, leña y su humo (de noche, la brasa)
                  const T = ASI > 0 ? asA : trozos[sl.ch], aF = ASI > 0 ? -1 : aP;    // con asiento, el fogón ya arde antes de poblar
                  const z = 0.5 * Math.min(TG, 4);
                  for (let q = 0; q < 3; q++) { const a = q * TAU / 3 + hz(k, 174), ss = fs + Math.cos(a) * 0.42 * z, tt = ft + Math.sin(a) * 0.42 * z;
                    bloque(T.solido, Bm, ss - 0.17 * z, ss + 0.17 * z, tt - 0.15 * z, tt + 0.15 * z, -0.02, 0.26 * z, cPiedra.clone().multiplyScalar(0.8 + 0.15 * hz(k + q, 175))); }
                  bloque(T.solido, Bm, fs - 0.5 * z, fs + 0.5 * z, ft - 0.06 * z, ft + 0.06 * z, 0, 0.1 * z, cMadera.clone().multiplyScalar(0.7));
                  bloque(T.solido, Bm, fs - 0.06 * z, fs + 0.06 * z, ft - 0.45 * z, ft + 0.45 * z, 0.08 * z, 0.17 * z, cMadera.clone().multiplyScalar(0.8));
                  bloque(T.solido, Bm, fs - 0.16 * z, fs + 0.16 * z, ft - 0.16 * z, ft + 0.16 * z, 0.05 * z, 0.16 * z, cTeja.clone().lerp(cLuz, 0.3));
                  humos.push({ P: F(fs, ft, 0.6 * z), f: hz(k, 176), a: aF });
                  if (noche) brillos.push({ P: F(fs, ft, 0.35 * z), a: aF });
                }
              }
              if (hz(k, 103) < 0.45 && enLote.length < 40) enLote.push({ u: Bm.L2(sp + 1.2, tF + 1.4)[0], v: Bm.L2(sp + 1.2, tF + 1.4)[1], du: Bm.L2(0, 1)[0] - Bm.L2(0, 0)[0], dv: Bm.L2(0, 1)[1] - Bm.L2(0, 0)[1], aP, pose: hz(k, 104) < 0.3 ? "cuclillas" : "de_pie", holgura: Math.max(0, e - tF - 2.6) });
            }
            if (hz(k, 105) < 0.45) arbol(T.solido, ...Bm.L2((hz(k, 106) - 0.5) * 20, -e + 6), k, 0.65);
          } else if (sl.tipo === "milpa") {                                      // PI: la milpa ya sembrada, con su orilla de postes
            patio(T, Bm, -e + 0.5, e - 0.5, -e + 0.5, e - 0.5, cTierra.clone().lerp(cPotrero, 0.35).multiplyScalar(0.9 + 0.1 * hz(k, 108)));
            milpa(T.solido, Bm, -e + 1.5, e - 1.5, -e + 1.5, e - 1.5, k);
            cercaS([-e, e], [e, e]); cercaS([sCalle * e, e], [sCalle * e, -e]);
          } else if (sl.tipo === "vacio") {
            patio(T, Bm, -e + 1, e - 1, -e + 1, e - 1, cVacio.clone().multiplyScalar(0.92 + 0.12 * hz(k, 107)));
            cercaS([-e, e], [e, e]); cercaS([sCalle * e, e], [sCalle * e, -e]);
          } else {                                                               // potrero: pasto más oscuro, cercado
            patio(T, Bm, -e + 0.5, e - 0.5, -e + 0.5, e - 0.5, cPotrero.clone().multiplyScalar(0.92 + 0.1 * hz(k, 108)));
            cercaS([-e, e], [e, e]); cercaS([sCalle * e, e], [sCalle * e, -e]); cercaS([-e, -e], [e, -e]);
            if (hz(k, 109) < 0.5) arbol(T.solido, ...Bm.L2((hz(k, 110) - 0.5) * 24, (hz(k, 111) - 0.5) * 24), k + 1, 0.8);
          }
          for (const kk of ks) if (T[kk].pos.length / 3 > d0[kk]) malla.marcarGrupo(T[kk], d0[kk], sl.g);
        }
        // ---- PI · el asiento: cada cosa (o cada mata y su tierra) va en el grupo de la regla que la quita (asiG[g]); grupo 0 = se queda
        const asiG = [null], asiK = {};
        const reglaAsi = (u, v, r = 0) => {
          for (const ln of lineas) {                                               // bajo una calle: la quita la tinta al pasar
            const a = calle(ln.k), [d, x] = ln.eje === "ns" ? [u - a, v] : [v - a, u];
            if (Math.abs(d) < CW / 2 + r && x > A0 - r && x < A1 + r) return { c: "calle", s: sDe(ln, clamp(x, A0, A1)) };
          }
          if (Math.abs(u) < HP + r && Math.abs(v) < HP + r) return { c: "plaza", s: 0.03 + 0.85 * Math.max(Math.abs(u), Math.abs(v)) / HP };
          const i = Math.floor((u + CW / 2) / PASO), j = Math.floor((v + CW / 2) / PASO);
          if (i === 1 && j === 0) return { c: "edif", s: 0 };
          if (i === -1 && j === 1) return { c: "edif", s: 0.64 };
          const sl = solares.find((q) => Math.abs(u - q.su) <= sw / 2 && Math.abs(v - q.sv) <= sw / 2);
          return sl ? { c: "solar", s: sl.g } : null;
        };
        const grupoAsi = (R) => {
          if (!R) return 0;
          const key = R.c + (R.c === "calle" ? Math.round(R.s * 500) : R.c === "plaza" ? Math.round(R.s * 40) : R.s);
          if (asiK[key] === undefined) { if (asiG.length > 126) return asiG.length - 1; asiK[key] = asiG.length; asiG.push(R); }
          return asiK[key];
        };
        const marcaAsi = (d0, g) => { for (const kk in asA) if (asA[kk].pos.length / 3 > d0[kk]) malla.marcarGrupo(asA[kk], d0[kk], g); };
        const cuentaAsi = () => { const d0 = {}; for (const kk in asA) d0[kk] = asA[kk].pos.length / 3; return d0; };
        if (ASI > 0) {
          const ent = caminos.length ? caminos[0][caminos[0].length - 1] : [0, lo];
          const ocup = asiR.map((q) => ({ u: q.u, v: q.v, r: q.L + 4 }));
          const libreA = (u, v, r) => u - r > V0 + 30 && u + r < V1 - 30 && v - r > V0 + 30 && v + r < V1 - 30 && dBar(u, v) > WB + 12 + r &&
            caminos.every((cm) => dPol(u, v, cm) > 4 + r) && Math.hypot(u, v) > 18 + r && ocup.every((q) => Math.hypot(q.u - u, q.v - v) > q.r + r + 3);
          const sitio = (n, k0, cerca, rMin, rMax, r) => {                       // n sitios libres alrededor de `cerca` ([u, v])
            const out = [];
            for (let i = 0; i < 160 && out.length < n; i++) {
              const a = TAU * hz(k0 + i, 190), d = rMin + (rMax - rMin) * Math.sqrt(hz(k0 + i, 191)), u = cerca[0] + d * Math.cos(a), v = cerca[1] + d * Math.sin(a);
              if (!libreA(u, v, r)) continue;
              ocup.push({ u, v, r }); out.push({ u, v, k: k0 + i });
            }
            return out;
          };
          // los ranchos viejos: el de cada familia (donde después brota su solar), otros alrededor de la plaza y junto a la entrada
          const ranchosA = asiR.slice();
          for (const q of sitio(Math.round(4 + 14 * ASI), 4000, [0, 0], 0.3 * HP, 2.1 * HP, 7).concat(sitio(Math.round(2 + 4 * ASI), 4300, ent, 14, 75, 7)))
            ranchosA.push({ u: q.u, v: q.v, ang: TAU * hz(q.k, 192), L: 2.3 + 1.0 * hz(q.k, 193), Wd: 1.7 + 0.4 * hz(q.k, 194), k: q.k });
          for (const q of ranchosA) {
            const d0 = cuentaAsi(), Bm = marco(q.u, q.v, q.ang), nb = brillos.length, nh = humos.length;
            patio(asA, Bm, -q.L - 3, q.L + 3, -q.Wd - 2.5, q.Wd + 4.5, cPatio.clone().lerp(cPasto, 0.25).multiplyScalar(0.92 + 0.1 * hz(q.k, 195)));
            rancho(asA, Bm, 0, q.Wd, q.L, q.Wd, q.k, -1, false);
            brillos.length = nb; humos.length = nh;                              // su puerta encendida va en la malla (se hunde con él)
            if (hz(q.k, 196) < 0.5) arbol(asA.solido, ...Bm.L2((hz(q.k, 197) < 0.5 ? -1 : 1) * (q.L + 5), -q.Wd - 3), q.k, 0.6);
            marcaAsi(d0, grupoAsi(reglaAsi(q.u, q.v, q.L + 1)));
          }
          // la milpa sembrada: parcelas sin orden de calles; cada mata (con su tierra) se va con lo que la quite
          const parcelas = sitio(Math.round(4 + 10 * ASI), 4600, [0, 0], 0.5 * HP, 2.7 * HP, 16).concat(sitio(Math.round(2 + 3 * ASI), 4900, ent, 22, 95, 15));
          const cTierraM = cTierra.clone().lerp(cPotrero, 0.3);
          for (const q of parcelas) {
            const Bm = marco(q.u, q.v, TAU * hz(q.k, 198)), ls = 10 + 6 * hz(q.k, 199), lt = 7 + 4 * hz(q.k, 200), ds = 1.9, dt = 2.1;
            const col = cTierraM.clone().multiplyScalar(0.88 + 0.12 * hz(q.k, 201));
            let n = 0;
            for (let t = -lt; t < lt - 0.1; t += dt) for (let s = -ls; s < ls - 0.1; s += ds) {
              const [u, v] = Bm.L2(s + ds / 2, t + dt / 2), d0 = cuentaAsi(), F = Bm.F;
              cara(asA.suelo, [F(s, t, 0.04), F(s + ds, t, 0.04), F(s + ds, t + dt, 0.04), F(s, t + dt, 0.04)], col.clone().multiplyScalar(0.96 + 0.06 * hz(q.k * 31 + n, 202)), null);
              if (hz(q.k * 37 + n, 203) > 0.06) milpa(asA.solido, Bm, s, s + ds, t, t + dt, q.k * 41 + n, ds, dt);
              marcaAsi(d0, grupoAsi(reglaAsi(u, v, 0.4)));
              n++;
            }
          }
        }
        if (PI) {                                                                // milpas en el valle, cerca del pueblo
          let n = 0;
          for (let i = 0; i < 80 && n < 9; i++) {
            const lado = Math.floor(hz(i, 165) * 4), a = lo + (hi - lo) * (0.1 + 0.8 * hz(i, 166)), dd = 40 + 110 * hz(i, 167);
            const [u, v] = lado === 0 ? [hi + dd, a] : lado === 1 ? [a, hi + dd] : lado === 2 ? [lo - dd, a] : [a, lo - dd];
            if (dBar(u, v) < WB + 30 || caminos.some((cm) => dPol(u, v, cm) < 30)) continue;
            milpa(veg, marco(u, v, 0), -18, 18, -13, 13, 3000 + i, 2.0, 2.3); n++;
          }
        }
        const matPob = {
          suelo: malla.material({ desfase: 3, grupos: GP }), muros: malla.material({ grupos: GP, lejos: 0.3 }), techos: malla.material({ grupos: GP, lejos: 0.3 }),
          solido: malla.material({ desfase: 1, grupos: GP }), huecos: malla.material({ desfase: 2, grupos: GP }), focos: malla.material({ desfase: 3, grupos: GP, luz: true }) };
        for (const kk in matPob) mats.push(matPob[kk]);
        const ORD = { suelo: 2, muros: 3, techos: 3, solido: 3, huecos: 3, focos: 4 };
        const mallasTrozo = trozos.map((T) => Object.keys(T).map((kk) => {
          if (!T[kk].idx.length) return null;
          const m = new THREE.Mesh(malla.geometria(T[kk]), matPob[kk]); m.frustumCulled = false; m.renderOrder = ORD[kk]; scene.add(m); return m;
        }).filter(Boolean));
        // el asiento: sus mallas con un grupo por regla (se hunden como los solares)
        const NGA = Math.max(1, asiG.length - 1), matAsi = {};
        if (ASI > 0) for (const kk in asA) {
          if (!asA[kk].idx.length) continue;
          const op = { suelo: { desfase: 3 }, muros: { lejos: 0.3 }, techos: { lejos: 0.3 }, solido: { desfase: 1 }, huecos: { desfase: 2 }, focos: { desfase: 3, luz: true } }[kk];
          const mat = malla.material(Object.assign({ grupos: NGA }, op)); mats.push(mat); matAsi[kk] = mat;
          const m = new THREE.Mesh(malla.geometria(asA[kk]), mat); m.frustumCulled = false; m.renderOrder = ORD[kk]; scene.add(m);
        }

        // ================= las mallas fijas
        mk(suelo, { desfase: 1, textura: 0.5 }, 2);
        mk(sendas, { desfase: 2 }, 2);
        mk(agua, { desfase: 2 }, 2);
        mk(cercas, {}, 3);
        mk(veg, {}, 3);
        const matCalles = ponerRev(calles, 1, 2), matEstacas = ponerRev(estacas, 0, 3), matPlazas = ponerRev(plazas, 2, 2);

        // ================= lo que se mueve en shaders: el brillo de las luces (tiembla) y el humo de los fogones
        const uPx = { value: 1 }, uT = { value: 0 }, uPob = { value: 1 }, uEdi = { value: [1, 1, 1, 1] };
        if (brillos.length) {
          const g = new THREE.BufferGeometry(), pos = new Float32Array(brillos.length * 3), fa = new Float32Array(brillos.length * 2);
          brillos.forEach((b, i) => { pos.set(b.P, i * 3); fa[i * 2] = hz(i, 140); fa[i * 2 + 1] = b.a; });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 2));
          const mB = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uPob, uEdi: { value: new THREE.Vector4(1, 1, 1, 1) }, uTam: { value: 4.4 * M }, cA: { value: cLuz.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx, uTam, uT, uPob; uniform vec4 uEdi; attribute vec2 aF; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
              " float on = aF.y > -1.5 ? step(aF.y, uPob) : (aF.y > -2.5 ? uEdi.x : aF.y > -3.5 ? uEdi.y : aF.y > -4.5 ? uEdi.z : uEdi.w);" +
              " gl_PointSize = on * clamp(uTam * uPx / max(1e-3, -mv.z), 1.5, 34.0); vA = on * (0.8 + 0.12 * sin(uT * 7.3 + aF.x * 40.0) + 0.08 * sin(uT * 2.9 + aF.x * 17.0)); }",
            fragmentShader: sRGB + "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0 || vA < 0.01) discard; float a = 0.5 * vA * exp(-r * r * 4.5); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          const m = new THREE.Points(g, mB); m.frustumCulled = false; m.renderOrder = 9; scene.add(m);
          uEdi.mat = mB;
        }
        if (humos.length) {
          const NPh = 8, g = new THREE.BufferGeometry(), pos = new Float32Array(humos.length * NPh * 3), fa = new Float32Array(humos.length * NPh * 3);
          humos.forEach((h, i) => { for (let j = 0; j < NPh; j++) { pos.set(h.P, (i * NPh + j) * 3); fa.set([h.f, j / NPh, h.a], (i * NPh + j) * 3); } });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 3));
          const vi = D2(Math.cos(2.2), Math.sin(2.2));
          const mH = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uPob, uM: { value: M }, uV: { value: new THREE.Vector2(vi[0], -vi[1]) }, cA: { value: cHumo.clone() }, uK: { value: noche ? 0.14 : 0.4 } },
            transparent: true, depthWrite: false,
            vertexShader: "uniform float uPx, uT, uM, uPob; uniform vec2 uV; attribute vec3 aF; varying float vA; void main(){ float on = step(aF.z, uPob); float a = fract(uT / 7.0 + aF.x + aF.y); vec3 p = position + vec3(uV.x * a * a * 5.0, a * 8.0, uV.y * a * a * 5.0) * uM; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = on * clamp((0.6 + 2.6 * a) * uM * uPx / max(1e-3, -mv.z), 1.0, 70.0); vA = on * (1.0 - a) * smoothstep(0.0, 0.12, a); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * vA * exp(-r * r * 2.6); if (a < 0.004) discard; gl_FragColor = vec4(srgb(cA), a); }" });
          const m = new THREE.Points(g, mH); m.frustumCulled = false; m.renderOrder = 8; scene.add(m);
        }
        // el cordel de los medidores: una cinta de dos puntos que se rehace cada cuadro (función de t)
        const cordel = (() => {
          const pts = [{ v: new THREE.Vector3(0, 0, 0), s: 0, salto: false }, { v: new THREE.Vector3(1, 0, 0), s: 1, salto: true }];
          const mat = new THREE.ShaderMaterial({ uniforms: { ...ctx.uComun(), uAncho: { value: 1.2 }, cColor: { value: lin(COL.costa).lerp(tonos.arena, 0.3) }, cPunta: { value: cLuz.clone() },
            uAlfa: { value: 0.95 }, uDib: { value: 2 }, uFade: { value: 1 }, uPunta: { value: 0 } }, vertexShader: ctx.VERT_CINTA, fragmentShader: FRAG_TINTA, transparent: true, depthWrite: false });
          const m = new THREE.Mesh(ctx.geoCinta(pts), mat); m.frustumCulled = false; m.renderOrder = 9; m.visible = false; scene.add(m);
          ctx.registrarCinta(mat, 1.2 * Math.min(2, Math.sqrt(TG)), 0.95);
          return m;
        })();

        // ================= los animales: mula con su carga y carreta de bueyes (patas y ruedas, función de lo recorrido)
        const T3 = (x, y, z) => [x * M, y * M, z * M];
        const matAn = malla.material(); mats.push(matAn);
        const pata = (largo, rr, col) => { const a = malla.nueva(); tubo(a, T3(0, 0.05, 0), T3(0, -largo + 0.08, 0), rr * M, 6, col); tubo(a, T3(0, -largo + 0.1, 0), T3(0, -largo, 0), rr * 1.25 * M, 6, cHueco); return malla.geometria(a); };
        const conPatas = (g, geoP, caderas) => caderas.map(([x, y, z, f]) => { const m = new THREE.Mesh(geoP, matAn); m.frustumCulled = false; m.renderOrder = 5; m.position.set(...T3(x, y, z)); g.add(m); return { m, f }; });
        const geoPataMula = pata(0.97, 0.055, cMula), geoPataBuey = pata(1.0, 0.085, cBuey);
        const mulaCuerpo = (() => {
          const a = malla.nueva();
          gema(a, ico1, T3(0, 1.05, 0), 0.72 * M, 0.3 * M, 0.25 * M, 0, cMula, 0.1);
          tubo(a, T3(0.52, 1.12, 0), T3(0.86, 1.5, 0), 0.13 * M, 8, cMula);
          gema(a, ico1, T3(1.0, 1.42, 0), 0.27 * M, 0.12 * M, 0.11 * M, 0, cMula, 0.1);
          tubo(a, T3(-0.7, 1.14, 0), T3(-0.84, 0.62, 0), 0.035 * M, 5, cMula.clone().multiplyScalar(0.6));
          for (const z of [-0.4, 0.4]) gema(a, ico1, T3(0, 1.06, z), 0.36 * M, 0.25 * M, 0.14 * M, 0, cSaco, 0.12);
          gema(a, ico1, T3(0, 1.5, 0), 0.32 * M, 0.17 * M, 0.24 * M, 0, cCana.clone().multiplyScalar(1.05), 0.12);
          // la madera de la carga: tres vigas atadas a lo largo, más largas que la mula (se leen de lejos), y dos amarras
          for (const [z, y] of [[-0.13, 1.66], [0.13, 1.66], [0, 1.8]]) tubo(a, T3(-1.05, y, z), T3(1.0, y + 0.03, z), 0.085 * M, 7, (z === 0 ? cTabla : cMadera).clone().multiplyScalar(1.08));
          for (const x of [-0.4, 0.4]) tubo(a, T3(x, 1.56, -0.24), T3(x, 1.56, 0.24), 0.03 * M, 4, cSaco.clone().multiplyScalar(0.7));
          return malla.geometria(a);
        })();
        const carretaCuerpo = (() => {
          const a = malla.nueva();
          for (const z of [-0.58, 0.58]) {
            gema(a, ico1, T3(0, 1.15, z), 1.0 * M, 0.42 * M, 0.36 * M, 0, cBuey.clone().multiplyScalar(z > 0 ? 1 : 0.9), 0.1);
            tubo(a, T3(0.75, 1.32, z), T3(1.12, 1.18, z), 0.22 * M, 8, cBuey);
            gema(a, ico1, T3(1.3, 1.02, z), 0.3 * M, 0.17 * M, 0.15 * M, 0, cBuey.clone().multiplyScalar(0.85), 0.1);
          }
          tubo(a, T3(1.18, 1.3, -1.05), T3(1.18, 1.3, 1.05), 0.07 * M, 6, cMadera);
          tubo(a, T3(1.15, 1.22, 0), T3(-1.65, 0.95, 0), 0.06 * M, 6, cMadera);
          const x0 = -4.45, x1 = -1.6, zw = 0.75, yb = 0.95;
          cara(a, [T3(x0, yb + 0.1, -zw), T3(x1, yb + 0.1, -zw), T3(x1, yb + 0.1, zw), T3(x0, yb + 0.1, zw)], cTabla, UP);
          for (const z of [-zw, zw]) { for (let x = x0 + 0.1; x <= x1 - 0.05; x += 0.45) tubo(a, T3(x, yb + 0.1, z), T3(x, yb + 0.72, z), 0.03 * M, 4, cMadera); tubo(a, T3(x0, yb + 0.72, z), T3(x1, yb + 0.72, z), 0.035 * M, 4, cMadera); }
          tubo(a, T3(-3.0, 0.65, -0.95), T3(-3.0, 0.65, 0.95), 0.06 * M, 6, cMadera);
          for (let i = 0; i < 6; i++) gema(a, ico1, T3(x0 + 0.5 + (i % 3) * 0.85, yb + 0.35 + 0.22 * Math.floor(i / 3), (i % 2 ? 0.3 : -0.3)), 0.38 * M, 0.2 * M, 0.26 * M, hz(i, 62), cSaco.clone().multiplyScalar(0.85 + 0.2 * hz(i, 63)), 0.12);
          return malla.geometria(a);
        })();
        const geoRueda = (() => {
          const a = malla.nueva(), R = 0.65, w = 0.06, n = 16;
          for (let i = 0; i < n; i++) {
            const a0 = TAU * i / n, a1 = TAU * (i + 1) / n, P = (an, z) => T3(R * Math.cos(an), R * Math.sin(an), z);
            cara(a, [P(a0, -w), P(a1, -w), P(a1, w), P(a0, w)], cMadera.clone().multiplyScalar(0.8), [Math.cos((a0 + a1) / 2), Math.sin((a0 + a1) / 2), 0]);
            for (const z of [-w, w]) cara(a, [T3(0, 0, z), P(a0, z), P(a1, z), P(a1, z)], cTabla.clone().multiplyScalar(0.85 + 0.12 * (Math.floor(i / 2) % 2)), [0, 0, z]);
          }
          return malla.geometria(a);
        })();
        // ================= la FILA de «poblar»: por cada camino, una columna (vecinos, la mitad con bulto; mulas cargadas con su
        // arriero; carretas con su boyero) que en el PRIMER instante de la fase ya cruza el borde por la entrada: la cabeza adentro,
        // la cola en el camino y, más atrás, fuera del valle, los que todavía no llegan (salen por la orilla). Todos al mismo paso;
        // adentro, cada quien dobla por una calle transversal (las de antes de la plaza, a uno u otro lado) y se queda de pie; un
        // buen rato después entra a su solar (se encoge) y vuelve a salir por la orilla del valle, al final de su columna (un solo
        // ciclo por columna: nadie se encima). Posición = función de t, desde el primer evento «poblar» (sin él, desde 0).
        const AF = [[1, 0], [0, 1], [-1, 0], [0, -1]];
        const rutas = caminos.map((cm, i) => {
          const lado = i === 0 ? (lb + 2) % 4 : (lb + 1) % 4, [ox, oy] = AF[lado], fin = cm[cm.length - 1];
          const desdeLo = lado === 2 || lado === 3, prof = [];          // las transversales antes de la calle de la plaza: su distancia al borde
          for (let m = 0; m < N && prof.length < 4; m++) {
            const cc = calle(desdeLo ? m : N - 1 - m);
            if (Math.abs(cc) <= (PI ? HP + 1 : PASO / 2 + 1)) break;
            prof.push(desdeLo ? cc - lo : hi - cc);
          }
          if (PI && !prof.length) prof.push((desdeLo ? -HP - lo : hi - HP) - 4);   // sin secundarias de ese lado: hasta la orilla de la plaza
          return { cm, adentro: [-ox, -oy], fin, prof: prof.length ? prof : [CW / 2], qEnt: polil(cm).L };
        });
        // el recorrido de uno: el camino, la calle hacia adentro hasta la transversal mI, la esquina en arco (el desvío lateral no
        // salta) y por la transversal hacia `giro` (±1) hasta `e`
        const rutaFila = (R, mI, giro, e) => {
          const [ax, ay] = R.adentro, D = R.prof[Math.min(mI, R.prof.length - 1)], rf = Math.min(6, D * 0.5);
          const gx = -ay * giro, gy = ax * giro, cx = R.fin[0] + ax * D, cy = R.fin[1] + ay * D, ox = cx - ax * rf + gx * rf, oy = cy - ay * rf + gy * rf;
          const pts = R.cm.slice();
          for (let k = 0; k <= 4; k++) { const th = k / 4 * Math.PI / 2, cs = Math.cos(th), sn = Math.sin(th); pts.push([ox - gx * rf * cs + ax * rf * sn, oy - gy * rf * cs + ay * rf * sn]); }
          const ee = Math.max(e, rf + 2);
          pts.push([cx + gx * ee, cy + gy * ee]);
          return polil(pts);
        };
        const convoy = [];
        if (rutas.length) {
          for (let i = 0; i < (PI ? 0 : clamp(p.mulas | 0, 0, 4)); i++) {
            const g = new THREE.Group(), mb = new THREE.Mesh(mulaCuerpo, matAn); mb.frustumCulled = false; mb.renderOrder = 5; g.add(mb); scene.add(g);
            const patas = conPatas(g, geoPataMula, [[0.48, 0.97, -0.14, 0], [0.48, 0.97, 0.14, Math.PI], [-0.5, 0.97, -0.14, Math.PI], [-0.5, 0.97, 0.14, 0]]);
            convoy.push({ tipo: "mula", g, patas, ruedas: [], r: i % rutas.length, paso: 1.3, A: 0.38, fase: hz(i, 122) * TAU, hueco: 7.5, sl: 2.7, sw: 1.3, sx: 0 });
          }
          for (let i = 0; i < (PI ? 0 : clamp(p.carretas | 0, 0, 3)); i++) {
            const g = new THREE.Group(), mb = new THREE.Mesh(carretaCuerpo, matAn); mb.frustumCulled = false; mb.renderOrder = 5; g.add(mb); scene.add(g);
            const cad = []; for (const z of [-0.58, 0.58]) cad.push([0.65, 1.0, z - 0.2, 0], [0.65, 1.0, z + 0.2, Math.PI], [-0.68, 1.0, z - 0.2, Math.PI], [-0.68, 1.0, z + 0.2, 0]);
            const patas = conPatas(g, geoPataBuey, cad);
            const ruedas = [-0.95, 0.95].map((z) => { const m = new THREE.Mesh(geoRueda, matAn); m.frustumCulled = false; m.renderOrder = 5; m.position.set(...T3(-3.0, 0.65, z)); g.add(m); return m; });
            convoy.push({ tipo: "carreta", g, patas, ruedas, r: (i + 1) % rutas.length, paso: 1.7, A: 0.26, fase: hz(i, 125) * TAU, hueco: 12, sl: 6.6, sw: 2.6, sx: -1.6 });
          }
        }
        const nPer = clamp(p.personas | 0, 0, 80), nLote = Math.min(enLote.length, Math.round(nPer * (1 - clamp(p.llegan === undefined || p.llegan === null ? 0.65 : +p.llegan, 0, 1)))), nVec = rutas.length ? nPer - nLote : 0;
        const vecs = [];
        for (let i = 0; i < nVec; i++) vecs.push({ q: "vec", r: i % rutas.length, lat: (hz(i, 129) < 0.5 ? -1 : 1) * (0.5 + 1.1 * hz(i, 130)), bulto: i % 2 === 0, hueco: 4.5 + 2.5 * hz(i, 131) });
        rutas.forEach((R, r) => {
          // la columna de este camino: sus vecinos con las mulas y carretas repartidas entre ellos
          const W = vecs.filter((m) => m.r === r), C = convoy.filter((m) => m.r === r), col = [];
          let ci = 0;
          W.forEach((m, j) => { while (ci < C.length && j >= Math.round((ci + 1) * W.length / (C.length + 1))) col.push(C[ci++]); col.push(m); });
          while (ci < C.length) col.push(C[ci++]);
          if (!col.length) return;
          // adónde va cada quien: la transversal y el lado van rotando; quien llega antes llega más lejos (nadie atraviesa a otro)
          const combos = [[1, 1], [1, -1], [2, 1], [2, -1], [0, 1], [0, -1], [3, 1], [3, -1]].filter(([mI]) => mI < R.prof.length);
          const nC = combos.length, filas = Math.ceil(col.length / nC), v = 1.1 * TG;
          let off = 0;
          col.forEach((m, n) => {
            const [mI, giro] = combos[n % nC], fl = Math.floor(n / nC);
            m.ru = rutaFila(R, mI, giro, 8 + (filas - 1 - fl) * 7 * TG + 3 * hz(n + 50 * r, 132) + (m.tipo === "carreta" ? 4.5 * TG : 0));
            m.off = off; off += m.hueco * TG; m.v = v; m.n = n;
          });
          const Lmax = Math.max(...col.map((m) => m.ru.L)), dentro = Math.min(0.3 * off, R.prof[Math.min(1, R.prof.length - 1)] - 8);
          const Q = Math.max(Lmax + v * 40, off * 1.15 + Lmax * 0.25);
          col.forEach((m) => { m.q0 = R.qEnt + Math.max(0, dentro) - m.off; m.Q = Q; });
        });
        // ================= la gente: los medidores, los vecinos que entran (la mitad con bulto), los arrieros y los que están en su solar
        const gente = [];
        const nMed = PI ? 0 : clamp(p.medidores | 0, 0, 3);
        for (let i = 0; i < nMed; i++) gente.push({ q: "med", atras: [0, 16, 27][i], lat: [0.6, 0.6, -1.4][i] * Math.min(TG, 2.5) });
        for (let i = 0; i < nLote; i++) {
          const L = enLote[Math.floor(i * enLote.length / Math.max(1, nLote))], h = Math.min(1.4 * (TG - 1), L.holgura);   // más grande, un paso hacia la calle
          gente.push({ q: "lote", ...L, u: L.u + L.du * h, v: L.v + L.dv * h });
        }
        for (const m of vecs) if (m.ru) gente.push(m);
        convoy.forEach((it) => { if (it.ru) gente.push({ q: "arr", it, lat: (it.tipo === "carreta" ? 1.35 : 0.95) * TG, ade: (it.tipo === "carreta" ? 0.6 : 1.0) * TG }); });
        // PI: los frailes (hábito sobrio, sin rotular la orden): uno rodea la cruz de la plaza, otro espera en la puerta del atrio,
        // otro va y viene entre la plaza y el atrio, otro frente al convento
        if (PI) {
          const e = h2 - 1.5, sC = -e + 11.5, xA = 1.5 * PASO - (e + 2.5), yA = 0.5 * PASO + sC;
          for (let i = 0; i < clamp(p.frailes === undefined || p.frailes === null ? 2 : p.frailes | 0, 0, 4); i++)
            gente.push({ q: "fraile", modo: ["ronda", "atrio", "va", "convento"][i], f: hz(i, 168), xA, yA, xC: 1.5 * PASO - (e + 2.5), yC: 0.5 * PASO + sC + 6.5 + 12 });
        }
        // PI · las familias: las de la plaza (alrededor de la cruz, lejos del paso del fraile) y las de los solares; cada una de
        // 3–5 (j = 0 mujer, 1 hombre, los demás niños: 0.62 de alto), en un corro o en fila, mirando a su centro o a la calle
        if (nFamP > 0) {
          const ANG = [225, 135, 315, 52];
          for (let i = 0; i < nFamP; i++) {
            const a = (ANG[i] + 14 * (hz(i, 177) - 0.5)) * Math.PI / 180, R = HP * (0.46 + 0.1 * hz(i, 178));
            familias.push({ f: nFamS + i, u: R * Math.cos(a), v: R * Math.sin(a), du: -Math.cos(a), dv: -Math.sin(a), aP: 0.01 + 0.025 * i, act: actFam(nFamS + i, true), plaza: true });
          }
        }
        familias.sort((x, y) => x.f - y.f);
        for (const F of familias) {
          const n = 3 + Math.floor(3 * hz(F.f, 172)), l = Math.hypot(F.du, F.dv) || 1, ex = F.du / l, ey = F.dv / l, a0 = Math.atan2(ey, ex) + Math.PI;
          for (let j = 0; j < n; j++) {
            const nino = j >= 2, m = { q: "fam", F, j, n, esc: nino ? 0.6 + 0.08 * hz(F.f * 7 + j, 179) : 1, tipoP: j === 0 ? "mujer" : j === 1 ? "persona" : (hz(F.f * 7 + j, 173) < 0.5 ? "mujer" : "persona") };
            if (F.act === "pie") {                                           // en fila, de cara a la calle (los niños delante)
              const o = (j - (n - 1) / 2) * 0.95;
              m.ou = -ey * o + ex * (nino ? 0.5 : 0); m.ov = ex * o + ey * (nino ? 0.5 : 0); m.mu = ex; m.mv = ey; m.pose = "de_pie";
            } else {
              const a = a0 + j * TAU / n + 0.3 * hz(F.f * 7 + j, 180), Rr = F.act === "fogon" ? (j === 0 ? 0.62 : 1.05) : (nino ? 1.25 : 0.55);
              m.ou = Rr * Math.cos(a); m.ov = Rr * Math.sin(a); m.mu = -Math.cos(a); m.mv = -Math.sin(a);
              m.pose = F.act === "fogon" ? (j === 0 ? "cuclillas" : "de_pie") : (nino ? (hz(F.f * 7 + j, 181) < 0.6 ? "caminar" : "de_pie") : (j === 0 ? "hablar" : "gesticular"));
              m.ronda = m.pose === "caminar"; m.a = a;
            }
            gente.push(m);
          }
        }
        const est = { mov: false };
        // la ropa: con figuras agrandadas, clara (manta, cal, arena) para que la silueta se lea sobre el pasto y la tierra
        const cManta = tonos.muro.clone().lerp(tonos.arena, 0.22), cManta2 = tonos.arena.clone().lerp(tonos.muro, 0.45).multiplyScalar(0.94);
        const cHabito = tonos.linea.clone().lerp(lin(COL.tierra_media), 0.3).lerp(tonos.asfalto, 0.25).multiplyScalar(oscuro ? 1.7 : 1.0);
        const opP = { tamano: K * 1.1 * TG, orden: 6, semilla: (p.semilla * 13 + np * 7) % 991,
          color: PI ? (i, vs) => (gente[i].q === "fraile" ? cHabito.clone() : CLARO ? (hz(i, 140) < 0.68 ? cManta : cManta2).clone().lerp(vs[i % vs.length], 0.2 * hz(i, 141)) : vs[(i + p.semilla) % vs.length])
            : CLARO ? (i, vs) => (hz(i, 140) < 0.68 ? cManta : cManta2).clone().lerp(vs[i % vs.length], 0.2 * hz(i, 141)) : undefined,
          pose: (i) => { const g = gente[i]; if (g.q === "med") return est.mov ? (g.atras > 20 ? "cuclillas" : "caminar") : "de_pie"; if (g.q === "lote" || g.q === "fam") return g.pose; return g.anda === false ? "de_pie" : "caminar"; } };
        // PI: familias de mujeres y hombres genéricos (sin traje de un pueblo) y los frailes con el muñeco de siempre
        const flP = !gente.length ? null : PI && MAQ.GENTE ? MAQ.GENTE.flota(ctx, (j) => (gente[j].q === "fam" ? gente[j].tipoP : gente[j].q !== "fraile" && hz(j, 169) < 0.5 ? "mujer" : "persona"), gente.length, opP)
          : ctx.flota("persona", gente.length, opP);
        const geoBulto = (() => { const a = malla.nueva(); gema(a, ico1, [0, 0, 0], 0.24 * M, 0.3 * M, 0.22 * M, 0, cSaco, 0.15); return malla.geometria(a); })();
        gente.forEach((g) => { if (g.bulto) { g.mb = new THREE.Mesh(geoBulto, matAn); g.mb.frustumCulled = false; g.mb.renderOrder = 6; scene.add(g.mb); } });
        // la sombra al pie de cada figura agrandada (la de la gente, solo si el estilo no trae la de contacto del núcleo)
        const somb = (() => {
          const n = CLARO ? gente.length + convoy.length : 0;
          if (!n) return null;
          const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
          const mat = new THREE.ShaderMaterial({ uniforms: { cS: { value: tonos.linea.clone().lerp(tonos.asfalto, 0.3).multiplyScalar(0.35) }, uK: { value: oscuro ? 0.55 : 0.42 } },
            transparent: true, depthWrite: false,
            vertexShader: "varying vec2 vUv; void main(){ vUv = uv; mat4 im = mat4(1.0);\n#ifdef USE_INSTANCING\n im = instanceMatrix;\n#endif\n gl_Position = projectionMatrix * viewMatrix * modelMatrix * im * vec4(position, 1.0); }",
            fragmentShader: sRGB + "uniform vec3 cS; uniform float uK; varying vec2 vUv; void main(){ float r = length((vUv - 0.5) * 2.0); float a = uK * (1.0 - smoothstep(0.25, 1.0, r)); if (a < 0.004) discard; gl_FragColor = vec4(srgb(cS), a); }" });
          const m = new THREE.InstancedMesh(g, mat, n); m.frustumCulled = false; m.renderOrder = 4;
          const cero = new THREE.Matrix4().makeScale(0, 0, 0);
          for (let i = 0; i < n; i++) m.setMatrixAt(i, cero);
          scene.add(m);
          return { m, cero, gente: !((ctx.CFG && ctx.CFG.sombra_contacto) > 0), M4: new THREE.Matrix4(), q: new THREE.Quaternion(), P: new THREE.Vector3(), S: new THREE.Vector3(), Y: new THREE.Vector3(0, 1, 0) };
        })();

        // los eventos «fase» de esta pieza: antes del primero de cada fase, esa fase vale 0 (nada antes de la voz)
        // (el primer segundo de cada fase lo resuelve trazanueva.py → `t0_fases`: la pieza no busca sus eventos en la maqueta)
        const t0 = Object.assign({}, p.t0_fases || {});
        const s = { id: p.id, p, M, K, TG, W2, D2, E, mats, uPx, uT, uPob, uEdi, frentes, mallasTrozo, matPob, matCalles, matEstacas, matPlazas, tinta, tintaP, cordel,
          RUTA, PT, gente, flP, est, convoy, somb, t0, PASO, lo, hi, estado: {}, PI, cruz, matsIgl, cAcento: tonos.acento.clone(), ASI, asiG, matAsi };
        MAQ.TRAZANUEVA.piezas[p.id] = { W2, E, PASO, lo, hi, variante: PI ? "pueblo_indios" : "ciudad", estado: () => Object.assign({}, s.estado) };
        return s;
      });
    },
    en(t, lista, ctx) {
      const { clamp, malla } = ctx;
      for (const s of lista) {
        const p = s.p;
        const fz = (n, par) => {
          if (ctx.faseEscrita && ctx.faseEscrita(s.id, n)) return clamp(+ctx.fase(s.id, n) || 0, 0, 1);
          const a = s.t0[n]; return a !== undefined && t < a ? 0 : clamp(+par, 0, 1);
        };
        const fT = fz("trazar", p.trazado), fP = fz("plazas", p.plazas_marcadas), fE = fz("edificios", p.edificado), fB = fz("poblar", p.poblado);
        s.estado = { trazar: fT, plazas: fP, edificios: fE, poblar: fB };
        if (s.PI) {                                                        // la iglesia en el acento; la cruz sube cuando se marca la plaza
          const fA = fz("acento", p.acento || 0); s.estado.acento = fA;
          for (const m of s.matsIgl) if (m.uniforms.cTinte) { m.uniforms.cTinte.value.copy(s.cAcento); m.uniforms.uTinte.value = 0.55 * fA; }
          if (s.cruz) { const kc = lisa(0.45, 0.95, fP); s.cruz.g.visible = kc > 0.002; s.cruz.g.position.y = -s.cruz.H * s.M * (1 - kc); }
        }
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.35 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        // el trazo: calles, estacas y tinta hasta la fracción fT (la punta brilla mientras se dibuja)
        const dib = fT <= 0 ? -1 : fT >= 1 ? 2 : fT, dibuja = fT > 0 && fT < 1;
        for (const m of [s.matCalles, s.matEstacas]) if (m) { m.uniforms.uDib.value = dib; m.uniforms.uBrillo.value = 1 + 0.35 * kb; }
        if (s.tinta) { const U = s.tinta.mat.uniforms; U.uDib.value = dib; U.uPunta.value = dibuja ? 1 : 0; U.uFade.value = 1 - 0.55 * fB; }
        const dP = fP <= 0 ? -1 : fP >= 1 ? 2 : fP;
        if (s.matPlazas) { s.matPlazas.uniforms.uDib.value = dP; s.matPlazas.uniforms.uBrillo.value = 1 + 0.35 * kb; }
        if (s.tintaP) { const U = s.tintaP.mat.uniforms; U.uDib.value = dP; U.uPunta.value = fP > 0 && fP < 1 ? 1 : 0; U.uFade.value = 1 - 0.5 * fB; }
        // los frentes suben en orden: palacio, ayuntamiento, catedral, portal
        const ke = s.frentes.map((f) => clamp((fE - f.w0) / f.dw, 0, 1));
        s.frentes.forEach((f, i) => { const k = ke[i] * ke[i] * (3 - 2 * ke[i]); f.g.visible = k > 0.002; f.g.position.y = -f.H * s.M * (1 - k); });
        if (s.uEdi.mat) s.uEdi.mat.uniforms.uEdi.value.set(ke[0] >= 0.98 ? 1 : 0, ke[1] >= 0.98 ? 1 : 0, ke[2] >= 0.98 ? 1 : 0, ke[3] >= 0.98 ? 1 : 0);
        // poblar: cada grupo de solares brota en su turno (del centro hacia afuera); un trozo se ve desde que empieza el suyo
        const fg = fB * (GP + WP);
        for (let g = 1; g <= GP; g++) {
          const k = clamp((fg - (g - 1)) / WP, 0, 1), hnd = 9 * s.M * (1 - k * k * (3 - 2 * k));
          for (const kk in s.matPob) malla.hundir(s.matPob[kk], g, hnd);
        }
        s.mallasTrozo.forEach((ms, ch) => { const vis = fg - ch * GPC > 0; for (const m of ms) m.visible = vis; });
        s.uPob.value = fB >= 1 ? 2 : fB;
        // el asiento: cada regla hunde lo suyo (la tinta que pasa, la plaza que se marca, el frente que sube, el solar que brota)
        if (s.ASI > 0) for (let g = 1; g < s.asiG.length; g++) {
          const R = s.asiG[g];
          const k = R.c === "calle" ? lisa(R.s, R.s + 0.01, fT) : R.c === "plaza" ? lisa(R.s - 0.03, R.s + 0.05, fP)
            : R.c === "edif" ? lisa(R.s, R.s + 0.12, fE) : clamp((fg - (R.s - 1)) / WP, 0, 1);
          for (const kk in s.matAsi) malla.hundir(s.matAsi[kk], g, 9 * s.M * k);
        }
        // los medidores en la punta del trazo, con el cordel tendido entre los dos primeros
        s.est.mov = dibuja;
        const qH = fT * s.PT;
        const enR = (q, lat) => { const [u, v, du, dv] = enPol(s.RUTA, q); return [u - dv * lat, v + du * lat, du, dv]; };
        const pos = [];
        // la fila de «poblar»: el reloj corre desde el primer evento «poblar» (sin él, desde 0) y la fase la enciende (nada antes
        // de ella): q en el recorrido de cada quien, si anda y cuánto se ve (sale por la orilla del valle, entra a su solar)
        const TG = s.TG, tau = t - (s.t0.poblar !== undefined && !(s.ASI > 0) ? s.t0.poblar : 0);   // con asiento, la fila anda desde el cuadro 0
        const enFila = (m) => {
          const qv = m.q0 + m.v * tau;
          if (qv < 0) return { q: 0, anda: false, k: 0 };
          const qq = qv % m.Q, L = m.ru.L, fin = m.Q - m.v * 3;
          let q = L, anda = false, k = 1;
          if (qq <= L) { q = qq; anda = true; k = lisa(0, 5 * TG, qq); }
          else if (qq > fin) k = 1 - lisa(0, m.v * 1.2, qq - fin);
          return { q, anda, k: k * (s.ASI > 0 ? 1 : lisa(0, 0.025, fB - 0.0015 * m.n)) };
        };
        const S = s.somb;
        const ponSom = (i, x, y, dx, dy, L, W, k) => {
          if (!S) return;
          if (k <= 0.002) { S.m.setMatrixAt(i, S.cero); return; }
          S.P.set(x, ctx.altura(x, y) + 0.08 * s.M, -y); S.q.setFromAxisAngle(S.Y, Math.atan2(dy, dx)); S.S.set(L * k, 1, W * k);
          S.m.setMatrixAt(i, S.M4.compose(S.P, S.q, S.S));
        };
        // las mulas y las carretas: en su columna, al paso de la gente; llegan, se quedan y el ciclo vuelve a empezar afuera
        const posConv = s.convoy.map((it, j) => {
          if (!it.ru) { it.g.visible = false; return { q: 0, anda: false, k: 0 }; }
          const st = enFila(it), [u, v, du, dv] = enPol(it.ru, st.q), [x, y] = s.W2(u, v), [dx, dy] = s.D2(du, dv);
          it.g.position.set(x, ctx.altura(x, y), -y); it.g.rotation.y = Math.atan2(dy, dx); it.g.visible = st.k > 0.002;
          it.g.scale.setScalar(TG * Math.max(st.k, 1e-3));
          for (const pt of it.patas) pt.m.rotation.z = st.anda ? it.A * Math.sin(TAU * st.q / (it.paso * TG) + pt.f + it.fase) : 0;
          for (const rd of it.ruedas) rd.rotation.z = -st.q / (0.65 * TG);
          const ks = TG * s.M;
          ponSom(s.gente.length + j, x + dx * it.sx * ks * st.k, y + dy * it.sx * ks * st.k, dx, dy, it.sl * ks, it.sw * ks, st.k);
          return st;
        });
        if (s.flP) {
          s.gente.forEach((g, i) => {
            let u, v, du, dv, k = 1, vel = 0;
            if (g.q === "med") {
              [u, v, du, dv] = enR(Math.max(0, qH - g.atras), g.lat); vel = dibuja ? 1.2 : 0;
              if (g.atras === 0) pos[0] = [u, v]; else if (g.atras === 16) pos[1] = [u, v];
            } else if (g.q === "lote") {
              u = g.u; v = g.v; du = g.du; dv = g.dv; k = fB >= g.aP + 0.02 ? 1 : 0;
            } else if (g.q === "fraile") {
              k = lisa(0, 0.04, Math.max(fT, fP));
              if (g.modo === "ronda") {                                    // alrededor de la cruz, despacio
                const a = 0.045 * t + g.f * TAU, R = 9;
                u = R * Math.cos(a); v = R * Math.sin(a); du = -Math.sin(a); dv = Math.cos(a); vel = 0.8; g.anda = true;
              } else if (g.modo === "va") {                                // de la plaza al atrio y de vuelta (ida y vuelta, función de t)
                const L = Math.hypot(g.xA - 14, g.yA - 4), ph = ((0.9 * t / L + g.f) % 2 + 2) % 2, fw = ph < 1, f = fw ? ph : 2 - ph;
                const dx = (g.xA - 14) / L, dy = (g.yA - 4) / L;
                u = 14 + dx * L * f; v = 4 + dy * L * f; du = fw ? dx : -dx; dv = fw ? dy : -dy; vel = 0.9; g.anda = true;
              } else {                                                     // de pie: en la puerta del atrio o frente al convento, mirando a la plaza
                const [xx, yy] = g.modo === "atrio" ? [g.xA, g.yA] : [g.xC, g.yC];
                u = xx; v = yy; du = -1; dv = 0; vel = 0; g.anda = false;
              }
            } else if (g.q === "fam") {                                     // la familia: aparece con su solar (o al empezar «poblar» en la plaza)
              const F = g.F, U = s.TG * 1.1;
              k = (s.ASI > 0 ? 1 : F.plaza ? lisa(F.aP, F.aP + 0.03, fB) : fB >= F.aP + 0.02 ? 1 : 0) * g.esc;   // con asiento, desde el cuadro 0
              if (g.ronda) {                                               // el niño que da vueltas alrededor de los grandes
                const w = 0.55 / g.esc, a = g.a + w * t * (g.j % 2 ? 1 : -1) * 0.5, R = 1.35;
                u = F.u + R * Math.cos(a) * U; v = F.v + R * Math.sin(a) * U;
                du = -Math.sin(a) * (g.j % 2 ? 1 : -1); dv = Math.cos(a) * (g.j % 2 ? 1 : -1); vel = 0.6;
              } else { u = F.u + g.ou * U; v = F.v + g.ov * U; du = g.mu; dv = g.mv; vel = 0; }
            } else if (g.q === "vec") {
              const st = enFila(g);
              g.anda = st.anda;
              [u, v, du, dv] = enPol(g.ru, st.q); u -= dv * g.lat; v += du * g.lat; vel = st.anda ? 1.1 : 0; k = st.k;
            } else {
              const pc = posConv[s.convoy.indexOf(g.it)], [u0, v0, du0, dv0] = enPol(g.it.ru, pc.q + g.ade);
              u = u0 - dv0 * g.lat; v = v0 + du0 * g.lat; du = du0; dv = dv0; g.anda = pc.anda; vel = pc.anda ? 1.1 : 0; k = pc.k;
            }
            const [x, y] = s.W2(u, v), [dx, dy] = s.D2(du, dv), l = Math.hypot(dx, dy) || 1;
            s.flP.poner(i, x, y, dx / l, dy / l, k, 0, vel);
            const kf = 1.1 * TG * s.M;                                     // la escala de una figura (m de la escena por m del objeto)
            if (S && S.gente) ponSom(i, x, y, dx / l, dy / l, 1.25 * kf, 0.85 * kf, k); else if (S) S.m.setMatrixAt(i, S.cero);
            if (g.mb) {
              g.mb.visible = k > 0.002; g.mb.scale.setScalar(TG * Math.max(k, 1e-3));
              const kk = kf * k, bob = g.anda ? 0.03 * Math.abs(Math.sin(t * 6)) : 0, bx = x - dx / l * 0.26 * kk, by = y - dy / l * 0.26 * kk;
              g.mb.position.set(bx, ctx.altura(bx, by) + (1.24 + bob) * kk, -by); g.mb.rotation.y = Math.atan2(dy, dx);
            }
          });
          s.flP.listo();
        }
        if (S) S.m.instanceMatrix.needsUpdate = true;
        // el cordel: de la mano del primero a la del segundo
        const cd = s.cordel;
        cd.visible = dibuja && !!pos[0] && !!pos[1];
        if (cd.visible) {
          const P = pos.slice(0, 2).map(([u, v]) => { const [x, y] = s.W2(u, v); return [x, ctx.altura(x, y) + 1.0 * s.M * s.TG, -y]; });
          const [a, bq] = P, pa = [2 * a[0] - bq[0], 2 * a[1] - bq[1], 2 * a[2] - bq[2]], pb = [2 * bq[0] - a[0], 2 * bq[1] - a[1], 2 * bq[2] - a[2]];
          const G = cd.geometry.attributes;
          G.position.array.set([...a, ...a, ...bq, ...bq]); G.aPrev.array.set([...pa, ...pa, ...a, ...a]); G.aNext.array.set([...bq, ...bq, ...pb, ...pb]);
          G.position.needsUpdate = true; G.aPrev.needsUpdate = true; G.aNext.needsUpdate = true;
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
