// Evento «cicloaire» (ficha: cicloaire.json; reglas: scripts/maqueta_tipos/cicloaire.py): sobre una pieza `cortesombra`,
// PAQUETES de aire (esferas translúcidas con su estela) recorren el bloque por fases, siempre del mar al valle:
// - SUBIR: salen del mar y trepan la ladera húmeda; de un azul claro a uno más hondo (se enfrían) y se hinchan apenas.
// - LLOVER: en lo alto de la ladera húmeda cada paquete se envuelve en NUBE y suelta LLUVIA debajo, solo de ese lado.
// - BAJAR: cruzan la cumbre ya SIN nube, bajan por sotavento y viran de azul a naranja (se calientan).
// - SECAR: siguen bajos y naranjas sobre el valle, sin nube ni lluvia, y se desvanecen; el valle se tiñe de pardo seco.
// `fase: "todo"` hace el ciclo entero, con los paquetes repartidos a lo largo del bloque. El color es convención de dibujo
// (azul = aire que se enfría, naranja = aire que se calienta), no una temperatura medida; sin texto ni números.
// La geometría es la de la pieza (MAQ.CORTESOMBRA.alto; la fase del relieve es la de cortesombra.js: si allá cambia,
// cambia aquí). Seek puro: todo sale de t − e.t (ningún estado entre cuadros); el azar fijo es ctx.hash. Sin colores
// escritos: ctx.tonos y ctx.COL.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const SRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const faseRel = (s) => ((s * 0.6180339887) % 1) * TAU;     // la misma de cortesombra.js
  const NTR = 4;          // estela: puntos detrás de cada paquete
  const NCL = 9;          // bocanadas de nube por paquete
  const NRA = 34;         // gotas (rayas) por paquete
  const R = 44;           // radio del paquete (m de maqueta)
  const VEL = 70;         // m de maqueta por segundo con vel = 1
  const clave = (e) => e.pieza + "|" + e.t + "|" + e.dur + "|" + e.fase;

  MAQ.EVENTOS.cicloaire = {
    orden: 47,
    armar(ctx, lista) {
      const { THREE, tonos, lin, COL, ES, hash, scene, metros } = ctx;
      const CS = MAQ.CORTESOMBRA;
      if (!CS) return null;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      // los tonos (del estilo): azul claro → azul hondo → naranja; la nube, la lluvia y el pardo seco
      const cCosta = C("costa", "secundario");
      const cPre = tonos.agua.clone().lerp(cCosta, 0.3).multiplyScalar(oscuro ? 1.35 : 1.15);
      const cFrio = tonos.agua.clone().multiplyScalar(oscuro ? 1.2 : 0.8);
      const cCal = tonos.medio.clone().lerp(tonos.mal, 0.35).multiplyScalar(oscuro ? 1.1 : 1.0);
      const cBorde = tonos.linea ? tonos.linea.clone() : C("linea", "texto");
      const cNube = tonos.muro.clone().lerp(cCosta, 0.5).lerp(C("luz", "costa"), 0.5);
      const cLluvia = cCosta.clone().lerp(tonos.agua, 0.3);
      const cSeco = C("tierra_alta", "secundario").lerp(C("tierra_media", "secundario"), 0.3).lerp(tonos.arena, 0.25);
      const items = {};
      lista.forEach((e, ie) => {
        const K = e.tamano, M = metros(1) * K, HC = 520 * e.alto_cumbre, ph = faseRel(e.semilla), RIO = !!e.rio;
        const r = e.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const y0 = ctx.suelo(e.fx, e.fy) - 0.8 * M;
        const E = (u, v, z) => { const x = e.fx + (u * ux - v * uy) * M, y = e.fy + (u * uy + v * ux) * M; return [x, y0 + (CS.D + z) * M, -y]; };
        const h = (u, v) => CS.alto(u, v, HC, ph, RIO);
        const hz = (i, k) => hash(i + 7919 * (ie + 1) + e.semilla * 31, k);
        const n = Math.max(3, Math.min(30, Math.round(e.paquetes || 12)));
        // cada paquete: su carril a lo largo de la sierra (v), su desfase y su ritmo de lluvia
        const P = [];
        for (let i = 0; i < n; i++) {
          P.push({ f0: (i + 0.6 * hz(i, 1)) / n, v: (-0.78 + 1.56 * hz(i, 2)) * CS.WV, dz: (hz(i, 3) - 0.5) * 24, s: 0.85 + 0.3 * hz(i, 4),
            cl: Array.from({ length: NCL }, (_, b) => ({ du: (hz(i * 17 + b, 5) - 0.5) * 2.6 * R, dv: (hz(i * 17 + b, 6) - 0.5) * 2.6 * R,
              dz: (hz(i * 17 + b, 7) - 0.25) * 1.3 * R, s: 1.9 + 1.5 * hz(i * 17 + b, 8) })),
            ra: Array.from({ length: NRA }, (_, b) => ({ du: (hz(i * 29 + b, 9) - 0.5) * 2.4 * R, dv: (hz(i * 29 + b, 10) - 0.5) * 2.4 * R,
              q: hz(i * 29 + b, 11), p: 0.55 + 0.35 * hz(i * 29 + b, 12) })) });
        }
        const pts = (nn, attrs, vs, fs, orden, uni) => {
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(nn * 3), 3));
          for (const [nm, d] of attrs) g.setAttribute(nm, new THREE.BufferAttribute(new Float32Array(nn * d), d));
          const mat = new THREE.ShaderMaterial({ uniforms: uni, transparent: true, depthWrite: false, vertexShader: vs, fragmentShader: SRGB + fs });
          const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); return { g, mat };
        };
        const uPx = { value: 1 }, uNoche = { value: noche ? 1 : 0 };
        // ---- los paquetes y su estela: esferas sombreadas (la luz de arriba a la izquierda, un borde que se lee)
        const PK = pts(n * (1 + NTR), [["aC", 3], ["aA", 1], ["aS", 1]],
          "uniform float uPx; attribute vec3 aC; attribute float aA, aS; varying vec3 vC; varying float vA; void main(){ vC = aC; vA = aA; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.003 ? clamp(aS * uPx / max(1e-3, -mv.z), 2.0, 360.0) : 0.0; }",
          "uniform vec3 cB; uniform float uNoche; varying vec3 vC; varying float vA; void main(){ vec2 d = gl_PointCoord * 2.0 - 1.0; d.y = -d.y; float r2 = dot(d, d); if (r2 > 1.0) discard; float nz = sqrt(1.0 - r2); vec3 nn = vec3(d, nz); float l = 0.62 + 0.5 * max(0.0, dot(nn, normalize(vec3(-0.45, 0.6, 0.66)))); float rim = pow(1.0 - nz, 2.2); vec3 c = vC * l + vC * (0.35 + 0.45 * uNoche) * rim; float sp = pow(max(0.0, dot(nn, normalize(vec3(-0.35, 0.5, 0.8)))), 24.0); c += vec3(0.35) * sp * (1.0 - 0.5 * uNoche); c = mix(c, cB, 0.45 * smoothstep(0.86, 1.0, sqrt(r2)) * (1.0 - uNoche)); float a = vA * (0.72 + 0.25 * rim) * (1.0 - smoothstep(0.93, 1.0, sqrt(r2))); if (a < 0.01) discard; gl_FragColor = vec4(srgb(c), a); }",
          13, { uPx, uNoche, cB: { value: cBorde.clone() } });
        // ---- la nube que envuelve a cada paquete en lo alto de la ladera húmeda
        const CL = pts(n * NCL, [["aA", 1], ["aS", 1]],
          "uniform float uPx; attribute float aA, aS; varying float vA; void main(){ vA = aA; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.003 ? clamp(aS * uPx / max(1e-3, -mv.z), 2.0, 420.0) : 0.0; }",
          "uniform vec3 cA; uniform float uNoche; varying float vA; void main(){ vec2 d = gl_PointCoord * 2.0 - 1.0; float r = length(d); if (r > 1.0) discard; float a = vA * exp(-r * r * 2.2) * (0.86 - 0.3 * uNoche); if (a < 0.004) discard; float sh = 1.06 - 0.16 * smoothstep(-0.6, 0.8, d.y); gl_FragColor = vec4(srgb(cA * sh * (1.0 - 0.42 * uNoche)), a); }",
          14, { uPx, uNoche, cA: { value: cNube.clone() } });
        // ---- la lluvia: rayas que caen de la nube al suelo, solo en la ladera húmeda
        const gR = new THREE.BufferGeometry();
        gR.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * NRA * 2 * 3), 3));
        gR.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(n * NRA * 2), 1));
        const matR = new THREE.ShaderMaterial({ uniforms: { cA: { value: cLluvia.clone() }, uK: { value: noche ? 0.85 : 1.0 } }, transparent: true, depthWrite: false,
          vertexShader: "attribute float aA; varying float vA; void main(){ vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader: SRGB + "uniform vec3 cA; uniform float uK; varying float vA; void main(){ if (vA < 0.01) discard; gl_FragColor = vec4(srgb(cA), vA * uK); }" });
        const mR = new THREE.LineSegments(gR, matR); mR.frustumCulled = false; mR.renderOrder = 12; scene.add(mR);
        // ---- el valle seco: un velo pardo pegado a la ladera seca y al valle (sube en la fase secar)
        const NU = 44, NV = 18, u0s = CS.UCR + 40, u1s = CS.L - 8, pw = [], aw = [], iw = [];
        for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) {
          const u = u0s + (u1s - u0s) * i / NU, v = (-CS.WV + 3) + (2 * CS.WV - 6) * j / NV;
          pw.push(...E(u, v, Math.max(0, h(u, v)) + 2.2));
          aw.push(liso(u0s, CS.ULEE + 20, u) * (1 - liso(u1s - 30, u1s, u)) * (0.75 + 0.25 * hz(i * 97 + j, 13)));
        }
        for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j, b = a + 1, c = a + NV + 1, d = c + 1; iw.push(a, c, b, b, c, d); }
        const gS = new THREE.BufferGeometry();
        gS.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pw), 3));
        gS.setAttribute("aK", new THREE.BufferAttribute(new Float32Array(aw), 1));
        gS.setIndex(iw);
        const matS = new THREE.ShaderMaterial({ uniforms: { cA: { value: cSeco.clone() }, uOn: { value: 0 }, uK: { value: noche ? 0.3 : 0.42 } }, transparent: true, depthWrite: false,
          polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
          vertexShader: "attribute float aK; varying float vK; void main(){ vK = aK; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader: SRGB + "uniform vec3 cA; uniform float uOn, uK; varying float vK; void main(){ float a = uOn * uK * vK; if (a < 0.005) discard; gl_FragColor = vec4(srgb(cA), a); }" });
        const mS = new THREE.Mesh(gS, matS); mS.frustumCulled = false; mS.renderOrder = 8; scene.add(mS);
        items[clave(e)] = { E, h, P, n, PK, CL, gR, matS, uPx, tmp: cPre.clone(), cPre, cFrio, cCal };
      });
      return { items };
    },
    inicio(t, st) {
      if (!st) return;
      for (const k in st.items) {
        const it = st.items[k];
        it.PK.g.attributes.aA.array.fill(0); it.PK.g.attributes.aA.needsUpdate = true;
        it.CL.g.attributes.aA.array.fill(0); it.CL.g.attributes.aA.needsUpdate = true;
        it.gR.attributes.aA.array.fill(0); it.gR.attributes.aA.needsUpdate = true;
        it.matS.uniforms.uOn.value = 0;
      }
    },
    aplicar(t, e, ctx, st) {
      if (!st) return;
      const it = st.items[clave(e)];
      if (!it || t < e.t) return;
      const CS = MAQ.CORTESOMBRA, { suave } = ctx, Dd = Math.max(0.3, e.dur), tr = t - e.t, gancho = e.t <= 0.1;
      const env = (gancho ? 1 : suave(0, 0.5, tr)) * (e.queda === false ? 1 - suave(Dd, Dd + 0.8, tr) : 1);
      if (env <= 0) return;
      it.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
      const vel = e.vel || 1, [U0, U1] = e.tramo, SPAN = U1 - U0, todo = e.fase === "todo";
      const UCR = CS.UCR, ULEE = CS.ULEE, M = ctx.metros(1) * e.tamano;
      // lo que el aire es en cada u del bloque (igual en todas las fases: la fase solo elige el tramo)
      const nube = (u) => liso(-410, -300, u) * (1 - liso(UCR - 30, UCR + 45, u));
      const llueve = (u) => liso(-380, -290, u) * (1 - liso(UCR - 70, UCR - 10, u));
      const alto = (u) => 72 + 36 * Math.exp(-((u - UCR) / 160) * ((u - UCR) / 160)) - 22 * liso(ULEE - 60, ULEE + 120, u);
      const zc = (u, v) => Math.max(0, it.h(u, v)) + alto(u);
      const color = (u, out) => {
        out.copy(it.cPre).lerp(it.cFrio, liso(-720, UCR - 60, u));
        return out.lerp(it.cCal, liso(UCR + 10, ULEE + 40, u));
      };
      const tam = (u) => 1 + 0.16 * liso(-700, UCR, u) - 0.12 * liso(UCR, ULEE + 60, u);
      // al final del recorrido el paquete se desvanece: en el valle (secar, todo) despacio; en otra fase, en su borde
      const borde = (q, u) => liso(0, 0.07, q) * (1 - liso(0.9, 1, q)) * (U1 > CS.ULEE + 200 ? 1 - 0.55 * liso(CS.ULEE + 100, U1, u) : 1);
      const PP = it.PK.g.attributes.position.array, PC = it.PK.g.attributes.aC.array, PA = it.PK.g.attributes.aA.array, PS = it.PK.g.attributes.aS.array;
      const CP = it.CL.g.attributes.position.array, CA = it.CL.g.attributes.aA.array, CSz = it.CL.g.attributes.aS.array;
      const RP = it.gR.attributes.position.array, RA = it.gR.attributes.aA.array;
      const c = it.tmp, adel = gancho ? 0.37 : 0;
      it.P.forEach((p, i) => {
        const q = (((p.f0 + adel + tr * vel * VEL / SPAN) % 1) + 1) % 1, u = U0 + q * SPAN, v = p.v;
        const a = env * borde(q, u), z = zc(u, v) + p.dz;
        // el paquete y su estela (lo que ya recorrió: su color de antes)
        for (let k = 0; k <= NTR; k++) {
          const uk = u - k * 0.55 * R, j = i * (1 + NTR) + k;
          const ak = k === 0 ? a : a * 0.42 * (1 - k / (NTR + 1)) * liso(U0, U0 + 40, uk);
          PP.set(it.E(uk, v, zc(uk, v) + p.dz), j * 3);
          color(uk, c); PC[j * 3] = c.r; PC[j * 3 + 1] = c.g; PC[j * 3 + 2] = c.b;
          PA[j] = ak; PS[j] = 2 * R * M * p.s * tam(uk) * (k === 0 ? 1 : 0.62 - 0.08 * k);
        }
        // la nube: crece al llegar a lo alto de la ladera húmeda y se deshace al cruzar la cumbre
        const fn = nube(u);
        p.cl.forEach((b, k) => {
          const j = i * NCL + k;
          CP.set(it.E(u + b.du, v + b.dv, z + b.dz * (0.5 + 0.5 * fn) + 6), j * 3);
          CA[j] = a * fn * 0.9; CSz[j] = b.s * R * M * (0.55 + 0.45 * fn);
        });
        // la lluvia: cae de la nube al suelo, solo mientras el paquete está en la ladera húmeda
        const fl = llueve(u) * fn;
        p.ra.forEach((g, k) => {
          const j = (i * NRA + k) * 2, ug = u + g.du, vg = v + g.dv, ztop = z - 0.4 * R, zg = Math.max(0, it.h(ug, vg));
          const f = ((g.q + tr * vel / g.p) % 1 + 1) % 1, za = ztop - f * (ztop - zg), zb = Math.max(zg, za - 34);
          RP.set(it.E(ug, vg, za), j * 3); RP.set(it.E(ug, vg, zb), j * 3 + 3);
          const al = a * fl * (0.25 + 0.75 * Math.sin(Math.PI * f));
          RA[j] = al; RA[j + 1] = al;
        });
      });
      it.PK.g.attributes.position.needsUpdate = true; it.PK.g.attributes.aC.needsUpdate = true;
      it.PK.g.attributes.aA.needsUpdate = true; it.PK.g.attributes.aS.needsUpdate = true;
      it.CL.g.attributes.position.needsUpdate = true; it.CL.g.attributes.aA.needsUpdate = true; it.CL.g.attributes.aS.needsUpdate = true;
      it.gR.attributes.position.needsUpdate = true; it.gR.attributes.aA.needsUpdate = true;
      // el valle seco: en «secar» desde el arranque; en «todo», cuando el primer aire cálido ya bajó
      const sec = e.fase === "secar" ? (gancho ? 1 : suave(0.2, 1.4, tr)) : todo ? (gancho ? 1 : suave(0.35 * Dd, 0.35 * Dd + 1.2, tr)) : 0;
      it.matS.uniforms.uOn.value = env * sec;
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
