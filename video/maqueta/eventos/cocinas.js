// Evento «cocinas» (ficha: cocinas.json; reglas: scripts/maqueta_tipos/cocinas.py): con qué cocina cada casa de un pueblo
// de 100 hogares, visto desde fuera. Las casas de un GRUPO (un tono o un barrio del reparto; cocinas.py ya dejó en
// `e.casas` dónde está cada una en `t`) llevan una señal genérica que entra cuando la voz las nombra y se queda:
//  - humo: una columna suave de bocanadas gris claro que nace en la cumbrera, sube, se abre y se deja llevar por un viento
//    leve; tenue, sin llamas ni cantidad. De noche, además, un resplandor cálido de fogón que titila en las ventanas.
//  - cilindro: un cilindro de gas propano genérico de 25 libras (pie, cuerpo con su costura, hombro, válvula y el aro de
//    agarre), junto a la casa, sin marca ni color propio; brota con un rebote corto, sin humo.
//  - nada: ninguna señal (electricidad); solo aviva el pueblo mientras dura.
// Cada casa entra en su turno, de oeste a este (como `gente`). Se apaga con el primer `gente` que mueve esas casas
// (`e.hasta`). Seek puro: cada bocanada nace en uT − fase·periodo y solo se ve si nació entre la entrada de su casa y
// la salida (la columna crece desde el techo y, al apagarse, la última se va); el cilindro es función de t.
//
// m455: DÓNDE está cada casa ya no viene copiado de Python: la pieza pueblo publica su estado
// (MAQ.PUEBLO.piezas[id].estado(t) → [{x, y, tono, k, barrio, reparto}], la cuenta con que se dibuja) y aquí se lee en
// cada cuadro con los `e.indices` de las casas del grupo. La señal va SOBRE la casa aunque se mueva: el cilindro y el
// fogón van con ella; cada bocanada de humo nace donde estaba su casa en ESE momento (uT − fase·periodo) y ahí sube:
// una casa que se muda deja su humo atrás, como el humo. Con `e.seguir` ({clase, valor, reparto}) la señal no se apaga
// cuando las casas se mueven: en cada momento la lleva la casa que ES del grupo (su tono o su barrio de entonces).
// Sin MAQ.PUEBLO o sin `indices` (una maqueta resuelta antes), la señal queda quieta en `e.casas`, como antes.
(function (MAQ) {
  const SRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
  const NB = 12;                 // bocanadas por casa
  const TURNOS = 0.45;           // fracción de la duración en que entran las casas (la primera en 0, la última en 0.45)
  const UP = 6.5;                // el periodo de una bocanada (s): lo que tarda en subir y deshacerse
  const DT = 0.1;                // cada cuánto se muestrea el estado del pueblo para saber dónde nació una bocanada (s)

  // el cilindro de 25 lb, en METROS (Ø 0.31 m, 0.62 m con el aro), torneado: [r, h] de abajo arriba
  const PERFIL = [[0, 0.0], [0.122, 0.0], [0.128, 0.006], [0.128, 0.045], [0.140, 0.052], [0.152, 0.066], [0.155, 0.085],
    [0.155, 0.295], [0.158, 0.300], [0.158, 0.310], [0.155, 0.315], [0.155, 0.43], [0.150, 0.465], [0.135, 0.50],
    [0.110, 0.528], [0.075, 0.548], [0.040, 0.558], [0.0, 0.560]];

  MAQ.EVENTOS.cocinas = {
    orden: 44,
    armar(ctx, lista) {
      const { THREE, malla, tonos, sombra, ES, scene, lin, COL } = ctx;
      const noche = !!ES.noche, M = ctx.metros(1);
      const cHumo = lin(COL.costa).lerp(tonos.linea, 0.42), cLuz = lin(COL.luces);
      const cMetal = tonos.linea.clone().lerp(lin(COL.costa), 0.38), cOscuro = cMetal.clone().multiplyScalar(0.62), cPie = cMetal.clone().multiplyScalar(0.5);
      const uT = { value: 0 }, uPx = { value: 1 };

      // ---- la geometría del cilindro (una, compartida): torneado con la luz horneada por vértice
      const SEG = 24, TAU = 2 * Math.PI;
      const torno = (acc, perfil, col, tam, y0 = 0) => {
        for (let i = 0; i < perfil.length - 1; i++) {
          const [r0, h0] = perfil[i], [r1, h1] = perfil[i + 1], dr = r1 - r0, dh = h1 - h0, L = Math.hypot(dr, dh) || 1;
          const nr = dh / L, nh = -dr / L;
          for (let s = 0; s < SEG; s++) {
            const a0 = TAU * s / SEG, a1 = TAU * (s + 1) / SEG, q = acc.pos.length / 3;
            for (const [r, h, a] of [[r0, h0, a0], [r1, h1, a0], [r1, h1, a1], [r0, h0, a1]]) {
              const c = Math.cos(a), sn = Math.sin(a), k = sombra(c * nr, nh, sn * nr);
              acc.pos.push(r * c * tam * M, (y0 + h * tam) * M, r * sn * tam * M); acc.col.push(col.r * k, col.g * k, col.b * k);
            }
            acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
        }
      };
      const geoCilindro = (tam) => {
        const acc = malla.nueva();
        torno(acc, PERFIL.slice(0, 4), cPie, tam);                                // el pie (aro de apoyo)
        torno(acc, PERFIL.slice(3), cMetal, tam);                                 // cuerpo, costura y hombro
        torno(acc, [[0.0, 0.556], [0.026, 0.556], [0.026, 0.60], [0.034, 0.605], [0.034, 0.618], [0.0, 0.62]], cOscuro, tam);   // la válvula
        torno(acc, [[0.105, 0.535], [0.118, 0.545], [0.118, 0.655], [0.110, 0.662]], cMetal.clone().multiplyScalar(0.85), tam); // el aro de agarre
        return malla.geometria(acc);
      };
      // la sombra de contacto: un disco oscuro bajo el cilindro
      const geoSombra = (tam) => {
        const acc = malla.nueva(), c = tonos.suelo.clone().multiplyScalar(0.35), R = 0.26 * tam * M, q0 = 0;
        acc.pos.push(0, 0.01 * M, 0); acc.col.push(c.r, c.g, c.b);
        for (let s = 0; s <= SEG; s++) { const a = TAU * s / SEG; acc.pos.push(R * Math.cos(a), 0.01 * M, R * Math.sin(a)); acc.col.push(c.r, c.g, c.b); }
        for (let s = 1; s <= SEG; s++) acc.idx.push(q0, s, s + 1);
        return malla.geometria(acc);
      };
      const matCil = malla.material({}), matSom = malla.material({ alfa: 0.45, desfase: 2 });
      // m456: el mismo cilindro como PARTES de objeto (metros; la luz la pone el shader de la flota), para colgarlo de su
      // casa con flota.adjunto (MAQ.PUEBLO.piezas[id].adjunto): va con la casa y lleva la sombra de contacto del núcleo
      const PARTES = {};
      const partesCilindro = (tam) => PARTES[tam] || (PARTES[tam] = [[PERFIL.slice(0, 4), cPie], [PERFIL.slice(3), cMetal],
        [[[0.0, 0.556], [0.026, 0.556], [0.026, 0.60], [0.034, 0.605], [0.034, 0.618], [0.0, 0.62]], cOscuro],
        // el aro de agarre, con su cara de adentro (el material de la flota es de una cara)
        [[[0.105, 0.535], [0.118, 0.545], [0.118, 0.655], [0.110, 0.662], [0.102, 0.655], [0.102, 0.548]], cMetal.clone().multiplyScalar(0.85)]]
        .map(([pf, color]) => ({ geo: new THREE.LatheGeometry(pf.map(([r, h]) => new THREE.Vector2(r * tam, h * tam)), SEG), color })));

      // ---- los puntos blandos (humo, fogón): un ShaderMaterial con uT (seek puro)
      const puntos = (n, llenar, vs, fs, uni, orden, aditivo) => {
        const g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), aD = new Float32Array(n * 4), aV = new Float32Array(n).fill(1);
        for (let i = 0; i < n; i++) llenar(i, pos, aD);
        g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aD", new THREE.BufferAttribute(aD, 4));
        g.setAttribute("aV", new THREE.BufferAttribute(aV, 1));       // m455: 1 = su casa es del grupo (0: esta bocanada no se ve)
        const mat = new THREE.ShaderMaterial({ uniforms: { uT, uPx, ...uni }, transparent: true, depthWrite: false, vertexShader: vs, fragmentShader: fs,
          blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending });
        const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); return m;
      };
      // el humo: aD = (fase, azar, segundo de entrada de su casa, j/NB); la salida y la fuerza por uniforme
      const VS_HUMO = "uniform float uT, uPx, uM, uP, uAlto, uSal, uDens; uniform vec2 uV; attribute vec4 aD; attribute float aV; varying float vA; void main(){" +
        " float a = fract(uT / uP + aD.x); float te = uT - a * uP; float vis = step(aD.z, te) * step(te, uSal) * step(aD.w, uDens) * step(0.5, aV);" +
        " vec3 p = position; float sw = sin(6.2831 * (aD.y + a * 0.7)) * 0.9;" +
        " p.y += a * uAlto * uM; p.x += (uV.x * a * a * 7.0 + sw * a) * uM; p.z += (uV.y * a * a * 7.0 + (aD.y - 0.5) * a * 2.4) * uM;" +
        " vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;" +
        " gl_PointSize = vis > 0.0 ? clamp((2.4 + 4.6 * a) * (0.85 + 0.3 * aD.y) * uM * uPx / max(1e-3, -mv.z), 1.5, 120.0) : 0.0;" +
        " vA = vis * pow(1.0 - a, 1.3) * smoothstep(0.0, 0.08, a); }";
      const FS_HUMO = SRGB + "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;" +
        " float a = uK * vA * exp(-r * r * 2.3); if (a < 0.004) discard; gl_FragColor = vec4(srgb(cA), a); }";
      // el fogón de noche: un punto cálido que titila en cada ventana de la casa (aD = (azar, entrada, —, —))
      const VS_FOGON = "uniform float uT, uPx, uM, uSal; attribute vec4 aD; attribute float aV; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
        " float on = smoothstep(aD.y, aD.y + 0.6, uT) * (1.0 - smoothstep(uSal, uSal + 0.5, uT)) * step(0.5, aV);" +
        " float fl = 0.72 + 0.16 * sin(uT * 7.3 + aD.x * 31.0) + 0.12 * sin(uT * 12.9 + aD.x * 17.0);" +
        " gl_PointSize = on > 0.0 ? clamp(2.6 * uM * uPx / max(1e-3, -mv.z), 2.0, 26.0) : 0.0; vA = on * fl; }";
      const FS_FOGON = SRGB + "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;" +
        " float a = 0.55 * vA * (exp(-r * r * 4.0) + 0.6 * exp(-r * r * 30.0)); gl_FragColor = vec4(srgb(cA) * a, a); }";

      // m455: el estado del pueblo, muestreado cada DT (memoria de una función pura de t: no acumula nada entre cuadros)
      const muestras = {};
      const muestreo = (id, PB) => muestras[id] || (muestras[id] = (() => { const m = new Map();
        return (q) => { let v = m.get(q); if (!v) { v = PB.estado(q * DT); m.set(q, v); } return v; }; })());
      const S = lista.map((e, ne) => {
        const n0 = (e.casas || []).length, I = e.intensidad == null ? 0.7 : e.intensidad;
        const entra0 = (j) => e.t + (n0 > 1 ? TURNOS * e.dur * j / (n0 - 1) : 0);
        const sal = e.hasta == null ? 1e9 : e.hasta;
        // qué casas del pueblo llevan la señal: las de `indices` (en su orden, de oeste a este); con `seguir`, además, todas
        // las demás (la gana la que entre al grupo). Sin el estado publicado: quietas en `casas`.
        const PB = MAQ.PUEBLO && MAQ.PUEBLO.piezas ? MAQ.PUEBLO.piezas[e.pieza] : null;
        const idx = PB && Array.isArray(e.indices) && e.indices.length === n0 ? e.indices.slice() : null;
        const seg = idx && e.seguir && typeof e.seguir === "object" ? e.seguir : null;
        let casas = (e.casas || []).slice();
        if (seg) { const ya = new Set(idx), P0 = PB.estado(e.t);
          for (let i = 0; i < PB.capacidad; i++) if (!ya.has(i)) { idx.push(i); casas.push([P0[i].x, P0[i].y]); } }
        const n = casas.length, entra = (j) => (j < n0 ? entra0(j) : e.t);
        const es = !seg ? null : seg.clase === "tono" ? (q) => q.k > 0.5 && q.tono === seg.valor : (q) => q.k > 0.5 && q.barrio === seg.valor && q.reparto === seg.reparto;
        const st = { e, n, entra, sal, salida: e.salida || 0.6, cil: [], humo: null, fogon: null, off: [],
          sigue: idx ? { PB, idx, es, M: muestreo(e.pieza, PB) } : null };
        if (e.senal === "humo" && n) {
          // nace en la cumbrera, un poco detrás de su mitad (la casa da la cara al sur; su techo llega a 5.4 m)
          const r = (j, k) => ctx.hash(j + 977 * ne, k);
          st.humo = puntos(n * NB, (i, pos, aD) => {
            const j = Math.floor(i / NB), b = i % NB, [x, y] = casas[j], ox = (r(j, 11) - 0.5) * 2.2 * M, oy = (0.6 + 1.2 * r(j, 12)) * M;
            if (b === 0) st.off[j] = [ox, oy];
            pos.set([x + ox, ctx.suelo(x, y) + 5.2 * M, -(y + oy)], i * 3);
            aD.set([(b + 0.35 * r(j, 13 + b)) / NB, r(j, 40 + b), entra(j), (b + 0.5) / NB], i * 4);
          }, VS_HUMO, FS_HUMO, { uM: { value: M }, uP: { value: UP }, uAlto: { value: 7 + 9 * I }, uSal: { value: sal }, uDens: { value: 0.45 + 0.55 * I },
            uV: { value: new THREE.Vector2(0.85, 0.35) }, cA: { value: cHumo.clone() }, uK: { value: (noche ? 0.24 : 0.40) + (noche ? 0.14 : 0.26) * I } }, 8, false);
          if (noche) st.fogon = puntos(n * 2, (i, pos, aD) => {
            const j = i >> 1, [x, y] = casas[j], z = i % 2 ? 1.8 : -1.8;
            pos.set([x + z * M, ctx.suelo(x, y) + 1.7 * M, -(y - 4.08 * M)], i * 3);
            aD.set([r(j, 70 + (i % 2)), entra(j), 0, 0], i * 4);
          }, VS_FOGON, FS_FOGON, { uM: { value: M }, uSal: { value: sal }, cA: { value: cLuz.clone() } }, 9, true);
        }
        const PBA = st.sigue && st.sigue.PB && typeof st.sigue.PB.adjunto === "function" ? st.sigue.PB : null;
        if (e.senal === "cilindro" && n && PBA) {
          // m456: colgado de su casa (la instancia `idx[j]` del pueblo): mismo sitio de antes, junto al costado este
          const tam = e.tamano || 2.2, partes = partesCilindro(tam);
          casas.forEach((_, j) => {
            const al_este = 3.85 + 0.3 * tam, al_sur = 1.2 + 0.8 * ctx.hash(j + 31 * ne, 5);
            const h = PBA.adjunto(st.sigue.idx[j], partes, { radio_m: 0.19 * tam });
            st.cil.push({ h, t0: entra(j), d: [al_sur, 0, -al_este], giro: ctx.hash(j, 6) * TAU });
          });
        } else if (e.senal === "cilindro" && n) {
          const tam = e.tamano || 2.2, gC = geoCilindro(tam), gS = geoSombra(tam);
          casas.forEach(([x, y], j) => {
            // junto al costado este de la casa (el muro a 3.5 m del eje, el alero a 3.8), en el pasillo entre columnas: la
            // cámara del sur lo ve por el pasillo; delante del frente lo taparía la casa de la fila de adelante
            const cx = x + (3.85 + 0.3 * tam) * M, cy = y - (1.2 + 0.8 * ctx.hash(j + 31 * ne, 5)) * M, h = ctx.suelo(cx, cy);
            const m = new THREE.Mesh(gC, matCil); m.position.set(cx, h, -cy); m.rotation.y = ctx.hash(j, 6) * TAU; m.frustumCulled = false; m.renderOrder = 5; m.visible = false; scene.add(m);
            const s = new THREE.Mesh(gS, matSom); s.position.set(cx + 0.05 * tam * M, h, -cy - 0.05 * tam * M); s.frustumCulled = false; s.renderOrder = 4; s.visible = false; scene.add(s);
            st.cil.push({ m, s, t0: entra(j), dx: cx - x, dy: cy - y, sx: 0.05 * tam * M });
          });
        }
        return st;
      });
      return { S, uT, uPx, M };
    },

    aplicar(t, e, ctx) {
      if (t < e.t || t > e.t + e.dur) return;
      const B = ctx.cuadro.brillo; B[e.pieza] = Math.max(B[e.pieza] || 1, 1);
    },

    en(t, est, ctx) {
      if (!est) return;
      est.uT.value = t;
      est.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
      const rebote = (x) => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
      const M = est.M, ahora = {};
      for (const st of est.S) {
        const sg = st.sigue, e = st.e;
        // m455: el estado del pueblo en este cuadro (una vez por pueblo) para lo que va pegado a la casa (cilindro, fogón)
        const P = sg ? (ahora[e.pieza] || (ahora[e.pieza] = sg.PB.estado(t))) : null;
        if (sg && st.humo && t >= e.t - 0.05 && t <= st.sal + UP + 0.5) {
          // cada bocanada, donde estaba su casa cuando nació (te = t − a·periodo), entre dos muestras del estado
          const g = st.humo.geometry, pos = g.attributes.position.array, aD = g.attributes.aD.array, aV = g.attributes.aV.array;
          for (let i = 0; i < st.n * NB; i++) {
            const j = Math.floor(i / NB), ih = sg.idx[j], x1 = t / UP + aD[i * 4], a = x1 - Math.floor(x1), te = t - a * UP;
            const q0 = Math.floor(te / DT), f = te / DT - q0, A = sg.M(q0)[ih], B = sg.M(q0 + 1)[ih];
            const x = A.x + (B.x - A.x) * f, y = A.y + (B.y - A.y) * f, o = st.off[j];
            pos[i * 3] = x + o[0]; pos[i * 3 + 1] = ctx.suelo(x, y) + 5.2 * M; pos[i * 3 + 2] = -(y + o[1]);
            aV[i] = sg.es ? (sg.es(f < 0.5 ? A : B) ? 1 : 0) : 1;
          }
          g.attributes.position.needsUpdate = true; g.attributes.aV.needsUpdate = true;
        }
        if (sg && st.fogon) {
          const g = st.fogon.geometry, pos = g.attributes.position.array, aV = g.attributes.aV.array;
          for (let i = 0; i < st.n * 2; i++) {
            const q = P[sg.idx[i >> 1]], z = i % 2 ? 1.8 : -1.8;
            pos[i * 3] = q.x + z * M; pos[i * 3 + 1] = ctx.suelo(q.x, q.y) + 1.7 * M; pos[i * 3 + 2] = -(q.y - 4.08 * M);
            aV[i] = sg.es ? (sg.es(q) ? 1 : 0) : 1;
          }
          g.attributes.position.needsUpdate = true; g.attributes.aV.needsUpdate = true;
        }
        st.cil.forEach((c, j) => {
          const u = ctx.clamp((t - c.t0) / 0.5), fuera = ctx.clamp((t - st.sal) / st.salida);
          let k = u <= 0 ? 0 : rebote(u) * (1 - ctx.suave(0, 1, fuera));
          if (c.h) { const q = P[sg.idx[j]]; if (sg.es ? !sg.es(q) : q.k < 0.5) k = 0; c.h.poner(k, c.d, c.giro); return; }   // m456: va colgado de su casa
          if (sg) {
            const q = P[sg.idx[j]], cx = q.x + c.dx, cy = q.y + c.dy, h = ctx.suelo(cx, cy);
            if (sg.es ? !sg.es(q) : q.k < 0.5) k = 0;
            c.m.position.set(cx, h, -cy); c.s.position.set(cx + c.sx, h, -cy - c.sx);
          }
          c.m.visible = c.s.visible = k > 0.01;
          c.m.scale.set(k, k, k); c.s.scale.set(Math.min(1, k), 1, Math.min(1, k));
        });
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
