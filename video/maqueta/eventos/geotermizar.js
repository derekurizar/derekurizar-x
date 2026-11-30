// Evento «geotermizar» (ficha: geotermizar.json; reglas: scripts/maqueta_tipos/geotermizar.py): sobre una pieza
// `geotermica`, el recorrido del calor por FASES que siguen la voz, como `turbinar` para la hidroeléctrica:
// «abrir» (la ladera que tapa la cara del corte se corre como una lámina y deja ver las capas: la dibuja la PIEZA, este
// evento solo le escribe la fase «abrir»), «calentar» (el yacimiento
// se enciende de abajo hacia arriba), «subir» (el fluido sube SOLO por los pozos productores hasta la plataforma, uno
// tras otro, en pulsos), «separar» (al separador entra una corriente y salen dos de colores distintos: vapor arriba y
// salmuera abajo, hacia la planta), «binario» (el calor pasa en los intercambiadores al circuito orgánico, cerrado y de
// otro color, que se vaporiza y hace girar la turbina; un pulso de electricidad sale por el borde), «reinyectar» (la
// salmuera y el condensado, ya fríos, vuelven a su plataforma y bajan por los pozos de reinyección hasta el yacimiento)
// y «todo» (las seis seguidas y luego el circuito entero a la vez).
// Sigue el MARCO de la pieza (u, v, h; la cara del corte en v = −WV) que el resolver le pasa y las RUTAS que la pieza
// publica (MAQ.GEOTERMICA.rutas(marco): pozos, tuberías, cable y capas; m539: nada se copia aquí): encima de ellas, en
// tubos de luz que se llenan. Las fases ya cumplidas quedan ENCENDIDAS Y QUIETAS: solo se mueve la fase más reciente (con
// «todo», el circuito entero); nada se mueve antes de su t. Le pasa a la pieza en qué va por ctx.fase (las seis fases
// —«abrir» solo si este evento abre el corte—, los circuitos geo, rein, org, elec, yac: 0–1, «turbina» y «giro»: la
// fracción de vuelta del rotor) y en ctx.cuadro.geotermia[pieza].reloj el RELOJ de cada circuito (los segundos que su
// fase lleva moviéndose; se congela al parar): con eso la pieza enciende y mueve SUS pulsos y su acople, quietos antes.
// Ilustrativo: la rapidez de los pulsos y del giro no es un caudal ni una potencia; los pozos son los que la pieza dibuja.
// Seek puro: todo sale de t.
(function (MAQ) {
  const FASES = ["abrir", "calentar", "subir", "separar", "binario", "reinyectar"];
  const SRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
  const V_FLU = 26;         // m de maqueta por segundo con vel = 1 (didáctico)
  const V_LUZ = 90;         // el pulso de electricidad (didáctico)
  const W_ROT = 2.0;        // vueltas por segundo de la turbina a régimen con vel = 1 (didáctico)
  const PRE = 0.3;          // con el evento en t ≤ 0.1 (gancho): avance que ya lleva en el cuadro cero (fracción de dur)
  const TAU = Math.PI * 2;
  const clave = (e) => e.pieza;
  // ventanas [a, b, clase] de cada fase que pide un evento (clase: «propia», «todo» o «previa»: ya cumplida y quieta)
  function ventanas(e) {
    const t0 = e.t - (e.t <= 0.1 ? PRE * e.dur : 0), d = Math.max(0.3, e.dur || 0), out = {};
    const i = e.fase === "todo" ? -1 : FASES.indexOf(e.fase);
    if (i < 0) {
      const pesos = [0.12, 0.13, 0.2, 0.15, 0.24, 0.16], D = d * 0.72;
      let a = t0;
      FASES.forEach((f, k) => { const b = a + D * pesos[k]; out[f] = [a, b, "todo"]; a = b; });
      return out;
    }
    if (e.previas !== false) FASES.slice(0, i).forEach((f) => { out[f] = [t0, t0 + Math.min(0.5, d * 0.15), "previa"]; });
    out[FASES[i]] = [t0, t0 + d, "propia"];
    return out;
  }

  // una polilínea 3D con largo acumulado → dónde está lo andado s
  function cadena(pts) {
    const S = [0];
    for (let k = 1; k < pts.length; k++) { const a = pts[k - 1], b = pts[k]; S.push(S[k - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])); }
    const L = S[S.length - 1] || 1e-6;
    const en = (s) => {
      s = Math.max(0, Math.min(L, s));
      let k = 1; while (k < S.length - 1 && S[k] < s) k++;
      const a = pts[k - 1], b = pts[k] || a, f = (s - S[k - 1]) / ((S[k] - S[k - 1]) || 1);
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
    };
    return { L, en, pts };
  }

  const VERT = "varying vec2 vUv; varying vec3 vN; void main(){ vUv = uv; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
  const FRAG_TUBO = SRGB + "uniform vec3 cA, cB; uniform float uHead, uAlfa, uFase, uLm; varying vec2 vUv; varying vec3 vN; void main(){" +
    " if (vUv.x > uHead || uAlfa < 0.01) discard;" +
    " float s = vUv.x * uLm; float banda = smoothstep(0.55, 1.0, sin((s / 6.0 - uFase) * 6.2832) * 0.5 + 0.5);" +
    " float fr = smoothstep(uHead - 6.0 / uLm, uHead, vUv.x) * step(uHead, 0.999);" +
    " float lado = 0.6 + 0.4 * abs(vN.z);" +
    " vec3 c = mix(cA, cB, 0.32 * banda + 0.6 * fr) * lado;" +
    " gl_FragColor = vec4(srgb(c), uAlfa * (0.7 + 0.2 * banda + 0.1 * fr)); }";

  MAQ.EVENTOS.geotermizar = {
    orden: 66,
    armar(ctx, lista) {
      const { THREE, tonos, lin, COL, ES, scene, metros, clamp } = ctx;
      const G = MAQ.GEOTERMICA;                 // lo que publica piezas/geotermica.js (el evento la `usa`)
      if (!G || !G.rutas) return { items: {} };
      const noche = !!ES.noche;
      const C = (k, alt) => lin(COL[k] || COL[alt] || COL.acento);
      const kN = noche ? 1.3 : 1.0;
      // los colores del recorrido (todos del estilo): caliente, vapor, salmuera, orgánico, frío y la electricidad
      const cCal = C("mal").lerp(tonos.acento, 0.2).multiplyScalar(1.1 * kN);
      const cVap = C("costa").lerp(C("luces", "costa"), 0.3).multiplyScalar(1.12 * kN);
      const cSal = C("tierra_alta", "costa").lerp(C("mal"), 0.4).multiplyScalar(1.05 * kN);
      const cOrg = (tonos.bien || C("tierra_baja")).clone().multiplyScalar(1.25 * kN);
      const cFrio = tonos.agua.clone().lerp(C("costa"), 0.25).multiplyScalar(1.2 * kN);
      const cLuz = tonos.acento.clone().multiplyScalar(noche ? 1.45 : 1.15);
      const claro = (c) => c.clone().lerp(C("costa"), 0.45).multiplyScalar(1.1);
      const PAL = [cCal, cVap, cSal, cOrg, cFrio, cLuz];
      const items = {};
      lista.forEach((e) => {
        const k = clave(e);
        if (!items[k]) items[k] = { e, eventos: [], W: {} };
        const it = items[k];
        it.eventos.push(e);
        const w = ventanas(e);
        for (const f in w) {
          const o = it.W[f];
          if (!o || w[f][0] < o[0] || (o[2] === "previa" && w[f][2] !== "previa" && w[f][0] <= o[1])) it.W[f] = w[f];
        }
        it.N = Math.max(it.N || 0, e.pozos || 0);
        it.vel = Math.max(it.vel || 0, e.vel || 1);
      });
      for (const k in items) {
        const it = items[k], e = it.e, mc = e.marco || {};
        const RT = G.rutas(mc);                 // el marco y las rutas de la pieza (pozos, tuberías, cable, capas)
        const K = mc.tamano || 1, M = metros(1) * K, L = G.L, WV = G.WV, NPR = RT.NPR;
        const r = (mc.rumbo || 0) * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const base0 = ctx.suelo ? ctx.suelo(mc.x || 0, mc.y || 0) : ctx.altura(mc.x || 0, mc.y || 0);
        const Wp = (u, v) => [(mc.x || 0) + (u * ux - v * uy) * M, (mc.y || 0) + (u * uy + v * ux) * M];
        const E = (u, v, h) => { const q = Wp(u, v); return [q[0], base0 + h * M, -q[1]]; };
        const w3 = (pts) => pts.map(([u, v, h]) => E(u, v, h));
        it.C = {}; it.tubos = [];
        const tubo = (nombre, ptsUVH, cA, rr, alfa) => {
          const pts = w3(ptsUVH), c = cadena(pts);
          it.C[nombre] = c;
          const curva = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, "centripetal", 0.05);
          const nseg = Math.max(24, Math.min(260, Math.round(c.L / (1.6 * M))));
          const g = new THREE.TubeGeometry(curva, nseg, rr * M, 14, false);
          const mat = new THREE.ShaderMaterial({
            uniforms: { cA: { value: cA.clone() }, cB: { value: claro(cA) }, uHead: { value: 0 }, uAlfa: { value: 0 }, uFase: { value: 0 }, uLm: { value: c.L / M } },
            transparent: true, depthTest: true, depthWrite: false, vertexShader: VERT, fragmentShader: FRAG_TUBO });
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 20; scene.add(m);
          it.tubos.push({ nombre, mat, c, alfa: alfa || 1 });
        };
        // ---- subir: los pozos productores por la cara del corte hasta su cabezal y el cabezal al colector
        const nOn = clamp(it.N || NPR, 1, NPR);
        it.prod = [];
        RT.pozos.forEach((pts, i) => {
          if (i >= nOn) return;
          tubo("pozo-" + (i + 1), pts, cCal, 0.85);
          it.prod.push("pozo-" + (i + 1));
        });
        tubo("cab-a", RT.tubos["cab-a"], cCal, 0.8);
        tubo("cab-b", RT.tubos["cab-b"], cCal, 0.8);
        // ---- separar: la corriente entra al separador; salen vapor (arriba) y salmuera (abajo) por SUS tuberías
        tubo("entrada", RT.tubos.entrada, cCal, 0.85);
        tubo("vapor", RT.tubos.vapor, cVap, 1.25);
        tubo("salmuera", RT.tubos.salmuera, cSal, 0.95);
        // ---- binario: el orgánico (cerrado) se precalienta, se vaporiza en las corazas, mueve la turbina y vuelve líquido
        tubo("org-liquido", RT.tubos["org-liquido"], cOrg, 0.6);
        for (const vv of [-112, -104]) tubo("coraza" + vv, RT.tubos["coraza" + vv], cOrg.clone().lerp(cCal, 0.25), 1.95, 0.55);
        tubo("org-vapor", RT.tubos["org-vapor"], claro(cOrg), 0.8);
        // la electricidad: por el cable bajo hasta el borde del bloque (pulsos, sin tubo)
        it.C.linea = cadena(w3(RT.cable));
        // ---- reinyectar: salmuera y condensado, ya fríos, a su plataforma y por los pozos al yacimiento
        tubo("condensado", RT.tubos.condensado, cFrio, 0.5);
        tubo("retorno", RT.tubos.retorno, cFrio, 0.95);
        it.rein = [];
        RT.reinyeccion.forEach((pts, i) => { tubo("rein-" + (i + 1), pts, cFrio, 0.85); it.rein.push("rein-" + (i + 1)); });
        // ---- el yacimiento: una franja sobre la cara del corte, entre las capas de la pieza, que se enciende de abajo arriba
        {
          const pos = [], aF = [], idx = [];
          const n = Math.round((2 * L - 4) / 4);
          for (let j = 0; j <= n; j++) {
            const u = -L + 2 + (2 * L - 4) * j / n, [y0, y1] = RT.yacimiento(u);
            for (const f of [0, 1]) { const q = E(u, -WV - 0.7, y0 + 1 + (y1 - y0 - 2) * f); pos.push(q[0], q[1], q[2]); aF.push(f, j / n); }
            if (j) { const b = (j - 1) * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
          }
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
          g.setAttribute("aF", new THREE.Float32BufferAttribute(aF, 2));
          g.setIndex(idx);
          const mat = new THREE.ShaderMaterial({
            uniforms: { cA: { value: cCal.clone() }, cB: { value: claro(cCal) }, uCal: { value: 0 }, uAlfa: { value: 0 }, uT: { value: 0 } },
            transparent: true, depthTest: true, depthWrite: false, side: THREE.DoubleSide,
            vertexShader: "attribute vec2 aF; varying vec2 vF; void main(){ vF = aF; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
            fragmentShader: SRGB + "uniform vec3 cA, cB; uniform float uCal, uAlfa, uT; varying vec2 vF; void main(){" +
              " if (uAlfa < 0.01) discard; float frente = uCal * 1.2 - 0.1; float lleno = 1.0 - smoothstep(frente - 0.15, frente, vF.x);" +
              " float on = 0.5 + 0.5 * sin(vF.y * 70.0 - vF.x * 5.0 - uT * 2.2); float borde = smoothstep(0.82, 1.0, vF.x) + smoothstep(0.18, 0.0, vF.x);" +
              " vec3 c = mix(cA, cB, 0.25 * on + 0.35 * borde); float a = uAlfa * lleno * (0.42 + 0.16 * on + 0.2 * borde); if (a < 0.01) discard;" +
              " gl_FragColor = vec4(srgb(c), a); }" });
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 19; scene.add(m);
          it.yac = { mat };
        }
        // ---- abrir: la LADERA que tapa la cara del corte la dibuja la pieza (m539); este evento solo le escribe la fase
        // «abrir» si es él quien la abre (fase abrir o todo; con una «previa», el corte ya está a la vista)
        it.tapa = RT.CORTE && !!it.W.abrir && it.W.abrir[2] !== "previa";
        // ---- la turbina: un rotor en rayos X dentro de su carcasa (gira solo mientras «binario» se mueve)
        {
          const gr = new THREE.Group(), R = 1.9 * M;
          const mRot = new THREE.MeshBasicMaterial({ color: claro(cOrg), transparent: true, opacity: 0, depthTest: false, depthWrite: false });
          gr.add(new THREE.Mesh(new THREE.TorusGeometry(R, 0.18 * M, 8, 32), mRot));
          gr.add(new THREE.Mesh(new THREE.CylinderGeometry(0.45 * M, 0.45 * M, 6 * M, 14).rotateX(Math.PI / 2), mRot));
          for (let b = 0; b < 10; b++) {
            const al = new THREE.Mesh(new THREE.BoxGeometry(R * 0.85, 0.28 * M, 0.5 * M), mRot), a = (b / 10) * TAU;
            al.position.set(Math.cos(a) * R * 0.52, Math.sin(a) * R * 0.52, 0); al.rotation.z = a; al.rotation.x = 0.5; gr.add(al);
          }
          gr.children.forEach((m) => { m.renderOrder = 23; m.frustumCulled = false; });
          const eje = new THREE.Group(); eje.add(gr);
          const P0 = E(...RT.turbina); eje.position.set(P0[0], P0[1], P0[2]);
          eje.rotation.y = r + Math.PI / 2;   // el eje del rotor (z local) a lo largo de u
          scene.add(eje);
          it.rotor = { gr, mRot };
        }
        // ---- los pulsos (fluido, vapor, salmuera, orgánico, frío y electricidad) como puntos
        const NP = 460;
        const pos = new Float32Array(NP * 3), aA = new Float32Array(NP), aC = new Float32Array(NP), aS = new Float32Array(NP);
        const gP = new THREE.BufferGeometry();
        gP.setAttribute("position", new THREE.BufferAttribute(pos, 3));
        gP.setAttribute("aA", new THREE.BufferAttribute(aA, 1));
        gP.setAttribute("aC", new THREE.BufferAttribute(aC, 1));
        gP.setAttribute("aS", new THREE.BufferAttribute(aS, 1));
        const unif = { uPx: { value: 1 }, uM: { value: M }, uNoche: { value: noche ? 1 : 0 } };
        PAL.forEach((c, i) => { unif["c" + i] = { value: claro(c) }; });
        const matP = new THREE.ShaderMaterial({
          uniforms: unif, transparent: true, depthTest: false, depthWrite: false,
          vertexShader: "uniform float uPx, uM; attribute float aA, aC, aS; varying float vA, vC; void main(){ vA = aA; vC = aC; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.01 ? clamp(aS * uM * uPx / max(1e-3, -mv.z), 3.0, 36.0) : 0.0; }",
          fragmentShader: SRGB + "uniform vec3 c0, c1, c2, c3, c4, c5; uniform float uNoche; varying float vA, vC; void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d) * 2.0; if (r > 1.0) discard;" +
            " vec3 c = vC < 0.5 ? c0 : vC < 1.5 ? c1 : vC < 2.5 ? c2 : vC < 3.5 ? c3 : vC < 4.5 ? c4 : c5; float nucleo = 1.0 - smoothstep(0.0, 0.45, r);" +
            " float a = vA * (1.0 - smoothstep(0.4, 1.0, r)) * (0.85 + 0.15 * uNoche); if (a < 0.01) discard;" +
            " gl_FragColor = vec4(srgb(c * (1.0 + 0.6 * nucleo)), a); }" });
        const mP = new THREE.Points(gP, matP); mP.frustumCulled = false; mP.renderOrder = 24; scene.add(mP);
        Object.assign(it, { NP, pos, aA, aC, aS, gP, matP, M, pSep: E(...RT.separador), pInt: E(...RT.intercambiador), pPre: E(...RT.precalentador) });
      }
      return { items };
    },
    inicio(t, st) {
      if (!st) return;
      for (const k in st.items) {
        const it = st.items[k];
        it.aA.fill(0); it.n = 0;
        it.tubos.forEach((q) => { q.mat.uniforms.uAlfa.value = 0; });
        it.yac.mat.uniforms.uAlfa.value = 0;
        it.rotor.mRot.opacity = 0;
      }
    },
    aplicar(t, e, ctx, st) {
      if (!st) return;
      const it = st.items[clave(e)];
      if (!it || it.eventos[0] !== e) return;   // una pieza se dibuja una vez por cuadro (con las ventanas de todos sus eventos)
      const { clamp, suave } = ctx, M = it.M, vel = it.vel;
      const p = {};
      FASES.forEach((f) => { const w = it.W[f]; p[f] = w ? clamp((t - w[0]) / Math.max(1e-3, w[1] - w[0]), 0, 1) : 0; });
      const empezo = (f) => !!it.W[f] && t >= it.W[f][0];
      // hasta cuándo se mueve una fase: «todo», siempre; «previa», nunca; «propia», hasta que empiece otra propia posterior
      const hasta = (f) => {
        const w = it.W[f];
        if (!w || w[2] === "previa") return -Infinity;
        if (w[2] === "todo") return Infinity;
        let fin = Infinity;
        FASES.forEach((g) => { const v = it.W[g]; if (g !== f && v && v[2] !== "previa" && v[0] > w[0]) fin = Math.min(fin, v[0]); });
        return fin;
      };
      const mueve = (f) => empezo(f) && t < hasta(f);
      const reloj = (f) => Math.max(0, Math.min(t, hasta(f)) - it.W[f][0]);   // el tiempo de la fase (se congela al parar)
      const punto = (xyz, a, c, s) => {
        if (it.n >= it.NP || a < 0.01) return;
        const i = it.n++;
        it.pos[i * 3] = xyz[0]; it.pos[i * 3 + 1] = xyz[1]; it.pos[i * 3 + 2] = xyz[2];
        it.aA[i] = a; it.aC[i] = c; it.aS[i] = s;
      };
      const pulsos = (c, head, v, gap, a, col, s, f) => {
        if (!c || head <= 0 || !mueve(f)) return;
        const Lh = c.L * head, g = gap * M, n = Math.min(40, Math.ceil(c.L / g)), tt = reloj(f);
        for (let j = 0; j < n; j++) {
          const sj = ((tt * v * M * vel - j * g) % (n * g) + n * g) % (n * g);
          if (sj > Lh) continue;
          const borde = Math.min(1, sj / (4 * M), (Lh - sj) / (4 * M) + 0.25);
          punto(c.en(sj), a * borde, col, s);
        }
        if (head < 0.999) punto(c.en(Lh), a, 1, s * 1.5);
      };
      const T = (n) => it.tubos.find((q) => q.nombre === n);
      const llenar = (n, head, f, desde) => {
        const q = T(n);
        if (!q || head <= 0) return;
        const u = q.mat.uniforms;
        u.uHead.value = head; u.uAlfa.value = q.alfa * Math.min(1, (t - (desde != null ? desde : it.W[f][0])) / 0.3 + (it.W[f][2] === "previa" ? 1 : 0));
        u.uFase.value = reloj(f) * V_FLU * vel / 6;
      };
      const fase = (n, x) => { if (ctx.fase) ctx.fase(e.pieza, n, x); };
      const tramo = (f, a, b) => suave(0, 1, clamp((p[f] - a) / (b - a), 0, 1));
      // ---- abrir: la ladera se corre a lo largo del bloque y deja ver la cara del corte: la mueve la pieza con la fase
      // «abrir» (0 antes de su t: tapa quieta), que se le escribe al final si este evento es quien abre (it.tapa)
      // ---- calentar: el yacimiento se enciende de abajo hacia arriba (titila solo mientras la fase se mueve)
      if (empezo("calentar")) {
        const y = it.yac.mat.uniforms;
        y.uAlfa.value = Math.min(1, (t - it.W.calentar[0]) / 0.3 + (it.W.calentar[2] === "previa" ? 1 : 0));
        y.uCal.value = suave(0, 1, p.calentar);
        y.uT.value = reloj("calentar");
      }
      // ---- subir: el fluido sube solo por cada pozo productor, uno tras otro, y llena el cabezal hacia el colector
      if (empezo("subir")) {
        const w = it.W.subir, D = w[1] - w[0], np = it.prod.length;
        it.prod.forEach((nm, i) => {
          const a0 = w[0] + (w[2] === "previa" ? 0 : 0.4 * D * (np < 2 ? 0 : i / (np - 1)));
          if (t < a0) return;
          const h = suave(0, 1, clamp((t - a0) / Math.max(0.2, D * 0.5), 0, 1));
          llenar(nm, h, "subir", a0);
          pulsos(T(nm).c, h, V_FLU, 10, 0.9, 0, 2.0, "subir");
          fase(nm, h);
        });
        const hc = tramo("subir", 0.7, 1);
        llenar("cab-a", hc, "subir"); llenar("cab-b", hc, "subir");
        fase("geo", p.subir);
      }
      // ---- separar: entra una corriente al separador; salen dos de colores distintos hacia la planta
      if (empezo("separar")) {
        const hIn = tramo("separar", 0, 0.25), hOut = tramo("separar", 0.25, 1);
        llenar("entrada", hIn, "separar");
        pulsos(T("entrada").c, hIn, V_FLU * 0.7, 6, 0.9, 0, 2.4, "separar");
        llenar("vapor", hOut, "separar"); llenar("salmuera", hOut, "separar");
        pulsos(T("vapor").c, hOut, V_FLU * 1.4, 9, 0.95, 1, 2.6, "separar");
        pulsos(T("salmuera").c, hOut, V_FLU * 0.8, 9, 0.9, 2, 2.2, "separar");
        fase("geo", p.separar);
        if (hIn > 0.9) punto(it.pSep, (mueve("separar") ? 0.55 + 0.15 * Math.sin(reloj("separar") * 5) : 0.5), 1, 9);
      }
      // ---- binario: el orgánico se llena, toma el calor en las corazas, se vaporiza, mueve la turbina; sale la electricidad
      if (empezo("binario")) {
        const w = it.W.binario;
        const hL = tramo("binario", 0, 0.3), hC = tramo("binario", 0.15, 0.45), hV = tramo("binario", 0.35, 0.6);
        llenar("org-liquido", hL, "binario");
        pulsos(T("org-liquido").c, hL, V_FLU * 0.8, 8, 0.85, 3, 2.0, "binario");
        llenar("coraza-112", hC, "binario"); llenar("coraza-104", hC, "binario");
        if (hC > 0 && mueve("binario")) for (let j = 0; j < 8; j++) {   // el calor que pasa: chispas fijas por cuadro de 1/8 s
          const z = Math.floor(t * 8), a = ctx.hash(j, z), b = ctx.hash(j, z + 313), q = j % 2 ? it.pInt : it.pPre;
          punto([q[0] + (a - 0.5) * 10 * M, q[1] + (b - 0.3) * 3 * M, q[2] + (b - 0.5) * 9 * M], 0.65 * hC, j % 3 ? 3 : 1, 1.8);
        }
        llenar("org-vapor", hV, "binario");
        pulsos(T("org-vapor").c, hV, V_FLU * 1.5, 7, 0.95, 3, 2.6, "binario");
        // la turbina arranca con rampa cuando llega el vapor del orgánico (el ángulo sale de t, congelado si la fase paró)
        const D = w[1] - w[0], t0 = w[0] + (w[2] === "previa" ? 0 : D * 0.55), R = Math.max(0.4, D * 0.2);
        const tau = Math.max(0, Math.min(t, hasta("binario")) - t0);
        const ang = TAU * W_ROT * vel * (tau < R ? tau * tau / (2 * R) : tau - R / 2);
        it.rotor.gr.rotation.z = -ang;
        const kr = clamp((t - t0) / R, 0, 1);
        it.rotor.mRot.opacity = hV > 0 ? 0.3 + 0.55 * kr : 0;
        fase("turbina", kr); fase("org", p.binario);
        fase("giro", (ang / TAU) % 1);          // la fracción de vuelta del rotor: la pieza gira su acople con ella
        // el pulso de electricidad sale por el borde cuando la turbina ya gira (quieto: un punto encendido al final)
        const g = tramo("binario", 0.7, 1);
        if (g > 0) {
          if (mueve("binario")) pulsos(it.C.linea, g, V_LUZ, 14, 0.95, 5, 3.0, "binario");
          else punto(it.C.linea.en(it.C.linea.L), 0.75, 5, 3.6);
          fase("elec", g);
        }
      }
      // ---- reinyectar: el condensado se junta con la salmuera, vuelve a su plataforma y baja por los pozos
      if (empezo("reinyectar")) {
        const w = it.W.reinyectar, D = w[1] - w[0], hr = tramo("reinyectar", 0, 0.35);
        llenar("condensado", tramo("reinyectar", 0, 0.12), "reinyectar");
        llenar("retorno", hr, "reinyectar");
        pulsos(T("retorno").c, hr, V_FLU, 9, 0.9, 4, 2.2, "reinyectar");
        it.rein.forEach((nm, i) => {
          const a0 = w[0] + (w[2] === "previa" ? 0 : D * (0.32 + 0.12 * i));
          if (t < a0) return;
          const h = suave(0, 1, clamp((t - a0) / Math.max(0.2, D * 0.45), 0, 1));
          llenar(nm, h, "reinyectar", a0);
          pulsos(T(nm).c, h, V_FLU * 0.9, 10, 0.9, 4, 2.0, "reinyectar");
        });
        fase("rein", p.reinyectar);
      }
      // ---- el canal oficial a la pieza
      FASES.forEach((f) => { if (f !== "abrir" || it.tapa) fase(f, p[f]); });
      fase("yac", p.calentar);
      // ---- el reloj de cada circuito, para lo que la pieza mueve (m539): corre mientras su fase se mueve y se congela al parar
      if (ctx.cuadro) {
        const rl = (f) => (it.W[f] ? reloj(f) : 0);
        (ctx.cuadro.geotermia = ctx.cuadro.geotermia || {})[e.pieza] = { reloj: { yac: rl("calentar"), geo: rl("subir") + rl("separar"), rein: rl("reinyectar"), org: rl("binario"), elec: rl("binario") } };
      }
      it.gP.attributes.position.needsUpdate = true; it.gP.attributes.aA.needsUpdate = true;
      it.gP.attributes.aC.needsUpdate = true; it.gP.attributes.aS.needsUpdate = true;
      it.matP.uniforms.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
