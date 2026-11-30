// Pieza «cortesombra» (ficha: cortesombra.json; reglas: scripts/maqueta_tipos/cortesombra.py): un bloque-diagrama genérico
// de una sierra cortada (esquema, no a escala, sin lugar real): la sombra de lluvia. Centrado en `lugar` y orientado por
// `rumbo` (u: del mar al valle, el sentido en que va el aire; v: a lo largo de la sierra). Todo en METROS × `tamano`;
// z = altura sobre el mar del bloque. El bloque se apoya en el suelo del mundo: la tapa (el nivel del mar) queda D arriba.
// - LA TAPA: el MAR (translúcido) con su playa, la LADERA HÚMEDA (barlovento) con campos abajo, BOSQUE arriba y el bosque
//   nuboso en lo alto, quebradas con arroyos que bajan al mar; la CUMBRE; la LADERA SECA (sotavento) parda con MONTE BAJO;
//   el VALLE seco con su RÍO chico y, si se pide (`casas_valle`, ilustrativo), unas casas.
// - LAS CARAS del bloque: el suelo arriba (oscuro y húmedo de un lado, pálido del otro) y la roca en capas; el agua del mar.
// - CON VIDA (seek puro: todo de t): NUBES bajas que suben pegadas a la ladera húmeda, pasan la cumbre y se deshacen al bajar
//   (`nubes`); LLUVIA a rachas bajo ellas, en la ladera húmeda y no pareja (`lluvia`); FLECHAS del aire (`aire`): de color
//   frío del mar a la cumbre y cálido al bajar al valle (convención de dibujo, no temperaturas). De noche, las ventanas.
// Sin colores escritos (ctx.tonos, ctx.COL); sin texto ni números. La misma cuenta del relieve vive en cortesombra.py.
(function (MAQ) {
  const L = 900, WV = 380, D = 140, TAU = 2 * Math.PI;
  const UMAR = -620, UPLAYA = -560, UCR = -30, ULEE = 400, HV = 30;
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const fase = (s) => ((s * 0.6180339887) % 1) * TAU;
  const cresta = (v, hc, ph) => hc * (1 + 0.08 * Math.sin(v / 120 + ph) + 0.05 * Math.sin(v / 53 + 2 * ph));
  const quebrada = (u, v, ph) => Math.pow(0.5 + 0.5 * Math.cos(v / 38 + 0.4 * Math.sin(u / 70) + ph), 6);
  const ejeQ = (u, k, ph) => 38 * (TAU * k - ph - 0.4 * Math.sin(u / 70));
  const urio = (v, ph) => 620 + 34 * Math.sin(v / 110 + ph) + 12 * Math.sin(v / 41 + 2.3 * ph);
  // la altura (m sobre el mar) en (u, v)
  const alto = (u, v, hc, ph, rio) => {
    const H = cresta(v, hc, ph);
    let h;
    if (u < UMAR) h = -16 + 2 * Math.sin(u / 60 + ph) * Math.sin(v / 70);
    else if (u < UPLAYA) h = -16 + 22 * liso(UMAR, UPLAYA, u);
    else if (u < UCR) {
      const f = (u - UPLAYA) / (UCR - UPLAYA), s = Math.sin(Math.PI * f);
      h = 6 + (H - 6) * Math.pow(Math.sin(Math.PI / 2 * f), 1.7) - quebrada(u, v, ph) * 0.07 * H * s + 0.02 * H * Math.sin(u / 47 + v / 63 + ph) * s;
    } else if (u < ULEE) {
      const f = (u - UCR) / (ULEE - UCR), s = Math.sin(Math.PI * f);
      h = HV + (H - HV) * Math.pow(1 - liso(0, 1, f), 1.15) - quebrada(u + 300, v + 90, ph) * 0.04 * H * s;
    } else h = HV + 3 * Math.sin(u / 57 + ph) * Math.sin(v / 49) + 55 * liso(790, 900, u) * (0.6 + 0.4 * Math.sin(v / 90 + ph));
    if (rio && u > ULEE - 40) { const d = (u - urio(v, ph)) / 10; h -= 7 * Math.exp(-d * d); }
    return h;
  };
  MAQ.CORTESOMBRA = { alto, urio, L, WV, D, UCR, ULEE, UPLAYA };
  const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

  MAQ.PIEZAS.cortesombra = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      const ico = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      // ---- los tonos (todos del estilo)
      const cMar = tonos.agua.clone(), cFondoMar = tonos.arena.clone().lerp(tonos.agua, 0.45).multiplyScalar(0.72);
      const cArena = tonos.arena.clone();
      const cCampo = tonos.campo.clone().lerp(tonos.verde, 0.25);
      const cBosque = tonos.verde.clone().lerp(tonos.campo2, 0.3).multiplyScalar(oscuro ? 0.95 : 0.72);
      const cNuboso = cBosque.clone().lerp(cMar, 0.12).multiplyScalar(0.85);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.15).multiplyScalar(oscuro ? 1.25 : 0.82);
      const cCopaN = cCopa.clone().lerp(cMar, 0.1).multiplyScalar(0.82);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
      const cOlivo = tonos.campo2.clone().lerp(C("tierra_alta", "secundario"), 0.45);
      const cPardo = C("tierra_alta", "secundario").lerp(C("tierra_media", "secundario"), 0.35).lerp(tonos.arena, 0.2).multiplyScalar(oscuro ? 1.0 : 0.95);
      const cPardo2 = C("tierra_media", "secundario").lerp(tonos.arena, 0.3).multiplyScalar(0.88);
      const cMonte = tonos.campo2.clone().lerp(C("tierra_media", "secundario"), 0.55).multiplyScalar(oscuro ? 1.0 : 0.78);
      const cMonteS = C("tierra_alta", "secundario").lerp(C("tierra_media", "secundario"), 0.5).multiplyScalar(0.8);
      const cHumus = C("tierra_media", "secundario").lerp(tonos.asfalto, 0.45).multiplyScalar(0.7);
      const cSueloSeco = C("tierra_alta", "secundario").lerp(tonos.arena, 0.3).multiplyScalar(0.92);
      const cRoca = C("tierra_media", "secundario").lerp(tonos.muro, 0.35).multiplyScalar(oscuro ? 0.9 : 0.78);
      const cRoca2 = tonos.muro.clone().lerp(tonos.asfalto, 0.45).multiplyScalar(0.8);
      const cRio = tonos.agua.clone().lerp(C("costa", "secundario"), 0.2);
      const cAdobe = tonos.muro.clone().lerp(C("tierra_media", "secundario"), 0.38).lerp(tonos.arena, 0.15);
      const cTeja = tonos.mal.clone().lerp(C("tierra_media", "secundario"), 0.5).multiplyScalar(oscuro ? 0.9 : 0.85);
      const cHueco = tonos.suelo.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.25);
      const cLuz = C("luces", "acento");
      const cNube = tonos.muro.clone().lerp(C("costa", "secundario"), 0.6).lerp(C("luz", "costa"), 0.4);
      const cLluvia = C("costa", "secundario").lerp(tonos.agua, 0.35);
      const cFrio = tonos.agua.clone().lerp(C("costa", "secundario"), 0.15).multiplyScalar(oscuro ? 1.3 : 1.0);
      const cCalido = tonos.medio.clone().lerp(tonos.mal, 0.3);

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K, ph = fase(p.semilla), HC = 520 * p.alto_cumbre, RIO = !!p.rio, BOS = clamp(p.bosque, 0, 1);
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const y0 = ctx.suelo(p.x, p.y) - 0.8 * M;
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, z) => { const [x, y] = W2(u, v); return [x, y0 + (D + z) * M, -y]; };
        const h = (u, v) => alto(u, v, HC, ph, RIO);
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const q = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (q(ix, iy) * (1 - sx) + q(ix + 1, iy) * sx) * (1 - sy) + (q(ix, iy + 1) * (1 - sx) + q(ix + 1, iy + 1) * sx) * sy;
        };
        const nueva = () => malla.nueva();
        const suelo = nueva(), cortes = nueva(), agua = nueva(), veg = nueva(), rios = nueva(), casas = nueva(), focos = nueva();
        const mats = [];
        // una rejilla (filas × columnas) de puntos ya en el mundo; la luz sale de la normal (o de nFija)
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

        // ================= la tapa: el color por zona
        const colTapa = (u, v, z) => {
          const n1 = ruido(u, v, 140, 1), n2 = ruido(u, v, 36, 2);
          let c;
          if (u < UMAR + 30) c = cFondoMar.clone().lerp(cArena, liso(UMAR - 40, UMAR + 30, u) * 0.6);
          else if (u < UPLAYA + 12) c = cArena.clone().lerp(cCampo, liso(UPLAYA - 10, UPLAYA + 12, u));
          else if (u < UCR) {
            const f = (u - UPLAYA) / (UCR - UPLAYA);
            c = cCampo.clone().lerp(cBosque, clamp(liso(0.08, 0.42, f) * (0.35 + 0.65 * BOS) + 0.25 * (n1 - 0.5), 0, 1));
            c.lerp(cNuboso, liso(0.62, 0.9, f) * (0.5 + 0.5 * BOS));
            c.multiplyScalar(1 - 0.16 * quebrada(u, v, ph) * Math.sin(Math.PI * f));
          } else if (u < ULEE) {
            const g = (u - UCR) / (ULEE - UCR);
            c = cNuboso.clone().lerp(cOlivo, liso(0.02, 0.2, g)).lerp(cPardo, liso(0.18, 0.6, g)).lerp(cPardo2, 0.35 * liso(0.55, 0.75, n2));
          } else {
            c = cPardo.clone().lerp(cPardo2, 0.5 * liso(0.45, 0.75, n1) + 0.2 * n2).multiplyScalar(1 - 0.12 * liso(790, 900, u));
            if (RIO) { const d = (u - urio(v, ph)) / 24; c.lerp(cOlivo, 0.55 * Math.exp(-d * d)); }
          }
          return c.multiplyScalar(0.92 + 0.12 * n2);
        };
        { const du = 8, dv = 12, nu = Math.ceil(2 * L / du), nv = Math.ceil(2 * WV / dv), P = [], Cc = [];
          for (let j = 0; j <= nv; j++) { const v = -WV + 2 * WV * j / nv, f = [], fc = [];
            for (let i = 0; i <= nu; i++) { const u = -L + 2 * L * i / nu, z = h(u, v); f.push(E(u, v, z)); fc.push(colTapa(u, v, z)); }
            P.push(f); Cc.push(fc); }
          lamina(suelo, P, Cc); }

        // ================= las caras del bloque: suelo arriba, roca en capas, el agua del mar
        const colCorte = (u, z, top) => {
          const d = top - z;
          if (d < 9) { const seco = liso(UCR, UCR + 160, u); return cHumus.clone().lerp(cSueloSeco, seco).multiplyScalar(0.92 + 0.1 * ruido(u, z, 12, 5)); }
          const b = 0.5 + 0.5 * Math.sin(z / 15 + 0.6 * Math.sin(u / 90 + ph) + 2.2 * ruido(u, z, 70, 6));
          return cRoca.clone().lerp(cRoca2, 0.55 * b).multiplyScalar(0.9 + 0.12 * ruido(u, z, 20, 7));
        };
        const FIL = [0, 0.04, 0.08, 0.2, 0.35, 0.5, 0.65, 0.8, 1];
        const cara = (pts, n) => {           // pts: [[u, v], …] a lo largo del canto
          const P = [], Cc = [];
          for (const f of FIL) { P.push([]); Cc.push([]); }
          for (const [u, v] of pts) {
            const top = h(u, v), zt = Math.max(top, -D + 1), dz = Math.min(9, (zt + D) * 0.3);
            FIL.forEach((f, k) => { const z = k === 0 ? zt : k === 1 ? zt - dz * 0.5 : k === 2 ? zt - dz : (zt - dz) + (-D - (zt - dz)) * ((f - 0.08) / 0.92);
              P[k].push(E(u, v, z)); Cc[k].push(colCorte(u, z, zt)); });
          }
          lamina(cortes, P, Cc, n);
          // el agua del mar en esa cara (de su fondo al nivel)
          const W = pts.filter(([u, v]) => h(u, v) < 0);
          if (W.length > 1) { const Pa = [[], []], Ca = [[], []];
            for (const [u, v] of W) { const z = h(u, v); Pa[0].push(E(u, v, 0)); Pa[1].push(E(u, v, z)); const c = cMar.clone().lerp(cFondoMar, 0.25); Ca[0].push(c); Ca[1].push(c.clone().multiplyScalar(0.8)); }
            lamina(agua, Pa, Ca, n); }
        };
        const nF = [uy, 0, ux], nB = [-uy, 0, -ux], nU = [ux, 0, -uy];
        const alo = (v) => { const a = []; for (let i = 0; i <= 300; i++) a.push([-L + 2 * L * i / 300, v]); return a; };
        const ancho = (u) => { const a = []; for (let j = 0; j <= 60; j++) a.push([u, -WV + 2 * WV * j / 60]); return a; };
        cara(alo(-WV), nF); cara(alo(WV), nB); cara(ancho(-L), nU.map((x) => -x)); cara(ancho(L), nU);
        // la tapa del mar (translúcida)
        { const uM = UMAR + 44, P = [], Cc = [];
          for (let j = 0; j <= 12; j++) { const v = -WV + 2 * WV * j / 12, f = [], fc = [];
            for (let i = 0; i <= 16; i++) { const u = -L + (uM - -L) * i / 16; f.push(E(u, v, 0)); fc.push(cMar.clone().multiplyScalar(0.95 + 0.08 * ruido(u, v, 90, 8))); }
            P.push(f); Cc.push(fc); }
          lamina(agua, P, Cc, [0, 1, 0]); }

        // ================= el agua que corre: arroyos por las quebradas de la ladera húmeda y el río del valle
        const cinta = (pts, ancho_m, col, lev, plano) => {          // pts [[u, v], …]; una banda posada sobre la tapa
          const P = [[], []], Cc = [[], []];
          pts.forEach(([u, v], i) => {
            const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
            const nu = -(b[1] - a[1]) / l * ancho_m / 2, nv = (b[0] - a[0]) / l * ancho_m / 2;
            for (const [s, k] of [[1, 0], [-1, 1]]) { const uu = u + nu * s, vv = v + nv * s; P[k].push(E(uu, vv, (plano ? h(u, v) : Math.max(h(uu, vv), h(u, v))) + lev)); Cc[k].push(col); }
          });
          lamina(rios, P, Cc, [0, 1, 0]);
        };
        for (let k = -4; k <= 4; k++) {
          const pts = [];
          for (let u = -170; u >= UPLAYA - 30; u -= 6) { const v = ejeQ(u, k, ph); if (Math.abs(v) > WV - 25) { pts.length = 0; break; } pts.push([u, v]); }
          if (pts.length > 8) cinta(pts, 4, cRio.clone().multiplyScalar(0.95), 0.9);
        }
        if (RIO) { const pts = []; for (let v = -WV; v <= WV + 0.1; v += 6) pts.push([urio(v, ph), v]); cinta(pts, 13, cRio, 3.2, true); }

        // ================= la vegetación: bosque en la ladera húmeda (más denso arriba), monte bajo pardo en la seca y el valle
        const NB = Math.round(1300 * BOS);
        for (let i = 0, k = 0; i < 6000 && k < NB; i++) {
          const u = UPLAYA + 20 + (UCR + 10 - UPLAYA - 20) * hz(i, 20), v = -WV + 10 + (2 * WV - 20) * hz(i, 21), f = (u - UPLAYA) / (UCR - UPLAYA);
          const dens = 0.25 + 0.75 * liso(0.05, 0.45, f) + 0.25 * (ruido(u, v, 80, 22) - 0.5);
          if (hz(i, 23) > dens) continue;
          const z = h(u, v), alto_ = (16 + 10 * hz(i, 24)) * (f > 0.7 ? 0.9 : 1), rc = 7 + 4 * hz(i, 25);
          const col = (f > 0.68 ? cCopaN : cCopa).clone().multiplyScalar(0.82 + 0.3 * hz(i, 26));
          const B = E(u, v, z - 1);
          solido(veg, oct, [B[0], B[1] + alto_ * 0.25 * M, B[2]], 1.0, alto_ * 0.3, 1.0, 0, cTronco);
          solido(veg, ico, [B[0], B[1] + alto_ * 0.62 * M, B[2]], rc, alto_ * 0.42, rc * (0.85 + 0.3 * hz(i, 27)), TAU * hz(i, 28), col);
          k++;
        }
        const NM = 650;
        for (let i = 0, k = 0; i < 3000 && k < NM; i++) {
          const u = UCR + 30 + (L - 20 - UCR - 30) * hz(i, 30), v = -WV + 8 + (2 * WV - 16) * hz(i, 31);
          if (RIO && Math.abs(u - urio(v, ph)) < 12) continue;
          const g = (u - UCR) / (ULEE - UCR), dens = 0.35 + 0.35 * ruido(u, v, 60, 32) - 0.15 * liso(0.1, 0.8, g < 1 ? g : 1);
          if (hz(i, 33) > dens) continue;
          const z = h(u, v), s = 3.2 + 3.2 * hz(i, 34), col = cMonte.clone().lerp(cMonteS, hz(i, 35) * 0.7 + 0.3 * liso(0.2, 1, Math.min(1, g))).multiplyScalar(0.85 + 0.25 * hz(i, 36));
          const B = E(u, v, z);
          solido(veg, oct, [B[0], B[1] + s * 0.35 * M, B[2]], s, s * 0.6, s * (0.7 + 0.5 * hz(i, 37)), TAU * hz(i, 38), col);
          k++;
        }

        // ================= las casas del valle (ilustrativas): adobe, techo de dos aguas, puerta; de noche, la ventana encendida
        const brillos = [], NCa = clamp(p.casas_valle | 0, 0, 20);
        for (let i = 0, k = 0; i < 400 && k < NCa; i++) {
          const u = ULEE + 60 + 360 * hz(i, 40), v = -WV + 40 + (2 * WV - 80) * hz(i, 41);
          if (RIO && Math.abs(u - urio(v, ph)) < 30) continue;
          const a = TAU * hz(i, 42), la = 9 + 3 * hz(i, 43), an = 6 + 1.5 * hz(i, 44), hp = 3.2, hr = 2.3;
          const ca = Math.cos(a), sa = Math.sin(a), z = h(u, v) - 0.3;
          const Pt = (x, y, zz) => E(u + x * ca - y * sa, v + x * sa + y * ca, z + zz);
          const wu = (x, y) => { const du = x * ca - y * sa, dv = x * sa + y * ca; return [du * ux - dv * uy, 0, -(du * uy + dv * ux)]; };
          const x0 = -la / 2, x1 = la / 2, y0_ = -an / 2, y1 = an / 2, col = cAdobe.clone().multiplyScalar(0.9 + 0.18 * hz(i, 45));
          quad(casas, [Pt(x0, y0_, 0), Pt(x1, y0_, 0), Pt(x1, y0_, hp), Pt(x0, y0_, hp)], col, wu(0, -1));
          quad(casas, [Pt(x1, y1, 0), Pt(x0, y1, 0), Pt(x0, y1, hp), Pt(x1, y1, hp)], col, wu(0, 1));
          quad(casas, [Pt(x0, y1, 0), Pt(x0, y0_, 0), Pt(x0, y0_, hp), Pt(x0, y1, hp)], col, wu(-1, 0));
          quad(casas, [Pt(x1, y0_, 0), Pt(x1, y1, 0), Pt(x1, y1, hp), Pt(x1, y0_, hp)], col, wu(1, 0));
          // los hastiales
          for (const xx of [x0, x1]) { const q = casas.pos.length / 3, l = sombra(...wu(Math.sign(xx), 0));
            for (const V of [Pt(xx, y0_, hp), Pt(xx, y1, hp), Pt(xx, 0, hp + hr)]) { casas.pos.push(...V); casas.col.push(col.r * l, col.g * l, col.b * l); }
            casas.idx.push(q, q + 1, q + 2); }
          const ct = cTeja.clone().multiplyScalar(0.9 + 0.15 * hz(i, 46)), ov = 0.6;
          quad(casas, [Pt(x0 - ov, y0_ - ov, hp - 0.4), Pt(x1 + ov, y0_ - ov, hp - 0.4), Pt(x1 + ov, 0, hp + hr), Pt(x0 - ov, 0, hp + hr)], ct, [0.3 * wu(0, -1)[0], 1, 0.3 * wu(0, -1)[2]]);
          quad(casas, [Pt(x1 + ov, y1 + ov, hp - 0.4), Pt(x0 - ov, y1 + ov, hp - 0.4), Pt(x0 - ov, 0, hp + hr), Pt(x1 + ov, 0, hp + hr)], ct, [0.3 * wu(0, 1)[0], 1, 0.3 * wu(0, 1)[2]]);
          // puerta y ventana (de noche, la ventana con luz)
          quad(casas, [Pt(-0.6, y0_ - 0.06, 0), Pt(0.6, y0_ - 0.06, 0), Pt(0.6, y0_ - 0.06, 2.1), Pt(-0.6, y0_ - 0.06, 2.1)], cHueco, wu(0, -1));
          const on = noche && hz(i, 47) < 0.8;
          quad(on ? focos : casas, [Pt(x1 - 2.6, y0_ - 0.07, 1.1), Pt(x1 - 1.4, y0_ - 0.07, 1.1), Pt(x1 - 1.4, y0_ - 0.07, 2.0), Pt(x1 - 2.6, y0_ - 0.07, 2.0)], on ? cLuz : cHueco, wu(0, -1));
          if (on) brillos.push(Pt(x1 - 2.0, y0_ - 0.6, 1.55));
          k++;
        }

        // ================= las mallas
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        poner(suelo, { desfase: 0, textura: 0.4 }, 2);
        poner(cortes, {}, 3);
        poner(rios, { desfase: 3 }, 3);
        poner(veg, {}, 3);
        poner(casas, {}, 3);
        const matFoc = poner(focos, { desfase: 2 }, 4); if (matFoc) matFoc.uniforms.uBrillo.value = 1.7;
        poner(agua, { alfa: oscuro ? 0.62 : 0.55, desfase: 2 }, 7);

        // ================= lo que se mueve
        const uPx = { value: 1 }, uT = { value: 0 }, puntos = [];
        const mkPts = (n, vs, fs, attrs, orden, aditivo) => {
          const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
          for (const [nm, d] of attrs) g.setAttribute(nm, new THREE.BufferAttribute(new Float32Array(n * d), d));
          const mat = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uM: { value: M }, cA: { value: cNube.clone() }, cB: { value: cLuz.clone() }, uK: { value: 1 } },
            transparent: true, depthWrite: false, blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending, vertexShader: vs, fragmentShader: sRGB + fs });
          const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); puntos.push(mat); return { g, mat };
        };
        // las ventanas encendidas (luz que tiembla apenas)
        if (brillos.length) {
          const B = mkPts(brillos.length,
            "uniform float uPx, uT, uM; attribute float aF; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(4.0 * uM * uPx / max(1e-3, -mv.z), 1.5, 26.0); vA = 0.85 + 0.1 * sin(uT * 6.1 + aF * 40.0); }",
            "uniform vec3 cB; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.55 * vA * exp(-r * r * 4.5); gl_FragColor = vec4(srgb(cB) * a, a); }", [["aF", 1]], 9, true);
          brillos.forEach((b, i) => { B.g.attributes.position.array.set(b, i * 3); B.g.attributes.aF.array[i] = hz(i, 48); });
        }
        // las nubes bajas: grupos de bocanadas que suben pegados a la ladera húmeda, pasan la cumbre y se deshacen al bajar
        let nubes = null;
        if (p.nubes) {
          const NG = 20, NPu = 8, n = NG * NPu, G = [];
          for (let a = 0; a < NG; a++) G.push({ q0: hz(a, 50), v: -WV + 50 + (2 * WV - 100) * hz(a, 51), off: 28 + 34 * hz(a, 52), vv: (hz(a, 53) - 0.5) * 3,
            p: Array.from({ length: NPu }, (_, b) => ({ du: (hz(a * 31 + b, 54) - 0.5) * 90, dv: (hz(a * 31 + b, 55) - 0.5) * 80, dz: (hz(a * 31 + b, 56) - 0.3) * 26, s: 46 + 44 * hz(a * 31 + b, 57) })) });
          const N = mkPts(n,
            "uniform float uPx; attribute float aS, aA; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.003 ? clamp(aS * uPx / max(1e-3, -mv.z), 2.0, 420.0) : 0.0; vA = aA; }",
            "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * vA * exp(-r * r * 2.4); if (a < 0.004) discard; gl_FragColor = vec4(srgb(cA * (1.04 - 0.12 * r)), a); }",
            [["aS", 1], ["aA", 1]], 11, false);
          N.mat.uniforms.cA.value.multiplyScalar(noche ? 0.55 : 1); N.mat.uniforms.uK.value = noche ? 0.5 : 0.72;
          nubes = { G, NPu, g: N.g };
        }
        // la lluvia: rayas que caen bajo las nubes en la ladera húmeda, a rachas (no pareja)
        let lluvia = null;
        const LL = clamp(p.lluvia, 0, 1);
        if (LL > 0) {
          const ND = Math.round(400 + 2600 * LL), pos = [], at = [];
          for (let i = 0, k = 0; i < ND * 6 && k < ND; i++) {
            const u = -470 + 440 * hz(i, 60), v = -WV + 6 + (2 * WV - 12) * hz(i, 61);
            const w = liso(-470, -380, u) * (1 - liso(-110, -20, u)) * (0.25 + 0.75 * liso(0.35, 0.7, ruido(u, v, 110, 62)));
            if (hz(i, 63) > w) continue;
            const z0 = h(u, v), top = z0 + 40 + 40 * liso(-470, -150, u), P = E(u, v, z0), T = E(u, v, top);
            for (const e of [0, 1]) { pos.push(P[0], P[1], P[2]); at.push(T[1] - P[1], hz(i, 64), e, 1.4 + 0.8 * hz(i, 65)); }
            k++;
          }
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
          g.setAttribute("aF", new THREE.BufferAttribute(new Float32Array(at), 4));
          const mat = new THREE.ShaderMaterial({ uniforms: { uT, uM: { value: M }, cA: { value: cLluvia.clone() }, uA: { value: (noche ? 0.3 : 0.42) + 0.3 * LL } }, transparent: true, depthWrite: false,
            vertexShader: "uniform float uT, uM; attribute vec4 aF; varying float vA; void main(){ float a = fract(uT / aF.w + aF.y); vec3 p = position + vec3(0.0, aF.x * (1.0 - a) + aF.z * 7.0 * uM, 0.0); vA = smoothstep(0.0, 0.1, a) * (1.0 - smoothstep(0.85, 1.0, a)); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uA; varying float vA; void main(){ gl_FragColor = vec4(srgb(cA), uA * vA); }" });
          const m = new THREE.LineSegments(g, mat); m.frustumCulled = false; m.renderOrder = 10; scene.add(m); puntos.push(mat);
          lluvia = mat;
        }
        // las flechas del aire: del mar por la ladera húmeda a la cumbre (frío) y al valle por la seca (cálido)
        let aire = null;
        if (p.aire) {
          const FL = [];
          for (const v of [-WV * 0.72, -WV * 0.05, WV * 0.6]) for (let b = 0; b < 4; b++) FL.push({ v, f0: (b + 0.3 * hz(FL.length, 70)) / 4 });
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(FL.length * 9 * 3), 3));
          g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(FL.length * 9 * 3), 3));
          g.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(FL.length * 9), 1));
          const mat = new THREE.ShaderMaterial({ uniforms: { uK: { value: 0.92 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
            vertexShader: "attribute vec3 color; attribute float aA; varying vec3 vC; varying float vA; void main(){ vC = color; vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
            fragmentShader: sRGB + "uniform float uK; varying vec3 vC; varying float vA; void main(){ if (vA < 0.01) discard; gl_FragColor = vec4(srgb(vC), vA * uK); }" });
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 12; scene.add(m); puntos.push(mat);
          aire = { FL, g };
        }
        return { id: p.id, M, mats, matFoc, puntos, uPx, uT, nubes, aire, lluvia, E, h, noche };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      const liso_ = (a, b, x) => { const v = clamp((x - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo && m !== s.matFoc) m.uniforms.uBrillo.value = 1 + 0.3 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        if (s.nubes) {
          const { G, NPu, g } = s.nubes, P = g.attributes.position.array, S = g.attributes.aS.array, A = g.attributes.aA.array;
          const U0 = -420, SPAN = 560, VEL = 7;
          G.forEach((gr, a) => {
            const q = ((gr.q0 + t * VEL / SPAN) % 1 + 1) % 1, uc = U0 + q * SPAN;
            gr.p.forEach((pf, k) => {
              const u = uc + pf.du, v = gr.v + pf.dv + gr.vv * t, i = a * NPu + k;
              const base = Math.max(0, s.h(u, v));
              // suben pegadas a la ladera; pasada la cumbre se adelgazan y se deshacen
              const seco = liso_(UCR - 10, UCR + 140, u), z = base + gr.off + pf.dz + 18 * seco;
              const al = liso_(U0, U0 + 90, uc) * (1 - seco) * (1 - liso_(WV - 60, WV, Math.abs(v)));
              P.set(s.E(u, v, z), i * 3); S[i] = pf.s * s.M * (1 - 0.35 * seco); A[i] = al;
            });
          });
          g.attributes.position.needsUpdate = true; g.attributes.aS.needsUpdate = true; g.attributes.aA.needsUpdate = true;
        }
        if (s.aire) {
          const { FL, g } = s.aire, P = g.attributes.position.array, Cl = g.attributes.color.array, A = g.attributes.aA.array;
          const U0 = -L + 40, SPAN = 2 * L - 80, VEL = 26, cF = s.cF || (s.cF = ctx.tonos.agua.clone().lerp(ctx.lin(ctx.COL.costa || ctx.COL.secundario), 0.15));
          const cC = s.cC || (s.cC = ctx.tonos.medio.clone().lerp(ctx.tonos.mal, 0.3));
          const off = (u) => 58 + 40 * Math.exp(-((u - UCR) / 150) * ((u - UCR) / 150));
          const camino = (u, v) => [u, v, Math.max(0, s.h(u, v)) + off(u)];
          FL.forEach((f, i) => {
            const q = ((f.f0 + t * VEL / SPAN) % 1 + 1) % 1, u = U0 + q * SPAN, a = Math.pow(Math.sin(Math.PI * q), 0.5);
            const A0 = camino(u - 30, f.v), A1 = camino(u + 30, f.v), du = A1[0] - A0[0], dz = A1[2] - A0[2], l = Math.hypot(du, dz) || 1, tu = du / l, tz = dz / l, nu = -tz, nz = tu;
            const c0 = camino(u, f.v), at = (x, y) => s.E(c0[0] + tu * x + nu * y, f.v, c0[2] + tz * x + nz * y);
            const pts = [at(-95, -10), at(0, -10), at(0, 10), at(-95, -10), at(0, 10), at(-95, 10), at(0, -32), at(55, 0), at(0, 32)];
            const col = cF.clone().lerp(cC, liso_(UCR + 10, UCR + 130, u));
            pts.forEach((w, j) => { P.set(w, (i * 9 + j) * 3); Cl.set([col.r, col.g, col.b], (i * 9 + j) * 3); A[i * 9 + j] = a; });
          });
          g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; g.attributes.aA.needsUpdate = true;
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
