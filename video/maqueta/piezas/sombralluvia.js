// Pieza «sombralluvia» (ficha: sombralluvia.json; reglas: scripts/maqueta_tipos/sombralluvia.py): la sombra de lluvia sobre
// el relieve real. Carriles de aire húmedo (galones en el acento) salen del mar por su rumbo, suben por la ladera montados
// sobre la envolvente del relieve que se VE, cruzan las crestas y bajan del otro lado en un tono cálido; del lado del viento,
// la ladera verde (más oscura arriba: el bosque nuboso), nubes sobre las alturas y cortinas de lluvia que caen de ALGUNAS
// (nunca parejo); a sotavento, sin nube, el valle que se tiñe pardo con manchas de monte bajo genérico.
// Todo lo cuenta un FRENTE: la distancia sF(t) que el aire lleva recorrida desde la entrada. Cada cosa (un tramo de aire,
// una nube, su lluvia, una franja de ladera, un rincón del valle) tiene su `s` y aparece cuando el frente la alcanza.
// Las crestas se ven siempre (delgadas) y se encienden en el acento con un «resaltar» con `elemento` (quedan encendidas).
// Seek puro: sF, la fase de los galones, la deriva de las nubes y las gotas salen de t (uT) y de los eventos.
(function (MAQ) {
  const VEL = 0.42;              // periodos de galón por segundo (ilustrativo: no es la velocidad del viento)
  const PER = 9;                 // km entre galones
  const SRGB = "c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c));";
  const FRAG_AIRE = `uniform vec3 cHum, cCal; uniform float uFrente, uCruce, uFase, uPer, uAlfa, uLargo; varying float vLado, vS;
    void main(){
      float q = abs(vLado); if (q > 1.0 || uAlfa <= 0.0 || vS > uFrente) discard;
      float m = vS / uPer - uFase;
      float galon = 1.0 - smoothstep(0.26, 0.36, fract(m + q * 0.42));
      float a = max(galon, 0.22) * (1.0 - smoothstep(0.72, 1.0, q));
      a *= smoothstep(0.0, 5.0, vS) * (1.0 - smoothstep(uLargo - 9.0, uLargo, vS));
      float cab = exp(-pow((uFrente - vS) / 3.5, 2.0));
      vec3 c = mix(cHum, cCal, smoothstep(uCruce - 1.0, uCruce + 6.0, vS));
      float baja = smoothstep(uCruce - 1.0, uCruce + 6.0, vS); a *= 1.0 - 0.25 * baja;
      c = mix(c, vec3(1.0), 0.35 * cab);
      a = clamp((a + 0.6 * cab * (1.0 - q)) * uAlfa, 0.0, 1.0);
      if (a < 0.004) discard;
      ${SRGB} gl_FragColor = vec4(c, a);
    }`;
  // lo que se posa sobre el relieve (la ladera verde, el valle): color y alfa por vértice; aparece cuando el frente pasa
  const VERT_PISO = `attribute vec3 color; attribute float aA, aS; varying vec3 vCol, vPos; varying float vA, vS;
    void main(){ vCol = color; vA = aA; vS = aS; vPos = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  const FRAG_PISO = (G) => G + `uniform float uFrente, uAlfa, uBanda, uMonte; uniform vec3 cMonte; varying vec3 vCol, vPos; varying float vA, vS;
    void main(){
      float k = smoothstep(vS - 2.0, vS + uBanda, uFrente);
      float a = vA * uAlfa * k; if (a < 0.004) discard;
      vec3 c = vCol;
      if (uMonte > 0.0) {      // monte bajo genérico: manchas oscuras fijas en el mundo, sin especies
        float n = ruido2(vPos.xz * 1.1) * 0.65 + ruido2(vPos.xz * 3.3 + 5.0) * 0.35;
        c = mix(c, cMonte, uMonte * smoothstep(0.52, 0.68, n));
      }
      gl_FragColor = vec4(salida(niebla(c, vPos, gl_FragCoord.xy), gl_FragCoord.xy), a);
    }`;
  const VERT_NUBE = `attribute vec3 color, aC; attribute float aS, aF; uniform float uFrente; varying vec3 vCol, vPos; varying float vG;
    void main(){
      float g = smoothstep(aS - 3.0, aS + 10.0, uFrente);
      vec3 p = aC + (position - aC) * max(g, 0.001);
      p.x += sin(uT * 0.35 + aF * 6.2832) * 0.5; p.z += cos(uT * 0.27 + aF * 6.2832) * 0.35;   // deriva lenta, de t
      vCol = color; vG = g; vPos = (modelMatrix * vec4(p, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`;
  const FRAG_NUBE = (G) => G + `uniform float uBrillo; varying vec3 vCol, vPos; varying float vG;
    void main(){ if (vG < 0.02) discard; gl_FragColor = vec4(salida(niebla(vCol * uBrillo, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }`;
  const VERT_LLUVIA = `attribute vec2 aUv; attribute float aS, aF; varying vec2 vUv; varying float vS, vF; varying vec3 vPos;
    void main(){ vUv = aUv; vS = aS; vF = aF; vPos = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  const FRAG_LLUVIA = (G) => G + `uniform float uFrente, uAlfa; uniform vec3 cLluvia; varying vec2 vUv; varying float vS, vF; varying vec3 vPos;
    void main(){
      float k = smoothstep(vS + 3.0, vS + 13.0, uFrente); if (k <= 0.0) discard;
      float col = floor(vUv.x * 8.0), h = fract(sin(col * 12.9898 + vF * 78.233) * 43758.5453);
      float y = fract(vUv.y * 2.6 + uT * (1.1 + 0.8 * h) + h);                 // las gotas bajan con t
      float raya = (1.0 - smoothstep(0.12, 0.3, abs(fract(vUv.x * 8.0) - 0.5))) * smoothstep(0.0, 0.04, y) * (1.0 - smoothstep(0.22, 0.4, y)) * step(0.3, h);
      float borde = sin(3.14159 * clamp(vUv.x, 0.0, 1.0)) * smoothstep(0.0, 0.12, vUv.y) * (1.0 - smoothstep(0.85, 1.0, vUv.y));
      float a = (0.26 + 0.9 * raya) * borde * k * uAlfa; if (a < 0.004) discard;
      vec3 c = cLluvia; ${SRGB} gl_FragColor = vec4(c, a);
    }`;

  // el polígono plano [x0, y0, …]: ¿(x, y) adentro? y la distancia a su borde
  function dentro(P, x, y) { let c = false; const n = P.length >> 1;
    for (let i = 0, j = n - 1; i < n; j = i++) { const xi = P[2 * i], yi = P[2 * i + 1], xj = P[2 * j], yj = P[2 * j + 1];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; }
    return c; }
  function aBorde(P, x, y) { let d = 1e9; const n = P.length >> 1;
    for (let i = 0, j = n - 1; i < n; j = i++) { const ax = P[2 * j], ay = P[2 * j + 1], bx = P[2 * i], by = P[2 * i + 1];
      const vx = bx - ax, vy = by - ay, L = vx * vx + vy * vy || 1, u = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / L));
      d = Math.min(d, Math.hypot(ax + vx * u - x, ay + vy * u - y)); }
    return d; }

  MAQ.PIEZAS.sombralluvia = {
    orden: 14,
    armar(ctx, piezas) {
      const { THREE, CFG, COL, ES, lin, clamp, scene, tonos } = ctx;
      const SV = ctx.superficieVista(ctx.altura), G = (x, y) => Math.max(0, SV(x, y));
      const oscuro = ES.modo === 1 || ES.modo === 4, noche = !!ES.noche;
      const acento = lin(COL.acento), calido = tonos.mal.clone().lerp(tonos.medio, 0.25).lerp(lin(COL.luz), 0.2);
      const verde = tonos.bien.clone().lerp(lin(COL.tierra_baja), 0.45).multiplyScalar(oscuro ? 0.7 : 0.82);
      const verdeOsc = verde.clone().multiplyScalar(0.58);
      const pardoBase = tonos.medio.clone().lerp(tonos.mal, 0.3).lerp(lin(COL.tierra_media), 0.25).multiplyScalar(oscuro ? 0.5 : 0.72);
      const nube = lin(COL.costa).lerp(lin(COL.luz), 0.5).multiplyScalar(oscuro ? (noche ? 0.62 : 0.8) : 1.0);
      const lluvia = lin(COL.costa).lerp(lin(COL.mar), 0.25);
      const flech = ((CFG.falla && CFG.falla.flechas_px) || 36) * 0.42;
      return piezas.map((p, pi) => {
        const dir = p.dir, Smax = p.s_fin;
        const proj = (x, y) => (x - p.entrada[0]) * dir[0] + (y - p.entrada[1]) * dir[1];
        // ----- el aire: un carril por cinta, montado sobre la envolvente del relieve que se ve -----
        const aire = [];
        p.carriles.forEach((c, i) => {
          const cad = c.cadena, n = cad.length, g = cad.map((q) => G(q[0], q[1])), env = new Float32Array(n), z = new Float32Array(n);
          for (let j = 0; j < n; j++) { let m = 0; for (let k = Math.max(0, j - 5); k <= Math.min(n - 1, j + 3); k++) m = Math.max(m, g[k]); env[j] = m; }
          const clr = 1.3 + 0.9 * ctx.hash(pi * 31 + i, 11);
          for (let j = 0; j < n; j++) { let s = 0, w = 0; for (let k = Math.max(0, j - 3); k <= Math.min(n - 1, j + 3); k++) { s += env[k]; w++; } z[j] = s / w + clr; }
          const pts = cad.map((q, j) => ({ v: new THREE.Vector3(q[0], z[j], -q[1]), s: q[2], salto: j === n - 1 }));
          const mat = new THREE.ShaderMaterial({
            uniforms: { ...ctx.uComun(), uAncho: { value: flech }, cHum: { value: acento.clone() }, cCal: { value: calido.clone() },
              uFrente: { value: -1e9 }, uCruce: { value: c.cruce }, uFase: { value: 0 }, uPer: { value: PER * (0.9 + 0.2 * ctx.hash(i, 3)) },
              uAlfa: { value: 0.9 }, uLargo: { value: cad[n - 1][2] } },
            vertexShader: ctx.VERT_CINTA, fragmentShader: FRAG_AIRE, transparent: true, depthWrite: false,
            blending: ES.aditivo ? THREE.AdditiveBlending : THREE.NormalBlending });
          const m = new THREE.Mesh(ctx.geoCinta(pts), mat); m.frustumCulled = false; m.renderOrder = 13; scene.add(m);
          ctx.registrarCinta(mat, flech, 1);
          aire.push({ mat, fase: ctx.hash(i, 5) });
        });
        // ----- lo que se posa: la ladera verde del lado del viento y el valle pardo -----
        const piso = { pos: [], col: [], a: [], s: [], idx: [] };
        const vert = (x, y, c, a, lev) => { piso.pos.push(x, G(x, y) + lev, -y); piso.col.push(c.r, c.g, c.b); piso.a.push(a); piso.s.push(proj(x, y)); return piso.pos.length / 3 - 1; };
        const R = 8, Wb = 13;
        p.crestas.forEach((c) => {
          const pts = ctx.pegar(c.cadena, 1.0, 0).map((q) => [q.v.x, -q.v.z]), n = pts.length, base = piso.pos.length / 3;
          for (let j = 0; j < n; j++) {
            const fin = Math.min(1, Math.min(j, n - 1 - j) / 4);
            for (let r = 0; r <= R; r++) {
              const u = r / R, x = pts[j][0] - dir[0] * Wb * u, y = pts[j][1] - dir[1] * Wb * u;
              const col = verdeOsc.clone().lerp(verde, Math.min(1, u * 1.4)).multiplyScalar(0.92 + 0.16 * ctx.hash(j * 17 + r, 9));
              vert(x, y, col, 0.82 * fin * (1 - u * u), 0.12);
            }
          }
          for (let j = 0; j + 1 < n; j++) for (let r = 0; r < R; r++) {
            const a = base + j * (R + 1) + r, b = a + 1, cc = a + R + 1, d = cc + 1;
            piso.idx.push(a, cc, b, b, cc, d);
          }
        });
        const nVerde = piso.idx.length;
        const V = p.valle, xs = V.filter((_, k) => k % 2 === 0), ys = V.filter((_, k) => k % 2 === 1);
        const x0 = Math.min(...xs) - 2, x1 = Math.max(...xs) + 2, y0 = Math.min(...ys) - 2, y1 = Math.max(...ys) + 2;
        const paso = Math.max(0.6, Math.max(x1 - x0, y1 - y0) / 70), nx = Math.ceil((x1 - x0) / paso) + 1, ny = Math.ceil((y1 - y0) / paso) + 1;
        const pardo = p.tono_valle === "acento" ? acento.clone().multiplyScalar(0.85) : pardoBase;
        const base = piso.pos.length / 3;
        for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
          const x = x0 + i * paso, y = y0 + j * paso, ad = dentro(V, x, y), d = aBorde(V, x, y);
          const a = ad ? 0.78 * ctx.suave(0, 4, d) : 0;
          vert(x, y, pardo.clone().multiplyScalar(0.9 + 0.2 * ctx.hash(i * 977 + j, 13)), a, 0.15);
        }
        for (let j = 0; j + 1 < ny; j++) for (let i = 0; i + 1 < nx; i++) {
          const cx = x0 + (i + 0.5) * paso, cy = y0 + (j + 0.5) * paso;
          if (!dentro(V, cx, cy) && aBorde(V, cx, cy) > paso) continue;
          const a = base + j * nx + i, b = a + 1, cc = a + nx, d = cc + 1;
          piso.idx.push(a, cc, b, b, cc, d);
        }
        const gp = new THREE.BufferGeometry(), F = (a, k) => new THREE.BufferAttribute(new Float32Array(a), k);
        gp.setAttribute("position", F(piso.pos, 3)); gp.setAttribute("color", F(piso.col, 3));
        gp.setAttribute("aA", F(piso.a, 1)); gp.setAttribute("aS", F(piso.s, 1));
        gp.setIndex(piso.pos.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(piso.idx), 1) : new THREE.BufferAttribute(new Uint16Array(piso.idx), 1));
        gp.addGroup(0, nVerde, 0); gp.addGroup(nVerde, piso.idx.length - nVerde, 1);
        const matPiso = (monte, banda) => new THREE.ShaderMaterial({
          uniforms: { ...ctx.uComun(), uFrente: { value: -1e9 }, uAlfa: { value: 1 }, uBanda: { value: banda }, uMonte: { value: monte },
            cMonte: { value: pardo.clone().lerp(verdeOsc, 0.35).multiplyScalar(0.55) } },
          vertexShader: VERT_PISO, fragmentShader: FRAG_PISO(ctx.GLSL_COMUN), transparent: true, depthWrite: false, side: THREE.DoubleSide,
          polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
        const mVerde = matPiso(0, 10), mValle = matPiso(0.75, 22);
        const mp = new THREE.Mesh(gp, [mVerde, mValle]); mp.frustumCulled = false; mp.renderOrder = 6; scene.add(mp);
        // ----- las nubes: grupos de bollos low poly sobre las alturas del lado del viento -----
        const ico = new THREE.IcosahedronGeometry(1, 1).toNonIndexed(), IP = ico.attributes.position.array;
        const nb = { pos: [], col: [], c: [], s: [], f: [] }, lluvias = { pos: [], uv: [], s: [], f: [], idx: [] };
        p.nubes.forEach((q, k) => {
          const [x, y, s, r, llueve] = q, sem = pi * 1000 + k;
          let hmax = 0; for (let a = 0; a < 9; a++) { const an = a * 0.698, rr = a ? 1.6 * r : 0; hmax = Math.max(hmax, G(x + Math.cos(an) * rr, y + Math.sin(an) * rr)); }
          const hb = hmax + 1.1 + 0.6 * ctx.hash(sem, 1), m = 5 + Math.floor(4 * ctx.hash(sem, 2)), fase = ctx.hash(sem, 3);
          const C = [x, hb + 0.9, -y];
          for (let b = 0; b < m; b++) {
            const an = 6.2832 * ctx.hash(sem, 10 + b), rr = r * 0.75 * Math.sqrt(ctx.hash(sem, 20 + b));
            const pr = r * (0.34 + 0.26 * ctx.hash(sem, 30 + b)) * (b === 0 ? 1.3 : 1), vr = Math.min(2.4, pr * 0.62);
            const px = x + Math.cos(an) * rr, py = y + Math.sin(an) * rr, ph = hb + vr * (0.55 + 0.5 * ctx.hash(sem, 40 + b));
            for (let v = 0; v < IP.length; v += 3) {
              const ux = IP[v], uy = IP[v + 1], uz = IP[v + 2];
              nb.pos.push(px + ux * pr, ph + Math.max(uy, -0.45) * vr, -py + uz * pr);
              const f = ctx.sombra(ux, uy, uz) * (0.8 + 0.2 * (uy * 0.5 + 0.5));
              nb.col.push(nube.r * f, nube.g * f, nube.b * f); nb.c.push(C[0], C[1], C[2]); nb.s.push(s); nb.f.push(fase);
            }
          }
          if (!llueve) return;
          // la lluvia: dos cortinas cruzadas desde la base de la nube hasta el suelo
          const g0 = G(x, y) - 0.4;
          for (const [ax, ay] of [[-dir[1], dir[0]], [dir[0], dir[1]]]) {
            const w = r * 1.0, b0 = lluvias.pos.length / 3;
            for (const [u, vv] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
              const sx = x + ax * w * (2 * u - 1), sy = y + ay * w * (2 * u - 1);
              lluvias.pos.push(sx, vv ? hb + 0.3 : Math.min(g0, G(sx, sy) - 0.4), -sy);
              lluvias.uv.push(u, vv); lluvias.s.push(s); lluvias.f.push(fase + (ax > 0 ? 0.5 : 0));
            }
            lluvias.idx.push(b0, b0 + 1, b0 + 2, b0, b0 + 2, b0 + 3);
          }
        });
        let matNube = null, matLluvia = null;
        if (nb.pos.length) {
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", F(nb.pos, 3)); g.setAttribute("color", F(nb.col, 3)); g.setAttribute("aC", F(nb.c, 3));
          g.setAttribute("aS", F(nb.s, 1)); g.setAttribute("aF", F(nb.f, 1));
          matNube = new THREE.ShaderMaterial({ uniforms: { ...ctx.uComun(), uFrente: { value: -1e9 }, uBrillo: { value: 1 } },
            vertexShader: "uniform float uT;\n" + VERT_NUBE,
            fragmentShader: FRAG_NUBE(ctx.GLSL_COMUN) });
          const m = new THREE.Mesh(g, matNube); m.frustumCulled = false; m.renderOrder = 7; scene.add(m);
        }
        if (lluvias.pos.length) {
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", F(lluvias.pos, 3)); g.setAttribute("aUv", F(lluvias.uv, 2));
          g.setAttribute("aS", F(lluvias.s, 1)); g.setAttribute("aF", F(lluvias.f, 1)); g.setIndex(lluvias.idx);
          matLluvia = new THREE.ShaderMaterial({ uniforms: { ...ctx.uComun(), uFrente: { value: -1e9 }, uAlfa: { value: 0.95 }, cLluvia: { value: lluvia } },
            vertexShader: VERT_LLUVIA, fragmentShader: FRAG_LLUVIA(ctx.GLSL_COMUN), transparent: true, depthWrite: false, side: THREE.DoubleSide });
          const m = new THREE.Mesh(g, matLluvia); m.frustumCulled = false; m.renderOrder = 12; scene.add(m);
        }
        // ----- las crestas: un filo delgado siempre; el acento y su halo cuando se nombran -----
        const crestas = p.crestas.map((c, i) => {
          const pts = ctx.pegar(c.cadena, 0.6, 0.35);
          for (const q of pts) q.v.y = SV(q.v.x, -q.v.z) + 0.45;
          return { i, filo: ctx.cinta(pts, COL.secundario, 2.2, 0.6, 10), halo: ctx.cinta(pts, COL.acento, 16, 0, 9, { oculta: false }),
            nucleo: ctx.cinta(pts, COL.acento, 4.4, 0, 11) };
        });
        // ----- el reloj del frente: corre_desde/corre_hasta, o el primer «resaltar» de toda la pieza -----
        const evs = (ctx.M.eventos || []).filter((e) => e.tipo === "resaltar" && e.pieza === p.id);
        const todo = evs.filter((e) => e.indice === undefined || e.indice === null).sort((a, b) => a.t - b.t)[0];
        let t0 = 0.6, t1 = 5.6;
        if (p.corre_desde !== undefined && p.corre_desde !== null) { t0 = +p.corre_desde; t1 = p.corre_hasta != null ? +p.corre_hasta : t0 + 5; }
        else if (todo) { t0 = todo.t; t1 = p.corre_hasta != null ? +p.corre_hasta : t0 + Math.max(3, todo.dur || 0); }
        if (!(t1 > t0)) t1 = t0 + 3;
        const prenden = evs.filter((e) => e.indice !== undefined && e.indice !== null).map((e) => ({ i: e.indice, t: e.t }));
        return { p, aire, mVerde, mValle, matNube, matLluvia, crestas, t0, t1, Smax, prenden, lleno: p.estado_inicial === "lleno" };
      });
    },
    en(t, lista, ctx) {
      const { clamp, suave, ES } = ctx;
      for (const o of lista) {
        const b = ctx.cuadro.brillo[o.p.id] || 1, el = (ctx.cuadro.elementos || {})[o.p.id] || [];
        const r = clamp((t - o.t0) / (o.t1 - o.t0), 0, 1);
        const sF = o.lleno ? 1e6 : (t < o.t0 ? -1e9 : -4 + (o.Smax + 26) * r);
        const viva = 1 + 0.3 * (b - 1);
        for (const a of o.aire) {
          const U = a.mat.uniforms;
          U.uFrente.value = sF; U.uFase.value = t * VEL + a.fase;
          U.uAlfa.value = clamp((ES.aditivo ? 0.8 : 0.92) * viva, 0, 1);
        }
        o.mVerde.uniforms.uFrente.value = sF; o.mValle.uniforms.uFrente.value = sF;
        if (o.matNube) { o.matNube.uniforms.uFrente.value = sF; o.matNube.uniforms.uBrillo.value = viva; }
        if (o.matLluvia) o.matLluvia.uniforms.uFrente.value = sF;
        for (const c of o.crestas) {
          let on = 0;
          for (const e of o.prenden) if (e.i === c.i) on = Math.max(on, suave(e.t, e.t + 0.35, t));
          let pulso = 0; for (const e of el) if (e.i === c.i) pulso = Math.max(pulso, e.k);
          if (b > 1) on = Math.max(on, clamp((b - 1) / 0.7, 0, 1));
          c.nucleo.mat.uniforms.uAlfa.value = clamp(on, 0, 1);
          c.halo.mat.uniforms.uAlfa.value = clamp(0.16 * on + 0.3 * pulso, 0, 0.6) * (ES.aditivo ? 1.4 : 1);
          c.filo.mat.uniforms.uAlfa.value = 0.6 * (1 - 0.7 * on);
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
