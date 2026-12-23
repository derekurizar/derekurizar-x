// Pieza «terraceriamonte» (ficha: terraceriamonte.json; reglas: scripts/maqueta_tipos/terraceriamonte.py): una TERRACERÍA
// rural que sube en curvas por una ladera de montaña, como ESCENARIO completo. El eje, el talud, la cuneta, la ladera, los
// pinos y la sierra salen de la misma geometría que «caminomonte» (copiada: los módulos no se importan); lo propio de aquí:
// - EL FIRME de tierra y grava sin pintura, de orillas irregulares, con dos pares de HUELLAS DE RODADA marcadas.
// - LA ALDEA dispersa arriba (casas genéricas de adobe o block con techo de lámina, alguna con corredor, leña, cocina con
//   humo) y LA VEREDA que baja al camino. Ninguna casa, pueblo ni traje afirmados.
// - LAS FASES (la fase manda: ctx.fase(id, nombre) si un evento la escribe; si no, su parámetro fijo):
//   «lluvia»: cae la lluvia, baja la neblina, el firme se oscurece, se llenan los charcos de las rodadas y corre la cuneta.
//   «lodo»: el lodazal a media subida crece; el pickup que llega se hunde en él, las llantas giran y salpican, y quienes
//     esperaban a la orilla van a empujarlo.
//   «derrumbe»: el talud cede: tres lenguas de lodo bajan del corte y tapan la media vía del lado del monte, ruedan rocas,
//     caen dos pinos del labio, se levanta polvo y queda la cicatriz en el talud; los vecinos que bajan se regresan.
//   «hundimiento»: la orilla del lado del barranco se hunde (un escalón en el firme y una hondonada hacia el barranco).
// - LA GENTE (personajes de la biblioteca): vecinos con mochila que bajan, se paran frente al derrumbe y se regresan;
//   caminantes con su carga a la espalda que bajan por la vereda y siguen por la orilla libre; quienes empujan el pickup.
// - EL PICKUP de doble tracción genérico (cabina doble, palangana, sin marca, sin color dicho: un tono neutro del estilo).
// - DE NOCHE (ES.noche): ventanas encendidas en la aldea y los faros del pickup.
// Publica MAQ.TERRACERIAMONTE (FR, las fracciones del camino, y piezas[id] = {fases(t), pickup(t), punto(s, d)}). Seek puro:
// todo es función de t y de las fases. Sin colores escritos.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const FR = { hundimiento: 0.24, lodazal: 0.44, derrumbe: 0.64, vereda: 0.8 };   // las mismas de terraceriamonte.py
  const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
  MAQ.TERRACERIAMONTE = { FR, piezas: {} };

  MAQ.PIEZAS.terraceriamonte = {
    orden: 74,                                      // después de los eventos: lee sus fases en `en`
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      // ---- los tonos (todos del estilo)
      const cTM = lin(COL.tierra_media), cTA = lin(COL.tierra_alta), cLuz = lin(COL.luces);
      const cFirme = tonos.arena.clone().lerp(cTM, 0.38).lerp(tonos.asfalto, 0.18).multiplyScalar(oscuro ? 1.0 : 0.9);
      const cRodada = cFirme.clone().lerp(cTM, 0.3).multiplyScalar(0.74);
      const cGrava = tonos.arena.clone().lerp(tonos.asfalto, 0.4);
      const cTierra = cTM.clone().lerp(tonos.arena, 0.35).multiplyScalar(oscuro ? 0.95 : 0.85);
      const cVeta = cTA.clone().lerp(tonos.arena, 0.25).multiplyScalar(oscuro ? 0.85 : 0.72);
      const cRoca = tonos.muro.clone().lerp(tonos.asfalto, 0.45);
      const cPasto = tonos.campo.clone(), cPasto2 = tonos.campo2.clone();
      const cBosque = tonos.verde.clone().lerp(tonos.campo2, 0.45).multiplyScalar(0.85);
      const cPino = tonos.verde.clone().lerp(tonos.campo2, 0.3).multiplyScalar(dia ? 0.6 : oscuro ? 1.0 : 0.75);
      const cPino2 = cPino.clone().lerp(tonos.bien, 0.12).multiplyScalar(1.15);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
      const cMata = tonos.campo2.clone().lerp(tonos.verde, 0.5).multiplyScalar(oscuro ? 1.2 : 0.8);
      const cCorte = cTM.clone().lerp(tonos.asfalto, 0.45).multiplyScalar(0.8);
      const cHondo = cTM.clone().lerp(tonos.asfalto, 0.5).multiplyScalar(0.55);
      const cLodo = cTM.clone().lerp(cTA, 0.3).lerp(tonos.asfalto, 0.15).multiplyScalar(oscuro ? 0.8 : 0.55);
      const cLodo2 = cTA.clone().lerp(cTM, 0.4).multiplyScalar(oscuro ? 0.9 : 0.7);
      const cAlud = cTM.clone().lerp(cTA, 0.45).lerp(tonos.linea, 0.3).multiplyScalar(oscuro ? 0.72 : 0.46);
      const cAlud2 = cTA.clone().lerp(tonos.linea, 0.2).multiplyScalar(oscuro ? 0.85 : 0.6);
      const cBloque = tonos.muro.clone().lerp(tonos.arena, 0.35).multiplyScalar(oscuro ? 1.0 : 1.08);
      const cMadera = tonos.arena.clone().lerp(cTA, 0.35).multiplyScalar(oscuro ? 1.0 : 1.05);
      const cCorteza = cTronco.clone().lerp(cTA, 0.3).multiplyScalar(0.9);
      const cCicatriz = cTA.clone().lerp(tonos.mal, 0.12).multiplyScalar(oscuro ? 0.9 : 0.78);
      const cAgua = tonos.agua.clone().lerp(lin(COL.costa), 0.4).lerp(cTM, 0.25).multiplyScalar(oscuro ? 1.15 : 1.0);
      const cMojado = cFirme.clone().lerp(cTM, 0.35).multiplyScalar(0.48);
      const cNiebla = tonos.muro.clone().lerp(tonos.agua, 0.2).multiplyScalar(oscuro ? 0.55 : 1.05);
      const cLluvia = lin(COL.costa).lerp(tonos.agua, 0.35);
      const cSierra = [0, 1, 2].map((j) => cTA.clone().lerp(tonos.verde, 0.55 - 0.1 * j).lerp(tonos.agua, 0.18 + 0.2 * j)
        .multiplyScalar((oscuro ? 1.1 : 0.85) * (1 + 0.1 * j)));
      const cMuroA = cTA.clone().lerp(tonos.arena, 0.3).multiplyScalar(0.92), cMuroB = tonos.muro.clone(), cMuroC = tonos.muro.clone().lerp(cTA, 0.3);
      const cZoc = tonos.muro.clone().lerp(tonos.asfalto, 0.45), cLam = tonos.techo.clone().lerp(tonos.asfalto, 0.3), cLam2 = tonos.techo.clone().lerp(tonos.mal, 0.25).multiplyScalar(0.85);
      const cPuerta = cTA.clone().lerp(tonos.asfalto, 0.45).multiplyScalar(0.8), cVent = tonos.linea.clone().lerp(tonos.agua, 0.2).multiplyScalar(0.7);
      const cPad = cTierra.clone().lerp(tonos.arena, 0.25), cLena = cTA.clone().lerp(tonos.linea, 0.35).multiplyScalar(0.8), cPoste = cTA.clone().lerp(tonos.arena, 0.3).multiplyScalar(0.72);
      const cLlanta = tonos.linea.clone(), cRin = tonos.muro.clone().lerp(tonos.techo, 0.35), cVidrio = tonos.linea.clone().lerp(tonos.secundario, 0.2).multiplyScalar(0.8);
      const cPick = tonos.muro.clone().lerp(tonos.asfalto, 0.18);
      const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const liso = (a, b, x) => { const v = clamp((x - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
      const smin = (a, b, k) => { const h = clamp(0.5 + 0.5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h); };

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
      const bx = (acc, X, a0, a1, h0, h1, b0, b1, col, op = {}) => {
        const C = X((a0 + a1) / 2, (h0 + h1) / 2, (b0 + b1) / 2);
        const F = [[[a0, h1, b0], [a1, h1, b0], [a1, h1, b1], [a0, h1, b1]], [[a0, h0, b0], [a1, h0, b0], [a1, h0, b1], [a0, h0, b1]],
          [[a0, h0, b1], [a1, h0, b1], [a1, h1, b1], [a0, h1, b1]], [[a0, h0, b0], [a0, h0, b1], [a0, h1, b1], [a0, h1, b0]],
          [[a1, h0, b0], [a1, h0, b1], [a1, h1, b1], [a1, h1, b0]], [[a0, h0, b0], [a1, h0, b0], [a1, h1, b0], [a0, h1, b0]]];
        F.forEach((q, k) => {
          if (k === 1 && !op.fondo) return;
          const V = q.map((a) => X(a[0], a[1], a[2])), m = [0, 1, 2].map((j) => (V[0][j] + V[1][j] + V[2][j] + V[3][j]) / 4 - C[j]);
          cara(acc, V, k === 0 && op.tope ? op.tope : col, m);
        });
      };
      const tubo = (acc, A, B, r, seg, col, tapa) => {
        const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
        let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
        const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
        const o = (t) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * r), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
        for (let i = 0; i < seg; i++) {
          const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg, va = o(t0), vb = o(t1);
          cara(acc, [S(A, va), S(A, vb), S(B, vb), S(B, va)], col, o((t0 + t1) / 2));
          if (tapa) { cara(acc, [S(B, va), S(B, vb), B, B], tapa, a); cara(acc, [S(A, vb), S(A, va), A, A], tapa, a.map((x) => -x)); }
        }
      };
      const cono = (acc, P, r, h, seg, col) => {
        const T = [P[0], P[1] + h, P[2]];
        for (let i = 0; i < seg; i++) {
          const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg, am = (a0 + a1) / 2;
          const A = [P[0] + r * Math.cos(a0), P[1], P[2] + r * Math.sin(a0)], B = [P[0] + r * Math.cos(a1), P[1], P[2] + r * Math.sin(a1)];
          cara(acc, [A, B, T, T], col, [Math.cos(am), r / h, Math.sin(am)]);
          cara(acc, [A, B, P, P], col.clone().multiplyScalar(0.55), [0, -1, 0]);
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
      // un pino: tronco y copas en conos; en el marco que se le pase (P = la base)
      const pinoEn = (acc, P, alto, k, hzf, MM) => {
        const T = 4 + (k % 2), rb = alto * (0.28 + 0.06 * hzf(k, 41));
        tubo(acc, [P[0], P[1] - 0.3 * MM, P[2]], [P[0], P[1] + alto * 0.45 * MM, P[2]], 0.12 * alto / 10 * MM, 6, cTronco, null);
        for (let j = 0; j < T; j++) {
          const y0 = alto * (0.22 + 0.62 * j / T), rr = rb * (1 - 0.68 * j / T), hh = alto * (0.42 - 0.04 * j);
          cono(acc, [P[0], P[1] + y0 * MM, P[2]], rr * MM, hh * MM, 9, (j % 2 ? cPino2 : cPino).clone().multiplyScalar(0.92 + 0.14 * hzf(k, 42 + j)));
        }
      };

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const base0 = ctx.suelo(p.x, p.y);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const D2 = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, base0 + h * M, -y]; };
        const piso = (u, v) => (ctx.suelo(...W2(u, v)) - base0) / M;
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };

        // ================= el eje (el de caminomonte) y su largo
        const U = 170, NCV = clamp(p.curvas | 0, 1, 3), kk = Math.PI * NCV / (2 * U), A = Math.min(28, 1 / (50 * kk * kk));
        const vc = (u) => A * Math.sin(kk * (u + U)), vcp = (u) => A * kk * Math.cos(kk * (u + U));
        const NT = 2 * U, SS = new Float64Array(NT + 1);
        for (let i = 1; i <= NT; i++) SS[i] = SS[i - 1] + Math.hypot(1, vc(-U + i) - vc(-U + i - 1));
        const LT = SS[NT];
        const sDe = (u) => { const f = clamp(u + U, 0, NT), i = Math.min(NT - 1, Math.floor(f)); return SS[i] + (SS[i + 1] - SS[i]) * (f - i); };
        const uDe = (s) => { const ss = clamp(s, 0, LT); let i = clamp(Math.floor(ss / LT * NT), 0, NT - 1);
          while (i > 0 && SS[i] > ss) i--; while (i < NT - 1 && SS[i + 1] < ss) i++;
          return -U + i + (ss - SS[i]) / Math.max(1e-6, SS[i + 1] - SS[i]); };
        const PL = p.pendiente_m / K, H0 = 5, GR = PL / LT;
        const hr = (s) => H0 + PL * clamp(s, 0, LT) / LT;
        const enS = (s, d) => { const u = uDe(s), th = Math.atan(vcp(u)); return [u - d * Math.sin(th), vc(u) + d * Math.cos(th), th]; };
        const offV = (u, d) => vc(u) + d * Math.sqrt(1 + vcp(u) * vcp(u));
        const sD = FR.derrumbe * LT, sL = FR.lodazal * LT, sH = FR.hundimiento * LT, sV = FR.vereda * LT;

        // ================= el perfil de la ladera (relativo al camino) y el campo de alturas
        const W = 3.7, C1 = W + 0.25, C2 = W + 0.75, C3 = W + 1.25, BER = W + 1.4;
        const Hc = (u) => 6 + 3.5 * ruido(u, 7, 26, 21);
        const perfil = (u, d) => {
          if (d >= 0) {
            if (d <= W) return 0;
            if (d <= C1) return 0.06;
            if (d <= C2) return 0.06 - 0.5 * (d - C1) / 0.5;
            if (d <= C3) return -0.44 + 0.5 * (d - C2) / 0.5;
            const hc = Hc(u), dl = C3 + hc / 2, g1 = 0.4 + 0.25 * ruido(u, d, 40, 22);
            const corte = 0.06 + 2 * (d - C3) + 0.35 * (ruido(u, d, 1.7, 23) - 0.5) * liso(C3, C3 + 1, d);
            const nat = hc + g1 * (d - dl) + 10 * (ruido(u, d, 36, 24) - 0.5) * liso(dl, dl + 18, d);
            return smin(corte, nat, 1.3);
          }
          const e = -d;
          if (e <= W) return 0;
          if (e <= BER) return -0.03;
          const g2 = 0.75 + 0.2 * ruido(u, e, 30, 25);
          return smin(-0.03, -0.03 - g2 * (e - BER) + 5 * (ruido(u, e, 30, 26) - 0.5) * liso(BER, BER + 14, e), 0.6);
        };
        const dDe = (u, v) => (v - vc(u)) / Math.sqrt(1 + vcp(u) * vcp(u));
        const campo = (u, v) => { const d = dDe(u, v), h = hr(sDe(u)) + perfil(u, d), f = piso(u, v) - 0.25;
          return { h: h > f + 1.2 ? h : -smin(-h, -f, 1.2), d }; };
        const dLabio = (u) => C3 + Hc(u) / 2;
        // el hundimiento: cuánto pesa en el s del camino (meseta de ±7 m) y su borde interior
        const mH = (s) => 1 - liso(7, 9.5, Math.abs(s - sH));
        const dIn = (s) => -W * (1 - 0.85 * mH(s)), dOut = -(BER + 2.8), DMAX = 1.6;
        const wH = (dn) => clamp(0.3 * (1 - dn) + 0.95 * Math.sin(Math.PI * clamp(dn, 0, 1)), 0, 1.2);
        const pozo = (s, d) => { const m = mH(s); if (m <= 0.001) return 0; const di = dIn(s);
          if (d >= di - 0.015 || d <= dOut + 0.01) return 0; const dn = (di - d) / (di - dOut); return m * (DMAX * wH(dn) + 0.3); };
        const bajar = (u, d) => { const dl = C3 + Hc(u) / 2;
          const b = d >= 0 ? 1.5 * (1 - liso(dl + 1, dl + 4, d)) : 1.5 * (1 - liso(BER + 1.6, BER + 4.6, -d));
          return b + (d < 0 ? 2.8 * mH(sDe(u)) * (1 - liso(BER + 4, BER + 6.5, -d)) : 0); };

        const nueva = () => malla.nueva();
        const mats = [], mojables = [];
        const poner = (acc, op, orden) => { const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };

        // ================= la aldea: dónde va cada casa (antes del suelo, que se aclara en sus patios)
        const enAldea = (u, d) => u > 58 && u < U - 3 && d > dLabio(u) + 12 && d < dLabio(u) + 68;
        const NCASA = clamp(p.casas | 0, 6, 30), CS = [];
        const UAC = 112, vAld = offV(UAC, dLabio(UAC) + 34), claro = clamp(p.claro_aldea === undefined ? 1 : +p.claro_aldea, 0, 1);
        // la vereda: del camino (sV) sube el talud en diagonal y zigzaguea hasta el centro de la aldea
        const VER = (() => {
          const P0 = enS(sV, W - 0.3), P1 = enS(sV + 3, C3 + 0.3), u2 = uDe(sV + 9), dl2 = dLabio(u2);
          const P2 = [u2, offV(u2, dl2 + 1.5)];
          const K3 = [[u2 + 9, dl2 + 11], [u2 - 1, dl2 + 20], [u2 + 8, dl2 + 28], [UAC, dLabio(UAC) + 36]];
          const raw = [[P0[0], P0[1]], [P1[0], P1[1]], P2].concat(K3.map(([u, d]) => [u, offV(u, d)]));
          const pts = [];
          for (let i = 0; i + 1 < raw.length; i++) {
            const [a, b] = [raw[i], raw[i + 1]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.8));
            for (let j = 0; j < n; j++) { const f = j / n, u = a[0] + (b[0] - a[0]) * f, v = a[1] + (b[1] - a[1]) * f;
              pts.push([u, v, i === 0 && j === 0 ? hr(sV) + 0.06 : campo(u, v).h + 0.07]); }
          }
          const z = raw[raw.length - 1]; pts.push([z[0], z[1], campo(z[0], z[1]).h + 0.07]);
          return pts;
        })();
        const distVereda = (u, v) => { let m = 1e9; for (let i = 0; i < VER.length; i += 2) m = Math.min(m, Math.hypot(u - VER[i][0], v - VER[i][1])); return m; };
        for (let k = 0; k < 1400 && CS.length < NCASA; k++) {
          const u = 60 + (U - 66) * hz(k, 200), dl = dLabio(u), d = dl + 14 + 52 * hz(k, 201), v = offV(u, d);
          const la = 5.2 + 2.8 * hz(k, 202), lb = 4.2 + 1.8 * hz(k, 203);
          if (distVereda(u, v) < Math.max(la, lb) * 0.6 + 2.2) continue;
          if (CS.some((c) => Math.hypot(c.u - u, c.v - v) < (Math.max(c.la, c.lb) + Math.max(la, lb)) * 0.55 + 5 + 6 * hz(k, 204))) continue;
          const ang = Math.atan(vcp(u)) * 0.6 + (hz(k, 205) - 0.5) * 0.5, ca = Math.cos(ang), sa = Math.sin(ang);
          const hs4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => campo(u + a * (la / 2 + 1.4) * ca - b * (lb / 2 + 1.8) * sa, v + a * (la / 2 + 1.4) * sa + b * (lb / 2 + 1.8) * ca).h);
          if (Math.max(...hs4) - Math.min(...hs4) > 4.2) continue;             // solo donde la ladera deja un patio (terraplén)
          CS.push({ u, v, la, lb, ang, k, cor: hz(k, 206) < 0.4, lena: hz(k, 207) < 0.55, coc: CS.length % 3 === 0, adobe: hz(k, 208) < 0.6 });
        }
        const cercaCasa = (u, v, extra) => CS.some((c) => Math.hypot(c.u - u, c.v - v) < Math.max(c.la, c.lb) * 0.75 + extra);

        // ================= la cuadrícula (lejos del camino) con sus faldones
        const VD = 150, VU = 120, PASO = 3;
        const NU = Math.round(2 * U / PASO), NV = Math.round((VD + VU) / PASO);
        const tonoSuelo = (u, v, d, h, rel) => {
          const n1 = ruido(u, v, 22, 31), n2 = ruido(u, v, 6, 32);
          let c;
          if (d >= 0) {
            const dl = dLabio(u);
            if (d < dl + 1) c = cTierra.clone().lerp(cVeta, 0.5 + 0.5 * Math.sin(h * 1.7 + n2 * 3));
            else c = cPasto.clone().lerp(cBosque, clamp(n1 * 1.4 - 0.2, 0, 1) * (enAldea(u, d) ? 0.35 : 1)).lerp(cPasto2, 0.25 * n2);
            if (cercaCasa(u, v, 3)) c.lerp(cPad, 0.55);
          } else {
            const e = -d;
            if (e < BER + 0.2) c = cGrava.clone();
            else c = cTierra.clone().lerp(cPasto, liso(BER + 1, BER + 9, e)).lerp(cBosque, 0.6 * clamp(n1 * 1.5 - 0.4, 0, 1) * liso(BER + 6, BER + 20, e));
          }
          if (rel < 0.3) c.lerp(cPasto, 0.6);
          return c.multiplyScalar(0.9 + 0.12 * n2);
        };
        const suelo = nueva(), Pg = [], Cg = [];
        for (let j = 0; j <= NV; j++) {
          const v = -VD + j * PASO, fila = [], filc = [];
          for (let i = 0; i <= NU; i++) {
            const u = -U + i * PASO, q = campo(u, v), h = q.h - bajar(u, q.d);
            fila.push(E(u, v, h)); filc.push(tonoSuelo(u, v, q.d, q.h, q.h - piso(u, v)));
          }
          Pg.push(fila); Cg.push(filc);
        }
        lamina(suelo, Pg, Cg);
        const falda = nueva();
        const borde = (pts) => { for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = [pts[i], pts[i + 1]];
          const fa = piso(a[0], a[1]) - 0.6, fb = piso(b[0], b[1]) - 0.6, ha = a[2], hb = b[2];
          if (ha - fa < 0.2 && hb - fb < 0.2) continue;
          cara(falda, [E(a[0], a[1], fa), E(b[0], b[1], fb), E(b[0], b[1], hb), E(a[0], a[1], ha)], cCorte, null); } };
        for (const [i0, j0, di, dj, n] of [[0, 0, 1, 0, NU], [0, NV, 1, 0, NU], [0, 0, 0, 1, NV], [NU, 0, 0, 1, NV]]) {
          const pts = []; for (let k = 0; k <= n; k++) { const i = i0 + di * k, j = j0 + dj * k, u = -U + i * PASO, v = -VD + j * PASO, q = campo(u, v); pts.push([u, v, q.h - bajar(u, q.d)]); }
          borde(pts);
        }

        // ================= la banda junto al camino (berma, ladera baja, cuneta, talud) con el pozo del hundimiento
        const banda = nueva(), firme = nueva();
        const DS = 1.5, NR = Math.ceil(LT / DS);
        const Pb = [], Cb = [], Pa = [], Ca = [];
        const DB = [-(BER + 7), -(BER + 5.5), -(BER + 4), -(BER + 2.8), -(BER + 1.8), -(BER + 0.9), -BER, -W, -0.75 * W, -0.5 * W, -0.3 * W, -0.17 * W, -0.15 * W, W, C1, C2, C3];
        const DF = [-1, -0.88, -0.75, -0.65, -0.55, -0.34, -0.24, -0.14, 0, 0.14, 0.24, 0.34, 0.55, 0.65, 0.75, 0.88, 1].map((x) => x * W);
        const kcF = (dn) => (Math.abs(Math.abs(dn) - 0.65) < 0.01 || Math.abs(Math.abs(dn) - 0.24) < 0.01 ? 0.78 : Math.abs(dn) > 0.95 ? 1.05 : 1);
        for (let i = 0; i <= NR; i++) {
          const s = Math.min(LT, i * DS), u = uDe(s), hc = Hc(u), dl = C3 + hc / 2, hs = hr(s);
          const D = DB.slice();
          for (let k = 1; k <= 9; k++) D.push(C3 + (dl + 6 - C3) * k / 9);
          const fila = [], filc = [];
          for (const d of D) {
            const [uu, vv] = enS(s, d), q = campo(uu, vv), pz = pozo(s, d), h = (Math.abs(d) <= W ? hs + 0.03 : q.h) - pz;
            fila.push(E(uu, vv, h));
            let c;
            if (pz > 0.05) c = cHondo.clone().lerp(cVeta, 0.3 * ruido(uu, vv, 1.5, 30));
            else if (d < -BER) c = cTierra.clone().lerp(cPasto, liso(BER + 1, BER + 9, -d)).multiplyScalar(0.92 + 0.1 * ruido(uu, vv, 5, 33));
            else if (d <= -W) c = cGrava.clone().multiplyScalar(0.95 + 0.1 * ruido(uu, vv, 3, 34));
            else if (d <= W) c = cFirme.clone();
            else if (d <= C3 + 0.01) c = cTierra.clone().lerp(cFirme, 0.3).multiplyScalar(0.78 + 0.1 * ruido(uu, vv, 3, 32));
            else if (d < dl - 0.2) c = cTierra.clone().lerp(cVeta, 0.5 + 0.5 * Math.sin((h - hs) * 1.9 + 2.5 * ruido(uu, vv, 4, 35))).lerp(cRoca, 0.3 * ruido(uu, vv, 2.5, 36));
            else c = cTierra.clone().lerp(cPasto, liso(dl - 0.2, dl + 3, d)).lerp(cBosque, 0.3 * ruido(uu, vv, 12, 37));
            filc.push(c);
          }
          Pb.push(fila); Cb.push(filc);
          // el firme: tierra y grava, orillas irregulares, dos pares de huellas de rodada (más hondas y oscuras)
          const ta = cFirme.clone().multiplyScalar(0.9 + 0.14 * ruido(s, 0, 14, 38) + 0.05 * hz(i, 39));
          const wi = 0.9 + 0.08 * ruido(s, 3, 9, 40), wd = 0.9 + 0.08 * ruido(s, 7, 9, 41), di = dIn(s);
          const fa = [], fc = [];
          for (const d0 of DF) {
            let d = d0 < 0 ? d0 * wd : d0 * wi;
            if (d < di) d = di;
            const dn = d0 / W, [uu, vv] = enS(s, d), rod = kcF(dn) < 0.9;
            fa.push(E(uu, vv, hs + 0.05 - (rod ? 0.035 : 0)));
            fc.push((rod ? cRodada : ta).clone().multiplyScalar(kcF(dn) < 0.9 ? 0.95 + 0.1 * ruido(uu, vv, 2, 42) : kcF(dn) * (0.95 + 0.1 * ruido(uu, vv, 2.5, 42))));
          }
          Pa.push(fa); Ca.push(fc);
        }
        lamina(banda, Pb, Cb);
        lamina(firme, Pa, Ca);

        // ================= el bloque que se hunde: la orilla del lado del barranco en el tramo del hundimiento
        const bloque = nueva(), NCB = 7, sB0 = sH - 9.5, NRB = 16, dsB = 19 / (NRB - 1), HUND = [0];
        {
          const P = [], C = [];
          for (let i = 0; i < NRB; i++) {
            const s = sB0 + i * dsB, hs = hr(s), di = dIn(s), fila = [], filc = [];
            for (let j = 0; j < NCB; j++) {
              const dn = 1 - j / (NCB - 1), d = di + (dOut - di) * dn, [uu, vv] = enS(s, d);
              const h = (d >= -W ? hs + 0.05 : campo(uu, vv).h + 0.03);
              fila.push(E(uu, vv, h));
              filc.push((d >= -W ? cFirme : d >= -BER - 0.1 ? cGrava : cTierra.clone().lerp(cPasto, 0.3)).clone().multiplyScalar(0.9 + 0.12 * ruido(uu, vv, 2.5, 43)));
              HUND.push(mH(s) * DMAX * wH(dn) * (j === NCB - 1 ? 0.25 : 1));
            }
            P.push(fila); C.push(filc);
          }
          lamina(bloque, P, C);
          bloque.grp = HUND.slice(1).map((_, g) => g + 1);
          // las grietas sobre el bloque: rayas oscuras paralelas a la orilla (se ven al hundirse)
          for (const dn of [0.28, 0.55]) for (let i = 1; i < NRB - 2; i++) {
            const s0 = sB0 + i * dsB, s1 = s0 + dsB, w = 0.06 + 0.05 * hz(i, 44);
            const pa = (s, dd) => { const di = dIn(s), d = di + (dOut - di) * dn + dd, [uu, vv] = enS(s, d); return E(uu, vv, (d >= -W ? hr(s) + 0.05 : campo(uu, vv).h + 0.03) + 0.012); };
            const q0 = bloque.pos.length / 3;
            cara(bloque, [pa(s0, -w), pa(s1, -w), pa(s1, w), pa(s0, w)], cHondo, [0, 1, 0]);
            const g = Math.round(i) * NCB + Math.round((1 - dn) * (NCB - 1)) + 1;
            for (let q = q0; q < bloque.pos.length / 3; q++) bloque.grp[q] = g;
          }
        }

        // ================= el talud, la vegetación y la aldea (sólidos fijos)
        const solido = nueva(), veg = nueva(), casas = nueva();
        // pinos en grupos: nunca sobre el camino, la vereda, los patios ni donde baja el derrumbe
        const zonaDerr = (u, d) => Math.abs(sDe(u) - sD) < 16 && d < dLabio(u) + 7 && d > 0;
        let npin = 0;
        for (let k = 0; k < 1600 && npin < 240; k++) {
          const u = -U + 4 + (2 * U - 8) * hz(k, 60), v = -VD + 4 + (VD + VU - 8) * hz(k, 61), q = campo(u, v), d = q.d;
          const ok = d > dLabio(u) + 2.5 ? !zonaDerr(u, d) : d < -(BER + 4);
          if (!ok || ruido(u, v, 34, 62) < 0.42 || q.h - piso(u, v) < 0.5 && hz(k, 63) < 0.7) continue;
          if (enAldea(u, d) && hz(k, 65) < 0.7) continue;
          if (claro > 0 && d > 0 && (Math.hypot(u - UAC, v - vAld) < 62 || u > 46) && hz(k, 66) < claro * (Math.hypot(u - UAC, v - vAld) < 62 ? 1 : 0.9)) continue;   // el claro de la aldea
          if (cercaCasa(u, v, 4) || distVereda(u, v) < 2.6) continue;
          pinoEn(veg, E(u, v, q.h), 8 + 8 * hz(k, 64), k, hz, M); npin++;
        }
        const mata = (u, v, h, s, k) => {
          const P = E(u, v, h);
          for (let j = 0; j < 3; j++) {
            const a = TAU * hz(k, 50 + j), rr = s * 0.55;
            gema(veg, [P[0] + Math.cos(a) * rr * M, P[1] + s * (0.45 + 0.2 * hz(k, 53 + j)) * M, P[2] + Math.sin(a) * rr * M],
              s * 0.75 * M, s * 0.6 * M, s * 0.7 * M, a, cMata.clone().multiplyScalar(0.85 + 0.3 * hz(k, 56 + j)));
          }
        };
        for (let k = 0; k < 260; k++) {
          const s = LT * hz(k, 70), lado = hz(k, 71) < 0.5;
          if (lado && Math.abs(s - sH) < 11) continue;
          const d = lado ? -(BER + 0.6 + 6 * hz(k, 72)) : dLabio(uDe(s)) + 0.4 + 4 * hz(k, 72);
          const [uu, vv] = enS(s, d);
          if (!lado && Math.abs(s - sD) < 13) continue;
          if (distVereda(uu, vv) < 1.6) continue;
          mata(uu, vv, campo(uu, vv).h, 0.6 + 0.9 * hz(k, 73), k);
        }
        for (let k = 0; k < 200; k++) {
          const u = -U + 2 * U * hz(k, 74), v = -VD + (VD + VU) * hz(k, 75), q = campo(u, v);
          if ((q.d > -(BER + 3) && q.d < dLabio(u) + 1) || cercaCasa(u, v, 2) || distVereda(u, v) < 1.8) continue;
          mata(u, v, q.h, 0.8 + 1.1 * hz(k, 76), k + 300);
        }
        for (let k = 0; k < 130; k++) {
          const s = LT * hz(k, 80), u0 = uDe(s), dl = dLabio(u0), d = C3 + 0.4 + (dl - C3 - 0.6) * hz(k, 81), [uu, vv] = enS(s, d), h = campo(uu, vv).h;
          if (Math.abs(s - sD) < 12) continue;
          const rr = 0.35 + 0.7 * hz(k, 82);
          gema(solido, E(uu, vv, h + rr * 0.1), rr * 1.2 * M, rr * 0.8 * M, rr * M, TAU * hz(k, 83), cRoca.clone().multiplyScalar(0.8 + 0.35 * hz(k, 84)));
        }
        // la vereda: una franja de tierra pisada (con su tinte de mojado)
        const vereda = nueva();
        {
          const P = [], C = [];
          for (let i = 0; i < VER.length; i++) {
            const a = VER[Math.max(0, i - 1)], b = VER[Math.min(VER.length - 1, i + 1)], du = b[0] - a[0], dv = b[1] - a[1], l = Math.hypot(du, dv) || 1;
            const w = 0.55 + 0.12 * ruido(i, 0, 6, 45), [u, v, h] = VER[i], fila = [], filc = [];
            for (const f of [-1, 0, 1]) { const uu = u - dv / l * w * f, vv = v + du / l * w * f, hh = i === 0 ? h : Math.max(h, campo(uu, vv).h + 0.07);
              fila.push(E(uu, vv, hh)); filc.push(cPad.clone().multiplyScalar((f ? 0.95 : 0.88) * (0.92 + 0.12 * ruido(uu, vv, 2, 46)))); }
            P.push(fila); C.push(filc);
          }
          lamina(vereda, P, C);
        }
        // las casas: patio apisonado, zócalo, muros de adobe o block, lámina a dos aguas, puerta, ventanas; corredor, leña, cocina
        const marco = (u0, v0, ang, b0) => { const ca = Math.cos(ang), sa = Math.sin(ang);
          return (a, h, b) => { const [x, y] = W2(u0 + a * ca - b * sa, v0 + a * sa + b * ca); return [x, b0 + h * M, -y]; }; };
        const humos = [];
        const qLuz0 = [];
        for (const c of CS) {
          const ca = Math.cos(c.ang), sa = Math.sin(c.ang), A2 = c.la / 2, B2 = c.lb / 2;
          const esq = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const uu = c.u + a * (A2 + 1.4) * ca - b * (B2 + 1.8) * sa, vv = c.v + a * (A2 + 1.4) * sa + b * (B2 + 1.8) * ca; return campo(uu, vv).h; });
          const hb = Math.max(...esq) + 0.1, hmin = Math.min(...esq) - 0.4, X = marco(c.u, c.v, c.ang, base0 + hb * M);
          bx(casas, X, -A2 - 1.4, A2 + 1.4, hmin - hb, 0, -B2 - 1.8, B2 + 1.4, cPad.clone().multiplyScalar(0.92 + 0.1 * hz(c.k, 210)));
          const hh = 2.5 + 0.5 * hz(c.k, 211), cm = (c.adobe ? cMuroA : hz(c.k, 212) < 0.5 ? cMuroB : cMuroC).clone().multiplyScalar(0.9 + 0.12 * hz(c.k, 213));
          bx(casas, X, -A2 - 0.06, A2 + 0.06, 0, 0.45, -B2 - 0.06, B2 + 0.06, cZoc);
          bx(casas, X, -A2, A2, 0.45, hh, -B2, B2, cm);
          if (c.adobe) for (let f = 0.9; f < hh - 0.2; f += 0.5) bx(casas, X, -A2 - 0.015, A2 + 0.015, f, f + 0.03, -B2 - 0.015, B2 + 0.015, cm.clone().multiplyScalar(0.86));
          const cl = (c.k % 2 ? cLam : cLam2).clone().multiplyScalar(0.92 + 0.1 * hz(c.k, 214)), cum = hh + 0.95, al = 0.5;
          for (const s of [-1, 1]) cara(casas, [X(-A2 - al, hh - 0.14, s * (B2 + al)), X(A2 + al, hh - 0.14, s * (B2 + al)), X(A2 + al, cum, 0), X(-A2 - al, cum, 0)], cl, [0, 1, 0]);
          for (let a = -A2 - al + 0.6; a < A2 + al; a += 0.62) for (const s of [-1, 1])        // las costillas de la lámina
            cara(casas, [X(a, hh - 0.12, s * (B2 + al)), X(a + 0.05, hh - 0.12, s * (B2 + al)), X(a + 0.05, cum + 0.02, 0), X(a, cum + 0.02, 0)], cl.clone().multiplyScalar(1.12), [0, 1, 0]);
          for (const s of [-1, 1]) cara(casas, [X(s * A2, hh, -B2), X(s * A2, hh, B2), X(s * A2, cum - 0.05, 0.001), X(s * A2, cum - 0.05, -0.001)], cm.clone().multiplyScalar(0.95), [s * ca, 0, -s * sa]);
          bx(casas, X, -0.45, 0.45, 0.45, 2.3, -B2 - 0.05, -B2 + 0.02, cPuerta);
          for (const s of [-1, 1]) {
            const lit = noche && hz(c.k * 3 + s, 215) < 0.65, q0 = casas.pos.length / 3;
            bx(casas, X, s * A2 * 0.55 - 0.42, s * A2 * 0.55 + 0.42, 1.35, 2.05, -B2 - 0.05, -B2 + 0.02, lit ? cLuz.clone().multiplyScalar(0.9) : cVent);
            if (lit) { malla.marcarLuz(casas, q0, 0.9); qLuz0.push(1); }
            bx(casas, X, s * A2 * 0.55 - 0.5, s * A2 * 0.55 + 0.5, 1.28, 1.35, -B2 - 0.09, -B2 + 0.02, cZoc);
          }
          if (c.cor) {          // el corredor: postes y un alero de lámina al frente
            for (let a = -A2 + 0.3; a <= A2 - 0.3 + 1e-6; a += (c.la - 0.6) / 2) tubo(casas, X(a, 0, -B2 - 1.5), X(a, hh - 0.35, -B2 - 1.5), 0.07 * M, 6, cPoste, cPoste);
            cara(casas, [X(-A2 - 0.2, hh - 0.05, -B2), X(A2 + 0.2, hh - 0.05, -B2), X(A2 + 0.2, hh - 0.4, -B2 - 1.7), X(-A2 - 0.2, hh - 0.4, -B2 - 1.7)], cl.clone().multiplyScalar(0.95), [0, 1, 0]);
          }
          if (c.lena) for (let f = 0; f < 3; f++) for (let j = 0; j < 4 - f; j++)        // la leña apilada contra un costado
            tubo(casas, X(A2 + 0.25 + 0.16 * j + 0.08 * f, 0.08 + 0.15 * f, -B2 * 0.6), X(A2 + 0.25 + 0.16 * j + 0.08 * f, 0.08 + 0.15 * f, B2 * 0.6), 0.075 * M, 6, cLena.clone().multiplyScalar(0.85 + 0.3 * hz(c.k * 9 + j + f * 4, 216)), cLena.clone().multiplyScalar(1.25));
          if (c.coc) {          // la cocina de humo: un cuarto chico de tablas al costado; el humo sale bajo su techo
            const Y = marco(c.u, c.v, c.ang, base0 + hb * M), a0 = -A2 - 3.1, a1 = -A2 - 0.6;
            bx(casas, Y, a0, a1, 0, 2.1, -B2 + 0.4, B2 - 0.4, cLena.clone().lerp(cm, 0.3));
            cara(casas, [Y(a0 - 0.3, 2.0, -B2 + 0.1), Y(a1 + 0.2, 2.35, -B2 + 0.1), Y(a1 + 0.2, 2.35, B2 - 0.1), Y(a0 - 0.3, 2.0, B2 - 0.1)], cl, [0, 1, 0]);
            const uu = c.u + (a0 + a1) / 2 * ca, vv = c.v + (a0 + a1) / 2 * sa; humos.push([uu, vv, hb + 2.4]);
          }
        }

        // ================= la sierra al fondo
        const sierra = nueva();
        [[360, 150, 0.9], [560, 230, 0.75], [820, 300, 0.6]].forEach(([vR, alto, kc], j) => {
          const filas = [], colores = [];
          for (const [dv, fh] of [[-110, 0], [-45, 0.55], [0, 1]]) {
            const f = [], c = [];
            for (let u = -1000; u <= 1000; u += 25) {
              const cima = alto * (0.55 + 0.3 * ruido(u, j * 97, 260, 120 + j) + 0.15 * ruido(u, j * 31, 90, 124 + j));
              const vv = vR + dv + 20 * (ruido(u, j, 150, 128) - 0.5), fl = piso(u, vv) - 2;
              f.push(E(u, vv, fl + (cima - fl) * fh)); c.push(cSierra[j].clone().multiplyScalar(kc * (0.92 + 0.12 * fh)));
            }
            filas.push(f); colores.push(c);
          }
          lamina(sierra, filas, colores);
        });

        // ================= las mallas fijas
        poner(sierra, {}, 1);
        poner(suelo, { desfase: 0 }, 2);
        poner(falda, { desfase: 0 }, 2);
        poner(banda, { desfase: 2 }, 2);
        mojables.push(poner(firme, { desfase: 3, textura: 0.5 }, 3));
        mojables.push(poner(vereda, { desfase: 4 }, 3));
        poner(solido, { desfase: 1 }, 3);
        poner(veg, {}, 3);
        poner(casas, noche ? { luz: true } : {}, 3);
        const matB = malla.material({ desfase: 4, grupos: NRB * NCB });
        mats.push(matB); mojables.push(matB);
        { const g = malla.geometria(bloque); const a = new Float32Array(bloque.pos.length / 3); a.set(bloque.grp.slice(0, a.length)); g.setAttribute("aGrupo", new THREE.BufferAttribute(a, 1));
          const m = new THREE.Mesh(g, matB); m.frustumCulled = false; m.renderOrder = 3; scene.add(m); }
        for (const m of mojables) { m.uniforms.cTinte.value.copy(cMojado); }

        // ================= el agua: charcos en las rodadas y la cuneta (aparecen con la lluvia)
        const charcos = nueva(), cuneta = nueva();
        for (let k = 0; k < 46; k++) {
          const s = 4 + (LT - 8) * hz(k, 90), lado = [-0.65, -0.24, 0.24, 0.65][Math.floor(hz(k, 91) * 4)] * W, L = 1.2 + 2.6 * hz(k, 92), wv = 0.28 + 0.3 * hz(k, 93);
          if (Math.abs(s - sD) < 12 || Math.abs(s - sH) < 10 && lado < 0) continue;
          const q = charcos.pos.length / 3, n = 14, cc = cAgua.clone().multiplyScalar(0.85 + 0.3 * hz(k, 94)), l = sombra(0, 1, 0);
          const P0 = enS(s, lado); charcos.pos.push(...E(P0[0], P0[1], hr(s) + 0.045)); charcos.col.push(cc.r * l * 1.1, cc.g * l * 1.1, cc.b * l * 1.1);
          for (let i = 0; i < n; i++) { const a = TAU * i / n, rr = 0.8 + 0.3 * hz(k * 31 + i, 95), ss = s + Math.cos(a) * L * rr, [uu, vv] = enS(ss, lado + Math.sin(a) * wv * rr);
            charcos.pos.push(...E(uu, vv, hr(ss) + 0.045)); charcos.col.push(cc.r * l, cc.g * l, cc.b * l); }
          for (let i = 0; i < n; i++) charcos.idx.push(q, q + 1 + i, q + 1 + ((i + 1) % n));
        }
        { const P = [], C = [];
          for (let i = 0; i <= NR; i++) { const s = Math.min(LT, i * DS), fila = [], filc = [];
            for (const d of [C1 + 0.3, C2, C3 - 0.3]) { const [uu, vv] = enS(s, d); fila.push(E(uu, vv, hr(s) - 0.3)); filc.push(cAgua.clone().multiplyScalar(0.8 + 0.25 * ruido(s, d, 3, 96))); }
            P.push(fila); C.push(filc); }
          lamina(cuneta, P, C); }
        const matCh = malla.material({ alfa: 0.99, desfase: 6 }), matCu = malla.material({ alfa: 0.99, desfase: 2 });
        { const m = malla.poner(charcos, matCh, 4); m.visible = true; } malla.poner(cuneta, matCu, 4);
        mats.push(matCh, matCu);

        // ================= el lodazal: cuatro manchas de lodo (con su lámina de agua) que crecen con la fase lodo
        const LODO = [];
        for (const [ds, d, ra, rb, kq] of [[0.5, -0.6, 6.2, 3.3, 0], [-5.5, 1.7, 4.2, 2.1, 1], [5.2, -2.3, 3.8, 1.7, 2], [-2.5, -2.9, 3.0, 1.4, 3], [8.5, 1.2, 2.6, 1.6, 4]]) {
          const acc = nueva(), s0 = sL + ds, [u0, v0] = enS(s0, d), C0 = E(u0, v0, hr(s0) + 0.06), n = 30, l = sombra(0, 1, 0);
          const rel = (s, dd, h) => { const [uu, vv] = enS(s, dd), P = E(uu, vv, h); return [P[0] - C0[0], P[1] - C0[1], P[2] - C0[2]]; };
          for (const [esc, dh, base] of [[1, 0.06, true], [0.62, 0.09, false]]) {
            const q = acc.pos.length / 3, cc = base ? cLodo : cAgua.clone().lerp(cLodo, 0.45);
            acc.pos.push(...rel(s0, d, hr(s0) + dh)); acc.col.push(cc.r * l, cc.g * l, cc.b * l);
            for (let i = 0; i < n; i++) { const a = TAU * i / n, rr = esc * (0.78 + 0.35 * hz(kq * 97 + i + (base ? 0 : 50), 97)), ss = s0 + Math.cos(a) * ra * rr;
              const c2 = (base ? cLodo.clone().lerp(cLodo2, 0.5 * hz(kq * 13 + i, 98)) : cc).clone().multiplyScalar(0.9 + 0.15 * hz(i + kq * 7, 99));
              acc.pos.push(...rel(ss, d + Math.sin(a) * rb * rr, hr(ss) + dh)); acc.col.push(c2.r * l, c2.g * l, c2.b * l); }
            for (let i = 0; i < n; i++) acc.idx.push(q, q + 1 + i, q + 1 + ((i + 1) % n));
          }
          const mat = malla.material({ desfase: 7 }); mats.push(mat);
          const m = new THREE.Mesh(malla.geometria(acc), mat); m.frustumCulled = false; m.renderOrder = 4; m.position.set(C0[0], C0[1], C0[2]); m.visible = false; scene.add(m);
          LODO.push({ m, kq });
        }

        // ================= el derrumbe: la cicatriz del talud, tres lenguas de lodo, rocas y dos pinos que caen
        const baseEn = (s, d) => { const [uu, vv] = enS(s, d); return Math.abs(d) <= W ? hr(s) + 0.05 : campo(uu, vv).h; };
        const LOB = [{ c: -7, L: 9, H: 2.8 }, { c: 0.5, L: 11, H: 3.8 }, { c: 7.5, L: 8, H: 2.6 }];
        const D0A = -(W - 0.4);                   // el pie del alud: atraviesa la vía y deja solo la orilla del barranco
        const prof = (d) => (d < C3 ? 0.12 + 0.88 * liso(D0A, 1.6, d) : 1 - liso(C3, C3 + 5.5, d)) * (d < D0A ? 0 : 1);
        const grosor = (lb, s1, d) => { const e = 1 - Math.pow((s1 - lb.c) / lb.L, 2); return e <= 0 ? 0 : lb.H * Math.pow(e, 1.1) * prof(d) * (0.85 + 0.3 * ruido(s1, d, 2.2, 101)); };
        const grosorEn = (s, d, es) => { let g = 0; LOB.forEach((lb, i) => { g = Math.max(g, grosor(lb, s - sD, d) * (es[i] || 0)); }); return g; };
        const cimaD = (s1, d) => { let g = 0; for (const lb of LOB) g = Math.max(g, grosor(lb, s1, d)); return baseEn(sD + s1, d) + g; };
        const nD = (() => { const a = enS(sD, 0), b = enS(sD, 1); const [dx, dy] = D2(b[0] - a[0], b[1] - a[1]), l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l]; })();
        const OFF = [nD[0] * 7.5 * M, 6.8 * M, -nD[1] * 7.5 * M];
        const LOBM = LOB.map((lb, i) => {
          const acc = nueva(), [u0, v0] = enS(sD + lb.c, 1.8), C0 = E(u0, v0, baseEn(sD + lb.c, 1.8)), P = [], Cc = [];
          for (let s1 = lb.c - lb.L; s1 <= lb.c + lb.L + 1e-6; s1 += 0.8) {
            const fila = [], filc = [];
            for (let d = D0A - 0.45; d <= C3 + 5.6; d += 0.4) {
              const [uu, vv] = enS(sD + s1, d), g = grosor(lb, s1, d), h = baseEn(sD + s1, d) + (g > 0 ? g + 0.04 : -0.2), Q = E(uu, vv, h);
              fila.push([Q[0] - C0[0], Q[1] - C0[1], Q[2] - C0[2]]);
              const n1 = ruido(uu, vv, 1.6, 102 + i), n2 = ruido(uu, vv, 5, 105);
              filc.push(cAlud.clone().lerp(cAlud2, 0.2 + 0.6 * n1).multiplyScalar(0.85 + 0.35 * n2 + (g > 0 && g < 0.25 ? 0.12 : 0)));
            }
            P.push(fila); Cc.push(filc);
          }
          lamina(acc, P, Cc);
          const mat = malla.material({ desfase: 5 }); mats.push(mat);
          const m = new THREE.Mesh(malla.geometria(acc), mat); m.frustumCulled = false; m.renderOrder = 4; m.visible = false; scene.add(m);
          return { m, C0, i };
        });
        // la cicatriz: tierra fresca sobre el talud, donde se fue el lodo
        const cic = nueva();
        { const P = [], C = [];
          for (let s1 = -11; s1 <= 11; s1 += 1) { const fila = [], filc = [], u = uDe(sD + s1), dl = dLabio(u);
            for (let f = 0; f <= 8; f++) { const d = C3 + 0.6 + (dl + 2 - C3 - 0.6) * f / 8, [uu, vv] = enS(sD + s1, d), env = 1 - Math.pow(s1 / 11.5, 2);
              fila.push(E(uu, vv, campo(uu, vv).h + 0.1 - (1 - env) * 0.3)); filc.push(cCicatriz.clone().lerp(cLodo, 0.4 * ruido(uu, vv, 1.4, 106)).multiplyScalar(0.85 + 0.2 * ruido(uu, vv, 4, 107))); }
            P.push(fila); C.push(filc); }
          lamina(cic, P, C); }
        const matCic = malla.material({ alfa: 0.99, desfase: 5 }); mats.push(matCic);
        { const m = malla.poner(cic, matCic, 4); m.visible = true; }
        // las rocas que ruedan
        const ROCAS = [];
        const matR = malla.material({}); mats.push(matR);
        for (let j = 0; j < 30; j++) {           // bloques de roca: claros sobre el lodo oscuro, de 0.5 a 1.5 m
          const rr = (j < 8 ? 0.75 + 0.6 * hz(j, 110) : 0.35 + 0.55 * hz(j, 110)), acc = nueva();
          gema(acc, [0, 0, 0], rr * (1.0 + 0.4 * hz(j, 116)) * M, rr * (0.7 + 0.3 * hz(j, 117)) * M, rr * (0.9 + 0.3 * hz(j, 118)) * M, TAU * hz(j, 119), cBloque.clone().multiplyScalar(0.72 + 0.4 * hz(j, 111)));
          gema(acc, [rr * 0.35 * M, rr * 0.25 * M, -rr * 0.2 * M], rr * 0.6 * M, rr * 0.55 * M, rr * 0.6 * M, 0.7, cBloque.clone().multiplyScalar(0.62 + 0.3 * hz(j, 109)));
          const s1 = -12 + 24 * hz(j, 112), d1 = D0A + 0.6 + (C3 + 1.5 - D0A) * hz(j, 113), [uf, vf] = enS(sD + s1, d1), Pf = E(uf, vf, cimaD(s1, d1) + rr * 0.3);
          const s0 = s1 * 0.8, u0 = uDe(sD + s0), d0 = dLabio(u0) + 1 + 4 * hz(j, 114), [ui, vi] = enS(sD + s0, d0), Pi = E(ui, vi, campo(ui, vi).h + rr);
          const m = new THREE.Mesh(malla.geometria(acc), matR); m.frustumCulled = false; m.renderOrder = 4; m.visible = false; scene.add(m);
          ROCAS.push({ m, Pi, Pf, dl: 0.1 + 0.3 * hz(j, 108), giro: (1 + hz(j, 115) * 2) * TAU, eje: new THREE.Vector3(-OFF[2], 0, OFF[0]).normalize() });
        }
        // los troncos: árboles rotos sin copa, de corteza oscura y corte claro, con ramas cortas, tirados sobre el lodo
        const TRONCOS = [];
        for (let j = 0; j < 7; j++) {
          const L = 4.5 + 4 * hz(j, 160), r0 = 0.2 + 0.12 * hz(j, 161), acc = nueva();
          tubo(acc, [-L / 2 * M, 0, 0], [L / 2 * M, 0, 0], r0 * M, 12, cCorteza.clone().multiplyScalar(0.85 + 0.3 * hz(j, 162)), cMadera);
          for (let b = 0; b < 4; b++) {         // ramas quebradas
            const a = (-0.35 + 0.7 * hz(j * 5 + b, 163)) * L, g = TAU * hz(j * 5 + b, 164), lr = 0.7 + 1.1 * hz(j * 5 + b, 165);
            tubo(acc, [a * M, 0, 0], [(a + 0.4 * lr) * M, Math.cos(g) * lr * M, Math.sin(g) * lr * M], r0 * 0.32 * M, 6, cCorteza, cMadera);
          }
          for (let b = 0; b < 5; b++) {         // las raíces arrancadas en una punta, con su terrón
            const g = TAU * b / 5 + hz(j, 166);
            tubo(acc, [-L / 2 * M, 0, 0], [(-L / 2 - 0.5) * M, Math.cos(g) * 0.9 * M, Math.sin(g) * 0.9 * M], r0 * 0.4 * M, 6, cCorteza, cAlud2);
          }
          gema(acc, [(-L / 2 - 0.15) * M, 0, 0], 0.5 * M, 0.7 * M, 0.7 * M, 0, cAlud2.clone().multiplyScalar(0.9));
          const s1 = -10 + 20 * (j + 0.5) / 7 + 2 * (hz(j, 167) - 0.5), d1 = D0A + 1.2 + (C3 - D0A) * hz(j, 168), [uf, vf] = enS(sD + s1, d1), Pf = E(uf, vf, cimaD(s1, d1) + r0 * 0.4);
          const u0 = uDe(sD + s1 * 0.85), d0 = dLabio(u0) + 1.5, [ui, vi] = enS(sD + s1 * 0.85, d0), Pi = E(ui, vi, campo(ui, vi).h + r0);
          const m = new THREE.Mesh(malla.geometria(acc), matR); m.frustumCulled = false; m.renderOrder = 4; m.visible = false; scene.add(m);
          TRONCOS.push({ m, Pi, Pf, yaw: TAU * hz(j, 169), rueda: (0.6 + hz(j, 170)) * TAU, dl: 0.15 + 0.25 * hz(j, 171) });
        }
        // los dos pinos del labio que caen sobre el lodo
        const PINOS = [];
        const matP = malla.material({}); mats.push(matP);
        for (const [s1, j] of [[-4, 0], [3.5, 1]]) {
          const acc = nueva(), alto = 9 + 3 * hz(j, 120);
          pinoEn(acc, [0, 0, 0], alto, 900 + j, hz, M);
          const u0 = uDe(sD + s1), d0 = dLabio(u0) + 1.2, [ui, vi] = enS(sD + s1, d0), Pi = E(ui, vi, campo(ui, vi).h);
          const d1 = C3 - 0.3 - 0.6 * j, [uf, vf] = enS(sD + s1 + 1.5 * (j ? 1 : -1), d1), Pf = E(uf, vf, cimaD(s1, d1) - 0.25);
          const m = new THREE.Mesh(malla.geometria(acc), matP); m.frustumCulled = false; m.renderOrder = 3; scene.add(m);
          const nx = -nD[0], nz = nD[1], eje = new THREE.Vector3(nz, 0, -nx).normalize();   // arriba → hacia el barranco
          PINOS.push({ m, Pi, Pf, eje, ang: 1.38 + 0.08 * j, dl: 0.18 + 0.1 * j });
        }

        // ================= la lluvia (segmentos que caen) y la neblina
        const uPx = { value: 1 }, uT = { value: 0 }, uAL = { value: 0 };
        let mLluvia;
        { const ND = 2600, pos = [], at = [];
          for (let i = 0; i < ND; i++) {
            const u = -U * 0.9 + 1.8 * U * hz(i, 130), v = -70 + 170 * hz(i, 131), P = E(u, v, campo(u, v).h), alto = 24 + 14 * hz(i, 132);
            for (const e of [0, 1]) { pos.push(P[0], P[1], P[2]); at.push(alto * M, hz(i, 133), e, 0.9 + 0.4 * hz(i, 134)); }
          }
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
          g.setAttribute("aF", new THREE.BufferAttribute(new Float32Array(at), 4));
          const mat = new THREE.ShaderMaterial({ uniforms: { uT, uM: { value: M }, cA: { value: cLluvia.clone() }, uA: uAL }, transparent: true, depthWrite: false,
            vertexShader: "uniform float uT, uM; attribute vec4 aF; varying float vA; void main(){ float a = fract(uT / aF.w + aF.y); vec3 p = position + vec3(0.0, aF.x * (1.0 - a) + aF.z * 1.5 * uM, 0.0); vA = smoothstep(0.0, 0.1, a) * (1.0 - smoothstep(0.9, 1.0, a)); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uA; varying float vA; void main(){ gl_FragColor = vec4(srgb(cA), uA * vA); }" });
          mLluvia = new THREE.LineSegments(g, mat); mLluvia.frustumCulled = false; mLluvia.renderOrder = 10; mLluvia.visible = false; scene.add(mLluvia);
        }
        const NIEB = [];
        const matN = malla.material({ alfa: 0.5, desfase: 0 }); mats.push(matN);
        for (let j = 0; j < 7; j++) {
          const acc = nueva(), u = -140 + 280 * j / 6 + 15 * (hz(j, 140) - 0.5), dvv = j % 2 ? 40 + 40 * hz(j, 141) : -50 - 40 * hz(j, 141), v = offV(u, dvv), h = hr(sDe(u)) + (j % 2 ? 42 : 26) + 10 * hz(j, 142);
          const C0 = E(u, v, h), n = 20, ra = (40 + 30 * hz(j, 143)) * M, rb = (14 + 10 * hz(j, 144)) * M, l = 1;
          acc.pos.push(0, 0, 0); acc.col.push(cNiebla.r * l, cNiebla.g * l, cNiebla.b * l);
          for (let i = 0; i < n; i++) { const a = TAU * i / n, rr = 0.8 + 0.3 * hz(j * 31 + i, 145); acc.pos.push(Math.cos(a) * ra * rr, (hz(j * 7 + i, 146) - 0.5) * 2 * M, Math.sin(a) * rb * rr); acc.col.push(cNiebla.r * 0.85, cNiebla.g * 0.85, cNiebla.b * 0.85); }
          for (let i = 0; i < n; i++) acc.idx.push(0, 1 + i, 1 + ((i + 1) % n));
          const m = new THREE.Mesh(malla.geometria(acc), matN); m.frustumCulled = false; m.renderOrder = 8; m.position.set(...C0); m.rotation.y = -Math.atan2(uy, ux) + (hz(j, 147) - 0.5) * 0.4; m.visible = false; scene.add(m);
          NIEB.push({ m, C0, f: hz(j, 148) });
        }

        // ================= el pickup de doble tracción: cuerpo y cuatro llantas que giran (marco: x adelante, y arriba, z derecha)
        let PK = null;
        if (p.pickup !== false) {
          const acc = nueva(), X = (a, h, b) => [a * M, h * M, b * M];
          const col = cPick.clone(), colO = col.clone().multiplyScalar(0.8), cLodoP = cLodo.clone().multiplyScalar(1.1);
          bx(acc, X, -2.6, 2.65, 0.5, 0.68, -0.92, 0.92, tonos.linea.clone().lerp(tonos.asfalto, 0.4), { fondo: true });
          bx(acc, X, 1.2, 2.65, 0.68, 1.16, -0.93, 0.93, col);
          bx(acc, X, -0.6, 1.25, 0.68, 1.16, -0.95, 0.95, col);
          bx(acc, X, -0.55, 1.0, 1.16, 1.86, -0.86, 0.86, col.clone().multiplyScalar(1.03), { tope: col.clone().multiplyScalar(1.1) });
          bx(acc, X, 0.95, 1.08, 1.19, 1.76, -0.8, 0.8, cVidrio);
          for (const s of [-1, 1]) for (const [a0, a1] of [[-0.45, 0.2], [0.28, 0.9]]) bx(acc, X, a0, a1, 1.24, 1.74, s * 0.865 - 0.02, s * 0.865 + 0.02, cVidrio);
          bx(acc, X, -0.62, -0.55, 1.24, 1.74, -0.75, 0.75, cVidrio);
          bx(acc, X, -2.6, -0.65, 0.68, 0.78, -0.93, 0.93, colO, { fondo: true });
          for (const s of [-1, 1]) bx(acc, X, -2.6, -0.65, 0.78, 1.24, s * 0.93 - (s > 0 ? 0.07 : 0), s * 0.93 + (s < 0 ? 0.07 : 0), col);
          bx(acc, X, -2.62, -2.55, 0.68, 1.22, -0.93, 0.93, col); bx(acc, X, -0.72, -0.65, 0.78, 1.24, -0.93, 0.93, colO);
          bx(acc, X, 2.62, 2.78, 0.5, 0.74, -0.95, 0.95, tonos.linea.clone().lerp(tonos.muro, 0.4));
          for (const s of [-1, 1]) for (const a of [-1.7, 1.75]) bx(acc, X, a - 0.55, a + 0.55, 0.78, 0.9, s * 0.93, s * 1.1, tonos.linea.clone());   // los guardafangos
          for (const s of [-1, 1]) bx(acc, X, -2.6, 2.65, 0.5, 0.74, s * 0.95, s * 0.96 + 0.001, cLodoP);                                       // el lodo pegado abajo
          bx(acc, X, -2.3, -1.2, 0.78, 1.1, -0.7, 0.2, cLodo2.clone());                                                                     // unos costales en la palangana
          bx(acc, X, -1.1, -0.8, 0.78, 1.3, -0.85, 0.85, tonos.linea.clone().lerp(tonos.muro, 0.3));                                       // la barra de la palangana
          const qf = acc.pos.length / 3;
          for (const s of [-1, 1]) bx(acc, X, 2.63, 2.7, 0.9, 1.06, s * 0.66 - 0.16, s * 0.66 + 0.16, noche ? cLuz : tonos.muro.clone());
          if (noche) malla.marcarLuz(acc, qf, 1);
          const matPk = malla.material(noche ? { luz: true } : {}); mats.push(matPk);
          const g = new THREE.Group(); g.matrixAutoUpdate = false; scene.add(g);
          const body = new THREE.Mesh(malla.geometria(acc), matPk); body.frustumCulled = false; body.renderOrder = 5; g.add(body);
          const rueda = nueva(), R = 0.42;
          tubo(rueda, [0, 0, -0.14 * M], [0, 0, 0.14 * M], R * M, 18, cLlanta, null);
          for (const z of [-0.14, 0.14]) { const q = rueda.pos.length / 3; for (let i = 0; i < 18; i++) { const a = TAU * i / 18; rueda.pos.push(Math.cos(a) * R * 0.62 * M, Math.sin(a) * R * 0.62 * M, z * 1.01 * M); rueda.col.push(cRin.r, cRin.g, cRin.b); }
            for (let i = 1; i + 1 < 18; i++) rueda.idx.push(q, q + i, q + i + 1); }
          for (let i = 0; i < 5; i++) { const a = TAU * i / 5; bx(rueda, (aa, hh, bb) => [ (aa * Math.cos(a) - hh * Math.sin(a)) * M, (aa * Math.sin(a) + hh * Math.cos(a)) * M, bb * M], 0, 0.3, -0.035, 0.035, -0.16, 0.16, cRin.clone().multiplyScalar(0.7)); }
          const geoR = malla.geometria(rueda), ruedas = [];
          for (const s of [-1, 1]) for (const a of [-1.7, 1.75]) { const w = new THREE.Mesh(geoR, matPk); w.frustumCulled = false; w.renderOrder = 5; w.position.set(a * M, R * M, s * 1.0 * M); g.add(w); ruedas.push(w); }
          let glow = null;
          if (noche) {
            const gP = new THREE.BufferGeometry(); gP.setAttribute("position", new THREE.BufferAttribute(new Float32Array([2.75 * M, 0.98 * M, -0.66 * M, 2.75 * M, 0.98 * M, 0.66 * M]), 3));
            glow = new THREE.ShaderMaterial({ uniforms: { uPx, uTam: { value: 1.4 * M }, cA: { value: cLuz.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
              vertexShader: "uniform float uPx, uTam; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uTam * uPx / max(1e-3, -mv.z), 2.0, 40.0); }",
              fragmentShader: sRGB + "uniform vec3 cA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.85 * (exp(-r * r * 6.0) + 0.5 * exp(-r * r * 40.0)); gl_FragColor = vec4(srgb(cA) * a, a); }" });
            const mP = new THREE.Points(gP, glow); mP.frustumCulled = false; mP.renderOrder = 9; g.add(mP);
          }
          const s0 = clamp(+p.pickup_s || 0, 0, 1) * LT, sPara = sL + 0.5;
          PK = { g, ruedas, R, s0, sPara, sDe: (t) => (s0 >= sPara ? sPara : Math.min(s0 + 4 * t, sPara)) };
        }

        // ================= la gente: vecinos que bajan y se regresan, caminantes que siguen, quienes empujan
        const poli = (pts) => {
          const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
          return { L: L[L.length - 1], at(d) {
            const dd = clamp(d, 0, L[L.length - 1]); let a = 0, b = L.length - 1;
            while (b - a > 1) { const m = (a + b) >> 1; if (L[m] <= dd) a = m; else b = m; }
            const f = (dd - L[a]) / Math.max(1e-6, L[b] - L[a]), P = pts[a], Q = pts[b], du = Q[0] - P[0], dv = Q[1] - P[1], l = Math.hypot(du, dv) || 1;
            return { u: P[0] + du * f, v: P[1] + dv * f, h: P[2] + (Q[2] - P[2]) * f, du: du / l, dv: dv / l };
          } };
        };
        const win = (s, c, a, b) => 1 - liso(a, b, Math.abs(s - c));
        const dCam = (s) => 1.2 + (-(BER - 0.4) - 1.2) * win(s, sD, 14, 20) + (2.8 - 1.2) * win(s, sL, 9, 13) + (2.2 - 1.2) * win(s, sH, 10, 14);
        const camino = (s0, s1, dF) => { const pts = [], n = Math.ceil(Math.abs(s1 - s0) / 1.2);
          for (let i = 0; i <= n; i++) { const s = s0 + (s1 - s0) * i / n, d = dF(s), [uu, vv] = enS(s, d); pts.push([uu, vv, hr(s) + 0.06, s]); } return pts; };
        const RV = poli(camino(sV, 3, () => 1.0));
        const sAlto = sD + 15.5, LSTOP = Math.max(4, sV - sAlto);
        const RC = poli(VER.slice().reverse().map((q) => [q[0], q[1], q[2]]).concat(camino(sV - 1, 3, dCam)));
        const NVc = clamp(p.vecinos | 0, 0, 10), NCa = clamp(p.caminantes | 0, 0, 4), NEm = PK ? clamp(p.empujan | 0, 0, 3) : 0;
        const PJ = p.personajes !== false && !!MAQ.GENTE;
        const TV = ["migrante_mujer", "migrante_joven", "migrante_mayor"], TC = ["campesino", "campesina"];
        const GENTE = [];
        for (let j = 0; j < NVc; j++) GENTE.push({ rol: "vecino", tipo: TV[Math.floor(hz(j, 150) * 3) % 3], g: Math.floor(j / 3), m: j % 3 });
        for (let j = 0; j < NCa; j++) GENTE.push({ rol: "caminante", tipo: TC[j % 2], g: Math.floor(j / 2), m: j % 2 });
        for (let j = 0; j < NEm; j++) GENTE.push({ rol: "empuja", tipo: TC[(j + 1) % 2], j });
        const NLo = clamp(p.entre_lodo === undefined ? 3 : p.entre_lodo | 0, 0, 4);       // vecinos que caminan entre el lodo por la orilla
        for (let j = 0; j < NLo; j++) GENTE.push({ rol: "lodo", tipo: j % 2 ? TC[(j >> 1) % 2] : TV[j % 3], j, zona: j % 2 ? "lodazal" : "derrumbe" });
        const cur = [];
        const flG = GENTE.length ? (PJ ? MAQ.GENTE.flota(ctx, (j) => GENTE[j].tipo, GENTE.length, { tamano: K, orden: 6, pieza: p.id, semilla: (p.semilla * 13 + np * 7) % 991, pose: (j) => (cur[j] ? cur[j].pose : "de_pie") })
          : ctx.flota("persona", GENTE.length, { tamano: K, orden: 6, pieza: p.id, semilla: (p.semilla * 13 + np * 7) % 991, pose: (j) => (cur[j] ? cur[j].pose : "de_pie") })) : null;
        const humo = MAQ.PARTICULAS ? MAQ.PARTICULAS.nube(ctx, 90, "humo") : null;
        const polvo = MAQ.PARTICULAS ? MAQ.PARTICULAS.nube(ctx, 120, "polvo") : null;
        const salpica = MAQ.PARTICULAS ? MAQ.PARTICULAS.nube(ctx, 60, "salpica") : null;

        // ---- las fases: la fase manda; si nadie la escribe, su parámetro
        const fase = (nombre) => {
          if (ctx.faseEscrita && ctx.faseEscrita(p.id, nombre)) return clamp(+ctx.fase(p.id, nombre) || 0, 0, 1);
          const f = ctx.fase ? +ctx.fase(p.id, nombre) || 0 : 0;
          return f > 0 ? clamp(f, 0, 1) : clamp(+p[nombre] || 0, 0, 1);
        };
        const st = { id: p.id, p, K, M, W2, D2, E, base0, enS, hr, LT, GR, sD, sL, sH, sV, mats, mojables, matB, HUND, matCh, matCu, matCic, LODO, LOBM, OFF, ROCAS, PINOS, TRONCOS, grosorEn, Wf: W,
          mLluvia, uPx, uT, uAL, NIEB, matN, PK, GENTE, cur, flG, RV, RC, LSTOP, humo, polvo, salpica, humos, fase, campo, nD };
        MAQ.TERRACERIAMONTE.piezas[p.id] = {
          fases: () => ({ lluvia: fase("lluvia"), lodo: fase("lodo"), derrumbe: fase("derrumbe"), hundimiento: fase("hundimiento") }),
          pickup: (t) => (PK ? PK.sDe(t) / LT : null),
          punto: (s, d) => { const [uu, vv] = enS(s * LT, d); return W2(uu, vv); },
        };
        return st;
      });
    },
    en(t, lista, ctx) {
      const { clamp, malla, THREE } = ctx;
      const AN = MAQ.ANIMAR;
      const liso = (a, b, x) => { const v = clamp((x - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
      const sale = (u) => (AN ? AN.sale(u) : 1 - Math.pow(1 - clamp(u, 0, 1), 3));
      const mA = new THREE.Matrix4(), mB = new THREE.Matrix4(), mR = new THREE.Matrix4(), v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), qq = new THREE.Quaternion();
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo && !(m.uniforms.uBrillo.value > 1.5)) m.uniforms.uBrillo.value = 1 + 0.25 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        const kl = s.fase("lluvia"), ko = s.fase("lodo"), kd = s.fase("derrumbe"), kh = s.fase("hundimiento");
        const M = s.M, mt = ctx.metros(1);
        // ---- la lluvia: cae, la neblina baja, el firme se oscurece, charcos y cuneta
        s.mLluvia.visible = kl > 0.03; s.uAL.value = 0.55 * liso(0.03, 0.4, kl);
        const moj = clamp(0.5 * liso(0.05, 0.8, kl) + 0.25 * ko, 0, 0.7);
        for (const m of s.mojables) m.uniforms.uTinte.value = moj;
        s.matCh.uniforms.uAlfa.value = 0.85 * liso(0.15, 0.7, Math.max(kl, ko));
        s.matCu.uniforms.uAlfa.value = 0.8 * liso(0.2, 0.75, kl);
        s.matN.uniforms.uAlfa.value = 0.14 * liso(0.1, 0.8, kl);
        for (const n of s.NIEB) { n.m.visible = kl > 0.05; n.m.position.set(n.C0[0] + Math.sin(t * 0.05 + n.f * 6) * 6 * M, n.C0[1] - (1 - liso(0, 0.8, kl)) * 6 * M, n.C0[2] + Math.cos(t * 0.04 + n.f * 5) * 3 * M); }
        // ---- el lodazal: cada mancha crece (escala uniforme sobre su plano) con la fase lodo
        for (const L of s.LODO) { const e = sale(clamp((ko - 0.06 * L.kq) / 0.7, 0, 1)); L.m.visible = e > 0.01; L.m.scale.setScalar(Math.max(0.01, 0.25 + 0.75 * e)); }
        // ---- el hundimiento: cada vértice del bloque baja lo suyo
        for (let g = 1; g < s.HUND.length; g++) malla.hundir(s.matB, g, (AN ? AN.sale(kh) : kh) * s.HUND[g] * M);
        // ---- el derrumbe: las lenguas salen del talud, ruedan las rocas, caen los pinos, polvo; queda la cicatriz
        s.matCic.uniforms.uAlfa.value = 0.95 * liso(0.02, 0.4, kd);
        for (const L of s.LOBM) {
          const e = sale(clamp((kd - 0.1 * L.i) / 0.7, 0, 1));
          L.m.visible = kd > 0.005 && e > 0.002;
          L.m.position.set(L.C0[0] + s.OFF[0] * (1 - e), L.C0[1] + s.OFF[1] * (1 - e), L.C0[2] + s.OFF[2] * (1 - e));
        }
        for (const R of s.ROCAS) {
          const q = clamp((kd - R.dl) / 0.55, 0, 1), e = sale(q), arco = AN ? AN.arco(q, 1) : 4 * q * (1 - q);
          R.m.visible = kd > 0.005 && q > 0;
          R.m.position.set(R.Pi[0] + (R.Pf[0] - R.Pi[0]) * e, R.Pi[1] + (R.Pf[1] - R.Pi[1]) * e + arco * 1.6 * M * (1 - q), R.Pi[2] + (R.Pf[2] - R.Pi[2]) * e);
          R.m.quaternion.setFromAxisAngle(R.eje, -R.giro * e);
        }
        for (const T of s.TRONCOS) {
          const q = clamp((kd - T.dl) / 0.6, 0, 1), e = sale(q);
          T.m.visible = kd > 0.005 && q > 0;
          T.m.position.set(T.Pi[0] + (T.Pf[0] - T.Pi[0]) * e, T.Pi[1] + (T.Pf[1] - T.Pi[1]) * e + (AN ? AN.arco(q, 1) : 4 * q * (1 - q)) * 0.8 * M * (1 - q), T.Pi[2] + (T.Pf[2] - T.Pi[2]) * e);
          T.m.rotation.set(T.rueda * (1 - e) + 0.1, T.yaw + 0.6 * (1 - e), 0, "YXZ");
        }
        for (const P of s.PINOS) {
          const q = clamp((kd - P.dl) / 0.6, 0, 1), e = sale(q), a = P.ang * (AN ? AN.entra(clamp(q * 1.25, 0, 1)) : q);
          P.m.position.set(P.Pi[0] + (P.Pf[0] - P.Pi[0]) * e, P.Pi[1] + (P.Pf[1] - P.Pi[1]) * e, P.Pi[2] + (P.Pf[2] - P.Pi[2]) * e);
          P.m.quaternion.setFromAxisAngle(P.eje, a);
        }
        if (s.polvo) {
          s.polvo.limpiar();
          if (kd > 0.08 && kd < 0.95) for (let m = 0; m < 3; m++) {
            const [uu, vv] = s.enS(s.sD + (m - 1) * 6, 1.5 + m * 0.4), [x, y] = s.W2(uu, vv), lev = (s.base0 + (s.hr(s.sD) + 1) * M - ctx.altura(x, y)) / mt;
            s.polvo.rafaga((kd - 0.08 - 0.05 * m) * 4.2, { x, y, lev, radio_m: 7 * s.K, alto_m: 4 * s.K, dur: 3.2, cuantas: 38, semilla: 11 + m, k: 0.8 });
          }
          s.polvo.listo();
        }
        // ---- el humo de las cocinas
        if (s.humo) {
          s.humo.limpiar();
          s.humos.forEach(([u, v, h], i) => { const [x, y] = s.W2(u, v), lev = (s.base0 + h * M - ctx.altura(x, y)) / mt;
            for (let m = 0; m < 3; m++) { const dur = 7, tr = ((t + m * 2.33 + i * 1.7) % dur + dur) % dur;
              s.humo.rafaga(tr, { x, y, lev, radio_m: 0.6 * s.K, alto_m: 7 * s.K, dur, cuantas: 9, semilla: 41 + i * 5 + m, k: 0.5 * (1 - 0.5 * kl) }); } });
          s.humo.listo();
        }
        // ---- el pickup: sube por el carril-1 y se para en el lodazal; con el lodo se hunde, sus llantas giran y salpican
        let atasco = 0, sP = 0, empuje = 0;
        if (s.PK) {
          const P = s.PK; sP = P.sDe(t);
          atasco = liso(P.sPara - 2.5, P.sPara, sP);
          empuje = liso(0.35, 0.7, ko) * atasco;
          const hunde = 0.36 * ko * atasco, [u, v, th] = s.enS(sP, -1.65), [x, y] = s.W2(u, v), [dx, dy] = s.D2(Math.cos(th), Math.sin(th));
          const zz = s.base0 + (s.hr(sP) + 0.03 - hunde) * M;
          v0.set(dx, 0, -dy); v1.set(0, 1, 0); v2.set(dy, 0, dx);
          mA.makeBasis(v0, v1, v2).setPosition(x, zz, -y);
          mR.makeRotationZ(Math.atan(s.GR) - 0.04 * ko * atasco);
          mB.makeRotationX(0.05 * ko * atasco + 0.03 * Math.sin(t * 2.6) * empuje);
          P.g.matrix.copy(mA).multiply(mR).multiply(mB); P.g.matrixWorldNeedsUpdate = true;
          const gira = sP / P.R + (ko > 0.25 ? t * 9 * ko * atasco : 0);
          P.ruedas.forEach((w, i) => { w.rotation.z = -(gira + i * 0.7); });
          if (s.salpica) {
            s.salpica.limpiar();
            if (ko > 0.25 && atasco > 0.9) for (const sd of [-1, 1]) for (let m = 0; m < 2; m++) {
              const [uu, vv] = s.enS(sP - 1.9, -1.65 + sd * 1.0), [xx, yy] = s.W2(uu, vv), dur = 1.1, tr = ((t + m * 0.55 + (sd > 0 ? 0.3 : 0)) % dur + dur) % dur;
              s.salpica.rafaga(tr, { x: xx, y: yy, lev: (s.base0 + (s.hr(sP - 1.9) + 0.1) * M - ctx.altura(xx, yy)) / mt, radio_m: 1.6 * s.K, alto_m: 1.4 * s.K, dur, cuantas: 14, semilla: 61 + m + (sd > 0 ? 7 : 0), k: 0.9 * ko });
            }
            s.salpica.listo();
          }
        }
        // ---- la gente
        if (s.flG) {
          const bloq = liso(0.25, 0.6, kd), VEL = 1.05, VC = 0.9, ESP = 4.5;
          const es = s.LOBM.map((L) => sale(clamp((kd - 0.1 * L.i) / 0.7, 0, 1)));
          const pon = (j, u, v, h, du, dv, k, vel, pose) => {
            s.cur[j] = { pose };
            const [x, y] = s.W2(u, v), [dx, dy] = s.D2(du, dv), n = Math.hypot(dx, dy) || 1;
            s.flG.poner(j, x, y, dx / n, dy / n, k, 0, vel, { z: s.base0 + h * M });
          };
          // dónde va un vecino en t (distancia sobre la ruta RV y cuánto se ve), según vaya abierto o bloqueado
          const vecino = (G, tt) => {
            const ph = ctx.hash(G.g * 17 + s.p.semilla, 151), atras = G.m * 1.3;
            const PO = s.RV.L / VEL + 4, to = ((tt + ph * PO) % PO + PO) % PO;
            const dO = clamp(VEL * (to - 1), 0, s.RV.L), kO = liso(0, 0.8, to) * (1 - liso(PO - 2.2, PO - 0.8, to));
            const tA = 1 + s.LSTOP / VEL, PB = 2 * s.LSTOP / VEL + ESP + 3, tb = ((tt + ph * PB) % PB + PB) % PB;
            const dB = tb < 1 ? 0 : tb < tA ? VEL * (tb - 1) : tb < tA + ESP ? s.LSTOP : Math.max(0, s.LSTOP - VEL * (tb - tA - ESP));
            const kB = liso(0, 0.8, tb) * (1 - liso(PB - 1.8, PB - 0.6, tb));
            return { d: Math.max(0, dO + (dB - dO) * bloq - atras), k: kO + (kB - kO) * bloq, espera: bloq > 0.5 && tb >= tA && tb < tA + ESP };
          };
          s.GENTE.forEach((G, j) => {
            if (G.rol === "vecino") {
              const a = vecino(G, t), b2 = vecino(G, t + 0.15), q = s.RV.at(a.d), lat = (G.m - 1) * 0.6, mov = Math.abs(b2.d - a.d) > 0.02;
              const sub = mov && b2.d < a.d;            // de regreso: mira hacia arriba
              const pose = mov ? (G.tipo === "migrante_mujer" ? { nombre: "caminar", nino: 0 } : "caminar")
                : a.espera ? (G.m === 0 ? "gesticular" : G.m === 1 ? "hablar" : "de_pie") : "de_pie";
              pon(j, q.u - q.dv * lat, q.v + q.du * lat, q.h, sub ? -q.du : q.du, sub ? -q.dv : q.dv, a.k, mov ? VEL : 0, pose);
            } else if (G.rol === "caminante") {
              const ph = ctx.hash(G.g * 23 + s.p.semilla, 152), PC = s.RC.L / VC + 4, tc = ((t + ph * PC) % PC + PC) % PC;
              const d = Math.max(0, clamp(VC * (tc - 1), 0, s.RC.L) - G.m * 1.7), k = liso(0, 0.8, tc) * (1 - liso(PC - 2.2, PC - 0.8, tc)), q = s.RC.at(d);
              const mov = tc > 1 && tc < 1 + s.RC.L / VC;
              pon(j, q.u, q.v, q.h, q.du, q.dv, k, mov ? VC : 0, { nombre: mov ? "caminar" : "de_pie", mochila: 1 });
            } else if (G.rol === "lodo") {
              // ida y vuelta por la orilla, sobre el lodo: frena y da la vuelta en cada punta (puro de t)
              const lz = G.zona !== "derrumbe", c = lz ? s.sL + 4 : s.sD, SPAN = lz ? 16 : 24, VL = 0.7;
              const P2 = Math.PI * SPAN / (2 * VL), ph = ctx.hash(G.j * 29 + s.p.semilla, 153), mitad = G.j >= 2 ? 1.6 : 0;
              const tt = ((t + ph * 2 * P2) % (2 * P2) + 2 * P2) % (2 * P2), a = Math.PI * tt / P2;
              const x = SPAN * (1 - Math.cos(a)) / 2, vx = SPAN * Math.PI / (2 * P2) * Math.sin(a);
              const sx = c - SPAN / 2 + clamp(x + (vx >= 0 ? -mitad : mitad), 0, SPAN), d = (lz ? s.Wf - 0.8 : -(s.Wf - 0.75)) + 0.3 * Math.sin(sx * 0.7 + G.j);
              const [u, v, th] = s.enS(sx, d), h = s.hr(sx) + 0.06 + s.grosorEn(sx, d, es);
              const dir = vx >= 0 ? 1 : -1, mov = Math.abs(vx) > 0.12;
              pon(j, u, v, h, Math.cos(th) * dir, Math.sin(th) * dir, 1, mov ? Math.abs(vx) : 0, mov ? { nombre: "caminar", mochila: G.j % 2 } : "de_pie");
            } else {
              const n = s.GENTE.filter((g) => g.rol === "empuja").length, off = (G.j - (n - 1) / 2) * 0.72;
              const [ua, va] = s.enS(s.sL - 4.5 - 1.3 * G.j, 3.2), ha = s.hr(s.sL - 4.5 - 1.3 * G.j) + 0.06;
              const [ub, vb, th] = s.enS(sP - 3.3, -1.65 + off), hb = s.hr(sP - 3.3) + 0.06 - 0.08 * ko;
              const e = empuje, u = ua + (ub - ua) * e, v = va + (vb - va) * e, h = ha + (hb - ha) * e;
              let du, dv, pose, vel = 0;
              if (e < 0.02) { const [up, vp] = s.enS(sP, -1.65); du = up - ua; dv = vp - va; pose = G.j % 2 ? "hablar" : "de_pie"; }
              else if (e < 0.97) { du = ub - ua; dv = vb - va; pose = "caminar"; vel = 1; }
              else { du = Math.cos(th); dv = Math.sin(th); pose = { nombre: "empujar", alto: 1.0 }; }
              const l = Math.hypot(du, dv) || 1;
              pon(j, u, v, h, du / l, dv / l, 1, vel, pose);
            }
          });
          s.flG.listo();
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
