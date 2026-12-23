// Pieza «fiestapatronal» (ficha: fiestapatronal.json; reglas: scripts/maqueta_tipos/fiestapatronal.py): la plaza genérica de
// un pueblo del altiplano hoy, en su fiesta patronal. Genérica: no es la plaza de ningún pueblo real; la iglesia neutra (sin
// color ni fachada concreta), los vecinos sin traje de un pueblo, los puestos sin comida ni juego concreto, sin texto.
// Centrada en `lugar` (el centro de la plaza) y orientada por `rumbo` (u: de la iglesia hacia el frente; v: a su izquierda). METROS.
// - LA PLAZA: tierra apisonada con andadores de losa, bordillo, la calle, casas bajas de teja en tres lados, árboles, puestos
//   de feria con toldo (`puestos`) y, frente a la iglesia, el edificio municipal con portal y torre con reloj (`municipal`).
// - LA IGLESIA (−u): nave con contrafuertes, fachada con pilastras, frontón y espadaña, la puerta abierta; el atrio de losa con
//   su barda y el arco de entrada.
// - LA PROCESIÓN (fase «procesion»): las andas (tablero, faldón en el acento, varas, flores, faroles y la imagen genérica del
//   santo) salen por la puerta a hombros de `cargadores`, cruzan el atrio y avanzan por el andador central (RUTA); delante,
//   quien lleva el incensario con su humo; detrás, los devotos; en el cielo, cohetes sueltos mientras avanza.
// - LA GENTE (personajes genéricos de la biblioteca, kit «gente»): dos vallas a los lados del andador que se vuelven a mirar
//   la imagen cuando pasa, grupos que conversan por la plaza y el atrio, niños que corren y quien atiende cada puesto.
// La fase manda: ctx.fase(id, "procesion") si un evento la escribe (> 0); si no, el parámetro `procesion`.
// De noche (ES.noche): ventanas, puerta de la iglesia, reloj, focos de los puestos y faroles de las andas encendidos.
// Publica MAQ.FIESTAPATRONAL = {RUTA, S0, enRuta(s), piezas: {id: {estado() → {procesion, s, u, v, du, dv}}}}.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const BASE = 0.06, PLAZA = 30, PISO = { u0: -72, u1: 62, v0: -62, v1: 62 };
  const TEMPLO = { u: -40, largo: 24, ancho: 8, alto: 10, frente: 14 };
  const ATRIO = { u0: -40, u1: -31, v: 15, puerta: 3.2 };
  const RUTA = [[-58, 0], [-31, 0], [16, 0], [22, 6], [22, 20]];
  const S0 = 14, H_VARA = 1.47;
  const LR = [0]; for (let i = 1; i < RUTA.length; i++) LR.push(LR[i - 1] + Math.hypot(RUTA[i][0] - RUTA[i - 1][0], RUTA[i][1] - RUTA[i - 1][1]));
  const LT = LR[LR.length - 1];
  const enRuta = (s) => {
    const q = Math.min(LT, Math.max(0, s));
    let i = 0; while (i < RUTA.length - 2 && q > LR[i + 1]) i++;
    const f = (q - LR[i]) / ((LR[i + 1] - LR[i]) || 1), A = RUTA[i], B = RUTA[i + 1], l = LR[i + 1] - LR[i] || 1;
    return { u: A[0] + (B[0] - A[0]) * f, v: A[1] + (B[1] - A[1]) * f, du: (B[0] - A[0]) / l, dv: (B[1] - A[1]) / l };
  };
  const sDe = (pr) => S0 + Math.min(1, Math.max(0, pr)) * (LT - S0);
  const distRuta = (u, v) => {
    let d = 1e9;
    for (let i = 0; i < RUTA.length - 1; i++) {
      const A = RUTA[i], B = RUTA[i + 1], ex = B[0] - A[0], ey = B[1] - A[1], l2 = ex * ex + ey * ey || 1;
      const f = Math.min(1, Math.max(0, ((u - A[0]) * ex + (v - A[1]) * ey) / l2));
      d = Math.min(d, Math.hypot(u - A[0] - ex * f, v - A[1] - ey * f));
    }
    return d;
  };
  MAQ.FIESTAPATRONAL = { RUTA, S0, enRuta, piezas: {} };

  MAQ.PIEZAS.fiestapatronal = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const ico1 = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      // ---- los tonos (todos del estilo)
      const cTierra = lin(COL.tierra_media).lerp(tonos.arena, 0.5).multiplyScalar(oscuro ? 1 : 0.95);
      const cLosa = tonos.pavimento.clone().lerp(tonos.arena, 0.3);
      const cCalle = tonos.calle.clone().lerp(tonos.asfalto, 0.25);
      const cBordillo = tonos.borde.clone().lerp(tonos.muro, 0.5);
      const cMuro = tonos.muro.clone(), cZocalo = tonos.muro.clone().lerp(tonos.asfalto, 0.45);
      const cTeja = tonos.techo.clone().lerp(tonos.mal, 0.12);
      const cCal = lin(COL.costa).lerp(tonos.muro, 0.35);
      const cMadera = lin(COL.tierra_alta).lerp(tonos.linea, oscuro ? 0.15 : 0.45);
      const cMaderaC = lin(COL.tierra_alta).lerp(tonos.arena, 0.4).multiplyScalar(oscuro ? 1 : 0.9);
      const cPalo = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : lin(COL.tierra_alta).lerp(tonos.linea, 0.55);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.15).multiplyScalar(oscuro ? 1.45 : 0.85);
      const cVidrio = tonos.asfalto.clone().multiplyScalar(0.45), cLuz = lin(COL.luces);
      const cPuerta = cMadera.clone().multiplyScalar(0.7);
      const cOscuro = tonos.linea.clone().lerp(tonos.asfalto, 0.3).multiplyScalar(oscuro ? 1.2 : 0.4);
      const cPiel = lin(COL.tierra_alta).lerp(tonos.arena, 0.25).multiplyScalar(0.85);
      const cAcento = tonos.acento.clone(), cDorado = lin(COL.luces).lerp(tonos.arena, 0.45);
      const cHumo = tonos.muro.clone().lerp(lin(COL.luces), 0.35).lerp(tonos.arena, 0.15).multiplyScalar(oscuro ? 0.9 : 1.15);
      const LONAS = [tonos.bien, tonos.medio, tonos.secundario, tonos.mal, lin(COL.costa)].map((x) => x.clone().multiplyScalar(oscuro ? 1 : 0.92));

      // ---- caras con la luz horneada (4 puntos; ref = hacia dónde es «afuera»; sin ref, hacia arriba)
      const cara = (acc, P, col, ref, kl) => {
        const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
        if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const l = kl !== undefined ? kl : sombra(nx, ny, nz), q = acc.pos.length / 3;
        for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
        acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
      };
      const tubo = (acc, A, B, r, seg, col, r2) => {
        const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
        let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
        const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
        const rb = r2 === undefined ? r : r2;
        const o = (t, rr) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
        for (let i = 0; i < seg; i++) {
          const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg;
          cara(acc, [S(A, o(t0, r)), S(A, o(t1, r)), S(B, o(t1, rb)), S(B, o(t0, rb))], col, o((t0 + t1) / 2, 1));
        }
      };
      const gema = (acc, P, rx, ry, rz, rot, col) => {
        const cr = Math.cos(rot), sr = Math.sin(rot), cc = new THREE.Color();
        for (let i = 0; i < ico1.length; i += 9) {
          const v = [];
          for (let j = 0; j < 9; j += 3) { const x = ico1[i + j] * rx, y = ico1[i + j + 1] * ry, z = ico1[i + j + 2] * rz; v.push([P[0] + x * cr - z * sr, P[1] + y, P[2] + x * sr + z * cr]); }
          const e1 = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1;
          cc.copy(col).multiplyScalar(0.1 + 0.9 * sombra(nx / n, Math.abs(ny / n), nz / n));
          const q = acc.pos.length / 3;
          for (const w of v) { acc.pos.push(w[0], w[1], w[2]); acc.col.push(cc.r, cc.g, cc.b); }
          acc.idx.push(q, q + 1, q + 2);
        }
      };

      return piezas.map((p, np) => {
        const M = metros(1);
        const r = (p.rumbo || 0) * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = (p.semilla | 0) * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const D2 = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.suelo(x, y) + (h + BASE) * M, -y]; };
        const ref = (du, dv, dh) => { const [a, b] = D2(du, dv); return [a, dh || 0, -b]; };
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        const caja = (acc, cu, cv, hu, hv, h0, h1, col, colTapa) => {
          const P = (du, dv, h) => E(cu + du, cv + dv, h);
          cara(acc, [P(-hu, -hv, h1), P(hu, -hv, h1), P(hu, hv, h1), P(-hu, hv, h1)], colTapa || col, null);
          cara(acc, [P(hu, -hv, h0), P(hu, hv, h0), P(hu, hv, h1), P(hu, -hv, h1)], col, ref(1, 0));
          cara(acc, [P(-hu, -hv, h0), P(-hu, hv, h0), P(-hu, hv, h1), P(-hu, -hv, h1)], col, ref(-1, 0));
          cara(acc, [P(-hu, hv, h0), P(hu, hv, h0), P(hu, hv, h1), P(-hu, hv, h1)], col, ref(0, 1));
          cara(acc, [P(-hu, -hv, h0), P(hu, -hv, h0), P(hu, -hv, h1), P(-hu, -hv, h1)], col, ref(0, -1));
        };
        const suelo = malla.nueva(), rayas = malla.nueva(), solido = malla.nueva(), templo = malla.nueva(), veg = malla.nueva(), ventanas = malla.nueva(), lonas = malla.nueva(), focos = malla.nueva();
        const c = new THREE.Color();

        // ================= el piso: la plaza (tierra con andadores de losa), la calle y el atrio
        {
          const CS = 2, Nu = Math.round((PISO.u1 - PISO.u0) / CS), Nv = Math.round((PISO.v1 - PISO.v0) / CS), lS = sombra(0, 1, 0), q0 = suelo.pos.length / 3;
          for (let i = 0; i <= Nu; i++) for (let j = 0; j <= Nv; j++) {
            const u = PISO.u0 + i * CS, v = PISO.v0 + j * CS, n1 = hz(i * 977 + j, 3);
            const dentro = Math.abs(u) <= PLAZA && Math.abs(v) <= PLAZA;
            const andador = dentro && (Math.abs(v) < 3.2 || Math.abs(u) < 3 || Math.abs(Math.abs(u) - PLAZA + 2) < 2 || Math.abs(Math.abs(v) - PLAZA + 2) < 2);
            if (!dentro) c.copy(cCalle); else c.copy(andador ? cLosa : cTierra);
            c.multiplyScalar(0.92 + 0.12 * n1);
            const P = E(u, v, 0); suelo.pos.push(...P); suelo.col.push(c.r * lS, c.g * lS, c.b * lS);
          }
          for (let i = 0; i < Nu; i++) for (let j = 0; j < Nv; j++) {
            const a = q0 + i * (Nv + 1) + j, b = a + 1, d = a + Nv + 1, e = d + 1;
            suelo.idx.push(a, d, b, b, d, e);
          }
          for (const [u0, v0, u1, v1] of [[-PLAZA, -PLAZA, PLAZA, -PLAZA], [PLAZA, -PLAZA, PLAZA, PLAZA], [PLAZA, PLAZA, -PLAZA, PLAZA], [-PLAZA, PLAZA, -PLAZA, -PLAZA]]) {
            caja(solido, (u0 + u1) / 2, (v0 + v1) / 2, Math.abs(u1 - u0) / 2 + (u0 === u1 ? 0.15 : 0), Math.abs(v1 - v0) / 2 + (v0 === v1 ? 0.15 : 0), 0, 0.16, cBordillo);
          }
          for (let k = -PLAZA + 1; k < PLAZA; k += 1.5) for (const s of [-1, 1]) {
            cara(rayas, [E(k, s * 3.2, 0.02), E(k + 0.05, s * 3.2, 0.02), E(k + 0.05, s * 3.1, 0.02), E(k, s * 3.1, 0.02)], cZocalo, null);
          }
          // el atrio: losa un poco alzada, barda baja con su remate y el arco de entrada sobre el andador
          const A = ATRIO, au = (A.u0 + A.u1) / 2, ah = (A.u1 - A.u0) / 2;
          caja(solido, au, 0, ah, A.v, 0, 0.12, cLosa.clone().lerp(cCal, 0.25));
          for (let k = A.u0 + 1; k < A.u1; k += 1.4) cara(rayas, [E(k, -A.v, 0.14), E(k + 0.05, -A.v, 0.14), E(k + 0.05, A.v, 0.14), E(k, A.v, 0.14)], cZocalo, null);
          for (const s of [-1, 1]) {
            caja(templo, au, s * A.v, ah, 0.25, 0, 1.15, cCal.clone().multiplyScalar(0.94), cCal);
            caja(templo, au, s * A.v, ah + 0.1, 0.33, 1.15, 1.3, cCal.clone().multiplyScalar(0.86));
            const vm = (A.v + A.puerta) / 2, vh = (A.v - A.puerta) / 2;
            caja(templo, A.u1, s * vm, 0.25, vh, 0, 1.15, cCal.clone().multiplyScalar(0.94), cCal);
            caja(templo, A.u1, s * vm, 0.33, vh + 0.1, 1.15, 1.3, cCal.clone().multiplyScalar(0.86));
            caja(templo, A.u1, s * A.puerta, 0.45, 0.45, 0, 3.4, cCal);
            caja(templo, A.u1, s * A.puerta, 0.55, 0.55, 3.4, 3.6, cCal.clone().multiplyScalar(0.88));
          }
          caja(templo, A.u1, 0, 0.4, A.puerta + 0.45, 3.6, 4.2, cCal.clone().multiplyScalar(0.95));
          caja(templo, A.u1, 0, 0.5, A.puerta + 0.6, 4.2, 4.4, cCal.clone().multiplyScalar(0.85));
          caja(templo, A.u1, 0, 0.35, 1.2, 4.4, 5.0, cCal);
        }

        // ================= las casas bajas en tres lados (no el de la iglesia; del frente, libre el edificio municipal)
        {
          const casas = [];
          const lado = (eje, s, fila) => {
            const d0 = PLAZA + 6 + fila * 11, lim = PLAZA + 4 + fila * 2;
            let a = -lim - 2 * fila, k = 0;
            while (a < lim) {
              const kk = eje * 100 + s * 50 + fila * 500 + k;
              const ancho = 6 + 4 * hz(kk, 1), fondo = 7 + 2 * hz(kk, 2), alto = 3.2 + 0.9 * hz(kk, 3) + 0.6 * fila, mid = a + ancho / 2;
              const libre = (eje === 1 && s < 0 && Math.abs(mid) < ATRIO.v + 2 + ancho / 2) || (eje === 1 && s > 0 && p.municipal && Math.abs(mid) < 12.5 + ancho / 2);
              if (!libre) casas.push(eje === 0 ? { cu: mid, cv: s * (d0 + fondo / 2), hu: ancho / 2, hv: fondo / 2, h: alto, frente: [0, -s], k: kk }
                : { cu: s * (d0 + fondo / 2), cv: mid, hu: fondo / 2, hv: ancho / 2, h: alto, frente: [-s, 0], k: kk });
              a += ancho + 0.25 + (fila ? 1.5 * hz(kk, 4) : 0); k++;
            }
          };
          for (const fila of [0, 1]) { lado(0, 1, fila); lado(0, -1, fila); lado(1, 1, fila); if (fila === 0) lado(1, -1, 0); }
          for (const cs of casas) {
            const { cu, cv, hu, hv, h, frente, k } = cs, P = (du, dv, hh) => E(cu + du, cv + dv, hh);
            const tono = cMuro.clone().lerp(cCal, 0.3 * hz(k, 5)).multiplyScalar(0.88 + 0.14 * hz(k, 6));
            caja(solido, cu, cv, hu, hv, 0, h, tono);
            caja(solido, cu, cv, hu + 0.03, hv + 0.03, 0, 0.7, cZocalo.clone().lerp(tonos.mal, 0.25 * hz(k, 7)));
            const alongU = frente[0] === 0, cum = h + (alongU ? hv : hu) * 0.5, al = 0.5;
            if (alongU) {
              for (const sg of [-1, 1]) cara(solido, [P(-hu - al, sg * (hv + al), h - 0.25), P(hu + al, sg * (hv + al), h - 0.25), P(hu + al, 0, cum), P(-hu - al, 0, cum)], cTeja.clone().multiplyScalar(sg > 0 ? 1 : 0.82), ref(0, sg, 1));
              for (const sg of [-1, 1]) cara(solido, [P(sg * hu, -hv, h), P(sg * hu, hv, h), P(sg * hu, 0, cum), P(sg * hu, 0, cum)], tono, ref(sg, 0));
            } else {
              for (const sg of [-1, 1]) cara(solido, [P(sg * (hu + al), -hv - al, h - 0.25), P(sg * (hu + al), hv + al, h - 0.25), P(0, hv + al, cum), P(0, -hv - al, cum)], cTeja.clone().multiplyScalar(sg > 0 ? 1 : 0.82), ref(sg, 0, 1));
              for (const sg of [-1, 1]) cara(solido, [P(-hu, sg * hv, h), P(hu, sg * hv, h), P(0, sg * hv, cum), P(0, sg * hv, cum)], tono, ref(0, sg));
            }
            const [fu, fv] = frente, ancho = alongU ? hu : hv, fd = (alongU ? hv : hu) + 0.03;
            const pt = (s, hh) => alongU ? P(s, fv * fd, hh) : P(fu * fd, s, hh);
            const R = ref(fu, fv);
            const hueco = (acc, s0, s1, h0, h1, col, kl) => cara(acc, [pt(s0, h0), pt(s1, h0), pt(s1, h1), pt(s0, h1)], col, R, kl);
            const sp = (hz(k, 8) - 0.5) * ancho * 0.6;
            hueco(solido, sp - 0.6, sp + 0.6, 0, 2.2, cPuerta);
            const qv = ventanas.pos.length / 3;
            for (const s of [-1, 1]) {
              const wc = sp + s * Math.min(ancho * 0.55, 2.4); if (Math.abs(wc) > ancho - 0.7) continue;
              const on = !noche || hz(k * 3 + s, 9) < 0.75;
              hueco(ventanas, wc - 0.55, wc + 0.55, 1.1, 2.1, noche && on ? cLuz : cVidrio, 1);
              hueco(solido, wc - 0.65, wc + 0.65, 1.0, 1.1, cCal);
            }
            if (noche) malla.marcarLuz(ventanas, qv, 1);
          }
        }

        // ================= la iglesia (−u): nave, contrafuertes, fachada neutra con frontón y espadaña, la puerta abierta
        {
          const T = TEMPLO, uf = T.u, ub = T.u - T.largo, tono = cCal.clone(), tono2 = cCal.clone().multiplyScalar(0.88);
          caja(templo, (uf + ub) / 2, 0, T.largo / 2, T.ancho, 0, T.alto, tono2);
          caja(templo, (uf + ub) / 2, 0, T.largo / 2 + 0.05, T.ancho + 0.05, 0, 0.9, cZocalo.clone().lerp(cCal, 0.4));
          const P = (u, v, h) => E(u, v, h), cum = T.alto + T.ancho * 0.45;
          for (const sg of [-1, 1]) cara(templo, [P(ub - 0.4, sg * (T.ancho + 0.5), T.alto - 0.2), P(uf, sg * (T.ancho + 0.5), T.alto - 0.2), P(uf, 0, cum), P(ub - 0.4, 0, cum)], cTeja.clone().multiplyScalar(sg > 0 ? 1 : 0.8), ref(0, sg, 1));
          cara(templo, [P(ub, -T.ancho, T.alto), P(ub, T.ancho, T.alto), P(ub, 0, cum), P(ub, 0, cum)], tono2, ref(-1, 0));
          for (let u = ub + 3; u < uf - 1; u += 5) for (const sg of [-1, 1]) caja(templo, u, sg * (T.ancho + 0.45), 0.5, 0.45, 0, T.alto - 1.5, tono2.clone().multiplyScalar(0.95));
          caja(templo, uf + 0.5, 0, 0.6, T.ancho + 1.2, 0, T.frente, tono);
          for (const sv of [-1, -0.42, 0.42, 1]) caja(templo, uf + 1.15, sv * (T.ancho + 0.6), 0.18, 0.45, 0.45, T.frente, tono.clone().multiplyScalar(0.94));
          caja(templo, uf + 1.2, 0, 0.3, T.ancho + 1.5, T.frente * 0.55, T.frente * 0.55 + 0.35, tono.clone().multiplyScalar(0.9));
          caja(templo, uf + 1.2, 0, 0.3, T.ancho + 1.5, T.frente, T.frente + 0.35, tono.clone().multiplyScalar(0.9));
          const fr = T.frente + 0.35, cf = fr + 3.2;
          cara(templo, [P(uf + 1.1, -T.ancho - 1.2, fr), P(uf + 1.1, T.ancho + 1.2, fr), P(uf + 1.1, 0, cf), P(uf + 1.1, 0, cf)], tono, ref(1, 0));
          cara(templo, [P(uf - 0.1, -T.ancho - 1.2, fr), P(uf - 0.1, T.ancho + 1.2, fr), P(uf - 0.1, 0, cf), P(uf - 0.1, 0, cf)], tono2, ref(-1, 0));
          for (const sg of [-1, 1]) cara(templo, [P(uf - 0.1, sg * (T.ancho + 1.2), fr), P(uf + 1.1, sg * (T.ancho + 1.2), fr), P(uf + 1.1, 0, cf), P(uf - 0.1, 0, cf)], tono.clone().multiplyScalar(0.9), ref(0, sg, 1));
          const ue = uf + 0.5;
          caja(templo, ue, 0, 0.35, 2.4, cf - 0.6, cf + 0.6, tono);
          for (const sv of [-2.1, 0, 2.1]) caja(templo, ue, sv, 0.35, 0.3, cf + 0.6, cf + 2.6, tono);
          caja(templo, ue, 0, 0.4, 2.6, cf + 2.6, cf + 3.0, tono.clone().multiplyScalar(0.9));
          for (const sv of [-1.05, 1.05]) gema(templo, E(ue, sv, cf + 1.35), 0.3 * M, 0.38 * M, 0.3 * M, 0, cOscuro);
          // la puerta abierta (el hueco por donde sale la imagen), su arco y la ventana del coro
          const uq = uf + 1.13, qv = ventanas.pos.length / 3;
          caja(templo, uf + 1.15, -2.25, 0.12, 0.25, 0.45, 5.6, tono.clone().multiplyScalar(0.84));
          caja(templo, uf + 1.15, 2.25, 0.12, 0.25, 0.45, 5.6, tono.clone().multiplyScalar(0.84));
          cara(ventanas, [P(uq, -2.0, 0.12), P(uq, 2.0, 0.12), P(uq, 2.0, 4.8), P(uq, -2.0, 4.8)], noche ? cLuz : cOscuro, ref(1, 0), 1);
          cara(ventanas, [P(uq, -2.0, 4.8), P(uq, 2.0, 4.8), P(uq, 1.0, 5.7), P(uq, -1.0, 5.7)], noche ? cLuz : cOscuro, ref(1, 0), 1);
          cara(ventanas, [P(uq + 0.01, -0.8, 8.6), P(uq + 0.01, 0.8, 8.6), P(uq + 0.01, 0.8, 10.2), P(uq + 0.01, -0.8, 10.2)], noche ? cLuz : cVidrio, ref(1, 0), 1);
          for (let u = ub + 5.5; u < uf - 2; u += 5) for (const sg of [-1, 1]) cara(ventanas, [P(u - 0.6, sg * (T.ancho + 0.02), 5.5), P(u + 0.6, sg * (T.ancho + 0.02), 5.5), P(u + 0.6, sg * (T.ancho + 0.02), 7.6), P(u - 0.6, sg * (T.ancho + 0.02), 7.6)], noche ? cLuz : cVidrio, ref(0, sg), 1);
          if (noche) malla.marcarLuz(ventanas, qv, 1);
        }

        // ================= el edificio municipal (+u): dos plantas, portal de columnas, torre con reloj sin números
        if (p.municipal) {
          const u0 = PLAZA + 6, hu = 5, hv = 12, alto = 8, tono = cMuro.clone().lerp(cCal, 0.55), tono2 = tono.clone().multiplyScalar(0.9);
          caja(solido, u0 + hu, 0, hu, hv, 0, alto, tono2, tono2);
          caja(solido, u0 + hu, 0, hu + 0.05, hv + 0.05, 0, 0.6, cZocalo);
          caja(solido, u0 + hu, 0, hu + 0.25, hv + 0.25, alto, alto + 0.4, tono.clone().multiplyScalar(0.85));
          caja(solido, u0 - 1.4, 0, 1.6, hv, 3.7, 4.05, tono);                                     // la losa del portal
          for (let v = -hv + 0.4; v <= hv - 0.3; v += 2.4) tubo(solido, E(u0 - 2.7, v, 0), E(u0 - 2.7, v, 3.7), 0.22 * M, 12, tono);
          caja(solido, u0 - 1.4, 0, 1.6, hv, 0, 0.1, cLosa);
          const P = (u, v, h) => E(u, v, h), qv = ventanas.pos.length / 3;
          for (let v = -hv + 1.6; v < hv - 0.8; v += 2.4) {
            cara(ventanas, [P(u0 - 0.02, v - 0.6, 0.3), P(u0 - 0.02, v + 0.6, 0.3), P(u0 - 0.02, v + 0.6, 2.9), P(u0 - 0.02, v - 0.6, 2.9)], noche ? cLuz : cPuerta, ref(-1, 0), 1);
            cara(ventanas, [P(u0 - 0.02, v - 0.55, 5.0), P(u0 - 0.02, v + 0.55, 5.0), P(u0 - 0.02, v + 0.55, 6.9), P(u0 - 0.02, v - 0.55, 6.9)], noche && hz(v * 7, 61) < 0.7 ? cLuz : cVidrio, ref(-1, 0), 1);
          }
          // la torre del reloj
          const tu = u0 + 2.3, th = 15.5;
          caja(solido, tu, 0, 2.3, 2.3, alto, th, tono);
          caja(solido, tu, 0, 2.5, 2.5, th, th + 0.35, tono.clone().multiplyScalar(0.85));
          for (const [a, b, d] of [[[-1, -1], [1, -1], [0, -1]], [[1, -1], [1, 1], [1, 0]], [[1, 1], [-1, 1], [0, 1]], [[-1, 1], [-1, -1], [-1, 0]]]) {
            cara(solido, [P(tu + a[0] * 2.6, a[1] * 2.6, th + 0.35), P(tu + b[0] * 2.6, b[1] * 2.6, th + 0.35), P(tu, 0, th + 3.2), P(tu, 0, th + 3.2)], cTeja.clone().multiplyScalar(d[0] + d[1] > 0 ? 0.85 : 1), ref(d[0], d[1], 1));
          }
          const ur = tu - 2.32, hr = 12.6, R = 1.15, qr = ventanas.pos.length / 3;
          for (let i = 0; i < 20; i++) {
            const a0 = TAU * i / 20, a1 = TAU * (i + 1) / 20;
            cara(ventanas, [P(ur, 0, hr), P(ur, 0, hr), P(ur, R * Math.cos(a1), hr + R * Math.sin(a1)), P(ur, R * Math.cos(a0), hr + R * Math.sin(a0))], noche ? cLuz : cCal.clone().lerp(cLuz, 0.25), ref(-1, 0), 1);
          }
          if (noche) malla.marcarLuz(ventanas, qr, 1);
          caja(solido, ur - 0.03, 0, 0.03, 0.05, hr - 0.05, hr + 0.85, cOscuro);
          caja(solido, ur - 0.03, 0.3, 0.03, 0.32, hr - 0.05, hr + 0.05, cOscuro);
          tubo(solido, E(ur, 0, hr), E(ur - 0.12, 0, hr), 1.25 * M, 20, tono.clone().multiplyScalar(0.8), 1.25 * M);
          if (noche) malla.marcarLuz(ventanas, qv, 1);
        }

        // ================= árboles en las esquinas de la plaza y junto al atrio
        const arbol = (u, v, k) => {
          const h = 4 + 3 * hz(k, 20), cr = 2.4 + 1.4 * hz(k, 21);
          tubo(solido, E(u, v, 0), E(u, v, h * 0.75), (0.18 + 0.08 * hz(k, 22)) * M, 10, cPalo);
          for (let j = 0; j < 3; j++) gema(veg, E(u + (hz(k, 23 + j) - 0.5) * cr * 0.7, v + (hz(k, 26 + j) - 0.5) * cr * 0.7, h + j * 0.5), cr * (0.8 + 0.3 * hz(k, 29 + j)) * M, cr * 0.75 * M, cr * (0.8 + 0.3 * hz(k, 32 + j)) * M, hz(k, 35 + j) * 3, cCopa.clone().multiplyScalar(0.9 + 0.2 * hz(k, 38 + j)));
        };
        const ARB = [[-27, -27], [-27, 27], [27, 27], [27, -27], [-27, -14], [-27, 14], [-36, -21], [-36, 21]];
        ARB.forEach(([u, v], i) => arbol(u, v, 300 + i));

        // ================= los puestos de feria con toldo: hileras a los lados (|v| ≈ 25) y al frente (u ≈ 26.5)
        const CAND = [];
        for (let i = 0; i < 8; i++) for (const s of [-1, 1]) CAND.push({ u: -20 + i * 5.4 + (hz(i * 2 + s, 40) - 0.5), v: s * 25, fr: [0, -s] });
        for (const v of [-6, -12, -18]) CAND.push({ u: 26.5, v: v + (hz(v + 99, 41) - 0.5), fr: [-1, 0] });
        const NPU = clamp(p.puestos | 0, 0, 20);
        const orden = CAND.map((q, i) => [i < 16 ? (i % 2) * 0.01 + Math.floor(i / 2) * (i % 4 < 2 ? 1 : 1.5) * 0.1 + hz(i, 45) * 0.05 : 0.35 + i * 0.01, q]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
        const puestos = orden.slice(0, Math.min(NPU, CAND.length));
        puestos.forEach((pu, k) => {
          const along = pu.fr[0] === 0, hu = along ? 1.5 : 1.15, hv = along ? 1.15 : 1.5, hAlto = 2.5, hBajo = 2.1;
          const P = (du, dv, hh) => E(pu.u + du, pu.v + dv, hh);
          for (const du of [-hu, hu]) for (const dv of [-hv, hv]) {
            const atras = along ? Math.sign(dv) !== pu.fr[1] : Math.sign(du) !== pu.fr[0];
            tubo(solido, P(du, dv, 0), P(du, dv, atras ? hBajo : hAlto), 0.05 * M, 6, cMadera);
          }
          const lc = LONAS[k % LONAS.length].clone().multiplyScalar(0.9 + 0.15 * hz(k, 42)), ex = 0.25;
          const hgt = (du, dv) => (along ? (dv * pu.fr[1] > 0 ? hAlto : hBajo) : (du * pu.fr[0] > 0 ? hAlto : hBajo)) + 0.02;
          const C4 = [[-hu - ex, -hv - ex], [hu + ex, -hv - ex], [hu + ex, hv + ex], [-hu - ex, hv + ex]];
          cara(lonas, C4.map(([du, dv]) => P(du, dv, hgt(Math.sign(du), Math.sign(dv)))), lc, null);
          if (along) cara(lonas, [P(-hu - ex, pu.fr[1] * (hv + ex), hAlto + 0.02), P(hu + ex, pu.fr[1] * (hv + ex), hAlto + 0.02), P(hu + ex, pu.fr[1] * (hv + ex), hAlto - 0.35), P(-hu - ex, pu.fr[1] * (hv + ex), hAlto - 0.35)], lc.clone().multiplyScalar(0.85), ref(0, pu.fr[1]));
          else cara(lonas, [P(pu.fr[0] * (hu + ex), -hv - ex, hAlto + 0.02), P(pu.fr[0] * (hu + ex), hv + ex, hAlto + 0.02), P(pu.fr[0] * (hu + ex), hv + ex, hAlto - 0.35), P(pu.fr[0] * (hu + ex), -hv - ex, hAlto - 0.35)], lc.clone().multiplyScalar(0.85), ref(pu.fr[0], 0));
          const mu = pu.u + pu.fr[0] * (hu - 0.35), mv = pu.v + pu.fr[1] * (hv - 0.35);
          caja(solido, mu, mv, along ? hu - 0.1 : 0.3, along ? 0.3 : hv - 0.1, 0, 0.9, cMaderaC.clone().multiplyScalar(0.9 + 0.1 * hz(k, 43)), cMaderaC);
          for (let j = 0; j < 6; j++) {
            const s = -1 + 2 * (j + 0.5) / 6, bu = mu + (along ? s * (hu - 0.4) : 0), bv = mv + (along ? 0 : s * (hv - 0.4));
            gema(solido, E(bu, bv, 1.0), 0.16 * M, 0.11 * M, 0.16 * M, hz(k * 7 + j, 44) * 3, LONAS[(k + j + 2) % LONAS.length].clone().lerp(cMaderaC, 0.3));
          }
          const qf = focos.pos.length / 3;
          gema(focos, E(pu.u, pu.v, 2.05), 0.1 * M, 0.12 * M, 0.1 * M, 0, noche ? cLuz : cVidrio.clone().lerp(cLuz, 0.3));
          if (noche) malla.marcarLuz(focos, qf, 1);
          pu.vu = pu.u - pu.fr[0] * 0.5; pu.vv = pu.v - pu.fr[1] * 0.5;   // quien atiende, detrás del mostrador
        });

        poner(suelo, { desfase: 1, textura: 0.6 }, 1);
        poner(rayas, { desfase: 3 }, 2);
        poner(solido, {}, 3);
        const matT = poner(templo, {}, 3);
        poner(veg, {}, 3);
        poner(lonas, {}, 4);
        for (const acc of [ventanas, focos]) {
          if (!acc.idx.length) continue;
          const mV = malla.material({ luz: noche, desfase: 2 }); mats.push(mV); malla.poner(acc, mV, 4);
        }

        // ================= LAS ANDAS (en metros, ejes propios: x adelante, y arriba, z = −izquierda) y la imagen genérica
        const NC = clamp(p.cargadores | 0, 4, 16), porLado = Math.ceil(NC / 2), VL = Math.max(4.2, porLado * 0.82 + 1.6);
        const gA = new THREE.Group(), gMece = new THREE.Group(); gA.add(gMece); scene.add(gA);
        const matsA = [];
        const mk = (acc, orden, op) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); matsA.push(mat); const m = new THREE.Mesh(malla.geometria(acc), mat); m.frustumCulled = false; m.renderOrder = orden; gMece.add(m); return m; };
        {
          const a = malla.nueva(), fa = malla.nueva(), L = (x, h, w) => [x, h, -w];
          const cajaL = (acc, cx, cw, hx, hw, h0, h1, col, colT) => {
            const P = (dx, dw, h) => L(cx + dx, h, cw + dw);
            cara(acc, [P(-hx, -hw, h1), P(hx, -hw, h1), P(hx, hw, h1), P(-hx, hw, h1)], colT || col, null);
            cara(acc, [P(hx, -hw, h0), P(hx, hw, h0), P(hx, hw, h1), P(hx, -hw, h1)], col, [1, 0, 0]);
            cara(acc, [P(-hx, -hw, h0), P(-hx, hw, h0), P(-hx, hw, h1), P(-hx, -hw, h1)], col, [-1, 0, 0]);
            cara(acc, [P(-hx, hw, h0), P(hx, hw, h0), P(hx, hw, h1), P(-hx, hw, h1)], col, [0, 0, -1]);
            cara(acc, [P(-hx, -hw, h0), P(hx, -hw, h0), P(hx, -hw, h1), P(-hx, -hw, h1)], col, [0, 0, 1]);
          };
          const h0 = H_VARA, hT = h0 + 0.2;
          // las varas (dos largas) y los travesaños
          for (const s of [-1, 1]) cajaL(a, 0, s * 0.95, VL / 2, 0.06, h0, h0 + 0.12, cMadera, cMaderaC);
          for (const x of [-1.0, 1.0]) cajaL(a, x, 0, 0.06, 1.0, h0 + 0.02, h0 + 0.12, cMadera);
          // el tablero con su moldura y el faldón (el acento) que cuelga alrededor
          cajaL(a, 0, 0, 1.15, 0.8, h0 + 0.12, hT, cMaderaC, cDorado);
          cajaL(fa, 0, 0, 1.18, 0.83, h0 - 0.45, h0 + 0.1, cAcento);
          for (const x of [-1.18, 1.18]) cajaL(a, x, 0, 0.03, 0.86, h0 + 0.08, h0 + 0.14, cDorado);
          // la peana escalonada
          cajaL(a, 0, 0, 0.55, 0.45, hT, hT + 0.18, cDorado.clone().multiplyScalar(0.9));
          cajaL(a, 0, 0, 0.42, 0.34, hT + 0.18, hT + 0.4, cDorado);
          // las flores: un macizo alrededor de la peana, de los colores del estilo (genéricas)
          for (let i = 0; i < 26; i++) {
            const t = i / 26, per = 2 * (0.95 + 0.65), q = t * 2 * per;
            let x, w;
            if (q < 1.9) { x = -0.95 + q; w = 0.62; } else if (q < 1.9 + 1.3) { x = 0.95; w = 0.62 - (q - 1.9); } else if (q < 3.8 + 1.3) { x = 0.95 - (q - 3.2); w = -0.62; } else { x = -0.95; w = -0.62 + (q - 5.1); }
            gema(a, L(x, hT + 0.12, w), 0.17, 0.12 + 0.05 * hz(i, 50), 0.17, hz(i, 51) * 3, LONAS[(i * 3) % LONAS.length].clone().lerp(cLuz, 0.25));
          }
          // la imagen genérica: túnica, manto (el acento), brazos y cabeza; sin atributos de un santo concreto
          const b = hT + 0.4;
          tubo(a, L(0, b, 0), L(0, b + 1.15, 0), 0.3, 16, cCal.clone().lerp(cLuz, 0.2), 0.17);
          tubo(fa, L(-0.06, b + 0.15, 0), L(-0.04, b + 1.1, 0), 0.34, 16, cAcento.clone().multiplyScalar(0.9), 0.21);
          for (const s of [-1, 1]) tubo(a, L(0.02, b + 1.05, s * 0.2), L(0.24, b + 0.78, s * 0.12), 0.065, 10, cCal.clone().lerp(cLuz, 0.2), 0.055);
          for (const s of [-1, 1]) gema(a, L(0.27, b + 0.76, s * 0.11), 0.05, 0.05, 0.05, 0, cPiel);
          tubo(a, L(0, b + 1.12, 0), L(0, b + 1.22, 0), 0.07, 10, cPiel);
          gema(a, L(0, b + 1.33, 0), 0.12, 0.14, 0.12, 0, cPiel);
          gema(a, L(-0.02, b + 1.38, 0), 0.125, 0.12, 0.125, 0, cOscuro);
          // los cuatro faroles de las esquinas (encendidos de noche)
          const luz = malla.nueva();
          for (const x of [-1.05, 1.05]) for (const w of [-0.72, 0.72]) {
            tubo(a, L(x, hT, w), L(x, hT + 0.9, w), 0.025, 8, cDorado);
            cajaL(a, x, w, 0.09, 0.09, hT + 0.9, hT + 0.93, cDorado);
            cajaL(a, x, w, 0.1, 0.1, hT + 1.18, hT + 1.22, cDorado);
            const q = luz.pos.length / 3;
            gema(luz, L(x, hT + 1.05, w), 0.08, 0.11, 0.08, 0, noche ? cLuz : cVidrio.clone().lerp(cLuz, 0.5));
            if (noche) malla.marcarLuz(luz, q, 1);
          }
          mk(a, 6); mk(fa, 6);
          if (luz.idx.length) { const mL = malla.material({ luz: noche }); mats.push(mL); matsA.push(mL); const m = new THREE.Mesh(malla.geometria(luz), mL); m.frustumCulled = false; m.renderOrder = 6; gMece.add(m); }
        }
        gA.scale.setScalar(M);

        // ================= humo: del incensario (bocanadas que suben) y de los cohetes (estela y bocanada en lo alto)
        const mkSuelto = (acc, op) => { const mat = malla.material(op || {}); mats.push(mat); const m = new THREE.Mesh(malla.geometria(acc), mat); m.frustumCulled = false; m.renderOrder = 7; scene.add(m); return m; };
        const humoG = malla.nueva(); gema(humoG, [0, 0, 0], 1, 1, 1, 0, cHumo);
        const PUF = [];
        for (let i = 0; i < 7; i++) PUF.push(mkSuelto(humoG, {}));
        const incG = malla.nueva(); gema(incG, [0, 0, 0], 0.13, 0.11, 0.13, 0, cDorado.clone().multiplyScalar(0.8));
        const INC = mkSuelto(incG, {}); INC.scale.setScalar(M);
        const estG = malla.nueva(); tubo(estG, [0, 0, 0], [0, 1, 0], 0.5, 6, cLuz);
        const COH = [];
        for (let i = 0; i < 3; i++) COH.push({ est: mkSuelto(estG, { luz: true }), puf: mkSuelto(humoG, {}) });

        // ================= LA GENTE (personajes genéricos; ninguno con traje de un pueblo)
        const usaP = p.personajes !== false && !!MAQ.GENTE;
        const fl = (reparto, n, op) => (!n ? null : usaP ? MAQ.GENTE.flota(ctx, reparto, n, op) : ctx.flota("persona", n, op));
        const ADU = ["vecina_urbana", "vecino_urbano", "anciana", "anciano", "joven_urbano", "campesina", "campesino", "vecina_urbana", "vecino_urbano"];
        const CARG = ["vecino_urbano", "campesino", "joven_urbano", "vecino_urbano"];
        const NIN = ["nino", "nina"], VEN = ["comerciante", "vendedor_ambulante"];
        const PUB = clamp(p.publico | 0, 20, 200);
        const NF = clamp(Math.round(PUB * 0.14), 4, 28), NV = Math.round(PUB * 0.42), NG = Math.max(0, PUB - NF - NV);
        // las vallas: a los dos lados del andador, en dos filas
        const VAL = [];
        for (let j = 0; j < NV; j++) {
          const s = j % 2 ? 1 : -1, fila = hz(j, 60) < 0.55 ? 0 : 1, f = (Math.floor(j / 2) + 0.5) / Math.ceil(NV / 2);
          VAL.push({ u: -27 + 41 * f + 0.6 * (hz(j, 61) - 0.5), v: s * (3.6 + fila * 0.95 + 0.25 * hz(j, 62)), s, pose: hz(j, 63) < 0.3 ? "hablar" : "de_pie" });
        }
        // los grupos que conversan: por la plaza (lejos del andador, de los puestos y de los árboles) y en el atrio
        const GR = [], centros = [];
        for (let k = 0; GR.length < NG && k < 400; k++) {
          const enAtrio = k % 5 === 4;
          const cu = enAtrio ? -38 + 5.5 * hz(k, 64) : -26 + 52 * hz(k, 64), cv = enAtrio ? (hz(k, 65) < 0.5 ? -1 : 1) * (5 + 8 * hz(k, 66)) : -22 + 44 * hz(k, 65);
          if (!enAtrio && distRuta(cu, cv) < 6.5) continue;
          if (ARB.some(([a, b]) => Math.hypot(cu - a, cv - b) < 3)) continue;
          if (puestos.some((q) => Math.abs(cu - q.u) < 3.2 && Math.abs(cv - q.v) < 3.2)) continue;
          if (centros.some(([a, b]) => Math.hypot(cu - a, cv - b) < 3.2)) continue;
          centros.push([cu, cv]);
          const n = Math.min(NG - GR.length, 2 + Math.floor(3 * hz(k, 67)));
          for (let i = 0; i < n; i++) {
            const a = TAU * (i / n) + hz(k, 68) * TAU, rr = 0.75 + 0.2 * hz(k * 7 + i, 69);
            GR.push({ u: cu + rr * Math.cos(a), v: cv + rr * Math.sin(a), du: -Math.cos(a), dv: -Math.sin(a), pose: i === 0 ? "gesticular" : hz(k * 5 + i, 70) < 0.5 ? "hablar" : "de_pie" });
          }
        }
        // los devotos que siguen a las andas (de tres en fondo)
        const SEG = [];
        for (let j = 0; j < NF; j++) SEG.push({ atras: VL / 2 + 1.4 + Math.floor(j / 3) * 1.15 + 0.3 * hz(j, 71), lado: ((j % 3) - 1) * 0.95 + 0.2 * (hz(j, 72) - 0.5) });
        // los cargadores: bajo las varas, por lado
        const CAR = [];
        for (let i = 0; i < NC; i++) { const s = i % 2 ? 1 : -1, j = Math.floor(i / 2); CAR.push({ x: -VL / 2 + 0.55 + (VL - 1.1) * (porLado > 1 ? j / (porLado - 1) : 0.5), w: s * 1.12 }); }
        // los niños que corren en lazos entre los puestos
        const NN = 4 + Math.round(PUB / 30), NIJ = [];
        for (let j = 0; j < NN; j++) NIJ.push({ cu: -16 + 32 * hz(j, 73), cv: (j % 2 ? 1 : -1) * (13 + 6 * hz(j, 74)), ru: 1.6 + 1.6 * hz(j, 75), rv: 1.1 + 0.9 * hz(j, 76), w: (hz(j, 77) < 0.5 ? 1 : -1) * (0.45 + 0.25 * hz(j, 78)), f: TAU * hz(j, 79) });
        const poseV = VAL.map((q) => q.pose), poseS = new Array(NF).fill("de_pie"), poseC = new Array(NC).fill("de_pie");
        const op = (sm) => ({ tamano: 1, orden: 6, semilla: ((p.semilla | 0) * 11 + sm) % 991, pieza: p.id });
        const flV = fl((j) => ADU[Math.floor(hz(j, 80) * ADU.length)], NV, Object.assign(op(3), { pose: (j) => poseV[j] }));
        const flG = fl((j) => ADU[Math.floor(hz(j, 81) * ADU.length)], GR.length, Object.assign(op(7), { pose: (j) => GR[j].pose }));
        const flS = fl((j) => ADU[Math.floor(hz(j, 82) * ADU.length)], NF, Object.assign(op(13), { pose: (j) => poseS[j] }));
        const flC = fl((j) => CARG[Math.floor(hz(j, 83) * CARG.length)], NC, Object.assign(op(17), { pose: (j) => poseC[j] }));
        const flI = fl(() => "vecino_urbano", 1, op(19));
        const flN = fl((j) => NIN[j % 2], NN, Object.assign(op(23), { pose: () => "caminar" }));
        const flVe = fl((j) => VEN[j % 2], puestos.length, Object.assign(op(29), { pose: () => "atender" }));

        const s = { id: p.id, p, M, r, W2, D2, E, mats, matsA, matT, gA, gMece, PUF, INC, COH, VL, NC, CAR, VAL, GR, SEG, NIJ, puestos,
          flV, flG, flS, flC, flI, flN, flVe, poseV, poseS, poseC, procesion0: clamp(+p.procesion || 0, 0, 1), hz, est: null };
        MAQ.FIESTAPATRONAL.piezas[p.id] = { estado: () => s.est };
        return s;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo && !(m.uniforms.uBrillo.value > 1.5)) m.uniforms.uBrillo.value = 1 + 0.35 * kb;
        for (const m of s.matsA) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.6 * kb;
        if (s.matT && s.matT.uniforms && s.matT.uniforms.uBrillo) s.matT.uniforms.uBrillo.value = 1 + 0.5 * kb;
        // ---- la fase (la que un evento escribe manda; si no, el parámetro)
        const f = typeof ctx.fase === "function" ? ctx.fase(s.id, "procesion") || 0 : 0;
        const pr = f > 0 ? clamp(f, 0, 1) : s.procesion0;
        const sA = sDe(pr), A = enRuta(sA), mueve = pr > 0.001 && pr < 0.999;
        const puerta = TEMPLO.u + 1.2;
        s.est = { procesion: pr, s: sA, u: A.u, v: A.v, du: A.du, dv: A.dv };
        // la dirección de las andas: suavizada en los quiebres (promedio de lo de atrás y lo de adelante)
        const Aa = enRuta(sA - 1.2), Ab = enRuta(sA + 1.2);
        let hu = Ab.u - Aa.u, hv = Ab.v - Aa.v; const hn = Math.hypot(hu, hv) || 1; hu /= hn; hv /= hn;
        const lu = -hv, lv = hu;
        const P = (x, w) => [A.u + hu * x + lu * w, A.v + hv * x + lv * w];
        // ---- las andas: en su lugar, con el vaivén del paso mientras avanzan
        const [gx, gy] = s.W2(A.u, A.v);
        s.gA.position.set(gx, ctx.suelo(gx, gy) + BASE * s.M, -gy);
        s.gA.rotation.y = s.r + Math.atan2(hv, hu);
        const paso = mueve ? 1 : 0;
        s.gMece.rotation.x = 0.035 * paso * Math.sin(TAU * 0.55 * t);
        s.gMece.position.y = 0.025 * paso * Math.abs(Math.sin(TAU * 0.55 * t));
        const pon = (fl, j, u, v, du, dv, k, vel) => { if (!fl) return; const [x, y] = s.W2(u, v), [dx, dy] = s.D2(du, dv); fl.poner(j, x, y, dx, dy, k, 0, vel); };
        const vis = (u) => (u > puerta ? 1 : 0);
        const VEL = mueve ? 0.55 : 0;
        // ---- los cargadores
        for (let i = 0; i < s.NC; i++) {
          const q = s.CAR[i], [u, v] = P(q.x, q.w);
          s.poseC[i] = mueve ? "caminar" : "de_pie";
          pon(s.flC, i, u, v, hu, hv, vis(u + 0.3), VEL);
        }
        if (s.flC) s.flC.listo();
        // ---- quien lleva el incensario, delante, y su humo
        const sI = sA + s.VL / 2 + 1.7, I = enRuta(sI), kI = vis(I.u);
        pon(s.flI, 0, I.u, I.v, I.du, I.dv, kI, VEL);
        if (s.flI) s.flI.listo();
        {
          const sw = 0.35 * Math.sin(TAU * 0.7 * t), iu = I.u + I.du * 0.55 - I.dv * 0.25, iv = I.v + I.dv * 0.55 + I.du * 0.25;
          const e = s.E(iu + I.du * 0.25 * sw, iv + I.dv * 0.25 * sw, 0.75);
          s.INC.position.set(e[0], e[1], e[2]); s.INC.visible = kI > 0;
          s.PUF.forEach((m, i) => {
            const a = ((t * 0.32 + i / s.PUF.length) % 1 + 1) % 1, age = a * 3.1;
            const hu2 = iu - I.du * age * 0.45 + 0.3 * Math.sin(i * 2.3 + t * 0.6) * a, hv2 = iv - I.dv * age * 0.45 + 0.3 * Math.cos(i * 1.7 + t * 0.5) * a;
            const P3 = s.E(hu2, hv2, 0.9 + age * 0.75), sc = (0.12 + 0.42 * a) * (1 - a * a * 0.6) * s.M;
            m.position.set(P3[0], P3[1], P3[2]); m.scale.setScalar(Math.max(0.001, sc)); m.visible = kI > 0 && sc > 0.02 * s.M;
          });
        }
        // ---- los devotos que siguen
        for (let j = 0; j < s.SEG.length; j++) {
          const q = s.SEG[j], Q = enRuta(sA - q.atras), u = Q.u - Q.dv * q.lado, v = Q.v + Q.du * q.lado;
          s.poseS[j] = mueve ? "caminar" : (j % 4 === 1 ? "hablar" : "de_pie");
          pon(s.flS, j, u, v, Q.du, Q.dv, vis(u), VEL);
        }
        if (s.flS) s.flS.listo();
        // ---- las vallas: miran el andador y se vuelven hacia la imagen cuando pasa cerca
        for (let j = 0; j < s.VAL.length; j++) {
          const q = s.VAL[j];
          let du = 0, dv = -q.s;
          const d = Math.hypot(A.u - q.u, A.v - q.v);
          if (A.u > puerta - 2 && d < 11) { const m = 1 - clamp((d - 6) / 5, 0, 1); du = (A.u - q.u) / d * m; dv = dv * (1 - m) + (A.v - q.v) / d * m; }
          const n = Math.hypot(du, dv) || 1;
          pon(s.flV, j, q.u, q.v, du / n, dv / n, 1, 0);
        }
        if (s.flV) s.flV.listo();
        for (let j = 0; j < s.GR.length; j++) { const q = s.GR[j]; pon(s.flG, j, q.u, q.v, q.du, q.dv, 1, 0); }
        if (s.flG) s.flG.listo();
        // ---- los niños corren en lazos
        for (let j = 0; j < s.NIJ.length; j++) {
          const N = s.NIJ[j], a = N.f + N.w * t, u = N.cu + N.ru * Math.cos(a), v = N.cv + N.rv * Math.sin(a);
          const du = -N.ru * Math.sin(a) * Math.sign(N.w), dv = N.rv * Math.cos(a) * Math.sign(N.w), n = Math.hypot(du, dv) || 1;
          pon(s.flN, j, u, v, du / n, dv / n, 1, Math.abs(N.w) * Math.hypot(N.ru, N.rv) * 0.75);
        }
        if (s.flN) s.flN.listo();
        s.puestos.forEach((q, j) => pon(s.flVe, j, q.vu, q.vv, q.fr[0], q.fr[1], 1, 0));
        if (s.flVe) s.flVe.listo();
        // ---- los cohetes sueltos: solo mientras la procesión avanza
        s.COH.forEach((C, i) => {
          const tc = t + i * 0.97, n = Math.floor(tc / 2.9), a = tc / 2.9 - n;
          const cu = -18 + 42 * s.hz(n * 3 + i, 90), cv = -18 + 36 * s.hz(n * 3 + i, 91), hTop = 22 + 6 * s.hz(n * 3 + i, 92);
          const on = mueve && s.hz(n * 3 + i, 93) < 0.8;
          const subir = clamp(a / 0.22, 0, 1), hS = 6 + (hTop - 6) * subir;
          const e = s.E(cu, cv, hS - 3.5);
          C.est.position.set(e[0], e[1], e[2]); C.est.scale.set(0.09 * s.M, 3.5 * s.M, 0.09 * s.M); C.est.visible = on && a < 0.24;
          const b2 = clamp((a - 0.22) / 0.78, 0, 1), e2 = s.E(cu, cv, hTop - 1.5 * b2), sc = (0.25 + 1.05 * Math.sqrt(b2)) * (1 - b2 * b2) * s.M;
          C.puf.position.set(e2[0], e2[1], e2[2]); C.puf.scale.setScalar(Math.max(0.001, sc)); C.puf.visible = on && a >= 0.22 && sc > 0.05 * s.M;
        });
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
