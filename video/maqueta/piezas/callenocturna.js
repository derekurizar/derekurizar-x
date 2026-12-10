// Pieza «callenocturna» (ficha: callenocturna.json; reglas: scripts/maqueta_tipos/callenocturna.py): una cuadra GENÉRICA de
// vida nocturna de la capital, sin marcas ni nombres ni texto: de 4 a 6 locales seguidos a lo largo de una acera. Centrada en
// `lugar` (el pie de las fachadas, al medio) y orientada por `rumbo` (u: de las fachadas hacia la calle; v: a su izquierda, a
// lo largo de la acera). Los locales, en este orden (MAQ.CALLENOCTURNA.plan, el mismo que el .py):
//   bar (vidriera cálida, barra con botellas iluminadas, quien atiende y clientes de pie; rótulo de neón de una forma
//   abstracta: copa, anillo, onda, barras o flecha), restaurante-bar con TERRAZA (frente abierto con sus hojas plegadas, toldo
//   con guirnalda de focos, tarima con barandal de jardineras y mesas altas con gente de pie conversando), CLUB NOCTURNO
//   (fachada oscura de listones, marco de neón, marquesina con focos, rótulo de bandera sin letras, cordón con postes, la FILA y
//   el GUARDIA de seguridad privada con chaleco oscuro, sin arma), otro bar, una barra abierta a la acera (cortina enrollada
//   arriba, barra al frente con clientes), otro bar. Un segundo piso en los que toca (ventanas con luz, tinacos y aires).
//   A los lados, dos edificios vecinos con la cortina bajada. La acera de losetas con su bordillo, faroles de brazo, dos árboles,
//   la calle con su carril de estacionamiento (carros parados), dos carriles y la acera de enfrente con su seto.
// Lo que se mueve (puro de t; calma, nada violento): la gente conversa en la terraza y en las barras, la fila avanza y alguien
// entra al club (cada 9 s), el guardia hace pasar, peatones por la acera, un carro pasa por cada carril; con `patrulla`, una
// patrulla genérica (sin rótulo) pasa despacio —o queda estacionada— con su baliza azul y roja suave. Los neones respiran.
// De noche (ctx.ES.noche): la luz sale de los locales y los faroles (partes con `luz`, halos y charcos en la acera); de día,
// los tubos apagados y los vidrios oscuros. Sin colores escritos; sin texto, sin marcas, sin armas.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  // ---- la traza (la misma en scripts/maqueta_tipos/callenocturna.py)
  const ORDEN = ["bar", "terraza", "club", "bar", "barra", "bar"];
  const ANCHO = [7.4, 10.0, 9.4, 8.0, 6.6, 7.2];
  const PISOS = [2, 1, 2, 1, 1, 2];
  const H0 = 0.15, UA = 5.2, UC = UA + 12, PROF = 11, HG = 4.0, HP = 3.2;
  const plan = (n) => {
    n = Math.max(4, Math.min(6, n | 0));
    const LT = ANCHO.slice(0, n).reduce((a, b) => a + b, 0);
    let v = -LT / 2;
    const locales = ORDEN.slice(0, n).map((tipo, i) => { const L = { tipo, i, v0: v, v1: v + ANCHO[i], w: ANCHO[i], pisos: PISOS[i] }; v += ANCHO[i]; return L; });
    const club = locales.find((L) => L.tipo === "club"), ter = locales.find((L) => L.tipo === "terraza");
    return { n, LT, VA: LT / 2 + 8, locales, puerta: (club.v0 + club.v1) / 2, terraza: (ter.v0 + ter.v1) / 2 };
  };
  MAQ.CALLENOCTURNA = { ORDEN, ANCHO, PISOS, H0, UA, UC, plan, piezas: {} };
  const SRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
  const s3 = (x) => { const v = Math.max(0, Math.min(1, x)); return v * v * (3 - 2 * v); };
  const fr = (x) => ((x % 1) + 1) % 1;

  MAQ.PIEZAS.callenocturna = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, dia = !!ES.dia;
      const c = new THREE.Color();
      // un color vivo: el mismo tono con su canal mayor en 1 (los neones y la baliza, de cualquier paleta)
      const vivo = (col, k = 1) => { const m = Math.max(col.r, col.g, col.b, 1e-4); return col.clone().multiplyScalar(k / m); };
      // ---- los tonos (todos del estilo)
      const cLoseta = tonos.pavimento.clone().lerp(tonos.muro, 0.35).multiplyScalar(dia ? 0.95 : 1.05);
      const cBord = tonos.pavimento.clone().lerp(lin(COL.costa), 0.3).multiplyScalar(dia ? 1.0 : 1.15);
      const cAsf = tonos.asfalto.clone().multiplyScalar(dia ? 1.0 : 1.1);
      const cPintura = lin(COL.costa).lerp(tonos.pavimento, 0.25).multiplyScalar(dia ? 0.95 : 0.8);
      const cEstuco = tonos.muro.clone().lerp(lin(COL.costa), 0.3);
      const cMarco = tonos.linea.clone().lerp(tonos.asfalto, 0.4);
      const cNegro = tonos.linea.clone().lerp(tonos.asfalto, 0.25).multiplyScalar(0.8);
      const cOscuro = tonos.linea.clone().lerp(lin(COL.mar_hondo || COL.mar), 0.25).lerp(tonos.muro, 0.12);
      const cAcero = tonos.pavimento.clone().lerp(lin(COL.costa), 0.45).multiplyScalar(1.1);
      const cMadera = lin(COL.tierra_media).lerp(lin(COL.tierra_alta), 0.3).multiplyScalar(0.8);
      const cVerde = tonos.verde.clone().lerp(tonos.campo, 0.3).multiplyScalar(0.85);
      const cTierra = lin(COL.tierra_media).multiplyScalar(0.5);
      const cLuz = lin(COL.luces || COL.luz);
      const cCalida = cLuz.clone().lerp(lin(COL.tierra_alta), 0.3);
      const cVidrio = lin(COL.luz).lerp(tonos.agua, 0.35).lerp(lin(COL.costa), 0.2);
      const cAzul = vivo(lin(COL.mar).lerp(lin(COL.luz), 0.12)), cRojo = vivo(tonos.mal.clone());
      const NEON = [vivo(tonos.acento.clone()), cAzul.clone(), cRojo.clone(), vivo(tonos.medio.clone()), vivo(tonos.bien.clone()), vivo(lin(COL.costa).lerp(lin(COL.luz), 0.2))];
      const fachadas = [tonos.muro.clone().lerp(lin(COL.tierra_alta), 0.3), tonos.muro.clone().multiplyScalar(0.9), tonos.techo.clone().lerp(tonos.muro, 0.4),
        tonos.muro.clone().lerp(tonos.pavimento, 0.45), lin(COL.tierra_media).lerp(tonos.muro, 0.55)];
      const kInt = noche ? 0.62 : 0;           // cuánto emite el interior de un local de noche (la luz que sale)

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const base0 = ctx.altura(p.x, p.y);
        const W = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, h) => { const [x, y] = W(u, v); return [x, base0 + h * M, -y]; };
        const D = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const P = plan(p.locales), VA = P.VA;
        // ---- caras con la luz horneada (como cafeteriacalle)
        const cara = (acc, Q, col, ref, f = 1) => {
          const [A, B, , Dd] = Q, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [Dd[0] - A[0], Dd[1] - A[1], Dd[2] - A[2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
          if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const l = sombra(nx, ny, nz) * f, q = acc.pos.length / 3;
          for (const v of Q) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
          acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        };
        const cj = (acc, a0, a1, b0, b1, c0, c1, col, op = {}) => {
          const C = E((a0 + a1) / 2, (b0 + b1) / 2, (c0 + c1) / 2);
          const caras = [
            [[a0, b0, c1], [a1, b0, c1], [a1, b1, c1], [a0, b1, c1]],
            [[a0, b0, c0], [a1, b0, c0], [a1, b0, c1], [a0, b0, c1]],
            [[a0, b1, c0], [a1, b1, c0], [a1, b1, c1], [a0, b1, c1]],
            [[a0, b0, c0], [a0, b1, c0], [a0, b1, c1], [a0, b0, c1]],
            [[a1, b0, c0], [a1, b1, c0], [a1, b1, c1], [a1, b0, c1]],
            [[a0, b0, c0], [a1, b0, c0], [a1, b1, c0], [a0, b1, c0]],
          ];
          caras.forEach((q, k) => {
            if ((k === 0 && op.sinTope) || (k === 5 && !op.base)) return;
            const V = q.map((a) => E(a[0], a[1], a[2])), m = [0, 1, 2].map((j) => (V[0][j] + V[1][j] + V[2][j] + V[3][j]) / 4 - C[j]);
            cara(acc, V, k === 0 && op.tope ? op.tope : col, m, 1);
          });
        };
        const losa = (acc, u0, u1, v0, v1, h, cu, cv, col) => {
          const nu = Math.max(1, Math.round((u1 - u0) / cu)), nv = Math.max(1, Math.round((v1 - v0) / cv)), l = sombra(0, 1, 0);
          for (let i = 0, k = 0; i < nu; i++) for (let j = 0; j < nv; j++, k++) {
            const a = u0 + (u1 - u0) * i / nu, b = u0 + (u1 - u0) * (i + 1) / nu, e = v0 + (v1 - v0) * j / nv, f = v0 + (v1 - v0) * (j + 1) / nv;
            const cc = col((a + b) / 2, (e + f) / 2, k, i, j), q = acc.pos.length / 3;
            for (const [uu, vv] of [[a, e], [b, e], [b, f], [a, f]]) { const Q = E(uu, vv, h); acc.pos.push(Q[0], Q[1], Q[2]); acc.col.push(cc.r * l, cc.g * l, cc.b * l); }
            acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
        };
        const cono = (acc, u, v, h0, h1, r0, r1, seg, col, tapa, base) => {
          for (let i = 0; i < seg; i++) {
            const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg, am = (a0 + a1) / 2;
            const Q = [E(u + r0 * Math.cos(a0), v + r0 * Math.sin(a0), h0), E(u + r0 * Math.cos(a1), v + r0 * Math.sin(a1), h0),
              E(u + r1 * Math.cos(a1), v + r1 * Math.sin(a1), h1), E(u + r1 * Math.cos(a0), v + r1 * Math.sin(a0), h1)];
            const O = E(u + Math.cos(am), v + Math.sin(am), (h0 + h1) / 2), C0 = E(u, v, (h0 + h1) / 2);
            cara(acc, Q, col, [O[0] - C0[0], (r0 - r1) * M * 0.5, O[2] - C0[2]]);
            if (tapa) { const T0 = E(u, v, h1); cara(acc, [Q[3], Q[2], T0, T0], tapa, [0, 1, 0]); }
            if (base) { const T0 = E(u, v, h0); cara(acc, [Q[0], Q[1], T0, T0], base, [0, -1, 0]); }
          }
        };
        const cil = (acc, u, v, h0, h1, rr, seg, col, tapa) => cono(acc, u, v, h0, h1, rr, rr, seg, col, tapa);
        const barra = (acc, A, B, rr, col, lados = 4) => {
          const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
          let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1); p1 = p1.map((x) => x / pl);
          const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
          for (let i = 0; i < lados; i++) {
            const t0 = TAU * i / lados, t1 = TAU * (i + 1) / lados, o = (t) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr);
            const va = o(t0), vb = o(t1), nm = o((t0 + t1) / 2);
            cara(acc, [[A[0] + va[0], A[1] + va[1], A[2] + va[2]], [A[0] + vb[0], A[1] + vb[1], A[2] + vb[2]],
              [B[0] + vb[0], B[1] + vb[1], B[2] + vb[2]], [B[0] + va[0], B[1] + va[1], B[2] + va[2]]], col, nm);
          }
        };
        const ico = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
        const bola = (acc, u, v, h, ru, rh, col, k) => {
          const P0 = E(u, v, h);
          for (let i = 0; i < ico.length; i += 9) {
            const vs = [];
            for (let j = 0; j < 9; j += 3) {
              const w = 1 + 0.12 * (hz(k * 131 + ((i + j) % 97), 5) - 0.5);
              const [x, y] = W(u + ico[i + j] * ru * w, v - ico[i + j + 2] * ru * w);
              vs.push([x, P0[1] + ico[i + j + 1] * rh * w * M, -y]);
            }
            const e1 = [vs[1][0] - vs[0][0], vs[1][1] - vs[0][1], vs[1][2] - vs[0][2]], e2 = [vs[2][0] - vs[0][0], vs[2][1] - vs[0][1], vs[2][2] - vs[0][2]];
            let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
            const cx = (vs[0][0] + vs[1][0] + vs[2][0]) / 3 - P0[0], cy = (vs[0][1] + vs[1][1] + vs[2][1]) / 3 - P0[1], cz = (vs[0][2] + vs[1][2] + vs[2][2]) / 3 - P0[2];
            if (nx * cx + ny * cy + nz * cz < 0) { nx = -nx; ny = -ny; nz = -nz; }
            const n = Math.hypot(nx, ny, nz) || 1, sb = sombra(nx / n, ny / n, nz / n);
            c.copy(col).multiplyScalar(sb * (0.86 + 0.24 * hz(k * 977 + i, 6)));
            const q = acc.pos.length / 3;
            for (const X of vs) { acc.pos.push(X[0], X[1], X[2]); acc.col.push(c.r, c.g, c.b); }
            acc.idx.push(q, q + 1, q + 2);
          }
        };
        const quad = (acc, Q, col) => { const q = acc.pos.length / 3; for (const X of Q) { acc.pos.push(X[0], X[1], X[2]); acc.col.push(col.r, col.g, col.b); } acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3); };
        // lo que se añade dentro de `fn` emite `v` (malla con material `luz`)
        const conLuz = (acc, v, fn) => { const q = acc.pos.length / 3; fn(); malla.marcarLuz(acc, q, v); };

        const suelo = malla.nueva(), solido = malla.nueva(), interior = malla.nueva(), vidrio = malla.nueva(), luzM = malla.nueva(), luzA = malla.nueva(), muebles = malla.nueva();
        const brillos = [];      // [punto de escena, color, tamaño en m, intensidad]: los halos de los neones, focos y faroles (de noche)
        const halo = (u, v, h, col, tam, k) => { if (noche) brillos.push([E(u, v, h), col, tam, k]); };
        // un charco de luz en el suelo (o en una pared: `pared` = la cara está en u fijo): centro a color, borde a negro
        const charco = (u, v, h, ru, rv, col) => {
          const n = 18, q = luzA.pos.length / 3;
          luzA.pos.push(...E(u, v, h)); luzA.col.push(col.r, col.g, col.b);
          for (const [f, a] of [[0.45, 0.55], [1, 0]]) for (let i = 0; i < n; i++) {
            const t0 = TAU * i / n; luzA.pos.push(...E(u + ru * f * Math.cos(t0), v + rv * f * Math.sin(t0), h)); luzA.col.push(col.r * a, col.g * a, col.b * a);
          }
          for (let i = 0; i < n; i++) { const j = (i + 1) % n; luzA.idx.push(q, q + 1 + i, q + 1 + j); luzA.idx.push(q + 1 + i, q + 1 + n + i, q + 1 + n + j, q + 1 + i, q + 1 + n + j, q + 1 + j); }
        };
        // el lavado de luz sobre una fachada (u fijo): fuerte abajo (h0), nada arriba (h1)
        const lavado = (u, v0, v1, h0, h1, col) => {
          const q = luzA.pos.length / 3, vm = (v0 + v1) / 2;
          for (const [vv, hh, a] of [[v0, h0, 0], [vm, h0, 1], [v1, h0, 0], [v0, h1, 0], [vm, h1, 0], [v1, h1, 0]]) { luzA.pos.push(...E(u, vv, hh)); luzA.col.push(col.r * a, col.g * a, col.b * a); }
          luzA.idx.push(q, q + 1, q + 4, q, q + 4, q + 3, q + 1, q + 2, q + 5, q + 1, q + 5, q + 4);
        };
        // un tubo de neón por una polilínea en el plano de la fachada (u fijo): [[v, h], …]
        const neon = (u, pts, col, cerrado = false, grosor = 0.035) => {
          const tubo = noche ? col : col.clone().lerp(tonos.muro, 0.45).multiplyScalar(0.75);
          const L = cerrado ? pts.concat([pts[0]]) : pts;
          conLuz(luzM, noche ? 1 : 0, () => { for (let k = 1; k < L.length; k++) barra(luzM, E(u, L[k - 1][0], L[k - 1][1]), E(u, L[k][0], L[k][1]), grosor * M, tubo, 4); });
          for (let k = 1; k < L.length; k++) {
            const [a0, b0] = L[k - 1], [a1, b1] = L[k], n = Math.max(1, Math.round(Math.hypot(a1 - a0, b1 - b0) / 0.45));
            for (let j = 0; j < n; j++) halo(u + 0.05, a0 + (a1 - a0) * (j + 0.5) / n, b0 + (b1 - b0) * (j + 0.5) / n, col, 0.9, 0.16);
          }
        };
        const soportes = (u, pts) => { for (let k = 0; k < pts.length; k += 2) cj(solido, -0.02, u - 0.01, pts[k][0] - 0.02, pts[k][0] + 0.02, pts[k][1] - 0.02, pts[k][1] + 0.02, cMarco); };
        // las formas de los rótulos: sin letras, sin números
        const forma = (tipo, vc, hc, s) => {
          if (tipo === 0) return [[vc - 0.45 * s, hc + 0.35 * s], [vc + 0.45 * s, hc + 0.35 * s], [vc + 0.05 * s, hc - 0.05 * s], [vc + 0.05 * s, hc - 0.35 * s],
            [vc + 0.25 * s, hc - 0.4 * s], [vc - 0.25 * s, hc - 0.4 * s], [vc - 0.05 * s, hc - 0.35 * s], [vc - 0.05 * s, hc - 0.05 * s]];   // la copa
          if (tipo === 1) { const q = []; for (let i = 0; i < 16; i++) q.push([vc + 0.42 * s * Math.cos(TAU * i / 16), hc + 0.36 * s * Math.sin(TAU * i / 16)]); return q; }   // el anillo
          if (tipo === 2) { const q = []; for (let i = 0; i <= 12; i++) q.push([vc - 0.9 * s + 1.8 * s * i / 12, hc + 0.18 * s * Math.sin(TAU * i / 6)]); return q; }        // la onda
          return [[vc - 0.6 * s, hc - 0.25 * s], [vc, hc + 0.25 * s], [vc + 0.6 * s, hc - 0.25 * s]];                                                          // la flecha
        };

        // ================= el suelo: la acera, el bordillo, la calle con sus rayas, la acera de enfrente
        losa(suelo, -0.05, UA - 0.18, -VA, VA, H0, 0.6, 0.6, (u, v, k, i, j) => c.copy(cLoseta).multiplyScalar(0.9 + 0.1 * hz(i * 211 + j, 7) + ((i + j) % 2 ? 0.03 : -0.02)).clone());
        cj(solido, -0.05, UA - 0.18, -VA, VA, 0, H0 - 0.003, cLoseta.clone().multiplyScalar(0.8), { sinTope: true });
        cj(solido, UA - 0.18, UA, -VA, VA, 0, H0 + 0.01, cBord, { tope: cBord.clone().multiplyScalar(1.08) });
        losa(suelo, UA, UC, -VA, VA, 0.02, 1.5, 1.5, (u, v, k) => c.copy(cAsf).multiplyScalar(0.92 + 0.12 * hz(k, 8)).clone());
        losa(suelo, UA, UA + 0.45, -VA, VA, 0.025, 0.45, 2, () => cAsf.clone().multiplyScalar(0.8));
        losa(suelo, UC - 0.45, UC, -VA, VA, 0.025, 0.45, 2, () => cAsf.clone().multiplyScalar(0.8));
        for (let v = -VA + 1; v < VA - 2; v += 6) losa(suelo, UA + 6.12, UA + 6.27, v, v + 3, 0.03, 0.15, 3, () => cPintura);   // la línea discontinua
        losa(suelo, UA + 2.45, UA + 2.55, -VA, VA, 0.03, 0.1, 6, () => cPintura.clone().multiplyScalar(0.7));                  // el carril de estacionamiento
        for (let v = -VA + 3; v < VA - 3; v += 6) losa(suelo, UA + 0.3, UA + 2.45, v, v + 0.1, 0.03, 2.1, 0.1, () => cPintura.clone().multiplyScalar(0.6));
        cj(solido, UC, UC + 0.18, -VA, VA, 0, H0 + 0.01, cBord, { tope: cBord.clone().multiplyScalar(1.08) });
        losa(suelo, UC + 0.18, UC + 3.6, -VA, VA, H0, 0.6, 0.6, (u, v, k, i, j) => c.copy(cLoseta).multiplyScalar(0.86 + 0.1 * hz(i * 97 + j, 9)).clone());
        cj(solido, UC + 0.18, UC + 3.6, -VA, VA, 0, H0 - 0.003, cLoseta.clone().multiplyScalar(0.8), { sinTope: true });
        // el seto y el muro bajo de enfrente (un parque o un lote; sin rótulos)
        cj(solido, UC + 3.6, UC + 4.0, -VA, VA, H0, 0.75, cEstuco.clone().multiplyScalar(0.85), { tope: cEstuco });
        for (let v = -VA + 1, k = 0; v < VA - 1; v += 1.6, k++) bola(muebles, UC + 4.3, v, 1.2, 0.55, 0.6 + 0.15 * hz(k, 10), cVerde.clone().multiplyScalar(0.7 + 0.2 * hz(k, 11)), 600 + k);
        // el piso detrás de todo (lo que asoma entre las fachadas y el fondo)
        losa(suelo, -PROF - 2, -0.05, -VA, VA, H0, 4, 4, () => cAsf.clone().multiplyScalar(0.85));

        // ================= los vecinos de los extremos: más altos, ventanas apagadas y alguna encendida, la cortina bajada
        const vecino = (v0, v1, alto, col, k0) => {
          cj(solido, -PROF, 0, v0, v1, H0, alto, col, { tope: col.clone().multiplyScalar(0.9) });
          cj(solido, -0.02, 0.18, v0, v1, alto - 0.35, alto - 0.18, col.clone().multiplyScalar(1.12));
          cj(solido, 0, 0.06, v0, v1, H0, 0.55, col.clone().multiplyScalar(0.78));
          for (let f = 0; f < Math.floor((alto - 4.4) / 3.0); f++) {
            const h0 = 4.6 + f * 3.0, n = Math.max(1, Math.round((v1 - v0) / 2.4));
            for (let k = 0; k < n; k++) {
              const vc = v0 + (v1 - v0) * (k + 0.5) / n, on = noche && hz(k * 7 + f + k0, 12) > 0.7;
              cj(solido, 0, 0.05, vc - 0.6, vc + 0.6, h0, h0 + 1.5, cMarco);
              conLuz(luzM, on ? 0.8 : 0, () => quad(luzM, [E(0.055, vc - 0.52, h0 + 0.08), E(0.055, vc + 0.52, h0 + 0.08), E(0.055, vc + 0.52, h0 + 1.42), E(0.055, vc - 0.52, h0 + 1.42)],
                on ? cCalida.clone().multiplyScalar(0.55) : cVidrio.clone().multiplyScalar(dia ? 0.35 : 0.18)));
              cj(solido, 0, 0.14, vc - 0.7, vc + 0.7, h0 - 0.08, h0, col.clone().multiplyScalar(1.15));
            }
          }
          const a = v0 + 0.8, b = v1 - 0.8;           // la cortina metálica bajada, de costillas
          cj(solido, 0, 0.12, a - 0.15, b + 0.15, H0, 3.25, cMarco);
          for (let h = H0 + 0.05; h < 2.9; h += 0.12) cj(solido, 0.12, 0.16, a, b, h, h + 0.08, cAcero.clone().multiplyScalar(0.62 + 0.04 * ((h * 10) % 2)));
          cj(solido, 0.12, 0.3, a - 0.1, b + 0.1, 2.95, 3.3, cMarco.clone().multiplyScalar(1.2));
        };
        vecino(-VA, -P.LT / 2, 10.6 + 3 * Math.floor(hz(2, 13) * 2), fachadas[Math.floor(hz(3, 13) * fachadas.length)].clone().multiplyScalar(0.8), 0);
        vecino(P.LT / 2, VA, 10.6 + 3 * Math.floor(hz(4, 13) * 2), fachadas[Math.floor(hz(5, 13) * fachadas.length)].clone().multiplyScalar(0.8), 50);

        // ================= los locales
        const ofsN = Math.floor(hz(6, 14) * NEON.length), ofsF = Math.floor(hz(7, 14) * 4);
        const gente = clamp(p.gente | 0, 0, 3);
        const civiles = [];          // {u, v, du, dv, pose, lev, local}: quienes están quietos (terraza, barras)
        const mesas = [];
        const aceraLuz = [];         // [v0, v1, color]: los charcos de cada local en la acera
        let ter = null, club = null;
        P.locales.forEach((L, li) => {
          const { v0, v1, w, tipo } = L, alto = L.pisos === 2 ? HG + HP : HG, ng = (li + ofsN) % NEON.length, cN = NEON[ng];
          const fam = tipo === "club" ? cOscuro : fachadas[(li + Math.floor(hz(li, 15) * 3)) % fachadas.length];
          const vm = (v0 + v1) / 2;
          // ---- el cuerpo de atrás, la losa entre pisos, el techo, el pretil, las pilastras
          cj(solido, -PROF, -6.3, v0, v1, H0, alto, fam.clone().multiplyScalar(0.8), { tope: tonos.techo.clone().multiplyScalar(0.85) });
          cj(solido, -6.3, -0.3, v0, v1, HG, HG + 0.25, fam.clone().multiplyScalar(0.85), { base: true, tope: tonos.techo.clone().multiplyScalar(0.85) });
          if (L.pisos === 2) cj(solido, -6.3, -0.3, v0, v1, HG + 0.25, alto, fam.clone().multiplyScalar(0.9), { tope: tonos.techo.clone().multiplyScalar(0.85) });
          cj(solido, -0.32, 0.06, v0, v1, alto, alto + 0.7, fam.clone().multiplyScalar(1.05), { tope: fam.clone().multiplyScalar(1.15) });
          cj(solido, -0.32, 0.14, v0, v0 + 0.3, H0, alto + 0.7, fam.clone().multiplyScalar(0.95));
          cj(solido, -0.32, 0.14, v1 - 0.3, v1, H0, alto + 0.7, fam.clone().multiplyScalar(0.95));
          cj(solido, -0.32, 0.1, v0 + 0.3, v1 - 0.3, HG - 0.9, HG + 0.25, fam);                      // la franja del rótulo (lisa)
          cj(solido, 0.1, 0.16, v0 + 0.3, v1 - 0.3, HG + 0.2, HG + 0.3, fam.clone().multiplyScalar(1.2));   // la cornisa
          // en el techo: un tinaco y un aire acondicionado
          if (hz(li, 16) > 0.35) cil(solido, -PROF + 2.2, v0 + 1.6 + (w - 3.2) * hz(li, 17), alto + 0.7, alto + 1.75, 0.55, 14, cNegro.clone().multiplyScalar(1.2), cNegro);
          cj(solido, -4.2, -3.1, v1 - 2.4, v1 - 1.4, alto + 0.7, alto + 1.4, cAcero.clone().multiplyScalar(0.8), { tope: cAcero });
          // ---- el segundo piso: ventanas (encendidas por semilla) o, en el club, los listones
          if (L.pisos === 2 && tipo !== "club") {
            cj(solido, -0.3, 0, v0 + 0.3, v1 - 0.3, HG + 0.25, alto, fam.clone().multiplyScalar(0.98));
            const n = Math.max(1, Math.round((w - 0.6) / 2.4));
            for (let k = 0; k < n; k++) {
              const vc = v0 + 0.3 + (w - 0.6) * (k + 0.5) / n, h0 = HG + 0.9, on = noche && hz(li * 9 + k, 18) > 0.35, tv = hz(li * 9 + k, 19) > 0.7;
              cj(solido, 0, 0.06, vc - 0.62, vc + 0.62, h0, h0 + 1.6, cMarco);
              conLuz(luzM, on ? 0.85 : 0, () => quad(luzM, [E(0.065, vc - 0.54, h0 + 0.08), E(0.065, vc + 0.54, h0 + 0.08), E(0.065, vc + 0.54, h0 + 1.52), E(0.065, vc - 0.54, h0 + 1.52)],
                on ? (tv ? cAzul.clone().lerp(cCalida, 0.5).multiplyScalar(0.5) : cCalida.clone().multiplyScalar(0.6)) : cVidrio.clone().multiplyScalar(dia ? 0.35 : 0.18)));
              if (on) cj(solido, 0.065, 0.075, vc - 0.54, vc - 0.18, h0 + 0.08, h0 + 1.52, cCalida.clone().lerp(fam, 0.5).multiplyScalar(0.5));   // la cortina corrida
              cj(solido, 0, 0.16, vc - 0.72, vc + 0.72, h0 - 0.08, h0, fam.clone().multiplyScalar(1.15));
            }
            if (li === 0 || li === 5) {                // un balcón con barandal
              const a = v0 + 0.8, b = v0 + 3.4;
              cj(solido, 0, 0.9, a, b, HG + 0.3, HG + 0.42, fam.clone().multiplyScalar(1.1), { base: true });
              for (let s = a; s <= b + 0.01; s += 0.26) barra(solido, E(0.86, s, HG + 0.42), E(0.86, s, HG + 1.4), 0.015 * M, cNegro);
              barra(solido, E(0.86, a, HG + 1.4), E(0.86, b, HG + 1.4), 0.025 * M, cNegro);
            }
          }
          // ---- el interior a la vista (bar, terraza, barra): piso, fondo, techo, laterales; todo con la luz que sale de noche
          const UF = -6.0;
          const pintaInterior = (op) => conLuz(interior, kInt, () => {
            const cPiso = cMadera.clone().lerp(cCalida, noche ? 0.2 : 0).multiplyScalar(noche ? 0.75 : 0.65);
            losa(interior, UF, -0.3, v0 + 0.3, v1 - 0.3, H0 + 0.004, 0.9, 0.18, (u, v, k, i, j) => c.copy(cPiso).multiplyScalar(0.86 + 0.2 * hz(i * 37 + j * 101 + li, 20)).clone());
            const cPar = fam.clone().lerp(cCalida, noche ? 0.45 : 0.15).multiplyScalar(noche ? 0.75 : 0.8);
            cj(interior, UF - 0.15, UF, v0 + 0.3, v1 - 0.3, H0, HG, cPar);
            cj(interior, UF, -0.3, v0 + 0.3, v0 + 0.32, H0, HG, cPar.clone().multiplyScalar(0.9));
            cj(interior, UF, -0.3, v1 - 0.32, v1 - 0.3, H0, HG, cPar.clone().multiplyScalar(0.9));
            cj(interior, UF, -0.3, v0 + 0.3, v1 - 0.3, HG - 0.06, HG - 0.02, cNegro.clone().lerp(cCalida, 0.2), { base: true, sinTope: true });
            op && op();
          });
          // la contrabarra con botellas iluminadas (repisas con luz detrás)
          const contrabarra = (a, b) => {
            conLuz(interior, kInt, () => cj(interior, UF, UF + 0.55, a, b, H0, 1.0, cMadera.clone().multiplyScalar(0.75), { tope: cMadera }));
            conLuz(luzM, noche ? 0.9 : 0, () => cj(luzM, UF + 0.02, UF + 0.04, a + 0.1, b - 0.1, 1.35, 2.55, noche ? cCalida.clone().multiplyScalar(0.55) : cMadera.clone().multiplyScalar(0.6)));
            for (const h of [1.35, 1.95]) {
              conLuz(interior, kInt, () => cj(interior, UF, UF + 0.3, a, b, h - 0.04, h, cMadera.clone().multiplyScalar(1.05)));
              conLuz(luzM, noche ? 0.75 : 0, () => {
                for (let s = a + 0.12, j = 0; s < b - 0.1; s += 0.14, j++) {
                  if (hz(j + li * 40 + h * 10, 21) > 0.82) continue;
                  const cb = NEON[(j + li) % NEON.length].clone().lerp(cCalida, 0.55).multiplyScalar(noche ? 0.7 : 0.45), hb = 0.24 + 0.1 * hz(j, 22);
                  cil(luzM, UF + 0.15, s, h, h + hb, 0.04, 8, cb, cb.clone().multiplyScalar(0.8));
                  cil(luzM, UF + 0.15, s, h + hb, h + hb + 0.08, 0.015, 6, cb.clone().multiplyScalar(0.6), null);
                }
              });
            }
          };
          // las lámparas colgantes (focos con luz y su halo)
          const colgantes = (u, vs) => {
            for (const vv of vs) {
              conLuz(interior, kInt, () => barra(interior, E(u, vv, HG - 0.05), E(u, vv, 2.75), 0.008 * M, cNegro));
              conLuz(luzM, noche ? 1 : 0, () => cono(luzM, u, vv, 2.55, 2.75, 0.22, 0.05, 14, cNegro.clone().lerp(cCalida, noche ? 0.4 : 0.1), null, noche ? cLuz : cNegro));
              halo(u, vv, 2.5, cCalida, 0.9, 0.35);
            }
          };
          const vidrioCol = noche ? cCalida.clone().multiplyScalar(0.1) : cVidrio.clone().multiplyScalar(dia ? 0.08 : 0.1);
          const pano = (a, b, h0, h1) => {
            const Q = [E(-0.12, a, h0), E(-0.12, b, h0), E(-0.12, b, h1), E(-0.12, a, h1)], q = vidrio.pos.length / 3;
            Q.forEach((X, j) => { vidrio.pos.push(...X); const cc = vidrioCol.clone().multiplyScalar(j < 2 ? 0.75 : 1.25); vidrio.col.push(cc.r, cc.g, cc.b); });
            vidrio.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
            const m0 = a + (b - a) * (0.15 + 0.3 * hz(Math.round(a * 10), 23)), ww = (b - a) * 0.1;
            quad(vidrio, [E(-0.115, m0, h0 + 0.1), E(-0.115, m0 + ww, h0 + 0.1), E(-0.115, m0 + ww + 0.5, h1 - 0.1), E(-0.115, m0 + 0.5, h1 - 0.1)], vidrioCol.clone().multiplyScalar(0.4));
          };
          const parteluces = (a, b, h0, h1, n) => {
            cj(solido, -0.16, -0.06, a, b, h0 - 0.05, h0, cMarco); cj(solido, -0.16, -0.06, a, b, h1, h1 + 0.06, cMarco);
            for (let k = 0; k <= n; k++) { const s = a + (b - a) * k / n; cj(solido, -0.17, -0.05, s - 0.045, s + 0.045, h0, h1, cMarco); }
          };
          const rotulo = (vc) => {      // el rótulo de neón de la franja: una forma sin letras, con su lavado
            const tf = (li + ofsF) % 4, pts = forma(tf, vc, HG - 0.45, 0.85);
            neon(0.14, pts, cN, tf === 0 || tf === 1); soportes(0.14, pts);
            if (noche) lavado(0.115, vc - 1.6, vc + 1.6, HG - 0.95, HG + 0.4, cN.clone().multiplyScalar(0.1));
          };

          if (tipo === "bar") {
            // la vidriera (de v0+0.5 a la puerta), la puerta del lado v1
            const DV0 = v1 - 1.75, DV1 = v1 - 0.65, GV0 = v0 + 0.55, GV1 = DV0 - 0.35, HG0 = 0.55, HG1 = HG - 0.95;
            for (const [a, b, h0, h1] of [[v0 + 0.3, GV0, H0, HG - 0.9], [GV1, DV0, H0, HG - 0.9], [DV1, v1 - 0.3, H0, HG - 0.9], [GV0, GV1, H0, HG0], [DV0, DV1, 2.6, HG - 0.9]])
              cj(solido, -0.3, 0, a, b, h0, h1, fam);
            cj(solido, -0.26, 0.04, GV0, GV1, H0, HG0, fam.clone().lerp(cNegro, 0.4), { tope: cMarco });
            pano(GV0, GV1, HG0, HG1); parteluces(GV0, GV1, HG0, HG1, Math.max(2, Math.round((GV1 - GV0) / 1.6)));
            cj(solido, -0.2, 0.02, DV0 - 0.06, DV0, H0, 2.6, cMarco); cj(solido, -0.2, 0.02, DV1, DV1 + 0.06, H0, 2.6, cMarco); cj(solido, -0.2, 0.02, DV0, DV1, 2.54, 2.6, cMarco);
            conLuz(luzM, noche ? 0.5 : 0, () => cj(luzM, -0.18, -0.14, DV0, DV1, H0, 2.54, noche ? cCalida.clone().multiplyScalar(0.35) : cMadera.clone().multiplyScalar(0.55)));   // la puerta de vidrio esmerilado
            cj(solido, -0.1, -0.02, DV0 + 0.1, DV0 + 0.14, 0.9, 1.6, cAcero);                           // el jalador
            // adentro: la barra a lo largo, la contrabarra, las lámparas
            pintaInterior(() => {
              cj(interior, -4.0, -3.45, v0 + 0.9, v1 - 2.2, H0, 1.05, cMadera.clone().multiplyScalar(0.9), { tope: cMadera });
              cj(interior, -4.05, -3.35, v0 + 0.85, v1 - 2.15, 1.05, 1.1, cAcero.clone().lerp(cCalida, 0.3), { tope: cAcero.clone().lerp(cCalida, 0.4) });
              for (let s = v0 + 1.2; s < v1 - 2.4; s += 1.1) { cil(interior, -2.9, s, H0, 0.75, 0.03, 6, cNegro, null); cil(interior, -2.9, s, 0.75, 0.8, 0.19, 12, cNegro.clone().lerp(cN, 0.25), cNegro.clone().lerp(cN, 0.35)); }
            });
            contrabarra(v0 + 0.9, v1 - 2.2);
            colgantes(-3.7, [v0 + 1.6, vm - 0.3, v1 - 2.8]);
            rotulo((GV0 + GV1) / 2);
            // quien atiende y los clientes de pie en la barra (con gente ≥ 1)
            civiles.push({ u: -4.8, v: vm - 0.4, du: 1, dv: 0, pose: "atender", lev: H0, local: li });
            if (gente >= 1) civiles.push({ u: -3.0, v: v0 + 1.7, du: -1, dv: 0.2, pose: "sorber", lev: H0, local: li });
            if (gente >= 2) civiles.push({ u: -2.9, v: vm + 0.4, du: -0.6, dv: -0.8, pose: "hablar", lev: H0, local: li });
            if (gente >= 3) civiles.push({ u: -2.3, v: vm + 1.2, du: -0.3, dv: -1, pose: "gesticular", lev: H0, local: li });
            if (noche) { aceraLuz.push([GV0, GV1, cCalida.clone().multiplyScalar(0.09)]); aceraLuz.push([DV0, DV1, cCalida.clone().multiplyScalar(0.06)]); }
            // un aplique junto a la puerta
            conLuz(luzM, noche ? 1 : 0, () => cj(luzM, 0, 0.12, DV0 - 0.32, DV0 - 0.2, 2.2, 2.45, noche ? cLuz : cAcero));
            halo(0.15, DV0 - 0.26, 2.32, cCalida, 0.7, 0.4);
          } else if (tipo === "terraza") {
            ter = L;
            // el frente abierto: las hojas plegadas a los lados, la franja
            const A = v0 + 0.5, B = v1 - 0.5;
            cj(solido, -0.3, 0, v0 + 0.3, A, H0, HG - 0.9, fam); cj(solido, -0.3, 0, B, v1 - 0.3, H0, HG - 0.9, fam);
            cj(solido, -0.2, 0, A, B, HG - 1.0, HG - 0.9, cMarco);
            for (const [s, d] of [[A, 1], [B, -1]]) for (let k = 0; k < 4; k++) {   // las hojas plegadas, en zigzag
              const a = s + d * k * 0.12;
              cj(solido, -0.25 - (k % 2) * 0.12, -0.13 - (k % 2) * 0.12, Math.min(a, a + d * 0.1), Math.max(a, a + d * 0.1), H0 + 0.02, HG - 1.02, cMarco);
            }
            pintaInterior(() => {
              cj(interior, -5.4, -4.9, v0 + 1.2, v1 - 1.2, H0, 1.05, cMadera.clone().multiplyScalar(0.9), { tope: cMadera });
              for (let k = 0; k < 3; k++) {              // mesas bajas adentro
                const s = v0 + 1.6 + (w - 3.2) * (k + 0.5) / 3;
                cil(interior, -2.6, s, H0, 0.74, 0.04, 6, cNegro, null); cil(interior, -2.6, s, 0.74, 0.77, 0.42, 14, cMadera, cMadera.clone().multiplyScalar(1.1));
              }
            });
            contrabarra(v0 + 1.2, v1 - 1.2);
            colgantes(-2.6, [v0 + 1.6 + (w - 3.2) / 6, vm, v1 - 1.6 - (w - 3.2) / 6]);
            // el toldo: de la fachada (3.3 m) a la orilla de la tarima (2.75 m), con su faldón y su guirnalda
            const UT = 3.1, HT0 = 3.35, HT1 = 2.75, cLona = NEON[(ng + 2) % NEON.length].clone().lerp(fam, 0.55).multiplyScalar(0.7);
            for (let s = A, k = 0; s < B - 0.01; s += 0.6, k++) {
              const b = Math.min(B, s + 0.6);
              cara(muebles, [E(0.05, s, HT0), E(0.05, b, HT0), E(UT, b, HT1), E(UT, s, HT1)], cLona.clone().multiplyScalar(k % 2 ? 1 : 0.86), [0, 1, 0]);
              cara(muebles, [E(UT, s, HT1), E(UT, b, HT1), E(UT, b, HT1 - 0.22), E(UT, s, HT1 - 0.22)], cLona.clone().multiplyScalar(0.8), [ux, 0, -uy]);
            }
            for (const s of [A, B]) barra(muebles, E(0.05, s, HT0), E(UT, s, HT1), 0.02 * M, cNegro);
            const focos = [];
            for (let k = 0; k <= 16; k++) {
              const s = A + (B - A) * k / 16, cae = 0.22 * Math.sin(Math.PI * fr(k / 4));
              focos.push([UT + 0.02, s, HT1 - 0.25 - cae]);
            }
            for (let k = 1; k < focos.length; k++) barra(muebles, E(...focos[k - 1]), E(...focos[k]), 0.006 * M, cNegro, 3);
            conLuz(luzM, noche ? 1 : 0, () => { for (const [u, s, h] of focos) bola(luzM, u, s, h - 0.05, 0.05, 0.06, noche ? cLuz : cAcero, 700); });
            for (const [u, s, h] of focos) halo(u, s, h - 0.05, cCalida, 0.6, 0.45);
            // la tarima de madera y el barandal de jardineras con su paso
            const TU0 = 0.15, TU1 = 3.15, HD = H0 + 0.12;
            losa(muebles, TU0, TU1, A - 0.2, B + 0.2, HD, 0.15, 3, (u, v, k, i) => c.copy(cMadera).multiplyScalar(0.78 + 0.12 * hz(i + li * 50, 24)).clone());
            cj(muebles, TU0, TU1, A - 0.2, B + 0.2, H0, HD - 0.004, cMadera.clone().multiplyScalar(0.6), { sinTope: true });
            const paso = vm + w * 0.18;
            for (const [a, b] of [[A - 0.2, paso - 0.6], [paso + 0.6, B + 0.2]]) {
              cj(muebles, TU1 - 0.4, TU1, a, b, HD, HD + 0.5, cNegro.clone().lerp(fam, 0.3), { tope: cTierra });
              for (let s = a + 0.3, k = 0; s < b - 0.2; s += 0.42, k++) bola(muebles, TU1 - 0.2, s, HD + 0.72, 0.24, 0.3 + 0.1 * hz(k + li * 30, 25), cVerde.clone().multiplyScalar(0.8 + 0.25 * hz(k, 26)), 720 + k + li * 30);
            }
            // las mesas altas y la gente de pie conversando
            const NM = 3, POSES = ["hablar", "sorber", "gesticular", "sorber", "de_pie", "hablar"];
            for (let m = 0; m < NM; m++) {
              const sv = A + 0.9 + (B - A - 1.8) * m / (NM - 1), su = 1.55 + 0.25 * (m % 2);
              cil(muebles, su, sv, HD, HD + 0.03, 0.24, 14, cNegro, cNegro);
              cil(muebles, su, sv, HD + 0.03, HD + 1.02, 0.035, 8, cAcero.clone().multiplyScalar(0.7), null);
              cil(muebles, su, sv, HD + 1.02, HD + 1.06, 0.36, 18, cMadera.clone().multiplyScalar(0.9), cMadera.clone().multiplyScalar(1.1));
              // vasos y una vela en la mesa
              for (let k = 0; k < 2; k++) cil(muebles, su + 0.12 * Math.cos(k * 2.4 + m), sv + 0.12 * Math.sin(k * 2.4 + m), HD + 1.06, HD + 1.2, 0.03, 8, cVidrio.clone().lerp(cCalida, 0.4), cCalida.clone().multiplyScalar(0.7));
              conLuz(luzM, noche ? 1 : 0, () => cil(luzM, su, sv, HD + 1.06, HD + 1.12, 0.035, 8, noche ? cLuz : cAcero, noche ? cLuz : null));
              halo(su, sv, HD + 1.16, cCalida, 0.5, 0.5);
              mesas.push([su, sv]);
              const n = gente === 0 ? 0 : Math.min(3, gente + (m === 1 ? 0 : -1 + (gente >= 2 ? 1 : 0)));
              for (let k = 0; k < n; k++) {
                const a = TAU * (k / Math.max(n, 2)) + 0.6 + m, pu = su + 0.58 * Math.cos(a), pv = sv + 0.58 * Math.sin(a);
                civiles.push({ u: pu, v: pv, du: su - pu, dv: sv - pv, pose: POSES[(m * 2 + k) % POSES.length], lev: HD, local: li });
              }
            }
            if (noche) { aceraLuz.push([A, B, cCalida.clone().multiplyScalar(0.08)]); lavado(0.06, A, B, H0, HG - 1.0, cCalida.clone().multiplyScalar(0.06)); }
            rotulo(vm);
          } else if (tipo === "club") {
            club = L;
            // la fachada de listones oscuros y la puerta al centro con su vestíbulo encendido
            const DV0 = vm - 0.85, DV1 = vm + 0.85, HD = 2.7;
            cj(solido, -0.3, 0, v0 + 0.3, DV0 - 0.2, H0, HG - 0.9, fam); cj(solido, -0.3, 0, DV1 + 0.2, v1 - 0.3, H0, HG - 0.9, fam);
            cj(solido, -0.3, 0, DV0 - 0.2, DV1 + 0.2, HD + 0.15, HG - 0.9, fam);
            for (const [a, b] of [[v0 + 0.3, DV0 - 0.2], [DV1 + 0.2, v1 - 0.3]]) for (let s = a + 0.08; s < b - 0.05; s += 0.22)
              cj(solido, 0, 0.05, s, s + 0.12, H0 + 0.05, HG - 0.95, fam.clone().multiplyScalar(0.85 + 0.25 * hz(Math.round(s * 10), 27)));
            if (L.pisos === 2) {
              cj(solido, -0.3, 0, v0 + 0.3, v1 - 0.3, HG + 0.25, alto, fam);
              for (let s = v0 + 0.38; s < v1 - 0.35; s += 0.22) cj(solido, 0, 0.05, s, s + 0.12, HG + 0.35, alto - 0.1, fam.clone().multiplyScalar(0.8 + 0.25 * hz(Math.round(s * 10), 28)));
            }
            // el marco de la puerta y el vestíbulo: una luz del color del club
            cj(solido, -0.3, 0.1, DV0 - 0.2, DV0, H0, HD + 0.15, cNegro); cj(solido, -0.3, 0.1, DV1, DV1 + 0.2, H0, HD + 0.15, cNegro);
            cj(solido, -0.3, 0.1, DV0 - 0.2, DV1 + 0.2, HD, HD + 0.15, cNegro);
            conLuz(luzM, noche ? 0.9 : 0, () => {
              cj(luzM, -2.6, -2.5, DV0, DV1, H0, HD, noche ? cN.clone().lerp(cCalida, 0.6).multiplyScalar(0.5) : cNegro.clone().multiplyScalar(1.4));
              cj(luzM, -2.6, -0.3, DV0, DV0 + 0.02, H0, HD, noche ? cN.clone().multiplyScalar(0.22) : cNegro);
              cj(luzM, -2.6, -0.3, DV1 - 0.02, DV1, H0, HD, noche ? cN.clone().multiplyScalar(0.22) : cNegro);
              cj(luzM, -2.6, -0.3, DV0, DV1, HD - 0.02, HD, noche ? cN.clone().multiplyScalar(0.15) : cNegro);
            });
            conLuz(interior, kInt * 0.5, () => losa(interior, -2.6, -0.3, DV0, DV1, H0 + 0.004, 0.5, 0.5, () => cNegro.clone().lerp(cN, noche ? 0.25 : 0)));
            // una hoja de la puerta abierta hacia adentro
            cj(solido, -1.6, -0.3, DV1 - 0.06, DV1 - 0.01, H0, HD - 0.05, cNegro.clone().multiplyScalar(1.3));
            // la marquesina con focos de techo y su canto de neón
            const MU = 2.1, HM = 3.0;
            cj(solido, 0, MU, DV0 - 0.9, DV1 + 0.9, HM, HM + 0.22, cNegro.clone().multiplyScalar(1.1), { base: true, tope: cNegro });
            for (const vv of [DV0 - 0.7, DV1 + 0.7]) barra(solido, E(MU - 0.1, vv, HM + 0.22), E(0, vv, HM + 0.75), 0.015 * M, cMarco);
            conLuz(luzM, noche ? 1 : 0, () => { for (const uu of [0.6, 1.5]) for (const vv of [DV0 - 0.3, vm, DV1 + 0.3]) cil(luzM, uu, vv, HM - 0.01, HM, 0.07, 10, noche ? cLuz : cAcero, null); });
            for (const uu of [0.6, 1.5]) for (const vv of [DV0 - 0.3, vm, DV1 + 0.3]) halo(uu, vv, HM - 0.05, cCalida, 0.6, 0.35);
            neon(MU + 0.02, [[DV0 - 0.9, HM + 0.11], [DV1 + 0.9, HM + 0.11]], cN, false, 0.03);
            // el marco de neón de toda la fachada y un rombo arriba (formas, sin letras)
            neon(0.08, [[v0 + 0.45, H0 + 0.4], [v0 + 0.45, HG - 0.6], [v1 - 0.45, HG - 0.6], [v1 - 0.45, H0 + 0.4]], cN);
            neon(0.08, [[v0 + 0.45, HG + 0.1], [v1 - 0.45, HG + 0.1]], NEON[(ng + 1) % NEON.length], false, 0.03);
            if (L.pisos === 2) {
              const hc = HG + HP / 2 + 0.1, cR = NEON[(ng + 1) % NEON.length];
              neon(0.09, [[vm - 1.2, hc], [vm, hc + 1.0], [vm + 1.2, hc], [vm, hc - 1.0]], cR, true);
              neon(0.09, [[vm - 0.55, hc], [vm, hc + 0.46], [vm + 0.55, hc], [vm, hc - 0.46]], cN, true, 0.03);
              // el rótulo de bandera: una caja oscura que sale de la fachada, con su canto y círculos de neón en las dos caras
              const BV = v1 - 0.95, BH0 = HG + 0.5, BH1 = alto + 0.4;
              cj(solido, 0.05, 1.0, BV - 0.14, BV + 0.14, BH0, BH1, cNegro.clone().multiplyScalar(1.1), { base: true });
              for (const sv of [BV - 0.16, BV + 0.16]) {
                const pts = [[0.15, BH0 + 0.12], [0.9, BH0 + 0.12], [0.9, BH1 - 0.12], [0.15, BH1 - 0.12]];
                conLuz(luzM, noche ? 1 : 0, () => { for (let k = 0; k < 4; k++) { const a = pts[k], b = pts[(k + 1) % 4]; barra(luzM, E(a[0], sv, a[1]), E(b[0], sv, b[1]), 0.03 * M, noche ? cN : cN.clone().multiplyScalar(0.5), 4); } });
                conLuz(luzM, noche ? 1 : 0, () => { for (let j = 0; j < 3; j++) { const hc2 = BH0 + 0.6 + j * (BH1 - BH0 - 1.2) / 2; for (let i = 0; i < 12; i++) { const a0 = TAU * i / 12, a1 = TAU * (i + 1) / 12; barra(luzM, E(0.52 + 0.2 * Math.cos(a0), sv, hc2 + 0.2 * Math.sin(a0)), E(0.52 + 0.2 * Math.cos(a1), sv, hc2 + 0.2 * Math.sin(a1)), 0.022 * M, noche ? NEON[(ng + 1 + j) % NEON.length] : cAcero, 4); } } });
              }
              for (let j = 0; j < 5; j++) halo(0.55, BV, BH0 + 0.3 + j * (BH1 - BH0 - 0.6) / 4, cN, 1.1, 0.22);
            }
            if (noche) { lavado(0.1, v0 + 0.4, v1 - 0.4, H0, HG - 0.4, cN.clone().multiplyScalar(0.07)); aceraLuz.push([DV0 - 0.6, DV1 + 0.6, cN.clone().lerp(cCalida, 0.4).multiplyScalar(0.1)]); }
          } else {         // «barra»: la cortina enrollada arriba y la barra abierta a la acera
            const A = v0 + 0.5, B = v1 - 0.5, HB = 1.1;
            cj(solido, -0.3, 0, v0 + 0.3, A, H0, HG - 0.9, fam); cj(solido, -0.3, 0, B, v1 - 0.3, H0, HG - 0.9, fam);
            cj(solido, -0.3, 0, A, B, 2.9, HG - 0.9, fam);
            cj(solido, 0, 0.32, A - 0.05, B + 0.05, 2.75, 3.08, cAcero.clone().multiplyScalar(0.7), { base: true, tope: cAcero.clone().multiplyScalar(0.8) });   // el tambor de la cortina
            pintaInterior(() => {
              cj(interior, -0.75, -0.2, A + 0.1, B - 0.1, H0, HB - 0.05, cMadera.clone().multiplyScalar(0.85), { tope: cMadera });
              cj(interior, -0.8, 0.05, A, B, HB - 0.05, HB, cAcero.clone().lerp(cCalida, 0.3), { tope: cAcero.clone().lerp(cCalida, 0.4) });
            });
            contrabarra(A + 0.3, B - 0.3);
            colgantes(-1.6, [A + 1.1, (A + B) / 2, B - 1.1]);
            for (let s = A + 0.7; s < B - 0.4; s += 1.2) { cil(muebles, 0.45, s, H0, 0.8, 0.03, 6, cNegro, null); cil(muebles, 0.45, s, 0.8, 0.85, 0.18, 12, cNegro.clone().lerp(cN, 0.3), cNegro.clone().lerp(cN, 0.4)); }
            civiles.push({ u: -1.9, v: (A + B) / 2, du: 1, dv: 0, pose: "atender", lev: H0, local: li });
            if (gente >= 1) civiles.push({ u: 0.55, v: A + 1.3, du: -1, dv: 0.2, pose: "sorber", lev: H0, local: li });
            if (gente >= 2) civiles.push({ u: 0.6, v: B - 1.0, du: -1, dv: -0.3, pose: "hablar", lev: H0, local: li });
            if (noche) aceraLuz.push([A, B, cCalida.clone().multiplyScalar(0.09)]);
            rotulo((A + B) / 2);
          }
        });

        // ================= la fila del club: el cordón con sus postes; y el guardia
        const NF = clamp(p.fila | 0, 0, 6), NG = clamp(p.guardias | 0, 0, 2), PV = P.puerta;
        const UQ = 0.95, slot = (j) => [UQ, PV + 1.5 + j * 0.78];
        if (NF > 0 || NG > 0) {
          const vA = PV + 1.0, vB = PV + 1.5 + Math.max(NF, 2) * 0.78 + 0.2, UR = 1.65;
          const postes = [];
          for (let s = vA; s <= vB + 0.01; s += (vB - vA) / Math.max(2, Math.round((vB - vA) / 1.3))) postes.push(s);
          for (const s of postes) {
            cil(muebles, UR, s, H0, H0 + 0.03, 0.16, 12, cAcero, cAcero.clone().multiplyScalar(1.1));
            cil(muebles, UR, s, H0 + 0.03, H0 + 0.95, 0.025, 8, cAcero.clone().multiplyScalar(1.15), null);
            bola(muebles, UR, s, H0 + 0.98, 0.045, 0.045, cAcero.clone().multiplyScalar(1.2), 760);
          }
          const cCuerda = NEON[(ofsN + 2) % NEON.length].clone().lerp(cNegro, 0.45);
          for (let k = 1; k < postes.length; k++) {
            const a = postes[k - 1], b = postes[k], n = 6;
            for (let j = 0; j < n; j++) {
              const s0 = j / n, s1 = (j + 1) / n, cae = (x) => 0.16 * 4 * x * (1 - x);
              barra(muebles, E(UR, a + (b - a) * s0, H0 + 0.9 - cae(s0)), E(UR, a + (b - a) * s1, H0 + 0.9 - cae(s1)), 0.018 * M, cCuerda, 5);
            }
          }
          // un tapete al pie de la puerta
          cj(muebles, 0.02, 1.2, PV - 0.9, PV + 0.9, H0, H0 + 0.015, cNegro.clone().lerp(NEON[ofsN % NEON.length], 0.15));
        }

        // ================= los faroles de brazo (y dos árboles en la acera)
        const faroles = [];
        for (let v = -VA + 4, k = 0; v < VA - 2; v += 14, k++) faroles.push(v + 1.5 * (hz(k, 29) - 0.5));
        const FU = UA - 0.45;
        for (const fv of faroles) {
          cono(muebles, FU, fv, H0, H0 + 0.55, 0.14, 0.09, 12, cNegro, null);
          barra(muebles, E(FU, fv, H0 + 0.5), E(FU, fv, 6.4), 0.06 * M, cNegro, 10);
          barra(muebles, E(FU, fv, 6.3), E(FU + 1.5, fv, 6.65), 0.035 * M, cNegro, 6);
          cj(muebles, FU + 1.2, FU + 2.0, fv - 0.18, fv + 0.18, 6.55, 6.72, cNegro, { base: true, tope: cNegro });
          conLuz(luzM, noche ? 1 : 0, () => cj(luzM, FU + 1.25, FU + 1.95, fv - 0.14, fv + 0.14, 6.52, 6.55, noche ? cLuz : cAcero, { base: true }));
          halo(FU + 1.6, fv, 6.45, cCalida, 1.6, 0.55);
          if (noche) charco(FU + 1.4, fv, H0 + 0.01, 4.6, 5.2, cCalida.clone().multiplyScalar(0.12));
          // y su gemelo en la acera de enfrente
          barra(muebles, E(UC + 0.5, fv + 7, H0), E(UC + 0.5, fv + 7, 6.4), 0.06 * M, cNegro, 10);
          barra(muebles, E(UC + 0.5, fv + 7, 6.3), E(UC - 1.0, fv + 7, 6.65), 0.035 * M, cNegro, 6);
          cj(muebles, UC - 1.3, UC - 0.5, fv + 6.82, fv + 7.18, 6.55, 6.72, cNegro, { base: true, tope: cNegro });
          conLuz(luzM, noche ? 1 : 0, () => cj(luzM, UC - 1.25, UC - 0.55, fv + 6.86, fv + 7.14, 6.52, 6.55, noche ? cLuz : cAcero, { base: true }));
          halo(UC - 0.9, fv + 7, 6.45, cCalida, 1.6, 0.5);
          if (noche) charco(UC - 0.9, fv + 7, 0.04, 4.4, 5.0, cCalida.clone().multiplyScalar(0.1));
        }
        const arboles = [-P.LT / 2 - 3.5, P.LT / 2 + 3.5];
        arboles.forEach((AV, k) => {
          const AU = UA - 1.0;
          cj(muebles, AU - 0.55, AU + 0.55, AV - 0.55, AV + 0.55, H0 - 0.002, H0 + 0.02, cTierra, { tope: cTierra.clone().multiplyScalar(0.9) });
          cono(muebles, AU, AV, H0, 2.8, 0.14, 0.1, 10, lin(COL.tierra_media).multiplyScalar(0.55), null);
          for (let j = 0; j < 5; j++) bola(muebles, AU + 0.8 * Math.cos(j * 1.6), AV + 0.8 * Math.sin(j * 1.6), 3.5 + 0.4 * hz(j + k * 9, 30), 1.2 + 0.3 * hz(j, 31), 1.0 + 0.2 * hz(j, 32), cVerde.clone().multiplyScalar(0.75 + 0.25 * hz(j + k, 33)), 800 + j + k * 10);
        });
        // los charcos de luz de los locales en la acera
        if (noche) for (const [a, b, col] of aceraLuz) charco(1.3, (a + b) / 2, H0 + 0.008, 1.9, (b - a) / 2 + 0.8, col);

        // ================= la sombra de contacto bajo las fachadas, las mesas y los postes
        const KS = ctx.CFG.sombra_contacto || (dia ? 0.4 : 0.22);
        const so = { pos: [], a: [], idx: [] };
        const sombraRect = (u0, u1, v0, v1, pad, h = H0) => {
          const anillo = (d, al) => [[u0 - d, v0 - d], [u1 + d, v0 - d], [u1 + d, v1 + d], [u0 - d, v1 + d]].map(([u, v]) => ({ P: E(u, v, h + 0.012), a: al }));
          const I = anillo(0, 1), O = anillo(pad, 0), q = so.pos.length / 3;
          for (const x of I.concat(O)) { so.pos.push(...x.P); so.a.push(x.a); }
          so.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; so.idx.push(q + i, q + 4 + i, q + 4 + j, q + i, q + 4 + j, q + j); }
        };
        sombraRect(-0.05, 0.05, -VA, VA, 0.5);
        for (const [su, sv] of mesas) sombraRect(su - 0.2, su + 0.2, sv - 0.2, sv + 0.2, 0.35, H0 + 0.12);
        const gS = new THREE.BufferGeometry();
        gS.setAttribute("position", new THREE.BufferAttribute(new Float32Array(so.pos), 3));
        gS.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(so.a), 1));
        gS.setIndex(so.idx);
        const mS = new THREE.Mesh(gS, new THREE.ShaderMaterial({ uniforms: { uK: { value: KS * 0.7 } }, transparent: true, depthWrite: false,
          polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
          vertexShader: "attribute float aA; varying float vA; void main(){ vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader: "uniform float uK; varying float vA; void main(){ float a = uK * vA * vA; gl_FragColor = vec4(0.0, 0.0, 0.0, a); }" }));
        mS.frustumCulled = false; mS.renderOrder = 4; scene.add(mS);

        // ================= las mallas fijas
        const pon = (acc, mat, orden) => { if (!acc.pos.length) return null; const m = new THREE.Mesh(malla.geometria(acc), mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); return m; };
        const matSuelo = malla.material({ desfase: 2, textura: dia ? 0.6 : 0.3 }), matSol = malla.material({ desfase: 1 }), matInt = malla.material({ desfase: 1, luz: true }), matMue = malla.material();
        const matLuz = malla.material({ luz: true });
        pon(suelo, matSuelo, 2); pon(solido, matSol, 3); pon(interior, matInt, 3); pon(muebles, matMue, 5); pon(luzM, matLuz, 5);
        malla.encender(matInt, noche ? 1 : 0); malla.encender(matLuz, noche ? 1 : 0);
        matLuz.uniforms.uBrillo.value = noche ? 1.25 : 1.0;
        pon(luzA, malla.material({ aditivo: true, desfase: 4 }), 4);
        pon(vidrio, malla.material({ aditivo: true }), 8);

        // ================= los halos (de noche): puntos que respiran despacio
        const uPx = { value: 1 }, uT = { value: 0 };
        const matHalo = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uM: { value: M } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: "attribute vec3 aC; attribute vec2 aP; uniform float uPx, uT, uM; varying vec3 vC; varying float vA; void main(){ vC = aC; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
            " gl_PointSize = aP.y > 0.0 ? clamp(aP.x * uM * uPx / max(1e-3, -mv.z), 1.5, 160.0) : 0.0; vA = aP.y * (0.9 + 0.1 * sin(uT * 1.7 + position.x * 0.37 + position.z * 0.23)); }",
          fragmentShader: SRGB + " varying vec3 vC; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;" +
            " float a = vA * (0.75 * exp(-r * r * 4.0) + 0.5 * exp(-r * r * 30.0)); gl_FragColor = vec4(srgb(vC) * a, a); }" });
        if (brillos.length) {
          const g = new THREE.BufferGeometry(), pos = new Float32Array(brillos.length * 3), aC = new Float32Array(brillos.length * 3), aP = new Float32Array(brillos.length * 2);
          brillos.forEach(([Q, col, tam, k], i) => { pos.set(Q, i * 3); aC.set([col.r, col.g, col.b], i * 3); aP.set([tam, k], i * 2); });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aC", new THREE.BufferAttribute(aC, 3)); g.setAttribute("aP", new THREE.BufferAttribute(aP, 2));
          const mb = new THREE.Points(g, matHalo); mb.frustumCulled = false; mb.renderOrder = 9; scene.add(mb);
        }

        // ================= la patrulla (opcional): sedán genérico de dos tonos, sin rótulo, con su barra de luces
        let pat = null;
        if (p.patrulla) {
          const acc = malla.nueva(), lR = malla.nueva(), lB = malla.nueva();
          const bx = (a, x0, x1, y0, y1, z0, z1, col) => {          // caja en los ejes del objeto (x adelante, y arriba, z a la derecha), metros
            const F = [[[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0]], [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1]],
              [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]],
              [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0]]];
            for (const f of F) { const l = sombra(...f[4]), q = a.pos.length / 3; for (let k = 0; k < 4; k++) { a.pos.push(...f[k]); a.col.push(col.r * l, col.g * l, col.b * l); } a.idx.push(q, q + 1, q + 2, q, q + 2, q + 3); }
          };
          // una cara en los ejes del objeto (normal hacia afuera de `cen`) y un prisma de 8 esquinas (abajo 0–3, arriba 4–7)
          const caraO = (a, Q, col, cen) => {
            const e1 = Q[1].map((x, j) => x - Q[0][j]), e2 = (Q[3] || Q[2]).map((x, j) => x - Q[0][j]);
            let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
            const m = Q.reduce((acc2, X) => acc2.map((x, j) => x + X[j] / Q.length), [0, 0, 0]), dd = m.map((x, j) => x - cen[j]);
            if (n[0] * dd[0] + n[1] * dd[1] + n[2] * dd[2] < 0) n = n.map((x) => -x);
            const ln = Math.hypot(...n) || 1, l = sombra(n[0] / ln, n[1] / ln, n[2] / ln), q = a.pos.length / 3;
            for (const X of Q) { a.pos.push(...X); a.col.push(col.r * l, col.g * l, col.b * l); }
            if (Q.length === 4) a.idx.push(q, q + 1, q + 2, q, q + 2, q + 3); else a.idx.push(q, q + 1, q + 2);
          };
          const prisma = (a, C, col) => {
            const cen = C.reduce((acc2, X) => acc2.map((x, j) => x + X[j] / 8), [0, 0, 0]);
            for (const f of [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]) caraO(a, f.map((k) => C[k]), col, cen);
          };
          const rueda = (a, x, z, rr, w, col, colAro) => {      // una llanta de 14 lados con su aro por fuera
            const n = 14, s = Math.sign(z);
            for (let i = 0; i < n; i++) {
              const a0 = TAU * i / n, a1 = TAU * (i + 1) / n, P0 = [x + rr * Math.cos(a0), rr + rr * Math.sin(a0)], P1 = [x + rr * Math.cos(a1), rr + rr * Math.sin(a1)];
              caraO(a, [[P0[0], P0[1], z - w / 2], [P1[0], P1[1], z - w / 2], [P1[0], P1[1], z + w / 2], [P0[0], P0[1], z + w / 2]], col, [x, rr, z]);
              caraO(a, [[x, rr, z + s * w / 2], [P0[0], P0[1], z + s * w / 2], [P1[0], P1[1], z + s * w / 2]], i % 2 ? col : col.clone().multiplyScalar(1.1), [x, rr, z]);
              const r2 = rr * 0.55, A0 = [x + r2 * Math.cos(a0), rr + r2 * Math.sin(a0)], A1 = [x + r2 * Math.cos(a1), rr + r2 * Math.sin(a1)];
              caraO(a, [[x, rr, z + s * (w / 2 + 0.005)], [A0[0], A0[1], z + s * (w / 2 + 0.005)], [A1[0], A1[1], z + s * (w / 2 + 0.005)]], colAro, [x, rr, z]);
            }
          };
          const cuerpo = cNegro.clone().lerp(lin(COL.mar_hondo || COL.mar), 0.35).multiplyScalar(1.3), puerta = lin(COL.costa).lerp(tonos.secundario, 0.4), cristal = tonos.linea.clone().lerp(lin(COL.mar || COL.costa), 0.3);
          // la carrocería: el cofre y el baúl más bajos que la cintura, con sus cantos biselados
          prisma(acc, [[-2.3, 0.3, -0.88], [2.3, 0.3, -0.88], [2.3, 0.3, 0.88], [-2.3, 0.3, 0.88], [-2.2, 0.9, -0.84], [2.22, 0.82, -0.84], [2.22, 0.82, 0.84], [-2.2, 0.9, 0.84]], cuerpo);
          bx(acc, -0.95, 0.95, 0.38, 0.86, -0.895, 0.895, puerta);             // las puertas en el otro tono (sin rótulo)
          bx(acc, -2.2, 2.2, 0.5, 0.56, -0.9, 0.9, cNegro.clone().multiplyScalar(1.2));    // la moldura
          // la cabina de vidrio inclinada y el techo
          prisma(acc, [[-1.35, 0.88, -0.82], [1.0, 0.86, -0.82], [1.0, 0.86, 0.82], [-1.35, 0.88, 0.82], [-1.0, 1.4, -0.72], [0.45, 1.4, -0.72], [0.45, 1.4, 0.72], [-1.0, 1.4, 0.72]], cristal);
          bx(acc, -0.98, 0.43, 1.4, 1.46, -0.72, 0.72, puerta);
          for (const x of [-0.25]) bx(acc, x - 0.05, x + 0.05, 0.88, 1.4, -0.8, 0.8, cuerpo);   // el poste entre puertas
          bx(acc, -0.3, 0.3, 1.46, 1.52, -0.62, 0.62, cNegro);                   // la base de la barra de luces
          bx(acc, 2.25, 2.4, 0.26, 0.46, -0.86, 0.86, cNegro); bx(acc, -2.4, -2.25, 0.26, 0.46, -0.86, 0.86, cNegro);
          for (const x of [1.42, -1.42]) for (const z of [-0.8, 0.8]) rueda(acc, x, z, 0.32, 0.22, cNegro.clone().multiplyScalar(0.8), cAcero);
          const qL = acc.pos.length / 3;
          for (const z of [-0.6, 0.6]) bx(acc, 2.3, 2.34, 0.62, 0.76, z - 0.17, z + 0.17, cLuz);
          for (const z of [-0.62, 0.62]) bx(acc, -2.34, -2.3, 0.66, 0.8, z - 0.13, z + 0.13, tonos.mal);
          malla.marcarLuz(acc, qL, noche ? 1 : 0.4);
          bx(lR, -0.26, 0.26, 1.52, 1.64, -0.6, -0.04, cRojo); malla.marcarLuz(lR, 0, 1);
          bx(lB, -0.26, 0.26, 1.52, 1.64, 0.04, 0.6, cAzul); malla.marcarLuz(lB, 0, 1);
          const g = new THREE.Group(); scene.add(g);
          const mC = malla.material({ luz: true }), mR = malla.material({ luz: true }), mB = malla.material({ luz: true });
          for (const [a, m] of [[acc, mC], [lR, mR], [lB, mB]]) { const me = new THREE.Mesh(malla.geometria(a), m); me.frustumCulled = false; me.renderOrder = 5; g.add(me); }
          // su sombra de contacto
          const gs = new THREE.PlaneGeometry(5.2, 2.2); gs.rotateX(-Math.PI / 2);
          const ms = new THREE.Mesh(gs, new THREE.ShaderMaterial({ uniforms: { uK: { value: KS * 0.9 } }, transparent: true, depthWrite: false,
            vertexShader: "varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
            fragmentShader: "uniform float uK; varying vec2 vU; void main(){ vec2 d = abs(vU - 0.5) * 2.0; float a = uK * (1.0 - smoothstep(0.6, 1.0, max(d.x, d.y))); gl_FragColor = vec4(0.0, 0.0, 0.0, a); }" }));
          ms.position.y = 0.02; ms.renderOrder = 4; g.add(ms);
          // los charcos de la baliza en el asfalto (roja y azul) y sus dos destellos
          const disco = (col) => { const a = malla.nueva(); const n = 20; a.pos.push(0, 0, 0); a.col.push(col.r, col.g, col.b);
            for (let i = 0; i < n; i++) { a.pos.push(Math.cos(TAU * i / n), 0, Math.sin(TAU * i / n)); a.col.push(0, 0, 0); }
            for (let i = 0; i < n; i++) a.idx.push(0, 1 + i, 1 + (i + 1) % n);
            const m = new THREE.Mesh(malla.geometria(a), malla.material({ aditivo: true, desfase: 4 })); m.frustumCulled = false; m.renderOrder = 4; scene.add(m); return m; };
          const dR = disco(cRojo.clone().multiplyScalar(noche ? 0.22 : 0.05)), dB = disco(cAzul.clone().multiplyScalar(noche ? 0.22 : 0.05));
          const gV = new THREE.BufferGeometry(), posV = new Float32Array(6), aCV = new Float32Array([cRojo.r, cRojo.g, cRojo.b, cAzul.r, cAzul.g, cAzul.b]), aPV = new Float32Array(4);
          gV.setAttribute("position", new THREE.BufferAttribute(posV, 3)); gV.setAttribute("aC", new THREE.BufferAttribute(aCV, 3)); gV.setAttribute("aP", new THREE.BufferAttribute(aPV, 2));
          const mV = new THREE.Points(gV, matHalo); mV.frustumCulled = false; mV.renderOrder = 9; scene.add(mV);
          const modo = p.patrulla_modo === "estacionada" ? "estacionada" : "pasa";
          pat = { g, mR, mB, mC, dR, dB, gV, posV, aPV, modo, t0: +p.patrulla_t || 0, balizas: p.balizas !== false, vel: 3.2, f0: hz(9, 34) };
        }

        // ================= la gente
        const camisas = [tonos.mal.clone().multiplyScalar(0.9), lin(COL.mar).multiplyScalar(0.8), tonos.bien.clone().multiplyScalar(0.9), lin(COL.costa).multiplyScalar(0.85),
          tonos.medio.clone().multiplyScalar(0.9), lin(COL.tierra_media).multiplyScalar(0.85), tonos.secundario.clone(), tonos.acento.clone().multiplyScalar(0.8)];
        const camisa = (i, k) => camisas[(i + Math.floor(hz(k, 35) * camisas.length)) % camisas.length];
        // los peatones: por la franja libre de la acera (u ≈ 3.9–4.4), en los dos sentidos; uno por la acera de enfrente
        const NW = [0, 2, 4, 6][gente], peat = [];
        for (let i = 0; i < NW; i++) {
          const dir = i % 2 ? -1 : 1, vel = 1.05 + 0.3 * hz(i, 36), Lp = 2 * VA - 4;
          peat.push({ u: i === NW - 1 && NW >= 4 ? UC + 1.8 : 3.85 + 0.5 * hz(i, 37), dir, vel, Lp, f: hz(i, 38), lev: H0 });
        }
        const NC = civiles.length, NPF = NF > 0 ? NF + 1 : 0;
        const flC = NC + NW ? ctx.flota("persona", NC + NW, { tamano: K, orden: 6, pieza: p.id, semilla: (p.semilla * 11 + np * 5) % 991,
          color: (i) => (i < NC && civiles[i].pose === "atender" ? cNegro.clone().multiplyScalar(1.6) : camisa(i, 1)),
          pose: (i) => (i < NC ? civiles[i].pose : "caminar") }) : null;
        // la fila: NF + 1 personas que rotan (la de adelante entra, las demás avanzan, llega una nueva)
        const filaPose = new Array(Math.max(1, NPF)).fill("de_pie");
        const flF = NPF ? ctx.flota("persona", NPF, { tamano: K, orden: 6, pieza: p.id, semilla: (p.semilla * 13 + np * 7 + 3) % 991,
          color: (i) => camisa(i + 3, 2), pose: (i) => filaPose[i] }) : null;
        // los guardias: camisa clara, chaleco oscuro con su franja, un radio al hombro; nunca un arma
        const Bx = (l, h, w, x, y, z) => new THREE.BoxGeometry(l, h, w).translate(x, y + h / 2, z);
        const cChaleco = cNegro.clone().multiplyScalar(1.15);
        const chaleco = [{ geo: Bx(0.32, 0.48, 0.44, 0, 0.94, 0), color: cChaleco, grupo: "torso" },
          { geo: Bx(0.33, 0.05, 0.45, 0, 1.12, 0), color: lin(COL.costa).multiplyScalar(0.6), grupo: "torso" },
          { geo: Bx(0.06, 0.1, 0.05, 0.12, 1.3, 0.16), color: cNegro, grupo: "torso" }];
        const gPose = ["de_pie", "de_pie"];
        const flG = NG ? ctx.flota("persona", NG, { tamano: K * 1.03, orden: 6, pieza: p.id, semilla: (p.semilla * 17 + 5) % 991,
          color: () => lin(COL.costa).lerp(tonos.secundario, 0.4).multiplyScalar(0.9), pose: (i) => gPose[i], adjuntos: chaleco }) : null;
        // los carros: estacionados en su carril (no frente a la puerta del club) y uno que pasa por cada carril
        const parq = [];
        for (let v = -VA + 4, k = 0; v < VA - 3; v += 5.8, k++) {
          if (Math.abs(v - PV) < 4.5) continue;
          if (pat && pat.modo === "estacionada" && Math.abs(v - (PV - 8)) < 3.5) continue;
          if (hz(k, 39) < 0.25) continue;
          parq.push([UA + 1.25, v + 0.6 * (hz(k, 40) - 0.5), hz(k, 41) < 0.8 ? 1 : -1]);
        }
        const NX = 2, flCar = ctx.flota("carro", parq.length + NX, { tamano: K, orden: 4, pieza: p.id, semilla: p.semilla % 97 });
        const st = { id: p.id, W, E, D, M, K, P, VA, PV, UQ, slot, NF, NPF, NG, NC, NW, civiles, peat, flC, flF, flG, flCar, parq, NX, filaPose, gPose, pat, uPx, uT,
          mats: [matSol, matInt, matMue, matSuelo, matLuz], hz, noche, ux, uy, base0 };
        MAQ.CALLENOCTURNA.piezas[p.id] = { W, E, M, plan: P, puerta: PV, terraza: P.terraza, club, ter };
        return st;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) m.uniforms.uBrillo.value = (m === s.mats[4] && s.noche ? 1.25 : 1) + 0.35 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360)); s.uT.value = t;
        const put = (fl, i, u, v, du, dv, k, vel, lev) => { const [x, y] = s.W(u, v), [dx, dy] = s.D(du, dv); fl.poner(i, x, y, dx, dy, k, 0, vel, { lev: lev * s.K }); };
        // ---- la gente quieta (barras, terraza) y los peatones (posición = función de t)
        if (s.flC) {
          s.civiles.forEach((q, i) => put(s.flC, i, q.u, q.v, q.du, q.dv, 1, 0, q.lev));
          s.peat.forEach((q, i) => {
            const sd = fr(t * q.vel / q.Lp + q.f) * q.Lp, v = q.dir > 0 ? -q.Lp / 2 + sd : q.Lp / 2 - sd;
            const k = s3(sd / 1.2) * s3((q.Lp - sd) / 1.2);
            put(s.flC, s.NC + i, q.u, v, 0, q.dir, k, q.vel, q.lev);
          });
          s.flC.listo();
        }
        // ---- la fila: ciclo de 9 s; en [0.12, 0.42] la de adelante entra y las demás avanzan un lugar
        const T = 9, cyc = Math.floor(t / T), q = fr(t / T), mv = s3((q - 0.12) / 0.3), anda = q > 0.12 && q < 0.42;
        if (s.flF) {
          const n = s.NF, NPF = s.NPF;
          for (let j = 0; j <= n; j++) {
            const ticket = cyc + j, i = ((ticket % NPF) + NPF) % NPF;   // la instancia que ocupa ese turno
            let u, v, du, dv, k = 1;
            if (j === 0) {             // entra: del primer lugar a la puerta y al vestíbulo, y se pierde en la luz
              const [u0, v0] = s.slot(0), a = mv;
              if (a < 0.5) { const e = a / 0.5; u = u0 + (0.35 - u0) * e; v = v0 + (s.PV + 0.1 - v0) * e; du = 0.35 - u0; dv = s.PV + 0.1 - v0; }
              else { const e = (a - 0.5) / 0.5; u = 0.35 + (-2.2 - 0.35) * e; v = s.PV + 0.1; du = -1; dv = 0; }
              k = 1 - s3((a - 0.7) / 0.3);
            } else if (j === n) {      // la nueva llega por la acera hasta el último lugar
              const [u1, v1] = s.slot(n - 1), u0 = 3.9, v0 = v1 + 4.5;
              u = u0 + (u1 - u0) * mv; v = v0 + (v1 - v0) * mv; du = u1 - u0; dv = v1 - v0; k = s3(mv / 0.25);
              if (!anda) { du = 0; dv = -1; }
            } else {
              const [ua, va] = s.slot(j), [ub, vb] = s.slot(j - 1);
              u = ua + (ub - ua) * mv; v = va + (vb - va) * mv; du = -0.25; dv = -1;
            }
            s.filaPose[i] = anda ? "caminar" : (j % 3 === 1 ? "hablar" : "de_pie");
            put(s.flF, i, u, v, du, dv, k, anda ? 0.9 : 0, 0.15);
          }
          s.flF.listo();
        }
        // ---- los guardias: junto a la puerta, mirando a la calle; hacen pasar cuando la fila avanza
        if (s.flG) {
          const pos = [[0.85, s.PV - 1.35, 1, 0.35], [2.35, s.PV + 0.9, -0.6, -0.8]];
          for (let i = 0; i < s.NG; i++) {
            s.gPose[i] = i === 0 && q > 0.06 && q < 0.3 ? "gesticular" : "de_pie";
            const [u, v, du, dv] = pos[i]; put(s.flG, i, u, v, du, dv, 1, 0, 0.15);
          }
          s.flG.listo();
        }
        // ---- los carros: estacionados y uno que pasa por cada carril
        const fc = s.flCar;
        s.parq.forEach(([u, v, d], i) => { const [x, y] = s.W(u, v), [dx, dy] = s.D(0, d); fc.poner(i, x, y, dx, dy, 1, 0, 0); });
        for (let i = 0; i < s.NX; i++) {
          const dir = i ? -1 : 1, vel = 7.5, L = 2 * s.VA + 14, Tp = L / vel + 5, sd = fr(t / Tp + s.hz(i, 42)) * Tp * vel;
          const vis = sd <= L, v = dir > 0 ? -L / 2 + sd : L / 2 - sd, u = dir > 0 ? UA + 4.4 : UA + 8.0;
          const [x, y] = s.W(u, v), [dx, dy] = s.D(0, dir);
          fc.poner(s.parq.length + i, x, y, dx, dy, vis ? s3(Math.min(sd, L - sd) / 3) : 0, 0, vel);
        }
        fc.listo();
        // ---- la patrulla: pasa despacio por el carril de acá (frente al centro en `patrulla_t`) o queda estacionada
        if (s.pat) {
          const P = s.pat;
          let u, v, dir = 1, k = 1;
          if (P.modo === "estacionada") { u = UA + 1.25; v = s.PV - 8; }
          else {
            const L = 2 * s.VA + 24, Tp = L / P.vel, sd = fr((t - P.t0) / Tp + 0.5) * L;
            v = -L / 2 + sd; u = UA + 4.4; k = s3(Math.min(sd, L - sd) / 4);
          }
          const [x, y] = s.W(u, v), [dx, dy] = s.D(0, dir), z = ctx.altura(x, y);
          P.g.position.set(x, z, -y); P.g.rotation.set(0, Math.atan2(dy, dx), 0); P.g.scale.setScalar(s.M * k);
          const f = fr(t * 0.75 + P.f0), onR = P.balizas && f < 0.42 ? s3(Math.min(f, 0.42 - f) / 0.08) : 0, onB = P.balizas && f > 0.5 && f < 0.92 ? s3(Math.min(f - 0.5, 0.92 - f) / 0.08) : 0;
          ctx.malla.encender(P.mR, 0.35 + 0.65 * onR); ctx.malla.encender(P.mB, 0.35 + 0.65 * onB);
          P.mR.uniforms.uBrillo.value = 0.6 + 0.9 * onR; P.mB.uniforms.uBrillo.value = 0.6 + 0.9 * onB;
          ctx.malla.encender(P.mC, s.noche ? 1 : 0.4);
          // los destellos (en la barra) y los charcos (a los lados del carro)
          const L2 = (a, c2, h) => { const [px, py] = s.W(u + c2, v + a); return [px, s.base0 + h * s.M, -py]; };
          P.posV.set(L2(0, 0.32, 1.58), 0); P.posV.set(L2(0, -0.32, 1.58), 3);
          P.aPV.set([1.6, onR * k * (s.noche ? 0.8 : 0.35), 1.6, onB * k * (s.noche ? 0.8 : 0.35)]);
          P.gV.attributes.position.needsUpdate = true; P.gV.attributes.aP.needsUpdate = true;
          for (const [d, on, c2] of [[P.dR, onR, 1.6], [P.dB, onB, -1.6]]) {
            const Q = L2(0, c2, 0.04); d.position.set(Q[0], Q[1], Q[2]); d.scale.setScalar(5.5 * s.M * k);
            d.material.uniforms.uBrillo.value = on; d.visible = s.noche && on > 0.01 && k > 0.01;
          }
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
