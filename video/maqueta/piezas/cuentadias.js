// Pieza «cuentadias» (ficha: cuentadias.json; reglas: scripts/maqueta_tipos/cuentadias.py): EL AÑO EN CUBOS. `columnas`
// columnas de `por_columna` cubos (18 × 20) sobre un zócalo de piedra clara con un asiento y una pestaña por columna, y
// `sueltos` cubos aparte (5), en el acento, sobre su propio estrado. Una representación del video: ni glifos, ni barras y
// puntos, ni números en el 3D (la cifra va en la capa 2D).
// Centrada en `lugar`, el frente mira hacia `rumbo`; vista de frente, la columna 1 a la izquierda y los sueltos a la
// derecha. METROS × `tamano_cubo_m` (un cubo = 1). La misma cuenta de sitios vive en cuentadias.py (`sitio`).
// FASES (las mueve el evento `fase`; la fase manda: si un evento la escribió en el cuadro, vale lo escrito):
//   llenar   los cubos CAEN con su peso (kit animar: caen, golpean, rebotan poco y se aplastan; polvo al pegar), columna
//            por columna y de abajo arriba; los sueltos al final, un poco torcidos
//   encender las columnas se encienden de una en una: la luz sube de abajo arriba en cada columna y en su pestaña
// CON VIDA: lo encendido late despacio; los sueltos respiran en el acento; de noche lo encendido emite y deja un halo.
// Seek puro: todo sale de t y de las fases; el azar fijo, de ctx.hash. Sin colores escritos.
(function (MAQ) {
  const PU = 1.5, PZ = 1.04, ZOC = 0.66, HUECO = 2.6, FONDO = 3.4;
  function sitio(C, S) {
    const span = (C - 1) * PU + (S > 0 ? HUECO : 0), u0 = -span / 2;
    return { cols: Array.from({ length: C }, (_, c) => u0 + c * PU), us: S > 0 ? u0 + (C - 1) * PU + HUECO : null, u0, span };
  }
  // el calendario de la fase «llenar»: G grupos (las columnas y, al final, los sueltos), que se solapan un poco
  function ventana(g, j, n, G) {
    const Wc = Math.min(1, 1.6 / G), paso = G > 1 ? (1 - Wc) / (G - 1) : 0;
    return [g * paso + (j / n) * Wc * 0.62, Wc * 0.38];
  }
  MAQ.CUENTADIAS = { PU, PZ, ZOC, HUECO, sitio, ventana, piezas: {} };

  // un cubo de canto biselado (no una caja lisa): normales planas por cara, el bisel a 45° se lee como un filo claro
  function cuboBisel(THREE, r) {
    const g = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3), P = g.attributes.position, h = 0.5, m = h - r;
    const re = (v) => (Math.abs(Math.abs(v) - h) < 1e-6 ? v : Math.abs(v) < 1e-6 ? 0 : Math.sign(v) * m);
    for (let i = 0; i < P.count; i++) {
      let x = re(P.getX(i)), y = re(P.getY(i)), z = re(P.getZ(i));
      const cx = Math.max(-m, Math.min(m, x)), cy = Math.max(-m, Math.min(m, y)), cz = Math.max(-m, Math.min(m, z));
      const dx = x - cx, dy = y - cy, dz = z - cz, L = Math.hypot(dx, dy, dz);
      if (L > 1e-6) { x = cx + dx / L * r; y = cy + dy / L * r; z = cz + dz / L * r; }
      P.setXYZ(i, x, y, z);
    }
    const n = g.toNonIndexed(); n.computeVertexNormals();
    n.setAttribute("color", new THREE.BufferAttribute(new Float32Array(n.attributes.position.count * 3).fill(1), 3));
    return n;
  }

  MAQ.PIEZAS.cuentadias = {
    orden: 12,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, COL, CFG, ES, lin, hash, metros, scene, clamp } = ctx;
      const noche = !!ES.noche;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      const cPiedra = tonos.muro.clone().lerp(tonos.arena, 0.45).multiplyScalar(noche ? 1.0 : 1.04);
      const cZoc = tonos.muro.clone().lerp(tonos.arena, 0.25).lerp(tonos.asfalto, 0.18).multiplyScalar(noche ? 0.95 : 0.9);
      const cZoc2 = cZoc.clone().lerp(tonos.asfalto, 0.22).multiplyScalar(0.92);
      const cAsiento = tonos.asfalto.clone().lerp(tonos.muro, 0.35).multiplyScalar(0.62);
      const cAcento = C("acento", "secundario");
      const cLuz = C("luces", "luz");
      // lo encendido: la luz cálida del estilo, con cuerpo (no un blanco que borra las caras)
      const cLit = cLuz.clone().lerp(cAcento, noche ? 0.22 : 0.38).multiplyScalar(noche ? 0.8 : 0.92);
      const az = (CFG.luz && CFG.luz.azimut || 135) * Math.PI / 180, el = (CFG.luz && CFG.luz.elevacion || 45) * Math.PI / 180;
      const uSol = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
      const geoCubo = cuboBisel(THREE, 0.075);
      const VS = `attribute vec3 color; attribute float aLuz; uniform vec3 uSol; uniform float uModo; varying vec3 vCol, vPos; varying float vLuz;
        void main(){ mat4 im = mat4(1.0);
        #ifdef USE_INSTANCING
          im = instanceMatrix;
        #endif
          vec4 w = modelMatrix * im * vec4(position, 1.0); vec3 n = normalize(mat3(modelMatrix * im) * normal); float lam = max(0.0, dot(n, uSol));
          float s = (uModo > 1.5 && uModo < 2.5) ? (lam < 0.22 ? 0.62 : (lam < 0.62 ? 0.82 : 1.0)) : 0.5 + 0.62 * lam;
          vec3 c = color;
        #ifdef USE_INSTANCING_COLOR
          c *= instanceColor;
        #endif
          vLuz = aLuz; vCol = c * mix(s, 0.35 + 0.75 * s, clamp(aLuz, 0.0, 1.0)); vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
      const FS = ctx.GLSL_COMUN + `uniform float uBrillo; varying vec3 vCol, vPos; varying float vLuz;
        void main(){ vec3 c = vCol * uBrillo * (1.0 + 0.15 * vLuz); c *= mix(vec3(1.0), vec3(1.0) / max(uHora, vec3(0.05)), clamp(vLuz, 0.0, 1.0));
          gl_FragColor = vec4(salida(niebla(c, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }`;
      const SRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

      return piezas.map((p, ip) => {
        const Cn = Math.max(1, p.columnas | 0), n = Math.max(1, p.por_columna | 0), S = Math.max(0, p.sueltos | 0);
        const K = p.tamano_cubo_m * metros(1), G = Cn + (S > 0 ? 1 : 0);
        const r = p.rumbo * Math.PI / 180, fx = Math.cos(r), fy = Math.sin(r), ax = -fy, ay = fx, yaw = Math.atan2(ay, ax);
        const sem = p.semilla * 7919 + ip * 104729, hz = (i, k) => hash(i + sem, k);
        const W = (u, v) => [p.x + (u * ax + v * fx) * K, p.y + (u * ay + v * fy) * K];
        const g0 = ctx.suelo(p.x, p.y);
        const { cols, us, u0, span } = sitio(Cn, S);
        const mats = [];

        // ================= el zócalo: dos gradas de piedra clara con juntas, un asiento hundido por columna, el estrado de los sueltos
        const zoc = malla.nueva();
        const caja = (u, v, lu, lv, z0, z1, col, tapa) => { const [x, y] = W(u, v); malla.caja(zoc, x, y, lu * K, lv * K, z0 * K, z1 * K, yaw, col, { colorTapa: tapa }); };
        const uc = u0 + (Cn - 1) * PU / 2, lc = (Cn - 1) * PU + 1.0;
        caja(uc, 0, lc + 2.6, FONDO + 1.6, 0, ZOC * 0.45, cZoc2, cZoc2.clone().multiplyScalar(1.06));
        caja(uc, 0, lc + 1.2, FONDO, ZOC * 0.45, ZOC, cZoc, cZoc.clone().multiplyScalar(1.08));
        // la moldura del frente y del fondo de la grada alta (un filo, no una caja lisa)
        caja(uc, FONDO / 2 + 0.04, lc + 1.3, 0.14, ZOC - 0.1, ZOC + 0.02, cZoc.clone().multiplyScalar(1.12));
        caja(uc, -FONDO / 2 - 0.04, lc + 1.3, 0.14, ZOC - 0.1, ZOC + 0.02, cZoc.clone().multiplyScalar(1.12));
        cols.forEach((u, c) => {
          caja(u, 0, 1.16, 1.16, ZOC, ZOC + 0.025, cAsiento);                                 // el asiento de la columna
          caja(u, 0, 1.3, 0.08, ZOC, ZOC + 0.06, cZoc.clone().multiplyScalar(0.9 + 0.08 * hz(c, 1)));   // sus topes de lado
          if (c < Cn - 1) caja(u + PU / 2, 0, 0.06, FONDO - 0.5, ZOC, ZOC + 0.03, cZoc2);     // la ranura entre columnas
        });
        if (us !== null) {
          caja(us, 0, 2.3, FONDO * 0.8 + 1.0, 0, ZOC * 0.4, cZoc2, cZoc2.clone().multiplyScalar(1.04));
          caja(us, 0, 1.7, FONDO * 0.8, ZOC * 0.4, ZOC * 0.8, cZoc, cZoc.clone().multiplyScalar(1.06));
          const d0 = zoc.pos.length / 3;
          caja(us, FONDO * 0.4 + 0.05, 1.5, 0.12, ZOC * 0.45, ZOC * 0.72, cAcento.clone().multiplyScalar(0.85));   // el filo del acento: el periodo aparte
          malla.marcarLuz(zoc, d0, noche ? 0.7 : 0);
          caja(us, 0, 1.16, 1.16, ZOC * 0.8, ZOC * 0.8 + 0.025, cAsiento);
        }
        const matZ = malla.material({ textura: 0.5, juntas: PU * K, desfase: 1, luz: true });
        malla.poner(zoc, matZ, 2); mats.push(matZ);

        // ================= los cubos (instanciados): las columnas, los sueltos y una pestaña por columna al frente del zócalo
        const cubos = [];
        for (let c = 0; c < Cn; c++) for (let j = 0; j < n; j++)
          cubos.push({ g: c, j, n, u: cols[c] + (hz(c * 97 + j, 3) - 0.5) * 0.03, z: ZOC + 0.025 + 0.5 + j * PZ, giro: (hz(c * 97 + j, 4) - 0.5) * 0.035,
            col: cPiedra.clone().multiplyScalar(0.9 + 0.14 * hz(c * 97 + j, 5)).lerp(tonos.arena, 0.08 * hz(c * 97 + j, 6)) });
        for (let j = 0; j < S; j++)
          cubos.push({ g: Cn, j, n: S, u: us + (hz(900 + j, 3) - 0.5) * 0.16, z: ZOC * 0.8 + 0.025 + 0.5 + j * PZ, giro: (hz(900 + j, 4) - 0.5) * 0.32, suelto: true,
            col: cAcento.clone().multiplyScalar(0.92 + 0.12 * hz(900 + j, 5)) });
        const NI = cubos.length + Cn;
        const geo = geoCubo.clone(); geo.setAttribute("aLuz", new THREE.InstancedBufferAttribute(new Float32Array(NI), 1));
        const matC = new THREE.ShaderMaterial({ uniforms: { ...ctx.uComun(), uSol: { value: uSol }, uModo: { value: ES.modo || 0 }, uBrillo: { value: 1 } }, vertexShader: VS, fragmentShader: FS });
        const im = new THREE.InstancedMesh(geo, matC, NI); im.frustumCulled = false; im.renderOrder = 3; scene.add(im);
        mats.push(matC);
        // las pestañas: una losa al frente de la grada alta, bajo cada columna (se encienden con ella)
        const pest = cols.map((u, c) => ({ u, c }));
        const cero = new THREE.Matrix4().makeScale(0, 0, 0), tmp = new THREE.Color();
        const Q = new THREE.Quaternion(), E = new THREE.Euler(), Vp = new THREE.Vector3(), Vs = new THREE.Vector3(), Mx = new THREE.Matrix4();
        for (let i = 0; i < NI; i++) { im.setMatrixAt(i, cero); im.setColorAt(i, cPiedra); }

        // ================= el polvo al pegar y el halo de lo encendido (de noche)
        const polvo = MAQ.PARTICULAS ? MAQ.PARTICULAS.nube(ctx, Math.min(1400, G * 18 + cubos.length * 2), "polvo") : null;
        const uPx = { value: 1 };
        let halo = null;
        if (noche) {
          const NH = cubos.length, gh = new THREE.BufferGeometry();
          gh.setAttribute("position", new THREE.BufferAttribute(new Float32Array(NH * 3), 3)); gh.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(NH), 1));
          const mh = new THREE.ShaderMaterial({ uniforms: { uPx, uK: { value: K }, cA: { value: cLuz.clone() }, cB: { value: cAcento.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx, uK; attribute float aA; varying float vA; void main(){ vA = aA; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = abs(aA) > 0.003 ? clamp(2.6 * uK * uPx / max(1e-3, -mv.z), 2.0, 160.0) : 0.0; }",
            fragmentShader: SRGB + "uniform vec3 cA, cB; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.055 * abs(vA) * exp(-r * r * 3.0); vec3 c = vA < 0.0 ? cB : cA; gl_FragColor = vec4(srgb(c) * a, a); }" });
          halo = new THREE.Points(gh, mh); halo.frustumCulled = false; halo.renderOrder = 9; scene.add(halo);
        }

        const st = { id: p.id, p, K, G, Cn, n, S, cubos, pest, im, geo, cero, tmp, Q, E, Vp, Vs, Mx, W, g0, yaw, cLuz, cLit, cAcento, cPiedra, cZoc, mats, polvo, halo, uPx, noche, matZ, hz };
        // el estado de las fases (lo leen sus eventos: una sola cuenta). La fase manda; sin evento, el parámetro
        st.estado = () => {
          const lee = (nom, def) => (ctx.cuadro && ctx.faseEscrita(p.id, nom) ? ctx.fase(p.id, nom) : def);
          return { llenar: clamp(lee("llenar", p.llenar)), encender: clamp(lee("encender", p.encender)) };
        };
        // cuánto ha caído el cubo i (0–1) y cuánto está encendido (0–1), con un estado dado
        st.cubo = (i, S0) => {
          const q = cubos[i], [s, w] = ventana(q.g, q.j, q.n, G), u = S0.llenar >= 1 ? 1 : clamp((S0.llenar - s) / w);
          const Lc = q.suelto ? 0 : clamp(S0.encender * Cn - q.g), luz = q.suelto ? 0 : clamp((Lc - 0.6 * q.j / q.n) / 0.4);
          return { caida: u, luz };
        };
        // las columnas ya llenas y encendidas (para la capa o un evento)
        st.columnas = (S0) => Array.from({ length: Cn }, (_, c) => ({ llena: S0.llenar >= ventana(c, n - 1, n, G).reduce((a, b) => a + b), luz: clamp(S0.encender * Cn - c) }));
        MAQ.CUENTADIAS.piezas[p.id] = st;
        return st;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx, A = MAQ.ANIMAR;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.3 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        const S0 = s.estado(), K = s.K, aLuz = s.geo.attributes.aLuz.array;
        if (s.polvo) s.polvo.limpiar();
        const topeZ = ZOC + s.n * PZ + 3.5;
        const HP = s.halo ? s.halo.geometry.attributes : null;
        s.cubos.forEach((q, i) => {
          const { caida, luz } = s.cubo(i, S0);
          if (caida <= 0) { s.im.setMatrixAt(i, s.cero); aLuz[i] = 0; if (HP) HP.aA.array[i] = 0; return; }
          const alto = topeZ - q.z;
          const e = A ? A.entrar(caida, { dur: 1 / 1.35, peso: "pesado", modo: "caer", alto }) : { dy: alto * (1 - caida * caida), sx: 1, sy: 1, golpe: 0 };
          const z = q.z + (caida >= 1 ? 0 : e.dy), sy = caida >= 1 ? 1 : e.sy, sx = caida >= 1 ? 1 : e.sx;
          const tumbo = (1 - Math.min(1, caida * 2.7)) * (s.hz(i, 7) - 0.5) * 0.5;                 // gira un poco en el aire y se asienta
          const [x, y] = s.W(q.u, 0);
          s.Vp.set(x, s.g0 + (z - 0.5 * (1 - sy)) * K, -y);
          s.E.set(tumbo, s.yaw + q.giro, tumbo * 0.6, "YXZ"); s.Q.setFromEuler(s.E);
          s.Vs.set(K * sx, K * sy, K * sx);
          s.Mx.compose(s.Vp, s.Q, s.Vs); s.im.setMatrixAt(i, s.Mx);
          // el color: piedra que se enciende de abajo arriba (late despacio); los sueltos, en el acento, respiran
          const late = A ? A.latir(t + 0.4 * q.g, 2.4, 0.06) : 1;
          if (q.suelto) { s.tmp.copy(q.col).multiplyScalar(A ? A.latir(t, 3.2, 0.05) : 1); aLuz[i] = s.noche ? 0.55 : 0.12; }
          else { s.tmp.copy(q.col).lerp(s.cLit, 0.9 * luz).multiplyScalar(1 + luz * (late - 1)); aLuz[i] = luz * (s.noche ? 0.75 : 0) * late; }
          s.im.setColorAt(i, s.tmp);
          if (HP) { HP.position.array.set([x, s.g0 + z * K, -y], i * 3); HP.aA.array[i] = q.suelto ? -0.8 : luz * late; }
          // el polvo: cuando el cubo pega (lo de abajo levanta más)
          if (s.polvo && e.golpe > 0.002 && caida < 1) {
            const tr = -0.14 * Math.log(e.golpe);
            s.polvo.rafaga(tr, { x, y, lev: (q.z - 0.5) * K / ctx.metros(1), radio_m: (q.j === 0 ? 1.4 : 0.6) * K / ctx.metros(1), alto_m: 0.8 * K / ctx.metros(1),
              dur: 0.6, cuantas: q.j === 0 ? 16 : 3, semilla: i + 1, k: q.j === 0 ? 0.9 : 0.5 });
          }
        });
        // las pestañas del zócalo: cada una se enciende con su columna
        const base = s.cubos.length;
        s.pest.forEach((pq, c) => {
          const [x, y] = s.W(pq.u, FONDO / 2 - 0.35), luz = clamp(S0.encender * s.Cn - c);
          s.Vp.set(x, s.g0 + (ZOC + 0.04) * K, -y); s.E.set(0, s.yaw, 0, "YXZ"); s.Q.setFromEuler(s.E);
          s.Vs.set(0.78 * K, 0.1 * K, 0.42 * K); s.Mx.compose(s.Vp, s.Q, s.Vs); s.im.setMatrixAt(base + c, s.Mx);
          s.tmp.copy(s.cZoc).multiplyScalar(0.78).lerp(s.cLuz, 0.9 * luz); s.im.setColorAt(base + c, s.tmp);
          aLuz[base + c] = luz * (s.noche ? 1 : 0.3);
        });
        s.im.instanceMatrix.needsUpdate = true; if (s.im.instanceColor) s.im.instanceColor.needsUpdate = true;
        s.geo.attributes.aLuz.needsUpdate = true;
        if (HP) { HP.position.needsUpdate = true; HP.aA.needsUpdate = true; }
        if (s.polvo) s.polvo.listo();
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
