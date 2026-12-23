// Evento «esporas» (ficha: esporas.json; reglas: scripts/maqueta_tipos/esporas.py): EL POLVO DE LA ROYA QUE SE MUEVE,
// sobre una pieza `cafetal` (brief b3 de video3d-roya-cafe-2012). El polvo amarillo-naranja sale solo de las matas que la
// pieza ya manchó (lee MAQ.CAFETAL.piezas[id].roya: cuánto avanzó su fase «roya» en este cuadro; la mata k empieza a soltar
// cuando la roya pasa su turno, desde mata-1) y se mueve de tres maneras (`modo`):
// - «lluvia»: rayas de lluvia en una caja que va con la cámara; cada gota que pega en la copa de una mata salpica y, si la
//   mata está manchada, suelta una nubecita de polvo naranja desde el envés que deriva un poco con el aire (≤ 2 m).
// - «viento»: rachas (rayas claras, bajas, que cruzan entre las hileras hacia `rumbo`) y, de cada mata manchada, bocanadas
//   de polvo que la ráfaga arrastra a lo largo de la calle unos metros (≤ 12 m: nunca una trayectoria larga ni ladera arriba).
//   `lluvia` > 0 suma la lluvia de arriba.
// - «cortadores»: dos recolectores (campesino y campesina de la biblioteca) cosechan la mata manchada con su costal al
//   costado; al tocar las ramas el polvo se les pega en la camisa, el pantalón y el costal (motas que aparecen escalonadas);
//   caminan a la mata siguiente y, al cosechar, sueltan polvo sobre ella, que queda con motas naranja en el lado de la calle.
// Ilustra un mecanismo: ninguna cantidad de esporas ni de motas es un dato (eso va en la capa 2D). El polvo, del kit
// «particulas» (recoloreado al polvo de la roya: el mismo amarillo-naranja de las manchas del cafetal, de los tonos del
// estilo); los tiempos, del kit «animar». Seek puro: todo sale de t − e.t y de ctx.hash; lo que se mueve para al acabar
// (las motas de la mata siguiente y de la ropa se quedan). Sin colores escritos, sin texto en el 3D.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const SRGB = "vec3 srgb(vec3 c){ c = max(c, vec3(0.0)); return mix(c * 12.92, 1.055 * pow(c, vec3(0.41666)) - 0.055, step(0.0031308, c)); }\n";
  // las motas de polvo en la ropa y el costal (ejes del objeto: x adelante, y arriba, z a su derecha; metros)
  const MOTAS_ROPA = [[0.15, 1.12, 0.07], [0.16, 0.98, -0.09], [0.14, 0.86, 0.11], [0.12, 0.6, 0.1], [0.12, 0.42, -0.08],
    [0.06, 1.2, 0.22], [0.13, 0.7, 0.38], [0.04, 0.8, 0.44], [-0.04, 0.58, 0.42], [0.1, 0.5, 0.36]];

  function preparar(ctx, e, ie, cPolvo) {
    const { THREE, metros, hash, lin, COL, tonos, scene, ES } = ctx, M = metros(1);
    const sem = (e.semilla || 1) * 7919 + ie * 104729, hz = (i, k) => hash(i + sem, k);
    const r = e.sube * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r), vx = -uy, vy = ux;   // u: ladera arriba · v: a lo largo
    const rw = e.rumbo * Math.PI / 180, wx = Math.cos(rw), wy = Math.sin(rw);
    const [mx, my] = e.mata;
    const I = Math.max(0, Math.min(1, e.intensidad));
    // las matas que pueden soltar polvo (las resuelve esporas.py sobre la rejilla del cafetal: mata-1 primero); la k empieza
    // a soltar cuando la roya de la pieza pasa su turno
    const NM = e.fuentes.length;
    const matas = e.fuentes.map(([x, y], j) => ({ x, y, turno: j / Math.max(1, NM) * 0.7, j }));
    const P = { e, M, hz, ux, uy, vx, vy, wx, wy, matas, I };

    // ---- la lluvia (rayas en una caja que va con la cámara), con la inclinación del viento
    if (e.lluvia > 0.001) {
      const NL = Math.round(900 + 3200 * e.lluvia), g = new THREE.BufferGeometry(), lp = new Float32Array(NL * 6), le = new Float32Array(NL * 2);
      for (let i = 0; i < NL; i++) { const a = [hz(i, 150), hz(i, 151), hz(i, 152)]; lp.set(a, i * 6); lp.set(a, i * 6 + 3); le[i * 2] = 0; le[i * 2 + 1] = 1; }
      g.setAttribute("position", new THREE.BufferAttribute(lp, 3)); g.setAttribute("aE", new THREE.BufferAttribute(le, 1));
      const inc = e.modo === "viento" ? 0.5 : 0.18;
      const mat = new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uC: { value: new THREE.Vector3() }, uS: { value: 60 * M }, uVel: { value: 8 * M },
        uD: { value: new THREE.Vector3(wx * inc, -1, -wy * inc) }, cA: { value: lin(COL.costa).lerp(tonos.muro, 0.25) }, uA: { value: 0 } },
        transparent: true, depthWrite: false,
        vertexShader: "uniform float uT, uS, uVel; uniform vec3 uC, uD; attribute float aE; void main(){ vec3 q = position * uS + uD * uT * uVel; vec3 lo = uC - 0.5 * uS; vec3 w = lo + mod(q - lo, uS); w -= uD * aE * uS * 0.016; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }",
        fragmentShader: SRGB + "uniform vec3 cA; uniform float uA; void main(){ gl_FragColor = vec4(srgb(cA), uA); }" });
      const m = new THREE.LineSegments(g, mat); m.frustumCulled = false; m.renderOrder = 10; m.visible = false; scene.add(m);
      P.lluvia = { m, mat };
    }
    // ---- las rachas del viento: rayas claras y bajas que cruzan entre las hileras (posición = función de t)
    if (e.modo === "viento") {
      const NV = Math.round(50 + 90 * I), g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(NV * 6), 3));
      g.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(NV * 2), 1));
      const mat = new THREE.ShaderMaterial({ uniforms: { cA: { value: lin(COL.luces).lerp(lin(COL.costa), 0.25) } }, transparent: true, depthWrite: false,
        vertexShader: "attribute float aA; varying float vA; void main(){ vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: SRGB + "uniform vec3 cA; varying float vA; void main(){ if (vA < 0.004) discard; gl_FragColor = vec4(srgb(cA), vA); }" });
      const m = new THREE.LineSegments(g, mat); m.frustumCulled = false; m.renderOrder = 9; m.visible = false; scene.add(m);
      P.rachas = { m, NV, noche: !!ES.noche };
    }
    // ---- los cortadores: dos personajes, su costal y las motas de polvo que se les pegan; las motas de la mata siguiente
    if (e.modo === "cortadores" && e.cortes && e.cortes.length) {
      const NC = e.cortes.length;
      const fl = MAQ.GENTE.flota(ctx, ["campesino", "campesina"], NC, { orden: 4, semilla: (e.semilla | 0) % 991,
        pose: (j) => (P.gente ? P.gente[j].pose : "cosechar") });
      const cCostal = tonos.techo.clone().lerp(lin(COL.luz), 0.18);
      const ico = (rad, det = 1) => new THREE.IcosahedronGeometry(rad, det);
      const saco = ico(0.2, 2); saco.scale(0.72, 1.3, 0.62);
      const boca = ico(0.1, 1); boca.scale(0.9, 0.5, 0.8); boca.translate(0, 0.25, 0);
      const correa = new THREE.BoxGeometry(0.035, 0.85, 0.05); correa.rotateX(-0.54); correa.translate(0.1, 0.37, -0.23); const correaN = correa.toNonIndexed();
      const partesCostal = [{ geo: saco, color: cCostal }, { geo: boca, color: cCostal.clone().multiplyScalar(0.82) },
        { geo: correaN, color: cCostal.clone().multiplyScalar(0.7) }];
      const partesMota = [0, 1, 2, 3].map((k) => {
        const gm = ico(0.045 + 0.02 * (k % 2), 1); gm.scale(0.55, 1, 1); gm.translate(0.06 * Math.cos(k * 2.1), 0.07 * Math.sin(k * 1.7), 0.05 * Math.sin(k * 2.9));
        return { geo: gm, color: cPolvo.clone().multiplyScalar(0.9 + 0.08 * k) };
      });
      const gente = e.cortes.map((_, j) => {
        const [A0, B0] = e.cortes[j], lado = ((B0[0] - A0[0]) * vx + (B0[1] - A0[1]) * vy) >= 0 ? 1 : -1;   // de la mata manchada a la siguiente
        const costal = fl.adjunto(j, partesCostal, { desfase: [0.02, 0.6, 0.3], sombra: false });
        const motas = MOTAS_ROPA.map((d) => fl.adjunto(j, partesMota, { desfase: d, sombra: false, giro: hz(j * 13 + d[1] * 100, 40) * TAU }));
        return { j, lado, lat: j % 2 ? -1 : 1, A0, B0, costal, motas, pose: "cosechar" };
      });
      // las motas de la mata siguiente: en la cara de la copa que mira a la calle (de 0.5 a 1.6 m)
      const NMB = 40, gb = ico(0.045, 1), im = new THREE.InstancedMesh(gb, new THREE.ShaderMaterial({ uniforms: { cA: { value: cPolvo.clone() } },
        vertexShader: "varying float vY; void main(){ mat4 im = mat4(1.0);\n#ifdef USE_INSTANCING\n im = instanceMatrix;\n#endif\n vY = normal.y; gl_Position = projectionMatrix * viewMatrix * modelMatrix * im * vec4(position, 1.0); }",
        fragmentShader: SRGB + "uniform vec3 cA; varying float vY; void main(){ gl_FragColor = vec4(srgb(cA * (0.82 + 0.25 * vY)), 1.0); }" }), NMB * NC);
      im.frustumCulled = false; im.renderOrder = 5; scene.add(im);
      const motasB = [];
      for (const G of gente) {
        const [bx, by] = G.B0;
        for (let k = 0; k < NMB; k++) {
          const lev = 0.5 + 1.1 * hz(k + 50 * G.j, 60), rad = 0.42 + 0.5 * (1 - (lev - 0.5) / 1.3) + 0.08 * hz(k + 50 * G.j, 61);
          const a = Math.PI + G.lat * 0.55 + (hz(k + 50 * G.j, 62) - 0.5) * 1.6;   // alrededor de −u (la calle, lado de la cámara), del lado de cada uno
          const dx = Math.cos(a) * ux - Math.sin(a) * vx, dy = Math.cos(a) * uy - Math.sin(a) * vy;
          const x = bx + metros(rad) * dx, y = by + metros(rad) * dy;
          motasB.push({ x, y, z: ctx.altura(x, y) + metros(lev), k, G, s: 0.7 + 0.7 * hz(k + 50 * G.j, 63) });
        }
      }
      P.fl = fl; P.gente = gente; P.im = im; P.motasB = motasB; P.NMB = NMB;
    }
    return P;
  }

  // dónde está cada cortador en el avance x (0–1) del evento: cosecha en A, camina a B, cosecha en B (puro)
  const TA = 0.34, TB = 0.58;
  function cortador(P, G, x, ctx) {
    const { M, ux, uy, vx, vy } = P, A = MAQ.ANIMAR;
    const calle = -1.05 * M, w = (q, o) => [q[0] + calle * ux + G.lat * o * M * vx, q[1] + calle * uy + G.lat * o * M * vy];
    const [ax, ay] = w(G.A0, 0.55), [bx, by] = w(G.B0, 0.6);
    if (x < TA) return { x: ax, y: ay, dx: ux, dy: uy, pose: "cosechar", vel: 0 };
    if (x < TB) { const f = (x - TA) / (TB - TA), e = A.entraSale(f);
      return { x: ax + (bx - ax) * e, y: ay + (by - ay) * e, dx: vx * G.lado, dy: vy * G.lado, pose: "caminar", vel: 0.4 + 1.0 * Math.sin(Math.PI * f) }; }
    return { x: bx, y: by, dx: ux, dy: uy, pose: "cosechar", vel: 0 };
  }

  function dibujar(t, P, ctx, nb, sp, roya) {
    const { e, M, hz, wx, wy, ux, uy, matas, I } = P, A = MAQ.ANIMAR, D = Math.max(0.5, e.dur), tr = t - e.t, x = tr / D;
    const env = A.suave(Math.min(1, x / 0.1)) * (1 - A.suave((x - 0.86) / 0.14));    // entra y se va con el evento
    const suelta = (m) => Math.max(0, Math.min(1, (roya - m.turno) * 5));         // ¿está manchada? (la fase de la pieza)
    // ---- la lluvia
    if (P.lluvia && tr > 0 && x < 1) {
      const cam = ctx.camera, dir = new ctx.THREE.Vector3(); cam.getWorldDirection(dir);
      const Dc = (ctx.cuadro && ctx.cuadro.dist) || 40 * M, S = ctx.clamp(Dc * 1.1, 24 * M, 400 * M);
      const U = P.lluvia.mat.uniforms; U.uS.value = S; U.uT.value = t;
      U.uC.value.copy(cam.position).addScaledVector(dir, Math.min(Dc * 0.6, S * 0.5));
      U.uA.value = ((ctx.ES.noche ? 0.2 : 0.28) + 0.3 * e.lluvia) * env;
      P.lluvia.m.visible = env > 0.002;
      // las gotas que pegan en las copas: salpican y, si la mata está manchada, sueltan una nubecita que deriva con el aire
      const NH = Math.round(3 + 6 * I);
      for (const m of matas) for (let k = 0; k < NH; k++) {
        const th = D * (0.08 + 0.74 * (k + hz(m.j * 31 + k, 70)) / NH), a = tr - th;
        if (a < 0 || a > 2.8) continue;
        const ox = M * 0.55 * (hz(m.j * 31 + k, 71) - 0.5), oy = M * 0.55 * (hz(m.j * 31 + k, 72) - 0.5);
        sp.rafaga(a, { x: m.x + ox, y: m.y + oy, lev: 1.7 + 0.3 * hz(m.j, 73), radio_m: 0.35, alto_m: 0.55, dur: 0.6, cuantas: 7, semilla: m.j * 97 + k });
        const s = suelta(m); if (s <= 0) continue;
        const dr = M * 0.6 * Math.min(a, 2.2);
        nb.rafaga(a - 0.08, { x: m.x + ox + wx * dr, y: m.y + oy + wy * dr, lev: 0.95 + 0.35 * hz(m.j * 31 + k, 74), radio_m: 0.42, alto_m: 0.8,
          dur: 2.4, cuantas: Math.round(12 + 10 * I), semilla: m.j * 53 + k * 7 + 3, k: s });
      }
    }
    // ---- el viento: rachas y bocanadas que la ráfaga lleva a lo largo de la calle
    if (P.rachas) {
      const R = P.rachas, pa = R.m.geometry.attributes.position.array, al = R.m.geometry.attributes.aA.array, Lb = 40 * M, Wb = 22 * M;
      const [mx, my] = e.mata, cx = mx + wx * 6 * M, cy = my + wy * 6 * M, nx = -wy, ny = wx;
      for (let i = 0; i < R.NV; i++) {
        const vel = (7 + 5 * hz(i, 80)) * M, s = ((hz(i, 81) * Lb + vel * Math.max(0, tr)) % Lb) - Lb / 2, q = (hz(i, 82) - 0.5) * Wb;
        const l = (1.2 + 1.6 * hz(i, 83)) * M, lev = (0.4 + 2.8 * hz(i, 84)) * M;
        const x0 = cx + wx * s + nx * q, y0 = cy + wy * s + ny * q, x1 = x0 + wx * l, y1 = y0 + wy * l;
        const z0 = ctx.altura(x0, y0) + lev, z1 = ctx.altura(x1, y1) + lev;
        pa.set([x0, z0, -y0, x1, z1, -y1], i * 6);
        const borde = Math.sin(Math.PI * (s / Lb + 0.5)), a = (R.noche ? 0.22 : 0.38) * env * borde * (0.5 + 0.5 * hz(i, 85));
        al[i * 2] = a * 0.15; al[i * 2 + 1] = a;
      }
      R.m.geometry.attributes.position.needsUpdate = R.m.geometry.attributes.aA.needsUpdate = true;
      R.m.visible = tr > 0 && x < 1;
      // las bocanadas: cada mata manchada suelta una cada ~0.45 s; la ráfaga la lleva hasta ≈ 10 m y se deshace
      const CADA = 0.45 - 0.15 * I, NB = Math.floor(Math.max(0, D - 3.2) / CADA);
      for (const m of matas) {
        const s0 = suelta(m); if (s0 <= 0) continue;
        for (let k = 0; k <= NB; k++) {
          const tk = k * CADA + 0.3 * hz(m.j * 41 + k, 90), a = tr - tk;
          if (a < 0 || a > 3.4) continue;
          const g = A.suave(Math.min(1, tk / (0.12 * D))) * (1 - A.suave((tk / D - 0.7) / 0.15));   // la racha arrecia y se calma
          if (g <= 0.01) continue;
          const Lw = (8 + 4 * I) * M, d = Lw * (1 - Math.exp(-a * (3.2 + 2 * I) * M / Lw)), mea = Math.sin(a * 2.4 + k) * 0.6 * M * Math.min(1, a);
          nb.rafaga(a, { x: m.x + wx * d + (-wy) * mea, y: m.y + wy * d + wx * mea, lev: 0.9 + 0.5 * hz(m.j * 41 + k, 91) + 0.25 * a,
            radio_m: 0.4 + 0.22 * a, alto_m: 0.8, dur: 3.4, cuantas: Math.round(6 + 6 * I), semilla: m.j * 61 + k * 5 + 11, k: s0 * g });
        }
      }
    }
    // ---- los cortadores
    if (P.gente) {
      const on = tr >= 0, kIn = on ? Math.min(1, tr / 0.35) : 0, xx = Math.max(0, x);
      for (const G of P.gente) {
        const q = cortador(P, G, Math.min(1, xx), ctx);
        G.pose = q.pose;
        P.fl.poner(G.j, q.x, q.y, q.dx, q.dy, on ? A.sobrepaso(kIn, 0.6) : 0, 0, q.vel);
        G.costal.poner(on ? 1 : 0);
        // el polvo se les pega mientras cosechan la mata manchada: motas escalonadas en la camisa, el pantalón y el costal
        G.motas.forEach((mo, i) => {
          const t0 = D * 0.06 + A.escalonar(i, G.motas.length, { cada: D * 0.03, tope: D * 0.24, orden: "azar", hash: (n) => hz(n + G.j * 17, 95) });
          const en = A.entrar(tr - t0, { dur: 0.35, peso: "ligero", modo: "crecer" });
          mo.poner(on && tr > t0 ? Math.max(0.001, en.escala) : 0);
        });
        // nubecitas: de la mata manchada hacia su ropa (cosechan), de la ropa al caminar y de la ropa a la mata siguiente
        const [cAx, cAy] = G.A0, [cBx, cBy] = G.B0;
        for (let k = 0; k < 14; k++) {
          const tk = D * (0.04 + 0.92 * k / 14), a = tr - tk; if (a < 0 || a > 1.6) continue;
          const f = tk / D;
          let px, py, lev, kk;
          if (f < TA) { const u = Math.min(1, a / 1.2); px = cAx + (q.x - cAx) * u * 0.7; py = cAy + (q.y - cAy) * u * 0.7; lev = 1.15; kk = 0.85; }
          else if (f < TB) { const w = cortador(P, G, f, ctx); px = w.x; py = w.y; lev = 0.65; kk = 0.45; }
          else { const u = Math.min(1, a / 1.0), w = cortador(P, G, 1, ctx); px = w.x + (cBx - w.x) * u * 0.8; py = w.y + (cBy - w.y) * u * 0.8; lev = 1.05; kk = 0.9; }
          nb.rafaga(a, { x: px, y: py, lev, radio_m: 0.32, alto_m: 0.45, dur: 1.6, cuantas: 7, semilla: G.j * 211 + k * 13 + 5, k: kk });
        }
      }
      P.fl.listo();
      // las motas que quedan en la mata siguiente (se quedan tras el evento)
      const m4 = new ctx.THREE.Matrix4(), sc = new ctx.THREE.Vector3(), qq = new ctx.THREE.Quaternion(), ps = new ctx.THREE.Vector3();
      P.motasB.forEach((mo, i) => {
        const t0 = D * (TB + 0.06) + A.escalonar(mo.k, P.NMB, { cada: D * 0.01, tope: D * 0.26, orden: "azar", hash: (n) => hz(n + mo.G.j * 29, 96) });
        const en = A.entrar(tr - t0, { dur: 0.4, peso: "ligero", modo: "crecer" }), k = tr > t0 ? Math.max(0, en.escala) * mo.s * M : 0;
        m4.compose(ps.set(mo.x, mo.z, -mo.y), qq, sc.set(k, k * 0.8, k)); P.im.setMatrixAt(i, m4);
      });
      P.im.instanceMatrix.needsUpdate = true;
    }
  }

  MAQ.EVENTOS.esporas = {
    orden: 48,
    armar(ctx, lista) {
      const { tonos, ES, scene } = ctx, noche = !!ES.noche;
      // el polvo de la roya: el amarillo-naranja de las manchas del cafetal, de los tonos del estilo (nunca rojo ni blanco)
      const cPolvo = tonos.medio.clone().lerp(tonos.mal, 0.36).multiplyScalar(noche ? 0.62 : 1.05);
      const n0 = scene.children.length;
      const nb = MAQ.PARTICULAS.nube(ctx, 2600, "polvo");
      const pts = scene.children.slice(n0).find((o) => o.isPoints && o.material && o.material.uniforms && o.material.uniforms.cP);
      if (pts) { pts.material.uniforms.cP.value = cPolvo.clone(); pts.material.uniforms.uDuro.value = 0.6; }
      const sp = MAQ.PARTICULAS.nube(ctx, 900, "salpica");
      return { lista, nb, sp, P: lista.map((e, i) => preparar(ctx, e, i, cPolvo)) };
    },
    inicio(t, st) {
      if (!st) return;
      for (const P of st.P) { if (P.lluvia) P.lluvia.m.visible = false; if (P.rachas) P.rachas.m.visible = false; }
    },
    aplicar() {},                                                   // todo en `en`: después de que el cafetal publicó su roya
    en(t, st, ctx) {
      if (!st) return;
      st.nb.limpiar(); st.sp.limpiar();
      for (const P of st.P) {
        const C = MAQ.CAFETAL && MAQ.CAFETAL.piezas[P.e.pieza];
        const roya = C ? C.roya : 1;
        dibujar(t, P, ctx, st.nb, st.sp, roya);
      }
      st.nb.listo(); st.sp.listo();
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
