// Pieza «pueblovecino» (ficha: pueblovecino.json; reglas: scripts/maqueta_tipos/pueblovecino.py): un pueblo GENÉRICO, sin
// nombre, vecino de una capital, visto de cerca. Centrado en `lugar` (el centro de la plaza) y orientado por `ang` (resuelto:
// rumbo + el lado de la ciudad): en el marco local (u, v), +u apunta a la CIUDAD. METROS × `tamano`. Manzanas de 64 m y
// calles de 10 m; la plaza es la manzana (0, 0), la iglesia la (1, 0) (su fachada mira a la plaza) y el cabildo la (0, 1).
// - EL NÚCLEO (siempre): la plaza de tierra (árboles, puestos, la carreta con sus bueyes, mulas atadas a un palo), la iglesia
//   de fachada blanca (1950: pilastras, remate escalonado y campanario corto; 1763: sencilla, con espadaña y sin torre) con su
//   atrio y la casa cural, y el cabildo con su portal. Alrededor: milpas en surcos (1763: nopales), potreros cercados, una
//   vereda, árboles; un camino de tierra derecho hacia la ciudad, cuyo borde de techos bajos se ve en el horizonte (`ciudad`).
// - FASES (ctx.fase(id, …), 0–1; la fase manda; sin evento, su parámetro; con un evento `fase` de esa fase, nada antes de él):
//   «traza»: la pluma (tinta del acento) dibuja el contorno de cada manzana alrededor de la plaza, la tierra de las calles y los
//   patios aparece debajo y luego suben las casas lado por lado (1950: adobe encalado con teja, algunas con lámina o con
//   cornisa; 1763: ranchos de bajareque con paja y casitas de adobe con teja), con tapias o cercas entre ellas.
//   «llegan»: familias a pie (hombre y mujer con bulto, niños) y mulas cargadas con su arriero entran por el camino, doblan a
//   la plaza y se quedan de pie, con los bultos en el suelo.
//   «colonias»: en los potreros del lado de la ciudad un frente abre calles de tierra y quita las cercas, se clavan estacas y
//   se tiran cordeles lote por lote (obreros en cuclillas), suben hileras de casas iguales de una planta, de la ciudad hasta
//   tocar las manzanas (`orden`), y el camino pasa a calzada asfaltada con buses y carros.
// - CON VIDA (seek puro): gente en la plaza (vendedoras que atienden, compradores y grupos que hablan, quien camina la vuelta,
//   quien barre el atrio, quien carga la carreta), dos en la milpa con el rastrillo, humo de las cocinas, en 1950 un bus de
//   época que va y viene por el camino. De noche (ES.noche): ventanas y puertas encendidas (las del pueblo tiemblan), la
//   ciudad del horizonte con sus ventanas, faros.
// - EL CAMINO REAL Y EL MESÓN (opcionales; sin `meson` ni `recua` no existen y el pueblo es el de antes): un camino real de
//   tierra cruza el camino del pueblo a UR (60 m afuera de la traza, del lado de la ciudad); en la esquina, del lado del
//   pueblo, el mesón (genérico: la forma de los mesones de México): galera de teja con corredor de horcones y su tejaván,
//   cuartos, zaguán con portón, patio con fogón, caballeriza con pesebre, y al lado el corral con su abrevadero de cal y canto
//   y mulas sueltas; arrieros que descansan en el corredor y la mesonera. Por el camino real pasa DE LARGO una recua (1–8
//   mulas cargadas en fila, sus arrieros y, desde 4 mulas, trajineros con su bulto): no entra a la plaza; su cabeza cruza el
//   camino del pueblo en `recua_s`. `cultivo` «milpa» siembra milpa en vez de nopal en 1763.
// PUBLICA en MAQ.PUEBLOVECINO.piezas[id] = {W2, E, lim, U0, UC, vC, UR, MES, estado()}. Sin colores escritos; sin texto en el 3D.
(function (MAQ) {
  const TAU = 2 * Math.PI, MZ = 64, CW = 10, PASO = MZ + CW, H2 = MZ / 2, BASE = 0.12, NCC = 40;
  const lisa = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const polil = (pts) => { const S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, S, L: S[S.length - 1] }; };
  const enPol = (P, s) => {
    s = Math.max(0, Math.min(P.L, s));
    let k = 1; while (k < P.S.length - 1 && P.S[k] < s) k++;
    const a = P.pts[k - 1], b = P.pts[k], l = (P.S[k] - P.S[k - 1]) || 1, f = (s - P.S[k - 1]) / l;
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, (b[0] - a[0]) / l, (b[1] - a[1]) / l];
  };
  const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
  const FRAG_TINTA = sRGB + `uniform vec3 cColor, cPunta; uniform float uAlfa, uDib, uFade, uPunta; varying float vLado, vS;
    void main(){ if (vS > uDib) discard; float e = smoothstep(0.0, 0.5, 1.0 - abs(vLado));
      float h = uPunta * exp(-pow((uDib - vS) / 0.004, 2.0));
      vec3 c = mix(cColor, cPunta, h); float a = min(1.0, uAlfa * uFade * e + 0.6 * h * e);
      if (a < 0.004) discard; gl_FragColor = vec4(srgb(c), a); }`;

  MAQ.PUEBLOVECINO = MAQ.PUEBLOVECINO || { MZ, CW, PASO, piezas: {} };
  MAQ.PIEZAS.pueblovecino = {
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
      const cSuelo = cTierra.clone().lerp(lin(COL.tierra_alta), 0.15), cSurco = cTierra.clone().multiplyScalar(0.74);
      const cBarbecho = cTierra.clone().lerp(tonos.arena, 0.2).multiplyScalar(0.92);
      const cMilpa = tonos.verde.clone().lerp(tonos.campo2, 0.25).lerp(lin(COL.tierra_alta), 0.1).multiplyScalar(oscuro ? 1.35 : dia ? 0.9 : 1.0);
      const cNopal = tonos.verde.clone().lerp(lin(COL.costa), 0.22).multiplyScalar(oscuro ? 1.35 : 0.95);
      const cCalle = tonos.calle.clone().lerp(cTierra, 0.55).multiplyScalar(oscuro ? 1.0 : 0.95);
      const cPlaza = tonos.arena.clone().lerp(tonos.calle, 0.45).multiplyScalar(oscuro ? 1.05 : 1.0);
      const cPatio = cCalle.clone().lerp(cTierra, 0.3).multiplyScalar(0.96);
      const cCal = tonos.muro.clone().lerp(lin(COL.costa), 0.25), cBlanco = tonos.muro.clone().lerp(lin(COL.costa), 0.45).multiplyScalar(1.06);
      const cAdobe = tonos.muro.clone().lerp(lin(COL.tierra_media), 0.38).lerp(tonos.arena, 0.15);
      const cBajareque = cAdobe.clone().lerp(cTierra, 0.4).multiplyScalar(0.9);
      const cCana = lin(COL.tierra_alta).lerp(tonos.arena, 0.4).multiplyScalar(oscuro ? 0.9 : 0.8);
      const cPaja = lin(COL.tierra_alta).lerp(tonos.medio, 0.3).multiplyScalar(oscuro ? 0.92 : 0.86);
      const cTeja = tonos.mal.clone().lerp(lin(COL.tierra_media), 0.5).multiplyScalar(oscuro ? 0.9 : 0.85);
      const cLamina = tonos.techo.clone().lerp(tonos.asfalto, 0.3).lerp(lin(COL.costa), 0.25);
      const cPiedra = tonos.muro.clone().lerp(tonos.asfalto, 0.35), cZocalo = cPiedra.clone().multiplyScalar(0.78);
      const cHueco = tonos.suelo.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.22);
      const cMadera = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.55) : tonos.linea.clone().lerp(tonos.techo, 0.45);
      const cTabla = cMadera.clone().lerp(lin(COL.tierra_media), 0.45).multiplyScalar(oscuro ? 1.05 : 1.1);
      const cPuerta = cMadera.clone().multiplyScalar(0.7);
      const cEstaca = tonos.secundario.clone(), cCordel = lin(COL.costa).lerp(tonos.arena, 0.3);
      const cAsfalto = tonos.asfalto.clone().multiplyScalar(oscuro ? 1.0 : 0.9), cRaya = tonos.raya.clone();
      const cBlock = tonos.muro.clone().lerp(tonos.pavimento, 0.3), cLosa = tonos.pavimento.clone().lerp(tonos.muro, 0.4);
      const cUrbe = tonos.pavimento.clone().lerp(tonos.calle, 0.4);
      const cMula = lin(COL.tierra_media).lerp(tonos.linea, 0.55).multiplyScalar(oscuro ? 1.2 : 0.72);
      const cBuey = lin(COL.tierra_alta).lerp(tonos.muro, 0.4).multiplyScalar(oscuro ? 1.0 : 0.9);
      const cSaco = lin(COL.tierra_alta).lerp(tonos.arena, 0.5).multiplyScalar(0.9);
      const cTela = tonos.secundario.clone().lerp(tonos.muro, 0.35);
      const cBus = tonos.medio.clone().lerp(tonos.muro, 0.15), cBusF = lin(COL.costa).lerp(tonos.muro, 0.3);
      const cVidrio = tonos.agua.clone().lerp(tonos.linea, 0.3).multiplyScalar(0.72), cOsc = tonos.asfalto.clone().lerp(tonos.linea, 0.1).multiplyScalar(oscuro ? 1.0 : 0.5);
      const cLuz = lin(COL.luces), cLuzV = cLuz.clone().multiplyScalar(0.7), cHumo = tonos.muro.clone().lerp(lin(COL.costa), 0.5), cTinta = tonos.acento.clone();
      const neg = (d) => [-d[0], -d[1], -d[2]], UP = [0, 1, 0];

      // ---- caras con la luz horneada (4 puntos; ref = hacia dónde es «afuera»; sin ref, hacia arriba). Un acumulador con `s`
      // (lo que se revela con una fase) guarda por vértice acc.sv o el de `sv`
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
        for (let i = 0; i < seg; i++) { const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg; cara(acc, [S(A, o(t0)), S(A, o(t1)), S(B, o(t1)), S(B, o(t0))], col, o((t0 + t1) / 2)); }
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
      // lo que se REVELA con una fase (calles, patios, lotes, la calzada): se ve donde su s ≤ uDib (con uInv, donde s > uDib)
      const nuevoRev = () => ({ pos: [], col: [], idx: [], s: [], sv: 0 });
      const ponerRev = (acc, desfase, orden, inv) => {
        if (!acc.idx.length) return null;
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(acc.pos), 3));
        g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(acc.col), 3));
        g.setAttribute("aS", new THREE.BufferAttribute(new Float32Array(acc.s), 1));
        g.setIndex(acc.pos.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(acc.idx), 1) : new THREE.BufferAttribute(new Uint16Array(acc.idx), 1));
        const mat = new THREE.ShaderMaterial({ uniforms: { ...ctx.uComun(), uBrillo: { value: 1 }, uDib: { value: 2 }, uInv: { value: inv ? 1 : 0 } }, side: THREE.DoubleSide,
          polygonOffset: desfase !== 0, polygonOffsetFactor: -desfase, polygonOffsetUnits: -desfase * 2,
          vertexShader: "attribute vec3 color; attribute float aS; varying vec3 vCol, vPos; varying float vS; void main(){ vCol = color; vS = aS; vPos = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader: ctx.GLSL_COMUN + "uniform float uBrillo, uDib, uInv; varying vec3 vCol, vPos; varying float vS; void main(){ bool ve = uInv > 0.5 ? (vS > uDib) : (vS <= uDib); if (!ve) discard; vec3 c = vCol * uBrillo; gl_FragColor = vec4(salida(niebla(c, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }" });
        const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = orden; m.userData.sinSombra = true; scene.add(m);
        return mat;
      };

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K;
        const TG = clamp(+p.tamano_gente || 1, 1, 6), CLARO = TG > 1.01;
        const r = p.ang * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const D2 = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.suelo(x, y) + (h + BASE) * M, -y]; };
        const viejo = p.epoca < 1900, CIU = !!p.ciudad;
        const [lou, hiu, lov, hiv] = p.lim, vC = p.vC, U0 = p.U0, UC = p.UC, UE = p.UE, R0 = p.R0;
        // el camino real y el mesón (con `recua` o `meson`; sin ellos nada de esto existe y el pueblo es el de antes)
        const MES = !!p.meson, NRc = clamp(p.recua | 0, 0, 8), REAL = MES || NRc > 0, MILPA = p.cultivo === "milpa";
        const UR = p.UR !== undefined ? p.UR : hiu + 60, uM = p.MES ? p.MES[0] : hiu + 22, vM = p.MES ? p.MES[1] : vC + 7, SWm = 14;
        const ondula = (v) => 3.0 * Math.sin((v - vC) / 70);
        const exR = REAL ? [[UR - 8.5, UR + 8.5, -R0 - 1, R0 + 1]].concat(MES ? [[uM - SWm - 4, uM + SWm + 18, vM - 3, vM + 28]] : []) : [];
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        // el marco de un edificio: s a lo largo de `ang` (radianes en el plano local u, v), t a su izquierda, y hacia arriba
        const marco = (cu, cv, ang, lev = 0) => {
          const a = ang + r, ax = Math.cos(a), ay = Math.sin(a), [cx, cy] = W2(cu, cv), y0 = ctx.suelo(cx, cy) + (lev + BASE) * M;
          const F = (s, t, y) => [cx + (ax * s - ay * t) * M, y0 + y * M, -(cy + (ay * s + ax * t) * M)];
          const al = Math.cos(ang), bl = Math.sin(ang), L2 = (s, t) => [cu + al * s - bl * t, cv + bl * s + al * t];
          return { F, L2, S: [ax, 0, -ay], T: [-ay, 0, -ax] };
        };
        const mats = [];
        const mk = (acc, op, orden, sinSombra) => {
          if (!acc.idx.length) return null;
          const mat = malla.material(op || {}); mats.push(mat);
          if (op && op.luz) { malla.marcarLuz(acc, acc.pos.length / 3, 0); malla.encender(mat, noche ? 1 : 0); }
          const m = new THREE.Mesh(malla.geometria(acc), mat); m.frustumCulled = false; m.renderOrder = orden; if (sinSombra) m.userData.sinSombra = true; scene.add(m);
          return m;
        };
        const bloque = (acc, Bm, s0, s1, t0, t1, y0, y1, col, tapa = true) => {
          const F = Bm.F;
          cara(acc, [F(s0, t1, y0), F(s1, t1, y0), F(s1, t1, y1), F(s0, t1, y1)], col, Bm.T);
          cara(acc, [F(s1, t0, y0), F(s0, t0, y0), F(s0, t0, y1), F(s1, t0, y1)], col, neg(Bm.T));
          cara(acc, [F(s1, t1, y0), F(s1, t0, y0), F(s1, t0, y1), F(s1, t1, y1)], col.clone().multiplyScalar(0.97), Bm.S);
          cara(acc, [F(s0, t0, y0), F(s0, t1, y0), F(s0, t1, y1), F(s0, t0, y1)], col.clone().multiplyScalar(0.97), neg(Bm.S));
          if (tapa) cara(acc, [F(s0, t0, y1), F(s1, t0, y1), F(s1, t1, y1), F(s0, t1, y1)], col, UP);
        };
        // techo a dos aguas (cumbrera a lo largo de s) con sus piñones, su alero y, si `canales`, sus hiladas (teja o lámina)
        const techo2 = (acT, acM, Bm, s0, s1, t0, t1, y, sube, ov, col, colM, canales = 0) => {
          const F = Bm.F, tm = (t0 + t1) / 2, hw = (t1 - t0) / 2, yR = y + sube, pend = sube / hw, ye = y - ov * pend;
          for (const sg of [1, -1]) {
            const te = sg > 0 ? t1 + ov : t0 - ov, fuera = sg > 0 ? Bm.T : neg(Bm.T);
            cara(acT, [F(s0 - ov, te, ye), F(s1 + ov, te, ye), F(s1 + ov, tm, yR), F(s0 - ov, tm, yR)], col, null);
            cara(acT, [F(s0 - ov, te, ye - 0.16), F(s1 + ov, te, ye - 0.16), F(s1 + ov, te, ye), F(s0 - ov, te, ye)], col.clone().multiplyScalar(0.62), fuera);
            if (canales) for (let s = s0 - ov + canales / 2; s < s1 + ov; s += canales)
              cara(acT, [F(s - 0.08, te, ye + 0.05), F(s + 0.08, te, ye + 0.05), F(s + 0.08, tm, yR + 0.05), F(s - 0.08, tm, yR + 0.05)], col.clone().multiplyScalar(0.8), null);
          }
          for (const ss of [s0, s1]) cara(acM, [F(ss, t0, y), F(ss, t1, y), F(ss, tm, yR), F(ss, tm, yR)], colM.clone().multiplyScalar(0.95), ss === s1 ? Bm.S : neg(Bm.S));
          for (const sg of [1, -1]) cara(acT, [F(s0 - ov, tm, yR + 0.1), F(s1 + ov, tm, yR + 0.1), F(s1 + ov, tm + sg * 0.28, yR - 0.04), F(s0 - ov, tm + sg * 0.28, yR - 0.04)], col.clone().multiplyScalar(0.72), null);
        };
        // techo de paja a cuatro aguas con su fleco oscuro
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
        // un vano (puerta, ventana) en el plano t: oscuro, o encendido (parte que emite luz) si `on`
        const vano = (acc, Bm, s, t, w, y0, y1, on, ref, col) => {
          const F = Bm.F, d = acc.pos.length / 3;
          cara(acc, [F(s - w, t, y0), F(s + w, t, y0), F(s + w, t, y1), F(s - w, t, y1)], on ? cLuzV : (col || cHueco), ref);
          if (on) malla.marcarLuz(acc, d, 1);
        };
        // un trozo que sube del suelo (su malla, con el pie en su centro: escala en y)
        const matC = malla.material({ luz: true, lejos: 0.3 }); malla.encender(matC, noche ? 1 : 0); mats.push(matC);
        const nuevoTrozo = (u, v) => ({ pos: [], col: [], idx: [], u, v });
        const ponerTrozo = (T, orden) => {
          if (!T.idx.length) return null;
          const P0 = E(T.u, T.v, 0);
          for (let k = 0; k < T.pos.length; k += 3) { T.pos[k] -= P0[0]; T.pos[k + 1] -= P0[1]; T.pos[k + 2] -= P0[2]; }
          malla.marcarLuz(T, T.pos.length / 3, 0);
          const m = new THREE.Mesh(malla.geometria(T), matC); m.frustumCulled = false; m.renderOrder = orden || 3;
          m.position.set(P0[0], P0[1], P0[2]); m.visible = false; scene.add(m); return m;
        };
        const brillos = [], humos = [], arboles = [];   // brillo: {P, g: 0 traza · 1 colonias · 2 siempre, a}; árbol: {u, v, k: fn, esc}
        const enTraza = (u, v, m = 0) => u > lou - m && u < hiu + m && v > lov - m && v < hiv + m;

        // ================= EL SUELO: pasto con su ruido de tono (y, si hay ciudad, el gris urbano a lo lejos)
        const suelo = malla.nueva(), campos = malla.nueva(), surcos = malla.nueva(), plantas = malla.nueva(), cercas = malla.nueva();
        {
          const CS = 15, NU = Math.ceil((UE + R0) / CS), NV = Math.ceil(2 * R0 / CS), q0 = suelo.pos.length / 3;
          for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) {
            const u = -R0 + (UE + R0) * i / NU, v = -R0 + 2 * R0 * j / NV;
            const n1 = ruido(u, v, 70, 3), n2 = ruido(u, v, 18, 4);
            c.copy(cPasto).lerp(cPasto2, n1).multiplyScalar(0.92 + 0.14 * n2);
            if (CIU) c.lerp(cUrbe.clone().multiplyScalar(0.9 + 0.12 * n2), lisa(UC - 18, UC + 6, u));
            const borde = Math.min(u + R0, UE - u, R0 - Math.abs(v));
            c.lerp(tonos.campo, 0.6 * (1 - lisa(0, 60, borde)));
            const P = E(u, v, 0); suelo.pos.push(...P); const l = sombra(0, 1, 0); suelo.col.push(c.r * l, c.g * l, c.b * l);
          }
          for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = q0 + i * (NV + 1) + j, b = a + 1, d = a + NV + 1, e = d + 1; suelo.idx.push(a, d, b, b, d, e); }
        }
        // ---- cercas de postes y dos hilos (en un acumulador cualquiera: el de las fijas o el que se revela)
        const cerca = (acc, a, b, paso, k, alto = 1.35) => {
          const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 2) return;
          const du = (b[0] - a[0]) / L, dv = (b[1] - a[1]) / L, n = Math.max(1, Math.round(L / paso));
          for (let i = 0; i <= n; i++) {
            const u = a[0] + du * L * i / n, v = a[1] + dv * L * i / n, ww = 0.09, hh = alto * (0.92 + 0.12 * hz(k * 53 + i, 33));
            cara(acc, [E(u - dv * ww, v + du * ww, -0.1), E(u + dv * ww, v - du * ww, -0.1), E(u + dv * ww, v - du * ww, hh), E(u - dv * ww, v + du * ww, hh)], cMadera.clone().multiplyScalar(0.85 + 0.25 * hz(k * 53 + i, 34)), null);
            cara(acc, [E(u - du * ww, v - dv * ww, -0.1), E(u + du * ww, v + dv * ww, -0.1), E(u + du * ww, v + dv * ww, hh), E(u - du * ww, v - dv * ww, hh)], cMadera.clone().multiplyScalar(0.75), null);
          }
          const [x0, y0] = W2(a[0], a[1]), [x1, y1] = W2(b[0], b[1]), ref = [-(y1 - y0), 0, -(x1 - x0)];
          for (const y of [0.62, 1.12]) cara(acc, [E(a[0], a[1], y), E(b[0], b[1], y), E(b[0], b[1], y + 0.06), E(a[0], a[1], y + 0.06)], cMadera.clone().multiplyScalar(0.7), ref);
        };

        // ================= LOS CAMPOS: celdas de milpa (1763: nopal), barbecho y potreros alrededor; del lado de la ciudad, potreros
        const cercasCol = nuevoRev();          // las cercas de los potreros donde suben las colonias (se van con el frente)
        const sFrente = (u) => 0.02 + 0.30 * clamp((UC - u) / Math.max(1, UC - U0), 0, 1);   // cuándo pasa el frente de las colonias
        const milpasCerca = [];
        {
          const FW = 92, FH = 78, X0 = -R0 + 4, X1 = UC - 14;
          const bandas = [];                    // bandas en v a los dos lados de la vereda/camino (v = vC)
          for (let v = vC + 9; v < R0 - 6; v += FH) bandas.push([v, Math.min(R0 - 6, v + FH)]);
          for (let v = vC - 9; v > -R0 + 6; v -= FH) bandas.push([Math.max(-R0 + 6, v - FH), v]);
          let kc = 0;
          for (let u0 = X0; u0 < X1 - 20; u0 += FW) for (const [b0, b1] of bandas) {
            let a0 = u0, a1 = Math.min(X1, u0 + FW), v0 = b0, v1 = b1;
            const ex = [lou - 14, hiu + 14, lov - 14, hiv + 14];
            if (a1 > ex[0] && a0 < ex[1] && v1 > ex[2] && v0 < ex[3]) {      // recortada fuera de la traza
              if (a0 < ex[0]) a1 = ex[0]; else if (a1 > ex[1]) a0 = ex[1];
              else if (v0 < ex[2]) v1 = ex[2]; else if (v1 > ex[3]) v0 = ex[3]; else continue;
            }
            for (const X of exR) if (a1 > X[0] && a0 < X[1] && v1 > X[2] && v0 < X[3]) {   // fuera del camino real y del mesón
              let mej = null, ar = -1;
              for (const q of [[a0, X[0], v0, v1], [X[1], a1, v0, v1], [a0, a1, v0, X[2]], [a0, a1, X[3], v1]]) {
                const ai = Math.max(0, q[1] - q[0]) * Math.max(0, q[3] - q[2]); if (ai > ar) { ar = ai; mej = q; }
              }
              [a0, a1, v0, v1] = mej;
            }
            if (a1 - a0 < 24 || v1 - v0 < 24) continue;
            const k = 900 + kc++, ladoC = (a0 + a1) / 2 > hiu + 8, cu = (a0 + a1) / 2, cv = (v0 + v1) / 2;
            const x = hz(k, 1), tipo = ladoC ? "potrero" : viejo ? (x < 0.5 ? (MILPA ? "milpa" : "nopal") : x < 0.8 ? "potrero" : "monte") : (x < 0.58 ? "milpa" : x < 0.82 ? "potrero" : "barbecho");
            const j = (i, kk) => (hz(k * 7 + i, kk) - 0.5) * 6;
            const Q = [[a0 + 2 + j(0, 2), v0 + 2 + j(0, 3)], [a1 - 2 + j(1, 2), v0 + 2 + j(1, 3)], [a1 - 2 + j(2, 2), v1 - 2 + j(2, 3)], [a0 + 2 + j(3, 2), v1 - 2 + j(3, 3)]];
            if (tipo === "potrero" || tipo === "monte") {
              const acc = ladoC ? cercasCol : cercas, cP = (tipo === "monte" ? cPasto2 : cPotrero).clone().multiplyScalar(0.9 + 0.16 * hz(k, 4));
              cara(campos, Q.map(([u, v]) => E(u, v, 0.025)), cP, null);
              for (let e = 0; e < 4; e++) {
                if (hz(k * 5 + e, 6) < 0.25) continue;
                const A = Q[e], B = Q[(e + 1) % 4], n = ladoC ? 6 : 1;
                for (let s = 0; s < n; s++) {
                  const pa = [A[0] + (B[0] - A[0]) * s / n, A[1] + (B[1] - A[1]) * s / n], pb = [A[0] + (B[0] - A[0]) * (s + 1) / n, A[1] + (B[1] - A[1]) * (s + 1) / n];
                  if (ladoC) acc.sv = sFrente((pa[0] + pb[0]) / 2) + 0.01;
                  cerca(acc, pa, pb, 7, k * 11 + e * 7 + s);
                }
              }
              const nA = tipo === "monte" ? 5 : 2;
              for (let i = 0; i < nA; i++) if (hz(k * 3 + i, 7) < 0.7) {
                const u = a0 + 6 + (a1 - a0 - 12) * hz(k * 3 + i, 8), v = v0 + 6 + (v1 - v0 - 12) * hz(k * 3 + i, 9);
                arboles.push({ u, v, esc: 0.8 + 0.4 * hz(k * 3 + i, 10), col: ladoC ? sFrente(u) : -1 });
              }
              continue;
            }
            // tierra de labor: su suelo, los surcos y las plantas (cerca del pueblo con sus matas; lejos, solo los surcos verdes)
            cara(campos, Q.map(([u, v]) => E(u, v, 0.03)), (tipo === "barbecho" ? cBarbecho : cSuelo).clone().multiplyScalar(0.9 + 0.14 * hz(k, 4)), null);
            if (tipo === "barbecho") { for (let s = a0 + 5; s < a1 - 4; s += 2.6) cara(surcos, [E(s, v0 + 4, 0.05), E(s + 0.9, v0 + 4, 0.05), E(s + 0.9, v1 - 4, 0.05), E(s, v1 - 4, 0.05)], cSurco, null); continue; }
            const porU = hz(k, 11) < 0.5, cerca2 = Math.hypot(cu, cv) < 300;
            const L0 = porU ? a0 + 4 : v0 + 4, L1 = porU ? a1 - 4 : v1 - 4, T0 = porU ? v0 + 4 : a0 + 4, T1 = porU ? v1 - 4 : a1 - 4;
            const P = (l, tt) => porU ? [l, tt] : [tt, l];
            const paso = tipo === "nopal" ? 5.2 : 3.2;
            for (let tt = T0 + 1; tt < T1 - 0.5; tt += paso) {
              const [p0u, p0v] = P(L0, tt), [p1u, p1v] = P(L1, tt), [q0u, q0v] = P(L0, tt + 0.9), [q1u, q1v] = P(L1, tt + 0.9);
              cara(surcos, [E(p0u, p0v, 0.05), E(p1u, p1v, 0.05), E(q1u, q1v, 0.05), E(q0u, q0v, 0.05)], cSurco.clone().multiplyScalar(0.92 + 0.12 * hz(Math.round(tt), 12)), null);
              const fila = k * 97 + Math.round(tt * 3);
              if (tipo === "nopal") {
                if (!cerca2) continue;
                for (let l = L0 + 2; l < L1 - 1; l += 5.5) {
                  const [u, v] = P(l + (hz(fila + Math.round(l), 13) - 0.5) * 1.2, tt + 0.45);
                  const rot = hz(fila + Math.round(l), 14) * TAU, cn = cNopal.clone().multiplyScalar(0.85 + 0.25 * hz(fila + Math.round(l), 15));
                  gema(plantas, ico, E(u, v, 0.75), 0.75 * M, 0.7 * M, 0.22 * M, rot, cn, 0.15);
                  gema(plantas, ico, E(u + 0.5 * Math.cos(rot), v + 0.5 * Math.sin(rot), 1.45), 0.55 * M, 0.55 * M, 0.18 * M, rot + 1.1, cn.clone().multiplyScalar(1.08), 0.15);
                }
                continue;
              }
              if (!cerca2) { cara(surcos, [E(p0u + (q0u - p0u) * 0.3, p0v + (q0v - p0v) * 0.3, 0.07), E(p1u + (q1u - p1u) * 0.3, p1v + (q1v - p1v) * 0.3, 0.07), E(p1u + (q1u - p1u) * 0.7, p1v + (q1v - p1v) * 0.7, 0.07), E(p0u + (q0u - p0u) * 0.7, p0v + (q0v - p0v) * 0.7, 0.07)], cMilpa.clone().multiplyScalar(0.8), null); continue; }
              // la fila de la milpa: un cerco de matas en zigzag (≈ 2 m las altas)
              const n = Math.max(2, Math.round((L1 - L0) / 2.2)), cm = cMilpa.clone().multiplyScalar(0.85 + 0.25 * hz(fila, 16));
              const [nu, nv] = porU ? [0, 1] : [1, 0], [rx, ry] = D2(nu, nv), ref = [rx, 0, -ry];
              for (let i = 0; i < n; i++) {
                const la = L0 + (L1 - L0) * i / n, lb = L0 + (L1 - L0) * (i + 1) / n, [ua, va] = P(la, tt + 0.45), [ub, vb] = P(lb, tt + 0.45);
                const ha = i % 2 ? 1.0 + 0.3 * hz(fila + i, 17) : 1.8 + 0.6 * hz(fila + i, 18), hb = (i + 1) % 2 ? 1.0 + 0.3 * hz(fila + i + 1, 17) : 1.8 + 0.6 * hz(fila + i + 1, 18);
                cara(plantas, [E(ua, va, 0.08), E(ub, vb, 0.08), E(ub, vb, hb), E(ua, va, ha)], cm.clone().multiplyScalar(0.9 + 0.18 * hz(fila + i, 19)), ref);
              }
            }
            if (cerca2) milpasCerca.push({ cu, cv, porU, L0, L1, T0, T1, paso, d: Math.hypot(cu, cv) });
          }
        }
        milpasCerca.sort((a, b) => a.d - b.d);

        // ================= EL CAMINO de tierra (derecho a la ciudad) y la vereda del otro lado
        const caminos = malla.nueva();
        const franja = (acc, u0, u1, v, w, lev, col, k, paso = 8) => {
          const n = Math.max(1, Math.round((u1 - u0) / paso));
          for (let i = 0; i < n; i++) {
            const a = u0 + (u1 - u0) * i / n, b = u0 + (u1 - u0) * (i + 1) / n, wa = w * (0.92 + 0.16 * hz(k * 131 + i, 20)) / 2, wb = w * (0.92 + 0.16 * hz(k * 131 + i + 1, 20)) / 2;
            cara(acc, [E(a, v - wa, lev), E(b, v - wb, lev), E(b, v + wb, lev), E(a, v + wa, lev)], col.clone().multiplyScalar(0.93 + 0.12 * hz(k * 131 + i, 21)), null);
          }
        };
        const stopU = hiu + 12;
        franja(caminos, PASO / 2 - 2, UE, vC, 7.5, 0.06, cCalle.clone().lerp(cTierra, 0.2), 1);
        for (const d of [-1.4, 1.4]) franja(caminos, hiu, UE, vC + d, 0.5, 0.075, cCalle.clone().multiplyScalar(0.72), 2 + (d > 0 ? 1 : 0));
        franja(caminos, -R0 + 2, lou + 2, vC, 2.6, 0.06, cCalle.clone().lerp(cPasto, 0.25), 4);
        if (REAL) {                       // el camino real: más ancho, con la huella de las bestias al medio; cruza el camino del pueblo
          const va = -R0 + 4, vb = R0 - 4, n = Math.round((vb - va) / 7), cR = cCalle.clone().lerp(cTierra, 0.35), cH = cCalle.clone().multiplyScalar(0.68);
          const P = (v, d, lev) => E(UR + ondula(v) + d, v, lev), hu = (v) => 0.55 * Math.sin(v * 0.047) + 0.25 * Math.sin(v * 0.19);
          for (let i = 0; i < n; i++) {
            const a = va + (vb - va) * i / n, b = va + (vb - va) * (i + 1) / n, wa = 3.3 * (0.9 + 0.2 * hz(5000 + i, 20)), wb = 3.3 * (0.9 + 0.2 * hz(5001 + i, 20));
            cara(caminos, [P(a, -wa, 0.066), P(b, -wb, 0.066), P(b, wb, 0.066), P(a, wa, 0.066)], cR.clone().multiplyScalar(0.92 + 0.12 * hz(5000 + i, 21)), null);
            cara(caminos, [P(a, hu(a) - 0.75, 0.076), P(b, hu(b) - 0.75, 0.076), P(b, hu(b) + 0.75, 0.076), P(a, hu(a) + 0.75, 0.076)], cH.clone().multiplyScalar(0.9 + 0.2 * hz(5100 + i, 21)), null);
            for (const sg of [-1, 1]) cara(caminos, [P(a, sg * (wa - 0.1), 0.07), P(b, sg * (wb - 0.1), 0.07), P(b, sg * (wb + 0.7), 0.07), P(a, sg * (wa + 0.7), 0.07)], cR.clone().lerp(cPasto, 0.45).multiplyScalar(0.95), null);
          }
          for (let i = 0; i < 150; i++) {                                // en las orillas: piedras sueltas y matas de monte
            const v = va + 6 + (vb - va - 12) * hz(5200 + i, 22), sg = hz(5200 + i, 23) < 0.5 ? -1 : 1, d = sg * (3.5 + 2.2 * hz(5200 + i, 24));
            if (Math.abs(v - vC) < 7) continue;
            if (MES && sg < 0 && v > vM - 4 && v < vM + 26) continue;
            if (hz(5200 + i, 25) < 0.45) gema(cercas, ico, P(v, d, 0.1), (0.18 + 0.22 * hz(5200 + i, 26)) * M, (0.12 + 0.1 * hz(5200 + i, 27)) * M, (0.16 + 0.2 * hz(5200 + i, 28)) * M, hz(5200 + i, 29) * 3, cPiedra.clone().multiplyScalar(0.8 + 0.3 * hz(5200 + i, 30)), 0.2);
            else gema(plantas, ico1, P(v, d, 0.35), (0.5 + 0.5 * hz(5200 + i, 26)) * M, (0.35 + 0.3 * hz(5200 + i, 27)) * M, (0.5 + 0.4 * hz(5200 + i, 28)) * M, hz(5200 + i, 29) * 3, cPasto2.clone().lerp(cMilpa, 0.4).multiplyScalar(0.75 + 0.3 * hz(5200 + i, 30)), 0.2);
          }
          for (let i = 0; i < 16; i++) {                                 // árboles sueltos a lo largo del camino
            const v = va + 20 + (vb - va - 40) * (i + 0.5) / 16 + (hz(5300 + i, 31) - 0.5) * 14, sg = hz(5300 + i, 32) < 0.5 ? -1 : 1;
            if (Math.abs(v - vC) < 14 || (MES && sg < 0 && v > vM - 8 && v < vM + 30) || hz(5300 + i, 33) < 0.35) continue;
            arboles.push({ u: UR + ondula(v) + sg * (7 + 4 * hz(5300 + i, 34)), v, esc: 0.8 + 0.4 * hz(5300 + i, 35), col: -1 });
          }
        }
        if (!viejo) {                                                     // el ensanche de tierra donde da la vuelta el bus
          const n = 20, C = E(stopU + 3, vC - 5, 0.065), q = caminos.pos.length / 3, cc = cCalle.clone().lerp(cTierra, 0.3), l = sombra(0, 1, 0);
          caminos.pos.push(...C); caminos.col.push(cc.r * l, cc.g * l, cc.b * l);
          for (let i = 0; i <= n; i++) { const a = TAU * i / n, P = E(stopU + 3 + 13 * Math.cos(a), vC - 5 + 8.5 * Math.sin(a), 0.065); caminos.pos.push(...P); caminos.col.push(cc.r * l, cc.g * l, cc.b * l); }
          for (let i = 0; i < n; i++) caminos.idx.push(q, q + 1 + i, q + 2 + i);
        }

        // ================= LA PLAZA (núcleo): tierra apisonada, puestos, el palo de las mulas, árboles
        const nucleo = malla.nueva(), solidoN = malla.nueva();
        {
          const n = 8;
          for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
            const a = -H2 + MZ * i / n, b = -H2 + MZ * (i + 1) / n, e = -H2 + MZ * j / n, f = -H2 + MZ * (j + 1) / n;
            cara(nucleo, [E(a, e, 0.07), E(b, e, 0.07), E(b, f, 0.07), E(a, f, 0.07)], cPlaza.clone().multiplyScalar(0.94 + 0.1 * ruido(a, e, 20, 22)), null);
          }
          const nP = p.personas >= 12 ? 3 : p.personas >= 4 ? 2 : p.personas > 0 ? 1 : 0;
          for (let i = 0; i < nP; i++) {                                  // un puesto: mesa, mercancía y un toldo de tela sobre cuatro palos
            const Bm = marco(-14 + 14 * i, 19, 0), F = Bm.F;
            bloque(solidoN, Bm, -1.3, 1.3, -0.55, 0.55, 0.0, 0.85, cTabla);
            for (let g = 0; g < 6; g++) gema(solidoN, ico, F(-0.9 + 0.36 * g, (hz(i * 9 + g, 23) - 0.5) * 0.6, 1.0), 0.22 * M, 0.17 * M, 0.2 * M, hz(i * 9 + g, 24) * 3,
              [cSaco, tonos.medio, tonos.bien, tonos.mal][g % 4].clone().lerp(cSaco, 0.3), 0.2);
            for (const [s, t] of [[-1.5, -0.9], [1.5, -0.9], [-1.5, 1.1], [1.5, 1.1]]) tubo(solidoN, F(s, t, 0), F(s, t, t > 0 ? 2.45 : 2.15), 0.05 * M, 5, cMadera);
            cara(solidoN, [F(-1.7, -1.1, 2.1), F(1.7, -1.1, 2.1), F(1.7, 1.3, 2.5), F(-1.7, 1.3, 2.5)], cTela.clone().lerp([tonos.medio, tonos.bien, tonos.mal][i % 3], 0.25), null);
          }
          // el palo donde se atan las mulas (orilla poniente)
          for (const v of [-9, 9]) tubo(solidoN, E(-30.6, v, 0), E(-30.6, v, 1.3), 0.09 * M, 6, cMadera);
          tubo(solidoN, E(-30.6, -9.3, 1.15), E(-30.6, 9.3, 1.15), 0.06 * M, 6, cMadera);
          for (const [u, v, e] of [[-21, -21, 1.0], [21, -21, 0.95], [-21, 21, 1.05], [-3, 7, 1.25]]) arboles.push({ u, v, esc: e, col: -1 });
        }

        // ================= LA IGLESIA (núcleo): manzana (1, 0), su fachada mira a la plaza (−u). Marco Bc: s a lo ancho, t hacia el fondo
        const iglesia = malla.nueva(), luzN = malla.nueva();
        {
          const Bc = marco(PASO - H2, 0, -Math.PI / 2), F = Bc.F, cB = cBlanco, fuera = neg(Bc.T);
          const AW = 20, fT = viejo ? 11.2 : 11.0, nL = viejo ? 28 : 34, nW = viejo ? 5.2 : 6.5, nH = viejo ? 7.2 : 9.5;
          // el atrio: su suelo y la barda baja con su portada
          cara(nucleo, [F(-AW, 0.4, 0.08), F(AW, 0.4, 0.08), F(AW, fT, 0.08), F(-AW, fT, 0.08)], cPlaza.clone().lerp(cPiedra, 0.25), null);
          for (const [s0, s1] of [[-AW, -3.4], [3.4, AW]]) { bloque(iglesia, Bc, s0, s1, 0.4, 0.95, -0.2, 1.1, cCal); bloque(iglesia, Bc, s0 - 0.08, s1 + 0.08, 0.32, 1.03, 1.1, 1.25, cPiedra); }
          for (const s of [-AW, AW]) bloque(iglesia, Bc, s - 0.28, s + 0.28, 0.4, fT, -0.2, 1.1, cCal);
          for (const s of [-3.9, 3.9]) { bloque(iglesia, Bc, s - 0.5, s + 0.5, 0.3, 1.05, -0.2, 2.3, cB); bloque(iglesia, Bc, s - 0.6, s + 0.6, 0.2, 1.15, 2.3, 2.55, cPiedra); }
          // la nave (marco Bn: s a lo largo, t a lo ancho) con su zócalo, el techo de teja y las ventanas altas
          const Bn = marco(PASO - H2, 0, 0), s0 = fT + 1.2, s1 = fT + nL;
          bloque(iglesia, Bn, s0, s1, -nW, nW, -0.2, nH, cB, false);
          bloque(iglesia, Bn, s0, s1 + 0.15, -nW - 0.15, nW + 0.15, -0.2, 1.0, cZocalo, false);
          techo2(iglesia, iglesia, Bn, s0, s1, -nW, nW, nH, viejo ? 3.0 : 3.6, 0.8, cTeja, cB, 1.1);
          for (let s = s0 + 5; s < s1 - 3; s += 6.8) for (const sg of [-1, 1]) {
            const on = noche && hz(Math.round(s) * 3 + sg, 25) < 0.6;
            vano(on ? luzN : iglesia, Bn, s, sg * (nW + 0.03), 0.55, nH - 3.2, nH - 1.6, on, sg > 0 ? Bn.T : neg(Bn.T));
            if (!viejo) { bloque(iglesia, Bn, s + 3.0, s + 4.2, sg > 0 ? nW : -nW - 1.3, sg > 0 ? nW + 1.3 : -nW, -0.2, 6.2, cB.clone().multiplyScalar(0.96)); bloque(iglesia, Bn, s + 3.0, s + 4.2, sg > 0 ? nW : -nW - 0.7, sg > 0 ? nW + 0.7 : -nW, 6.2, 7.4, cB.clone().multiplyScalar(0.94)); }
          }
          // la fachada blanca
          const fw = nW + (viejo ? 0.8 : 0.9), fh = viejo ? 8.2 : 11.0;
          bloque(iglesia, Bc, -fw, fw, fT, fT + 1.3, -0.2, fh, cB);
          bloque(iglesia, Bc, -fw - 0.1, fw + 0.1, fT - 0.15, fT + 1.4, -0.2, 0.9, cZocalo);
          if (viejo) {                                                    // 1763: piñón sencillo y una espadaña con su campana
            const T = fT + 0.05;
            cara(iglesia, [F(-fw, T, fh), F(fw, T, fh), F(0, T, fh + 2.4), F(0, T, fh + 2.4)], cB, fuera);
            cara(iglesia, [F(-fw, fT + 1.25, fh), F(fw, fT + 1.25, fh), F(0, fT + 1.25, fh + 2.4), F(0, fT + 1.25, fh + 2.4)], cB, Bc.T);
            bloque(iglesia, Bc, -1.9, 1.9, fT + 0.2, fT + 1.0, fh + 1.0, fh + 4.4, cB);
            vano(iglesia, Bc, 0, fT + 0.17, 0.6, fh + 2.0, fh + 3.4, false, fuera);
            cara(iglesia, [F(-2.1, fT + 0.15, fh + 4.4), F(2.1, fT + 0.15, fh + 4.4), F(0, fT + 0.15, fh + 5.3), F(0, fT + 0.15, fh + 5.3)], cB, fuera);
            gema(iglesia, ico1, F(0, fT + 0.6, fh + 2.35), 0.38 * M, 0.42 * M, 0.38 * M, 0, cOsc.clone().lerp(cTabla, 0.3), 0.2);
            vano(iglesia, Bc, 0, fT - 0.04, 1.3, 0, 3.6, false, fuera, cPuerta);
            const on = noche; vano(on ? luzN : iglesia, Bc, 0, fT - 0.04, 0.5, 5.2, 6.2, on, fuera);
          } else {                                                        // 1950: pilastras, cornisa, remate escalonado y campanario corto
            bloque(iglesia, Bc, -fw - 0.25, fw + 0.25, fT - 0.3, fT + 1.4, fh - 0.4, fh, cB.clone().multiplyScalar(1.04));
            bloque(iglesia, Bc, -5.3, 5.3, fT, fT + 1.2, fh, fh + 1.6, cB);
            bloque(iglesia, Bc, -2.7, 2.7, fT + 0.1, fT + 1.1, fh + 1.6, fh + 2.9, cB);
            for (const s of [-fw + 0.1, fw - 0.1, -5.0, 5.0]) bloque(iglesia, Bc, s - 0.28, s + 0.28, fT + 0.2, fT + 0.8, Math.abs(s) > 6 ? fh : fh + 1.6, (Math.abs(s) > 6 ? fh : fh + 1.6) + 0.9, cB.clone().multiplyScalar(0.98));
            for (const s of [-fw + 0.4, -3.6, 3.6, fw - 0.4]) bloque(iglesia, Bc, s - 0.42, s + 0.42, fT - 0.18, fT, 0.9, fh - 0.4, cB.clone().multiplyScalar(1.05));
            bloque(iglesia, Bc, -2.1, 2.1, fT - 0.22, fT, 0, 6.4, cPiedra.clone().lerp(cB, 0.5));
            vano(iglesia, Bc, 0, fT - 0.25, 1.45, 0, 4.4, false, fuera, cPuerta);
            const ar = (on, acc) => { const d = acc.pos.length / 3; for (let i = 0; i < 8; i++) { const a0 = Math.PI * i / 8, a1 = Math.PI * (i + 1) / 8; cara(acc, [F(0, fT - 0.25, 4.4), F(1.45 * Math.cos(a0), fT - 0.25, 4.4 + 1.45 * Math.sin(a0)), F(1.45 * Math.cos(a1), fT - 0.25, 4.4 + 1.45 * Math.sin(a1)), F(1.45 * Math.cos(a1), fT - 0.25, 4.4 + 1.45 * Math.sin(a1))], on ? cLuzV : cPuerta, fuera); } if (on) malla.marcarLuz(acc, d, 1); };
            ar(false, iglesia);
            const on = noche; vano(on ? luzN : iglesia, Bc, 0, fT - 0.04, 0.85, 7.2, 8.8, on, fuera);
            // el campanario corto, a un lado de la fachada
            const c0 = fw, c1 = fw + 5.0, t0 = fT, t1 = fT + 5.0, hT = fh + 0.6;
            bloque(iglesia, Bc, c0, c1, t0, t1, -0.2, hT, cB);
            bloque(iglesia, Bc, c0 - 0.2, c1 + 0.2, t0 - 0.2, t1 + 0.2, hT, hT + 0.4, cB.clone().multiplyScalar(1.04));
            for (const [s, t] of [[c0 + 0.5, t0 + 0.5], [c1 - 0.5, t0 + 0.5], [c0 + 0.5, t1 - 0.5], [c1 - 0.5, t1 - 0.5]]) bloque(iglesia, Bc, s - 0.5, s + 0.5, t - 0.5, t + 0.5, hT + 0.4, hT + 3.6, cB);
            bloque(iglesia, Bc, c0 - 0.15, c1 + 0.15, t0 - 0.15, t1 + 0.15, hT + 3.6, hT + 4.1, cB.clone().multiplyScalar(1.03));
            gema(iglesia, ico1, F((c0 + c1) / 2, (t0 + t1) / 2, hT + 4.1), 2.2 * M, 1.7 * M, 2.2 * M, 0, cB.clone().multiplyScalar(0.98), 0.25);
            gema(iglesia, ico1, F((c0 + c1) / 2, (t0 + t1) / 2, hT + 1.6), 0.55 * M, 0.7 * M, 0.55 * M, 0, cOsc.clone().lerp(cTabla, 0.3), 0.2);
          }
          // la casa cural y la tapia del huerto, al costado de la nave
          const Bk = marco(PASO - H2, 0, 0);
          bloque(iglesia, Bk, fT + nL - 14, fT + nL, -nW - 15, -nW - 5, -0.2, 4.4, cCal);
          techo2(iglesia, iglesia, Bk, fT + nL - 14, fT + nL, -nW - 15, -nW - 5, 4.4, 2.0, 0.6, cTeja, cCal, 1.1);
          for (let s = fT + nL - 12; s < fT + nL - 1; s += 3.6) { const on = noche && hz(Math.round(s), 26) < 0.5; vano(on ? luzN : iglesia, Bk, s, -nW - 15.03, 0.5, 1.2, 2.4, on, neg(Bk.T)); }
          for (const [a, b] of [[[fT + nL, -nW - 5], [fT + nL + 12, -nW - 5]], [[fT + nL + 12, -nW - 5], [fT + nL + 12, -nW - 22]], [[fT + nL + 12, -nW - 22], [fT + nL - 14, -nW - 22]]]) {
            const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ds = (b[0] - a[0]) / L, dt = (b[1] - a[1]) / L;
            const s0w = Math.min(a[0], b[0]) - (ds === 0 ? 0.25 : 0), s1w = Math.max(a[0], b[0]) + (ds === 0 ? 0.25 : 0), t0w = Math.min(a[1], b[1]) - (dt === 0 ? 0.25 : 0), t1w = Math.max(a[1], b[1]) + (dt === 0 ? 0.25 : 0);
            bloque(iglesia, Bk, s0w, s1w, t0w, t1w, -0.2, 2.3, cAdobe);
          }
          for (let i = 0; i < 3; i++) { const [u, v] = Bk.L2(fT + nL + 2 + 4 * i, -nW - 10 - 4 * hz(i, 27)); arboles.push({ u, v, esc: 0.85, col: -1 }); }
          if (noche) { brillos.push({ P: F(0, fT - 1.2, 1.6), g: 2, a: 0 }); }
        }

        // ================= EL CABILDO (núcleo): manzana (0, 1), su portal mira a la plaza (−v). Marco Bk: s a lo largo, t hacia adentro
        {
          const Bk = marco(0, PASO - H2, 0), F = Bk.F, w = viejo ? 15 : 22, H = viejo ? 4.6 : 5.6;
          bloque(iglesia, Bk, -w, w, 5.5, 14.5, -0.2, H, cCal.clone().multiplyScalar(1.03), false);
          bloque(iglesia, Bk, -w - 0.1, w + 0.1, 5.4, 14.6, -0.2, 0.8, cZocalo, false);
          techo2(iglesia, iglesia, Bk, -w, w, 5.5, 14.5, H, 2.4, 0.7, cTeja, cCal, 1.1);
          cara(nucleo, [F(-w, 0.4, 0.09), F(w, 0.4, 0.09), F(w, 5.5, 0.09), F(-w, 5.5, 0.09)], cPiedra.clone().lerp(cPlaza, 0.4), null);
          const nPi = Math.round(2 * w / 4.4);
          for (let i = 0; i <= nPi; i++) {
            const s = -w + 2 * w * i / nPi;
            if (viejo) tubo(iglesia, F(s, 0.95, 0), F(s, 0.95, H - 0.8), 0.18 * M, 8, cMadera);
            else { bloque(iglesia, Bk, s - 0.45, s + 0.45, 0.5, 1.4, -0.2, 0.4, cZocalo); bloque(iglesia, Bk, s - 0.32, s + 0.32, 0.62, 1.28, 0.4, H - 1.0, cCal.clone().multiplyScalar(1.05)); bloque(iglesia, Bk, s - 0.42, s + 0.42, 0.52, 1.38, H - 1.0, H - 0.8, cCal); }
          }
          bloque(iglesia, Bk, -w - 0.3, w + 0.3, 0.4, 1.5, H - 0.8, H - 0.25, viejo ? cTabla : cCal.clone().multiplyScalar(1.02));
          cara(iglesia, [F(-w - 0.6, -0.1, H - 0.3), F(w + 0.6, -0.1, H - 0.3), F(w + 0.6, 5.6, H + 0.55), F(-w - 0.6, 5.6, H + 0.55)], cTeja.clone().multiplyScalar(0.95), null);
          for (let s = -w - 0.3; s < w + 0.3; s += 1.1) cara(iglesia, [F(s - 0.08, -0.1, H - 0.25), F(s + 0.08, -0.1, H - 0.25), F(s + 0.08, 5.6, H + 0.6), F(s - 0.08, 5.6, H + 0.6)], cTeja.clone().multiplyScalar(0.8), null);
          cara(iglesia, [F(-w - 0.6, -0.1, H - 0.48), F(w + 0.6, -0.1, H - 0.48), F(w + 0.6, -0.1, H - 0.3), F(-w - 0.6, -0.1, H - 0.3)], cTeja.clone().multiplyScalar(0.6), neg(Bk.T));
          const nD = viejo ? 3 : 4;
          for (let i = 0; i < nD; i++) {
            const s = -w + 2 * w * (i + 0.5) / nD, on = noche && i % 2 === 0;
            vano(on ? luzN : iglesia, Bk, s, 5.47, 0.75, 0, 2.6, on, neg(Bk.T), cPuerta);
            if (on) brillos.push({ P: F(s, 4.2, 1.4), g: 2, a: 0 });
            if (i < nD - 1) vano(iglesia, Bk, s + w / nD, 5.47, 0.55, 1.2, 2.5, false, neg(Bk.T));
          }
        }

        // ================= EL MESÓN (`meson`): en la esquina del camino del pueblo y el camino real, del lado +v. Marco Bm: s a lo
        // largo del camino (+u), t hacia adentro (+v); el corredor mira al camino (−t). Genérico: cuartos en torno a un patio con
        // zaguán y caballeriza (la forma de los mesones de México, no la de uno de Guatemala); sin letrero ni texto.
        if (MES) {
          const Bm = marco(uM, vM, 0), F = Bm.F, fuera = neg(Bm.T), SW = SWm, SZ = 1.9, H = 3.4, tf = 3.3, tb = 10.2, TF = 23.8;
          const cM = cCal.clone().lerp(cAdobe, 0.3), cEmp = cPiedra.clone().lerp(cPlaza, 0.45), cAgua = tonos.agua.clone().lerp(cPiedra, 0.15);
          // los suelos: la bajada del camino, el corredor empedrado, el zaguán, el patio de tierra apisonada y el corral pisoteado
          cara(caminos, [F(-SW - 1, -3.4, 0.062), F(SW + 1, -3.4, 0.062), F(SW + 1, 0.1, 0.062), F(-SW - 1, 0.1, 0.062)], cCalle.clone().lerp(cTierra, 0.25), null);
          for (let i = 0; i < 7; i++) { const a = -SW - 0.4 + (2 * SW + 0.8) * i / 7, b = -SW - 0.4 + (2 * SW + 0.8) * (i + 1) / 7; cara(nucleo, [F(a, 0.1, 0.085), F(b, 0.1, 0.085), F(b, tf, 0.085), F(a, tf, 0.085)], cEmp.clone().multiplyScalar(0.9 + 0.14 * hz(6000 + i, 30)), null); }
          bloque(solidoN, Bm, -SW - 0.4, SW + 0.4, 0.02, 0.28, -0.1, 0.15, cZocalo);
          cara(nucleo, [F(-SZ, tf, 0.09), F(SZ, tf, 0.09), F(SZ, tb, 0.09), F(-SZ, tb, 0.09)], cEmp.clone().multiplyScalar(0.8), null);
          for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
            const a = -SW + 2 * SW * i / 4, b = -SW + 2 * SW * (i + 1) / 4, e = tb + (TF - tb) * j / 3, g = tb + (TF - tb) * (j + 1) / 3;
            cara(nucleo, [F(a, e, 0.082), F(b, e, 0.082), F(b, g, 0.082), F(a, g, 0.082)], cPatio.clone().lerp(cTierra, 0.35).multiplyScalar(0.9 + 0.14 * hz(6010 + i * 3 + j, 30)), null);
          }
          const c0 = SW + 1.3, c1 = SW + 15, d0 = 0.6, d1 = 21;
          for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) {
            const a = c0 + (c1 - c0) * i / 3, b = c0 + (c1 - c0) * (i + 1) / 3, e = d0 + (d1 - d0) * j / 4, g = d0 + (d1 - d0) * (j + 1) / 4;
            cara(nucleo, [F(a, e, 0.078), F(b, e, 0.078), F(b, g, 0.078), F(a, g, 0.078)], cTierra.clone().lerp(cSurco, 0.3).lerp(cPasto2, 0.15 * hz(6030 + i * 4 + j, 31)).multiplyScalar(0.88 + 0.14 * hz(6030 + i * 4 + j, 30)), null);
          }
          // la galera: dos cuerpos de adobe encalado con zócalo a los lados del zaguán, el muro sobre él y el techo de teja
          for (const [a, b] of [[-SW, -SZ], [SZ, SW]]) {
            bloque(iglesia, Bm, a, b, tf, tb, -0.2, H, cM, false);
            bloque(iglesia, Bm, a < 0 ? a - 0.08 : a, b > 0 ? b + 0.08 : b, tf - 0.08, tb + 0.08, -0.2, 0.72, cZocalo, false);
          }
          bloque(iglesia, Bm, -SZ, SZ, tf, tb, 2.95, H, cM, false);
          bloque(iglesia, Bm, -SZ - 0.3, SZ + 0.3, tf - 0.14, tf + 0.06, 2.75, 3.0, cTabla);                  // el dintel del zaguán
          for (const sg of [-1, 1]) bloque(iglesia, Bm, sg > 0 ? SZ - 0.14 : -SZ + 0.02, sg > 0 ? SZ - 0.02 : -SZ + 0.14, tf + 0.15, tf + 1.95, 0, 2.72, cPuerta);
          techo2(iglesia, iglesia, Bm, -SW, SW, tf, tb, H, 2.2, 0.6, cTeja.clone().multiplyScalar(0.94), cM, 1.0);
          // el corredor: horcones con su zapata, la viga y el tejaván de teja que baja del muro
          const yA = 2.55, yB = 3.0;
          for (let i = 0, n = 9; i <= n; i++) {
            const sp = -SW + 0.5 + (2 * SW - 1) * i / n;
            tubo(iglesia, F(sp, 0.55, 0), F(sp, 0.55, 2.3), 0.14 * M, 8, cMadera.clone().multiplyScalar(0.9 + 0.2 * hz(6050 + i, 32)));
            bloque(iglesia, Bm, sp - 0.24, sp + 0.24, 0.31, 0.79, -0.1, 0.22, cPiedra);
            bloque(iglesia, Bm, sp - 0.55, sp + 0.55, 0.4, 0.7, 2.3, 2.42, cTabla);
          }
          bloque(iglesia, Bm, -SW - 0.4, SW + 0.4, 0.38, 0.74, 2.42, 2.62, cTabla.clone().multiplyScalar(0.92));
          cara(iglesia, [F(-SW - 0.5, -0.3, yA), F(SW + 0.5, -0.3, yA), F(SW + 0.5, tf, yB), F(-SW - 0.5, tf, yB)], cTeja.clone().multiplyScalar(0.96), null);
          for (let sp = -SW - 0.4; sp < SW + 0.5; sp += 1.05) cara(iglesia, [F(sp - 0.08, -0.3, yA + 0.05), F(sp + 0.08, -0.3, yA + 0.05), F(sp + 0.08, tf, yB + 0.05), F(sp - 0.08, tf, yB + 0.05)], cTeja.clone().multiplyScalar(0.78), null);
          cara(iglesia, [F(-SW - 0.5, -0.3, yA - 0.18), F(SW + 0.5, -0.3, yA - 0.18), F(SW + 0.5, -0.3, yA), F(-SW - 0.5, -0.3, yA)], cTeja.clone().multiplyScalar(0.6), fuera);
          // las puertas de los cuartos y sus ventanillas (de noche, algunas encendidas)
          for (const sp of [-12.1, -8.4, -4.7, 4.7, 8.4, 12.1]) {
            const on = noche && hz(6060 + Math.round(sp * 3), 33) < 0.55;
            vano(on ? luzN : iglesia, Bm, sp, tf - 0.04, 0.62, 0, 2.25, on, fuera, cPuerta);
            bloque(iglesia, Bm, sp - 0.78, sp + 0.78, tf - 0.12, tf, 2.25, 2.4, cTabla);
            if (on) brillos.push({ P: F(sp, tf - 1.2, 1.3), g: 2, a: 0 });
          }
          for (const sp of [-10.25, -6.55, 6.55, 10.25]) { vano(iglesia, Bm, sp, tf - 0.04, 0.38, 1.15, 1.85, false, fuera); for (const dx of [-0.13, 0.13]) bloque(iglesia, Bm, sp + dx - 0.025, sp + dx + 0.025, tf - 0.1, tf - 0.04, 1.15, 1.85, cMadera); }
          // el farol colgado de la viga del corredor, junto al zaguán (de noche encendido)
          { const fs = SZ + 1.25, acc = noche ? luzN : solidoN, d = acc.pos.length / 3;
            bloque(solidoN, Bm, fs - 0.03, fs + 0.03, 0.53, 0.59, 2.28, 2.42, cOsc);
            bloque(acc, Bm, fs - 0.17, fs + 0.17, 0.39, 0.73, 1.92, 2.28, noche ? cLuzV : cOsc.clone().lerp(cTabla, 0.4));
            if (noche) { malla.marcarLuz(acc, d, 1); brillos.push({ P: F(fs, 0.2, 2.1), g: 2, a: 0 }); } }
          // la carga que dejaron en el corredor: costales, dos petacas, dos aparejos; y un petate tendido
          for (let i = 0; i < 6; i++) gema(solidoN, ico1, F(5.7 + 0.62 * i, 1.5 + 0.55 * (i % 2), 0.36), 0.36 * M, 0.26 * M, 0.3 * M, hz(6070 + i, 34) * 3, cSaco.clone().multiplyScalar(0.85 + 0.22 * hz(6070 + i, 35)), 0.12);
          for (const [sp, tp] of [[9.6, 1.4], [10.7, 2.3]]) { bloque(solidoN, Bm, sp - 0.5, sp + 0.5, tp - 0.33, tp + 0.33, 0.08, 0.62, cTabla.clone().multiplyScalar(0.85)); bloque(solidoN, Bm, sp - 0.52, sp + 0.52, tp - 0.35, tp + 0.35, 0.62, 0.68, cMadera); }
          for (const sp of [-1.0, 12.4]) { const t0 = 1.1, t1 = 2.4, tm = 1.75; cara(solidoN, [F(sp - 0.5, t0, 0.1), F(sp + 0.5, t0, 0.1), F(sp + 0.5, tm, 0.72), F(sp - 0.5, tm, 0.72)], cTela.clone().multiplyScalar(0.85), fuera); cara(solidoN, [F(sp - 0.5, t1, 0.1), F(sp + 0.5, t1, 0.1), F(sp + 0.5, tm, 0.72), F(sp - 0.5, tm, 0.72)], cTela.clone().multiplyScalar(0.75), Bm.T); }
          { const L = 1.15 * TG, W = 0.5 * TG; cara(solidoN, [F(-10.2 - L, 1.9 - W, 0.1), F(-10.2 + L, 1.9 - W, 0.1), F(-10.2 + L, 1.9 + W, 0.1), F(-10.2 - L, 1.9 + W, 0.1)], cPaja.clone().multiplyScalar(1.05), null); }
          // los cuartos del costado (−s): su techo a dos aguas a lo largo del patio, puertas al patio
          const Lw = TF - 0.4 - tb, Bw = marco(uM - SW + 2.7, vM + tb + Lw / 2, Math.PI / 2);
          bloque(iglesia, Bw, -Lw / 2, Lw / 2, -2.7, 2.7, -0.2, H - 0.4, cM, false);
          bloque(iglesia, Bw, -Lw / 2 - 0.06, Lw / 2 + 0.06, -2.78, 2.78, -0.2, 0.7, cZocalo, false);
          techo2(iglesia, iglesia, Bw, -Lw / 2, Lw / 2, -2.7, 2.7, H - 0.4, 1.7, 0.55, cTeja.clone().multiplyScalar(0.9), cM, 1.0);
          for (const sd of [-Lw / 2 + 2.6, -Lw / 2 + 6.8, -Lw / 2 + 11.0]) { const on = noche && hz(6080 + Math.round(sd * 3), 36) < 0.5; vano(on ? luzN : iglesia, Bw, sd, -2.74, 0.58, 0, 2.15, on, neg(Bw.T), cPuerta); }
          // la caballeriza (+s): muro de afuera con la puerta al corral, horcones, techo de una agua, pesebre y paja
          for (const [a, b] of [[tb, tb + 7.0], [tb + 9.6, TF - 0.4]]) bloque(iglesia, Bm, SW - 0.4, SW, a, b, -0.2, 3.1, cM, false);
          bloque(iglesia, Bm, SW - 0.4, SW, tb + 7.0, tb + 9.6, 2.45, 3.1, cTabla);
          for (let i = 0; i < 5; i++) { const tp = tb + 0.5 + i * 3.05; tubo(iglesia, F(SW - 5.6, tp, 0), F(SW - 5.6, tp, 2.38), 0.12 * M, 8, cMadera.clone().multiplyScalar(0.9 + 0.2 * hz(6090 + i, 37))); }
          bloque(iglesia, Bm, SW - 5.75, SW - 5.45, tb + 0.2, TF - 0.6, 2.38, 2.56, cTabla);
          cara(iglesia, [F(SW + 0.35, tb - 0.1, 3.2), F(SW + 0.35, TF - 0.2, 3.2), F(SW - 6.1, TF - 0.2, 2.6), F(SW - 6.1, tb - 0.1, 2.6)], cTeja.clone().multiplyScalar(0.92), null);
          for (let tp = tb + 0.2; tp < TF - 0.3; tp += 1.05) cara(iglesia, [F(SW + 0.35, tp - 0.08, 3.25), F(SW + 0.35, tp + 0.08, 3.25), F(SW - 6.1, tp + 0.08, 2.65), F(SW - 6.1, tp - 0.08, 2.65)], cTeja.clone().multiplyScalar(0.76), null);
          cara(iglesia, [F(SW - 6.1, tb - 0.1, 2.42), F(SW - 6.1, TF - 0.2, 2.42), F(SW - 6.1, TF - 0.2, 2.6), F(SW - 6.1, tb - 0.1, 2.6)], cTeja.clone().multiplyScalar(0.58), neg(Bm.S));
          for (const tp of [tb + 1.0, tb + 3.6, tb + 6.2]) bloque(solidoN, Bm, SW - 1.3, SW - 1.18, tp - 0.06, tp + 0.06, -0.1, 0.6, cMadera);
          bloque(solidoN, Bm, SW - 1.4, SW - 0.45, tb + 0.8, tb + 6.4, 0.55, 1.0, cTabla, false);
          cara(solidoN, [F(SW - 1.32, tb + 0.88, 0.94), F(SW - 0.53, tb + 0.88, 0.94), F(SW - 0.53, tb + 6.32, 0.94), F(SW - 1.32, tb + 6.32, 0.94)], cPaja.clone().lerp(cMilpa, 0.25), null);
          for (let i = 0; i < 5; i++) gema(solidoN, ico1, F(SW - 4.6 + 3.2 * hz(6100 + i, 38), tb + 1.0 + 11.5 * hz(6100 + i, 39), 0.12), (0.7 + 0.5 * hz(6100 + i, 40)) * M, 0.1 * M, (0.6 + 0.4 * hz(6100 + i, 41)) * M, hz(6100 + i, 42) * 3, cPaja.clone().multiplyScalar(0.95), 0.3);
          // la tapia del fondo con su caballete de teja
          bloque(iglesia, Bm, -SW, SW, TF - 0.4, TF, -0.2, 2.5, cAdobe.clone().lerp(cCal, 0.3), false);
          techo2(iglesia, iglesia, Bm, -SW, SW, TF - 0.4, TF, 2.5, 0.25, 0.12, cTeja.clone().multiplyScalar(0.86), cAdobe, 0);
          // el fogón del patio: piedras en rueda, la olla; de día ceniza y humo, de noche la brasa
          { const fs = -3.6, ft = 17.6;
            for (let i = 0; i < 8; i++) { const a = TAU * i / 8; gema(solidoN, ico, F(fs + 0.62 * Math.cos(a), ft + 0.62 * Math.sin(a), 0.14), 0.2 * M, 0.15 * M, 0.2 * M, a, cPiedra.clone().multiplyScalar(0.8 + 0.25 * hz(6110 + i, 43)), 0.2); }
            const acc = noche ? luzN : nucleo, d = acc.pos.length / 3;
            cara(acc, [F(fs - 0.42, ft - 0.42, 0.13), F(fs + 0.42, ft - 0.42, 0.13), F(fs + 0.42, ft + 0.42, 0.13), F(fs - 0.42, ft + 0.42, 0.13)], noche ? cLuzV : cHueco.clone().lerp(cPiedra, 0.4), null);
            if (noche) { malla.marcarLuz(acc, d, 1); brillos.push({ P: F(fs, ft, 0.6), g: 2, a: 0 }); }
            gema(solidoN, ico1, F(fs, ft, 0.55), 0.36 * M, 0.3 * M, 0.36 * M, 0, cOsc.clone().lerp(cTeja, 0.35), 0.2);
            humos.push({ P: F(fs, ft, 1.0), f: 0.37, a: 0 });
          }
          arboles.push({ u: uM + 4.6, v: vM + 18.8, esc: 0.85, col: -1 });
          // el corral: trancas de palo (con la tranquera al camino real y la puerta de la caballeriza), el abrevadero de cal y canto
          const tranca = (A, B, k) => {
            const [au, av] = [uM + A[0], vM + A[1]], [bu, bv] = [uM + B[0], vM + B[1]], L = Math.hypot(bu - au, bv - av); if (L < 1) return;
            const du = (bu - au) / L, dv = (bv - av) / L, n = Math.max(1, Math.round(L / 2.3)), ww = 0.11, ref = [-(D2(du, dv)[1]), 0, -(D2(du, dv)[0])];
            for (let i = 0; i <= n; i++) {
              const u = au + du * L * i / n, v = av + dv * L * i / n, hh = 1.55 * (0.94 + 0.1 * hz(k * 41 + i, 44)), cc = cMadera.clone().multiplyScalar(0.82 + 0.25 * hz(k * 41 + i, 45));
              cara(solidoN, [E(u - dv * ww, v + du * ww, -0.1), E(u + dv * ww, v - du * ww, -0.1), E(u + dv * ww, v - du * ww, hh), E(u - dv * ww, v + du * ww, hh)], cc, null);
              cara(solidoN, [E(u - du * ww, v - dv * ww, -0.1), E(u + du * ww, v + dv * ww, -0.1), E(u + du * ww, v + dv * ww, hh), E(u - du * ww, v - dv * ww, hh)], cc.clone().multiplyScalar(0.8), null);
            }
            for (const y of [0.45, 0.88, 1.3]) for (const sg of [-1, 1]) cara(solidoN, [E(au - dv * 0.12 * sg, av + du * 0.12 * sg, y), E(bu - dv * 0.12 * sg, bv + du * 0.12 * sg, y), E(bu - dv * 0.12 * sg, bv + du * 0.12 * sg, y + 0.13), E(au - dv * 0.12 * sg, av + du * 0.12 * sg, y + 0.13)], cTabla.clone().multiplyScalar(0.78), [ref[0] * sg, 0, ref[2] * sg]);
          };
          tranca([c0, d0], [c1, d0], 1); tranca([c1, d0], [c1, 5.6], 2); tranca([c1, 9.6], [c1, d1], 3); tranca([c1, d1], [c0, d1], 4);
          tranca([c0, d1], [c0, tb + 9.6], 5); tranca([c0, tb + 7.0], [c0, d0], 6);
          for (const tp of [5.6, 9.6]) tubo(solidoN, F(c1, tp, -0.1), F(c1, tp, 1.85), 0.16 * M, 8, cMadera.clone().multiplyScalar(0.8));
          { const a0 = c0 + 3.0, a1 = c0 + 8.4, b0 = d0 + 0.6, b1 = d0 + 1.5, cP = cPiedra.clone().lerp(cCal, 0.3);
            for (const [x0, x1, y0, y1] of [[a0, a1, b0, b0 + 0.16], [a0, a1, b1 - 0.16, b1], [a0, a0 + 0.16, b0, b1], [a1 - 0.16, a1, b0, b1]]) bloque(solidoN, Bm, x0, x1, y0, y1, -0.1, 0.66, cP);
            cara(solidoN, [F(a0 + 0.16, b0 + 0.16, 0.5), F(a1 - 0.16, b0 + 0.16, 0.5), F(a1 - 0.16, b1 - 0.16, 0.5), F(a0 + 0.16, b1 - 0.16, 0.5)], cAgua, null);
            cara(nucleo, [F(a0 - 0.6, b1, 0.081), F(a1 + 0.6, b1, 0.081), F(a1 + 0.6, b1 + 1.4, 0.081), F(a0 - 0.6, b1 + 1.4, 0.081)], cSurco.clone().multiplyScalar(0.85), null);
          }
          gema(solidoN, ico1, F(c1 - 2.2, d1 - 2.2, 0.4), 1.3 * M, 0.55 * M, 1.0 * M, 0.4, cPaja, 0.25);
          gema(solidoN, ico1, F(c1 - 3.6, d1 - 1.5, 0.3), 0.9 * M, 0.4 * M, 0.8 * M, 1.2, cPaja.clone().multiplyScalar(0.9), 0.25);
        }

        // ================= LA TRAZA: el contorno de cada manzana (tinta), la tierra de sus calles y sus patios, y las casas
        const calles = nuevoRev(), ptsTinta = [];
        const bls = p.bloques.map(([i, j, q], b) => ({ i, j, q, b, cu: i * PASO, cv: j * PASO }));
        const NB = bls.length, I0 = 0.04, I1 = 0.6;
        bls.forEach((B) => { B.s0 = I0 + (I1 - I0) * B.b / NB; B.s1 = I0 + (I1 - I0) * (B.b + 1) / NB; });
        for (const B of bls) {
          const cont = [[-H2, -H2], [H2, -H2], [H2, H2], [-H2, H2], [-H2, -H2]], per = polil(cont), nn = 24;
          for (let i = 0; i <= nn; i++) {
            const [a, b] = enPol(per, per.L * i / nn), [X, Y] = W2(B.cu + a, B.cv + b);
            ptsTinta.push({ v: new THREE.Vector3(X, ctx.suelo(X, Y) + (BASE + 0.45) * M, -Y), s: B.s0 + (B.s1 - B.s0) * i / nn, salto: i === nn });
          }
          // la media calle alrededor de la manzana: aparece bajo la pluma, lado por lado
          const w = CW / 2 + 0.4;
          for (let q = 0; q < 4; q++) {
            const sa = B.s0 + (B.s1 - B.s0) * q / 4, sb = B.s0 + (B.s1 - B.s0) * (q + 1) / 4;
            const [A, Bq] = [cont[q], cont[q + 1]], du = (Bq[0] - A[0]) / MZ, dv = (Bq[1] - A[1]) / MZ, nu = dv, nv = -du;   // hacia afuera
            const P = (pt, e, s) => [E(B.cu + pt[0] + nu * e, B.cv + pt[1] + nv * e, 0.08), s];
            const a0 = P([A[0] - du * w, A[1] - dv * w], 0, sa), b0 = P([Bq[0] + du * w, Bq[1] + dv * w], 0, sb), b1 = P([Bq[0] + du * w, Bq[1] + dv * w], w, sb), a1 = P([A[0] - du * w, A[1] - dv * w], w, sa);
            cara(calles, [a0[0], b0[0], b1[0], a1[0]], cCalle.clone().multiplyScalar(0.92 + 0.12 * hz(B.b * 4 + q, 28)), null, [sa, sb, sb, sa]);
          }
          if (B.q === "casas") {                                          // el patio de la manzana, al cerrarse su contorno
            calles.sv = B.s1;
            const n = 4;
            for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
              const a = -H2 + MZ * i / n, b = -H2 + MZ * (i + 1) / n, e = -H2 + MZ * j / n, f = -H2 + MZ * (j + 1) / n;
              cara(calles, [E(B.cu + a, B.cv + e, 0.075), E(B.cu + b, B.cv + e, 0.075), E(B.cu + b, B.cv + f, 0.075), E(B.cu + a, B.cv + f, 0.075)],
                cTierra.clone().lerp(cPatio, 0.3).lerp(cPasto2, 0.3 + 0.45 * ruido(B.cu + a, B.cv + e, 16, 29)).multiplyScalar(0.9 + 0.12 * hz(B.b * 31 + i * 4 + j, 30)), null);
            }
          }
        }
        const cintaTinta = (pts, ancho, alfa, orden) => {
          if (pts.length < 2) return null;
          const mat = new THREE.ShaderMaterial({ uniforms: { ...ctx.uComun(), uAncho: { value: ancho }, cColor: { value: cTinta.clone() }, cPunta: { value: cLuz.clone() },
            uAlfa: { value: alfa }, uDib: { value: 2 }, uFade: { value: 1 }, uPunta: { value: 0 } },
            vertexShader: ctx.VERT_CINTA, fragmentShader: FRAG_TINTA, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12 });
          const m = new THREE.Mesh(ctx.geoCinta(pts), mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m);
          return ctx.registrarCinta(mat, ancho, alfa);
        };
        const tinta = cintaTinta(ptsTinta, 2.6, 0.95, 7);
        if (tinta) ctx.linea(p.id, tinta);

        // ---- las casas de la traza: por manzana, un trozo por lado que sube en su turno
        const trozosT = [];
        const casa = (T, Bm, s0, s1, k) => {
          const F = Bm.F, out = neg(Bm.T), L = s1 - s0, sm = (s0 + s1) / 2;
          if (viejo) {
            if (hz(k, 40) < 0.55) {                                       // rancho de bajareque o caña con techo de paja
              const D = 4.6 + 1.0 * hz(k, 41), colM = (hz(k, 42) < 0.5 ? cCana : cBajareque).clone().multiplyScalar(0.9 + 0.14 * hz(k, 43));
              bloque(T, Bm, s0 + 0.4, s1 - 0.4, 0.6, 0.6 + D, 0, 2.3, colM, false);
              for (const [s, t] of [[s0 + 0.4, 0.6], [s1 - 0.4, 0.6], [s0 + 0.4, 0.6 + D], [s1 - 0.4, 0.6 + D]]) bloque(T, Bm, s - 0.1, s + 0.1, t - 0.1, t + 0.1, 0, 2.4, cMadera, false);
              techo4(T, Bm, s0 + 0.4, s1 - 0.4, 0.6, 0.6 + D, 2.3, 2.1, 0.7, cPaja.clone().multiplyScalar(0.9 + 0.14 * hz(k, 44)));
              const sp = sm + (hz(k, 45) - 0.5) * (L - 2.5), on = noche && hz(k, 46) < 0.6;
              vano(T, Bm, sp, 0.57, 0.45, 0, 1.8, on, out);
              return { on, P: F(sp, -0.6, 0.9), humo: hz(k, 47) < 0.45 ? F(sm, 0.6 + D * 0.5, 4.2) : null };
            }
            const D = 5.0 + 1.0 * hz(k, 41), H = 2.8, cM = (hz(k, 48) < 0.5 ? cAdobe : cCal).clone().multiplyScalar(0.92 + 0.1 * hz(k, 43));
            bloque(T, Bm, s0 + 0.1, s1 - 0.1, -0.1, D + 0.1, -0.2, 0.4, cZocalo);
            bloque(T, Bm, s0 + 0.2, s1 - 0.2, 0, D, 0.4, H, cM, false);
            techo2(T, T, Bm, s0 + 0.2, s1 - 0.2, 0, D, H, D * 0.32, 0.6, cTeja.clone().multiplyScalar(0.9 + 0.12 * hz(k, 49)), cM, 1.0);
            const sp = sm + (hz(k, 45) - 0.5) * (L - 3);
            vano(T, Bm, sp, -0.04, 0.6, 0, 2.1, false, out, cPuerta);
            const on = noche && hz(k, 46) < 0.4, sw = sp + (sp > sm ? -2.0 : 2.0);
            vano(T, Bm, sw, -0.04, 0.45, 1.0, 1.9, on, out);
            let humo = null;
            if (hz(k, 47) < 0.5) { const sc = sm + (hz(k, 66) - 0.5) * (L - 4); bloque(T, Bm, sc - 1.5, sc + 1.5, D + 2.4, D + 5.0, 0, 1.9, cCana.clone().multiplyScalar(0.85 + 0.15 * hz(k, 67)), false); techo4(T, Bm, sc - 1.5, sc + 1.5, D + 2.4, D + 5.0, 1.9, 1.5, 0.45, cPaja.clone().multiplyScalar(0.85)); humo = F(sc, D + 3.7, 3.2); }
            return { on, P: F(sw, -0.6, 1.5), humo };
          }
          // 1950: adobe encalado con teja; algunas con lámina, otras cementadas con cornisa
          const x = hz(k, 40), tipo = x < 0.14 ? "lamina" : x < 0.34 ? "cornisa" : "teja";
          const D = 6.0 + 1.2 * hz(k, 41), H = 3.2 + 0.5 * hz(k, 42);
          const tinte = hz(k, 50), cM = (tipo === "cornisa" ? cCal.clone().multiplyScalar(1.06).lerp(tonos.medio, 0.1 * tinte) : cCal.clone().lerp(cAdobe, 0.18 * hz(k, 43)).lerp(tonos.arena, 0.1 * tinte)).multiplyScalar(0.93 + 0.1 * hz(k, 51));
          bloque(T, Bm, s0 + 0.05, s1 - 0.05, -0.12, D + 0.1, -0.2, 0.65, cZocalo.clone().multiplyScalar(0.9 + 0.15 * hz(k, 52)));
          bloque(T, Bm, s0 + 0.1, s1 - 0.1, 0, D, 0.65, H, cM, false);
          if (tipo === "cornisa") {
            bloque(T, Bm, s0 + 0.1, s1 - 0.1, -0.05, 0.35, H, H + 0.9, cM);
            bloque(T, Bm, s0 - 0.02, s1 + 0.02, -0.24, 0.35, H + 0.72, H + 0.95, cM.clone().multiplyScalar(1.06));
            bloque(T, Bm, s0 - 0.02, s1 + 0.02, -0.18, 0.2, H - 0.25, H - 0.05, cM.clone().multiplyScalar(1.04));
            techo2(T, T, Bm, s0 + 0.1, s1 - 0.1, 0.35, D, H, (D - 0.35) * 0.24, 0.25, cTeja.clone().multiplyScalar(0.9 + 0.1 * hz(k, 49)), cM, 1.0);
          } else {
            const lam = tipo === "lamina";
            techo2(T, T, Bm, s0 + 0.1, s1 - 0.1, 0, D, H, D * (lam ? 0.2 : 0.3), 0.65, (lam ? cLamina : cTeja).clone().multiplyScalar(0.9 + 0.12 * hz(k, 49)), cM, lam ? 0.55 : 1.0);
          }
          const sp = sm + (hz(k, 45) - 0.5) * (L - 3.4);
          bloque(T, Bm, sp - 0.85, sp + 0.85, -0.1, 0.02, 0, 2.55, cM.clone().multiplyScalar(0.9));
          vano(T, Bm, sp, -0.14, 0.7, 0, 2.4, false, out, cPuerta);
          let luz = null;
          for (const sv of [sp - 2.6, sp + 2.6, sp + (sp > sm ? -5.2 : 5.2)]) if (sv > s0 + 1.2 && sv < s1 - 1.2) {
            const on = noche && hz(k + Math.round(sv * 3), 53) < 0.35;
            bloque(T, Bm, sv - 0.7, sv + 0.7, -0.12, 0.02, 0.95, 1.08, cPiedra);
            vano(T, Bm, sv, -0.06, 0.55, 1.1, 2.4, on, out);
            if (on && !luz) luz = F(sv, -0.6, 1.8);
          }
          let humo = null;
          if (hz(k, 47) < 0.42 && L > 6) {
            const sc = s0 + 1.8 + (L - 3.6) * hz(k, 66), t0s = D + 2.2, t1s = D + 5.4, cS = cAdobe.clone().lerp(cCal, 0.5 * hz(k, 67));
            bloque(T, Bm, sc - 1.6, sc + 1.6, t0s, t1s, -0.2, 2.3, cS, false);
            cara(T, [F(sc - 1.9, t0s - 0.3, 2.65), F(sc + 1.9, t0s - 0.3, 2.65), F(sc + 1.9, t1s + 0.3, 2.15), F(sc - 1.9, t1s + 0.3, 2.15)], (hz(k, 68) < 0.5 ? cLamina : cTeja).clone().multiplyScalar(0.9), null);
            vano(T, Bm, sc, t0s - 0.03, 0.45, 0, 1.8, false, out, cPuerta);
            if (hz(k, 69) < 0.55) humo = F(sc, (t0s + t1s) / 2, 3.2);
          }
          return { on: !!luz, P: luz, humo };
        };
        const tapia = (T, Bm, s0, s1, k) => {
          if (s1 - s0 < 0.8) return;
          if (viejo) { for (let s = s0 + 0.3; s < s1; s += 1.6) bloque(T, Bm, s - 0.07, s + 0.07, 0.15, 0.3, 0, 1.4 + 0.2 * hz(k + Math.round(s * 5), 54), cMadera); bloque(T, Bm, s0, s1, 0.18, 0.26, 0.8, 0.88, cMadera.clone().multiplyScalar(0.8)); return; }
          bloque(T, Bm, s0, s1, 0.05, 0.45, -0.2, 2.2, cAdobe.clone().lerp(cCal, 0.5 * hz(k, 55)).multiplyScalar(0.93 + 0.08 * hz(k, 56)), false);
          techo2(T, T, Bm, s0, s1, 0.05, 0.45, 2.2, 0.28, 0.12, cTeja.clone().multiplyScalar(0.88), cAdobe, 0);
        };
        for (const B of bls) {
          if (B.q !== "casas" && B.q !== "cabildo") continue;
          const sides = B.q === "cabildo" ? [1, 2, 3] : [0, 1, 2, 3];
          const MAR = [[0, -H2, 0], [H2, 0, Math.PI / 2], [0, H2, Math.PI], [-H2, 0, -Math.PI / 2]];
          const a0 = B.s1 + 0.02;
          for (const q of sides) {
            const [du, dv, an] = MAR[q], Bm = marco(B.cu + du, B.cv + dv, an), T = nuevoTrozo(B.cu + du, B.cv + dv);
            const ka = a0 + 0.035 * q + 0.02 * hz(B.b * 4 + q, 57);
            let pos = -H2, n = 0;
            const fin = H2 - 7.2;
            while (pos < fin - 1.5) {
              const k = 3000 + B.b * 400 + q * 60 + n++;
              const pCasa = viejo ? 0.62 : 0.8;
              if (n === 1 || hz(k, 58) < pCasa) {
                let L = viejo ? 5 + 3 * hz(k, 59) : 7 + 5 * hz(k, 59);
                if (fin - (pos + L) < 4) L = fin - pos;
                if (L < 4) { tapia(T, Bm, pos, fin, k); break; }
                const res = casa(T, Bm, pos, pos + L, k), bnd = pos + L;
                if (bnd > -H2 + 8 && bnd < H2 - 15) {                     // la medianera del solar, de la casa hacia adentro
                  const Lw = 17 + 7 * hz(k, 70);
                  if (viejo) { for (let tt = 6; tt < Lw; tt += 1.9) bloque(T, Bm, bnd - 0.07, bnd + 0.07, tt - 0.07, tt + 0.07, 0, 1.3 + 0.2 * hz(k + Math.round(tt * 3), 71), cMadera); bloque(T, Bm, bnd - 0.04, bnd + 0.04, 6, Lw, 0.75, 0.82, cMadera.clone().multiplyScalar(0.8)); }
                  else { bloque(T, Bm, bnd - 0.2, bnd + 0.2, 5.5, Lw, -0.2, 1.9, cAdobe.clone().lerp(cCal, 0.4 * hz(k, 72)).multiplyScalar(0.92 + 0.08 * hz(k, 73)), false); bloque(T, Bm, bnd - 0.28, bnd + 0.28, 5.5, Lw, 1.9, 2.05, cTeja.clone().multiplyScalar(0.85), true); }
                }
                if (res.on && res.P) brillos.push({ P: res.P, g: 0, a: Math.min(0.99, ka + 0.2) });
                if (res.humo) humos.push({ P: res.humo, f: hz(k, 60), a: Math.min(0.99, ka + 0.2) });
                pos += L;
              } else {
                const g = Math.min(fin - pos, 3 + 4 * hz(k, 61));
                tapia(T, Bm, pos, pos + g, k); pos += g;
              }
            }
            const m = ponerTrozo(T, 3);
            if (m) trozosT.push({ m, a: ka, b: Math.min(0.995, ka + 0.2) });
            if (B.q === "casas") for (let i = 0; i < 2; i++) if (hz(B.b * 13 + q * 3 + i, 74) < 0.75) {
              const [u, v] = Bm.L2(-H2 + 10 + (MZ - 26) * hz(B.b * 13 + q * 3 + i, 75), 11 + 10 * hz(B.b * 13 + q * 3 + i, 76));
              arboles.push({ u, v, esc: 0.6 + 0.3 * hz(B.b * 13 + q * 3 + i, 77), tr: [ka + 0.05, ka + 0.25] });
            }
          }
          if (B.q === "casas") for (let i = 0; i < 3; i++) if (hz(B.b * 7 + i, 62) < 0.8) {
            arboles.push({ u: B.cu + (hz(B.b * 7 + i, 63) - 0.5) * 30, v: B.cv + (hz(B.b * 7 + i, 64) - 0.5) * 30, esc: 0.75 + 0.3 * hz(B.b * 7 + i, 65), tr: [a0 + 0.1, a0 + 0.3] });
          }
        }

        // ================= LA CIUDAD del horizonte (techos bajos), del lado de +u
        const ciudad = malla.nueva();
        if (CIU) {
          const BW = 52, SW = 9;
          for (let bu = UC + 4; bu < UE - 20; bu += BW + SW) for (let bv = vC + 5; bv < R0 - 20; bv += BW + SW) for (const sg of [1, -1]) {
            const v0b = sg > 0 ? bv : 2 * vC - bv - BW, kb = Math.round(bu * 3 + v0b * 7);
            if (v0b < -R0 + 20 || v0b + BW > R0 - 20) continue;
            for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
              const k = kb * 17 + i * 4 + j;
              if (bu < UC + 20 && i === 0 && hz(k, 70) < 0.45) continue;   // un borde que no es recto
              const u0 = bu + i * 13 + 0.8, v0 = v0b + j * 13 + 0.8, h = hz(k, 71) < 0.12 ? 6 + 3 * hz(k, 72) : 3 + 1.6 * hz(k, 72);
              const Bm = marco(u0 + 5.7, v0 + 5.7, 0);
              const cw = cBlock.clone().lerp(cCal, 0.4 * hz(k, 73)).lerp(tonos.arena, 0.15 * hz(k, 74)).multiplyScalar(0.9 + 0.12 * hz(k, 75));
              bloque(ciudad, Bm, -5.7, 5.7, -5.7, 5.7, -0.2, h, cw, false);
              const top = hz(k, 76) < 0.4 ? cLamina : hz(k, 76) < 0.75 ? cLosa : cTeja.clone().lerp(cLosa, 0.3);
              cara(ciudad, [Bm.F(-5.9, -5.9, h), Bm.F(5.9, -5.9, h), Bm.F(5.9, 5.9, h), Bm.F(-5.9, 5.9, h)], top.clone().multiplyScalar(0.9 + 0.15 * hz(k, 77)), UP);
              if (noche) { const Bw = marco(u0 + 5.7, v0 + 5.7, -Math.PI / 2); for (const sv of [-2.5, 2.5]) if (hz(k * 3 + Math.round(sv), 78) < 0.55) vano(ciudad, Bw, sv, -5.73, 0.7, 1.2, 2.2, true, neg(Bw.T)); }
              if (noche && hz(k, 79) < 0.3) brillos.push({ P: Bm.F(-6.5, 0, 1.8), g: 2, a: 0 });
            }
          }
        }

        // ================= LAS COLONIAS: lotes en franjas a los dos lados del camino, de la ciudad hasta tocar el pueblo
        const LF = 8, LD = 15, NL = 10, CWc = 8;
        const slots = [];
        for (let u = U0 + 4, n = 0; u + LF <= UC - 6; n++) { slots.push(u); u += LF; if ((n + 1) % NL === 0) u += CWc; }
        const nS = slots.length, porNivel = 2 * nS, nLot = clamp(p.lotes | 0, 0, 200);
        const niveles = Math.max(1, Math.ceil(nLot / Math.max(1, porNivel)));
        const dNivel = (n) => 7 + n * LD + Math.floor(n / 2) * CWc;
        const lotes = [];
        for (let n = 0; n < niveles; n++) {
          const fila = [];
          for (const sg of [1, -1]) slots.forEach((u, i) => fila.push({ u, sg, n, i }));
          fila.sort((a, b) => b.u - a.u || a.sg - b.sg);
          for (const L of fila) { if (lotes.length >= nLot) break; if (dNivel(L.n) + LD > R0 - 12 - Math.abs(vC)) continue; lotes.push(L); }
        }
        lotes.forEach((L, i) => { L.ord = p.orden === "azar" ? hz(i, 80) : (UC - L.u) / Math.max(1, UC - U0) + 0.02 * L.n + 0.001 * (L.sg > 0 ? 0 : 1); });
        lotes.sort((a, b) => a.ord - b.ord);
        const nCh = Math.max(1, Math.min(NCC, lotes.length));
        const colRev = nuevoRev(), trozosC = [];
        for (let ch = 0; ch < nCh; ch++) {
          const de = Math.floor(ch * lotes.length / nCh), a = Math.floor((ch + 1) * lotes.length / nCh), Ls = lotes.slice(de, a);
          if (!Ls.length) continue;
          const cu0 = Ls.reduce((x, L) => x + L.u + LF / 2, 0) / Ls.length, cv0 = Ls.reduce((x, L) => x + vC + L.sg * (dNivel(L.n) + LD / 2), 0) / Ls.length;
          const Te = nuevoTrozo(cu0, cv0), Tc = nuevoTrozo(cu0, cv0);
          const aE = 0.04 + 0.40 * ch / nCh, aH = 0.36 + 0.54 * ch / nCh;
          for (const L of Ls) {
            const d0 = dNivel(L.n), v0 = vC + L.sg * d0, v1 = vC + L.sg * (d0 + LD), va = Math.min(v0, v1), vb = Math.max(v0, v1), k = 7000 + Math.round(L.u * 3) * 7 + L.n * 2 + (L.sg > 0 ? 1 : 0);
            // la tierra del lote (con el frente)
            colRev.sv = sFrente(L.u) + 0.015;
            cara(colRev, [E(L.u + 0.3, va + 0.3, 0.085), E(L.u + LF - 0.3, va + 0.3, 0.085), E(L.u + LF - 0.3, vb - 0.3, 0.085), E(L.u + 0.3, vb - 0.3, 0.085)], cTierra.clone().lerp(cCalle, 0.4).multiplyScalar(0.9 + 0.12 * hz(k, 81)), null);
            // estacas en las cuatro esquinas y el cordel del frente y de un costado
            const Bs = marco(L.u, va, 0);
            for (const [s, t] of [[0.2, 0.2], [LF - 0.2, 0.2], [LF - 0.2, LD - 0.2], [0.2, LD - 0.2]]) { bloque(Te, Bs, s - 0.06, s + 0.06, t - 0.06, t + 0.06, 0, 0.85, cMadera, true); bloque(Te, Bs, s - 0.075, s + 0.075, t - 0.075, t + 0.075, 0.7, 0.9, cEstaca, true); }
            const tF = L.sg > 0 ? (L.n % 2 === 0 ? 0.2 : LD - 0.2) : (L.n % 2 === 0 ? LD - 0.2 : 0.2);
            bloque(Te, Bs, 0.2, LF - 0.2, tF - 0.025, tF + 0.025, 0.5, 0.55, cCordel, true);
            bloque(Te, Bs, LF - 0.225, LF - 0.175, 0.2, LD - 0.2, 0.5, 0.55, cCordel, true);
            // la casa: igual a todas (una planta, losa con pretil, puerta y ventana al frente)
            const front = L.sg > 0 ? (L.n % 2 === 0 ? -1 : 1) : (L.n % 2 === 0 ? 1 : -1);   // hacia dónde mira el frente (en v)
            const tf = front < 0 ? 2.0 : LD - 2.0, tb = front < 0 ? 10.5 : LD - 10.5, t0 = Math.min(tf, tb), t1 = Math.max(tf, tb), Hc = 2.9;
            const cw = cBlock.clone().multiplyScalar(0.97 + 0.06 * hz(k, 82));
            bloque(Tc, Bs, 0.5, LF - 0.5, t0, t1, -0.15, Hc, cw, false);
            bloque(Tc, Bs, 0.35, LF - 0.35, t0 - 0.15, t1 + 0.15, Hc, Hc + 0.2, cLosa, true);
            for (const [a2, b2, c2, d2] of [[0.35, LF - 0.35, t0 - 0.15, t0 + 0.05], [0.35, LF - 0.35, t1 - 0.05, t1 + 0.15], [0.35, 0.55, t0 - 0.15, t1 + 0.15], [LF - 0.55, LF - 0.35, t0 - 0.15, t1 + 0.15]]) bloque(Tc, Bs, a2, b2, c2, d2, Hc + 0.2, Hc + 0.55, cw.clone().multiplyScalar(0.94), true);
            const tv = front < 0 ? t0 - 0.03 : t1 + 0.03, refF = front < 0 ? neg(Bs.T) : Bs.T;
            vano(Tc, Bs, 2.0, tv, 0.5, 0, 2.15, false, refF, cPuerta);
            const on = noche && hz(k, 83) < 0.6;
            vano(Tc, Bs, 5.3, tv, 0.8, 1.0, 2.1, on, refF);
            if (on) brillos.push({ P: Bs.F(5.3, tv + front * 0.7, 1.6), g: 1, a: Math.min(0.99, aH + 0.08) });
          }
          trozosC.push({ e: ponerTrozo(Te, 3), h: ponerTrozo(Tc, 3), aE, aH, cu: cu0, cv: cv0 });
        }
        // las calles de tierra de la colonia (con el frente): la de atrás de cada par de filas y las transversales
        if (lotes.length) {
          const maxN = Math.max(...lotes.map((L) => L.n));
          for (const sg of [1, -1]) for (let n = 1; n <= maxN; n += 2) {
            const ent = lotes.filter((L) => L.sg === sg && (L.n === n || L.n === n + 1)); if (!ent.length) continue;
            const ua = Math.min(...ent.map((L) => L.u)), ub = Math.max(...ent.map((L) => L.u)) + LF, d = dNivel(n) + LD, va = vC + sg * d, vb = vC + sg * (d + CWc);
            for (let u = ua; u < ub; u += 8) { const u2 = Math.min(ub, u + 8); cara(colRev, [E(u, va, 0.09), E(u2, va, 0.09), E(u2, vb, 0.09), E(u, vb, 0.09)], cCalle.clone().multiplyScalar(0.92 + 0.1 * hz(Math.round(u) * 3 + n, 84)), null, [sFrente(u), sFrente(u2), sFrente(u2), sFrente(u)]); }
          }
          for (let i = NL; i < nS; i += NL) {
            const uc = slots[i] - CWc, ent = lotes.filter((L) => Math.abs(L.u - slots[i]) < 0.5 || Math.abs(L.u - slots[i - 1]) < 0.5); if (!ent.length) continue;
            for (const sg of [1, -1]) {
              const nn = Math.max(-1, ...ent.filter((L) => L.sg === sg).map((L) => L.n)); if (nn < 0) continue;
              const va = vC + sg * 5, vb = vC + sg * (dNivel(nn) + LD + (nn % 2 === 1 ? CWc : 0));
              colRev.sv = sFrente(uc);
              cara(colRev, [E(uc, va, 0.09), E(uc + CWc, va, 0.09), E(uc + CWc, vb, 0.09), E(uc, vb, 0.09)], cCalle.clone().multiplyScalar(0.95), null);
            }
          }
        }
        // la calzada asfaltada (se tiende desde la ciudad hacia el pueblo) con su raya
        const calz = nuevoRev(), sCalz = (u) => 0.3 + 0.3 * clamp((UE - u) / Math.max(1, UE - hiu), 0, 1);
        for (let u = hiu - 4; u < UE; u += 10) {
          const u2 = Math.min(UE, u + 10);
          cara(calz, [E(u, vC - 4.6, 0.11), E(u2, vC - 4.6, 0.11), E(u2, vC + 4.6, 0.11), E(u, vC + 4.6, 0.11)], cAsfalto.clone().multiplyScalar(0.95 + 0.08 * hz(Math.round(u), 85)), null, [sCalz(u), sCalz(u2), sCalz(u2), sCalz(u)]);
          for (const d of [-4.4, 4.4]) cara(calz, [E(u, vC + d - 0.12, 0.125), E(u2, vC + d - 0.12, 0.125), E(u2, vC + d + 0.12, 0.125), E(u, vC + d + 0.12, 0.125)], cRaya.clone().multiplyScalar(0.8), null, [sCalz(u), sCalz(u2), sCalz(u2), sCalz(u)]);
          cara(calz, [E(u + 1, vC - 0.12, 0.13), E(u + 5, vC - 0.12, 0.13), E(u + 5, vC + 0.12, 0.13), E(u + 1, vC + 0.12, 0.13)], cRaya, null, [sCalz(u + 1), sCalz(u + 5), sCalz(u + 5), sCalz(u + 1)]);
        }

        // ================= las mallas fijas y las que se revelan
        mk(suelo, { desfase: 1, textura: 0.5 }, 2, true);
        mk(campos, { desfase: 2, textura: 0.4 }, 2, true);
        mk(surcos, { desfase: 3 }, 2, true);
        mk(caminos, { desfase: 3, textura: 0.3 }, 2, true);
        mk(nucleo, { desfase: 3, textura: 0.3 }, 2, true);
        mk(plantas, { lejos: 0.2 }, 3);
        mk(cercas, {}, 3);
        mk(solidoN, {}, 3);
        mk(iglesia, { lejos: 0.4 }, 3);
        mk(luzN, { luz: true, desfase: 1 }, 4);
        mk(ciudad, { lejos: 0.5, luz: true }, 3);
        const matCalles = ponerRev(calles, 3, 2), matCol = ponerRev(colRev, 4, 2), matCalz = ponerRev(calz, 5, 2), matCercaC = ponerRev(cercasCol, 0, 3, true);

        // ================= brillo de las luces (tiembla) y humo de las cocinas: puntos con su compuerta de fase
        const uPx = { value: 1 }, uT = { value: 0 }, uTr = { value: 1 }, uCo = { value: 0 };
        if (noche && brillos.length) {
          const g = new THREE.BufferGeometry(), pos = new Float32Array(brillos.length * 3), fa = new Float32Array(brillos.length * 3);
          brillos.forEach((b, i) => { pos.set(b.P, i * 3); fa.set([hz(i, 90), b.g, b.a], i * 3); });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 3));
          const mB = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uTr, uCo, uTam: { value: 3.6 * M }, cA: { value: cLuz.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx, uTam, uT, uTr, uCo; attribute vec3 aF; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
              " float on = aF.y < 0.5 ? step(aF.z, uTr) : (aF.y < 1.5 ? step(aF.z, uCo) : 1.0);" +
              " gl_PointSize = on * clamp(uTam * uPx / max(1e-3, -mv.z), 1.5, 30.0); vA = on * (0.8 + 0.12 * sin(uT * 7.3 + aF.x * 40.0) + 0.08 * sin(uT * 2.9 + aF.x * 17.0)); }",
            fragmentShader: sRGB + "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0 || vA < 0.01) discard; float a = 0.45 * vA * exp(-r * r * 4.5); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          const m = new THREE.Points(g, mB); m.frustumCulled = false; m.renderOrder = 9; scene.add(m);
        }
        if (humos.length) {
          const NPh = 7, g = new THREE.BufferGeometry(), pos = new Float32Array(humos.length * NPh * 3), fa = new Float32Array(humos.length * NPh * 3);
          humos.forEach((h, i) => { for (let j = 0; j < NPh; j++) { pos.set(h.P, (i * NPh + j) * 3); fa.set([h.f, j / NPh, h.a], (i * NPh + j) * 3); } });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 3));
          const vi = D2(Math.cos(2.2), Math.sin(2.2));
          const mH = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uTr, uM: { value: M }, uV: { value: new THREE.Vector2(vi[0], -vi[1]) }, cA: { value: cHumo.clone() }, uK: { value: noche ? 0.14 : 0.38 } },
            transparent: true, depthWrite: false,
            vertexShader: "uniform float uPx, uT, uM, uTr; uniform vec2 uV; attribute vec3 aF; varying float vA; void main(){ float on = step(aF.z, uTr); float a = fract(uT / 7.0 + aF.x + aF.y); vec3 p = position + vec3(uV.x * a * a * 5.0, a * 8.0, uV.y * a * a * 5.0) * uM; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = on * clamp((0.6 + 2.6 * a) * uM * uPx / max(1e-3, -mv.z), 1.0, 70.0); vA = on * (1.0 - a) * smoothstep(0.0, 0.12, a); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * vA * exp(-r * r * 2.6); if (a < 0.004) discard; gl_FragColor = vec4(srgb(cA), a); }" });
          const m = new THREE.Points(g, mH); m.frustumCulled = false; m.renderOrder = 8; scene.add(m);
        }

        // ================= los animales y la carreta (metros del objeto: x adelante, y arriba, z a su derecha)
        const T3 = (x, y, z) => [x, y, z];
        const matAn = malla.material(); mats.push(matAn);
        const geo = (fn) => { const a = malla.nueva(); fn(a); return malla.geometria(a); };
        const geoPata = (largo, rr, col) => geo((a) => { tubo(a, T3(0, 0.05, 0), T3(0, -largo + 0.08, 0), rr, 6, col); tubo(a, T3(0, -largo + 0.1, 0), T3(0, -largo, 0), rr * 1.25, 6, cHueco); });
        const geoPataMula = geoPata(0.97, 0.055, cMula), geoPataBuey = geoPata(1.0, 0.085, cBuey);
        const geoMula = geo((a) => {
          gema(a, ico1, T3(0, 1.05, 0), 0.72, 0.3, 0.25, 0, cMula, 0.1);
          tubo(a, T3(0.52, 1.12, 0), T3(0.86, 1.5, 0), 0.13, 8, cMula);
          gema(a, ico1, T3(1.0, 1.42, 0), 0.27, 0.12, 0.11, 0, cMula, 0.1);
          for (const z of [-0.06, 0.06]) tubo(a, T3(0.86, 1.56, z), T3(0.8, 1.86, z * 2.2), 0.03, 4, cMula);
          tubo(a, T3(-0.7, 1.14, 0), T3(-0.84, 0.62, 0), 0.035, 5, cMula.clone().multiplyScalar(0.6));
          for (const z of [-0.4, 0.4]) gema(a, ico1, T3(0, 1.06, z), 0.36, 0.25, 0.14, 0, cSaco, 0.12);
          gema(a, ico1, T3(0, 1.48, 0), 0.34, 0.18, 0.26, 0, cCana.clone().multiplyScalar(1.05), 0.12);
          for (const x of [-0.3, 0.3]) tubo(a, T3(x, 1.5, -0.3), T3(x, 1.5, 0.3), 0.025, 4, cSaco.clone().multiplyScalar(0.7));
        });
        const geoCarreta = geo((a) => {
          for (const z of [-0.58, 0.58]) {
            gema(a, ico1, T3(0, 1.15, z), 1.0, 0.42, 0.36, 0, cBuey.clone().multiplyScalar(z > 0 ? 1 : 0.9), 0.1);
            tubo(a, T3(0.75, 1.32, z), T3(1.12, 1.18, z), 0.22, 8, cBuey);
            gema(a, ico1, T3(1.3, 1.02, z), 0.3, 0.17, 0.15, 0, cBuey.clone().multiplyScalar(0.85), 0.1);
            for (const s of [-1, 1]) tubo(a, T3(1.25, 1.22, z + s * 0.1), T3(1.3, 1.45, z + s * 0.24), 0.03, 4, cTabla);
          }
          tubo(a, T3(1.18, 1.3, -1.05), T3(1.18, 1.3, 1.05), 0.07, 6, cMadera);
          tubo(a, T3(1.15, 1.22, 0), T3(-1.65, 0.95, 0), 0.06, 6, cMadera);
          const x0 = -4.45, x1 = -1.6, zw = 0.75, yb = 0.95;
          cara(a, [T3(x0, yb + 0.1, -zw), T3(x1, yb + 0.1, -zw), T3(x1, yb + 0.1, zw), T3(x0, yb + 0.1, zw)], cTabla, UP);
          for (const z of [-zw, zw]) { for (let x = x0 + 0.1; x <= x1 - 0.05; x += 0.45) tubo(a, T3(x, yb + 0.1, z), T3(x, yb + 0.72, z), 0.03, 4, cMadera); tubo(a, T3(x0, yb + 0.72, z), T3(x1, yb + 0.72, z), 0.035, 4, cMadera); }
          tubo(a, T3(-3.0, 0.65, -0.95), T3(-3.0, 0.65, 0.95), 0.06, 6, cMadera);
          for (const z of [-0.95, 0.95]) for (let i = 0; i < 14; i++) { const a0 = TAU * i / 14, a1 = TAU * (i + 1) / 14, R = 0.65; cara(a, [T3(-3.0 + R * Math.cos(a0), 0.65 + R * Math.sin(a0), z - 0.06), T3(-3.0 + R * Math.cos(a1), 0.65 + R * Math.sin(a1), z - 0.06), T3(-3.0 + R * Math.cos(a1), 0.65 + R * Math.sin(a1), z + 0.06), T3(-3.0 + R * Math.cos(a0), 0.65 + R * Math.sin(a0), z + 0.06)], cMadera.clone().multiplyScalar(0.8), [Math.cos((a0 + a1) / 2), Math.sin((a0 + a1) / 2), 0]); for (const zz of [z - 0.06, z + 0.06]) cara(a, [T3(-3.0, 0.65, zz), T3(-3.0 + R * Math.cos(a0), 0.65 + R * Math.sin(a0), zz), T3(-3.0 + R * Math.cos(a1), 0.65 + R * Math.sin(a1), zz), T3(-3.0 + R * Math.cos(a1), 0.65 + R * Math.sin(a1), zz)], cTabla.clone().multiplyScalar(0.85 + 0.12 * (Math.floor(i / 2) % 2)), [0, 0, zz]); }
          for (let i = 0; i < 6; i++) gema(a, ico1, T3(x0 + 0.5 + (i % 3) * 0.85, yb + 0.35 + 0.22 * Math.floor(i / 3), (i % 2 ? 0.3 : -0.3)), 0.38, 0.2, 0.26, hz(i, 91), cSaco.clone().multiplyScalar(0.85 + 0.2 * hz(i, 92)), 0.12);
        });
        // las mulas del camino real y del mesón (solo con `recua` o `meson`): con fardos (cajones a los lados y un tercio encima)
        // o sueltas con su enjalma, de pie o bebiendo con la cabeza abajo
        const BX = { F: (s2, t2, y) => [s2, y, t2], S: [1, 0, 0], T: [0, 0, 1] };
        const mulaBase = (a, bebe) => {
          gema(a, ico1, T3(0, 1.05, 0), 0.72, 0.3, 0.25, 0, cMula, 0.1);
          if (bebe) {
            tubo(a, T3(0.5, 1.1, 0), T3(0.9, 0.62, 0), 0.13, 8, cMula);
            gema(a, ico1, T3(1.0, 0.42, 0), 0.13, 0.26, 0.11, 0, cMula, 0.1);
            for (const z of [-0.06, 0.06]) tubo(a, T3(0.93, 0.68, z), T3(0.8, 0.9, z * 2.4), 0.03, 4, cMula);
          } else {
            tubo(a, T3(0.52, 1.12, 0), T3(0.86, 1.5, 0), 0.13, 8, cMula);
            gema(a, ico1, T3(1.0, 1.42, 0), 0.27, 0.12, 0.11, 0, cMula, 0.1);
            for (const z of [-0.06, 0.06]) tubo(a, T3(0.86, 1.56, z), T3(0.8, 1.86, z * 2.2), 0.03, 4, cMula);
          }
          tubo(a, T3(-0.7, 1.14, 0), T3(-0.84, 0.62, 0), 0.035, 5, cMula.clone().multiplyScalar(0.6));
          gema(a, ico1, T3(-0.02, 1.3, 0), 0.5, 0.08, 0.33, 0, cTela.clone().multiplyScalar(0.78), 0.15);            // la enjalma
        };
        const REC = MES || NRc > 0;
        const geoFardo = REC ? geo((a) => {
          mulaBase(a, false);
          for (const z of [-1, 1]) bloque(a, BX, -0.36, 0.34, z > 0 ? 0.27 : -0.56, z > 0 ? 0.56 : -0.27, 0.74, 1.3, cTabla.clone().multiplyScalar(z > 0 ? 1 : 0.9));
          bloque(a, BX, -0.3, 0.28, -0.26, 0.26, 1.34, 1.62, cSaco);
          for (const x of [-0.2, 0.16]) bloque(a, BX, x - 0.025, x + 0.025, -0.58, 0.58, 0.96, 1.64, cMadera.clone().multiplyScalar(0.85));
        }) : null;
        const geoSuelta = REC ? geo((a) => mulaBase(a, false)) : null, geoBebe = REC ? geo((a) => mulaBase(a, true)) : null;
        const nuevoAnimal = (geoC, geoP, caderas) => {
          const g = new THREE.Group(), mb = new THREE.Mesh(geoC, matAn); mb.frustumCulled = false; mb.renderOrder = 5; g.add(mb); scene.add(g);
          const patas = caderas.map(([x, y, z, f]) => { const m = new THREE.Mesh(geoP, matAn); m.frustumCulled = false; m.renderOrder = 5; m.position.set(x, y, z); g.add(m); return { m, f }; });
          return { g, patas };
        };
        const CADMULA = [[0.48, 0.97, -0.14, 0], [0.48, 0.97, 0.14, Math.PI], [-0.5, 0.97, -0.14, Math.PI], [-0.5, 0.97, 0.14, 0]];
        const mulasPlaza = [];
        for (let i = 0; i < clamp(p.mulas | 0, 0, 4); i++) mulasPlaza.push({ ...nuevoAnimal(geoMula, geoPataMula, CADMULA), u: -28.6, v: -5.2 + 3.4 * i * Math.min(1.6, TG), fase: hz(i, 93) * TAU });
        let carreta = null;
        if (p.carreta) {
          const cad = []; for (const z of [-0.58, 0.58]) cad.push([0.65, 1.0, z - 0.2, 0], [0.65, 1.0, z + 0.2, Math.PI], [-0.68, 1.0, z - 0.2, Math.PI], [-0.68, 1.0, z + 0.2, 0]);
          carreta = { ...nuevoAnimal(geoCarreta, geoPataBuey, cad), u: 18, v: 6 };
        }
        // ---- el bus de época (1950): carrocería con nariz de motor, parrilla con bultos y escalera atrás (metros; x adelante)
        let busE = null;
        if (!viejo) {
          const a = malla.nueva(), X = (x0, x1, y0, y1, z0, z1, col, tapa = true) => { const Bm = { F: (s, t, y) => [s, y, t], S: [1, 0, 0], T: [0, 0, 1] }; bloque(a, Bm, x0, x1, z0, z1, y0, y1, col, tapa); };
          X(-4.3, 4.0, 0.45, 0.75, -1.0, 1.0, cOsc);
          for (const x of [2.9, -2.7]) for (const s of [-1, 1]) { tubo(a, [x, 0.48, s * 0.95], [x, 0.48, s * 1.22], 0.48, 12, cOsc); tubo(a, [x, 0.48, s * 1.22], [x, 0.48, s * 1.24], 0.22, 8, cBusF); }
          X(-4.4, 2.4, 0.75, 2.75, -1.15, 1.15, cBus, false);
          X(-4.5, 2.5, 2.75, 2.92, -1.2, 1.2, cBusF.clone().multiplyScalar(0.95));
          X(-4.42, 2.42, 1.42, 1.6, -1.17, 1.17, cBusF, false);
          X(2.4, 4.25, 0.75, 1.75, -0.85, 0.85, cBus.clone().multiplyScalar(0.92));
          X(4.25, 4.32, 0.85, 1.6, -0.55, 0.55, cOsc);
          for (const s of [-1, 1]) X(2.3, 3.55, 0.95, 1.2, s > 0 ? 0.85 : -1.22, s > 0 ? 1.22 : -0.85, cBus.clone().multiplyScalar(0.85));
          const dV = a.pos.length / 3;
          cara(a, [[2.43, 1.85, -1.0], [2.43, 1.85, 1.0], [2.43, 2.55, 1.0], [2.43, 2.55, -1.0]], cVidrio, [1, 0, 0]);
          for (let x = -3.9; x < 1.8; x += 1.25) for (const s of [-1, 1]) cara(a, [[x, 1.75, s * 1.16], [x + 1.0, 1.75, s * 1.16], [x + 1.0, 2.45, s * 1.16], [x, 2.45, s * 1.16]], noche ? cLuzV : cVidrio, [0, 0, s]);
          malla.marcarLuz(a, dV, 0); if (noche) malla.marcarLuz(a, dV + 4, 0.6);
          const dF = a.pos.length / 3;
          for (const s of [-1, 1]) cara(a, [[4.33, 1.28, s * 0.65 - 0.14], [4.33, 1.28, s * 0.65 + 0.14], [4.33, 1.5, s * 0.65 + 0.14], [4.33, 1.5, s * 0.65 - 0.14]], noche ? cLuz : cBusF, [1, 0, 0]);
          malla.marcarLuz(a, dF, noche ? 1 : 0);
          const dR = a.pos.length / 3;
          for (const z of [-1.0, 1.0]) tubo(a, [-4.2, 3.12, z], [2.2, 3.12, z], 0.04, 5, cOsc);
          malla.marcarLuz(a, dR, 0);
          for (let x = -3.8; x < 2.2; x += 1.5) tubo(a, [x, 3.12, -1.0], [x, 3.12, 1.0], 0.035, 4, cOsc);
          for (let i = 0; i < 5; i++) gema(a, ico1, [-3.2 + 1.2 * i, 3.3, (hz(i, 94) - 0.5) * 0.9], 0.5, 0.28, 0.4, hz(i, 95) * 3, (i % 2 ? cSaco : cTabla).clone().multiplyScalar(0.9 + 0.2 * hz(i, 96)), 0.15);
          for (const z of [0.55, 0.95]) tubo(a, [-4.45, 0.8, z], [-4.45, 3.1, z], 0.03, 4, cOsc);
          for (let y = 1.0; y < 3.0; y += 0.35) tubo(a, [-4.45, y, 0.55], [-4.45, y, 0.95], 0.025, 4, cOsc);
          malla.marcarLuz(a, a.pos.length / 3, 0);
          const matBus = malla.material({ luz: true }); malla.encender(matBus, noche ? 1 : 0); mats.push(matBus);
          const m = new THREE.Mesh(malla.geometria(a), matBus); m.frustumCulled = false; m.renderOrder = 5; scene.add(m);
          // su recorrido: de la ciudad a la parada de la entrada, la vuelta en el ensanche y de regreso
          const ida = [[UC + 60, vC + 1.6], [stopU, vC + 1.6]], cy = vC + 1.6 - 6.5, arco = [];
          for (let i = 1; i <= 10; i++) { const a2 = Math.PI / 2 + Math.PI * i / 10; arco.push([stopU + 6.5 * Math.cos(a2), cy + 6.5 * Math.sin(a2)]); }
          const vuelta = arco.concat([[stopU + 8, vC - 6.5], [stopU + 18, vC - 1.6], [UC + 60, vC - 1.6]]);
          const R1 = polil(ida), R2 = polil([[stopU, vC + 1.6]].concat(vuelta));
          busE = { m, R1, R2, vel: 11, para: 9 };
        }

        // ================= LA GENTE: la plaza, la milpa, las familias que llegan, los arrieros y los obreros de las colonias
        const SP = clamp(0.8 + 0.25 * TG, 1, 1.8), gente = [];
        const fijo = (sx, u, v, du, dv, pose, extra) => gente.push(Object.assign({ q: "fijo", sx, u, v, du, dv, pose }, extra || {}));
        {
          const nP = p.personas >= 12 ? 3 : p.personas >= 4 ? 2 : p.personas > 0 ? 1 : 0, C = [];
          const puesto = (i, que) => C.push(que === "v" ? () => fijo("m", -14 + 14 * i, 20.7, 0, -1, "atender") : () => fijo(i % 2 ? "m" : "p", -14 + 14 * i + 0.3, 17.4 - 0.4 * (SP - 1), 0, 1, "hablar"));
          const ronda = (sx, dir, s0) => C.push(() => gente.push({ q: "ronda", sx, dir, s0 }));
          const grupo = (cu, cv, n, i0) => { for (let i = 0; i < n; i++) { const a = TAU * (i + 0.3) / n; C.push(() => fijo((i0 + i) % 2 ? "m" : "p", cu + 1.25 * SP * Math.cos(a), cv + 1.25 * SP * Math.sin(a), -Math.cos(a), -Math.sin(a), i === 2 ? "de_pie" : "hablar")); } };
          if (nP > 0) { puesto(0, "v"); puesto(0, "c"); }
          ronda("m", 1, 0.0);
          grupo(6, 3, 2, 0);
          if (p.carreta) C.push(() => fijo("p", 18 + 1.9 * TG, 6 + 2.4 * TG, -1, 0, "cargar"));
          C.push(() => gente.push({ q: "barre", sx: "p" }));
          if (nP > 1) { puesto(1, "v"); puesto(1, "c"); }
          ronda("p", -1, 0.37);
          if (p.carreta) C.push(() => fijo("p", 18 + 1.7 * TG, 6 - 1.9 * TG, -1, -0.3, "de_pie"));
          ronda("m", 1, 0.56);
          grupo(-12, 9, 3, 1);
          if (nP > 2) { puesto(2, "v"); puesto(2, "c"); }
          if (p.mulas > 0) C.push(() => fijo("p", -25.8, -8.6, -1, 0.3, "hablar"));
          C.push(() => gente.push({ q: "calle", sx: "m", s0: 0.2 }));
          if (milpasCerca.length) { C.push(() => gente.push({ q: "milpa", sx: "p", j: 0 })); C.push(() => gente.push({ q: "milpa", sx: "p", j: 1 })); }
          ronda("p", -1, 0.81);
          grupo(10, -1, 2, 2);
          C.push(() => gente.push({ q: "calle", sx: "p", s0: 0.65 }));
          ronda("m", 1, 0.25);
          grupo(-6, 0, 2, 3);
          ronda("p", 1, 0.7);
          C.push(() => gente.push({ q: "calle", sx: "m", s0: 0.45 }));
          ronda("m", -1, 0.12);
          ronda("p", 1, 0.45);
          for (const f of C.slice(0, clamp(p.personas | 0, 0, 30))) f();
        }
        // ---- las familias que llegan («llegan»): una columna por el camino; cada familia a su lugar en la plaza
        const SPf = clamp(0.75 + 0.25 * TG, 1, 1.5), fam = [], mulasF = [];
        {
          const nF = clamp(p.familias | 0, 0, 10);
          let off = 0;
          const ruta = (su, sv) => polil([[hiu + 45, vC], [hiu, vC], [su, vC], [su, -31], [su, sv]]);
          for (let f = 0; f < nF; f++) {
            const cc = f % 5, rr = Math.floor(f / 5), su = clamp((-16 + 8 * cc) * SPf, -24, 24), sv = clamp(-10 - 8.5 * rr * SPf, -27, -6);
            const nK = hz(f, 100) < 0.35 ? 0 : hz(f, 101) < 0.6 ? 1 : 2, R = ruta(su, sv), miembros = [["p", 1], ["m", 1]].concat(Array.from({ length: nK }, (_, i) => [hz(f * 3 + i, 102) < 0.5 ? "p" : "m", 0.62]));
            miembros.forEach(([sx, esc], m) => {
              const a = TAU * (m / miembros.length) + 0.4 * hz(f, 103);
              gente.push({ q: "fam", sx, esc, R, off: off + 1.5 * m * TG, lat: (m % 2 ? 0.7 : -0.7) * TG, du: Math.cos(a), dv: Math.sin(a),
                fu: su + 1.1 * SPf * Math.cos(a), fv: sv + 1.1 * SPf * Math.sin(a), bulto: esc > 0.9, pose: m === 0 ? "hablar" : m === 1 ? "hablar" : "de_pie" });
            });
            off += (1.5 * miembros.length + 4) * TG;
            if (f % 3 === 2 && mulasF.length < 3) {
              const j = mulasF.length, mu = -22 - 0 * j, mv = -12 - 4.2 * j * Math.min(1.5, TG), Rm = ruta(mu, mv);
              mulasF.push({ ...nuevoAnimal(geoMula, geoPataMula, CADMULA), R: Rm, off, fase: hz(j, 104) * TAU });
              gente.push({ q: "arriero", sx: "p", R: Rm, off: off - 1.6 * TG, lat: 1.0 * TG, fin: [mu + 1.6, mv - 1.2] });
              off += 5 * TG;
            }
          }
          gente.filter((g) => g.q === "fam" || g.q === "arriero").forEach((g) => fam.push(g));
          const tot = Math.max(1, ...fam.map((g) => g.off + g.R.L), ...mulasF.map((m) => m.off + m.R.L));
          for (const g of fam) g.tot = tot; for (const m of mulasF) m.tot = tot;
        }
        // ---- los obreros de las colonias: siguen el trozo que se está estacando
        for (let i = 0; i < 4; i++) gente.push({ q: "obrero", sx: "p", j: i, pose: ["cuclillas", "cuclillas", "caminar", "hablar"][i] });
        // ---- el mesón: sus mulas (en el corral y en la caballeriza), los arrieros que descansan y la mesonera
        const mesonA = [], recuaA = [];
        if (MES) {
          const SW = SWm, tb = 10.2, c0 = SW + 1.3, d0 = 0.6;
          const mula = (geoC, s2, t2, du, dv) => mesonA.push({ ...nuevoAnimal(geoC, geoPataMula, CADMULA), u: uM + s2, v: vM + t2, du, dv });
          mula(geoBebe, c0 + 5.7, d0 + 1.05 + 1.0 * TG, 0, -1);
          mula(geoSuelta, c0 + 9.8, 12.8, -0.55, 0.85);
          mula(geoSuelta, c0 + 3.6, 16.2, 0.95, 0.25);
          mula(geoSuelta, SW - 1.0 - 1.27 * TG, tb + 2.0, 1, 0);
          mula(geoFardo, SW - 1.0 - 1.27 * TG, tb + 2.0 + 1.7 * TG, 1, 0.03);
          fijo("p", uM - 10.2, vM + 1.9, 1, 0, "acostado");
          fijo("p", uM - 6.7, vM + 1.75, -0.25, -1, "sentado");
          fijo("p", uM - 4.3, vM + 1.45, 0.35, -1, "sentado");
          fijo("p", uM - 2.6, vM + 0.85, -0.85, 0.45, "hablar");
          fijo("m", uM + 0.5, vM + 2.5, -0.3, -1, "hablar");
          fijo("p", uM + c0 + 7.4, vM + 5.2 + 1.0 * TG, -0.8, -0.5, "de_pie");
        }
        // ---- la recua que pasa DE LARGO por el camino real (de −v a +v): adelante un arriero, las mulas en fila, otro arriero a
        // un lado, desde 4 mulas trajineros con su bulto y un arriero atrás. Su cabeza cruza el camino del pueblo en `recua_s`
        let RR = null;
        if (NRc > 0) {
          const vs = [vC]; for (let i = 0; -R0 + 12 + 10 * i <= R0 - 12 + 1e-6; i++) vs.push(-R0 + 12 + 10 * i);
          const vv = Array.from(new Set(vs)).sort((a, b) => a - b), R = polil(vv.map((v) => [UR + ondula(v), v]));
          const gap = 3.1 * TG, m0 = 2.4 * TG;
          RR = { R, sX: R.S[vv.indexOf(vC)], vel: 1.25 * SP, ts: Math.max(0, +p.recua_s || 0) };
          gente.push({ q: "recua", sx: "p", off: 0, lat: -1.0 * TG });
          for (let j = 0; j < NRc; j++) recuaA.push({ ...nuevoAnimal(j % 3 === 1 ? geoFardo : geoMula, geoPataMula, CADMULA), off: m0 + j * gap, fase: hz(j, 105) * TAU });
          if (NRc >= 4) gente.push({ q: "recua", sx: "p", off: m0 + Math.floor(NRc / 2) * gap - 1.3 * TG, lat: 1.45 * TG });
          const fin = m0 + (NRc - 1) * gap + 2.9 * TG, nT = NRc >= 7 ? 2 : NRc >= 4 ? 1 : 0;
          for (let i = 0; i < nT; i++) gente.push({ q: "recua", sx: "p", off: fin + 1.9 * TG * i, lat: (i % 2 ? 0.45 : -0.35) * TG, bulto: true });
          gente.push({ q: "recua", sx: "p", off: fin + 1.9 * TG * nT + 0.7 * TG, lat: 0.55 * TG });
        }
        // ---- dos flotas (persona y mujer) y los bultos
        const cManta = tonos.muro.clone().lerp(tonos.arena, 0.22);
        const gP = gente.filter((g) => g.sx === "p"), gM = gente.filter((g) => g.sx === "m");
        const flo = (tipo, L, s0) => L.length ? ctx.flota(tipo, L.length, { tamano: K * 1.1 * TG, orden: 6, semilla: (p.semilla * 13 + np * 7 + s0) % 991,
          color: (i, vs) => vs[(i + s0 + p.semilla) % vs.length].clone().lerp(CLARO ? cManta : vs[0], CLARO ? 0.12 * hz(i + s0, 141) : 0),
          pose: (i) => L[i].poseAhora || "de_pie" }) : null;
        const flP = flo("persona", gP, 0), flM = flo("mujer", gM, 500);
        const geoBulto = geo((a) => gema(a, ico1, [0, 0, 0], 0.26, 0.3, 0.24, 0, cSaco, 0.15));
        for (const g of gente) if (g.bulto) { g.mb = new THREE.Mesh(geoBulto, matAn); g.mb.frustumCulled = false; g.mb.renderOrder = 6; scene.add(g.mb); }
        // ---- los árboles (flota): fijos, de los patios (con la traza) y de los potreros de las colonias (se van con el frente)
        const flA = arboles.length ? ctx.flota("arbol", arboles.length, { tamano: K, lev: 0.04, orden: 5, semilla: (p.semilla * 3 + 1) % 97 }) : null;
        // ---- buses y carros de la calzada (colonias)
        const nBus = clamp(p.buses | 0, 0, 6), nCar = clamp(p.carros | 0, 0, 16);
        const flB = nBus ? ctx.flota("bus", nBus, { tamano: K, orden: 5, semilla: p.semilla % 31 }) : null;
        const flC = nCar ? ctx.flota("carro", nCar, { tamano: K, orden: 5, semilla: (p.semilla * 5) % 37 }) : null;

        // los eventos «fase» de esta pieza: antes del primero de cada fase, esa fase vale 0 (nada antes de la voz)
        const t0 = {};
        for (const ev of (ctx.M.eventos || [])) if (ev.tipo === "fase" && ev.pieza === p.id) t0[ev.nombre] = Math.min(t0[ev.nombre] === undefined ? 1e9 : t0[ev.nombre], ev.t);
        const st = { id: p.id, p, M, K, TG, SP, W2, D2, E, mats, matCalles, matCol, matCalz, matCercaC, tinta, trozosT, trozosC, uPx, uT, uTr, uCo,
          gente, gP, gM, flP, flM, fam, mulasF, mulasPlaza, carreta, busE, flA, arboles, flB, flC, nBus, nCar, milpasCerca, t0, estado: {},
          mesonA, recuaA, RR,
          lim: p.lim, U0, UC, UE, vC, hiu, stopU };
        MAQ.PUEBLOVECINO.piezas[p.id] = { W2, E, lim: p.lim, U0, UC, vC, UR: REAL ? UR : null, MES: MES ? [uM, vM] : null, estado: () => Object.assign({}, st.estado) };
        return st;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const p = s.p;
        const fz = (n, par) => {
          if (ctx.faseEscrita && ctx.faseEscrita(s.id, n)) return clamp(+ctx.fase(s.id, n) || 0, 0, 1);
          const a = s.t0[n]; return a !== undefined && t < a ? 0 : clamp(+par, 0, 1);
        };
        const fT = fz("traza", p.trazado), fL = fz("llegan", p.llegado), fC = fz("colonias", p.colonizado);
        s.estado = { traza: fT, llegan: fL, colonias: fC };
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.3 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t; s.uTr.value = fT >= 1 ? 2 : fT; s.uCo.value = fC >= 1 ? 2 : fC;
        // ---- la traza: la tinta y la tierra hasta fT (la punta brilla mientras se dibuja; la tinta se va al terminar las casas)
        const dib = fT <= 0 ? -1 : fT >= 1 ? 2 : fT;
        if (s.matCalles) { s.matCalles.uniforms.uDib.value = dib; s.matCalles.uniforms.uBrillo.value = 1 + 0.3 * kb; }
        if (s.tinta) { const U = s.tinta.mat.uniforms; U.uDib.value = dib; U.uPunta.value = fT > 0 && fT < 0.62 ? 1 : 0; U.uFade.value = 1 - lisa(0.8, 1.0, fT); }
        for (const tr of s.trozosT) { const k = lisa(tr.a, tr.b, fT); tr.m.visible = k > 0.002; tr.m.scale.set(1, Math.max(1e-3, k), 1); }
        // ---- las colonias: el frente (calles, tierra de los lotes, cercas que se van), estacas, casas y la calzada
        const dC = fC <= 0 ? -1 : fC >= 1 ? 2 : fC;
        for (const m of [s.matCol, s.matCalz, s.matCercaC]) if (m) { m.uniforms.uDib.value = dC; m.uniforms.uBrillo.value = 1 + 0.3 * kb; }
        if (s.matCercaC) s.matCercaC.uniforms.uDib.value = fC <= 0 ? -1 : fC;
        for (const ch of s.trozosC) {
          const kh = lisa(ch.aH, ch.aH + 0.08, fC), ke = lisa(ch.aE, ch.aE + 0.025, fC) * (1 - lisa(ch.aH + 0.06, ch.aH + 0.09, fC));
          if (ch.e) { ch.e.visible = ke > 0.002; ch.e.scale.set(1, Math.max(1e-3, ke), 1); }
          if (ch.h) { ch.h.visible = kh > 0.002; ch.h.scale.set(1, Math.max(1e-3, kh), 1); }
        }
        // ---- los árboles
        if (s.flA) {
          s.arboles.forEach((a, i) => {
            let k = a.esc;
            if (a.tr) k *= lisa(a.tr[0], a.tr[1], fT);
            if (a.col !== undefined && a.col >= 0) k *= 1 - lisa(a.col, a.col + 0.03, fC);
            const [x, y] = s.W2(a.u, a.v); s.flA.poner(i, x, y, 1, 0, k, 0, 0);
          });
          s.flA.listo();
        }
        const TG = s.TG, kf = 1.1 * TG * s.M;
        const ponerAnimal = (A, u, v, du, dv, k, dist, anda, esc = 1) => {
          const [x, y] = s.W2(u, v), [dx, dy] = s.D2(du, dv);
          A.g.position.set(x, ctx.altura(x, y), -y); A.g.rotation.y = Math.atan2(dy, dx); A.g.visible = k > 0.002;
          A.g.scale.setScalar(s.M * TG * esc * Math.max(k, 1e-3));
          for (const pt of A.patas) pt.m.rotation.z = anda ? 0.38 * Math.sin(TAU * dist / 1.3 + pt.f + (A.fase || 0)) : 0;
        };
        // las mulas atadas y la carreta (quietas; la cola de las mulas no se mueve: solo respiran las patas al cambiar de apoyo)
        s.mulasPlaza.forEach((A, i) => ponerAnimal(A, A.u, A.v, -1, 0.05 * Math.sin(t * 0.3 + i), 1, 0, false));
        if (s.carreta) ponerAnimal(s.carreta, s.carreta.u, s.carreta.v, 0, -1, 1, 0, false);
        // las mulas del mesón (quietas) y la recua del camino real (anda: sus patas van con lo recorrido)
        for (const A of s.mesonA) ponerAnimal(A, A.u, A.v, A.du, A.dv, 1, 0, false);
        if (s.RR) {
          const RR = s.RR, L = RR.R.L, h = RR.sX + RR.vel * (t - RR.ts);
          for (const A of s.recuaA) {
            const q = h - A.off, k = q >= 0 && q <= L ? lisa(0, 10, q) * lisa(0, 10, L - q) : 0, [u, v, du, dv] = enPol(RR.R, clamp(q, 0, L));
            ponerAnimal(A, u, v, du, dv, k, q, true);
          }
        }
        // ---- el bus de época: va, para en la entrada, da la vuelta y regresa (función de t); se va cuando llega la calzada
        if (s.busE) {
          const B = s.busE, T1 = B.R1.L / B.vel, T2 = B.R2.L / B.vel, PER = T1 + B.para + T2 + 6, q = ((t + 0.55 * T1) % PER + PER) % PER;
          let u, v, du, dv;
          if (q < T1) [u, v, du, dv] = enPol(B.R1, q * B.vel);
          else if (q < T1 + B.para) [u, v, du, dv] = enPol(B.R1, B.R1.L);
          else if (q < T1 + B.para + T2) [u, v, du, dv] = enPol(B.R2, (q - T1 - B.para) * B.vel);
          else [u, v, du, dv] = enPol(B.R2, B.R2.L);
          if (q >= T1 && q < T1 + B.para) { du = -1; dv = 0; }
          const lej = Math.min(lisa(0, 2, q), 1 - lisa(PER - 6.5, PER - 4.5, q)), k = (1 - lisa(0.18, 0.32, fC)) * lej;
          const [x, y] = s.W2(u, v), [dx, dy] = s.D2(du, dv);
          B.m.position.set(x, ctx.altura(x, y), -y); B.m.rotation.y = Math.atan2(dy, dx); B.m.scale.setScalar(s.M * Math.max(k, 1e-3)); B.m.visible = k > 0.002;
        }
        // ---- buses y carros de la calzada
        const kTr = lisa(0.55, 0.72, fC), L0 = s.hiu - 10, LL = s.UE - 8 - L0;
        const vehic = (fl, n, i0, vel0) => {
          if (!fl) return;
          for (let i = 0; i < n; i++) {
            const dir = (i + i0) % 2 ? 1 : -1, vel = vel0 * (0.85 + 0.3 * ctx.hash(i + i0 * 31, 150)), per = LL + 40;
            const q = (((ctx.hash(i + i0 * 31, 151) * per + vel * t) % per) + per) % per - 20;
            const sq = clamp(q, 0, LL), u = dir > 0 ? L0 + sq : L0 + LL - sq, v = s.vC + (dir > 0 ? -2.3 : 2.3);
            const k = kTr * lisa(0, 12, q) * lisa(0, 12, LL - q) * (q >= 0 && q <= LL ? 1 : 0);
            const [x, y] = s.W2(u, v), [dx, dy] = s.D2(dir, 0);
            fl.poner(i, x, y, dx, dy, k, 0);
          }
          fl.listo();
        };
        vehic(s.flB, s.nBus, 0, 8); vehic(s.flC, s.nCar, 1, 11);
        // ---- las familias: la columna avanza con la fase (A = fL × lo que recorre la última); cada quien se queda en su lugar
        const A = fL * s.fam.reduce((m, g) => Math.max(m, g.tot), 1);
        const enCol = (R, off) => { const q = A - off, sq = clamp(q, 0, R.L); return { sq, anda: q > 0 && q < R.L && fL < 1, k: lisa(0, 3, q) * (fL > 0 ? 1 : 0), llego: q >= R.L }; };
        s.mulasF.forEach((m) => {
          const c = enCol(m.R, m.off), [u, v, du, dv] = enPol(m.R, c.sq);
          if (c.llego) ponerAnimal(m, u, v, 1, 0.2, c.k, 0, false); else ponerAnimal(m, u, v, du, dv, c.k, c.sq, c.anda);
        });
        // ---- el frente de las colonias: dónde trabajan los obreros (el trozo que se está estacando)
        const nC = s.trozosC.length, xO = nC ? clamp((fC - 0.04) / 0.40 * nC, 0, nC - 1) : 0, iO = Math.floor(xO), fO = xO - iO;
        const chA = s.trozosC[iO], chB = s.trozosC[Math.min(nC - 1, iO + 1)];
        const frU = chA ? chA.cu + (chB.cu - chA.cu) * fO : 0, frV = chA ? chA.cv + (chB.cv - chA.cv) * fO : 0, kO = nC ? lisa(0.03, 0.06, fC) * (1 - lisa(0.46, 0.52, fC)) : 0;
        const RR = 25, PER = 8 * RR;
        const anillo = (q) => { q = ((q % PER) + PER) % PER; const l = q % (2 * RR), e = Math.floor(q / (2 * RR)); const P = [[-RR + l, -RR, 1, 0], [RR, -RR + l, 0, 1], [RR - l, RR, -1, 0], [-RR, RR - l, 0, -1]][e]; return P; };
        const ponerG = (fl, L) => {
          if (!fl) return;
          L.forEach((g, i) => {
            let u = g.u, v = g.v, du = g.du, dv = g.dv, k = 1, vel = 0, pose = g.pose || "de_pie", esc = 1;
            if (g.q === "ronda") {
              const q = g.s0 * PER + g.dir * 1.0 * TG * t, P = anillo(q); u = P[0]; v = P[1]; du = P[2] * g.dir; dv = P[3] * g.dir; vel = 1.1; pose = "caminar";
            } else if (g.q === "calle") {
              const Lc = s.hiu - 8 - 30, per = 2 * Lc / (1.0 * TG) + 8, q = ((g.s0 + t / per) % 1 + 1) % 1, ida = q < 0.5, qq = clamp(((ida ? q : q - 0.5) - 0.04) / 0.42, 0, 1);
              u = ida ? 30 + Lc * qq : 30 + Lc * (1 - qq); v = s.vC + (ida ? -2.2 : 2.2); du = ida ? 1 : -1; dv = 0; vel = qq > 0 && qq < 1 ? 1.1 : 0; pose = vel > 0 ? "caminar" : "de_pie";
            } else if (g.q === "barre") {
              u = PASO - H2 + 5.5 + 0.6 * Math.sin(t * 0.35); v = -6 + 3.5 * Math.sin(t * 0.12); du = 0.3; dv = 1; pose = "rastrillar"; vel = 0.2;
            } else if (g.q === "milpa") {
              const mc = s.milpasCerca[0], l = mc.L0 + 3 + (mc.L1 - mc.L0 - 6) * (0.5 + 0.45 * Math.sin(t * 0.03 + g.j * 2.1)), tt = Math.min(mc.T1 - 2, mc.T0 + 1.45 + mc.paso * (2.5 + 3 * g.j));
              [u, v] = mc.porU ? [l, tt] : [tt, l]; [du, dv] = mc.porU ? [1, 0] : [0, 1]; pose = "rastrillar"; vel = 0.15;
            } else if (g.q === "fam" || g.q === "arriero") {
              const c = enCol(g.R, g.off); k = c.k; esc = g.esc || 1;
              if (c.llego && g.q === "fam") { u = g.fu; v = g.fv; du = g.du === undefined ? 1 : -g.du; dv = g.dv === undefined ? 0 : -g.dv; pose = g.pose; }
              else if (c.llego) { u = g.fin[0]; v = g.fin[1]; du = -1; dv = 0.4; pose = "hablar"; }
              else { let d2; [u, v, du, dv] = enPol(g.R, c.sq); d2 = g.lat * (c.sq < g.R.L - 6 ? 1 : 0.3); u -= dv * d2; v += du * d2; pose = c.anda ? "caminar" : "de_pie"; vel = c.anda ? 1.2 : 0; }
            } else if (g.q === "recua") {
              const RR = s.RR, L = RR.R.L, q = RR.sX + RR.vel * (t - RR.ts) - g.off;
              k = q >= 0 && q <= L ? lisa(0, 10, q) * lisa(0, 10, L - q) : 0;
              [u, v, du, dv] = enPol(RR.R, clamp(q, 0, L)); u -= dv * g.lat; v += du * g.lat; pose = "caminar"; vel = RR.vel;
            } else if (g.q === "obrero") {
              k = kO; const dd = [[-1.6, -1.2], [1.4, 1.0], [0, 0], [2.6, -2.2]][g.j];
              u = frU + dd[0] * TG; v = frV + dd[1] * TG;
              if (g.j === 2) { u += 3.0 * TG * Math.sin(t * 0.5); du = Math.cos(t * 0.5) >= 0 ? 1 : -1; dv = 0; vel = 1.0; } else { du = -dd[0] || 1; dv = -dd[1]; }
              pose = g.pose;
            }
            g.poseAhora = pose;
            const [x, y] = s.W2(u, v), [dx, dy] = s.D2(du, dv), l = Math.hypot(dx, dy) || 1;
            fl.poner(i, x, y, dx / l, dy / l, k * esc, 0, vel);
            if (g.mb) {
              const kk = kf * k, c = g.q === "recua" ? { llego: false, anda: true } : enCol(g.R, g.off);
              g.mb.visible = k > 0.002; g.mb.scale.setScalar(s.M * TG * Math.max(k, 1e-3));
              if (c.llego) { const bx = x + dy / l * 0.55 * kf, by = y - dx / l * 0.55 * kf; g.mb.position.set(bx, ctx.altura(bx, by) + 0.25 * kk, -by); }
              else { const bob = c.anda ? 0.03 * Math.abs(Math.sin(t * 6)) : 0, bx = x - dx / l * 0.26 * kk, by = y - dy / l * 0.26 * kk; g.mb.position.set(bx, ctx.altura(bx, by) + (1.24 + bob) * kk, -by); }
              g.mb.rotation.y = Math.atan2(dy, dx);
            }
          });
          fl.listo();
        };
        ponerG(s.flP, s.gP); ponerG(s.flM, s.gM);
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
