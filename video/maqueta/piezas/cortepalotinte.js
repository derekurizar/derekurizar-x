// Pieza «cortepalotinte» (ficha: cortepalotinte.json; reglas: scripts/maqueta_tipos/cortepalotinte.py): un campamento de
// cortadores de palo de tinte (siglo XVIII, genérico) en la orilla de un río de la costa: barracas rústicas de paja, troncos
// rojizos apilados, hacheros que tumban un árbol bajo y troceado, troncos que se ruedan al agua y bajan con la corriente, y
// un cayuco. ESQUEMA: nada de esto afirma una forma, un material, un río ni una cifra (la referencia visual solo verificó un
// campamento provisional y rústico junto a un río, troncos apilados, barracas, hachas y una embarcación pequeña).
// Centrada en `lugar` (el centro del campamento) y orientada por `rumbo` (u: de la tierra al río; v: a su izquierda, aguas
// abajo hacia +v). La orilla del agua queda a UC m del lugar hacia `rumbo`. Todo en METROS × `tamano`. Sin texto, sin
// banderas, sin personas reales (muñecos sin rostro).
// - EL RÍO: agua turbia con manchas y vetas que bajan (función de t); la otra orilla con su monte.
// - EL CLARO: tierra pisoteada con astillas rojizas, matas de palo de tinte en los bordes y monte bajo detrás.
// - LAS BARRACAS: postes, paredes de varas amarradas, techo de paja a dos aguas en hileras, hamaca y baúl adentro.
// - EL FOGÓN: piedras, leña, llamas que tiemblan, humo que sube y se lo lleva el viento; bancos de tronco.
// - LA PILA: troncos rojizos (corteza oscura, corte rojo) en pirámide, otra pila chica y el rodadero de varas al agua.
// - LOS CORTADORES: hacheros que alternan golpes al pie del árbol (salen astillas); el árbol cae en `arbol_cae_s`; luego
//   lo trocean en el suelo; dos empujan un tronco que rueda por el rodadero al agua; uno junto al fuego, uno que anda.
// - LOS TRONCOS EN EL RÍO: bajan con la corriente, se mecen y giran despacio. Un cayuco con su remero va y viene.
// - DE NOCHE (ES.noche): el fogón y una lámpara en cada barraca, con su charco de luz.
// Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin).
(function (MAQ) {
  const HA = 0.1, HB = 1.2, SL = 6, UT = 110, LV = 120, UO = 70, UC = 14, TAU = 2 * Math.PI;
  const fr = (x) => x - Math.floor(x);
  const suave = (f) => { f = Math.max(0, Math.min(1, f)); return f * f * (3 - 2 * f); };
  // la altura (m) a d metros de la línea del agua (d > 0: tierra adentro)
  const hOrilla = (d) => {
    if (d <= -1.5) return HA - 0.3;
    if (d <= 0) return HA - 0.3 + 0.35 * (d + 1.5) / 1.5;
    if (d <= 2) return HA + 0.05 + 0.15 * d / 2;
    if (d <= SL) { const s = (d - 2) / (SL - 2); return HA + 0.2 + (HB - HA - 0.2) * s * s * (3 - 2 * s); }
    return HB;
  };
  // el trazado (u, v en m; la orilla en u = 0, la tierra en u < 0)
  const FUEGO = [-16, 3];
  const BARR = [[-22, 9], [-23, -3], [-14.5, 12], [-27, 3]];
  const ARB = [-20, -12], FA = -0.35;                       // el árbol y hacia dónde cae (ángulo desde +u)
  const PILA = [-8.2, -11], PILA2 = [-10.5, 5], VR = -6.5;        // la pila, la pila chica y el rodadero (en v)
  const TROZO = [-14, -4.5];                              // el tronco en el suelo que trocea el tercer hachero
  const US = -7.4, UE = 1.6;                                // el tronco que rueda: de dónde sale y dónde cae al agua

  MAQ.PIEZAS.cortepalotinte = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const cTierraM = lin(COL.tierra_media), cTierraA = lin(COL.tierra_alta), cLuz = lin(COL.luces);
      const cRio = cTierraA.clone().lerp(cTierraM, 0.4).lerp(tonos.agua, 0.35).lerp(tonos.verde, 0.15).multiplyScalar(oscuro ? 0.72 : 0.86);
      const cRioH = cRio.clone().lerp(tonos.agua, 0.25).multiplyScalar(0.8), cRioB = cRio.clone().lerp(cTierraM, 0.35);
      const cVeta = tonos.arena.clone().lerp(tonos.muro, 0.4);
      const cLodo = cTierraM.clone().lerp(tonos.arena, 0.3).multiplyScalar(0.82), cLodoM = cLodo.clone().multiplyScalar(0.7).lerp(cRio, 0.2);
      const cTierra = tonos.calle.clone().lerp(tonos.arena, 0.4).lerp(cTierraM, 0.3), cTierraO = cTierra.clone().multiplyScalar(0.8);
      const cPasto = tonos.campo.clone().lerp(tonos.verde, 0.45), cPasto2 = tonos.campo2.clone().lerp(tonos.verde, 0.25);
      const cZacate = tonos.verde.clone().lerp(tonos.arena, 0.3), cZacateP = tonos.arena.clone().lerp(tonos.verde, 0.3);
      const cHoja = tonos.verde.clone().multiplyScalar(0.7), cHoja2 = tonos.verde.clone().lerp(cTierraM, 0.25).multiplyScalar(0.78), cMata = tonos.verde.clone().multiplyScalar(0.58);
      const cCorteza = cTierraA.clone().lerp(tonos.mal, 0.3).lerp(tonos.asfalto, 0.25).multiplyScalar(0.72);
      const cCorte = tonos.mal.clone().lerp(cTierraA, 0.25).lerp(tonos.arena, 0.2), cCorteC = cCorte.clone().lerp(tonos.arena, 0.35);
      const cAstilla = cCorte.clone().lerp(tonos.arena, 0.3);
      const cPalo = cTierraA.clone().lerp(tonos.arena, 0.3).multiplyScalar(0.72), cPaloO = cPalo.clone().multiplyScalar(0.7);
      const cPaja = tonos.arena.clone().lerp(cTierraA, 0.45).lerp(tonos.medio, 0.12).multiplyScalar(0.95), cPajaO = cPaja.clone().multiplyScalar(0.72);
      const cSoga = tonos.arena.clone().lerp(cTierraA, 0.4).multiplyScalar(0.85);
      const cPiedra = tonos.arena.clone().lerp(tonos.asfalto, 0.45), cCeniza = tonos.asfalto.clone().lerp(tonos.muro, 0.3).multiplyScalar(0.6);
      const cMetal = tonos.asfalto.clone().lerp(tonos.muro, 0.35).multiplyScalar(oscuro ? 0.9 : 0.6), cFilo = cMetal.clone().lerp(tonos.muro, 0.5);
      const cTela = tonos.arena.clone().lerp(tonos.muro, 0.4), cBaul = cTierraA.clone().lerp(tonos.asfalto, 0.35).multiplyScalar(0.8);
      const cHumo = tonos.muro.clone().lerp(tonos.asfalto, 0.35).multiplyScalar(oscuro ? 0.5 : 0.92);
      const cLlama = cLuz.clone().lerp(tonos.medio, 0.45), cLlama2 = tonos.mal.clone().lerp(cLuz, 0.4);
      const cPiel = cTierraA.clone().lerp(tonos.arena, 0.35).multiplyScalar(0.8), cPelo = tonos.asfalto.clone().multiplyScalar(0.4);
      const camisas = [tonos.arena.clone().lerp(tonos.muro, 0.45), tonos.secundario.clone().lerp(tonos.muro, 0.3), cTierraA.clone().lerp(tonos.muro, 0.35),
        tonos.medio.clone().lerp(tonos.muro, 0.45), tonos.muro.clone().multiplyScalar(0.85), tonos.bien.clone().lerp(tonos.muro, 0.45)];
      const cPantalon = tonos.asfalto.clone().lerp(cTierraA, 0.3).multiplyScalar(0.8);
      const OCT = [new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array, new THREE.OctahedronGeometry(1, 1).toNonIndexed().attributes.position.array];

      // ---- caras con la luz horneada (4 puntos; ref = hacia dónde es «afuera»)
      const cara = (acc, P, col, ref) => {
        const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
        if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
        for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
        acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
      };
      const bx = (acc, X, x0, x1, y0, y1, z0, z1, col, op = {}) => {
        const C = X((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
        const F = [[[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]],
          [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]],
          [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]];
        F.forEach((q, k) => {
          if (k === 5 && !op.fondo) return;
          const V = q.map((a) => X(a[0], a[1], a[2])), m = [0, 1, 2].map((j) => (V[0][j] + V[1][j] + V[2][j] + V[3][j]) / 4 - C[j]);
          cara(acc, V, k === 0 && op.tope ? op.tope : col, m);
        });
      };
      // un cilindro entre A y B (radio r, o [rA, rB]); tapas con su color (o null)
      const tubo = (acc, A, B, r, seg, col, tapaB, tapaA) => {
        const rA = Array.isArray(r) ? r[0] : r, rB = Array.isArray(r) ? r[1] : r;
        const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
        let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
        const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
        const o = (t, rr) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
        for (let i = 0; i < seg; i++) {
          const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg;
          const c = col.clone ? col : col(i);
          cara(acc, [S(A, o(t0, rA)), S(A, o(t1, rA)), S(B, o(t1, rB)), S(B, o(t0, rB))], c, o((t0 + t1) / 2, 1));
          if (tapaB) cara(acc, [S(B, o(t0, rB)), S(B, o(t1, rB)), B, B], tapaB, a);
          if (tapaA) cara(acc, [S(A, o(t0, rA)), S(A, o(t1, rA)), A, A], tapaA, a.map((x) => -x));
        }
      };
      const gema = (acc, P, rx, ry, rz, rot, col, fino) => {
        const oct = OCT[fino ? 1 : 0], cr = Math.cos(rot), sr = Math.sin(rot), c = new THREE.Color();
        for (let i = 0; i < oct.length; i += 9) {
          const v = [];
          for (let j = 0; j < 9; j += 3) { const x = oct[i + j] * rx, y = oct[i + j + 1] * ry, z = oct[i + j + 2] * rz; v.push([P[0] + x * cr - z * sr, P[1] + y, P[2] + x * sr + z * cr]); }
          const e1 = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; c.copy(col).multiplyScalar(sombra(nx / n, Math.abs(ny / n), nz / n));
          const q = acc.pos.length / 3;
          for (const w of v) { acc.pos.push(w[0], w[1], w[2]); acc.col.push(c.r, c.g, c.b); }
          acc.idx.push(q, q + 1, q + 2);
        }
      };
      const nueva = () => malla.nueva();
      const XL = (x, y, z) => [x, y, z];

      // ---- un tronco suelto (a lo largo de x local, centrado): corteza con vetas, corte rojo con su anillo claro
      const geoTronco = (L, R, k) => {
        const a = nueva(), seg = 12;
        const col = (i) => cCorteza.clone().multiplyScalar(0.82 + 0.3 * hash(k * 31 + i, 7));
        tubo(a, [-L / 2, 0, 0], [L / 2, 0, 0], [R * 1.04, R * 0.94], seg, col, cCorte, cCorte);
        for (const s of [-1, 1]) {   // el corazón más claro en cada corte
          const x = s * (L / 2 + 0.004) * (s > 0 ? 1 : 1.0), rr = s > 0 ? R * 0.94 : R * 1.04;
          tubo(a, [x, 0, 0], [x + s * 0.003, 0, 0], [rr * 0.55, rr * 0.55], seg, cCorteC, cCorteC, null);
        }
        // un nudo / rama cortada
        gema(a, [L * (hash(k, 8) - 0.5) * 0.6, R * 0.9, 0], R * 0.35, R * 0.35, R * 0.35, k, cCorteza, false);
        return malla.geometria(a);
      };
      const LOGS = [[3.4, 0.17, 1], [3.9, 0.2, 2], [4.4, 0.23, 3]].map(([L, R, k]) => ({ L, R, geo: geoTronco(L, R, k) }));

      // ---- el hachero: muñeco sin rostro con hacha (grupos: piernas, torso → brazos con el hacha), en metros
      const geoHachero = (cam) => {
        const pie = nueva(), torso = nueva(), brazos = nueva();
        bx(pie, XL, -0.09, 0.09, -0.88, 0, -0.08, 0.08, cPantalon);
        bx(pie, XL, -0.09, 0.16, -0.9, -0.82, -0.085, 0.085, cPelo);
        bx(torso, XL, -0.13, 0.13, -0.06, 0.52, -0.2, 0.2, cam, { tope: cam.clone().multiplyScalar(1.05) });
        bx(torso, XL, -0.14, 0.14, -0.08, 0.04, -0.21, 0.21, cPantalon);
        tubo(torso, [0, 0.52, 0], [0, 0.6, 0], 0.05, 8, cPiel, null, null);
        gema(torso, [0, 0.72, 0], 0.12, 0.14, 0.12, 0, cPiel, true);
        gema(torso, [-0.02, 0.77, 0], 0.125, 0.1, 0.125, 0, cPelo, true);
        for (const z of [-0.2, 0.2]) {
          tubo(brazos, [0, 0, z], [0.48, -0.03, z * 0.2], [0.06, 0.05], 8, cam, null, cam);
          gema(brazos, [0.5, -0.03, z * 0.18], 0.055, 0.05, 0.05, 0, cPiel, false);
        }
        // el hacha: mango largo de palo y la cabeza de hierro (el filo hacia −y: hacia donde golpea)
        tubo(brazos, [0.38, -0.03, 0], [1.28, -0.03, 0], [0.024, 0.02], 8, cPalo, cPaloO, cPaloO);
        bx(brazos, XL, 1.16, 1.3, -0.09, 0.05, -0.022, 0.022, cMetal);
        bx(brazos, XL, 1.13, 1.33, -0.21, -0.09, -0.012, 0.012, cFilo);
        return { pie: malla.geometria(pie), torso: malla.geometria(torso), brazos: malla.geometria(brazos) };
      };
      // ---- el árbol de palo de tinte: bajo, torcido, copa en matas; el tocón aparte (lo de arriba es lo que cae)
      const geoArbol = (k) => {
        const a = nueva(), cT = cCorteza.clone().lerp(tonos.asfalto, 0.15);
        const P = [[0, 0, 0], [0.25, 2.2, 0.15], [-0.1, 4.0, -0.2], [0.3, 5.6, 0.1]];
        for (let i = 1; i < P.length; i++) tubo(a, P[i - 1], P[i], [0.2 - 0.04 * (i - 1), 0.16 - 0.04 * (i - 1)], 12, cT, null, i === 1 ? cCorte : null);
        const ramas = [[2.2, 0.8, 1.6, 0.3], [3.0, -1.1, 1.4, -0.8], [4.0, 1.0, 1.8, -0.4], [4.6, -0.8, 1.6, 0.9], [5.4, 0.2, 1.4, 1.2]];
        const copa = [];
        ramas.forEach(([h, dx, dy, dz], i) => {
          const B = [dx + 0.1, h + dy, dz]; tubo(a, [0.1, h, 0], B, [0.08, 0.04], 8, cT, null, null); copa.push(B);
        });
        copa.push([0.3, 6.4, 0.1]);
        copa.forEach((B, i) => { for (let c = 0; c < 4; c++) {
          const an = TAU * hash(k * 13 + i * 5 + c, 11), d = 0.6 * hash(k * 13 + i * 5 + c, 12), rr = 0.9 + 0.5 * hash(k * 13 + i * 5 + c, 13);
          gema(a, [B[0] + d * Math.cos(an), B[1] + 0.2 * c - 0.2, B[2] + d * Math.sin(an)], rr, rr * 0.7, rr, an, (c % 2 ? cHoja : cHoja2).clone().multiplyScalar(0.85 + 0.25 * hash(k + i * 7 + c, 14)), true);
        } });
        // la muesca del lado de la caída (cara cortada)
        bx(a, XL, 0.12, 0.22, 0.02, 0.3, -0.12, 0.12, cCorte);
        return malla.geometria(a);
      };
      const geoPuff = (() => { const a = nueva(); gema(a, [0, 0, 0], 1, 0.85, 1, 0, cHumo, true); return malla.geometria(a); })();
      const geoLlama = (() => { const a = nueva(); gema(a, [0, 0.5, 0], 0.22, 0.55, 0.22, 0, cLlama, false); gema(a, [0, 0.35, 0], 0.32, 0.38, 0.32, 0.6, cLlama2, false); return malla.geometria(a); })();
      const geoAstilla = (() => { const a = nueva(); bx(a, XL, -0.05, 0.05, -0.012, 0.012, -0.025, 0.025, cAstilla); return malla.geometria(a); })();

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const base0 = ctx.suelo ? ctx.suelo(p.x, p.y) : ctx.altura(p.x, p.y);
        const WR = p.ancho_rio_m, W2 = WR / 2;
        const W = (u, v) => [p.x + ((u + UC) * ux - v * uy) * M, p.y + ((u + UC) * uy + v * ux) * M];
        const E = (u, v, h) => { const [x, y] = W(u, v); return [x, base0 + h * M, -y]; };
        const XW = (x, y, z) => E(x, z, y);
        const H = (u) => (u < W2 ? hOrilla(-u) : hOrilla(u - WR));
        const yawDe = (du, dv) => { const dx = du * ux - dv * uy, dy = du * uy + dv * ux; return Math.atan2(dy, dx); };
        const dirW = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const quad = (acc, P4, col, ref) => cara(acc, P4.map(([u, v, h]) => E(u, v, h)), col, ref || [0, 1, 0]);
        const twu = (acc, u0, v0, h0, u1, v1, h1, rr, seg, col, tB, tA) => tubo(acc, E(u0, v0, h0), E(u1, v1, h1), Array.isArray(rr) ? rr.map((x) => x * M) : rr * M, seg, col, tB, tA);
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const losa = (acc, u0, u1, v0, v1, cu, cv, hf, colf) => {
          const nu = Math.max(1, Math.round((u1 - u0) / cu)), nv = Math.max(1, Math.round((v1 - v0) / cv)), l = sombra(0, 1, 0), q0 = acc.pos.length / 3;
          for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
            const uu = u0 + (u1 - u0) * i / nu, vv = v0 + (v1 - v0) * j / nv, P = E(uu, vv, hf(uu, vv)), c = colf(uu, vv);
            acc.pos.push(P[0], P[1], P[2]); acc.col.push(c.r * l, c.g * l, c.b * l);
          }
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = q0 + i * (nv + 1) + j, b = a + nv + 1; acc.idx.push(a, b, b + 1, a, b + 1, a + 1); }
        };
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const m = new THREE.Mesh(malla.geometria(acc), malla.material(op || {})); m.frustumCulled = false; m.renderOrder = orden || 3; scene.add(m); mats.push(m.material); return m; };
        const matMov = malla.material({}); mats.push(matMov);
        const mk = (geo, mat, ord) => { const m = new THREE.Mesh(geo, mat || matMov); m.frustumCulled = false; m.renderOrder = ord || 4; m.scale.setScalar(M); scene.add(m); return m; };
        const NC = clamp(p.cortadores | 0, 2, 8), NT = clamp(p.troncos_rio | 0, 0, 12), NBR = clamp(p.barracas | 0, 0, 4);
        const t0 = typeof p.arbol_cae_s === "number" && p.arbol_cae_s >= 0 ? p.arbol_cae_s : null;
        // el claro: una mancha irregular de tierra pisoteada
        const claro = (u, v) => { const du = (u + 15) / 12, dv = (v - 0) / 17; return Math.hypot(du, dv) + 0.25 * (ruido(u, v, 7, 3) - 0.5); };
        const enClaro = (u, v) => claro(u, v) < 1 && u < -2.5;
        const suelo = nueva(), agua = nueva(), solido = nueva(), plantas = nueva(), pasto = nueva();

        // ================= el río y las dos orillas
        losa(agua, -1.5, WR + 1.5, -LV, LV, 2.5, 5, () => HA, (u, v) => {
          const f = clamp(1 - Math.abs(u - W2) / W2, 0, 1), um = u + 4 * Math.sin(v / 31 + 1.3) + 2 * Math.sin(v / 11);
          return cRioB.clone().lerp(cRio, clamp(f * 3, 0, 1)).lerp(cRioH, clamp(f - 0.4, 0, 1) * 1.2).multiplyScalar(0.92 + 0.12 * ruido(um, v * 0.35, 18, 4));
        });
        for (const s of [-1, 1]) {   // las rampas de lodo
          const u0 = s < 0 ? -SL : WR - 1.6, u1 = s < 0 ? 1.6 : WR + SL;
          losa(suelo, u0, u1, -LV, LV, 0.75, 3, (u) => H(u), (u, v) => {
            const d = s < 0 ? -u : u - WR, n = ruido(u, v, 5, 5 + s);
            return cLodoM.clone().lerp(cLodo, clamp((d + 0.3) / 2.5, 0, 1)).lerp(cPasto, clamp((d - 4) / 2, 0, 1) * 0.6).multiplyScalar(0.9 + 0.14 * n);
          });
        }
        // la tierra del campamento (claro de tierra con su borde de pasto) y la otra orilla
        losa(suelo, -UT, -SL, -LV, LV, 2, 3, () => HB, (u, v) => {
          const c = claro(u, v), n = ruido(u, v, 3, 9), past = cPasto.clone().lerp(cPasto2, ruido(u, v, 30, 8));
          return cTierra.clone().lerp(cTierraO, n * 0.5).lerp(past, clamp((c - 0.85) / 0.3, 0, 1)).multiplyScalar(0.9 + 0.12 * ruido(u, v, 9, 10));
        });
        losa(suelo, WR + SL, WR + UO, -LV, LV, 4, 6, () => HB, (u, v) => cPasto.clone().lerp(cPasto2, ruido(u, v, 25, 11)).multiplyScalar(0.85 + 0.12 * ruido(u, v, 8, 12)));
        // el faldón de la tierra (para que no flote en los bordes)
        for (const [u0, u1, um] of [[-UT, -SL, -1], [WR + SL, WR + UO, 1]]) {
          for (const v of [-LV, LV]) quad(suelo, [[u0, v, 0], [u1, v, 0], [u1, v, HB], [u0, v, HB]], cTierraM.clone().multiplyScalar(0.7), [0, 0, 0]);
          const ue = um < 0 ? u0 : u1; quad(suelo, [[ue, -LV, 0], [ue, LV, 0], [ue, LV, HB], [ue, -LV, HB]], cTierraM.clone().multiplyScalar(0.7), [0, 0, 0]);
        }
        // huellas y astillas rojizas en el claro (más junto a la pila, el árbol y el trozo)
        for (let i = 0; i < 520; i++) {
          const zona = i % 4, cen = zona === 0 ? PILA : zona === 1 ? ARB : zona === 2 ? TROZO : [-15, 0], R = zona === 3 ? 11 : 4.5;
          const a = TAU * hz(i, 20), d = R * Math.sqrt(hz(i, 21)), u = cen[0] + d * Math.cos(a), v = cen[1] + d * Math.sin(a);
          if (u > -SL - 0.5) continue;
          const an = TAU * hz(i, 22), l = zona === 3 ? 0.14 : 0.07 + 0.06 * hz(i, 23), w = zona === 3 ? 0.06 : 0.03, c = Math.cos(an), s = Math.sin(an), h = HB + 0.02;
          const col = zona === 3 ? cTierraO.clone().multiplyScalar(0.85) : cAstilla.clone().multiplyScalar(0.8 + 0.35 * hz(i, 24));
          quad(suelo, [[u - c * l - s * w, v - s * l + c * w, h], [u + c * l - s * w, v + s * l + c * w, h], [u + c * l + s * w, v + s * l - c * w, h], [u - c * l + s * w, v - s * l - c * w, h]], col);
        }
        // piedras y palos varados en las orillas
        for (const s of [-1, 1]) {
          for (let i = 0; i < 40; i++) {
            const d = -0.4 + 5 * hz(i, 30 + s), v = (hz(i, 31 + s) - 0.5) * 2 * 100, u = s < 0 ? -d : WR + d, rr = 0.15 + 0.3 * hz(i, 32);
            if (s < 0 && Math.abs(v - VR) < 3) continue;
            gema(solido, E(u, v, H(u) + rr * 0.3), rr * M, rr * 0.5 * M, rr * 0.8 * M, TAU * hz(i, 33), cPiedra.clone().multiplyScalar(0.8 + 0.3 * hz(i, 34)));
          }
        }

        // ================= el monte: matas de palo de tinte (árboles bajos en matas), zacate y árboles altos atrás
        const mata = (acc, u, v, h, R, k) => { const nc = 2 + Math.floor(2 * hz(k, 70));
          for (let c = 0; c < nc; c++) { const a = TAU * hz(k * 7 + c, 71), dd = R * 0.5 * hz(k * 7 + c, 72), rr = R * (0.6 + 0.4 * hz(k * 7 + c, 73));
            gema(acc, E(u + dd * Math.cos(a), v + dd * Math.sin(a), h + rr * 0.55), rr * M, rr * 0.75 * M, rr * M, hz(k * 7 + c, 74) * TAU, (hz(k, 75) < 0.5 ? cMata : cHoja2).clone().multiplyScalar(0.8 + 0.3 * hz(k * 7 + c, 76)), R > 1.2); } };
        const arbol = (u, v, h0, alto, k, torcido) => {
          const ru = torcido ? 0.6 * (hz(k, 77) - 0.5) : 0, rv = torcido ? 0.6 * (hz(k, 78) - 0.5) : 0;
          twu(plantas, u, v, h0, u + ru, v + rv, h0 + alto * 0.55, [0.05 * alto * 0.5 + 0.08, 0.03 * alto * 0.5 + 0.06], 7, cCorteza, null, null);
          const nc = 2 + Math.floor(3 * hz(k, 80));
          for (let c = 0; c < nc; c++) { const a = TAU * hz(k * 5 + c, 81), dd = alto * 0.16 * hz(k * 5 + c, 82), rr = alto * (0.22 + 0.1 * hz(k * 5 + c, 83));
            gema(plantas, E(u + ru + dd * Math.cos(a), v + rv + dd * Math.sin(a), h0 + alto * (0.62 + 0.14 * hz(k * 5 + c, 84))), rr * M, rr * 0.7 * M, rr * M, hz(k * 5 + c, 85) * TAU, (hz(k, 86) < 0.5 ? cHoja : cHoja2).clone().multiplyScalar(0.8 + 0.3 * hz(k * 5 + c, 87)), true); }
        };
        const manojo = (u, v, h0, alto, nb, k, cb, ct) => {
          for (let b = 0; b < nb; b++) {
            const a = TAU * hz(k * 13 + b, 90), dd = 0.3 * hz(k * 13 + b, 91), uu = u + dd * Math.cos(a), vv = v + dd * Math.sin(a);
            const inc = 0.3 * alto * hz(k * 13 + b, 92), ia = TAU * hz(k * 13 + b, 93), hh = alto * (0.65 + 0.4 * hz(k * 13 + b, 94)), w = 0.05;
            const tu = uu + inc * Math.cos(ia), tv = vv + inc * Math.sin(ia), c0 = cb.clone().multiplyScalar(0.8 + 0.25 * hz(k * 13 + b, 95));
            const P = [E(uu - w * Math.sin(ia), vv + w * Math.cos(ia), h0), E(uu + w * Math.sin(ia), vv - w * Math.cos(ia), h0), E(tu, tv, h0 + hh)];
            const q = pasto.pos.length / 3;
            for (let j = 0; j < 3; j++) { const c = j < 2 ? c0 : ct; pasto.pos.push(P[j][0], P[j][1], P[j][2]); pasto.col.push(c.r * 0.92, c.g * 0.92, c.b * 0.92); }
            pasto.idx.push(q, q + 1, q + 2);
          }
        };
        const libreCamp = (u, v) => claro(u, v) > 1.05 && !(Math.abs(v - VR) < 3 && u > -12);
        // zacate y cañas en las dos orillas y en el borde del claro
        for (let i = 0; i < 520; i++) {
          const lado = i % 3, d = lado === 2 ? 9 * hz(i, 100) : 6 * hz(i, 100), v = (hz(i, 101) - 0.5) * 2 * 110;
          const u = lado === 0 ? -0.4 - d : lado === 1 ? WR + 0.4 + d : -SL - 2 - 40 * hz(i, 102);
          if (u < 0 && !libreCamp(u, v)) continue;
          const cana = d < 2 && hz(i, 103) < 0.5;
          manojo(u, v, Math.max(H(u), HA), cana ? 1.8 + 1.2 * hz(i, 104) : 0.5 + 0.5 * hz(i, 104), cana ? 8 : 6, i, cana ? cHoja2 : cZacate, cana ? cZacateP : cZacateP);
        }
        // las matas de palo de tinte (árboles bajos, torcidos, en grupos) alrededor del claro
        for (let i = 0; i < 150; i++) {
          const a = TAU * hz(i, 110), R = 1.08 + 0.7 * hz(i, 111), u = -15 + 12 * R * Math.cos(a), v = 17 * R * Math.sin(a);
          if (u > -SL - 1 || !libreCamp(u, v)) continue;
          if (hz(i, 112) < 0.55) arbol(u, v, HB, 4 + 3 * hz(i, 113), 2000 + i, true); else mata(plantas, u, v, HB, 0.9 + 1.0 * hz(i, 114), 500 + i);
        }
        // el monte de atrás: más árboles y matas a lo largo de toda la tierra
        for (let i = 0; i < 150; i++) {
          const u = -SL - 4 - (UT - SL - 8) * hz(i, 120), v = (hz(i, 121) - 0.5) * 2 * (LV - 6);
          if (!libreCamp(u, v) || claro(u, v) < 1.5) continue;
          if (hz(i, 122) < 0.6) arbol(u, v, HB, 6 + 7 * hz(i, 123), 3000 + i, hz(i, 124) < 0.5); else mata(plantas, u, v, HB, 1.3 + 1.3 * hz(i, 125), 900 + i);
        }
        // la otra orilla: monte tupido
        for (let i = 0; i < 160; i++) {
          const u = WR + SL + 1 + (UO - SL - 4) * Math.pow(hz(i, 130), 0.8), v = (hz(i, 131) - 0.5) * 2 * (LV - 6);
          if (hz(i, 132) < 0.55) arbol(u, v, HB, 6 + 8 * hz(i, 133), 4000 + i, hz(i, 134) < 0.5); else mata(plantas, u, v, HB, 1.4 + 1.4 * hz(i, 135), 1300 + i);
        }

        // ================= las barracas (postes, paredes de varas, techo de paja a dos aguas en hileras)
        const luces = [];
        const barraca = (cu, cv, k) => {
          const fu = FUEGO[0] - cu, fv = FUEGO[1] - cv, fl = Math.hypot(fu, fv) || 1, au = fu / fl, av = fv / fl;   // el frente mira al fogón
          const bu = -av, bv = au;   // a lo largo
          const L2 = 2.5 + 0.3 * hz(k, 140), D2 = 1.8 + 0.2 * hz(k, 141), HP = 1.9, HC = 3.5 + 0.3 * hz(k, 142), VO = 0.55;
          const P = (a, b) => [cu + au * a + bu * b, cv + av * a + bv * b];   // a: hacia el frente, b: a lo largo
          const pt = (a, b, h) => { const [u, v] = P(a, b); return [u, v, h]; };
          // el piso apisonado bajo el techo
          { const c = cTierraO.clone().multiplyScalar(0.85); quad(suelo, [pt(-D2 - 0.4, -L2 - 0.4, HB + 0.015), pt(D2 + 0.4, -L2 - 0.4, HB + 0.015), pt(D2 + 0.4, L2 + 0.4, HB + 0.015), pt(-D2 - 0.4, L2 + 0.4, HB + 0.015)], c); }
          // los postes de las esquinas, el de en medio y los dos horcones de la cumbrera
          for (const [a, b] of [[-D2, -L2], [-D2, L2], [D2, -L2], [D2, L2], [D2, 0], [-D2, 0]]) { const [u, v] = P(a, b); twu(solido, u, v, HB, u, v, HB + HP + 0.1, [0.09, 0.075], 8, cPalo, cPaloO, null); }
          for (const b of [-L2, L2]) { const [u, v] = P(0, b); twu(solido, u, v, HB, u, v, HC, [0.09, 0.07], 8, cPalo, cPaloO, null); }
          // las soleras y la cumbrera
          for (const a of [-D2, D2]) { const [u0, v0] = P(a, -L2 - 0.2), [u1, v1] = P(a, L2 + 0.2); twu(solido, u0, v0, HB + HP, u1, v1, HB + HP, 0.06, 6, cPaloO, cPaloO, cPaloO); }
          { const [u0, v0] = P(0, -L2 - VO), [u1, v1] = P(0, L2 + VO); twu(solido, u0, v0, HC, u1, v1, HC, 0.07, 6, cPaloO, cPaloO, cPaloO); }
          // las paredes de varas (atrás y a los lados; el frente abierto), con dos amarres de soga
          const pared = (a0, b0, a1, b1) => {
            const L = Math.hypot(a1 - a0, b1 - b0), n = Math.floor(L / 0.16);
            for (let i = 0; i <= n; i++) {
              const f = i / n, a = a0 + (a1 - a0) * f, b = b0 + (b1 - b0) * f, [u, v] = P(a, b), hh = HB + HP - 0.05 - 0.15 * hz(k * 97 + i, 143);
              twu(solido, u, v, HB, u, v, hh, 0.045, 5, cPalo.clone().multiplyScalar(0.78 + 0.3 * hz(k * 97 + i, 144)), cPaloO, null);
            }
            for (const h of [HB + 0.5, HB + 1.45]) { const [u0, v0] = P(a0, b0), [u1, v1] = P(a1, b1); twu(solido, u0, v0, h, u1, v1, h, 0.03, 5, cSoga, null, null); }
          };
          pared(-D2, -L2, -D2, L2); pared(-D2, -L2, D2 * 0.2, -L2); pared(-D2, L2, D2 * 0.2, L2);
          // el techo: en cada agua, 5 hileras de paja que se traslapan, cada una en tramos de tono y borde desigual
          for (const s of [-1, 1]) {
            const NH = 5, aE = s * (D2 + 0.65), hE = HB + HP - 0.2;
            for (let i = 0; i < NH; i++) {
              const f0 = i / NH, f1 = Math.min(1, (i + 1.35) / NH);
              const a0 = aE + (0 - aE) * f0, h0 = hE + (HC - hE) * f0, a1 = aE + (0 - aE) * f1, h1 = hE + (HC - hE) * f1 + 0.04;
              const NS = 8;
              for (let j = 0; j < NS; j++) {
                const b0 = -L2 - VO + (2 * (L2 + VO)) * j / NS, b1 = -L2 - VO + (2 * (L2 + VO)) * (j + 1) / NS;
                const cc = cPaja.clone().multiplyScalar(0.82 + 0.26 * hz(k * 131 + i * 17 + j, 145)), dl = 0.12 * hz(k * 131 + i * 17 + j, 146);
                const A0 = pt(a0 + s * dl, b0, h0 - dl * 0.6), A1 = pt(a0 + s * dl, b1, h0 - dl * 0.6), B1 = pt(a1, b1, h1), B0 = pt(a1, b0, h1);
                quad(solido, [A0, A1, B1, B0], cc, [0, 1, 0]);
                // el canto de la hilera (el grosor de la paja que cuelga)
                quad(solido, [A0, A1, [A1[0], A1[1], A1[2] - 0.14], [A0[0], A0[1], A0[2] - 0.14]], cPajaO.clone().multiplyScalar(0.9 + 0.2 * hz(k * 131 + i * 17 + j, 147)), [s * au, s * av, 0]);
              }
            }
            // el lomo de paja en la cumbrera
          }
          { const [u0, v0] = P(0, -L2 - VO), [u1, v1] = P(0, L2 + VO); twu(solido, u0, v0, HC + 0.05, u1, v1, HC + 0.05, 0.16, 8, cPajaO, cPajaO, cPajaO); }
          // los hastiales (triángulos de paja en las puntas)
          for (const b of [-L2 - 0.05, L2 + 0.05]) quad(solido, [pt(-D2 - 0.1, b, HB + HP), pt(D2 + 0.1, b, HB + HP), pt(0, b, HC), pt(0, b, HC)], cPajaO, [bu * Math.sign(b), bv * Math.sign(b), 0]);
          // adentro: una hamaca entre dos postes, un baúl, un bulto de tela y la lámpara
          { const [ua, va] = P(-D2 + 0.1, -L2 + 0.1), [ub, vb] = P(D2 * 0.2, L2 - 0.4), N = 10, cH = cTela.clone().multiplyScalar(0.95);
            for (let i = 0; i < N; i++) {
              const f0 = i / N, f1 = (i + 1) / N, s0 = HB + 1.45 - 0.7 * Math.sin(Math.PI * f0), s1 = HB + 1.45 - 0.7 * Math.sin(Math.PI * f1);
              const w0 = 0.12 + 0.35 * Math.sin(Math.PI * f0), w1 = 0.12 + 0.35 * Math.sin(Math.PI * f1), du = ub - ua, dv = vb - va, l = Math.hypot(du, dv) || 1, nu = -dv / l, nv = du / l;
              const p0 = [ua + du * f0, va + dv * f0], p1 = [ua + du * f1, va + dv * f1];
              quad(solido, [[p0[0] - nu * w0, p0[1] - nv * w0, s0 + 0.08 * Math.sin(Math.PI * f0)], [p1[0] - nu * w1, p1[1] - nv * w1, s1 + 0.08 * Math.sin(Math.PI * f1)], [p1[0] + nu * w1, p1[1] + nv * w1, s1 + 0.08 * Math.sin(Math.PI * f1)], [p0[0] + nu * w0, p0[1] + nv * w0, s0 + 0.08 * Math.sin(Math.PI * f0)]], cH);
            } }
          { const [u, v] = P(-D2 + 0.5, L2 - 0.7); bx(solido, XW, u - 0.4, u + 0.4, HB, HB + 0.5, v - 0.3, v + 0.3, cBaul, { tope: cBaul.clone().multiplyScalar(1.15) }); }
          { const [u, v] = P(-D2 + 0.6, -L2 + 0.9); gema(solido, E(u, v, HB + 0.3), 0.45 * M, 0.3 * M, 0.35 * M, k, cTela.clone().lerp(cTierraA, 0.3), true); }
          { const [u, v] = P(0.2, 0); twu(solido, u, v, HC - 0.05, u, v, HB + HP - 0.15, 0.01, 4, cSoga, null, null); bx(solido, XW, u - 0.09, u + 0.09, HB + HP - 0.38, HB + HP - 0.15, v - 0.09, v + 0.09, cMetal); luces.push([u, v, HB + HP - 0.3, 0.75, 1.6]); }
        };
        for (let i = 0; i < NBR; i++) barraca(BARR[i][0], BARR[i][1], i + 1);

        // ================= el fogón: piedras, ceniza, leña; bancos de tronco alrededor
        { const [fu, fv] = FUEGO;
          for (let i = 0; i < 12; i++) { const a = TAU * i / 12, rr = 0.75 + 0.08 * hz(i, 150); gema(solido, E(fu + rr * Math.cos(a), fv + rr * Math.sin(a), HB + 0.1), 0.2 * M, 0.16 * M, 0.17 * M, a, cPiedra.clone().multiplyScalar(0.75 + 0.3 * hz(i, 151))); }
          { const q = suelo.pos.length / 3, l = sombra(0, 1, 0), C0 = E(fu, fv, HB + 0.03); suelo.pos.push(...C0); suelo.col.push(cCeniza.r * l, cCeniza.g * l, cCeniza.b * l);
            for (let i = 0; i < 14; i++) { const a = TAU * i / 14, Pk = E(fu + 0.7 * Math.cos(a), fv + 0.7 * Math.sin(a), HB + 0.03); suelo.pos.push(...Pk); suelo.col.push(cCeniza.r * l, cCeniza.g * l, cCeniza.b * l); }
            for (let i = 0; i < 14; i++) suelo.idx.push(q, q + 1 + i, q + 1 + ((i + 1) % 14)); }
          for (let i = 0; i < 4; i++) { const a = TAU * i / 4 + 0.4; twu(solido, fu + 0.6 * Math.cos(a), fv + 0.6 * Math.sin(a), HB + 0.08, fu + 0.08 * Math.cos(a), fv + 0.08 * Math.sin(a), HB + 0.3, 0.07, 7, cCorteza, cCeniza, cCorte); }
          // dos bancos de tronco y la olla colgada de un trípode de palos
          for (const [bu, bv, ang] of [[0, 2.5, 0], [-2.4, -0.4, 1.4]]) { const c = Math.cos(ang), s = Math.sin(ang);
            twu(solido, fu + bu - 1.0 * c, fv + bv - 1.0 * s, HB + 0.22, fu + bu + 1.0 * c, fv + bv + 1.0 * s, HB + 0.22, 0.22, 12, cCorteza, cCorte, cCorte); }
          for (let i = 0; i < 3; i++) { const a = TAU * i / 3 + 0.3; twu(solido, fu + 1.0 * Math.cos(a), fv + 1.0 * Math.sin(a), HB, fu, fv, HB + 1.7, 0.035, 5, cPalo, null, null); }
          twu(solido, fu, fv, HB + 1.7, fu, fv, HB + 1.0, 0.006, 4, cMetal, null, null);
          twu(solido, fu, fv, HB + 0.72, fu, fv, HB + 1.0, [0.2, 0.24], 12, cMetal, cCeniza, cMetal);
          luces.push([fu, fv, HB + 0.5, 1.0, 3.2]);
        }

        // ================= la pila de troncos rojizos (pirámide), la pila chica y el rodadero al agua
        const fijos = nueva();
        const pila = (cu, cv, filas, k0) => { let k = k0;
          for (let f = 0; f < filas.length; f++) {
            const n = filas[f], R = 0.2, h = HB + R + f * R * 1.72;
            for (let i = 0; i < n; i++) {
              const u = cu + (i - (n - 1) / 2) * 2 * R * 1.02, L = 3.4 + 0.9 * hz(k, 161), dv = 0.25 * (hz(k, 162) - 0.5), rr = R * (0.88 + 0.2 * hz(k, 163));
              const col = (j) => cCorteza.clone().multiplyScalar(0.78 + 0.34 * hz(k * 31 + j, 160));
              twu(fijos, u, cv - L / 2 + dv, h, u, cv + L / 2 + dv, h, rr, 12, col, cCorte.clone().multiplyScalar(0.92 + 0.15 * hz(k, 164)), cCorte.clone().multiplyScalar(0.92 + 0.15 * hz(k, 165)));
              twu(fijos, u, cv + L / 2 + dv + 0.004, h, u, cv + L / 2 + dv + 0.008, h, rr * 0.5, 12, cCorteC, cCorteC, null);
              k++;
            }
          }
          // los calzos de palo que sostienen la pila
          for (const s of [-1, 1]) { const u0 = cu - filas[0] * 0.22 - 0.2, u1 = cu + filas[0] * 0.22 + 0.2; twu(fijos, u0, cv + s * 1.1, HB + 0.06, u1, cv + s * 1.1, HB + 0.06, 0.07, 6, cPaloO, cPaloO, cPaloO); }
        };
        pila(PILA[0], PILA[1], [6, 5, 4, 3, 2, 1], 10);
        pila(PILA2[0], PILA2[1], [4, 3, 2], 60);
        // el rodadero: dos varas largas de la pila al agua, sobre la rampa
        for (const s of [-1, 1]) {
          const N = 8, pts = [];
          for (let i = 0; i <= N; i++) { const u = -SL - 1.5 + (SL + 2.3) * i / N; pts.push([u, VR + s * 1.3, H(u) + 0.08]); }
          for (let i = 1; i < pts.length; i++) twu(fijos, pts[i - 1][0], pts[i - 1][1], pts[i - 1][2], pts[i][0], pts[i][1], pts[i][2], 0.08, 7, cPalo, i === pts.length - 1 ? cPaloO : null, i === 1 ? cPaloO : null);
        }
        // el tronco en el suelo que trocea el tercer hachero, y dos hachas recostadas en la pila
        { const L = 5.2; twu(fijos, TROZO[0], TROZO[1] - L / 2, HB + 0.22, TROZO[0], TROZO[1] + L / 2, HB + 0.22, [0.23, 0.2], 12, (i) => cCorteza.clone().multiplyScalar(0.8 + 0.3 * hz(i, 166)), cCorte, cCorte);
          bx(fijos, XW, TROZO[0] - 0.12, TROZO[0] + 0.12, HB + 0.3, HB + 0.44, TROZO[1] - 0.15, TROZO[1] + 0.15, cCorte); }
        for (const dv of [-1.6, 1.4]) { const u = PILA[0] - 1.6, v = PILA[1] + dv; twu(fijos, u, v, HB, u + 0.35, v, HB + 0.85, 0.022, 6, cPalo, null, null); bx(fijos, XW, u + 0.3, u + 0.42, HB + 0.72, HB + 0.9, v - 0.02, v + 0.02, cMetal); }
        // el tocón del árbol que se tumba
        twu(fijos, ARB[0], ARB[1], HB, ARB[0], ARB[1], HB + 0.55, [0.24, 0.21], 12, cCorteza, t0 === null ? cCorteza : cCorte, null);
        for (let i = 0; i < 5; i++) { const a = TAU * i / 5 + 0.3; twu(fijos, ARB[0], ARB[1], HB + 0.05, ARB[0] + 0.6 * Math.cos(a), ARB[1] + 0.6 * Math.sin(a), HB + 0.02, [0.06, 0.03], 5, cCorteza, null, null); }

        poner(agua, { desfase: 1 }, 1);
        poner(suelo, { desfase: 2 }, 2);
        poner(solido, {}, 3);
        poner(fijos, {}, 3);
        poner(plantas, {}, 3);
        poner(pasto, {}, 3);

        // ================= la corriente: vetas que bajan (cada una una cinta corta y curva)
        const ND = 70, NSV = 6, NVV = (NSV + 1) * 2, gD = new THREE.BufferGeometry(), posD = new Float32Array(ND * NVV * 3), colD = new Float32Array(ND * NVV * 3), idxD = [], VET = [];
        for (let i = 0; i < ND; i++) {
          const u = 1.5 + (WR - 3) * hz(i, 170), f = 1 - Math.pow(Math.abs(u - W2) / W2, 2);
          VET.push([u, hz(i, 171) * 2 * LV, 2 + 3 * hz(i, 172), (0.7 + 0.8 * hz(i, 173)) * (0.45 + 0.55 * f), 0.08 + 0.1 * hz(i, 174), (hz(i, 175) - 0.5) * 1.8, TAU * hz(i, 176)]);
          for (let k = 0; k < NSV; k++) { const a = i * NVV + k * 2; idxD.push(a, a + 2, a + 3, a, a + 3, a + 1); }
        }
        gD.setAttribute("position", new THREE.BufferAttribute(posD, 3)); gD.setAttribute("color", new THREE.BufferAttribute(colD, 3)); gD.setIndex(idxD);
        const mD = new THREE.Mesh(gD, malla.material({ aditivo: true, desfase: 3 })); mD.frustumCulled = false; mD.renderOrder = 5; scene.add(mD);

        // ================= lo que se mueve
        // el árbol que cae (pivote en lo alto del tocón)
        const arbolG = new THREE.Group(); arbolG.position.set(...E(ARB[0], ARB[1], HB + 0.55)); arbolG.rotation.y = yawDe(Math.cos(FA), Math.sin(FA)); arbolG.scale.setScalar(M); scene.add(arbolG);
        const arbolC = new THREE.Group(); arbolG.add(arbolC);
        const arbolM = new THREE.Mesh(geoArbol(7 + p.semilla), matMov); arbolM.frustumCulled = false; arbolM.renderOrder = 4; arbolC.add(arbolM);
        // los hacheros (propios: el muñeco de objetos/persona no trae la pose de hachar)
        const NH = NC >= 5 ? 3 : 2;
        const hacheros = Array.from({ length: NH }, (_, i) => {
          const g = geoHachero(camisas[(i * 2 + p.semilla) % camisas.length]);
          const root = new THREE.Group(); root.scale.setScalar(M); scene.add(root);
          const hip = new THREE.Group(); hip.position.set(0, 0.9, 0); root.add(hip);
          const pD = new THREE.Mesh(g.pie, matMov), pI = new THREE.Mesh(g.pie, matMov); pD.position.z = 0.1; pI.position.z = -0.1; hip.add(pD); hip.add(pI);
          const tor = new THREE.Group(); hip.add(tor); tor.add(new THREE.Mesh(g.torso, matMov));
          const arms = new THREE.Group(); arms.position.set(0.03, 0.47, 0); tor.add(arms); arms.add(new THREE.Mesh(g.brazos, matMov));
          root.traverse((o) => { o.frustumCulled = false; o.renderOrder = 4; });
          return { root, pD, pI, tor, arms, per: 1.25 + 0.2 * hz(i, 180), fase: i === 1 ? 0.5 : hz(i, 181) };
        });
        // las astillas que saltan en cada golpe (4 por hachero)
        const astillas = hacheros.map(() => Array.from({ length: 4 }, () => mk(geoAstilla)));
        // los troncos: el que se rueda (4 vivos a la vez: el que rueda y los que ya bajan) y los que flotan
        const PR = 16, VEL = 0.9;
        const rodados = Array.from({ length: 4 }, (_, j) => ({ m: mk(LOGS[(j + 1) % 3].geo), L: LOGS[(j + 1) % 3] }));
        const flotan = Array.from({ length: NT }, (_, i) => { const Lg = LOGS[Math.floor(3 * hz(i, 190))];
          return { m: mk(Lg.geo), L: Lg, u: 3 + (WR - 6) * hz(i, 191), v0: 2 * LV * hz(i, 192), vel: VEL * (0.75 + 0.5 * hz(i, 193)), yaw: 0.9 * (hz(i, 194) - 0.5), ph: TAU * hz(i, 195) }; });
        // el humo del fogón y el polvo de la caída
        const humo = Array.from({ length: 9 }, () => mk(geoPuff, null, 5));
        const polvo = Array.from({ length: 7 }, () => mk(geoPuff, null, 5));
        const llamas = [0, 1, 2].map(() => mk(geoLlama, null, 5));
        // la gente (objetos/persona): los que empujan, el del fuego, el que anda y el de la pila
        const NR = NC >= 4 ? 2 : NC >= 3 ? 1 : 0;
        const extras = NC - NH - NR;   // 0–3: sentado, anda, de pie
        const flR = NR ? ctx.flota("persona", NR, { tamano: K, lev: 0, orden: 6, semilla: p.semilla % 991, color: (i) => camisas[(i * 3 + 1) % camisas.length] }) : null;
        const flS = extras >= 1 ? ctx.flota("persona", 1, { tamano: K, lev: 0, orden: 6, semilla: (p.semilla + 5) % 991, color: () => camisas[4], pose: { nombre: "sentado", banco: false } }) : null;
        const flA = extras >= 2 ? ctx.flota("persona", extras - 1, { tamano: K, lev: 0, orden: 6, semilla: (p.semilla + 9) % 991, color: (i) => camisas[(i + 2) % camisas.length] }) : null;
        // el cayuco con su remero
        const flC = ctx.flota("cayuco", 1, { tamano: K, lev: 0, orden: 6, semilla: (p.semilla + 13) % 991 });

        // ================= las luces de noche (puntos que brillan) y su charco
        const NLT = luces.length, gP = new THREE.BufferGeometry(), posP = new Float32Array(NLT * 3), aP = new Float32Array(NLT * 2);
        gP.setAttribute("position", new THREE.BufferAttribute(posP, 3)); gP.setAttribute("aK", new THREE.BufferAttribute(aP, 2));
        const matP = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 }, uTam: { value: M }, cA: { value: cLuz } },
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: "attribute vec2 aK; uniform float uPx, uTam; varying vec2 vK; void main(){ vK = aK; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
            " gl_PointSize = aK.x > 0.0 ? clamp(aK.y * uTam * uPx / max(1e-3, -mv.z), 2.0, 64.0) : 0.0; }",
          fragmentShader: "uniform vec3 cA; varying vec2 vK; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;" +
            " vec3 c = cA; vec3 s = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c));" +
            " float a = vK.x * (exp(-r * r * 6.0) + 0.6 * exp(-r * r * 40.0)); gl_FragColor = vec4(s * a, a); }" });
        const mP = new THREE.Points(gP, matP); mP.frustumCulled = false; mP.renderOrder = 9; scene.add(mP);
        luces.forEach(([u, v, h, a, tam], j) => { posP.set(E(u, v, h), j * 3); aP[j * 2] = noche ? a : 0; aP[j * 2 + 1] = tam; });
        if (noche) { const ch = nueva();
          luces.forEach(([u, v, h, a, tam]) => { const q = ch.pos.length / 3, R = tam > 3 ? 9 : 3.2, n = 18, c0 = cLuz.clone().multiplyScalar(tam > 3 ? 0.26 : 0.14), hh = HB + 0.05;
            const C0 = E(u, v, hh); ch.pos.push(...C0); ch.col.push(c0.r, c0.g, c0.b);
            for (let i = 0; i < n; i++) { const Pk = E(u + R * Math.cos(TAU * i / n), v + R * Math.sin(TAU * i / n), hh); ch.pos.push(...Pk); ch.col.push(0, 0, 0); }
            for (let i = 0; i < n; i++) ch.idx.push(q, q + 1 + i, q + 1 + ((i + 1) % n)); });
          const mC = new THREE.Mesh(malla.geometria(ch), malla.material({ aditivo: true, desfase: 5 })); mC.frustumCulled = false; mC.renderOrder = 5; scene.add(mC); }

        return { id: p.id, M, r, E, W, H, base0, WR, W2, t0, yawDe, dirW, arbolC, hacheros, astillas, rodados, flotan, humo, polvo, llamas,
          flR, flS, flA, flC, NR, extras, VET, ND, NSV, NVV, cVeta, posD, colD, gD, gP, aP, NLT, matP, mats, noche, hz, PR, VEL };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.35 * kb;
        const { E, W, H, M, WR, W2, t0, yawDe, dirW, base0 } = s;
        const zDe = (h) => base0 + h * M;
        const ponM = (m, u, v, h, yaw, roll, k) => { const P = E(u, v, h); m.position.set(P[0], P[1], P[2]); m.rotation.set(roll || 0, yaw, 0, "YXZ"); m.scale.setScalar(M * Math.max(1e-4, k)); m.visible = k > 0.001; };
        // ---- la corriente
        for (let i = 0; i < s.ND; i++) {
          const [u, v0, L, vel, w, cv, fv] = s.VET[i], ff = fr((v0 + vel * t) / (2 * LV)), v = -LV + 2 * LV * ff;
          const a = Math.min(1, ff * 20, (1 - ff) * 20) * (s.noche ? 0.05 : 0.12) * (0.6 + 0.4 * Math.sin(i * 1.7 + t * 0.6));
          const ul = u + 0.6 * Math.sin(v / 23 + fv);
          for (let k = 0; k <= s.NSV; k++) {
            const q = k / s.NSV, bb = Math.sin(Math.PI * q), vv = v + (q - 0.5) * L, uu = ul + cv * (bb - 0.5);
            const ww = w * (0.25 + 0.75 * bb), o = (s.NVV * i + k * 2) * 3, P0 = E(uu - ww, vv, HA + 0.02), P1 = E(uu + ww, vv, HA + 0.02), ak = a * bb;
            s.posD.set(P0, o); s.posD.set(P1, o + 3);
            const c = s.cVeta; s.colD.set([c.r * ak, c.g * ak, c.b * ak, c.r * ak, c.g * ak, c.b * ak], o);
          }
        }
        s.gD.attributes.position.needsUpdate = true; s.gD.attributes.color.needsUpdate = true;

        // ---- el árbol: tiembla un poco antes, cae acelerando, rebota y queda
        let phi = 0;
        const TC = 2.3;
        if (t0 !== null && t >= t0 - 1.2) {
          const tau = t - t0;
          if (tau < 0) phi = 0.025 * (1 + tau / 1.2) * Math.abs(Math.sin(t * 9));
          else if (tau < TC) phi = (Math.PI / 2 - 0.09) * Math.pow(tau / TC, 2.2);
          else phi = Math.PI / 2 - 0.09 - 0.07 * Math.exp(-4 * (tau - TC)) * Math.abs(Math.sin(10 * (tau - TC)));
        }
        s.arbolC.rotation.z = -phi;
        // el polvo donde cae la copa
        const fu = Math.cos(FA), fv = Math.sin(FA);
        s.polvo.forEach((m, i) => {
          const tau = t0 === null ? -1 : t - t0 - TC + 0.1, d = 3.5 + 0.7 * i;
          if (tau < 0 || tau > 3) { m.visible = false; return; }
          const f = tau / 3, side = (s.hz(i, 200) - 0.5) * 3, k = (0.5 + 1.4 * f) * Math.sin(Math.PI * Math.min(1, f * 1.3)) * 0.8;
          ponM(m, ARB[0] + fu * d - fv * side, ARB[1] + fv * d + fu * side, HB + 0.4 + 1.2 * f, i, 0, k);
        });

        // ---- los hacheros
        const golpe = (h, tt) => {   // [ángulo de los brazos (rad; 0 = al frente), inclinación del torso, fase del golpe]
          const ph = fr(tt / h.per + h.fase);
          return ph;
        };
        const brazos = (h, ph, thS) => {
          const thU = 2.15;
          let th;
          if (ph < 0.55) th = thS + (thU - thS) * suave(ph / 0.55);
          else if (ph < 0.68) th = thU;
          else if (ph < 0.78) { const f = (ph - 0.68) / 0.1; th = thU + (thS - thU) * f * f; }
          else th = thS + 0.07 * Math.sin(Math.PI * (ph - 0.78) / 0.22);
          const q = (th - thS) / (thU - thS), lean = -0.08 - 0.3 * (1 - q);
          h.tor.rotation.z = lean; h.arms.rotation.z = th - lean;
        };
        const pierna = (h, paso) => { h.pD.rotation.z = paso ? 0.45 * Math.sin(paso) : 0.18; h.pI.rotation.z = paso ? -0.45 * Math.sin(paso) : -0.12; };
        const ubica = (h, u, v, au, av) => { const P = E(u, v, HB); h.root.position.set(P[0], P[1], P[2]); h.root.rotation.y = yawDe(au, av); };
        const chispas = (i, ph, per, u, v, h0, au, av) => {
          const tau = (ph - 0.78) * per;
          s.astillas[i].forEach((m, k) => {
            if (tau < 0 || tau > 0.55) { m.visible = false; return; }
            const a = 1.2 * (k - 1.5) + 0.3 * s.hz(i * 7 + k, 210), sp = 2.2 + s.hz(i * 7 + k, 211);
            const du = -au * 0.6 + Math.cos(a) * 0.5, dv = -av * 0.6 + Math.sin(a) * 0.5;
            ponM(m, u + du * sp * tau, v + dv * sp * tau, h0 + 2.4 * tau - 4.9 * tau * tau, k + 7 * tau, 9 * tau, 1);
          });
        };
        const pAu = -fv, pAv = fu;   // a lo largo de la perpendicular a la caída
        s.hacheros.forEach((h, i) => {
          if (i < 2) {
            const lado = i === 0 ? 1 : -1;
            // 1) al pie del árbol, de lado a la caída, mirando al tronco
            const sU = ARB[0] + lado * pAu * 1.35 - fu * 0.15, sV = ARB[1] + lado * pAv * 1.35 - fv * 0.15;
            // 2) se apartan; 3) van al tronco caído y lo trocean
            const rU = ARB[0] + lado * pAu * 3.2 - fu * 1.6, rV = ARB[1] + lado * pAv * 3.2 - fv * 1.6;
            const dd = i === 0 ? 2.6 : 4.4, tU = ARB[0] + fu * (dd + 0.55) + lado * pAu * 1.0, tV = ARB[1] + fv * (dd + 0.55) + lado * pAv * 1.0;
            const tauc = t0 === null ? -99 : t - t0;
            if (t0 === null || tauc < -0.4) {
              const ph = golpe(h, t); brazos(h, ph, -0.55); pierna(h, 0); ubica(h, sU, sV, -lado * pAu, -lado * pAv);
              chispas(i, ph, h.per, ARB[0] + lado * pAu * 0.2, ARB[1] + lado * pAv * 0.2, HB + 0.65, -lado * pAu, -lado * pAv);
            } else if (tauc < 1.6) {
              const f = suave((tauc + 0.4) / 1.6), u = sU + (rU - sU) * f, v = sV + (rV - sV) * f;
              h.tor.rotation.z = 0.02; h.arms.rotation.z = -1.35; pierna(h, f < 1 ? tauc * 7 : 0);
              ubica(h, u, v, fu, fv); chispas(i, 0, 1, 0, 0, 0, 0, 0);
            } else if (tauc < 3.0) {
              h.tor.rotation.z = 0.02; h.arms.rotation.z = -1.35; pierna(h, 0); ubica(h, rU, rV, fu, fv); chispas(i, 0, 1, 0, 0, 0, 0, 0);
            } else if (tauc < 5.4) {
              const f = suave((tauc - 3.0) / 2.4), u = rU + (tU - rU) * f, v = rV + (tV - rV) * f;
              h.tor.rotation.z = 0.02; h.arms.rotation.z = -1.35; pierna(h, tauc * 7); ubica(h, u, v, tU - rU, tV - rV); chispas(i, 0, 1, 0, 0, 0, 0, 0);
            } else {
              const ph = golpe(h, t); brazos(h, ph, -0.95); pierna(h, 0); ubica(h, tU, tV, -lado * pAu, -lado * pAv);
              chispas(i, ph, h.per, tU - lado * pAu * 0.95, tV - lado * pAv * 0.95, HB + 0.4, -lado * pAu, -lado * pAv);
            }
          } else {   // el tercero trocea el tronco del suelo junto al claro
            const ph = golpe(h, t), u = TROZO[0] - 1.0, v = TROZO[1] + 0.2;
            brazos(h, ph, -0.95); pierna(h, 0); ubica(h, u, v, 1, 0);
            chispas(i, ph, h.per, TROZO[0], v, HB + 0.4, 1, 0);
          }
        });

        // ---- el tronco que se rueda al agua y los que ya bajan (función de t: ciclo n)
        const yawV = yawDe(0, 1);
        const nAhora = Math.floor(t / s.PR + 0.2);
        s.rodados.forEach((R, j) => {
          const n = nAhora - j, Tn = (n - 0.2) * s.PR, tau = t - Tn, f = tau / s.PR, Rr = R.L.R;
          if (tau < 0) { R.m.visible = false; return; }
          let u, v = VR, h, roll = 0, yaw = yawV, k = 1;
          if (f < 0.12) { u = US; h = HB + Rr; k = clamp(f / 0.04, 0, 1); }
          else if (f < 0.55) { const g = suave((f - 0.12) / 0.43); u = US + (UE - US) * g; h = Math.max(H(u) + Rr + 0.08, HA - 0.3 * Rr); roll = (u - US) / Rr; }
          else { const a = tau - 0.55 * s.PR; u = UE + 4.5 * (1 - Math.exp(-a / 6)); v = VR + s.VEL * a * clamp(a / 3, 0, 1); h = HA - 0.3 * Rr + 0.03 * Math.sin(t * 1.4 + j); roll = (UE - US) / Rr + 0.2 * Math.sin(t * 0.7 + j); yaw = yawV + 0.35 * (1 - Math.exp(-a / 10)) * (j % 2 ? 1 : -1); k = clamp((4 * s.PR - tau) / 3, 0, 1); }
          ponM(R.m, u, v, h, yaw, roll, k);
        });
        // los empujadores siguen al tronco del ciclo de ahora
        if (s.flR) {
          const Tn = (nAhora - 0.2) * s.PR, f = (t - Tn) / s.PR;
          for (let i = 0; i < s.NR; i++) {
            const dv = s.NR === 1 ? 0 : i === 0 ? -0.9 : 0.9, v = VR + dv, inicio = US - 1.0, fin = -1.6;
            let u, vel = 0, au = 1;
            if (f < 0.12) { u = inicio; }
            else if (f < 0.55) { const g = suave((f - 0.12) / 0.43), ul = US + (UE - US) * g - 1.0; u = Math.min(ul, fin); const g2 = suave((f - 0.12 + 0.01) / 0.43); vel = u < fin ? Math.abs((US + (UE - US) * g2 - 1.0) - ul) / (0.01 * s.PR) : 0; }
            else if (f < 0.62) { u = fin; }
            else { const g = (f - 0.62) / 0.38; u = fin + (inicio - fin) * clamp(g * 1.15, 0, 1); vel = g < 0.87 ? (fin - inicio) / (0.38 * s.PR / 1.15) * -1 : 0; vel = Math.abs(vel); au = g < 0.87 ? -1 : 1; }
            const [x, y] = W(u, v), [dx, dy] = dirW(au, 0);
            s.flR.poner(i, x, y, dx, dy, 1, 0, vel, { z: zDe(H(u)) });
          }
          s.flR.listo();
        }
        // el del fuego (sentado en el banco), el que anda entre las barracas y la pila, el de pie junto a la pila
        if (s.flS) { const [x, y] = W(FUEGO[0], FUEGO[1] + 2.5), [dx, dy] = dirW(0, -1); s.flS.poner(0, x, y, dx, dy, 1, 0, 0, { z: zDe(HB + 0.02) }); s.flS.listo(); }
        if (s.flA) {
          for (let i = 0; i < s.extras - 1; i++) {
            if (i === 0) {   // anda: de la pila chica a la pila grande, ida y vuelta (con pausa)
              const A = [PILA2[0] + 1.2, PILA2[1] - 2.4], B = [PILA[0] - 2.4, PILA[1] + 2.6], T = 24, f = fr(t / T + 0.15);
              let g, au, av, vel;
              const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
              if (f < 0.42) { g = f / 0.42; au = B[0] - A[0]; av = B[1] - A[1]; vel = L / (0.42 * T); }
              else if (f < 0.5) { g = 1; au = A[0] - B[0]; av = A[1] - B[1]; vel = 0; }
              else if (f < 0.92) { g = 1 - (f - 0.5) / 0.42; au = A[0] - B[0]; av = A[1] - B[1]; vel = L / (0.42 * T); }
              else { g = 0; au = B[0] - A[0]; av = B[1] - A[1]; vel = 0; }
              const u = A[0] + (B[0] - A[0]) * g, v = A[1] + (B[1] - A[1]) * g, [x, y] = W(u, v), [dx, dy] = dirW(au, av);
              s.flA.poner(i, x, y, dx, dy, 1, 0, vel, { z: zDe(HB) });
            } else { const [x, y] = W(PILA[0] - 1.8, PILA[1] - 3.2), [dx, dy] = dirW(0.6, 0.8); s.flA.poner(i, x, y, dx, dy, 1, 0, 0, { z: zDe(HB) }); }
          }
          s.flA.listo();
        }
        // ---- los troncos que flotan río abajo
        s.flotan.forEach((F, i) => {
          const ff = fr((F.v0 + F.vel * t) / (2 * LV)), v = -LV + 2 * LV * ff, k = clamp(Math.min(ff, 1 - ff) * 2 * LV / 12, 0, 1);
          const u = F.u + 0.8 * Math.sin(v / 19 + F.ph);
          ponM(F.m, u, v, HA - 0.3 * F.L.R + 0.03 * Math.sin(t * 1.3 + F.ph), yawV + F.yaw + 0.15 * Math.sin(t * 0.21 + F.ph), 0.15 * Math.sin(t * 0.9 + F.ph), k);
        });
        // ---- el cayuco: una vuelta larga y lenta por el río (elipse: el rumbo cambia sin saltos)
        { const T = 90, w = TAU / T, a = Math.min(0.22 * WR, 7), bV = 20, cu = W2 * 0.95, cv = -2;
          const u = cu + a * Math.sin(w * t), v = cv + bV * Math.cos(w * t), du = a * w * Math.cos(w * t), dv = -bV * w * Math.sin(w * t);
          const [x, y] = W(u, v), [dx, dy] = dirW(du, dv), vel = Math.hypot(du, dv);
          s.flC.poner(0, x, y, dx, dy, 1, 0, vel, { z: zDe(HA) }); s.flC.listo(); }
        // ---- el fogón: llamas que tiemblan y el humo que sube y se lo lleva el viento
        s.llamas.forEach((m, i) => {
          const fl = 0.75 + 0.25 * Math.sin(t * (7 + i * 2.3) + i) * Math.sin(t * (3.1 + i) + 2 * i);
          const a = TAU * i / 3; ponM(m, FUEGO[0] + 0.18 * Math.cos(a), FUEGO[1] + 0.18 * Math.sin(a), HB + 0.12, t * 0.8 + i, 0, (0.8 + 0.2 * i) * fl);
        });
        s.humo.forEach((m, i) => {
          const T = 7, f = fr(t / T + i / s.humo.length), hh = HB + 1.2 + 7 * f, dv = 3.2 * f * f, du = 0.4 * Math.sin(f * 5 + i);
          ponM(m, FUEGO[0] + du, FUEGO[1] + dv, hh, i + f, 0, (0.25 + 1.1 * f) * Math.min(1, f * 6) * (1 - f));
        });
        // ---- la luz del fogón tiembla de noche
        if (s.noche) { for (let j = 0; j < s.NLT; j++) if (s.aP[j * 2 + 1] > 3) s.aP[j * 2] = 0.85 + 0.15 * Math.sin(t * 9) * Math.sin(t * 5.3 + 1); s.gP.attributes.aK.needsUpdate = true; }
        s.matP.uniforms.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
