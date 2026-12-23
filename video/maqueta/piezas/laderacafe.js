// Pieza «laderacafe» (ficha: laderacafe.json; reglas: scripts/maqueta_tipos/laderacafe.py): una montaña genérica de café
// cortada como bloque-diagrama (esquema, no a escala, sin lugar real). Centrada en `lugar` y orientada por `rumbo` (u: del
// pie a la cumbre; v: a lo ancho; la CARA del frente es v = −WV). Todo en METROS × `tamano`; z = altura de maqueta sobre el
// pie, que sale de la ALTITUD (msnm) con la misma exageración en toda la montaña: z = (altitud − 300) × KZ.
// - LA TAPA: pastizal al pie (bajo 400 msnm), la FRANJA DE CAFÉ de 400 a 1400 con cafetos en hileras a lo ancho y árboles de
//   sombra de copa abierta genérica (`sombra`, igual en todas las alturas), y bosque genérico de 1400 a la cumbre y en la espalda.
//   Curvas de nivel en 400, 1000, 1100 y 1400, y la franja 1000–1100 marcada (se aviva con la fase «antes»).
// - LA ESCALA VERTICAL: un poste delante del pie con sus marcas en 400, 1000, 1100 y 1400 y líneas de nivel a trazos que
//   llegan hasta la ladera (los metros, en la capa 2D sobre los lugares m400…m1400; aquí no hay texto).
// - LAS BANDAS (`bandas`): dos láminas translúcidas que siguen la ladera a la misma distancia en todas las alturas, abajo la
//   mínima de noche (fría) y arriba la máxima de día (cálida); con la fase «clima2012» la de noche sube y la de día baja (el
//   mismo corrimiento en toda la montaña: sin grados).
// - LA ROYA: manchas naranjas (el acento) en los cafetos. Fase «antes»: solo bajo la franja 1000–1100. Fase «roya»: de 400 a
//   1400 a la vez, escalonadas por mata y nunca como ola que sube; con y sin sombra igual.
// - LAS CARAS del corte: suelo oscuro arriba y roca en capas. `casas` (ilustrativas, 0 por defecto): casas de finca, con la
//   ventana encendida de noche; delante de cada una, su PATIO de secado con sacos y, con `gente_fincas`, gente que trabaja
//   (carga sacos, rastrilla el café, espera de pie).
// - LA PÉRDIDA (fase «perdida»): los cafetos de TODA la franja de 400 a 1400 pierden hoja a la vez (escalonados por mata con
//   un azar que no mira la altitud: nunca de abajo hacia arriba), la hoja cae al suelo, los patios se vacían de sacos y la
//   gente de las fincas deja de moverse.
// La fase manda: cada fase se lee de ctx.fase(id, nombre) si un evento la escribió; si no, del parámetro. Seek puro.
(function (MAQ) {
  const L = 560, WV = 300, D = 70, TAU = 2 * Math.PI;
  const ALT0 = 300, KZ = 0.42, UC = 290, UREGLA = -L - 40, MARCAS = [400, 1000, 1100, 1400];
  const NB = 24;                                                                // los lotes de matas que pierden hoja juntos (azar, no altura)
  const ON0 = 34, OD0 = 122, ON1 = ON0 + 0.9 * 20, OD1 = OD0 - 1.2 * 20;      // las bandas: «antes» y «clima2012» (m de maqueta)
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const fase = (s) => ((s * 0.6180339887) % 1) * TAU;
  const altU = (u, A) => {
    if (u <= UC) { const f = Math.min(1, Math.max(0, (u + L) / (UC + L))); return ALT0 + (A - ALT0) * (0.5 * f + 0.5 * (0.5 - 0.5 * Math.cos(Math.PI * f))); }
    const f = Math.min(1, (u - UC) / (L - UC)); return A - 240 * (0.5 - 0.5 * Math.cos(Math.PI * f));
  };
  const altitud = (u, v, A, ph) => {
    const f = Math.min(1, Math.max(0, (u + L) / (2 * L))), s = Math.sin(Math.PI * f);
    const q = Math.pow(0.5 + 0.5 * Math.cos(v / 46 + 0.5 * Math.sin(u / 90) + ph), 6);
    return altU(u, A) + 22 * Math.sin(v / 95 + ph) * Math.sin(u / 160 + 2 * ph) * s - 38 * q * s;
  };
  const zAlt = (a) => (a - ALT0) * KZ;
  const uDe = (a, A, fn) => { let lo = -L, hi = UC; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if ((fn ? fn(m) : altU(m, A)) < a) lo = m; else hi = m; } return (lo + hi) / 2; };
  MAQ.LADERACAFE = { altU, altitud, zAlt, uDe, L, WV, D, ALT0, KZ, UC, UREGLA, MARCAS, piezas: {} };
  const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

  MAQ.PIEZAS.laderacafe = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      const ico = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      const ico0 = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      // ---- los tonos (todos del estilo)
      const cPasto = tonos.campo.clone().lerp(tonos.verde, 0.2);
      const cSueloCafe = C("tierra_media", "secundario").lerp(tonos.verde, 0.42).multiplyScalar(oscuro ? 0.85 : 0.7);
      const cBosqueSuelo = tonos.verde.clone().lerp(tonos.campo2, 0.3).multiplyScalar(oscuro ? 0.8 : 0.6);
      const cCafe = tonos.verde.clone().lerp(tonos.asfalto, 0.18).multiplyScalar(oscuro ? 1.05 : 0.62);
      const cCafe2 = cCafe.clone().lerp(tonos.campo, 0.25);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.15).multiplyScalar(oscuro ? 1.2 : 0.85);
      const cBosque = tonos.verde.clone().lerp(tonos.campo2, 0.3).lerp(tonos.agua, 0.08).multiplyScalar(oscuro ? 0.95 : 0.6);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
      const cHumus = C("tierra_media", "secundario").lerp(tonos.asfalto, 0.45).multiplyScalar(0.7);
      const cRoca = C("tierra_media", "secundario").lerp(tonos.muro, 0.35).multiplyScalar(oscuro ? 0.9 : 0.78);
      const cRoca2 = tonos.muro.clone().lerp(tonos.asfalto, 0.45).multiplyScalar(0.8);
      const cRoca3 = C("tierra_alta", "secundario").lerp(tonos.arena, 0.4).multiplyScalar(oscuro ? 0.85 : 0.95);
      const cMarca = C("secundario", "linea").lerp(tonos.muro, 0.15).multiplyScalar(oscuro ? 1.0 : 0.95);
      const cPoste = tonos.muro.clone().lerp(C("secundario", "linea"), 0.35);
      const cAdobe = tonos.muro.clone().lerp(C("tierra_media", "secundario"), 0.38).lerp(tonos.arena, 0.15);
      const cTeja = tonos.mal.clone().lerp(C("tierra_media", "secundario"), 0.5).multiplyScalar(oscuro ? 0.9 : 0.85);
      const cHueco = tonos.suelo.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.25);
      const cLuz = C("luces", "acento");
      const cNoche = tonos.agua.clone().lerp(C("costa", "secundario"), 0.35).multiplyScalar(oscuro ? 1.25 : 1.0);
      const cDia = tonos.medio.clone().lerp(tonos.mal, 0.25).lerp(C("luces", "acento"), 0.2);
      const cRoya = C("acento", "luces");
      const cHojaSeca = C("tierra_alta", "secundario").lerp(tonos.medio, 0.35).multiplyScalar(oscuro ? 0.95 : 0.85);
      const cResto = cCafe2.clone().lerp(tonos.medio, 0.3);
      const cPatio = tonos.muro.clone().lerp(tonos.asfalto, 0.22).multiplyScalar(oscuro ? 0.9 : 1.0);
      const cBorde = tonos.muro.clone().lerp(tonos.asfalto, 0.5).multiplyScalar(0.8);
      const cSaco = tonos.arena.clone().lerp(C("tierra_media", "secundario"), 0.35).multiplyScalar(oscuro ? 0.95 : 0.9);
      const cGrano = C("tierra_media", "secundario").lerp(tonos.mal, 0.25).multiplyScalar(0.7);

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K, ph = fase(p.semilla), A = p.alto_m, SOM = clamp(p.sombra, 0, 1);
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const y0 = ctx.suelo(p.x, p.y) - 0.8 * M;
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, z) => { const [x, y] = W2(u, v); return [x, y0 + (D + z) * M, -y]; };
        const al = (u, v) => altitud(u, v, A, ph);
        const h = (u, v) => zAlt(al(u, v));
        const nrm = (du, dv) => [du * ux - dv * uy, 0, -(du * uy + dv * ux)];
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const q = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (q(ix, iy) * (1 - sx) + q(ix + 1, iy) * sx) * (1 - sy) + (q(ix, iy + 1) * (1 - sx) + q(ix + 1, iy + 1) * sx) * sy;
        };
        const nueva = () => malla.nueva();
        const suelo = nueva(), cortes = nueva(), lineas = nueva(), veg = nueva(), cafe = nueva(), regla = nueva(), casas = nueva(), focos = nueva();
        const ramas = nueva(), hoja = nueva(), patios = nueva(), sacos = nueva();
        const dLote = []; for (let b = 0; b < NB; b++) dLote.push(hz(b, 70));       // cuándo empieza a perder hoja cada lote
        const mats = [];
        const lamina = (acc, P, Cc, nFija) => {
          const R = P.length, Cn = P[0].length, q0 = acc.pos.length / 3;
          for (let i = 0; i < R; i++) for (let j = 0; j < Cn; j++) {
            let l;
            if (nFija) l = sombra(nFija[0], nFija[1], nFija[2]);
            else {
              const a = P[Math.max(0, i - 1)][j], b = P[Math.min(R - 1, i + 1)][j], c = P[i][Math.max(0, j - 1)], d = P[i][Math.min(Cn - 1, j + 1)];
              const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
              let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
              const n = Math.hypot(nx, ny, nz) || 1; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
              l = sombra(nx / n, ny / n, nz / n);
            }
            const c = Cc[i][j]; acc.pos.push(...P[i][j]); acc.col.push(c.r * l, c.g * l, c.b * l);
          }
          for (let i = 0; i + 1 < R; i++) for (let j = 0; j + 1 < Cn; j++) { const a = q0 + i * Cn + j, b = a + 1, c = a + Cn, d = c + 1; acc.idx.push(a, c, b, b, c, d); }
        };
        const solido = (acc, arr, P, rx, ry, rz, rot, col) => {
          const cr = Math.cos(rot), sr = Math.sin(rot), c = new THREE.Color();
          for (let i = 0; i < arr.length; i += 9) {
            const w = [];
            for (let j = 0; j < 9; j += 3) { const x = arr[i + j] * rx, y = arr[i + j + 1] * ry, z = arr[i + j + 2] * rz; w.push([P[0] + (x * cr - z * sr) * M, P[1] + y * M, P[2] + (x * sr + z * cr) * M]); }
            const e1 = [w[1][0] - w[0][0], w[1][1] - w[0][1], w[1][2] - w[0][2]], e2 = [w[2][0] - w[0][0], w[2][1] - w[0][1], w[2][2] - w[0][2]];
            let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
            const n = Math.hypot(nx, ny, nz) || 1; c.copy(col).multiplyScalar(sombra(nx / n, Math.abs(ny / n), nz / n));
            const q = acc.pos.length / 3;
            for (const x of w) { acc.pos.push(x[0], x[1], x[2]); acc.col.push(c.r, c.g, c.b); }
            acc.idx.push(q, q + 1, q + 2);
          }
        };
        const quad = (acc, P, col, n) => {
          const l = sombra(n[0], n[1], n[2]), q = acc.pos.length / 3;
          for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
          acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        };
        // una caja alineada con el bloque (u0..u1, v0..v1, z0..z1 en m de maqueta): tapa y cuatro lados
        const caja = (acc, u0, u1, v0, v1, z0, z1, col) => {
          quad(acc, [E(u0, v0, z1), E(u1, v0, z1), E(u1, v1, z1), E(u0, v1, z1)], col, [0, 1, 0]);
          quad(acc, [E(u0, v0, z0), E(u1, v0, z0), E(u1, v0, z1), E(u0, v0, z1)], col, nrm(0, -1));
          quad(acc, [E(u1, v1, z0), E(u0, v1, z0), E(u0, v1, z1), E(u1, v1, z1)], col, nrm(0, 1));
          quad(acc, [E(u0, v1, z0), E(u0, v0, z0), E(u0, v0, z1), E(u0, v1, z1)], col, nrm(-1, 0));
          quad(acc, [E(u1, v0, z0), E(u1, v1, z0), E(u1, v1, z1), E(u1, v0, z1)], col, nrm(1, 0));
        };

        // ================= las casas de finca (ilustrativas; 0 por defecto): dónde van, para no sembrar cafetos encima
        const NCa = clamp(p.casas | 0, 0, 12), sitiosCasa = [];
        for (let i = 0; i < 400 && sitiosCasa.length < NCa; i++) {
          const u = uDe(600, A) + (uDe(1250, A) - uDe(600, A)) * hz(i, 40), v = -WV + 50 + (2 * WV - 100) * hz(i, 41);
          if (sitiosCasa.some((c) => Math.hypot(c.u - u, c.v - v) < 60)) continue;
          sitiosCasa.push({ u, v, i });
        }
        const cercaCasa = (u, v, d) => sitiosCasa.some((c) => Math.hypot(c.u - u, c.v - v) < d);

        // ================= la tapa: el color por altitud (pastizal · suelo del cafetal con sus hileras · bosque)
        const colTapa = (u, v, a) => {
          const n1 = ruido(u, v, 120, 1), n2 = ruido(u, v, 30, 2);
          const fc = liso(385, 415, a + 20 * (n1 - 0.5)), fb = liso(1390, 1420, a + 20 * (n2 - 0.5)) + (u > UC + 10 ? 1 : 0);
          const hilera = 1 - 0.14 * Math.pow(0.5 + 0.5 * Math.cos(TAU * u / 13), 3);
          let c = cPasto.clone().multiplyScalar(0.92 + 0.14 * n1).lerp(cSueloCafe.clone().multiplyScalar(hilera), fc);
          c.lerp(cBosqueSuelo, clamp(fb, 0, 1));
          if (cercaCasa(u, v, 26)) c.lerp(C("tierra_alta", "secundario").lerp(tonos.arena, 0.3), 0.55);
          return c.multiplyScalar(0.93 + 0.1 * n2);
        };
        { const du = 6, dv = 10, nu = Math.ceil(2 * L / du), nv = Math.ceil(2 * WV / dv), P = [], Cc = [];
          for (let j = 0; j <= nv; j++) { const v = -WV + 2 * WV * j / nv, f = [], fc = [];
            for (let i = 0; i <= nu; i++) { const u = -L + 2 * L * i / nu, a = al(u, v); f.push(E(u, v, zAlt(a))); fc.push(colTapa(u, v, a)); }
            P.push(f); Cc.push(fc); }
          lamina(suelo, P, Cc); }

        // ================= las caras del corte: suelo arriba, roca en capas
        const colCorte = (u, z, top) => {
          const d = top - z;
          if (d < 14) return cHumus.clone().lerp(cRoca, liso(8, 14, d) * 0.6).multiplyScalar(0.9 + 0.14 * ruido(u, z, 10, 5));
          const w = z / 22 + 0.7 * Math.sin(u / 110 + ph) + 1.6 * ruido(u, z, 80, 6), b = 0.5 + 0.5 * Math.sin(w), c3 = Math.pow(0.5 + 0.5 * Math.sin(w * 2.3 + 1.1), 6);
          return cRoca.clone().lerp(cRoca2, 0.75 * b).lerp(cRoca3, 0.7 * c3).multiplyScalar(0.86 + 0.2 * ruido(u, z, 18, 7));
        };
        const FIL = [0, 0.04, 0.08, 0.2, 0.35, 0.5, 0.65, 0.8, 1];
        const cara = (pts, n) => {
          const P = [], Cc = [];
          for (const f of FIL) { P.push([]); Cc.push([]); }
          for (const [u, v] of pts) {
            const zt = h(u, v), dz = Math.min(10, (zt + D) * 0.3);
            FIL.forEach((f, k) => { const z = k === 0 ? zt : k === 1 ? zt - dz * 0.5 : k === 2 ? zt - dz : (zt - dz) + (-D - (zt - dz)) * ((f - 0.08) / 0.92);
              P[k].push(E(u, v, z)); Cc[k].push(colCorte(u, z, zt)); });
          }
          lamina(cortes, P, Cc, n);
        };
        const alo = (v) => { const a = []; for (let i = 0; i <= 320; i++) a.push([-L + 2 * L * i / 320, v]); return a; };
        const ancho = (u) => { const a = []; for (let j = 0; j <= 64; j++) a.push([u, -WV + 2 * WV * j / 64]); return a; };
        cara(alo(-WV), nrm(0, -1)); cara(alo(WV), nrm(0, 1)); cara(ancho(-L), nrm(-1, 0)); cara(ancho(L), nrm(1, 0));

        // ================= las curvas de nivel en 400, 1000, 1100 y 1400 (sobre la ladera) y la franja 1000–1100
        const uNivel = (a, v) => uDe(a, A, (u) => al(u, v));
        const cinta = (acc, pts, ancho_m, col, lev) => {
          const P = [[], []], Cc = [[], []];
          pts.forEach(([u, v], i) => {
            const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
            const nu = -(b[1] - a[1]) / l * ancho_m / 2, nv = (b[0] - a[0]) / l * ancho_m / 2;
            for (const [s, k] of [[1, 0], [-1, 1]]) { const uu = u + nu * s, vv = v + nv * s; P[k].push(E(uu, vv, Math.max(h(uu, vv), h(u, v)) + lev)); Cc[k].push(col); }
          });
          lamina(acc, P, Cc, [0, 1, 0]);
        };
        const nivel = {};
        for (const a of MARCAS) {
          const pts = []; for (let v = -WV; v <= WV + 0.1; v += 8) pts.push([uNivel(a, v), v]);
          nivel[a] = pts;
          cinta(lineas, pts, a === 1000 || a === 1100 ? 3.2 : 4.2, cMarca, 1.6);
        }
        // la franja 1000–1100: una lámina translúcida posada en la ladera (la fase «antes» la aviva)
        const uLim = { value: 0.1 }, uPx = { value: 1 }, uT = { value: 0 }, puntos = [];
        { const N = nivel[1000].length, P = [], idx = [];
          for (let k = 0; k <= 6; k++) for (let j = 0; j < N; j++) {
            const [u0, v] = nivel[1000][j], u1 = nivel[1100][j][0], u = u0 + (u1 - u0) * k / 6; P.push(...E(u, v, h(u, v) + 0.9));
          }
          for (let k = 0; k < 6; k++) for (let j = 0; j + 1 < N; j++) { const a = k * N + j, b = a + 1, c = a + N, d = c + 1; idx.push(a, c, b, b, c, d); }
          const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(idx);
          const mat = new THREE.ShaderMaterial({ uniforms: { uA: uLim, cA: { value: cMarca.clone() } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
            vertexShader: "void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uA; void main(){ gl_FragColor = vec4(srgb(cA), uA); }" });
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 6; scene.add(m); puntos.push(mat); }

        // ================= la escala vertical: poste con base, marcas y líneas de nivel a trazos hasta la ladera
        { const zTop = zAlt(A) + 30, vR = -WV;
          caja(regla, UREGLA - 14, UREGLA + 14, vR - 14, vR + 14, -D, -D + 6, cPoste.clone().multiplyScalar(0.8));
          caja(regla, UREGLA - 3.2, UREGLA + 3.2, vR - 3.2, vR + 3.2, -D + 6, zTop, cPoste);
          caja(regla, UREGLA - 5, UREGLA + 5, vR - 5, vR + 5, zTop, zTop + 4, cPoste.clone().multiplyScalar(0.85));
          // las marcas de cada 100 m (finas) y las cuatro de la escala (largas)
          for (let a = 400; a <= Math.min(A, 1700); a += 100) { const z = zAlt(a);
            caja(regla, UREGLA + 3, UREGLA + 9, vR - 1, vR + 1, z - 0.8, z + 0.8, cPoste.clone().multiplyScalar(1.1)); }
          caja(regla, UREGLA + 3.2, UREGLA + 6, vR - 3.4, vR + 3.4, zAlt(1000), zAlt(1100), cMarca.clone().multiplyScalar(0.8));
          for (const a of MARCAS) { const z = zAlt(a), uF = uNivel(a, vR);
            caja(regla, UREGLA - 16, UREGLA + 16, vR - 2.2, vR + 2.2, z - 1.6, z + 1.6, cMarca);
            for (let u = UREGLA + 22; u < uF - 4; u += 22) caja(regla, u, Math.min(u + 13, uF - 2), vR - 1.1, vR + 1.1, z - 1.1, z + 1.1, cMarca); }
        }

        // ================= los cafetos: hileras a lo ancho, de 400 a 1400 msnm (y dónde va cada mancha de roya)
        const manchas = [];
        const uC0 = uDe(380, A), uC1 = Math.min(uDe(1420, A), UC);
        let nf = 0;
        for (let u = uC0; u <= uC1; u += 13, nf++) for (let v = -WV + 8 + 4 * (nf % 2); v <= WV - 6; v += 9.5) {
          const i = nf * 977 + Math.round(v + WV), uu = u + (hz(i, 10) - 0.5) * 2.4, vv = v + (hz(i, 11) - 0.5) * 3, a = al(uu, vv);
          if (a < 400 + 14 * hz(i, 12) || a > 1400 - 10 * hz(i, 13)) continue;
          if (cercaCasa(uu, vv, 24) || hz(i, 14) < 0.03) continue;
          const z = zAlt(a), B = E(uu, vv, z - 0.4), s = 0.85 + 0.3 * hz(i, 15), rot = TAU * hz(i, 16);
          const col = cCafe.clone().lerp(cCafe2, hz(i, 17) * 0.6).multiplyScalar(0.85 + 0.25 * hz(i, 18));
          const lote = Math.min(NB - 1, Math.floor(hz(i, 23) * NB));
          // la copa: la parte de abajo (lote NB+1…) y la de arriba (lote 1…), que la fase «perdida» baja bajo el suelo
          let q0 = cafe.pos.length / 3;
          solido(cafe, ico0, [B[0], B[1] + 1.8 * s * M, B[2]], 3.1 * s, 2.0 * s, 3.0 * s, rot, col);
          malla.marcarGrupo(cafe, q0, 1 + NB + lote); q0 = cafe.pos.length / 3;
          solido(cafe, ico0, [B[0], B[1] + 3.9 * s * M, B[2]], 2.2 * s, 1.7 * s, 2.2 * s, rot + 0.7, col.clone().multiplyScalar(1.08));
          malla.marcarGrupo(cafe, q0, 1 + lote);
          // lo que queda sin hoja (oculto dentro de la copa sana): el tallo, cuatro ramas en cruz y unas pocas hojas en las puntas
          solido(ramas, oct, [B[0], B[1] + 2.3 * s * M, B[2]], 0.38 * s, 2.3 * s, 0.38 * s, rot, cTronco);
          for (let m = 0; m < 4; m++) {
            const ang = rot + TAU * m / 4 + 0.5 * hz(i * 4 + m, 24), hb = (1.3 + 0.85 * m) * s, lr = (2.5 - 0.35 * m) * s;
            const ca = Math.cos(ang), sa = Math.sin(ang);
            solido(ramas, oct, [B[0] + ca * lr * 0.5 * M, B[1] + hb * M, B[2] + sa * lr * 0.5 * M], lr * 0.5, 0.2 * s, 0.2 * s, ang, cTronco);
            if (hz(i * 4 + m, 25) < 0.55) solido(ramas, ico0, [B[0] + ca * lr * 0.95 * M, B[1] + (hb + 0.25 * s) * M, B[2] + sa * lr * 0.95 * M],
              0.6 * s, 0.4 * s, 0.6 * s, ang, cResto.clone().multiplyScalar(0.85 + 0.3 * hz(i * 4 + m, 26)));
          }
          // la hoja caída al pie de la mata (bajo el suelo hasta que la fase la sube)
          q0 = hoja.pos.length / 3;
          for (let m = 0; m < 3; m++) {
            const ang = TAU * hz(i * 3 + m, 27), rr = 1.6 * s * hz(i * 3 + m, 28);
            const P0 = E(uu + Math.cos(ang) * rr, vv + Math.sin(ang) * rr, z);
            solido(hoja, ico0, [P0[0], P0[1] + 0.12 * M, P0[2]], (1.5 + 0.7 * hz(i * 3 + m, 29)) * s, 0.22, (1.2 + 0.6 * hz(i * 3 + m, 30)) * s, ang,
              cHojaSeca.clone().multiplyScalar(0.8 + 0.35 * hz(i * 3 + m, 31)));
          }
          malla.marcarGrupo(hoja, q0, 1 + lote);
          for (let m = 0; m < 3; m++) {
            const ang = TAU * hz(i * 3 + m, 19), rr = 2.4 * s, hh = (1.4 + 2.6 * hz(i * 3 + m, 20)) * s;
            const cu = Math.cos(ang) * rr, cv = Math.sin(ang) * rr * 0.9;
            const W = E(uu + cu, vv + cv, z - 0.4 + hh);
            manchas.push(W[0], W[1], W[2], a, hz(i * 3 + m, 21) * 0.9, hz(i * 3 + m, 22), dLote[lote], hh * M);
          }
        }
        // los árboles de sombra: tronco delgado y copa abierta en grumos, entre los cafetos (igual en todas las alturas)
        const NS = Math.round(260 * SOM);
        for (let i = 0, k = 0; i < 4000 && k < NS; i++) {
          const u = uC0 + 10 + (uC1 - uC0 - 20) * hz(i, 30), v = -WV + 14 + (2 * WV - 28) * hz(i, 31), a = al(u, v);
          if (a < 410 || a > 1390 || cercaCasa(u, v, 30)) continue;
          const z = zAlt(a), B = E(u, v, z - 0.5), alto_ = 13 + 5 * hz(i, 32), rc = 7.5 + 3 * hz(i, 33);
          solido(veg, oct, [B[0], B[1] + alto_ * 0.4 * M, B[2]], 0.9, alto_ * 0.45, 0.9, 0, cTronco);
          for (let g = 0; g < 3; g++) {
            const ag = TAU * (g / 3 + hz(i, 34)), d = rc * 0.45;
            const col = cCopa.clone().multiplyScalar(0.82 + 0.3 * hz(i * 3 + g, 35));
            solido(veg, ico0, [B[0] + Math.cos(ag) * d * M, B[1] + (alto_ - 1 + 1.5 * hz(i * 3 + g, 36)) * M, B[2] + Math.sin(ag) * d * M], rc * 0.7, 2.6, rc * 0.62, TAU * hz(i * 3 + g, 37), col);
          }
          k++;
        }
        // el bosque genérico: de 1400 a la cumbre y en la espalda de la montaña (más apretado y oscuro)
        for (let i = 0, k = 0; i < 9000 && k < 1100; i++) {
          const u = uDe(1385, A) + (L - 8 - uDe(1385, A)) * hz(i, 50), v = -WV + 8 + (2 * WV - 16) * hz(i, 51), a = al(u, v);
          if (a < 1400 && u < UC) continue;
          if (hz(i, 52) > 0.55 + 0.35 * ruido(u, v, 70, 53)) continue;
          const z = zAlt(a), B = E(u, v, z - 1), alto_ = 15 + 9 * hz(i, 54), rc = 5.5 + 3 * hz(i, 55);
          const col = cBosque.clone().multiplyScalar(0.8 + 0.35 * hz(i, 56));
          solido(veg, oct, [B[0], B[1] + alto_ * 0.25 * M, B[2]], 0.9, alto_ * 0.3, 0.9, 0, cTronco);
          solido(veg, ico0, [B[0], B[1] + alto_ * 0.62 * M, B[2]], rc, alto_ * 0.45, rc * (0.85 + 0.3 * hz(i, 57)), TAU * hz(i, 58), col);
          k++;
        }
        // el pastizal del pie: unos árboles sueltos
        for (let i = 0, k = 0; i < 400 && k < 26; i++) {
          const u = -L + 12 + (uC0 - 10 + L - 12) * hz(i, 60), v = -WV + 12 + (2 * WV - 24) * hz(i, 61), a = al(u, v);
          if (a > 392) continue;
          const z = zAlt(a), B = E(u, v, z - 0.5), alto_ = 10 + 5 * hz(i, 62), rc = 5 + 2.5 * hz(i, 63);
          solido(veg, oct, [B[0], B[1] + alto_ * 0.3 * M, B[2]], 0.8, alto_ * 0.35, 0.8, 0, cTronco);
          solido(veg, ico, [B[0], B[1] + alto_ * 0.7 * M, B[2]], rc, alto_ * 0.35, rc, TAU * hz(i, 64), cCopa.clone().multiplyScalar(0.85 + 0.25 * hz(i, 65)));
          k++;
        }

        // ================= las casas de finca (ilustrativas): adobe, techo de dos aguas, puerta; de noche, la ventana encendida
        const brillos = [];
        for (const sc of sitiosCasa) {
          const i = sc.i, u = sc.u, v = sc.v;
          const a = TAU * hz(i, 42), la = 12 + 4 * hz(i, 43), an = 7 + 2 * hz(i, 44), hp = 3.4, hr = 2.4;
          const ca = Math.cos(a), sa = Math.sin(a), z = h(u, v) - 0.3;
          const Pt = (x, y, zz) => E(u + x * ca - y * sa, v + x * sa + y * ca, z + zz);
          const wu = (x, y) => nrm(x * ca - y * sa, x * sa + y * ca);
          const x0 = -la / 2, x1 = la / 2, y0_ = -an / 2, y1 = an / 2, col = cAdobe.clone().multiplyScalar(0.9 + 0.18 * hz(i, 45));
          quad(casas, [Pt(x0, y0_, 0), Pt(x1, y0_, 0), Pt(x1, y0_, hp), Pt(x0, y0_, hp)], col, wu(0, -1));
          quad(casas, [Pt(x1, y1, 0), Pt(x0, y1, 0), Pt(x0, y1, hp), Pt(x1, y1, hp)], col, wu(0, 1));
          quad(casas, [Pt(x0, y1, 0), Pt(x0, y0_, 0), Pt(x0, y0_, hp), Pt(x0, y1, hp)], col, wu(-1, 0));
          quad(casas, [Pt(x1, y0_, 0), Pt(x1, y1, 0), Pt(x1, y1, hp), Pt(x1, y0_, hp)], col, wu(1, 0));
          for (const xx of [x0, x1]) { const q = casas.pos.length / 3, l = sombra(...wu(Math.sign(xx), 0));
            for (const V of [Pt(xx, y0_, hp), Pt(xx, y1, hp), Pt(xx, 0, hp + hr)]) { casas.pos.push(...V); casas.col.push(col.r * l, col.g * l, col.b * l); }
            casas.idx.push(q, q + 1, q + 2); }
          const ct = cTeja.clone().multiplyScalar(0.9 + 0.15 * hz(i, 46)), ov = 0.7;
          quad(casas, [Pt(x0 - ov, y0_ - ov, hp - 0.4), Pt(x1 + ov, y0_ - ov, hp - 0.4), Pt(x1 + ov, 0, hp + hr), Pt(x0 - ov, 0, hp + hr)], ct, [0.3 * wu(0, -1)[0], 1, 0.3 * wu(0, -1)[2]]);
          quad(casas, [Pt(x1 + ov, y1 + ov, hp - 0.4), Pt(x0 - ov, y1 + ov, hp - 0.4), Pt(x0 - ov, 0, hp + hr), Pt(x1 + ov, 0, hp + hr)], ct, [0.3 * wu(0, 1)[0], 1, 0.3 * wu(0, 1)[2]]);
          quad(casas, [Pt(-0.6, y0_ - 0.06, 0), Pt(0.6, y0_ - 0.06, 0), Pt(0.6, y0_ - 0.06, 2.1), Pt(-0.6, y0_ - 0.06, 2.1)], cHueco, wu(0, -1));
          const on = noche && hz(i, 47) < 0.85;
          quad(on ? focos : casas, [Pt(x1 - 3, y0_ - 0.07, 1.1), Pt(x1 - 1.6, y0_ - 0.07, 1.1), Pt(x1 - 1.6, y0_ - 0.07, 2.1), Pt(x1 - 3, y0_ - 0.07, 2.1)], on ? cLuz : cHueco, wu(0, -1));
          if (on) brillos.push(Pt(x1 - 2.3, y0_ - 0.6, 1.6));
        }

        // ================= el patio de secado de cada finca (delante de la casa) con sus sacos, y la gente que trabaja ahí
        const sacoDe = [], gente = [], NG = Math.round(4 * clamp(+p.gente_fincas || 0, 0, 1));
        sitiosCasa.forEach((sc, ci) => {
          const i = sc.i, a = TAU * hz(i, 42), la = 12 + 4 * hz(i, 43), an = 7 + 2 * hz(i, 44);
          const ca = Math.cos(a), sa = Math.sin(a), y0_ = -an / 2;
          const UV = (x, y) => [sc.u + x * ca - y * sa, sc.v + x * sa + y * ca];
          const px0 = -la / 2 - 1, px1 = la / 2 + 3, py0 = y0_ - 11, py1 = y0_ - 1.4;
          // el piso del patio (sigue la ladera) y su bordillo
          { const P = [], Cc = []; for (let jy = 0; jy <= 4; jy++) { const f = [], fc = [];
              for (let jx = 0; jx <= 6; jx++) { const [u, v] = UV(px0 + (px1 - px0) * jx / 6, py0 + (py1 - py0) * jy / 4); f.push(E(u, v, h(u, v) + 0.35));
                fc.push(cPatio.clone().multiplyScalar(0.92 + 0.12 * hz(i * 50 + jy * 7 + jx, 48))); }
              P.push(f); Cc.push(fc); }
            lamina(patios, P, Cc); }
          for (const [xa, ya, xb, yb] of [[px0, py0, px1, py0], [px1, py0, px1, py1], [px0, py1, px0, py0]]) {
            for (let k = 0; k < 8; k++) { const f0 = k / 8, f1 = (k + 1) / 8, [u0, v0] = UV(xa + (xb - xa) * f0, ya + (yb - ya) * f0), [u1, v1] = UV(xa + (xb - xa) * f1, ya + (yb - ya) * f1);
              const z0 = h(u0, v0) + 0.3, z1 = h(u1, v1) + 0.3, dn = nrm(v1 - v0, -(u1 - u0));
              quad(patios, [E(u0, v0, z0), E(u1, v1, z1), E(u1, v1, z1 + 0.6), E(u0, v0, z0 + 0.6)], cBorde, dn); } }
          // el café extendido a secar en una esquina del patio (un manto oscuro)
          { const P = [], Cc = []; for (let jy = 0; jy <= 2; jy++) { const f = [], fc = [];
              for (let jx = 0; jx <= 3; jx++) { const [u, v] = UV(px0 + 1.2 + 6 * jx / 3, py0 + 1.2 + 4.5 * jy / 2); f.push(E(u, v, h(u, v) + 0.5)); fc.push(cGrano); }
              P.push(f); Cc.push(fc); }
            lamina(patios, P, Cc); }
          // la estiba de sacos junto a la casa: dos filas y una encima (cada saco, su grupo: la pérdida los retira uno a uno)
          const sx0 = la / 2 - 5.5, sy0 = y0_ - 3.2, pila = [];
          for (let k = 0; k < 8; k++) {
            const fila = k < 6 ? Math.floor(k / 3) : 0, col = k < 6 ? k % 3 : k - 6 + 0.5, arriba = k >= 6;
            const x = sx0 + col * 1.75, y = sy0 - fila * 1.25, [u, v] = UV(x, y), z = h(u, v) + 0.35 + (arriba ? 1.1 : 0.55);
            const P = E(u, v, z), g = 1 + ci * 8 + k, q0 = sacos.pos.length / 3;
            solido(sacos, ico, P, 0.95, 0.55, 0.62, a + 0.15 * (hz(i * 8 + k, 49) - 0.5), cSaco.clone().multiplyScalar(0.88 + 0.2 * hz(i * 8 + k, 50)));
            malla.marcarGrupo(sacos, q0, g);
            sacoDe.push({ g, d: 0.08 + 0.55 * hz(i * 8 + k, 51) });
            pila.push([u, v]);
          }
          // la gente: dos llevan sacos del cafetal al patio, una rastrilla el café, otra espera de pie
          const [uP, vP] = UV(sx0 + 1.75, sy0 - 3.4), [uR, vR] = UV(px0 + 3.5, py0 + 3.5), [uQ, vQ] = UV(px1 - 1.5, py1 - 1.5);
          const ROL = [
            { anda: [uP, vP, uP - 17, vP + 7 * (hz(i, 52) - 0.5) * 2], vel: 1.0, pose: "cargar" },
            { anda: [uP - 1, vP + 1.5, uP - 16, vP - 6 + 3 * hz(i, 53)], vel: 0.9, pose: "cargar" },
            { anda: [uR - 2, vR, uR + 2.5, vR + 1], vel: 0.35, pose: "rastrillar" },
            { quieto: [uQ, vQ], pose: "de_pie" },
          ];
          for (let k = 0; k < NG; k++) gente.push({ ...ROL[k], f0: hz(i * 4 + k, 54), umbral: 0.15 + 0.55 * hz(i * 4 + k, 55) });
        });
        const camisas = [tonos.secundario.clone(), tonos.muro.clone().lerp(tonos.secundario, 0.3), tonos.medio.clone().lerp(tonos.muro, 0.3), tonos.bien.clone().lerp(tonos.muro, 0.4)];
        const stP = { pf: 0 };
        const flP = gente.length ? ctx.flota("persona", gente.length, { tamano: K * 2.4, orden: 6, pieza: p.id, semilla: (p.semilla * 13 + np * 7) % 991,
          color: (j) => camisas[j % camisas.length], pose: (j) => (stP.pf >= gente[j].umbral ? "de_pie" : gente[j].pose) }) : null;

        // ================= las mallas
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        poner(suelo, { desfase: 0, textura: 0.4 }, 2);
        poner(cortes, {}, 3);
        poner(lineas, { desfase: 3 }, 3);
        const matCafe = poner(cafe, { grupos: 2 * NB }, 3);
        poner(ramas, {}, 3);
        const matHoja = poner(hoja, { grupos: NB }, 3);
        poner(patios, { desfase: 2, textura: 0.3 }, 3);
        const matSaco = poner(sacos, { grupos: Math.max(1, 8 * sitiosCasa.length) }, 3);
        poner(veg, {}, 3);
        poner(regla, {}, 3);
        poner(casas, {}, 3);
        const matFoc = poner(focos, { desfase: 2 }, 4); if (matFoc) matFoc.uniforms.uBrillo.value = 1.7;

        // ================= lo que se mueve
        // las ventanas encendidas
        if (brillos.length) {
          const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(brillos.flat()), 3));
          const mat = new THREE.ShaderMaterial({ uniforms: { uPx, uM: { value: M }, cB: { value: cLuz.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx, uM; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(5.0 * uM * uPx / max(1e-3, -mv.z), 1.5, 26.0); }",
            fragmentShader: sRGB + "uniform vec3 cB; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.5 * exp(-r * r * 4.5); gl_FragColor = vec4(srgb(cB) * a, a); }" });
          const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = 9; scene.add(m); puntos.push(mat);
        }
        // las manchas de roya (el acento): aparecen por fase, escalonadas por mata, y laten apenas
        const uA = { value: 0 }, uR = { value: 0 }, uP = { value: 0 };
        if (manchas.length) {
          const n = manchas.length / 8, pos = new Float32Array(n * 3), at = new Float32Array(n * 3), ap = new Float32Array(n * 2);
          for (let i = 0; i < n; i++) { pos.set(manchas.slice(i * 8, i * 8 + 3), i * 3); at.set(manchas.slice(i * 8 + 3, i * 8 + 6), i * 3); ap.set(manchas.slice(i * 8 + 6, i * 8 + 8), i * 2); }
          const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(at, 3));
          g.setAttribute("aP", new THREE.BufferAttribute(ap, 2));
          const mat = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uA, uR, uP, uM: { value: M }, cA: { value: cRoya.clone() }, uN: { value: noche ? 0.85 : 1.0 } }, transparent: true, depthWrite: false,
            vertexShader: "uniform float uPx, uT, uA, uR, uP, uM; attribute vec3 aF; attribute vec2 aP; varying float vA; void main(){"
              + " float cae = smoothstep(aP.x * 0.5, aP.x * 0.5 + 0.5, uP); vec3 q = position - vec3(0.0, cae * aP.y * 0.9, 0.0);"
              + " vec4 mv = modelViewMatrix * vec4(q, 1.0); gl_Position = projectionMatrix * mv;"
              + " float lim = 1000.0 + 100.0 * aF.z; float bajo = 1.0 - smoothstep(lim - 15.0, lim + 15.0, aF.x);"
              + " float sa = bajo * step(aF.y, 0.6) * smoothstep(aF.y * 0.55, aF.y * 0.55 + 0.45, uA);"
              + " float sr = smoothstep(aF.y * 0.6, aF.y * 0.6 + 0.4, uR); vA = max(sa, sr) * (0.9 + 0.1 * sin(uT * 2.2 + aF.z * 31.0)) * (1.0 - 0.75 * cae);"
              + " gl_PointSize = vA > 0.01 ? clamp(6.0 * uM * uPx / max(1e-3, -mv.z), 2.6, 34.0) * (0.6 + 0.4 * vA) : 0.0; }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uN; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = vA * (1.0 - smoothstep(0.55, 1.0, r)); if (a < 0.01) discard; gl_FragColor = vec4(srgb(cA * uN * (1.08 - 0.2 * r)), a); }" });
          const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = 8; scene.add(m); puntos.push(mat);
        }
        // las bandas de temperatura: láminas translúcidas que siguen la ladera (sin el relieve fino) a una distancia que da la
        // fase; el borde del corte y el de atrás, más marcados (de lado se leen como dos líneas paralelas a la ladera)
        const bandas = [];
        if (p.bandas) {
          const filas = [{ v: -WV, dz: -5, e: 1 }, { v: -WV, dz: 0, e: 1 }];
          for (let v = -WV + 40; v < WV - 1; v += 40) filas.push({ v, dz: 0, e: 0 });
          filas.push({ v: WV, dz: 0, e: 1 });
          const nu = 160, Nn = nu + 1;
          for (const [cB, base] of [[cNoche, ON0], [cDia, OD0]]) {
            const pos = [], at = [], idx = [];
            filas.forEach((f) => { for (let i = 0; i <= nu; i++) { const u = -L + 6 + (2 * L - 12) * i / nu; pos.push(...E(u, f.v, zAlt(altU(u, A)) + f.dz)); at.push(u, f.v, f.e); } });
            for (let k = 0; k + 1 < filas.length; k++) for (let i = 0; i < nu; i++) { const a = k * Nn + i, b = a + 1, c = a + Nn, d = c + 1; idx.push(a, c, b, b, c, d); }
            const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("aF", new THREE.BufferAttribute(new Float32Array(at), 3)); g.setIndex(idx);
            const uOff = { value: base };
            const mat = new THREE.ShaderMaterial({ uniforms: { uT, uOff, uM: { value: M }, cA: { value: cB.clone() }, uK: { value: noche ? 0.85 : 1.0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
              vertexShader: "uniform float uT, uOff, uM; attribute vec3 aF; varying float vE; varying float vU; void main(){ vE = aF.z; vU = aF.x;"
                + " vec3 p = position + vec3(0.0, (uOff + 2.2 * sin(uT * 0.55 + aF.x * 0.011 + aF.y * 0.017)) * uM, 0.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }",
              fragmentShader: sRGB + "uniform vec3 cA; uniform float uK; varying float vE; varying float vU; void main(){ float a = uK * (0.16 + 0.62 * vE * vE); gl_FragColor = vec4(srgb(cA), a); }" });
            const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 10; scene.add(m); puntos.push(mat);
            bandas.push(uOff);
          }
        }
        const s = { id: p.id, p, M, mats, matFoc, puntos, uPx, uT, uA, uR, uP, uLim, bandas, E, h, W2, matCafe, matHoja, matSaco, dLote, sacoDe, gente, flP, stP };
        MAQ.LADERACAFE.piezas[p.id] = { E, h, altitud: al, estado: { antes: p.antes, clima2012: p.clima2012, roya: p.roya, perdida: p.perdida || 0 } };
        return s;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo && m !== s.matFoc) m.uniforms.uBrillo.value = 1 + 0.3 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        // la fase manda: escrita por un evento, su valor; si no, el del parámetro
        const f = (n) => clamp(ctx.faseEscrita(s.id, n) ? ctx.fase(s.id, n) : (s.p[n] || 0), 0, 1);
        const fa = f("antes"), fc = f("clima2012"), fr = f("roya"), fp = f("perdida");
        s.uA.value = fa; s.uR.value = fr; s.uP.value = fp;
        // la pérdida: cada lote de matas (azar fijo, igual en toda la franja) baja su copa y sube su hoja caída
        const malla = ctx.malla, M = s.M;
        for (let b = 0; b < NB; b++) {
          const k = liso(s.dLote[b] * 0.5, s.dLote[b] * 0.5 + 0.5, fp);
          if (s.matCafe) { malla.hundir(s.matCafe, 1 + b, k * 7.8 * M); malla.hundir(s.matCafe, 1 + NB + b, k * 2.6 * M); }
          if (s.matHoja) malla.hundir(s.matHoja, 1 + b, (1 - k) * 3.2 * M);
        }
        if (s.matSaco) for (const sc of s.sacoDe) malla.hundir(s.matSaco, sc.g, liso(sc.d, sc.d + 0.3, fp) * 2.6 * M);
        // la gente de las fincas: anda mientras hay trabajo; con la pérdida se acerca a su sitio y se queda quieta
        if (s.flP) {
          s.stP.pf = fp;
          s.gente.forEach((g, j) => {
            const vivo = 1 - liso(g.umbral - 0.15, g.umbral, fp);
            let u, v, du = 1, dv = 0, vel = 0;
            if (g.anda) {
              const [u0, v0, u1, v1] = g.anda, lg = Math.hypot(u1 - u0, v1 - v0) || 1, per = 2 * lg / g.vel;
              const w = ((t / per + g.f0) % 1 + 1) % 1, ida = w < 0.5, x = (ida ? 2 * w : 2 - 2 * w) * vivo;
              u = u0 + (u1 - u0) * x; v = v0 + (v1 - v0) * x;
              du = (u1 - u0) * (ida ? 1 : -1); dv = (v1 - v0) * (ida ? 1 : -1); vel = g.vel * vivo;
            } else { [u, v] = g.quieto; du = -1; dv = 0.3; }
            const P0 = s.W2(u, v), P1 = s.W2(u + du, v + dv), z = s.E(u, v, s.h(u, v) + 0.35)[1];
            s.flP.poner(j, P0[0], P0[1], P1[0] - P0[0], P1[1] - P0[1], 1, 0, vel, { z });
          });
          s.flP.listo();
        }
        s.uLim.value = 0.07 + 0.3 * fa * (1 - 0.5 * fr);
        if (s.bandas.length) { s.bandas[0].value = ON0 + (ON1 - ON0) * fc; s.bandas[1].value = OD0 + (OD1 - OD0) * fc; }
        MAQ.LADERACAFE.piezas[s.id].estado = { antes: fa, clima2012: fc, roya: fr, perdida: fp };
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
