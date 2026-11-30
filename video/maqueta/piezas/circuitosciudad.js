// Pieza «circuitosciudad» (ficha: circuitosciudad.json; reglas: scripts/maqueta_tipos/circuitosciudad.py): una SUBESTACIÓN de
// distribución genérica (sin marca ni distribuidora) de la que salen `circuitos` líneas en postes hacia SECTORES repartidos
// alrededor, y aparte, cada una con su circuito propio, las CARGAS ESENCIALES genéricas. Centrada en `lugar` y girada por
// `rumbo` (u: hacia el frente del patio; v a su izquierda). Todo en METROS × `tamano`. Dónde va cada sector y cada esencial
// lo calcula el .py (viaja resuelto: p.sectores, p.esenciales_pos).
// - LA SUBESTACIÓN: patio de grava con malla perimetral y portón, pórticos de entrada con la línea que llega por detrás,
//   dos transformadores de potencia (cuba, radiadores, bornes, tanque conservador), barra elevada sobre aisladores de poste,
//   una fila de interruptores (uno por circuito) y la caseta de control; postes de salida alrededor del patio.
// - CADA CIRCUITO: postes de concreto con cruceta y tres aisladores, tres conductores con su catenaria y un transformador
//   de poste al llegar; el SECTOR: una losa con dos calles que se cruzan (rayas y pasos de cebra), edificios de 1–6 pisos
//   con ventanas, tinacos y pretiles, árboles, farolas y un semáforo en el cruce.
// - LOS ESENCIALES (cruz, sirena y baliza son convenciones genéricas): hospital con ala, marquesina de urgencias, cruz en la
//   azotea y planta de emergencia; estación de bomberos con portones, torre de mangueras y un camión con sirena; antena de
//   radio de celosía con vientos y balizas; torre de control con cabina de vidrio, faro giratorio y un tramo de pista.
// - CON VIDA (seek puro): los semáforos ciclan y los carros se detienen en rojo y cruzan en verde; gente por las aceras; las
//   balizas parpadean, la sirena alterna y el faro de la torre gira. De noche (ES.noche) ventanas, farolas, portones y la
//   cabina de la torre se encienden (puntos de luz genéricos).
// - RESALTAR: la pieza entera tiñe de acento los circuitos que entran al esquema (`en_esquema`, repartidos); con `elemento`
//   (un lugar «circuito-N» o un esencial), solo ese.
// Publica para eventos del mismo tema ctx.circuitos[id] = {n, esenciales, apagar(g, k)} (g: 1…N circuitos, N+1… esenciales;
// k 0–1 apaga ventanas, farolas y semáforos de ese grupo; se repone en cada cuadro). Sin colores escritos; sin texto.
(function (MAQ) {
  const TAU = 2 * Math.PI, PI = Math.PI, PER = 16, VEL = 9;            // ciclo del semáforo (s) y velocidad de los carros (m/s)
  const NG = 16;                                                       // grupos de luz: 0 subestación, 1…N circuitos, N+1… esenciales

  MAQ.PIEZAS.circuitosciudad = {
    orden: 8,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      ctx.circuitos = ctx.circuitos || {};
      // ---- los tonos (del estilo)
      const cMuro = tonos.muro.clone(), cConc = tonos.muro.clone().lerp(tonos.asfalto, 0.35);
      const MUROS = [cMuro.clone(), cMuro.clone().lerp(lin(COL.tierra_alta), 0.3), cMuro.clone().lerp(tonos.medio, 0.2),
        cMuro.clone().lerp(lin(COL.costa), 0.3), cMuro.clone().lerp(tonos.techo, 0.4), cMuro.clone().lerp(tonos.bien, 0.15)];
      const cAcero = tonos.asfalto.clone().lerp(tonos.muro, oscuro ? 0.55 : 0.35), cAceroO = cAcero.clone().multiplyScalar(0.7);
      const cGrava = tonos.asfalto.clone().lerp(tonos.suelo, 0.45), cLosa = tonos.pavimento.clone(), cAsf = tonos.asfalto.clone();
      const cRaya = tonos.raya.clone(), cBorde = cConc.clone().multiplyScalar(0.9);
      const cTrafo = tonos.secundario.clone().lerp(tonos.muro, 0.55).multiplyScalar(oscuro ? 0.9 : 0.8);
      const cPorc = tonos.mal.clone().lerp(tonos.muro, 0.5), cAisl = tonos.muro.clone().lerp(lin(COL.costa), 0.3);
      const cVidrio = oscuro ? tonos.asfalto.clone().lerp(lin(COL.costa), 0.25) : tonos.asfalto.clone().lerp(lin(COL.costa), 0.5).multiplyScalar(0.7);
      const cLuz = lin(COL.luces || COL.luz || COL.acento), cAc = tonos.acento.clone();
      const cRojo = tonos.mal.clone(), cAmbar = tonos.medio.clone(), cVerde = tonos.bien.clone(), cAzul = lin(COL.costa);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.15).multiplyScalar(oscuro ? 1.4 : 0.9);
      const cTronco = tonos.linea.clone().lerp(tonos.techo, 0.45), cCable = tonos.linea.clone().lerp(tonos.asfalto, oscuro ? 0.0 : 0.3);
      const cPasto = tonos.campo.clone().lerp(tonos.campo2, 0.4), cTecho = tonos.techo.clone().multiplyScalar(0.92);

      // ---- caras con la luz horneada (4 puntos; ref = hacia afuera; sin ref, hacia arriba)
      const cara = (acc, P, col, ref) => {
        const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
        if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
        for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
        acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
      };
      const tubo = (acc, A, B, r0, seg, col, r1) => {
        const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l), rb = r1 == null ? r0 : r1;
        let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
        const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
        const o = (t, r) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * r), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
        for (let i = 0; i < seg; i++) {
          const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg;
          cara(acc, [S(A, o(t0, r0)), S(A, o(t1, r0)), S(B, o(t1, rb)), S(B, o(t0, rb))], col, o((t0 + t1) / 2, 1));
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
        const K = p.tamano, M = metros(1) * K, r = p.rumbo * PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.suelo(x, y) + h * M, -y]; };
        const N = p.circuitos, SEC = p.sectores || [], ESS = p.esenciales_pos || [];
        const nueva = () => malla.nueva();
        const suelos = nueva(), cuerpo = nueva(), solido = nueva(), huecos = nueva(), focos = nueva(), veg = nueva();
        const luces = [];                                     // {P, col, modo, a, b, g, tam}
        const UP = [0, 1, 0], DOWN = [0, -1, 0], neg = (d) => [-d[0], -d[1], -d[2]];
        // el marco de una construcción: s a lo largo de `ang` (rad, local), t a su izquierda; el piso, el suelo en su centro
        const marco = (cu, cv, ang) => {
          const a = ang + r, ax = Math.cos(a), ay = Math.sin(a), ca = Math.cos(ang), sa = Math.sin(ang), [cx, cy] = W2(cu, cv), y0 = ctx.suelo(cx, cy);
          const F = (s, t, y) => [cx + (ax * s - ay * t) * M, y0 + y * M, -(cy + (ay * s + ax * t) * M)];
          const lu = (s, t) => [cu + ca * s - sa * t, cv + sa * s + ca * t];
          return { F, lu, S: [ax, 0, -ay], T: [-ay, 0, -ax], ang };
        };
        const caja = (acc, B, s0, s1, t0, t1, y0, y1, col, sinTapa) => {
          const F = B.F;
          if (!sinTapa) cara(acc, [F(s0, t0, y1), F(s1, t0, y1), F(s1, t1, y1), F(s0, t1, y1)], col, UP);
          cara(acc, [F(s1, t0, y0), F(s1, t1, y0), F(s1, t1, y1), F(s1, t0, y1)], col, B.S);
          cara(acc, [F(s0, t0, y0), F(s0, t1, y0), F(s0, t1, y1), F(s0, t0, y1)], col, neg(B.S));
          cara(acc, [F(s0, t1, y0), F(s1, t1, y0), F(s1, t1, y1), F(s0, t1, y1)], col, B.T);
          cara(acc, [F(s0, t0, y0), F(s1, t0, y0), F(s1, t0, y1), F(s0, t0, y1)], col, neg(B.T));
        };
        const piso = (acc, B, s0, s1, t0, t1, y, col) => cara(acc, [B.F(s0, t0, y), B.F(s1, t0, y), B.F(s1, t1, y), B.F(s0, t1, y)], col, UP);
        // un cilindro vertical en (s, t) con su perfil [[r, y], …]
        const torno = (acc, B, s, t, perfil, seg, col) => {
          for (let i = 0; i < seg; i++) {
            const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg, am = (a0 + a1) / 2;
            for (let k = 0; k + 1 < perfil.length; k++) {
              const [r0, y0] = perfil[k], [r1, y1] = perfil[k + 1], nr = y1 - y0, ny = -(r1 - r0);
              const P = (rr, yy, a) => B.F(s + rr * Math.cos(a), t + rr * Math.sin(a), yy);
              const ref = [Math.cos(am) * nr * B.S[0] + Math.sin(am) * nr * B.T[0], ny, Math.cos(am) * nr * B.S[2] + Math.sin(am) * nr * B.T[2]];
              cara(acc, [P(r0, y0, a0), P(r0, y0, a1), P(r1, y1, a1), P(r1, y1, a0)], col, ref);
            }
          }
        };
        const luz = (P, col, modo, a, b, g, tam) => luces.push({ P, col, modo, a: a || 0, b: b || 0, g: g || 0, tam: tam || 1 });
        // una ventana sobre la cara t = tf (lado +1 mira a +T); g = su grupo de luz
        const vano = (B, tf, lado, s0, s1, y0, y1, prendida, g) => {
          const F = B.F, t = tf + lado * 0.05, ref = lado > 0 ? B.T : neg(B.T), acc = prendida ? focos : huecos, q0 = acc.pos.length / 3;
          cara(acc, [F(s0, t, y0), F(s1, t, y0), F(s1, t, y1), F(s0, t, y1)], prendida ? cLuz.clone().multiplyScalar(0.8 + 0.25 * hz(q0, 9)) : cVidrio, ref);
          if (prendida) malla.marcarGrupo(focos, q0, g);
        };
        // ventanas en las cuatro caras de una caja de medio largo l, medio fondo w y `pisos` de alto hp
        const ventanas = (B, l, w, pisos, hp, k, g, desde) => {
          for (const [lado, eje] of [[1, "t"], [-1, "t"], [1, "s"], [-1, "s"]]) {
            const Bx = eje === "t" ? B : { ...B, F: (s, t, y) => B.F(t, -s, y), S: B.T, T: neg(B.S) };
            const L = eje === "t" ? l : w, ext = eje === "t" ? w : l, nv = Math.max(1, Math.floor((2 * L - 1.6) / 3.1));
            for (let f = desde || 0; f < pisos; f++) for (let j = 0; j < nv; j++) {
              const sc = -L + 0.8 + (j + 0.5) * (2 * L - 1.6) / nv, kk = k * 997 + f * 61 + j * 7 + (lado + 2) * 3 + (eje === "s" ? 500 : 0);
              vano(Bx, lado * ext, lado, sc - 0.7, sc + 0.7, f * hp + 0.95, f * hp + 2.35, noche && hz(kk, 11) < 0.62, g);
            }
          }
        };
        // un poste de concreto con cruceta y tres aisladores (dir = hacia dónde va la línea, en u, v); → las tres puntas
        const poste = (acc, u, v, du, dv, alto) => {
          const B = marco(u, v, Math.atan2(dv, du)), H = alto || 10.5;
          tubo(acc, B.F(0, 0, -0.3), B.F(0, 0, H + 0.4), 0.17 * M, 7, cConc, 0.11 * M);
          caja(acc, B, -0.06, 0.06, -1.25, 1.25, H - 0.12, H + 0.06, cAcero);
          for (const tt of [-0.9, 0.9]) tubo(acc, B.F(0, tt * 0.5, H - 0.9), B.F(0, tt, H - 0.1), 0.025 * M, 4, cAceroO);
          const puntas = [];
          for (const tt of [-1.05, 0, 1.05]) { tubo(acc, B.F(0, tt, H + 0.06), B.F(0, tt, H + 0.4), 0.06 * M, 6, cAisl, 0.035 * M); puntas.push(B.F(0, tt, H + 0.42)); }
          return puntas;
        };
        const conductores = (pos, A, Bp, flecha) => {
          for (let f = 0; f < 3; f++) {
            const a = A[f], b = Bp[f], nS = 6;
            for (let j = 0; j < nS; j++) {
              const x0 = j / nS, x1 = (j + 1) / nS, P = (x) => [a[0] + (b[0] - a[0]) * x, a[1] + (b[1] - a[1]) * x - 4 * flecha * M * x * (1 - x), a[2] + (b[2] - a[2]) * x];
              pos.push(...P(x0), ...P(x1));
            }
          }
        };
        const arbol = (u, v, alto, k) => {
          const P = E(u, v, 0);
          tubo(veg, [P[0], P[1] - 0.2 * M, P[2]], [P[0], P[1] + alto * 0.55 * M, P[2]], 0.05 * alto * M, 6, cTronco);
          for (let j = 0; j < 3; j++) { const a = TAU * hz(k, 30 + j), rr = j ? alto * 0.18 : 0;
            gema(veg, [P[0] + Math.cos(a) * rr * M, P[1] + alto * (0.72 - 0.07 * j) * M, P[2] + Math.sin(a) * rr * M], alto * 0.3 * M, alto * 0.24 * M, alto * 0.3 * M, a,
              cCopa.clone().multiplyScalar(0.85 + 0.25 * hz(k, 32 + j))); }
        };
        const farola = (B, s, t, lado, g) => {
          tubo(solido, B.F(s, t, 0), B.F(s, t, 7.2), 0.09 * M, 6, cAceroO, 0.06 * M);
          tubo(solido, B.F(s, t, 7.1), B.F(s, t - lado * 1.6, 7.4), 0.045 * M, 4, cAceroO);
          caja(solido, B, s - 0.25, s + 0.25, t - lado * 1.9, t - lado * 1.3, 7.25, 7.5, cAcero);
          luz(B.F(s, t - lado * 1.6, 7.15), cLuz, 0, 0, 0, g, 1.3);
        };

        // ================= LA SUBESTACIÓN (u −35…35, v −26…26)
        const B0 = marco(0, 0, 0), nInt = N + ESS.length;
        piso(suelos, B0, -35, 35, -26, 26, 0.12, cGrava);
        caja(solido, B0, -35.3, 35.3, -26.3, -25.9, -0.1, 0.35, cBorde); caja(solido, B0, -35.3, 35.3, 25.9, 26.3, -0.1, 0.35, cBorde);
        caja(solido, B0, -35.3, -34.9, -26, 26, -0.1, 0.35, cBorde); caja(solido, B0, 34.9, 35.3, -26, 26, -0.1, 0.35, cBorde);
        // la malla perimetral: postes cada 4 m, tres largueros y la malla como una cara tenue (el portón al frente)
        const malla_ = (s0, t0, s1, t1, k) => {
          const L = Math.hypot(s1 - s0, t1 - t0), n = Math.max(1, Math.round(L / 4)), ds = (s1 - s0) / L, dt = (t1 - t0) / L;
          for (let i = 0; i <= n; i++) { const s = s0 + (s1 - s0) * i / n, t = t0 + (t1 - t0) * i / n; tubo(solido, B0.F(s, t, 0), B0.F(s, t, 2.7), 0.05 * M, 4, cAceroO); }
          for (const y of [0.15, 1.35, 2.55]) tubo(solido, B0.F(s0, t0, y), B0.F(s1, t1, y), 0.025 * M, 3, cAceroO);
          const ref = [-dt * B0.S[0] + ds * B0.T[0], 0, -dt * B0.S[2] + ds * B0.T[2]];
          cara(huecos, [B0.F(s0, t0, 0.1), B0.F(s1, t1, 0.1), B0.F(s1, t1, 2.6), B0.F(s0, t0, 2.6)], cAcero.clone().lerp(cGrava, 0.55), ref);
          void k;
        };
        malla_(-35, -26, 35, -26, 1); malla_(-35, 26, 35, 26, 2); malla_(-35, -26, -35, 26, 3);
        malla_(35, -26, 35, -4, 4); malla_(35, 4, 35, 26, 5);
        for (const sg of [-1, 1]) { caja(solido, B0, 34.8, 35.2, sg * 4 - 0.15, sg * 4 + 0.15, 0, 2.9, cAcero);
          for (const y of [0.3, 1.4, 2.5]) tubo(solido, B0.F(35, sg * 4, y), B0.F(35, sg * 0.15, y), 0.035 * M, 3, cAcero); }
        // los pórticos de entrada (u = −28) y la línea que llega por detrás desde dos torres
        const celosia = (B, s, t, H, ancho, k) => {           // una columna de celosía de base cuadrada
          const a = ancho / 2, esq = [[-a, -a], [a, -a], [a, a], [-a, a]], nv = Math.max(2, Math.round(H / 2.4));
          for (const [ds, dt] of esq) tubo(solido, B.F(s + ds, t + dt, 0), B.F(s + ds * 0.55, t + dt * 0.55, H), 0.07 * M, 4, cAcero);
          for (let i = 0; i < nv; i++) {
            const y0 = H * i / nv, y1 = H * (i + 1) / nv, f0 = 1 - 0.45 * i / nv, f1 = 1 - 0.45 * (i + 1) / nv;
            for (let e = 0; e < 4; e++) { const [s0_, t0_] = esq[e], [s1_, t1_] = esq[(e + 1) % 4];
              tubo(solido, B.F(s + s0_ * f0, t + t0_ * f0, y0), B.F(s + s1_ * f1, t + t1_ * f1, y1), 0.03 * M, 3, cAceroO);
              tubo(solido, B.F(s + s0_ * f1, t + t0_ * f1, y1), B.F(s + s1_ * f1, t + t1_ * f1, y1), 0.03 * M, 3, cAceroO); }
          }
          void k;
        };
        const cables = [];                                     // conductores sin circuito (la llegada, la barra)
        for (const tv of [-9, 9]) {
          for (const tt of [tv - 5, tv + 5]) celosia(B0, -28, tt, 12, 1.2, tt);
          caja(solido, B0, -28.4, -27.6, tv - 5.6, tv + 5.6, 11.4, 12.2, cAcero);
          for (const df of [-3, 0, 3]) tubo(solido, B0.F(-28, tv + df, 11.4), B0.F(-28, tv + df, 10.4), 0.09 * M, 6, cAisl, 0.06 * M);
        }
        for (const [uT, alto] of [[-95, 26], [-175, 26]]) {
          for (const tv of [-9, 9]) celosia(B0, uT, tv * 0.4, alto, 3.2, uT);
          caja(solido, B0, uT - 0.4, uT + 0.4, -10, 10, alto - 0.5, alto + 0.3, cAcero);
        }
        for (const tv of [-9, 9]) for (const df of [-3, 0, 3]) {
          const a = B0.F(-28, tv + df, 10.4), b = B0.F(-95, tv * 0.4 + df * 1.5, 25.5), c = B0.F(-175, tv * 0.4 + df * 1.5, 25.5), d = B0.F(-260, tv * 0.4 + df * 1.5, 25.0);
          conductores(cables, [a, a, a], [b, b, b], 1.6); conductores(cables, [b, b, b], [c, c, c], 2.4); conductores(cables, [c, c, c], [d, d, d], 2.4);
        }
        // los dos transformadores de potencia
        for (const tv of [-9, 9]) {
          caja(solido, B0, -16, -8, tv - 3.4, tv + 3.4, 0, 0.5, cConc);                               // la base y el foso
          caja(cuerpo, B0, -14.6, -9.4, tv - 1.9, tv + 1.9, 0.5, 4.3, cTrafo);
          caja(cuerpo, B0, -14.8, -9.2, tv - 2.05, tv + 2.05, 4.3, 4.55, cTrafo.clone().multiplyScalar(0.9));
          for (const sg of [-1, 1]) for (let f = 0; f < 9; f++) {                                       // radiadores
            const s = -14.2 + f * 0.55; caja(cuerpo, B0, s, s + 0.12, tv + sg * 1.9, tv + sg * 3.0, 0.8, 4.0, cTrafo.clone().multiplyScalar(0.82 + 0.04 * (f % 2)));
          }
          for (const sg of [-1, 1]) tubo(cuerpo, B0.F(-14.2, tv + sg * 2.5, 4.05), B0.F(-9.6, tv + sg * 2.5, 4.05), 0.12 * M, 6, cTrafo);
          tubo(cuerpo, B0.F(-14.6, tv - 1.3, 5.6), B0.F(-14.6, tv + 1.3, 5.6), 0.55 * M, 14, cTrafo);    // conservador
          for (const sg of [-1, 1]) tubo(solido, B0.F(-14.6, tv + sg * 1.0, 4.5), B0.F(-14.6, tv + sg * 1.0, 5.2), 0.08 * M, 4, cAceroO);
          for (const df of [-1.1, 0, 1.1]) {                                                            // bornes de alta y de media
            const P0 = B0.F(-12.4, tv + df, 4.55), P1 = B0.F(-12.4, tv + df, 7.3);
            tubo(solido, P0, P1, 0.2 * M, 10, cPorc, 0.1 * M);
            for (let k = 0; k < 6; k++) { const y = 4.9 + k * 0.4; tubo(solido, B0.F(-12.4, tv + df, y), B0.F(-12.4, tv + df, y + 0.08), 0.3 * M, 10, cPorc); }
            tubo(solido, B0.F(-10.2, tv + df * 0.8, 4.55), B0.F(-10.2, tv + df * 0.8, 5.9), 0.13 * M, 8, cPorc, 0.08 * M);
            const a = B0.F(-12.4, tv + df, 7.3), b = B0.F(-28, tv + df * 2.7, 10.4); conductores(cables, [a, a, a], [b, b, b], 0.8);
            const c = B0.F(-10.2, tv + df * 0.8, 5.9), d = B0.F(4, tv + df * 0.8, 6.6); conductores(cables, [c, c, c], [d, d, d], 0.4);
          }
          caja(solido, B0, -8.6, -7.4, tv + 2.4, tv + 3.4, 0.5, 2.6, cAcero);                       // gabinete de control
        }
        // la barra elevada sobre aisladores de poste (u = 4) y la fila de interruptores (u = 14), uno por circuito
        const vB = (i) => -20 + 40 * (nInt > 1 ? i / (nInt - 1) : 0.5);
        for (let i = 0; i <= 8; i++) { const tv = -21 + 42 * i / 8;
          tubo(solido, B0.F(4, tv, 0), B0.F(4, tv, 3.6), 0.14 * M, 6, cAcero);
          tubo(solido, B0.F(4, tv, 3.6), B0.F(4, tv, 6.4), 0.13 * M, 8, cAisl, 0.09 * M); }
        for (const df of [-0.6, 0, 0.6]) tubo(solido, B0.F(4 + df, -21, 6.5), B0.F(4 + df, 21, 6.5), 0.07 * M, 6, cAisl);
        for (let i = 0; i < nInt; i++) {
          const tv = vB(i);
          caja(solido, B0, 12.6, 15.4, tv - 1.1, tv + 1.1, 0, 0.3, cConc);
          for (const [ds, dt] of [[-0.9, -0.7], [0.9, -0.7], [-0.9, 0.7], [0.9, 0.7]]) tubo(solido, B0.F(14 + ds, tv + dt, 0.3), B0.F(14 + ds, tv + dt, 1.5), 0.05 * M, 4, cAceroO);
          caja(cuerpo, B0, 13.1, 14.9, tv - 0.8, tv + 0.8, 1.5, 3.1, cAcero.clone().lerp(tonos.muro, 0.35));
          for (const df of [-0.45, 0, 0.45]) tubo(solido, B0.F(13.6, tv + df, 3.1), B0.F(13.6, tv + df, 4.3), 0.09 * M, 6, cPorc, 0.06 * M);
          const a = B0.F(13.6, tv, 4.3), b = B0.F(4, tv, 6.5); conductores(cables, [a, a, a], [b, b, b], 0.3);
          tubo(solido, B0.F(14.9, tv, 0.6), B0.F(16.5, tv, 0.05), 0.07 * M, 4, cAceroO);              // el cable que baja a la trinchera
          piso(suelos, B0, 15, 34, tv - 0.35, tv + 0.35, 0.16, cConc.clone().multiplyScalar(0.85));   // la trinchera de cables
        }
        // la caseta de control
        { const Bc = marco(27, -17, 0);
          caja(cuerpo, Bc, -4, 4, -6, 6, 0, 4.3, MUROS[0].clone().multiplyScalar(0.95));
          caja(solido, Bc, -4.3, 4.3, -6.3, 6.3, 4.3, 4.7, cConc);
          vano(Bc, 4, 1, -1, 1, 0, 2.3, false, 0); vano({ ...Bc, F: (s, t, y) => Bc.F(t, -s, y), S: Bc.T, T: neg(Bc.S) }, 4, 1, -1.2, 1.2, 1.2, 2.4, noche, 0);
          for (const tt of [-4, 2]) vano(Bc, -6, -1, tt - 0.8, tt + 0.8, 1.3, 2.6, noche, 0);
          caja(solido, Bc, 1.5, 2.7, 6, 6.8, 2.6, 3.4, cAcero);
          luz(Bc.F(4.4, 0, 2.6), cLuz, 0, 0, 0, 0, 1);
        }
        for (const [s, t] of [[-33, -24], [33, 24], [-33, 24]]) { tubo(solido, B0.F(s, t, 0), B0.F(s, t, 9), 0.1 * M, 6, cAceroO);
          caja(solido, B0, s - 0.4, s + 0.4, t - 0.5, t + 0.5, 8.6, 9.2, cAcero); luz(B0.F(s, t, 8.8), cLuz, 0, 0, 0, 0, 1.6); }
        for (let i = 0; i < 6; i++) arbol(-40 + 14 * i, 31 + 3 * hz(i, 40), 6 + 3 * hz(i, 41), 50 + i);

        // ================= LOS CIRCUITOS (la línea en postes) y SUS SECTORES
        const lineaCirc = (ang, dFin, curva, g) => {           // → {acc: postes, pos: conductores, fin: [u, v]}
          const acc = nueva(), pos = [];
          const P0 = [48 * Math.cos(ang), 48 * Math.sin(ang)], P2 = [dFin * Math.cos(ang), dFin * Math.sin(ang)];
          const mid = (48 + dFin) / 2, P1 = [mid * Math.cos(ang) - curva * Math.sin(ang), mid * Math.sin(ang) + curva * Math.cos(ang)];
          const bz = (x) => [(1 - x) * (1 - x) * P0[0] + 2 * x * (1 - x) * P1[0] + x * x * P2[0], (1 - x) * (1 - x) * P0[1] + 2 * x * (1 - x) * P1[1] + x * x * P2[1]];
          const L = dFin - 48, np_ = Math.max(2, Math.round(L / 33)), pts = [];
          for (let j = 0; j <= np_; j++) pts.push(bz(j / np_));
          let prev = null;
          pts.forEach((q, j) => {
            const a = pts[Math.max(0, j - 1)], b = pts[Math.min(pts.length - 1, j + 1)];
            const pu = poste(acc, q[0], q[1], b[0] - a[0], b[1] - a[1], 10.5);
            if (prev) conductores(pos, prev, pu, 0.55);
            prev = pu;
          });
          // el poste de salida: el cable sube por el poste desde la trinchera
          { const Bq = marco(P0[0], P0[1], ang); tubo(acc, Bq.F(-0.25, 0, 0), Bq.F(-0.25, 0, 9.8), 0.05 * M, 4, cCable);
            caja(acc, Bq, -0.5, -0.2, -0.2, 0.2, 9.4, 10.0, cAcero); }
          // el transformador de poste del último
          { const q = pts[pts.length - 1], Bq = marco(q[0], q[1], ang);
            tubo(acc, Bq.F(-0.5, 0, 7.2), Bq.F(-0.5, 0, 8.6), 0.38 * M, 12, cTrafo); caja(acc, Bq, -0.7, -0.1, -0.2, 0.2, 8.6, 8.8, cTrafo); }
          void g;
          return { acc, pos, fin: pts[pts.length - 1], pts };
        };
        const circs = [];
        const RUTAS = [];                                        // aceras para la gente: {B, s0, s1, t}
        const sectores = SEC.map((S_, i) => {
          const g = i + 1, ln = lineaCirc(S_.a, S_.d - 50, S_.curva, g), Bs = marco(S_.u, S_.v, S_.a), k0 = 100 + i * 50;
          // la losa, las dos calles, rayas, pasos de cebra y bordillos
          piso(suelos, Bs, -46, 46, -46, 46, 0.12, cLosa.clone().multiplyScalar(0.95 + 0.08 * hz(i, 1)));
          piso(suelos, Bs, -46, 46, -6, 6, 0.16, cAsf); piso(suelos, Bs, -6, 6, -46, 46, 0.16, cAsf);
          for (let j = -44; j < 44; j += 6) if (Math.abs(j + 1.5) > 9) { piso(suelos, Bs, j, j + 3, -0.12, 0.12, 0.19, cRaya); piso(suelos, Bs, -0.12, 0.12, j, j + 3, 0.19, cRaya); }
          for (let j = 0; j < 6; j++) { const t = -5.2 + j * 2; for (const sg of [-1, 1]) {
            piso(suelos, Bs, sg * 7.2 - 0.9, sg * 7.2 + 0.9, t, t + 1.0, 0.2, cRaya); piso(suelos, Bs, t, t + 1.0, sg * 7.2 - 0.9, sg * 7.2 + 0.9, 0.2, cRaya); } }
          for (const sg of [-1, 1]) { caja(solido, Bs, -46, -6, sg * 6 - 0.15, sg * 6 + 0.15, 0, 0.3, cBorde); caja(solido, Bs, 6, 46, sg * 6 - 0.15, sg * 6 + 0.15, 0, 0.3, cBorde);
            caja(solido, Bs, sg * 6 - 0.15, sg * 6 + 0.15, -46, -6, 0, 0.3, cBorde); caja(solido, Bs, sg * 6 - 0.15, sg * 6 + 0.15, 6, 46, 0, 0.3, cBorde); }
          // los edificios: cuatro manzanas de 2 × 2 lotes; más altos cerca del cruce
          for (const [qs, qt] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) for (const [ls, lt] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
            const kk = k0 + (qs + 1) * 8 + (qt + 1) * 2 + ls * 31 + lt * 17, cs = qs * (17 + ls * 18.5), ct = qt * (17 + lt * 18.5);
            if (hz(kk, 2) < 0.16) { arbol(cs - 3, ct, 6 + 3 * hz(kk, 3), kk); arbol(cs + 3.5, ct - 2, 5 + 3 * hz(kk, 4), kk + 1);
              piso(suelos, Bs, cs - 7.5, cs + 7.5, ct - 7.5, ct + 7.5, 0.18, cPasto); continue; }
            const l = 5 + 2.4 * hz(kk, 5), w = 5 + 2.4 * hz(kk, 6), cerca = (1 - ls) * (1 - lt);
            const pisos = 1 + Math.floor((cerca ? 3.2 : 1.6) * hz(kk, 7) + (cerca ? 1.8 : 0.6)), hp = 3.2, H = pisos * hp;
            const Bb = marco(...Bs.lu(cs, ct), S_.a), col = MUROS[Math.floor(hz(kk, 8) * MUROS.length)].clone().multiplyScalar(0.9 + 0.14 * hz(kk, 9));
            caja(cuerpo, Bb, -l, l, -w, w, -0.3, H, col, true);
            piso(cuerpo, Bb, -l, l, -w, w, H, cTecho.clone().multiplyScalar(0.92 + 0.1 * hz(kk, 10)));
            caja(solido, Bb, -l - 0.15, l + 0.15, -w - 0.15, w + 0.15, -0.3, 0.6, col.clone().lerp(cConc, 0.5).multiplyScalar(0.85));   // zócalo
            for (const [a, b, c_, d] of [[-l, l, -w, -w + 0.25], [-l, l, w - 0.25, w], [-l, -l + 0.25, -w, w], [l - 0.25, l, -w, w]]) caja(solido, Bb, a, b, c_, d, H, H + 0.8, col.clone().multiplyScalar(0.88));
            for (let f = 1; f < pisos; f++) caja(solido, Bb, -l - 0.08, l + 0.08, -w - 0.08, w + 0.08, f * hp - 0.12, f * hp + 0.06, col.clone().multiplyScalar(0.82));
            ventanas(Bb, l, w, pisos, hp, kk, g, 0);
            torno(solido, Bb, -l * 0.4, w * 0.3, [[0.8, H], [0.8, H + 1.6], [0.05, H + 1.75]], 12, cAisl.clone().multiplyScalar(0.8));        // tinaco
            if (hz(kk, 12) < 0.6) caja(solido, Bb, l * 0.2, l * 0.2 + 1.4, -w * 0.4, -w * 0.4 + 0.9, H, H + 0.9, cAcero);
          }
          // árboles de banqueta y farolas en las cuatro aceras
          for (const sg of [-1, 1]) for (const sd of [-1, 1]) {
            for (const s of [16, 34]) { farola(Bs, sd * s, sg * 7.6, sg, g); farola({ ...Bs, F: (a, b, y) => Bs.F(b, a, y), S: Bs.T, T: Bs.S }, sd * s, sg * 7.6, sg, g); }
            arbol(...Bs.lu(sd * 25, sg * 8.2), 5 + 2 * hz(k0 + sd + sg * 3, 20), k0 + sd * 5 + sg * 9);
            RUTAS.push({ B: Bs, s0: -44, s1: 44, t: sg * 8.4, eje: sd > 0 ? "s" : "t", g });
          }
          // el semáforo del cruce: dos postes en esquinas opuestas, cada uno con su cabeza para un eje
          if (p.semaforos) for (const [cs, ct, eje] of [[-7.4, -7.4, "s"], [7.4, 7.4, "t"]]) {
            tubo(solido, Bs.F(cs, ct, 0), Bs.F(cs, ct, 5.6), 0.11 * M, 7, cAceroO);
            const hacia = eje === "s" ? [0, 1] : [1, 0], sg = eje === "s" ? -Math.sign(ct) : -Math.sign(cs);
            const hs = cs + hacia[1] * 0 + (eje === "t" ? 0 : 0), ts = ct;
            const ext = eje === "s" ? [cs, ct + sg * 4.5] : [cs + sg * 4.5, ct];
            tubo(solido, Bs.F(cs, ct, 5.4), Bs.F(ext[0], ext[1], 5.4), 0.06 * M, 5, cAceroO);
            const [hx, ht] = ext, fr = eje === "s" ? -1 : -1;                   // la cabeza mira a quien llega por el eje
            caja(solido, Bs, hx - 0.25, hx + 0.25, ht - 0.25, ht + 0.25, 4.0, 5.3, cAsf.clone().multiplyScalar(0.7));
            for (let lmp = 0; lmp < 3; lmp++) {
              const y = 5.0 - lmp * 0.42, P = eje === "s" ? Bs.F(hx + fr * 0.3, ht, y) : Bs.F(hx, ht + fr * 0.3, y);
              luz(P, [cRojo, cAmbar, cVerde][lmp], 1, 2 - lmp, eje === "s" ? 0 : PER / 2, g, 1.0);
            }
            void hs; void ts;
          }
          const fondo = nueva(); piso(fondo, Bs, -50, 50, -50, 50, 0.3, cAc);
          circs.push({ ...ln, fondo, g, en: !!S_.en });
          return { Bs, ph: 3.7 * hz(i, 60) };
        });

        // ================= LOS ESENCIALES (cada uno con su circuito propio)
        ESS.forEach((e, k) => {
          const g = N + 1 + k, a = e.a, kk = 900 + k * 37;
          const dFin = e.nombre === "torre-aeropuerto" ? e.d - 40 : e.d - 30;
          const ln = lineaCirc(a, dFin, 0, g), Be = marco(e.u, e.v, a), fondo = nueva();
          if (e.nombre === "hospital") {
            piso(suelos, Be, -28, 28, -30, 30, 0.12, cLosa);
            caja(cuerpo, Be, -9, 9, -24, 24, -0.3, 16, MUROS[0].clone().multiplyScalar(1.02), true); piso(cuerpo, Be, -9, 9, -24, 24, 16, cTecho);
            ventanas(Be, 9, 24, 5, 3.2, kk, g, 0);
            caja(cuerpo, Be, 9, 24, 8, 22, -0.3, 9.6, MUROS[3].clone(), true); piso(cuerpo, Be, 9, 24, 8, 22, 9.6, cTecho);
            ventanas(marco(...Be.lu(16.5, 15), a), 7.5, 7, 3, 3.2, kk + 3, g, 0);
            for (const [s0, s1, t0, t1] of [[-9, 9, -24, -23.7], [-9, 9, 23.7, 24], [-9, -8.7, -24, 24], [8.7, 9, -24, 24]]) caja(solido, Be, s0, s1, t0, t1, 16, 16.9, cConc);
            // la cruz (convención genérica, sin marca) en la azotea y la marquesina de urgencias al frente
            caja(focos, Be, -1.1, 1.1, -4.2, 4.2, 16.1, 16.5, cRojo.clone().multiplyScalar(noche ? 1.3 : 1));
            caja(focos, Be, -4.2, 4.2, -1.1, 1.1, 16.1, 16.5, cRojo.clone().multiplyScalar(noche ? 1.3 : 1));
            caja(solido, Be, 9, 16, -14, -4, 3.8, 4.2, cConc); for (const [s, t] of [[15.5, -13.5], [15.5, -4.5]]) tubo(solido, Be.F(s, t, 0), Be.F(s, t, 3.8), 0.12 * M, 6, cAceroO);
            vano(Be, 9, 1, -12, -6, 0.1, 3.0, noche, g);
            luz(Be.F(16, -9, 3.6), cLuz, 0, 0, 0, g, 1.5); luz(Be.F(0, 0, 17.2), cRojo, 0, 0, 0, g, 1.6);
            caja(solido, Be, -20, -13, 14, 17, 0, 2.6, cAcero.clone().lerp(tonos.bien, 0.25)); for (let f = 0; f < 6; f++) caja(solido, Be, -19.5 + f * 1.1, -19 + f * 1.1, 16.9, 17.05, 0.6, 2.2, cAceroO);   // planta de emergencia
            for (let j = 0; j < 6; j++) piso(suelos, Be, 14 + j * 2.6, 14.12 + j * 2.6, -26, -18, 0.15, cRaya);
            arbol(...Be.lu(-18, -20), 7, kk + 5); arbol(...Be.lu(-22, 4), 6, kk + 6);
            piso(fondo, Be, -30, 30, -32, 32, 0.3, cAc);
          } else if (e.nombre === "bomberos") {
            piso(suelos, Be, -22, 22, -18, 18, 0.12, cLosa); piso(suelos, Be, 7, 22, -14, 10, 0.15, cAsf);
            caja(cuerpo, Be, -7, 7, -14, 10, -0.3, 7.5, MUROS[4].clone(), true); piso(cuerpo, Be, -7, 7, -14, 10, 7.5, cTecho);
            for (let j = 0; j < 3; j++) { const t = -10 + j * 7; vano({ ...Be, F: (s, t_, y) => Be.F(t_, -s, y), S: Be.T, T: neg(Be.S) }, 7, 1, -t - 2.4, -t + 2.4, 0.1, 4.8, noche, g);
              caja(solido, Be, 7, 7.3, t - 2.7, t + 2.7, 4.8, 5.1, cRojo); }
            ventanas(Be, 7, 12, 2, 3.6, kk, g, 1);
            caja(cuerpo, Be, -7, -2, 10, 15, -0.3, 17, MUROS[4].clone().multiplyScalar(0.92));                         // torre de mangueras
            caja(solido, Be, -7.3, -1.7, 9.7, 15.3, 17, 17.5, cConc);
            // el camión (genérico) con su sirena
            const cam = (s, t) => { caja(cuerpo, Be, s - 4.6, s + 4.6, t - 1.25, t + 1.25, 0.9, 3.3, cRojo.clone().multiplyScalar(0.9));
              caja(solido, Be, s + 2.6, s + 4.6, t - 1.2, t + 1.2, 2.2, 3.1, cVidrio);
              for (const ds of [-3, -1.6, 3]) for (const sg of [-1, 1]) tubo(solido, Be.F(s + ds, t + sg * 1.05, 0.55), Be.F(s + ds, t + sg * 1.35, 0.55), 0.5 * M, 10, cAsf);
              caja(solido, Be, s - 4, s + 2, t - 0.6, t + 0.6, 3.3, 3.6, cAcero);
              luz(Be.F(s + 3.8, t - 0.7, 3.5), cRojo, 3, 0, 0, g, 1.2); luz(Be.F(s + 3.8, t + 0.7, 3.5), cAzul, 3, 1, 0, g, 1.2); };
            cam(14, -3);
            luz(Be.F(7.5, -3, 6.2), cLuz, 0, 0, 0, g, 1.3); luz(Be.F(-4.5, 12.5, 17.8), cRojo, 2, 0, 0.3, g, 1.1);
            piso(fondo, Be, -24, 24, -20, 20, 0.3, cAc);
          } else if (e.nombre === "radio") {
            piso(suelos, Be, -26, 26, -26, 26, 0.12, cPasto);
            const H = 60, nv = 20, a_ = 1.6, esq = [[a_, 0], [-a_ / 2, a_ * 0.866], [-a_ / 2, -a_ * 0.866]];
            for (let i = 0; i < nv; i++) {
              const y0 = H * i / nv, y1 = H * (i + 1) / nv, col = (Math.floor(i / 2) % 2) ? cRojo.clone().lerp(tonos.muro, 0.15) : tonos.muro.clone();
              for (let e_ = 0; e_ < 3; e_++) { const [s0, t0] = esq[e_], [s1, t1] = esq[(e_ + 1) % 3];
                tubo(solido, Be.F(s0, t0, y0), Be.F(s0, t0, y1), 0.09 * M, 4, col);
                tubo(solido, Be.F(s0, t0, y0), Be.F(s1, t1, y1), 0.04 * M, 3, col); tubo(solido, Be.F(s0, t0, y1), Be.F(s1, t1, y1), 0.04 * M, 3, col); }
            }
            tubo(solido, Be.F(0, 0, H), Be.F(0, 0, H + 6), 0.12 * M, 6, cAcero);
            for (const [s, t] of [[1.6, -0.6], [-1.2, 1.1]]) torno(solido, marco(...Be.lu(s, t), a), 0, 0, [[0.05, 34], [1.0, 34.2], [1.0, 34.6], [0.05, 34.8]], 12, cAisl);
            for (let e_ = 0; e_ < 3; e_++) { const an = TAU * e_ / 3 + 0.3, gs = 24 * Math.cos(an), gt = 24 * Math.sin(an);
              caja(solido, Be, gs - 0.8, gs + 0.8, gt - 0.8, gt + 0.8, 0, 0.5, cConc);
              for (const y of [20, 40, 58]) cables.push(...Be.F(gs, gt, 0.5), ...Be.F(esq[e_][0], esq[e_][1], y)); }
            luz(Be.F(0, 0, H + 6.3), cRojo, 2, 0, 0, g, 1.6); luz(Be.F(0, 0, 30.3), cRojo, 2, 0, 0.5, g, 1.2);
            const Bh = marco(...Be.lu(-12, -10), a);
            caja(cuerpo, Bh, -3.5, 3.5, -2.5, 2.5, 0, 3.2, MUROS[1].clone()); caja(solido, Bh, -3.7, 3.7, -2.7, 2.7, 3.2, 3.5, cConc);
            vano(Bh, 2.5, 1, -0.6, 0.6, 0, 2.2, noche, g); luz(Bh.F(0, 2.8, 2.6), cLuz, 0, 0, 0, g, 1);
            tubo(solido, Bh.F(3.5, 0, 2.6), Be.F(0, 0, 2.6), 0.15 * M, 6, cAceroO);
            piso(fondo, Be, -28, 28, -28, 28, 0.3, cAc);
          } else {                                                                                                       // torre-aeropuerto
            piso(suelos, Be, -26, 22, -24, 24, 0.12, cLosa);
            caja(cuerpo, Be, -18, -4, -12, 12, -0.3, 5.2, MUROS[3].clone(), true); piso(cuerpo, Be, -18, -4, -12, 12, 5.2, cTecho);
            ventanas(Be.F ? marco(...Be.lu(-11, 0), a) : Be, 7, 12, 1, 3.6, kk, g, 0);
            torno(cuerpo, Be, 4, 0, [[3.2, 0], [3.2, 30], [2.6, 30.5]], 16, MUROS[0].clone().multiplyScalar(0.98));
            for (let j = 0; j < 4; j++) vano(marco(...Be.lu(4, 0), a + j * PI / 2), 3.2, 1, -0.6, 0.6, 6 + j * 6, 7.5 + j * 6, noche && j % 2 === 0, g);
            const NC = 8, rc = 5.4;
            for (let j = 0; j < NC; j++) {                                                                               // la cabina de vidrio
              const a0 = TAU * j / NC, a1 = TAU * (j + 1) / NC, P = (rr, y, an) => Be.F(4 + rr * Math.cos(an), rr * Math.sin(an), y);
              const ref = [Math.cos((a0 + a1) / 2) * Be.S[0] + Math.sin((a0 + a1) / 2) * Be.T[0], 0, Math.cos((a0 + a1) / 2) * Be.S[2] + Math.sin((a0 + a1) / 2) * Be.T[2]];
              cara(cuerpo, [P(rc * 0.8, 30.5, a0), P(rc * 0.8, 30.5, a1), P(rc, 32, a1), P(rc, 32, a0)], MUROS[0], ref);
              const acc = noche ? focos : huecos, q0 = acc.pos.length / 3;
              cara(acc, [P(rc, 32, a0), P(rc, 32, a1), P(rc * 1.08, 35, a1), P(rc * 1.08, 35, a0)], noche ? cLuz.clone().lerp(lin(COL.costa), 0.35) : cVidrio, ref);
              if (noche) malla.marcarGrupo(focos, q0, g);
            }
            torno(solido, Be, 4, 0, [[rc * 1.08, 35], [rc * 1.2, 35.3], [rc * 1.2, 35.8], [0.3, 36.4]], 16, cConc);
            tubo(solido, Be.F(4, 0, 36.4), Be.F(4, 0, 41), 0.08 * M, 5, cAcero);
            caja(solido, Be, 3.3, 4.7, -0.7, 0.7, 36.4, 37.2, cAcero);
            luz(Be.F(4, 0, 37.6), cVerde, 4, 0, 0, g, 1.7); luz(Be.F(4, 0, 41.2), cRojo, 2, 0, 0.2, g, 1.2);
            // el tramo de pista a 70 m, a lo ancho, con su eje, umbral y luces de borde; la calle de rodaje
            const sP = 70;
            piso(suelos, Be, sP - 16, sP + 16, -160, 160, 0.14, cAsf);
            for (let j = -150; j < 150; j += 14) piso(suelos, Be, sP - 0.4, sP + 0.4, j, j + 7, 0.17, cRaya);
            for (let j = 0; j < 8; j++) { const s0 = sP - 13 + j * 3.4; piso(suelos, Be, s0, s0 + 1.8, 148, 158, 0.17, cRaya); }
            piso(suelos, Be, 22, sP - 16, -6, 6, 0.14, cAsf);
            for (let j = -150; j <= 150; j += 20) for (const sg of [-1, 1]) luz(Be.F(sP + sg * 16.5, j, 0.4), cLuz, 0, 0, 0, g, 0.7);
            piso(fondo, Be, -28, 24, -26, 26, 0.3, cAc);
          }
          circs.push({ ...ln, fondo, g, en: false });
        });

        // ================= las mallas
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.pos.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        poner(suelos, { desfase: 3, textura: 0.4 }, 2);
        poner(cuerpo, { lejos: 0.5 }, 3); poner(solido, { desfase: 1 }, 3); poner(veg, {}, 3); poner(huecos, { desfase: 2 }, 3);
        const matFoc = focos.pos.length ? malla.material({ desfase: 3, grupos: NG - 1 }) : null;
        if (matFoc) { malla.poner(focos, matFoc, 4); matFoc.uniforms.uBrillo.value = noche ? 1.6 : 1; }
        if (cables.length) ctx.aristas(cables, { color: cCable, px: 0.75, alfa: oscuro ? 0.75 : 0.9, orden: 5 });
        for (const c of circs) {
          c.mat = poner(c.acc, { desfase: 1 }, 3);
          c.lin = c.pos.length ? ctx.aristas(c.pos, { color: cCable, px: 0.75, alfa: oscuro ? 0.75 : 0.9, orden: 5 }) : null;
          c.ac = c.pos.length ? ctx.aristas(c.pos, { color: cAc, px: 2.6, alfa: 0, orden: 6 }) : null;
          c.matF = malla.material({ alfa: 0.999, desfase: 5 }); malla.poner(c.fondo, c.matF, 2); c.matF.uniforms.uAlfa.value = 0;
          if (c.mat) c.mat.uniforms.cTinte.value.copy(cAc);
        }

        // ================= las luces (puntos): farolas, semáforos, balizas, sirena, faro
        const uPx = { value: 1 }, uT = { value: 0 }, uApaga = { value: new Array(NG).fill(0) };
        if (luces.length) {
          const n = luces.length, g_ = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), col = new Float32Array(n * 3), dat = new Float32Array(n * 4), tam = new Float32Array(n);
          luces.forEach((l, i) => { pos.set(l.P, i * 3); col.set([l.col.r, l.col.g, l.col.b], i * 3); dat.set([l.modo, l.a, l.b, l.g], i * 4); tam[i] = l.tam; });
          g_.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g_.setAttribute("aCol", new THREE.BufferAttribute(col, 3));
          g_.setAttribute("aDat", new THREE.BufferAttribute(dat, 4)); g_.setAttribute("aTam", new THREE.BufferAttribute(tam, 1));
          const mat = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uApaga, uTam: { value: 2.6 * M }, uNoche: { value: noche ? 1 : 0 } }, transparent: true, depthWrite: false,
            blending: noche ? THREE.AdditiveBlending : THREE.NormalBlending,
            vertexShader: "uniform float uPx, uTam, uT, uNoche; uniform float uApaga[" + NG + "]; attribute vec3 aCol; attribute vec4 aDat; attribute float aTam; varying vec3 vC; varying float vA;" +
              " void main(){ float m = aDat.x, v = 1.0; int g = int(aDat.w + 0.5); float ap = 0.0; for (int i = 0; i < " + NG + "; i++) if (i == g) ap = uApaga[i];" +
              " if (m < 0.5) v = uNoche;" +
              " else if (m < 1.5) { float f = mod(uT + aDat.z, " + PER.toFixed(1) + "); float on = aDat.y < 0.5 ? step(f, 6.5) : (aDat.y < 1.5 ? step(6.5, f) * step(f, 8.0) : step(8.0, f)); v = mix(0.12, 1.0, on); }" +
              " else if (m < 2.5) v = step(fract(uT * 0.5 + aDat.z), 0.4);" +
              " else if (m < 3.5) v = step(0.5, fract(uT * 1.6 + aDat.y * 0.5));" +
              " else v = 0.15 + 0.85 * pow(0.5 + 0.5 * cos(uT * 2.4 + aDat.y), 6.0);" +
              " v *= 1.0 - ap; vC = aCol; vA = v * mix(0.85, 1.0, uNoche);" +
              " vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = v > 0.01 ? clamp(uTam * aTam * uPx / max(1e-3, -mv.z), 2.0, 22.0) * mix(0.75, 1.0, uNoche) : 0.0; }",
            fragmentShader: sRGB + "uniform float uNoche; varying vec3 vC; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;" +
              " float a = vA * (uNoche > 0.5 ? 0.55 * exp(-r * r * 4.0) + 0.6 * exp(-r * r * 40.0) : smoothstep(1.0, 0.6, r)); if (a < 0.004) discard; vec3 c = srgb(vC); gl_FragColor = uNoche > 0.5 ? vec4(c * a, a) : vec4(c, a); }" });
          const m = new THREE.Points(g_, mat); m.frustumCulled = false; m.renderOrder = 9; scene.add(m);
        }

        // ================= lo que se mueve: carros en cada cruce (paran en rojo) y gente por las aceras
        const carros = [];
        sectores.forEach((sc, i) => { for (const eje of ["s", "t"]) for (const sg of [-1, 1]) carros.push({ sc, eje, sg, j: 0, ph: sc.ph, k: i * 4 + carros.length % 4 }); });
        const flC = carros.length ? ctx.flota("carro", carros.length, { tamano: K, orden: 6, semilla: (p.semilla * 7 + np) % 997 }) : null;
        const gente = [];
        const NP = clamp(p.personas | 0, 0, 30);
        for (let i = 0; i < NP && RUTAS.length; i++) {
          if (i < 2 && ESS.some((e) => e.nombre === "hospital")) {
            const e = ESS.find((x) => x.nombre === "hospital"), Be = marco(e.u, e.v, e.a);
            gente.push({ q: "fijo", B: Be, s: 12 + i * 0.9, t: -10 + i * 0.5, ds: i ? -1 : 1, pose: "de_pie" }); continue;
          }
          const ru = RUTAS[Math.floor(hz(i, 70) * RUTAS.length)];
          gente.push({ q: "ruta", ru, s0: hz(i, 71), v: 1.0 + 0.4 * hz(i, 72), pose: "caminar" });
        }
        const flP = gente.length ? ctx.flota("persona", gente.length, { tamano: K, orden: 6, semilla: (p.semilla * 13 + np * 7) % 991, pose: (i) => gente[i].pose }) : null;
        const apag = new Array(NG).fill(0);
        ctx.circuitos[p.id] = { n: N, esenciales: ESS.map((e) => e.nombre), apagar(g, k) { if (g >= 0 && g < NG) apag[g] = Math.max(apag[g], clamp(k, 0, 1)); } };
        return { id: p.id, M, r, W2, mats, matFoc, circs, uPx, uT, uApaga, apag, carros, flC, gente, flP, semaforos: !!p.semaforos };
      });
    },
    inicio(t, lista) { for (const s of lista || []) s.apag.fill(0); },
    en(t, lista, ctx) {
      const { clamp, malla } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1) : 0;
        const kc = new Array(s.circs.length).fill(0);
        let porElem = false;
        for (const e of ctx.cuadro.elementos[s.id] || []) {
          if (e.i >= 0 && e.i < s.circs.length) { kc[e.i] = Math.max(kc[e.i], clamp(e.k, 0, 1)); porElem = true; }
          else if (e.i < 0) s.circs.forEach((c, j) => { if (c.en) kc[j] = Math.max(kc[j], clamp(e.k, 0, 1)); });
        }
        if (kb > 0 && !porElem) s.circs.forEach((c, j) => { if (c.en) kc[j] = Math.max(kc[j], kb); });
        s.circs.forEach((c, j) => {
          const k = kc[j];
          if (c.ac) c.ac.mat.uniforms.uAlfa.value = 0.95 * k;
          if (c.lin) c.lin.mat.uniforms.uAlfa.value = 0.8 * (1 - 0.6 * k);
          c.matF.uniforms.uAlfa.value = 0.32 * k;
          if (c.mat) { c.mat.uniforms.uTinte.value = 0.75 * k; c.mat.uniforms.uBrillo.value = 1 + 0.3 * k; }
        });
        for (let g = 0; g < s.apag.length; g++) { s.uApaga.value[g] = s.apag[g]; if (s.matFoc && g > 0) malla.apagar(s.matFoc, g, s.apag[g]); }
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        const dW = (B, ds, dt) => { const a = B.ang + s.r; return [Math.cos(a) * ds - Math.sin(a) * dt, Math.sin(a) * ds + Math.cos(a) * dt]; };
        const enB = (B, sx, tx) => { const P = B.F(sx, tx, 0); return [P[0], -P[2]]; };
        if (s.flC) {
          s.carros.forEach((c, i) => {
            const B = c.sc.Bs, off = c.eje === "s" ? 0 : PER / 2;
            let q, k, fr = 0;
            if (s.semaforos) {
              const f = ((t + c.ph + off) % PER + PER) % PER;
              if (f < 8) { q = -9 + VEL * f; k = 1 - clamp((q - 38) / 7, 0, 1); }
              else { q = Math.min(-9, -46 + VEL * (f - 8)); k = clamp((q + 46) / 6, 0, 1); fr = q >= -9.001 ? 1 : 0; }
            } else { q = (((VEL * t + 90 * c.ph / 3.7 + (c.sg > 0 ? 0 : 45)) % 92) + 92) % 92 - 46; k = clamp((q + 46) / 6, 0, 1) * (1 - clamp((q - 39) / 6, 0, 1)); }
            const sx = c.eje === "s" ? c.sg * q : c.sg * 3, tx = c.eje === "s" ? -c.sg * 3 : c.sg * q;
            const [x, y] = enB(B, sx, tx), [dx, dy] = c.eje === "s" ? dW(B, c.sg, 0) : dW(B, 0, c.sg);
            s.flC.poner(i, x, y, dx, dy, k, fr, fr ? 0 : VEL);
          });
          s.flC.listo();
        }
        if (s.flP) {
          s.gente.forEach((g, i) => {
            if (g.q === "fijo") { const [x, y] = enB(g.B, g.s, g.t), [dx, dy] = dW(g.B, g.ds, 0); s.flP.poner(i, x, y, dx, dy, 1, 0, 0); return; }
            const ru = g.ru, L = ru.s1 - ru.s0, m = ((g.s0 * 2 * L + g.v * t) % (2 * L) + 2 * L) % (2 * L), q = ru.s0 + (m > L ? 2 * L - m : m), sg = m > L ? -1 : 1;
            const sx = ru.eje === "s" ? q : ru.t, tx = ru.eje === "s" ? ru.t : q;
            const [x, y] = enB(ru.B, sx, tx), [dx, dy] = ru.eje === "s" ? dW(ru.B, sg, 0) : dW(ru.B, 0, sg);
            s.flP.poner(i, x, y, dx, dy, 1, 0, g.v * s.M / ctx.metros(1));
          });
          s.flP.listo();
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
