// Pieza «laderaaltitud» (ficha: laderaaltitud.json; reglas: scripts/maqueta_tipos/laderaaltitud.py): un bloque-diagrama
// genérico de una ladera larga en corte (esquema, no a escala): el gradiente de altitud de un bosque nuboso a una zona baja
// cultivada. Centrado en `lugar` y orientado por `rumbo` (u: ladera abajo; v: a lo largo del contorno). Todo en METROS ×
// `tamano`; s = u + L es la distancia desde lo alto (0 → 6000 m); z la altura sobre la base del bloque.
// - ARRIBA: el BOSQUE NUBOSO denso (copas oscuras y apretadas, algún helecho arborescente, troncos con musgo) con NUBES
//   pegadas al dosel y FRUTOS pequeños en las copas que se apagan con la fase «apagar».
// - EL LINDERO de la reserva: una franja despejada y una línea discontinua genérica (sin cerco ni postes: la fuente no los
//   da). Por el borde, la CARRETERA con pocos vehículos (de noche, sus faros).
// - LA FINCA DE HELECHO: hileras bajas de follaje verde bajo un bosque ralo y degradado (árboles sueltos, flacos).
// - ABAJO: parcelas genéricas en mosaico, parches de bosque, un camino de tierra, casas genéricas (`casas_abajo`) con su
//   ventana encendida de noche, y el parche denso del barranco rocoso (bien conservado, no degradado).
// - LAS CARAS del bloque: suelo oscuro arriba y roca en capas.
// Sin colores escritos (ctx.tonos, ctx.COL); sin texto ni números. La misma cuenta del relieve vive en laderaaltitud.py.
(function (MAQ) {
  const S = 6000, L = 3000, WV = 900, D = 160, EXV = 2.0, Z0 = 40, DZ = 700 * EXV, TAU = 2 * Math.PI;
  const LIN = 1600, SCAR = 1680, SB = 5700, VB = 300;
  const FS0 = 1720, FS1 = 2750, FV0 = -150, FV1 = 560;     // la finca de helecho (s, v)
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const fase = (s) => ((s * 0.6180339887) % 1) * TAU;
  const scar = (v, ph) => SCAR + 35 * Math.sin(v / 260 + ph);
  const vcam = (s, ph) => -430 + 170 * Math.sin(s / 650 + ph);
  const alto0 = (s, v, ph) => {
    const f = Math.min(1, Math.max(0, s / S));
    let h = Z0 + DZ * Math.pow(1 - f, 1.6);
    const b = Math.sin(Math.PI * Math.min(1, f * 1.15));
    h += 30 * Math.sin(v / 310 + ph) * b + 14 * Math.sin(v / 127 + s / 530 + 2 * ph) * b;
    const q = Math.pow(0.5 + 0.5 * Math.cos(v / 240 + 0.35 * Math.sin(s / 420) + ph), 8);
    h -= q * 50 * Math.sin(Math.PI * Math.min(1, f * 1.25));
    return h;
  };
  const alto = (s, v, ph) => {
    let h = alto0(s, v, ph);
    h -= 18 * (1 - liso(0, 260, s));
    const e = liso(4900, 5400, s), dv = (v - VB) / 280;
    h += 55 * Math.exp(-dv * dv) * e;
    const dr = (v - (VB + 25 * Math.sin(s / 160))) / 38;
    h -= 62 * Math.exp(-dr * dr) * e;
    const sc = scar(v, ph), dc = (s - sc) / 22;
    if (Math.abs(dc) < 4) h += (alto0(sc, v, ph) - h) * 0.85 * Math.exp(-dc * dc);
    return h;
  };
  // ¿es finca de helecho? (bordes ondulados)
  const enFinca = (s, v, ph) => s > FS0 + 25 * Math.sin(v / 90 + ph) && s < FS1 + 30 * Math.sin(v / 120 + 2 * ph)
    && v > FV0 + 30 * Math.sin(s / 110 + ph) && v < FV1 + 25 * Math.sin(s / 95);
  MAQ.LADERAALTITUD = { alto, scar, vcam, enFinca, S, L, WV, D, LIN, SCAR, SB, VB, piezas: {} };
  const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

  MAQ.PIEZAS.laderaaltitud = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      const ico = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      // ---- los tonos (todos del estilo)
      const cAgua = tonos.agua.clone();
      const cNuboso = tonos.verde.clone().lerp(tonos.campo2, 0.25).lerp(cAgua, 0.1).multiplyScalar(oscuro ? 0.85 : 0.55);
      const cCopaN = tonos.verde.clone().lerp(tonos.campo2, 0.15).lerp(cAgua, 0.12).multiplyScalar(oscuro ? 1.15 : 0.7);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.3).multiplyScalar(oscuro ? 1.2 : 0.8);
      const cCopaR = tonos.campo2.clone().lerp(C("tierra_media", "secundario"), 0.3).multiplyScalar(oscuro ? 1.1 : 0.82);
      const cMusgo = tonos.verde.clone().lerp(tonos.linea, 0.5).multiplyScalar(0.7);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
      const cHelecho = tonos.bien.clone().lerp(tonos.campo, 0.5).multiplyScalar(oscuro ? 0.95 : 0.78);
      const cHelecho2 = cHelecho.clone().lerp(tonos.verde, 0.35).multiplyScalar(0.8);
      const cDegr = tonos.campo2.clone().lerp(C("tierra_alta", "secundario"), 0.35).multiplyScalar(oscuro ? 1.0 : 0.9);
      const cCampos = [tonos.campo.clone(), tonos.campo2.clone().multiplyScalar(0.95),
        C("tierra_alta", "secundario").lerp(tonos.arena, 0.3), tonos.campo.clone().lerp(C("tierra_media", "secundario"), 0.4),
        tonos.campo2.clone().lerp(tonos.arena, 0.25)];
      const cBosqueB = tonos.verde.clone().lerp(tonos.campo2, 0.35).multiplyScalar(oscuro ? 0.9 : 0.62);
      const cHumus = C("tierra_media", "secundario").lerp(tonos.asfalto, 0.45).multiplyScalar(0.7);
      const cRoca = C("tierra_media", "secundario").lerp(tonos.muro, 0.35).multiplyScalar(oscuro ? 0.9 : 0.78);
      const cRoca2 = tonos.muro.clone().lerp(tonos.asfalto, 0.45).multiplyScalar(0.8);
      const cPena = tonos.muro.clone().lerp(tonos.asfalto, 0.3).multiplyScalar(oscuro ? 1.0 : 0.85);
      const cAsf = tonos.asfalto.clone().lerp(tonos.pavimento, oscuro ? 0.22 : 0.1);
      const cOrilla = tonos.pavimento.clone().lerp(tonos.arena, 0.4);
      const cTierra = C("tierra_media", "secundario").lerp(tonos.arena, 0.35).multiplyScalar(oscuro ? 0.95 : 0.85);
      const cClaro = tonos.campo.clone().lerp(tonos.arena, 0.45).multiplyScalar(oscuro ? 1.0 : 0.95);
      const cAdobe = tonos.muro.clone().lerp(C("tierra_media", "secundario"), 0.3).lerp(tonos.arena, 0.15);
      const cLamina = tonos.pavimento.clone().lerp(tonos.muro, 0.4).multiplyScalar(oscuro ? 1.0 : 0.9);
      const cTeja = tonos.mal.clone().lerp(C("tierra_media", "secundario"), 0.5).multiplyScalar(oscuro ? 0.9 : 0.85);
      const cHueco = tonos.suelo.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.25);
      const cLuz = C("luces", "acento");
      const cNube = tonos.muro.clone().lerp(C("costa", "secundario"), 0.55).lerp(C("luz", "costa"), 0.45);
      const cFruto = tonos.mal.clone().lerp(C("tierra_media", "secundario"), 0.35).multiplyScalar(oscuro ? 1.2 : 0.9);

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K, ph = fase(p.semilla);
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (s, v) => { const u = s - L; return [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M]; };
        const E = (s, v, z) => { const [x, y] = W2(s, v); return [x, ctx.suelo(x, y) - 0.8 * M + (D + z) * M, -y]; };
        const h = (s, v) => alto(s, v, ph);
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const q = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (q(ix, iy) * (1 - sx) + q(ix + 1, iy) * sx) * (1 - sy) + (q(ix, iy + 1) * (1 - sx) + q(ix + 1, iy + 1) * sx) * sy;
        };
        // los bosques de abajo: parches por ruido y el parche denso del barranco
        const panima = (s, v) => { const a = (s - SB) / 480, b = (v - VB) / 360; return Math.exp(-(a * a + b * b) * 1.6); };
        const bosqueBajo = (s, v) => s > 3150 && (panima(s, v) > 0.35 || (ruido(s, v, 430, 3) > 0.64 && Math.abs(v - vcam(s, ph)) > 40));
        const nueva = () => malla.nueva();
        const suelo = nueva(), cortes = nueva(), vias = nueva(), veg = nueva(), filas = nueva(), casas = nueva(), focos = nueva();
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

        // ================= la tapa: el color por franja
        const colTapa = (s, v) => {
          const n1 = ruido(s, v, 160, 1), n2 = ruido(s, v, 40, 2);
          let c;
          if (s < LIN) {
            c = cNuboso.clone().multiplyScalar(0.9 + 0.2 * n1);
          } else if (s < 3150) {
            c = cDegr.clone().lerp(cCopaR, 0.4 * n1);
            if (enFinca(s, v, ph)) c = cHelecho.clone().lerp(cHelecho2, 0.4 * n2);
            c.lerp(cNuboso, 0.6 * (1 - liso(LIN, LIN + 60, s)));
          } else {
            // parcelas en mosaico (celdas de 150 × 120 m con borde oscuro como seto)
            const a = (s + 40 * Math.sin(v / 300)) / 150, b = (v + 30 * Math.sin(s / 260)) / 120, ia = Math.floor(a), ib = Math.floor(b);
            c = cCampos[Math.floor(hz(ia * 131 + ib, 4) * cCampos.length) % cCampos.length].clone();
            const fa = Math.min(a - ia, 1 - (a - ia)), fb = Math.min(b - ib, 1 - (b - ib));
            c.multiplyScalar(1 - 0.22 * (1 - liso(0, 0.06, Math.min(fa, fb))));
            c.lerp(cDegr, 0.6 * (1 - liso(3150, 3350, s)));
            if (bosqueBajo(s, v)) c = cBosqueB.clone().multiplyScalar(0.9 + 0.2 * n1);
            const e = liso(4900, 5400, s), dr = (v - (VB + 25 * Math.sin(s / 160))) / 50;
            c.lerp(cPena, 0.65 * e * Math.exp(-dr * dr));
          }
          // la franja despejada del lindero
          const dl = (s - LIN) / 9; c.lerp(cClaro, 0.7 * Math.exp(-dl * dl));
          return c.multiplyScalar(0.93 + 0.12 * n2);
        };
        { const ds = 40, dv = 50, ns = Math.ceil(S / ds), nv = Math.ceil(2 * WV / dv), P = [], Cc = [];
          for (let j = 0; j <= nv; j++) { const v = -WV + 2 * WV * j / nv, f = [], fc = [];
            for (let i = 0; i <= ns; i++) { const s = S * i / ns; f.push(E(s, v, h(s, v))); fc.push(colTapa(s, v)); }
            P.push(f); Cc.push(fc); }
          lamina(suelo, P, Cc); }

        // ================= las caras del bloque: suelo arriba, roca en capas
        const colCorte = (s, z, top) => {
          const d = top - z;
          if (d < 14) return cHumus.clone().multiplyScalar(0.92 + 0.1 * ruido(s, z, 14, 5));
          const b = 0.5 + 0.5 * Math.sin(z / 22 + 0.6 * Math.sin(s / 140 + ph) + 2.2 * ruido(s, z, 90, 6));
          return cRoca.clone().lerp(cRoca2, 0.55 * b).multiplyScalar(0.9 + 0.12 * ruido(s, z, 30, 7));
        };
        const FIL = [0, 0.04, 0.08, 0.2, 0.35, 0.5, 0.65, 0.8, 1];
        const cara = (pts, n) => {
          const P = [], Cc = [];
          for (const f of FIL) { P.push([]); Cc.push([]); }
          for (const [s, v] of pts) {
            const zt = h(s, v), dz = Math.min(14, (zt + D) * 0.3);
            FIL.forEach((f, k) => { const z = k === 0 ? zt : k === 1 ? zt - dz * 0.5 : k === 2 ? zt - dz : (zt - dz) + (-D - (zt - dz)) * ((f - 0.08) / 0.92);
              P[k].push(E(s, v, z)); Cc[k].push(colCorte(s, z, zt)); });
          }
          lamina(cortes, P, Cc, n);
        };
        const nF = [uy, 0, ux], nB = [-uy, 0, -ux], nU = [ux, 0, -uy];
        const alo = (v) => { const a = []; for (let i = 0; i <= 300; i++) a.push([S * i / 300, v]); return a; };
        const ancho = (s) => { const a = []; for (let j = 0; j <= 60; j++) a.push([s, -WV + 2 * WV * j / 60]); return a; };
        cara(alo(-WV), nF); cara(alo(WV), nB); cara(ancho(0), nU.map((x) => -x)); cara(ancho(S), nU);

        // ================= las vías: la carretera por el borde de la reserva y el camino de tierra de abajo
        const cinta = (acc, pts, ancho_m, col, lev) => {          // pts [[s, v], …]: una banda posada a la altura del eje
          const P = [[], []], Cc = [[], []];
          pts.forEach(([s, v], i) => {
            const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
            const ns = -(b[1] - a[1]) / l * ancho_m / 2, nv = (b[0] - a[0]) / l * ancho_m / 2, z = h(s, v);
            for (const [sg, k] of [[1, 0], [-1, 1]]) { const ss = s + ns * sg, vv = v + nv * sg; P[k].push(E(ss, vv, Math.max(z, h(ss, vv)) + lev)); Cc[k].push(col); }
          });
          lamina(acc, P, Cc, [0, 1, 0]);
        };
        const carr = []; for (let v = -WV; v <= WV + 0.1; v += 10) carr.push([scar(v, ph), v]);
        cinta(vias, carr, 16, cOrilla, 0.4); cinta(vias, carr, 10, cAsf, 0.8);
        const cam = []; for (let s = scar(vcam(SCAR, ph), ph) + 8; s <= S; s += 12) cam.push([s, vcam(s, ph)]);
        cinta(vias, cam, 6, cTierra, 0.6);

        // ================= el lindero: una línea discontinua genérica sobre la franja despejada (sin cerco ni postes)
        const lindPts = []; for (let v = -WV; v <= WV + 0.1; v += 20) { const [x, y] = W2(LIN, v); lindPts.push([x, y]); }
        const cLind = ctx.cinta(ctx.pegar(lindPts, 20 * M, 3 * M), COL.linea || COL.secundario, 2.6, oscuro ? 0.8 : 0.7, 8, { raya: 60 * M });
        ctx.linea(p.id, cLind);

        // ================= la vegetación
        const arbol = (s, v, alt, rc, col, conTronco, musgo) => {
          const B = E(s, v, h(s, v) - 1);
          if (conTronco) solido(veg, oct, [B[0], B[1] + alt * 0.28 * M, B[2]], Math.max(0.9, rc * 0.09), alt * 0.32, Math.max(0.9, rc * 0.09), 0, musgo ? cMusgo : cTronco);
          const top = [B[0], B[1] + alt * 0.66 * M, B[2]];
          solido(veg, ico, top, rc, alt * 0.38, rc * (0.85 + 0.3 * hz(s * 7 + v, 27)), TAU * hz(s + v * 3, 28), col);
          return [top[0], top[1] + alt * 0.36 * M, top[2]];
        };
        // arriba: el bosque nuboso, apretado (copas grandes de esquema), troncos con musgo y algún helecho arborescente
        const copasArriba = [];
        for (let i = 0, k = 0; i < 5000 && k < 950; i++) {
          const s = 40 + (LIN - 70) * hz(i, 20), v = -WV + 18 + (2 * WV - 36) * hz(i, 21);
          if (hz(i, 22) > 0.85 + 0.15 * ruido(s, v, 120, 23)) continue;
          const alt = 26 + 14 * hz(i, 24), rc = 15 + 9 * hz(i, 25);
          const col = cCopaN.clone().lerp(cCopa, 0.35 * hz(i, 29)).multiplyScalar(0.8 + 0.32 * hz(i, 26));
          copasArriba.push(arbol(s, v, alt, rc, col, k % 3 === 0, true));
          k++;
        }
        for (let i = 0, k = 0; i < 600 && k < 70; i++) {     // helechos arborescentes en los claros y orillas
          const s = 60 + (LIN - 100) * hz(i, 80), v = -WV + 20 + (2 * WV - 40) * hz(i, 81);
          const B = E(s, v, h(s, v) - 0.5), alt = 7 + 4 * hz(i, 82);
          solido(veg, oct, [B[0], B[1] + alt * 0.5 * M, B[2]], 0.6, alt * 0.5, 0.6, 0, cMusgo);
          solido(veg, oct, [B[0], B[1] + alt * M, B[2]], 5.5 + 2 * hz(i, 83), 1.2, 5.5 + 2 * hz(i, 84), TAU * hz(i, 85), cHelecho2.clone().multiplyScalar(1.1));
          k++;
        }
        // el bosque ralo y degradado alrededor de la finca: árboles sueltos, flacos y más claros
        for (let i = 0, k = 0; i < 3000 && k < 220; i++) {
          const s = LIN + 60 + (3300 - LIN - 60) * hz(i, 30), v = -WV + 15 + (2 * WV - 30) * hz(i, 31);
          if (Math.abs(s - scar(v, ph)) < 18 || Math.abs(v - vcam(s, ph)) < 14) continue;
          const dens = enFinca(s, v, ph) ? 0.18 : 0.42;
          if (hz(i, 32) > dens) continue;
          const alt = 12 + 12 * hz(i, 33), rc = 4 + 6 * hz(i, 34);
          const col = cCopaR.clone().lerp(cDegr, 0.5 * hz(i, 35)).multiplyScalar(0.85 + 0.25 * hz(i, 36));
          arbol(s, v, alt, rc, col, true, false);
          k++;
        }
        // abajo: los parches de bosque (el del barranco, denso)
        for (let i = 0, k = 0; i < 9000 && k < 470; i++) {
          const s = 3150 + (S - 3170) * hz(i, 40), v = -WV + 15 + (2 * WV - 30) * hz(i, 41);
          if (!bosqueBajo(s, v)) continue;
          if (hz(i, 42) > 0.35 + 0.65 * panima(s, v)) continue;
          const alt = 18 + 12 * hz(i, 43), rc = 9 + 7 * hz(i, 44);
          const col = cCopa.clone().lerp(cCopaN, 0.4 * hz(i, 45)).multiplyScalar(0.8 + 0.3 * hz(i, 46));
          arbol(s, v, alt, rc, col, k % 2 === 0, false);
          k++;
        }
        // las peñas del barranco
        for (let i = 0, k = 0; i < 400 && k < 40; i++) {
          const s = 5000 + 1000 * hz(i, 50), v = VB - 90 + 180 * hz(i, 51), e = liso(4900, 5400, s);
          if (hz(i, 52) > e) continue;
          const B = E(s, v, h(s, v) - 1), rr = 6 + 7 * hz(i, 53);
          solido(veg, ico, [B[0], B[1] + rr * 0.3 * M, B[2]], rr, rr * 0.7, rr * 0.9, TAU * hz(i, 54), cPena.clone().multiplyScalar(0.85 + 0.25 * hz(i, 55)));
          k++;
        }

        // ================= la finca de helecho: hileras bajas a lo largo del contorno
        for (let s0 = FS0 - 40; s0 <= FS1 + 40; s0 += 12) {
          let seg = [];
          const flush = () => {
            if (seg.length > 1) for (let j = 0; j + 1 < seg.length; j++) {
              const [sa, va] = seg[j], [sb, vb] = seg[j + 1], w = 2.6, hh = 1.4;
              const za = h(sa, va), zb = h(sb, vb);
              const Pa = E(sa - w, va, h(sa - w, va)), Pb = E(sb - w, vb, h(sb - w, vb)), Qa = E(sa, va, za + hh), Qb = E(sb, vb, zb + hh);
              const Ra = E(sa + w, va, h(sa + w, va)), Rb = E(sb + w, vb, h(sb + w, vb));
              const col = (j % 2 ? cHelecho : cHelecho2).clone().multiplyScalar(0.92 + 0.14 * hz(Math.round(s0) * 37 + j, 60));
              quad(filas, [Pa, Pb, Qb, Qa], col, [-ux * 0.5, 0.85, uy * 0.5]);
              quad(filas, [Qa, Qb, Rb, Ra], col.clone().multiplyScalar(0.82), [ux * 0.5, 0.85, -uy * 0.5]);
            }
            seg = [];
          };
          for (let v = FV0 - 40; v <= FV1 + 40; v += 30) {
            if (enFinca(s0, v, ph) && Math.abs(v - vcam(s0, ph)) > 10) seg.push([s0, v]); else flush();
          }
          flush();
        }

        // ================= las casas de abajo (genéricas): paredes, techo de dos aguas, puerta; de noche, la ventana
        const brillos = [], NCa = clamp(p.casas_abajo | 0, 0, 20), casasPub = [];
        for (let i = 0, k = 0; i < 600 && k < NCa; i++) {
          const s = 3400 + 2400 * hz(i, 70), lado = hz(i, 71) < 0.5 ? -1 : 1, v = vcam(s, ph) + lado * (16 + 26 * hz(i, 72));
          if (bosqueBajo(s, v) || Math.abs(v) > WV - 30 || panima(s, v) > 0.2) continue;
          const a = Math.atan2(170 / 650 * Math.cos(s / 650 + ph), 1) + (hz(i, 73) - 0.5) * 0.3;
          const la = 9 + 4 * hz(i, 74), an = 6 + 2 * hz(i, 75), hp = 3.0, hr = 2.0;
          const ca = Math.cos(a), sa = Math.sin(a), z = h(s, v) - 0.3;
          const Pt = (x, y, zz) => E(s + x * ca - y * sa, v + x * sa + y * ca, z + zz);
          const wu = (x, y) => { const du = x * ca - y * sa, dv = x * sa + y * ca; return [du * ux - dv * uy, 0, -(du * uy + dv * ux)]; };
          const x0 = -la / 2, x1 = la / 2, y0_ = -an / 2, y1 = an / 2, col = cAdobe.clone().multiplyScalar(0.9 + 0.18 * hz(i, 76));
          // el zócalo
          quad(casas, [Pt(x0, y0_ - 0.05, -0.5), Pt(x1, y0_ - 0.05, -0.5), Pt(x1, y0_ - 0.05, 0.5), Pt(x0, y0_ - 0.05, 0.5)], cHumus, wu(0, -1));
          quad(casas, [Pt(x0, y0_, 0), Pt(x1, y0_, 0), Pt(x1, y0_, hp), Pt(x0, y0_, hp)], col, wu(0, -1));
          quad(casas, [Pt(x1, y1, 0), Pt(x0, y1, 0), Pt(x0, y1, hp), Pt(x1, y1, hp)], col, wu(0, 1));
          quad(casas, [Pt(x0, y1, 0), Pt(x0, y0_, 0), Pt(x0, y0_, hp), Pt(x0, y1, hp)], col, wu(-1, 0));
          quad(casas, [Pt(x1, y0_, 0), Pt(x1, y1, 0), Pt(x1, y1, hp), Pt(x1, y0_, hp)], col, wu(1, 0));
          for (const xx of [x0, x1]) { const q = casas.pos.length / 3, l = sombra(...wu(Math.sign(xx), 0));
            for (const V of [Pt(xx, y0_, hp), Pt(xx, y1, hp), Pt(xx, 0, hp + hr)]) { casas.pos.push(...V); casas.col.push(col.r * l, col.g * l, col.b * l); }
            casas.idx.push(q, q + 1, q + 2); }
          const ct = (hz(i, 77) < 0.5 ? cTeja : cLamina).clone().multiplyScalar(0.9 + 0.15 * hz(i, 78)), ov = 0.6;
          quad(casas, [Pt(x0 - ov, y0_ - ov, hp - 0.4), Pt(x1 + ov, y0_ - ov, hp - 0.4), Pt(x1 + ov, 0, hp + hr), Pt(x0 - ov, 0, hp + hr)], ct, [0.3 * wu(0, -1)[0], 1, 0.3 * wu(0, -1)[2]]);
          quad(casas, [Pt(x1 + ov, y1 + ov, hp - 0.4), Pt(x0 - ov, y1 + ov, hp - 0.4), Pt(x0 - ov, 0, hp + hr), Pt(x1 + ov, 0, hp + hr)], ct, [0.3 * wu(0, 1)[0], 1, 0.3 * wu(0, 1)[2]]);
          quad(casas, [Pt(-0.6, y0_ - 0.06, 0), Pt(0.6, y0_ - 0.06, 0), Pt(0.6, y0_ - 0.06, 2.1), Pt(-0.6, y0_ - 0.06, 2.1)], cHueco, wu(0, -1));
          const on = noche && hz(i, 79) < 0.85;
          quad(on ? focos : casas, [Pt(x1 - 2.6, y0_ - 0.07, 1.1), Pt(x1 - 1.4, y0_ - 0.07, 1.1), Pt(x1 - 1.4, y0_ - 0.07, 2.0), Pt(x1 - 2.6, y0_ - 0.07, 2.0)], on ? cLuz : cHueco, wu(0, -1));
          if (on) brillos.push(Pt(x1 - 2.0, y0_ - 0.8, 1.55));
          const [cx, cy] = W2(s, v);
          casasPub.push({ x: cx, y: cy, la: la * M, lb: an * M, rumbo: r + a, alto: (hp + hr) * M });
          k++;
        }
        if (ctx.publicarCasas && casasPub.length) ctx.publicarCasas(p.id, casasPub);

        // ================= las mallas
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        poner(suelo, { desfase: 0, textura: 0.4 }, 2);
        poner(cortes, {}, 3);
        poner(vias, { desfase: 3 }, 3);
        poner(filas, { desfase: 2 }, 3);
        poner(veg, {}, 3);
        poner(casas, {}, 3);
        const matFoc = poner(focos, { desfase: 2 }, 4); if (matFoc) matFoc.uniforms.uBrillo.value = 1.7;

        // ================= lo que se mueve
        const uPx = { value: 1 }, uT = { value: 0 }, puntos = [];
        const mkPts = (n, vs, fs, attrs, orden, aditivo, cA) => {
          const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
          for (const [nm, d] of attrs) g.setAttribute(nm, new THREE.BufferAttribute(new Float32Array(n * d), d));
          const mat = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uM: { value: M }, cA: { value: cA.clone() }, uK: { value: 1 } },
            transparent: true, depthWrite: false, blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending, vertexShader: vs, fragmentShader: sRGB + fs });
          const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); puntos.push(mat); return { g, mat };
        };
        if (brillos.length) {
          const B = mkPts(brillos.length,
            "uniform float uPx, uT, uM; attribute float aF; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(5.0 * uM * uPx / max(1e-3, -mv.z), 1.5, 26.0); vA = 0.85 + 0.1 * sin(uT * 6.1 + aF * 40.0); }",
            "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.6 * vA * exp(-r * r * 4.5); gl_FragColor = vec4(srgb(cA) * a, a); }", [["aF", 1]], 9, true, cLuz);
          brillos.forEach((b, i) => { B.g.attributes.position.array.set(b, i * 3); B.g.attributes.aF.array[i] = hz(i, 48); });
        }
        // los frutos de arriba: puntos chicos sobre las copas del bosque nuboso (genéricos, sin especie); se apagan con la fase
        let frutos = null;
        if (copasArriba.length) {
          const NF = Math.min(copasArriba.length * 2, 1600);
          const F = mkPts(NF,
            "uniform float uPx, uM; uniform float uK; attribute float aF; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; float on = step(aF, uK); gl_PointSize = on > 0.5 ? clamp(4.5 * uM * uPx / max(1e-3, -mv.z), 1.6, 12.0) : 0.0; vA = on; }",
            "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0 || vA < 0.5) discard; gl_FragColor = vec4(srgb(cA * (1.1 - 0.3 * r)), 1.0); }", [["aF", 1]], 8, false, cFruto);
          for (let i = 0; i < NF; i++) {
            const c = copasArriba[i % copasArriba.length], a = TAU * hz(i, 90), rr = 8 * hz(i, 91) * M;
            F.g.attributes.position.array.set([c[0] + Math.cos(a) * rr, c[1] - (2 + 6 * hz(i, 92)) * M, c[2] + Math.sin(a) * rr], i * 3);
            F.g.attributes.aF.array[i] = 0.001 + 0.998 * hz(i, 93);
          }
          F.mat.depthWrite = true; F.mat.transparent = false;
          frutos = F.mat;
        }
        // las nubes: bocanadas pegadas al dosel de arriba que pasan despacio a lo largo de la ladera
        let nubes = null;
        if (p.nubes) {
          const NG = 18, NPu = 9, n = NG * NPu, G = [];
          for (let a = 0; a < NG; a++) G.push({ q0: hz(a, 100), s: 120 + 1250 * hz(a, 101), off: 55 + 70 * hz(a, 102), vel: 6 + 5 * hz(a, 103),
            p: Array.from({ length: NPu }, (_, b) => ({ ds: (hz(a * 31 + b, 104) - 0.5) * 260, dv: (hz(a * 31 + b, 105) - 0.5) * 300, dz: (hz(a * 31 + b, 106) - 0.3) * 50, sz: 110 + 100 * hz(a * 31 + b, 107) })) });
          const N = mkPts(n,
            "uniform float uPx; attribute float aS, aA; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.003 ? clamp(aS * uPx / max(1e-3, -mv.z), 2.0, 520.0) : 0.0; vA = aA; }",
            "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * vA * exp(-r * r * 2.4); if (a < 0.004) discard; gl_FragColor = vec4(srgb(cA * (1.04 - 0.12 * r)), a); }",
            [["aS", 1], ["aA", 1]], 11, false, cNube);
          N.mat.uniforms.cA.value.multiplyScalar(noche ? 0.5 : 1); N.mat.uniforms.uK.value = noche ? 0.4 : 0.55;
          nubes = { G, NPu, g: N.g };
        }
        // los vehículos de la carretera (pocos, ilustrativos; de noche con faros)
        let flota = null; const VE = [];
        if (MAQ.OBJETOS && MAQ.OBJETOS.carro) {
          flota = ctx.flota("carro", 3, { tamano: K * 1.4, lev: 0.6, orden: 6, luces: noche, semilla: p.semilla % 991 });
          for (let i = 0; i < 3; i++) VE.push({ f0: hz(i, 110), sg: i % 2 ? -1 : 1, vel: 11 + 4 * hz(i, 111) });
        }
        const est = { id: p.id, M, mats, matFoc, puntos, uPx, uT, nubes, frutos, flota, VE, E, W2, h, noche, ph, fr0: clamp(p.frutos_arriba, 0, 1) };
        MAQ.LADERAALTITUD.piezas[p.id] = { E, W2, h, frutos: (t) => est.frutosK || 0 };
        return est;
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
        // los frutos: la fase «apagar» (0–1) de un evento los va quitando; «frutos» (si la escribe) manda sobre el parámetro
        const fF = ctx.fase(s.id, "frutos"), fA = ctx.fase(s.id, "apagar");
        const k = (fF > 0 ? fF : s.fr0) * (1 - clamp(fA, 0, 1));
        s.frutosK = k;
        if (s.frutos) s.frutos.uniforms.uK.value = k;
        if (s.nubes) {
          const { G, NPu, g } = s.nubes, P = g.attributes.position.array, Sz = g.attributes.aS.array, A = g.attributes.aA.array;
          const SPAN = 2 * WV + 400;
          G.forEach((gr, a) => {
            const q = ((gr.q0 + t * gr.vel / SPAN) % 1 + 1) % 1, vc = -WV - 200 + q * SPAN;
            gr.p.forEach((pf, j) => {
              const ss = clamp(gr.s + pf.ds, 30, LIN - 40), v = vc + pf.dv, i = a * NPu + j;
              const vv = clamp(v, -WV + 5, WV - 5), z = s.h(ss, vv) + gr.off + pf.dz;
              const al = liso_(WV + 60, WV - 140, Math.abs(v)) * (1 - liso_(LIN - 250, LIN, gr.s + pf.ds));
              P.set(s.E(ss, v, z), i * 3); Sz[i] = pf.sz * s.M; A[i] = al;
            });
          });
          g.attributes.position.needsUpdate = true; g.attributes.aS.needsUpdate = true; g.attributes.aA.needsUpdate = true;
        }
        if (s.flota) {
          const SPAN = 2 * WV - 40;
          s.VE.forEach((c, i) => {
            const q = ((c.f0 + t * c.vel / SPAN) % 1 + 1) % 1, v = c.sg > 0 ? -WV + 20 + q * SPAN : WV - 20 - q * SPAN;
            const off = 2.4 * c.sg, sc = scar(v, s.ph) + off, [x, y] = s.W2(sc, v);
            const [x2, y2] = s.W2(scar(v + 4 * c.sg, s.ph) + off, v + 4 * c.sg), dx = x2 - x, dy = y2 - y, l = Math.hypot(dx, dy) || 1;
            s.flota.poner(i, x, y, dx / l, dy / l, 1, 0, c.vel);
          });
          s.flota.listo();
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
