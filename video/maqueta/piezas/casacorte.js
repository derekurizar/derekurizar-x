// Pieza «casacorte» (ficha: casacorte.json; reglas: scripts/maqueta_tipos/casacorte.py; m461): la casa de dos aguas de la
// saga /pueblo-100 (la misma de piezas/pueblo.js: 8 × 7 m, muros a 3 m, cumbrera a 5.4 m) CORTADA por la mitad, de frente:
// se ve adentro. Un fogón abierto en el piso (tres piedras, leña, brasas, la olla) y el HUMO, que sube en una columna
// delgada y SE QUEDA bajo el techo: una capa que llena el triángulo de la cubierta y baja hasta la altura de la cabeza.
// Para la escena «el humo se queda dentro»: desde fuera (el evento `cocinas`) el humo sale por encima del techo y dice
// lo contrario. Sin gente, sin material declarado (los muros son un gris de muro, la cubierta el tono del techo): no
// afirma de qué es la casa ni cuánto humo hay.
//
// Marco local (metros × `tamano`): f hacia `rumbo` (del fondo de la casa hacia el CORTE, que queda en f = 0), l a su
// izquierda (a lo largo de la fachada cortada), h sobre el suelo del mundo.
// EL HUMO: su NIVEL (0–1: hasta dónde baja la capa desde la cumbrera; 0 = un hilo arriba, 1 = hasta 1.8 m) es el parámetro
// `humo`; un evento lo mueve con la fase «humo» (ctx.fase(id, "humo"), p. ej. el evento genérico `fase`) y LA FASE MANDA:
// si un evento la escribió en este cuadro vale lo escrito, aunque sea menor que el parámetro (el humo puede bajar y
// subir); sin evento, el humo queda quieto a su nivel base, visible desde el cuadro cero. Las bocanadas derivan despacio
// dentro del volumen y la columna sube del fogón: todo función de t (seek puro; el azar es ctx.hash).
// Sin colores escritos; sin texto ni cifras en el 3D. De noche las brasas alumbran.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const SRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
  // la casa de la saga (objeto casa + la cubierta de pueblo.js), en metros
  const ANCHO = 7.0, FONDO = 4.0, MURO = 3.0, CUMBRE = 5.4, ALERO = 3.97, GM = 0.24, GT = 0.16;
  const H_ALERO = 2.95, VUELO = 0.42;                 // el alero baja un poco del muro y el techo vuela atrás
  const Y_BAJO = 1.8;                                 // hasta dónde baja la capa de humo con nivel 1 (la altura de la cabeza)
  const NCAPA = 240, NCOL = 18;
  const FOGON = [-2.1, -1.35];                        // dónde está el fogón (f, l)
  const cl01 = (x) => Math.min(1, Math.max(0, x));
  const liso = (a, b, x) => { const v = cl01((x - a) / ((b - a) || 1e-9)); return v * v * (3 - 2 * v); };
  // el medio ancho libre del interior a la altura h (bajo la cubierta se cierra hacia la cumbrera)
  const medio = (h) => (h <= MURO ? ANCHO / 2 - GM : Math.max(0, (ANCHO / 2 - GM) * (CUMBRE - 0.12 - h) / (CUMBRE - 0.12 - MURO)));

  MAQ.PIEZAS.casacorte = {
    orden: 8,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, lin, COL, ES, scene, metros, hash } = ctx;
      const noche = !!ES.noche;
      // ---- colores (del estilo)
      const cMuro = tonos.muro.clone(), cMuroIn = tonos.muro.clone().lerp(tonos.linea, 0.16), cCorte = tonos.muro.clone().lerp(lin(COL.luz), 0.45);
      const cTecho = tonos.techo.clone(), cTechoIn = tonos.techo.clone().lerp(tonos.linea, 0.45), cCorteT = tonos.techo.clone().lerp(lin(COL.luz), 0.35);
      const cPiso = tonos.suelo.clone().lerp(tonos.arena, 0.5), cPisoB = cPiso.clone().lerp(tonos.linea, 0.3);
      const cMadera = tonos.techo.clone().lerp(tonos.linea, 0.45), cPiedra = tonos.muro.clone().lerp(tonos.linea, 0.55);
      const cBarro = tonos.techo.clone().lerp(tonos.arena, 0.35).lerp(tonos.linea, 0.2), cTizne = tonos.linea.clone().lerp(tonos.muro, 0.18);
      const cBrasa = lin(COL.luces).lerp(tonos.acento, 0.35), cPetate = tonos.arena.clone().lerp(tonos.secundario, 0.2);
      // el humo, más oscuro que el de fuera (`cocinas`): adentro se lee contra el muro claro; de noche, apagado
      const cHumo = lin(COL.costa).lerp(tonos.linea, noche ? 0.55 : 0.74).multiplyScalar(noche ? 0.5 : 1), cLuz = lin(COL.luces);

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K, r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const base = ctx.suelo(p.x, p.y);
        const W = (f, l) => [p.x + (f * ux - l * uy) * M, p.y + (f * uy + l * ux) * M];
        const P3 = (f, l, h) => { const [x, y] = W(f, l); return [x, base + h * M, -y]; };
        const hz = (i, k) => hash(i + 911 * (np + 1) + (p.semilla || 1) * 53, k);
        // ---- geometría: caras con su luz (la normal local → la del mundo)
        const A = malla.nueva(), B = malla.nueva();       // A: lo opaco; B: las brasas (se avivan de noche)
        const cara = (acc, pts, col, k = 1) => {
          const q = pts.map((v) => P3(v[0], v[1], v[2]));
          const e1 = [q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]], e2 = [q[2][0] - q[0][0], q[2][1] - q[0][1], q[2][2] - q[0][2]];
          let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
          const L = Math.hypot(n[0], n[1], n[2]) || 1; n = n.map((v) => v / L);
          const s = sombra(n[0], n[1], n[2]) * k, b0 = acc.pos.length / 3;
          for (const v of q) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * s, col.g * s, col.b * s); }
          for (let i = 1; i + 1 < q.length; i++) acc.idx.push(b0, b0 + i, b0 + i + 1);
        };
        // una caja local con sus seis caras hacia afuera; `frente` = otro color para la cara que da al corte (f1)
        const caja = (acc, f0, f1, l0, l1, h0, h1, col, frente, k) => {
          cara(acc, [[f1, l0, h0], [f1, l1, h0], [f1, l1, h1], [f1, l0, h1]], frente || col, k);
          cara(acc, [[f0, l1, h0], [f0, l0, h0], [f0, l0, h1], [f0, l1, h1]], col, k);
          cara(acc, [[f0, l0, h0], [f1, l0, h0], [f1, l0, h1], [f0, l0, h1]], col, k);
          cara(acc, [[f1, l1, h0], [f0, l1, h0], [f0, l1, h1], [f1, l1, h1]], col, k);
          cara(acc, [[f0, l0, h1], [f1, l0, h1], [f1, l1, h1], [f0, l1, h1]], col, k);
          cara(acc, [[f0, l1, h0], [f1, l1, h0], [f1, l0, h0], [f0, l0, h0]], col, k);
        };
        const HW = ANCHO / 2, F0 = -FONDO;
        // el piso de tierra apisonada (sale un poco al frente: el umbral del corte) y su canto
        caja(A, F0 - 0.5, 0.9, -HW - 0.9, HW + 0.9, -0.02, 0.1, cPiso, cPisoB);
        // los muros de los costados (cortados: su cara del frente, clara) y el del fondo con su hastial
        for (const sgn of [-1, 1]) {
          const l0 = sgn * HW - (sgn > 0 ? GM : 0), l1 = l0 + GM;
          caja(A, F0, 0, l0, l1, 0.1, MURO, sgn > 0 ? cMuro : cMuroIn, cCorte);
          caja(A, F0, 0.02, l0 - 0.04, l1 + 0.04, 0.1, 0.42, cMuroIn, cCorte);             // el zócalo
        }
        caja(A, F0, F0 + GM, -HW + GM, HW - GM, 0.1, MURO, cMuroIn);
        cara(A, [[F0 + GM, -HW + GM, MURO], [F0 + GM, HW - GM, MURO], [F0 + GM, 0, CUMBRE - 0.14]], cMuroIn.clone().lerp(cTizne, 0.3));     // el hastial, por dentro (tiznado)
        cara(A, [[F0, HW - GM, MURO], [F0, -HW + GM, MURO], [F0, 0, CUMBRE - 0.14]], cMuro);                        // y por fuera
        // una ventana chica en el fondo (el hueco oscuro y su marco) y la repisa
        caja(A, F0 + GM, F0 + GM + 0.03, 1.2, 2.1, 1.35, 2.15, cTizne);
        caja(A, F0 + GM, F0 + GM + 0.07, 1.12, 2.18, 1.27, 1.35, cMadera); caja(A, F0 + GM, F0 + GM + 0.07, 1.12, 2.18, 2.15, 2.23, cMadera);
        caja(A, F0 + GM, F0 + GM + 0.34, -2.9, -0.9, 1.5, 1.56, cMadera);
        for (let i = 0; i < 4; i++) { const l = -2.7 + i * 0.5 + 0.1 * hz(i, 3), hh = 0.2 + 0.16 * hz(i, 4);
          caja(A, F0 + GM + 0.08, F0 + GM + 0.26, l, l + 0.2, 1.56, 1.56 + hh, i % 2 ? cBarro : cPiedra); }
        // la cubierta: dos faldones (por fuera el tono del techo, por dentro tiznado), su canto cortado y la cumbrera
        const TF0 = F0 - VUELO, yA = H_ALERO, yC = CUMBRE;
        for (const sgn of [-1, 1]) {
          const a = [sgn * ALERO, yA], c = [0, yC], nx = (yC - yA), ny = ALERO, nn = Math.hypot(nx, ny);
          const ox = sgn * nx / nn * GT, oy = ny / nn * GT;                       // el grosor, hacia afuera
          const ext = (f) => [[f, a[0] + ox, a[1] + oy], [f, c[0] + ox * 0.2, c[1] + oy]], int = (f) => [[f, a[0], a[1]], [f, c[0], c[1]]];
          const e0 = ext(TF0), e1 = ext(0), i0 = int(TF0), i1 = int(0);
          if (sgn > 0) { cara(A, [e0[0], e0[1], e1[1], e1[0]], cTecho); cara(A, [i0[1], i0[0], i1[0], i1[1]], cTechoIn); }
          else { cara(A, [e0[1], e0[0], e1[0], e1[1]], cTecho); cara(A, [i0[0], i0[1], i1[1], i1[0]], cTechoIn); }
          cara(A, sgn > 0 ? [i1[0], i1[1], e1[1], e1[0]] : [i1[1], i1[0], e1[0], e1[1]], cCorteT);            // el canto del corte
          cara(A, sgn > 0 ? [i0[1], i0[0], e0[0], e0[1]] : [i0[0], i0[1], e0[1], e0[0]], cTechoIn);          // el de atrás
          cara(A, sgn > 0 ? [i0[0], i1[0], e1[0], e0[0]] : [i1[0], i0[0], e0[0], e1[0]], cTechoIn);          // la orilla del alero
          // tres costaneras por dentro, tiznadas
          for (let j = 1; j <= 3; j++) { const u = j / 4, l = a[0] + (c[0] - a[0]) * u, h = a[1] + (c[1] - a[1]) * u - 0.1;
            caja(A, F0 + GM, 0, l - 0.05, l + 0.05, h - 0.06, h + 0.05, cTizne, cCorteT); }
        }
        caja(A, TF0 - 0.02, 0, -0.14, 0.14, yC + 0.02, yC + GT + 0.1, cTecho.clone().multiplyScalar(0.62), cCorteT);   // la cumbrera
        caja(A, F0 + GM, 0, -0.07, 0.07, yC - 0.3, yC - 0.14, cTizne, cCorteT);                                           // la viga de cumbrera
        // el tirante (una viga de muro a muro, a 3 m) con su tizne
        caja(A, -1.6, -1.44, -HW + GM, HW - GM, MURO - 0.16, MURO, cTizne);
        // ---- el fogón abierto: tres piedras, leña en estrella, las brasas y la olla; la mancha de tizne en el piso
        const [gf, gl] = FOGON, FG = p.fogon !== false;
        caja(A, gf - 0.75, gf + 0.75, gl - 0.75, gl + 0.75, 0.1, 0.115, cTizne.clone().lerp(cPiso, 0.45));
        for (let i = 0; i < 3; i++) { const a = TAU * (i / 3) + 0.5, f = gf + 0.36 * Math.cos(a), l = gl + 0.36 * Math.sin(a), s = 0.15 + 0.03 * hz(i, 7);
          caja(A, f - s, f + s, l - s, l + s, 0.11, 0.36 + 0.05 * hz(i, 8), cPiedra, null, 0.9 + 0.2 * hz(i, 9)); }
        for (let i = 0; i < 5; i++) { const a = TAU * (i / 5) + 0.2, f0 = gf + 0.12 * Math.cos(a), l0 = gl + 0.12 * Math.sin(a), f1 = gf + 0.95 * Math.cos(a), l1 = gl + 0.95 * Math.sin(a);
          const nf = -Math.sin(a) * 0.045, nl = Math.cos(a) * 0.045;
          cara(A, [[f0 - nf, l0 - nl, 0.2], [f1 - nf, l1 - nl, 0.13], [f1 + nf, l1 + nl, 0.13], [f0 + nf, l0 + nl, 0.2]], cMadera);
          cara(A, [[f0 - nf, l0 - nl, 0.2], [f0 - nf, l0 - nl, 0.11], [f1 - nf, l1 - nl, 0.11], [f1 - nf, l1 - nl, 0.13]], cMadera.clone().multiplyScalar(0.8));
          cara(A, [[f1 + nf, l1 + nl, 0.13], [f1 + nf, l1 + nl, 0.11], [f0 + nf, l0 + nl, 0.11], [f0 + nf, l0 + nl, 0.2]], cMadera.clone().multiplyScalar(0.8)); }
        if (FG) caja(B, gf - 0.2, gf + 0.2, gl - 0.2, gl + 0.2, 0.11, 0.22, cBrasa);
        // la olla de barro sobre las piedras (un prisma de ocho lados, panzona) con su tizne abajo
        const NO = 10, olla = [[0.2, 0.38], [0.3, 0.5], [0.31, 0.64], [0.24, 0.78], [0.2, 0.82]];
        for (let i = 0; i + 1 < olla.length; i++) for (let j = 0; j < NO; j++) {
          const a0 = TAU * j / NO, a1 = TAU * (j + 1) / NO, [r0, h0] = olla[i], [r1, h1] = olla[i + 1];
          cara(A, [[gf + r0 * Math.cos(a0), gl + r0 * Math.sin(a0), h0], [gf + r0 * Math.cos(a1), gl + r0 * Math.sin(a1), h0],
            [gf + r1 * Math.cos(a1), gl + r1 * Math.sin(a1), h1], [gf + r1 * Math.cos(a0), gl + r1 * Math.sin(a0), h1]], i === 0 ? cTizne : cBarro);
        }
        // ---- lo demás del cuarto (genérico): el tapesco con su petate, un banco bajo, la carga de leña junto al muro
        if (p.muebles !== false) {
          caja(A, -3.5, -1.5, 1.7, 3.0, 0.42, 0.5, cMadera); caja(A, -3.48, -1.52, 1.72, 2.98, 0.5, 0.54, cPetate);
          for (const [f, l] of [[-3.45, 1.75], [-3.45, 2.95], [-1.55, 1.75], [-1.55, 2.95]]) caja(A, f - 0.05, f + 0.05, l - 0.05, l + 0.05, 0.1, 0.42, cMadera);
          caja(A, -0.95, -0.55, -0.4, 0.5, 0.36, 0.42, cMadera); caja(A, -0.9, -0.84, -0.35, -0.29, 0.1, 0.36, cMadera); caja(A, -0.66, -0.6, 0.39, 0.45, 0.1, 0.36, cMadera);
          for (let i = 0; i < 7; i++) { const l = -3.1 + 0.07 * hz(i, 12), f = -3.6 + 0.16 * (i % 4), h = 0.1 + 0.14 * Math.floor(i / 4);
            caja(A, f, f + 0.13, l, l + 0.9 + 0.2 * hz(i, 13), h, h + 0.13, cMadera, null, 0.85 + 0.25 * hz(i, 14)); }
        }
        const mat = malla.material({ textura: 0.35 }); mat.side = THREE.DoubleSide; malla.poner(A, mat, 3);
        const matB = malla.material({}); matB.side = THREE.DoubleSide; matB.uniforms.uBrillo.value = noche ? 2.2 : 1.25;
        const mB = FG ? malla.poner(B, matB, 4) : null;

        // ---- el humo: bocanadas blandas (la capa bajo el techo y la columna del fogón); posiciones y alfa por cuadro
        const N = NCAPA + (FG ? NCOL : 0);
        const g = new THREE.BufferGeometry(), pos = new Float32Array(N * 3), aA = new Float32Array(N), aT = new Float32Array(N);
        g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aA", new THREE.BufferAttribute(aA, 1)); g.setAttribute("aT", new THREE.BufferAttribute(aT, 1));
        const capa = [];
        for (let i = 0; i < NCAPA; i++) {
          const h = CUMBRE - 0.75 - (CUMBRE - 0.75 - Y_BAJO) * Math.pow(hz(i, 21), 1.35), hw = Math.max(0.05, medio(h) - 0.45);   // nada asoma sobre la cumbrera
          capa.push({ h, l: (2 * hz(i, 22) - 1) * hw, f: -0.3 - (FONDO - 0.75) * hz(i, 23), a1: TAU * hz(i, 24), a2: TAU * hz(i, 25), a3: TAU * hz(i, 26), hw });
          aT[i] = (1.25 + 0.9 * hz(i, 27)) * (0.42 + 0.68 * cl01((CUMBRE - h) / 2.4));
        }
        for (let i = 0; i < (FG ? NCOL : 0); i++) aT[NCAPA + i] = 0.55 + 0.25 * hz(i, 31);
        const uPx = { value: 1 }, uM = { value: M };
        const matH = new THREE.ShaderMaterial({ uniforms: { uPx, uM, cA: { value: cHumo.clone() }, uK: { value: noche ? 0.2 : 0.3 } }, transparent: true, depthWrite: false,
          vertexShader: "uniform float uPx, uM; attribute float aA, aT; varying float vA; void main(){ vA = aA; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
            " gl_PointSize = aA > 0.003 ? clamp(aT * uM * uPx / max(1e-3, -mv.z), 2.0, 220.0) : 0.0; }",
          fragmentShader: SRGB + "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;" +
            " float a = uK * vA * exp(-r * r * 2.4); if (a < 0.003) discard; gl_FragColor = vec4(srgb(cA), a); }" });
        const humo = new THREE.Points(g, matH); humo.frustumCulled = false; humo.renderOrder = 9; scene.add(humo);
        // el velo en el plano del corte: del nivel del humo a la cumbrera (así la capa se lee también de frente)
        const V = { pos: [], h: [], idx: [] }, NV = 14, vf = -0.04;
        for (let j = 0; j <= NV; j++) { const h = Y_BAJO - 0.4 + (CUMBRE - 0.14 - (Y_BAJO - 0.4)) * j / NV, hw = medio(Math.min(h, CUMBRE - 0.16));
          for (const l of [-hw, hw]) { const q = P3(vf, l, h); V.pos.push(q[0], q[1], q[2]); V.h.push(h); }
          if (j < NV) { const b = 2 * j; V.idx.push(b, b + 1, b + 3, b, b + 3, b + 2); } }
        const gV = new THREE.BufferGeometry(); gV.setAttribute("position", new THREE.BufferAttribute(new Float32Array(V.pos), 3)); gV.setAttribute("aH", new THREE.BufferAttribute(new Float32Array(V.h), 1)); gV.setIndex(V.idx);
        const matV = new THREE.ShaderMaterial({ uniforms: { cA: { value: cHumo.clone() }, uYb: { value: CUMBRE }, uK: { value: noche ? 0.4 : 0.55 }, uT: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
          vertexShader: "attribute float aH; varying float vH; varying vec3 vP; void main(){ vH = aH; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader: SRGB + "uniform vec3 cA; uniform float uYb, uK, uT; varying float vH; varying vec3 vP; void main(){" +
            " float w = 0.5 + 0.5 * sin(vP.x * 2.1 + uT * 0.31) * sin(vP.y * 1.7 - uT * 0.23 + vP.z);" +
            " float a = uK * smoothstep(uYb - 0.25, uYb + 1.3, vH + 0.25 * (w - 0.5)) * (0.78 + 0.22 * w); if (a < 0.004) discard; gl_FragColor = vec4(srgb(cA), a); }" });
        const velo = new THREE.Mesh(gV, matV); velo.frustumCulled = false; velo.renderOrder = 8; scene.add(velo);
        // de noche, el resplandor de las brasas (dos puntos que titilan)
        let brasa = null;
        if (noche && FG) {
          const gb = new THREE.BufferGeometry(), q = P3(gf, gl, 0.3);
          gb.setAttribute("position", new THREE.BufferAttribute(new Float32Array([q[0], q[1], q[2], q[0], q[1], q[2]]), 3));
          gb.setAttribute("aA", new THREE.BufferAttribute(new Float32Array([1, 0.5]), 1)); gb.setAttribute("aT", new THREE.BufferAttribute(new Float32Array([1.3, 3.2]), 1));
          const mb = new THREE.ShaderMaterial({ uniforms: { uPx, uM, cA: { value: cLuz.clone() }, uK: { value: 0.4 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: matH.vertexShader, fragmentShader: SRGB + "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;" +
              " float a = uK * vA * (exp(-r * r * 4.0) + 0.5 * exp(-r * r * 26.0)); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          brasa = new THREE.Points(gb, mb); brasa.frustumCulled = false; brasa.renderOrder = 10; scene.add(brasa);
        }
        return { id: p.id, p, M, P3, hz, capa, g, pos, aA, uPx, matH, matV, matB, mB, brasa, FG, mats: [mat], noche, gf, gl };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const p = s.p, b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) m.uniforms.uBrillo.value = 1 + 0.25 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        // ---- el nivel del humo: el parámetro; si un evento escribió la fase «humo» en este cuadro, la fase manda
        let nivel = p.humo == null ? 0.6 : p.humo;
        const F = ctx.cuadro.fases && ctx.cuadro.fases[s.id];
        if (F && "humo" in F) nivel = F.humo;
        nivel = clamp(nivel, 0, 1);
        const yb = CUMBRE - 0.25 - (CUMBRE - 0.25 - Y_BAJO) * nivel;        // hasta dónde baja la capa (m)
        const dens = 0.35 + 0.65 * nivel;
        for (let i = 0; i < NCAPA; i++) {
          const c = s.capa[i];
          const l = c.l + 0.3 * Math.min(1, c.hw) * Math.sin(0.21 * t + c.a1), h = c.h + 0.1 * Math.sin(0.17 * t + c.a2), f = c.f + 0.22 * Math.sin(0.13 * t + c.a3);
          const q = s.P3(f, l, h);
          s.pos[3 * i] = q[0]; s.pos[3 * i + 1] = q[1]; s.pos[3 * i + 2] = q[2];
          s.aA[i] = dens * liso(yb - 0.1, yb + 0.55, c.h);
        }
        if (s.FG) for (let i = 0; i < NCOL; i++) {
          // la columna: sube del fogón hasta la capa, se mece y se abre; nace y se deshace sin saltos
          const per = 3.6 + 1.2 * s.hz(i, 32), a = (t / per + i / NCOL + s.hz(i, 33)) % 1, tope = Math.max(2.4, yb + 0.5);
          const h = 0.85 + a * (tope - 0.85), sw = 0.22 * a * Math.sin(TAU * (s.hz(i, 34) + 0.9 * a) + 0.4 * t);
          const q = s.P3(s.gf + 0.12 * a * Math.cos(TAU * s.hz(i, 35)), s.gl + sw, h), n = NCAPA + i;
          s.pos[3 * n] = q[0]; s.pos[3 * n + 1] = q[1]; s.pos[3 * n + 2] = q[2];
          s.aA[n] = 1.5 * Math.pow(Math.sin(Math.PI * a), 0.7) * (0.6 + 0.4 * nivel);
        }
        s.g.attributes.position.needsUpdate = true; s.g.attributes.aA.needsUpdate = true;
        s.matV.uniforms.uYb.value = yb; s.matV.uniforms.uT.value = t;
        s.matV.uniforms.uK.value = (s.noche ? 0.4 : 0.55) * (0.25 + 0.75 * nivel);
        // las brasas laten
        if (s.mB) s.matB.uniforms.uBrillo.value = (s.noche ? 2.2 : 1.25) * (0.86 + 0.1 * Math.sin(t * 6.1) + 0.06 * Math.sin(t * 11.3 + 1.0));
        if (s.brasa) s.brasa.material.uniforms.uK.value = 0.4 * (0.8 + 0.14 * Math.sin(t * 7.3) + 0.1 * Math.sin(t * 12.9 + 2.0));
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
