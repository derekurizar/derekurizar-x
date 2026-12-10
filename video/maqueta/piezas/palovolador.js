// Pieza «palovolador» (ficha: palovolador.json; reglas: scripts/maqueta_tipos/palovolador.py): la plaza de un pueblo del
// altiplano en feria con UN palo volador en el centro. Genérica: no es la plaza de ningún pueblo real, sin fachada concreta,
// sin trajes de un pueblo, sin marcas ni texto. Centrada en `lugar` (el pie del palo) y orientada por `rumbo` (u: hacia la
// marimba y el frente de la plaza; el templo queda del lado contrario, −u; v: a su izquierda). METROS.
// - LA PLAZA: piso de tierra apisonada y losas, la calle alrededor, casas bajas de teja con puertas y ventanas en tres lados,
//   un templo genérico al fondo (nave, fachada con frontón, espadaña y atrio; `templo`), árboles en las esquinas y puestos de
//   feria con su lona, su mostrador y sus cosas (genéricas), con quien atiende.
// - EL PALO: un tronco alto (largo sin medida: 24 m de dibujo, sin rótulo) asentado en una excavación con estacas, una escalera
//   de madera junto a él (`escalera`; sin ella, los voladores suben abrazados al tronco) y, en la punta, el carrete (tecomate) de madera que gira con el mecate de ixte enrollado y el marco
//   cuadrado de cuatro maderas de un metro, sujeto al carrete con barras rígidas.
// - LA GENTE: `voladores` figuras sin rostro (ropa en tres colores genéricos, sin máscara ni tocado), la marimba (teclado de
//   madera y tecomates debajo, sobre su armazón; `marimba`) con sus marimbistas a un lado de la plaza (no al pie del palo) y el
//   `publico` en corro a distancia, con un paso libre hacia el templo; algunos caminan entre los puestos.
// LAS FASES (las escribe el evento genérico `fase` con `pieza: <id>`): plantar (0→1: el palo pasa de tendido a erguido sobre su
// pie y luego la tierra y las estacas cierran la excavación; sin sogas ni gente que lo levante: el método no se dibuja), subir
// (0→1: los voladores suben por la escalera, o por el tronco si no hay, uno tras otro, sin cuerda), atar (0→1: el mecate se enrolla en el carrete, que gira,
// y sus puntas llegan a cada volador) y descenso (0→1: el marco gira `vueltas` veces con el carrete, el lazo se desenrolla y
// los voladores bajan girando con un radio que crece al bajar, hasta tocar el suelo; ni postura ni amarre afirmados). La fase
// manda: la que un evento nombra vale lo que se escribe (0 antes de que llegue); la que nadie nombra vale 1 si alguna posterior
// está nombrada, 0 si solo alguna anterior lo está y, si ninguna, plantar/subir/atar = 1 y descenso = `descenso`.
// De noche (ES.noche) se encienden las ventanas, la puerta del templo y los focos de los puestos.
// Publica MAQ.PALOVOLADOR = {FASES, H, HM, piezas: {id: {estado() → las fases del cuadro, volador(i) → {u, v, h}}}}.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const BASE = 0.06, H = 24, HM = H - 1.4, HC0 = H - 0.75, HC1 = H + 0.05, RC = 0.3, MARCO = 0.5;
  const PLAZA = 36, PISO = { u0: -64, u1: 64, v0: -64, v1: 64 };
  const TEMPLO = { u: -36, largo: 24, ancho: 8, alto: 9.5, frente: 13 };
  const MARIMBA = { u: 10, v: -15 };
  const ESC = { v: 0.5, top: H - 2.0 };
  const FASES = ["plantar", "subir", "atar", "descenso"];
  const c01 = (x) => Math.min(1, Math.max(0, x));
  const lisa = (a, b, x) => { const v = c01((x - a) / (b - a)); return v * v * (3 - 2 * v); };
  MAQ.PALOVOLADOR = { FASES, H, HM, BASE, piezas: {} };

  MAQ.PIEZAS.palovolador = {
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
      const cHoyo = tonos.linea.clone().lerp(lin(COL.tierra_media), 0.35).multiplyScalar(oscuro ? 1.1 : 0.5);
      const cTierraM = lin(COL.tierra_media).lerp(lin(COL.tierra_alta), 0.35).multiplyScalar(0.8);
      const cMuro = tonos.muro.clone(), cZocalo = tonos.muro.clone().lerp(tonos.asfalto, 0.45);
      const cTeja = tonos.techo.clone().lerp(tonos.mal, 0.12);
      const cCal = lin(COL.costa).lerp(tonos.muro, 0.35);
      const cMadera = lin(COL.tierra_alta).lerp(tonos.linea, oscuro ? 0.15 : 0.45);
      const cMaderaC = lin(COL.tierra_alta).lerp(tonos.arena, 0.4).multiplyScalar(oscuro ? 1 : 0.9);
      const cPalo = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : lin(COL.tierra_alta).lerp(tonos.linea, 0.55);
      const cMecate = lin(COL.tierra_alta).lerp(tonos.arena, 0.65);
      const cTecomate = lin(COL.tierra_alta).lerp(tonos.medio, 0.3).multiplyScalar(oscuro ? 1.05 : 0.95);
      const cTecla = lin(COL.tierra_alta).lerp(tonos.mal, 0.25).multiplyScalar(oscuro ? 1 : 0.62);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.15).multiplyScalar(oscuro ? 1.45 : 0.85);
      const cVidrio = tonos.asfalto.clone().multiplyScalar(0.45), cLuz = lin(COL.luces);
      const cPuerta = cMadera.clone().multiplyScalar(0.7);
      const cOscuro = tonos.linea.clone().lerp(tonos.asfalto, 0.3).multiplyScalar(oscuro ? 1.2 : 0.4);
      const cPiel = lin(COL.tierra_alta).lerp(tonos.arena, 0.25).multiplyScalar(0.85);
      // la ropa de feria de los voladores: tres colores del estilo (genéricos, sin afirmar el traje de hoy); lo protagonista
      const cRopa1 = tonos.acento.clone(), cRopa2 = cLuz.clone().lerp(tonos.medio, 0.4), cRopa3 = cOscuro.clone();
      // las lonas de los puestos: colores del estilo, nunca el acento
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
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const D2 = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.suelo(x, y) + (h + BASE) * M, -y]; };
        const ref = (du, dv, dh) => { const [a, b] = D2(du, dv); return [a, dh || 0, -b]; };
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        // caja alineada a (u, v): centro, medio largo en u, medio ancho en v, de h0 a h1
        const caja = (acc, cu, cv, hu, hv, h0, h1, col, colTapa) => {
          const P = (du, dv, h) => E(cu + du, cv + dv, h);
          cara(acc, [P(-hu, -hv, h1), P(hu, -hv, h1), P(hu, hv, h1), P(-hu, hv, h1)], colTapa || col, null);
          cara(acc, [P(hu, -hv, h0), P(hu, hv, h0), P(hu, hv, h1), P(hu, -hv, h1)], col, ref(1, 0));
          cara(acc, [P(-hu, -hv, h0), P(-hu, hv, h0), P(-hu, hv, h1), P(-hu, -hv, h1)], col, ref(-1, 0));
          cara(acc, [P(-hu, hv, h0), P(hu, hv, h0), P(hu, hv, h1), P(-hu, hv, h1)], col, ref(0, 1));
          cara(acc, [P(-hu, -hv, h0), P(hu, -hv, h0), P(hu, -hv, h1), P(-hu, -hv, h1)], col, ref(0, -1));
        };
        const suelo = malla.nueva(), rayas = malla.nueva(), solido = malla.nueva(), veg = malla.nueva(), ventanas = malla.nueva(), lonas = malla.nueva();
        const c = new THREE.Color();

        // ================= el piso: la plaza (tierra apisonada con losas en sus andadores), la calle y la orilla
        {
          const CS = 2, Nu = Math.round((PISO.u1 - PISO.u0) / CS), Nv = Math.round((PISO.v1 - PISO.v0) / CS), lS = sombra(0, 1, 0), q0 = suelo.pos.length / 3;
          for (let i = 0; i <= Nu; i++) for (let j = 0; j <= Nv; j++) {
            const u = PISO.u0 + i * CS, v = PISO.v0 + j * CS, n1 = hz(i * 977 + j, 3);
            const dentro = Math.abs(u) <= PLAZA && Math.abs(v) <= PLAZA;
            const andador = dentro && (Math.abs(u) < 3 || Math.abs(v) < 3 || Math.abs(Math.abs(u) - PLAZA + 2) < 2 || Math.abs(Math.abs(v) - PLAZA + 2) < 2);
            if (!dentro) c.copy(cCalle); else c.copy(andador ? cLosa : cTierra);
            c.multiplyScalar(0.92 + 0.12 * n1);
            const P = E(u, v, 0); suelo.pos.push(...P); suelo.col.push(c.r * lS, c.g * lS, c.b * lS);
          }
          for (let i = 0; i < Nu; i++) for (let j = 0; j < Nv; j++) {
            const a = q0 + i * (Nv + 1) + j, b = a + 1, d = a + Nv + 1, e = d + 1;
            suelo.idx.push(a, d, b, b, d, e);
          }
          // el bordillo de la plaza
          for (const [u0, v0, u1, v1] of [[-PLAZA, -PLAZA, PLAZA, -PLAZA], [PLAZA, -PLAZA, PLAZA, PLAZA], [PLAZA, PLAZA, -PLAZA, PLAZA], [-PLAZA, PLAZA, -PLAZA, -PLAZA]]) {
            const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
            caja(solido, cu, cv, Math.abs(u1 - u0) / 2 + (u0 === u1 ? 0.15 : 0), Math.abs(v1 - v0) / 2 + (v0 === v1 ? 0.15 : 0), 0, 0.16, cBordillo);
          }
          // las juntas de las losas de los andadores (rayas finas)
          for (let k = -PLAZA + 1; k < PLAZA; k += 1.5) for (const s of [-1, 1]) {
            cara(rayas, [E(k, s * 3, 0.02), E(k + 0.05, s * 3, 0.02), E(k + 0.05, s * 2.9, 0.02), E(k, s * 2.9, 0.02)], cZocalo, null);
          }
        }

        // ================= las casas bajas: tres lados de la plaza (no el del templo), teja a dos aguas, puertas y ventanas
        const casas = [];
        {
          // eje 0: casas a lo largo de u en v = ±(PLAZA+6…); eje 1: a lo largo de v en u = ±(PLAZA+6…); `fila` 1 = la de atrás
          const lado = (eje, s, fila) => {
            const d0 = PLAZA + 6 + fila * 11, lim = PLAZA + 4 + fila * 2;
            let a = -lim - 2 * fila, k = 0;
            while (a < lim) {
              const kk = eje * 100 + s * 50 + fila * 500 + k;
              const ancho = 6 + 4 * hz(kk, 1), fondo = 7 + 2 * hz(kk, 2), alto = 3.2 + 0.9 * hz(kk, 3) + 0.6 * fila, mid = a + ancho / 2;
              // del lado del templo (−u) queda libre el ancho de su nave
              const libre = eje === 1 && s < 0 && Math.abs(mid) < TEMPLO.ancho + 3 + ancho / 2;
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
            // zócalo pintado
            caja(solido, cu, cv, hu + 0.03, hv + 0.03, 0, 0.7, cZocalo.clone().lerp(tonos.mal, 0.25 * hz(k, 7)));
            // techo a dos aguas: la cumbrera paralela al frente
            const alongU = frente[0] === 0, cum = h + (alongU ? hv : hu) * 0.5, al = 0.5;
            if (alongU) {
              for (const sg of [-1, 1]) cara(solido, [P(-hu - al, sg * (hv + al), h - 0.25), P(hu + al, sg * (hv + al), h - 0.25), P(hu + al, 0, cum), P(-hu - al, 0, cum)], cTeja.clone().multiplyScalar(sg > 0 ? 1 : 0.82), ref(0, sg, 1));
              for (const sg of [-1, 1]) cara(solido, [P(sg * hu, -hv, h), P(sg * hu, hv, h), P(sg * hu, 0, cum), P(sg * hu, 0, cum)], tono, ref(sg, 0));
            } else {
              for (const sg of [-1, 1]) cara(solido, [P(sg * (hu + al), -hv - al, h - 0.25), P(sg * (hu + al), hv + al, h - 0.25), P(0, hv + al, cum), P(0, -hv - al, cum)], cTeja.clone().multiplyScalar(sg > 0 ? 1 : 0.82), ref(sg, 0, 1));
              for (const sg of [-1, 1]) cara(solido, [P(-hu, sg * hv, h), P(hu, sg * hv, h), P(0, sg * hv, cum), P(0, sg * hv, cum)], tono, ref(0, sg));
            }
            // la fachada: una puerta y dos ventanas con su marco, hacia la plaza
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

        // ================= el templo genérico al fondo (−u): atrio, nave, fachada con frontón y espadaña; sin fachada concreta
        if (p.templo) {
          const T = TEMPLO, uf = T.u, ub = T.u - T.largo, tono = cCal.clone(), tono2 = cCal.clone().multiplyScalar(0.88);
          caja(solido, uf + 2.5, 0, 2.6, T.ancho + 3, 0, 0.45, cZocalo.clone().lerp(cLosa, 0.5));                // el atrio
          caja(solido, uf + 4.6, 0, 0.5, T.ancho + 3, 0, 0.22, cZocalo.clone().lerp(cLosa, 0.6));               // su escalón
          caja(solido, (uf + ub) / 2, 0, T.largo / 2, T.ancho, 0, T.alto, tono2);                                 // la nave
          const P = (u, v, h) => E(u, v, h), cum = T.alto + T.ancho * 0.45;
          for (const sg of [-1, 1]) cara(solido, [P(ub - 0.4, sg * (T.ancho + 0.5), T.alto - 0.2), P(uf, sg * (T.ancho + 0.5), T.alto - 0.2), P(uf, 0, cum), P(ub - 0.4, 0, cum)], cTeja.clone().multiplyScalar(sg > 0 ? 1 : 0.8), ref(0, sg, 1));
          cara(solido, [P(ub, -T.ancho, T.alto), P(ub, T.ancho, T.alto), P(ub, 0, cum), P(ub, 0, cum)], tono2, ref(-1, 0));
          // contrafuertes a los lados de la nave
          for (let u = ub + 3; u < uf - 1; u += 5) for (const sg of [-1, 1]) caja(solido, u, sg * (T.ancho + 0.45), 0.5, 0.45, 0, T.alto - 1.5, tono2.clone().multiplyScalar(0.95));
          // la fachada: más alta y más ancha que la nave, con pilastras, cornisa, frontón y la espadaña encima
          caja(solido, uf + 0.5, 0, 0.6, T.ancho + 1.2, 0, T.frente, tono);
          for (const sv of [-1, -0.36, 0.36, 1]) caja(solido, uf + 1.15, sv * (T.ancho + 0.6), 0.18, 0.45, 0.45, T.frente, tono.clone().multiplyScalar(0.94));
          caja(solido, uf + 1.2, 0, 0.3, T.ancho + 1.5, T.frente * 0.55, T.frente * 0.55 + 0.35, tono.clone().multiplyScalar(0.9));
          caja(solido, uf + 1.2, 0, 0.3, T.ancho + 1.5, T.frente, T.frente + 0.35, tono.clone().multiplyScalar(0.9));
          const fr = T.frente + 0.35, cf = fr + 3.2;
          cara(solido, [P(uf + 1.1, -T.ancho - 1.2, fr), P(uf + 1.1, T.ancho + 1.2, fr), P(uf + 1.1, 0, cf), P(uf + 1.1, 0, cf)], tono, ref(1, 0));
          cara(solido, [P(uf - 0.1, -T.ancho - 1.2, fr), P(uf - 0.1, T.ancho + 1.2, fr), P(uf - 0.1, 0, cf), P(uf - 0.1, 0, cf)], tono2, ref(-1, 0));
          for (const sg of [-1, 1]) cara(solido, [P(uf - 0.1, sg * (T.ancho + 1.2), fr), P(uf + 1.1, sg * (T.ancho + 1.2), fr), P(uf + 1.1, 0, cf), P(uf - 0.1, 0, cf)], tono.clone().multiplyScalar(0.9), ref(0, sg, 1));
          // la espadaña: un muro con dos vanos sobre el frontón
          const ue = uf + 0.5;
          caja(solido, ue, 0, 0.35, 2.4, cf - 0.6, cf + 0.6, tono);
          for (const sv of [-2.1, 0, 2.1]) caja(solido, ue, sv, 0.35, 0.3, cf + 0.6, cf + 2.6, tono);
          caja(solido, ue, 0, 0.4, 2.6, cf + 2.6, cf + 3.0, tono.clone().multiplyScalar(0.9));
          for (const sv of [-1.05, 1.05]) gema(solido, E(ue, sv, cf + 1.35), 0.3 * M, 0.38 * M, 0.3 * M, 0, cOscuro);   // las campanas
          // la puerta (arco aproximado) y la ventana del coro; de noche, la puerta abierta y encendida
          const uq = uf + 1.12, qv = ventanas.pos.length / 3;
          cara(ventanas, [P(uq, -1.4, 0.45), P(uq, 1.4, 0.45), P(uq, 1.4, 4.0), P(uq, -1.4, 4.0)], noche ? cLuz : cPuerta, ref(1, 0), 1);
          cara(ventanas, [P(uq, -1.4, 4.0), P(uq, 1.4, 4.0), P(uq, 0.7, 4.9), P(uq, -0.7, 4.9)], noche ? cLuz : cPuerta, ref(1, 0), 1);
          cara(ventanas, [P(uq + 0.01, -0.8, 8.2), P(uq + 0.01, 0.8, 8.2), P(uq + 0.01, 0.8, 9.8), P(uq + 0.01, -0.8, 9.8)], noche ? cLuz : cVidrio, ref(1, 0), 1);
          for (let u = ub + 5.5; u < uf - 2; u += 5) for (const sg of [-1, 1]) cara(ventanas, [P(u - 0.6, sg * (T.ancho + 0.02), 5.5), P(u + 0.6, sg * (T.ancho + 0.02), 5.5), P(u + 0.6, sg * (T.ancho + 0.02), 7.6), P(u - 0.6, sg * (T.ancho + 0.02), 7.6)], noche ? cLuz : cVidrio, ref(0, sg), 1);
          if (noche) malla.marcarLuz(ventanas, qv, 1);
        }

        // ================= árboles en las esquinas de la plaza
        const arbol = (u, v, k) => {
          const h = 4 + 3 * hz(k, 20), cr = 2.4 + 1.4 * hz(k, 21);
          tubo(solido, E(u, v, 0), E(u, v, h * 0.75), (0.18 + 0.08 * hz(k, 22)) * M, 10, cPalo);
          for (let j = 0; j < 3; j++) gema(veg, E(u + (hz(k, 23 + j) - 0.5) * cr * 0.7, v + (hz(k, 26 + j) - 0.5) * cr * 0.7, h + j * 0.5), cr * (0.8 + 0.3 * hz(k, 29 + j)) * M, cr * 0.75 * M, cr * (0.8 + 0.3 * hz(k, 32 + j)) * M, hz(k, 35 + j) * 3, cCopa.clone().multiplyScalar(0.9 + 0.2 * hz(k, 38 + j)));
        };
        [[-31, -31], [-31, 31], [31, 31], [31, -31], [-31, -18], [-31, 18], [31, 12]].forEach(([u, v], i) => arbol(u, v, 300 + i));

        // ================= los puestos de feria: dos hileras a los lados (|v| ≈ 30) y una al frente (u ≈ 30)
        const puestos = [];
        for (const s of [-1, 1]) for (let u = -22; u <= 22; u += 5.6) puestos.push({ u: u + (hz(u + 40 * s, 40) - 0.5), v: s * 29.5, fr: [0, -s] });
        for (let v = -18; v <= 18; v += 6) if (Math.abs(v) > 4) puestos.push({ u: 29.5, v: v + (hz(v + 99, 41) - 0.5), fr: [-1, 0] });
        const focos = malla.nueva();
        puestos.forEach((pu, k) => {
          const along = pu.fr[0] === 0, hu = along ? 1.5 : 1.15, hv = along ? 1.15 : 1.5, hAlto = 2.5, hBajo = 2.1;
          const P = (du, dv, hh) => E(pu.u + du, pu.v + dv, hh);
          for (const du of [-hu, hu]) for (const dv of [-hv, hv]) {
            const atras = along ? Math.sign(dv) !== pu.fr[1] : Math.sign(du) !== pu.fr[0];
            tubo(solido, P(du, dv, 0), P(du, dv, atras ? hBajo : hAlto), 0.05 * M, 6, cMadera);
          }
          // la lona: inclinada hacia atrás, con su faldón al frente
          const lc = LONAS[k % LONAS.length].clone().multiplyScalar(0.9 + 0.15 * hz(k, 42)), ex = 0.25;
          const hgt = (du, dv) => (along ? (dv * pu.fr[1] > 0 ? hAlto : hBajo) : (du * pu.fr[0] > 0 ? hAlto : hBajo)) + 0.02;
          const C4 = [[-hu - ex, -hv - ex], [hu + ex, -hv - ex], [hu + ex, hv + ex], [-hu - ex, hv + ex]];
          cara(lonas, C4.map(([du, dv]) => P(du, dv, hgt(Math.sign(du), Math.sign(dv)))), lc, null);
          if (along) cara(lonas, [P(-hu - ex, pu.fr[1] * (hv + ex), hAlto + 0.02), P(hu + ex, pu.fr[1] * (hv + ex), hAlto + 0.02), P(hu + ex, pu.fr[1] * (hv + ex), hAlto - 0.35), P(-hu - ex, pu.fr[1] * (hv + ex), hAlto - 0.35)], lc.clone().multiplyScalar(0.85), ref(0, pu.fr[1]));
          else cara(lonas, [P(pu.fr[0] * (hu + ex), -hv - ex, hAlto + 0.02), P(pu.fr[0] * (hu + ex), hv + ex, hAlto + 0.02), P(pu.fr[0] * (hu + ex), hv + ex, hAlto - 0.35), P(pu.fr[0] * (hu + ex), -hv - ex, hAlto - 0.35)], lc.clone().multiplyScalar(0.85), ref(pu.fr[0], 0));
          // el mostrador al frente y las cosas encima (bultos de colores genéricos)
          const mu = pu.u + pu.fr[0] * (hu - 0.35), mv = pu.v + pu.fr[1] * (hv - 0.35);
          caja(solido, mu, mv, along ? hu - 0.1 : 0.3, along ? 0.3 : hv - 0.1, 0, 0.9, cMaderaC.clone().multiplyScalar(0.9 + 0.1 * hz(k, 43)), cMaderaC);
          for (let j = 0; j < 6; j++) {
            const s = -1 + 2 * (j + 0.5) / 6, bu = mu + (along ? s * (hu - 0.4) : 0), bv = mv + (along ? 0 : s * (hv - 0.4));
            const bc = LONAS[(k + j + 2) % LONAS.length].clone().lerp(cMaderaC, 0.3);
            gema(solido, E(bu, bv, 1.0), 0.16 * M, 0.11 * M, 0.16 * M, hz(k * 7 + j, 44) * 3, bc);
          }
          // el foco colgado bajo la lona (encendido de noche)
          const qf = focos.pos.length / 3;
          gema(focos, E(pu.u, pu.v, 2.05), 0.1 * M, 0.12 * M, 0.1 * M, 0, noche ? cLuz : cVidrio.clone().lerp(cLuz, 0.3));
          if (noche) malla.marcarLuz(focos, qf, 1);
        });

        // ================= la marimba: armazón, teclado de madera y tecomates debajo (a un lado de la plaza, no al pie del palo)
        if (p.marimba) {
          const { u: mu, v: mv } = MARIMBA, L = 2.7, hT = 0.88, NT = 30;
          const P = (du, dv, hh) => E(mu + du, mv + dv, hh);
          // las patas y los largueros
          for (const du of [-L / 2 + 0.1, L / 2 - 0.1]) for (const dv of [-0.3, 0.3]) caja(solido, mu + du, mv + dv, 0.05, 0.05, 0, hT - 0.05, cMadera);
          for (const dv of [-0.38, 0.38]) caja(solido, mu, mv + dv, L / 2, 0.04, hT - 0.12, hT - 0.02, cMadera.clone().multiplyScalar(1.1));
          for (const du of [-L / 2, L / 2]) caja(solido, mu + du, mv, 0.05, 0.42, hT - 0.35, hT, cMadera);
          caja(solido, mu, mv, L / 2 - 0.1, 0.03, 0.25, 0.31, cMadera);
          // el teclado: tablitas de madera que se acortan hacia los agudos; debajo de cada una su tecomate
          for (let i = 0; i < NT; i++) {
            const s = i / (NT - 1), du = -L / 2 + 0.15 + s * (L - 0.3), lt = 0.36 - 0.18 * s;
            caja(solido, mu + du, mv, 0.036, lt, hT, hT + 0.035, cTecla.clone().multiplyScalar(0.92 + 0.12 * hz(i, 50)), cTecla.clone().multiplyScalar(1.08));
            const rt = 0.075 - 0.04 * s, lg = 0.34 - 0.2 * s;
            gema(solido, P(du, 0.05, hT - 0.05 - lg), rt * M, lg * M, rt * M, 0, cTecomate.clone().multiplyScalar(0.92 + 0.1 * hz(i, 51)));
          }
        }

        poner(suelo, { desfase: 1, textura: 0.6 }, 1);
        poner(rayas, { desfase: 3 }, 2);
        poner(solido, {}, 3);
        poner(veg, {}, 3);
        poner(lonas, {}, 4);
        for (const acc of [ventanas, focos]) {
          if (!acc.idx.length) continue;
          const mV = malla.material({ luz: noche, desfase: 2 }); mats.push(mV); malla.poner(acc, mV, 4);
        }

        // ================= EL PALO: tronco, excavación con estacas, escalera y la punta (carrete + marco) que gira
        const L3 = (u, h, v) => [u * M, h * M, -v * M];
        const g = new THREE.Group(), tilt = new THREE.Group(), giro = new THREE.Group(); g.add(tilt); tilt.add(giro); scene.add(g);
        { const [gx, gy] = W2(0, 0); g.position.set(gx, ctx.suelo(gx, gy) + BASE * M, -gy); g.rotation.y = r; }
        giro.position.set(0, 0, 0);
        const mk = (acc, padre, orden, op) => { const mat = malla.material(op || {}); mats.push(mat); const m = new THREE.Mesh(malla.geometria(acc), mat); m.frustumCulled = false; m.renderOrder = orden; padre.add(m); return m; };
        const det = p.vista === "punta";
        {
          const tr = malla.nueva(), NS = 16, NB = 12;
          for (let i = 0; i < NB; i++) {          // el tronco en tramos que se adelgazan, con anillos de corteza
            const h0 = (H + 0.1) * i / NB, h1 = (H + 0.1) * (i + 1) / NB, r0 = 0.34 - 0.15 * i / NB, r1 = 0.34 - 0.15 * (i + 1) / NB;
            tubo(tr, L3(0, h0 - 0.4, 0), L3(0, h1 - 0.4, 0), r0 * M, NS, cPalo.clone().multiplyScalar(0.9 + 0.14 * hz(i, 60)), r1 * M);
          }
          for (let i = 0; i < 9; i++) { const hh = 1.5 + i * 2.4 + hz(i, 61) * 0.8, rr = 0.34 - 0.15 * hh / H + 0.012; tubo(tr, L3(0, hh, 0), L3(0, hh + 0.07, 0), rr * M, NS, cPalo.clone().multiplyScalar(0.75)); }
          // la escalera de madera: dos largueros y peldaños, del lado +v, amarrada al palo (si `escalera`; sin ella suben por el tronco)
          const top = ESC.top;
          if (p.escalera !== false) {
          for (const s of [-1, 1]) tubo(tr, L3(s * 0.22, 0, ESC.v), L3(s * 0.22, top, ESC.v - 0.22), 0.045 * M, 6, cMaderaC);
          for (let hh = 0.35; hh < top - 0.1; hh += 0.38) { const dv = ESC.v - 0.22 * hh / top; tubo(tr, L3(-0.22, hh, dv), L3(0.22, hh, dv), 0.028 * M, 5, cMaderaC.clone().multiplyScalar(0.92 + 0.1 * hz(Math.round(hh * 10), 62))); }
          for (let hh = 2; hh < top; hh += 3.2) tubo(tr, L3(0, hh, 0.28 - 0.15 * hh / H), L3(0, hh, ESC.v - 0.22 * hh / top), 0.03 * M, 4, cMecate);   // amarres
          }
          mk(tr, tilt, 5);
        }
        // la punta que gira: el carrete (tecomate) con sus rebordes, el mecate enrollado, las barras rígidas y el marco de cuatro maderas
        const cab = malla.nueva(), NSc = det ? 24 : 16;
        tubo(cab, L3(0, HC0, 0), L3(0, HC1, 0), RC * M, NSc, cMaderaC.clone().multiplyScalar(0.9));
        for (const hh of [HC0, HC1 - 0.06]) tubo(cab, L3(0, hh, 0), L3(0, hh + 0.06, 0), (RC + 0.1) * M, NSc, cMadera);
        cara(cab, [L3(-RC - 0.1, HC1, -RC - 0.1), L3(RC + 0.1, HC1, -RC - 0.1), L3(RC + 0.1, HC1, RC + 0.1), L3(-RC - 0.1, HC1, RC + 0.1)], cMadera, null);
        if (det) for (let i = 0; i < 6; i++) { const a = TAU * i / 6; tubo(cab, L3(RC * Math.cos(a), HC0 + 0.06, RC * Math.sin(a)), L3(RC * Math.cos(a), HC1 - 0.06, RC * Math.sin(a)), 0.012 * M, 4, cMadera); }
        const corners = [0, 1, 2, 3].map((k) => TAU * k / 4 + Math.PI / 4), RM = MARCO * Math.SQRT2;
        for (let k = 0; k < 4; k++) {
          const a0 = corners[k], a1 = corners[(k + 1) % 4];
          tubo(cab, L3(RM * Math.cos(a0), HM, RM * Math.sin(a0)), L3(RM * Math.cos(a1), HM, RM * Math.sin(a1)), 0.06 * M, 8, cMadera.clone().multiplyScalar(0.95 + 0.1 * hz(k, 63)));
          tubo(cab, L3(RM * Math.cos(a0), HM, RM * Math.sin(a0)), L3((RC + 0.05) * Math.cos(a0), HC0 + 0.03, (RC + 0.05) * Math.sin(a0)), 0.035 * M, 6, cMaderaC);
          gema(cab, L3(RM * Math.cos(a0), HM, RM * Math.sin(a0)), 0.08 * M, 0.08 * M, 0.08 * M, 0, cMecate);
        }
        // el aro de la punta del palo, que no gira (la base sobre la que gira el carrete)
        const aro = malla.nueva(); tubo(aro, L3(0, HC0 - 0.12, 0), L3(0, HC0 - 0.02, 0), 0.24 * M, 12, cMadera); mk(aro, tilt, 5);
        mk(cab, giro, 5);
        // el mecate enrollado: NW vueltas en el carrete (se ven tantas como quedan: drawRange)
        const NW = det ? 22 : 14, enr = malla.nueva();
        for (let i = 0; i < NW; i++) { const hh = HC0 + 0.09 + (HC1 - HC0 - 0.2) * i / (NW - 1); tubo(enr, L3(0, hh, 0), L3(0, hh + 0.028, 0), (RC + 0.03) * M, NSc, cMecate.clone().multiplyScalar(0.9 + 0.12 * ((i % 2) ? 1 : 0))); }
        const mEnr = mk(enr, giro, 5), nEnr = mEnr.geometry.index.count;
        // la excavación: el hoyo oscuro mientras el palo no está plantado; luego la tierra apisonada y las estacas
        const hoyo = malla.nueva();
        for (let i = 0; i < 20; i++) { const a0 = TAU * i / 20, a1 = TAU * (i + 1) / 20; cara(hoyo, [E(0, 0, 0.015), E(0, 0, 0.015), E(1.1 * Math.cos(a1), 1.1 * Math.sin(a1), 0.015), E(1.1 * Math.cos(a0), 1.1 * Math.sin(a0), 0.015)], cHoyo, null); }
        const mHoyo = poner(hoyo, { desfase: 4 }, 2);
        const gT = new THREE.Group(); g.add(gT);
        {
          const tm = malla.nueva(), NA = 20;
          for (let i = 0; i < NA; i++) {
            const a0 = TAU * i / NA, a1 = TAU * (i + 1) / NA, ri = 0.36, ro = 1.35, hm = 0.28;
            cara(tm, [L3(ri * Math.cos(a0), hm, ri * Math.sin(a0)), L3(ri * Math.cos(a1), hm, ri * Math.sin(a1)), L3(ro * Math.cos(a1), 0.01, ro * Math.sin(a1)), L3(ro * Math.cos(a0), 0.01, ro * Math.sin(a0))], cTierraM.clone().multiplyScalar(0.9 + 0.15 * hz(i, 64)), null);
          }
          for (let i = 0; i < 6; i++) { const a = TAU * (i + 0.3) / 6; tubo(tm, L3(1.0 * Math.cos(a), 0, 1.0 * Math.sin(a)), L3(0.38 * Math.cos(a), 0.75, 0.38 * Math.sin(a)), 0.06 * M, 6, cMadera); }
          for (let i = 0; i < 8; i++) { const a = TAU * hz(i, 65), d = 1.3 + 0.6 * hz(i, 66); gema(tm, L3(d * Math.cos(a), 0.06, d * Math.sin(a)), 0.15 * M, 0.08 * M, 0.12 * M, a, cTierraM.clone().multiplyScalar(0.85)); }
          mk(tm, gT, 4);
        }

        // ================= los voladores: figuras sin rostro, ropa en tres colores; el cuerpo en la cintura (pivote)
        const nV = clamp(p.voladores | 0, 1, 4), vol = [];
        const unidad = malla.nueva(); tubo(unidad, [0, 0, 0], [0, M, 0], 0.03 * M, 6, cMecate); const geoCuerda = malla.geometria(unidad);
        const matCuerda = malla.material({}); mats.push(matCuerda);
        for (let i = 0; i < nV; i++) {
          const gv = new THREE.Group(); gv.rotation.order = "YZX"; scene.add(gv);
          const cu = malla.nueva(), ropa = i % 2 ? cRopa2 : cRopa1, ropaB = i % 2 ? cRopa1 : cRopa2;
          tubo(cu, [0, 0, 0], [0, 0.5 * M, 0], 0.17 * M, 10, ropa, 0.19 * M);                   // el torso
          tubo(cu, [0, 0.06 * M, 0], [0, 0.16 * M, 0], 0.18 * M, 10, cRopa3);                   // la faja
          tubo(cu, [0, 0.3 * M, 0], [0, 0.36 * M, 0], 0.185 * M, 10, ropaB);                    // la banda del pecho
          tubo(cu, [0, 0.5 * M, 0], [0, 0.58 * M, 0], 0.06 * M, 8, cPiel);                       // el cuello
          gema(cu, [0, 0.7 * M, 0], 0.11 * M, 0.13 * M, 0.11 * M, 0, cPiel);                      // la cabeza, sin rostro
          gema(cu, [-0.01 * M, 0.76 * M, 0], 0.112 * M, 0.08 * M, 0.112 * M, 0, cRopa3);          // el pelo
          const mC = mk(cu, gv, 6);
          const miembro = (px, py, pz, largo, rad, col, col2) => {
            const gm = new THREE.Group(); gm.position.set(px * M, py * M, pz * M); gv.add(gm);
            const a = malla.nueva(); tubo(a, [0, 0, 0], [0, -largo * 0.55 * M, 0], rad * M, 8, col); tubo(a, [0, -largo * 0.55 * M, 0], [0, -largo * M, 0], rad * 0.85 * M, 8, col2 || col);
            mk(a, gm, 6); return gm;
          };
          const brazoI = miembro(0, 0.47, 0.22, 0.6, 0.055, ropa, cPiel), brazoD = miembro(0, 0.47, -0.22, 0.6, 0.055, ropa, cPiel);
          const piernaI = miembro(0, 0, 0.1, 0.92, 0.075, cRopa3, cRopa3), piernaD = miembro(0, 0, -0.1, 0.92, 0.075, cRopa3, cRopa3);
          const cuerda = new THREE.Mesh(geoCuerda, matCuerda); cuerda.frustumCulled = false; cuerda.renderOrder = 6; scene.add(cuerda);
          // abajo: dónde esperan; arriba: alrededor del palo, junto a la escalera
          const aTop = Math.PI / 2 + (i - (nV - 1) / 2) * 0.75;
          vol.push({ gv, mC, brazoI, brazoD, piernaI, piernaD, cuerda, espera: [3.2 + 0.4 * i, 3 + 0.9 * i], aTop, fase: hz(i, 70) * TAU });
        }

        // ================= el público, los marimbistas, quien atiende los puestos y quien pasea
        const PG = 1.0, pub = clamp(Math.round(p.publico), 0, 200);
        const genteP = [];
        for (let i = 0; genteP.length < pub && i < pub * 6; i++) {
          const a = Math.PI * (-1 + 0.16 + 1.68 * hz(i, 80)), rad = 12.5 + 10.5 * Math.sqrt(hz(i, 81));
          const u = rad * Math.cos(a), v = rad * Math.sin(a);
          if (Math.hypot(u - MARIMBA.u, v - MARIMBA.v) < 4.2) continue;
          if (Math.abs(v) > 26.5 || u > 26.5) continue;
          const l = Math.hypot(u, v) || 1, ga = (hz(i, 82) - 0.5) * 0.5, ca = Math.cos(ga), sa = Math.sin(ga);
          genteP.push({ u, v, du: (-u / l) * ca - (-v / l) * sa, dv: (-u / l) * sa + (-v / l) * ca, pose: ["de_pie", "de_pie", "de_pie", "hablar", "gesticular"][Math.floor(hz(i, 83) * 5)] });
        }
        const flPub = genteP.length ? ctx.flota("persona", genteP.length, { tamano: PG, orden: 6, semilla: (p.semilla * 13 + np * 7) % 991, pose: (i) => genteP[i].pose }) : null;
        const mar = p.marimba ? [-0.85, 0, 0.85].map((d) => ({ u: MARIMBA.u + d, v: MARIMBA.v - 0.62 })) : [];
        const flMar = mar.length ? ctx.flota("persona", mar.length, { tamano: PG, orden: 6, semilla: (p.semilla * 29 + 3) % 977, pose: (i) => ({ nombre: "clasificar", mesa: 0.9, periodo: 0.42 + 0.05 * i, fase: 0.3 * i }) }) : null;
        const ven = puestos.map((pu) => ({ u: pu.u - pu.fr[0] * 0.5, v: pu.v - pu.fr[1] * 0.5, du: pu.fr[0], dv: pu.fr[1] }));
        const flVen = ctx.flota("persona", ven.length, { tamano: PG, orden: 6, semilla: (p.semilla * 31 + 5) % 983, pose: "atender" });
        const nCam = Math.max(4, Math.round(pub * 0.08)), cam = [];
        for (let i = 0; i < nCam; i++) { const s = i % 2 ? 1 : -1; cam.push({ v: s * (26.2 - 0.8 * hz(i, 90)), u0: -22 + 10 * hz(i, 91), L: 18 + 20 * hz(i, 92), vel: 0.9 + 0.4 * hz(i, 93), s0: hz(i, 94) }); }
        const flCam = ctx.flota("persona", nCam, { tamano: PG, orden: 6, semilla: (p.semilla * 19 + np * 5) % 983 });

        // ¿qué fases nombra algún evento de esta maqueta? (la fase manda)
        const evs = ((ctx.M && ctx.M.eventos) || []).filter((e) => e.pieza === p.id && e.tipo === "fase" && FASES.includes(e.nombre));
        const manda = new Set(evs.map((e) => e.nombre));
        const st = { plantar: 1, subir: 1, atar: 1, descenso: 0, pos: [] };
        const s = { id: p.id, M, W2, D2, E, mats, g, tilt, giro, gT, mHoyo, mEnr, nEnr, NW, vol, nV, st, manda,
          descenso: clamp(p.descenso, 0, 1), vueltas: clamp(p.vueltas, 1, 60), escalera: p.escalera !== false, genteP, flPub, mar, flMar, ven, flVen, cam, flCam };
        MAQ.PALOVOLADOR.piezas[p.id] = { H, HM, estado: () => ({ plantar: st.plantar, subir: st.subir, atar: st.atar, descenso: st.descenso }), volador: (i) => st.pos[i] || null };
        return s;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo && !(m.uniforms.uBrillo.value > 1.5)) m.uniforms.uBrillo.value = 1 + 0.35 * kb;
        // ---- las fases (la que un evento nombra, manda)
        const idx = FASES.map((n) => s.manda.has(n));
        const F = (k) => {
          if (idx[k]) return clamp(ctx.fase(s.id, FASES[k]), 0, 1);
          if (idx.some((x, j) => x && j > k)) return 1;
          if (idx.some((x, j) => x && j < k)) return 0;
          return k === 3 ? s.descenso : 1;
        };
        const pl = F(0), su = F(1), at = F(2), de = F(3);
        Object.assign(s.st, { plantar: pl, subir: su, atar: at, descenso: de });
        // ---- plantar: de tendido (hacia −u) a erguido; luego la tierra y las estacas
        const th = (Math.PI / 2) * (1 - lisa(0, 0.7, pl)), sn = Math.sin(th);
        s.tilt.rotation.z = th; s.tilt.position.y = 0.75 * sn * s.M;
        const kt = lisa(0.7, 1, pl);
        s.gT.visible = kt > 0.001; s.gT.scale.set(1, Math.max(0.001, kt), 1);
        if (s.mHoyo) s.mHoyo.visible = kt < 0.999;
        // ---- el giro de la punta: al atar se enrolla (3 vueltas en un sentido) y al bajar se desenrolla `vueltas` veces
        const ga = 0.5 * (de + lisa(0, 1, de));
        const alfa = -TAU * 3 * lisa(0, 1, at) + TAU * s.vueltas * ga;
        s.giro.rotation.y = alfa;
        const quedan = at < 1 ? lisa(0, 1, at) : 1 - de;
        s.mEnr.geometry.setDrawRange(0, Math.round(clamp(quedan, 0, 1) * s.NW) * (s.nEnr / s.NW));
        // ---- los voladores
        const V3 = (u, v, h) => s.E(u, v, h);
        const n = s.nV, Y = { up: new ctx.THREE.Vector3(0, 1, 0), dir: new ctx.THREE.Vector3() };
        const rMax = 9.5;
        s.vol.forEach((vo, i) => {
          const t0 = i / (n + 0.5), t1 = (i + 1.5) / (n + 0.5), ks = clamp((su - t0) / (t1 - t0), 0, 1);
          let u, v, h, yaw, pitch = 0, brazos = 0.15, piernas = 0, cuerda = null;
          const [eu, ev] = vo.espera, topU = 0.62 * Math.cos(vo.aTop), topV = 0.62 * Math.sin(vo.aTop);
          // por dónde suben: la escalera (a 0.55 m de ella) o, sin escalera, abrazados al tronco (su radio + el cuerpo)
          const sv = (hh) => s.escalera ? ESC.v + 0.55 : 0.34 - 0.15 * clamp(hh, 0, H) / H + 0.3;
          if (de <= 0) {
            if (ks <= 0) { u = eu; v = ev; h = 0.95; yaw = Math.atan2(-ev, -eu); }
            else if (ks < 0.15) { const m = lisa(0, 0.15, ks); u = eu + (0 - eu) * m; v = ev + (sv(0.95) - ev) * m; h = 0.95; yaw = Math.atan2(sv(0.95) - ev, -eu); piernas = 0.5 * Math.sin(TAU * t * 1.6 + vo.fase); }
            else if (ks < 0.9) {
              const m = (ks - 0.15) / 0.75; u = 0; h = 0.95 + m * (ESC.top - 0.6); v = sv(h); yaw = -Math.PI / 2;
              const w = Math.sin(TAU * (m * (s.escalera ? 18 : 12))); brazos = 2.6 + 0.35 * w; piernas = (s.escalera ? 0.6 : 0.8) * w;
            } else { const m = lisa(0.9, 1, ks), v0 = sv(ESC.top + 0.35); u = topU * m; v = v0 + (topV - v0) * m; h = ESC.top + 0.35; yaw = Math.atan2(-v, -u); brazos = 2.4; }
            if (ks >= 1) { u = topU; v = topV; h = ESC.top + 0.35; yaw = Math.atan2(-v, -u); brazos = 2.4; }
            if (at > 0.6 && ks >= 1) cuerda = true;
          } else {
            // el descenso: la posición sale del giro del marco; el radio crece y la altura baja hasta el suelo
            const fi = alfa + Math.PI / 4 + TAU * i / n;
            const rr = 0.75 + (rMax - 0.75) * Math.pow(Math.sin(Math.PI / 2 * clamp(de / 0.75, 0, 1)), 1.3);
            const hh = (HM - 0.9) - (HM - 0.9 - 0.95) * lisa(0, 1, de);
            const fu = rr * Math.cos(fi), fv = rr * Math.sin(fi);
            const m = lisa(0, 0.06, de);
            u = topU + (fu - topU) * m; v = topV + (fv - topV) * m; h = ESC.top + 0.35 + (hh - ESC.top - 0.35) * m;
            yaw = fi - Math.PI / 2;                     // de frente hacia donde avanza (el marco gira en +α)
            pitch = 1.1 * m * (1 - lisa(0.9, 1, de)); brazos = 1.57 * m + 0.15 * (1 - m); piernas = 0.15 * Math.sin(TAU * t * 0.7 + vo.fase);
            cuerda = true;
          }
          // poner el cuerpo: la cintura en (u, v, h); el rumbo `yaw` en (u, v) → three
          const [x, y, z] = V3(u, v, h); vo.gv.position.set(x, y, z);
          const [dx, dy] = s.D2(Math.cos(yaw), Math.sin(yaw)); vo.gv.rotation.y = Math.atan2(dy, dx); vo.gv.rotation.z = -pitch;
          if (brazos < 2) { vo.brazoI.rotation.set(-brazos, 0, 0); vo.brazoD.rotation.set(brazos, 0, 0); }   // abiertos a los lados
          else { vo.brazoI.rotation.set(0, 0, brazos); vo.brazoD.rotation.set(0, 0, 2 * 2.6 - brazos - 0.2); }  // arriba, al palo
          vo.piernaI.rotation.set(0, 0, piernas); vo.piernaD.rotation.set(0, 0, -piernas);
          s.st.pos[i] = { u, v, h };
          // la cuerda: de la esquina del marco (gira con α) a la cintura
          if (cuerda && pl >= 1) {
            const fi = alfa + Math.PI / 4 + TAU * i / n, RMk = MARCO * Math.SQRT2;
            const A = V3(RMk * Math.cos(fi), RMk * Math.sin(fi), HM);
            const d = [x - A[0], y - A[1], z - A[2]], L = Math.hypot(...d) || 1;
            vo.cuerda.visible = true; vo.cuerda.position.set(A[0], A[1], A[2]);
            Y.dir.set(d[0] / L, d[1] / L, d[2] / L); vo.cuerda.quaternion.setFromUnitVectors(Y.up, Y.dir); vo.cuerda.scale.set(1, L / s.M, 1);
          } else vo.cuerda.visible = false;
        });
        // ---- la gente
        if (s.flPub) { s.genteP.forEach((a, i) => { const [x, y] = s.W2(a.u, a.v), [dx, dy] = s.D2(a.du, a.dv); s.flPub.poner(i, x, y, dx, dy, 1, 0, 0); }); s.flPub.listo(); }
        if (s.flMar) { s.mar.forEach((a, i) => { const [x, y] = s.W2(a.u, a.v), [dx, dy] = s.D2(0, 1); s.flMar.poner(i, x, y, dx, dy, 1, 0, 0); }); s.flMar.listo(); }
        s.ven.forEach((a, i) => { const [x, y] = s.W2(a.u, a.v), [dx, dy] = s.D2(a.du, a.dv); s.flVen.poner(i, x, y, dx, dy, 1, 0, 0); }); s.flVen.listo();
        s.cam.forEach((a, i) => {
          const L = a.L, m = ((a.s0 * 2 * L + a.vel * t) % (2 * L) + 2 * L) % (2 * L), qq = m > L ? 2 * L - m : m, sg = m > L ? -1 : 1;
          const [x, y] = s.W2(a.u0 + qq, a.v), [dx, dy] = s.D2(sg, 0);
          s.flCam.poner(i, x, y, dx, dy, 1, 0, a.vel);
        });
        s.flCam.listo();
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
