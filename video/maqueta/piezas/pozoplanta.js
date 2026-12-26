// Pieza «pozoplanta» (ficha: pozoplanta.json; reglas: scripts/maqueta_tipos/pozoplanta.py): una planta industrial GENÉRICA
// en marcha sobre un bloque de terreno cortado de frente, con UN pozo mecánico abierto por la mitad. u: hacia `rumbo`; v: a su
// izquierda; la CARA del corte es v = −WV y el eje del pozo está en ella (u = 0). METROS × K; z = altura sobre el patio (el
// patio queda D sobre el suelo del mundo).
// - EL CORTE (shader): suelo, arcilla, grava (el acuífero), roca con fracturas y roca maciza; el agua llena los poros hasta el
//   nivel, que baja un poco más junto al pozo. Donde estuvo el agua queda una franja húmeda y una raya de guiones.
// - EL POZO (agrandado, no a escala): sello de cemento, empaque de grava, tubo de revestimiento con dos filtros, columna, cable
//   y bomba sumergible (camisa, rejilla de entrada, motor). `nivel` 0 = 3.5 m encima de la bomba: nunca la descubre.
// - LAS FASES (ctx.fase(id, …), o `<fase>_desde` + `fase_s`, o su valor fijo): «bajar» (de `nivel` a `nivel_final`), «medir» (la
//   sonda baja hasta el agua y su lámpara enciende), «subir» (los pulsos suben: con 0.8 llegan al medidor; con 1, al tanque).
// - CON VIDA sin fases: vapor en la chimenea, extractores que giran, un montacargas que va y viene, la gente.
// Sin colores escritos, sin texto. Seek puro. L, WV, D, CONO, zNivel y los sitios viven también en el .py.
(function (MAQ) {
  const L = 130, WV = 30, D = 56, TAU = 2 * Math.PI, CONO = 3.2, RB = 2.1, RT = 1.3, RE = 1.46, FP = -52, FT = -51, ZB = -41.5;
  const FILTROS = [[-29, -20], [-38.5, -33]], ZT = 1.5, VT = -25.5, UM = 9, VC = -WV;
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const mix = (a, b, k) => a + (b - a) * k;
  const zNivel = (n) => -38 + 24 * n;                                   // el agua dentro del pozo
  const cono = (u) => CONO * (1 - Math.exp(-Math.abs(u) / 16));         // cuánto más alta está lejos de él
  // la tubería: de la bomba a la boca, al medidor y al tanque
  const RUTA = [[0, VC, ZB], [0, VC, ZT], [0, VT, ZT], [36, VT, ZT], [36, -20.8, ZT]];
  const S_MED = (ZT - ZB) + (VT - VC) + UM, S_FIN = (ZT - ZB) + (VT - VC) + 36 + (-20.8 - VT);
  MAQ.POZOPLANTA = { L, WV, D, ZB, FILTROS, RUTA, S_MED, S_FIN, zNivel, cono, piezas: {} };

  MAQ.PIEZAS.pozoplanta = {
    orden: 74,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp, uComun, GLSL_COMUN } = ctx;
      MAQ.POZOPLANTA.piezas = {};
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario), noche = !!ES.noche, osc = ES.modo === 1 || ES.modo === 4 || noche;
      const k_ = (c, k) => c.clone().multiplyScalar(k), m_ = (a, b, k) => a.clone().lerp(b, k);
      const cAc = C("acento"), cLuz = C("luces"), cTierra = m_(C("tierra_media"), tonos.arena, 0.25);
      const cMuro = m_(tonos.muro, tonos.linea, 0.15), cMuro2 = m_(tonos.muro, tonos.secundario, 0.35), cZoc = m_(tonos.pavimento, tonos.asfalto, 0.35);
      const cTecho = m_(tonos.linea, tonos.secundario, 0.35), cTecho2 = m_(tonos.techo, tonos.linea, 0.35), cAcero = m_(tonos.linea, tonos.pavimento, 0.35), cOsc = k_(m_(tonos.asfalto, tonos.linea, 0.15), 0.7);
      const cConc = m_(tonos.pavimento, tonos.muro, 0.4), cPatio = m_(tonos.pavimento, tonos.arena, 0.15), cCalle = tonos.calle || tonos.asfalto, cPasto = m_(tonos.campo, tonos.verde, 0.45);
      const cVid = noche ? m_(cLuz, C("costa"), 0.15) : k_(m_(tonos.agua, tonos.linea, 0.45), 0.7), cMad = m_(C("tierra_alta"), tonos.arena, 0.4);
      const cAgua = k_(m_(tonos.agua, C("costa"), osc ? 0.3 : 0.08), osc ? 1.25 : 0.95), cBri = m_(C("costa"), cLuz, 0.25);
      const oct = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array, V = (c) => ({ value: c.clone() });
      const cara = (acc, P, col, ref) => {
        const [A, B, , Q] = P, e = [0, 1, 2].map((i) => B[i] - A[i]), f = [0, 1, 2].map((i) => Q[i] - A[i]);
        let n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const l = Math.hypot(...n) || 1; n = n.map((x) => x / l);
        if (n[0] * ref[0] + n[1] * ref[1] + n[2] * ref[2] < 0) n = n.map((x) => -x);
        const s = sombra(...n), q = acc.pos.length / 3;
        for (const p of P) { acc.pos.push(...p); acc.col.push(col.r * s, col.g * s, col.b * s); }
        acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
      };
      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K, r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r), y0 = ctx.suelo(p.x, p.y);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M], Dd = (a, b) => [a * ux - b * uy, a * uy + b * ux];
        const E = (u, v, z) => { const [x, y] = W(u, v); return [x, y0 + (D + z) * M, -y]; };
        const dir = (a, b, c) => [a * ux - b * uy, c, -(a * uy + b * ux)];
        const mats = [], sub = [], poner = (acc, op, orden) => { if (!acc.idx.length) return null; const m = malla.poner(acc, malla.material(op || {}), orden); mats.push(m.material); return m; };
        // ---- las formas, en (u, v, z); F: cómo pasa un punto local a la escena (E, o alrededor de un origen propio)
        const Ea = E, Eo = (u, v, z) => dir(u * M, v * M, z * M), El = (u, v, z) => [u * M, z * M, -v * M];
        const quad = (a, P, col, n, F = Ea) => cara(a, P.map((q) => F(...q)), col, F === El ? [n[0], n[2], -n[1]] : dir(...n));
        const caja = (a, u0, u1, v0, v1, z0, z1, col, tapa, F) => {
          quad(a, [[u0, v0, z1], [u1, v0, z1], [u1, v1, z1], [u0, v1, z1]], tapa || col, [0, 0, 1], F); quad(a, [[u0, v0, z0], [u1, v0, z0], [u1, v0, z1], [u0, v0, z1]], col, [0, -1, 0], F);
          quad(a, [[u0, v1, z0], [u1, v1, z0], [u1, v1, z1], [u0, v1, z1]], col, [0, 1, 0], F); quad(a, [[u0, v0, z0], [u0, v1, z0], [u0, v1, z1], [u0, v0, z1]], col, [-1, 0, 0], F); quad(a, [[u1, v0, z0], [u1, v1, z0], [u1, v1, z1], [u1, v0, z1]], col, [1, 0, 0], F);
          if (z0 > 0.4 || F) quad(a, [[u0, v0, z0], [u1, v0, z0], [u1, v1, z0], [u0, v1, z0]], col, [0, 0, -1], F); };
        const tubo = (a, A, B, ra, col, n = 12, rb = ra, tapa = true, F = Ea) => { const d = [0, 1, 2].map((i) => B[i] - A[i]), l = Math.hypot(...d) || 1, w = d.map((x) => x / l);
          const p1 = Math.abs(w[2]) < 0.9 ? [w[1], -w[0], 0] : [1, 0, 0], l1 = Math.hypot(...p1), e1 = p1.map((x) => x / l1), e2 = [w[1] * e1[2] - w[2] * e1[1], w[2] * e1[0] - w[0] * e1[2], w[0] * e1[1] - w[1] * e1[0]];
          const o = (i) => [0, 1, 2].map((j) => e1[j] * Math.cos(TAU * i / n) + e2[j] * Math.sin(TAU * i / n)), S = (P, q, rr) => P.map((x, j) => x + q[j] * rr);
          for (let i = 0; i < n; i++) { const q0 = o(i), q1 = o(i + 1); quad(a, [S(A, q0, ra), S(A, q1, ra), S(B, q1, rb), S(B, q0, rb)], col, o(i + 0.5), F);
            if (tapa) { quad(a, [B, S(B, q0, rb), S(B, q1, rb), B].slice(0, 4).map((x, j) => (j === 3 ? S(B, q1, rb) : x)), col, w, F); quad(a, [A, S(A, q0, ra), S(A, q1, ra), S(A, q1, ra)], col, w.map((x) => -x), F); } } };
        const gema = (a, u, v, z, ru, rv, rz, col, i, rug = 0.25) => { for (let k = 0; k < oct.length; k += 9) { const P = [0, 3, 6].map((o) => { const x = oct[k + o], y = oct[k + o + 1], w = oct[k + o + 2], f = 1 + rug * (hz(Math.round((x * 31 + y * 57 + w * 83) * 40) + i * 17, 5) - 0.5); return [u + x * ru * f, v + w * rv * f, z + y * rz * f]; });
            quad(a, [P[0], P[1], P[2], P[2]], k_(col, 0.88 + 0.24 * hz(k + i, 6)), [oct[k] + oct[k + 3] + oct[k + 6], oct[k + 2] + oct[k + 5] + oct[k + 8], oct[k + 1] + oct[k + 4] + oct[k + 7]]); } };
        const suelo = malla.nueva(), pint = malla.nueva(), obra = malla.nueva(), eq = malla.nueva(), verde = malla.nueva(), hondo = malla.nueva(), LU = [];
        const luzEn = (a, f) => { const d = a.pos.length / 3; f(); malla.marcarLuz(a, d, noche ? 1 : 0); };
        const plano = (a, u0, u1, v0, v1, z, col) => quad(a, [[u0, v0, z], [u1, v0, z], [u1, v1, z], [u0, v1, z]], col, [0, 0, 1]);

        // ================= EL CORTE: aA = (a lo largo de la cara, z, u, qué es: 0 terreno · 1 empaque · 2 tubo cortado · 3 tubo por dentro)
        const R = { pos: [], a: [], idx: [] }, qR = (P, A) => { const q = R.pos.length / 3; P.forEach((x, i) => { R.pos.push(...E(...x)); R.a.push(...A[i]); }); R.idx.push(q, q + 1, q + 2, q, q + 2, q + 3); };
        const frente = (u0, u1, z0, z1, k) => qR([[u0, VC, z0], [u1, VC, z0], [u1, VC, z1], [u0, VC, z1]], [[u0, z0, u0, k], [u1, z0, u1, k], [u1, z1, u1, k], [u0, z1, u0, k]]);
        frente(-L, -RB, -D, 0, 0); frente(RB, L, -D, 0, 0); frente(-RB, RB, -D, FP, 0);
        for (const s of [-1, 1]) { frente(s < 0 ? -RB : RE, s < 0 ? -RE : RB, FT, 0, 1); frente(s < 0 ? -RE : RT, s < 0 ? -RT : RE, FT, 0.7, 2);
          qR([[s * L, -WV, -D], [s * L, WV, -D], [s * L, WV, 0], [s * L, -WV, 0]], [[s * L, -D, L, 0], [s * (L + 2 * WV), -D, L, 0], [s * (L + 2 * WV), 0, L, 0], [s * L, 0, L, 0]]); }
        frente(-RB, RB, FP, FT, 1);
        qR([[-L, WV, -D], [L, WV, -D], [L, WV, 0], [-L, WV, 0]], [[300, -D, L, 0], [500, -D, L, 0], [500, 0, L, 0], [300, 0, L, 0]]);
        for (let i = 0; i < 28; i++) { const a = Math.PI * i / 28, b = Math.PI * (i + 1) / 28, P = (w) => [RT * Math.cos(w), VC + RT * Math.sin(w)]; qR([[...P(a), FT], [...P(b), FT], [...P(b), 0.7], [...P(a), 0.7]], [[a, FT, 0, 3], [b, FT, 0, 3], [b, 0.7, 0, 3], [a, 0.7, 0, 3]]); }
        for (let i = 0; i < 28; i++) { const P = (x) => [RT * Math.cos(Math.PI * x / 28), VC + RT * Math.sin(Math.PI * x / 28), FT]; qR([[0, VC, FT], P(i), P(i + 1), P(i + 1)], [[0, FT, 0, 3], [0, FT, 0, 3], [0, FT, 0, 3], [0, FT, 0, 3]]); }
        const uN = { value: 0 }, uA = { value: 0 }, uB = { value: 1 }, uS = { value: 0 }, uF = { value: 0 }, bc = osc ? 1.15 : 0.92;
        const NIV = "uniform float uN, uA; float cono(float u){ return " + CONO.toFixed(2) + " * (1.0 - exp(-abs(u) / 16.0)); }";
        const gR = new THREE.BufferGeometry(); gR.setAttribute("position", new THREE.BufferAttribute(new Float32Array(R.pos), 3)); gR.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(R.a), 4)); gR.setIndex(R.idx);
        const filt = FILTROS.map(([a, b]) => `step(${a.toFixed(1)}, z) * step(z, ${b.toFixed(1)})`).join(" + ");
        const mR = ctx.sombraK(new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...uComun(), uN, uA, uB, uS, cSu: V(k_(m_(C("tierra_media"), tonos.asfalto, 0.45), 0.6 * bc)), cPa: V(cPasto), cAr: V(k_(m_(C("tierra_media"), tonos.techo, 0.45), 0.85 * bc)), cAr2: V(k_(m_(C("tierra_media"), tonos.techo, 0.3), 0.62 * bc)),
            cG1: V(k_(m_(tonos.arena, tonos.muro, 0.35), 0.92 * bc)), cG2: V(k_(m_(tonos.arena, C("tierra_media"), 0.55), 0.75 * bc)), cPo: V(k_(m_(C("tierra_media"), tonos.asfalto, 0.3), 0.5 * bc)), cR1: V(k_(m_(tonos.pavimento, C("tierra_alta"), 0.3), 0.72 * bc)), cR2: V(k_(m_(tonos.asfalto, tonos.pavimento, 0.4), 0.62 * bc)),
            cAg: V(cAgua), cBr: V(cBri), cCe: V(k_(cConc, 0.95)), cTu: V(k_(cAcero, osc ? 1.2 : 1)), cHu: V(k_(tonos.asfalto, 0.45)) },
          vertexShader: "attribute vec4 aA; varying vec4 vA; varying vec3 vPos; void main(){ vA = aA; vPos = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0); }",
          fragmentShader: GLSL_COMUN + NIV + `uniform float uB, uS; uniform vec3 cSu, cPa, cAr, cAr2, cG1, cG2, cPo, cR1, cR2, cAg, cBr, cCe, cTu, cHu; varying vec4 vA; varying vec3 vPos;
            float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            vec3 vor(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 9.0, b = 9.0, id = 0.0; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) { vec2 g = vec2(float(x), float(y)), o = i + g; float d = length(g + 0.12 + 0.76 * vec2(h1(o), h1(o + 37.0)) - f); if (d < a) { b = a; a = d; id = h1(o + 71.0); } else if (d < b) b = d; } return vec3(a, b - a, id); }
            void main(){ float q = vA.x, z = vA.y, k = vA.w; vec3 c; float pw = fwidth(z), px = max(pw, fwidth(q));
              float nl = uN + cono(vA.z), na = uA + cono(vA.z);
              if (k > 0.5) { nl = uN; na = uA; }
              float sat = 1.0 - smoothstep(nl - 0.5 * pw, nl + 0.5 * pw, z), hum = (1.0 - sat) * (1.0 - smoothstep(na - 0.06, na + 0.06, z));
              float fl = clamp(${filt}, 0.0, 1.0), poro = 0.4;
              if (k < 0.5) {
                float n1 = ruido2(vec2(q * 0.05, 3.0)), n2 = ruido2(vec2(q * 0.21, 9.0)), gr = ruido2(vec2(q, z) * 0.35), fi = ruido2(vec2(q, z) * 2.3);
                float b1 = -1.2 - 0.7 * n2, b2 = -8.6 - 2.2 * n1 - 0.6 * n2, b3 = -33.5 - 3.5 * ruido2(vec2(q * 0.04, 21.0)) - 1.2 * n2, b4 = -48.0 - 3.0 * n1;
                if (z > b1) { c = cSu * (0.8 + 0.45 * fi); vec3 v = vor(vec2(q, z) * 1.6); c = mix(c, cG1 * 0.8, step(0.86, v.z) * (1.0 - smoothstep(0.22, 0.3, v.x))); c = mix(cPa, c, smoothstep(0.22, 0.34, -z + 0.12 * fi)); poro = 0.0; }
                else if (z > b2) { float e = z * 1.1 + 1.6 * ruido2(vec2(q * 0.09, z * 0.3)); c = mix(cAr2, cAr, 0.35 + 0.65 * smoothstep(0.15, 0.4, abs(fract(e) - 0.5) * 2.0 * (0.6 + 0.6 * gr))); c *= 0.9 + 0.2 * fi; c = mix(c, cSu, 0.6 * (1.0 - smoothstep(0.0, 0.5, b1 - z))); poro = 0.2; }
                else if (z > b3) { float lente = smoothstep(0.55, 0.62, ruido2(vec2(q * 0.07, z * 0.28) + 40.0)); vec3 a = vor(vec2(q * 0.62, z * 0.86)), b = vor(vec2(q * 1.7, z * 2.1) + 13.0); vec3 v = mix(a, b, step(0.5, lente));
                  float piedra = smoothstep(0.05, 0.17, v.y); c = mix(cG2, cG1, v.z) * (1.08 - 0.42 * v.x) * (0.92 + 0.16 * fi); c = mix(cPo * (0.8 + 0.4 * fi), c, piedra); poro = 1.0 - piedra * 0.62; }
                else { vec3 v = vor(vec2(q * 0.17 + 0.5 * gr, z * 0.24)); float mac = smoothstep(b4 + 1.5, b4 - 1.5, z), gt = 1.0 - smoothstep(0.02, 0.06 + 0.2 * px * 0.2, v.y); c = mix(mix(cR2, cR1, 0.35 + 0.65 * v.z), cR2 * 0.8, 0.75 * mac) * (0.82 + 0.3 * gr + 0.12 * fi); gt *= 1.0 - 0.8 * mac; c = mix(c, cPo * 0.6, gt * 0.85); poro = mix(0.16, 1.0, gt) * (1.0 - 0.7 * mac); }
                c *= 1.0 - 0.5 * hum * step(z, b2); c = mix(c, cAg * 0.45, 0.12 * hum * step(z, b2));
                float go = smoothstep(0.74, 0.86, ruido2(vec2(q * 2.6, z * 0.55 + uT * 0.5))); c = mix(c, mix(cAg, cBr, 0.3), 0.3 * go * hum * step(z, b2));
                float cor = smoothstep(0.62, 0.8, ruido2(vec2((abs(vA.z) + uT * (0.6 + 1.6 * uS)) * 0.45, z * 1.5))) * exp(-abs(vA.z) / 42.0);
                c = mix(c, cAg * (0.9 + 0.2 * gr) + cBr * 0.26 * cor * poro * (0.4 + 0.6 * uS), sat * mix(0.34, 0.86, poro));
              } else if (k < 1.5) { vec3 v = vor(vec2(q, z) * 3.1); float g = smoothstep(0.05, 0.16, v.y); vec3 em = mix(cPo, mix(cG1, cBr, 0.25) * (0.7 + 0.4 * v.z), g); em = mix(em, em * 0.6, hum); em = mix(em, cAg, sat * mix(0.85, 0.35, g)); c = mix(em, cCe * (0.86 + 0.2 * ruido2(vec2(q, z) * 4.0)), smoothstep(-9.05, -8.95, z)); }
              else { float ran = fl * smoothstep(0.4, 0.55, abs(fract(z * 1.25) - 0.5) * 2.0);
                if (k < 2.5) { c = mix(cTu * 1.1, mix(cHu, mix(cTu, cBr, 0.55), ran), fl); }
                else { float an = sin(vA.x); c = cTu * (0.42 + 0.26 * an); c = mix(c, mix(cHu * 0.8, cTu * (0.75 + 0.3 * an), ran), fl); c = mix(c, c * 0.6 + cAg * 0.12, hum); float ca = ruido2(vec2(q * 5.0 + uT * 0.4, z * 1.2 - uT * 0.3)); c = mix(c, cAg * (0.62 + 0.3 * an + 0.18 * ca), sat * (0.84 - 0.34 * fl)); }
              }
              if (z < -1.5) { float w = 0.13 + 0.9 * pw; c = mix(c, cBr, (1.0 - smoothstep(w * 0.7, w, abs(z - nl))) * (k < 2.5 && k > 1.5 ? 0.0 : 0.95));
                if (k < 0.5) c = mix(c, cBr, step(0.4, na - nl) * (1.0 - smoothstep(w * 0.5, w * 0.8, abs(z - na))) * step(fract(q / 2.4), 0.55) * 0.75); }
              float l = 0.98; if (k > 2.5) l = 1.0;
              gl_FragColor = vec4(salida(niebla(c * l * uB, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }` }), 0);
        const oR = new THREE.Mesh(gR, mR); oR.frustumCulled = false; oR.renderOrder = 3; scene.add(oR);
        // el agua delante de la mitad de atrás del tubo, y su espejo (media luna) que baja con ella
        const gw = new THREE.BufferGeometry(); gw.setAttribute("position", new THREE.BufferAttribute(new Float32Array([[-RT, FT], [RT, FT], [RT, 0], [-RT, 0]].flatMap(([u, z]) => E(u, VC + 0.03, z))), 3)); gw.setAttribute("aZ", new THREE.BufferAttribute(new Float32Array([-RT, FT, RT, FT, RT, 0, -RT, 0]), 2)); gw.setIndex([0, 1, 2, 0, 2, 3]);
        const mW = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { ...uComun(), uN, uA, uB, cAg: V(cAgua), cBr: V(cBri) }, vertexShader: "attribute vec2 aZ; varying vec2 vZ; varying vec3 vPos; void main(){ vZ = aZ; vPos = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0); }",
          fragmentShader: GLSL_COMUN + NIV + "uniform float uB; uniform vec3 cAg, cBr; varying vec2 vZ; varying vec3 vPos; void main(){ float d = uN + 0.03 * sin(vZ.x * 5.0 + uT * 2.2) - vZ.y; if (d < 0.0) discard; float f = 1.0 - smoothstep(0.1, 0.16 + 1.2 * fwidth(vZ.y), d); vec3 c = mix(cAg * (0.95 + 0.15 * ruido2(vec2(vZ.x * 2.0, vZ.y * 0.8 + uT * 0.4))), cBr, f); gl_FragColor = vec4(salida(niebla(c * uB, vPos, gl_FragCoord.xy), gl_FragCoord.xy), mix(0.45, 0.95, f)); }" });
        const oW = new THREE.Mesh(gw, mW); oW.frustumCulled = false; oW.renderOrder = 6; scene.add(oW);
        const suelta = (llena, orden = 4, op = {}) => { const a = malla.nueva(); llena(a); const m = new THREE.Mesh(malla.geometria(a), malla.material(op)); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); (op.sombra === 0 ? sub : mats).push(m.material); return m; };
        const en3 = (m, u, v, z) => m.position.set(...E(u, v, z));
        const espejo = suelta((a) => { for (let i = 0; i < 24; i++) { const w = (x) => [RT * Math.cos(Math.PI * x / 24), RT * Math.sin(Math.PI * x / 24), 0]; quad(a, [[0, 0, 0], w(i), w(i + 1), w(i + 1)], m_(cAgua, cBri, 0.55), [0, 0, 1], Eo); } }, 5, { sombra: 0 });

        // ================= LA TUBERÍA con ventana (aS = a lo largo): columna, codo, medidor, tanque
        const T = { pos: [], nor: [], s: [], idx: [] }; let sAc = 0; const RC = 0.36;
        for (let i = 0; i + 1 < RUTA.length; i++) { const A = RUTA[i], B = RUTA[i + 1], d = [0, 1, 2].map((j) => B[j] - A[j]), l = Math.hypot(...d), w = d.map((x) => x / l), e1 = Math.abs(w[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1], e2 = [w[1] * e1[2] - w[2] * e1[1], w[2] * e1[0] - w[0] * e1[2], w[0] * e1[1] - w[1] * e1[0]], q = T.pos.length / 3, n = 24;
          for (const [P, s] of [[A, sAc], [B, sAc + l]]) for (let j = 0; j <= n; j++) { const c = Math.cos(TAU * j / n), s1 = Math.sin(TAU * j / n), o = [0, 1, 2].map((x) => e1[x] * c + e2[x] * s1); T.pos.push(...E(...P.map((x, y) => x + o[y] * RC))); T.nor.push(...dir(...o)); T.s.push(s); }
          for (let j = 0; j < n; j++) T.idx.push(q + j, q + j + 1, q + n + 2 + j, q + j, q + n + 2 + j, q + n + 1 + j); sAc += l; }
        const gT = new THREE.BufferGeometry(); gT.setAttribute("position", new THREE.BufferAttribute(new Float32Array(T.pos), 3)); gT.setAttribute("aNo", new THREE.BufferAttribute(new Float32Array(T.nor), 3)); gT.setAttribute("aS", new THREE.BufferAttribute(new Float32Array(T.s), 1)); gT.setIndex(T.idx);
        const mT = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...uComun(), uB, uF, cTu: V(k_(cAcero, osc ? 1.25 : 1.05)), cHu: V(k_(cOsc, 0.8)), cAg: V(cAgua), cBr: V(cBri) },
          vertexShader: "attribute vec3 aNo; attribute float aS; varying vec3 vN, vPos; varying float vS; void main(){ vN = aNo; vS = aS; vPos = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0); }",
          fragmentShader: GLSL_COMUN + `uniform float uB, uF; uniform vec3 cTu, cHu, cAg, cBr; varying vec3 vN, vPos; varying float vS;
            void main(){ vec3 n = normalize(vN); float f = abs(dot(n, normalize(cameraPosition - vPos))), l = 0.6 + 0.45 * max(0.0, dot(n, uLuzW)); vec3 c = cTu * l;
              float ve = smoothstep(0.62, 0.68, f), hay = uF <= 0.0 ? 0.0 : 1.0 - smoothstep(uF - 0.6, uF, vS), x = fract(vS / 6.0 - uT * 0.75), pu = smoothstep(0.0, 0.3, x) * (1.0 - smoothstep(0.45, 0.62, x));
              vec3 den = mix(cHu * (0.8 + 0.4 * f), mix(cAg * 1.05, cBr, 0.85 * pu), hay); c = mix(c, den, ve * mix(0.55, 1.0, hay));
              vec3 s = niebla(c * uB, vPos, gl_FragCoord.xy); gl_FragColor = vec4(salida(s, gl_FragCoord.xy), 1.0); }` });
        const oT = new THREE.Mesh(gT, mT); oT.frustumCulled = false; oT.renderOrder = 5; scene.add(oT);

        // ================= LA BOMBA SUMERGIBLE, los coples, el cable y la boca del pozo
        { const cB = k_(cAcero, 1.05), ej = (z) => [0, VC, z], cil = (z0, z1, r0, col, r1 = r0, n = 28) => tubo(z1 < 0 ? hondo : eq, ej(z0), ej(z1), r0, col, n, r1);
          cil(-42.3, ZB, 0.86, cB, 0.42); cil(-45.0, -42.3, 0.84, cB); for (let i = 0; i < 5; i++) cil(-44.9 + i * 0.6, -44.72 + i * 0.6, 0.9, k_(cB, 0.75));
          cil(-45.7, -45.0, 0.66, cOsc); for (let i = 0; i < 18; i++) { const w = TAU * i / 18; tubo(hondo, [0.76 * Math.cos(w), VC + 0.76 * Math.sin(w), -45.75], [0.76 * Math.cos(w), VC + 0.76 * Math.sin(w), -44.95], 0.055, cB, 6); }
          cil(-46.0, -45.7, 0.88, k_(cB, 0.75)); cil(-49.2, -46.0, 0.8, cAc); cil(-46.7, -46.5, 0.85, k_(cAc, 0.7)); cil(-49.0, -48.8, 0.85, k_(cAc, 0.7)); cil(-49.7, -49.2, 0.35, k_(cAc, 0.7), 0.8);
          for (let z = -36; z < -1; z += 6) { cil(z, z + 0.6, 0.45, k_(cB, 0.85)); caja(hondo, 0.3, 0.72, VC - 0.16, VC + 0.16, z + 0.15, z + 0.4, cOsc); }
          tubo(hondo, [0.6, VC - 0.12, -45.6], [0.95, VC - 0.12, -42.4], 0.07, cOsc, 8); tubo(hondo, [0.95, VC - 0.12, -42.4], [0.6, VC - 0.12, -40.5], 0.07, cOsc, 8); tubo(hondo, [0.6, VC - 0.12, -40.5], [0.6, VC - 0.12, 1.1], 0.07, cOsc, 8);
          // la boca: losa partida, camisa, tapa de sello con pernos, cable al tablero
          caja(obra, -4.6, -RE, VC - 0.08, -25.2, -0.6, 0.32, cConc); caja(obra, RE, 4.6, VC - 0.08, -25.2, -0.6, 0.32, cConc); caja(obra, -RE, RE, VC + RE, -25.2, -0.6, 0.32, cConc); caja(obra, -4.9, 4.9, -25.2, -24.9, 0, 0.18, k_(cConc, 0.8));
          for (let i = 0; i < 20; i++) { const q = (x) => [RE * Math.cos(Math.PI * x / 20), VC + RE * Math.sin(Math.PI * x / 20)]; quad(eq, [[...q(i), 0], [...q(i + 1), 0], [...q(i + 1), 0.7], [...q(i), 0.7]], cB, [Math.cos(Math.PI * (i + 0.5) / 20), Math.sin(Math.PI * (i + 0.5) / 20), 0]); }
          cil(0.7, 0.92, 1.75, k_(cAc, 0.9), 1.75, 36); cil(0.92, 1.04, 0.62, cB); for (let i = 0; i < 12; i++) { const w = TAU * i / 12 + 0.13; tubo(eq, [1.5 * Math.cos(w), VC + 1.5 * Math.sin(w), 0.9], [1.5 * Math.cos(w), VC + 1.5 * Math.sin(w), 1.04], 0.09, cOsc, 6); }
          for (const [u, v] of [[0, VC], [0, VT], [36, VT]]) gema(eq, u, v, ZT, 0.47, 0.47, 0.47, cB, 3, 0);
          for (const u of [2.5, 5.2, 13.5, 18, 24, 30]) { tubo(eq, [u - 0.09, VT, ZT], [u + 0.09, VT, ZT], 0.56, k_(cB, 0.85), 20); caja(obra, u - 0.3, u + 0.3, VT - 0.4, VT + 0.4, 0, ZT - 0.45, cConc); }
          // válvula de compuerta con volante
          caja(eq, 3.4, 4.4, VT - 0.5, VT + 0.5, ZT - 0.5, ZT + 0.55, cAc); tubo(eq, [3.9, VT, ZT + 0.5], [3.9, VT, ZT + 1.25], 0.08, cAcero, 8); for (let i = 0; i < 20; i++) { const w = (x) => [3.9 + 0.5 * Math.cos(TAU * x / 20), VT + 0.5 * Math.sin(TAU * x / 20), ZT + 1.25]; tubo(eq, w(i), w(i + 1), 0.06, cAc, 6); if (i % 5 === 0) tubo(eq, w(i), [3.9, VT, ZT + 1.25], 0.04, cAc, 6); }
          // el tablero eléctrico
          caja(obra, -8.4, -6.0, -26.0, -25.0, 0, 0.3, cConc); caja(eq, -8.2, -6.2, -25.9, -25.1, 0.3, 2.5, cMuro2); caja(eq, -8.35, -6.05, -26.1, -25.0, 2.5, 2.62, cOsc); for (const u of [-8.05, -7.15]) caja(eq, u, u + 0.8, -25.96, -25.9, 0.5, 2.3, k_(cMuro2, 1.12)); luzEn(eq, () => { caja(eq, -7.8, -7.6, -26.02, -25.95, 1.9, 2.1, tonos.bien); caja(eq, -6.9, -6.7, -26.02, -25.95, 1.9, 2.1, cLuz); });
          tubo(eq, [0.6, VC - 0.12, 1.1], [-1.0, -26.3, 0.42], 0.07, cOsc, 8); tubo(eq, [-1.0, -26.3, 0.42], [-6.2, -25.6, 0.42], 0.07, cOsc, 8);
          // EL MEDIDOR: cuerpo con bridas y una carátula sin números
          tubo(eq, [UM - 1.1, VT, ZT], [UM + 1.1, VT, ZT], 0.62, cAc, 24); for (const s of [-1, 1]) tubo(eq, [UM + s * 1.2 - 0.12, VT, ZT], [UM + s * 1.2 + 0.12, VT, ZT], 0.8, k_(cB, 0.9), 24); caja(obra, UM - 0.5, UM + 0.5, VT - 0.5, VT + 0.5, 0, ZT - 0.6, cConc);
          tubo(eq, [UM, VT, ZT + 0.5], [UM, VT, ZT + 1.0], 0.24, cB, 12); tubo(eq, [UM, VT - 0.3, ZT + 1.75], [UM, VT + 0.3, ZT + 1.75], 0.95, cOsc, 36); luzEn(eq, () => tubo(eq, [UM, VT - 0.36, ZT + 1.75], [UM, VT - 0.3, ZT + 1.75], 0.84, m_(tonos.muro, cLuz, 0.4), 36));
          for (let i = 0; i <= 10; i++) { const w = (-215 + 25 * i + 0) * -Math.PI / 180, q = (rr) => [UM + rr * Math.cos(w), VT - 0.38, ZT + 1.75 + rr * Math.sin(w)]; tubo(eq, q(i % 5 ? 0.66 : 0.56), q(0.76), 0.03, cOsc, 5); } }
        const aguja = suelta((a) => { tubo(a, [-0.15, 0, 0], [0.62, 0, 0], 0.06, cAc, 8, 0.02, true, Eo); tubo(a, [0, -0.05, 0], [0, 0.05, 0], 0.11, cOsc, 12, 0.11, true, Eo); }, 6); en3(aguja, UM, VT - 0.44, ZT + 1.75);
        const ejeV = new THREE.Vector3(...dir(0, -1, 0));

        // ================= LA SONDA: trípode con carrete, polea, cable y punta con su lámpara
        const US = -0.88, VS = VC - 0.2, ZPo = 1.95;
        for (const [u, v] of [[-3.0, -29.4], [-1.9, -28.4], [-3.0, -28.0]]) tubo(eq, [u, v, 0.32], [-2.5, -28.8, 1.35], 0.05, cAcero, 6);
        tubo(eq, [-2.5, -29.1, 1.35], [US - 0.14, VS, ZPo], 0.045, cAcero, 6); tubo(eq, [US, VS - 0.07, ZPo], [US, VS + 0.07, ZPo], 0.15, cOsc, 16);
        const carrete = suelta((a) => { for (const s of [-1, 1]) tubo(a, [0, s * 0.2, 0], [0, s * 0.24, 0], 0.48, cOsc, 24, 0.48, true, Eo); tubo(a, [0, -0.2, 0], [0, 0.2, 0], 0.36, cAc, 20, 0.36, true, Eo); tubo(a, [0.3, -0.24, 0], [0.3, -0.5, 0], 0.05, cAcero, 6, 0.05, true, Eo); caja(a, -0.46, 0.46, -0.27, -0.24, -0.05, 0.05, cAcero, null, Eo); }, 5); en3(carrete, -2.5, -28.8, 1.35);
        const lampara = suelta((a) => { tubo(a, [0, 0, -0.16], [0, 0, 0.16], 0.2, cLuz, 14, 0.12, true, Eo); malla.marcarLuz(a, 0, 1); }, 6, { luz: true }); en3(lampara, -2.5, -28.8, 2.05); lampara.visible = false;
        const cSon = m_(cLuz, cAc, 0.35), cable = suelta((a) => tubo(a, [0, 0, -1], [0, 0, 0], 0.085, cSon, 8, 0.085, false, Eo), 7, { sombra: 0 }), punta = suelta((a) => { tubo(a, [0, 0, 0.25], [0, 0, 1.5], 0.3, k_(cAcero, 1.3), 16, 0.3, true, Eo); tubo(a, [0, 0, 1.5], [0, 0, 1.8], 0.3, cOsc, 16, 0.08, true, Eo); tubo(a, [0, 0, 0.6], [0, 0, 0.95], 0.33, cAc, 16, 0.33, true, Eo); tubo(a, [0, 0, 0], [0, 0, 0.25], 0.08, cAc, 16, 0.3, true, Eo); }, 7, { sombra: 0 });
        tubo(eq, [-2.4, -28.95, 1.8], [US, VS, ZPo + 0.15], 0.035, cSon, 6);

        // ================= EL PATIO: pasto, concreto, calle interna con sus rayas
        { const nu = 65, nv = 15; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) plano(suelo, -L + 4 * i, -L + 4 * i + 4, -WV + 4 * j, -WV + 4 * j + 4, 0, k_(m_(cPasto, tonos.campo2 || cPasto, hz(i * 97 + j, 3) * 0.6), 0.9 + 0.16 * hz(i * 97 + j, 4))); }
        plano(pint, -66, 54, -22, 26, 0.03, k_(cPatio, 0.62)); for (let u = -66; u < 54; u += 6) for (let v = -22; v < 26; v += 6) plano(pint, u + 0.05, u + 5.95, v + 0.05, v + 5.95, 0.06, k_(cPatio, 0.92 + 0.13 * hz(u * 31 + v, 7)));
        plano(pint, -L, -66, -19, -10, 0.07, k_(cCalle, 1)); for (let u = -128; u < -68; u += 5) plano(pint, u, u + 2.6, -14.7, -14.35, 0.1, k_(tonos.muro, 0.95));
        for (const u of [-39, -29]) plano(pint, u - 0.14, u + 0.14, -16, -3.4, 0.1, C("medio", "luces")); for (let u = -62; u < 30; u += 3) plano(pint, u, u + 1.7, -21.4, -21.1, 0.1, C("medio", "luces"));
        for (let i = 0; i < 6; i++) plano(pint, 58 + 4 * i, 58.2 + 4 * i, -14, -6, 0.1, tonos.muro); plano(pint, 56, 82, -16, -5, 0.07, cCalle);

        // ================= LAS NAVES: lámina acanalada, zócalo, ventanas, techo con costillas
        const muroV = (u0, u1, v, z0, z1, col, s) => { caja(obra, u0, u1, v - 0.1, v + 0.1, z0, z1, col); for (let u = u0 + 0.4; u < u1 - 0.2; u += 0.9) caja(obra, u, u + 0.3, v + (s < 0 ? -0.24 : 0.1), v + (s < 0 ? -0.1 : 0.24), z0, z1, k_(col, 1.06)); };
        const muroU = (v0, v1, u, zf, col, s) => { for (let v = v0; v < v1 - 0.01; v += 0.9) { const w = Math.min(v1, v + 0.9), z = zf((v + w) / 2); caja(obra, u - 0.1, u + 0.1, v, w, 1.2, z, col); caja(obra, u + (s < 0 ? -0.24 : 0.1), u + (s < 0 ? -0.1 : 0.24), v + 0.3, v + 0.6, 1.2, z, k_(col, 1.06)); } };
        const ventana = (u0, u1, v, z0, z1, i) => { caja(obra, u0 - 0.15, u1 + 0.15, v - 0.32, v - 0.1, z0 - 0.15, z1 + 0.15, cOsc); luzEn(obra, () => quad(obra, [[u0, v - 0.34, z0], [u1, v - 0.34, z0], [u1, v - 0.34, z1], [u0, v - 0.34, z1]], noche && hz(i, 12) < 0.25 ? k_(cVid, 0.35) : k_(cVid, 0.85 + 0.3 * hz(i, 13)), [0, -1, 0])); for (let u = u0 + 1.3; u < u1 - 0.3; u += 1.3) caja(obra, u - 0.06, u + 0.06, v - 0.42, v - 0.34, z0, z1, cOsc); };
        // nave 1: dos aguas, con el andén al frente
        const A0 = -64, A1 = -16, B0 = 0, B1 = 25, ZA = 9, ZC = 13, VM = (B0 + B1) / 2, techoA = (v) => ZC - (ZC - ZA) * Math.abs(v - VM) / (VM - B0);
        caja(obra, A0 - 0.2, A1 + 0.2, B0 - 0.2, B1 + 0.2, 0, 1.2, cZoc); muroV(A0, A1, B0, 1.2, ZA, cMuro, -1); muroV(A0, A1, B1, 1.2, ZA, cMuro, 1); muroU(B0, B1, A0, techoA, cMuro, -1); muroU(B0, B1, A1, techoA, cMuro, 1);
        for (const s of [-1, 1]) { const vb = VM + s * (VM - B0 + 1), zb = ZA - (ZC - ZA) / (VM - B0); quad(obra, [[A0 - 0.8, vb, zb], [A1 + 0.8, vb, zb], [A1 + 0.8, VM, ZC + 0.2], [A0 - 0.8, VM, ZC + 0.2]], cTecho, [0, s * 0.3, 1]);
          for (let u = A0 - 0.8; u < A1 + 0.8; u += 1.2) { const tr = Math.round((u - A0) / 1.2) % 8 === 4; quad(obra, [[u, vb, zb + 0.14], [u + (tr ? 1.0 : 0.22), vb, zb + 0.14], [u + (tr ? 1.0 : 0.22), VM, ZC + 0.34], [u, VM, ZC + 0.34]], tr ? m_(cTecho, tonos.muro, 0.7) : k_(cTecho, 1.15), [0, s * 0.3, 1]); } caja(obra, A0 - 0.8, A1 + 0.8, vb - 0.15, vb + 0.15, zb - 0.3, zb + 0.1, k_(cTecho, 0.7)); }
        for (let i = 0; i < 6; i++) ventana(A0 + 2.5 + 7.8 * i, A0 + 7.7 + 7.8 * i, B0, 6.6, 8.0, i);
        caja(obra, A0 + 3, A1 - 4, -3, -0.1, 0, 1.2, cConc); for (let u = A0 + 3; u < A1 - 4.4; u += 1) quad(obra, [[u, -3.02, 0.85], [u + 0.5, -3.02, 0.85], [u + 0.9, -3.02, 1.18], [u + 0.4, -3.02, 1.18]], C("medio", "luces"), [0, -1, 0]);
        [-54, -44, -34, -24].forEach((u, i) => { const ab = i === 2; caja(obra, u - 2.1, u + 2.1, -0.36, -0.1, 1.2, 5.4, cOsc); if (ab) luzEn(obra, () => quad(obra, [[u - 1.8, -0.38, 1.2], [u + 1.8, -0.38, 1.2], [u + 1.8, -0.38, 5], [u - 1.8, -0.38, 5]], noche ? k_(cVid, 0.8) : k_(cOsc, 0.6), [0, -1, 0])); for (let k = ab ? 9 : 0; k < 11; k++) caja(obra, u - 1.8, u + 1.8, -0.46, -0.36, 1.24 + 0.36 * k, 1.54 + 0.36 * k, m_(cMuro2, tonos.muro, 0.3));
          caja(obra, u - 2.6, u + 2.6, -3.3, -0.1, 5.7, 5.9, cTecho2); for (const s of [-1, 1]) { caja(obra, u + s * 1.6 - 0.2, u + s * 1.6 + 0.2, -3.25, -3, 0.5, 1.15, cOsc); tubo(obra, [u + s * 2.4, -3.1, 5.7], [u + s * 2.4, -0.2, 7], 0.05, cAcero, 6); } LU.push([u, -1.6, 5.5, 0.8]); });
        // nave 2: dientes de sierra con sus vidrios al frente
        const N0 = -9, N1 = 23, V0 = 7, V1 = 26; caja(obra, N0 - 0.2, N1 + 0.2, V0 - 0.2, V1 + 0.2, 0, 1.2, cZoc); muroV(N0, N1, V0, 1.2, 7.4, cMuro2, -1); muroV(N0, N1, V1, 1.2, 7.4, cMuro2, 1); muroU(V0, V1, N0, () => 7.4, cMuro2, -1); muroU(V0, V1, N1, () => 7.4, cMuro2, 1);
        for (let i = 0; i < 4; i++) { const a = N0 + 8 * i, b = a + 8, z0 = 7.4, z1 = 11; quad(obra, [[a, V0 - 0.4, z1], [a, V1 + 0.4, z1], [b, V1 + 0.4, z0], [b, V0 - 0.4, z0]], cTecho2, [0.4, 0, 1]); for (const [v, s] of [[V0 - 0.1, -1], [V1 + 0.1, 1]]) quad(obra, [[a, v, z0], [b, v, z0], [a, v, z1], [a, v, z1]], k_(cMuro2, 1.08), [0, s, 0]);
          luzEn(obra, () => quad(obra, [[a - 0.02, V0, z0 + 0.4], [a - 0.02, V1, z0 + 0.4], [a - 0.02, V1, z1 - 0.3], [a - 0.02, V0, z1 - 0.3]], cVid, [-1, 0, 0])); for (let v = V0; v <= V1; v += 1.9) caja(obra, a - 0.14, a, v - 0.07, v + 0.07, z0, z1, cOsc);
          for (let v = V0; v < V1; v += 1.2) quad(obra, [[a, v, z1 + 0.12], [a, v + 0.2, z1 + 0.12], [b, v + 0.2, z0 + 0.12], [b, v, z0 + 0.12]], k_(cTecho2, 1.18), [0.4, 0, 1]); if (i !== 1) ventana(a + 1.4, b - 1.4, V0, 3.6, 5.8, 20 + i); }
        caja(obra, 0.2, 5.8, V0 - 0.4, V0 - 0.1, 0, 5, cOsc); luzEn(obra, () => quad(obra, [[0.6, V0 - 0.42, 0.1], [5.4, V0 - 0.42, 0.1], [5.4, V0 - 0.42, 4.6], [0.6, V0 - 0.42, 4.6]], noche ? k_(cVid, 0.75) : k_(cOsc, 0.6), [0, -1, 0])); LU.push([3, V0 - 0.8, 5.6, 0.9]);
        // la chimenea con sus anillos y la casa de calderas
        const CH = [30, 17]; caja(obra, 25.5, 37, 11, 24, 0, 6, cMuro); caja(obra, 25.1, 37.4, 10.6, 24.4, 6, 6.5, k_(cZoc, 1.05)); ventana(26.6, 29.4, 11, 2.4, 4.6, 31); caja(obra, 32.4, 35, 10.7, 11, 0, 3.6, cOsc);
        tubo(obra, [...CH, 6.4], [...CH, 27], 1.55, cMuro, 28, 1.15); [[8, 1.62], [14, 1.52], [20, 1.4]].forEach(([z, rr]) => tubo(obra, [...CH, z], [...CH, z + 0.3], rr, cOsc, 28)); tubo(obra, [...CH, 24], [...CH, 25.6], 1.3, cAc, 28, 1.25); tubo(obra, [...CH, 26.8], [...CH, 27.3], 1.36, cOsc, 28);
        for (let z = 7; z < 26; z += 0.7) caja(obra, CH[0] - 0.3, CH[0] + 0.3, CH[1] - 1.75, CH[1] - 1.65, z, z + 0.07, cOsc); tubo(eq, [25.5, 14, 4.6], [23, 14, 4.6], 0.4, cAcero, 16); tubo(eq, [25.5, 15.6, 3.4], [23, 15.6, 3.4], 0.3, cAc, 16);
        // el tanque: anillos, baranda, escalera y su regla
        { const u = 36, v = -13.5, rr = 7.2, H = 9.5; tubo(obra, [u, v, 0], [u, v, 0.4], rr + 0.7, cConc, 48); tubo(obra, [u, v, 0.4], [u, v, H], rr, m_(cMuro, tonos.muro, 0.5), 56); tubo(obra, [u, v, H], [u, v, H + 1.3], rr + 0.12, k_(cMuro, 0.92), 56, 0.8); for (const z of [2.4, 4.7, 7.0]) tubo(obra, [u, v, z], [u, v, z + 0.14], rr + 0.09, k_(cMuro, 0.78), 56, rr + 0.09, false); tubo(obra, [u, v, 7.6], [u, v, 8.6], rr + 0.05, cAgua, 56, rr + 0.05, false);
          for (let i = 0; i < 36; i++) { const q = (x, z) => [u + (rr - 0.1) * Math.cos(TAU * x / 36), v + (rr - 0.1) * Math.sin(TAU * x / 36), z]; tubo(eq, q(i, H + 0.1), q(i, H + 1.2), 0.05, cAcero, 5); for (const z of [0.65, 1.2]) tubo(eq, q(i, H + z), q(i + 1, H + z), 0.045, cAcero, 5); }
          for (const s of [-1, 1]) tubo(eq, [u - 3 + s * 0.35, v - 6.9, 0.4], [u - 3 + s * 0.35, v - 6.9, H + 1.2], 0.05, cAcero, 6); for (let z = 0.8; z < H + 1; z += 0.45) tubo(eq, [u - 3.35, v - 6.9, z], [u - 2.65, v - 6.9, z], 0.035, cAcero, 5); tubo(eq, [u, -20.9, ZT], [u, -20.4, ZT], 0.7, cAcero, 20); tubo(eq, [u, -7, 1], [u, 9, 1], 0.35, cAcero, 14); }
        // silos, oficina, tarimas, garita, cerca y postes de luz
        for (const u of [47, 54]) { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) tubo(eq, [u + 1.8 * a, 16 + 1.8 * b, 0], [u + 1.8 * a, 16 + 1.8 * b, 4.6], 0.16, cAcero, 8); tubo(obra, [u, 16, 1.6], [u, 16, 4.4], 0.4, cAcero, 28, 2.8); tubo(obra, [u, 16, 4.4], [u, 16, 14], 2.8, m_(cMuro, cAcero, 0.35), 32); for (let z = 5.6; z < 14; z += 1.3) tubo(obra, [u, 16, z], [u, 16, z + 0.12], 2.88, k_(cAcero, 0.8), 32, 2.88, false); tubo(obra, [u, 16, 14], [u, 16, 15.6], 2.9, k_(cAcero, 0.95), 32, 0.4); }
        tubo(eq, [47, 16, 15.8], [54, 16, 15.8], 0.25, cAcero, 10); tubo(eq, [47, 16, 15.8], [37, 17, 6.2], 0.25, cAcero, 10);
        caja(obra, 62, 84, 4, 18, 0, 7.4, tonos.muro); caja(obra, 61.6, 84.4, 3.6, 18.4, 7.4, 8.1, cZoc); caja(obra, 61.8, 84.2, 3.7, 4, 3.5, 3.9, cAc); for (let i = 0; i < 5; i++) for (const z of [1.2, 4.8]) if (!(i === 2 && z < 2)) ventana(63.2 + 4.2 * i, 66 + 4.2 * i, 4, z, z + 1.7, 40 + i * 2 + (z > 2 ? 1 : 0)); caja(obra, 71.4, 74.6, 3.7, 4, 0, 3, cOsc); caja(obra, 70.6, 75.4, 1.2, 4, 3.2, 3.5, cTecho2); for (const u of [70.9, 75.1]) tubo(eq, [u, 1.5, 0], [u, 1.5, 3.2], 0.1, cAcero, 8); LU.push([73, 2.4, 3.1, 0.8]);
        const tarima = (u, v, n, i) => { for (let k = 0; k < n; k++) { const z = 1.15 * k; for (const x of [-0.5, 0, 0.5]) caja(obra, u + x - 0.08, u + x + 0.08, v - 0.6, v + 0.6, z, z + 0.14, cMad); caja(obra, u - 0.65, u + 0.65, v - 0.6, v + 0.6, z + 0.14, z + 0.2, cMad); for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) caja(obra, u - 0.6 + 0.61 * a, u - 0.02 + 0.61 * a, v - 0.56 + 0.57 * b, v - 0.02 + 0.57 * b, z + 0.2, z + 1.1, k_(m_(cMad, tonos.arena, 0.4 + 0.4 * hz(i * 9 + k * 4 + a * 2 + b, 15)), 0.95)); } };
        for (let i = 0; i < 12; i++) tarima(-63.5 + 1.7 * (i % 4), -9.5 + 1.8 * Math.floor(i / 4), 1 + Math.floor(3 * hz(i, 14)), i); tarima(-41, -5, 2, 30); tarima(-26.5, -5.4, 1, 31); tarima(-24.6, -5.2, 2, 32);
        for (let u = -L + 0.6; u < L; u += 3) { tubo(eq, [u, 28.6, 0], [u, 28.6, 2.4], 0.07, cAcero, 6); if (u < L - 3) for (const z of [0.3, 1.0, 1.7, 2.35]) tubo(eq, [u, 28.6, z], [u + 3, 28.6, z], 0.035, cAcero, 4); }
        for (const [u, v] of [[-70, -22], [-14, -19], [22, -19], [54, -20], [88, -4]]) { caja(obra, u - 0.35, u + 0.35, v - 0.35, v + 0.35, 0, 0.6, cConc); tubo(eq, [u, v, 0.6], [u, v, 8.4], 0.13, cAcero, 10, 0.08); tubo(eq, [u, v, 8.4], [u, v - 1.4, 8.7], 0.07, cAcero, 8); caja(eq, u - 0.3, u + 0.3, v - 2.1, v - 1.2, 8.6, 8.8, cOsc); luzEn(eq, () => quad(eq, [[u - 0.24, v - 2.0, 8.58], [u + 0.24, v - 2.0, 8.58], [u + 0.24, v - 1.3, 8.58], [u - 0.24, v - 1.3, 8.58]], cLuz, [0, 0, -1])); LU.push([u, v - 1.7, 8.5, 1]); }
        // el borde vivo: matas, piedras y zacate junto al corte
        for (let i = 0; i < 300; i++) { const u = -L + 1 + (2 * L - 2) * hz(i, 60), v = i % 4 ? -29.6 + 6 * hz(i, 61) : 26.8 + 2.6 * hz(i, 61); if (u > -10 && u < 12.5 && v < 0) continue; if (Math.abs(v - VT) < 1.2 && u > 0 && u < 37) continue; const a = 0.25 + 0.55 * hz(i, 62) * hz(i, 63); gema(verde, u, v, a * 0.4, a * 1.2, a, a * 0.8, i % 7 ? m_(tonos.verde, cPasto, hz(i, 64)) : cConc, i); }
        for (let i = 0; i < 1200; i++) { const u = -L + 0.4 + (2 * L - 0.8) * hz(i, 66), v = -29.9 + 5.5 * hz(i, 67) * hz(i, 68); if (Math.abs(u) < 5.2) continue; const a = 0.3 + 0.45 * hz(i, 69), w = TAU * hz(i, 70), c = 0.07 * Math.cos(w), s = 0.07 * Math.sin(w); for (const d of [-0.18, 0, 0.2]) quad(verde, [[u + d - c, v - s, 0], [u + d + c, v + s, 0], [u + d * 2, v, a], [u + d * 2, v, a]], k_(m_(tonos.verde, cPasto, hz(i, 71)), 1.35), [0, -0.3, 1]); }
        poner(suelo, { textura: 0.7 }, 2); poner(pint, { textura: 0.5, desfase: 2 }, 3); poner(obra, { luz: true }, 4); poner(eq, { luz: true }, 4); poner(verde, {}, 4); { const m = poner(hondo, { sombra: 0 }, 4); mats.pop(); sub.push(m.material); }

        // ================= LO QUE SE MUEVE: extractores del techo, montacargas, vapor, árboles, camión, gente
        const EX = []; for (let i = 0; i < 6; i++) EX.push([A0 + 6 + 7.6 * i, VM - 3.2, techoA(VM - 3.2) + 0.2]); const exs = EX.map(([u, v, z]) => { const m = suelta((a) => { tubo(a, [0, 0, -0.3], [0, 0, 0.2], 0.5, cOsc, 16, 0.5, true, Eo); for (let k = 0; k < 14; k++) { const w = TAU * k / 14, x = TAU * (k + 0.7) / 14; quad(a, [[0.55 * Math.cos(w), 0.55 * Math.sin(w), 0.2], [0.8 * Math.cos(x), 0.8 * Math.sin(x), 0.7], [0.45 * Math.cos(x), 0.45 * Math.sin(x), 1.25], [0.25 * Math.cos(w), 0.25 * Math.sin(w), 1.25]], k % 2 ? cAcero : k_(cAcero, 0.7), [Math.cos(w), Math.sin(w), 0.2], Eo); } }, 5); en3(m, u, v, z); return m; });
        const monta = suelta((a) => { const F = El, B = (u0, u1, v0, v1, z0, z1, c) => caja(a, u0, u1, v0, v1, z0, z1, c, null, F); B(-1.3, 0.8, -0.6, 0.6, 0.35, 1.05, cAc); B(-1.45, -0.7, -0.62, 0.62, 0.4, 1.35, cOsc); B(-0.6, 0.0, -0.35, 0.35, 1.05, 1.25, cOsc); B(-0.7, -0.58, -0.35, 0.35, 1.2, 1.8, cOsc); for (const u of [-1.2, 0.6]) for (const v of [-0.55, 0.55]) tubo(a, [u, v, 1], [u > 0 ? 0.35 : u, v, 2.3], 0.05, cOsc, 6, 0.05, true, F); B(-1.3, 0.45, -0.62, 0.62, 2.3, 2.38, cAc);
          for (const v of [-0.4, 0.4]) { B(0.9, 1.05, v - 0.07, v + 0.07, 0.15, 2.6, cAcero); B(1.05, 2.2, v - 0.08, v + 0.08, 0.16, 0.23, cAcero); } B(0.9, 1.05, -0.4, 0.4, 2.45, 2.6, cAcero); for (const u of [-0.95, 0.5]) for (const v of [-0.62, 0.62]) tubo(a, [u, v - 0.12, 0.35], [u, v + 0.12, 0.35], 0.35, cOsc, 18, 0.35, true, F); B(1.1, 2.3, -0.6, 0.6, 0.24, 0.36, cMad); B(1.15, 2.25, -0.55, 0.55, 0.36, 1.35, m_(cMad, tonos.arena, 0.6)); }, 5);
        const vapor = MAQ.PARTICULAS ? MAQ.PARTICULAS.nube(ctx, 420, "humo") : null;
        const op = (k, o) => Object.assign({ tamano: K, lev: 0, orden: 6, semilla: (p.semilla * 13 + k) % 991 }, o);
        const ARB = []; for (let i = 0; i < 44; i++) { const z = i % 3, u = z === 0 ? -127 + 56 * hz(i, 80) : z === 1 ? 88 + 39 * hz(i, 81) : -120 + 240 * hz(i, 82), v = z === 0 ? (hz(i, 83) < 0.6 ? 2 + 24 * hz(i, 84) : -26 + 3 * hz(i, 84)) : z === 1 ? -24 + 48 * hz(i, 84) : 27.6 + 1.2 * hz(i, 84); ARB.push([u, v, TAU * hz(i, 85), 0.75 + 0.5 * hz(i, 86)]); }
        const arb = ctx.flota("arbol", ARB.length, op(1, {}));
        const cam = p.camion && MAQ.OBJETOS.camion ? ctx.flota("camion", 1, op(2, {})) : null, carros = MAQ.OBJETOS.carro ? ctx.flota("carro", 3, op(3, {})) : null;
        // la encargada: la receta de `ejecutiva` con casco, chaleco, pantalón de lona y botas
        const ENC = MAQ.FIGURA && MAQ.OBJETOS.ejecutiva ? "pozoplanta_encargada" : "ejecutiva"; if (ENC !== "ejecutiva" && !MAQ.OBJETOS[ENC]) MAQ.OBJETOS[ENC] = MAQ.FIGURA.crear(Object.assign({}, MAQ.OBJETOS.ejecutiva.receta, { alto_extra: 0.08, tintes: ["celeste", "blanco"], tintes2: ["mezclilla", "mezclilla_oscura"],
          prendas: [{ tipo: "pantalon", color: "tinte2" }, { tipo: "camisa", color: "tinte", manga: "larga", largo: 0.86, cuello: "redondo" }, { tipo: "chaleco", color: "amarillo" }, { tipo: "casco", color: "blanco" }, { tipo: "calzado", estilo: "botas", color: "cuero" }] }));
        // la gente: [tipo, u, v, z, mira (du, dv), pose] o, si camina, [tipo, u0, v0, z, u1, v1, m/s]
        const GEN = [{ t: ENC, u: UM + 2.0, v: VT - 1.6, z: 0, d: [-0.8, -0.5], pose: "hablar" }, { t: "mecanico", u: -3.45, v: -28.7, z: 0.32, d: [1, -0.12], pose: "atender" }, { t: "albanil", u: -36.6, v: -1.6, z: 1.2, d: [1, -0.3], pose: "gesticular" }, { t: "albanil", a: [-50, -1.7], b: [-38, -1.7], z: 1.2, vel: 1.0 },
          { t: "albanil", a: [-12, -17.5], b: [20, -17.5], z: 0.06, vel: 1.2 }, { t: "mecanico", u: 28, v: VT - 1.3, z: 0, d: [0.1, 1], pose: "atender" }, { t: "albanil", u: 5.2, v: 3.6, z: 0.06, d: [-0.4, -1], pose: "hablar" }, { t: "mecanico", u: 3.6, v: 2.6, z: 0.06, d: [0.8, 0.6], pose: "de_pie" }].slice(0, clamp(p.personas | 0, 0, 8));
        const opG = op(4, { pose: (j) => (GEN[j].a ? "caminar" : GEN[j].pose) }), gente = !GEN.length ? null : p.personajes !== false && MAQ.GENTE ? MAQ.GENTE.flota(ctx, (j) => GEN[j].t, GEN.length, opG) : ctx.flota("persona", GEN.length, opG);
        // de noche: el brillo de cada lámpara y su charco en el patio
        let halo = null; if (noche) { const g = new THREE.BufferGeometry(), ch = malla.nueva(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(LU.flatMap(([u, v, z]) => E(u, v, z - 0.1))), 3));
          const mat = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 }, cA: V(cLuz) }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: "uniform float uPx; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uPx / max(1e-3, -mv.z), 3.0, 90.0); }", fragmentShader: "uniform vec3 cA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.8 * exp(-r * r * 7.0) * (1.0 - r); gl_FragColor = vec4(cA * a, a); }" }); halo = new THREE.Points(g, mat); halo.frustumCulled = false; halo.renderOrder = 9; scene.add(halo);
          LU.concat([[0, -27, 6, 1], [UM, -27, 6, 0.8]]).forEach(([u, v, z, k]) => { const q = ch.pos.length / 3, n = 24, rr = Math.min(8, 1.1 * z), c0 = k_(cLuz, 0.2 * k); ch.pos.push(...E(u, v, 0.14)); ch.col.push(c0.r, c0.g, c0.b); for (let i = 0; i < n; i++) { ch.pos.push(...E(u + rr * Math.cos(TAU * i / n), Math.max(-WV + 0.02, v + rr * Math.sin(TAU * i / n)), 0.14)); ch.col.push(0, 0, 0); } for (let i = 0; i < n; i++) ch.idx.push(q, q + 1 + i, q + 1 + ((i + 1) % n)); }); malla.poner(ch, malla.material({ aditivo: true, desfase: 4 }), 5); }

        const fs = clamp(p.fase_s || 3, 0.3, 60), una = (n, t) => { if (ctx.faseEscrita(p.id, n)) return clamp(+ctx.fase(p.id, n) || 0, 0, 1); const d = p[n + "_desde"], b = clamp(+p[n] || 0, 0, 1); return d === null || d === undefined ? b : Math.max(b, liso(+d, +d + fs, t)); };
        const st = { id: p.id, K, M, E, W, Dd, r, uN, uA, uB, uS, uF, mats, sub, espejo, aguja, ejeV, carrete, lampara, cable, punta, US, VS, ZPo, exs, monta, vapor, CH, ARB, arb, cam, carros, GEN, gente, halo, noche, z0: zNivel(p.nivel), z1: zNivel(p.nivel_final), en3, fases: (t) => ({ bajar: una("bajar", t), medir: una("medir", t), subir: una("subir", t) }) };
        st.agua = (t) => mix(st.z0, st.z1, st.fases(t).bajar);                // z del agua dentro del pozo
        MAQ.POZOPLANTA.piezas[p.id] = st; return st;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx, um = ctx.metros(1);
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0, F = s.fases(t), zn = mix(s.z0, s.z1, F.bajar);
        s.uB.value = (s.noche ? 1.9 : 1) * (1 + 0.2 * kb); for (const m of s.mats) m.uniforms.uBrillo.value = 1 + 0.2 * kb; for (const m of s.sub) m.uniforms.uBrillo.value = s.uB.value;
        s.uN.value = zn; s.uA.value = s.z0; s.uS.value = F.subir; s.uF.value = F.subir <= 0.8 ? S_MED * F.subir / 0.8 : mix(S_MED, S_FIN + 1, (F.subir - 0.8) / 0.2);
        s.en3(s.espejo, 0, VC, zn);
        // la sonda: baja, su punta entra al agua y la lámpara enciende; después sigue al nivel
        const zp = mix(-2.2, zn - 0.35, F.medir), lar = s.ZPo - (zp + 1.7); s.en3(s.punta, s.US, s.VS, zp); s.en3(s.cable, s.US, s.VS, s.ZPo); s.cable.scale.set(1, lar, 1);
        s.carrete.setRotationFromAxisAngle(s.ejeV, lar / 0.36); s.lampara.visible = F.medir > 0.985 && (((t * 1.6) % 1) + 1) % 1 < 0.65;
        const caudal = liso(0.78, 0.9, F.subir); s.aguja.setRotationFromAxisAngle(s.ejeV, (215 - 165 * caudal + caudal * (3 * Math.sin(t * 5.1) + 2 * Math.sin(t * 8.3))) * Math.PI / 180);
        s.exs.forEach((m, i) => { m.rotation.y = t * (2.6 + 0.5 * (i % 3)) + i; });
        // el montacargas va y viene entre las tarimas y el andén
        { const T = 16, q = ((t / T + 0.1) % 1 + 1) % 1, k = q < 0.4 ? liso(0, 0.4, q) : q < 0.5 ? 1 : q < 0.9 ? 1 - liso(0.5, 0.9, q) : 0, g = q < 0.4 ? 0 : q < 0.5 ? liso(0.4, 0.5, q) : q < 0.9 ? 1 : 1 + liso(0.9, 1, q); s.en3(s.monta, -55 + 11 * k, -7.2, 0.08); s.monta.rotation.y = s.r + Math.PI * g; }
        if (s.vapor) { s.vapor.limpiar(); const N = 9, T = 7, [x, y] = s.W(...s.CH), base = ctx.V3(x, y, 0).y, lev = (s.E(...s.CH, 27)[1] - base) / um;
          for (let i = 0; i < N; i++) { const tr = (((t + i * T / N) % T) + T) % T, n = Math.floor((t + i * T / N) / T), [xx, yy] = s.W(s.CH[0] + 1.1 * tr, s.CH[1] + 0.3 * tr); s.vapor.rafaga(tr, { x: xx, y: yy, lev, radio_m: 3.4 * s.K, alto_m: 13 * s.K, dur: T, cuantas: 42, semilla: i + 11 * (((n % 7) + 7) % 7), k: 0.5 }); } s.vapor.listo(); }
        const pon = (f, i, u, v, z, a, c, k = 1, vel = 0) => { const [x, y] = s.W(u, v), [dx, dy] = s.Dd(a, c), l = Math.hypot(dx, dy) || 1; f.poner(i, x, y, dx / l, dy / l, k, 0, vel, { z: s.E(u, v, z)[1] }); };
        s.ARB.forEach(([u, v, a, k], i) => pon(s.arb, i, u, v, 0, Math.cos(a), Math.sin(a), k)); s.arb.listo();
        if (s.cam) { pon(s.cam, 0, -34, -8.6, 0.07, 0, -1); s.cam.listo(); }
        if (s.carros) { [60, 68, 76].forEach((u, i) => pon(s.carros, i, u, -9.6, 0.08, 0, i === 1 ? -1 : 1)); s.carros.listo(); }
        if (s.gente) { s.GEN.forEach((g, j) => { if (!g.a) return pon(s.gente, j, g.u, g.v, g.z, g.d[0], g.d[1]);
            const l = Math.hypot(g.b[0] - g.a[0], g.b[1] - g.a[1]), q = (((g.vel * t + 0.3 * l) % (2 * l)) + 2 * l) % (2 * l), vu = q > l, k = (vu ? 2 * l - q : q) / l, sg = vu ? -1 : 1; pon(s.gente, j, mix(g.a[0], g.b[0], k), mix(g.a[1], g.b[1], k) + 0.35 * sg, g.z, sg * (g.b[0] - g.a[0]), sg * (g.b[1] - g.a[1]), 1, g.vel); }); s.gente.listo(); }
        if (s.halo) s.halo.material.uniforms.uPx.value = 3.4 * s.M * ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
