// Pieza «ciudadbarro» (ficha: ciudadbarro.json; reglas: scripts/maqueta_tipos/ciudadbarro.py): una ciudad maya preclásica
// de tierras altas, genérica (Esquema), en un valle abierto rodeado de montañas. Todo en METROS locales (u hacia `rumbo`,
// por donde la herradura abre y sale el canal; v a su izquierda); la disposición la calcula el resolver.
// - El VALLE: un bloque con su canto; la meseta a LEV m sobre la mesa con pasto en dos tonos, las montañas del borde
//   (más verdes, con árboles), la BARRANCA que corta el bloque a lo ancho del lado +u y el LAGO al centro: su fondo es de
//   lodo pardo, cubierto por el agua (un disco con orilla irregular que brilla).
// - Los MONTÍCULOS: plataformas de barro de un solo tono, lisas, de planta rectangular redondeada (superelipse) con la
//   falda un poco abombada, sin piedra ni pintura; los que tienen escalinata la llevan en la cara que mira al lago, y en la
//   cima una casita genérica de madera y paja (muro, postes, techo de cuatro aguas, puerta; de noche, la puerta encendida).
//   El mayor va al fondo de la herradura, con tres casitas. Los JUEGOS DE PELOTA: dos montículos largos y bajos con un patio
//   apisonado entre ellos (genérico, sin forma en I). PLAZAS apisonadas frente a los montículos.
// - El CANAL: excavado en la tierra (bordos de la tierra sacada, paredes y fondo) de la orilla del lago a la barranca; su
//   agua corre con la fase «canal» y cae por la pared de la barranca.
// - VIDA: gente que camina por las plazas, que sube y baja escalinatas y que platica de pie; árboles dispersos; humo de
//   algunas casitas; el agua brilla. De noche (ES.noche): puertas encendidas y fogatas en las plazas.
// - FASES (ctx.fase(id, …), 0–1; sin evento, su parámetro): «levantar» (los montículos brotan del suelo uno tras otro, del
//   fondo de la herradura hacia la boca), «canal» (el agua llena el canal desde el lago) y «secar» (el lago baja y se
//   encoge hasta un charco, queda el fondo pardo, el canal se vacía y la gente se detiene).
// - `resaltar` con `elemento`: 0 = el lago, 1 = el montículo mayor, 2… = cada juego de pelota (al acento); sin elemento, la
//   pieza se aviva entera. Publica MAQ.CIUDADBARRO.piezas[id] = {W, P3, alto, estado(t)}.
// Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin); sin texto ni números en el 3D. Seek puro (todo sale de t y ctx.hash).
(function (MAQ) {
  MAQ.CIUDADBARRO = MAQ.CIUDADBARRO || { piezas: {} };
  MAQ.PIEZAS.ciudadbarro = {
    orden: 73,                       // después de los eventos: lee las fases que escriban en este cuadro
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, clamp, uComun, GLSL_COMUN } = ctx;
      const noche = !!ES.noche, TAU = 2 * Math.PI;
      const liso = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
      const C = (k) => lin(COL[k] || COL.tierra_media);
      // ---- colores (todos del estilo)
      const cBarro = C("tierra_media").lerp(C("tierra_alta"), 0.35).lerp(tonos.muro, 0.12).multiplyScalar(noche ? 1.15 : 1.0);
      const cBarroTapa = cBarro.clone().lerp(tonos.arena, 0.2);
      const cPasto = tonos.campo.clone().lerp(tonos.verde, 0.45), cPasto2 = tonos.campo2.clone().lerp(tonos.arena, 0.12);
      const cMonte = tonos.verde.clone().lerp(tonos.linea, 0.12).multiplyScalar(0.86);
      const cApis = tonos.arena.clone().lerp(cBarro, 0.45);
      const cLodo = C("tierra_media").lerp(tonos.linea, 0.38).multiplyScalar(0.78);
      const cRoca = C("tierra_media").lerp(tonos.linea, 0.25).multiplyScalar(0.72);
      const cCanto = C("tierra_media").lerp(tonos.linea, 0.35).multiplyScalar(0.7);
      const cBordo = cBarro.clone().lerp(cPasto, 0.25).multiplyScalar(0.9), cZanja = cLodo.clone().multiplyScalar(0.8);
      const cMadera = tonos.linea.clone().lerp(C("tierra_media"), 0.5), cMuro = C("tierra_alta").lerp(C("tierra_media"), 0.45);
      const cPaja = C("tierra_alta").lerp(C("luces"), 0.22).lerp(C("tierra_media"), 0.2);
      const cPuerta = tonos.linea.clone().multiplyScalar(0.45), cLuz = C("luces");
      const cAgua = tonos.agua.clone(), cAcento = C("acento"), cHumo = tonos.muro.clone().lerp(C("costa"), 0.5);
      const c = new THREE.Color();
      const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
      // el agua: color por vértice, se llena hasta uFill (metros a lo largo de aS) y se angosta con uAncho (aW: −1…1)
      const matAgua = () => new THREE.ShaderMaterial({
        uniforms: { ...uComun(), uBrillo: { value: 1 }, uFill: { value: 1e9 }, uAncho: { value: 1 }, cTinte: { value: cAcento.clone() }, uTinte: { value: 0 }, cFr: { value: cLuz.clone() } },
        side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
        vertexShader: "attribute vec3 color; attribute float aS; attribute float aW; varying vec3 vCol, vPos; varying float vS, vW;" +
          "void main(){ vCol = color; vS = aS; vW = aW; vec4 w = modelMatrix * vec4(position, 1.0); vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
        fragmentShader: GLSL_COMUN + "uniform float uBrillo, uFill, uAncho, uTinte; uniform vec3 cTinte, cFr; varying vec3 vCol, vPos; varying float vS, vW;" +
          "void main(){ if (vS > uFill || abs(vW) > uAncho) discard;" +
          " float br = 1.0 + 0.09 * sin(uT * 1.6 + vPos.x * 0.08 + vPos.z * 0.05) + 0.06 * sin(uT * 2.7 - vPos.z * 0.21 + vPos.x * 0.03);" +
          " float fr = exp(-pow((uFill - vS) / 7.0, 2.0)) * step(uFill, 1e6);" +
          " vec3 c = mix(vCol, cTinte, uTinte) * uBrillo * br + cFr * fr * 0.35;" +
          " gl_FragColor = vec4(salida(niebla(c, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }" });
      const geoAgua = (a) => {
        const g = malla.geometria(a);
        g.setAttribute("aS", new THREE.BufferAttribute(new Float32Array(a.s), 1));
        g.setAttribute("aW", new THREE.BufferAttribute(new Float32Array(a.w), 1));
        return g;
      };

      return piezas.map((p, np) => {
        const M = ctx.metros(1), L = p.L, HALF = L / 2, LEV = p.LEV, S = L / 1200;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const base0 = ctx.suelo(p.x, p.y);
        const P3 = (u, v, h) => { const [x, y] = W(u, v); return [x, base0 + h * M, -y]; };
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        // ---------------- el terreno (metros sobre la mesa)
        const LG = p.lago, BU = p.barranca_u, WB = clamp(0.03 * L, 22, 50), HM = clamp(0.085 * L, 50, 190);
        const orilla = (th) => 0.9 + 0.2 * ruido(Math.cos(th) * 3 + 7, Math.sin(th) * 3 + 7, 1.4, 9);
        const rl = (u, v) => { const du = (u - LG.u) / LG.a, dv = (v - LG.v) / LG.b; const q = Math.hypot(du, dv) / orilla(Math.atan2(dv, du)); return q * q; };
        const ejeB = (v) => BU + 0.015 * L * Math.sin(v / (0.09 * L) + p.semilla);
        const PL = p.plazas;
        const plaza = (u, v) => { let m = 0; for (const [pu, pv, pr] of PL) m = Math.max(m, 1 - liso(pr * 0.75, pr * 1.08, Math.hypot(u - pu, v - pv))); return m; };
        const campo = (u, v) => {
          const de = HALF - Math.pow(Math.pow(Math.abs(u), 6) + Math.pow(Math.abs(v), 6), 1 / 6);
          const q = rl(u, v), cerca = liso(1.0, 1.6, q), pz = plaza(u, v);
          let h = LEV + ((ruido(u, v, 90, 1) - 0.5) * 1.4 + (ruido(u, v, 25, 2) - 0.5) * 0.5) * cerca * (1 - pz);
          const ring = liso(0.17 * L, 0.06 * L, de) * (1 - 0.6 * liso(0.05 * L, 0, de));
          const mt = HM * ring * (0.5 + 0.65 * ruido(u, v, 0.12 * L, 3)) + 0.08 * HM * ring * ruido(u, v, 35, 4);
          h += mt;
          if (q < 1.0) h -= 6 * (1 - q);
          const d = Math.abs(u - ejeB(v)), kb = liso(WB * 0.5, WB, d);
          const fondo = LEV - 20 + 0.6 * ruido(u, v, 12, 5);
          h = fondo + (h - fondo) * kb;
          return { h, ring, q, pz, kb, mt };
        };
        const alto = (u, v) => campo(u, v).h;
        // el terreno: rejilla NG × NG con color por vértice ya sombreado, y su canto
        const NG = 128, g = L / NG, T = malla.nueva(), H = [], INF = [];
        for (let j = 0; j <= NG; j++) for (let i = 0; i <= NG; i++) { const o = campo(-HALF + i * g, -HALF + j * g); H.push(o.h); INF.push(o); }
        const idx = (i, j) => j * (NG + 1) + i, EXH = 1.4;
        for (let j = 0; j <= NG; j++) for (let i = 0; i <= NG; i++) {
          const u = -HALF + i * g, v = -HALF + j * g, o = INF[idx(i, j)];
          const hx = (H[idx(Math.min(NG, i + 1), j)] - H[idx(Math.max(0, i - 1), j)]) / ((Math.min(NG, i + 1) - Math.max(0, i - 1)) * g);
          const hv = (H[idx(i, Math.min(NG, j + 1))] - H[idx(i, Math.max(0, j - 1))]) / ((Math.min(NG, j + 1) - Math.max(0, j - 1)) * g);
          const gx = (hx * ux - hv * uy) * EXH, gn = (hx * uy + hv * ux) * EXH, nl = Math.hypot(gx, 1, gn);
          const sh = sombra(-gx / nl, 1 / nl, gn / nl);
          const n1 = ruido(u, v, 60, 11), n2 = ruido(u, v, 7, 12);
          c.copy(cPasto).lerp(cPasto2, liso(0.35, 0.8, n1));
          c.lerp(cMonte, clamp(o.mt / (0.35 * HM), 0, 1) * 0.85);
          c.lerp(cApis, 0.85 * o.pz);
          if (o.q < 1.25) c.lerp(cLodo, o.q < 1.0 ? 1 : 1 - liso(1.0, 1.25, o.q) * 0.9);
          c.lerp(cRoca, (1 - o.kb) * 0.9);
          c.multiplyScalar(sh * (0.9 + 0.16 * n2));
          T.col.push(c.r, c.g, c.b);
          const P = P3(u, v, o.h); T.pos.push(P[0], P[1], P[2]);
        }
        for (let j = 0; j < NG; j++) for (let i = 0; i < NG; i++) { const a = idx(i, j), b = idx(i + 1, j), d = idx(i, j + 1), e = idx(i + 1, j + 1); T.idx.push(a, b, e, a, e, d); }
        const borde = (pts, out) => {
          const sh = sombra(out[0], 0, out[1]);
          for (let k = 0; k < pts.length - 1; k++) {
            const [u0, v0, h0] = pts[k], [u1, v1, h1] = pts[k + 1], q = T.pos.length / 3;
            for (const [uu, vv, hh] of [[u0, v0, h0], [u1, v1, h1], [u1, v1, 0], [u0, v0, 0]]) {
              const P = P3(uu, vv, hh); T.pos.push(P[0], P[1], P[2]); const kk = hh > 0 ? 1 : 0.7;
              T.col.push(cCanto.r * sh * kk, cCanto.g * sh * kk, cCanto.b * sh * kk);
            }
            T.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
        };
        const lado = (f) => { const a = []; for (let k = 0; k <= NG; k++) a.push(f(k)); return a; };
        const dirE = (du, dv) => [du * ux - dv * uy, -(du * uy + dv * ux)];
        borde(lado((k) => [-HALF + k * g, -HALF, H[idx(k, 0)]]), dirE(0, -1));
        borde(lado((k) => [-HALF + k * g, HALF, H[idx(k, NG)]]), dirE(0, 1));
        borde(lado((k) => [-HALF, -HALF + k * g, H[idx(0, k)]]), dirE(-1, 0));
        borde(lado((k) => [HALF, -HALF + k * g, H[idx(NG, k)]]), dirE(1, 0));
        const matTer = malla.material({ textura: 0.45 });
        malla.poner(T, matTer, 2);
        const mats = [matTer];

        // ---------------- caras con su luz: P = puntos de escena (3 o 4), C = un punto de adentro (la normal sale hacia afuera)
        const cara = (acc, P, col, Cin, k) => {
          const A = P[0], B = P[1], D = P[P.length - 1];
          const e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
          if (Cin && nx * (A[0] - Cin[0]) + ny * (A[1] - Cin[1]) + nz * (A[2] - Cin[2]) < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const sb = sombra(nx, ny, nz) * (k || 1), q = acc.pos.length / 3;
          for (const Q of P) { acc.pos.push(Q[0], Q[1], Q[2]); acc.col.push(col.r * sb, col.g * sb, col.b * sb); }
          acc.idx.push(q, q + 1, q + 2); if (P.length === 4) acc.idx.push(q, q + 2, q + 3);
        };
        // un marco local (centro cu, cv; giro rot; suelo g0) → puntos de escena
        const marco = (cu, cv, rot, g0) => { const cr = Math.cos(rot), sr = Math.sin(rot);
          return (x, y, h) => P3(cu + x * cr - y * sr, cv + x * sr + y * cr, g0 + h); };
        // la casita de madera y paja: centro local (x0, y0), medio largo hw (a lo largo de x), medio ancho hd, sobre hb
        const choza = (acc, F, x0, y0, hb, hw, hd, kk) => {
          const HW = 2.4, ov = 0.7, Ci = F(x0, y0, hb + 1.2);
          const Q = (x, y, h) => F(x0 + x, y0 + y, hb + h);
          const cm = cMuro.clone().multiplyScalar(0.92 + 0.12 * hz(kk, 61));
          cara(acc, [Q(hw, -hd, -0.3), Q(hw, hd, -0.3), Q(hw, hd, HW), Q(hw, -hd, HW)], cm, Ci);
          cara(acc, [Q(-hw, -hd, -0.3), Q(-hw, hd, -0.3), Q(-hw, hd, HW), Q(-hw, -hd, HW)], cm, Ci);
          cara(acc, [Q(-hw, hd, -0.3), Q(hw, hd, -0.3), Q(hw, hd, HW), Q(-hw, hd, HW)], cm, Ci);
          cara(acc, [Q(-hw, -hd, -0.3), Q(hw, -hd, -0.3), Q(hw, -hd, HW), Q(-hw, -hd, HW)], cm, Ci);
          // los postes de las esquinas
          for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
            const px = sx * (hw + 0.05), py = sy * (hd + 0.05), t = 0.22, Cp = Q(px, py, 1);
            for (const [ax, ay] of [[t, 0], [-t, 0], [0, t], [0, -t]]) {
              const bx = ay ? t : 0, by = ax ? t : 0;
              cara(acc, [Q(px + ax - bx, py + ay - by, -0.3), Q(px + ax + bx, py + ay + by, -0.3), Q(px + ax + bx, py + ay + by, HW + 0.1), Q(px + ax - bx, py + ay - by, HW + 0.1)], cMadera, Cp);
            }
          }
          // la puerta (en +x): de noche, encendida
          const d0 = acc.pos.length / 3, dw = Math.min(0.6, hd * 0.3);
          cara(acc, [Q(hw + 0.06, -dw, 0), Q(hw + 0.06, dw, 0), Q(hw + 0.06, dw, 1.8), Q(hw + 0.06, -dw, 1.8)], noche ? cLuz : cPuerta, null, noche ? 1.6 : 1);
          if (noche) malla.marcarLuz(acc, d0, 1);
          // el techo de paja a cuatro aguas (la cumbrera a lo largo del lado mayor)
          const ex = hw + ov, ey = hd + ov, hr = Math.min(3.6, 0.7 * Math.min(hw, hd) + 1.3), rx = Math.max(0, hw - hd), Cr = Q(0, 0, HW + 0.2);
          const cp = cPaja.clone().multiplyScalar(0.9 + 0.15 * hz(kk, 62));
          cara(acc, [Q(-ex, ey, HW - 0.15), Q(ex, ey, HW - 0.15), Q(rx, 0, HW + hr), Q(-rx, 0, HW + hr)], cp, Cr);
          cara(acc, [Q(-ex, -ey, HW - 0.15), Q(ex, -ey, HW - 0.15), Q(rx, 0, HW + hr), Q(-rx, 0, HW + hr)], cp, Cr);
          cara(acc, [Q(ex, -ey, HW - 0.15), Q(ex, ey, HW - 0.15), Q(rx, 0, HW + hr)], cp, Cr);
          cara(acc, [Q(-ex, -ey, HW - 0.15), Q(-ex, ey, HW - 0.15), Q(-rx, 0, HW + hr)], cp, Cr);
          // el canto del alero (el grueso de la paja)
          const cf = cp.clone().multiplyScalar(0.7);
          for (const [a, b] of [[[ex, -ey], [ex, ey]], [[ex, ey], [-ex, ey]], [[-ex, ey], [-ex, -ey]], [[-ex, -ey], [ex, -ey]]])
            cara(acc, [Q(a[0], a[1], HW - 0.15), Q(b[0], b[1], HW - 0.15), Q(b[0], b[1], HW - 0.55), Q(a[0], a[1], HW - 0.55)], cf, Cr);
          return Q(0, 0, HW + hr);
        };
        // un montículo: [u, v, a, b, H, rot, orden, escalinata]; el frente (+x local) mira al lago. Devuelve la cima y la escalinata
        const NS = 28;
        const monticulo = (acc, m, kk, chozas) => {
          const [mu, mv, a, b, Hm, rot, , esc] = m, g0 = alto(mu, mv);
          const F = marco(mu, mv, rot, g0);
          const at = Math.max(a * 0.35, a - 1.25 * Hm), bt = Math.max(b * 0.32, b - 1.25 * Hm);
          const anillos = [[a + 1.2, b + 1.2, -1.4], [a, b, 0], [a + (at - a) * 0.45 + 0.5, b + (bt - b) * 0.45 + 0.5, 0.45 * Hm], [at + 0.7, bt + 0.7, 0.93 * Hm], [at, bt, Hm]];
          const R = anillos.map(([A, B, h], ri) => {
            const out = [];
            for (let k = 0; k < NS; k++) {
              const ph = TAU * (k + 0.5) / NS, cs = Math.cos(ph), sn = Math.sin(ph);
              const j = ri >= 3 ? 1 : 1 + 0.05 * (hz(kk * 131 + k, 70 + ri) - 0.5);
              out.push(F(A * j * Math.sign(cs) * Math.sqrt(Math.abs(cs)), B * j * Math.sign(sn) * Math.sqrt(Math.abs(sn)), h + (ri === 2 ? 0.4 * (hz(kk * 17 + k, 75) - 0.5) : 0)));
            }
            return out;
          });
          const Ci = F(0, 0, Hm * 0.3);
          for (let ri = 0; ri < R.length - 1; ri++) for (let k = 0; k < NS; k++) {
            const k1 = (k + 1) % NS, cc = cBarro.clone().multiplyScalar(0.94 + 0.1 * hz(kk * 977 + ri * 31 + k, 71));
            cara(acc, [R[ri][k], R[ri][k1], R[ri + 1][k1], R[ri + 1][k]], cc, Ci);
          }
          const top = F(0, 0, Hm + 0.15);
          for (let k = 0; k < NS; k++) cara(acc, [R[4][k], R[4][(k + 1) % NS], top], cBarroTapa, Ci);
          // la escalinata simple de barro en el frente
          let st = null;
          if (esc) {
            const w = clamp(b * 0.12, 2.2, 5), xa = a + 0.6, xt = at + 0.3, n = Math.max(4, Math.round(Hm / 0.7));
            const cE = cBarro.clone().multiplyScalar(0.9), cH = cBarro.clone().lerp(cBarroTapa, 0.5);
            for (let k = 0; k < n; k++) {
              const x0 = xa + (xt - xa) * k / n, x1 = xa + (xt - xa) * (k + 1) / n, h0 = Hm * k / n, h1 = Hm * (k + 1) / n, Cs = F(x0 - 2, 0, h0 - 1);
              cara(acc, [F(x0, -w, h0 - 0.4), F(x0, w, h0 - 0.4), F(x0, w, h1), F(x0, -w, h1)], cE, Cs);
              cara(acc, [F(x0, -w, h1), F(x0, w, h1), F(x1, w, h1), F(x1, -w, h1)], cH, null);
              for (const sy of [-1, 1]) cara(acc, [F(x0, sy * w, h1), F(x1, sy * w, h1), F(x1, sy * w, h1 - 1.7), F(x0, sy * w, h1 - 1.7)], cE, F(x0, 0, h1 - 1));
            }
            st = { F, xa, xt, H: Hm, w };
          }
          // las casitas de la cima
          const cimas = [];
          if (chozas) {
            const hw = clamp(Math.min(at, bt) * (chozas > 1 ? 0.3 : 0.45), 2.2, chozas > 1 ? 8 : 5.5), hd = hw * (0.7 + 0.2 * hz(kk, 63));
            cimas.push(choza(acc, F, -at * 0.25, 0, Hm, hw, hd, kk));
            if (chozas > 1) for (const sy of [-1, 1]) cimas.push(choza(acc, F, at * 0.3, sy * bt * 0.55, Hm, hw * 0.55, hd * 0.6, kk + sy * 7));
          }
          return { st, cimas, F, g0, at, bt };
        };

        // ---------------- los montículos (un grupo por montículo: brotan con «levantar»)
        const MON = p.monticulos, NMON = MON.length;
        const AM = malla.nueva(), infoM = [];
        MON.forEach((m, i) => {
          const d0 = AM.pos.length / 3;
          infoM.push(monticulo(AM, m, i + 1, m[7] && m[4] >= 6 ? 1 : 0));
          malla.marcarGrupo(AM, d0, i + 1);
        });
        const matM = malla.material({ grupos: Math.max(1, NMON), luz: true, textura: 0.35 });
        if (NMON) malla.poner(AM, matM, 3);
        mats.push(matM);
        // el mayor (su propia malla: se resalta solo)
        const AY = malla.nueva(), infoY = monticulo(AY, p.mayor, 999, 3);
        // antorchas a los lados de la escalinata, arriba (de noche encendidas)
        if (infoY.st) for (const sy of [-1, 1]) {
          const F = infoY.st.F, x = infoY.st.xt - 0.6, y = sy * (infoY.st.w + 1.2), h = p.mayor[4], Cp = F(x, y, h + 1);
          for (const [ax, ay] of [[0.2, 0], [-0.2, 0], [0, 0.2], [0, -0.2]]) cara(AY, [F(x + ax - (ay ? 0.2 : 0), y + ay - (ax ? 0.2 : 0), h), F(x + ax + (ay ? 0.2 : 0), y + ay + (ax ? 0.2 : 0), h), F(x + ax + (ay ? 0.2 : 0), y + ay + (ax ? 0.2 : 0), h + 1.8), F(x + ax - (ay ? 0.2 : 0), y + ay - (ax ? 0.2 : 0), h + 1.8)], cMadera, Cp);
          const d0 = AY.pos.length / 3;
          for (const [ax, ay] of [[0.45, 0], [0, 0.45]]) cara(AY, [F(x - ax, y - ay, h + 1.8), F(x + ax, y + ay, h + 1.8), F(x + ax * 0.4, y + ay * 0.4, h + 2.7), F(x - ax * 0.4, y - ay * 0.4, h + 2.7)], noche ? cLuz : cMadera, null, noche ? 1.8 : 0.8);
          if (noche) malla.marcarLuz(AY, d0, 1);
        }
        const matY = malla.material({ luz: true, textura: 0.35 }), meshY = malla.poner(AY, matY, 3); mats.push(matY);
        // los juegos de pelota: dos montículos largos y bajos con un patio apisonado entre ellos
        const juegos = p.juegos.map(([ju, jv, jr, largo], j) => {
          const A = malla.nueva(), patio = 6, bj = 7;
          for (const sy of [-1, 1]) {
            const cu = ju - Math.sin(jr) * sy * (patio + bj), cv = jv + Math.cos(jr) * sy * (patio + bj);
            monticulo(A, [cu, cv, largo / 2, bj, 5.5, jr, 0, 0], 500 + j * 3 + sy, 0);
          }
          const F = marco(ju, jv, jr, alto(ju, jv)), a = largo / 2 + 4;
          cara(A, [F(-a, -patio, 0.12), F(a, -patio, 0.12), F(a, patio, 0.12), F(-a, patio, 0.12)], cApis.clone().lerp(tonos.arena, 0.35), null);
          const mt = malla.material({ textura: 0.35, desfase: 1 }), mesh = malla.poner(A, mt, 3); mats.push(mt);
          return { mesh, mt };
        });

        // ---------------- el lago: un disco de agua con la orilla del terreno (se encoge y baja con «secar»)
        const LA = malla.nueva(); LA.s = []; LA.w = [];
        { const n = 64, sh = sombra(0, 1, 0);
          c.copy(cAgua).multiplyScalar(sh); LA.pos.push(0, 0, 0); LA.col.push(c.r, c.g, c.b); LA.s.push(0); LA.w.push(0);
          for (let i = 0; i < n; i++) {
            const th = TAU * i / n, o = orilla(th), du = Math.cos(th) * o * LG.a, dv = Math.sin(th) * o * LG.b;
            c.copy(cAgua).multiplyScalar(sh * 1.08); LA.pos.push(du * M, 0, -dv * M); LA.col.push(c.r, c.g, c.b); LA.s.push(0); LA.w.push(0);
          }
          for (let i = 0; i < n; i++) LA.idx.push(0, 1 + i, 1 + ((i + 1) % n)); }
        const matLago = matAgua(), meshLago = new THREE.Mesh(geoAgua(LA), matLago);
        { const [x, y] = W(LG.u, LG.v); meshLago.position.set(x, 0, -y); meshLago.rotation.y = r; }
        meshLago.frustumCulled = false; meshLago.renderOrder = 4; scene.add(meshLago);

        // ---------------- el canal: bordos, zanja y su agua (que sigue por la pared de la barranca hasta el fondo)
        let canal = null;
        if (p.canal && p.canal_pts.length > 1) {
          const cp = p.canal_pts.slice(), ult = cp[cp.length - 1];
          for (let k = 1; k <= 4; k++) cp.push([ult[0] + (ejeB(ult[1]) - ult[0]) * k / 4, ult[1]]);
          const nB = p.canal_pts.length, Sx = [0];
          for (let i = 1; i < cp.length; i++) Sx.push(Sx[i - 1] + Math.hypot(cp[i][0] - cp[i - 1][0], cp[i][1] - cp[i - 1][1]));
          const nor = (i) => { const a = cp[Math.max(0, i - 1)], b = cp[Math.min(cp.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
          const WC = 8;                                       // medio ancho de la zanja (m)
          // bordos y zanja: franjas a lo ancho (offset, alto sobre el terreno, color), solo en el tramo del valle
          const Z = malla.nueva(), perfil = [[-WC - 8, 0.15, cBordo], [-WC - 3, 1.4, cBordo], [-WC, 0.3, cZanja.clone().lerp(cBordo, 0.4)], [-WC + 2.5, 0.3, cZanja.clone().multiplyScalar(0.8)], [0, 0.3, cZanja],
            [WC - 2.5, 0.3, cZanja.clone().multiplyScalar(0.8)], [WC, 0.3, cZanja.clone().lerp(cBordo, 0.4)], [WC + 3, 1.4, cBordo], [WC + 8, 0.15, cBordo]];
          for (let i = 0; i < nB; i++) {
            const [nu, nv] = nor(i);
            perfil.forEach(([o, hh, col], k) => {
              const u = cp[i][0] + nu * o, v = cp[i][1] + nv * o, P = P3(u, v, alto(u, v) + hh);
              const lado = k === 1 || k === 7 ? 1.08 : k === 0 || k === 8 ? 0.95 : 1;
              const sb = sombra(o < 0 ? -0.3 : 0.3, 1, 0) * lado; Z.pos.push(P[0], P[1], P[2]); Z.col.push(col.r * sb, col.g * sb, col.b * sb);
            });
            if (i) { const q0 = (i - 1) * perfil.length, q1 = i * perfil.length;
              for (let k = 0; k < perfil.length - 1; k++) Z.idx.push(q0 + k, q0 + k + 1, q1 + k + 1, q0 + k, q1 + k + 1, q1 + k); }
          }
          const matZ = malla.material({ desfase: 2, textura: 0.4 }); malla.poner(Z, matZ, 3); mats.push(matZ);
          // el agua
          const A = malla.nueva(); A.s = []; A.w = [];
          const sh = sombra(0, 1, 0), wa = WC - 2.2;
          for (let i = 0; i < cp.length; i++) {
            const [nu, nv] = nor(i), cae = i >= nB;
            for (const sgn of [-1, 0, 1]) {
              const u = cp[i][0] + nu * wa * sgn, v = cp[i][1] + nv * wa * sgn, P = P3(u, v, alto(u, v) + (cae ? 1.4 : 0.42));
              c.copy(cAgua).multiplyScalar(sh * (cae ? 1.15 : 1)); A.pos.push(P[0], P[1], P[2]); A.col.push(c.r, c.g, c.b); A.s.push(Sx[i]); A.w.push(sgn);
            }
            if (i) { const q0 = (i - 1) * 3, q1 = i * 3; for (let k = 0; k < 2; k++) A.idx.push(q0 + k, q0 + k + 1, q1 + k + 1, q0 + k, q1 + k + 1, q1 + k); }
          }
          const matC = matAgua(), meshC = new THREE.Mesh(geoAgua(A), matC); meshC.frustumCulled = false; meshC.renderOrder = 4; scene.add(meshC);
          // el hilo de agua en el fondo de la barranca (crece a los dos lados de donde cae el canal)
          const B = malla.nueva(); B.s = []; B.w = [];
          const vE = ult[1], nb = 40, LB = 0.14 * L;
          for (let i = 0; i <= nb; i++) {
            const v = vE - LB + 2 * LB * i / nb, ue = ejeB(v);
            for (const sgn of [-1, 1]) { const P = P3(ue + sgn * 3.5, v, alto(ue, v) + 0.35); c.copy(cAgua).multiplyScalar(sh * 0.95); B.pos.push(P[0], P[1], P[2]); B.col.push(c.r, c.g, c.b); B.s.push(Math.abs(v - vE)); B.w.push(sgn); }
            if (i) { const q = i * 2; B.idx.push(q - 2, q - 1, q + 1, q - 2, q + 1, q); }
          }
          const matB = matAgua(), meshB = new THREE.Mesh(geoAgua(B), matB); meshB.frustumCulled = false; meshB.renderOrder = 4; scene.add(meshB);
          canal = { matC, matB, LT: Sx[Sx.length - 1], LB };
        }

        // ---------------- árboles dispersos (valle) y en las montañas
        const ocupa = (u, v) => {
          if (rl(u, v) < 1.3) return true;
          if (Math.abs(u - ejeB(v)) < WB + 6) return true;
          if (plaza(u, v) > 0.05) return true;
          for (const m of MON) if (Math.hypot(u - m[0], v - m[1]) < Math.max(m[2], m[3]) + 8) return true;
          if (Math.hypot(u - p.mayor[0], v - p.mayor[1]) < p.mayor[2] + 10) return true;
          for (const j of p.juegos) if (Math.hypot(u - j[0], v - j[1]) < j[3] / 2 + 22) return true;
          if (p.canal) for (const q of p.canal_pts) if (Math.hypot(u - q[0], v - q[1]) < 22) return true;
          return Math.max(Math.abs(u), Math.abs(v)) > HALF - 10;
        };
        const AR = [];
        { const nv = Math.round(clamp(60 * S * S, 20, 150)), nm = Math.round(clamp(110 * S, 40, 200));
          for (let k = 0, it = 0; AR.length < nv && it < nv * 30; it++) {
            const u = (hz(it, 80) - 0.5) * L * 0.84, v = (hz(it, 81) - 0.5) * L * 0.84, o = campo(u, v);
            if (o.ring > 0.25 || ocupa(u, v)) continue;
            AR.push([u, v, o.h, hz(it, 82) * TAU, 0]); k++;
          }
          for (let it = 0, n0 = AR.length; AR.length < n0 + nm && it < nm * 30; it++) {
            const u = (hz(it, 83) - 0.5) * L * 0.97, v = (hz(it, 84) - 0.5) * L * 0.97, o = campo(u, v);
            if (o.ring < 0.3 || o.kb < 0.9 || Math.max(Math.abs(u), Math.abs(v)) > HALF - 6 || ruido(u, v, 0.06 * L, 13) < 0.42) continue;
            AR.push([u, v, o.h, hz(it, 85) * TAU, 1]);
          }
        }
        const flA = AR.length ? ctx.flota("arbol", AR.length, { tamano: 1.8, orden: 5, semilla: (p.semilla * 7 + np * 3) % 991, pieza: p.id,
          pose: (i) => (AR[i] && AR[i][4] ? "conifera" : null) }) : null;
        if (flA) { AR.forEach(([u, v, h, a], i) => { const [x, y] = W(u, v), [dx, dy] = [Math.cos(a), Math.sin(a)]; flA.poner(i, x, y, dx, dy, 1, 0, null, { z: base0 + (h - 0.3) * M }); }); flA.listo(); }

        // ---------------- el humo de algunas casitas y, de noche, fogatas en las plazas
        const uPx = { value: 1 }, uT = { value: 0 };
        const fuentes = [];
        infoM.forEach((f, i) => { if (f.cimas.length && hz(i, 90) < 0.3 && fuentes.length < 5) fuentes.push({ P: f.cimas[0], f: hz(i, 91), g: i + 1 }); });
        if (infoY.cimas.length) fuentes.push({ P: infoY.cimas[0], f: 0.37, g: 0 });
        const fog = noche ? PL.slice(0, 4).map(([u, v], k) => [u + 6 * (hz(k, 92) - 0.5), v + 6 * (hz(k, 93) - 0.5)]) : [];
        if (fog.length) {
          const AF = malla.nueva();
          fog.forEach(([u, v]) => { const h = alto(u, v), F = marco(u, v, 0, h), d0 = AF.pos.length / 3;
            for (const [ax, ay] of [[0.9, 0], [0, 0.9]]) cara(AF, [F(-ax, -ay, 0), F(ax, ay, 0), F(ax * 0.2, ay * 0.2, 1.6)], cLuz, null, 1.8);
            malla.marcarLuz(AF, d0, 1); fuentes.push({ P: F(0, 0, 1.4), f: hz(u | 0, 94), g: -1 }); });
          const mf = malla.material({ luz: true }); malla.poner(AF, mf, 4);
        }
        let humo = null;
        if (fuentes.length) {
          const NPh = 7, gh = new THREE.BufferGeometry(), pos = new Float32Array(fuentes.length * NPh * 3), fa = new Float32Array(fuentes.length * NPh * 2);
          fuentes.forEach((h, i) => { for (let j = 0; j < NPh; j++) { pos.set(h.P, (i * NPh + j) * 3); fa[(i * NPh + j) * 2] = h.f; fa[(i * NPh + j) * 2 + 1] = j / NPh; } });
          gh.setAttribute("position", new THREE.BufferAttribute(pos, 3)); gh.setAttribute("aF", new THREE.BufferAttribute(fa, 2));
          const vi = [Math.cos(r + 2.2), -Math.sin(r + 2.2)];
          const matH = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uM: { value: M }, uV: { value: new THREE.Vector2(vi[0], vi[1]) }, cA: { value: cHumo.clone() }, uK: { value: noche ? 0.18 : 0.42 } },
            transparent: true, depthWrite: false,
            vertexShader: "uniform float uPx, uT, uM; uniform vec2 uV; attribute vec2 aF; varying float vA; void main(){ float a = fract(uT / 9.0 + aF.x + aF.y); vec3 p = position + vec3(uV.x * a * a * 10.0, a * 14.0, uV.y * a * a * 10.0) * uM; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp((1.5 + 4.0 * a) * uM * uPx / max(1e-3, -mv.z), 1.0, 60.0); vA = (1.0 - a) * smoothstep(0.0, 0.15, a); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * vA * exp(-r * r * 2.6); if (a < 0.004) discard; gl_FragColor = vec4(srgb(cA), a); }" });
          humo = new THREE.Points(gh, matH); humo.frustumCulled = false; humo.renderOrder = 8; scene.add(humo);
        }

        // ---------------- la gente: camina por las plazas, sube y baja escalinatas, platica de pie
        const NP = clamp(p.personas | 0, 0, 40), gente = [];
        const escs = [infoY.st].concat(infoM.map((f) => f.st)).map((st, k) => (st ? { st, g: k === 0 ? 0 : k } : null)).filter(Boolean);
        const nSub = Math.min(escs.length * 2, Math.round(NP * 0.25)), nPar = 2 * Math.floor(NP * 0.1);
        for (let i = 0; i < NP; i++) {
          if (i < nSub) { const e = escs[Math.floor(i / 2) % escs.length]; gente.push({ tipo: "sube", e, s0: hz(i, 100), v: 0.35 + 0.15 * hz(i, 101), lado: (hz(i, 102) - 0.5) * 1.6 * e.st.w }); continue; }
          const pz = PL[i % PL.length];
          if (i < nSub + nPar) { const k = Math.floor((i - nSub) / 2), sg = (i - nSub) % 2 ? 1 : -1, an = hz(k, 103) * TAU, pzk = PL[k % PL.length];
            const cu = pzk[0] + Math.cos(an) * pzk[2] * 0.4, cv = pzk[1] + Math.sin(an) * pzk[2] * 0.4;
            gente.push({ tipo: "par", u: cu + sg * 0.55 * Math.cos(an + 1.2), v: cv + sg * 0.55 * Math.sin(an + 1.2), du: -sg * Math.cos(an + 1.2), dv: -sg * Math.sin(an + 1.2) }); continue; }
          const an = hz(i, 104) * TAU, off = hz(i, 105) * pz[2] * 0.4;
          gente.push({ tipo: "camina", cu: pz[0] + Math.cos(an + 1.7) * off, cv: pz[1] + Math.sin(an + 1.7) * off, du: Math.cos(an), dv: Math.sin(an), Ls: pz[2] * (0.9 + 0.6 * hz(i, 106)), s0: hz(i, 107), v: 1.0 + 0.35 * hz(i, 108) });
        }
        const est = { sec: 0 };
        const flP = gente.length ? ctx.flota("persona", gente.length, { tamano: 1.3, orden: 6, semilla: (p.semilla * 13 + np * 7) % 991, pieza: p.id,
          pose: (i) => (gente[i].tipo === "par" || est.sec > 0.35 ? (gente[i].tipo === "par" && est.sec <= 0.35 ? "hablar" : "de_pie") : "caminar") }) : null;

        const Ntot = NMON + 1 + juegos.length;
        const s = { id: p.id, p, M, W, P3, alto, base0, mats, matM, meshY, matY, juegos, meshLago, matLago, canal, humo, uPx, uT, gente, flP, est, Ntot, LG, LEV, ux, uy };
        MAQ.CIUDADBARRO.piezas[p.id] = { W, P3, alto, estado: () => ({ levantar: s.lev, canal: s.can, secar: s.sec }) };
        return s;
      });
    },
    en(t, lista, ctx) {
      const { clamp, malla } = ctx;
      const liso = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
      const fz = (id, n) => (typeof ctx.fase === "function" ? +ctx.fase(id, n) || 0 : 0);
      for (const s of lista) {
        const p = s.p;
        const f1 = fz(s.id, "levantar"), f2 = fz(s.id, "canal"), f3 = fz(s.id, "secar");
        const lev = clamp(f1 > 0 ? f1 : p.levantado, 0, 1), can = clamp(f2 > 0 ? f2 : p.canal_lleno, 0, 1), sec = clamp(f3 > 0 ? f3 : p.seco, 0, 1);
        s.lev = lev; s.can = can; s.sec = sec; s.est.sec = sec;
        // resaltar: la pieza entera (brillo) o un elemento (0 lago · 1 mayor · 2… juegos)
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0, ke = {};
        for (const e of (ctx.cuadro.elementos && ctx.cuadro.elementos[s.id]) || []) ke[e.i] = Math.max(ke[e.i] || 0, clamp(e.k, 0, 1));
        for (const m of s.mats) if (m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.35 * kb;
        const tin = (m, k) => { if (m.uniforms.cTinte) { m.uniforms.cTinte.value.copy(ctx.lin(ctx.COL.acento)); m.uniforms.uTinte.value = 0.55 * k; } };
        tin(s.matY, ke[1] || 0);
        s.juegos.forEach((j, i) => tin(j.mt, ke[i + 2] || 0));
        // levantar: cada montículo brota en su turno (del fondo de la herradura a la boca); los juegos al final
        const N = s.Ntot, kOf = (ord) => liso(0, 1, (lev * (N + 2) - ord) / 2.5);
        p.monticulos.forEach((m, i) => malla.hundir(s.matM, i + 1, (m[4] + 7) * s.M * (1 - kOf(m[6]))));
        const kY = kOf(p.mayor[6]); s.meshY.position.y = -(p.mayor[4] + 7) * s.M * (1 - kY);
        s.juegos.forEach((j, i) => { j.mesh.position.y = -12 * s.M * (1 - kOf(N - s.juegos.length + i)); });
        // el lago: baja y se encoge sobre su fondo con «secar»
        const nivel = 0.5 + 5.1 * sec, rr = Math.sqrt(Math.max(0.03, 1 - nivel / 6));
        s.meshLago.scale.set(rr, 1, rr); s.meshLago.position.y = s.base0 + (s.LEV - nivel) * s.M;
        s.matLago.uniforms.uBrillo.value = 1 + 0.35 * kb;
        s.matLago.uniforms.uTinte.value = 0.55 * (ke[0] || 0);
        s.matLago.uniforms.uFill.value = 1e9;
        // el canal: se llena desde el lago; con «secar», se angosta hasta vaciarse
        if (s.canal) {
          const C = s.canal, an = clamp(1 - sec * 1.15, 0, 1);
          C.matC.uniforms.uFill.value = can >= 1 ? 1e9 : can * C.LT; C.matC.uniforms.uAncho.value = an > 0.01 ? an + 0.001 : -1;
          const kq = clamp((can - 0.85) / 0.15, 0, 1);
          C.matB.uniforms.uFill.value = kq > 0 ? kq * C.LB : -1; C.matB.uniforms.uAncho.value = an > 0.01 ? an + 0.001 : -1;
          for (const m of [C.matC, C.matB]) m.uniforms.uBrillo.value = 1 + 0.35 * kb;
        }
        // el humo: solo con la ciudad en pie
        s.uT.value = t; s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        if (s.humo) s.humo.visible = lev > 0.98;
        // la gente
        if (s.flP) {
          const kp = liso(0.85, 1, lev), am = 1 - sec;
          s.gente.forEach((g, i) => {
            let u, v, du, dv, h, vel = 0, k = kp;
            if (g.tipo === "par") { u = g.u; v = g.v; du = g.du; dv = g.dv; h = s.alto(u, v); }
            else if (g.tipo === "camina") {
              const ph = g.s0 * 2 + g.v * t / g.Ls, m = ((ph % 2) + 2) % 2, tri = m > 1 ? 2 - m : m, sg = m > 1 ? -1 : 1;
              const o = (tri - 0.5) * g.Ls * am; u = g.cu + g.du * o; v = g.cv + g.dv * o; du = g.du * sg; dv = g.dv * sg;
              h = s.alto(u, v); vel = g.v * am;
            } else {
              const st = g.e.st, Lx = st.xa - st.xt, ph = g.s0 * 2 + g.v * t / Lx, m = ((ph % 2) + 2) % 2, tri = m > 1 ? 2 - m : m, sg = m > 1 ? 1 : -1;
              const f = 0.5 + (tri - 0.5) * am, x = st.xa - f * Lx, P = st.F(x, g.lado, st.H * f + 0.05);
              const Q = st.F(x + sg, g.lado, 0);
              const kk = g.e.g === 0 ? kY : kOf(p.monticulos[g.e.g - 1][6]);
              k = kp * (kk > 0.99 ? 1 : 0); vel = g.v * am;
              s.flP.poner(i, P[0], -P[2], Q[0] - P[0], -(Q[2] - P[2]), k, 0, vel, { z: P[1] });
              return;
            }
            const [x, y] = s.W(u, v), dx = du * s.ux - dv * s.uy, dy = du * s.uy + dv * s.ux;
            s.flP.poner(i, x, y, dx, dy, k, 0, vel, { z: s.base0 + h * s.M });
          });
          s.flP.listo();
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
