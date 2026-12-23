// Evento «carrilreversible» (ficha: carrilreversible.json; reglas: scripts/maqueta_tipos/carrilreversible.py): el paso
// POR TURNOS al pie de una `laderaacceso`, un turno por llamada.
//   1. CIERRE: un agente de tránsito (policía genérico de la biblioteca) sale de la acera o del hombro y los conos se
//      corren, uno tras otro, a una línea que atraviesa los carriles del sentido que espera; ese sentido frena y su fila
//      se forma sola (el `frenar` que agrega el .py: flujo.py lo mete en cada trayectoria). Otro agente vigila el otro
//      extremo del tramo.
//   2. ACENTO (t + 1.4 + espera_s): con `sentido` «subida», las flechas pintadas del carril prestado (junto al muro) giran
//      al sentido que pasa, una tras otra en el sentido de la marcha, y toman el acento; los carros del carril vecino se
//      pasan a él en cuanto se cruzaron con el último carro del sentido detenido y vuelven a su carril antes de los conos.
//      Cada carro prestado va a la MITAD del hueco entre dos vehículos del flujo en el carril vecino (leídos de
//      ctx.moviles[flujo] en cada cuadro): nadie atraviesa a nadie, ni antes ni después de pasarse. Cuándo se pasa y
//      cuándo vuelve se decide una vez en armar, muestreando las trayectorias del flujo (puras de t).
//   3. CAMBIO DE TURNO (t + dur − 1.2): los conos se corren de vuelta a su fila en la acera, el agente regresa, las
//      flechas vuelven a su sentido y la fila detenida arranca (el `acelerar` del .py).
// Lee lo que publica la pieza (MAQ.LADERAACCESO.piezas[id]: D, W, E, lanes), nunca copia su cuenta. Genérico e
// ilustrativo: nada afirma cuántos carriles hay, cuál es el reversible, cuánto dura un turno ni cómo dan el paso los
// agentes (sin señas ni silbato: de pie, frente a la fila). Sin texto ni números en el 3D; sin colores escritos.
// De noche: las flechas encendidas (más vivas en el acento), las franjas reflejantes de los conos, los faros de los carros.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const LARGO = { carro: 4.5, camion: 8.5, bus: 11.5, moto: 2.2, volteo: 8.0, pipa: 9.0, furgon: 7.0 };
  const LC = 4.5;               // m: el carro que se pasa
  const T_LC = 1.5;             // s: lo que tarda en pasarse de carril
  const CONO = 1.5;             // m: la línea de conos, fuera del tramo (la misma del .py)

  MAQ.EVENTOS.carrilreversible = {
    orden: 47,
    armar(ctx, lista) {
      const { THREE, tonos, sombra, hash, ES, scene, lin, COL, clamp, GLSL_COMUN, uComun } = ctx;
      const AN = MAQ.ANIMAR, LA = MAQ.LADERAACCESO;
      if (!AN || !LA) return null;
      const noche = !!ES.noche, M = ctx.metros(1);
      // ---- caras con la luz horneada (metros locales: x adelante, y arriba, z a la derecha)
      const cara = (acc, P, col, ref, tinte) => {
        const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
        if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
        for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); acc.tin.push(tinte ? 1 : 0); }
        acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
      };
      const caja = (acc, x0, x1, y0, y1, z0, z1, col, tinte) => {
        const P = (x, y, z) => [x, y, z];
        cara(acc, [P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)], col, [0, 1, 0], tinte);
        cara(acc, [P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1)], col, [1, 0, 0], tinte);
        cara(acc, [P(x0, y0, z0), P(x0, y1, z0), P(x0, y1, z1), P(x0, y0, z1)], col, [-1, 0, 0], tinte);
        cara(acc, [P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)], col, [0, 0, 1], tinte);
        cara(acc, [P(x0, y0, z0), P(x1, y0, z0), P(x1, y1, z0), P(x0, y1, z0)], col, [0, 0, -1], tinte);
      };
      // un tronco de cono (banda) de y0 a y1, radios r0 → r1, con `seg` lados
      const banda = (acc, y0, y1, r0, r1, seg, col) => {
        const sl = (r0 - r1) / Math.max(1e-6, y1 - y0);
        for (let i = 0; i < seg; i++) {
          const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg, am = (a0 + a1) / 2;
          cara(acc, [[r0 * Math.cos(a0), y0, r0 * Math.sin(a0)], [r0 * Math.cos(a1), y0, r0 * Math.sin(a1)], [r1 * Math.cos(a1), y1, r1 * Math.sin(a1)], [r1 * Math.cos(a0), y1, r1 * Math.sin(a0)]],
            col, [Math.cos(am), sl, Math.sin(am)]);
        }
      };
      const nueva = () => ({ pos: [], col: [], idx: [], tin: [] });
      const geo = (acc) => {
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(acc.pos), 3));
        g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(acc.col), 3));
        g.setAttribute("aTinte", new THREE.BufferAttribute(new Float32Array(acc.tin), 1));
        g.setIndex(new THREE.BufferAttribute(new Uint32Array(acc.idx), 1));
        return g;
      };
      // pintura = true: la flecha gana al asfalto y a las rayas de la pieza (que llevan polygonOffset) sin subirla de más
      const material = (pintura) => new THREE.ShaderMaterial({ uniforms: { ...uComun(), uBrillo: { value: 1 } }, side: THREE.DoubleSide,
        polygonOffset: !!pintura, polygonOffsetFactor: pintura ? -8 : 0, polygonOffsetUnits: pintura ? -16 : 0,
        vertexShader: "attribute vec3 color; attribute float aTinte; varying vec3 vCol, vPos; void main(){ vec3 c = color;\n#ifdef USE_INSTANCING_COLOR\n c = mix(c, c * instanceColor, aTinte);\n#endif\n vCol = c; mat4 im = mat4(1.0);\n#ifdef USE_INSTANCING\n im = instanceMatrix;\n#endif\n vec4 w = modelMatrix * im * vec4(position, 1.0); vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
        fragmentShader: GLSL_COMUN + "uniform float uBrillo; varying vec3 vCol, vPos; void main(){ vec3 c = vCol * uBrillo; gl_FragColor = vec4(salida(niebla(c, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }" });
      const cero = new THREE.Matrix4().makeScale(0, 0, 0);
      const instancias = (acc, n, orden, color, pintura) => {
        const m = new THREE.InstancedMesh(geo(acc), material(pintura), Math.max(1, n)); m.frustumCulled = false; m.renderOrder = orden;
        for (let i = 0; i < m.count; i++) { m.setMatrixAt(i, cero); if (color) m.setColorAt(i, color); }
        if (color) m.instanceColor.needsUpdate = true;
        scene.add(m); return m;
      };

      // ---- los tonos (todos del estilo)
      const cNaranja = tonos.mal.clone().lerp(tonos.medio, 0.25);
      const cReflejo = tonos.muro.clone().lerp(tonos.linea, 0.05).multiplyScalar(noche ? 1.35 : 1.0);
      const cBaseCono = tonos.asfalto.clone().multiplyScalar(0.55);
      const cRaya = (tonos.raya || tonos.linea).clone().lerp(tonos.muro, 0.6).multiplyScalar(noche ? 1.15 : 1.05);
      const cAcento = tonos.acento.clone().multiplyScalar(noche ? 1.6 : 1.1);
      const cBlanco = new THREE.Color().setScalar(1);          // la flecha se tiñe entera por instancia (raya ↔ acento)

      // ---- EL CONO (0.75 m): base cuadrada con chaflán, cuerpo a franjas (dos reflejantes), punta
      const co = nueva();
      caja(co, -0.22, 0.22, 0, 0.035, -0.22, 0.22, cBaseCono);
      caja(co, -0.19, 0.19, 0.035, 0.05, -0.19, 0.19, cBaseCono.clone().multiplyScalar(1.15));
      const FR = [[0.05, 0.3, cNaranja], [0.3, 0.41, cReflejo], [0.41, 0.52, cNaranja], [0.52, 0.6, cReflejo], [0.6, 0.72, cNaranja]];
      const rr = (y) => 0.165 - (0.165 - 0.035) * (y - 0.05) / 0.67;
      for (const [y0, y1, c] of FR) banda(co, y0, y1, rr(y0), rr(y1), 16, c);
      banda(co, 0.72, 0.75, rr(0.72), 0.012, 16, cNaranja);

      // ---- LA FLECHA pintada (4.6 m × 1.1 m, hacia +x): un fuste y la punta, en una losa de 2.5 cm (se tiñe por instancia)
      const fl = nueva();
      const losa = (pts) => {           // pts: el contorno (x, z) de un cuadrilátero, en orden
        const h = 0.025, T = pts.map(([x, z]) => [x, h, z]), B = pts.map(([x, z]) => [x, 0, z]);
        cara(fl, T, cBlanco, [0, 1, 0], true);
        for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, mx = (pts[i][0] + pts[j][0]) / 2, mz = (pts[i][1] + pts[j][1]) / 2;
          cara(fl, [B[i], B[j], T[j], T[i]], cBlanco.clone().multiplyScalar(0.8), [mx, 0, mz], true); }
      };
      losa([[-2.3, -0.16], [0.55, -0.16], [0.55, 0.16], [-2.3, 0.16]]);
      losa([[0.5, -0.56], [2.3, -0.02], [2.3, 0.02], [0.5, 0.56]]);

      // ---- los grupos: por pieza (las flechas son una por carril prestado); conos y agentes por llamada
      const porPieza = new Map();
      lista.forEach((e, ie) => { if (!porPieza.has(e.pieza)) porPieza.set(e.pieza, []); porPieza.get(e.pieza).push(Object.assign({ ie }, e)); });
      const grupos = [];
      for (const [pid, llamadas] of porPieza) {
        const pub = LA.piezas[pid];
        if (!pub) continue;
        llamadas.sort((a, b) => a.t - b.t);
        const { W, E, D } = pub, VL = D.VL;
        const O = W(0, 0), W1 = W(1, 0), W2 = W(0, 1);
        const EU = [W1[0] - O[0], W1[1] - O[1]], EV = [W2[0] - O[0], W2[1] - O[1]], det = EU[0] * EV[1] - EU[1] * EV[0];
        const local = (x, y) => { const dx = x - O[0], dy = y - O[1]; return [(dx * EV[1] - dy * EV[0]) / det, (EU[0] * dy - EU[1] * dx) / det]; };
        const ang = (du, dv) => Math.atan2(EU[1] * du + EV[1] * dv, EU[0] * du + EV[0] * dv);    // rumbo (radianes) de una dirección local
        const lanes = pub.lanes;
        const T = ctx.M.duracion_s || 10;

        // ---- LAS FLECHAS del carril prestado (las de la primera llamada que lo presta, o la primera)
        const ref = llamadas.find((c) => c.sentido === "subida") || llamadas[0];
        const ub = ref.ub, Sf = ref.S, NFl = Math.max(2, Math.floor((2 * Sf - 6) / 12) + 1);
        const flechas = [];
        for (let i = 0; i < NFl; i++) flechas.push(-Sf + 3 + (2 * Sf - 6) * (NFl > 1 ? i / (NFl - 1) : 0.5));
        const mFl = instancias(fl, NFl, 4, cRaya, true);

        // ---- por llamada: conos, agentes y los carros que se pasan
        const turnos = llamadas.map((c, ic) => {
          const muro = c.cierra < 0, sg = muro ? 1 : -1;                // sg: hacia dónde queda la fila (en v)
          const vc = sg * (c.S + CONO);
          const ladoU = muro ? [c.udiv - 0.5, c.uR1 + 0.45] : [c.uR0 - 0.45, c.udiv + 0.5];
          const nL = Math.max(2, Math.round(Math.abs(ladoU[0] - ladoU[1]) / 1.05) + 1);
          const conos = [];
          for (let i = 0; i < nL; i++) conos.push([ladoU[0] + (ladoU[1] - ladoU[0]) * i / (nL - 1), vc + (hash(i + ic * 31, 3) - 0.5) * 0.12]);
          for (let j = 1; j <= 4; j++) conos.push([c.udiv, vc + sg * 3 * j]);
          // la fila de reposo: en la acera (muro) o en el hombro (ladera), detrás del agente
          const uR = muro ? c.uR1 - 1.2 : c.uR0 + 0.22, hR = muro ? 0.18 : 0.06;
          const reposo = conos.map((_, i) => [uR, vc + sg * (2.6 + 0.62 * i)]);
          // los agentes: el que cierra (de la acera al carril cerrado, frente a la fila) y el del otro extremo del tramo
          const uPost = muro ? lanes[lanes.length - 1][0] : lanes[0][0];
          const ag = [];
          if (c.agentes >= 1) ag.push({ R: [muro ? c.uR1 - 0.6 : c.uR0 + 0.25, vc + sg * 1.9], P: [uPost, vc + sg * 1.7], hR, mira: [0, sg], miraR: [muro ? 1 : -1, 0] });
          if (c.agentes >= 2) ag.push({ R: [muro ? c.uR1 - 0.7 : c.uR0 + 0.25, -sg * (c.S + 8)], P: [muro ? c.uR1 - 0.7 : c.uR0 + 0.25, -sg * (c.S + 2)], hR, hP: hR,
            mira: [muro ? 1 : -1, 0], miraR: [0, -sg] });
          const sig = llamadas.slice(ic + 1).find((d) => d.cierra === c.cierra);   // la siguiente del mismo lado la releva
          const fin = sig ? sig.t : Infinity;
          return { c, muro, sg, conos, reposo, hR, ag, fin, prest: [] };
        });

        // ---- los carros que se pasan al carril prestado (solo en «subida»): se deciden aquí, muestreando el flujo
        const dt = 0.1, NK = Math.ceil(T / dt) + 1;
        const clases = new Map();               // por flujo: vehículo → carril de la pieza
        const clasificar = (fid) => {
          if (clases.has(fid)) return clases.get(fid);
          const Mv = ctx.moviles[fid], out = [];
          if (Mv) for (let n = 0; n < (Mv.n || 0); n++) {
            for (let tau = 0; tau <= T; tau += 0.5) {
              const q = Mv(tau, n); if (!q.vis) continue;
              const [u] = local(q.x, q.y);
              let li = -1, best = 1.4;
              lanes.forEach(([lu], i) => { if (Math.abs(lu - u) < best) { best = Math.abs(lu - u); li = i; } });
              if (li >= 0) out.push({ n, li, d: lanes[li][1], largo: LARGO[q.tipo] || 6 });
              break;
            }
          }
          clases.set(fid, out); return out;
        };
        const vDe = (Mv, n, d, tau) => { const s = Mv(tau, n).s / M; return d > 0 ? -VL + 2 + s : VL - 2 - s; };
        let NP = 0;
        for (const tu of turnos) {
          const c = tu.c;
          if (c.sentido !== "subida") continue;
          const Mv = ctx.moviles[c.flujo]; if (!Mv) continue;
          const V = clasificar(c.flujo), iA = lanes.findIndex(([lu]) => Math.abs(lu - c.ua) < 0.01);
          const A = V.filter((o) => o.li === iA), K = V.filter((o) => o.d === c.cierra);
          const serie = (o) => { const a = new Float32Array(NK); for (let k = 0; k < NK; k++) a[k] = vDe(Mv, o.n, o.d, k * dt); return a; };
          A.forEach((o) => { o.v = serie(o); }); K.forEach((o) => { o.v = serie(o); });
          A.sort((a, b) => b.v[0] - a.v[0]);                      // de adelante hacia atrás (nadie rebasa: Newell)
          const S = c.S, ta = c.t_acento + 0.4, ts = c.t_suelta;
          for (let i = 0; i + 1 < A.length; i++) {
            const a = A[i], b = A[i + 1];
            for (const m of [2, 1]) {
              const req = (a.largo + b.largo) / 2 + m * LC + (m + 1) * 2.4;
              const fr = m === 2 ? [1 / 3, 2 / 3] : [0.5];
              let ok = true;
              for (let k = 0; k < NK && ok; k++) {
                const g = a.v[k] - b.v[k];
                for (const f of fr) { const v = b.v[k] + f * g; if (v >= -VL + 2 && v <= VL - 2 && g < req) ok = false; }
              }
              if (!ok) continue;
              for (const f of fr) {
                const vAt = (k) => b.v[k] + f * (a.v[k] - b.v[k]);
                let kin = -1;
                for (let k = Math.ceil(ta / dt); k < NK && k * dt <= ts - T_LC - 0.9; k++) {
                  const v = vAt(k);
                  if (v < -S - 12 || v > S - 22) continue;
                  if (K.every((o) => !(o.v[k] < S + 4 && o.v[k] > v - 8))) { kin = k; break; }
                }
                if (kin < 0) continue;
                let kout = Math.min(NK - 1, Math.floor((ts - 0.1) / dt));
                for (let k = kin + Math.ceil((T_LC + 0.6) / dt); k < NK; k++) if (vAt(k) >= S - 16) { kout = Math.min(kout, k); break; }
                if ((kout - kin) * dt < T_LC + 0.6) continue;
                // en todo el préstamo, nadie del sentido detenido le queda enfrente
                let libre = true;
                for (let k = kin; k <= Math.min(NK - 1, kout + Math.ceil(T_LC / dt)) && libre; k++) {
                  const v = vAt(k);
                  if (K.some((o) => o.v[k] < S + 4 && o.v[k] > v - 7)) libre = false;
                }
                if (!libre) continue;
                tu.prest.push({ a: a.n, b: b.n, f, tin: kin * dt, tout: kout * dt, slot: NP++ });
              }
              break;
            }
          }
        }
        const fz = llamadas.map((c) => ctx.M.piezas.find((p) => p.id === c.flujo)).find(Boolean);
        const flP = NP ? ctx.flota("carro", NP, { tamano: (fz && fz.tamano) || 1, luces: noche, orden: 6, semilla: (ref.semilla * 13 + 3) % 997 }) : null;

        // ---- las mallas de conos y la gente
        const NC = turnos.reduce((s, tu) => s + tu.conos.length, 0);
        const mCo = NC ? instancias(co, NC, 5) : null;
        const NAg = turnos.reduce((s, tu) => s + tu.ag.length, 0);
        const PJ = turnos.some((tu) => tu.c.personajes) && !!MAQ.GENTE;
        const opA = { tamano: 1.25, orden: 6, semilla: (ref.semilla + 11) % 991, color: () => tonos.asfalto.clone().lerp(lin(COL.costa || COL.agua || COL.linea), 0.35) };
        const flAg = NAg ? (PJ ? MAQ.GENTE.flota(ctx, () => "policia", NAg, opA) : ctx.flota("persona", NAg, opA)) : null;
        grupos.push({ pid, pub, W, E, VL, EU, EV, ang, llamadas, turnos, flechas, mFl, ub, Mv: ctx.moviles, flP, NP, mCo, flAg, NAg });
      }
      return { grupos, cRaya, cAcento, m4: new THREE.Matrix4(), q: new THREE.Quaternion(), q2: new THREE.Quaternion(), p: new THREE.Vector3(),
        sc: new THREE.Vector3(), Y: new THREE.Vector3(0, 1, 0), Z: new THREE.Vector3(0, 0, 1), cero, col: new THREE.Color() };
    },
    aplicar() {},             // la fila y su arranque van en las trayectorias del flujo (el frenar/acelerar del .py)
    en(t, st, ctx) {
      if (!st) return;
      const AN = MAQ.ANIMAR, { clamp } = ctx, M = ctx.metros(1);
      const { m4, q, q2, p, sc, Y, cero, col } = st;
      for (const g of st.grupos) {
        const { W, E, ang, turnos } = g;
        // ---- LAS FLECHAS: aparecen con el primer turno; giran (con sobrepaso) en el acento de cada «subida» y vuelven
        const t0 = g.llamadas[0].t;
        const nat = ang(0, -1);                                        // el sentido propio del carril prestado (el del muro)
        g.flechas.forEach((v, i) => {
          const en = AN.entrar(t - t0 - 0.1 - 0.06 * i, { modo: "posar", peso: "ligero", alto: 0.6 });
          if (t < t0) { g.mFl.setMatrixAt(i, cero); return; }
          let r = 0, pulso = 0;
          for (const tu of turnos) {
            const c = tu.c;
            if (c.sentido === "subida") {
              const dI = AN.escalonar(i, g.flechas.length, { cada: 0.1 }), dO = AN.escalonar(g.flechas.length - 1 - i, g.flechas.length, { cada: 0.08 });
              const ida = AN.sobrepaso(clamp((t - c.t_acento - dI) / 0.8), 1.2), vuelta = AN.sobrepaso(clamp((t - c.t_suelta - dO) / 0.8), 1.2);
              if (t >= c.t_acento) r = t < c.t_suelta ? ida : 1 - vuelta;
            }
            const x = (t - c.t_acento - 0.6) / 0.35; pulso = Math.max(pulso, Math.exp(-x * x));
          }
          const [x, y] = W(g.ub, v), P3 = E(g.ub, v, 0.1 + en.dy);
          p.set(x, P3[1], -y); q.setFromAxisAngle(Y, nat + Math.PI * r); sc.set(M, M, M);
          g.mFl.setMatrixAt(i, m4.compose(p, q, sc));
          col.copy(st.cRaya).lerp(st.cAcento, clamp(r)).multiplyScalar(1 + 0.45 * pulso * clamp(r + 0.4));
          g.mFl.setColorAt(i, col);
        });
        g.mFl.instanceMatrix.needsUpdate = true; g.mFl.instanceColor.needsUpdate = true;

        // ---- LOS CONOS: salen de su fila de reposo a la línea, uno tras otro; en el cambio de turno vuelven
        let ic = 0, ia = 0;
        for (const tu of turnos) {
          const c = tu.c, N = tu.conos.length;
          tu.conos.forEach((P, i) => {
            const R = tu.reposo[i], slot = ic++;
            if (t < c.t || t >= tu.fin || !g.mCo) { if (g.mCo) g.mCo.setMatrixAt(slot, cero); return; }
            const dI = 0.25 + AN.escalonar(i, N, { cada: 0.1, tope: 0.9 }), dO = AN.escalonar(N - 1 - i, N, { cada: 0.08, tope: 0.7 });
            const ida = clamp((t - c.t - dI) / 0.6), vuelta = clamp((t - c.t_suelta - dO) / 0.55);
            const k = t < c.t_suelta ? AN.entraSale(ida) : 1 - AN.entraSale(vuelta), mov = t < c.t_suelta ? ida : vuelta;
            const u = R[0] + (P[0] - R[0]) * k, v = R[1] + (P[1] - R[1]) * k;
            const h = tu.hR + (0.06 - tu.hR) * clamp((Math.abs(u - R[0]) - 0.5) / 0.4) + AN.arco(mov, 0.3);
            const ap = AN.entrar(t - c.t - 0.04 * i, { modo: "crecer", peso: "ligero", dur: 0.3 });
            const llega = t < c.t_suelta ? t - c.t - dI - 0.6 : t - c.t_suelta - dO - 0.55;
            const bamb = llega > 0 ? 0.14 * Math.exp(-llega / 0.18) * Math.sin(llega * 28) : 0;
            const [x, y] = W(u, v), P3 = E(u, v, h);
            const dir = ang(P[0] - R[0], P[1] - R[1]);
            p.set(x, P3[1], -y);
            q.setFromAxisAngle(Y, dir); q2.setFromAxisAngle(st.Z, -0.35 * Math.sin(Math.PI * mov) * (t < c.t_suelta ? 1 : -1) + bamb);
            q.multiply(q2); sc.setScalar(M * Math.max(1e-3, ap.escala));
            g.mCo.setMatrixAt(slot, m4.compose(p, q, sc));
          });
          // ---- LOS AGENTES: caminan de su sitio de reposo al puesto, se quedan de pie frente a la fila y regresan
          tu.ag.forEach((A) => {
            const slot = ia++;
            if (!g.flAg) return;
            if (t < c.t || t >= tu.fin) { g.flAg.poner(slot, 0, 0, 1, 0, 0, 0, 0); return; }
            const dist = Math.hypot(A.P[0] - A.R[0], A.P[1] - A.R[1]), Tw = Math.max(0.6, dist / 1.3);
            let u, v, du, dv, vel = 0, hh;
            const hP = A.hP === undefined ? 0.06 : A.hP;
            if (t < c.t + Tw) { const w = clamp((t - c.t) / Tw); u = A.R[0] + (A.P[0] - A.R[0]) * w; v = A.R[1] + (A.P[1] - A.R[1]) * w; du = A.P[0] - A.R[0]; dv = A.P[1] - A.R[1]; vel = 1.3; hh = Math.abs(u - A.R[0]) > 0.6 ? hP : A.hR; }
            else if (t < c.t_suelta + 0.3) { [u, v] = A.P; [du, dv] = A.mira; hh = hP; }
            else if (t < c.t_suelta + 0.3 + Tw) { const w = clamp((t - c.t_suelta - 0.3) / Tw); u = A.P[0] + (A.R[0] - A.P[0]) * w; v = A.P[1] + (A.R[1] - A.P[1]) * w; du = A.R[0] - A.P[0]; dv = A.R[1] - A.P[1]; vel = 1.3; hh = Math.abs(u - A.R[0]) > 0.6 ? hP : A.hR; }
            else { [u, v] = A.R; [du, dv] = A.miraR; hh = A.hR; }
            const ap = clamp((t - c.t) / 0.3), [x, y] = W(u, v), a = ang(du, dv);
            g.flAg.poner(slot, x, y, Math.cos(a), Math.sin(a), ap, 0, vel, { z: E(u, v, hh)[1] });
          });
        }
        if (g.mCo) g.mCo.instanceMatrix.needsUpdate = true;
        if (g.flAg) g.flAg.listo();

        // ---- LOS CARROS QUE SE PASAN: a la mitad del hueco de su par en el carril vecino; se pasan y vuelven
        if (g.flP) {
          for (const tu of turnos) {
            const c = tu.c, Mv = g.Mv[c.flujo];
            for (const pr of tu.prest) {
              if (!Mv) { g.flP.poner(pr.slot, 0, 0, 1, 0, 0, 0, 0); continue; }
              const vAt = (tt) => { const sa = Mv(tt, pr.a).s / M, sb = Mv(tt, pr.b).s / M, va = -g.VL + 2 + sa, vb = -g.VL + 2 + sb; return vb + pr.f * (va - vb); };
              const v = vAt(t);
              if (v < -g.VL + 2 || v > g.VL - 2) { g.flP.poner(pr.slot, 0, 0, 1, 0, 0, 0, 0); continue; }
              const lat = (tt) => AN.entraSale((tt - pr.tin) / T_LC) - AN.entraSale((tt - pr.tout) / T_LC);
              const l = lat(t), u = c.ua + (c.ub - c.ua) * l;
              const dv = (vAt(t + 0.05) - vAt(t - 0.05)) / 0.1, dl = (lat(t + 0.05) - lat(t - 0.05)) / 0.1 * (c.ub - c.ua);
              const a = Math.abs(dv) > 0.2 ? ang(dl, dv) : ang(0, 1);
              const [x, y] = W(u, v);
              g.flP.poner(pr.slot, x, y, Math.cos(a), Math.sin(a), 1, dv < 0.5 ? 0.6 : 0, Math.abs(dv));
            }
          }
          g.flP.listo();
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
