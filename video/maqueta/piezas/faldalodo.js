// Pieza «faldalodo» (ficha: faldalodo.json; reglas: scripts/maqueta_tipos/faldalodo.py): la falda de un volcán genérico
// que baja hasta la orilla de un lago, con su cantón entre la ladera y el agua, DÍAS DESPUÉS de un flujo de lodo. Sin lugar
// real. Centrada en `lugar` (el cantón) y orientada por `rumbo` (u: hacia el volcán; v: a su izquierda; el lago a la
// espalda). Todo en METROS × `tamano`.
// - EL VOLCÁN (la misma cuenta que faldalodo.py): cono cóncavo con cráter y barrancos radiales; tonos por franja (roca
//   arriba, zacatal, bosque con `vegetacion`, pasto abajo). La CICATRIZ (`cicatriz`): a lo largo del cauce, la ladera
//   pelada en tierra cruda y roca, con su corona arriba.
// - EL LLANO: del pie a la orilla, solares de tierra, un camino de tierra paralelo a la orilla, árboles y el CANTÓN de casas
//   genéricas (muros con zócalo, puerta, ventana, techo de una o dos aguas; sin material afirmado).
// - EL DEPÓSITO seco (`cubre`): lengua angosta en el barranco que se abre en abanico sobre el cantón y entra al lago, con
//   bordos, grietas, rocas, troncos con su raíz y restos tirados. Las casas que toca quedan medio enterradas: muros que
//   asoman, techos corridos y ladeados, algunos solo el techo sobre el lodo.
// - EL LAGO: agua con su tono por hondura, turbia frente al depósito, y destellos que titilan.
// - CON VIDA (seek puro, sin gente): un hilo de agua que baja brillando por el depósito hasta el lago, nubes bajas que se
//   arrastran por la ladera, aves que planean sobre el agua y destellos. De noche (ES.noche) nada se enciende salvo que se
//   pida `ventanas` (las casas en pie).
// - `cauce` > 0: la línea del cauce de la ladera al agua en el acento (resaltar la aviva: ctx.linea).
// Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin); sin texto ni marcas; sin personas, cruces ni tumbas.
(function (MAQ) {
  const US = 880, HS = 430, RB = 720, RC = 0.07, UO = -95, HA = 0.12, TAU = 2 * Math.PI;
  const X_ALTA = 0.22;
  const BARR = [[0.06, 26, 1.0], [-0.62, 18, 0.85], [0.7, 20, 0.9], [-1.25, 16, 0.8], [1.32, 17, 0.85],
    [-1.95, 14, 0.8], [2.05, 15, 0.8], [2.75, 13, 0.75], [-2.65, 14, 0.75]];
  const fase = (s) => ((s * 0.6180339887) % 1) * TAU;
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const ejeB = (k, x, ph) => BARR[k][0] + 0.045 * Math.sin(x * 9 + k * 1.7 + ph);
  const hondo = (k, x) => { const f = Math.min(1, Math.max(0, (x - 0.1) / 0.86)); return BARR[k][1] * Math.pow(Math.sin(Math.PI * f), 0.8); };
  const anchoB = (k, x) => (9 + 24 * x) * BARR[k][2];
  // → [h, g (0–1: fondo de barranco), x (r / RB), m0 (distancia al eje del cauce en anchos)]
  const cono = (u, v, ph) => {
    const du = u - US, r = Math.hypot(du, v), x = r / RB, th = Math.atan2(v, -du);
    if (x >= 1) return [0, 0, x, 99];
    let h = HS * Math.pow(1 - x, 1.45);
    h *= 1 + 0.035 * Math.sin(7 * th + ph) * 4 * x * (1 - x);
    h += 5 * Math.exp(-Math.pow((x - RC) / 0.025, 2));
    if (x < RC) h -= 34 * (1 - (x / RC) * (x / RC));
    let g = 0, m0 = 99;
    for (let k = 0; k < BARR.length; k++) {
      let dt = th - ejeB(k, x, ph) + Math.PI; dt = ((dt % TAU) + TAU) % TAU - Math.PI;
      const m = dt * r / anchoB(k, x);
      if (k === 0) m0 = m;
      const d = hondo(k, x); if (d <= 0) continue;
      if (Math.abs(m) < 3.5) { const e = Math.exp(-m * m); h -= d * e; g = Math.max(g, e * Math.min(1, d / 8)); }
    }
    return [h, g, x, m0];
  };
  const polar = (x, th) => [US - x * RB * Math.cos(th), x * RB * Math.sin(th)];
  const pie = (ph) => polar(1, ejeB(0, 1, ph));
  const uo = (v, ph) => UO + 9 * Math.sin(v / 63 + ph) + 5 * Math.sin(v / 21 + 2.1 * ph);
  const vc = (u, ph) => { const [uf, vf] = pie(ph); return vf * liso(UO, uf, u) + 6 * Math.sin(u / 47 + ph) * (1 - liso(uf - 30, uf, u)); };
  const vd = (u, ph) => {
    const [uf] = pie(ph); if (u <= uf) return vc(u, ph);
    let x = (US - u) / RB; for (let i = 0; i < 3; i++) x = (US - u) / (RB * Math.cos(ejeB(0, x, ph)));
    return x * RB * Math.sin(ejeB(0, x, ph));
  };
  const suelo = (u, v, ph) => {
    const d = u - uo(v, ph);
    let h = d >= 0 ? 11 * (1 - Math.exp(-d / 240)) : -2.2 * liso(0, 26, -d);
    h += cono(u, v, ph)[0];
    const [uf] = pie(ph);
    if (u > UO - 10 && u < uf + 10) h -= 2 * Math.exp(-Math.pow((v - vc(u, ph)) / 7, 2)) * liso(UO - 10, UO + 20, u) * (1 - liso(uf - 10, uf + 10, u));
    return h;
  };
  const medioAncho = (u, cb, ph) => { const [uf] = pie(ph), hw = 24 + 72 * cb; return 11 + (hw - 11) * liso(uf + 20, uf - 130, u); };
  const borde = (u, sg, cb, ph) => medioAncho(u, cb, ph) * (1 + 0.13 * Math.sin(u / 23 + sg * 1.9 + ph) + 0.07 * Math.sin(u / 9.5 + sg * 4.1 + 2 * ph));
  // el espesor del depósito (m) y q (|dv| / borde)
  const grosor = (u, v, cb, ph) => {
    const [uf] = pie(ph), u1 = uf + 45, ut = UO - 34;
    if (u > u1 || u < ut - 2) return [0, 9];
    const dv = v - vd(u, ph), e = borde(u, dv >= 0 ? 1 : -1, cb, ph), q = Math.abs(dv) / Math.max(1, e);
    if (q >= 1.06) return [0, q];
    const th = (1.2 + 2.0 * liso(uf + 30, uf - 60, u)) * liso(u1, u1 - 35, u) * (0.35 + 0.65 * liso(ut, ut + 30, u));
    let g = th * (1 - Math.pow(Math.min(1, q), 3)) + 0.18 * th * Math.exp(-Math.pow((q - 0.86) / 0.09, 2));
    g += 0.12 * th * Math.sin(u / 5.3 + ph) * Math.sin(v / 4.7 + 2 * ph);
    return [Math.max(0, g * (1 - liso(0.94, 1.06, q))), q];
  };
  MAQ.FALDALODO = { cono, suelo, grosor, vd, uo, pie, fase, US, HS, RB, UO, HA };

  MAQ.PIEZAS.faldalodo = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      // ---- los tonos (todos del estilo)
      const cPasto = tonos.campo.clone(), cPasto2 = tonos.campo2.clone();
      const cBosque = tonos.verde.clone().lerp(tonos.campo2, 0.45).multiplyScalar(oscuro ? 0.95 : 0.8);
      const cTierra = lin(COL.tierra_media).lerp(tonos.arena, 0.35).multiplyScalar(oscuro ? 0.95 : 0.85);
      const cCruda = lin(COL.tierra_media).lerp(lin(COL.tierra_alta), 0.35).multiplyScalar(oscuro ? 1.0 : 0.9);
      const cRoca = tonos.muro.clone().lerp(tonos.asfalto, 0.45);
      const cCeniza = lin(COL.tierra_alta).lerp(tonos.asfalto, 0.55).multiplyScalar(oscuro ? 1.05 : 0.78);
      const cZacate = cPasto.clone().lerp(lin(COL.tierra_alta), 0.4).multiplyScalar(oscuro ? 1.0 : 0.95);
      const cPino = tonos.verde.clone().lerp(tonos.campo2, 0.3).multiplyScalar(dia ? 0.6 : oscuro ? 1.0 : 0.75);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.12).multiplyScalar(oscuro ? 1.5 : dia ? 0.85 : 0.95);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
      const cSeco = lin(COL.tierra_media).lerp(tonos.muro, 0.35).lerp(tonos.asfalto, 0.22).multiplyScalar(oscuro ? 1.0 : 0.92);
      const cSeco2 = cSeco.clone().lerp(lin(COL.tierra_alta), 0.3).multiplyScalar(1.06);
      const cGrieta = cSeco.clone().lerp(tonos.asfalto, 0.5).multiplyScalar(0.62);
      const cHumedo = cSeco.clone().lerp(tonos.asfalto, 0.35).multiplyScalar(0.7);
      const cMuro = tonos.muro.clone().lerp(lin(COL.tierra_media), 0.25);
      const cZocalo = cRoca.clone().multiplyScalar(0.8);
      const cTecho = tonos.techo.clone().lerp(tonos.asfalto, 0.35).multiplyScalar(oscuro ? 1.0 : 0.85);
      const cTecho2 = tonos.techo.clone().lerp(lin(COL.tierra_media), 0.4).multiplyScalar(oscuro ? 0.95 : 0.8);
      const cHueco = tonos.suelo.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.22);
      const cMadera = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.55) : tonos.linea.clone().lerp(tonos.techo, 0.45);
      const cCalle = tonos.calle.clone().lerp(cTierra, 0.5);
      const cSolar = tonos.calle.clone().lerp(cTierra, 0.65).multiplyScalar(0.95);
      const cArena = tonos.arena.clone();
      const cAgua = tonos.agua.clone(), cAguaH = tonos.agua.clone().multiplyScalar(oscuro ? 0.8 : 0.72).lerp(tonos.linea, 0.06);
      const cAguaB = tonos.agua.clone().lerp(tonos.verde, 0.2).lerp(tonos.arena, 0.12);
      const cTurbia = cAgua.clone().lerp(cSeco, 0.55);
      const cNube = tonos.muro.clone().lerp(lin(COL.costa), 0.55), cBrillo = tonos.agua.clone().lerp(lin(COL.costa), 0.7);
      const cLuz = lin(COL.luces), cAve = tonos.linea.clone().lerp(tonos.asfalto, 0.3), cAcento = lin(COL.acento);
      const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;

      // ---- caras con la luz horneada
      const cara = (acc, P, col, ref) => {
        const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
        if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
        for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
        acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
      };
      const tubo = (acc, A, B, r, seg, col) => {
        const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
        let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
        const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
        const o = (t) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * r), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
        for (let i = 0; i < seg; i++) {
          const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg, va = o(t0), vb = o(t1);
          cara(acc, [S(A, va), S(A, vb), S(B, vb), S(B, va)], col, o((t0 + t1) / 2));
        }
      };
      const conoT = (acc, P, r, h, seg, col) => {
        const T = [P[0], P[1] + h, P[2]];
        for (let i = 0; i < seg; i++) {
          const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg, am = (a0 + a1) / 2;
          cara(acc, [[P[0] + r * Math.cos(a0), P[1], P[2] + r * Math.sin(a0)], [P[0] + r * Math.cos(a1), P[1], P[2] + r * Math.sin(a1)], T, T],
            col, [Math.cos(am), r / h, Math.sin(am)]);
        }
      };
      const gema = (acc, P, rx, ry, rz, rot, col) => {
        const cr = Math.cos(rot), sr = Math.sin(rot), c = new THREE.Color();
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
      const lamina = (acc, P, C) => {
        const R = P.length, Cn = P[0].length, q0 = acc.pos.length / 3;
        for (let i = 0; i < R; i++) for (let j = 0; j < Cn; j++) {
          const a = P[Math.max(0, i - 1)][j], b = P[Math.min(R - 1, i + 1)][j], c = P[i][Math.max(0, j - 1)], d = P[i][Math.min(Cn - 1, j + 1)];
          const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const l = sombra(nx / n, ny / n, nz / n), col = C[i][j];
          acc.pos.push(...P[i][j]); acc.col.push(col.r * l, col.g * l, col.b * l);
        }
        for (let i = 0; i + 1 < R; i++) for (let j = 0; j + 1 < Cn; j++) {
          const a = q0 + i * Cn + j, b = a + 1, c = a + Cn, d = c + 1;
          acc.idx.push(a, c, b, b, c, d);
        }
      };
      const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
      // pasos de una rejilla: finos dentro de [a, b], gruesos fuera
      const pasos = (lo, hi, a, b, fino, grueso) => { const o = []; let x = lo; while (x < hi) { o.push(x); x += x >= a && x < b ? fino : grueso; } o.push(hi); return o; };

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K, ph = fase(p.semilla), CB = clamp(p.cubre, 0, 1);
        const CIC = clamp(p.cicatriz, 0, 1), VEG = clamp(p.vegetacion, 0, 1);
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.suelo(x, y) + h * M, -y]; };
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const [UF, VF] = pie(ph), U1 = UF + 45, UT = UO - 34;
        const dep = (u, v) => grosor(u, v, CB, ph)[0];
        const tope = (u, v) => suelo(u, v, ph) + dep(u, v);
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        const nueva = () => malla.nueva();
        // dir local → three (para orientar cajas): u → (ux, -uy) en (x, z); v → (-uy, -ux)
        const terreno = nueva(), solido = nueva(), muros = nueva(), techos = nueva(), veg = nueva(), restos = nueva(), huecos = nueva(), focos = nueva();

        // ================= el terreno: rejilla (u, v), fina en el cantón y el cauce
        const UU = pasos(-260, US + RB + 40, UO - 30, UF + 80, 6, 18), VV = pasos(-RB - 40, RB + 40, -240, 240, 6, 18);
        const Pt = [], Ct = [];
        const uCam = (v) => uo(v, ph) + 30 + 4 * Math.sin(v / 37 + ph);
        for (const u of UU) {
          const fila = [], filc = [];
          for (const v of VV) {
            const h = suelo(u, v, ph), [, g, x, m0] = cono(u, v, ph), d = u - uo(v, ph);
            fila.push(E(u, v, h - 0.25));
            const n1 = ruido(u, v, 70, 11), n2 = ruido(u, v, 14, 12);
            let c;
            if (x < 1) {
              if (x < 0.13) c = cCeniza.clone().lerp(cRoca, 0.35 * n2);
              else if (x < 0.3) c = cZacate.clone().lerp(cCeniza, 1 - liso(0.12, 0.24, x)).lerp(cRoca, 0.25 * n2 * (1 - liso(0.2, 0.3, x)));
              else if (x < 0.7) c = cBosque.clone().lerp(cZacate, (1 - liso(0.28, 0.36, x)) + (1 - VEG) * 0.55 * n1).lerp(cPasto2, 0.3 * n1).lerp(cPasto, liso(0.62, 0.72, x));
              else c = cPasto.clone().lerp(cPasto2, 0.45 * n1).lerp(cTierra, 0.12 * n2);
              if (g > 0) c.lerp(cRoca.clone().multiplyScalar(0.8), 0.45 * g);
              // la cicatriz: la ladera pelada a lo largo del cauce, de la corona al pie
              const w = 1.0 + 1.9 * CIC, am = Math.abs(m0);
              if (CIC > 0 && x > 0.17 && am < w) {
                const k = CIC * (1 - liso(w * 0.55, w, am)) * liso(0.17, 0.21, x);
                c.lerp(cCruda.clone().lerp(cRoca, 0.3 * n2).multiplyScalar(0.92 + 0.12 * n2), clamp(k, 0, 1));
                if (x < 0.235 && am < w * 0.9) c.lerp(cGrieta, 0.5 * CIC * (1 - liso(0.2, 0.235, x)));   // la corona
              }
              if (x > 0.9) c.lerp(cPasto.clone().lerp(cTierra, 0.2), liso(0.9, 1, x));
            } else c = cPasto.clone().lerp(cPasto2, 0.45 * n1).lerp(cTierra, 0.12 * n2);
            if (d < 9 && d > -6) c.lerp(cArena.clone().multiplyScalar(0.9 + 0.1 * n2), 1 - liso(5, 9, d));        // la playa
            if (d < -6) c = cArena.clone().lerp(cAguaH, 0.6);                                                        // bajo el agua
            if (d > 10 && u < UF && Math.abs(v) < 240) {                                                              // solares y camino
              if (n1 > 0.55) c.lerp(cSolar, 0.45 * liso(0.55, 0.7, n1));
              if (Math.abs(u - uCam(v)) < 2.4) c.lerp(cCalle, 0.85);
            }
            c.multiplyScalar(0.94 + 0.1 * n2);
            filc.push(c);
          }
          Pt.push(fila); Ct.push(filc);
        }
        lamina(terreno, Pt, Ct);

        // ================= el depósito: rejilla a lo largo del eje (u) y de borde a borde (q)
        const Pd = [], Cd = [], NQ = 60;
        const filasD = pasos(UT - 4, U1, UT - 4, U1, 3, 3);
        for (const u of filasD) {
          const fila = [], filc = [], a = vd(u, ph);
          for (let j = 0; j <= NQ; j++) {
            const q = -1.12 + 2.24 * j / NQ, sg = q >= 0 ? 1 : -1, v = a + q * borde(u, sg, CB, ph);
            const [g] = grosor(u, v, CB, ph), s = suelo(u, v, ph);
            const top = g > 0.02 ? s + g : s - 0.6;
            fila.push(E(u, v, top));
            const n2 = ruido(u, v, 6, 21), n3 = ruido(u, v, 24, 22);
            const cr = Math.abs(Math.sin(u * 0.62 + 5 * n3) * Math.sin(v * 0.58 + 5 * ruido(u, v, 17, 23)));
            let c = cSeco.clone().lerp(cSeco2, 0.55 * n3).multiplyScalar(0.92 + 0.12 * n2);
            if (cr < 0.07) c.lerp(cGrieta, 0.7);
            const dv = Math.abs(v - a);
            if (dv < 5) c.lerp(cHumedo, 0.55 * (1 - dv / 5));                                     // el hilo de agua
            if (u < uo(v, ph) + 4) c.lerp(cHumedo, 0.6 * liso(uo(v, ph) + 4, uo(v, ph) - 14, u));   // el frente mojado
            filc.push(c);
          }
          Pd.push(fila); Cd.push(filc);
        }
        const deposito = nueva(); lamina(deposito, Pd, Cd);

        // ================= el lago: agua con su tono por hondura, turbia frente al depósito
        const agua = nueva(), Pa = [], Ca = [];
        const AU = pasos(-1100, -60, -1100, -60, 24, 24), AV = pasos(-1100, 1100, -1100, 1100, 24, 24);
        for (const u of AU) {
          const fila = [], filc = [];
          for (const v of AV) {
            fila.push(E(u, v, HA));
            const f = clamp((UO - u) / 300, 0, 1), n = ruido(u, v, 90, 3);
            const c = cAguaB.clone().lerp(cAgua, clamp(f * 2.2, 0, 1)).lerp(cAguaH, clamp(f - 0.3, 0, 1) * 0.9).multiplyScalar(0.95 + 0.08 * n);
            const dt = Math.hypot((u - (UO - 20)) / 1.4, v - vd(UO, ph)), R = borde(UO, 1, CB, ph) * 1.35;
            c.lerp(cTurbia, 0.75 * (1 - liso(R * 0.4, R, dt)) * (0.75 + 0.25 * ruido(u, v, 30, 4)));
            filc.push(c);
          }
          Pa.push(fila); Ca.push(filc);
        }
        lamina(agua, Pa, Ca);

        // ================= las casas del cantón (las que el lodo toca quedan medio enterradas)
        const casas = [], NCASA = clamp(p.casas | 0, 6, 60);
        for (let i = 0; i < 900 && casas.length < NCASA; i++) {
          const v = (hz(i, 30) - 0.5) * 500, u0 = uo(v, ph) + 16, u = u0 + hz(i, 31) * (135 - u0);
          if (u > 135 || Math.abs(u - uCam(v)) < 6) continue;
          if (Math.abs(v - vc(u, ph)) < 6 && dep(u, v) < 0.2) continue;
          if (casas.some((c) => Math.hypot(c.u - u, c.v - v) < 15)) continue;
          casas.push({ u, v, k: i });
        }
        const boxT = (acc, u, v, h0, L, Wd, H, rot, col, colT) => {   // caja orientada en (u, v), base a h0 m: 4 lados y tapa
          const ca = Math.cos(rot), sa = Math.sin(rot);
          const Pp = (a, b, h) => E(u + a * ca - b * sa, v + a * sa + b * ca, h);
          const c = [[-L / 2, -Wd / 2], [L / 2, -Wd / 2], [L / 2, Wd / 2], [-L / 2, Wd / 2]];
          const ctr = Pp(0, 0, h0);
          for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4], A = Pp(a[0], a[1], h0), B = Pp(b[0], b[1], h0), m = Pp((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, h0);
            cara(acc, [A, B, Pp(b[0], b[1], h0 + H), Pp(a[0], a[1], h0 + H)], col, [m[0] - ctr[0], 0, m[2] - ctr[2]]); }
          cara(acc, c.map((q) => Pp(q[0], q[1], h0 + H)), colT || col);
        };
        const brillos = [], casasPub = [];
        for (const cs of casas) {
          const k = cs.k, rot = (hz(k, 32) - 0.5) * 0.5 + (hz(k, 33) < 0.5 ? 0 : Math.PI / 2);
          const L = 6 + 3 * hz(k, 34), Wd = 4.5 + 1.8 * hz(k, 35), H = 2.5 + 0.6 * hz(k, 36);
          const h0 = Math.min(suelo(cs.u, cs.v, ph), ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => suelo(cs.u + a * L / 2, cs.v + b * Wd / 2, ph))) - 0.3;
          const d = Math.max(dep(cs.u, cs.v), dep(cs.u + 3, cs.v), dep(cs.u - 3, cs.v));
          const kd = clamp(d / 3, 0, 1), cm = cMuro.clone().multiplyScalar(0.86 + 0.18 * hz(k, 37));
          const ca = Math.cos(rot), sa = Math.sin(rot);
          const Pp = (a, b, h, du, dv) => E(cs.u + a * ca - b * sa + (du || 0), cs.v + a * sa + b * ca + (dv || 0), h);
          casasPub.push({ u: cs.u, v: cs.v, d });
          // sin techo ni muros enteros: solo un trozo de techo sobre el lodo (enterrada) o los muros quebrados
          if (d > H + 0.6) {
            const top = tope(cs.u, cs.v) + 0.15, tl = (hz(k, 38) - 0.5) * 0.5;
            const q = [[-L / 2, -Wd / 2], [L / 2, -Wd / 2], [L / 2, Wd / 2], [-L / 2, Wd / 2]].map(([a, b]) => Pp(a * 0.8, b * 0.9, top + a * tl * 0.3 + b * 0.12, -3 * hz(k, 39), 0));
            cara(techos, q, cTecho2.clone().multiplyScalar(0.85));
            continue;
          }
          const roto = kd > 0.15 && hz(k, 40) < 0.35 + 0.4 * kd;
          // el zócalo y los muros (quebrados si la casa quedó dentro del lodo)
          boxT(solido, cs.u, cs.v, h0, L + 0.25, Wd + 0.25, 0.75, rot, cZocalo);
          if (!roto) boxT(muros, cs.u, cs.v, h0 + 0.7, L, Wd, H - 0.7, rot, cm, cm.clone().multiplyScalar(0.8));
          else {
            const lados = [[[-L / 2, -Wd / 2], [L / 2, -Wd / 2]], [[L / 2, -Wd / 2], [L / 2, Wd / 2]], [[L / 2, Wd / 2], [-L / 2, Wd / 2]], [[-L / 2, Wd / 2], [-L / 2, -Wd / 2]]];
            lados.forEach(([a, b], i) => {
              if (hz(k, 41 + i) < 0.3) return;
              const ha = h0 + 0.7 + (H - 0.7) * (0.35 + 0.65 * hz(k, 45 + i)), hb = h0 + 0.7 + (H - 0.7) * (0.3 + 0.7 * hz(k, 49 + i));
              const n = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
              const f = (q, h, s) => Pp(q[0] * s, q[1] * s, h);
              cara(muros, [f(a, h0 + 0.7, 1), f(b, h0 + 0.7, 1), f(b, hb, 1), f(a, ha, 1)], cm, (() => { const A = Pp(n[0], n[1], 0), O = Pp(0, 0, 0); return [A[0] - O[0], 0, A[2] - O[2]]; })());
              cara(muros, [f(a, h0 + 0.7, 0.94), f(b, h0 + 0.7, 0.94), f(b, hb, 0.94), f(a, ha, 0.94)], cm.clone().multiplyScalar(0.7), (() => { const A = Pp(n[0], n[1], 0), O = Pp(0, 0, 0); return [O[0] - A[0], 0, O[2] - A[2]]; })());
            });
          }
          // puerta y ventana al frente (lado −u: mira al lago)
          const fr = -Wd / 2 - 0.03, sd = (hz(k, 53) - 0.5) * (L - 2.4);
          if (!roto) {
            cara(huecos, [Pp(sd - 0.5, fr, h0 + 0.75), Pp(sd + 0.5, fr, h0 + 0.75), Pp(sd + 0.5, fr, h0 + 2.6), Pp(sd - 0.5, fr, h0 + 2.6)], cHueco, (() => { const A = Pp(0, -1, 0), O = Pp(0, 0, 0); return [A[0] - O[0], 0, A[2] - O[2]]; })());
            const sv = sd > 0 ? sd - 2.0 : sd + 2.0, luzOn = noche && p.ventanas && d < 0.25 && hz(k, 54) < 0.7;
            cara(luzOn ? focos : huecos, [Pp(sv - 0.45, fr, h0 + 1.5), Pp(sv + 0.45, fr, h0 + 1.5), Pp(sv + 0.45, fr, h0 + 2.2), Pp(sv - 0.45, fr, h0 + 2.2)], luzOn ? cLuz.clone().multiplyScalar(0.6) : cHueco, (() => { const A = Pp(0, -1, 0), O = Pp(0, 0, 0); return [A[0] - O[0], 0, A[2] - O[2]]; })());
            if (luzOn) brillos.push(Pp(sv, fr - 0.4, h0 + 1.85));
          }
          // el techo: de dos aguas (a lo largo de L) o de una; corrido y ladeado si el lodo empujó la casa
          if (roto && hz(k, 55) < 0.5) {
            const top = Math.max(tope(cs.u, cs.v), h0 + 1.2) + 0.2;
            cara(techos, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => Pp(a * L * 0.42, b * Wd * 0.46, top + a * 0.5 * (hz(k, 56) - 0.5) + b * 0.35, -2.5 * kd, 1.2 * (hz(k, 57) - 0.5))), cTecho2);
            continue;
          }
          const ht = h0 + H, ov = 0.45, dos = hz(k, 58) < 0.6, cumb = dos ? 1.3 : 0.9, tl = kd * 0.35 * (hz(k, 59) - 0.3);
          const du = -1.6 * kd * hz(k, 60), ct = (dos ? cTecho : cTecho2).clone().multiplyScalar(0.9 + 0.15 * hz(k, 61));
          const T = (a, b, h) => Pp(a, b, h + a * tl, du, 0);
          if (dos) {
            for (const s of [-1, 1]) {
              cara(techos, [T(-L / 2 - ov, s * (Wd / 2 + ov), ht - 0.15), T(L / 2 + ov, s * (Wd / 2 + ov), ht - 0.15), T(L / 2 + ov, 0, ht + cumb), T(-L / 2 - ov, 0, ht + cumb)], ct);
              cara(techos, [T(-L / 2 - ov, s * (Wd / 2 + ov), ht - 0.27), T(L / 2 + ov, s * (Wd / 2 + ov), ht - 0.27), T(L / 2 + ov, s * (Wd / 2 + ov), ht - 0.15), T(-L / 2 - ov, s * (Wd / 2 + ov), ht - 0.15)], ct.clone().multiplyScalar(0.7), (() => { const A = Pp(0, s, 0), O = Pp(0, 0, 0); return [A[0] - O[0], 0, A[2] - O[2]]; })());
            }
            for (const s of [-1, 1]) { const g = s * L / 2;   // los hastiales
              cara(muros, [T(g, -Wd / 2, ht), T(g, Wd / 2, ht), T(g, 0, ht + cumb - 0.1), T(g, 0, ht + cumb - 0.1)], cm.clone().multiplyScalar(0.92), (() => { const A = Pp(s, 0, 0), O = Pp(0, 0, 0); return [A[0] - O[0], 0, A[2] - O[2]]; })()); }
          } else {
            cara(techos, [T(-L / 2 - ov, -Wd / 2 - ov, ht), T(L / 2 + ov, -Wd / 2 - ov, ht), T(L / 2 + ov, Wd / 2 + ov, ht + cumb), T(-L / 2 - ov, Wd / 2 + ov, ht + cumb)], ct);
            for (const s of [-1, 1]) cara(muros, [T(s * L / 2, -Wd / 2, ht), T(s * L / 2, Wd / 2, ht), T(s * L / 2, Wd / 2, ht + cumb), T(s * L / 2, -Wd / 2, ht)], cm.clone().multiplyScalar(0.9), (() => { const A = Pp(s, 0, 0), O = Pp(0, 0, 0); return [A[0] - O[0], 0, A[2] - O[2]]; })());
          }
        }

        // ================= los árboles: bosque en la falda (vegetacion), árboles entre las casas y en la orilla
        const arbol = (u, v, k, s, pino) => {
          const h = suelo(u, v, ph), P = E(u, v, h - 0.2);
          if (pino) {
            const al = (9 + 7 * hz(k, 71)) * s * M, rr = (2.4 + 1.2 * hz(k, 72)) * s * M;
            conoT(veg, [P[0], P[1] + al * 0.18, P[2]], rr, al * 0.82, 7, cPino.clone().multiplyScalar(0.85 + 0.25 * hz(k, 73)));
          } else {
            const al = (4 + 3 * hz(k, 74)) * s * M, rr = (2.6 + 1.6 * hz(k, 75)) * s * M;
            tubo(solido, P, [P[0], P[1] + al * 0.6, P[2]], 0.22 * s * M, 5, cTronco);
            gema(veg, [P[0], P[1] + al * 0.85, P[2]], rr, rr * 0.75, rr * (0.8 + 0.3 * hz(k, 76)), hz(k, 77) * 3, cCopa.clone().multiplyScalar(0.85 + 0.25 * hz(k, 78)));
          }
        };
        if (VEG > 0) {
          for (let x = 0.3; x < 0.93; x += 0.022) {
            const dth = 24 / (x * RB);
            for (let th = -1.75; th < 1.75; th += dth) {
              const k = Math.round(x * 1000) * 977 + Math.round(th * 1000) + 5000;
              if (hz(k, 80) > VEG * (x < 0.7 ? 0.85 : 0.35)) continue;
              const t2 = th + (hz(k, 81) - 0.5) * dth, x2 = x + (hz(k, 82) - 0.5) * 0.02, [u, v] = polar(x2, t2), [, g, , m0] = cono(u, v, ph);
              if (g > 0.35 || (Math.abs(m0) < 1.0 + 1.9 * CIC + 0.4 && x2 > 0.17)) continue;
              arbol(u, v, k, 1, x2 < 0.62 || hz(k, 83) < 0.3);
            }
          }
        }
        for (let i = 0; i < 70 + 60 * VEG; i++) {   // en el llano: entre las casas y la orilla
          const v = (hz(i, 90) - 0.5) * 560, u = uo(v, ph) + 6 + hz(i, 91) * (UF - uo(v, ph) - 10);
          if (dep(u, v) > 0.05 || Math.abs(u - uCam(v)) < 4 || casas.some((c) => Math.hypot(c.u - u, c.v - v) < 7)) continue;
          if (hz(i, 92) > 0.45 + 0.5 * VEG) continue;
          arbol(u, v, i + 9000, 0.9 + 0.3 * hz(i, 93), hz(i, 94) < 0.15);
        }

        // ================= los restos sobre el depósito: rocas, troncos con su raíz, tablas y láminas tiradas
        const sobre = (u, v, lev) => E(u, v, tope(u, v) + lev);
        const enDep = (i, k1, k2, minG) => {
          for (let t = 0; t < 8; t++) { const u = UT + 12 + hz(i * 8 + t, k1) * (U1 - UT - 20), q = (hz(i * 8 + t, k2) - 0.5) * 1.7;
            const v = vd(u, ph) + q * borde(u, q >= 0 ? 1 : -1, CB, ph); if (dep(u, v) > minG && u > uo(v, ph) - 2) return [u, v]; }
          return null;
        };
        const NR = Math.round(80 + 140 * CB);
        for (let i = 0; i < NR; i++) {
          const pt = enDep(i, 100, 101, 0.5); if (!pt) continue;
          const s = 0.35 + 1.9 * Math.pow(hz(i, 102), 2.2), c = cRoca.clone().lerp(cSeco, 0.35 * hz(i, 103)).multiplyScalar(0.8 + 0.3 * hz(i, 104));
          gema(restos, sobre(pt[0], pt[1], s * 0.25), s * M, s * 0.6 * M, s * (0.7 + 0.4 * hz(i, 105)) * M, hz(i, 106) * 3, c);
        }
        const NT = Math.round(8 + 16 * CB);
        for (let i = 0; i < NT; i++) {
          const pt = enDep(i, 110, 111, 0.6); if (!pt) continue;
          const a = (hz(i, 112) - 0.5) * 1.6 + (hz(i, 113) < 0.3 ? Math.PI / 2 : 0), Lt = 6 + 7 * hz(i, 114);
          const u0 = pt[0] - Math.cos(a) * Lt / 2, v0 = pt[1] - Math.sin(a) * Lt / 2, u1 = pt[0] + Math.cos(a) * Lt / 2, v1 = pt[1] + Math.sin(a) * Lt / 2;
          const A = sobre(u0, v0, 0.3), B = sobre(u1, v1, 0.25);
          tubo(restos, A, B, (0.22 + 0.12 * hz(i, 115)) * M, 7, cTronco.clone().multiplyScalar(0.9 + 0.2 * hz(i, 116)));
          gema(restos, A, 1.0 * M, 0.7 * M, 1.0 * M, hz(i, 117) * 3, cTronco.clone().lerp(cSeco, 0.5));       // la raíz con tierra
          for (let b = 0; b < 2; b++) { const f = 0.45 + 0.3 * b, P = [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, A[2] + (B[2] - A[2]) * f], aa = a + (b ? 0.8 : -0.8);
            tubo(restos, P, [P[0] + Math.cos(aa) * 1.6 * M, P[1] + 0.9 * M, P[2] - Math.sin(aa) * 1.6 * M], 0.08 * M, 4, cTronco); }
        }
        for (let i = 0; i < Math.round(10 + 22 * CB); i++) {
          const pt = enDep(i, 120, 121, 0.3); if (!pt) continue;
          const a = hz(i, 122) * TAU, l = 1.4 + 1.6 * hz(i, 123), w = 0.3 + 0.7 * hz(i, 124), tl = 0.15 + 0.35 * hz(i, 125);
          const ca = Math.cos(a), sa = Math.sin(a), Q = (x, y, h) => sobre(pt[0] + x * ca - y * sa, pt[1] + x * sa + y * ca, h);
          cara(restos, [Q(-l / 2, -w / 2, 0.05), Q(l / 2, -w / 2, 0.05 + tl), Q(l / 2, w / 2, 0.05 + tl), Q(-l / 2, w / 2, 0.05)], (hz(i, 126) < 0.5 ? cMadera : cTecho2).clone().multiplyScalar(0.8 + 0.25 * hz(i, 127)));
        }
        // las herramientas a mano de la búsqueda (solo si se piden): mangos clavados en el borde del depósito
        for (let i = 0; i < clamp(p.herramientas | 0, 0, 6); i++) {
          const u = UO + 30 + 60 * hz(i, 130), sg = hz(i, 131) < 0.5 ? -1 : 1, v = vd(u, ph) + sg * borde(u, sg, CB, ph) * (0.82 + 0.08 * hz(i, 132));
          const B = sobre(u, v, -0.15), a = hz(i, 133) * TAU, T2 = [B[0] + Math.cos(a) * 0.45 * M, B[1] + 1.25 * M, B[2] + Math.sin(a) * 0.45 * M];
          tubo(restos, B, T2, 0.035 * M, 5, cMadera);
          cara(restos, [[B[0] - 0.13 * M, B[1] - 0.05 * M, B[2]], [B[0] + 0.13 * M, B[1] - 0.05 * M, B[2]], [B[0] + 0.13 * M, B[1] + 0.25 * M, B[2]], [B[0] - 0.13 * M, B[1] + 0.25 * M, B[2]]], cRoca.clone().multiplyScalar(0.7), [0, 0, 1]);
        }

        // ================= las mallas fijas
        poner(agua, { desfase: 0 }, 1);
        poner(terreno, { desfase: 0 }, 2);
        poner(deposito, { desfase: 2 }, 2);
        poner(solido, { desfase: 1 }, 3);
        poner(muros, {}, 3);
        poner(techos, {}, 3);
        poner(veg, {}, 3);
        poner(restos, { desfase: 1 }, 3);
        poner(huecos, { desfase: 3 }, 3);
        const matFoc = poner(focos, { desfase: 3 }, 4); if (matFoc) matFoc.userData.base = noche ? 1.7 : 1;

        // ================= el cauce en el acento (resaltar lo aviva)
        if (clamp(p.cauce, 0, 1) > 0) {
          const cad = []; let x = X_ALTA;
          while (x < 0.995) { const [u, v] = polar(x, ejeB(0, x, ph)), [wx, wy] = W2(u, v); cad.push([wx, wy, undefined, 0, (tope(u, v) + 1.2) * M]); x += 0.01; }
          for (let u = UF; u > UO - 18; u -= 4) { const v = vd(u, ph), [wx, wy] = W2(u, v); cad.push([wx, wy, undefined, 0, (Math.max(HA, tope(u, v)) + 0.8) * M]); }
          const cn = ctx.cinta(ctx.pegar(cad, 4 * M, 0), cAcento, 5, clamp(p.cauce, 0, 1), 7);
          ctx.linea(p.id, cn);
        }

        // ================= lo que se mueve: destellos del lago, el hilo de agua, nubes bajas, aves y brillos de ventana
        const uPx = { value: 1 }, uT = { value: 0 };
        const puntos = (P, F, mat, orden) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P), 3));
          g.setAttribute("aF", new THREE.BufferAttribute(new Float32Array(F), 1)); const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); return g; };
        // destellos: titilan (función de t)
        { const P = [], F = [];
          for (let i = 0; i < 260; i++) { const u = UO - 15 - 520 * Math.pow(hz(i, 140), 1.3), v = (hz(i, 141) - 0.5) * 900; P.push(...E(u, v, HA + 0.05)); F.push(hz(i, 142)); }
          const mat = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uTam: { value: 2.2 * M }, cA: { value: cBrillo.clone() }, uK: { value: noche ? 0.35 : 0.8 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx, uTam, uT; attribute float aF; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uTam * uPx / max(1e-3, -mv.z), 1.0, 9.0); vA = pow(max(0.0, sin(uT * (0.9 + aF) * 2.4 + aF * 60.0)), 6.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * vA * (1.0 - r); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          puntos(P, F, mat, 5); }
        // el hilo de agua: brillos que bajan por el eje del depósito hasta el lago (s = s0 + vel·t, envuelto)
        const eje = []; for (let u = UF + 20; u > UO - 12; u -= 1.5) { const v = vd(u, ph); eje.push(E(u, v, Math.max(HA, tope(u, v)) + 0.12)); }
        const NH = 70, posH = new Float32Array(NH * 3), fH = []; for (let i = 0; i < NH; i++) fH.push(hz(i, 150));
        const gH = (() => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(posH, 3)); g.setAttribute("aF", new THREE.BufferAttribute(new Float32Array(fH), 1));
          const mat = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uTam: { value: 1.3 * M }, cA: { value: cBrillo.clone() }, uK: { value: noche ? 0.4 : 0.85 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx, uTam, uT; attribute float aF; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uTam * uPx / max(1e-3, -mv.z), 1.0, 7.0); vA = 0.55 + 0.45 * sin(uT * 5.0 + aF * 40.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * vA * (1.0 - r); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = 6; scene.add(m); return g; })();
        // nubes bajas que se arrastran por la ladera (posición = función de t)
        { const P = [], F = [];
          for (let i = 0; i < 46; i++) { const x = 0.25 + 0.5 * hz(i, 160), th = (hz(i, 161) - 0.5) * 3.2, [u, v] = polar(x, th);
            P.push(...E(u, v, cono(u, v, ph)[0] + 30 + 60 * hz(i, 162))); F.push(hz(i, 163)); }
          const vi = [Math.cos(r + Math.PI / 2), -Math.sin(r + Math.PI / 2)];
          const mat = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uM: { value: M }, uV: { value: new THREE.Vector2(vi[0], vi[1]) }, cA: { value: cNube.clone() }, uK: { value: noche ? 0.1 : 0.32 } },
            transparent: true, depthWrite: false,
            vertexShader: "uniform float uPx, uT, uM; uniform vec2 uV; attribute float aF; varying float vA; void main(){ float a = fract(uT / 60.0 + aF); vec3 p = position + vec3(uV.x, 0.0, uV.y) * (a - 0.5) * 260.0 * uM; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp((70.0 + 60.0 * aF) * uM * uPx / max(1e-3, -mv.z), 2.0, 420.0); vA = smoothstep(0.0, 0.2, a) * (1.0 - smoothstep(0.8, 1.0, a)); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * vA * exp(-r * r * 2.8); if (a < 0.004) discard; gl_FragColor = vec4(srgb(cA), a); }" });
          puntos(P, F, mat, 8); }
        // las aves que planean sobre el lago (dos alas que baten; posición = función de t)
        const NA = clamp(p.aves | 0, 0, 6), aves = [];
        let gA = null;
        if (NA) {
          gA = new THREE.BufferGeometry(); gA.setAttribute("position", new THREE.BufferAttribute(new Float32Array(NA * 6 * 3), 3));
          const mA = new THREE.Mesh(gA, new THREE.MeshBasicMaterial({ color: cAve, side: THREE.DoubleSide })); mA.frustumCulled = false; mA.renderOrder = 6; scene.add(mA);
          for (let i = 0; i < NA; i++) aves.push({ cu: UO - 60 - 120 * hz(i, 170), cv: (hz(i, 171) - 0.5) * 260, R: 30 + 40 * hz(i, 172), w: (0.12 + 0.08 * hz(i, 173)) * (hz(i, 174) < 0.5 ? 1 : -1), a0: hz(i, 175) * TAU, h: 22 + 18 * hz(i, 176), f: hz(i, 177) });
        }
        // brillos de las ventanas (solo con `ventanas` y de noche)
        let matB = null;
        if (brillos.length) {
          const P = [], F = []; brillos.forEach((b, i) => { P.push(...b); F.push(hz(i, 180)); });
          matB = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uTam: { value: 3.4 * M }, cA: { value: cLuz.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx, uTam, uT; attribute float aF; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uTam * uPx / max(1e-3, -mv.z), 1.5, 24.0); vA = 0.82 + 0.1 * sin(uT * 7.3 + aF * 40.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.5 * vA * exp(-r * r * 4.5); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          puntos(P, F, matB, 9);
        }
        return { id: p.id, M, W2, E, mats, uPx, uT, eje, gH, NH, fH, aves, gA };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = (m.userData.base || 1) * (1 + 0.35 * kb);
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        // el hilo de agua: cada brillo en s = (s0 + 1.4 m/s · t) a lo largo del eje, envuelto (seek puro)
        const A = s.gH.attributes.position, n = s.eje.length - 1;
        for (let i = 0; i < s.NH; i++) {
          const q = ((s.fH[i] * n + t * 1.4 / 1.5 * (0.8 + 0.4 * s.fH[(i + 7) % s.NH])) % n + n) % n, k = Math.floor(q), f = q - k, P = s.eje[k], Q = s.eje[Math.min(n, k + 1)];
          A.setXYZ(i, P[0] + (Q[0] - P[0]) * f, P[1] + (Q[1] - P[1]) * f, P[2] + (Q[2] - P[2]) * f);
        }
        A.needsUpdate = true;
        if (s.gA) {
          const G = s.gA.attributes.position;
          s.aves.forEach((a, i) => {
            const ang = a.a0 + a.w * t, u = a.cu + a.R * Math.cos(ang), v = a.cv + a.R * Math.sin(ang);
            const du = -Math.sin(ang) * Math.sign(a.w), dv = Math.cos(ang) * Math.sign(a.w);
            const C = s.E(u, v, a.h + 2 * Math.sin(t * 0.7 + a.f * 9)), fl = 0.45 * Math.sin(t * 3.1 + a.f * 20);
            const W = s.W2(u + du, v + dv), O = s.W2(u, v), fx = W[0] - O[0], fy = W[1] - O[1], L = Math.hypot(fx, fy) || 1;
            const tx = fx / L, tz = -fy / L, lx = -tz, lz = tx, ala = 1.1 * s.M, cu = 0.5 * s.M;
            const pts = [[C[0] + tx * cu, C[1], C[2] + tz * cu], [C[0] - tx * cu * 0.6, C[1], C[2] - tz * cu * 0.6], [C[0] + lx * ala - tx * cu * 0.3, C[1] + fl * ala, C[2] + lz * ala - tz * cu * 0.3]];
            const pts2 = [pts[0], pts[1], [C[0] - lx * ala - tx * cu * 0.3, C[1] + fl * ala, C[2] - lz * ala - tz * cu * 0.3]];
            [...pts, ...pts2].forEach((P, j) => G.setXYZ(i * 6 + j, P[0], P[1], P[2]));
          });
          G.needsUpdate = true;
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
