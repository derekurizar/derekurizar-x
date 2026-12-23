// Pieza «manglarcriadero» (ficha: manglarcriadero.json; reglas: scripts/maqueta_tipos/manglarcriadero.py): un estero
// GENÉRICO de la costa del Pacífico en corte, como bloque-diagrama («Esquema · no a escala»), sin lugar real, sin texto, sin
// marcas. Centrado en `lugar` y orientado por `rumbo` (u: del manglar hacia la boca y el mar; v: a su izquierda). Todo en
// METROS de maqueta × `tamano`; z = altura sobre el espejo del agua (negativa hacia abajo). La cara del corte (v = −WV) se
// ve de frente con azimut = rumbo y, a ras del agua (elevación 3–8°), parte el cuadro: arriba el estero, abajo el agua.
// - ARRIBA: el manglar al borde del canal (mangle rojo con raíces zancudas en arco hasta el lodo y propágulos colgando; hacia
//   tierra, mangle negro con neumatóforos en el lodo que sale del agua), en tramos densos con huecos; el canal del estero
//   con un cayuco de madera y sus pescadores (personajes de la biblioteca) junto a un trasmallo de boyas; detrás, la barra
//   de arena oscura con casas genéricas dispersas que acaba en una punta junto a la BOCA, abierta al mar, donde una lancha
//   de fibra con motor (la flota de mar) cabecea. Ola chica que entra del mar y pierde altura en el estero y entre las raíces.
// - ABAJO (tras la cara del corte, agua turbia, no cristalina): el lodo en capas, las raíces sumergidas con su costra en la
//   franja que la marea deja al aire, haces de luz que bajan y se mecen, partículas, la red del trasmallo y:
//   · fase «peces» (la fase manda: ctx.fase(id, "peces") si un evento la escribió, si no el parámetro): los peces juveniles
//     genéricos pasan del canal (0) al raicero (1), escalonados, y se quedan meciéndose entre las raíces;
//   · fase «camaron»: las poslarvas entran del mar por la boca en grupo suelto (0–0.45), se meten entre las raíces, crecen a
//     camarón juvenil (0.42–0.7) y salen de vuelta al mar (0.7–1). Una flecha punteada en el acento (esquema: mar → estero →
//     raíces → mar) acompaña la entrada y la salida (`flecha`).
// Publica MAQ.MANGLARCRIADERO = {alto, ola, piezas[id]: {fases(), punto(u, v, z)}}. Sin colores escritos (ctx.tonos,
// ctx.COL, ctx.lin). La misma cuenta del relieve vive en scripts/maqueta_tipos/manglarcriadero.py (alto).
(function (MAQ) {
  const UL = 11, UR = 11, WV = 6, VB = 22, DB = 5.2, SUB = 0.2, TAU = 2 * Math.PI;
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const fase = (s) => ((s * 0.6180339887) % 1) * TAU;
  const alto = (u, v, ph) => {
    const ch = -3.6 + 0.22 * Math.sin(u / 1.7 + ph) * Math.sin(v / 2.3 + 0.6 * ph) + 0.15 * Math.sin(u / 0.9 + v / 1.3 + ph);
    const mg = -2.0 + 0.12 * Math.sin(u / 1.1 + ph) * Math.sin(v / 1.4 + ph) + 2.25 * liso(-8.6, -10.6, u);
    const wm = liso(-2.0, -3.8, u) * liso(5.0, 3.6, v);
    let b = ch + (mg - ch) * wm;
    b -= 1.0 * liso(5.5, 10.5, u) * (1 - wm) + 0.6 * liso(14, 20, v);
    const bp = -4.0 + 5.15 * liso(2.4, 5.6, v) - 5.6 * liso(12.2, 16.8, v) + 0.12 * Math.sin(u / 2.1 + ph);
    const ut = 5.2 - 3.0 * Math.pow((v - 9.4) / 5.5, 2), fd = liso(ut + 2.2, ut - 0.6, u);
    return Math.max(b, -4.6 + (bp + 4.6) * fd);
  };
  // la ola chica (m): entra del mar hacia la boca (avanza hacia −u) y pierde altura en el estero y, pareja, entre las raíces;
  // quieta en la cara del corte. La misma cuenta en el shader del espejo (OLA_GLSL)
  const amp = (u, v) => 0.16 * (0.4 + 0.6 * liso(-1, 9, u)) * (1 - 0.66 * liso(-2.5, -9, u)) * liso(-WV, -WV + 1.6, v);
  const ola = (u, v, t) => amp(u, v) * (0.7 * Math.sin(0.9 * u + 1.5 * t) + 0.3 * Math.sin(0.55 * u + 0.4 * v + 1.1 * t + 1.3));
  const OLA_GLSL = `float lis(float a, float b, float x){ float v = clamp((x - a) / (b - a), 0.0, 1.0); return v * v * (3.0 - 2.0 * v); }
    float olaM(vec2 q, float t){ float A = 0.16 * (0.4 + 0.6 * lis(-1.0, 9.0, q.x)) * (1.0 - 0.66 * lis(-2.5, -9.0, q.x)) * lis(${-WV}.0, ${-WV + 1.6}, q.y);
      return A * (0.7 * sin(0.9 * q.x + 1.5 * t) + 0.3 * sin(0.55 * q.x + 0.4 * q.y + 1.1 * t + 1.3)); }`;
  const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
  // los caminos de los camarones (u, v, z): de la boca a las raíces y de vuelta al mar
  const ENTRA = [[11.8, -3.0, -3.8], [8.2, -3.2, -3.4], [3.2, -3.5, -3.0], [-1.4, -3.4, -2.5], [-3.7, -3.2, -1.6]];
  const SALE = [[-3.5, -2.3, -1.8], [-0.2, -2.0, -2.35], [4.0, -2.3, -2.6], [8.0, -2.5, -2.9], [11.9, -2.5, -3.2]];
  const camino = (P) => { const ac = [0]; for (let i = 1; i < P.length; i++) ac.push(ac[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]));
    return { P, ac, L: ac[ac.length - 1], en(s) { s = cl(s) * this.L; let i = 1; while (i < P.length - 1 && ac[i] < s) i++;
      const f = (s - ac[i - 1]) / ((ac[i] - ac[i - 1]) || 1), a = P[i - 1], b = P[i];
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, b[0] - a[0], b[1] - a[1]]; } }; };
  MAQ.MANGLARCRIADERO = MAQ.MANGLARCRIADERO || { piezas: {} };
  MAQ.MANGLARCRIADERO.alto = alto; MAQ.MANGLARCRIADERO.ola = ola;

  MAQ.PIEZAS.manglarcriadero = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, GLSL_COMUN, uComun } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      const L = (n) => lin(COL[n] || COL.secundario);
      const sube = (c, k) => (oscuro ? c.clone().lerp(tonos.muro, 0.2).multiplyScalar(k) : c.clone());
      const ico1 = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      const ico0 = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const AN = MAQ.ANIMAR;
      const entraSale = AN ? AN.entraSale : (u) => liso(0, 1, u);

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K, ph = fase(p.semilla);
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const y0 = ctx.suelo(p.x, p.y) - SUB * M, yAgua = y0 + DB * M;
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, z) => { const [x, y] = W2(u, v); return [x, y0 + (DB + z) * M, -y]; };
        const El = (q) => E(q[0], q[1], q[2]);
        const A = (u, v) => alto(u, v, ph);
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz(((a & 4095) * 4099 + (b & 4095)) % 1000003, k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };

        // ---- los tonos (todos del estilo)
        const cAgua = tonos.agua.clone().lerp(C("tierra_baja", "secundario"), 0.18).lerp(tonos.verde, 0.1);
        const cAguaH = C("mar_hondo", "mar").lerp(tonos.agua, 0.3).lerp(C("tierra_baja", "secundario"), 0.22).multiplyScalar(oscuro ? 0.5 : 0.48);
        const cTurbia = cAgua.clone().lerp(cAguaH, 0.55);
        const cClaro = cAgua.clone().lerp(L("luz"), 0.4);
        const cArenaN = sube(tonos.arena.clone().lerp(tonos.asfalto, 0.58).multiplyScalar(0.92), 1.35);   // arena oscura volcánica
        const cArenaM = cArenaN.clone().multiplyScalar(0.78);
        const cLodo = sube(C("tierra_baja", "secundario").lerp(tonos.asfalto, 0.5).lerp(tonos.verde, 0.08).multiplyScalar(0.78), 1.45);
        const cLodoF = sube(C("tierra_baja", "secundario").lerp(tonos.agua, 0.2).lerp(tonos.asfalto, 0.25).multiplyScalar(0.85), 1.3);
        const cArcilla = sube(tonos.techo.clone().lerp(C("tierra_alta", "secundario"), 0.4).multiplyScalar(0.8), 1.25);
        const cArenaC = sube(tonos.arena.clone().lerp(tonos.asfalto, 0.35).multiplyScalar(0.9), 1.2);
        const cCorteza = sube(tonos.techo.clone().lerp(tonos.asfalto, 0.45).lerp(tonos.muro, 0.15).multiplyScalar(0.75), 1.5);
        const cRaiz = sube(tonos.techo.clone().lerp(tonos.asfalto, 0.35).lerp(tonos.arena, 0.12).multiplyScalar(0.8), 1.45);
        const cCostra = sube(tonos.muro.clone().lerp(tonos.arena, 0.35).lerp(tonos.verde, 0.18).multiplyScalar(0.9), 1.25);
        const cAlga = sube(tonos.verde.clone().lerp(tonos.techo, 0.3).multiplyScalar(0.6), 1.5);
        const cHoja = tonos.verde.clone().lerp(tonos.campo2, 0.15).multiplyScalar(0.68), cHoja2 = tonos.verde.clone().lerp(tonos.campo, 0.35).multiplyScalar(0.82);
        const cPropa = tonos.verde.clone().lerp(tonos.techo, 0.45).multiplyScalar(0.8);
        const cArbusto = tonos.campo.clone().lerp(tonos.verde, 0.45).multiplyScalar(0.8);
        const cMadera = sube(tonos.techo.clone().lerp(tonos.asfalto, 0.3).multiplyScalar(0.82), 1.35), cMaderaC = cMadera.clone().lerp(tonos.arena, 0.3);
        const cFibra = tonos.muro.clone().lerp(L("luz"), 0.55), cFibraB = tonos.muro.clone().lerp(tonos.asfalto, 0.2);
        const cMotor = tonos.asfalto.clone().lerp(tonos.muro, 0.25).multiplyScalar(0.8);
        const cMuro = [tonos.muro.clone().lerp(tonos.arena, 0.3), tonos.muro.clone().lerp(L("luz"), 0.25), tonos.arena.clone().lerp(tonos.muro, 0.4), tonos.muro.clone().lerp(tonos.techo, 0.25)];
        const cTecho = [tonos.techo.clone().multiplyScalar(0.85), tonos.muro.clone().lerp(tonos.asfalto, 0.35), tonos.techo.clone().lerp(tonos.arena, 0.3).multiplyScalar(0.8)];
        const cVentana = noche ? L("luz").lerp(tonos.medio, 0.35) : tonos.asfalto.clone().lerp(tonos.agua, 0.2).multiplyScalar(0.6);
        const cPuerta = cMadera.clone().multiplyScalar(0.7);
        const cBoya = tonos.arena.clone().lerp(L("luz"), 0.55), cCuerda = sube(tonos.arena.clone().lerp(tonos.techo, 0.5), 1.1);
        const cRoca = sube(tonos.muro.clone().lerp(tonos.asfalto, 0.45), 1.2);

        // ---- los acumuladores
        const nuevo = () => ({ pos: [], col: [], idx: [], f: [], a: [] });
        const fijo = nuevo(), vivo = nuevo(), fondoA = nuevo(), luzA = { pos: [], col: [], idx: [] };
        const panel = { pos: [], col: [], idx: [], q: [] };
        // el agua turbia sobre lo que queda bajo el espejo: más honda y más atrás del corte, más del color del agua
        const turbia = (c, z, v) => (z < 0 ? c.clone().lerp(cTurbia, cl(0.1 + 0.13 * (-z) + 0.03 * (v + WV), 0, 0.72)) : c);
        const push = (acc, P, c, l, f = 0, ax = 0, ay = 0) => { acc.pos.push(P[0], P[1], P[2]); acc.col.push(c.r * l, c.g * l, c.b * l); if (acc.f) { acc.f.push(f); acc.a.push(ax, ay); } return acc.pos.length / 3 - 1; };
        const normal = (P) => {
          const a = P[0], b = P[1], c = P[2], e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
          const nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0], n = Math.hypot(nx, ny, nz) || 1;
          return [nx / n, ny / n, nz / n];
        };
        const poly = (acc, P, col, ref, f = 0, ax = 0, ays = 0) => {
          let n = normal(P);
          if (ref) { let cx = 0, cy = 0, cz = 0; for (const q of P) { cx += q[0]; cy += q[1]; cz += q[2]; }
            const k = P.length; if (n[0] * (cx / k - ref[0]) + n[1] * (cy / k - ref[1]) + n[2] * (cz / k - ref[2]) < 0) n = n.map((x) => -x); }
          else if (n[1] < 0) n = n.map((x) => -x);
          const l = sombra(n[0], n[1], n[2]), q0 = acc.pos.length / 3;
          P.forEach((q, j) => push(acc, q, col, l, f, ax, Array.isArray(ays) ? ays[j] : ays));
          for (let j = 1; j + 1 < P.length; j++) acc.idx.push(q0, q0 + j, q0 + j + 1);
        };
        // un tubo por una curva local (puntos [u, v, z]) con radio r(s) y color col(s, z) por anillo
        const tuboC = (acc, Q, rad, colF, n = 8, f = 0, ax = 0, ay = 0) => {
          const m = Q.length, rings = [];
          for (let i = 0; i < m; i++) {
            const a = Q[Math.max(0, i - 1)], b = Q[Math.min(m - 1, i + 1)], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ln = Math.hypot(...d) || 1, t = d.map((x) => x / ln);
            let p1 = Math.abs(t[2]) < 0.9 ? [-t[1], t[0], 0] : [1, 0, 0]; const pl = Math.hypot(...p1); p1 = p1.map((x) => x / pl);
            const p2 = [t[1] * p1[2] - t[2] * p1[1], t[2] * p1[0] - t[0] * p1[2], t[0] * p1[1] - t[1] * p1[0]], rr = rad(i / (m - 1)), R = [];
            for (let k = 0; k < n; k++) { const th = TAU * k / n, c = Math.cos(th), s = Math.sin(th);
              R.push({ P: El([Q[i][0] + (c * p1[0] + s * p2[0]) * rr, Q[i][1] + (c * p1[1] + s * p2[1]) * rr, Q[i][2] + (c * p1[2] + s * p2[2]) * rr]),
                N: [c * p1[0] + s * p2[0], c * p1[1] + s * p2[1], c * p1[2] + s * p2[2]] }); }
            rings.push(R);
          }
          const q0 = acc.pos.length / 3;
          for (let i = 0; i < m; i++) { const col = colF(i / (m - 1), Q[i][2], Q[i][1]);
            for (let k = 0; k < n; k++) { const N = rings[i][k].N, nx = (N[0] * ux - N[1] * uy), ny = N[2], nz = -(N[0] * uy + N[1] * ux);
              push(acc, rings[i][k].P, col, sombra(nx, ny, nz) * (0.94 + 0.08 * ((k * 7) % 3) / 2), f, ax, ay); } }
          for (let i = 0; i + 1 < m; i++) for (let k = 0; k < n; k++) { const a = q0 + i * n + k, b = q0 + i * n + (k + 1) % n, c = a + n, d = b + n; acc.idx.push(a, c, b, b, c, d); }
        };
        const tubo = (acc, Al, Bl, r0, r1, n, col, f = 0, ax = 0, ay = 0) => tuboC(acc, [Al, Bl], (s) => r0 + (r1 - r0) * s, () => col, n, f, ax, ay);
        const gema = (acc, Cl, ru, rv, rz, giro, col, f = 0, ax = 0, ay = 0, tri = ico1, plana = 0.25) => {
          const c1 = Math.cos(giro), s1 = Math.sin(giro), ref = El(Cl), c = new THREE.Color();
          for (let i = 0; i < tri.length; i += 9) {
            const P = [];
            for (let j = 0; j < 9; j += 3) { const x = tri[i + j] * ru, y = tri[i + j + 1] * rv, z = tri[i + j + 2] * rz;
              P.push(El([Cl[0] + x * c1 - y * s1, Cl[1] + x * s1 + y * c1, Cl[2] + z])); }
            let n = normal(P); const m = [(P[0][0] + P[1][0] + P[2][0]) / 3 - ref[0], (P[0][1] + P[1][1] + P[2][1]) / 3 - ref[1], (P[0][2] + P[1][2] + P[2][2]) / 3 - ref[2]];
            if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) n = n.map((x) => -x);
            c.copy(col).multiplyScalar(plana + (1 - plana) * sombra(n[0], n[1], n[2]));
            const q0 = acc.pos.length / 3; for (const q of P) push(acc, q, c, 1, f, ax, ay); acc.idx.push(q0, q0 + 1, q0 + 2);
          }
        };
        const caja = (acc, Cl, a, b, c3, giro, col, f = 0, ax = 0) => {
          const c1 = Math.cos(giro), s1 = Math.sin(giro), V = (x, y, z) => El([Cl[0] + (x * a) * c1 - (y * b) * s1, Cl[1] + (x * a) * s1 + (y * b) * c1, Cl[2] + z * c3]);
          const F = [[[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]], [[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]],
            [[-1, -1, -1], [-1, 1, -1], [-1, 1, 1], [-1, -1, 1]], [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]]];
          for (const q of F) poly(acc, q.map((e) => V(...e)), col, El(Cl), f, ax, 0);
        };

        // ================= la tapa sólida: el lodo del manglar, el fondo del canal, la barra y el fondo del mar
        { const du = 0.35, nu = Math.round((UL + UR) / du), nv = Math.round((WV + VB) / du), Z = [];
          for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) Z.push(A(-UL + du * i, -WV + du * j));
          const z = (i, j) => Z[i * (nv + 1) + j];
          const colT = (u, v, h) => {
            const n1 = ruido(u, v, 3, 11), n2 = ruido(u, v, 0.9, 12);
            let c;
            if (v > 4.2 && h > 0.35) c = cArenaN.clone().lerp(cArenaM, 0.5 * n1).lerp(cArbusto, 0.18 * liso(0.6, 0.9, n2) * liso(0.6, 1, h));
            else if (v > 4.2 && h > -0.25) c = cArenaM.clone().lerp(cLodo, 0.3 * n1);
            else if (h > -0.25) c = cLodo.clone().lerp(cLodoF, 0.4 * n1).lerp(cAlga, 0.15 * liso(0.55, 0.9, n2));
            else if (u > 5 || v > 13) c = cArenaC.clone().lerp(cLodoF, 0.45 * n1);
            else c = cLodoF.clone().lerp(cLodo, 0.4 * n1).lerp(cAlga, 0.18 * liso(0.6, 0.92, n2));
            return turbia(c.multiplyScalar(0.9 + 0.14 * n2), h, v);
          };
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
            const ua = -UL + du * i, va = -WV + du * j, P = [E(ua, va, z(i, j)), E(ua + du, va, z(i + 1, j)), E(ua + du, va + du, z(i + 1, j + 1)), E(ua, va + du, z(i, j + 1))];
            const hm = (z(i, j) + z(i + 1, j) + z(i + 1, j + 1) + z(i, j + 1)) / 4;
            poly(fijo, P, colT(ua + du / 2, va + du / 2, hm), null);
          }
        }
        // ================= las caras del corte: el lodo y la arena en capas; el agua (adelante y a los lados translúcida)
        const FR = [0, 0.02, 0.05, 0.1, 0.17, 0.27, 0.4, 0.56, 0.76, 1];
        const capa = (u, v, z, top) => {
          const d = top - z, n = ruido(u * 1.7 + v, z * 1.9, 1.8, 20);
          let c;
          if (top > 0.3 && d < 0.5) c = cArenaN.clone();
          else if (top > 0.3 && d < 2.2) c = cArenaC.clone().lerp(cArenaN, 0.5 * n);
          else if (d < 0.6) c = cLodo.clone().lerp(cAlga, 0.15 * n);                          // el lodo fino que se asienta
          else if (d < 1.6) c = cLodoF.clone().lerp(cLodo, 0.35 + 0.3 * Math.sin(z * 4.1 + 2 * n));
          else { const zz = z + 0.18 * (ruido(u + v, 0, 2.5, 22) - 0.5), bnd = Math.floor((zz + 20) / 0.55) % 3;   // estratos parejos
            c = (bnd === 0 ? cArcilla.clone() : bnd === 1 ? cArenaC.clone() : cLodoF.clone().lerp(cArcilla, 0.4)).lerp(cRoca, 0.25 * liso(-3.5, -5.2, z)); }
          return c.multiplyScalar(0.9 + 0.1 * ruido(u * 3 + v, z * 3, 0.5, 21));
        };
        const seccion = (muestras, nrm, atras) => {
          const l = sombra(...nrm), cols = muestras.map(([u, v]) => A(u, v));
          for (let i = 0; i + 1 < muestras.length; i++) {
            const [ua, va, sa] = muestras[i], [ub, vb, sb] = muestras[i + 1], ta = cols[i], tb = cols[i + 1];
            for (let k = 0; k + 1 < FR.length; k++) {
              const za0 = ta + (-DB - ta) * FR[k], za1 = ta + (-DB - ta) * FR[k + 1], zb0 = tb + (-DB - tb) * FR[k], zb1 = tb + (-DB - tb) * FR[k + 1];
              const q0 = fijo.pos.length / 3;
              push(fijo, E(ua, va, za0), capa(ua, va, za0, ta), l); push(fijo, E(ub, vb, zb0), capa(ub, vb, zb0, tb), l);
              push(fijo, E(ub, vb, zb1), capa(ub, vb, zb1, tb), l); push(fijo, E(ua, va, za1), capa(ua, va, za1, ta), l);
              fijo.idx.push(q0, q0 + 1, q0 + 2, q0, q0 + 2, q0 + 3);
            }
            const wa = Math.min(0, ta), wb = Math.min(0, tb);
            if (wa >= 0 && wb >= 0) continue;
            if (atras) {
              const q0 = fondoA.pos.length / 3, c = (z) => cAguaH.clone().lerp(cAgua, 0.4 * (1 + z / 4.5));
              push(fondoA, E(ua, va, 0), c(0), 1); push(fondoA, E(ub, vb, 0), c(0), 1); push(fondoA, E(ub, vb, wb), c(wb), 1); push(fondoA, E(ua, va, wa), c(wa), 1);
              fondoA.idx.push(q0, q0 + 1, q0 + 2, q0, q0 + 2, q0 + 3);
            } else {
              const q0 = panel.pos.length / 3;
              for (const [P, s, z] of [[E(ua, va, 0), sa, 0], [E(ub, vb, 0), sb, 0], [E(ub, vb, wb), sb, wb], [E(ua, va, wa), sa, wa]]) {
                panel.pos.push(...P); panel.col.push(cAgua.r, cAgua.g, cAgua.b); panel.q.push(s, z); }
              panel.idx.push(q0, q0 + 1, q0 + 2, q0, q0 + 2, q0 + 3);
            }
          }
        };
        const muestrasU = (v) => { const o = []; for (let u = -UL; u <= UR + 1e-6; u += 0.25) o.push([u, v, u]); return o; };
        const muestrasV = (u) => { const o = []; for (let v = -WV; v <= VB + 1e-6; v += 0.35) o.push([u, v, v + 40]); return o; };
        const nF = [uy, 0, ux], nB = [-uy, 0, -ux], nI = [-ux, 0, uy], nD = [ux, 0, -uy];
        seccion(muestrasU(-WV), nF, false); seccion(muestrasU(VB), nB, true);
        seccion(muestrasV(-UL), nI, false); seccion(muestrasV(UR), nD, false);

        // ================= el espejo del agua (translúcido, con la ola chica que entra por la boca)
        const tapaAgua = { pos: [], col: [], idx: [], q: [] };
        { const du = 0.5, nu = Math.round((UL + UR) / du), nv = Math.round((WV + VB) / du);
          for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = -UL + i * du, v = -WV + j * du; tapaAgua.pos.push(...E(u, v, 0)); tapaAgua.col.push(cAgua.r, cAgua.g, cAgua.b); tapaAgua.q.push(u, v); }
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
            const u = -UL + (i + 0.5) * du, v = -WV + (j + 0.5) * du, h = du / 2;
            if (Math.min(A(u - h, v - h), A(u + h, v - h), A(u + h, v + h), A(u - h, v + h)) > 0.03) continue;
            const a = i * (nv + 1) + j; tapaAgua.idx.push(a, a + nv + 1, a + 1, a + 1, a + nv + 1, a + nv + 2);
          }
        }

        // ================= el manglar: mangle rojo (raíces zancudas, propágulos) al borde del canal; mangle negro hacia tierra
        const ARB = [];
        { const cand = [];
          for (let i = 0; i < 400 && cand.length < 11; i++) {
            const u = -10.0 + 6.3 * hz(i, 30), v = -3.7 + 7.0 * hz(i, 31);
            if (ruido(u, v, 3.2, 32) < 0.3) continue;                                   // los huecos entre los tramos densos
            if (cand.some((q) => Math.hypot(q[0] - u, q[1] - v) < 2.3)) continue;
            cand.push([u, v]);
          }
          cand.forEach(([u, v], i) => ARB.push({ u, v, negro: u < -8.9, H: 6.4 + 2.6 * hz(i, 33), i }));
        }
        const colRaiz = (sumergida) => (s, z, v) => {
          let c = cRaiz.clone();
          if (z < 0.32 && z > -0.5) c = cCostra.clone().lerp(cRaiz, 0.25 * liso(0.1, 0.32, z));          // la costra en la franja de la marea
          else if (z <= -0.5) c = cRaiz.clone().lerp(cAlga, 0.35).multiplyScalar(0.8);
          return sumergida ? turbia(c, z, v) : c;
        };
        for (const T of ARB) {
          const { u, v, H, i } = T, lean = (hz(i, 34) - 0.5) * 0.5, z0 = Math.max(A(u, v), -1.8);
          const zt = T.negro ? z0 - 0.1 : 0.55 + 0.4 * hz(i, 35), top = [u + lean, v + 0.2 * lean, H * 0.58];
          // el tronco
          tuboC(fijo, [[u, v, zt], [u + lean * 0.4, v, (zt + top[2]) * 0.5], top], (s) => (T.negro ? 0.17 : 0.15) * (1 - 0.45 * s), colRaiz(true), 10);
          // las ramas y la copa (tramos densos: copas anchas que se tocan)
          const nr = 4 + Math.floor(2 * hz(i, 36)), copas = [];
          for (let k = 0; k < nr; k++) {
            const a = TAU * (k / nr + 0.2 * hz(i * 7 + k, 37)), R = 1.4 + 1.1 * hz(i * 7 + k, 38), hb = H * (0.48 + 0.1 * hz(i * 7 + k, 39));
            const B = [top[0] + R * Math.cos(a), top[1] + R * Math.sin(a) * 0.85, hb + 0.9 + 0.9 * hz(i * 7 + k, 40)];
            tuboC(fijo, [[top[0], top[1], hb - 0.3], [(top[0] + B[0]) / 2, (top[1] + B[1]) / 2, hb + 0.5], B], (s) => 0.075 * (1 - 0.5 * s), () => cCorteza, 7);
            copas.push(B);
            // la raíz que baja de una rama (mangle rojo): de la rama al lodo, casi vertical
            if (!T.negro && k % 2 === 0) {
              const Rf = R * 1.05, uf = top[0] + Rf * Math.cos(a), vf = Math.max(-WV + 0.35, top[1] + Rf * Math.sin(a) * 0.85), zf = A(uf, vf) - 0.15;
              tuboC(fijo, [[(top[0] + B[0]) / 2, (top[1] + B[1]) / 2, hb + 0.35], [uf + 0.05, vf, (hb + zf) * 0.5], [uf, vf, zf]], (s) => 0.04 * (1 - 0.3 * s), colRaiz(true), 6);
            }
          }
          for (let k = 0; k < copas.length; k++) {
            const B = copas[k], g = hz(i * 11 + k, 41), cc = cHoja.clone().lerp(cHoja2, 0.6 * g);
            gema(vivo, [B[0], B[1], B[2] + 0.4], 1.5 + 0.6 * g, 1.3 + 0.5 * g, 0.95 + 0.3 * g, TAU * g, cc, i * 1.7 + k * 0.4, 0, 0.05);
            gema(vivo, [B[0] * 0.6 + top[0] * 0.4, B[1] * 0.6 + top[1] * 0.4, B[2] + 1.2], 1.1 + 0.4 * g, 1.0 + 0.3 * g, 0.8, TAU * g + 1, cc.clone().multiplyScalar(1.08), i * 1.7 + k * 0.4 + 0.3, 0, 0.07);
            // los propágulos (mangle rojo): lápices largos que cuelgan de la copa
            if (!T.negro) for (let q = 0; q < 3; q++) {
              const pu = B[0] + (hz(i * 31 + k * 3 + q, 42) - 0.5) * 2.2, pv = B[1] + (hz(i * 31 + k * 3 + q, 43) - 0.5) * 1.8, pz = B[2] - 0.55 - 0.3 * hz(i * 31 + k * 3 + q, 44);
              tuboC(vivo, [[pu, pv, pz], [pu + 0.02, pv, pz - 0.42]], (s) => 0.035 * (1 - 0.6 * s), () => cPropa.clone().multiplyScalar(0.9 + 0.2 * hz(i + q, 45)), 6, i * 1.7 + k * 0.4, 0, 0.05);
            }
          }
          gema(vivo, [top[0], top[1], H * 0.92], 1.4, 1.3, 1.0, hz(i, 46) * TAU, cHoja.clone().multiplyScalar(1.05), i * 1.7, 0, 0.06);
          if (!T.negro) {
            // las raíces zancudas: arcos desde el tronco (y su base) hasta el lodo, de 1 a 2.6 m
            const nz = 11 + Math.floor(5 * hz(i, 47));
            for (let k = 0; k < nz; k++) {
              const a = TAU * (k / nz) + 0.35 * (hz(i * 13 + k, 48) - 0.5), hs = zt + 0.1 + 2.0 * Math.pow(hz(i * 13 + k, 49), 1.3), R = 1.0 + 1.6 * hz(i * 13 + k, 50);
              let uf = u + R * Math.cos(a), vf = v + R * Math.sin(a);
              if (vf < -WV + 0.3) { const f = (-WV + 0.3 - v) / (vf - v); uf = u + (uf - u) * f; vf = -WV + 0.3; }
              const zf = A(uf, vf) - 0.18, us = u + lean * (hs / top[2]) * 0.4, Q = [];
              for (let q = 0; q <= 10; q++) {
                const s = q / 10, b0 = (1 - s) * (1 - s), b1 = 2 * s * (1 - s), b2 = s * s;
                const cu = us + (uf - us) * 0.42, cv = v + (vf - v) * 0.42, cz = hs + 0.55 + 0.25 * hz(i * 13 + k, 51);
                Q.push([b0 * us + b1 * cu + b2 * uf, b0 * v + b1 * cv + b2 * vf, b0 * hs + b1 * cz + b2 * zf]);
              }
              tuboC(fijo, Q, (s) => (0.07 - 0.02 * s) * (0.85 + 0.3 * hz(i * 13 + k, 52)), colRaiz(true), 8);
              // una raíz hija que se abre cerca del lodo
              if (k % 3 === 0) { const m = Q[6], ug = m[0] + 0.5 * Math.cos(a + 0.6), vg = Math.max(-WV + 0.3, m[1] + 0.5 * Math.sin(a + 0.6));
                tuboC(fijo, [m, [ug, vg, (m[2] + A(ug, vg)) / 2], [ug + 0.05, vg, A(ug, vg) - 0.12]], (s) => 0.035, colRaiz(true), 6); }
            }
          } else {
            // los neumatóforos (mangle negro): lápices cortos y verticales en el lodo, alrededor del tronco
            for (let k = 0; k < 70; k++) {
              const a = TAU * hz(i * 97 + k, 53), R = 0.4 + 2.2 * Math.sqrt(hz(i * 97 + k, 54)), uf = u + R * Math.cos(a), vf = v + R * Math.sin(a);
              if (vf < -WV + 0.2 || uf < -UL + 0.2) continue;
              const zf = A(uf, vf), h = 0.12 + 0.22 * hz(i * 97 + k, 55);
              tubo(fijo, [uf, vf, zf - 0.05], [uf, vf, zf + h], 0.028, 0.018, 5, colRaiz(true)(0, zf + h * 0.5, vf));
            }
          }
        }
        // el lodo fino retenido entre las raíces: montículos chatos al pie de los mangles rojos (esquema)
        for (const T of ARB) if (!T.negro) for (let k = 0; k < 5; k++) {
          const a = TAU * hz(T.i * 17 + k, 56), R = 0.6 + 1.2 * hz(T.i * 17 + k, 57), uu = T.u + R * Math.cos(a), vv = Math.max(-WV + 0.6, T.v + R * Math.sin(a));
          gema(fijo, [uu, vv, A(uu, vv) - 0.06], 0.55 + 0.3 * hz(T.i + k, 58), 0.45 + 0.25 * hz(T.i + k, 59), 0.12, hz(T.i + k, 60) * TAU, turbia(cLodo.clone().lerp(cLodoF, 0.3), A(uu, vv), vv), 0, 0, 0, ico1, 0.4);
        }
        // piedras y conchas sueltas en el fondo del canal y la boca
        for (let i = 0; i < 36; i++) {
          const u = -2.5 + 13 * hz(i, 61), v = -WV + 0.5 + 9 * hz(i, 62), z0 = A(u, v);
          if (z0 > -1.5) continue;
          gema(fijo, [u, v, z0], 0.12 + 0.2 * hz(i, 63), 0.1 + 0.14 * hz(i, 64), 0.08, hz(i, 65) * TAU, turbia(cRoca.clone().lerp(cLodoF, 0.4).multiplyScalar(0.85 + 0.25 * hz(i, 66)), z0, v), 0, 0, 0, ico0);
        }

        // ================= el frente (`frente`): delante de la cara del corte, en vez del suelo del mundo, la orilla del estero
        // sigue: «lodo» = lodo de orilla con charcos y un caño somero; «agua» = agua somera sobre el lodo con bancos que asoman.
        // En los dos: el lodo se arrima a la cara del corte, plantones de mangle rojo (propágulos parados, los mayores con sus
        // primeras raíces zancudas), matas jóvenes más lejos, neumatóforos en manchas hacia el manglar, propágulos caídos y
        // conchas. Bajo (de cerca nunca tapa la cara del corte) y con un labio de lodo que lo cierra contra el suelo del mundo.
        const FRENTE = p.frente === "lodo" || p.frente === "agua" ? p.frente : "pasto";
        const charco = { pos: [], col: [], idx: [], q: [] };
        if (FRENTE !== "pasto") {
          const ZG = -(DB - SUB), FV = 26, FU0 = -UL - 12, FU1 = UR + 12, AGUA = FRENTE === "agua", NIV = AGUA ? 0.3 : 0.07;
          const vCano = (u) => -WV - 7.5 - 2.2 * Math.sin(u / 4.6 + ph) - 0.8 * Math.sin(u / 2.1 + 2 * ph);   // el caño somero
          const borde = (u, v) => { const n = 1.6 * ruido(u, v, 2.6, 80); return liso(0, 4.5, Math.min(u - FU0 - n, FU1 - u - n, v + WV + FV - n)); };
          const hF0 = (u, v) => {
            const d = -WV - v;
            let h = 0.13 + 0.1 * ruido(u, v, 3.4, 81) + 0.05 * ruido(u, v, 1.1, 82) + 0.016 * Math.sin(u * 3.1 + 0.7 * Math.sin(v * 0.9) + v * 0.4);   // las ondas en el lodo
            h += 0.55 * liso(3.2, 0, d);                                                     // el lodo de orilla se arrima al corte
            h -= 0.34 * liso(1.4, 0.35, Math.abs(v - vCano(u))) * liso(1.5, 3.5, d);         // el caño
            h -= 0.2 * liso(0.36, 0.2, ruido(u, v, 3.0, 85)) * liso(2, 4, d);                // los charcos
            h += 0.26 * liso(0.62, 0.8, ruido(u, v, 4.2, 84));                               // los bancos que asoman
            return h;
          };
          const hF = (u, v) => { const e = borde(u, v), r0 = liso(0, 0.45, e), lip = liso(0.45, 1, e);
            return -0.06 * (1 - r0) + r0 * ((NIV + 0.12) * (1 - lip) + hF0(u, v) * lip); };
          const du = 0.4, nu = Math.round((FU1 - FU0) / du), nv = Math.round(FV / du), Z = [];
          for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) Z.push(hF(FU0 + du * i, -WV - FV + du * j));
          const z = (i, j) => Z[i * (nv + 1) + j];
          const cPasto = tonos.campo.clone().lerp(tonos.verde, 0.3);
          const cBarro = sube(tonos.techo.clone().lerp(tonos.asfalto, 0.5).lerp(tonos.arena, 0.22).multiplyScalar(0.8), 1.4).lerp(cLodo, 0.35);   // el lodo de orilla: pardo gris
          const cBarroM = cBarro.clone().lerp(tonos.asfalto, 0.35).multiplyScalar(0.85), cBarroS = cBarro.clone().lerp(tonos.arena, 0.3).multiplyScalar(1.08);
          const colF = (u, v, h) => {
            const n1 = ruido(u, v, 2.2, 86), n2 = ruido(u, v, 0.7, 87), e = borde(u, v);
            let c;
            if (h < NIV) c = cBarroM.clone().lerp(cAgua, 0.3 * liso(0, 0.3, NIV - h));                                   // bajo el agua somera
            else c = cBarroM.clone().lerp(cBarro, liso(NIV, NIV + 0.12, h)).lerp(cBarroS, 0.55 * liso(NIV + 0.15, NIV + 0.45, h) * n1);   // mojado junto al agua, más seco arriba
            c.lerp(cAlga, 0.16 * liso(0.66, 0.92, n2));
            c.multiplyScalar((0.93 + 0.1 * n1) * (0.94 + 0.1 * (0.5 + 0.5 * Math.sin(u * 3.1 + 0.7 * Math.sin(v * 0.9) + v * 0.4))));
            return c.lerp(cPasto, 0.6 * (1 - liso(0.05, 0.4, e)));
          };
          // el lodo: una malla de vértices compartidos con la normal del relieve (sombreado suave, sin cuadros)
          { const q0 = fijo.pos.length / 3;
            for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
              const u = FU0 + du * i, v = -WV - FV + du * j, h = z(i, j);
              const gx = (z(Math.min(nu, i + 1), j) - z(Math.max(0, i - 1), j)) / (2 * du), gy = (z(i, Math.min(nv, j + 1)) - z(i, Math.max(0, j - 1))) / (2 * du);
              const nU = -gx, nV = -gy, nn = Math.hypot(nU, nV, 1), wx = (nU * ux - nV * uy) / nn, wy = (nU * uy + nV * ux) / nn;
              push(fijo, E(u, v, ZG + h), colF(u, v, h), sombra(wx, 1 / nn, -wy));
            }
            for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = q0 + i * (nv + 1) + j; fijo.idx.push(a, a + nv + 1, a + 1, a + 1, a + nv + 1, a + nv + 2); }
          }
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
            const ua = FU0 + du * i, va = -WV - FV + du * j;
            // el agua: los charcos y el caño (lodo) o la lámina somera (agua), dentro del labio
            if (Math.min(z(i, j), z(i + 1, j), z(i + 1, j + 1), z(i, j + 1)) < NIV && borde(ua + du / 2, va + du / 2) > 0.55) {
              const q0 = charco.pos.length / 3, cw = cAgua.clone().lerp(cClaro, AGUA ? 0.12 : 0.22);
              for (const [uu, vv] of [[ua, va], [ua + du, va], [ua + du, va + du], [ua, va + du]]) { charco.pos.push(...E(uu, vv, ZG + NIV)); charco.col.push(cw.r, cw.g, cw.b); charco.q.push(uu, vv); }
              charco.idx.push(q0, q0 + 1, q0 + 2, q0, q0 + 2, q0 + 3);
            }
          }
          const hS = (u, v) => ZG + hF(u, v);
          const libreF = (u, v) => borde(u, v) > 0.9 && Math.abs(v - vCano(u)) > 0.9;
          const cRaizF = (s, zz) => cRaiz.clone().lerp(cAlga, 0.3 * liso(0.25, 0, zz - ZG - NIV));
          // un mangle rojo chico (plantón o mata joven): tallo, raíces zancudas si es grande, hojas en pares arriba (se mecen)
          const planton = (u, v, Hs, k) => {
            const z0 = hS(u, v), lu = (hz(k, 91) - 0.5) * 0.12 * Hs, lv = (hz(k, 92) - 0.5) * 0.12 * Hs, top = [u + lu, v + lv, z0 + Hs];
            tuboC(fijo, [[u, v, z0 - 0.05], [u + lu * 0.3, v + lv * 0.3, z0 + Hs * 0.5], top], (s) => (0.028 + 0.035 * Math.min(1, Hs / 2)) * (1 - 0.4 * s), (s, zz) => (Hs < 1 && s < 0.6 ? cPropa.clone().lerp(cRaiz, 0.3) : cRaizF(s, zz)), 7);
            if (Hs >= 0.85) { const nz = 3 + Math.floor(Hs * 2.2);
              for (let q = 0; q < nz; q++) { const a = TAU * (q / nz + 0.3 * hz(k * 5 + q, 93)), R = 0.22 * Hs + 0.18 * hz(k * 5 + q, 94), hs = 0.25 * Hs + 0.12 * Hs * hz(k * 5 + q, 95);
                const uf = u + R * Math.cos(a), vf = v + R * Math.sin(a), zf = hS(uf, vf) - 0.05, Q = [];
                for (let m = 0; m <= 7; m++) { const s = m / 7, b0 = (1 - s) * (1 - s), b1 = 2 * s * (1 - s), b2 = s * s, cz = z0 + hs + 0.18 * Hs;
                  Q.push([b0 * (u + lu * 0.2) + b1 * (u + (uf - u) * 0.45) + b2 * uf, b0 * v + b1 * (v + (vf - v) * 0.45) + b2 * vf, b0 * (z0 + hs) + b1 * cz + b2 * zf]); }
                tuboC(fijo, Q, (s) => 0.022 + 0.012 * Math.min(1, Hs / 2) * (1 - s), cRaizF, 6); } }
            const cH = (m) => cHoja2.clone().lerp(cHoja, 0.25 + 0.45 * hz(k * 13 + m, 97));
            if (Hs < 0.85) {   // el propágulo parado: pares de hojas opuestas en dos o tres nudos de la parte de arriba
              const nn = Hs > 0.6 ? 3 : 2;
              for (let q = 0; q < nn; q++) { const f = 1 - 0.16 * q, zq = z0 + Hs * f, a0 = TAU * hz(k * 7 + q, 96) + q * Math.PI / 2, L2 = 0.09 + 0.05 * Hs - 0.015 * q;
                for (const sd of [0, Math.PI]) { const a = a0 + sd; gema(vivo, [u + lu * f + L2 * 0.85 * Math.cos(a), v + lv * f + L2 * 0.85 * Math.sin(a), zq + 0.02], L2, L2 * 0.45, 0.02, a, cH(q * 2 + (sd ? 1 : 0)), k * 0.7 + q, 0, 0.01, ico1, 0.3); } }
            } else {          // la mata joven: ramas cortas con racimos de hojas (copa redonda, no palma)
              const nr = 3 + Math.floor(2 * hz(k, 99));
              for (let q = 0; q < nr; q++) { const a = TAU * (q / nr + 0.2 * hz(k * 3 + q, 108)), hb = z0 + Hs * (0.55 + 0.25 * hz(k * 3 + q, 109)), R = 0.18 * Hs + 0.1;
                const B = [u + lu * 0.6 + R * Math.cos(a), v + lv * 0.6 + R * Math.sin(a), hb + 0.18 * Hs];
                tuboC(fijo, [[u + lu * 0.55, v + lv * 0.55, hb - 0.05], [(u + B[0]) / 2, (v + B[1]) / 2, hb + 0.1 * Hs], B], (s) => 0.022 * (1 - 0.4 * s), () => cCorteza, 5);
                const rr = 0.14 + 0.09 * Hs;
                gema(vivo, [B[0], B[1], B[2] + 0.05], rr * 1.15, rr, rr * 0.62, TAU * hz(k + q, 117), cH(q), k * 0.7 + q * 0.3, 0, 0.02, ico1, 0.15); }
              gema(vivo, [top[0], top[1], top[2] + 0.06], 0.2 + 0.12 * Hs, 0.18 + 0.1 * Hs, 0.13 + 0.06 * Hs, TAU * hz(k, 98), cH(9).multiplyScalar(1.06), k * 0.7, 0, 0.025, ico1, 0.15);
            }
          };
          // los plantones: en manchas y sueltos, más altos lejos del corte (de cerca nunca tapan la cara del corte)
          const PL = [];
          for (let i = 0, k = 0; i < 900 && k < 64; i++) {
            const cl0 = i % 3 === 0 || k < 6 ? null : PL[Math.floor(hz(i, 107) * PL.length)];   // dos de cada tres, en manchas junto a otro
            const u = cl0 ? cl0[0] + 1.6 * (hz(i, 100) - 0.5) : FU0 + 3 + (FU1 - FU0 - 6) * hz(i, 100);
            const d = cl0 ? Math.max(1.4, cl0[1] + 1.4 * (hz(i, 101) - 0.5)) : 1.4 + 21 * Math.pow(hz(i, 101), 0.85), v = -WV - d;
            if (!libreF(u, v) || hF(u, v) < NIV - 0.12 || PL.some((q) => Math.hypot(q[0] - u, q[1] - d) < 0.45)) continue;
            const Hs = Math.min(0.4 + 1.5 * Math.pow(hz(i, 102), 1.4), 0.45 + 0.08 * d);
            planton(u, v, Hs, 200 + i); PL.push([u, d]); k++;
          }
          // matas jóvenes de mangle rojo, lejos y a los lados
          for (let i = 0, k = 0; i < 300 && k < 6; i++) {
            const lado = hz(i, 103) < 0.62 ? -1 : 1, u = lado < 0 ? FU0 + 4 + 9 * hz(i, 104) : FU1 - 4 - 7 * hz(i, 104), d = 14 + 8 * hz(i, 105), v = -WV - d;
            if (!libreF(u, v)) continue;
            planton(u, v, Math.min(1.7 + 0.6 * hz(i, 106), 0.4 + 0.08 * d), 400 + i); k++;
          }
          // los neumatóforos (mangle negro) en manchas, hacia el lado del manglar
          for (let c = 0; c < 7; c++) {
            const cu = FU0 + 4 + 13 * hz(c, 110), cv = -WV - 1.0 - 15 * hz(c, 111);
            for (let q = 0; q < 34; q++) { const a = TAU * hz(c * 61 + q, 112), R = 1.5 * Math.sqrt(hz(c * 61 + q, 113)), uf = cu + R * Math.cos(a), vf = cv + R * Math.sin(a);
              if (!libreF(uf, vf) || vf > -WV - 0.3) continue;
              const zf = hS(uf, vf), h = 0.09 + 0.24 * hz(c * 61 + q, 114);
              tubo(fijo, [uf, vf, zf - 0.04], [uf + 0.02 * (hz(q, 115) - 0.5), vf, zf + h], 0.026, 0.014, 5, cRaizF(0, zf + h * 0.4).multiplyScalar(0.95 + 0.15 * hz(q, 116))); }
          }
          // propágulos caídos, conchas y hojas sueltas sobre el lodo
          for (let i = 0; i < 70; i++) {
            const u = FU0 + 2 + (FU1 - FU0 - 4) * hz(i, 120), v = -WV - 0.6 - 18 * hz(i, 121), zf = hS(u, v);
            if (borde(u, v) < 0.8 || zf < ZG + NIV - 0.02 && AGUA) continue;
            const tipo = i % 3, a = TAU * hz(i, 122);
            if (tipo === 0) tubo(fijo, [u, v, zf + 0.02], [u + 0.3 * Math.cos(a), v + 0.3 * Math.sin(a), zf + 0.025], 0.02, 0.012, 5, cPropa.clone().multiplyScalar(0.85));
            else if (tipo === 1) gema(fijo, [u, v, zf + 0.01], 0.05 + 0.04 * hz(i, 123), 0.04 + 0.03 * hz(i, 124), 0.025, a, tonos.arena.clone().lerp(L("luz"), 0.45), 0, 0, 0, ico0, 0.5);
            else gema(fijo, [u, v, zf + 0.012], 0.07, 0.03, 0.006, a, cHoja2.clone().lerp(tonos.arena, 0.5), 0, 0, 0, ico0, 0.5);
          }
        }

        // ================= la barra: arena oscura, matas bajas, casas genéricas aisladas
        for (let i = 0; i < 46; i++) {
          const u = -10.5 + 16 * hz(i, 70), v = 5.6 + 7.4 * hz(i, 71), z0 = A(u, v);
          if (z0 < 0.4) continue;
          gema(vivo, [u, v, z0 + 0.25], 0.5 + 0.5 * hz(i, 72), 0.45 + 0.4 * hz(i, 73), 0.35 + 0.25 * hz(i, 74), hz(i, 75) * TAU, cArbusto.clone().multiplyScalar(0.85 + 0.3 * hz(i, 76)), i * 0.9, 0, 0.05);
        }
        const CASAS = [];
        if (p.superficie) {
          const NCa = cl(p.casas | 0, 0, 6);
          for (let i = 0, k = 0; i < 200 && k < NCa; i++) {
            const u = -10 + 13.5 * hz(i, 80), v = 7.4 + 3.6 * hz(i, 81);
            if (A(u, v) < 0.6 || CASAS.some((q) => Math.abs(q.u - u) < 4.6)) continue;
            CASAS.push({ u, v, g: (hz(i, 82) - 0.5) * 0.5, k: k++ });
          }
          for (const Ca of CASAS) {
            const { u, v, g, k } = Ca, z0 = A(u, v) - 0.1, la = 2.0 + 0.4 * hz(k, 83), lb = 1.6 + 0.3 * hz(k, 84), hw = 2.4 + 0.3 * hz(k, 85), hr = 1.1 + 0.3 * hz(k, 86);
            const cw = cMuro[(k + p.semilla) % cMuro.length].clone().multiplyScalar(0.92 + 0.12 * hz(k, 87)), cr = cTecho[(k * 2 + p.semilla) % cTecho.length].clone();
            caja(fijo, [u, v, z0 + 0.15], la + 0.12, lb + 0.12, 0.15, g, cw.clone().multiplyScalar(0.75));     // el zócalo
            caja(fijo, [u, v, z0 + 0.3 + hw / 2], la, lb, hw / 2, g, cw);
            const c1 = Math.cos(g), s1 = Math.sin(g), Lc = (x, y, z) => El([u + x * c1 - y * s1, v + x * s1 + y * c1, z]);
            const zt = z0 + 0.3 + hw, o = 0.35;
            poly(fijo, [Lc(-la - o, -lb - o, zt - 0.15), Lc(la + o, -lb - o, zt - 0.15), Lc(la + o, 0, zt + hr), Lc(-la - o, 0, zt + hr)], cr, El([u, v, zt - 2]));
            poly(fijo, [Lc(-la - o, lb + o, zt - 0.15), Lc(la + o, lb + o, zt - 0.15), Lc(la + o, 0, zt + hr), Lc(-la - o, 0, zt + hr)], cr.clone().multiplyScalar(0.92), El([u, v, zt - 2]));
            for (const sx of [-1, 1]) poly(fijo, [Lc(sx * la, -lb, zt), Lc(sx * la, lb, zt), Lc(sx * la, 0, zt + hr - 0.05)], cw, El([u, v, zt]));
            // la puerta y las ventanas hacia el canal (−v): de noche, las ventanas encendidas
            const yf = -lb - 0.02;
            poly(fijo, [Lc(-0.45, yf, z0 + 0.3), Lc(0.45, yf, z0 + 0.3), Lc(0.45, yf, z0 + 2.3), Lc(-0.45, yf, z0 + 2.3)], cPuerta, Lc(0, 0, z0 + 1.3));
            const d0 = fijo.pos.length / 3;
            for (const sx of [-1, 1]) {
              const xc = sx * la * 0.58;
              poly(fijo, [Lc(xc - 0.5, yf, z0 + 1.2), Lc(xc + 0.5, yf, z0 + 1.2), Lc(xc + 0.5, yf, z0 + 2.1), Lc(xc - 0.5, yf, z0 + 2.1)], cVentana, Lc(xc, 0, z0 + 1.6));
            }
            if (noche) malla.marcarLuz(fijo, d0, 0.9);
            const d1 = fijo.pos.length / 3;
            if (noche) malla.marcarLuz(fijo, d1, 0);
            for (const sx of [-1, 1]) { const xc = sx * la * 0.58;
              caja(fijo, [u + xc * c1 - (yf - 0.03) * s1, v + xc * s1 + (yf - 0.03) * c1, z0 + 1.15], 0.6, 0.06, 0.05, g, cw.clone().multiplyScalar(0.8)); }   // el alféizar
          }
        }

        // ================= las mallas fijas y vivas
        const uTi = { value: 0 }, mats = [];
        const matFijo = malla.material({ luz: noche }); mats.push(matFijo);
        if (noche) { fijo.luz = fijo.luz || []; while (fijo.luz.length < fijo.pos.length / 3) fijo.luz.push(0); }
        { const m = new THREE.Mesh(malla.geometria(fijo), matFijo); m.frustumCulled = false; m.renderOrder = 3; scene.add(m); }
        const matFondo = malla.material({}); mats.push(matFondo);
        { const m = new THREE.Mesh(malla.geometria(fondoA), matFondo); m.frustumCulled = false; m.renderOrder = 3; scene.add(m); }
        const matVivo = new THREE.ShaderMaterial({ uniforms: { ...uComun(), uBrillo: { value: 1 }, uTi, uM: { value: M } }, side: THREE.DoubleSide,
          vertexShader: "attribute vec3 color; attribute float aF; attribute vec2 aA; uniform float uTi, uM; varying vec3 vCol, vPos;" +
            "void main(){ vCol = color; vec3 p = position; p.y += aA.x * uM * (sin(uTi * 1.45 + aF) * 0.8 + 0.2 * sin(uTi * 2.3 + aF * 1.7));" +
            " p.x += aA.y * uM * sin(uTi * 0.9 + aF); p.z += aA.y * uM * 0.6 * cos(uTi * 0.73 + aF * 1.3);" +
            " vPos = (modelMatrix * vec4(p, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }",
          fragmentShader: GLSL_COMUN + "uniform float uBrillo; varying vec3 vCol, vPos; void main(){ gl_FragColor = vec4(salida(niebla(vCol * uBrillo, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }" });
        mats.push(matVivo);
        { const g = malla.geometria(vivo); g.setAttribute("aF", new THREE.BufferAttribute(new Float32Array(vivo.f), 1)); g.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(vivo.a), 2));
          const m = new THREE.Mesh(g, matVivo); m.frustumCulled = false; m.renderOrder = 4; scene.add(m); }

        // ================= el agua: modo 0 = las caras del corte (turbia, más espesa abajo, rayos); 1 = el espejo (la ola chica)
        const matAgua = (modo, alfa) => {
          const m = new THREE.ShaderMaterial({ uniforms: { ...uComun(), uBrillo: { value: 1 }, uTi, uModo: { value: modo }, uAlfa: { value: alfa }, uNoche: { value: noche ? 1 : 0 },
            cHondo: { value: cAguaH.clone() }, cClaro: { value: cClaro.clone() }, uM: { value: M } },
            transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
            vertexShader: OLA_GLSL + `attribute vec3 color; attribute vec2 aQ; uniform float uTi, uModo, uM; varying vec3 vCol, vPos; varying vec2 vQ;
              void main(){ vCol = color; vQ = aQ; vec3 p = position; if (uModo > 0.5) p.y += olaM(aQ, uTi) * uM;
                vPos = (modelMatrix * vec4(p, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
            fragmentShader: GLSL_COMUN + OLA_GLSL + `uniform float uBrillo, uTi, uModo, uAlfa, uNoche; uniform vec3 cHondo, cClaro; varying vec3 vCol, vPos; varying vec2 vQ;
              void main(){
                vec3 c; float a;
                if (uModo < 0.5) {
                  float d = clamp(-vQ.y / 4.4, 0.0, 1.0);
                  c = mix(vCol, cHondo, 0.2 + 0.6 * d);
                  float rayo = pow(max(0.0, sin(vQ.x * 0.7 + vQ.y * 0.25 + uTi * 0.25 + sin(vQ.x * 0.17 + uTi * 0.15) * 2.0)), 6.0) * (1.0 - d) * 0.55;
                  c = mix(c, cClaro, rayo * (0.6 - 0.35 * uNoche));
                  float borde = smoothstep(-0.12, 0.0, vQ.y);
                  c = mix(c, cClaro, borde * 0.7);
                  a = uAlfa * (0.5 + 0.75 * d) + borde * 0.3;
                } else {
                  float o = olaM(vQ, uTi) / 0.16, r = sin(vQ.x * 2.3 + uTi * 1.3) * sin(vQ.y * 1.9 - uTi * 0.9) + 0.5 * sin((vQ.x + vQ.y) * 4.1 + uTi * 2.1);
                  c = vCol * (0.9 + 0.12 * o + 0.05 * r);
                  float brillo = pow(max(0.0, r - 0.8), 2.0) * (0.9 - 0.45 * uNoche);
                  c = mix(c, cClaro, clamp(brillo + 0.18 * max(0.0, o - 0.55), 0.0, 0.6));
                  a = uAlfa;
                }
                gl_FragColor = vec4(salida(niebla(c * uBrillo, vPos, gl_FragCoord.xy), gl_FragCoord.xy), a); }` });
          mats.push(m); return m;
        };
        const ponerQ = (acc, mat, orden) => { const g = malla.geometria(acc); g.setAttribute("aQ", new THREE.BufferAttribute(new Float32Array(acc.q), 2));
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); return m; };
        ponerQ(panel, matAgua(0, oscuro ? 0.26 : 0.22), 9);
        ponerQ(tapaAgua, matAgua(1, oscuro ? 0.66 : 0.6), 10);
        if (charco.idx.length) ponerQ(charco, matAgua(1, oscuro ? 0.62 : 0.55), 8);

        // ================= los haces de luz: láminas que bajan inclinadas del espejo, se mecen y se apagan con la hondura
        { const NH = 9, pos = [], q = [], idx = [];
          for (let i = 0; i < NH; i++) {
            const u = -9.5 + 18.5 * (i + 0.5 * hz(i, 90)) / NH, v = -WV + 1.0 + 4.0 * hz(i, 91), w = 0.5 + 0.5 * hz(i, 92), zb = Math.max(A(u + 1.0, v), -3.8), sl = 0.45;
            const q0 = pos.length / 3;
            for (const [du, z, s, d] of [[-w, 0, 0, 0], [w, 0, 1, 0], [w * 1.7 + sl * -zb, zb, 1, 1], [-w * 1.7 + sl * -zb, zb, 0, 1]]) {
              pos.push(...E(u + du, v, z)); q.push(s, d, i);
            }
            idx.push(q0, q0 + 1, q0 + 2, q0, q0 + 2, q0 + 3);
          }
          const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
          g.setAttribute("aQ", new THREE.BufferAttribute(new Float32Array(q), 3)); g.setIndex(idx);
          const mat = new THREE.ShaderMaterial({ uniforms: { uTi, cA: { value: cClaro.clone() }, uK: { value: noche ? 0.1 : 0.2 } }, transparent: true, depthWrite: false,
            blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
            vertexShader: "attribute vec3 aQ; varying vec3 vQ; void main(){ vQ = aQ; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uK, uTi; varying vec3 vQ; void main(){ float lado = sin(3.14159 * vQ.x); float a = uK * pow(lado, 1.5) * pow(1.0 - vQ.y, 1.6) * (0.55 + 0.45 * sin(uTi * 0.6 + vQ.z * 1.9 + vQ.x * 2.0)); if (a < 0.003) discard; gl_FragColor = vec4(srgb(cA) * a, a); }" });
          mats.push(mat);
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 11; scene.add(m);
        }
        // las partículas en suspensión (agua turbia; puro de t)
        { const NP = 260, pos = [], fa = [];
          for (let i = 0, k = 0; i < 900 && k < NP; i++) {
            const u = -UL + 0.4 + (UL + UR - 0.8) * hz(i, 93), v = -WV + 0.3 + 8 * hz(i, 94), zb = A(u, v), z = zb + (0 - zb) * (0.05 + 0.9 * hz(i, 95));
            if (zb > -0.4) continue;
            pos.push(...E(u, v, z)); fa.push(hz(i, 96) * TAU, 0.6 + 0.8 * hz(i, 97)); k++;
          }
          const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("aF", new THREE.BufferAttribute(new Float32Array(fa), 2));
          const mat = new THREE.ShaderMaterial({ uniforms: { uTi, uM: { value: M }, cA: { value: cClaro.clone().lerp(cAgua, 0.3) }, uK: { value: noche ? 0.35 : 0.3 }, uPx: { value: 1.7 * ctx.W / 1080 } },
            transparent: true, depthWrite: false,
            vertexShader: "attribute vec2 aF; uniform float uTi, uM, uPx; varying float vA; void main(){ vec3 p = position + uM * vec3(0.15 * sin(uTi * 0.21 + aF.x), 0.1 * sin(uTi * 0.17 * aF.y + aF.x * 2.0), 0.12 * cos(uTi * 0.19 + aF.x * 1.3)); vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = uPx * aF.y * 1.5; vA = 0.6 + 0.4 * sin(uTi * 0.7 + aF.x * 3.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * vA * (1.0 - smoothstep(0.3, 1.0, r)); gl_FragColor = vec4(srgb(cA), a); }" });
          const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = 8; scene.add(m);
        }

        // ================= el trasmallo: boyas en hilera sobre la ola, la relinga y la red colgando en el agua
        if (p.superficie && p.trasmallo) {
          const U0 = 2.4, U1 = 6.6, VT = 1.0, ZR = -2.0, flot = { pos: [], col: [], idx: [], q: [] };
          const pushF = (P, c, l, q) => { flot.pos.push(...P); flot.col.push(c.r * l, c.g * l, c.b * l); flot.q.push(q[0], q[1], q[2]); };
          for (let s = U0; s <= U1 + 1e-6; s += 0.42) {   // boyas: cilindros chatos
            const n = 10, q0 = flot.pos.length / 3;
            for (let k = 0; k < n; k++) { const th = TAU * k / n, l = sombra(Math.cos(th) * ux, 0.3, -Math.cos(th) * uy);
              for (const zz of [-0.06, 0.1]) pushF(E(s + 0.13 * Math.cos(th), VT + 0.13 * Math.sin(th), zz), cBoya, zz > 0 ? 1.05 : l, [s, VT, 1]); }
            for (let k = 0; k < n; k++) { const a = q0 + 2 * k, b = q0 + 2 * ((k + 1) % n); flot.idx.push(a, b, a + 1, b, b + 1, a + 1); }
            const c0 = flot.pos.length / 3; pushF(E(s, VT, 0.11), cBoya, 1.1, [s, VT, 1]);
            for (let k = 0; k < n; k++) flot.idx.push(c0, q0 + 2 * k + 1, q0 + 2 * ((k + 1) % n) + 1);
          }
          for (let s = U0; s < U1; s += 0.2) { const l = 0.85;   // la relinga de las boyas
            const q0 = flot.pos.length / 3; for (const [ds, dz] of [[0, -0.02], [0.2, -0.02], [0.2, 0.02], [0, 0.02]]) pushF(E(s + ds, VT, dz), cCuerda, l, [s + ds, VT, 1]);
            flot.idx.push(q0, q0 + 1, q0 + 2, q0, q0 + 2, q0 + 3); }
          const net = { pos: [], col: [], idx: [], q: [] }, nS = 28, nZ = 10;
          for (let i = 0; i <= nS; i++) for (let j = 0; j <= nZ; j++) {
            const s = U0 + (U1 - U0) * i / nS, z = ZR * j / nZ, cc = turbia(cCuerda, z, VT);
            net.pos.push(...E(s + 0.08 * Math.sin(j * 0.7 + i), VT + 0.12 * Math.sin(i * 0.9) * (j / nZ), z)); net.col.push(cc.r, cc.g, cc.b); net.q.push(s, VT, 1 - j / nZ);
          }
          for (let i = 0; i < nS; i++) for (let j = 0; j < nZ; j++) { const a = i * (nZ + 1) + j; net.idx.push(a, a + nZ + 1, a + 1, a + 1, a + nZ + 1, a + nZ + 2); }
          const vs = OLA_GLSL + "attribute vec3 color; attribute vec3 aQ; uniform float uTi, uM; varying vec3 vCol, vPos; varying vec2 vR; void main(){ vCol = color; vR = vec2(aQ.x, aQ.z); vec3 p = position; p.y += olaM(aQ.xy, uTi) * uM * aQ.z; vPos = (modelMatrix * vec4(p, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }";
          const matF = new THREE.ShaderMaterial({ uniforms: { ...uComun(), uBrillo: { value: 1 }, uTi, uM: { value: M } }, side: THREE.DoubleSide, vertexShader: vs,
            fragmentShader: GLSL_COMUN + "uniform float uBrillo; varying vec3 vCol, vPos; varying vec2 vR; void main(){ gl_FragColor = vec4(salida(niebla(vCol * uBrillo, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }" });
          const matN = new THREE.ShaderMaterial({ uniforms: { ...uComun(), uBrillo: { value: 1 }, uTi, uM: { value: M } }, side: THREE.DoubleSide, transparent: true, depthWrite: false, vertexShader: vs,
            fragmentShader: GLSL_COMUN + "uniform float uBrillo; varying vec3 vCol, vPos; varying vec2 vR; void main(){ vec2 g = vec2(vR.x / 0.16, vR.y * 2.0 / 0.16 * 1.0); vec2 f = abs(fract(g) - 0.5); float l = 1.0 - smoothstep(0.38, 0.47, max(f.x, f.y)); float plomo = smoothstep(0.03, 0.0, vR.y); float a = max(l * 0.55, plomo * 0.9); if (a < 0.02) discard; gl_FragColor = vec4(salida(niebla(vCol * uBrillo, vPos, gl_FragCoord.xy), gl_FragCoord.xy), a); }" });
          mats.push(matF, matN);
          ponerQ3(flot, matF, 6); ponerQ3(net, matN, 7);
        }
        function ponerQ3(acc, mat, orden) { const g = malla.geometria(acc); g.setAttribute("aQ", new THREE.BufferAttribute(new Float32Array(acc.q), 3));
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); return m; }

        // ================= los barcos: el cayuco de madera del estero y la lancha de fibra con motor del mar
        // (ejes del barco: s a lo largo, hacia la proa; w a su izquierda; z arriba desde la línea de agua)
        const Ud = new THREE.Vector3(ux, 0, -uy), Vd = new THREE.Vector3(-uy, 0, -ux), Up = new THREE.Vector3(0, 1, 0);
        const barco = (op) => {
          const acc = { pos: [], col: [], idx: [] }, { Lb, Bb, zK, zG, sheer, vee, colEx, colIn, colBorda } = op, NS = 24, NA = 12;
          const P = (s, w, z) => [(s * ux - w * uy) * M, z * M, -(s * uy + w * ux) * M];
          const half = (s) => Bb / 2 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(2 * s / Lb), op.punta || 2.4)), 0.5);
          const gun = (s) => zG + sheer * Math.pow(Math.abs(2 * s / Lb), 3);
          const casco = (esc, dz, col, adentro) => {
            const q0 = acc.pos.length / 3;
            for (let i = 0; i <= NS; i++) { const s = -Lb / 2 + Lb * i / NS, w0 = half(s) * esc, zg = gun(s);
              for (let j = 0; j <= NA; j++) { const th = -Math.PI / 2 + Math.PI * j / NA, w = w0 * Math.sin(th), zz = zg - (zg - zK - dz) * Math.pow(Math.cos(th), 1 / (1 + vee));
                const nw = Math.sin(th), nz = -Math.cos(th) * 0.8, l = sombra((nw * -uy) * (adentro ? -1 : 1), nz * (adentro ? -1 : 1) + (adentro ? 0.5 : 0), -(nw * ux) * (adentro ? -1 : 1));
                const c = col.clone().multiplyScalar(0.95 + 0.06 * ((i * 3) % 2));
                acc.pos.push(...P(s, w, zz)); acc.col.push(c.r * l, c.g * l, c.b * l); } }
            for (let i = 0; i < NS; i++) for (let j = 0; j < NA; j++) { const a = q0 + i * (NA + 1) + j, b = a + NA + 1; acc.idx.push(a, b, a + 1, a + 1, b, b + 1); }
            return q0;
          };
          const oE = casco(1, 0, colEx, false), oI = casco(0.86, 0.08, colIn, true);
          // la borda: une el casco de afuera con el de adentro
          for (let i = 0; i < NS; i++) for (const j of [0, NA]) { const a = oE + i * (NA + 1) + j, b = oE + (i + 1) * (NA + 1) + j, c = oI + i * (NA + 1) + j, d = oI + (i + 1) * (NA + 1) + j;
            const q0 = acc.pos.length / 3; for (const k of [a, b, d, c]) { acc.pos.push(acc.pos[3 * k], acc.pos[3 * k + 1], acc.pos[3 * k + 2]); acc.col.push(colBorda.r, colBorda.g, colBorda.b); }
            acc.idx.push(q0, q0 + 1, q0 + 2, q0, q0 + 2, q0 + 3); }
          const caja3 = (s, w, z, a, b, c, col) => { const V = (x, y, zz) => P(s + x * a, w + y * b, z + zz * c);
            const F = [[[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1], [0, 1.2, 0]], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1], [0, 0.6, 0]], [[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1], [0, 0.8, 0]],
              [[-1, -1, -1], [-1, 1, -1], [-1, 1, 1], [-1, -1, 1], [0, 0.85, 0]], [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1], [0, 0.95, 0]]];
            for (const q of F) { const q0 = acc.pos.length / 3, l = q[4][1]; for (let k = 0; k < 4; k++) { acc.pos.push(...V(...q[k])); acc.col.push(col.r * l, col.g * l, col.b * l); } acc.idx.push(q0, q0 + 1, q0 + 2, q0, q0 + 2, q0 + 3); } };
          for (const s of op.bancos || []) caja3(s, 0, op.zBanco, 0.12, half(s) * 0.86, 0.03, colBorda);
          if (op.extra) op.extra(caja3, P, acc);
          const g = malla.geometria(acc), m = new THREE.Mesh(g, matBarco); m.frustumCulled = false; m.renderOrder = 6; scene.add(m);
          return { m, half };
        };
        const matBarco = malla.material({}); mats.push(matBarco);
        const BARCOS = [];
        if (p.superficie) {
          // el cayuco: embarcación de madera a remo del estero (unos 20 pies), en el canal cerca del corte
          const cay = barco({ Lb: 6.1, Bb: 0.95, zK: -0.16, zG: 0.36, sheer: 0.14, vee: 0.6, punta: 2.2, colEx: cMadera, colIn: cMaderaC.clone().multiplyScalar(0.9), colBorda: cMaderaC, bancos: [-1.9, 1.7], zBanco: 0.3,
            extra: (caja3) => { caja3(0.4, 0.18, 0.12, 1.1, 0.03, 0.025, cMaderaC.clone().multiplyScalar(0.85)); caja3(1.55, 0.18, 0.12, 0.22, 0.09, 0.012, cMaderaC.clone().multiplyScalar(0.8)); } });   // el remo, en el fondo
          BARCOS.push({ ...cay, u: 1.0, v: -1.7, gir: 0.08, rol: 0.05, fa: 0.3, gente: [[-1.9, 0], [1.7, 0]], dir: 1 });
          if (p.lancha) {
            const lan = barco({ Lb: 7.2, Bb: 1.9, zK: -0.3, zG: 0.62, sheer: 0.22, vee: 1.6, punta: 1.6, colEx: cFibra, colIn: cFibra.clone().multiplyScalar(0.88), colBorda: cFibraB, bancos: [0.6, -1.4], zBanco: 0.36,
              extra: (caja3) => { caja3(-3.72, 0, 0.75, 0.22, 0.2, 0.28, cMotor); caja3(-3.82, 0, 0.3, 0.07, 0.06, 0.4, cMotor.clone().multiplyScalar(0.8)); caja3(-3.85, 0, -0.3, 0.12, 0.05, 0.12, cMotor.clone().multiplyScalar(0.75)); } });   // el motor fuera de borda
            BARCOS.push({ ...lan, u: 8.4, v: 16.2, gir: 0.6, rol: 0.08, fa: 1.7, gente: [[-2.9, 0]], dir: 1 });
          }
        }
        // los pescadores, sentados en los barcos (personajes de la biblioteca)
        const PJ = p.personajes !== false && !!MAQ.GENTE;
        // los puestos, en este orden: la popa del cayuco, la lancha, la proa del cayuco (con 2, uno en cada barco)
        const PUESTOS = [];
        if (BARCOS[0]) PUESTOS.push({ bi: 0, s: BARCOS[0].gente[0][0] });
        if (BARCOS[1]) PUESTOS.push({ bi: 1, s: BARCOS[1].gente[0][0] });
        if (BARCOS[0]) PUESTOS.push({ bi: 0, s: BARCOS[0].gente[1][0] });
        const NPes = p.superficie ? Math.min(cl(p.pescadores | 0, 0, 3), PUESTOS.length) : 0, PES = PUESTOS.slice(0, NPes);
        const camisas = [tonos.muro.clone().lerp(L("luz"), 0.3), tonos.medio.clone(), tonos.secundario.clone(), tonos.bien.clone().multiplyScalar(0.85)];
        const opP = { tamano: K, lev: 0, orden: 6, semilla: (p.semilla * 7 + 5) % 991, color: (j) => camisas[(j + p.semilla) % camisas.length], pose: () => ({ nombre: "sentado", banco: false }) };
        const flP = NPes ? (PJ ? MAQ.GENTE.flota(ctx, () => "pescador", NPes, opP) : ctx.flota("persona", NPes, opP)) : null;

        // ================= los animales bajo el agua: un material que los enturbia según su hondura y su distancia al corte
        const matBicho = new THREE.ShaderMaterial({ uniforms: { ...uComun(), uBrillo: { value: 1 }, cT: { value: cTurbia.clone() }, uO: { value: new THREE.Vector2(p.x, p.y) }, uU: { value: new THREE.Vector2(ux, uy) }, uY0: { value: yAgua }, uM: { value: M } },
          vertexShader: "attribute vec3 color; varying vec3 vCol, vPos; void main(){ vCol = color; vPos = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader: GLSL_COMUN + `uniform float uBrillo, uY0, uM; uniform vec3 cT; uniform vec2 uO, uU; varying vec3 vCol, vPos;
            void main(){ vec2 d = vec2(vPos.x - uO.x, -vPos.z - uO.y); float v = (d.x * -uU.y + d.y * uU.x) / uM, z = (vPos.y - uY0) / uM;
              float k = z < 0.0 ? clamp(0.06 + 0.1 * (-z) + 0.03 * (v + ${WV}.0), 0.0, 0.6) : 0.0;
              gl_FragColor = vec4(salida(niebla(mix(vCol, cT, k) * uBrillo, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }` });
        mats.push(matBicho);
        const pv = (acc, P, c, l) => { acc.pos.push(P[0], P[1], P[2]); acc.col.push(c.r * l, c.g * l, c.b * l); return acc.pos.length / 3 - 1; };
        const triL = (acc, P, c, nz) => { const l = sombra(0, 0.3, nz * 0.9), q0 = acc.pos.length / 3; for (const q of P) pv(acc, q, c, l); for (let j = 1; j + 1 < P.length; j++) acc.idx.push(q0, q0 + j, q0 + j + 1); };
        // un cuerpo torneado a lo largo de x (cabeza en +x): anillos [x, y, medio alto, medio ancho] y color por anillo y ángulo
        const torno = (acc, R, colF, NA = 14) => {
          const q0 = acc.pos.length / 3;
          R.forEach(([x, y, h, w], i) => { for (let j = 0; j <= NA; j++) { const a = -Math.PI / 2 + TAU * j / NA, s = Math.sin(a), c = Math.cos(a);
            pv(acc, [x, y + h * s, w * c], colF(i / (R.length - 1), s), sombra(0, s * 0.9 + 0.1, c * 0.9)); } });
          for (let i = 0; i + 1 < R.length; i++) for (let j = 0; j < NA; j++) { const a = q0 + i * (NA + 1) + j, b = a + NA + 1; acc.idx.push(a, b, a + 1, a + 1, b, b + 1); }
        };
        // EL PEZ juvenil genérico (largo 1, sin rasgos de especie): lomo oscuro, flanco plateado, vientre claro
        const cDorso = sube(tonos.agua.clone().lerp(tonos.asfalto, 0.55).lerp(tonos.verde, 0.15), 1.5), cFlanco = tonos.muro.clone().lerp(L("luz"), 0.4), cVientre = tonos.arena.clone().lerp(L("luz"), 0.55);
        const cAleta = cDorso.clone().lerp(cFlanco, 0.4), cOjo = tonos.asfalto.clone().multiplyScalar(0.5);
        const gPez = (() => { const acc = malla.nueva(), R = [];
          for (let i = 0; i <= 16; i++) { const q = i / 16, h = 0.012 + 0.15 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(q, 0.8))), 0.8) * (1 - 0.2 * q); R.push([0.5 - 0.82 * q, -0.01 * Math.sin(Math.PI * q), h, h * 0.42]); }
          torno(acc, R, (q, s) => cFlanco.clone().lerp(cDorso, liso(0.1, 0.75, s)).lerp(cVientre, liso(-0.25, -0.8, s)));
          triL(acc, [[0.12, 0.13, 0], [-0.12, 0.12, 0], [-0.2, 0.06, 0], [-0.02, 0.19, 0]], cAleta, 1);              // la dorsal
          triL(acc, [[-0.08, -0.1, 0], [-0.22, -0.06, 0], [-0.18, -0.13, 0]], cAleta, 1);                          // la anal
          for (const sd of [1, -1]) { const P = []; for (let k = 0; k < 10; k++) { const t = TAU * k / 10; P.push([0.36 + 0.028 * Math.cos(t), 0.03 + 0.028 * Math.sin(t), sd * 0.045]); } triL(acc, P, cOjo, sd);
            triL(acc, [[0.24, -0.03, sd * 0.055], [0.12, -0.08, sd * 0.09], [0.13, -0.02, sd * 0.08]], cAleta, sd); }
          return malla.geometria(acc); })();
        const gCola = (() => { const acc = malla.nueva(); triL(acc, [[0, 0.03, 0], [-0.17, 0.14, 0], [-0.13, 0, 0], [-0.17, -0.14, 0], [0, -0.03, 0]], cAleta.clone().multiplyScalar(1.05), 1); return malla.geometria(acc); })();
        // EL CAMARÓN genérico (largo 1, cabeza en +x; sin especie ni color afirmados): cuerpo curvo y translúcido (caparazón con
        // rostro aserrado, abdomen de seis segmentos que se curva hacia abajo, el intestino que se transparenta; gris rosado con
        // el borde y los apéndices más oscuros), abanico de la
        // cola (telson y urópodos), cinco pares de patas, nadadoras bajo el abdomen, ojos pedunculados y antenas largas que
        // vuelven sobre el lomo. Dos partes: la cabeza y el abdomen, que se flexiona desde la unión (JC)
        // gris rosado (el muro con un poco de la teja y del gris), el borde y los apéndices más oscuros: se lee como camarón
        // sobre el agua clara y no como mota blanca
        const cCam = sube(tonos.techo.clone().lerp(tonos.muro, 0.42).lerp(tonos.asfalto, 0.2).multiplyScalar(0.82), 1.3), cCamO = cCam.clone().lerp(tonos.techo, 0.25).lerp(tonos.asfalto, 0.45).multiplyScalar(0.6);
        const cCamR = cCamO.clone().multiplyScalar(0.75), cTripa = tonos.asfalto.clone().lerp(C("tierra_baja", "secundario"), 0.35).multiplyScalar(0.6);
        const NQ = 40, QJ = 0.4, SP = [];   // la columna: punto, ángulo, medio alto y medio ancho por q
        { let x = 0.44, y = 0.0;
          for (let i = 0; i <= NQ; i++) { const q = i / NQ, th = Math.PI - 0.1 + 1.55 * Math.pow(liso(0.36, 1.0, q), 1.15);
            let h = q < QJ ? 0.05 + 0.04 * Math.sin(Math.PI * Math.min(1, q / 0.55)) : 0.088 - 0.055 * (q - QJ) / (1 - QJ);
            if (q < 0.06) h *= 0.45 + 9 * q;
            const sg = q > QJ ? Math.pow(Math.abs(Math.cos((q - QJ) / (0.94 - QJ) * 6 * Math.PI)), 6) : 0;   // las juntas de los segmentos
            SP.push({ x, y, th, h: h * (1 - 0.07 * sg), w: h * 0.78, sg, q });
            const ds = 1.02 / NQ; x += ds * Math.cos(th); y += ds * Math.sin(th); } }
        const JI = Math.round(QJ * NQ), JC = [SP[JI].x, SP[JI].y];
        const nvo = () => ({ pos: [], col: [], nrm: [], idx: [] });
        const vtx = (acc, P, c, N) => { acc.pos.push(P[0], P[1], P[2]); acc.col.push(c.r, c.g, c.b); acc.nrm.push(N[0], N[1], N[2]); return acc.pos.length / 3 - 1; };
        // el cuerpo (translúcido) del anillo i0 al i1
        const cuerpo = (acc, i0, i1, NA = 16) => { const q0 = acc.pos.length / 3;
          for (let i = i0; i <= i1; i++) { const S = SP[i], nx = Math.sin(S.th), ny = -Math.cos(S.th);
            for (let j = 0; j <= NA; j++) { const a = -Math.PI / 2 + TAU * j / NA, sa = Math.sin(a), ca = Math.cos(a), hv = sa > 0 ? S.h : S.h * 0.78;
              const c = cCam.clone().lerp(cCamO, 0.7 * S.sg + 0.22 * liso(0.3, 0.95, sa) + (S.q < QJ && S.q > QJ - 0.04 ? 0.45 : 0));
              vtx(acc, [S.x + nx * hv * sa, S.y + ny * hv * sa, S.w * ca], c, [nx * sa, ny * sa, ca]); } }
          for (let i = 0; i < i1 - i0; i++) for (let j = 0; j < NA; j++) { const a = q0 + i * (NA + 1) + j, b = a + NA + 1; acc.idx.push(a, b, a + 1, a + 1, b, b + 1); } };
        const plano = (acc, P, c, N) => { const q0 = acc.pos.length / 3; for (const q of P) vtx(acc, q, c, N); for (let j = 1; j + 1 < P.length; j++) acc.idx.push(q0, q0 + j, q0 + j + 1); };
        // un hilo (opaco): tubo fino por puntos con radio r(s)
        const hilo = (acc, Q, rad, c, n = 5) => { const q0 = acc.pos.length / 3, m = Q.length;
          for (let i = 0; i < m; i++) { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(m - 1, i + 1)], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ln = Math.hypot(...d) || 1, t = d.map((x) => x / ln);
            let p1 = Math.abs(t[2]) < 0.9 ? [-t[1], t[0], 0] : [1, 0, 0]; const pl = Math.hypot(...p1); p1 = p1.map((x) => x / pl);
            const p2 = [t[1] * p1[2] - t[2] * p1[1], t[2] * p1[0] - t[0] * p1[2], t[0] * p1[1] - t[1] * p1[0]], rr = rad(i / (m - 1));
            for (let k = 0; k < n; k++) { const th = TAU * k / n, N = [0, 1, 2].map((e) => Math.cos(th) * p1[e] + Math.sin(th) * p2[e]); vtx(acc, [Q[i][0] + N[0] * rr, Q[i][1] + N[1] * rr, Q[i][2] + N[2] * rr], c, N); } }
          for (let i = 0; i + 1 < m; i++) for (let k = 0; k < n; k++) { const a = q0 + i * n + k, b = q0 + i * n + (k + 1) % n; acc.idx.push(a, a + n, b, b, a + n, b + n); } };
        const bez = (P0, P1, P2, P3, n) => { const o = []; for (let i = 0; i <= n; i++) { const s = i / n, a = (1 - s) ** 3, b = 3 * s * (1 - s) ** 2, c = 3 * s * s * (1 - s), d = s ** 3; o.push([0, 1, 2].map((e) => a * P0[e] + b * P1[e] + c * P2[e] + d * P3[e])); } return o; };
        const bola = (acc, Cn, rr, c) => { for (let i = 0; i < ico1.length; i += 9) { const P = [], N = []; for (let j = 0; j < 9; j += 3) { N.push([ico1[i + j], ico1[i + j + 1], ico1[i + j + 2]]); P.push([Cn[0] + ico1[i + j] * rr, Cn[1] + ico1[i + j + 1] * rr, Cn[2] + ico1[i + j + 2] * rr]); }
          const q0 = acc.pos.length / 3; P.forEach((q, j) => vtx(acc, q, c, N[j])); acc.idx.push(q0, q0 + 1, q0 + 2); } };
        const CAB = { t: nvo(), o: nvo() }, ABD = { t: nvo(), o: nvo() };   // t = translúcido, o = opaco
        cuerpo(CAB.t, 0, JI + 1); cuerpo(ABD.t, JI, NQ);
        { const S0 = SP[0], S5 = SP[5];
          // el rostro aserrado, hacia delante y arriba
          const R = [[S0.x - 0.02, S0.y + 0.02, 0], [S0.x + 0.2, S0.y + 0.085, 0], [S0.x + 0.19, S0.y + 0.1, 0], [S5.x, S5.y + S5.h * 0.95, 0]];
          plano(CAB.t, R, cCam.clone().lerp(cCamO, 0.3), [0, 0, 1]);
          for (let k = 0; k < 5; k++) { const x = S0.x + 0.15 - 0.055 * k, y = S0.y + 0.08 - 0.014 * k + (k > 2 ? 0.02 * (k - 2) : 0); plano(CAB.o, [[x, y, 0], [x - 0.03, y + 0.004, 0], [x - 0.005, y + 0.03, 0]], cCamO, [0, 0, 1]); }
          for (const sd of [1, -1]) {
            // los ojos pedunculados
            hilo(CAB.o, [[S0.x - 0.03, S0.y + 0.02, sd * 0.03], [S0.x + 0.0, S0.y + 0.045, sd * 0.07]], () => 0.016, cCamO, 6);
            bola(CAB.o, [S0.x + 0.01, S0.y + 0.05, sd * 0.078], 0.03, cOjo);
            // las antenas largas: hacia delante, arriba y de vuelta sobre el lomo (≈ 1.5 cuerpos)
            hilo(CAB.o, bez([S0.x - 0.02, S0.y - 0.01, sd * 0.04], [S0.x + 0.42, S0.y + 0.08, sd * 0.13], [S0.x + 0.15, S0.y + 0.5, sd * 0.24], [-0.85, S0.y + 0.38, sd * 0.34], 26), (s) => 0.014 * (1 - 0.55 * s), cCamO, 4);
            // las antenas cortas (anténulas): dos flagelos hacia delante
            for (const k of [0, 1]) hilo(CAB.o, bez([S0.x, S0.y + 0.0, sd * 0.03], [S0.x + 0.12, S0.y + 0.03 + 0.03 * k, sd * 0.05], [S0.x + 0.22, S0.y + 0.06 + 0.05 * k, sd * 0.07], [S0.x + 0.3, S0.y + 0.03 + 0.09 * k, sd * 0.09], 8), (s) => 0.007 * (1 - 0.5 * s), cCamO, 4);
            // la escama de la antena: una hoja chica sobre el rostro
            plano(CAB.t, [[S0.x - 0.03, S0.y + 0.0, sd * 0.05], [S0.x + 0.14, S0.y + 0.03, sd * 0.07], [S0.x + 0.12, S0.y + 0.06, sd * 0.07], [S0.x - 0.02, S0.y + 0.04, sd * 0.055]], cCamR, [0, 0, sd]);
            // los cinco pares de patas, bajo el caparazón, con su rodilla hacia fuera
            for (let k = 0; k < 5; k++) { const S = SP[3 + 3 * k], yb = S.y - S.h * 0.7, x = S.x, L2 = 0.13 + 0.025 * Math.sin(k * 1.3);
              hilo(CAB.o, [[x, yb, sd * 0.025], [x + 0.02, yb - L2 * 0.45, sd * (0.08 + 0.01 * k)], [x + 0.05 - 0.015 * k, yb - L2, sd * (0.06 + 0.012 * k)]], (s) => 0.012 * (1 - 0.4 * s), cCamO.clone().lerp(cCam, 0.25), 4); }
            // las nadadoras bajo los segmentos del abdomen
            for (let k = 0; k < 5; k++) { const S = SP[JI + 2 + 3 * k], nx = Math.sin(S.th), ny = -Math.cos(S.th), bx = S.x - nx * S.h * 0.7, by = S.y - ny * S.h * 0.7;
              hilo(ABD.o, [[bx, by, sd * 0.02], [bx - nx * 0.05 + 0.01, by - ny * 0.05, sd * 0.045], [bx - nx * 0.09 + 0.02, by - ny * 0.09, sd * 0.05]], (s) => 0.012 * (1 - 0.5 * s), cCamO.clone().lerp(cCam, 0.5), 4); }
          }
          // el intestino que se transparenta: una línea oscura por el lomo
          const tr = (i) => { const S = SP[i], nx = Math.sin(S.th), ny = -Math.cos(S.th); return [S.x + nx * S.h * 0.45, S.y + ny * S.h * 0.45, 0]; };
          hilo(CAB.o, [tr(8), tr(16), tr(JI + 1)], () => 0.011, cTripa, 5);
          const tq = []; for (let i = JI; i <= NQ - 1; i += 3) tq.push(tr(i)); hilo(ABD.o, tq, (s) => 0.011 * (1 - 0.4 * s), cTripa, 5);
          // el abanico de la cola: el telson en punta y dos urópodos por lado, abiertos
          const SE = SP[NQ], tx = Math.cos(SE.th), ty = Math.sin(SE.th), nx = Math.sin(SE.th), ny = -Math.cos(SE.th);
          const pt = (a, l, w) => [SE.x + (tx * Math.cos(a) - nx * Math.sin(a)) * l, SE.y + (ty * Math.cos(a) - ny * Math.sin(a)) * l, w];
          plano(ABD.t, [[SE.x + nx * 0.02, SE.y + ny * 0.02, 0], pt(0, 0.2, 0), [SE.x - nx * 0.02, SE.y - ny * 0.02, 0]], cCamO, [0, 0, 1]);
          for (const [a, l, w] of [[0.42, 0.19, 0.03], [-0.42, 0.19, -0.03], [0.75, 0.16, 0.05], [-0.75, 0.16, -0.05]]) {
            plano(ABD.t, [[SE.x, SE.y, w * 0.3], pt(a - 0.2, l * 0.7, w), pt(a, l, w * 1.1), pt(a + 0.2, l * 0.7, w)], cCam.clone().lerp(cCamO, 0.35), [0, 0, Math.sign(w)]);
            hilo(ABD.o, [pt(a - 0.2, l * 0.7, w * 1.02), pt(a, l, w * 1.12), pt(a + 0.2, l * 0.7, w * 1.02)], () => 0.008, cCamO.clone().multiplyScalar(0.8), 4);   // el borde oscuro
          }
        }
        const geoC = (acc, desde) => { const g = new THREE.BufferGeometry(), P = acc.pos.slice();
          for (let i = 0; i < P.length; i += 3) { P[i] -= desde[0]; P[i + 1] -= desde[1]; }
          g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(acc.col), 3));
          g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(acc.nrm), 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(acc.idx), 1)); return g; };
        const gCam = { ct: geoC(CAB.t, [0, 0]), co: geoC(CAB.o, [0, 0]), at: geoC(ABD.t, JC), ao: geoC(ABD.o, JC) };
        // el material del camarón: opaco (patas, antenas, ojos, intestino) y translúcido (el cuerpo, con el borde más claro)
        const matCam = (trans, opac) => { const m = new THREE.ShaderMaterial({ uniforms: { ...uComun(), uBrillo: { value: 1 }, cT: { value: cTurbia.clone() }, cR: { value: cCamR.clone() }, uO: { value: new THREE.Vector2(p.x, p.y) },
            uU: { value: new THREE.Vector2(ux, uy) }, uY0: { value: yAgua }, uM: { value: M }, uOp: { value: opac }, uTrans: { value: trans ? 1 : 0 } },
          transparent: trans, depthWrite: !trans, side: THREE.DoubleSide,
          vertexShader: "attribute vec3 color; varying vec3 vCol, vPos, vN; void main(){ vCol = color; vN = normalize(mat3(modelMatrix) * normal); vPos = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader: GLSL_COMUN + `uniform float uBrillo, uY0, uM, uOp, uTrans; uniform vec3 cT, cR; uniform vec2 uO, uU; varying vec3 vCol, vPos, vN;
            void main(){ vec2 d = vec2(vPos.x - uO.x, -vPos.z - uO.y); float v = (d.x * -uU.y + d.y * uU.x) / uM, z = (vPos.y - uY0) / uM;
              float k = z < 0.0 ? clamp(0.03 + 0.05 * (-z) + 0.02 * (v + ${WV}.0), 0.0, 0.35) : 0.0;
              vec3 N = normalize(vN), V = normalize(cameraPosition - vPos); float fr = 1.0 - abs(dot(N, V));
              vec3 c = vCol * (0.74 + 0.3 * clamp(N.y * 0.5 + 0.5, 0.0, 1.0));
              float a = 1.0;
              if (uTrans > 0.5) { c = mix(c, cR, 0.85 * pow(fr, 1.5)); a = clamp(uOp * (0.78 + 0.6 * pow(fr, 1.2)), 0.0, 1.0); }
              gl_FragColor = vec4(salida(niebla(mix(c, cT, k) * uBrillo, vPos, gl_FragCoord.xy), gl_FragCoord.xy), a); }` });
          mats.push(m); return m; };
        // los peces: del canal (fase 0) al raicero (fase 1); un punto fijo por pez entre las raíces y otro en el canal
        const libre = (u, v, z) => ARB.every((T) => T.negro || Math.hypot(u - T.u, v - T.v) > 0.7 || z < -1.45);
        const NPz = cl(p.n_peces | 0, 0, 60), PECES = [];
        for (let i = 0, k = 0; i < 2000 && k < NPz; i++) {
          const tu = -9.8 + 5.8 * hz(i, 150), tv = -WV + 0.8 + 3.6 * hz(i, 151), tz = A(tu, tv) + 0.3 + (-0.3 - A(tu, tv) - 0.3) * hz(i, 152);
          if (!libre(tu, tv, tz) || A(tu, tv) > -0.9 || PECES.some((q) => Math.hypot(q.tu - tu, q.tv - tv, (q.tz - tz) * 1.8) < 0.75)) continue;
          const su = -1.5 + 5.5 * hz(i, 153), sv = -WV + 0.8 + 3.8 * hz(i, 154), sz = -3.0 + 1.5 * hz(i, 155);
          const g = new THREE.Group(); scene.add(g);
          const mb = new THREE.Mesh(gPez, matBicho); mb.frustumCulled = false; mb.renderOrder = 5; g.add(mb);
          const mc = new THREE.Mesh(gCola, matBicho); mc.frustumCulled = false; mc.renderOrder = 5; mc.position.set(-0.32, -0.01, 0); g.add(mc);
          PECES.push({ g, cola: mc, tu, tv, tz, su, sv, sz, Lp: (0.58 + 0.22 * hz(i, 156)) * M, d: hz(i, 157), w: 0.35 + 0.3 * hz(i, 158), a: TAU * hz(i, 159), b: TAU * hz(i, 160), fc: 1.4 + 1.2 * hz(i, 161), lado: hz(i, 162) < 0.5 ? 0 : Math.PI });
          k++;
        }
        // los camarones: un sitio por camarón entre las raíces; entran por ENTRA y salen por SALE (grupo suelto, no en fila)
        const ESC = cl(+p.camaron_escala || 1, 1, 3), cE = camino(ENTRA), cS = camino(SALE), NCm = cl(p.n_camarones | 0, 0, 60), CAMS = [];
        const matCO = NCm ? matCam(false, 1) : null;
        for (let i = 0, k = 0; i < 3000 && k < NCm; i++) {
          const tu = -10.0 - 0.4 * (ESC - 1) + (7.0 + 0.6 * (ESC - 1)) * hz(i, 170), tv = -WV + 0.5 + (3.4 - 0.5 * (ESC - 1)) * hz(i, 171), zb = A(tu, tv), tz = zb + 0.1 + 0.1 * ESC + (0.65 + 0.4 * (ESC - 1)) * hz(i, 172);
          if (zb > -0.9 || tz > -0.3 - 0.1 * ESC || !libre(tu, tv, tz) || CAMS.some((q) => Math.hypot(q.tu - tu, (q.tv - tv) * (1 - 0.25 * (ESC - 1)), (q.tz - tz) * (1 + 0.3 * (ESC - 1))) < (0.4 + 0.05 * (ESC - 1)) * ESC)) continue;
          const g = new THREE.Group(); scene.add(g);
          const mt = matCam(true, 0.8), pon = (par, geo, mat, ord) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = ord; par.add(m); };
          pon(g, gCam.co, matCO, 5); pon(g, gCam.ct, mt, 6);
          const ab = new THREE.Group(); ab.position.set(JC[0], JC[1], 0); g.add(ab); pon(ab, gCam.ao, matCO, 5); pon(ab, gCam.at, mt, 6);
          CAMS.push({ g, ab, mt, tu, tv, tz, d: hz(i, 173), jv: (hz(i, 174) - 0.5) * 1.4, jz: (hz(i, 175) - 0.5) * 0.5, a: TAU * hz(i, 176), lado: hz(i, 177) < 0.5 ? 0 : Math.PI, of: hz(i, 178) });
          k++;
        }
        // la flecha punteada del esquema (mar → estero → raíces → mar), en el acento
        const FLE = [];
        if (p.flecha && NCm > 0) {
          for (const cm of [cE, cS]) {
            const pts = []; let s = 0, prev = null;
            for (let k = 0; k <= 60; k++) { const q = cm.en(k / 60), v3 = new THREE.Vector3(...E(q[0], q[1] - 0.15, q[2] + 0.35)); if (prev) s += v3.distanceTo(prev); pts.push({ v: v3, s }); prev = v3; }
            const cin = ctx.cinta(pts, COL.acento, 2.2, 0, 12, { raya: 0.45 * M });
            // la punta: un triángulo al final
            const q1 = cm.en(1), q0 = cm.en(0.94), du = q1[0] - q0[0], dv = q1[1] - q0[1], dn = Math.hypot(du, dv) || 1, tu = du / dn, tv = dv / dn, sz = 0.42;
            const acc = { pos: [], col: [], idx: [] }, ca = tonos.acento.clone(), zf = q1[2] + 0.35, uf = q1[0] - tu * 0.1, vf = q1[1] - 0.15 - tv * 0.1;
            for (const P of [E(uf + tu * sz, vf + tv * sz, zf), E(uf - tv * sz * 0.55, vf + tu * sz * 0.55, zf + 0.0), E(uf + tv * sz * 0.55, vf - tu * sz * 0.55, zf), E(uf, vf, zf + 0.5 * sz), E(uf, vf, zf - 0.5 * sz)]) { acc.pos.push(...P); acc.col.push(ca.r, ca.g, ca.b); }
            acc.idx.push(0, 1, 2, 0, 3, 4);
            const matP = malla.material({ alfa: 0.999 }); matP.depthTest = true;
            const mp = new THREE.Mesh(malla.geometria(acc), matP); mp.frustumCulled = false; mp.renderOrder = 12; scene.add(mp);
            FLE.push({ cin, matP });
          }
        }

        const s = { id: p.id, mats, uTi, M, K, r, E, ux, uy, yAgua, hz, BARCOS, Ud, Vd, Up, flP, PES, PECES, CAMS, ESC, cE, cS, FLE,
          fase0: { peces: cl(+p.peces, 0, 1), camaron: cl(+p.camaron, 0, 1) }, matFijo, noche };
        MAQ.MANGLARCRIADERO.piezas[p.id] = { fases: () => s.F || s.fase0, punto: (u, v, z) => E(u, v, z) };
        return s;
      });
    },
    en(t, lista, ctx) {
      const { clamp, THREE } = ctx;
      const AN = MAQ.ANIMAR, entraSale = AN ? AN.entraSale : (u) => liso(0, 1, u);
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.25 * kb;
        s.uTi.value = t;
        if (s.noche) ctx.malla.encender(s.matFijo, 1);
        // ---- la fase manda: lo que escribe un evento; si nadie escribió, el parámetro
        const F = {};
        for (const n of ["peces", "camaron"]) { const f = typeof ctx.fase === "function" ? clamp(+ctx.fase(s.id, n) || 0, 0, 1) : 0; F[n] = f > 0 ? f : s.fase0[n]; }
        s.F = F;
        const { E, M, r } = s;
        // ---- los barcos: suben y bajan con la ola chica, cabecean y se mecen (todo de t)
        const pose = [];
        for (const B of s.BARCOS) {
          const z = ola(B.u, B.v, t), dz = (ola(B.u + 1, B.v, t) - ola(B.u - 1, B.v, t)) / 2, rol = B.rol * Math.sin(t * 1.25 + B.fa) + 0.6 * dz;
          const P = E(B.u, B.v, z), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion();
          q3.setFromAxisAngle(s.Up, B.gir + 0.03 * Math.sin(t * 0.21 + B.fa));
          q.setFromAxisAngle(s.Vd.clone().applyQuaternion(q3), -Math.atan(dz) * 1.3); q2.setFromAxisAngle(s.Ud.clone().applyQuaternion(q3), rol);
          B.m.position.set(P[0], P[1], P[2]); B.m.quaternion.copy(q).multiply(q2).multiply(q3);
          pose.push({ z, dz, gir: B.gir + 0.03 * Math.sin(t * 0.21 + B.fa) });
        }
        if (s.flP) {
          s.PES.forEach((q, j) => { const B = s.BARCOS[q.bi], Pz = pose[q.bi], g = r + Pz.gir, cu = Math.cos(g), su = Math.sin(g);
            const ss = q.s, x0 = E(B.u, B.v, 0), dx = ss * cu * s.M, dy = ss * su * s.M;
            const zz = s.yAgua + (Pz.z - 0.02 + Pz.dz * ss * 0.5) * s.M;
            s.flP.poner(j, x0[0] + dx, -x0[2] + dy, cu, su, 1, 0, null, { z: zz }); });
          s.flP.listo();
        }
        // ---- los peces: del canal al raicero, escalonados; se mecen y baten la cola
        for (const P of s.PECES) {
          const pr = entraSale(clamp((F.peces - 0.3 * P.d) / 0.7, 0, 1)), mov = clamp(4 * pr * (1 - pr) * 1.4, 0, 1);
          const u = P.su + (P.tu - P.su) * pr + 0.16 * Math.sin(t * P.w + P.a), v = P.sv + (P.tv - P.sv) * pr + 0.08 * Math.sin(t * P.w * 0.6 + P.b);
          const z = P.sz + (P.tz - P.sz) * pr + 0.35 * Math.sin(Math.PI * pr) + 0.06 * Math.sin(t * P.w * 0.8 + P.b);
          const yMov = Math.atan2(P.tv - P.sv, P.tu - P.su), yQuieto = P.lado + 0.35 * Math.sin(t * 0.23 + P.a) + 0.15 * Math.sin(t * 0.61 + P.b);
          let dy = yMov - yQuieto; while (dy > Math.PI) dy -= TAU; while (dy < -Math.PI) dy += TAU;
          const yaw = yQuieto + dy * mov;
          const Q = E(u, v, z); P.g.position.set(Q[0], Q[1], Q[2]);
          P.g.rotation.set(0, r + yaw + 0.06 * Math.sin(t * P.fc * 2.2 + P.a), 0.05 * Math.sin(t * P.w * 0.7 + P.b));
          P.g.scale.setScalar(P.Lp); P.cola.rotation.set(0, (0.35 + 0.3 * mov) * Math.sin(t * P.fc * TAU * (1 + mov) + P.b), 0);
        }
        // ---- los camarones: entran del mar (poslarvas), crecen entre las raíces y salen al mar
        const f = F.camaron, vivoC = f > 0 && f < 1;
        // el nado de golpe de cola: el camarón va de cola (la cabeza mira atrás) y avanza a tirones; cada golpe es un
        // tramo de su camino que recorre de prisa al cerrar el abdomen bajo el cuerpo y luego planea estirado. golpe(x)
        // es monótona en x (sin retroceder) y vale x en las puntas: el tirón sale del avance de la fase, no del reloj
        const NG = 6, gol = (x, of) => { const ph = x * NG + of, fi = ph - Math.floor(ph), w = liso(0, 0.06, x) * liso(1, 0.94, x);
          return { k: x + (1 - Math.pow(1 - fi, 4) - fi) / NG * w, fi, w }; };
        const flexG = (G) => G.w * 0.95 * Math.pow(Math.sin(Math.PI * clamp(G.fi / 0.32, 0, 1)), 1.5);
        const giro = (a, b, k) => { let d = b - a; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return a + d * k; };
        const deCola = (du, dv) => Math.atan2(0.3 * dv, du) + Math.PI;   // de lado a la cara del corte, la cola por delante
        for (const Cm of s.CAMS) {
          if (!vivoC) { Cm.g.visible = false; continue; }
          const ei = clamp((f - 0.2 * Cm.d) / 0.25, 0, 1), si = clamp((f - 0.7 - 0.12 * Cm.d) / 0.17, 0, 1), cr = liso(0.42 + 0.06 * Cm.d, 0.66 + 0.04 * Cm.d, f);
          let u, v, z, hd, mov, flex = 0;
          const wan = [0.18 * Math.sin(t * 0.5 + Cm.a), 0.12 * Math.sin(t * 0.37 + Cm.a * 1.3), 0.06 * Math.sin(t * 0.8 + Cm.a)];
          const quieto = Cm.lado + 0.3 * Math.sin(t * 0.3 + Cm.a);
          if (si > 0) {   // la salida: del sitio al inicio del camino de salida y por él al mar, a golpes de cola
            const k1 = clamp(si / 0.2, 0, 1), k2 = clamp((si - 0.2) / 0.8, 0, 1), a0 = s.cS.en(0);
            if (k1 < 1) { const G = gol(k1, Cm.of), e = liso(0, 1, G.k);
              u = Cm.tu + (a0[0] - Cm.tu) * e; v = Cm.tv + (a0[1] - Cm.tv) * e; z = Cm.tz + (a0[2] - Cm.tz) * e;
              hd = giro(quieto, deCola(a0[0] - Cm.tu, a0[1] - Cm.tv), liso(0, 0.3, k1)); flex = flexG(G); }
            else { const G = gol(k2, Cm.of), q = s.cS.en(G.k); u = q[0]; v = q[1] + Cm.jv * 0.6; z = q[2] + Cm.jz; hd = deCola(q[3], q[4]); flex = flexG(G); }
            mov = 1;
          } else if (ei < 1) {   // la entrada: por el camino de la boca a las raíces, en grupo suelto y a golpes de cola
            const k1 = clamp(ei / 0.82, 0, 1), k2 = clamp((ei - 0.82) / 0.18, 0, 1), G = gol(k1, Cm.of), q = s.cE.en(G.k);
            const ou = q[0], ov = q[1] + Cm.jv * (1 - k2), oz = q[2] + Cm.jz * (1 - k2);
            u = ou + (Cm.tu - ou) * liso(0, 1, k2); v = ov + (Cm.tv - ov) * liso(0, 1, k2); z = oz + (Cm.tz - oz) * liso(0, 1, k2);
            hd = k2 > 0 ? giro(deCola(Cm.tu - ou, Cm.tv - ov), quieto, liso(0.4, 1, k2)) : deCola(q[3], q[4]);
            flex = flexG(G) * (1 - liso(0, 0.5, k2)); mov = 1 - liso(0.5, 1, k2);
          } else { u = Cm.tu + wan[0]; v = Cm.tv + wan[1]; z = Cm.tz + wan[2]; hd = quieto; mov = 0; }
          const fuera = liso(UR - 0.1, UR - 0.8, u);   // fuera del bloque (en el mar), no se ve
          const tam = (0.18 + (0.5 - 0.18) * cr) * s.M * s.ESC * fuera;
          Cm.mt.uniforms.uOp.value = 0.72 + 0.2 * cr;   // la poslarva, más transparente
          Cm.ab.rotation.set(0, 0, flex + (1 - mov) * 0.07 * Math.sin(t * 1.3 + Cm.a));   // el abdomen: el golpe de cola o, quieto, un vaivén
          if (tam < 1e-4) { Cm.g.visible = false; continue; }
          Cm.g.visible = true;
          const Q = E(u, v, z + 0.03 * Math.sin(t * 2.1 + Cm.a)); Cm.g.position.set(Q[0], Q[1], Q[2]);
          Cm.g.rotation.set(0, r + hd + 0.05 * Math.sin(t * 1.2 + Cm.a), 0.05 * Math.sin(t * 1.7 + Cm.a) - 0.25 * flex);
          Cm.g.scale.setScalar(tam);
        }
        // ---- la flecha del esquema: la de entrada acompaña la entrada; la de salida, la salida
        if (s.FLE.length) {
          const aE = liso(0.0, 0.06, f) * (1 - liso(0.4, 0.5, f)), aS = liso(0.66, 0.74, f) * (1 - liso(0.97, 1.0, f));
          [aE, aS].forEach((a, k) => { const F2 = s.FLE[k]; F2.cin.mat.uniforms.uAlfa.value = 0.7 * a; F2.matP.uniforms.uAlfa.value = a; F2.matP.visible = a > 0.01; F2.cin.mat.visible = a > 0.01; });
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
