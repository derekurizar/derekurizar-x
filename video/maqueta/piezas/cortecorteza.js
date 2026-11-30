// Pieza «cortecorteza» (ficha: cortecorteza.json; reglas: scripts/maqueta_tipos/cortecorteza.py): un bloque-diagrama
// genérico de la Tierra cortada de la costa tierra adentro (esquema, no a escala, sin lugar real). Centrado en `lugar` y
// orientado por `rumbo` (u: del mar a tierra adentro; v: a lo largo de la costa). Todo en METROS × `tamano`; z = altura
// sobre el mar del bloque (negativa hacia abajo). El bloque se apoya en el suelo del mundo: la tapa queda D más arriba.
// - LA CARA DEL CORTE (v = −WV; la de atrás y los cantos repiten las capas): el agua, la PLACA OCEÁNICA que baja inclinada
//   bajo la costa (ilustrativa, sin cifra), la CORTEZA (roca clara en estratos, distinta del manto) que cerca de la costa
//   se mezcla con la placa sin límite nítido, el MANTO (oscuro, apagado) debajo; FALLAS cortas poco profundas (líneas
//   oscuras que desplazan los estratos) y las dos fallas normales del VALLE HUNDIDO (graben), cuyo bloque baja.
// - LA TAPA: el mar translúcido con su fondo y la fosa; la playa; campos, lomas y árboles; los escarpes del valle; el
//   PUEBLO en el piso del valle: calles, plaza con iglesia genérica, casas (de teja o de losa, con puerta, ventanas y
//   zócalo), faroles, árboles; 0–3 conos de decorado al fondo.
// - CON VIDA (seek puro: todo de t): gente que camina por las aceras y platica en la plaza, carros por la calle mayor (con
//   faros de noche), humo de algunas cocinas; de noche las ventanas y los faroles encendidos (con un temblor leve).
// Sin colores escritos (ctx.tonos, ctx.COL); sin texto ni números. La misma cuenta del relieve vive en cortecorteza.py.
(function (MAQ) {
  const L1 = 350, L2 = 650, WV = 240, D = 380, W0 = 28, DIP = 35, FW = 70, UCOSTA = 100, TC = 150, TP = 55, BEND = 110;
  const UG0 = 330, UG1 = 530, GH = 26, ESC = 9, UC = (L2 - L1) / 2, RC = 0.1, TAU = 2 * Math.PI;
  const UGM = (UG0 + UG1) / 2, COTG = 0.53, FD = 125;             // el centro del valle, la inclinación de sus fallas y su hondura
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const fase = (s) => ((s * 0.6180339887) % 1) * TAU;
  const techo = (u, ta) => u <= 0 ? W0 + DIP * Math.exp(-(u / FW) * (u / FW)) : W0 + DIP + ta * (u - BEND * (1 - Math.exp(-u / BEND)));
  const pend = (u, ta) => u <= 0 ? -2 * DIP * u / (FW * FW) * Math.exp(-(u / FW) * (u / FW)) : ta * (1 - Math.exp(-u / BEND));
  const hundido = (u, g) => g ? liso(UG0 - ESC / 2, UG0 + ESC / 2, u) * (1 - liso(UG1 - ESC / 2, UG1 + ESC / 2, u)) : 0;
  const tierra = (u, v, ph, g) => {
    if (u < UCOSTA) return 0;
    let h = 20 * liso(UCOSTA, UCOSTA + 180, u) + 5 * Math.sin(u / 70 + ph) * Math.sin(v / 90 + 1.3 * ph) * liso(UCOSTA + 30, UCOSTA + 160, u);
    if (g) {
      const ha = (u - UG0 + 30) / 38, hb = (u - UG1 - 30) / 38, hom = 7 * (Math.exp(-ha * ha) + Math.exp(-hb * hb));
      const k = hundido(u, g), piso = 20 - GH + 0.8 * Math.sin(v / 47 + ph);
      h = (h + hom) * (1 - k) + piso * k;
    }
    return h;
  };
  const piso = (u, v, ta, ph, g) => u <= 0 ? -techo(u, ta) : u < UCOSTA ? -(W0 + DIP) * (1 - liso(0, UCOSTA, u)) : tierra(u, v, ph, g);
  const perfil = (x) => x >= 1 ? 0 : x < RC ? Math.pow(1 - RC, 1.55) - 0.12 * (1 - (x / RC) * (x / RC)) : Math.pow(1 - x, 1.55);
  MAQ.CORTECORTEZA = { techo, tierra, hundido, L1, L2, WV, D, UCOSTA, TC, TP, UG0, UG1, UC };
  const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

  MAQ.PIEZAS.cortecorteza = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      const ico = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      // ---- los tonos (todos del estilo)
      const cMar = tonos.agua.clone(), cMarH = C("mar_hondo", "mar").lerp(tonos.agua, 0.3).multiplyScalar(0.8);
      const cOce = C("mar_hondo", "mar").lerp(tonos.linea, 0.4).lerp(tonos.muro, 0.18).multiplyScalar(oscuro ? 1.25 : 0.95);
      const cBasalto = cOce.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.72);
      const cFondoMar = cOce.clone().lerp(C("costa", "secundario"), 0.22);
      const cCor1 = tonos.muro.clone().lerp(tonos.arena, 0.35).lerp(C("tierra_alta", "secundario"), 0.22).multiplyScalar(oscuro ? 1.05 : 0.95);
      const cCor2 = cCor1.clone().lerp(C("tierra_media", "secundario"), 0.4).multiplyScalar(0.84);
      const cManto = C("tierra_baja", "secundario").lerp(tonos.mal, 0.22).lerp(tonos.asfalto, 0.5).multiplyScalar(oscuro ? 0.8 : 0.62);
      const cMantoH = cManto.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.7);
      const cFalla = tonos.asfalto.clone().lerp(tonos.linea, 0.2).multiplyScalar(oscuro ? 0.3 : 0.25);
      const cSuelo = C("tierra_media", "secundario").lerp(tonos.campo, 0.35).multiplyScalar(0.78);
      const cCampo = tonos.campo.clone(), cCampo2 = tonos.campo2.clone(), cVerde = tonos.verde.clone().lerp(tonos.campo2, 0.3);
      const cArena = tonos.arena.clone(), cEsc = cCor1.clone().lerp(cCor2, 0.5).multiplyScalar(0.82);
      const cPisoPueblo = C("tierra_media", "secundario").lerp(tonos.arena, 0.45).lerp(tonos.campo, 0.2).multiplyScalar(0.9);
      const cCalle = tonos.asfalto.clone().lerp(tonos.suelo, 0.3).multiplyScalar(oscuro ? 1.1 : 0.9);
      const cAcera = tonos.muro.clone().lerp(tonos.suelo, 0.5).multiplyScalar(0.85);
      const cPlaza = tonos.muro.clone().lerp(tonos.arena, 0.4).multiplyScalar(0.92);
      const cMuro = tonos.muro.clone(), cMuro2 = tonos.muro.clone().lerp(tonos.arena, 0.4), cMuro3 = tonos.muro.clone().lerp(tonos.campo, 0.25);
      const cZocalo = tonos.muro.clone().lerp(tonos.asfalto, 0.55).multiplyScalar(0.7);
      const cTeja = tonos.mal.clone().lerp(C("tierra_media", "secundario"), 0.5).multiplyScalar(oscuro ? 0.9 : 0.85);
      const cLosa = tonos.muro.clone().lerp(tonos.asfalto, 0.25).multiplyScalar(0.88);
      const cHueco = tonos.suelo.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.25);
      const cPoste = tonos.asfalto.clone().lerp(tonos.linea, 0.3).multiplyScalar(0.6);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.15).multiplyScalar(oscuro ? 1.2 : 0.82);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
      const cCeniza = C("tierra_alta", "secundario").lerp(tonos.asfalto, 0.5).multiplyScalar(oscuro ? 1.1 : 0.85);
      const cLuz = C("luces", "acento"), cHumo = tonos.muro.clone().lerp(C("costa", "secundario"), 0.3);

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K, ph = fase(p.semilla), ta = p.ta, G = !!p.graben;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const y0 = ctx.suelo(p.x, p.y) - 0.8 * M;
        const W2 = (u, v) => [p.x + ((u - UC) * ux - v * uy) * M, p.y + ((u - UC) * uy + v * ux) * M];
        const E = (u, v, z) => { const [x, y] = W2(u, v); return [x, y0 + (D + z) * M, -y]; };
        const wu = (du, dv) => [du * ux - dv * uy, 0, -(du * uy + dv * ux)];
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const q = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (q(ix, iy) * (1 - sx) + q(ix + 1, iy) * sx) * (1 - sy) + (q(ix, iy + 1) * (1 - sx) + q(ix + 1, iy + 1) * sx) * sy;
        };
        const tie = (u, v) => tierra(u, v, ph, G), pis = (u, v) => piso(u, v, ta, ph, G);
        const enCono = (u, v) => { for (const c of p.conos) if (Math.hypot(u - c[0], v - c[1]) < c[2] * 1.05) return true; return false; };
        // la u desde donde la placa pasa bajo la corteza (antes de ella, corteza y placa se tocan y se mezclan)
        let uw = 0; { let a = 0, b = 4000; for (let i = 0; i < 50; i++) { const m = (a + b) / 2; if (techo(m, ta) < TC) a = m; else b = m; } uw = a; }

        const nueva = () => malla.nueva();
        const roca = nueva(), tapa = nueva(), agua = nueva(), veg = nueva(), casas = nueva(), calles = nueva(), lineas = nueva(), focos = nueva();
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
        // una caja en el marco local de una cosa (centro u, v; giro a; x a lo ancho, y a lo hondo)
        const marco = (u, v, a, z) => {
          const ca = Math.cos(a), sa = Math.sin(a);
          return { P: (x, y, zz) => E(u + x * ca - y * sa, v + x * sa + y * ca, z + zz), N: (x, y) => wu(x * ca - y * sa, x * sa + y * ca) };
        };
        const caja = (acc, F, x0, x1, y0_, y1, z0, z1, col, cTop) => {
          quad(acc, [F.P(x0, y0_, z0), F.P(x1, y0_, z0), F.P(x1, y0_, z1), F.P(x0, y0_, z1)], col, F.N(0, -1));
          quad(acc, [F.P(x1, y1, z0), F.P(x0, y1, z0), F.P(x0, y1, z1), F.P(x1, y1, z1)], col, F.N(0, 1));
          quad(acc, [F.P(x0, y1, z0), F.P(x0, y0_, z0), F.P(x0, y0_, z1), F.P(x0, y1, z1)], col, F.N(-1, 0));
          quad(acc, [F.P(x1, y0_, z0), F.P(x1, y1, z0), F.P(x1, y1, z1), F.P(x1, y0_, z1)], col, F.N(1, 0));
          quad(acc, [F.P(x0, y0_, z1), F.P(x1, y0_, z1), F.P(x1, y1, z1), F.P(x0, y1, z1)], cTop || col, [0, 1, 0]);
        };

        // ================= las fallas cortas (dentro de la corteza; ilustrativas, sin cifra)
        const FALLAS = [];
        for (let i = 0, k = 0; i < 300 && k < clamp(p.fallas | 0, 0, 6); i++) {
          const u0 = UCOSTA + 50 + (L2 - UCOSTA - 80) * hz(i, 60);
          if (G && u0 > UG0 - 45 && u0 < UG1 + 45) continue;
          if (FALLAS.some((f) => Math.abs(f.u0 - u0) < 42)) continue;
          const aflora = hz(i, 61) < 0.55, d0 = aflora ? 0 : 8 + 26 * hz(i, 62);
          FALLAS.push({ u0, s: hz(i, 63) < 0.5 ? -1 : 1, cot: 0.3 + 0.35 * hz(i, 64), d0, d1: Math.min(0.8 * TC, d0 + 45 + 45 * hz(i, 65)), o: 4 + 3 * hz(i, 66), aflora, w: TAU * hz(i, 67) });
          k++;
        }
        const uFalla = (f, v) => f.u0 + 4 * Math.sin(v / 70 + f.w);
        // los estratos: la hondura aparente de un punto de la corteza (el bloque del valle bajó GH; cada falla corre un poco)
        const zEstrato = (u, z, v) => {
          const top = tie(u, v), d = Math.max(0, (u < UCOSTA ? 0 : top) - z);
          let zz = z;
          if (G) {
            const a = UG0 + d * COTG, b = UG1 - d * COTG;
            zz += GH * liso(a - 2, a + 2, u) * (1 - liso(b - 2, b + 2, u)) * (1 - liso(FD - 30, FD, d));
          }
          for (const f of FALLAS) {
            if (d < f.d0 - 4 || d > f.d1 + 4) continue;
            const uf = uFalla(f, v) + f.s * d * f.cot, lado = liso(-2, 2, (u - uf) * f.s);
            zz += f.o * lado * Math.sin(Math.PI * clamp((d - f.d0 + 4) / (f.d1 - f.d0 + 8), 0, 1));
          }
          return zz;
        };

        // ================= las capas del corte (bandas entre dos curvas de u): [u0, u1, techo, piso, color, filas, du]
        const capas = [
          [-L1, UCOSTA, () => 0, (u, v) => Math.min(-0.5, pis(u, v)), (u, z) => cMar.clone().lerp(cMarH, clamp(-z / 80, 0, 1)), 3, 8, agua],
          [-L1, L2, (u) => -techo(u, ta), (u) => -(techo(u, ta) + TP * Math.hypot(1, pend(u, ta))),
            (u, z, f) => { const c = (f < 0.22 ? cBasalto : cOce).clone().multiplyScalar(0.92 + 0.14 * ruido(u, z, 26, 3) - (f > 0.22 ? 0.1 * f : 0));
              // cerca de la costa el techo de la placa se mezcla con la corteza (sin límite nítido)
              const mz = (1 - liso(0, 0.5, f)) * liso(-10, 40, u) * (1 - liso(uw - 40, uw + 40, u));
              return c.lerp(cCor2, 0.55 * mz * (0.7 + 0.3 * ruido(u, z, 14, 31))); }, 5, 6, roca],
          [0, L2, (u, v) => pis(u, v), (u) => -Math.min(techo(u, ta), TC),
            (u, z, f, v) => { const top = pis(u, v), d = top - z, zz = zEstrato(u, z, v);
              let c = cCor1.clone().lerp(cCor2, 0.5 + 0.5 * Math.sin(zz / 9 + 1.8 * ruido(u, zz, 70, 4)));
              c.multiplyScalar(0.93 + 0.1 * ruido(u, zz * 2, 16, 5));
              if (u > UCOSTA && d < 5) c = cSuelo.clone().multiplyScalar(0.92 + 0.1 * ruido(u, z, 12, 6));
              const dp = z + techo(u, ta);                                      // lo que hay hasta la placa
              const mz = Math.exp(-Math.max(0, dp) / 24) * (1 - liso(uw - 30, uw + 50, u));
              return c.lerp(cOce, 0.5 * mz * (0.7 + 0.3 * ruido(u, z, 14, 32))); }, 24, 5, roca],
          [uw, L2, () => -TC, (u) => -techo(u, ta), (u, z) => cManto.clone().multiplyScalar(0.9 + 0.14 * ruido(u, z, 34, 7)), 6, 8, roca],
          [-L1, L2, (u) => -(techo(u, ta) + TP * Math.hypot(1, pend(u, ta))), () => -D,
            (u, z) => cManto.clone().lerp(cMantoH, clamp(-z / D, 0, 1)).multiplyScalar(0.9 + 0.14 * ruido(u, z, 40, 8)), 6, 10, roca],
        ];
        const cara = (v, n) => {
          for (const [a, b, top, bot, colf, nr, du, acc] of capas) {
            const nc = Math.ceil((b - a) / du), P = [], Cc = [];
            for (let k = 0; k <= nr; k++) { P.push([]); Cc.push([]); }
            for (let i = 0; i <= nc; i++) {
              const u = a + (b - a) * i / nc, zt = Math.max(-D, top(u, v)), zb = Math.max(-D, Math.min(zt, bot(u, v)));
              for (let k = 0; k <= nr; k++) { const f = k / nr, z = zt + (zb - zt) * f; P[k].push(E(u, v, z)); Cc[k].push(colf(u, z, f, v)); }
            }
            lamina(acc, P, Cc, n);
          }
        };
        const nF = wu(0, -1), nB = wu(0, 1);
        cara(-WV, nF); cara(WV, nB);
        const canto = (u, n) => {
          for (const [a, b, top, bot, colf, nr, , acc] of capas) {
            if (u < a || u > b) continue;
            const nv = 24, P = [], Cc = [];
            for (let k = 0; k <= nr; k++) { P.push([]); Cc.push([]); }
            for (let j = 0; j <= nv; j++) {
              const v = -WV + 2 * WV * j / nv, zt = Math.max(-D, top(u, v)), zb = Math.max(-D, Math.min(zt, bot(u, v)));
              for (let k = 0; k <= nr; k++) { const f = k / nr, z = zt + (zb - zt) * f; P[k].push(E(u, v, z)); Cc[k].push(colf(u, z, f, v)); }
            }
            lamina(acc, P, Cc, n);
          }
        };
        canto(-L1, wu(-1, 0)); canto(L2, wu(1, 0));

        // las fallas dibujadas en las caras: una línea oscura de `ancho` m (en el plano u–z), apenas delante de la cara
        const trazoCara = (pts, v, n, ancho) => {
          const off = v < 0 ? -0.35 : 0.35;
          for (let i = 0; i + 1 < pts.length; i++) {
            const [ua, za] = pts[i], [ub, zb] = pts[i + 1], l = Math.hypot(ub - ua, zb - za) || 1, nu = -(zb - za) / l * ancho / 2, nz = (ub - ua) / l * ancho / 2;
            quad(lineas, [E(ua - nu, v + off, za - nz), E(ub - nu, v + off, zb - nz), E(ub + nu, v + off, zb + nz), E(ua + nu, v + off, za + nz)], cFalla, n);
          }
        };
        for (const [v, n] of [[-WV, nF], [WV, nB]]) {
          if (G) for (const s of [1, -1]) {
            const pts = [];
            for (let k = 0; k <= 10; k++) { const d = FD * k / 10, u = (s > 0 ? UG0 : UG1) + s * d * COTG; pts.push([u, tie(u, v) - d + (k === 0 ? 1.5 : 0)]); }
            trazoCara(pts, v, n, 2.6);
          }
          for (const f of FALLAS) {
            const pts = [];
            for (let k = 0; k <= 6; k++) { const d = f.d0 + (f.d1 - f.d0) * k / 6, u = uFalla(f, v) + f.s * d * f.cot; pts.push([u, tie(u, v) - d + (k === 0 && f.aflora ? 1.5 : 0)]); }
            trazoCara(pts, v, n, 2.0);
          }
        }

        // ================= la tapa: el fondo del mar, la plataforma y la tierra (con el valle y sus escarpes)
        const tapaZona = (a, b, du, nv, colf, zf) => {
          const nc = Math.ceil((b - a) / du), P = [], Cc = [];
          for (let j = 0; j <= nv; j++) {
            const v = -WV + 2 * WV * j / nv, f = [], fc = [];
            for (let i = 0; i <= nc; i++) { const u = a + (b - a) * i / nc, z = zf(u, v); f.push(E(u, v, z)); fc.push(colf(u, v, z)); }
            P.push(f); Cc.push(fc);
          }
          lamina(tapa, P, Cc);
        };
        tapaZona(-L1, 0, 8, 30, (u, v) => cFondoMar.clone().lerp(cBasalto, 0.55 * Math.exp(-(u / 40) * (u / 40))).multiplyScalar(0.9 + 0.14 * ruido(u, v, 30, 9)),
          (u, v) => pis(u, v) + 1.0 * (ruido(u, v, 22, 10) - 0.5));
        tapaZona(0, UCOSTA, 6, 30, (u, v) => cFondoMar.clone().lerp(cArena, liso(UCOSTA - 40, UCOSTA, u) * 0.6).multiplyScalar(0.92 + 0.12 * ruido(u, v, 24, 11)), pis);
        const altoTapa = (u, v) => {
          const base = tie(u, v);
          let h = Math.max(0, base);
          for (const c of p.conos) { const x = Math.hypot(u - c[0], v - c[1]) / c[2]; if (x < 1) h = Math.max(h, base + c[3] * perfil(x)); }
          return h;
        };
        tapaZona(UCOSTA, L2, 4, 60, (u, v, z) => {
          const n1 = ruido(u, v, 90, 12), n2 = ruido(u, v, 26, 13), base = tie(u, v);
          // parcelas: celdas de campo con su tono
          const cu = Math.floor((u + 7 * Math.sin(v / 60)) / 46), cv = Math.floor((v + 5 * Math.sin(u / 50)) / 38), pc = hz(cu * 131 + cv * 7 + 5000, 14);
          let c = cCampo.clone().lerp(cCampo2, 0.25 + 0.5 * pc).lerp(cVerde, 0.35 * liso(0.6, 0.85, n1)).multiplyScalar(0.9 + 0.1 * n2);
          c.lerp(cArena, 1 - liso(UCOSTA + 6, UCOSTA + 26, u));
          if (G) {
            const g = hundido(u, G), dg = Math.abs(tie(u + 2, v) - tie(u - 2, v)) / 4;
            c.lerp(cPisoPueblo.clone().multiplyScalar(0.94 + 0.08 * n2), liso(0.5, 0.95, g) * (u > UG0 + 14 && u < UG1 - 14 ? 1 : 0.55));
            c.lerp(cEsc.clone().multiplyScalar(0.9 + 0.15 * n2), liso(0.35, 0.9, dg));
          }
          if (z > base + 3) { const x = z - base; c.lerp(cCeniza, liso(4, 30, x)); }
          return c;
        }, altoTapa);
        // el agua: su tapa translúcida (deja ver el fondo y la fosa)
        { const P = [], Cc = [];
          for (let j = 0; j <= 10; j++) { const v = -WV + 2 * WV * j / 10, f = [], fc = [];
            for (let i = 0; i <= 30; i++) { const u = -L1 + (UCOSTA + L1) * i / 30; f.push(E(u, v, 0)); fc.push(cMar.clone().multiplyScalar(0.95 + 0.08 * ruido(u, v, 90, 15))); }
            P.push(f); Cc.push(fc); }
          lamina(agua, P, Cc, [0, 1, 0]); }
        // las trazas de las fallas que afloran: una línea fina y oscura a lo largo de la costa
        for (const f of FALLAS) {
          if (!f.aflora) continue;
          for (let j = 0; j < 24; j++) {
            const va = -WV + 2 * WV * j / 24, vb = -WV + 2 * WV * (j + 1) / 24;
            if (enCono(uFalla(f, va), va) || enCono(uFalla(f, vb), vb)) continue;
            const ua = uFalla(f, va), ub = uFalla(f, vb);
            quad(lineas, [E(ua - 1, va, tie(ua - 1, va) + 0.4), E(ub - 1, vb, tie(ub - 1, vb) + 0.4), E(ub + 1, vb, tie(ub + 1, vb) + 0.4), E(ua + 1, va, tie(ua + 1, va) + 0.4)], cFalla, [0, 1, 0]);
          }
        }

        // ================= el pueblo, en el piso del valle
        const brillos = [], humos = [], RUTAS = [], CHARLAS = [];
        let vMin = -WV + 12, vMax = WV - 12;
        if (G) {
          const sobre = (u, v) => tie(u, v);
          const LARGAS = [[UGM - 62, 3.5], [UGM, 5], [UGM + 62, 3.5]];   // [u, medio ancho]
          const VCRUCE = [-WV * 0.62, -WV * 0.17, WV * 0.29, WV * 0.72], VPLAZA = -WV * 0.17;
          const UPLAZA0 = UGM + 9, UPLAZA1 = UGM + 54, VP0 = VPLAZA + 6, VP1 = VPLAZA + 46, UIG = (UPLAZA0 + UPLAZA1) / 2 + 3, VIG = VP1 + 17;
          const tira = (pts, ancho, col, lev) => {           // una franja a lo largo de [[u, v], …] pegada al suelo
            for (let i = 0; i + 1 < pts.length; i++) {
              const [ua, va] = pts[i], [ub, vb] = pts[i + 1], l = Math.hypot(ub - ua, vb - va) || 1, nu = -(vb - va) / l * ancho / 2, nv = (ub - ua) / l * ancho / 2;
              const Z = (u, v) => sobre(u, v) + lev;
              quad(calles, [E(ua - nu, va - nv, Z(ua - nu, va - nv)), E(ub - nu, vb - nv, Z(ub - nu, vb - nv)), E(ub + nu, vb + nv, Z(ub + nu, vb + nv)), E(ua + nu, va + nv, Z(ua + nu, va + nv))], col, [0, 1, 0]);
            }
          };
          const recta = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]);
          // las calles largas (a lo largo del valle) con su acera, y las transversales; una sube por los escarpes
          for (const [u, w] of LARGAS) { tira(recta([u, -WV + 0.5], [u, WV - 0.5], 24), 2 * w + 3.6, cAcera, 0.22); tira(recta([u, -WV + 0.5], [u, WV - 0.5], 24), 2 * w, cCalle, 0.3); }
          VCRUCE.forEach((v, i) => {
            const sube = i === 1, a = sube ? UG0 - 140 : UG0 + 16, b = sube ? UG1 + 110 : UG1 - 16;
            tira(recta([a, v], [b, v], sube ? 60 : 16), 10.6, cAcera, 0.2); tira(recta([a, v], [b, v], sube ? 60 : 16), 7, cCalle, 0.28);
          });
          // la plaza: piso claro, árboles en las esquinas y, al fondo, la iglesia (genérica) con su torre
          tira(recta([(UPLAZA0 + UPLAZA1) / 2, VP0], [(UPLAZA0 + UPLAZA1) / 2, VIG + 16], 8), UPLAZA1 - UPLAZA0, cPlaza, 0.26);
          { const zc = sobre(UIG, VIG) - 0.3, F = marco(UIG, VIG, 0, zc);       // x a lo largo de u; y hacia el fondo (−y: la plaza)
            caja(casas, F, -9, 9, -15, 15, -0.5, 0.9, cZocalo);
            caja(casas, F, -8.5, 8.5, -14.5, 14.5, 0.9, 11, cMuro2);
            const ov = 0.8, nl = F.N(-1, 0), nr = F.N(1, 0);
            for (const yy of [-14.5, 14.5]) { const q = casas.pos.length / 3, lz = sombra(...F.N(0, Math.sign(yy)));
              for (const V of [F.P(-8.5, yy, 11), F.P(8.5, yy, 11), F.P(0, yy, 15)]) { casas.pos.push(...V); casas.col.push(cMuro2.r * lz, cMuro2.g * lz, cMuro2.b * lz); }
              casas.idx.push(q, q + 1, q + 2); }
            quad(casas, [F.P(-8.5 - ov, -14.5 - ov, 10.6), F.P(-8.5 - ov, 14.5 + ov, 10.6), F.P(0, 14.5 + ov, 15), F.P(0, -14.5 - ov, 15)], cTeja, [0.35 * nl[0], 1, 0.35 * nl[2]]);
            quad(casas, [F.P(8.5 + ov, 14.5 + ov, 10.6), F.P(8.5 + ov, -14.5 - ov, 10.6), F.P(0, -14.5 - ov, 15), F.P(0, 14.5 + ov, 15)], cTeja.clone().multiplyScalar(0.92), [0.35 * nr[0], 1, 0.35 * nr[2]]);
            quad(casas, [F.P(-2, -14.57, 0.9), F.P(2, -14.57, 0.9), F.P(2, -14.57, 6.2), F.P(-2, -14.57, 6.2)], cHueco, F.N(0, -1));
            const T = marco(UIG - 12.6, VIG - 10.5, 0, zc);
            caja(casas, T, -4, 4, -4, 4, -0.5, 21, cMuro2);
            caja(casas, T, -4.4, 4.4, -4.4, 4.4, 21, 21.6, cZocalo);
            const top = [T.P(-4.4, -4.4, 21.6), T.P(4.4, -4.4, 21.6), T.P(4.4, 4.4, 21.6), T.P(-4.4, 4.4, 21.6)], ap = T.P(0, 0, 27);
            for (let k = 0; k < 4; k++) { const nn = [T.N(0, -1), T.N(1, 0), T.N(0, 1), T.N(-1, 0)][k]; quad(casas, [top[k], top[(k + 1) % 4], ap, ap], cTeja, [0.4 * nn[0], 1, 0.4 * nn[2]]); }
            for (const nn of [[0, -1], [-1, 0]]) { const y = nn[1] * 4.06, x = nn[0] * 4.06;
              quad(casas, [T.P(x - (nn[1] ? 1.3 : 0), y - (nn[0] ? 1.3 : 0), 15), T.P(x + (nn[1] ? 1.3 : 0), y + (nn[0] ? 1.3 : 0), 15), T.P(x + (nn[1] ? 1.3 : 0), y + (nn[0] ? 1.3 : 0), 18.5), T.P(x - (nn[1] ? 1.3 : 0), y - (nn[0] ? 1.3 : 0), 18.5)], cHueco, T.N(nn[0], nn[1])); }
            if (noche) brillos.push([F.P(0, -15.6, 3.5), 4, 0.5]); }
          for (const [du, dv] of [[0, 0], [0, 1], [1, 0], [1, 1]]) {
            const u = UPLAZA0 + 5 + du * (UPLAZA1 - UPLAZA0 - 10), v = VP0 + 5 + dv * (VP1 - VP0 - 10), z = sobre(u, v);
            solido(veg, ico, E(u, v, z + 7.5), 5.2, 4.4, 5.2, TAU * hz(du * 2 + dv, 70), cCopa.clone().multiplyScalar(0.9 + 0.2 * hz(du * 2 + dv, 71)));
            caja(veg, marco(u, v, 0, z), -0.4, 0.4, -0.4, 0.4, 0, 4.5, cTronco);
          }
          CHARLAS.push([UPLAZA0 + 12, VP0 + 14], [UPLAZA0 + 28, VP0 + 30], [UPLAZA0 + 16, VP1 - 10]);
          // los lotes: a cada lado de cada calle larga, cada 20 m; se llenan del más cercano al frente-centro hacia afuera
          const lotes = [];
          LARGAS.forEach(([us, w], il) => {
            for (const s of [-1, 1]) {
              for (let v = -WV + 14; v <= WV - 14; v += 20) {
                if (VCRUCE.some((vc) => Math.abs(v - vc) < 14)) continue;
                const uc = us + s * (w + 2 + 6.5);
                if (uc > UPLAZA0 - 8 && uc < UPLAZA1 + 8 && v > VP0 - 6 && v < VIG + 22) continue;   // la plaza y la iglesia
                if (uc < UG0 + 15 || uc > UG1 - 15) continue;
                lotes.push({ u: uc, v, s, il, k: Math.abs(v + WV * 0.2) / WV + 0.35 * hz(lotes.length + il * 97 + (s > 0 ? 50 : 0), 72) + (il === 1 ? 0 : 0.12) });
              }
            }
          });
          lotes.sort((a, b) => a.k - b.k);
          const NC = clamp(p.casas | 0, 0, lotes.length), usados = lotes.slice(0, NC);
          if (usados.length) { vMin = Math.min(...usados.map((l) => l.v)) - 12; vMax = Math.max(...usados.map((l) => l.v)) + 12; }
          usados.forEach((l, i) => {
            const fr = 12 + 4 * hz(i, 73), fo = 10 + 3 * hz(i, 74), dos = hz(i, 75) < 0.22, losa = dos || hz(i, 76) < 0.3;
            const hp = dos ? 7.6 : 4.2 + 0.6 * hz(i, 77), z = sobre(l.u, l.v) - 0.3;
            const F = marco(l.u, l.v, -l.s * Math.PI / 2, z);         // y local: hacia el fondo del lote (lejos de la calle)
            const col = [cMuro, cMuro2, cMuro3][Math.floor(hz(i, 78) * 3)].clone().multiplyScalar(0.88 + 0.18 * hz(i, 79));
            const x0 = -fr / 2, x1 = fr / 2, y0_ = -fo / 2, y1 = fo / 2;
            caja(casas, F, x0 - 0.15, x1 + 0.15, y0_ - 0.15, y1 + 0.15, -0.6, 0.8, cZocalo);
            caja(casas, F, x0, x1, y0_, y1, 0.8, hp, col, losa ? cLosa : col);
            if (losa) {   // pretil
              caja(casas, F, x0, x1, y0_, y0_ + 0.4, hp, hp + 0.7, col);
              caja(casas, F, x0, x1, y1 - 0.4, y1, hp, hp + 0.7, col);
              if (dos) quad(casas, [F.P(x0, y0_ - 0.06, hp * 0.52), F.P(x1, y0_ - 0.06, hp * 0.52), F.P(x1, y0_ - 0.06, hp * 0.52 + 0.35), F.P(x0, y0_ - 0.06, hp * 0.52 + 0.35)], cZocalo, F.N(0, -1));
            } else {      // techo de teja a dos aguas, con alero
              const hr = 2.4, ov = 0.7, ct = cTeja.clone().multiplyScalar(0.88 + 0.18 * hz(i, 80));
              for (const xx of [x0, x1]) { const q = casas.pos.length / 3, lz = sombra(...F.N(Math.sign(xx), 0));
                for (const V of [F.P(xx, y0_, hp), F.P(xx, y1, hp), F.P(xx, 0, hp + hr)]) { casas.pos.push(...V); casas.col.push(col.r * lz, col.g * lz, col.b * lz); }
                casas.idx.push(q, q + 1, q + 2); }
              const nf = F.N(0, -1), nb = F.N(0, 1);
              quad(casas, [F.P(x0 - ov, y0_ - ov, hp - 0.45), F.P(x1 + ov, y0_ - ov, hp - 0.45), F.P(x1 + ov, 0, hp + hr), F.P(x0 - ov, 0, hp + hr)], ct, [0.35 * nf[0], 1, 0.35 * nf[2]]);
              quad(casas, [F.P(x1 + ov, y1 + ov, hp - 0.45), F.P(x0 - ov, y1 + ov, hp - 0.45), F.P(x0 - ov, 0, hp + hr), F.P(x1 + ov, 0, hp + hr)], ct.clone().multiplyScalar(0.92), [0.35 * nb[0], 1, 0.35 * nb[2]]);
            }
            // la puerta y las ventanas del frente (de noche, casi todas con luz); una ventana en cada costado
            const dx = (hz(i, 81) - 0.5) * fr * 0.4;
            quad(casas, [F.P(dx - 0.9, y0_ - 0.07, 0.8), F.P(dx + 0.9, y0_ - 0.07, 0.8), F.P(dx + 0.9, y0_ - 0.07, 3.3), F.P(dx - 0.9, y0_ - 0.07, 3.3)], cHueco, F.N(0, -1));
            const pisos = dos ? [1.7, 5.3] : [1.7];
            pisos.forEach((zv, jp) => {
              for (const xv of [x0 + 2.4, x1 - 2.4]) {
                if (jp === 0 && Math.abs(xv - dx) < 2.4) continue;
                const on = noche && hz(i * 7 + jp * 3 + (xv > 0 ? 1 : 0), 82) < 0.78;
                quad(on ? focos : casas, [F.P(xv - 0.8, y0_ - 0.08, zv), F.P(xv + 0.8, y0_ - 0.08, zv), F.P(xv + 0.8, y0_ - 0.08, zv + 1.4), F.P(xv - 0.8, y0_ - 0.08, zv + 1.4)], on ? cLuz : cHueco, F.N(0, -1));
                if (on) brillos.push([F.P(xv, y0_ - 0.9, zv + 0.7), 3.0, hz(i * 7 + jp, 83)]);
              }
            });
            for (const sx of [-1, 1]) {
              const xx = sx > 0 ? x1 + 0.08 : x0 - 0.08, on = noche && hz(i * 5 + (sx > 0 ? 1 : 0), 84) < 0.5;
              quad(on ? focos : casas, [F.P(xx, -0.7, 1.8), F.P(xx, 0.7, 1.8), F.P(xx, 0.7, 3.0), F.P(xx, -0.7, 3.0)], on ? cLuz : cHueco, F.N(sx, 0));
              if (on) brillos.push([F.P(xx + sx * 0.7, 0, 2.4), 2.4, hz(i * 5, 85)]);
            }
            if (!losa && hz(i, 86) < 0.18) humos.push({ P: F.P(x1 - 2, y1 - 2, hp + 2.6), f: hz(i, 87) });
            // un árbol en el patio de atrás, a veces
            if (hz(i, 88) < 0.35) {
              const T = F.P((hz(i, 89) - 0.5) * fr * 0.6, y1 + 4, 0), zz = T[1];
              solido(veg, ico, [T[0], zz + 5.5 * M, T[2]], 3.6, 3.2, 3.6, TAU * hz(i, 90), cCopa.clone().multiplyScalar(0.85 + 0.25 * hz(i, 91)));
            }
          });
          // los faroles: en las esquinas de la calle mayor y a lo largo de ella
          for (let v = -WV + 20; v <= WV - 20; v += 42) {
            for (const s of [-1, 1]) {
              const u = UGM + s * 7.2, vv = v + s * 10, z = sobre(u, vv), F = marco(u, vv, 0, z);
              caja(calles, F, -0.18, 0.18, -0.18, 0.18, 0, 7.2, cPoste);
              caja(calles, F, -0.2, 0.2, -s * 1.6 - 0.2, 0.2, 7.0, 7.3, cPoste);
              const L = F.P(0, -s * 1.4, 6.85);
              if (noche) { quad(focos, [F.P(-0.25, -s * 1.4 - 0.25, 6.95), F.P(0.25, -s * 1.4 - 0.25, 6.95), F.P(0.25, -s * 1.4 + 0.25, 6.95), F.P(-0.25, -s * 1.4 + 0.25, 6.95)], cLuz, [0, -1, 0]); brillos.push([L, 9, hz(Math.round(v) + s * 3, 92), 1]); }
            }
          }
          // las rutas de la gente: las aceras de las calles largas, de un extremo del pueblo al otro
          for (const [u, w] of LARGAS) for (const s of [-1, 1]) RUTAS.push(u + s * (w + 1.0));
        }

        // ================= los árboles del campo (fuera del valle, de la playa y de los conos)
        for (let i = 0, k = 0; i < 1200 && k < 150; i++) {
          const u = UCOSTA + 30 + (L2 - UCOSTA - 40) * hz(i, 100), v = -WV + 8 + (2 * WV - 16) * hz(i, 101);
          if (G && u > UG0 - 14 && u < UG1 + 14) continue;
          if (enCono(u, v) || Math.abs(v + WV * 0.17) < 9) continue;
          if (ruido(u, v, 70, 102) < 0.45 && hz(i, 103) > 0.25) continue;   // en grupos (linderos y bosquecillos)
          const z = tie(u, v), s = 3.2 + 2.6 * hz(i, 104);
          solido(veg, ico, E(u, v, z + s * 1.15), s, s * 0.95, s, TAU * hz(i, 105), cCopa.clone().lerp(cCampo2, 0.25 * hz(i, 106)).multiplyScalar(0.82 + 0.28 * hz(i, 107)));
          k++;
        }
        // ================= los conos de decorado (genéricos)
        p.conos.forEach((c, i) => {
          const NR = 16, NS = 48, P = [], Cc = [];
          for (let a = 0; a <= NR; a++) {
            const x = 0.004 + 0.996 * Math.pow(a / NR, 1.15), f = [], fc = [];
            for (let s = 0; s <= NS; s++) {
              const th = TAU * s / NS, u = c[0] + x * c[2] * Math.cos(th), v = Math.max(-WV, Math.min(WV, c[1] + x * c[2] * Math.sin(th)));
              const rib = 1 + 0.07 * Math.sin((9 + (i % 3)) * th + ph + i * 1.9) * 4 * x * (1 - x), h = tie(u, v) + c[3] * perfil(x) * (x < 1 ? rib : 1);
              f.push(E(u, v, h + 0.3));
              const n = ruido(u * 3, v * 3, 20, 110 + i);
              let cc = x < RC ? cCeniza.clone().multiplyScalar(0.55) : x < 0.45 ? cCeniza.clone() : cCeniza.clone().lerp(cVerde, liso(0.45, 0.8, x));
              fc.push(cc.multiplyScalar((0.9 + 0.14 * n) * (rib < 1 ? 0.9 : 1)));
            }
            P.push(f); Cc.push(fc);
          }
          lamina(tapa, P, Cc);
        });

        // ================= las mallas
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        poner(roca, {}, 3);
        poner(tapa, { textura: 0.35 }, 2);
        poner(lineas, { desfase: 3 }, 4);
        poner(calles, { desfase: 2 }, 3);
        poner(veg, {}, 3);
        poner(casas, {}, 3);
        const matFoc = poner(focos, { desfase: 2 }, 4); if (matFoc) matFoc.uniforms.uBrillo.value = 1.7;
        poner(agua, { alfa: oscuro ? 0.62 : 0.55, desfase: 2 }, 7);

        // ================= lo que se mueve: los brillos de noche, el humo, la gente y los carros
        const uPx = { value: 1 }, uT = { value: 0 }, puntos = [];
        const mkPts = (n, vs, fs, attrs, orden, aditivo, col) => {
          const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
          for (const [nm, d] of attrs) g.setAttribute(nm, new THREE.BufferAttribute(new Float32Array(n * d), d));
          const mat = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uM: { value: M }, cA: { value: col.clone() }, uK: { value: 1 } },
            transparent: true, depthWrite: false, blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending, vertexShader: vs, fragmentShader: sRGB + fs });
          const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); puntos.push(mat); return { g, mat };
        };
        if (brillos.length) {
          const B = mkPts(brillos.length,
            "uniform float uPx, uT, uM; attribute vec2 aF; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(aF.x * uM * uPx / max(1e-3, -mv.z), 1.5, 60.0); vA = 0.86 + 0.1 * sin(uT * 5.3 + aF.y * 40.0); }",
            "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.5 * vA * exp(-r * r * 4.0); gl_FragColor = vec4(srgb(cA) * a, a); }", [["aF", 2]], 9, true, cLuz);
          brillos.forEach((b, i) => { B.g.attributes.position.array.set(b[0], i * 3); B.g.attributes.aF.array[i * 2] = b[1]; B.g.attributes.aF.array[i * 2 + 1] = b[2]; });
        }
        if (humos.length) {
          const NPh = 7, H = mkPts(humos.length * NPh,
            "uniform float uPx, uT, uM; attribute vec2 aF; varying float vA; void main(){ float a = fract(uT / 7.0 + aF.x + aF.y); vec3 p = position + vec3(a * a * 4.0, a * 9.0, a * a * 2.0) * uM; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp((1.2 + 3.0 * a) * uM * uPx / max(1e-3, -mv.z), 1.0, 60.0); vA = (1.0 - a) * smoothstep(0.0, 0.15, a); }",
            "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * vA * exp(-r * r * 2.6); if (a < 0.004) discard; gl_FragColor = vec4(srgb(cA), a); }", [["aF", 2]], 8, false, cHumo);
          humos.forEach((h, i) => { for (let j = 0; j < NPh; j++) { H.g.attributes.position.array.set(h.P, (i * NPh + j) * 3); H.g.attributes.aF.array[(i * NPh + j) * 2] = h.f; H.g.attributes.aF.array[(i * NPh + j) * 2 + 1] = j / NPh; } });
          H.mat.uniforms.uK.value = noche ? 0.18 : 0.42;
        }
        // la gente: la mayoría camina por las aceras; unas parejas platican de pie en la plaza
        const NP = G ? clamp(p.personas | 0, 0, 20) : 0, gente = [];
        for (let i = 0; i < NP; i++) {
          if (i % 5 === 4 && CHARLAS.length) { const ch = CHARLAS[Math.floor(i / 5) % CHARLAS.length], par = Math.floor(i / 5) % 2 ? 1 : -1;
            gente.push({ quieto: true, u: ch[0] + par * 0.6, v: ch[1], du: -par, dv: 0.2 * (hz(i, 120) - 0.5) }); continue; }
          gente.push({ u: RUTAS[i % RUTAS.length], s0: hz(i, 121), vel: 1.0 + 0.4 * hz(i, 122), sg: hz(i, 123) < 0.5 ? 1 : -1 });
        }
        const PG = 1.5;
        const flP = gente.length ? ctx.flota("persona", gente.length, { tamano: K * PG, orden: 6, semilla: (p.semilla * 13 + np * 7) % 991, pieza: p.id,
          pose: (i) => (gente[i] && gente[i].quieto ? "de_pie" : "caminar") }) : null;
        const autos = [];
        if (G && (p.casas | 0) >= 10) for (let i = 0; i < 2; i++) {
          const fl = ctx.flota("carro", 1, { tamano: K * 1.4, orden: 5, luces: true, semilla: (p.semilla + i * 7) % 991, pieza: p.id,
            color: (j, vs) => vs[(i * 3 + p.semilla) % vs.length] });
          autos.push({ fl, s0: 0.35 + 0.5 * i, sg: i ? -1 : 1, vel: 6 + 2 * hz(i, 124) });
        }
        return { id: p.id, M, ux, uy, W2, mats, matFoc, puntos, uPx, uT, gente, flP, autos, vMin, vMax };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo && m !== s.matFoc) m.uniforms.uBrillo.value = 1 + 0.3 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        const dW = (du, dv) => [du * s.ux - dv * s.uy, du * s.uy + dv * s.ux];
        if (s.flP) {
          const L = Math.max(1, s.vMax - s.vMin);
          s.gente.forEach((g, i) => {
            if (g.quieto) { const [x, y] = s.W2(g.u, g.v), [dx, dy] = dW(g.du, g.dv); s.flP.poner(i, x, y, dx, dy, 1, 0, 0); return; }
            const q0 = g.s0 * L + g.vel * t * g.sg * 1.5, m = ((q0 % (2 * L)) + 2 * L) % (2 * L), q = m > L ? 2 * L - m : m, sg = g.sg * (m > L ? -1 : 1);
            const [x, y] = s.W2(g.u, s.vMin + q), [dx, dy] = dW(0, sg);
            s.flP.poner(i, x, y, dx, dy, 1, 0, g.vel * s.M / ctx.metros(1));
          });
          s.flP.listo();
        }
        const LT = 2 * MAQ.CORTECORTEZA.WV - 10, LC = LT + 40;
        for (const c of s.autos) {
          const q = (((c.s0 * LC + c.vel * t) % LC) + LC) % LC - 20, k = clamp(Math.min(q, LT - q) / 12, 0, 1);
          const v = c.sg > 0 ? -LT / 2 + q : LT / 2 - q, u = UGM - c.sg * 2.4;
          const [x, y] = s.W2(u, v), [dx, dy] = dW(0, c.sg);
          c.fl.poner(0, x, y, dx, dy, k, 0, c.vel * s.M / ctx.metros(1));
          c.fl.listo();
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
