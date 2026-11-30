// Pieza «faldalago» (ficha: faldalago.json; reglas: scripts/maqueta_tipos/faldalago.py): la falda de un volcán genérico
// que baja hasta la orilla de un lago de montaña, con un cantón de casas pequeñas entre la ladera y el agua. Sin lugar real.
// Centrada en `lugar` (el centro del cantón) y orientada por `rumbo` (u: hacia el volcán; v: a su izquierda). METROS × tamano.
// - EL VOLCÁN (la misma cuenta que faldalago.py → `alto`): cono cóncavo con cráter poco hondo, costillas y ocho BARRANCOS
//   (el 0 es el cauce que baja al cantón); roca y ceniza arriba, zacatal, bosque de pinos y latifoliadas, milpas abajo.
// - EL FALDÓN: del pie del cono el suelo baja suave hasta la ORILLA, con la playa angosta y húmeda; el lecho de piedra del
//   cauce cruza el faldón hasta el borde de arriba del cantón.
// - EL CANTÓN: casas pequeñas genéricas (muros de tonos distintos, techos de una o dos aguas, zócalo, puerta, ventana;
//   algunas con un anexo o un tonel), veredas de tierra, árboles entre las casas. Sin material afirmado.
// - EL LAGO: agua con su tono por hondura, destellos que titilan, tul en el agua baja y, si se piden, cayucos en la orilla.
// - CON VIDA (seek puro): lluvia en rayas con viento (`lluvia`), destellos del agua, humo de alguna casa, gente que camina
//   por la vereda de la orilla (`personas`); de noche (ES.noche) y con `ventanas`, ventanas encendidas que tiemblan.
// - EL LODO PROPIO (`lodo_desde` / `despues`; el evento `alud` solo acepta una faldavolcan): lo alto de la ladera se
//   desprende, el frente baja por el cauce con piedras y troncos, cruza el faldón y se abre en un lóbulo sobre la parte
//   alta del cantón (`alcance` 1: hasta el agua). Las casas que tapa se hunden en él y se les apaga la ventana.
// Sin colores escritos (ctx.tonos, ctx.COL); sin texto ni marcas.
(function (MAQ) {
  const US = 760, HS = 460, RB = 640, RC = 0.075, TAU = 2 * Math.PI;
  const U_OR = -70, AP = 10, HV = 0.4, XMAX = 1.45, HA = 0.35, X_ALTA = 0.22, FIN_U = 105;
  const BARR = [[0.08, 26, 1.0], [-0.62, 20, 0.85], [0.7, 22, 0.9], [-1.25, 18, 0.8], [1.32, 18, 0.85],
    [-2.0, 16, 0.8], [2.1, 16, 0.8], [2.8, 14, 0.75]];
  const fase = (s) => ((s * 0.6180339887) % 1) * TAU;
  const liso = (a, b, x) => { if (b <= a) return x >= b ? 1 : 0; const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const orilla = (v, ph) => U_OR + 7 * Math.sin(v / 41 + ph) + 3 * Math.sin(v / 13 + 2 * ph);
  const ejeB = (k, x, ph) => BARR[k][0] + 0.045 * Math.sin(x * 9 + k * 1.7 + ph);
  const hondo = (k, x) => { const f = Math.min(1, Math.max(0, (x - 0.1) / 0.86)); return BARR[k][1] * Math.pow(Math.sin(Math.PI * f), 0.8); };
  const anchoB = (k, x) => (9 + 24 * x) * BARR[k][2];
  // → [h (m sobre el suelo del mundo), g (0–1: fondo de barranco), x (r / RB), th (0 = hacia el cantón)]
  const alto = (u, v, ph) => {
    const f = Math.min(1, Math.max(0, (u - orilla(v, ph) + 3) / 220));
    let h = AP * (1 - (1 - f) * (1 - f)) * (1 - liso(280, 460, Math.abs(v))) * (1 - liso(US + 0.4 * RB, US + RB, u));
    const du = u - US, r = Math.hypot(du, v), x = r / RB, th = Math.atan2(v, -du);
    let g = 0;
    if (x < 1) {
      let c = HS * Math.pow(1 - x, 1.45);
      c *= 1 + 0.035 * Math.sin(7 * th + ph) * 4 * x * (1 - x);
      c += 5 * Math.exp(-Math.pow((x - RC) / 0.025, 2));
      if (x < RC) c -= 38 * (1 - (x / RC) * (x / RC));
      for (let k = 0; k < BARR.length; k++) {
        const d = hondo(k, x); if (d <= 0) continue;
        let dt = th - ejeB(k, x, ph) + Math.PI; dt = ((dt % TAU) + TAU) % TAU - Math.PI;
        const m = dt * r / anchoB(k, x);
        if (Math.abs(m) < 3.5) { const e = Math.exp(-m * m); c -= d * e; g = Math.max(g, e * Math.min(1, d / 8)); }
      }
      h += c;
    }
    return [h, g, x, th];
  };
  const cauceLocal = (ph) => {
    const pts = [];
    for (let x = X_ALTA; x < 0.995; x += 0.01) { const th = ejeB(0, x, ph); pts.push([US - x * RB * Math.cos(th), x * RB * Math.sin(th)]); }
    const th = ejeB(0, 1, ph), pie = [US - RB * Math.cos(th), RB * Math.sin(th)];
    pts.push(pie);
    const fin = [FIN_U, pie[1] * 0.3];
    for (let i = 1; i <= 6; i++) { const f = i / 6; pts.push([pie[0] + (fin[0] - pie[0]) * f, pie[1] + (fin[1] - pie[1]) * f]); }
    return pts;
  };
  MAQ.FALDALAGO = { alto, fase, orilla, cauceLocal, US, HS, RB, U_OR, HA };
  // m533: la interfaz COMÚN de una ladera, por id de pieza, para los eventos que bajan por ella (alud): MAQ.LADERAS[id] =
  // {tipo, alto(u, v) → m (el relieve de la pieza sobre el suelo del mundo, en metros locales: u hacia el volcán, v a su
  // izquierda), ph, US, RB, HS (la cumbre, el radio de base y el alto del cono), x, y, rumbo, tamano (dónde está y cómo va
  // girada), cauce(ph)? (su cauce en metros locales), casas?/casa?(i, hundir_m, apagar) (si sus casas se pueden hundir)}.
  // La llenan faldavolcan, faldalago y faldacanton al armar; cada una conserva además lo suyo (MAQ.FALDA, MAQ.FALDALAGO…).
  MAQ.LADERAS = MAQ.LADERAS || {};

  // ---- el lodo (constantes como las de alud)
  const S0 = 22, RAMPA = 14, CONVEXO = 0.55, PASO = 2.5, NW = 41;

  MAQ.PIEZAS.faldalago = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      // ---- los tonos (todos del estilo)
      const cPasto = tonos.campo.clone(), cPasto2 = tonos.campo2.clone();
      const cBosque = tonos.verde.clone().lerp(tonos.campo2, 0.45).multiplyScalar(oscuro ? 0.95 : 0.8);
      const cTierra = lin(COL.tierra_media).lerp(tonos.arena, 0.35).multiplyScalar(oscuro ? 0.95 : 0.85);
      const cHumeda = cTierra.clone().lerp(tonos.asfalto, 0.35).multiplyScalar(0.72);
      const cRoca = tonos.muro.clone().lerp(tonos.asfalto, 0.45);
      const cCeniza = lin(COL.tierra_alta).lerp(tonos.asfalto, 0.55).multiplyScalar(oscuro ? 1.05 : 0.78);
      const cZacate = cPasto.clone().lerp(lin(COL.tierra_alta), 0.4).multiplyScalar(oscuro ? 1.0 : 0.95);
      const cPino = tonos.verde.clone().lerp(tonos.campo2, 0.3).multiplyScalar(dia ? 0.6 : oscuro ? 1.0 : 0.75);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.12).multiplyScalar(oscuro ? 1.5 : dia ? 0.85 : 0.95);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
      const cMilpa = tonos.bien.clone().lerp(tonos.campo, 0.5).multiplyScalar(oscuro ? 0.75 : 0.72);
      const cSeca = lin(COL.tierra_alta).lerp(tonos.medio, 0.3).multiplyScalar(oscuro ? 0.85 : 0.88);
      const cArado = cTierra.clone().multiplyScalar(0.72);
      const cArena = tonos.arena.clone().lerp(cTierra, 0.35), cArenaM = cArena.clone().lerp(cHumeda, 0.55);
      const cMuros = [tonos.muro.clone().lerp(tonos.arena, 0.25), tonos.muro.clone().lerp(lin(COL.tierra_media), 0.35),
        tonos.muro.clone().lerp(tonos.asfalto, 0.18), tonos.muro.clone().lerp(tonos.techo, 0.2)];
      const cTechos = [tonos.techo.clone(), tonos.techo.clone().lerp(tonos.asfalto, 0.4), tonos.muro.clone().lerp(tonos.asfalto, 0.35),
        tonos.techo.clone().lerp(lin(COL.tierra_media), 0.4)];
      const cZocalo = cRoca.clone().multiplyScalar(0.78);
      const cHueco = tonos.suelo.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.22);
      const cMadera = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.55) : tonos.linea.clone().lerp(tonos.techo, 0.45);
      const cVereda = tonos.calle.clone().lerp(cTierra, 0.6);
      const cLecho = cHumeda.clone().lerp(cRoca, 0.3).multiplyScalar(oscuro ? 1.1 : 0.95);
      const cAgua = tonos.agua.clone(), cAguaH = tonos.agua.clone().multiplyScalar(oscuro ? 0.8 : 0.72).lerp(tonos.linea, 0.06);
      const cAguaB = tonos.agua.clone().lerp(tonos.verde, 0.22).lerp(tonos.arena, 0.12);
      const cTul = tonos.verde.clone().lerp(tonos.bien, 0.3).multiplyScalar(oscuro ? 1.1 : 0.8), cTulP = cTul.clone().lerp(lin(COL.tierra_alta), 0.45);
      const cLuz = lin(COL.luces), cHumo = tonos.muro.clone().lerp(lin(COL.costa), 0.5), cLluvia = lin(COL.costa);
      const cBrillo = tonos.agua.clone().lerp(lin(COL.costa), 0.7);
      const cLodo = lin(COL.tierra_media).lerp(tonos.asfalto, 0.42).multiplyScalar(oscuro ? 1.25 : noche ? 1.1 : 0.9);
      const cLodo2 = cLodo.clone().lerp(tonos.muro, 0.25).multiplyScalar(0.82);
      const cEspuma = cTierra.clone().lerp(tonos.arena, 0.45).multiplyScalar(oscuro ? 1.25 : 1.05);
      if (noche) cEspuma.lerp(lin(COL.acento), 0.22);
      const cFresca = lin(COL.tierra_alta).lerp(cTierra, 0.45).multiplyScalar(oscuro ? 1.1 : 0.95);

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
      const cono = (acc, P, r, h, seg, col) => {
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

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K, ph = fase(p.semilla);
        MAQ.LADERAS[p.id] = { tipo: "faldalago", alto: (u, v) => alto(u, v, ph)[0], ph, US, RB, HS, x: p.x, y: p.y, rumbo: p.rumbo, tamano: K, cauce: cauceLocal, orilla };
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const LL = clamp(p.lluvia, 0, 1), moja = 1 - 0.14 * LL;
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const H = (u, v) => alto(u, v, ph)[0] - HV;                          // lo que se ve del terreno (m locales)
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.suelo(x, y) + h * M, -y]; };
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const polar = (x, th) => [US - x * RB * Math.cos(th), x * RB * Math.sin(th)];
        const enCanton = (u, v) => Math.pow((u - 25) / 82, 2) + Math.pow(v / 155, 2) < 1;
        const mats = [], matsCasa = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const g = acc.grp ? { grupos: Math.max(...acc.grp, 0) } : {};
          const mat = malla.material(Object.assign({}, op || {}, g)); mats.push(mat); if (acc.grp) matsCasa.push(mat); malla.poner(acc, mat, orden); return mat; };
        const nueva = () => malla.nueva();
        const LAGO = clamp(p.lago_m || 500, 150, 1500), LV = 620;

        // ================= las milpas: parcelas por franjas de la falda baja y del faldón a los lados del cantón
        const BANDAS = [0.66, 0.715, 0.77, 0.825, 0.88, 0.935, 0.975, 1.03, 1.09, 1.15], ARCO = 40;
        const parcelas = [];
        for (let b = 0; b + 1 < BANDAS.length; b++) {
          const xm = (BANDAS[b] + BANDAS[b + 1]) / 2, dth = ARCO / (xm * RB), n = Math.floor(1.6 / dth);
          for (let q = -n; q < n; q++) {
            const k = b * 97 + q + 400, t0 = q * dth, t1 = t0 + dth, [mu, mv] = polar(xm, t0 + dth / 2), [, g] = alto(mu, mv, ph);
            if (hz(k, 1) < 0.25 || g > 0.12) continue;
            if (xm > 1 && (enCanton(mu, mv) || Math.abs(t0 + dth / 2) < 0.16 || Math.abs(mv) > 330 || mu < orilla(mv, ph) + 30)) continue;
            const ins = 2.5 + 2.5 * hz(k, 2), kind = hz(k, 3);
            parcelas.push({ x0: BANDAS[b] + ins / RB, x1: BANDAS[b + 1] - ins / RB, t0: t0 + ins / (xm * RB), t1: t1 - ins / (xm * RB),
              tipo: kind < 0.55 ? 0 : kind < 0.82 ? 1 : 2, k });
          }
        }
        const enMilpa = (x, th) => parcelas.some((m) => x > m.x0 - 0.004 && x < m.x1 + 0.004 && th > m.t0 - 0.004 && th < m.t1 + 0.004);

        // ================= el terreno: malla polar (anillos × sectores) del cráter al faldón y la orilla
        const NR = 84, NS = 220, Pv = [], Cv = [];
        for (let i = 0; i <= NR; i++) {
          const x = 0.004 + (XMAX - 0.004) * Math.pow(i / NR, 0.92), fila = [], filc = [];
          for (let j = 0; j <= NS; j++) {
            const th = -Math.PI + TAU * (j % NS) / NS, [u, v] = polar(x, th), [h, g] = alto(u, v, ph), hv = h - HV;
            fila.push(E(u, v, hv));
            const n1 = ruido(u, v, 70, 11), n2 = ruido(u, v, 14, 12);
            let c;
            if (x < 0.13) c = cCeniza.clone().lerp(cRoca, 0.35 * n2);
            else if (x < 0.3) c = cZacate.clone().lerp(cCeniza, 1 - liso(0.12, 0.24, x)).lerp(cRoca, 0.25 * n2 * (1 - liso(0.2, 0.3, x)));
            else if (x < 0.66) c = cBosque.clone().lerp(cZacate, 1 - liso(0.28, 0.36, x)).lerp(cPasto2, 0.3 * n1).lerp(cPasto, liso(0.6, 0.68, x));
            else {
              c = cPasto.clone().lerp(cPasto2, 0.45 * n1).lerp(cTierra, 0.12 * n2);
              if (enCanton(u, v)) c.lerp(cTierra, 0.35 + 0.2 * n2);
              const dO = u - orilla(v, ph);
              if (dO < 16) c.lerp(cArena, 1 - liso(6, 16, dO)).lerp(cArenaM, 1 - liso(-2, 6, dO));
            }
            if (g > 0) c.lerp(cHumeda, 0.6 * g);
            c.multiplyScalar((0.92 + 0.12 * n2) * moja);
            filc.push(c);
          }
          Pv.push(fila); Cv.push(filc);
        }
        const tierra = nueva(); lamina(tierra, Pv, Cv);

        // los surcos de las milpas
        const milpa = nueva();
        for (const m of parcelas) {
          const col = [cMilpa, cSeca, cArado][m.tipo].clone().multiplyScalar(0.9 + 0.15 * hz(m.k, 4));
          const fondo = (m.tipo === 2 ? cArado.clone().multiplyScalar(0.85) : cTierra.clone().multiplyScalar(0.8)).multiplyScalar(moja);
          const NA = 4, prof = (m.x1 - m.x0) * RB, nS = Math.max(4, Math.round(prof / 2.4));
          for (const [w, cc, lev] of [[1, fondo, 0.22], [0.48, col, 0.42]]) {
            for (let s = 0; s < nS; s++) {
              const xa = m.x0 + (m.x1 - m.x0) * s / nS, xb = xa + (m.x1 - m.x0) / nS * w;
              const fila = [], filc = [];
              for (const xx of [xa, xb]) {
                const f = [], fc = [];
                for (let a = 0; a <= NA; a++) { const th = m.t0 + (m.t1 - m.t0) * a / NA, [u, v] = polar(xx, th); f.push(E(u, v, H(u, v) + lev)); fc.push(cc); }
                fila.push(f); filc.push(fc);
              }
              lamina(milpa, fila, filc);
            }
          }
        }

        // ================= los árboles: bosque en la falda media, sueltos abajo; rocas arriba
        const veg = nueva(), solido = nueva();
        const pino = (P, al, k) => {
          tubo(veg, [P[0], P[1] - 0.4 * M, P[2]], [P[0], P[1] + al * 0.35 * M, P[2]], 0.035 * al * M, 4, cTronco);
          for (let j = 0; j < 2; j++) cono(veg, [P[0], P[1] + al * (0.25 + 0.3 * j) * M, P[2]], al * (0.3 - 0.09 * j) * M, al * (0.5 - 0.08 * j) * M, 6,
            cPino.clone().multiplyScalar(0.88 + 0.2 * hz(k, 20 + j)));
        };
        const frondoso = (P, al, k) => {
          tubo(veg, [P[0], P[1] - 0.4 * M, P[2]], [P[0], P[1] + al * 0.6 * M, P[2]], 0.04 * al * M, 5, cTronco);
          for (let j = 0; j < 2; j++) { const a = TAU * hz(k, 30 + j), rr = j ? al * 0.18 : 0;
            gema(veg, [P[0] + Math.cos(a) * rr * M, P[1] + al * (0.72 - 0.08 * j) * M, P[2] + Math.sin(a) * rr * M], al * 0.32 * M, al * 0.24 * M, al * 0.3 * M, a,
              cCopa.clone().multiplyScalar(0.85 + 0.25 * hz(k, 32 + j))); }
        };
        let nArb = 0;
        for (let k = 0; k < 4000 && nArb < 470; k++) {
          const x = Math.sqrt(0.28 * 0.28 + (0.99 * 0.99 - 0.28 * 0.28) * hz(k, 40)), th = -Math.PI + TAU * hz(k, 41), [u, v] = polar(x, th);
          const atras = Math.abs(th) > 1.9 ? 0.45 : 1, n = ruido(u, v, 60, 42);
          const ok = x < 0.66 ? n > 0.33 && hz(k, 43) < 0.75 * atras : n > 0.62 && hz(k, 43) < 0.5 * atras && !enMilpa(x, th);
          if (!ok) continue;
          const P = E(u, v, H(u, v)), al = 12 + 10 * hz(k, 44);
          if (x < 0.46 || (x < 0.6 && hz(k, 45) < 0.35)) pino(P, al, k); else frondoso(P, al * 0.9, k);
          nArb++;
        }
        for (let k = 0; k < 50; k++) {
          const x = 0.08 + 0.14 * hz(k, 50), th = -Math.PI + TAU * hz(k, 51), [u, v] = polar(x, th), rr = 2 + 4 * hz(k, 52);
          gema(solido, E(u, v, H(u, v) + rr * 0.15), rr * 1.3 * M, rr * 0.7 * M, rr * M, TAU * hz(k, 53), cRoca.clone().multiplyScalar(0.75 + 0.35 * hz(k, 54)));
        }

        // ================= el suelo del cantón: el lecho del cauce y las veredas
        const suelos = nueva(), muros = nueva(), techos = nueva(), huecos = nueva(), focos = nueva();
        const brillos = [], humos = [];
        const franja = (acc, pts, w, col, lev, k) => {
          const P = [], C = [];
          for (let i = 0; i < pts.length; i++) {
            const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
            const nu = -(b[1] - a[1]) / L, nv = (b[0] - a[0]) / L, f = [], fc = [];
            for (const d of [-1, -0.5, 0, 0.5, 1]) {
              const ww = w * (1 + 0.15 * (hz(k * 53 + i, 70) - 0.5)), uu = pts[i][0] + nu * d * ww, vv = pts[i][1] + nv * d * ww;
              f.push(E(uu, vv, H(uu, vv) + lev)); fc.push(col.clone().multiplyScalar((0.9 + 0.14 * ruido(pts[i][0], d * 3, 9, 71)) * (Math.abs(d) === 1 ? 0.93 : 1)));
            }
            P.push(f); C.push(fc);
          }
          lamina(acc, P, C);
        };
        const dSeg = (pu, pv, a, b) => { const du = b[0] - a[0], dv = b[1] - a[1], h = clamp(((pu - a[0]) * du + (pv - a[1]) * dv) / ((du * du + dv * dv) || 1), 0, 1);
          return Math.hypot(pu - a[0] - du * h, pv - a[1] - dv * h); };
        const dPol = (pu, pv, pts) => { let m = Infinity; for (let i = 0; i + 1 < pts.length; i++) m = Math.min(m, dSeg(pu, pv, pts[i], pts[i + 1])); return m; };
        const CL = cauceLocal(ph), iPie = CL.findIndex((q) => Math.hypot(q[0] - US, q[1]) >= RB - 1);
        const lecho = [];
        { const a = CL[Math.max(0, iPie - 4)], b = CL[CL.length - 1];
          for (let i = 0; i <= 18; i++) { const f = i / 18; lecho.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f + 3 * Math.sin(Math.PI * f * 2)]); } }
        franja(suelos, lecho, 3.4, cLecho.clone().multiplyScalar(moja), 0.08, 99);
        for (let k = 0; k < 46; k++) {
          const i = Math.floor(hz(k, 80) * lecho.length), [u, v] = lecho[i], rr = 0.3 + 0.7 * hz(k, 81), uu = u + 5 * (hz(k, 82) - 0.5), vv = v + 5 * (hz(k, 83) - 0.5);
          gema(solido, E(uu, vv, H(uu, vv) + 0.08), rr * M, rr * 0.5 * M, rr * 0.8 * M, TAU * hz(k, 84), cRoca.clone().multiplyScalar(0.8 + 0.3 * hz(k, 85)));
        }
        // la vereda de la orilla y dos que suben al borde de arriba
        const vOr = []; for (let v = -300; v <= 300; v += 6) vOr.push([orilla(v, ph) + 13 + 3 * Math.sin(v / 37 + ph), v]);
        const sube = (v0, v1) => { const q = []; const u0 = orilla(v0, ph) + 13; for (let i = 0; i <= 24; i++) { const f = i / 24; q.push([u0 + (112 - u0) * f, v0 + (v1 - v0) * f + 5 * Math.sin(f * 5 + v0)]); } return q; };
        const VEREDAS = [vOr, sube(-58, -30), sube(64, 92)];
        VEREDAS.forEach((q, i) => franja(suelos, q, 1.5, cVereda.clone().multiplyScalar(moja * moja), 0.06, 200 + i));

        // ================= las casas
        const marco = (cu, cv, ang) => {
          const a = ang + r, ax = Math.cos(a), ay = Math.sin(a), [cx, cy] = W2(cu, cv), y0 = ctx.suelo(cx, cy) + H(cu, cv) * M;
          const F = (s, t, y) => [cx + (ax * s - ay * t) * M, y0 + y * M, -(cy + (ay * s + ax * t) * M)];
          return { F, S: [ax, 0, -ay], T: [-ay, 0, -ax] };
        };
        const neg = (d) => [-d[0], -d[1], -d[2]], UP = [0, 1, 0];
        const caja = (acc, B, s0, s1, t0, t1, y0, y1, col, sinTapa) => {
          const F = B.F;
          if (!sinTapa) cara(acc, [F(s0, t0, y1), F(s1, t0, y1), F(s1, t1, y1), F(s0, t1, y1)], col, UP);
          cara(acc, [F(s1, t0, y0), F(s1, t1, y0), F(s1, t1, y1), F(s1, t0, y1)], col.clone().multiplyScalar(0.97), B.S);
          cara(acc, [F(s0, t0, y0), F(s0, t1, y0), F(s0, t1, y1), F(s0, t0, y1)], col.clone().multiplyScalar(0.97), neg(B.S));
          cara(acc, [F(s0, t1, y0), F(s1, t1, y0), F(s1, t1, y1), F(s0, t1, y1)], col, B.T);
          cara(acc, [F(s0, t0, y0), F(s1, t0, y0), F(s1, t0, y1), F(s0, t0, y1)], col, neg(B.T));
        };
        const vano = (B, tf, lado, s0, s1, y0, y1, prendido) => {
          const F = B.F, t = tf + lado * 0.04, ref = lado > 0 ? B.T : neg(B.T);
          cara(prendido ? focos : huecos, [F(s0, t, y0), F(s1, t, y0), F(s1, t, y1), F(s0, t, y1)], prendido ? cLuz : cHueco, ref);
          // el marco del vano
          cara(solido, [F(s0 - 0.08, t + lado * 0.01, y1), F(s1 + 0.08, t + lado * 0.01, y1), F(s1 + 0.08, t + lado * 0.01, y1 + 0.1), F(s0 - 0.08, t + lado * 0.01, y1 + 0.1)], cMadera, ref);
          if (prendido) brillos.push(F((s0 + s1) / 2, tf + lado * 0.5, (y0 + y1) / 2));
        };
        // techo: de una agua (sube hacia atrás) o de dos aguas (cumbrera a lo largo de s); delgado, con su canto
        const techo = (B, l, w, hw, dos, col, colMuro) => {
          const F = B.F, ov = 0.45, ovS = 0.35, Ls = l + ovS, dth = 0.07, cB = col.clone().multiplyScalar(0.5), cC = col.clone().multiplyScalar(0.72);
          if (!dos) {
            const yF = hw + 0.05, yA = hw + 0.75, tF = w + ov, tA = -w - ov * 0.6, m = (yA - yF) / (tA - tF);
            const Y = (t) => yF + (t - tF) * m;
            cara(techos, [F(-Ls, tF, yF + dth), F(Ls, tF, yF + dth), F(Ls, tA, yA + dth), F(-Ls, tA, yA + dth)], col, null);
            cara(techos, [F(-Ls, tF, yF), F(Ls, tF, yF), F(Ls, tA, yA), F(-Ls, tA, yA)], cB, [0, -1, 0]);
            cara(techos, [F(-Ls, tF, yF), F(Ls, tF, yF), F(Ls, tF, yF + dth), F(-Ls, tF, yF + dth)], cC, B.T);
            cara(techos, [F(-Ls, tA, yA), F(Ls, tA, yA), F(Ls, tA, yA + dth), F(-Ls, tA, yA + dth)], cC, neg(B.T));
            for (const ss of [l, -l]) cara(muros, [F(ss, w, hw), F(ss, -w, hw), F(ss, -w, Y(-w)), F(ss, w, Y(w))], colMuro, ss > 0 ? B.S : neg(B.S));
            cara(muros, [F(-l, -w, hw), F(l, -w, hw), F(l, -w, Y(-w)), F(-l, -w, Y(-w))], colMuro, neg(B.T));
            return yA + dth;
          }
          const tp = Math.tan(0.3), yR = hw + w * tp;
          for (const sg of [1, -1]) {
            const te = sg * (w + ov), ye = hw - ov * tp;
            cara(techos, [F(-Ls, te, ye + dth), F(Ls, te, ye + dth), F(Ls, 0, yR + dth), F(-Ls, 0, yR + dth)], col.clone().multiplyScalar(sg > 0 ? 1.0 : 0.94), null);
            cara(techos, [F(-Ls, te, ye), F(Ls, te, ye), F(Ls, 0, yR), F(-Ls, 0, yR)], cB, [0, -1, 0]);
            cara(techos, [F(-Ls, te, ye), F(Ls, te, ye), F(Ls, te, ye + dth), F(-Ls, te, ye + dth)], cC, sg > 0 ? B.T : neg(B.T));
          }
          for (const ss of [l, -l]) cara(muros, [F(ss, -w, hw), F(ss, w, hw), F(ss, 0, yR), F(ss, 0, yR)], colMuro, ss > 0 ? B.S : neg(B.S));
          tubo(techos, F(-Ls, 0, yR + dth), F(Ls, 0, yR + dth), 0.09 * M, 6, cC);
          return yR + dth;
        };
        // candidatas: una rejilla floja en la elipse del cantón, lejos del agua, del lecho y de las veredas
        const cand = [];
        for (let i = -9; i <= 9; i++) for (let j = -14; j <= 14; j++) {
          const k = (i + 20) * 61 + (j + 20);
          const cu = 25 + i * 9.5 + 5 * (hz(k, 100) - 0.5), cv = j * 11 + 6 * (hz(k, 101) - 0.5);
          if (!enCanton(cu, cv)) continue;
          cand.push({ cu, cv, k, ang: (hz(k, 103) - 0.5) * 0.7 + (hz(k, 109) < 0.3 ? Math.PI / 2 : 0), d: Math.hypot((cu - 25) / 82, cv / 155) + 0.5 * hz(k, 104) });
        }
        cand.sort((a, b) => a.d - b.d);
        const puestas = [], N_CASAS = clamp(p.casas | 0, 0, 80);
        for (const c of cand) {
          if (puestas.length >= N_CASAS) break;
          const k = c.k, L = 2.0 + 1.6 * hz(k, 111), Wd = 1.7 + 0.9 * hz(k, 112), rad = Math.hypot(L, Wd) + 1.6;
          if (c.cu < orilla(c.cv, ph) + 12 + rad) continue;
          if (dPol(c.cu, c.cv, lecho) < 6 + rad) continue;
          if (VEREDAS.some((q) => dPol(c.cu, c.cv, q) < 1.6 + rad * 0.8)) continue;
          if (puestas.some((q) => Math.hypot(q.cu - c.cu, q.cv - c.cv) < q.rad + rad)) continue;
          puestas.push({ ...c, L, Wd, rad });
        }
        const casasPub = [], brG = [], ACCS = [muros, techos, huecos, focos, solido];
        puestas.forEach((c, ic) => {
          const ini = ACCS.map((a) => a.pos.length / 3), nb = brillos.length;
          dibujarCasa(c);
          ACCS.forEach((a, j) => malla.marcarGrupo(a, ini[j], ic + 1));
          for (let b = nb; b < brillos.length; b++) brG[b] = ic + 1;
          casasPub.push({ u: c.cu, v: c.cv, alto: 3.2 });
        });
        function dibujarCasa(c) {
          const k = c.k, B = marco(c.cu, c.cv, c.ang), F = B.F, L = c.L, Wd = c.Wd;
          const Hw = 2.35 + 0.5 * hz(k, 120), dos = hz(k, 121) < 0.45;
          const cm = cMuros[Math.floor(hz(k, 123) * cMuros.length) % cMuros.length].clone().multiplyScalar((0.88 + 0.18 * hz(k, 124)) * moja);
          const ct = cTechos[Math.floor(hz(k, 125) * cTechos.length) % cTechos.length].clone().multiplyScalar(0.88 + 0.2 * hz(k, 126));
          caja(muros, B, -L - 0.1, L + 0.1, -Wd - 0.1, Wd + 0.1, -0.7, 0.3, cZocalo);
          caja(muros, B, -L, L, -Wd, Wd, 0.3, Hw, cm, true);
          // las esquinas un poco más claras (mochetas o esquineros genéricos)
          for (const ss of [-L, L]) for (const tt of [-Wd, Wd]) caja(muros, B, ss - 0.14, ss + 0.14, tt - 0.14, tt + 0.14, 0.3, Hw, cm.clone().multiplyScalar(1.08), true);
          const yR = techo(B, L, Wd, Hw, dos, ct, cm);
          const sD = (hz(k, 127) - 0.5) * (L - 1.0), luzOn = noche && p.ventanas && hz(k, 128) < 0.6;
          vano(B, Wd, 1, sD - 0.45, sD + 0.45, 0.3, 2.0, false);
          const sV = sD > 0 ? sD - 1.4 : sD + 1.4;
          if (Math.abs(sV) < L - 0.4) vano(B, Wd, 1, sV - 0.35, sV + 0.35, 1.1, 1.7, luzOn);
          vano(B, -Wd, -1, -0.3, 0.3, 1.2, 1.65, luzOn && hz(k, 129) < 0.4);
          if (hz(k, 130) < 0.35) {                                                 // un anexo bajo de un agua al costado
            const s0 = L + 0.1, s1 = L + 1.6 + 0.8 * hz(k, 131), ha = 1.9;
            caja(muros, B, s0, s1, -Wd * 0.8, Wd * 0.5, -0.5, ha, cm.clone().multiplyScalar(0.92));
            cara(techos, [F(s0 - 0.1, Wd * 0.5 + 0.35, ha + 0.05), F(s1 + 0.3, Wd * 0.5 + 0.35, ha + 0.05), F(s1 + 0.3, -Wd * 0.8 - 0.3, ha + 0.4), F(s0 - 0.1, -Wd * 0.8 - 0.3, ha + 0.4)], ct.clone().multiplyScalar(0.9), null);
          }
          if (hz(k, 132) < 0.4) {                                                 // un tonel junto a la puerta
            const P = F(sD + (sD > 0 ? -1.3 : 1.3), Wd + 0.8, -0.1);
            tubo(solido, P, [P[0], P[1] + 0.95 * M, P[2]], 0.33 * M, 12, cRoca.clone().lerp(tonos.agua, 0.3));
          }
          if (hz(k, 133) < 0.3) frondoso(F(-L - 2.4, -Wd - 1.5, 0), 5 + 3 * hz(k, 134), k + 7000);
          if (hz(k, 136) < 0.3) humos.push({ P: F((hz(k, 137) - 0.5) * L, 0, yR + 0.1), f: hz(k, 138) });
        }
        // árboles sueltos en la orilla y entre las milpas del faldón
        for (let k = 0; k < 34; k++) {
          const v = (hz(k, 140) - 0.5) * 560, u = orilla(v, ph) + 6 + 26 * hz(k, 141);
          if (puestas.some((q) => Math.hypot(q.cu - u, q.cv - v) < q.rad + 3)) continue;
          if (VEREDAS.some((q) => dPol(u, v, q) < 2.5)) continue;
          frondoso(E(u, v, H(u, v)), 7 + 6 * hz(k, 142), k + 8000);
        }

        // ================= el lago: el agua con su tono por hondura y el tul en el agua baja
        const agua = nueva(), tul = nueva();
        { const NVv = 62, NU = 30, P = [], C = [];
          for (let a = 0; a <= NU; a++) {
            const f = a / NU, fila = [], filc = [];
            for (let b = 0; b <= NVv; b++) {
              const v = -LV + 2 * LV * b / NVv, uo = orilla(v, ph) + 7, u = uo - (LAGO + 7) * Math.pow(f, 1.25), n = ruido(u, v, 90, 3);
              fila.push(E(u, v, HA));
              const fh = clamp((uo - u) / 220, 0, 1);
              filc.push(cAguaB.clone().lerp(cAgua, clamp(fh * 2.2, 0, 1)).lerp(cAguaH, clamp(fh - 0.3, 0, 1) * 0.9).multiplyScalar((0.95 + 0.08 * n) * (1 - 0.06 * LL)));
            }
            P.push(fila); C.push(filc);
          }
          lamina(agua, P, C); }
        const matojo = (u, v, k) => {
          const nb = 7 + Math.floor(4 * hz(k, 1));
          for (let b = 0; b < nb; b++) {
            const a = TAU * hz(k, 10 + b), rr = 0.25 + 0.9 * hz(k, 30 + b), uu = u + Math.cos(a) * rr, vv = v + Math.sin(a) * rr;
            const hh = 1.4 + 1.1 * hz(k, 50 + b), tu = uu + Math.cos(a) * 0.35, tv = vv + Math.sin(a) * 0.35, w = 0.07;
            const P = [E(uu - w * Math.sin(a), vv + w * Math.cos(a), HA - 0.1), E(uu + w * Math.sin(a), vv - w * Math.cos(a), HA - 0.1), E(tu, tv, HA + hh)];
            const q = tul.pos.length / 3, cb = cTul.clone().multiplyScalar(0.8), ct = (b % 3 ? cTul : cTulP).clone().multiplyScalar(0.9 + 0.2 * hz(k, 70 + b));
            const l = sombra(Math.cos(a) * 0.4, 0.8, Math.sin(a) * 0.4);
            for (let j = 0; j < 3; j++) { const c = j < 2 ? cb : ct; tul.pos.push(...P[j]); tul.col.push(c.r * l, c.g * l, c.b * l); }
            tul.idx.push(q, q + 1, q + 2);
          }
        };
        for (let m = 0; m < 16; m++) {
          const v0 = (hz(m, 160) - 0.5) * 2 * (LV - 80), largo = 14 + 26 * hz(m, 161);
          for (let k = 0; k < Math.round(largo * 0.9); k++) {
            const kk = 20000 + m * 300 + k, v = v0 + (hz(kk, 2) - 0.5) * largo, u = orilla(v, ph) - 2 - 11 * hz(kk, 3);
            matojo(u, v, kk);
          }
        }

        // ================= las mallas fijas
        poner(agua, { desfase: 0 }, 1);
        poner(tierra, { desfase: 0 }, 2);
        poner(milpa, { desfase: 2 }, 2);
        poner(suelos, { desfase: 3 }, 2);
        poner(muros, {}, 3);
        poner(techos, {}, 3);
        poner(solido, { desfase: 1 }, 3);
        poner(veg, {}, 3);
        poner(tul, {}, 3);
        poner(huecos, { desfase: 2 }, 3);
        let matFoc = null;
        if (focos.idx.length) { matFoc = malla.material({ desfase: 3, grupos: focos.grp ? Math.max(...focos.grp, 0) : 0 }); malla.poner(focos, matFoc, 4); if (focos.grp) matsCasa.push(matFoc); matFoc.uniforms.uBrillo.value = noche ? 1.7 : 1; }

        // ================= lo que se mueve: brillos de ventanas, humo, destellos del agua y lluvia (shaders con uT)
        const uPx = { value: 1 }, uT = { value: 0 };
        let matB = null;
        if (brillos.length) {
          const g = new THREE.BufferGeometry(), pos = new Float32Array(brillos.length * 3), fa = new Float32Array(brillos.length);
          brillos.forEach((b, i) => { pos.set(b, i * 3); fa[i] = hz(i, 140); });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 1));
          g.setAttribute("aOn", new THREE.BufferAttribute(new Float32Array(brillos.length).fill(1), 1));
          matB = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uTam: { value: 3.4 * M }, cA: { value: cLuz.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx, uTam, uT; attribute float aF, aOn; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aOn > 0.01 ? clamp(uTam * uPx / max(1e-3, -mv.z), 1.5, 26.0) : 0.0; vA = aOn * (0.8 + 0.12 * sin(uT * 7.3 + aF * 40.0) + 0.08 * sin(uT * 2.9 + aF * 17.0)); }",
            fragmentShader: sRGB + "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.5 * vA * exp(-r * r * 4.5); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          const m = new THREE.Points(g, matB); m.frustumCulled = false; m.renderOrder = 9; scene.add(m);
          matB.userData.aOn = g.attributes.aOn;
        }
        if (humos.length) {
          const NP = 7, g = new THREE.BufferGeometry(), pos = new Float32Array(humos.length * NP * 3), fa = new Float32Array(humos.length * NP * 2);
          humos.forEach((h, i) => { for (let j = 0; j < NP; j++) { pos.set(h.P, (i * NP + j) * 3); fa[(i * NP + j) * 2] = h.f; fa[(i * NP + j) * 2 + 1] = j / NP; } });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 2));
          const vi = [Math.cos(r + 2.2), -Math.sin(r + 2.2)];
          const matH = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uM: { value: M }, uV: { value: new THREE.Vector2(vi[0], vi[1]) }, cA: { value: cHumo.clone() }, uK: { value: (noche ? 0.14 : 0.42) * (1 - 0.5 * LL) } },
            transparent: true, depthWrite: false,
            vertexShader: "uniform float uPx, uT, uM; uniform vec2 uV; attribute vec2 aF; varying float vA; void main(){ float a = fract(uT / 8.0 + aF.x + aF.y); vec3 p = position + vec3(uV.x * a * a * 9.0, a * 10.0, uV.y * a * a * 9.0) * uM; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp((1.0 + 3.4 * a) * uM * uPx / max(1e-3, -mv.z), 1.0, 60.0); vA = (1.0 - a) * smoothstep(0.0, 0.15, a); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * vA * exp(-r * r * 2.6); if (a < 0.004) discard; gl_FragColor = vec4(srgb(cA), a); }" });
          const m = new THREE.Points(g, matH); m.frustumCulled = false; m.renderOrder = 8; scene.add(m);
        }
        { const ND = 260, g = new THREE.BufferGeometry(), pos = new Float32Array(ND * 3), fa = new Float32Array(ND);
          for (let i = 0; i < ND; i++) { const v = (hz(i, 170) - 0.5) * 2 * (LV - 40), u = orilla(v, ph) - 8 - (LAGO - 20) * Math.pow(hz(i, 171), 1.5); pos.set(E(u, v, HA + 0.03), i * 3); fa[i] = hz(i, 172); }
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 1));
          const matD = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uTam: { value: 1.6 * M }, cA: { value: cBrillo.clone() }, uK: { value: (noche ? 0.25 : 0.55) * (1 - 0.5 * LL) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx, uTam, uT; attribute float aF; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uTam * uPx / max(1e-3, -mv.z), 1.0, 14.0); vA = pow(max(0.0, sin(uT * (0.7 + 1.3 * aF) + aF * 61.0)), 6.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * vA * exp(-r * r * 3.0); if (a < 0.004) discard; gl_FragColor = vec4(srgb(cA) * a, a); }" });
          const m = new THREE.Points(g, matD); m.frustumCulled = false; m.renderOrder = 5; scene.add(m); }
        let lluvia = null;
        if (LL > 0) {
          const N = Math.round(600 + 6400 * LL), g = new THREE.BufferGeometry(), pos = new Float32Array(N * 6), ex = new Float32Array(N * 2);
          for (let i = 0; i < N; i++) { const a = [hz(i, 150), hz(i, 151), hz(i, 152)]; pos.set(a, i * 6); pos.set(a, i * 6 + 3); ex[i * 2] = 0; ex[i * 2 + 1] = 1; }
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aE", new THREE.BufferAttribute(ex, 1));
          const vi = [Math.cos(r + 2.2), -Math.sin(r + 2.2)];
          const mat = new THREE.ShaderMaterial({ uniforms: { uT, uC: { value: new THREE.Vector3() }, uS: { value: 300 }, uVel: { value: 8 * M }, uV: { value: new THREE.Vector2(vi[0], vi[1]) },
            cA: { value: cLluvia.clone() }, uA: { value: (noche ? 0.2 : 0.24) + 0.32 * LL } }, transparent: true, depthWrite: false,
            vertexShader: "uniform float uT, uS, uVel; uniform vec3 uC; uniform vec2 uV; attribute float aE; void main(){ vec3 q = position * uS; vec3 d = vec3(uV.x * 0.45, -1.0, uV.y * 0.45); q += d * uT * uVel; vec3 lo = uC - 0.5 * uS; vec3 w = lo + mod(q - lo, uS); w -= d * aE * uS * 0.016; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uA; void main(){ gl_FragColor = vec4(srgb(cA), uA); }" });
          const m = new THREE.LineSegments(g, mat); m.frustumCulled = false; m.renderOrder = 10; scene.add(m);
          lluvia = mat;
        }

        // ================= la gente (por la vereda de la orilla) y los cayucos (quietos en la orilla)
        const NPe = clamp(p.personas | 0, 0, 12), npv = noche ? Math.ceil(NPe / 2) : NPe;
        const vS = [0]; for (let i = 1; i < vOr.length; i++) vS.push(vS[i - 1] + Math.hypot(vOr[i][0] - vOr[i - 1][0], vOr[i][1] - vOr[i - 1][1]));
        const gente = [];
        for (let i = 0; i < npv; i++) gente.push({ s0: hz(i, 180), v: 0.9 + 0.5 * hz(i, 181), sg: hz(i, 182) < 0.5 ? 1 : -1 });
        const flP = gente.length ? ctx.flota("persona", gente.length, { tamano: K, orden: 6, pieza: p.id, semilla: (p.semilla * 13 + np * 7) % 991 }) : null;
        const NCy = clamp(p.cayucos | 0, 0, 4), cay = [];
        for (let i = 0; i < NCy; i++) { const v = -120 + 240 * (i + 0.5) / NCy + 14 * (hz(i, 190) - 0.5); cay.push({ u: orilla(v, ph) - 4 - 2 * hz(i, 191), v, a: 1.35 + 0.4 * (hz(i, 192) - 0.5) }); }
        const flC = NCy ? ctx.flota("cayuco", NCy, { tamano: K, lev: HA * K, orden: 6, pieza: p.id, semilla: (p.semilla + 3) % 97 }) : null;

        // ================= el lodo propio (lodo_desde o despues)
        const conLodo = p.despues === true || (p.lodo_desde !== null && p.lodo_desde !== undefined);
        const LZ = conLodo ? prepLodo() : null;
        function prepLodo() {
          // el eje: el cauce de la ladera alta al pie, luego por el faldón hacia el agua hasta `alcance`
          const al = clamp(p.alcance, 0, 1), base = CL.slice(), pie = CL[iPie], fin = CL[CL.length - 1];
          const uEnd = FIN_U + (orilla(fin[1] * (1 - al), ph) - 14 - FIN_U) * al, vEnd = fin[1] * (1 - al);
          const nE = Math.max(2, Math.ceil(Math.abs(FIN_U - uEnd) / 8));
          for (let i = 1; i <= nE; i++) { const f = i / nE; base.push([fin[0] + (uEnd - fin[0]) * f, fin[1] + (vEnd - fin[1]) * f]); }
          const S = [0]; for (let i = 1; i < base.length; i++) S.push(S[i - 1] + Math.hypot(base[i][0] - base[i - 1][0], base[i][1] - base[i - 1][1]));
          const h0 = clamp(p.ancho_m, 20, 400) / 2, SE = S[S.length - 1], LR = 0.7 * h0, SP = S[iPie], SF = SE + LR, ST = SF + CONVEXO * h0 + RAMPA;
          const ejeL = (s) => {
            if (s >= SE) { const a = base[base.length - 2], b = base[base.length - 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [b[0] + (b[0] - a[0]) / L * (s - SE), b[1] + (b[1] - a[1]) / L * (s - SE)]; }
            let i = 1; while (i < S.length - 1 && S[i] < s) i++;
            const f = (s - S[i - 1]) / ((S[i] - S[i - 1]) || 1e-9); return [base[i - 1][0] + (base[i][0] - base[i - 1][0]) * f, base[i - 1][1] + (base[i][1] - base[i - 1][1]) * f];
          };
          const hw = (s) => {
            if (s <= SP) return h0 * (0.3 + 0.25 * s / Math.max(1, SP));
            if (s <= SE) return h0 * (0.55 + 0.45 * liso(SP, SP + 90, s));
            const q = (s - SE) / LR; return h0 * Math.sqrt(Math.max(0, 1 - q * q));
          };
          const NSl = Math.max(2, Math.ceil(SF / PASO) + 1), NV = NSl * NW;
          const XY = new Float32Array(NV * 2), G = new Float32Array(NV), Sr = new Float32Array(NSl), HWr = new Float32Array(NSl), GC = new Float32Array(NSl);
          const Kq = new Float32Array(NV), base3 = new Float32Array(NV * 3), FR = new Float32Array(NV), UV = new Float32Array(NV * 2);
          const gL = (u, v) => Math.max(H(u, v), HA - 0.25);                       // el piso del lodo (en el agua, al ras)
          // el tono (`lodo_tono`): oscuro = casi negro y mojado, con piedras grises oscuras; claro = café de tierra
          const osc = p.lodo_tono !== "claro";
          const cL1 = osc ? cLodo.clone().lerp(tonos.asfalto, 0.6).multiplyScalar(oscuro ? 0.42 : 0.3) : cLodo;
          const cL2 = osc ? cL1.clone().lerp(tonos.muro, 0.1).multiplyScalar(0.78) : cLodo2;
          const cR = osc ? cRoca.clone().lerp(tonos.asfalto, 0.55).multiplyScalar(oscuro ? 0.75 : 0.62) : cRoca;
          const cTr = osc ? cTronco.clone().lerp(tonos.muro, 0.3).multiplyScalar(oscuro ? 1.0 : 0.85) : cTronco;
          const cCepa = cTr.clone().lerp(cL1, 0.45);
          for (let j = 0; j < NSl; j++) {
            const s = Math.min(SF, j * PASO), h = hw(s), win = Math.min(60, Math.max(6, 0.9 * h)), A = ejeL(Math.max(0, s - win)), B = ejeL(Math.min(SF, s + win)), P = ejeL(s);
            const L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, nu = -(B[1] - A[1]) / L, nv = (B[0] - A[0]) / L;
            Sr[j] = s; HWr[j] = h; GC[j] = gL(P[0], P[1]);
            for (let i = 0; i < NW; i++) {
              const w = -1 + 2 * i / (NW - 1), u = P[0] + nu * w * h, v = P[1] + nv * w * h, q = j * NW + i, [x, y] = W2(u, v);
              XY[q * 2] = x; XY[q * 2 + 1] = y; UV[q * 2] = u; UV[q * 2 + 1] = v; G[q] = ctx.suelo(x, y) + gL(u, v) * M;
              const n1 = ruido(s, w * h, 11, 31), n2 = ruido(s, w * h, 4, 32);
              Kq[q] = 0.82 + 0.3 * n1 + 0.12 * n2;
              const c = cL1.clone().lerp(cL2, clamp(1.2 * n1 - 0.1, 0, 1)).multiplyScalar(0.92 + 0.16 * n2);
              FR[q] = 1 - liso(16, 38, s);
              base3[q * 3] = c.r; base3[q * 3 + 1] = c.g; base3[q * 3 + 2] = c.b;
            }
            GC[j] = ctx.suelo(...W2(P[0], P[1])) + GC[j] * M;
          }
          const idx = [];
          for (let j = 0; j + 1 < NSl; j++) for (let i = 0; i + 1 < NW; i++) { const a = j * NW + i, b = a + 1, c = a + NW, d = c + 1; idx.push(a, c, b, b, c, d); }
          const g = new THREE.BufferGeometry(), pos = new Float32Array(NV * 3), col = new Float32Array(NV * 3);
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3));
          g.setIndex(NV > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1));
          const mesh = new THREE.Mesh(g, malla.material({})); mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.visible = false; scene.add(mesh);
          // lo que arrastra: piedras y troncos (plantillas en metros) que se arman en cada cuadro
          const tri = (geo) => Array.from(geo.toNonIndexed().attributes.position.array);
          const T = { roca: tri(new THREE.IcosahedronGeometry(1, 0)), tronco: tri(new THREE.CylinderGeometry(1, 1, 1, 12, 1, false)), copa: tri(new THREE.IcosahedronGeometry(1, 1)) };
          const cosas = [];
          const NR = osc ? 46 : 34;
          for (let i = 0; i < NR; i++) {
            const rr = (osc ? 0.9 : 0.7) + (osc ? 2.2 : 1.8) * Math.pow(hz(i, 201), 1.6), enLadera = hz(i, 206) < 0.25;
            cosas.push({ clase: "roca", tpl: "roca", r: rr, sc: [rr, rr * (0.6 + 0.3 * hz(i, 210)), rr * (0.75 + 0.3 * hz(i, 211))], w: (hz(i, 202) - 0.5) * 1.5, dl: 2 + 22 * hz(i, 203), sp: 26 * hz(i, 204),
              rest: enLadera ? SP * (0.35 + 0.6 * hz(i, 205)) : SP + (SF - 10 - SP) * (0.1 + 0.88 * hz(i, 205)), c: cR.clone().multiplyScalar(0.8 + 0.35 * hz(i, 212)), q0: [TAU * hz(i, 207), TAU * hz(i, 208), TAU * hz(i, 209)] });
          }
          // los troncos caídos (`troncos` 0–1): fuste, cepa de raíces en un extremo y una o dos ramas rotas
          const NTr = Math.round(28 * clamp(p.troncos === undefined || p.troncos === null ? 0.5 : p.troncos, 0, 1));
          for (let i = 0; i < NTr; i++) {
            const k = 300 + i, Lt = 6 + 8 * hz(k, 221), rt = 0.32 + 0.26 * hz(k, 228), ct = cTr.clone().multiplyScalar(0.8 + 0.35 * hz(k, 226));
            const partes = [];
            if (hz(k, 229) < 0.7) partes.push({ tpl: "copa", sc: [rt * 3.2, rt * 1.1, rt * 3.0], at: -0.5, c: cCepa.clone().multiplyScalar(0.85 + 0.3 * hz(k, 230)) });
            const nr = 1 + (hz(k, 231) < 0.5 ? 1 : 0);
            for (let b = 0; b < nr; b++) {
              const lb = 1.6 + 2.2 * hz(k, 232 + b);
              partes.push({ tpl: "tronco", sc: [rt * 0.38, lb, rt * 0.38], at: 0.05 + 0.35 * hz(k, 234 + b), ang: (b ? -1 : 1) * (0.55 + 0.4 * hz(k, 236 + b)), lb, c: ct.clone().multiplyScalar(0.92) });
            }
            cosas.push({ clase: "tronco", tpl: "tronco", r: rt, L: Lt, sc: [rt, Lt, rt], w: (hz(k, 222) - 0.5) * 1.7, dl: 3 + 26 * hz(k, 223), sp: SP * (0.3 + 0.6 * hz(k, 224)),
              rest: SP + (SF - 14 - SP) * (0.06 + 0.9 * hz(k, 225)), c: ct, yaw: TAU * hz(k, 227), partes });
          }
          let NT = 0; for (const c of cosas) { NT += T[c.tpl].length / 9; if (c.partes) for (const q of c.partes) NT += T[q.tpl].length / 9; }
          const gd = new THREE.BufferGeometry(), dpos = new Float32Array(NT * 9), dcol = new Float32Array(NT * 9);
          gd.setAttribute("position", new THREE.BufferAttribute(dpos, 3)); gd.setAttribute("color", new THREE.BufferAttribute(dcol, 3));
          const restos = new THREE.Mesh(gd, malla.material({})); restos.frustumCulled = false; restos.renderOrder = 3; restos.visible = false; scene.add(restos);
          // la casa y el vértice del lodo que le cae encima
          const casasQ = [];
          casasPub.forEach((c, i) => {
            let mejor = -1, dm = Infinity;
            for (let q = 0; q < NV; q++) { const d = Math.hypot(UV[q * 2] - c.u, UV[q * 2 + 1] - c.v); if (d < dm) { dm = d; mejor = q; } }
            if (mejor >= 0 && dm <= 7) casasQ.push({ i, q: mejor });
          });
          return { mesh, pos, col, XY, G, Sr, HWr, GC, Kq, base3, FR, UV, NSl, NV, SP, SF, ST, ejeL, hw, cosas, T, restos, dpos, dcol, casasQ, cEsp: cEspuma, cFr: cFresca,
            tmp: { m: new THREE.Matrix4(), q: new THREE.Quaternion(), v: new THREE.Vector3(), s: new THREE.Vector3(), e: new THREE.Euler(),
              q2: new THREE.Quaternion(), qz: new THREE.Quaternion(), a: new THREE.Vector3(), b: new THREE.Vector3(), z: new THREE.Vector3(0, 0, 1) } };
        }

        const NC = casasPub.length, hund = new Float32Array(NC + 1), apag = new Float32Array(NC + 1);
        return { id: p.id, p, M, K, ux, uy, W2, H, E, mats, matsCasa, matB, lluvia, uPx, uT, gente, flP, vOr, vS, cay, flC, LZ, hund, apag, brG, NC };
      });
    },
    en(t, lista, ctx) {
      const { THREE, clamp, sombra } = ctx;
      const dir = new THREE.Vector3();
      for (const s of lista) {
        s.hund.fill(0); s.apag.fill(0);
        if (s.LZ) lodo(t, s, ctx);
        if (s.NC) {
          for (const m of s.matsCasa) for (let g = 1; g <= s.NC; g++) { ctx.malla.hundir(m, g, s.hund[g] * s.M); ctx.malla.apagar(m, g, s.apag[g]); }
          const A = s.matB && s.matB.userData.aOn;
          if (A) { for (let b = 0; b < A.count; b++) A.setX(b, s.brG[b] ? 1 - s.apag[s.brG[b]] : 1); A.needsUpdate = true; }
        }
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.35 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        if (s.lluvia) {
          const D = (ctx.cuadro && ctx.cuadro.dist) || 300 * s.M;
          ctx.camera.getWorldDirection(dir);
          const S = clamp(D * 0.9, 30 * s.M, 900 * s.M);
          s.lluvia.uniforms.uS.value = S;
          s.lluvia.uniforms.uC.value.copy(ctx.camera.position).addScaledVector(dir, Math.min(D * 0.55, S * 0.5));
        }
        const dW = (du, dv) => [du * s.ux - dv * s.uy, du * s.uy + dv * s.ux];
        if (s.flP) {
          const L = s.vS[s.vS.length - 1];
          s.gente.forEach((g, i) => {
            const m = (((g.s0 * L + g.v * t * g.sg) % (2 * L)) + 2 * L) % (2 * L), q = m > L ? 2 * L - m : m, sg = g.sg * (m > L ? -1 : 1);
            let k = 1; while (k < s.vS.length - 1 && s.vS[k] < q) k++;
            const a = s.vOr[k - 1], bb = s.vOr[k], f = (q - s.vS[k - 1]) / Math.max(1e-6, s.vS[k] - s.vS[k - 1]);
            const u = a[0] + (bb[0] - a[0]) * f, v = a[1] + (bb[1] - a[1]) * f, Lk = Math.hypot(bb[0] - a[0], bb[1] - a[1]) || 1;
            const [x, y] = s.W2(u, v), [dx, dy] = dW((bb[0] - a[0]) / Lk * sg, (bb[1] - a[1]) / Lk * sg);
            s.flP.poner(i, x, y, dx, dy, 1, 0, g.v * s.M / ctx.metros(1));
          });
          s.flP.listo();
        }
        if (s.flC) {
          s.cay.forEach((c, i) => { const [x, y] = s.W2(c.u, c.v), [dx, dy] = dW(Math.cos(c.a), Math.sin(c.a)); s.flC.poner(i, x, y, dx, dy, 1, 0, 0); });
          s.flC.listo();
        }
      }

      // el lodo en t: frente, espesor, color, lo que arrastra y las casas que tapa (todo de t; nada guardado)
      function lodo(t, s, ctx) {
        const P = s.LZ, p = s.p, M = s.M;
        let x, flujo;
        if (p.despues === true) { x = 1; flujo = 0; }
        else { const D = Math.max(0.3, p.lodo_s || 6), tr = t - p.lodo_desde; if (tr < 0) { P.mesh.visible = false; P.restos.visible = false; return; } x = clamp(tr / D, 0, 1); flujo = 1 - liso(0.82, 1.0, x); }
        const tr = p.despues === true ? 0 : t - p.lodo_desde;
        const sf = S0 + (P.ST - S0) * (0.5 - 0.5 * Math.cos(Math.PI * Math.pow(x, 0.8)));
        const esp = (q) => 3.0 + 1.2 * liso(P.SP - 20, P.SP + 30, q);
        const A = (d, q) => {
          if (d <= 0) return 0;
          let a = liso(0, RAMPA, d) * (1 + 0.45 * Math.exp(-Math.pow((d - 0.9 * RAMPA) / (0.9 * RAMPA), 2)));
          if (q < P.SP) a *= 1 - 0.55 * liso(60, 240, d) * (1 - liso(P.SP - 40, P.SP, q));
          a *= 1 - 0.8 * liso(40, 130, d) * (1 - liso(20, 42, q));
          return a;
        };
        const { pos, col, XY, G, Sr, HWr, GC, Kq, base3, FR, NSl } = P;
        const AA = new Float32Array(NSl * NW), DD = new Float32Array(NSl * NW);
        for (let j = 0; j < NSl; j++) {
          const q = Sr[j], h = HWr[j], aC = A(sf - q, q), nivel = GC[j] + (esp(q) * aC * 0.95 - 0.25) * M;
          for (let i = 0; i < NW; i++) {
            const k = j * NW + i, w = -1 + 2 * i / (NW - 1), d = sf - (q + CONVEXO * h * w * w), a = A(d, q), f = Math.pow(Math.max(0, 1 - w * w), 0.55);
            const ola = 0.32 * flujo * Math.sin(0.33 * q - 5.5 * tr + 2.6 * w + 6 * Kq[k]);
            const th = (esp(q) * Kq[k] * f * a + ola * a * f * Math.exp(-Math.max(0, d) / 70)) - 3.0 * (1 - Math.min(1, a)) - 0.25;
            let z = G[k] + th * M;
            if (aC > 0) { const lw = 1 - w * w * w * w, fondo = G[k] - M; z = Math.max(z, fondo + (nivel - fondo) * lw); }
            pos[k * 3] = XY[k * 2]; pos[k * 3 + 1] = z; pos[k * 3 + 2] = -XY[k * 2 + 1];
            AA[k] = a; DD[k] = d;
          }
        }
        const moja = p.despues === true ? 0.8 : 1;
        for (let j = 0; j < NSl; j++) for (let i = 0; i < NW; i++) {
          const k = j * NW + i, qa = j * NW + Math.max(0, i - 1), qb = j * NW + Math.min(NW - 1, i + 1), qc = Math.max(0, j - 1) * NW + i, qd = Math.min(NSl - 1, j + 1) * NW + i;
          const ax = pos[qb * 3] - pos[qa * 3], ay = pos[qb * 3 + 1] - pos[qa * 3 + 1], az = pos[qb * 3 + 2] - pos[qa * 3 + 2];
          const bx = pos[qd * 3] - pos[qc * 3], by = pos[qd * 3 + 1] - pos[qc * 3 + 1], bz = pos[qd * 3 + 2] - pos[qc * 3 + 2];
          let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
          const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const l = sombra(nx, ny, nz) * moja, d = DD[k];
          const es = 0.55 * Math.exp(-Math.pow((d - 0.45 * RAMPA) / RAMPA, 2)) * (0.7 + 0.3 * flujo) * (p.despues === true ? 0 : 1);
          const cic = FR[k] * liso(30, 90, d);
          let rr = base3[k * 3], gg = base3[k * 3 + 1], bb = base3[k * 3 + 2];
          rr += (P.cEsp.r - rr) * es; gg += (P.cEsp.g - gg) * es; bb += (P.cEsp.b - bb) * es;
          rr += (P.cFr.r - rr) * cic; gg += (P.cFr.g - gg) * cic; bb += (P.cFr.b - bb) * cic;
          col[k * 3] = rr * l; col[k * 3 + 1] = gg * l; col[k * 3 + 2] = bb * l;
        }
        P.mesh.geometry.attributes.position.needsUpdate = true; P.mesh.geometry.attributes.color.needsUpdate = true;
        P.mesh.visible = true;
        // las casas bajo el lodo: se hunden (hasta 3/4 de su alto) y se les apaga la ventana cuando el lodo pasa del antepecho
        for (const c of P.casasQ) {
          const d = Math.max(0, (pos[c.q * 3 + 1] - G[c.q]) / M);
          if (d <= 0.05 || AA[c.q] <= 0.02) continue;
          s.hund[c.i + 1] = Math.max(s.hund[c.i + 1], Math.min(0.6 * d, 2.4));
          s.apag[c.i + 1] = Math.max(s.apag[c.i + 1], liso(0.8, 1.5, d));
        }
        // lo que arrastra
        const { dpos, dcol, tmp, T } = P;
        let n = 0;
        const sup = (q, w) => {
          q = Math.min(P.SF, Math.max(0, q));
          const j = Math.min(NSl - 1, Math.round(q / PASO)), i = Math.min(NW - 1, Math.max(0, Math.round((w + 1) / 2 * (NW - 1)))), k = j * NW + i;
          return { x: XY[k * 2], y: XY[k * 2 + 1], z: pos[k * 3 + 1], g: G[k], a: AA[k] };
        };
        const pegar = (c, X, Y, Z, quat) => {
          tmp.s.set(c.sc[0] * M, c.sc[1] * M, c.sc[2] * M); tmp.v.set(X, Z, -Y); tmp.m.compose(tmp.v, quat, tmp.s);
          const m = tmp.m.elements, V = T[c.tpl];
          for (let o = 0; o < V.length; o += 9) {
            const pt = [];
            for (let z = 0; z < 3; z++) { const a = V[o + z * 3], b = V[o + z * 3 + 1], cc = V[o + z * 3 + 2];
              pt.push([m[0] * a + m[4] * b + m[8] * cc + m[12], m[1] * a + m[5] * b + m[9] * cc + m[13], m[2] * a + m[6] * b + m[10] * cc + m[14]]); }
            const e1 = [pt[1][0] - pt[0][0], pt[1][1] - pt[0][1], pt[1][2] - pt[0][2]], e2 = [pt[2][0] - pt[0][0], pt[2][1] - pt[0][1], pt[2][2] - pt[0][2]];
            let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
            const nn = Math.hypot(nx, ny, nz) || 1, l = sombra(nx / nn, Math.abs(ny / nn), nz / nn);
            for (let z = 0; z < 3; z++) { dpos.set(pt[z], n * 9 + z * 3); dcol[n * 9 + z * 3] = c.c.r * l; dcol[n * 9 + z * 3 + 1] = c.c.g * l; dcol[n * 9 + z * 3 + 2] = c.c.b * l; }
            n++;
          }
        };
        for (const c of P.cosas) {
          const lleva = sf - c.dl - c.sp;
          if (lleva <= 0) continue;
          const q = Math.min(c.sp + lleva, c.rest), parado = liso(0, 20, sf - c.dl - c.rest), Sp = sup(q, c.w * 0.85);
          if (Sp.a <= 0.05) continue;
          if (c.clase === "roca") {
            tmp.e.set(c.q0[0] + (q - c.sp) / c.r, c.q0[1], c.q0[2]); tmp.q.setFromEuler(tmp.e);
            pegar(c, Sp.x, Sp.y, Sp.z + c.r * (0.2 - 0.45 * parado) * M, tmp.q);
          } else {
            tmp.e.set(Math.PI / 2, c.yaw + 0.01 * (q - c.sp), 0.1); tmp.q.setFromEuler(tmp.e);
            const X = Sp.x, Y = Sp.y, Z = Sp.z + c.r * (0.25 - 0.3 * parado) * M;
            pegar(c, X, Y, Z, tmp.q);
            // el eje del fuste (en coordenadas de three: y arriba, z = −norte) para colgarle la cepa y las ramas
            tmp.a.set(0, 1, 0).applyQuaternion(tmp.q);
            for (const r of c.partes) {
              const o = r.at * c.L * M, cx = X + tmp.a.x * o, cy = Y - tmp.a.z * o, cz = Z + tmp.a.y * o;
              if (r.tpl === "copa") { pegar(r, cx, cy, cz, tmp.q); continue; }
              tmp.qz.setFromAxisAngle(tmp.z, r.ang); tmp.q2.copy(tmp.q).multiply(tmp.qz);
              tmp.b.set(0, 1, 0).applyQuaternion(tmp.q2);
              const h = 0.5 * r.lb * M;
              pegar(r, cx + tmp.b.x * h, cy - tmp.b.z * h, cz + tmp.b.y * h, tmp.q2);
            }
          }
        }
        P.restos.geometry.setDrawRange(0, n * 3);
        P.restos.geometry.attributes.position.needsUpdate = true; P.restos.geometry.attributes.color.needsUpdate = true;
        P.restos.visible = n > 0;
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
