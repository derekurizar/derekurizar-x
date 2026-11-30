// Evento «lidar» (ficha: lidar.json; reglas: scripts/maqueta_tipos/lidar.py): el barrido de un lidar aéreo sobre un parche
// de selva con ruinas. Una avioneta genérica (ala alta, hélice, el sensor en la panza) cruza a lo largo de una FRANJA y de
// su panza baja una cortina de pulsos que barre la franja de lado a lado: casi todos destellan en las copas y solo unos
// pocos hilos (`retornos`) llegan al suelo. Detrás de la avioneta los árboles se vuelven nube de puntos (las copas y los
// pocos del suelo) que se desvanece; queda el terreno desnudo en gris (convención de visualización) con las ruinas en el
// acento: plataformas escalonadas, pirámides, montículos, una calzada elevada recta y una aguada hundida. Antes del barrido
// las ruinas están bajo el dosel, cubiertas de verde. La franja siguiente va en sentido contrario. `modo: "volver"`: la
// selva crece otra vez, árbol por árbol, y el suelo vuelve a la sombra del sotobosque.
// Sobre su propio parche (`selva_propia`, con `lugar`) o sobre una pieza: entonces publica el avance en
// ctx.fase(<pieza>, "quitar" | "volver") y en ctx.cuadro.lidar[<pieza>] (P, N, m, x, y, rumbo, lado, uV) para que la pieza
// esconda y devuelva sus árboles. Seek puro: todo sale de t (lo fijo se arma en `armar`; el centelleo de los pulsos es
// ctx.hash del cuadro de 1/30 s). Sin colores escritos; sin texto ni cifras en el 3D.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const cl01 = (x) => Math.min(1, Math.max(0, x));
  const liso = (a, b, x) => { const v = cl01((x - a) / (b - a)); return v * v * (3 - 2 * v); };
  const SRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
  const MARGEN = 0.3;            // fracción del lado que la avioneta vuela fuera del parche antes y después de cada franja
  const NP = 64;                 // pulsos de la cortina a la vez
  const NV = 16;                 // gajos del velo de la cortina
  const SEP = 12;                // m entre árboles (con azar fijo)
  const HB = 24;                 // m: el dosel genérico (ilustrativo, no es una altura medida)
  const AV = 2.2;                // la avioneta, más grande que su tamaño real para que se lea
  const LARGO_AV = 8.0;          // m: el fuselaje de la avioneta (de la cola a la hélice), sin el factor AV
  const TOPE_AV = 8;             // m465: cuántas veces puede crecer para no perderse de lejos
  const clave = (e) => e.pieza ? "p:" + e.pieza : "l:" + e.x.toFixed(2) + "," + e.y.toFixed(2);
  // el retraso (en fracciones del lado) entre la avioneta y un punto (s a lo largo, franja j): la misma fórmula en GLSL
  const GLSL_LAG = "uniform float uP, uM, uV; float lagDe(float s, float j){ float ss = mod(j, 2.0) > 0.5 ? 1.0 - s : s; return -uM + (uP - j) * (1.0 + 2.0 * uM) - ss; }";
  const lagDe = (P, s, j) => -MARGEN + (P - j) * (1 + 2 * MARGEN) - (j % 2 ? 1 - s : s);

  MAQ.EVENTOS.lidar = {
    orden: 5,
    armar(ctx, lista) {
      const { THREE, tonos, lin, COL, ES, hash, scene, metros, sombra, uComun, GLSL_COMUN } = ctx;
      const noche = !!ES.noche;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      // ---- colores (del estilo): el dosel, el sotobosque, el terreno desnudo, las ruinas, los pulsos, la avioneta
      const verdes = [tonos.verde.clone().multiplyScalar(noche ? 1.2 : 0.8), tonos.verde.clone().lerp(tonos.bien, 0.35).multiplyScalar(noche ? 1.05 : 0.7),
        tonos.campo2.clone().lerp(tonos.verde, 0.6).multiplyScalar(noche ? 1.25 : 0.86), tonos.verde.clone().lerp(tonos.linea, 0.22).multiplyScalar(noche ? 1.35 : 0.9)];
      const cPalma = tonos.verde.clone().lerp(tonos.medio, 0.25).multiplyScalar(noche ? 1.2 : 0.95);
      const cSoto = tonos.verde.clone().lerp(tonos.linea, 0.45).multiplyScalar(noche ? 0.95 : 0.6);
      const cMusgo = tonos.verde.clone().lerp(tonos.linea, 0.3).multiplyScalar(noche ? 1.0 : 0.7);
      const cTronco = tonos.linea.clone().lerp(C("tierra_media"), 0.5);
      const cGris = tonos.muro.clone().lerp(tonos.asfalto, 0.35).multiplyScalar(noche ? 1.1 : 1.0);
      const cRuina = tonos.acento.clone().lerp(tonos.muro, 0.22);
      const cCanto = C("tierra_media").lerp(tonos.linea, 0.35).multiplyScalar(0.85);
      const cPulso = C("luces").lerp(tonos.acento, 0.15).multiplyScalar(noche ? 1.3 : 1.0);
      const cNube = C("luces").lerp(tonos.bien, 0.45);
      const cNubeSuelo = tonos.muro.clone().lerp(C("luz", "costa"), 0.4);
      const cCuerpo = tonos.muro.clone().lerp(C("luz", "costa"), 0.5).multiplyScalar(noche ? 0.8 : 1.05);
      const cFranja = tonos.secundario.clone(), cOscuro = tonos.linea.clone().multiplyScalar(0.6);
      const c = new THREE.Color();
      const F = (a, k) => new THREE.BufferAttribute(new Float32Array(a), k);
      const indice = (g, idx, n) => g.setIndex(n > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1));

      // los eventos de cada parche (la misma pieza o el mismo lugar): uno manda a la vez
      const grupos = {};
      lista.forEach((e) => { (grupos[clave(e)] = grupos[clave(e)] || []).push(e); });
      const items = {};
      Object.keys(grupos).forEach((k, ig) => {
        const evs = grupos[k].slice().sort((a, b) => a.t - b.t), e0 = evs[0];
        const N = Math.max(1, Math.min(6, Math.round(e0.franjas || 2))), L = e0.lado_m / 2, M = metros(1);
        const r = e0.rumbo_vuelo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r), K = L / 180;
        const sem = e0.semilla * 7919 + ig * 104729, hz = (i, q) => hash(i + sem, q);
        const W = (u, v) => [e0.x + (u * ux - v * uy) * M, e0.y + (u * uy + v * ux) * M];
        const B = ctx.suelo(e0.x, e0.y) + metros(0.3);
        const P3 = (u, v, z) => { const [x, y] = W(u, v); return [x, B + z * M, -y]; };
        const sDe = (u) => (u + L) / (2 * L), jDe = (v) => Math.min(N - 1, Math.max(0, Math.floor((v + L) / (2 * L) * N)));
        const ruido = (x, y, cel, q) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), q), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        // ---- las ruinas (genéricas: ni el plano ni el número son de un sitio): cajas en metros locales (u, v)
        const cajas = [];   // {u, v, lu, lv, z0, z1, ruina}
        const A1 = [0.32 * L, 0.2 * L], A2 = [-0.5 * L, -0.42 * L], AG = [-0.12 * L, 0.55 * L];
        const calz = { a: A1, b: A2, w: 18 * K, h: 3 };
        const hT = (u, v) => {   // el terreno kárstico: lomas suaves, la calzada elevada y la aguada hundida
          let z = 3.2 * ruido(u, v, 70, 3) + 1.6 * ruido(u, v, 23, 4) + 2.5 * liso(0.6, 1, ruido(u, v, 140, 5));
          const dx = calz.b[0] - calz.a[0], dy = calz.b[1] - calz.a[1], ll = dx * dx + dy * dy;
          const tt = cl01(((u - calz.a[0]) * dx + (v - calz.a[1]) * dy) / ll), px = calz.a[0] + tt * dx - u, py = calz.a[1] + tt * dy - v;
          const d = Math.hypot(px, py);
          z += calz.h * (1 - liso(calz.w / 2, calz.w / 2 + 7, d));   // la calzada: recta, ancha, elevada sobre el terreno
          const ra = 26 * K * (0.85 + 0.3 * ruido(u * 3, v * 3, 40, 6)), da = Math.hypot((u - AG[0]) / 1.3, v - AG[1]);
          z -= 3.4 * (1 - liso(ra * 0.6, ra, da));
          return z;
        };
        const escalon = (u, v, lu, lv, z0, alto, tiers, ruina) => {
          for (let i = 0; i < tiers; i++) {
            const f = 1 - 0.72 * i / Math.max(1, tiers), h = alto / tiers;
            cajas.push({ u, v, lu: lu * f, lv: lv * f, z0: z0 + i * h - (i === 0 ? 2 : 0), z1: z0 + (i + 1) * h, ruina, corn: true });
          }
          return z0 + alto;
        };
        if (e0.ruinas !== false) {
          // el complejo mayor: tres plataformas escalonadas y, arriba, una pirámide central entre dos menores
          const z0 = hT(A1[0], A1[1]);
          let z = escalon(A1[0], A1[1], 140 * K, 112 * K, z0, 8, 1, 1);
          z = escalon(A1[0] + 6 * K, A1[1], 86 * K, 66 * K, z, 10, 2, 1);
          z = escalon(A1[0] + 10 * K, A1[1], 48 * K, 36 * K, z, 7, 1, 1);
          escalon(A1[0] + 12 * K, A1[1], 22 * K, 20 * K, z, 22, 5, 1);
          escalon(A1[0] + 12 * K, A1[1] + 15 * K, 11 * K, 10 * K, z, 9, 3, 1);
          escalon(A1[0] + 12 * K, A1[1] - 15 * K, 11 * K, 10 * K, z, 9, 3, 1);
          cajas.push({ u: A1[0] - 3 * K, v: A1[1], lu: 4 * K, lv: 5 * K, z0: z, z1: z + 18, ruina: 1, esc: true });   // la subida (de frente)
          // otra pirámide alta sobre su plataforma, al otro extremo de la calzada
          const zb = hT(A2[0], A2[1]);
          const zb1 = escalon(A2[0], A2[1], 72 * K, 60 * K, zb, 4, 1, 1);
          escalon(A2[0], A2[1], 40 * K, 40 * K, zb1, 30, 6, 1);
          // montículos menores repartidos (cuántos: genérico)
          for (let i = 0; i < 9; i++) {
            const u = (-0.85 + 1.7 * hz(i, 10)) * L, v = (-0.85 + 1.7 * hz(i, 11)) * L;
            if (Math.hypot(u - A1[0], v - A1[1]) < 95 * K || Math.hypot(u - A2[0], v - A2[1]) < 60 * K || Math.hypot(u - AG[0], v - AG[1]) < 40 * K) continue;
            const lu = (12 + 18 * hz(i, 12)) * K, lv = (10 + 14 * hz(i, 13)) * K;
            escalon(u, v, lu, lv, hT(u, v), 2 + 5 * hz(i, 14), hz(i, 15) < 0.5 ? 1 : 2, 1);
          }
        }
        const hR = (u, v) => {   // la altura del techo de ruina en (u, v), o el terreno
          let z = hT(u, v);
          for (const b of cajas) if (!b.esc && Math.abs(u - b.u) <= b.lu / 2 && Math.abs(v - b.v) <= b.lv / 2) z = Math.max(z, b.z1);
          return z;
        };
        const it = { evs, N, L, M, W, P3, B, ux, uy, r, hT, hR, sDe, jDe, hz, uP: { value: 0 }, uM: { value: MARGEN }, uV: { value: 0 }, x: e0.x, y: e0.y,
          selva: e0.selva_propia !== false, pieza: e0.pieza };
        const uniLag = { uP: it.uP, uM: it.uM, uV: it.uV };

        if (it.selva) {
          // ================= el suelo y las ruinas: dos colores por vértice (desnudo / bajo la selva), mezclados por el barrido
          const T = { pos: [], c1: [], c2: [], s: [], j: [], idx: [] };
          const vert = (u, v, z, c1, c2) => { T.pos.push(...P3(u, v, z)); T.c1.push(c1.r, c1.g, c1.b); T.c2.push(c2.r, c2.g, c2.b); T.s.push(sDe(u)); T.j.push(jDe(v)); return T.pos.length / 3 - 1; };
          const NG = 84, g = 2 * L / NG, hs = [];
          for (let a = 0; a <= NG; a++) for (let b = 0; b <= NG; b++) hs.push(hT(-L + a * g, -L + b * g));
          const H = (a, b) => hs[Math.min(NG, Math.max(0, a)) * (NG + 1) + Math.min(NG, Math.max(0, b))];
          const c1 = new THREE.Color(), c2 = new THREE.Color();
          for (let a = 0; a <= NG; a++) for (let b = 0; b <= NG; b++) {
            const u = -L + a * g, v = -L + b * g;
            // normal por diferencias (en el marco de three: x, y arriba, z) y un sombreado de relieve marcado
            const du = (H(a + 1, b) - H(a - 1, b)) / (2 * g), dv = (H(a, b + 1) - H(a, b - 1)) / (2 * g);
            let nx = -(du * ux - dv * uy), nz = (du * uy + dv * ux), ny = 1; const nn = Math.hypot(nx, ny, nz); nx /= nn; ny /= nn; nz /= nn;
            const sb = sombra(nx * 2.2, ny, nz * 2.2), n2 = ruido(u, v, 7, 20);
            c1.copy(cGris).multiplyScalar(0.55 + 0.55 * sb + 0.06 * (H(a, b) / 6));
            c2.copy(cSoto).lerp(cMusgo, 0.5 * n2).multiplyScalar(0.8 + 0.3 * sb);
            vert(u, v, H(a, b), c1, c2);
          }
          for (let a = 0; a < NG; a++) for (let b = 0; b < NG; b++) { const p = a * (NG + 1) + b, q = p + NG + 1; T.idx.push(p, q, p + 1, p + 1, q, q + 1); }
          // el canto del parche (un bloque de maqueta): tierra, igual antes y después
          for (const [ua, va, ub, vb] of [[-L, -L, L, -L], [L, -L, L, L], [L, L, -L, L], [-L, L, -L, -L]]) {
            const ns = 24;
            for (let i = 0; i < ns; i++) {
              const f0 = i / ns, f1 = (i + 1) / ns, u0 = ua + (ub - ua) * f0, v0 = va + (vb - va) * f0, u1 = ua + (ub - ua) * f1, v1 = va + (vb - va) * f1;
              const nxl = (v1 - v0), nyl = -(u1 - u0), nl = Math.hypot(nxl, nyl) || 1;
              const ex = (nxl * ux - nyl * uy) / nl, ey = (nxl * uy + nyl * ux) / nl;
              c1.copy(cCanto).multiplyScalar(0.7 + 0.4 * sombra(ex, 0, -ey));
              const p = vert(u0, v0, -2.2, c1, c1), q = vert(u1, v1, -2.2, c1, c1), s0 = vert(u0, v0, hT(u0, v0), c1, c1), s1 = vert(u1, v1, hT(u1, v1), c1, c1);
              T.idx.push(p, q, s1, p, s1, s0);
            }
          }
          // las cajas de las ruinas: tapa, cuatro caras y una cornisa delgada en el borde de cada tapa
          const cara = (pts, n3, cA, cB) => {
            const sb = sombra(n3[0], n3[1], n3[2]);
            const q = pts.map(([u, v, z]) => vert(u, v, z, c1.copy(cA).multiplyScalar(0.62 + 0.5 * sb), c2.copy(cB).multiplyScalar(0.75 + 0.35 * sb)));
            T.idx.push(q[0], q[1], q[2], q[0], q[2], q[3]);
          };
          const caja = (b, cA, cB, ext) => {
            const hu = b.lu / 2 + (ext || 0), hv = b.lv / 2 + (ext || 0), u0 = b.u - hu, u1 = b.u + hu, v0 = b.v - hv, v1 = b.v + hv;
            const N3 = (nu, nv) => [nu * ux - nv * uy, 0, -(nu * uy + nv * ux)];
            cara([[u0, v0, b.z1], [u1, v0, b.z1], [u1, v1, b.z1], [u0, v1, b.z1]], [0, 1, 0], cA, cB);
            cara([[u1, v0, b.z0], [u1, v1, b.z0], [u1, v1, b.z1], [u1, v0, b.z1]], N3(1, 0), cA, cB);
            cara([[u0, v1, b.z0], [u0, v0, b.z0], [u0, v0, b.z1], [u0, v1, b.z1]], N3(-1, 0), cA, cB);
            cara([[u1, v1, b.z0], [u0, v1, b.z0], [u0, v1, b.z1], [u1, v1, b.z1]], N3(0, 1), cA, cB);
            cara([[u0, v0, b.z0], [u1, v0, b.z0], [u1, v0, b.z1], [u0, v0, b.z1]], N3(0, -1), cA, cB);
          };
          for (const b of cajas) {
            const tono = cRuina.clone().multiplyScalar(0.9 + 0.18 * hz(Math.round(b.u * 13 + b.v * 7), 30));
            if (b.esc) {   // la subida: una rampa de peldaños por la cara de enfrente
              const n = 9;
              for (let i = 0; i < n; i++) caja({ u: b.u - b.lu / 2 + (i + 0.5) * b.lu / n * 0.9 - 4 * K * (1 - i / n), v: b.v, lu: b.lu / n * 1.6, lv: b.lv, z0: b.z0, z1: b.z0 + (b.z1 - b.z0) * (i + 1) / n }, tono.clone().multiplyScalar(1.12), cMusgo);
              continue;
            }
            caja(b, tono, cMusgo);
            if (b.corn) caja({ u: b.u, v: b.v, lu: b.lu, lv: b.lv, z0: b.z1 - 0.6, z1: b.z1 + 0.15 }, tono.clone().multiplyScalar(1.15), cMusgo, 0.7);
          }
          const gT = new THREE.BufferGeometry();
          gT.setAttribute("position", F(T.pos, 3)); gT.setAttribute("aC1", F(T.c1, 3)); gT.setAttribute("aC2", F(T.c2, 3));
          gT.setAttribute("aS", F(T.s, 1)); gT.setAttribute("aJ", F(T.j, 1)); indice(gT, T.idx, T.pos.length / 3);
          const matT = new THREE.ShaderMaterial({ uniforms: { ...uComun(), ...uniLag }, side: THREE.DoubleSide,
            vertexShader: GLSL_LAG + " attribute vec3 aC1, aC2; attribute float aS, aJ; varying vec3 vCol, vPos; void main(){ float rev = smoothstep(0.0, 0.05, lagDe(aS, aJ)) * (1.0 - smoothstep(0.15, 0.85, uV)); vCol = mix(aC2, aC1, rev); vec4 w = modelMatrix * vec4(position, 1.0); vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
            fragmentShader: GLSL_COMUN + " varying vec3 vCol, vPos; void main(){ gl_FragColor = vec4(salida(niebla(vCol, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }" });
          const mT = new THREE.Mesh(gT, matT); mT.frustumCulled = false; mT.renderOrder = 2; scene.add(mT);

          // ================= los árboles: tronco y copa en grumos (palmas aquí y allá); se encogen al pasar el barrido
          const ico = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
          const R = { pos: [], col: [], mec: [], base: [], s: [], j: [], st: [], idx: [] }, nube = { pos: [], s: [], j: [], tp: [], h: [] };
          let arbol = null;
          const v3 = (x, y, z, col, m) => { R.pos.push(x, y, z); R.col.push(col.r, col.g, col.b); R.mec.push(m); R.base.push(...arbol.b); R.s.push(arbol.s); R.j.push(arbol.j); R.st.push(arbol.st); return R.pos.length / 3 - 1; };
          const grumo = (cx, cy, cz, sx, sy, sz, rot, col, sm, nubeN) => {
            const cr = Math.cos(rot), sr = Math.sin(rot), v = [];
            for (let i = 0; i < ico.length; i += 3) {
              const f = 0.82 + 0.36 * hash(sm, 200 + Math.abs(Math.round(ico[i] * 311 + ico[i + 1] * 173 + ico[i + 2] * 97)) % 997), x = ico[i] * sx * f, y = ico[i + 1] * sy * f, z = ico[i + 2] * sz * f;
              v.push(cx + x * cr - z * sr, cy + y, cz + x * sr + z * cr);
            }
            for (let i = 0, k = 0; i < v.length; i += 9, k++) {
              const e1 = [v[i + 3] - v[i], v[i + 4] - v[i + 1], v[i + 5] - v[i + 2]], e2 = [v[i + 6] - v[i], v[i + 7] - v[i + 1], v[i + 8] - v[i + 2]];
              let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
              const n = Math.hypot(nx, ny, nz) || 1;
              c.copy(col).multiplyScalar(sombra(nx / n, ny / n, nz / n) * (0.85 + 0.3 * hash(sm, 300 + k)));
              const q0 = v3(v[i], v[i + 1], v[i + 2], c, 0.8), q1 = v3(v[i + 3], v[i + 4], v[i + 5], c, 1), q2 = v3(v[i + 6], v[i + 7], v[i + 8], c, 1);
              R.idx.push(q0, q1, q2);
            }
            // la nube de puntos de esta copa: su mitad de arriba
            for (let k = 0; k < nubeN; k++) {
              const a = hash(sm, 400 + k) * TAU, el = Math.acos(1 - hash(sm, 450 + k) * 0.95);
              const x = Math.sin(el) * Math.cos(a) * sx * 0.95, z = Math.sin(el) * Math.sin(a) * sz * 0.95, y = Math.cos(el) * sy * 0.95;
              nube.pos.push(cx + x * cr - z * sr, cy + y, cz + x * sr + z * cr); nube.s.push(arbol.s); nube.j.push(arbol.j); nube.tp.push(0); nube.h.push(hash(sm, 500 + k));
            }
          };
          const tronco = (x0, y0, z0, x1, y1, z1, r0, r1, col, lados) => {
            for (let i = 0; i < lados; i++) {
              const t0 = TAU * i / lados, t1 = TAU * (i + 1) / lados, tm = (t0 + t1) / 2;
              c.copy(col).multiplyScalar(sombra(Math.cos(tm), 0, Math.sin(tm)));
              const a = v3(x0 + Math.cos(t0) * r0, y0, z0 + Math.sin(t0) * r0, c, 0), b = v3(x0 + Math.cos(t1) * r0, y0, z0 + Math.sin(t1) * r0, c, 0);
              const d = v3(x1 + Math.cos(t1) * r1, y1, z1 + Math.sin(t1) * r1, c, 0.5), e = v3(x1 + Math.cos(t0) * r1, y1, z1 + Math.sin(t0) * r1, c, 0.5);
              R.idx.push(a, b, d, a, d, e);
            }
          };
          const hoja = (x, y, z, az, largo, col) => {   // una fronda de palma: cinta que sale y cae
            const ox = Math.cos(az), oz = Math.sin(az), lx = -oz, lz = ox, ns = 4, w = 0.9 * M, q0 = R.pos.length / 3;
            for (let k = 0; k <= ns; k++) {
              const s = k / ns, px = x + ox * s * largo, pz = z + oz * s * largo, py = y + largo * (0.35 * s - 0.75 * s * s), ww = w * Math.sin(Math.PI * Math.min(1, 0.25 + s * 0.8));
              c.copy(col).multiplyScalar(sombra(0.2 * ox, 0.9, 0.2 * oz) * (1 - 0.15 * s));
              v3(px + lx * ww, py, pz + lz * ww, c, s); v3(px - lx * ww, py, pz - lz * ww, c, s);
            }
            for (let k = 0; k < ns; k++) { const a = q0 + 2 * k; R.idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
          };
          const nt = Math.ceil(2 * L / SEP);
          for (let a = 0; a < nt; a++) for (let b = 0; b < nt; b++) {
            const q = a * 2003 + b, u = -L + (a + 0.12 + 0.76 * hz(q, 40)) * SEP, v = -L + (b + 0.12 + 0.76 * hz(q, 41)) * SEP;
            if (Math.abs(u) > L - 1.5 || Math.abs(v) > L - 1.5 || hz(q, 42) > 0.94) continue;
            const z0 = hR(u, v), [x, y] = W(u, v), yb = B + z0 * M, palma = hz(q, 43) < 0.08, em = !palma && hz(q, 44) < 0.12;
            arbol = { b: [x, yb, -y], s: sDe(u), j: jDe(v), st: hz(q, 45) };
            const Hh = (palma ? 15 + 5 * hz(q, 46) : HB * (em ? 1.25 + 0.15 * hz(q, 46) : 0.78 + 0.25 * hz(q, 46))) * M;
            if (palma) {
              tronco(x, yb, -y, x + 0.6 * M, yb + Hh, -y, 0.32 * M, 0.24 * M, cTronco, 6);
              for (let f = 0; f < 7; f++) hoja(x + 0.6 * M, yb + Hh, -y, f / 7 * TAU + hz(q, 47), (4.2 + 1.2 * hz(q, 48 + f)) * M, cPalma);
              for (let k = 0; k < 4; k++) { nube.pos.push(x + 0.6 * M + (hz(q, 60 + k) - 0.5) * 6 * M, yb + Hh, -y + (hz(q, 64 + k) - 0.5) * 6 * M); nube.s.push(arbol.s); nube.j.push(arbol.j); nube.tp.push(0); nube.h.push(hz(q, 68 + k)); }
              continue;
            }
            const Rr = (em ? 9.5 : 7.2 + 1.6 * hz(q, 49)) * M, Ry = Rr * (em ? 0.42 : 0.55), yc = yb + Hh - Ry * 0.7;
            const col = verdes[Math.floor(hz(q, 50) * verdes.length) % verdes.length].clone().multiplyScalar(0.88 + 0.24 * hz(q, 51));
            tronco(x, yb, -y, x, yc, -y, (em ? 0.7 : 0.4) * M, (em ? 0.45 : 0.25) * M, cTronco, 5);
            grumo(x, yc, -y, Rr, Ry, Rr * (0.85 + 0.3 * hz(q, 52)), hz(q, 53) * TAU, col, sem + q * 13, 9);
            const az = hz(q, 54) * TAU, d = Rr * 0.5;
            grumo(x + Math.cos(az) * d, yc - Ry * 0.25, -y + Math.sin(az) * d, Rr * 0.6, Ry * 0.75, Rr * 0.6, hz(q, 55) * TAU, col.clone().multiplyScalar(0.9 + 0.2 * hz(q, 56)), sem + q * 13 + 1, 3);
          }
          const gA = new THREE.BufferGeometry();
          gA.setAttribute("position", F(R.pos, 3)); gA.setAttribute("color", F(R.col, 3)); gA.setAttribute("aMece", F(R.mec, 1));
          gA.setAttribute("aB", F(R.base, 3)); gA.setAttribute("aS", F(R.s, 1)); gA.setAttribute("aJ", F(R.j, 1)); gA.setAttribute("aSt", F(R.st, 1));
          indice(gA, R.idx, R.pos.length / 3);
          const matA = new THREE.ShaderMaterial({ uniforms: { ...uComun(), ...uniLag, uMece: { value: metros(0.3) } }, side: THREE.DoubleSide,
            vertexShader: GLSL_LAG + " attribute vec3 color, aB; attribute float aMece, aS, aJ, aSt; uniform float uT, uMece; varying vec3 vCol, vPos;" +
              " void main(){ float rev = smoothstep(0.0, 0.035, lagDe(aS, aJ)); float g = smoothstep(aSt * 0.55, aSt * 0.55 + 0.45, uV);" +
              " float vis = max(1.0 - rev, g); vCol = color * (0.8 + 0.2 * vis); if (vis < 0.01) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vPos = vec3(0.0); return; }" +
              " vec3 p = aB + (position - aB) * vis; vec4 w = modelMatrix * vec4(p, 1.0); float f = aMece * uMece * vis;" +
              " w.x += f * (sin(uT * 0.8 + w.x * 0.05 + w.z * 0.03) + 0.4 * sin(uT * 2.1 + w.z * 0.17)); w.z += f * 0.6 * sin(uT * 1.1 + w.x * 0.06 + 1.3);" +
              " vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
            fragmentShader: GLSL_COMUN + " varying vec3 vCol, vPos; void main(){ gl_FragColor = vec4(salida(niebla(vCol, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }" });
          const mA = new THREE.Mesh(gA, matA); mA.frustumCulled = false; mA.renderOrder = 3; scene.add(mA);

          // ================= la nube de puntos: las copas (muchos) y el suelo (pocos: `retornos`)
          const nSuelo = Math.round(cl01(e0.retornos) / Math.max(0.05, 1 - cl01(e0.retornos)) * nube.pos.length / 3);
          for (let k = 0; k < nSuelo; k++) {
            const u = (-1 + 2 * hz(k, 70)) * (L - 1), v = (-1 + 2 * hz(k, 71)) * (L - 1), [x, y] = W(u, v);
            nube.pos.push(x, B + (hR(u, v) + 0.4) * M, -y); nube.s.push(sDe(u)); nube.j.push(jDe(v)); nube.tp.push(1); nube.h.push(hz(k, 72));
          }
          const gN = new THREE.BufferGeometry();
          gN.setAttribute("position", F(nube.pos, 3)); gN.setAttribute("aS", F(nube.s, 1)); gN.setAttribute("aJ", F(nube.j, 1));
          gN.setAttribute("aTp", F(nube.tp, 1)); gN.setAttribute("aH", F(nube.h, 1));
          it.uPx = { value: 1 };
          const matN = new THREE.ShaderMaterial({ uniforms: { ...uniLag, uPx: it.uPx, uTam: { value: metros(1.5) }, cA: { value: cNube }, cB: { value: cNubeSuelo }, cF: { value: cPulso }, uNoche: { value: noche ? 1 : 0 } },
            transparent: true, depthWrite: false, blending: noche ? THREE.AdditiveBlending : THREE.NormalBlending,
            vertexShader: GLSL_LAG + " uniform float uPx, uTam; attribute float aS, aJ, aTp, aH; varying float vA, vF, vTp;" +
              " void main(){ float lag = lagDe(aS, aJ); float on = smoothstep(0.0, 0.015, lag);" +
              " float off = aTp > 0.5 ? 1.0 - smoothstep(0.14, 0.29, lag) : 1.0 - smoothstep(0.08 + 0.08 * aH, 0.24 + 0.04 * aH, lag);" +
              " vA = on * off * (1.0 - smoothstep(0.0, 0.3, uV)); vF = 1.0 - smoothstep(0.0, 0.06, lag); vTp = aTp;" +
              " vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
              " gl_PointSize = vA > 0.003 ? clamp(uTam * (1.0 + 0.8 * vF) * uPx / max(1e-3, -mv.z), 1.6, 9.0) : 0.0; }",
            fragmentShader: SRGB + " uniform vec3 cA, cB, cF; uniform float uNoche; varying float vA, vF, vTp; void main(){ vec2 d = gl_PointCoord * 2.0 - 1.0; float r = dot(d, d); if (r > 1.0) discard;" +
              " vec3 col = mix(mix(cA, cB, vTp), cF, 0.7 * vF); float a = vA * (1.0 - smoothstep(0.55, 1.0, r)) * (0.9 - 0.25 * uNoche); if (a < 0.01) discard; gl_FragColor = vec4(srgb(col), a); }" });
          const mN = new THREE.Points(gN, matN); mN.frustumCulled = false; mN.renderOrder = 11; scene.add(mN);
        }
        // la altura del dosel en (u, v), para dónde rebota un pulso (sin selva propia: el dosel genérico sobre el suelo)
        it.dosel = (u, v) => (it.selva ? hR(u, v) : 0) + HB * (0.85 + 0.25 * ruido(u, v, 14, 80));

        // ================= la cortina de pulsos: hilos del sensor al dosel (y unos pocos al suelo), sus destellos
        it.uPx = it.uPx || { value: 1 };
        const gL = new THREE.BufferGeometry();
        gL.setAttribute("position", new THREE.BufferAttribute(new Float32Array(NP * 2 * 3), 3));
        gL.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(NP * 2), 1));
        const matL = new THREE.ShaderMaterial({ uniforms: { cA: { value: cPulso } }, transparent: true, depthWrite: false, blending: noche ? THREE.AdditiveBlending : THREE.NormalBlending,
          vertexShader: "attribute float aA; varying float vA; void main(){ vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader: SRGB + " uniform vec3 cA; varying float vA; void main(){ if (vA < 0.01) discard; gl_FragColor = vec4(srgb(cA), vA); }" });
        const mL = new THREE.LineSegments(gL, matL); mL.frustumCulled = false; mL.renderOrder = 13; scene.add(mL);
        // el velo de la cortina: un abanico translúcido del sensor a la línea de rebote (que se lea como una cortina)
        const gV = new THREE.BufferGeometry();
        gV.setAttribute("position", new THREE.BufferAttribute(new Float32Array((NV + 2) * 3), 3));
        gV.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(NV + 2), 1));
        const iv = []; for (let i = 0; i < NV; i++) iv.push(0, i + 1, i + 2); gV.setIndex(iv);
        const matV = new THREE.ShaderMaterial({ uniforms: { cA: { value: cPulso }, uK: { value: noche ? 0.2 : 0.16 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
          blending: noche ? THREE.AdditiveBlending : THREE.NormalBlending,
          vertexShader: "attribute float aA; varying float vA; void main(){ vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader: SRGB + " uniform vec3 cA; uniform float uK; varying float vA; void main(){ float a = vA * uK; if (a < 0.003) discard; gl_FragColor = vec4(srgb(cA), a); }" });
        const mV = new THREE.Mesh(gV, matV); mV.frustumCulled = false; mV.renderOrder = 12; scene.add(mV);
        const gD = new THREE.BufferGeometry();
        gD.setAttribute("position", new THREE.BufferAttribute(new Float32Array(NP * 3), 3));
        gD.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(NP), 1));
        gD.setAttribute("aT", new THREE.BufferAttribute(new Float32Array(NP), 1));
        const matD = new THREE.ShaderMaterial({ uniforms: { uPx: it.uPx, uTam: { value: metros(4.5) }, cA: { value: cPulso }, cB: { value: cRuina.clone().lerp(cPulso, 0.4) } },
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: "uniform float uPx, uTam; attribute float aA, aT; varying float vA, vT; void main(){ vA = aA; vT = aT; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.01 ? clamp(uTam * (1.0 + aT) * uPx / max(1e-3, -mv.z), 3.0, 26.0) : 0.0; }",
          fragmentShader: SRGB + " uniform vec3 cA, cB; varying float vA, vT; void main(){ vec2 d = gl_PointCoord * 2.0 - 1.0; float r = length(d); if (r > 1.0) discard; float a = vA * exp(-r * r * 4.0); if (a < 0.01) discard; gl_FragColor = vec4(srgb(mix(cA, cB, vT) * (1.0 + 0.6 * exp(-r * r * 18.0))), a); }" });
        const mD = new THREE.Points(gD, matD); mD.frustumCulled = false; mD.renderOrder = 14; scene.add(mD);
        Object.assign(it, { gL, gV, gD, mL, mV, mD });

        // ================= la avioneta (genérica: ala alta, hélice, tren fijo y el sensor en la panza); x adelante, y arriba
        const AP = { pos: [], col: [], idx: [] };
        const pv = (x, y, z, col) => { AP.pos.push(x * AV, y * AV, z * AV); AP.col.push(col.r, col.g, col.b); return AP.pos.length / 3 - 1; };
        const cajaA = (x0, x1, y0, y1, z0, z1, col) => {
          const fc = [[[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0]], [[x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0], [-1, 0, 0]],
            [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0]], [[x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [0, -1, 0]],
            [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]]];
          for (const f of fc) { c.copy(col).multiplyScalar(0.55 + 0.55 * sombra(...f[4])); const q = f.slice(0, 4).map((p) => pv(p[0], p[1], p[2], c)); AP.idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
        };
        const fuselaje = () => {   // un huso de 14 lados: nariz redonda, cabina, cola que se adelgaza hacia arriba
          const perf = [[-4.6, 0.18, 0.55], [-3.6, 0.3, 0.42], [-2.2, 0.45, 0.25], [-0.6, 0.6, 0.08], [0.6, 0.68, 0], [1.7, 0.66, 0], [2.4, 0.52, -0.06], [2.9, 0.3, -0.1], [3.15, 0.05, -0.12]];
          const ns = 14, base = AP.pos.length / 3;
          perf.forEach(([x, rr, dy], i) => {
            for (let k = 0; k < ns; k++) {
              const a = TAU * k / ns, ny = Math.cos(a), nz = Math.sin(a), y = dy + ny * rr * 1.08, z = nz * rr * 0.85;
              const banda = i >= 3 && i <= 6 && ny > 0.35 && ny < 0.85 ? cOscuro : Math.abs(ny + 0.1) < 0.18 ? cFranja : cCuerpo;   // ventanillas y la franja
              c.copy(banda).multiplyScalar(0.55 + 0.55 * sombra(0, ny, nz)); pv(x, y, z, c);
            }
          });
          for (let i = 0; i + 1 < perf.length; i++) for (let k = 0; k < ns; k++) { const a = base + i * ns + k, b = base + i * ns + (k + 1) % ns, cc = a + ns, d = b + ns; AP.idx.push(a, cc, b, b, cc, d); }
        };
        fuselaje();
        cajaA(-0.1, 1.5, 1.2, 1.32, -5.6, 5.6, cCuerpo);                // el ala alta
        cajaA(0.35, 0.95, 1.15, 1.2, -5.65, -5.4, cFranja); cajaA(0.35, 0.95, 1.15, 1.2, 5.4, 5.65, cFranja);
        cajaA(0.3, 0.42, 0.1, 1.2, -1.6, -1.48, cCuerpo); cajaA(0.3, 0.42, 0.1, 1.2, 1.48, 1.6, cCuerpo);   // montantes
        cajaA(-4.6, -3.7, 0.55, 0.62, -1.8, 1.8, cCuerpo);              // el estabilizador
        cajaA(-4.7, -3.6, 0.6, 2.0, -0.06, 0.06, cCuerpo); cajaA(-4.75, -4.2, 1.3, 2.0, -0.07, 0.07, cFranja);   // la deriva
        cajaA(-0.3, 0.9, -0.62, -0.32, -0.32, 0.32, cOscuro);            // el sensor en la panza
        cajaA(0.9, 1.05, -0.9, -0.3, -0.85, -0.75, cOscuro); cajaA(0.9, 1.05, -0.9, -0.3, 0.75, 0.85, cOscuro);   // tren fijo
        cajaA(0.85, 1.1, -1.05, -0.85, -0.9, -0.7, cOscuro); cajaA(0.85, 1.1, -1.05, -0.85, 0.7, 0.9, cOscuro);
        cajaA(3.15, 3.35, 0.15, 0.45, -0.15, 0.15, cOscuro);             // el cubo de la hélice
        const gP = new THREE.BufferGeometry(); gP.setAttribute("position", F(AP.pos, 3)); gP.setAttribute("color", F(AP.col, 3)); indice(gP, AP.idx, AP.pos.length / 3);
        const matP = new THREE.ShaderMaterial({ uniforms: { ...uComun() },
          vertexShader: "attribute vec3 color; varying vec3 vCol, vPos; void main(){ vCol = color; vec4 w = modelMatrix * vec4(position, 1.0); vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
          fragmentShader: GLSL_COMUN + " varying vec3 vCol, vPos; void main(){ gl_FragColor = vec4(salida(niebla(vCol, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }" });
        const avion = new THREE.Group(); avion.visible = false; scene.add(avion);
        const mP = new THREE.Mesh(gP, matP); mP.frustumCulled = false; mP.renderOrder = 15; avion.add(mP);
        // la hélice: dos palas que giran (puro de t) y un disco tenue
        const HP = { pos: [], col: [], idx: [] }, hv = (x, y, z) => { HP.pos.push(x * AV, y * AV, z * AV); HP.col.push(cOscuro.r, cOscuro.g, cOscuro.b); return HP.pos.length / 3 - 1; };
        for (const s of [1, -1]) { const a = hv(0, 0, 0.08 * s), b = hv(0, 1.0 * s, 0.12 * s), d = hv(0, 1.0 * s, -0.04 * s), e = hv(0, 0, -0.08 * s); HP.idx.push(a, b, d, a, d, e); }
        const gH = new THREE.BufferGeometry(); gH.setAttribute("position", F(HP.pos, 3)); gH.setAttribute("color", F(HP.col, 3)); gH.setIndex(HP.idx);
        matP.side = THREE.DoubleSide;
        const mH = new THREE.Mesh(gH, matP); mH.position.set(3.38 * AV, 0.3 * AV, 0); mH.renderOrder = 15; mH.frustumCulled = false; avion.add(mH);
        // las luces de navegación (de noche): rojo a la izquierda, verde a la derecha, un destello blanco en la cola
        const gLz = new THREE.BufferGeometry();
        gLz.setAttribute("position", F([0.7 * AV, 1.26 * AV, -5.7 * AV, 0.7 * AV, 1.26 * AV, 5.7 * AV, -4.6 * AV, 2.05 * AV, 0, 0.3 * AV, -0.7 * AV, 0], 3));
        const cBlanca = C("luz", "costa");
        gLz.setAttribute("color", F([...tonos.mal.toArray(), ...tonos.bien.toArray(), ...cBlanca.toArray(), ...cPulso.toArray()], 3));
        gLz.setAttribute("aA", F([1, 1, 0, 1], 1));
        const matLz = new THREE.ShaderMaterial({ uniforms: { uPx: it.uPx, uTam: { value: metros(noche ? 5 : 2.4) }, uK: { value: noche ? 1 : 0.55 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: "attribute vec3 color; attribute float aA; uniform float uPx, uTam; varying vec3 vC; varying float vA; void main(){ vC = color; vA = aA; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.01 ? clamp(uTam * uPx / max(1e-3, -mv.z), 2.0, 22.0) : 0.0; }",
          fragmentShader: SRGB + " uniform float uK; varying vec3 vC; varying float vA; void main(){ vec2 d = gl_PointCoord * 2.0 - 1.0; float r = length(d); if (r > 1.0) discard; float a = vA * uK * exp(-r * r * 3.5); if (a < 0.01) discard; gl_FragColor = vec4(srgb(vC * (1.0 + exp(-r * r * 20.0))), a); }" });
        const mLz = new THREE.Points(gLz, matLz); mLz.frustumCulled = false; mLz.renderOrder = 16; avion.add(mLz);
        Object.assign(it, { avion, mH, gLz });
        items[k] = it;
      });
      return { items };
    },
    inicio(t, st) {
      if (!st) return;
      for (const k in st.items) { const it = st.items[k]; it.avion.visible = false; it.mL.visible = false; it.mV.visible = false; it.mD.visible = false; }
    },
    aplicar(t, e, ctx, st) {
      if (!st) return;
      const it = st.items[clave(e)];
      if (!it) return;
      // manda la última llamada que ya empezó (o la primera, antes de que empiece ninguna); las demás no hacen nada
      let act = it.evs[0];
      for (const ev of it.evs) if (ev.t <= t + 1e-6) act = ev;
      if (act !== e) return;
      const { N, L, hz } = it, Dd = Math.max(0.3, e.dur), tr = t - e.t, gancho = e.t <= 0.1;
      const k = cl01(tr / Dd);
      let P, uV = 0;
      if (e.modo === "volver") {
        const prev = it.evs.filter((ev) => ev.t < e.t && ev.modo === "quitar").pop();
        P = N * (prev ? prev.hasta : 1);   // lo barrido antes (todo, si nadie barrió)
        uV = tr <= 0 ? 0 : liso(0, 1, k);
      } else {
        P = N * (e.desde + (e.hasta - e.desde) * k);
      }
      it.uP.value = P; it.uV.value = uV;
      it.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
      if (it.pieza) {
        if (ctx.fase) ctx.fase(it.pieza, e.modo, e.modo === "volver" ? uV : P / N);
        if (ctx.fase) ctx.fase(it.pieza, "desnudar", e.modo === "volver" ? 1 - uV : P / N);   // la fase que lee selvaruinas
        ctx.cuadro.lidar = ctx.cuadro.lidar || {};
        ctx.cuadro.lidar[it.pieza] = { P, N, m: MARGEN, x: it.x, y: it.y, rumbo: e.rumbo_vuelo, lado_m: e.lado_m, uV };
      }
      // la avioneta y su cortina: solo mientras dura un barrido
      const vuela = e.modo === "quitar" && (gancho || tr >= 0) && tr <= Dd && e.hasta > e.desde;
      if (!vuela) return;
      const j = Math.min(N - 1, Math.floor(P - 1e-6 < 0 ? 0 : P - 1e-6)), q = P - j, ida = j % 2 === 0;
      const sAv = -MARGEN + q * (1 + 2 * MARGEN), uAv = (ida ? sAv : 1 - sAv) * 2 * L - L, vC = -L + (j + 0.5) * 2 * L / N, half = L / N;
      const env = gancho ? 1 : liso(0, 0.35, tr), zAv = e.altura_m, M = it.M;
      // m465: la avioneta nunca mide en pantalla menos que `avion_min` del ANCHO del cuadro (≈ 4 %: a tamaño de teléfono se
      // perdía): crece lo justo según a qué distancia la ve la cámara de este cuadro (función de t: la cámara lo es)
      let kAv = 1;
      if (e.avion !== false) {
        const [ax, ah, az] = it.P3(uAv, vC, zAv), cp = ctx.camera.position;
        const dCam = Math.max(1e-6, Math.hypot(ax - cp.x, ah - cp.y, az - cp.z)), px = LARGO_AV * AV * M * it.uPx.value / dCam;
        const minimo = (e.avion_min == null ? 0.04 : e.avion_min) * ctx.W;
        kAv = Math.min(TOPE_AV, Math.max(1, minimo / Math.max(1e-6, px)));
        it.avion.scale.setScalar(kAv);
        it.avion.visible = true; it.avion.position.set(ax, ah, az);
        it.avion.rotation.set(0, it.r + (ida ? 0 : Math.PI), 0);
        it.avion.rotation.z = 0.02 * Math.sin(t * 0.9);
        it.mH.rotation.x = t * 47;
        const fr = Math.floor(t * 1.2), A = it.gLz.attributes.aA;
        A.array[2] = ctx.ES.noche ? (t * 1.2 - fr < 0.12 ? 1 : 0) : 0; A.needsUpdate = true;
      }
      // la cortina: sobre el parche, de lado a lado de la franja
      const sobre = liso(-0.02, 0.03, sAv) * (1 - liso(0.97, 1.02, sAv)) * env;
      if (sobre <= 0.01) return;
      const [sx, sz, sy] = it.P3(uAv, vC, zAv - 1.4 * AV * kAv), cuadro = Math.floor(t * 30);
      const LP = it.gL.attributes.position.array, LA = it.gL.attributes.aA.array, DP = it.gD.attributes.position.array, DA = it.gD.attributes.aA.array, DT = it.gD.attributes.aT.array;
      for (let i = 0; i < NP; i++) {
        const f = (i + 0.5) / NP, vv = vC - half + 2 * half * f + (hz(i * 31 + cuadro, 90) - 0.5) * 2 * half / NP;
        const uu = uAv + (hz(i * 17 + cuadro, 91) - 0.5) * 3;
        const suelo = hz(i * 13 + cuadro, 92) < e.retornos, zz = suelo ? it.hR(uu, vv) + 0.4 : it.dosel(uu, vv);
        const [hx, hzz, hy] = it.P3(uu, vv, zz);
        const on = hz(i * 7 + cuadro, 93) < 0.72 ? 1 : 0.25;
        LP[i * 6] = sx; LP[i * 6 + 1] = sz; LP[i * 6 + 2] = sy; LP[i * 6 + 3] = hx; LP[i * 6 + 4] = hzz; LP[i * 6 + 5] = hy;
        LA[i * 2] = 0.15 * sobre * on; LA[i * 2 + 1] = (suelo ? 0.95 : 0.7) * sobre * on;
        DP[i * 3] = hx; DP[i * 3 + 1] = hzz + 0.6 * M; DP[i * 3 + 2] = hy; DA[i] = sobre * on * (suelo ? 1 : 0.85); DT[i] = suelo ? 1 : 0;
      }
      it.gL.attributes.position.needsUpdate = true; it.gL.attributes.aA.needsUpdate = true;
      it.gD.attributes.position.needsUpdate = true; it.gD.attributes.aA.needsUpdate = true; it.gD.attributes.aT.needsUpdate = true;
      const VP = it.gV.attributes.position.array, VA = it.gV.attributes.aA.array;
      VP[0] = sx; VP[1] = sz; VP[2] = sy; VA[0] = sobre;
      for (let i = 0; i <= NV; i++) {
        const vv = vC - half + 2 * half * i / NV, [hx, hzz, hy] = it.P3(uAv, vv, it.dosel(uAv, vv));
        VP[(i + 1) * 3] = hx; VP[(i + 1) * 3 + 1] = hzz; VP[(i + 1) * 3 + 2] = hy; VA[i + 1] = sobre * 0.55;
      }
      it.gV.attributes.position.needsUpdate = true; it.gV.attributes.aA.needsUpdate = true;
      it.mL.visible = true; it.mV.visible = true; it.mD.visible = true;
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
