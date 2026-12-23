// Evento «xocomil» (ficha: xocomil.json; reglas: scripts/maqueta_tipos/xocomil.py): sobre una pieza `calderacorte`, el
// viento de la tarde por fases (cada fase que llega deja puesto lo de la anterior):
// - CALENTAR: las laderas de la olla y su aire se tiñen de cálido (un velo naranja que respira y aire tibio que sube de
//   la pared); sobre el lago queda una capa de aire FRÍO, azul pálido (bocanadas bajas y paquetes quietos).
// - ATRAER: el aire frío sale del lago hacia la tierra cálida: los paquetes van bajos sobre el agua hasta la orilla,
//   suben por la pared tiñéndose de cálido y vuelven por arriba, más tenues (los dos flujos opuestos, sin cota).
// - SOPLAR: el aire corre rápido rozando el agua, con estelas largas y rayas claras sobre la superficie.
// - OLAS: el agua se pica y las olas crecen (crestas claras), también en la cara del corte.
// `fase: "todo"` hace las cuatro en su `dur`. SIN RUMBO: el aire sale del centro del lago hacia todas las orillas (las
// fuentes no coinciden en la dirección). Sin velocidades, alturas ni texto; el color es convención de dibujo.
// La geometría es la de la pieza (MAQ.CALDERACORTE: rhoEn, su marco E/T y el estado de sus fases): nada se copia. El lago
// que no está lleno (una fase de época de la pieza) apaga el viento. Seek puro: todo sale de t (los relojes son integrales
// cerradas de las rampas); el azar fijo es ctx.hash. Sin colores escritos: ctx.tonos, ctx.COL y los del agua de la pieza.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const SRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const NTA = 4;            // estela de los paquetes que circulan (atraer)
  const NTB = 7;            // estela de los que rozan el agua (soplar)
  const NSEG = 6;           // tramos de cada raya sobre el agua
  const RA = 34, RB = 21;   // radio de los paquetes (m de maqueta)
  const T_LAZO = 9;         // s por vuelta del aire que circula (vel 1)
  const T_CRUCE = 1.6;      // s del centro a la orilla rozando el agua (vel 1)
  const AMAX = 15;          // la ola más alta (m de maqueta dibujados; ilustrativa)
  const ZA = 34;            // a qué altura va el aire frío sobre el agua (m de maqueta)

  // la rampa integrada (∫ suave(0, R, x) dx desde −∞): el reloj de lo que arranca con una rampa sin acumular nada
  const integral = (t, t0, R) => { if (t <= t0) return 0; const x = (t - t0) / R; return x < 1 ? R * (x * x * x - 0.5 * x * x * x * x) : R * 0.5 + (t - t0 - R); };
  const pre = (e) => (e.t <= 0.1 ? (e.adelanto !== undefined ? e.adelanto : 0.3 * Math.max(0.3, e.dur)) : 0);
  // cuándo arranca el aire que circula (atraer) y el que roza el agua (soplar) en un evento: [t0, rampa] o null
  const onsetA = (e) => { const D = Math.max(0.3, e.dur), p = pre(e);
    return e.fase === "atraer" ? [e.t - p, 0.8] : (e.fase === "soplar" || e.fase === "olas") ? [e.t - p, 0.6] : e.fase === "todo" ? [e.t - p + 0.2 * D, 0.13 * D] : null; };
  const onsetB = (e) => { const D = Math.max(0.3, e.dur), p = pre(e);
    return (e.fase === "soplar" || e.fase === "olas") ? e.t - p : e.fase === "todo" ? e.t - p + 0.45 * D : null; };

  function niveles(e, t, suave) {
    const D = Math.max(0.3, e.dur), tr = t - e.t + pre(e);
    if (tr < 0) return null;
    const R = (a, b) => (b <= a ? (tr >= a ? 1 : 0) : suave(a, b, tr));
    const out = e.queda === false ? 1 - R(D, D + 0.8) : 1;
    let cal = 0, atr = 0, sop = 0, ola = 0;
    if (e.fase === "calentar") cal = R(0, Math.max(1, 0.7 * D));
    else if (e.fase === "atraer") { cal = R(0, 0.6); atr = R(0, 0.8); }
    else if (e.fase === "soplar") { cal = R(0, 0.6); atr = R(0, 0.6); sop = R(0, 0.8); ola = 0.18 * R(0.6, 2.5); }
    else if (e.fase === "olas") { cal = R(0, 0.6); atr = R(0, 0.6); sop = R(0, 0.6); ola = R(0, Math.max(1, 0.85 * D)); }
    else { cal = R(0, 0.2 * D); atr = R(0.2 * D, 0.33 * D); sop = R(0.45 * D, 0.56 * D); ola = Math.max(0.18 * R(0.5 * D, 0.64 * D), R(0.64 * D, 0.95 * D)); }
    return { cal: cal * out, atr: atr * out, sop: sop * out, ola: ola * out };
  }

  MAQ.XOCOMIL = { piezas: {} };   // lo que publica: por pieza, los niveles de este cuadro {cal, atr, sop, ola}

  MAQ.EVENTOS.xocomil = {
    orden: 48,
    armar(ctx, lista) {
      const { THREE, tonos, lin, COL, ES, hash, scene, malla, sombra } = ctx;
      const CC = MAQ.CALDERACORTE;
      if (!CC) return null;
      MAQ.XOCOMIL.piezas = {};
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      const cCosta = C("costa", "secundario");
      // los tonos: frío = azul pálido (más claro que el agua: se lee también en plano); cálido = naranja del estilo
      const cFrio = tonos.agua.clone().lerp(cCosta, 0.28).multiplyScalar(oscuro ? 1.0 : 1.3);
      const cFrioP = tonos.agua.clone().lerp(cCosta, 0.4).multiplyScalar(oscuro ? 0.95 : 1.2);
      const cCal = tonos.medio.clone().lerp(tonos.mal, 0.45).multiplyScalar(oscuro ? 1.1 : 1.0);
      const cTibio = cCal.clone().lerp(cFrio, 0.45);
      const cBorde = tonos.linea ? tonos.linea.clone() : C("linea", "texto");
      const cEspuma = C("luz", "costa").lerp(tonos.agua, 0.12);
      const uPx = { value: 1 }, uNoche = { value: noche ? 1 : 0 }, uT = { value: 0 };
      const grupos = {};
      const porPieza = {};
      lista.forEach((e) => { (porPieza[e.pieza] = porPieza[e.pieza] || []).push(e); });
      Object.keys(porPieza).forEach((pid, ig) => {
        const st = CC.piezas[pid];
        if (!st) return;
        const evs = porPieza[pid].slice().sort((a, b) => a.t - b.t), e0 = evs[0];
        const vel = e0.vel || 1, n = Math.max(4, Math.min(30, Math.round(e0.paquetes || 12)));
        const hz = (i, k) => hash(i + 6151 * (ig + 1) + Math.round(st.ph * 1000), k);
        const ex = st.ex, K = st.K, M = st.M, zWd = 0.3 * ex;
        const rw = (th) => CC.rhoEn(0, th, st.ph, st.rel);
        const P = (rho, th, z) => st.E(CC.RU * rho * Math.cos(th), CC.RV * rho * Math.sin(th), z);
        // los relojes (integrales cerradas: puros de t)
        const oA = evs.map(onsetA).filter(Boolean).sort((a, b) => a[0] - b[0])[0] || null;
        const oB = evs.map(onsetB).filter((x) => x !== null).sort((a, b) => a - b)[0];
        const pts = (nn, attrs, vs, fs, orden, uni) => {
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(nn * 3), 3));
          for (const [nm, d] of attrs) g.setAttribute(nm, new THREE.BufferAttribute(new Float32Array(nn * d), d));
          const mat = new THREE.ShaderMaterial({ uniforms: uni, transparent: true, depthWrite: false, vertexShader: vs, fragmentShader: SRGB + fs });
          const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); return { g, mat, m };
        };
        // ---- los paquetes de aire (esferas sombreadas con su estela): A circula (atraer), B roza el agua (soplar)
        const NB = n + 4, NPK = n * (1 + NTA) + NB * (1 + NTB);
        const PK = pts(NPK, [["aC", 3], ["aA", 1], ["aS", 1]],
          "uniform float uPx; attribute vec3 aC; attribute float aA, aS; varying vec3 vC; varying float vA; void main(){ vC = aC; vA = aA; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.003 ? clamp(aS * uPx / max(1e-3, -mv.z), 2.0, 300.0) : 0.0; }",
          "uniform vec3 cB; uniform float uNoche; varying vec3 vC; varying float vA; void main(){ vec2 d = gl_PointCoord * 2.0 - 1.0; d.y = -d.y; float r2 = dot(d, d); if (r2 > 1.0) discard; float nz = sqrt(1.0 - r2); vec3 nn = vec3(d, nz); float l = 0.62 + 0.5 * max(0.0, dot(nn, normalize(vec3(-0.45, 0.6, 0.66)))); float rim = pow(1.0 - nz, 2.2); vec3 c = vC * l + vC * (0.35 + 0.2 * uNoche) * rim; float sp = pow(max(0.0, dot(nn, normalize(vec3(-0.35, 0.5, 0.8)))), 24.0); c += vec3(0.35) * sp * (1.0 - 0.5 * uNoche); c = mix(c, cB, 0.45 * smoothstep(0.86, 1.0, sqrt(r2)) * (1.0 - uNoche)); float a = vA * (0.74 + 0.24 * rim) * (1.0 - smoothstep(0.93, 1.0, sqrt(r2))); if (a < 0.01) discard; gl_FragColor = vec4(srgb(c), a); }",
          14, { uPx, uNoche, cB: { value: cBorde.clone() } });
        const A = Array.from({ length: n }, (_, i) => ({ th: 0.14 + (Math.PI - 0.28) * (i + 0.15 + 0.7 * hz(i, 1)) / n, s0: 0.4 * hz(i, 2), dz: (hz(i, 3) - 0.5) * 14, s: 0.85 + 0.3 * hz(i, 4), b: TAU * hz(i, 5) }));
        const B = Array.from({ length: NB }, (_, i) => ({ th: 0.08 + (Math.PI - 0.16) * hz(i, 11), q0: hz(i, 12), s: 0.8 + 0.4 * hz(i, 13), dz: hz(i, 14) * 8 }));
        // ---- bocanadas blandas: la capa de aire frío sobre el lago y el aire tibio que sube de la pared
        const blando = (nn, col, orden, kN) => pts(nn, [["aA", 1], ["aS", 1]],
          "uniform float uPx; attribute float aA, aS; varying float vA; void main(){ vA = aA; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.003 ? clamp(aS * uPx / max(1e-3, -mv.z), 2.0, 380.0) : 0.0; }",
          "uniform vec3 cA; uniform float uNoche; varying float vA; void main(){ vec2 d = gl_PointCoord * 2.0 - 1.0; float r = length(d); if (r > 1.0) discard; float a = vA * exp(-r * r * 2.4) * (0.9 - " + kN.toFixed(2) + " * uNoche); if (a < 0.004) discard; float sh = 1.05 - 0.14 * smoothstep(-0.6, 0.8, d.y); gl_FragColor = vec4(srgb(cA * sh), a); }",
          orden, { uPx, uNoche, cA: { value: col.clone() } });
        const NL = 70 + 4 * n, NTH = 90;
        const LEN = blando(NL, cFrioP, 12, 0.6), TER = blando(NTH, cCal.clone().lerp(cEspuma, 0.15), 12, 0.3);
        const LV = Array.from({ length: NL }, (_, i) => ({ th: 0.06 + (Math.PI - 0.12) * hz(i, 21), q0: hz(i, 22), z: 8 + 30 * hz(i, 23), s: 80 + 70 * hz(i, 24), f: TAU * hz(i, 25) }));
        const TV = Array.from({ length: NTH }, (_, i) => { const th = 0.04 + (Math.PI - 0.08) * hz(i, 31), r0 = rw(th);
          const rho = r0 + 0.012 + (1.18 - r0) * Math.pow(hz(i, 32), 1.4), u = CC.RU * rho * Math.cos(th), v = CC.RV * rho * Math.sin(th);
          return { th, rho, z0: Math.max(zWd, st.T(u, v)) + 14, f0: hz(i, 33), per: 4 + 2.5 * hz(i, 34), s: 34 + 26 * hz(i, 35), dr: (hz(i, 36) - 0.5) * 0.03 }; });
        // ---- el velo cálido sobre las laderas (respira con uT; más denso al pie de la pared)
        const NTV = 84, NRV = 18, pw = [], aw = [], fw = [], iw = [];
        for (let a = 0; a <= NTV; a++) { const th = Math.PI * a / NTV, r0 = rw(th);
          for (let k = 0; k <= NRV; k++) { const rho = r0 + 0.004 + (1.34 - r0) * Math.pow(k / NRV, 1.7), u = CC.RU * rho * Math.cos(th), v = CC.RV * rho * Math.sin(th);
            pw.push(...st.E(u, v, Math.max(zWd + 0.6, st.T(u, v)) + 3.5 * ex));
            aw.push(liso(r0, r0 + 0.025, rho) * (1 - liso(1.18, 1.34, rho)) * (0.78 + 0.22 * hz(a * 97 + k, 41)));
            fw.push(TAU * hz(a * 53 + k, 42)); } }
        for (let a = 0; a < NTV; a++) for (let k = 0; k < NRV; k++) { const i0 = a * (NRV + 1) + k, i1 = i0 + NRV + 1; iw.push(i0, i1, i0 + 1, i1, i1 + 1, i0 + 1); }
        const gV = new THREE.BufferGeometry();
        gV.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pw), 3));
        gV.setAttribute("aK", new THREE.BufferAttribute(new Float32Array(aw), 1));
        gV.setAttribute("aP", new THREE.BufferAttribute(new Float32Array(fw), 1));
        gV.setIndex(iw);
        const matV = new THREE.ShaderMaterial({ uniforms: { cA: { value: cCal.clone() }, uOn: { value: 0 }, uK: { value: noche ? 0.34 : 0.46 }, uT }, transparent: true, depthWrite: false,
          side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
          vertexShader: "attribute float aK, aP; uniform float uT; varying float vK; void main(){ vK = aK * (0.8 + 0.2 * sin(uT * 1.6 + aP)); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader: SRGB + "uniform vec3 cA; uniform float uOn, uK; varying float vK; void main(){ float a = uOn * uK * vK; if (a < 0.005) discard; gl_FragColor = vec4(srgb(cA), a); }" });
        const mV = new THREE.Mesh(gV, matV); mV.frustumCulled = false; mV.renderOrder = 9; scene.add(mV);
        // ---- el agua picada: una malla sobre el lago (los colores del agua de la pieza, sombreados por cara) y la cara del corte
        const NTW = 120, NRW = 28, nW = (NTW + 1) * (NRW + 1), lPlano = sombra(0, 1, 0) || 1;
        const aguaC = st.AGUA && st.AGUA.g.attributes.color ? st.AGUA.g.attributes.color.array : null;
        const baseW = new Float32Array(nW * 3);
        for (let a = 0; a <= NTW; a++) for (let k = 0; k <= NRW; k++) {
          const j = a * (NRW + 1) + k;
          if (aguaC) { const ia = Math.round(a / NTW * st.AGUA.NT), ik = Math.round(k / NRW * st.AGUA.NR), q = (ia * (st.AGUA.NR + 1) + ik) * 3;
            baseW[j * 3] = aguaC[q] / lPlano; baseW[j * 3 + 1] = aguaC[q + 1] / lPlano; baseW[j * 3 + 2] = aguaC[q + 2] / lPlano; }
          else { baseW[j * 3] = tonos.agua.r; baseW[j * 3 + 1] = tonos.agua.g; baseW[j * 3 + 2] = tonos.agua.b; }
        }
        const gW = new THREE.BufferGeometry(), iW = [];
        gW.setAttribute("position", new THREE.BufferAttribute(new Float32Array(nW * 3), 3));
        gW.setAttribute("color", new THREE.BufferAttribute(new Float32Array(nW * 3), 3));
        for (let a = 0; a < NTW; a++) for (let k = 0; k < NRW; k++) { const i0 = a * (NRW + 1) + k, i1 = i0 + NRW + 1; iW.push(i0, i1, i0 + 1, i1, i1 + 1, i0 + 1); }
        gW.setIndex(iW);
        const matW = malla.material({ alfa: 0.98, desfase: 4 }); const mW = new THREE.Mesh(gW, matW); mW.frustumCulled = false; mW.renderOrder = 6; scene.add(mW);
        // la cara del corte: una tira vertical delante de la del agua de la pieza (v = −1.7), del agua de hoy a la ola
        const uL = -CC.RU * rw(Math.PI) * 0.995, uR = CC.RU * rw(0) * 0.995, NCF = 180;
        const tC = st.TAGUA, tagC = tC && tC.g.attributes.color ? tC.g.attributes.color.array : null;
        const gF = new THREE.BufferGeometry(), cF = new Float32Array(NCF * 2 * 3), iF = [];
        for (let j = 0; j < NCF; j++) { const u = uL + (uR - uL) * j / (NCF - 1);
          let c = [tonos.agua.r, tonos.agua.g, tonos.agua.b], c2 = c;
          if (tagC) { const jj = Math.max(0, Math.min(tC.NC - 1, Math.round((u + tC.U) / (2 * tC.U) * (tC.NC - 1)))), q1 = ((tC.R - 1) * tC.NC + jj) * 3, q0 = ((tC.R - 2) * tC.NC + jj) * 3;
            c = [tagC[q1], tagC[q1 + 1], tagC[q1 + 2]]; c2 = [tagC[q0], tagC[q0 + 1], tagC[q0 + 2]]; }
          cF.set(c2, (j * 2) * 3); cF.set(c, (j * 2 + 1) * 3);
          if (j) { const q = j * 2; iF.push(q - 2, q, q - 1, q - 1, q, q + 1); } }
        gF.setAttribute("position", new THREE.BufferAttribute(new Float32Array(NCF * 2 * 3), 3));
        gF.setAttribute("color", new THREE.BufferAttribute(cF, 3)); gF.setIndex(iF);
        const matF = malla.material({ alfa: 0.98, desfase: 3 }); const mF = new THREE.Mesh(gF, matF); mF.frustumCulled = false; mF.renderOrder = 6; scene.add(mF);
        // ---- las rayas claras sobre el agua (soplar): cintas planas que corren del centro a la orilla
        const NS = 30 + n, nS = NS * (NSEG + 1) * 2, iS = [];
        const gS = new THREE.BufferGeometry();
        gS.setAttribute("position", new THREE.BufferAttribute(new Float32Array(nS * 3), 3));
        gS.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(nS), 1));
        for (let i = 0; i < NS; i++) for (let j = 0; j < NSEG; j++) { const q = (i * (NSEG + 1) + j) * 2; iS.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
        gS.setIndex(iS);
        const matS = new THREE.ShaderMaterial({ uniforms: { cA: { value: cEspuma.clone() }, uK: { value: noche ? 0.6 : 0.9 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
          vertexShader: "attribute float aA; varying float vA; void main(){ vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader: SRGB + "uniform vec3 cA; uniform float uK; varying float vA; void main(){ if (vA < 0.01) discard; gl_FragColor = vec4(srgb(cA), vA * uK); }" });
        const mS = new THREE.Mesh(gS, matS); mS.frustumCulled = false; mS.renderOrder = 13; scene.add(mS);
        const SV = Array.from({ length: NS }, (_, i) => ({ th: 0.07 + (Math.PI - 0.14) * hz(i, 51), q0: hz(i, 52), L: 90 + 70 * hz(i, 53), w: 3.5 + 2.5 * hz(i, 54), p: 0.9 + 0.35 * hz(i, 55) }));
        // ---- las olas: componentes en varias direcciones (agua picada, sin rumbo) y una que sale del centro hacia la orilla
        const OL = Array.from({ length: 5 }, (_, k) => { const a = TAU * hz(k, 61), lam = 55 + 70 * hz(k, 62);
          return { kx: Math.cos(a) * TAU / lam, ky: Math.sin(a) * TAU / lam, w: TAU / (1.9 + 1.6 * hz(k, 63)), f: TAU * hz(k, 64), c: 1 / (1 + 0.35 * k) }; });
        const SC = OL.reduce((s, o) => s + o.c, 0) + 0.9;
        const onda = (u, v, t) => {
          let s = 0; for (const o of OL) s += o.c * Math.sin(o.kx * u + o.ky * v - o.w * t + o.f);
          s += 0.9 * Math.sin(Math.hypot(u, v) * TAU / 82 - TAU * t / 1.7);
          const w = Math.max(-1, Math.min(1, 1.7 * s / SC));
          return w > 0 ? Math.pow(w, 0.7) : 0.55 * w;        // crestas agudas, valles anchos: w ∈ [−0.55, 1]
        };
        grupos[pid] = { st, n, NB, vel, oA, oB, hz, rw, P, zWd, K, M, ex, PK, A, B, LEN, LV, TER, TV, matV, mV, gW, mW, matW, baseW, NTW, NRW,
          gF, mF, matF, uL, uR, NCF, gS, mS, SV, NS, onda, acc: { cal: 0, atr: 0, sop: 0, ola: 0 } };
      });
      return { grupos, sombra, uPx, uT, cFrio, cCal, cTibio, cEspuma, tmp: new THREE.Color(), tmp2: new THREE.Color() };
    },
    inicio(t, X) {
      if (!X) return;
      for (const k in X.grupos) { const a = X.grupos[k].acc; a.cal = 0; a.atr = 0; a.sop = 0; a.ola = 0; }
    },
    aplicar(t, e, ctx, X) {
      if (!X) return;
      const G = X.grupos[e.pieza];
      if (!G || (t < e.t && e.t > 0.1)) return;
      const lv = niveles(e, t, ctx.suave);
      if (!lv) return;
      const a = G.acc;
      a.cal = Math.max(a.cal, lv.cal); a.atr = Math.max(a.atr, lv.atr); a.sop = Math.max(a.sop, lv.sop); a.ola = Math.max(a.ola, lv.ola);
    },
    en(t, X, ctx) {
      if (!X) return;
      X.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
      X.uT.value = t;
      const CC = MAQ.CALDERACORTE, sombra = X.sombra;
      for (const pid in X.grupos) {
        const G = X.grupos[pid], st = G.st, a = G.acc;
        // el lago que no está lleno (una fase de época de la pieza) apaga el viento
        const S = st.estado ? st.estado(t) : { lago: 1 }, kL = liso(0.85, 0.98, S.lago);
        const cal = a.cal * kL, atr = a.atr * kL, sop = a.sop * kL, ola = a.ola * kL;
        MAQ.XOCOMIL.piezas[pid] = { cal, atr, sop, ola };
        const nada = cal + atr + sop + ola < 0.003;
        G.mV.visible = !nada && cal > 0.003; G.matV.uniforms.uOn.value = cal;
        const PKa = G.PK.g.attributes, LEa = G.LEN.g.attributes, TEa = G.TER.g.attributes;
        if (nada) {
          PKa.aA.array.fill(0); PKa.aA.needsUpdate = true; LEa.aA.array.fill(0); LEa.aA.needsUpdate = true; TEa.aA.array.fill(0); TEa.aA.needsUpdate = true;
          G.mW.visible = false; G.mF.visible = false; G.mS.visible = false; continue;
        }
        const vel = G.vel, M = G.M, zWd = G.zWd, ex = G.ex;
        const cA = G.oA ? integral(t, G.oA[0], G.oA[1]) : 0, cB = G.oB !== undefined ? t - G.oB : 0;
        const A = AMAX * Math.max(1, ex) * ola, hW = (u, v) => A * 0.67 * (0.55 + G.onda(u, v, t));
        const c = X.tmp;
        // ---- A: el aire que circula. Bajo y frío sobre el agua → sube la pared y se calienta → vuelve por arriba, tenue
        const PP = PKa.position.array, PC = PKa.aC.array, PA = PKa.aA.array, PS = PKa.aS.array;
        const zTop = CC.RIM * ex + 230 * Math.max(1, ex * 0.8);
        const lazo = (s, th, r0, out) => {
          let rho, z, k = 0, al = 1;                   // k: 0 frío → 1 cálido; al: lo tenue del retorno
          if (s < 0.42) { const x = s / 0.42; rho = 0.1 + (r0 - 0.03 - 0.1) * x; z = zWd + ZA; }
          else if (s < 0.58) { const x = (s - 0.42) / 0.16; rho = r0 - 0.03 + (1.02 - r0 + 0.03) * x; const u = CC.RU * rho * Math.cos(th), v = CC.RV * rho * Math.sin(th); z = Math.max(zWd, st.T(u, v)) + ZA; k = liso(0, 1, x); }
          else if (s < 0.68) { const x = (s - 0.58) / 0.1; rho = 1.02 + 0.03 * x; const zr = Math.max(zWd, st.T(CC.RU * 1.02 * Math.cos(th), CC.RV * 1.02 * Math.sin(th))) + ZA; z = zr + (zTop - zr) * liso(0, 1, x); k = 1; }
          else if (s < 0.92) { const x = (s - 0.68) / 0.24; rho = 1.05 + (0.14 - 1.05) * x; z = zTop; k = 1 - 0.6 * x; al = 0.5; }
          else { const x = (s - 0.92) / 0.08; rho = 0.14 - 0.04 * x; z = zTop + (zWd + ZA - zTop) * liso(0, 1, x); k = 0.4 * (1 - x); al = 0.5 + 0.5 * x; }
          out[0] = rho; out[1] = z; out[2] = k; out[3] = al; return out;
        };
        const q4 = [0, 0, 0, 0], kA = cal * (1 - 0.75 * sop);
        G.A.forEach((p, i) => {
          const r0 = G.rw(p.th), s = (((p.s0 + cA * vel / T_LAZO) % 1) + 1) % 1;
          for (let k = 0; k <= NTA; k++) {
            const j = i * (1 + NTA) + k, sk = ((s - k * 0.012 * (atr > 0.01 ? 1 : 0)) % 1 + 1) % 1;
            lazo(sk, p.th, r0, q4);
            const bob = 4 * Math.sin(t * 0.9 + p.b);
            PP.set(G.P(q4[0], p.th, q4[1] + p.dz + bob), j * 3);
            c.copy(X.cFrio).lerp(X.cTibio, liso(0, 0.6, q4[2])).lerp(X.cCal, liso(0.5, 1, q4[2]));
            PC[j * 3] = c.r; PC[j * 3 + 1] = c.g; PC[j * 3 + 2] = c.b;
            const ak = kA * q4[3] * (k === 0 ? 1 : atr * 0.42 * (1 - k / (NTA + 1)));
            PA[j] = ak; PS[j] = 2 * RA * M * p.s * (k === 0 ? 1 : 0.66 - 0.08 * k);
          }
        });
        // ---- B: el aire que roza el agua, rápido, con estela larga
        const o = G.n * (1 + NTA);
        G.B.forEach((p, i) => {
          const r0 = G.rw(p.th) * 0.97, q = (((p.q0 + cB * vel / T_CRUCE) % 1) + 1) % 1, rh = 0.06 + (r0 - 0.06) * q;
          const ab = sop * liso(0, 0.08, q) * (1 - liso(0.86, 1, q));
          for (let k = 0; k <= NTB; k++) {
            const j = o + i * (1 + NTB) + k, rk = rh - k * 26 / CC.RU, u = CC.RU * rk * Math.cos(p.th), v = CC.RV * rk * Math.sin(p.th);
            PP.set(G.P(rk, p.th, zWd + (A > 0.2 ? hW(u, v) : 0) + 15 + p.dz), j * 3);
            c.copy(X.cFrio).lerp(X.cEspuma, 0.1 + 0.04 * k);
            PC[j * 3] = c.r; PC[j * 3 + 1] = c.g; PC[j * 3 + 2] = c.b;
            PA[j] = rk > 0.04 ? ab * (k === 0 ? 1 : 0.6 * (1 - k / (NTB + 1))) : 0; PS[j] = 2 * RB * M * p.s * (k === 0 ? 1 : 0.8 - 0.07 * k);
          }
        });
        PKa.position.needsUpdate = true; PKa.aC.needsUpdate = true; PKa.aA.needsUpdate = true; PKa.aS.needsUpdate = true;
        // ---- la capa de aire frío sobre el lago: quieta al calentar, sale hacia las orillas al atraer, se adelgaza al soplar
        { const LP = LEa.position.array, LA = LEa.aA.array, LS = LEa.aS.array, kl = cal * (1 - 0.55 * sop);
          G.LV.forEach((b, i) => {
            const r0 = G.rw(b.th) * 0.92, q = (((b.q0 + cA * vel * 0.85 / T_LAZO) % 1) + 1) % 1, rho = 0.08 + (r0 - 0.08) * q;
            LP.set(G.P(rho, b.th + 0.02 * Math.sin(t * 0.3 + b.f), zWd + b.z + 3 * Math.sin(t * 0.7 + b.f)), i * 3);
            LA[i] = kl * 0.4 * liso(0, 0.12, q) * (1 - liso(0.82, 1, q)); LS[i] = b.s * M;
          });
          LEa.position.needsUpdate = true; LEa.aA.needsUpdate = true; LEa.aS.needsUpdate = true; }
        // ---- el aire tibio que sube de la pared y las lomas
        { const TP = TEa.position.array, TA = TEa.aA.array, TS = TEa.aS.array;
          G.TV.forEach((b, i) => {
            const f = ((b.f0 + t / b.per) % 1 + 1) % 1;
            TP.set(G.P(b.rho + b.dr * f, b.th, b.z0 + 210 * Math.max(1, ex * 0.8) * f), i * 3);
            TA[i] = cal * 0.5 * liso(0, 0.15, f) * (1 - f); TS[i] = b.s * (1 + 0.8 * f) * M;
          });
          TEa.position.needsUpdate = true; TEa.aA.needsUpdate = true; TEa.aS.needsUpdate = true; }
        // ---- el agua picada (sombreada con la luz del estilo; crestas claras)
        G.mW.visible = A > 0.05; G.mF.visible = A > 0.3;
        if (G.mW.visible) {
          G.matW.uniforms.uAlfa.value = 0.97 * liso(0, 0.1, ola);
          const WP = G.gW.attributes.position.array, WC = G.gW.attributes.color.array, BW = G.baseW;
          const kE = liso(0.25, 0.8, ola);
          for (let ia = 0; ia <= G.NTW; ia++) { const th = Math.PI * ia / G.NTW, r0 = G.rw(th) * 0.995, cs = Math.cos(th), sn = Math.sin(th);
            for (let k = 0; k <= G.NRW; k++) {
              const f = k / G.NRW, u = CC.RU * r0 * f * cs, v = CC.RV * r0 * f * sn, fr = liso(0, 0.08, 1 - f);
              const w = G.onda(u, v, t), h = A * 0.67 * (0.55 + w) * fr;
              const hu = A * 0.67 * (0.55 + G.onda(u + 3, v, t)) * fr, hv = A * 0.67 * (0.55 + G.onda(u, v + 3, t)) * fr;
              const j = ia * (G.NRW + 1) + k;
              WP.set(st.E(u, v, zWd + 0.8 + h), j * 3);
              const n0 = st.wd(-(hu - h) / 3, -(hv - h) / 3, 1), nl = Math.hypot(n0[0], n0[1], n0[2]) || 1, l = sombra(n0[0] / nl, n0[1] / nl, n0[2] / nl);
              const sp = kE * liso(0.5, 0.9, w) * fr;
              WC[j * 3] = BW[j * 3] * l + (X.cEspuma.r - BW[j * 3] * l) * sp; WC[j * 3 + 1] = BW[j * 3 + 1] * l + (X.cEspuma.g - BW[j * 3 + 1] * l) * sp;
              WC[j * 3 + 2] = BW[j * 3 + 2] * l + (X.cEspuma.b - BW[j * 3 + 2] * l) * sp;
            } }
          G.gW.attributes.position.needsUpdate = true; G.gW.attributes.color.needsUpdate = true;
        }
        if (G.mF.visible) {
          G.matF.uniforms.uAlfa.value = 0.97 * liso(0, 0.1, ola);
          const FP = G.gF.attributes.position.array;
          for (let j = 0; j < G.NCF; j++) { const u = G.uL + (G.uR - G.uL) * j / (G.NCF - 1), fr = liso(0, 22, Math.min(u - G.uL, G.uR - u));
            FP.set(st.E(u, -1.7, zWd - 2.5), (j * 2) * 3); FP.set(st.E(u, -1.7, zWd + 0.8 + hW(u, 0) * fr), (j * 2 + 1) * 3); }
          G.gF.attributes.position.needsUpdate = true;
        }
        // ---- las rayas sobre el agua: corren del centro a la orilla (soplar), sobre las olas
        G.mS.visible = sop > 0.01;
        if (G.mS.visible) {
          const SP = G.gS.attributes.position.array, SA = G.gS.attributes.aA.array;
          G.SV.forEach((r, i) => {
            const r0 = G.rw(r.th) * 0.96, q = (((r.q0 + cB * vel / (T_CRUCE * 1.25 * r.p)) % 1) + 1) % 1, rh = 0.05 + (r0 - 0.05) * q;
            const dx = CC.RU * Math.cos(r.th), dy = CC.RV * Math.sin(r.th), dl = Math.hypot(dx, dy), px = -dy / dl * r.w, py = dx / dl * r.w;
            const ab = sop * liso(0, 0.1, q) * (1 - liso(0.85, 1, q));
            for (let j = 0; j <= NSEG; j++) {
              const rk = Math.max(0.02, rh - (r.L / dl) * j / NSEG), u = dx * rk, v = dy * rk, z = zWd + 1.6 + (A > 0.2 ? hW(u, v) : 0);
              const w = 1 - 0.5 * j / NSEG, q2 = (i * (NSEG + 1) + j) * 2;
              SP.set(st.E(u + px * w, v + py * w, z), q2 * 3); SP.set(st.E(u - px * w, v - py * w, z), (q2 + 1) * 3);
              const al = ab * (1 - j / NSEG) * (rh - (r.L / dl) * j / NSEG > 0.02 ? 1 : 0);
              SA[q2] = al; SA[q2 + 1] = al;
            }
          });
          G.gS.attributes.position.needsUpdate = true; G.gS.attributes.aA.needsUpdate = true;
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
