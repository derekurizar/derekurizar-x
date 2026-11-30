// Pieza «selvaruinas» (ficha: selvaruinas.json; reglas: scripts/maqueta_tipos/selvaruinas.py): un bloque genérico de selva baja
// de tierras bajas sobre ruinas mayas cubiertas, de `tamano_m` de lado, centrado en `lugar` y girado por `rumbo` (u: hacia
// `rumbo`, por donde la calzada sale del cuadro; v: a su izquierda). Todo en METROS (ctx.metros).
// - El TERRENO es un campo de alturas: karst ondulado + las estructuras como lomas (plataforma basal con la pirámide grande y
//   dos menores en terrazas gastadas, la plaza nivelada con plataformas largas alrededor, la calzada elevada recta que sale de
//   la plaza y se va por el borde, la aguada hundida y montículos de vivienda). Cada vértice lleva DOS colores: el piso oscuro
//   de la selva (cubierta) y el modelo de terreno gris con sombreado de relieve y las estructuras en el acento (desnuda).
// - El DOSEL: copas de caras planas en varios verdes (emergentes más anchas y claras), que crecen del terreno, así que la
//   pirámide se adivina como una loma en las copas; las del borde llevan tronco y arbustos para que el canto no quede hueco.
//   La aguada abre un claro con agua que brilla. Las copas se mecen (en el vertex shader, puro de uT) y unas aves dan vueltas.
// - El BARRIDO (desnudar_s, barrido_s, o la fase «desnudar» que escriba un evento con ctx.fase): un frente luminoso avanza a lo
//   largo de u; detrás, los árboles y el agua se hunden hacia su base y el piso cambia al modelo desnudo.
// - De noche (ES.noche) no hay luces que inventar: el dosel y el modelo se aclaran para leerse sobre el fondo oscuro y las aves
//   no vuelan. Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin); sin texto ni números. Seek puro.
(function (MAQ) {
  MAQ.PIEZAS.selvaruinas = {
    orden: 73,                         // después de los eventos: lee la fase «desnudar» que escriban en este cuadro
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp, uComun, GLSL_COMUN } = ctx;
      const noche = !!ES.noche, dia = !!ES.dia, TAU = 2 * Math.PI;
      const liso = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
      // ---- colores (todos del estilo)
      const verdes = [
        tonos.verde.clone().multiplyScalar(noche ? 1.25 : 0.82),
        tonos.verde.clone().lerp(tonos.bien, 0.35).multiplyScalar(noche ? 1.05 : 0.7),
        tonos.campo2.clone().lerp(tonos.verde, 0.6).multiplyScalar(noche ? 1.3 : 0.86),
        tonos.verde.clone().lerp(tonos.linea, 0.22).multiplyScalar(noche ? 1.4 : 0.9),
        tonos.verde.clone().lerp(tonos.medio, 0.18).multiplyScalar(noche ? 1.1 : 0.9),
      ];
      const cEmerg = tonos.verde.clone().lerp(tonos.medio, 0.1).lerp(tonos.bien, 0.12).multiplyScalar(noche ? 1.3 : 0.95);
      const cSoto = tonos.verde.clone().lerp(tonos.linea, 0.45).multiplyScalar(noche ? 1.0 : 0.55);
      const cHojarasca = lin(COL.tierra_media).lerp(tonos.linea, 0.45).multiplyScalar(noche ? 0.6 : 0.7);
      const cArbusto = tonos.verde.clone().lerp(tonos.linea, 0.3).multiplyScalar(noche ? 1.05 : 0.6);
      const cTronco = tonos.linea.clone().lerp(lin(COL.tierra_media), noche ? 0.55 : 0.45);
      const cCanto = lin(COL.tierra_media).lerp(tonos.linea, 0.35).multiplyScalar(noche ? 0.8 : 0.75);
      const cGris = tonos.pavimento.clone().lerp(tonos.muro, 0.5).multiplyScalar(noche ? 1.35 : 1.0);
      const cGrisCanto = cGris.clone().multiplyScalar(0.55);
      const cAcento = lin(COL.acento);
      const cAgua = tonos.agua.clone().lerp(tonos.verde, 0.18).multiplyScalar(noche ? 1.2 : 0.9);
      const cAve = tonos.linea.clone().multiplyScalar(0.9);
      const cFrente = lin(COL.luces);
      const c = new THREE.Color();
      // la luz del modelo de terreno: del noroeste y alta (escena: x este, y arriba, z = −norte)
      const LZ = [-0.5, 0.72, -0.48], LN = Math.hypot(...LZ), LD = LZ.map((x) => x / LN);

      // m464: con un evento `lidar` sobre la pieza (ctx.cuadro.lidar[id]), lo que se quita va JUSTO detrás de la avioneta, franja
      // por franja (la misma cuenta que lagDe de eventos/lidar.js: el retraso entre la avioneta y un punto, en fracciones del
      // lado), no detrás del frente propio. pasoLidar(xz) = cuántos METROS detrás de la avioneta queda ese punto del mundo
      // (negativo: aún no pasa). uLO = el centro del parche del lidar (x, y de la escena), uLD = su rumbo de vuelo (cos, sen),
      // uLL = medio lado (unidades de la escena), uLK = metros por unidad, uLV = cuánto ha vuelto la selva (modo volver).
      // El parche del lidar puede ser más chico que el bloque (su `lado_m`): lo que queda fuera cuenta como el borde de su
      // franja (a lo ancho, la franja más cercana; a lo largo, por donde la avioneta entra o sale): al terminar el barrido no
      // queda un árbol en pie, y antes de empezar no falta ninguno.
      const uniLidar = () => ({ uLidar: { value: 0 }, uLO: { value: new THREE.Vector2() }, uLD: { value: new THREE.Vector2(1, 0) }, uLL: { value: 1 },
        uLP: { value: 0 }, uLN: { value: 1 }, uLM: { value: 0.3 }, uLK: { value: 1 }, uLV: { value: 0 }, uAnchoL: { value: 1 } });
      const GLSL_LIDAR = "uniform float uLidar, uLL, uLP, uLN, uLM, uLK, uLV, uAnchoL; uniform vec2 uLO, uLD;" +
        " float pasoLidar(vec2 xz){ vec2 d = vec2(xz.x, -xz.y) - uLO; float lu = dot(d, uLD), lv = dot(d, vec2(-uLD.y, uLD.x));" +
        " float s = (lu + uLL) / (2.0 * uLL); float j = clamp(floor((lv + uLL) / (2.0 * uLL) * uLN), 0.0, uLN - 1.0);" +
        " float ss = clamp(mod(j, 2.0) > 0.5 ? 1.0 - s : s, 0.0, 1.0); return (-uLM + (uLP - j) * (1.0 + 2.0 * uLM) - ss) * 2.0 * uLL * uLK; }" +
        // (st = el turno de ese árbol al volver, 0–1: la selva regresa árbol por árbol, como en el parche propio del lidar)
        " float bLidar(vec2 xz, float st){ float b = clamp(pasoLidar(xz) / uAnchoL, 0.0, 1.0);" +
        " return b * b * (3.0 - 2.0 * b) * (1.0 - smoothstep(st * 0.55, st * 0.55 + 0.45, uLV)) * step(0.5, uLidar); }";
      // ---- materiales: el terreno (dos estados + frente) y lo que se quita (árboles, arbustos, agua)
      const matTerreno = () => new THREE.ShaderMaterial({
        uniforms: { ...uComun(), ...uniLidar(), uBrillo: { value: 1 }, uFrente: { value: -1e9 }, uAnchoF: { value: 1 }, uGlowA: { value: 0 }, cGlow: { value: cFrente.clone() } },
        side: THREE.DoubleSide,
        vertexShader: "attribute vec3 color; attribute vec3 aDes; attribute float aU; varying vec3 vCol, vDes, vPos; varying float vU;" +
          "void main(){ vCol = color; vDes = aDes; vU = aU; vec4 w = modelMatrix * vec4(position, 1.0); vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
        fragmentShader: GLSL_COMUN + GLSL_LIDAR + "uniform float uBrillo, uFrente, uAnchoF, uGlowA; uniform vec3 cGlow; varying vec3 vCol, vDes, vPos; varying float vU;" +
          "void main(){ float b = clamp((uFrente - vU) / uAnchoF, 0.0, 1.0); b = max(b * b * (3.0 - 2.0 * b), bLidar(vPos.xz, 0.5));" +
          " vec3 c = mix(vCol, vDes, b) * uBrillo; float d = (vU - uFrente + 0.5 * uAnchoF) / (0.35 * uAnchoF); float g = exp(-d * d) * uGlowA;" +
          " c += cGlow * g; gl_FragColor = vec4(salida(niebla(c, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }" });
      const matVeg = (mece) => new THREE.ShaderMaterial({
        uniforms: { ...uComun(), ...uniLidar(), uBrillo: { value: 1 }, uMece: { value: mece }, uFrente: { value: -1e9 }, uAnchoF: { value: 1 } },
        side: THREE.DoubleSide,
        vertexShader: GLSL_LIDAR + "attribute vec3 color; attribute float aMece; attribute vec3 aC; attribute float aU; attribute float aBr;" +
          " uniform float uT, uMece, uFrente, uAnchoF; varying vec3 vCol, vPos; varying float vBr;" +
          "void main(){ vCol = color; vBr = aBr; float b = clamp((uFrente - aU) / uAnchoF, 0.0, 1.0); float s = 1.0 - max(b * b * (3.0 - 2.0 * b), bLidar(aC.xz, fract(sin(dot(aC.xz, vec2(12.9898, 78.233))) * 43758.5453)));" +
          " vec3 p = aC + (position - aC) * vec3(s, s * s, s); vec4 w = modelMatrix * vec4(p, 1.0); float f = aMece * uMece * s;" +
          " w.x += f * (sin(uT * 0.85 + w.x * 0.09 + w.z * 0.05) + 0.45 * sin(uT * 2.3 + w.z * 0.23));" +
          " w.z += f * 0.6 * sin(uT * 1.15 + w.x * 0.07 + 1.3); vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
        fragmentShader: GLSL_COMUN + "uniform float uBrillo; varying vec3 vCol, vPos; varying float vBr;" +
          "void main(){ vec3 c = vCol * uBrillo * (1.0 + vBr * (0.14 * sin(uT * 1.7 + vPos.x * 0.21 + vPos.z * 0.13) + 0.08 * sin(uT * 2.9 - vPos.z * 0.37)));" +
          " gl_FragColor = vec4(salida(niebla(c, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }" });
      const geoDe = (a, extra) => {
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(a.pos), 3));
        g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(a.col), 3));
        for (const [n, arr, k] of extra) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(arr), k));
        g.setIndex(a.pos.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(a.idx), 1) : new THREE.BufferAttribute(new Uint16Array(a.idx), 1));
        return g;
      };
      const ico = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const vIco = [], uni = [];
      for (let i = 0; i < ico.length; i += 3) {
        let u = uni.findIndex((q) => Math.abs(q[0] - ico[i]) + Math.abs(q[1] - ico[i + 1]) + Math.abs(q[2] - ico[i + 2]) < 1e-4);
        if (u < 0) { u = uni.length; uni.push([ico[i], ico[i + 1], ico[i + 2]]); } vIco.push(u);
      }

      return piezas.map((p, np) => {
        const M = metros(1), L = p.L / p.M, S = p.S, HALF = L / 2;           // L: el lado en METROS
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const base0 = ctx.suelo(p.x, p.y), LEV = 4;                           // el canto del bloque: 4 m sobre la mesa
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        // ---------------- las estructuras (metros locales)
        const D = p.disp, [pu, pv] = D.piramide, [zu, zv] = D.plaza, [au, av] = D.aguada;
        // un montículo rectangular en terrazas gastadas: (cu, cv) centro, a × b medio lado, H alto, n terrazas, rot (rad)
        const caja = (u, v, cu, cv, a, b, H, n, rot, cima) => {
          const cr = Math.cos(rot || 0), sr = Math.sin(rot || 0), lu = (u - cu) * cr + (v - cv) * sr, lv = -(u - cu) * sr + (v - cv) * cr;
          const du = Math.abs(lu) / a, dv = Math.abs(lv) / b; if (du > 1.2 || dv > 1.2) return 0;
          const d = Math.pow(Math.pow(du, 6) + Math.pow(dv, 6), 1 / 6), f = clamp((1 - d) / (1 - (cima || 0.18)), 0, 1);
          if (f <= 0) return 0;
          const s = f * n, st = (Math.floor(s) + liso(0.5, 1, s - Math.floor(s))) / n;
          return H * (0.7 * st + 0.3 * liso(0, 1, f));
        };
        const VIV = [];
        { let k = 0, intento = 0;
          while (VIV.length < p.viviendas && intento < 600) {
            intento++; const u = (hz(intento, 3) - 0.5) * L * 0.86, v = (hz(intento, 4) - 0.5) * L * 0.86;
            if (Math.abs(u - pu) < 110 * S && Math.abs(v - pv) < 90 * S) continue;          // la plataforma basal
            if (Math.abs(u - zu) < 80 * S && Math.abs(v - zv) < 75 * S) continue;           // la plaza
            if (p.calzada && u > zu && Math.abs(v - zv) < 30 * S) continue;                 // la calzada
            if (p.aguada && Math.hypot(u - au, v - av) < 65 * S) continue;
            if (VIV.some((q) => Math.hypot(q[0] - u, q[1] - v) < 22)) continue;
            VIV.push([u, v, 6 + 6 * hz(intento, 5), 1.3 + 1.6 * hz(intento, 6), hz(intento, 7) * Math.PI]); k++;
          }
        }
        const RA = 38 * S;
        const radioAguada = (ang) => RA * (0.86 + 0.22 * ruido(Math.cos(ang) * 3 + 7, Math.sin(ang) * 3 + 7, 1.4, 9));
        // → [alto de las estructuras (m; negativo en la aguada), alto del karst (m)]
        const campo = (u, v) => {
          const kar = 2.6 * ruido(u, v, 70, 1) + 1.1 * ruido(u, v, 23, 2) + 4.5 * Math.exp(-((u - pu) ** 2 + (v - pv) ** 2) / (2 * (95 * S) ** 2));
          let s = 0;
          const plat = caja(u, v, pu, pv, 78 * S, 62 * S, 9, 2, 0, 0.55);
          let pir = caja(u, v, pu - 12 * S, pv, 30 * S, 30 * S, 38, 7, 0, 0.12);
          pir = Math.max(pir, caja(u, v, pu + 32 * S, pv + 36 * S, 15 * S, 13 * S, 17, 4, 0, 0.18), caja(u, v, pu + 32 * S, pv - 36 * S, 15 * S, 13 * S, 17, 4, 0, 0.18));
          s = Math.max(s, plat + pir);
          // la plaza nivelada y sus plataformas
          const pl = caja(u, v, zu, zv, 62 * S, 52 * S, 1.4, 1, 0, 0.92);
          s = Math.max(s, pl,
            caja(u, v, zu, zv + 62 * S, 50 * S, 11 * S, 7, 2, 0, 0.4) + 0,
            caja(u, v, zu - 6 * S, zv - 62 * S, 46 * S, 11 * S, 6, 2, 0, 0.4),
            caja(u, v, zu + 58 * S, zv + 34 * S, 10 * S, 18 * S, 9, 3, 0, 0.3),
            caja(u, v, zu + 58 * S, zv - 34 * S, 10 * S, 18 * S, 8, 3, 0, 0.3));
          if (p.calzada && u > zu + 40 * S) {
            const w = 12 * S, dv = Math.abs(v - zv - 0.006 * (u - zu)), ent = liso(zu + 40 * S, zu + 64 * S, u);
            s = Math.max(s, 3.6 * ent * (1 - liso(w, w + 5, dv)) * (0.93 + 0.07 * ruido(u, 0, 30, 4)));
          }
          for (const [vu, vv, R, H, rt] of VIV) {
            const dd = Math.hypot((u - vu) * (1 + 0.25 * Math.cos(rt)), (v - vv) * (1 + 0.25 * Math.sin(rt))) / R;
            if (dd < 1.15) s = Math.max(s, H * (1 - liso(0.35, 1.1, dd)));
          }
          if (p.aguada) {
            const du = u - au, dv = v - av, R = radioAguada(Math.atan2(dv, du)), dd = Math.hypot(du, dv) / R;
            if (dd < 1.2) s = Math.min(s, -4.2 * (1 - liso(0.55, 1.12, dd)));
          }
          return [s, kar];
        };
        const alto = (u, v) => { const [s, k] = campo(u, v); return LEV + k + s; };   // metros sobre la mesa
        const P3 = (u, v, h) => { const [x, y] = W(u, v); return [x, base0 + h * M, -y]; };

        // ---------------- el terreno: rejilla de NG × NG con dos colores por vértice, y su canto
        const NG = 100, g = L / NG, T = { pos: [], col: [], idx: [], des: [], u: [] };
        const H = [], MS = [];
        for (let j = 0; j <= NG; j++) for (let i = 0; i <= NG; i++) {
          const u = -HALF + i * g, v = -HALF + j * g, [s, k] = campo(u, v);
          H.push(LEV + k + s); MS.push(s > 0 ? clamp((s - 0.35) / 1.2, 0, 1) : clamp(-s / 1.0, 0, 1));
        }
        const idx = (i, j) => j * (NG + 1) + i, EXH = 1.5;               // el sombreado exagera el relieve (se lee el karst)
        for (let j = 0; j <= NG; j++) for (let i = 0; i <= NG; i++) {
          const u = -HALF + i * g, v = -HALF + j * g, h = H[idx(i, j)];
          const hx = (H[idx(Math.min(NG, i + 1), j)] - H[idx(Math.max(0, i - 1), j)]) / ((Math.min(NG, i + 1) - Math.max(0, i - 1)) * g);
          const hv = (H[idx(i, Math.min(NG, j + 1))] - H[idx(i, Math.max(0, j - 1))]) / ((Math.min(NG, j + 1) - Math.max(0, j - 1)) * g);
          // la normal en la escena (x este, y arriba, z −norte): du → (ux, −uy), dv → (−uy, −ux)
          const gx = hx * ux - hv * uy, gn = hx * uy + hv * ux;              // gradiente en (este, norte)
          const nr = [-gx, 1, gn], nl = Math.hypot(...nr), N = nr.map((x) => x / nl);
          const ne = [-gx * EXH, 1, gn * EXH], nel = Math.hypot(...ne), NE = ne.map((x) => x / nel);
          const sh = sombra(N[0], N[1], N[2]), hs = Math.max(0, NE[0] * LD[0] + NE[1] * LD[1] + NE[2] * LD[2]);
          const n1 = ruido(u, v, 9, 11), n2 = ruido(u, v, 3, 12);
          c.copy(cSoto).lerp(cHojarasca, 0.5 * liso(0.55, 0.9, n1)).multiplyScalar(sh * (0.85 + 0.25 * n2));
          T.col.push(c.r, c.g, c.b);
          const m = MS[idx(i, j)], kg = (noche ? 0.42 : 0.34) + 0.78 * hs;
          c.copy(cGris).multiplyScalar(kg).lerp(cAcento.clone().multiplyScalar(0.5 + 0.75 * hs), 0.9 * m);
          T.des.push(c.r, c.g, c.b); T.u.push(u);
          const P = P3(u, v, h); T.pos.push(P[0], P[1], P[2]);
        }
        for (let j = 0; j < NG; j++) for (let i = 0; i < NG; i++) {
          const a = idx(i, j), b = idx(i + 1, j), d = idx(i, j + 1), e = idx(i + 1, j + 1);
          T.idx.push(a, b, e, a, e, d);
        }
        // el canto: cuatro paredes del borde del terreno a la mesa (cubierta: tierra; desnuda: gris oscuro)
        const borde = (pts, out) => {
          const sh = sombra(out[0], 0, out[1]);
          for (let k = 0; k < pts.length - 1; k++) {
            const [u0, v0, h0] = pts[k], [u1, v1, h1] = pts[k + 1], q = T.pos.length / 3;
            for (const [uu, vv, hh] of [[u0, v0, h0], [u1, v1, h1], [u1, v1, 0], [u0, v0, 0]]) {
              const P = P3(uu, vv, hh); T.pos.push(P[0], P[1], P[2]);
              const kk = hh > 0 ? 1 : 0.7;
              T.col.push(cCanto.r * sh * kk, cCanto.g * sh * kk, cCanto.b * sh * kk);
              T.des.push(cGrisCanto.r * sh * kk, cGrisCanto.g * sh * kk, cGrisCanto.b * sh * kk); T.u.push(uu);
            }
            T.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
        };
        const lado = (f) => { const a = []; for (let k = 0; k <= NG; k++) a.push(f(k)); return a; };
        const dirE = (du, dv) => [du * ux - dv * uy, -(du * uy + dv * ux)];     // una dirección local en la escena (x, z)
        borde(lado((k) => [-HALF + k * g, -HALF, H[idx(k, 0)]]), dirE(0, -1));
        borde(lado((k) => [-HALF + k * g, HALF, H[idx(k, NG)]]), dirE(0, 1));
        borde(lado((k) => [-HALF, -HALF + k * g, H[idx(0, k)]]), dirE(-1, 0));
        borde(lado((k) => [HALF, -HALF + k * g, H[idx(NG, k)]]), dirE(1, 0));
        const mTer = matTerreno();
        const terreno = new THREE.Mesh(geoDe(T, [["aDes", T.des, 3], ["aU", T.u, 1]]), mTer);
        terreno.frustumCulled = false; terreno.renderOrder = 2; scene.add(terreno);

        // ---------------- lo que el barrido quita: copas, troncos, arbustos y el agua
        const V = { pos: [], col: [], idx: [], mec: [], cc: [], u: [], br: [] };
        const vert = (x, y, z, col, m, C, uu, br) => { V.pos.push(x, y, z); V.col.push(col.r, col.g, col.b); V.mec.push(m); V.cc.push(C[0], C[1], C[2]); V.u.push(uu); V.br.push(br || 0); };
        const grumo = (cx, cy, cz, sx, sy, sz, rot, col, sm, m0, m1, aclara, C, uu) => {
          const cr = Math.cos(rot), sr = Math.sin(rot), v = [];
          for (let i = 0, k = 0; i < ico.length; i += 3, k++) {
            const f = 0.82 + 0.36 * hz(sm, 200 + vIco[k]), x = ico[i] * sx * f, y = ico[i + 1] * sy * f, z = ico[i + 2] * sz * f;
            v.push(cx + x * cr - z * sr, cy + y, cz + x * sr + z * cr, ico[i + 1]);
          }
          for (let i = 0, k = 0; i < v.length; i += 12, k++) {
            const e1 = [v[i + 4] - v[i], v[i + 5] - v[i + 1], v[i + 6] - v[i + 2]], e2 = [v[i + 8] - v[i], v[i + 9] - v[i + 1], v[i + 10] - v[i + 2]];
            let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
            const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
            const sb = sombra(nx, ny, nz) * (0.82 + 0.36 * hz(sm, 300 + k)) * (1 + (aclara || 0) * Math.max(0, ny));
            c.copy(col).multiplyScalar(sb);
            const q = V.pos.length / 3;
            for (let j = 0; j < 12; j += 4) vert(v[i + j], v[i + j + 1], v[i + j + 2], c, m0 + (m1 - m0) * (v[i + j + 3] * 0.5 + 0.5), C, uu);
            V.idx.push(q, q + 1, q + 2);
          }
        };
        const tronco = (x, y0, z, y1, rr, C, uu) => {
          const n = 6;
          for (let i = 0; i < n; i++) {
            const a0 = TAU * i / n, a1 = TAU * (i + 1) / n, am = (a0 + a1) / 2, q = V.pos.length / 3;
            c.copy(cTronco).multiplyScalar(sombra(Math.cos(am), 0, Math.sin(am)));
            vert(x + Math.cos(a0) * rr, y0, z + Math.sin(a0) * rr, c, 0, C, uu);
            vert(x + Math.cos(a1) * rr, y0, z + Math.sin(a1) * rr, c, 0, C, uu);
            vert(x + Math.cos(a1) * rr * 0.6, y1, z + Math.sin(a1) * rr * 0.6, c, 0.35, C, uu);
            vert(x + Math.cos(a0) * rr * 0.6, y1, z + Math.sin(a0) * rr * 0.6, c, 0.35, C, uu);
            V.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
        };
        const enAgua = (u, v, k) => p.aguada && Math.hypot(u - au, v - av) < radioAguada(Math.atan2(v - av, u - au)) * k;
        const sp = Math.max(8, L / 38), nt = Math.ceil(L / sp), HB = 27;      // el dosel (ilustrativo: sin cifra en pantalla)
        for (let a = 0; a < nt; a++) for (let b = 0; b < nt; b++) {
          const q = a * 2003 + b, u = -HALF + (a + 0.2 + 0.6 * hz(q, 30)) * sp, v = -HALF + (b + 0.2 + 0.6 * hz(q, 31)) * sp;
          if (hz(q, 32) > p.densidad_dosel || enAgua(u, v, 0.95)) continue;
          const em = hz(q, 33) < p.emergentes, Ht = HB * (em ? 1.3 + 0.15 * hz(q, 34) : 0.85 + 0.18 * hz(q, 34));
          const R = sp * (em ? 0.8 + 0.15 * hz(q, 35) : 0.66 + 0.16 * hz(q, 35)) * M, Ry = R * (em ? 0.45 : 0.55);
          const h0 = alto(u, v), P = P3(u, v, h0), yc = P[1] + Ht * M - Ry * 0.8;
          const col = em ? cEmerg.clone().multiplyScalar(0.92 + 0.16 * hz(q, 36)) : verdes[Math.floor(hz(q, 37) * verdes.length) % verdes.length].clone().multiplyScalar(0.86 + 0.26 * hz(q, 38));
          const uu = u + (hz(q, 39) - 0.5) * sp * 1.5, sm = sem + q * 13;
          const orilla = Math.max(Math.abs(u), Math.abs(v)) > HALF - sp * 1.6 || enAgua(u, v, 1.6);
          if (orilla) tronco(P[0], P[1], P[2], yc, (em ? 0.8 : 0.45) * M, P, uu);
          grumo(P[0], yc, P[2], R, Ry, R * (0.85 + 0.3 * hz(q, 40)), hz(q, 41) * TAU, col, sm, 0.55, 1, dia ? 0.12 : 0.05, P, uu);
          if (em) for (let k = 0; k < 2; k++) {
            const az = hz(q, 42 + k) * TAU, d = R * 0.55, rr = R * 0.55;
            grumo(P[0] + Math.cos(az) * d, yc - Ry * 0.3, P[2] + Math.sin(az) * d, rr, Ry * 0.75, rr, hz(q, 58 + k) * TAU,
              col.clone().multiplyScalar(0.9 + 0.2 * hz(q, 62 + k)), sm + k + 1, 0.45, 0.95, dia ? 0.1 : 0.04, P, uu);
          }
        }
        // arbustos en el borde del bloque y en la orilla de la aguada: el canto no queda hueco bajo las copas
        { const pa = 7, na = Math.ceil(L / pa);
          for (let a = 0; a < na; a++) for (let b = 0; b < na; b++) {
            const q = a * 1013 + b + 77, u = -HALF + (a + hz(q, 20)) * pa, v = -HALF + (b + hz(q, 21)) * pa;
            const orilla = Math.max(Math.abs(u), Math.abs(v)) > HALF - 12 || (enAgua(u, v, 1.35) && !enAgua(u, v, 1.0));
            if (!orilla || hz(q, 22) > 0.8) continue;
            const P = P3(u, v, alto(u, v)), R = (2.2 + 2.2 * hz(q, 23)) * M, Hh = (3 + 4 * hz(q, 24)) * M;
            grumo(P[0], P[1] + Hh * 0.5, P[2], R, Hh * 0.6, R * (0.8 + 0.4 * hz(q, 25)), hz(q, 26) * TAU,
              cArbusto.clone().multiplyScalar(0.8 + 0.4 * hz(q, 27)), sem + q * 7 + 1, 0, 0.25, 0, P, u);
          }
        }
        // el agua de la aguada: un disco irregular al ras de la hondonada, que brilla
        if (p.aguada) {
          const n = 28, hA = alto(au, av) + 2.6, C = P3(au, av, hA), q = V.pos.length / 3, sh = sombra(0, 1, 0);
          c.copy(cAgua).multiplyScalar(sh); vert(C[0], C[1], C[2], c, 0, C, au, 1);
          for (let i = 0; i < n; i++) {
            const ang = TAU * i / n, R = radioAguada(ang) * 0.86, Pq = P3(au + Math.cos(ang) * R, av + Math.sin(ang) * R, hA);
            vert(Pq[0], Pq[1], Pq[2], c, 0, C, au, 1);
          }
          for (let i = 0; i < n; i++) V.idx.push(q, q + 1 + i, q + 1 + ((i + 1) % n));
        }
        const mVeg = matVeg(0.3 * M);
        const veg = new THREE.Mesh(geoDe(V, [["aMece", V.mec, 1], ["aC", V.cc, 3], ["aU", V.u, 1], ["aBr", V.br, 1]]), mVeg);
        veg.frustumCulled = false; veg.renderOrder = 3; scene.add(veg);

        // ---------------- el frente del barrido: una cortina de luz (aditiva) que cruza el bloque a lo largo de u
        const cort = malla.nueva(), NV = 24, HC = 70;
        for (let k = 0; k < NV; k++) {
          const v0 = -HALF + k * L / NV, v1 = v0 + L / NV, q = cort.pos.length / 3;
          for (const [vv, hh] of [[v0, 0], [v1, 0], [v1, HC], [v0, HC]]) {
            const P = P3(0, vv, hh); cort.pos.push(P[0] - p.x, P[1], P[2] + p.y);
            const kk = hh > 0 ? 0 : 0.55; cort.col.push(cFrente.r * kk, cFrente.g * kk, cFrente.b * kk);
          }
          cort.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        }
        const mCort = new THREE.Mesh(malla.geometria(cort), malla.material({ aditivo: true, desfase: 5 }));
        mCort.frustumCulled = false; mCort.renderOrder = 8; mCort.visible = false; scene.add(mCort);

        // ---------------- las aves: siete siluetas en V que dan vueltas sobre el dosel (posiciones puras de t)
        const NA = 7, aves = malla.nueva();
        for (let k = 0; k < NA; k++) {
          const q = aves.pos.length / 3;
          for (let j = 0; j < 4; j++) { aves.pos.push(0, 0, 0); aves.col.push(cAve.r, cAve.g, cAve.b); }
          aves.idx.push(q, q + 1, q + 2, q, q + 1, q + 3);
        }
        const mAves = new THREE.Mesh(malla.geometria(aves), malla.material({ desfase: 1 }));
        mAves.material.side = THREE.DoubleSide; mAves.frustumCulled = false; mAves.renderOrder = 6; scene.add(mAves);
        const AV = []; for (let k = 0; k < NA; k++) AV.push({ R: (60 + 70 * hz(k, 90)) * S, w: 0.08 + 0.05 * hz(k, 91), ph: hz(k, 92) * TAU, h: HB + 22 + 18 * hz(k, 93), f: 5 + 3 * hz(k, 94) });

        return { id: p.id, p, L, HALF, M, ux, uy, W, P3, mTer, mVeg, mCort, mAves, AV, noche, S, pu, pv, base0 };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const p = s.p, b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        // el avance del barrido: el estado, `desnudar_s` y la fase «desnudar» que escriba un evento
        let q = p.estado === "desnuda" ? 1 : 0;
        if (p.desnudar_s !== null && p.desnudar_s !== undefined) q = Math.max(q, clamp((t - p.desnudar_s) / Math.max(0.1, p.barrido_s), 0, 1));
        // m464: ¿un `lidar` barre esta pieza en este cuadro? Entonces las copas se apagan detrás de SU avioneta (la franja y el
        // retraso que publica en ctx.cuadro.lidar[id]) y la fase «desnudar» que ese mismo evento escribe no mueve el frente
        // propio (eran dos frentes: uno recto de oeste a este y el de la avioneta). Sin lidar, la fase vale como siempre.
        const LD = ctx.cuadro.lidar && ctx.cuadro.lidar[s.id];
        if (!LD && typeof ctx.fase === "function") q = Math.max(q, clamp(+ctx.fase(s.id, "desnudar") || 0, 0, 1));
        const AF = 0.12 * s.L, F = -s.HALF - AF + q * (s.L + 2 * AF) + (q >= 1 ? 1e6 : 0);
        for (const m of [s.mTer, s.mVeg]) { m.uniforms.uFrente.value = F; m.uniforms.uAnchoF.value = AF; m.uniforms.uBrillo.value = 1 + 0.35 * kb; }
        let qL = 0;       // cuánto del parche lleva desnudo el lidar (0–1): las aves se van con él
        for (const m of [s.mTer, s.mVeg]) {
          const U = m.uniforms;
          U.uLidar.value = LD ? 1 : 0;
          if (!LD) continue;
          const r = (LD.rumbo || 0) * Math.PI / 180, lado = LD.lado_m || s.L;
          U.uLO.value.set(LD.x, LD.y); U.uLD.value.set(Math.cos(r), Math.sin(r)); U.uLL.value = 0.5 * lado * s.M; U.uLK.value = 1 / s.M;
          U.uLP.value = LD.P; U.uLN.value = Math.max(1, LD.N); U.uLM.value = LD.m; U.uLV.value = clamp(LD.uV || 0, 0, 1);
          U.uAnchoL.value = 0.05 * lado;                    // las copas se encogen en el 5 % del lado detrás de la avioneta
          qL = clamp(LD.P / Math.max(1, LD.N), 0, 1) * (1 - U.uLV.value);
        }
        const pasa = q > 0 && q < 1;
        s.mTer.uniforms.uGlowA.value = pasa ? (s.noche ? 0.55 : 0.4) * Math.sin(Math.PI * q) ** 0.5 : 0;
        s.mCort.visible = pasa;
        if (pasa) {
          const uf = F - 0.5 * AF, [x, y] = s.W(uf, 0);
          s.mCort.position.set(x, 0, -y);
          s.mCort.rotation.set(0, 0, 0);
        }
        // las aves: de día y mientras hay selva
        const kv = 1 - clamp(Math.max(q, qL) * 3, 0, 1);
        s.mAves.visible = !s.noche && kv > 0.01;
        if (s.mAves.visible) {
          const pos = s.mAves.geometry.attributes.position, M = s.M;
          s.AV.forEach((a, k) => {
            const ang = a.ph + t * a.w * (k % 2 ? 1 : -1), cu = s.pu + 40 * s.S, cv = s.pv;
            const u = cu + Math.cos(ang) * a.R, v = cv + Math.sin(ang) * a.R, du = -Math.sin(ang) * (k % 2 ? 1 : -1), dv = Math.cos(ang) * (k % 2 ? 1 : -1);
            const C = s.P3(u, v, a.h + 2 * Math.sin(t * 0.7 + k)), [fx, fy] = [du * s.ux - dv * s.uy, du * s.uy + dv * s.ux];
            const ex = -fy, ey = fx, ala = 3.2 * M * kv, fl = Math.sin(t * a.f + k) * 1.6 * M * kv, cuerpo = 1.4 * M * kv;
            pos.setXYZ(k * 4, C[0] + fx * cuerpo, C[1], C[2] - fy * cuerpo);
            pos.setXYZ(k * 4 + 1, C[0] - fx * cuerpo, C[1], C[2] + fy * cuerpo);
            pos.setXYZ(k * 4 + 2, C[0] + ex * ala - fx * cuerpo * 0.6, C[1] + fl, C[2] - ey * ala + fy * cuerpo * 0.6);
            pos.setXYZ(k * 4 + 3, C[0] - ex * ala - fx * cuerpo * 0.6, C[1] + fl, C[2] + ey * ala + fy * cuerpo * 0.6);
          });
          pos.needsUpdate = true;
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
