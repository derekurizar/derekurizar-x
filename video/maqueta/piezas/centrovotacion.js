// Pieza «centrovotacion» (ficha: centrovotacion.json; reglas: scripts/maqueta_tipos/centrovotacion.py): un centro de
// votación GENÉRICO en el patio de una escuela, centrado en `lugar` (el centro del patio) y orientado por `rumbo` (u: del
// edificio hacia la reja de la calle; v: a su izquierda). Todo en METROS locales (u, v) × `tamano`.
// El lugar: el patio de cemento con sus juntas y las líneas despintadas de una cancha; al fondo, el edificio de aulas de
// una planta con su corredor de columnas, zócalo, puertas y ventanas con barrotes bajo un techo de lámina con costillas;
// a los lados, muros de block con pilastras y remate; al frente, la reja con el portón abierto y la banqueta; dos árboles
// de sombra en arriates y una banca donde esperan dos personas.
// Cada MESA (1–3): una mesa plegable con el padrón, la pila de papeletas y la URNA encima (opaca por defecto; con
// `urna: "transparente"` se ve cómo se llena: el nivel sube de t = llenado_desde en llenado_dur hasta `llenado`), tres
// miembros de mesa sentados detrás, dos mamparas aparte (mesita con un biombo de cartón de tres hojas, lisas) y cajas de
// cartón con papeletas a un lado. Sin logos, banderas, rótulos ni texto; sin tinta en el dedo.
// Lo que se mueve (función pura de t, nada se acumula): la FILA de votantes avanza un puesto por turno (≈ 4.4 s): el de
// adelante pasa a la mesa (un miembro le entrega la papeleta), a la mampara (marca: las manos sobre la mesita), a la urna
// (la papeleta entra por la ranura) y sale por el portón; por el portón entra quien cierra la fila. Cada votante es un
// número de turno (j), y su etapa es (turno actual − j): nada se simula. Las copas de los árboles se mecen. De noche (ES.noche)
// se encienden los focos del corredor, las ventanas y dos faroles del portón. Sin colores escritos (ctx.tonos, ctx.COL,
// ctx.lin). «resaltar» la pieza aviva las urnas, las papeletas y las mamparas.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const BASE = 0.12;                    // el piso del patio sobre el suelo del mundo (lo publica la regla: _alturas)
  const PU0 = -12, PU1 = 12, PV = 15;   // el patio
  const MU = -7;                        // la fila de las mesas (u)
  const PER = 4.4;                      // un turno de la fila (s)
  const mesasV = (n) => (n <= 1 ? [-1] : n === 2 ? [-5, 4] : [-9, -1, 7]);
  MAQ.PIEZAS.centrovotacion = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      const ico1 = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      const c = new THREE.Color();
      // ---- los tonos (todos del estilo)
      const cPiso = tonos.pavimento.clone().lerp(tonos.arena, 0.18).multiplyScalar(oscuro ? 1.1 : 0.93);
      const cJunta = cPiso.clone().multiplyScalar(0.74);
      const cCorte = tonos.pavimento.clone().multiplyScalar(oscuro ? 1.25 : 0.85);
      const cPintura = lin(COL.costa).lerp(tonos.arena, 0.3).multiplyScalar(oscuro ? 0.75 : 0.9);
      const cMuro = tonos.muro.clone().lerp(lin(COL.costa), 0.28).multiplyScalar(oscuro ? 1.05 : 1);
      const cZocalo = tonos.muro.clone().lerp(tonos.mal, 0.32).lerp(tonos.asfalto, 0.2).multiplyScalar(0.82);
      const cBlock = tonos.muro.clone().lerp(tonos.asfalto, 0.22);
      const cRemate = cBlock.clone().multiplyScalar(1.14);
      const cTecho = tonos.techo.clone().lerp(tonos.asfalto, 0.3);
      const cMetal = tonos.asfalto.clone().lerp(tonos.pavimento, 0.45);
      const cOscuro = tonos.linea.clone().lerp(tonos.asfalto, 0.4);
      const cPuerta = lin(COL.tierra_media).lerp(tonos.linea, 0.4).multiplyScalar(oscuro ? 1.1 : 0.82);
      const cVidrio = tonos.agua.clone().lerp(tonos.asfalto, 0.45).multiplyScalar(oscuro ? 1.2 : 0.9);
      const cMesa = lin(COL.costa).lerp(tonos.muro, 0.35).multiplyScalar(oscuro ? 0.9 : 1);
      const cCarton = lin(COL.tierra_alta).lerp(tonos.arena, 0.45).multiplyScalar(oscuro ? 0.85 : 0.92);
      const cPapel = lin(COL.costa).lerp(tonos.arena, 0.12);
      const cUrna = cCarton.clone().lerp(lin(COL.costa), 0.45);
      const cCristal = lin(COL.costa).lerp(tonos.agua, 0.35);
      const cHueco = tonos.suelo.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.22);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.12).multiplyScalar(oscuro ? 1.5 : dia ? 0.85 : 0.95);
      const cTierra = lin(COL.tierra_media).lerp(tonos.arena, 0.3).multiplyScalar(0.7);
      const cMadera = lin(COL.tierra_alta).lerp(lin(COL.tierra_media), 0.55).multiplyScalar(oscuro ? 0.75 : 0.95);
      const cLuz = lin(COL.luces);
      const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
      const s3 = (x) => { const v = clamp(x, 0, 1); return v * v * (3 - 2 * v); };

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const D2 = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.suelo(x, y) + (h + BASE) * M, -y]; };
        // un desplazamiento local (metros) en unidades de escena, sin origen: para mallas que se mueven
        const T0 = (a, b, h) => [(a * ux - b * uy) * M, h * M, -(a * uy + b * ux) * M];
        // ---- caras con la luz horneada (4 puntos de escena; ref = hacia dónde es «afuera»; sin ref, hacia arriba)
        const cara = (acc, P, col, ref) => {
          const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
          if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
          for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
          acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        };
        const caja = (acc, T, a0, a1, b0, b1, c0, c1, col, op = {}) => {
          const C = T((a0 + a1) / 2, (b0 + b1) / 2, (c0 + c1) / 2);
          const caras = [
            [[a0, b0, c1], [a1, b0, c1], [a1, b1, c1], [a0, b1, c1]],
            [[a0, b0, c0], [a1, b0, c0], [a1, b0, c1], [a0, b0, c1]],
            [[a0, b1, c0], [a1, b1, c0], [a1, b1, c1], [a0, b1, c1]],
            [[a0, b0, c0], [a0, b1, c0], [a0, b1, c1], [a0, b0, c1]],
            [[a1, b0, c0], [a1, b1, c0], [a1, b1, c1], [a1, b0, c1]],
          ];
          caras.forEach((q, k) => {
            if (k === 0 && op.sinTope) return;
            const V = q.map((a) => T(a[0], a[1], a[2])), m = [0, 1, 2].map((j) => (V[0][j] + V[1][j] + V[2][j] + V[3][j]) / 4 - C[j]);
            cara(acc, V, k === 0 && op.tope ? op.tope : col, m);
          });
        };
        const cj = (acc, u0, u1, v0, v1, h0, h1, col, op) => caja(acc, E, u0, u1, v0, v1, h0, h1, col, op);
        const losa = (acc, u0, u1, v0, v1, h, cu, cv, col) => {
          const nu = Math.max(1, Math.round((u1 - u0) / cu)), nv = Math.max(1, Math.round((v1 - v0) / cv)), l = sombra(0, 1, 0);
          for (let i = 0, k = 0; i < nu; i++) for (let j = 0; j < nv; j++, k++) {
            const a = u0 + (u1 - u0) * i / nu, b = u0 + (u1 - u0) * (i + 1) / nu, e = v0 + (v1 - v0) * j / nv, f = v0 + (v1 - v0) * (j + 1) / nv;
            const cc = col((a + b) / 2, (e + f) / 2, k), q = acc.pos.length / 3;
            for (const [uu, vv] of [[a, e], [b, e], [b, f], [a, f]]) { const P = E(uu, vv, h); acc.pos.push(P[0], P[1], P[2]); acc.col.push(cc.r * l, cc.g * l, cc.b * l); }
            acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
        };
        const gema = (acc, tri, P, rx, ry, rz, rot, col, plana = 0) => {
          const cr = Math.cos(rot), sr = Math.sin(rot), v = [];
          for (let i = 0; i < tri.length; i += 3) {
            const x = tri[i] * rx * M, y = tri[i + 1] * ry * M, z = tri[i + 2] * rz * M;
            v.push(P[0] + x * cr - z * sr, P[1] + y, P[2] + x * sr + z * cr);
          }
          for (let i = 0; i < v.length; i += 9) {
            const e1 = [v[i + 3] - v[i], v[i + 4] - v[i + 1], v[i + 5] - v[i + 2]], e2 = [v[i + 6] - v[i], v[i + 7] - v[i + 1], v[i + 8] - v[i + 2]];
            let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
            const n = Math.hypot(nx, ny, nz) || 1, sb = sombra(nx / n, Math.abs(ny / n), nz / n);
            c.copy(col).multiplyScalar(plana + (1 - plana) * sb);
            const q = acc.pos.length / 3;
            for (let j = 0; j < 9; j += 3) { acc.pos.push(v[i + j], v[i + j + 1], v[i + j + 2]); acc.col.push(c.r, c.g, c.b); }
            acc.idx.push(q, q + 1, q + 2);
          }
        };
        const cil = (acc, u, v, h0, h1, rr, seg, col, tapa) => {
          const C = E(u, v, (h0 + h1) / 2);
          for (let i = 0; i < seg; i++) {
            const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg;
            const P = [E(u + rr * Math.cos(a0), v + rr * Math.sin(a0), h0), E(u + rr * Math.cos(a1), v + rr * Math.sin(a1), h0),
              E(u + rr * Math.cos(a1), v + rr * Math.sin(a1), h1), E(u + rr * Math.cos(a0), v + rr * Math.sin(a0), h1)];
            cara(acc, P, col, [0, 1, 2].map((j) => (P[0][j] + P[1][j]) / 2 - C[j]));
            if (tapa) { const Tp = E(u, v, h1); cara(acc, [P[3], P[2], Tp, Tp], tapa, [0, 1, 0]); }
          }
        };
        const barra = (acc, A, B, rr, col) => {
          const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
          let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1); p1 = p1.map((x) => x / pl);
          const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
          for (let i = 0; i < 4; i++) {
            const t0 = TAU * i / 4, t1 = TAU * (i + 1) / 4, o = (t) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr);
            const va = o(t0), vb = o(t1), nm = o((t0 + t1) / 2);
            cara(acc, [[A[0] + va[0], A[1] + va[1], A[2] + va[2]], [A[0] + vb[0], A[1] + vb[1], A[2] + vb[2]],
              [B[0] + vb[0], B[1] + vb[1], B[2] + vb[2]], [B[0] + va[0], B[1] + va[1], B[2] + va[2]]], col, nm);
          }
        };
        const mats = [], vivos = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        const suelo = malla.nueva(), juntas = malla.nueva(), muros = malla.nueva(), techo = malla.nueva(), solido = malla.nueva();
        const huecos = malla.nueva(), focos = malla.nueva(), papeles = malla.nueva(), veg = malla.nueva(), voto = malla.nueva();
        const brillos = [];

        // ================= el patio: losas de cemento con juntas, la banqueta y las líneas de una cancha
        losa(suelo, PU0, 14.2, -PV - 1, PV + 1, 0, 1.0, 1.0, (u, v, k) => {
          const fuera = u > 12.15 || Math.abs(v) > PV;
          return c.copy(cPiso).multiplyScalar((fuera ? 0.86 : 1) * (0.9 + 0.1 * hz(Math.floor(u / 2) * 131 + Math.floor(v / 2), 11) + 0.03 * hz(k, 12))).clone();
        });
        cj(solido, PU0 - 7, 14.2, -PV - 1, PV + 1, -BASE, 0, cCorte, { sinTope: true });
        for (let u = PU0 + 2; u < 12; u += 2) losa(juntas, u - 0.02, u + 0.02, -PV, PV, 0.004, 0.04, 30, () => cJunta);
        for (let v = -PV + 2; v < PV; v += 2) losa(juntas, PU0, 12, v - 0.02, v + 0.02, 0.004, 24, 0.04, () => cJunta);
        // la cancha despintada: rectángulo, media cancha y círculo
        const raya = (u0, u1, v0, v1) => losa(juntas, u0, u1, v0, v1, 0.006, 30, 30, () => cPintura);
        raya(-3, 10, -8.03, -7.97); raya(-3, 10, 7.97, 8.03); raya(-3.03, -2.97, -8, 8); raya(9.97, 10.03, -8, 8); raya(3.47, 3.53, -8, 8);
        for (let i = 0; i < 28; i++) {
          const a0 = TAU * i / 28, a1 = TAU * (i + 1) / 28, R0 = 1.77, R1 = 1.83, l = sombra(0, 1, 0), q = juntas.pos.length / 3;
          for (const [rr, a] of [[R0, a0], [R1, a0], [R1, a1], [R0, a1]]) { const P = E(3.5 + rr * Math.cos(a), rr * Math.sin(a), 0.006); juntas.pos.push(...P); juntas.col.push(cPintura.r * l, cPintura.g * l, cPintura.b * l); }
          juntas.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        }

        // ================= el edificio de aulas: corredor de columnas, pared con zócalo, puertas y ventanas, techo de lámina
        const UC = -15, UF = -18.5, UCOL = -12.35;
        cj(solido, UF, PU0, -PV, PV, 0, 0.15, cPiso.clone().multiplyScalar(0.95), { tope: cPiso.clone().multiplyScalar(1.04) });
        cj(muros, UF, UC, -PV, PV, 0.15, 3.95, cMuro);
        cj(solido, UC, UC + 0.05, -PV, PV, 0.15, 1.0, cZocalo);
        const hR = (u) => 4.35 + (u - (UF - 0.3)) / 6.9 * (3.5 - 4.35);
        const NB = 8, bayV = (k) => -PV + 30 * k / NB;
        for (let k = 0; k <= NB; k++) {
          const v = clamp(bayV(k), -PV + 0.2, PV - 0.2);
          cj(solido, UCOL - 0.2, UCOL + 0.2, v - 0.2, v + 0.2, 0.15, 0.55, cZocalo);
          cj(muros, UCOL - 0.15, UCOL + 0.15, v - 0.15, v + 0.15, 0.55, 3.3, cMuro);
        }
        cj(muros, UCOL - 0.2, UCOL + 0.2, -PV, PV, 3.25, hR(UCOL + 0.2) - 0.02, cMuro.clone().multiplyScalar(0.96));
        for (let k = 0; k < NB; k++) {
          const vc = (bayV(k) + bayV(k + 1)) / 2;
          if (k % 2 === 0) {     // la puerta de un aula: tablero, marco y su umbral
            cj(huecos, UC, UC + 0.04, vc - 0.55, vc + 0.55, 0.15, 2.3, cPuerta);
            for (const s of [-1, 1]) cj(solido, UC, UC + 0.08, vc + s * 0.55 - 0.06, vc + s * 0.55 + 0.06, 0.15, 2.38, cOscuro);
            cj(solido, UC, UC + 0.08, vc - 0.61, vc + 0.61, 2.3, 2.38, cOscuro);
            cj(solido, UC + 0.04, UC + 0.06, vc - 0.45, vc + 0.45, 1.1, 1.14, cOscuro);   // la chapa / travesaño
          }
          // la ventana (en todas las bahías, corrida a un lado si hay puerta): vidrio, marco, alféizar y barrotes
          const wv = k % 2 === 0 ? vc + 1.15 : vc, ww = k % 2 === 0 ? 0.5 : 0.95;
          const luzOn = noche && hz(k, 14) < 0.7;
          cj(luzOn ? focos : huecos, UC, UC + 0.03, wv - ww, wv + ww, 1.15, 2.35, luzOn ? cLuz.clone().multiplyScalar(0.55) : cVidrio);
          if (luzOn) brillos.push(E(UC + 0.6, wv, 1.7));
          cj(solido, UC, UC + 0.12, wv - ww - 0.06, wv + ww + 0.06, 1.08, 1.15, cRemate);
          for (let b = 0, nb = Math.round(ww * 2 / 0.16); b <= nb; b++) {
            const bv = wv - ww + 2 * ww * b / nb;
            barra(solido, E(UC + 0.08, bv, 1.15), E(UC + 0.08, bv, 2.35), 0.012 * M, cOscuro);
          }
          for (const h of [1.18, 2.32]) barra(solido, E(UC + 0.08, wv - ww, h), E(UC + 0.08, wv + ww, h), 0.016 * M, cOscuro);
          // el foco del corredor
          cj(solido, -13.75, -13.65, vc - 0.05, vc + 0.05, hR(-13.7) - 0.25, hR(-13.7) - 0.02, cOscuro);
          gema(noche ? focos : solido, ico1, E(-13.7, vc, hR(-13.7) - 0.33), 0.08, 0.09, 0.08, 0, noche ? cLuz : cMesa, noche ? 0.8 : 0.2);
          if (noche) brillos.push(E(-13.7, vc, hR(-13.7) - 0.4));
        }
        // el techo de lámina: la lámina inclinada, sus costillas, la fascia y la canaleta
        { const l = sombra(0, 1, 0), U0 = UF - 0.3, U1 = -11.9;
          for (let v = -PV - 0.3; v < PV + 0.3; v += 0.5) {
            const v1 = Math.min(PV + 0.3, v + 0.5), tono = cTecho.clone().multiplyScalar(0.92 + 0.12 * hz(Math.round(v * 2), 15));
            cara(techo, [E(U0, v, hR(U0)), E(U1, v, hR(U1)), E(U1, v1, hR(U1)), E(U0, v1, hR(U0))], tono);
            const vr = v + 0.25;
            for (const [a, b] of [[vr - 0.04, vr], [vr, vr + 0.04]]) cara(techo, [E(U0, a, hR(U0) + (a < vr ? 0 : 0.05)), E(U1, a, hR(U1) + (a < vr ? 0 : 0.05)), E(U1, b, hR(U1) + (b > vr ? 0 : 0.05)), E(U0, b, hR(U0) + (b > vr ? 0 : 0.05))], tono.clone().multiplyScalar(a < vr ? 1.1 : 0.85));
          }
          cara(techo, [E(U1, -PV - 0.3, hR(U1) - 0.12), E(U1, PV + 0.3, hR(U1) - 0.12), E(U1, PV + 0.3, hR(U1)), E(U1, -PV - 0.3, hR(U1))], cTecho.clone().multiplyScalar(0.8), [ux, 0, -uy]);
          cj(solido, U1 - 0.02, U1 + 0.16, -PV - 0.3, PV + 0.3, hR(U1) - 0.2, hR(U1) - 0.08, cMetal);
          for (const s of [-1, 1]) cara(techo, [E(U0, s * (PV + 0.3), hR(U0) - 0.1), E(U1, s * (PV + 0.3), hR(U1) - 0.1), E(U1, s * (PV + 0.3), hR(U1)), E(U0, s * (PV + 0.3), hR(U0))], cTecho.clone().multiplyScalar(0.75), [uy * s, 0, ux * s]);
          void l;
        }

        // ================= los muros de block a los lados (pilastras, remate, juntas) y la reja del frente con el portón abierto
        for (const s of [-1, 1]) {
          const v0 = s * PV - 0.1, v1 = s * PV + 0.1;
          for (let u = PU0; u < 12; u += 3) {
            const u1 = Math.min(12, u + 3), tono = cBlock.clone().multiplyScalar(0.92 + 0.12 * hz(Math.round(u) * 7 + s, 16));
            cj(muros, u, u1, v0, v1, 0, 2.4, tono);
            cj(solido, u - 0.18, u + 0.18, v0 - 0.08, v1 + 0.08, 0, 2.6, cRemate.clone().multiplyScalar(0.95));
            for (let h = 0.2; h < 2.4; h += 0.2) cara(juntas, [E(u, s * PV - s * 0.105, h - 0.01), E(u1, s * PV - s * 0.105, h - 0.01), E(u1, s * PV - s * 0.105, h + 0.01), E(u, s * PV - s * 0.105, h + 0.01)], cBlock.clone().multiplyScalar(0.72), [uy * -s, 0, ux * -s]);
          }
          cj(solido, PU0, 12, v0 - 0.05, v1 + 0.05, 2.4, 2.5, cRemate);
        }
        const GATE = 5;
        for (const s of [-1, 1]) {
          const va = s * GATE, vb = s * PV;
          cj(muros, 11.85, 12.15, Math.min(va, vb), Math.max(va, vb), 0, 0.55, cBlock);
          cj(solido, 11.8, 12.2, Math.min(va, vb) - 0.02, Math.max(va, vb) + 0.02, 0.55, 0.62, cRemate);
          for (let v = Math.min(va, vb); v <= Math.max(va, vb) + 0.01; v += 2.5) cj(solido, 11.82, 12.18, v - 0.18, v + 0.18, 0, 2.2, cRemate.clone().multiplyScalar(0.95));
          for (let v = Math.min(va, vb) + 0.15; v < Math.max(va, vb); v += 0.15) barra(solido, E(12, v, 0.62), E(12, v, 2.05), 0.012 * M, cOscuro);
          for (const h of [0.75, 1.95]) barra(solido, E(12, va, h), E(12, vb, h), 0.02 * M, cOscuro);
          // el pilar del portón, su hoja abierta hacia adentro y el farol
          cj(solido, 11.75, 12.25, va - 0.25, va + 0.25, 0, 2.7, cRemate);
          const vh = va - s * 0.3;
          for (let u = 9.7; u <= 11.75; u += 0.15) barra(solido, E(u, vh, 0.08), E(u, vh, 2.0), 0.012 * M, cOscuro);
          for (const h of [0.1, 1.05, 2.0]) barra(solido, E(9.65, vh, h), E(11.75, vh, h), 0.022 * M, cOscuro);
          barra(solido, E(12, va, 2.7), E(12, va, 3.1), 0.03 * M, cOscuro);
          cj(noche ? focos : solido, 11.88, 12.12, va - 0.12, va + 0.12, 3.1, 3.38, noche ? cLuz.clone().multiplyScalar(0.8) : cVidrio);
          cj(solido, 11.84, 12.16, va - 0.16, va + 0.16, 3.38, 3.44, cOscuro);
          if (noche) brillos.push(E(12, va, 3.25));
        }

        // ================= los árboles de sombra en su arriate (las copas se mecen) y la banca donde se espera
        const arboles = [];
        for (const [au, av, k] of [[6, -11.6, 0], [6.5, 11.8, 1]]) {
          cil(solido, au, av, 0, 0.45, 1.6, 20, cBlock.clone().multiplyScalar(1.05), null);
          cil(solido, au, av, 0.45, 0.5, 1.68, 20, cRemate, cTierra);
          cil(veg, au, av, 0.0, 0.47, 1.5, 20, cTierra, cTierra);
          const ht = 2.8 + 0.5 * hz(k, 17);
          cil(veg, au, av, 0.47, ht, 0.26, 12, cTronco, null);
          const copa = malla.nueva(), Pv = E(au, av, ht);
          for (let b = 0; b < 3; b++) {
            const a = TAU * (b / 3 + hz(b + k * 5, 18) * 0.2), rr = 1.3;
            barra(copa, Pv, E(au + rr * Math.cos(a), av + rr * Math.sin(a), ht + 1.4), 0.1 * M, cTronco);
          }
          for (let i = 0; i < 16; i++) {
            const a = TAU * hz(i + k * 40, 19), rr = 2.4 * Math.sqrt(hz(i + k * 40, 20)), hh = ht + 1.6 + 1.6 * hz(i + k * 40, 21);
            const sz = 1.1 + 0.8 * hz(i + k * 40, 22);
            gema(copa, ico1, E(au + rr * Math.cos(a), av + rr * Math.sin(a), hh), sz, sz * 0.72, sz, hz(i, 23) * 3,
              cCopa.clone().multiplyScalar(0.82 + 0.3 * hz(i + k * 40, 24)), 0.25);
          }
          const g = malla.geometria(copa); g.translate(-Pv[0], -Pv[1], -Pv[2]);
          const mat = malla.material(); mats.push(mat);
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 3; m.position.set(Pv[0], Pv[1], Pv[2]); scene.add(m);
          arboles.push({ m, f: hz(k, 25) * TAU, ax: [ux, -uy] });
        }
        const BV = PV - 1.1;
        cj(solido, -2.2, 2.2, BV - 0.22, BV + 0.22, 0.42, 0.47, cMadera, { tope: cMadera.clone().multiplyScalar(1.1) });
        for (const u of [-1.9, 0, 1.9]) cj(solido, u - 0.08, u + 0.08, BV - 0.18, BV + 0.18, 0, 0.42, cBlock);

        // ================= las mesas de votación: mesa plegable, padrón, papeletas, urna, mamparas y cajas
        const NM = clamp(p.mesas | 0, 1, 3), MV = mesasV(NM), transp = p.urna === "transparente";
        const UR = { du: 0.05, dv: -0.6, a: 0.19, b: 0.22, h0: 0.76, alto: 0.42 };   // la urna: media u, media v
        const HIN = UR.alto - 0.05;
        const cajas = [], urnas = [];
        const vidrio = { pos: [], idx: [] };
        MV.forEach((mv, m) => {
          const mu = MU;
          // la mesa: tablero, faldón y patas plegables en H
          cj(solido, mu - 0.42, mu + 0.42, mv - 1.05, mv + 1.05, 0.72, 0.76, cMesa.clone().multiplyScalar(0.85), { tope: cMesa });
          cj(solido, mu - 0.38, mu + 0.38, mv - 1.0, mv + 1.0, 0.66, 0.72, cMesa.clone().multiplyScalar(0.7));
          for (const sv of [-0.9, 0.9]) {
            for (const su of [-0.33, 0.33]) barra(solido, E(mu + su, mv + sv, 0), E(mu + su * 0.85, mv + sv, 0.68), 0.02 * M, cOscuro);
            barra(solido, E(mu - 0.33, mv + sv, 0.12), E(mu + 0.33, mv + sv, 0.12), 0.015 * M, cOscuro);
          }
          // el padrón abierto (dos hojas inclinadas), la pila de papeletas y dos lapiceros
          cj(papeles, mu - 0.3, mu - 0.02, mv + 0.18, mv + 0.62, 0.76, 0.79, cPapel.clone().multiplyScalar(0.92));
          cara(papeles, [E(mu - 0.28, mv + 0.2, 0.795), E(mu - 0.04, mv + 0.2, 0.795), E(mu - 0.04, mv + 0.4, 0.81), E(mu - 0.28, mv + 0.4, 0.81)], cPapel);
          cara(papeles, [E(mu - 0.28, mv + 0.4, 0.81), E(mu - 0.04, mv + 0.4, 0.81), E(mu - 0.04, mv + 0.6, 0.795), E(mu - 0.28, mv + 0.6, 0.795)], cPapel.clone().multiplyScalar(0.95));
          cj(voto, mu - 0.32, mu - 0.08, mv - 0.2, mv + 0.04, 0.76, 0.86, cPapel.clone().multiplyScalar(0.97), { tope: cPapel });
          barra(solido, E(mu + 0.1, mv + 0.25, 0.775), E(mu + 0.13, mv + 0.4, 0.775), 0.006 * M, cOscuro);
          barra(solido, E(mu + 0.12, mv - 0.05, 0.775), E(mu + 0.24, mv + 0.04, 0.775), 0.006 * M, cOscuro);
          // la urna: opaca (de cartón, con su tapa y la ranura) o transparente (aristas, tapa con ranura, caras de cristal)
          const uu = mu + UR.du, uv = mv + UR.dv, h1 = UR.h0 + UR.alto;
          if (!transp) {
            cj(voto, uu - UR.a, uu + UR.a, uv - UR.b, uv + UR.b, UR.h0, h1 - 0.03, cUrna.clone().multiplyScalar(0.95), { tope: cUrna });
            cj(voto, uu - UR.a - 0.015, uu + UR.a + 0.015, uv - UR.b - 0.015, uv + UR.b + 0.015, h1 - 0.04, h1, cUrna.clone().multiplyScalar(1.08));
          } else {
            const Tz = (a, b, h) => E(a, b, h);
            for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) barra(solido, E(uu + a * UR.a, uv + b * UR.b, UR.h0), E(uu + a * UR.a, uv + b * UR.b, h1 - 0.04), 0.01 * M, cOscuro);
            for (const h of [UR.h0 + 0.01]) {
              barra(solido, E(uu - UR.a, uv - UR.b, h), E(uu + UR.a, uv - UR.b, h), 0.01 * M, cOscuro); barra(solido, E(uu - UR.a, uv + UR.b, h), E(uu + UR.a, uv + UR.b, h), 0.01 * M, cOscuro);
              barra(solido, E(uu - UR.a, uv - UR.b, h), E(uu - UR.a, uv + UR.b, h), 0.01 * M, cOscuro); barra(solido, E(uu + UR.a, uv - UR.b, h), E(uu + UR.a, uv + UR.b, h), 0.01 * M, cOscuro);
            }
            cj(voto, uu - UR.a - 0.015, uu + UR.a + 0.015, uv - UR.b - 0.015, uv + UR.b + 0.015, h1 - 0.04, h1, cMetal.clone().lerp(cMesa, 0.5));
            const q0 = vidrio.pos.length / 3, tmp = { pos: [], col: [], idx: [] };
            caja(tmp, Tz, uu - UR.a + 0.004, uu + UR.a - 0.004, uv - UR.b + 0.004, uv + UR.b - 0.004, UR.h0 + 0.004, h1 - 0.04, cCristal, { sinTope: true });
            vidrio.pos.push(...tmp.pos); vidrio.idx.push(...tmp.idx.map((i) => i + q0));
          }
          cj(huecos, uu - 0.025, uu + 0.025, uv - 0.13, uv + 0.13, h1, h1 + 0.004, cHueco);
          urnas.push({ uu, uv });
          // las mamparas: mesita y biombo de cartón de tres hojas, abierto hacia quien vota (+u); la segunda, libre
          for (const dvm of [2.3, 3.55]) {
            const vm = mv + dvm, um = mu + 0.15;
            cj(solido, um - 0.25, um + 0.25, vm - 0.45, vm + 0.45, 0.7, 0.74, cMesa.clone().multiplyScalar(0.8), { tope: cMesa.clone().multiplyScalar(0.95) });
            for (const [a, b] of [[-0.2, -0.4], [-0.2, 0.4], [0.2, -0.4], [0.2, 0.4]]) barra(solido, E(um + a, vm + b, 0), E(um + a, vm + b, 0.7), 0.015 * M, cOscuro);
            const tc = cCarton.clone().multiplyScalar(0.95 + 0.1 * hz(m * 7 + Math.round(dvm), 26));
            cj(voto, um - 0.24, um - 0.22, vm - 0.44, vm + 0.44, 0.74, 1.38, tc);
            for (const s of [-1, 1]) cj(voto, um - 0.22, um + 0.2, vm + s * 0.44 - 0.01, vm + s * 0.44 + 0.01, 0.74, 1.38, tc.clone().multiplyScalar(0.9));
            barra(solido, E(um + 0.02, vm - 0.1, 0.75), E(um + 0.06, vm + 0.06, 0.75), 0.006 * M, cOscuro);
          }
          // las cajas de cartón con papeletas (la víspera), a un lado de la mesa
          for (let b = 0; b < 3; b++) {
            const bu = mu - 1.0 + (b === 2 ? 0.05 : 0), bv = mv - 1.65 + (b === 1 ? 0.62 : 0), h0 = b === 2 ? 0.42 : 0;
            const rot = (hz(m * 3 + b, 27) - 0.5) * 0.08;
            cj(solido, bu - 0.28 + rot, bu + 0.28 + rot, bv - 0.25, bv + 0.25, h0, h0 + 0.42, cCarton.clone().multiplyScalar(0.88 + 0.14 * hz(m * 3 + b, 28)), { tope: cCarton.clone().multiplyScalar(1.05) });
            cj(solido, bu - 0.28 + rot, bu + 0.28 + rot, bv - 0.03, bv + 0.03, h0 + 0.42, h0 + 0.425, cCarton.clone().multiplyScalar(0.7));
            cajas.push([bu, bv]);
          }
        });

        // ================= la sombra de contacto: rectángulos suaves bajo lo que se asienta en el piso
        const KS = ctx.CFG.sombra_contacto || (dia ? 0.4 : 0.22);
        const so = { pos: [], a: [], idx: [] };
        const sombraRect = (u0, u1, v0, v1, pad) => {
          const anillo = (d, al) => [[u0 - d, v0 - d], [u1 + d, v0 - d], [u1 + d, v1 + d], [u0 - d, v1 + d]].map(([u, v]) => ({ P: E(u, v, 0.012), a: al }));
          const I = anillo(0, 1), O = anillo(pad, 0), q = so.pos.length / 3;
          for (const x of I.concat(O)) { so.pos.push(...x.P); so.a.push(x.a); }
          so.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; so.idx.push(q + i, q + 4 + i, q + 4 + j, q + i, q + 4 + j, q + j); }
        };
        MV.forEach((mv) => { sombraRect(MU - 0.4, MU + 0.4, mv - 1.0, mv + 1.0, 0.5); for (const d of [2.3, 3.55]) sombraRect(MU - 0.08, MU + 0.38, mv + d - 0.42, mv + d + 0.42, 0.35); });
        for (const [bu, bv] of cajas) sombraRect(bu - 0.28, bu + 0.28, bv - 0.25, bv + 0.25, 0.25);
        sombraRect(-2.2, 2.2, BV - 0.22, BV + 0.22, 0.35);
        sombraRect(PU0, 12, PV - 0.12, PV - 0.1, 0.8); sombraRect(PU0, 12, -PV + 0.1, -PV + 0.12, 0.8);
        sombraRect(PU0, PU0 + 0.02, -PV, PV, 1.2);
        for (const [au, av] of [[6, -11.6], [6.5, 11.8]]) sombraRect(au - 1.4, au + 1.4, av - 1.4, av + 1.4, 3.2);
        const gS = new THREE.BufferGeometry();
        gS.setAttribute("position", new THREE.BufferAttribute(new Float32Array(so.pos), 3));
        gS.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(so.a), 1));
        gS.setIndex(so.idx);
        const mS = new THREE.Mesh(gS, new THREE.ShaderMaterial({ uniforms: { uK: { value: KS * 0.75 } }, transparent: true, depthWrite: false,
          polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
          vertexShader: "attribute float aA; varying float vA; void main(){ vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader: "uniform float uK; varying float vA; void main(){ float a = uK * vA * vA; gl_FragColor = vec4(0.0, 0.0, 0.0, a); }" }));
        mS.frustumCulled = false; mS.renderOrder = 4; scene.add(mS);

        // ================= las mallas fijas
        poner(suelo, { desfase: 2 }, 2);
        poner(juntas, { desfase: 3 }, 2);
        poner(muros, {}, 3);
        poner(techo, {}, 3);
        poner(solido, { desfase: 1 }, 3);
        poner(veg, {}, 3);
        poner(huecos, { desfase: 2 }, 3);
        poner(papeles, { desfase: 4 }, 4);
        const matVoto = poner(voto, { desfase: 1 }, 5); if (matVoto) vivos.push(matVoto);
        const matFoc = poner(focos, { desfase: 3 }, 4); if (matFoc) matFoc.uniforms.uBrillo.value = noche ? 1.7 : 1;

        // ---- el lleno de la urna (transparente): un bloque de papeletas que sube y unas papeletas sueltas encima
        const llenos = [];
        if (transp) {
          const accL = malla.nueva(), accT = malla.nueva();
          const Tl = (a, b, h) => T0(a, b, h);
          caja(accL, Tl, -UR.a + 0.02, UR.a - 0.02, -UR.b + 0.02, UR.b - 0.02, 0, 1, cPapel.clone().multiplyScalar(0.9), { tope: cPapel });
          for (let i = 0; i < 7; i++) {
            const a = (hz(i, 29) - 0.5) * 0.24, b = (hz(i, 30) - 0.5) * 0.3, rot = hz(i, 31) * TAU, ca = Math.cos(rot), sa = Math.sin(rot), tl = 0.012 + 0.02 * hz(i, 32);
            const P = [[-0.07, -0.045], [0.07, -0.045], [0.07, 0.045], [-0.07, 0.045]].map(([x, y], k) => T0(a + x * ca - y * sa, b + x * sa + y * ca, tl * (k < 2 ? 1 : -0.3)));
            cara(accT, P, cPapel.clone().multiplyScalar(0.94 + 0.08 * hz(i, 33)));
          }
          const matL = malla.material(); mats.push(matL); vivos.push(matL);
          const gL = malla.geometria(accL), gT = malla.geometria(accT);
          MV.forEach((mv, m) => {
            const { uu, uv } = urnas[m], B = E(uu, uv, UR.h0 + 0.005);
            const mL = new THREE.Mesh(gL, matL); mL.frustumCulled = false; mL.renderOrder = 5; mL.position.set(...B); scene.add(mL);
            const mT = new THREE.Mesh(gT, matL); mT.frustumCulled = false; mT.renderOrder = 5; scene.add(mT);
            llenos.push({ mL, mT, B });
          });
          const gV = new THREE.BufferGeometry();
          gV.setAttribute("position", new THREE.BufferAttribute(new Float32Array(vidrio.pos), 3)); gV.setIndex(vidrio.idx);
          const mV = new THREE.Mesh(gV, new THREE.ShaderMaterial({ uniforms: { cA: { value: cCristal.clone() }, uA: { value: oscuro ? 0.16 : 0.24 } },
            transparent: true, depthWrite: false, side: THREE.DoubleSide,
            vertexShader: "void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uA; void main(){ gl_FragColor = vec4(srgb(cA), uA); }" }));
          mV.frustumCulled = false; mV.renderOrder = 7; scene.add(mV);
        }
        const LL = clamp(+p.llenado, 0, 1), L0 = Math.min(0.08, LL);
        const nivel = (t) => L0 + (LL - L0) * s3((t - p.llenado_desde) / Math.max(0.1, p.llenado_dur));

        // ---- las papeletas que pasan de mano: la que el miembro entrega y la que entra en la urna (una de cada por mesa)
        const accP = malla.nueva(), accPv = malla.nueva();
        cara(accP, [T0(-0.1, -0.07, 0), T0(0.1, -0.07, 0), T0(0.1, 0.07, 0), T0(-0.1, 0.07, 0)], cPapel);
        cara(accPv, [T0(0, -0.1, -0.07), T0(0, 0.1, -0.07), T0(0, 0.1, 0.07), T0(0, -0.1, 0.07)], cPapel, T0(1, 0, 0));
        const gP = malla.geometria(accP), gPv = malla.geometria(accPv), matP = malla.material(); mats.push(matP); vivos.push(matP);
        matP.side = THREE.DoubleSide;
        const papeletas = MV.map(() => [gP, gPv].map((g) => { const m = new THREE.Mesh(g, matP); m.frustumCulled = false; m.renderOrder = 6; scene.add(m); return m; }));

        // ---- los focos de noche (puntos que tiemblan apenas)
        const uPx = { value: 1 }, uT = { value: 0 };
        if (brillos.length) {
          const g = new THREE.BufferGeometry(), pos = new Float32Array(brillos.length * 3), fa = new Float32Array(brillos.length);
          brillos.forEach((b, i) => { pos.set(b, i * 3); fa[i] = hz(i, 34); });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 1));
          const mB = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uTam: { value: 2.6 * M }, cA: { value: cLuz.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx, uTam, uT; attribute float aF; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uTam * uPx / max(1e-3, -mv.z), 1.5, 34.0); vA = 0.9 + 0.06 * sin(uT * 3.1 + aF * 40.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.5 * vA * exp(-r * r * 4.5); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          const mb = new THREE.Points(g, mB); mb.frustumCulled = false; mb.renderOrder = 9; scene.add(mb);
        }

        // ================= la gente: miembros de mesa sentados, la fila que avanza y dos que esperan en la banca
        const PG = 1.12;
        const miembros = [];
        MV.forEach((mv) => { for (const dv of [-0.55, 0.1, 0.75]) miembros.push([MU - 0.82, mv + dv]); });
        const flMie = ctx.flota("persona", miembros.length, { tamano: K * PG, orden: 6, semilla: (p.semilla * 11 + np * 5) % 997, pose: "sentado",
          color: (i, vars) => vars[Math.floor(hz(i, 35) * vars.length) % vars.length] });
        const flBan = ctx.flota("persona", 2, { tamano: K * PG, orden: 6, semilla: (p.semilla * 17 + np * 3 + 2) % 997, pose: { nombre: "sentado", banco: false },
          color: (i, vars) => vars[Math.floor(hz(i + 9, 36) * vars.length) % vars.length] });
        const NV = clamp(p.votantes | 0, 0, 20);
        const filas = [];
        let nInst = 0;
        if (NV > 0) {
          const base = Math.floor(NV / NM), resto = NV - base * NM;
          MV.forEach((mv, m) => {
            const Q = Math.min(14, base + (m < resto ? 1 : 0));
            if (Q <= 0) return;
            const slot = (i) => [MU + 2.4 + 0.8 * i + (hz(m * 50 + i, 37) - 0.5) * 0.12, mv - 0.2 + (hz(m * 50 + i, 38) - 0.5) * 0.2];
            const gv = clamp(mv - 0.2, -3.6, 3.6), go = clamp(mv - 2.3, -4.2, 4.2);
            const Xi = [13.4, gv], tail = slot(Q), midIn = [(Xi[0] + tail[0]) / 2, (Xi[1] + tail[1]) / 2 + 0.6];
            const e1 = [MU + 2.0, mv - 2.3], Xo = [13.4, go], e2 = [(e1[0] + Xo[0]) / 2, (e1[1] + Xo[1]) / 2 - 0.4];
            const st = { 0: [MU + 0.8, mv + 0.1], 1: [MU + 0.8, mv + 2.3], 2: [MU + 0.8, mv - 0.6], 3: e1, 4: e2, 5: Xo };
            const smin = -Q - 2, smax = 5, N = smax - smin + 1;
            const T = (s) => (s <= -Q - 3 ? Xi : s === -Q - 2 ? midIn : s === -Q - 1 ? tail : s < 0 ? slot(-s - 1) : st[s]);
            filas.push({ m, mv, Q, T, smin, smax, N, i0: nInst, fase: hz(m, 39) });
            nInst += N;
          });
        }
        const poseV = new Array(nInst).fill("de_pie");
        const flVot = nInst ? ctx.flota("persona", nInst, { tamano: K * PG, orden: 6, semilla: (p.semilla * 13 + np * 7) % 991, pose: (i) => poseV[i],
          color: (i, vars) => vars[Math.floor(hz(i, 40) * vars.length) % vars.length] }) : null;

        return { id: p.id, M, K, W2, D2, E, T0, mats, vivos, uPx, uT, arboles, miembros, flMie, flBan, BV, filas, flVot, poseV, papeletas, llenos, nivel, HIN, UR, MV, s3 };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo && !(m.uniforms.uBrillo.value > 1.5)) m.uniforms.uBrillo.value = 1 + 0.25 * kb;
        for (const m of s.vivos) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.6 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        // las copas se mecen (un vaivén lento, puro de t)
        for (const a of s.arboles) {
          const w = 0.018 * Math.sin(TAU * t / 5.3 + a.f) + 0.008 * Math.sin(TAU * t / 2.1 + a.f * 2);
          a.m.rotation.set(w * a.ax[1], 0, w * a.ax[0]);
        }
        // los miembros de mesa, sentados mirando al frente (+u); los de la banca, mirando al patio
        s.miembros.forEach(([u, v], i) => { const [x, y] = s.W2(u, v), [dx, dy] = s.D2(1, 0); s.flMie.poner(i, x, y, dx, dy, 1, 0, 0); });
        s.flMie.listo();
        [-0.6, 0.6].forEach((u, i) => { const [x, y] = s.W2(u, s.BV), [dx, dy] = s.D2(0, -1); s.flBan.poner(i, x, y, dx, dy, 1, 0, 0); });
        s.flBan.listo();
        // el lleno de las urnas
        const lv = s.nivel(t);
        for (const L of s.llenos) {
          const hh = Math.max(0.004, lv * s.HIN);
          L.mL.scale.set(1, hh, 1);
          L.mT.position.set(L.B[0], L.B[1] + hh * s.M, L.B[2]); L.mT.visible = lv > 0.02;
        }
        for (const pp of s.papeletas) for (const m of pp) m.visible = false;
        if (!s.flVot) continue;
        // la fila: el votante j está en la etapa (n − j); cada etapa tiene su puesto, y el paso de una a otra es suave
        for (const F of s.filas) {
          const tt = t / PER + F.fase, n = Math.floor(tt), f = tt - n;
          for (let i = 0; i < F.N; i++) {
            const j = n - F.smax + ((((i - (n - F.smax)) % F.N) + F.N) % F.N), e = n - j;
            const A = F.T(e - 1), B = F.T(e), cont = e <= -F.Q - 1 || e >= 3;
            const q = cont ? f : s.s3(f / 0.42), u = A[0] + (B[0] - A[0]) * q, v = A[1] + (B[1] - A[1]) * q;
            const d = Math.hypot(B[0] - A[0], B[1] - A[1]), anda = d > 0.02 && (cont || f < 0.42);
            const vel = anda ? (cont ? d / PER : 1.5 * d / (0.42 * PER)) : 0;
            const [du, dv] = anda ? [(B[0] - A[0]) / d, (B[1] - A[1]) / d] : [-1, 0];
            s.poseV[F.i0 + i] = anda ? "caminar" : e === 1 ? { nombre: "clasificar", mesa: 0.74 } : e === 0 || e === 2 ? "atender" : "de_pie";
            const k = e === F.smin ? s.s3(f / 0.2) : e === F.smax ? 1 - s.s3((f - 0.8) / 0.2) : 1;
            const [x, y] = s.W2(u, v), [dx, dy] = s.D2(du, dv);
            s.flVot.poner(F.i0 + i, x, y, dx, dy, k, 0, vel);
          }
          // la papeleta que el miembro entrega (etapa 0) y la que entra por la ranura (etapa 2)
          const [pE, pD] = s.papeletas[F.m], U = s.UR, uu = MU + U.du, uv = F.mv + U.dv, top = U.h0 + U.alto;
          if (f > 0.5 && f < 0.97) {
            const q = s.s3((f - 0.5) / 0.25), P = s.E(MU - 0.3 + 1.0 * q, F.mv + 0.1, 0.8 + 0.25 * q + 0.12 * Math.sin(Math.PI * q));
            pE.position.set(...P); pE.visible = true;
          }
          if (f > 0.48 && f < 0.8) {
            const q = s.s3((f - 0.48) / 0.2), baja = s.s3((f - 0.68) / 0.12);
            const P = s.E(MU + 0.5 + (uu - MU - 0.5) * q, uv, 1.12 + (top + 0.08 - 1.12) * q - 0.15 * baja);
            pD.position.set(...P); pD.visible = true;
          }
        }
        s.flVot.listo();
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
