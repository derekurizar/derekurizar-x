// Pieza «flancocrater» (ficha: flancocrater.json; reglas: scripts/maqueta_tipos/flancocrater.py): un VOLCÁN GRANDE Y DORMIDO
// (genérico, «Esquema»: ni su forma ni la del cráter son las reales) cuyo FLANCO REVIENTA y deja un cráter abierto hacia un lado,
// con la pared de capas al descubierto; después BROTAN DOMOS de lava dentro del cráter, en fila de este a oeste, y solo uno
// queda encendido. Centrado en `lugar` (la cumbre) y orientado por `rumbo_flanco` (u: hacia el flanco que revienta; v: a su
// izquierda). METROS × `tamano`.
// - EL CONO (la misma cuenta que flancocrater.py → `cono`): punta aguda, HS = 1300 m sobre el suelo y RB = 3200 m de radio de
//   base (maqueta, no a escala), costillas y diez cárcavas radiales; arriba roca y arena, luego zacate, abajo bosque genérico
//   (`bosque` lo densifica); un anillo de lomas bajas al fondo.
// - EL CRÁTER (`corte`): una olla de `ancho_crater_m` de ancho centrada en el flanco (a 0.42 RB de la cumbre), de paredes
//   empinadas atrás y a los lados y ABIERTA pendiente abajo (el piso sale al flanco). La pared muestra capas alternadas.
// - LAS FASES («la fase manda»: lo escrito en el cuadro; sin evento, su parámetro):
//   · reventar (0–1): 0 = el volcán entero; una columna VERTICAL de ceniza y pómez clara sube del flanco (0.04–0.5), arriba se
//     abre y oscurece el cielo cercano, cae pómez; el flanco se hunde (0.08–0.45) y queda el cráter; la columna se va (0.72–1).
//     Sin lava ni bloques encendidos.
//   · brotar (0–1): los domos crecen uno tras otro (1 / domos cada uno: 0.25 con cuatro), el primero en el centro del hueco y
//     los siguientes hacia el oeste. Mientras crece, un domo brilla de noche; al terminar solo queda encendido el `activo`.
//     brotar > 0 da el cráter por abierto.
// - CON VIDA (seek puro, todo de t): el domo activo suelta bocanadas regulares de gas y ceniza oscura y le caen rocas por el
//   frente, pendiente abajo (de noche, incandescentes); los domos apagados quedan grises, con espinas y lajas en la cumbre.
// - DE NOCHE (ES.noche): brillan el domo activo (o el que crece), su resplandor y las rocas que caen. De día, nada brilla.
// PUBLICA en MAQ.FLANCOCRATER: {cono, corte, alto, domos, domoH, perfil, HS, RB, XC, piezas[id] = {W2(u, v) → [x, y],
// domo(i) → [x, y, z] (three), estado() → {reventar, brotar, crecido[], activo}}} y sus lugares (cumbre, flanco, crater,
// pared, domo-1…domo-N). Sin colores escritos (ctx.tonos, ctx.COL); sin texto; nadie en la escena.
(function (MAQ) {
  const HS = 1300, RB = 3200, XC = 0.42, TAU = 2 * Math.PI, NG = 10;
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const fase = (s) => ((s * 0.6180339887) % 1) * TAU;
  const envolver = (a) => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
  const perfil = (x) => (x >= 1 ? 0 : HS * Math.pow(1 - Math.max(0, x), 1.15));
  // el cono entero (m sobre el suelo del mundo) en (u, v) locales
  const cono = (u, v, ph) => {
    const r = Math.hypot(u, v), x = r / RB;
    if (x >= 1) return 0;
    const th = Math.atan2(v, u);
    let h = perfil(x);
    h += 14 * Math.sin(th * 23 + ph + 2 * Math.sin(x * 11 + ph)) * 4 * x * (1 - x) * Math.min(1, x / 0.05);
    for (let k = 0; k < NG; k++) {
      const f = Math.min(1, Math.max(0, (x - 0.06) / 0.9)), d = (22 + 10 * Math.sin(k * 2.3 + ph)) * Math.pow(Math.sin(Math.PI * f), 0.7);
      if (d <= 0) continue;
      const eje = k * TAU / NG + 0.3 * Math.sin(k * 1.7 + ph) + 0.08 * Math.sin(x * 7 + k);
      const m = envolver(th - eje) * r / (18 + 60 * x);
      if (Math.abs(m) < 3.5) h -= d * Math.exp(-m * m);
    }
    return h;
  };
  // lo que el cráter le quita al cono (con el flanco ya reventado) → [corte (m), mask (1 = dentro), q (distancia normalizada)]
  const corte = (u, v, ph, Ru) => {
    const uc = XC * RB, du = u - uc, dv = v, Rua = du < 0 ? Ru : 1.6 * Ru;
    const q = Math.hypot(du / Rua, dv / Ru);
    if (q >= 1) return [0, 0, q];
    const mask = 1 - liso(0.84, 1.0, q), D = 0.35 * Ru;
    let fl = du <= 0 ? perfil(uc / RB) - D + 0.22 * (-du) : perfil((uc + du) / RB) - D * (1 - liso(0, 1.2 * Ru, du));
    fl += 0.12 * D * (dv / Ru) * (dv / Ru) + 6 * Math.sin(u / 57 + ph) * Math.sin(v / 43 - ph);
    return [mask * Math.max(0, cono(u, v, ph) - fl), mask, q];
  };
  const alto = (u, v, ph, Ru, k) => cono(u, v, ph) - (k > 0 ? k * corte(u, v, ph, Ru)[0] : 0);
  // dónde nace cada domo (u, v locales): el primero en el centro del hueco y los siguientes hacia el oeste del mundo
  const domos = (n, rumbo, Ru) => {
    const a = (180 - rumbo) * Math.PI / 180, c0 = XC * RB + 0.08 * Ru, P = [];
    for (let i = 0; i < n; i++) { const s = i * 0.27 * Ru; P.push([c0 + s * Math.cos(a), s * Math.sin(a)]); }
    return P;
  };
  // la altura de un domo (m sobre el piso del cráter) a rr de su centro, en el ángulo th
  const domoH = (rr, th, Rd, Hd, i) => {
    const re = Rd * (1 + 0.12 * Math.sin(4 * th + i * 1.9) + 0.06 * Math.sin(9 * th + i));
    const s = rr / re;
    if (s >= 1) return 0;
    return Hd * Math.pow(1 - s * s, 0.55) * (1 + 0.1 * Math.sin(3 * th + i * 2.7));
  };
  MAQ.FLANCOCRATER = { cono, corte, alto, domos, domoH, perfil, HS, RB, XC, piezas: {} };

  MAQ.PIEZAS.flancocrater = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      // ---- los tonos (todos del estilo)
      const cRoca = tonos.muro.clone().lerp(tonos.asfalto, 0.6).multiplyScalar(oscuro ? 1.0 : 0.72);
      const cArena = tonos.asfalto.clone().lerp(tonos.arena, 0.45).lerp(tonos.muro, 0.15).multiplyScalar(oscuro ? 1.05 : 0.8);
      const cZacate = tonos.campo.clone().lerp(lin(COL.tierra_alta), 0.4).lerp(cArena, 0.25);
      const cBosque = tonos.verde.clone().lerp(tonos.campo2, 0.45).multiplyScalar(oscuro ? 0.95 : 0.78);
      const cPasto = tonos.campo.clone(), cPasto2 = tonos.campo2.clone();
      const cSierra = cBosque.clone().lerp(tonos.campo2, 0.3).lerp(lin(COL.costa), 0.08);
      const cConif = tonos.verde.clone().lerp(tonos.campo2, 0.3).multiplyScalar(dia ? 0.58 : oscuro ? 1.0 : 0.72);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.15).multiplyScalar(oscuro ? 1.4 : dia ? 0.82 : 0.92);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
      const cCapaA = tonos.arena.clone().lerp(tonos.muro, 0.35).multiplyScalar(oscuro ? 1.0 : 0.92);
      const cCapaB = tonos.asfalto.clone().lerp(tonos.muro, 0.3).lerp(tonos.techo, 0.15).multiplyScalar(oscuro ? 1.1 : 0.62);
      const cEscombro = cRoca.clone().lerp(cArena, 0.45);
      const cPomez = tonos.muro.clone().lerp(lin(COL.costa), 0.12).lerp(tonos.arena, 0.2).multiplyScalar(oscuro ? 0.9 : 1.0);
      const cDomo = tonos.muro.clone().lerp(tonos.asfalto, 0.48).lerp(tonos.techo, 0.08).multiplyScalar(oscuro ? 1.05 : 0.8);
      const cFuego = lin(COL.luces).lerp(tonos.mal, 0.72);
      const cClara = tonos.muro.clone().lerp(lin(COL.costa), 0.25).multiplyScalar(oscuro ? 0.85 : noche ? 0.7 : 1.0);
      const cOscura = tonos.asfalto.clone().lerp(lin(COL.tierra_media), 0.25).lerp(tonos.muro, 0.15).multiplyScalar(oscuro ? 1.1 : noche ? 0.7 : 0.7);
      const cBloque = tonos.asfalto.clone().lerp(tonos.linea, 0.3).multiplyScalar(oscuro ? 1.1 : 0.5);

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
        for (let i = 0; i < seg; i++) {
          const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg, am = (a0 + a1) / 2;
          const o = (a) => [Math.cos(a) * r, 0, Math.sin(a) * r], va = o(a0), vb = o(a1);
          cara(acc, [[A[0] + va[0], A[1], A[2] + va[2]], [A[0] + vb[0], A[1], A[2] + vb[2]], [B[0] + vb[0], B[1], B[2] + vb[2]], [B[0] + va[0], B[1], B[2] + va[2]]],
            col, [Math.cos(am), 0, Math.sin(am)]);
        }
      };
      const conoP = (acc, P, r, h, seg, col, inc) => {
        const T = [P[0] + (inc ? inc[0] : 0), P[1] + h, P[2] + (inc ? inc[1] : 0)];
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
      const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K, ph = fase(p.semilla), Ru = clamp(+p.ancho_crater_m || 1500, 500, 2000) / 2;
        const r = p.rumbo_flanco * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.suelo(x, y) + h * M, -y]; };
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const polar = (x, th) => [x * RB * Math.cos(th), x * RB * Math.sin(th)];
        const nueva = () => malla.nueva();
        const uc = XC * RB, fBos = clamp(+p.bosque || 0, 0, 1), nD = clamp(Math.round(+p.domos || 4), 1, 4);

        // ================= el cono, entero (0) y reventado (1): la misma malla, posiciones y tonos que se mezclan por cuadro
        const NR = 90, NS = 240, P0 = [], P1 = [], C0 = [], C1 = [];
        for (let i = 0; i <= NR; i++) {
          const x = 0.002 + 0.998 * Math.pow(i / NR, 1.2), f0 = [], f1 = [], c0 = [], c1 = [];
          for (let j = 0; j <= NS; j++) {
            const th = -Math.PI + TAU * (j % NS) / NS, [u, v] = polar(x, th), h = cono(u, v, ph), [cut, mask] = corte(u, v, ph, Ru);
            f0.push(E(u, v, h - 0.6)); f1.push(E(u, v, h - cut - 0.6));
            const n1 = ruido(u, v, 260, 11), n2 = ruido(u, v, 45, 12);
            let c;
            if (x < 0.1) c = cRoca.clone().lerp(cArena, 0.4 * n1);
            else if (x < 0.3) c = cArena.clone().lerp(cZacate, liso(0.1, 0.3, x) * (0.4 + 0.6 * n1)).lerp(cRoca, 0.2 * n2);
            else c = cBosque.clone().lerp(cZacate, 1 - liso(0.28, 0.42, x)).lerp(cPasto2, 0.3 * n1).lerp(cPasto, 0.35 * liso(0.85, 1, x));
            c.multiplyScalar(0.9 + 0.14 * n2);
            c0.push(c);
            // reventado: la pared en capas, el piso de escombro y un abanico de pómez clara que sale por la boca
            let d = c.clone();
            const du = u - uc, fan = Math.exp(-Math.pow((du - 1.5 * Ru) / (1.3 * Ru), 2) - Math.pow(v / (1.2 * Ru), 2));
            d.lerp(cPomez, 0.4 * fan * (0.6 + 0.4 * n1));
            if (cut > 2) {
              const hab = h - cut, band = 0.5 + 0.5 * Math.sin(hab / 16 + 0.8 * Math.sin(hab / 41 + ph) + 0.0015 * v);
              const capa = cCapaA.clone().lerp(cCapaB, liso(0.3, 0.7, band)).multiplyScalar(0.92 + 0.12 * n2);
              const piso = cEscombro.clone().lerp(cPomez, 0.25 + 0.25 * n1).multiplyScalar(0.9 + 0.15 * n2);
              const pared = (1 - liso(0.93, 0.995, mask)) * liso(2, 18, cut);
              d = piso.lerp(capa, pared);
            }
            c1.push(d);
          }
          P0.push(f0); P1.push(f1); C0.push(c0); C1.push(c1);
        }
        const t0 = nueva(); lamina(t0, P0, C0);
        const t1 = nueva(); lamina(t1, P1, C1);
        const pos0 = new Float32Array(t0.pos), pos1 = new Float32Array(t1.pos), col0 = new Float32Array(t0.col), col1 = new Float32Array(t1.col);
        const matT = malla.material({ desfase: 0, textura: 0.2 });
        const mT = malla.poner(t0, matT, 2);
        const geoT = mT.geometry;

        // ================= las lomas al fondo (solo horizonte)
        const sierra = nueva(), NRs = 12, NSs = 120, Ps = [], Cs = [];
        for (let i = 0; i <= NRs; i++) {
          const x = 1.0 + 0.6 * i / NRs, fila = [], filc = [];
          for (let j = 0; j <= NSs; j++) {
            const th = -Math.PI + TAU * (j % NSs) / NSs, [u, v] = polar(x, th);
            const e = liso(1.0, 1.12, x) * (1 - liso(1.45, 1.6, x)), cr = 0.55 + 0.45 * Math.sin(th * 3 + ph) * Math.sin(th * 7.3 + 1.1) + 0.3 * ruido(u, v, 700, 13);
            fila.push(E(u, v, e * (60 + 160 * Math.max(0, cr)) - 1.2));
            filc.push(cSierra.clone().lerp(cPasto2, 0.25 * ruido(u, v, 500, 14)).multiplyScalar(0.92 + 0.1 * ruido(u, v, 150, 15)));
          }
          Ps.push(fila); Cs.push(filc);
        }
        lamina(sierra, Ps, Cs);
        malla.poner(sierra, malla.material({ desfase: 0 }), 1);

        // ================= vegetación genérica: fuera del cráter siempre; la de dentro se va cuando revienta
        const vegF = nueva(), vegD = nueva();
        const arbol = (acc, P, al, k) => {
          if (hz(k, 45) < 0.62) {
            tubo(acc, [P[0], P[1] - 0.8 * M, P[2]], [P[0], P[1] + al * 0.35 * M, P[2]], 0.04 * al * M, 4, cTronco);
            for (let j = 0; j < 2; j++) conoP(acc, [P[0], P[1] + al * (0.25 + 0.3 * j) * M, P[2]], al * (0.3 - 0.09 * j) * M, al * (0.5 - 0.08 * j) * M, 6,
              cConif.clone().multiplyScalar(0.88 + 0.2 * hz(k, 20 + j)));
          } else {
            tubo(acc, [P[0], P[1] - 0.8 * M, P[2]], [P[0], P[1] + al * 0.6 * M, P[2]], 0.05 * al * M, 4, cTronco);
            gema(acc, [P[0], P[1] + al * 0.72 * M, P[2]], al * 0.36 * M, al * 0.28 * M, al * 0.34 * M, TAU * hz(k, 30), cCopa.clone().multiplyScalar(0.85 + 0.25 * hz(k, 31)));
          }
        };
        const NARB = Math.round(110 + 360 * fBos);
        for (let k = 0, n = 0; k < NARB * 8 && n < NARB; k++) {
          const x = 0.3 + 0.68 * Math.sqrt(hz(k, 40)), th = -Math.PI + TAU * hz(k, 41), [u, v] = polar(x, th);
          if (ruido(u, v, 300, 42) < 0.35 - 0.25 * fBos || hz(k, 43) > 0.35 + 0.6 * liso(0.3, 0.5, x)) continue;
          const [, , q] = corte(u, v, ph, Ru);
          const al = 26 + 14 * hz(k, 44), P = E(u, v, cono(u, v, ph) - 0.6);
          arbol(q < 1.06 ? vegD : vegF, P, al, k);
          n++;
        }
        malla.poner(vegF, malla.material({}), 3);
        const mVegD = vegD.idx.length ? malla.poner(vegD, malla.material({}), 3) : null;

        // ================= los domos: cada uno su malla (crece con la escala desde su base) y su parte encendida
        const DP = domos(nD, p.rumbo_flanco, Ru), dom = [];
        for (let i = 0; i < nD; i++) {
          const [cu, cv] = DP[i], Rd = 0.19 * Ru * (0.9 + 0.2 * hz(i, 300)), Hd = 0.6 * Rd;
          const piso = alto(cu, cv, ph, Ru, 1), A = E(cu, cv, piso);
          const rel = (Q) => [Q[0] - A[0], Q[1] - A[1], Q[2] - A[2]];
          const acc = nueva(), luz = nueva(), Pd = [], Cd = [];
          const cD = cDomo.clone().multiplyScalar(0.9 + 0.18 * hz(i, 301));
          const NRd = 13, NSd = 40;
          for (let a = 0; a <= NRd + 1; a++) {
            const fila = [], filc = [];
            for (let j = 0; j <= NSd; j++) {
              const th = TAU * (j % NSd) / NSd;
              let rr, hh;
              if (a <= NRd) { rr = Rd * 1.02 * Math.pow(a / NRd, 0.9); }
              else rr = Rd * 1.18;
              const u = cu + rr * Math.cos(th), v = cv + rr * Math.sin(th);
              const base = alto(u, v, ph, Ru, 1);
              if (a <= NRd) hh = domoH(rr, th, Rd, Hd, i) + (a > 0 && a < NRd ? 0.07 * Hd * (ruido(u, v, 22, 310 + i) - 0.5) : 0);
              else hh = -0.12 * Rd;
              fila.push(rel(E(u, v, base + hh)));
              filc.push(cD.clone().lerp(cRoca, 0.35 * ruido(u, v, 40, 320 + i)).multiplyScalar(0.85 + 0.25 * ruido(u, v, 12, 330 + i)));
            }
            Pd.push(fila); Cd.push(filc);
          }
          lamina(acc, Pd, Cd);
          const sup = (rr, th) => { const u = cu + rr * Math.cos(th), v = cv + rr * Math.sin(th); return [u, v, alto(u, v, ph, Ru, 1) + domoH(rr, th, Rd, Hd, i)]; };
          // espinas y lajas en la cumbre (genéricas, sin tamaño afirmado) y bloques sueltos al pie
          for (let k = 0; k < 6; k++) {
            const rr = Rd * 0.45 * Math.sqrt(hz(i * 50 + k, 340)), th = TAU * hz(i * 50 + k, 341), [u, v, z] = sup(rr, th);
            const al = Hd * (0.18 + 0.22 * hz(i * 50 + k, 342)), inc = [(hz(i * 50 + k, 343) - 0.5) * al * 0.5 * M, (hz(i * 50 + k, 344) - 0.5) * al * 0.5 * M];
            conoP(acc, rel(E(u, v, z - 2)), (4 + 5 * hz(i * 50 + k, 345)) * M, al * M, 5, cD.clone().lerp(cRoca, 0.4).multiplyScalar(0.8 + 0.3 * hz(i * 50 + k, 346)), inc);
          }
          for (let k = 0; k < 7; k++) {
            const rr = Rd * 0.6 * Math.sqrt(hz(i * 50 + k, 350)), th = TAU * hz(i * 50 + k, 351), [u, v, z] = sup(rr, th);
            gema(acc, rel(E(u, v, z + 3)), (12 + 10 * hz(i * 50 + k, 352)) * M, (3 + 2 * hz(i * 50 + k, 353)) * M, (7 + 6 * hz(i * 50 + k, 354)) * M, TAU * hz(i * 50 + k, 355),
              cD.clone().lerp(cCapaA, 0.2).multiplyScalar(0.85 + 0.3 * hz(i * 50 + k, 356)));
          }
          for (let k = 0; k < 26; k++) {
            const rr = Rd * (0.85 + 0.5 * hz(i * 60 + k, 360)), th = TAU * hz(i * 60 + k, 361), u = cu + rr * Math.cos(th), v = cv + rr * Math.sin(th);
            const rb = 3 + 8 * Math.pow(hz(i * 60 + k, 362), 2);
            gema(acc, rel(E(u, v, alto(u, v, ph, Ru, 1) + rb * 0.3)), rb * 1.3 * M, rb * 0.8 * M, rb * M, TAU * hz(i * 60 + k, 363), cD.clone().multiplyScalar(0.75 + 0.35 * hz(i * 60 + k, 364)));
          }
          // lo que brilla de noche: grietas en la cumbre y el frente pendiente abajo
          for (let k = 0; k < 16; k++) {
            const frente = k >= 9, rr = frente ? Rd * (0.55 + 0.35 * hz(i * 70 + k, 370)) : Rd * 0.42 * Math.sqrt(hz(i * 70 + k, 371));
            const th = frente ? (hz(i * 70 + k, 372) - 0.5) * 1.4 : TAU * hz(i * 70 + k, 373), [u, v, z] = sup(rr, th);
            gema(luz, rel(E(u, v, z + 1.5)), (7 + 7 * hz(i * 70 + k, 374)) * M, 2.5 * M, (4 + 5 * hz(i * 70 + k, 375)) * M, TAU * hz(i * 70 + k, 376),
              cFuego.clone().multiplyScalar(0.75 + 0.35 * hz(i * 70 + k, 377)));
          }
          malla.marcarLuz(luz, 0, 1);
          const mD = malla.poner(acc, malla.material({ desfase: 1 }), 4); mD.position.set(A[0], A[1], A[2]);
          const matL = malla.material({ desfase: 2, luz: true }), mL = malla.poner(luz, matL, 5); mL.position.set(A[0], A[1], A[2]);
          dom.push({ cu, cv, Rd, Hd, A, piso, mD, mL, matL, cima: E(cu, cv, piso + Hd) });
        }

        // ================= las partículas: rocas (núcleo y brillo) y humo (columna, pómez, bocanadas, polvo)
        const NB = 220, NA = 560;
        const uPx = { value: 1 };
        const geoB = new THREE.BufferGeometry(), posB = new Float32Array(NB * 3), sB = new Float32Array(NB), cB = new Float32Array(NB);
        geoB.setAttribute("position", new THREE.BufferAttribute(posB, 3)); geoB.setAttribute("aS", new THREE.BufferAttribute(sB, 1)); geoB.setAttribute("aC", new THREE.BufferAttribute(cB, 1));
        const matBn = new THREE.ShaderMaterial({ uniforms: { uPx, cR: { value: cBloque.clone() }, cF: { value: cFuego.clone() }, uK: { value: noche ? 1.0 : 0.0 } }, transparent: true, depthWrite: false,
          vertexShader: "uniform float uPx; attribute float aS, aC; varying float vC; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aS > 0.0 && aC < 1.5 ? clamp(aS * uPx / max(1e-3, -mv.z), 2.0, 30.0) : 0.0; vC = aC; }",
          fragmentShader: sRGB + "uniform vec3 cR, cF; uniform float uK; varying float vC; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; vec3 c = mix(cR, cF * 1.2, clamp(vC * uK, 0.0, 1.0)); gl_FragColor = vec4(srgb(c), 1.0); }" });
        const mBn = new THREE.Points(geoB, matBn); mBn.frustumCulled = false; mBn.renderOrder = 7; scene.add(mBn);
        const matBg = new THREE.ShaderMaterial({ uniforms: { uPx, cF: { value: cFuego.clone() }, uK: { value: noche ? 0.85 : 0.0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: "uniform float uPx; attribute float aS, aC; varying float vC; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); float k = aC >= 1.5 ? aC - 1.5 : aC; gl_Position = projectionMatrix * mv; gl_PointSize = aS > 0.0 && k > 0.02 ? clamp(aS * (aC >= 1.5 ? 1.0 : 5.0) * uPx / max(1e-3, -mv.z), 4.0, 700.0) : 0.0; vC = k; }",
          fragmentShader: sRGB + "uniform vec3 cF; uniform float uK; varying float vC; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * min(1.4, vC) * exp(-r * r * 5.0); gl_FragColor = vec4(srgb(cF) * a, a); }" });
        const mBg = new THREE.Points(geoB, matBg); mBg.frustumCulled = false; mBg.renderOrder = 11; scene.add(mBg);

        const geoA = new THREE.BufferGeometry(), posA = new Float32Array(NA * 3), sA = new Float32Array(NA), aA = new Float32Array(NA), kA = new Float32Array(NA), fA = new Float32Array(NA);
        geoA.setAttribute("position", new THREE.BufferAttribute(posA, 3)); geoA.setAttribute("aS", new THREE.BufferAttribute(sA, 1));
        geoA.setAttribute("aA", new THREE.BufferAttribute(aA, 1)); geoA.setAttribute("aK", new THREE.BufferAttribute(kA, 1)); geoA.setAttribute("aF", new THREE.BufferAttribute(fA, 1));
        const matA = new THREE.ShaderMaterial({ uniforms: { uPx, cC: { value: cClara.clone() }, cG: { value: cOscura.clone() }, cF: { value: cFuego.clone() }, uF: { value: noche ? 1.0 : 0.0 } },
          transparent: true, depthWrite: false,
          vertexShader: "uniform float uPx; attribute float aS, aA, aK, aF; varying float vA, vK, vF; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.003 ? clamp(aS * uPx / max(1e-3, -mv.z), 2.0, 900.0) : 0.0; vA = aA; vK = aK; vF = aF; }",
          fragmentShader: sRGB + "uniform vec3 cC, cG, cF; uniform float uF; varying float vA, vK, vF; void main(){ vec2 q = gl_PointCoord - 0.5; float r = length(q) * 2.0; if (r > 1.0) discard; float a = vA * exp(-r * r * 2.4); if (a < 0.004) discard; vec3 c = mix(cC, cG, vK) * (0.82 + 0.3 * (0.5 - q.y)); c = mix(c, cF, clamp(vF * uF * (0.6 + q.y), 0.0, 0.8)); gl_FragColor = vec4(srgb(c), a); }" });
        const mA = new THREE.Points(geoA, matA); mA.frustumCulled = false; mA.renderOrder = 9; scene.add(mA);

        const pub = { W2, domo: (i) => (dom[i] ? dom[i].cima.slice() : null), estado: () => ({ reventar: 0, brotar: 0, crecido: [], activo: -1 }) };
        MAQ.FLANCOCRATER.piezas[p.id] = pub;
        return { id: p.id, p, M, Ru, ph, hz, E, nD, dom, pub, uPx, mT, geoT, pos0, pos1, col0, col1, mVegD,
          NB, NA, posB, sB, cB, geoB, posA, sA, aA, kA, fA, geoA };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const { p, M, Ru, ph, hz, E, nD, dom } = s;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        // ---- la fase manda: lo escrito en este cuadro; sin evento, el parámetro
        const lee = (n, def) => (ctx.faseEscrita && ctx.faseEscrita(s.id, n) ? clamp(ctx.fase(s.id, n), 0, 1) : def);
        const fRev = lee("reventar", clamp(+p.reventar || 0, 0, 1)), fBro = lee("brotar", clamp(+p.brotar || 0, 0, 1));
        const kCut = fBro > 0 ? 1 : liso(0.08, 0.45, fRev);
        // ---- el cono: del entero al reventado
        const P = s.geoT.attributes.position.array, C = s.geoT.attributes.color.array;
        for (let i = 0; i < P.length; i++) { P[i] = s.pos0[i] + (s.pos1[i] - s.pos0[i]) * kCut; C[i] = s.col0[i] + (s.col1[i] - s.col0[i]) * kCut; }
        s.geoT.attributes.position.needsUpdate = true; s.geoT.attributes.color.needsUpdate = true;
        if (s.mVegD) s.mVegD.visible = kCut < 0.3;
        let nb = 0, na = 0;
        const bloque = (Q, rad, cal) => { if (nb >= s.NB) return; s.posB.set(Q, nb * 3); s.sB[nb] = rad * 2 * M; s.cB[nb] = cal; nb++; };
        const halo = (Q, d, k) => { if (nb >= s.NB) return; s.posB.set(Q, nb * 3); s.sB[nb] = d * M; s.cB[nb] = 1.5 + k; nb++; };
        const humo = (x, y, z, d, a, k, f) => { if (na >= s.NA || a < 0.003) return; s.posA[na * 3] = x; s.posA[na * 3 + 1] = y; s.posA[na * 3 + 2] = z; s.sA[na] = d * M; s.aA[na] = a; s.kA[na] = k; s.fA[na] = f; na++; };
        const uc = MAQ.FLANCOCRATER.XC * MAQ.FLANCOCRATER.RB;

        // ---- reventar: la columna vertical de ceniza y pómez clara, su paraguas y la pómez que cae
        if (fRev > 0.02 && fRev < 1 && !(fBro > 0)) {
          const sube = liso(0.04, 0.5, fRev), va = 1 - liso(0.72, 1.0, fRev), abre = liso(0.35, 0.8, fRev);
          const H = 3600 * sube, base = MAQ.FLANCOCRATER.perfil(uc / MAQ.FLANCOCRATER.RB) - 0.35 * Ru * kCut * 0.6;
          const O = E(uc + 0.1 * Ru, 0, base);
          for (let j = 0; j < 190; j++) {
            const sj = (j / 190 + t / 38) % 1;
            if (sj * 3600 > H) continue;
            const z = base + sj * 3600, ang = 6.283 * hz(j, 400), wob = (30 + 160 * sj) * Math.sin(t * 0.3 + j * 2.1);
            const rad = (60 + 420 * Math.pow(sj, 0.9)) * (0.4 + 0.6 * hz(j, 401));
            const Q = E(uc + 0.1 * Ru + Math.cos(ang) * rad * 0.5 + wob * 0.3, Math.sin(ang) * rad * 0.5, z);
            const a = 0.8 * va * liso(0, 0.03, sj) * (1 - liso(H / 3600 - 0.06, H / 3600 + 0.001, sj));
            humo(Q[0], Q[1], Q[2], 220 + 700 * Math.pow(sj, 0.8), a, 0.08 + 0.25 * sj, 0);
          }
          // el paraguas: se abre arriba y oscurece el cielo cercano
          for (let j = 0; j < 110 && abre > 0; j++) {
            const ang = 6.283 * hz(j, 410), R = (500 + 3600 * abre) * Math.sqrt(hz(j, 411)), dz = (hz(j, 412) - 0.5) * 500;
            const ondula = 60 * Math.sin(t * 0.25 + j);
            const Q = E(uc + Math.cos(ang) * R, Math.sin(ang) * R, base + H + dz + ondula - 0.12 * R);
            humo(Q[0], Q[1], Q[2], 900 + 900 * abre * hz(j, 413), 0.62 * va * abre * (1 - 0.4 * R / (4100)), 0.35 + 0.35 * hz(j, 414), 0);
          }
          // la pómez que cae alrededor (puntos claros chicos)
          for (let j = 0; j < 90 && abre > 0; j++) {
            const ang = 6.283 * hz(j, 420), R = (400 + 3000 * abre) * Math.sqrt(hz(j, 421)), c = (t / 9 + hz(j, 422)) % 1;
            const Q = E(uc + Math.cos(ang) * R, Math.sin(ang) * R, (base + H * 0.9) * (1 - c));
            humo(Q[0], Q[1], Q[2], 40 + 30 * hz(j, 423), 0.7 * va * abre * liso(0, 0.1, c), 0.05, 0);
          }
        }

        // ---- brotar: los domos crecen uno tras otro; solo queda encendido el activo
        const seg = 1 / nD, crec = [];
        let cur = -1;
        for (let i = 0; i < nD; i++) { const g = clamp((fBro - i * seg) / seg, 0, 1); crec.push(g); if (g > 0) cur = i; }
        const act = cur < 0 ? -1 : Math.min(p.activo > 0 ? Math.min(nD, p.activo) - 1 : nD - 1, cur);
        for (let i = 0; i < nD; i++) {
          const D = dom[i], g = crec[i], e = 1 - (1 - g) * (1 - g), vis = g > 0.002;
          D.mD.visible = vis; D.mL.visible = vis && ctx.ES.noche;
          if (!vis) continue;
          const sx = 0.3 + 0.7 * e;
          D.mD.scale.set(sx, e, sx); D.mL.scale.set(sx, e, sx);
          const lit = g < 1 || i === act ? 1 : 0;
          if (ctx.malla.encender) ctx.malla.encender(D.matL, lit);
          D.mL.visible = vis && ctx.ES.noche && lit > 0;
          if (lit && ctx.ES.noche) halo(E(D.cu, D.cv, D.piso + D.Hd * e * 0.8), D.Rd * 2.4, 0.55);
        }
        // ---- la vida del domo activo: bocanadas regulares de gas y ceniza oscura y rocas que caen por el frente
        if (act >= 0 && crec[act] > 0.6) {
          const D = dom[act], vivo = liso(0.6, 1, crec[act]), e = 1 - (1 - crec[act]) * (1 - crec[act]);
          const PER = 32, n0 = Math.floor(t / PER);
          for (let n = n0 - 2; n <= n0; n++) {
            const t0 = n * PER + 0.55 * PER * hz(n + 50, 430), tau = t - t0;
            if (tau < 0 || tau > 55) continue;
            for (let j = 0; j < 18; j++) {
              const k = (n & 1023) * 37 + j, q = hz(k, 431), Hp = (220 + 380 * hz(n + 50, 432)) * (0.3 + 0.7 * q), sube = 1 - Math.exp(-tau / 5);
              const ang = 6.283 * hz(k, 433), ab = (10 + 90 * sube) * hz(k, 434), dr = 3 * tau * (0.3 + 0.7 * q);
              const Q = E(D.cu + Math.cos(ang) * ab + dr, D.cv + Math.sin(ang) * ab, D.piso + D.Hd * e + Hp * sube);
              const a = 0.8 * vivo * liso(0, 1.2, tau) * Math.exp(-tau / 20) * (1 - liso(40, 55, tau));
              humo(Q[0], Q[1], Q[2], (90 + 200 * sube) * (0.7 + 0.6 * hz(k, 435)), a, 0.55 + 0.4 * hz(k, 436), Math.exp(-tau / 4) * (1 - q * 0.5));
            }
          }
          // un hilo de gas tenue entre bocanadas
          for (let j = 0; j < 14; j++) {
            const a = (t / 14 + j / 14 + hz(j, 440)) % 1, Q = E(D.cu + 40 * a, D.cv + 25 * Math.sin(t * 0.2 + j), D.piso + D.Hd * e + 6 + 260 * a);
            humo(Q[0], Q[1], Q[2], 30 + 90 * a, 0.25 * vivo * (1 - a) * liso(0, 0.1, a), 0.3, 0.3 * (1 - a));
          }
          // rocas que caen desde lo alto y el frente, pendiente abajo (u+), y su polvo
          for (let j = 0; j < 46; j++) {
            const c = (t / (9 + 8 * hz(j, 450)) + hz(j, 451)) % 1, th = (hz(j, 452) - 0.5) * 1.3;
            const rr = D.Rd * (0.2 + 2.2 * Math.pow(c, 0.8)), u = D.cu + rr * Math.cos(th), v = D.cv + rr * Math.sin(th);
            const rad = 2 + 5 * Math.pow(hz(j, 453), 2), salto = 6 * Math.abs(Math.sin(t * 3.1 + j * 1.7)) * (1 - c);
            const z = MAQ.FLANCOCRATER.alto(u, v, ph, Ru, 1) + MAQ.FLANCOCRATER.domoH(rr, th, D.Rd, D.Hd, act) * e + rad * 0.6 + salto;
            bloque(E(u, v, z), rad, vivo * (1 - c) * (1 - 0.4 * hz(j, 454)));
            if (j % 3 === 0) { const Qp = E(u - 8, v, z + 6); humo(Qp[0], Qp[1], Qp[2], 25 + 40 * c, 0.25 * vivo * Math.sin(Math.PI * c), 0.5, 0.2 * (1 - c)); }
          }
        }
        s.pub.estado = () => ({ reventar: fRev, brotar: fBro, crecido: crec.slice(), activo: act });
        s.geoB.setDrawRange(0, nb); s.geoA.setDrawRange(0, na);
        for (const n of ["position", "aS", "aC"]) s.geoB.attributes[n].needsUpdate = true;
        for (const n of ["position", "aS", "aA", "aK", "aF"]) s.geoA.attributes[n].needsUpdate = true;
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
