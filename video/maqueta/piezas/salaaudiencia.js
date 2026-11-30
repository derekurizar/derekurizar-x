// Pieza «salaaudiencia» (ficha: salaaudiencia.json; reglas: scripts/maqueta_tipos/salaaudiencia.py): la sala de audiencias
// GENÉRICA de un tribunal internacional, centrada en `lugar` (el centro de la sala) y orientada por `rumbo` (u: del estrado
// hacia el público; v: a su izquierda). Todo en METROS locales (u, v) × `tamano`. No es ninguna sala real: es un esquema.
// El lugar: piso de duelas con su alfombra en el pozo y en el pasillo; al fondo, el muro con lambrín de tableros, pilastras,
// un gran tablero liso detrás del estrado (sin escudo), dos ventanales altos, apliques y su cornisa; los lados van en corte
// (muro bajo de lambrín) para que la cámara vea adentro desde cualquier lado. EL ESTRADO: una tarima con su frente de tableros y un escalón, el banco corrido de los jueces (frente
// alto con su moldura, tablero con papeles, micrófonos y vasos) y sus sillas de respaldo alto; los `jueces` sentados en toga
// oscura genérica (fila genérica: no cuenta jueces). En el pozo, el ATRIL con su orador de pie que gesticula sobre el papel y
// gira de los jueces a la sala; a cada lado, una MESA DE DELEGACIÓN enfrentada a la otra (`por_delegacion` sentados, con
// carpetas, papeles, micrófonos, jarra y vasos) y un carrito de cajas de archivo. Una barandilla separa el pozo de las bancas
// del PÚBLICO (`publico` sentados). Sin banderas, escudos, rótulos ni texto; nada dice qué país es cada delegación.
// Lo que se mueve (función pura de t, nada se acumula): el orador alterna las manos sobre el atril y gira despacio; en cada
// mesa una carpeta pasa de mano en mano cada ≈ 9 s; alguien del público entra por el pasillo y vuelve a salir. De noche
// (ES.noche) se encienden los apliques, las lámparas de los bancos y del atril (puntos de luz genéricos, no un dato).
// Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin). «resaltar» la pieza aviva el estrado, el atril y las mesas.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const BASE = 0.12;                     // el piso de la sala sobre el suelo del mundo (lo publica la regla: _alturas)
  const TAR = 0.75;                      // el alto de la tarima del estrado (también publicado)
  const U0 = -9.5, U1 = 9.5, VH = 9.7;   // la sala: del muro del fondo al borde abierto del público; media anchura
  const UT0 = -9.5, UT1 = -5.6;          // la tarima
  const UJ = -7.0;                       // donde se sientan los jueces
  const UA = -1.55, UO = -0.85;          // el atril y su orador
  const UM = -1.6, VM = 4.4;             // el centro de cada mesa de delegación (v = ±VM)
  const UB = 3.7;                        // la barandilla
  const PJ = 1.05;                       // el paso entre jueces
  const anchoBanco = (n) => Math.max(6, n * PJ + 1.0);
  MAQ.PIEZAS.salaaudiencia = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      const ico1 = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      const c = new THREE.Color();
      // ---- los tonos (todos del estilo)
      const cDuela = lin(COL.tierra_alta).lerp(lin(COL.tierra_media), 0.35).lerp(tonos.arena, 0.2).multiplyScalar(oscuro ? 0.85 : 0.95);
      const cJunta = cDuela.clone().multiplyScalar(0.7);
      const cAlfombra = tonos.mal.clone().lerp(lin(COL.tierra_media), 0.45).multiplyScalar(oscuro ? 0.75 : 0.7);
      const cAlfBorde = cAlfombra.clone().lerp(lin(COL.luces), 0.25).multiplyScalar(0.9);
      const cMuro = tonos.muro.clone().lerp(lin(COL.costa), 0.3).lerp(tonos.arena, 0.12).multiplyScalar(oscuro ? 1.05 : 1);
      const cMoldura = cMuro.clone().multiplyScalar(1.1);
      const cMadera = lin(COL.tierra_alta).lerp(lin(COL.tierra_media), 0.6).multiplyScalar(oscuro ? 0.7 : 0.78);
      const cMaderaO = cMadera.clone().multiplyScalar(0.72);
      const cMaderaC = cMadera.clone().multiplyScalar(1.18);
      const cTapiz = tonos.medio.clone().lerp(tonos.linea, 0.55).multiplyScalar(oscuro ? 1.1 : 0.85);
      const cCorte = tonos.pavimento.clone().multiplyScalar(oscuro ? 1.2 : 0.8);
      const cMetal = tonos.asfalto.clone().lerp(tonos.pavimento, 0.35);
      const cOscuro = tonos.linea.clone().lerp(tonos.asfalto, 0.4);
      const cPapel = lin(COL.costa).lerp(tonos.arena, 0.12);
      const cCarpeta = [tonos.medio.clone().lerp(tonos.linea, 0.3), lin(COL.costa).lerp(tonos.agua, 0.5).multiplyScalar(0.7), tonos.mal.clone().lerp(tonos.muro, 0.4)];
      const cCaja = lin(COL.tierra_alta).lerp(tonos.arena, 0.45).multiplyScalar(oscuro ? 0.85 : 0.92);
      const cVidrio = dia ? lin(COL.costa).lerp(tonos.agua, 0.4) : noche ? tonos.agua.clone().lerp(tonos.asfalto, 0.7).multiplyScalar(0.5)
        : tonos.agua.clone().lerp(lin(COL.costa), 0.35).multiplyScalar(oscuro ? 0.8 : 1);
      const cCristal = lin(COL.costa).lerp(tonos.agua, 0.35);
      const cHoja = tonos.verde.clone().lerp(tonos.campo2, 0.15).multiplyScalar(oscuro ? 1.4 : dia ? 0.85 : 0.95);
      const cMaceta = lin(COL.tierra_media).lerp(tonos.muro, 0.4).multiplyScalar(0.85);
      const cLuz = lin(COL.luces);
      const cToga = tonos.linea.clone().lerp(tonos.asfalto, 0.35).multiplyScalar(oscuro ? 1.6 : 0.9);
      const cCuello = lin(COL.costa).lerp(tonos.arena, 0.08);
      const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
      const s3 = (x) => { const v = clamp(x, 0, 1); return v * v * (3 - 2 * v); };

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const D2 = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.suelo(x, y) + (h + BASE) * M, -y]; };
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
        const cj = (acc, u0, u1, v0, v1, h0, h1, col, op) => caja(acc, E, Math.min(u0, u1), Math.max(u0, u1), Math.min(v0, v1), Math.max(v0, v1), h0, h1, col, op);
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
        const cil = (acc, u, v, h0, h1, r0, seg, col, tapa, r1) => {
          const C = E(u, v, (h0 + h1) / 2), rt = r1 === undefined ? r0 : r1;
          for (let i = 0; i < seg; i++) {
            const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg;
            const P = [E(u + r0 * Math.cos(a0), v + r0 * Math.sin(a0), h0), E(u + r0 * Math.cos(a1), v + r0 * Math.sin(a1), h0),
              E(u + rt * Math.cos(a1), v + rt * Math.sin(a1), h1), E(u + rt * Math.cos(a0), v + rt * Math.sin(a0), h1)];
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
        const suelo = malla.nueva(), juntas = malla.nueva(), muros = malla.nueva(), solido = malla.nueva(), madera = malla.nueva();
        const vidrios = malla.nueva(), focos = malla.nueva(), papeles = malla.nueva(), veg = malla.nueva(), estrado = malla.nueva(), mesas = malla.nueva();
        const brillos = [];
        const sombras = [];

        // ================= el piso: duelas con sus juntas, la losa de borde, la alfombra del pozo y la del pasillo
        losa(suelo, U0, U1, -VH, VH, 0, 0.5, 2.4, (u, v, k) =>
          c.copy(cDuela).multiplyScalar(0.88 + 0.16 * hz(Math.floor(u / 0.5) * 131 + Math.floor((v + (Math.floor(u / 0.5) % 2) * 1.2) / 2.4), 11)).clone());
        cj(solido, U0, U1 + 0.02, -VH - 0.3, VH + 0.3, -BASE, 0, cCorte, { sinTope: true });
        for (let u = U0 + 0.5; u < U1; u += 0.5) losa(juntas, u - 0.012, u + 0.012, -VH, VH, 0.003, 0.03, 40, () => cJunta);
        // la alfombra del pozo (con su cenefa) y la del pasillo del público
        losa(juntas, -5.2, UB - 0.3, -3.3, 3.3, 0.012, 9, 7, () => cAlfBorde);
        losa(juntas, -5.05, UB - 0.45, -3.15, 3.15, 0.016, 9, 7, () => cAlfombra);
        losa(juntas, UB - 0.3, U1, -0.8, 0.8, 0.012, 6, 2, () => cAlfBorde);
        losa(juntas, UB - 0.3, U1, -0.65, 0.65, 0.016, 6, 2, () => cAlfombra);

        // ================= el muro del fondo: lambrín de tableros, pilastras, el gran tablero liso tras el estrado y la cornisa
        const HM = 7.5;
        cj(muros, U0 - 0.3, U0, -VH - 0.3, VH + 0.3, 0, HM, cMuro);
        for (let v = -VH; v < VH - 0.1; v += 1.3) {
          const v1 = Math.min(VH, v + 1.3);
          cj(madera, U0, U0 + 0.04, v + 0.06, v1 - 0.06, 0.12, 2.6, cMadera.clone().multiplyScalar(0.94 + 0.1 * hz(Math.round(v * 3), 12)));
          cj(madera, U0, U0 + 0.07, v + 0.18, v1 - 0.18, 0.3, 2.42, cMaderaO);
        }
        cj(madera, U0, U0 + 0.1, -VH, VH, 2.6, 2.72, cMaderaC);
        cj(madera, U0, U0 + 0.06, -VH, VH, 0, 0.14, cMaderaO);
        for (let v = -VH + 0.2; v <= VH; v += 2.425) cj(muros, U0, U0 + 0.18, v - 0.25, v + 0.25, 2.72, 7.0, cMoldura);
        cj(muros, U0, U0 + 0.32, -VH, VH, 7.0, 7.25, cMoldura.clone().multiplyScalar(1.03));
        cj(muros, U0, U0 + 0.2, -VH, VH, 7.25, HM, cMoldura.clone().multiplyScalar(0.95));
        // el tablero liso detrás de los jueces (sin escudo ni texto): marco y fondo de tapiz
        cj(madera, U0, U0 + 0.14, -3.4, 3.4, 2.72, 6.5, cMaderaC);
        cj(madera, U0, U0 + 0.18, -3.1, 3.1, 2.95, 6.25, cTapiz);
        cj(madera, U0, U0 + 0.24, -3.55, 3.55, 6.5, 6.7, cMaderaC.clone().multiplyScalar(1.05));

        // ================= los lados, en corte (maqueta abierta para que la cámara vea adentro): muro bajo de lambrín con su
        // remate; en el muro del fondo, dos ventanales altos con marco y parteluz y apliques de luz en las pilastras
        for (const s of [-1, 1]) {
          const vi = s * VH, vo = s * (VH + 0.3), HL = 1.45;
          cj(muros, U0 - 0.3, U1, vi, vo, 0, HL, cMuro);
          cj(madera, U0 - 0.3, U1 + 0.05, vi + s * 0.05, vo + s * 0.05, HL, HL + 0.08, cMaderaC);
          cj(madera, U0, U1, vi, vi - s * 0.05, 0, 1.3, cMadera);
          cj(madera, U0, U1, vi, vi - s * 0.09, 1.3, 1.38, cMaderaC);
          cj(madera, U0, U1, vi, vi - s * 0.07, 0, 0.14, cMaderaO);
          for (let u = U0 + 0.15; u < U1 - 0.6; u += 1.2) cj(madera, u + 0.1, u + 1.1, vi, vi - s * 0.07, 0.28, 1.16, cMaderaO);
          for (let u = U0 + 0.15; u < U1 - 0.6; u += 1.2) cj(madera, u + 0.1, u + 1.1, vo, vo + s * 0.04, 0.28, 1.16, cMadera.clone().multiplyScalar(0.9));
          // el ventanal alto del muro del fondo, a este lado del tablero
          const vc = s * 6.25, w = 0.9, h0 = 3.0, h1 = 6.5;
          cj(vidrios, U0 + 0.02, U0 + 0.04, vc - w, vc + w, h0, h1, cVidrio.clone().multiplyScalar(0.95 + 0.08 * hz(s + 3, 13)));
          cj(solido, U0, U0 + 0.14, vc - w - 0.12, vc + w + 0.12, h0 - 0.18, h0, cMoldura);
          cj(solido, U0, U0 + 0.1, vc - w - 0.12, vc + w + 0.12, h1, h1 + 0.2, cMoldura);
          for (const e of [-1, 1]) cj(solido, U0, U0 + 0.1, vc + e * (w + 0.06) - 0.06, vc + e * (w + 0.06) + 0.06, h0, h1, cMoldura);
          barra(solido, E(U0 + 0.06, vc, h0), E(U0 + 0.06, vc, h1), 0.03 * M, cMoldura.clone().multiplyScalar(0.9));
          for (const h of [h0 + (h1 - h0) * 0.36, h0 + (h1 - h0) * 0.72]) barra(solido, E(U0 + 0.06, vc - w, h), E(U0 + 0.06, vc + w, h), 0.025 * M, cMoldura.clone().multiplyScalar(0.9));
          // los apliques en el muro del fondo (de noche, encendidos)
          for (const va of [s * 4.0, s * 8.8]) {
            cj(solido, U0, U0 + 0.05, va - 0.08, va + 0.08, 3.4, 3.8, cMetal);
            barra(solido, E(U0 + 0.04, va, 3.6), E(U0 + 0.28, va, 3.75), 0.012 * M, cMetal);
            cil(noche ? focos : solido, U0 + 0.3, va, 3.68, 3.95, 0.12, 12, noche ? cLuz.clone().multiplyScalar(0.85) : cMuro.clone().lerp(cLuz, 0.25), null, 0.07);
            if (noche) brillos.push([E(U0 + 0.32, va, 3.82), 1.0]);
          }
        }

        // ================= EL ESTRADO: la tarima, el banco corrido de los jueces, sus sillas y lo que hay sobre el banco
        const NJ = clamp(p.jueces | 0, 3, 15), BW = anchoBanco(NJ), VT = BW / 2 + 0.6;
        cj(estrado, UT0, UT1, -VT, VT, 0, TAR, cMaderaO, { tope: cDuela.clone().multiplyScalar(0.9) });
        for (let v = -VT; v < VT - 0.1; v += 1.2) cj(estrado, UT1, UT1 + 0.04, v + 0.08, Math.min(VT, v + 1.2) - 0.08, 0.1, TAR - 0.1, cMadera);
        cj(estrado, UT1, UT1 + 0.08, -VT, VT, TAR - 0.08, TAR, cMaderaC);
        cj(estrado, UT1, UT1 + 0.4, -1.6, 1.6, 0, TAR / 2, cMaderaO, { tope: cDuela.clone().multiplyScalar(0.92) });     // el escalón
        for (const s of [-1, 1]) cj(estrado, UT0 + 0.2, UT1, s * VT, s * (VT + 0.4), 0, TAR / 2, cMaderaO, { tope: cDuela.clone().multiplyScalar(0.92) });
        // el banco: frente alto con tableros y moldura, el tablero de trabajo y el cuerpo
        const UBF = -5.75, UBT = -6.55, HBT = TAR + 0.78, HBF = TAR + 1.02;
        const vb0 = -BW / 2, vb1 = BW / 2;
        cj(estrado, UBF - 0.12, UBF, vb0, vb1, TAR, HBF, cMadera, { tope: cMaderaC });
        for (let v = vb0; v < vb1 - 0.1; v += PJ) cj(estrado, UBF, UBF + 0.035, v + 0.1, Math.min(vb1, v + PJ) - 0.1, TAR + 0.12, HBF - 0.14, cMaderaO);
        cj(estrado, UBF - 0.18, UBF + 0.06, vb0 - 0.04, vb1 + 0.04, HBF, HBF + 0.05, cMaderaC.clone().multiplyScalar(1.06));
        cj(estrado, UBT, UBF - 0.12, vb0, vb1, HBT - 0.05, HBT, cMadera, { tope: cMadera.clone().multiplyScalar(1.12) });
        for (const s of [-1, 1]) cj(estrado, UBT, UBF, s * (BW / 2), s * (BW / 2 - 0.08), TAR, HBF, cMaderaO);
        const jueces = [];
        for (let j = 0; j < NJ; j++) {
          const v = (j - (NJ - 1) / 2) * PJ;
          jueces.push([UJ, v]);
          // la silla de respaldo alto: asiento, respaldo tapizado, su marco y las patas
          cj(solido, UJ - 0.26, UJ + 0.22, v - 0.27, v + 0.27, TAR + 0.4, TAR + 0.47, cTapiz, { tope: cTapiz.clone().multiplyScalar(1.08) });
          cj(solido, UJ - 0.42, UJ - 0.3, v - 0.3, v + 0.3, TAR + 0.45, TAR + 1.85, cMaderaO);
          cj(solido, UJ - 0.3, UJ - 0.27, v - 0.24, v + 0.24, TAR + 0.55, TAR + 1.75, cTapiz);
          cj(solido, UJ - 0.44, UJ - 0.28, v - 0.33, v + 0.33, TAR + 1.85, TAR + 1.93, cMaderaC);
          for (const [a, b] of [[-0.24, -0.24], [-0.24, 0.24], [0.18, -0.24], [0.18, 0.24]]) cj(solido, UJ + a - 0.025, UJ + a + 0.025, v + b - 0.025, v + b + 0.025, TAR, TAR + 0.4, cMaderaO);
          // sobre el banco: papeles, una carpeta, el micrófono y un vaso
          const ph = hz(j, 14);
          cara(papeles, [E(-6.4, v - 0.2, HBT + 0.004), E(-6.1, v - 0.2, HBT + 0.004), E(-6.1, v + 0.1, HBT + 0.004), E(-6.4, v + 0.1, HBT + 0.004)], cPapel.clone().multiplyScalar(0.95 + 0.05 * ph));
          if (ph > 0.35) cj(papeles, -6.45, -6.15, v + 0.14, v + 0.38, HBT, HBT + 0.025, cCarpeta[j % 3]);
          cj(solido, -6.0, -5.92, v + 0.28, v + 0.36, HBT, HBT + 0.02, cOscuro);
          barra(solido, E(-5.96, v + 0.32, HBT + 0.02), E(-6.2, v + 0.18, HBT + 0.3), 0.007 * M, cOscuro);
          gema(solido, ico1, E(-6.21, v + 0.17, HBT + 0.31), 0.022, 0.03, 0.022, 0, cOscuro, 0.3);
          if (ph < 0.6) cil(vidrios, -6.0, v - 0.32, HBT, HBT + 0.11, 0.035, 12, cCristal, cCristal);
        }
        // las lámparas del banco (una cada dos jueces), encendidas de noche
        for (let j = 0; j < NJ; j += 2) {
          const v = (j - (NJ - 1) / 2) * PJ + PJ / 2;
          if (v > vb1 - 0.3) continue;
          cil(solido, -6.2, v, HBT, HBT + 0.02, 0.07, 12, cMetal, cMetal);
          barra(solido, E(-6.2, v, HBT + 0.02), E(-6.2, v, HBT + 0.32), 0.008 * M, cMetal);
          cj(noche ? focos : solido, -6.32, -6.0, v - 0.1, v + 0.1, HBT + 0.3, HBT + 0.36, noche ? cLuz.clone().multiplyScalar(0.9) : cCarpeta[0]);
          if (noche) brillos.push([E(-6.15, v, HBT + 0.24), 0.7]);
        }
        // dos plantas en macetas a los extremos del estrado
        for (const s of [-1, 1]) {
          const pv = s * (VT + 1.1), pu = -6.6;
          cil(solido, pu, pv, 0, 0.62, 0.26, 16, cMaceta, null, 0.32);
          cil(veg, pu, pv, 0.56, 0.6, 0.3, 16, cMaceta.clone().multiplyScalar(0.5), cMaceta.clone().multiplyScalar(0.45));
          for (let i = 0; i < 9; i++) {
            const a = TAU * hz(i + (s + 1) * 20, 15), rr = 0.25 * Math.sqrt(hz(i + (s + 1) * 20, 16)), hh = 0.95 + 0.9 * hz(i + (s + 1) * 20, 17);
            gema(veg, ico1, E(pu + rr * Math.cos(a), pv + rr * Math.sin(a), hh), 0.3, 0.38, 0.3, hz(i, 18) * 3, cHoja.clone().multiplyScalar(0.8 + 0.3 * hz(i + s * 7, 19)), 0.25);
          }
        }
        sombras.push([UT0, UT1 + 0.4, -VT - 0.4, VT + 0.4, 0.7]);

        // ================= EL ATRIL: zócalo, cuerpo con tableros, tapa inclinada hacia el orador, micrófono y papeles
        const atril = malla.nueva();
        cj(atril, UA - 0.32, UA + 0.32, -0.42, 0.42, 0, 0.08, cMaderaO);
        cj(atril, UA - 0.25, UA + 0.25, -0.33, 0.33, 0.08, 1.0, cMadera);
        cj(atril, UA + 0.25, UA + 0.27, -0.27, 0.27, 0.2, 0.9, cMaderaO);
        cj(atril, UA - 0.27, UA - 0.25, -0.27, 0.27, 0.2, 0.9, cMaderaO);
        { const a = UA - 0.3, b = UA + 0.32, ha = 1.17, hb = 1.03, w = 0.38;
          cara(atril, [E(a, -w, ha), E(b, -w, hb), E(b, w, hb), E(a, w, ha)], cMaderaC);
          for (const s of [-1, 1]) cara(atril, [E(a, s * w, 1.0), E(b, s * w, 1.0), E(b, s * w, hb), E(a, s * w, ha)], cMadera.clone().multiplyScalar(0.9), T0(0, s, 0));
          cara(atril, [E(a, -w, 1.0), E(a, w, 1.0), E(a, w, ha), E(a, -w, ha)], cMaderaO, T0(-1, 0, 0));
          cara(atril, [E(b, -w, 1.0), E(b, w, 1.0), E(b, w, hb), E(b, -w, hb)], cMaderaO, T0(1, 0, 0));
          cj(atril, b, b + 0.04, -w, w, hb - 0.03, hb + 0.03, cMaderaO);       // el tope que sostiene los papeles
          const q = (x) => ha + (hb - ha) * (x - a) / (b - a);
          cara(papeles, [E(UA - 0.12, -0.16, q(UA - 0.12) + 0.008), E(UA + 0.2, -0.16, q(UA + 0.2) + 0.008), E(UA + 0.2, 0.14, q(UA + 0.2) + 0.008), E(UA - 0.12, 0.14, q(UA - 0.12) + 0.008)], cPapel);
          barra(atril, E(UA - 0.2, 0.25, q(UA - 0.2)), E(UA + 0.12, 0.12, q(UA - 0.2) + 0.3), 0.008 * M, cOscuro);
          gema(atril, ico1, E(UA + 0.14, 0.11, q(UA - 0.2) + 0.31), 0.025, 0.035, 0.025, 0, cOscuro, 0.3);
          barra(atril, E(UA - 0.25, -0.25, q(UA - 0.25)), E(UA - 0.05, -0.2, q(UA - 0.25) + 0.22), 0.007 * M, cMetal);
          cj(noche ? focos : atril, UA - 0.08, UA + 0.04, -0.28, -0.12, q(UA - 0.05) + 0.2, q(UA - 0.05) + 0.24, noche ? cLuz : cMetal);
          if (noche) brillos.push([E(UA, -0.2, q(UA) + 0.16), 0.6]);
        }
        sombras.push([UA - 0.32, UA + 0.32, -0.42, 0.42, 0.35]);

        // ================= LAS MESAS DE DELEGACIÓN: enfrentadas a cada lado del pozo, sillas, carpetas, jarra, vasos, micrófonos
        const ND = clamp(p.por_delegacion | 0, 2, 6), PD = 0.9, LM = ND * PD + 0.7;
        const delegados = [], carpetas = [];
        for (const s of [1, -1]) {
          const vt0 = s * (VM - 0.4), vt1 = s * (VM + 0.4), vs = s * (VM + 0.85), u0 = UM - LM / 2, u1 = UM + LM / 2;
          cj(mesas, u0, u1, vt0, vt1, 0.72, 0.77, cMadera, { tope: cMaderaC });
          cj(mesas, u0 + 0.03, u1 - 0.03, vt0 + s * 0.02, vt0 + s * 0.06, 0.12, 0.72, cMaderaO);          // el faldón hacia el pozo
          for (let u = u0 + 0.1; u < u1 - 0.3; u += 0.9) cj(mesas, u + 0.08, Math.min(u1 - 0.1, u + 0.82), vt0, vt0 + s * 0.015, 0.2, 0.64, cMadera.clone().multiplyScalar(0.92));
          for (const uu of [u0 + 0.05, u1 - 0.1]) for (const vv of [vt0 + s * 0.04, vt1 - s * 0.06]) cj(mesas, uu, uu + 0.05, vv, vv + s * 0.05, 0, 0.72, cMaderaO);
          for (let i = 0; i < ND; i++) {
            const ud = UM + (i - (ND - 1) / 2) * PD;
            delegados.push([ud, vs, -s]);
            // la silla: asiento, respaldo y patas
            cj(solido, ud - 0.23, ud + 0.23, vs - 0.22, vs + 0.22, 0.42, 0.48, cTapiz, { tope: cTapiz.clone().multiplyScalar(1.08) });
            cj(solido, ud - 0.23, ud + 0.23, vs + s * 0.22, vs + s * 0.3, 0.48, 1.05, cMaderaO);
            cj(solido, ud - 0.2, ud + 0.2, vs + s * 0.2, vs + s * 0.22, 0.55, 0.98, cTapiz);
            for (const [a, b] of [[-0.19, -0.18], [-0.19, 0.18], [0.19, -0.18], [0.19, 0.18]]) cj(solido, ud + a - 0.02, ud + a + 0.02, vs + b - 0.02, vs + b + 0.02, 0, 0.42, cMaderaO);
            // lo que tiene delante: papeles, una carpeta abierta o cerrada, su micrófono y su vaso
            const vp = s * (VM + 0.1), k = hz(i + (s + 1) * 10, 20);
            cara(papeles, [E(ud - 0.14, vp - 0.12, 0.774), E(ud + 0.14, vp - 0.12, 0.774), E(ud + 0.14, vp + 0.12, 0.774), E(ud - 0.14, vp + 0.12, 0.774)], cPapel.clone().multiplyScalar(0.94 + 0.06 * k));
            if (k > 0.3) cj(papeles, ud + 0.18, ud + 0.42, vp - 0.15, vp + 0.15, 0.77, 0.77 + 0.02 + 0.04 * k, cCarpeta[(i + (s > 0 ? 0 : 1)) % 3]);
            cj(solido, ud - 0.04, ud + 0.04, s * (VM - 0.3), s * (VM - 0.22), 0.77, 0.79, cOscuro);
            barra(solido, E(ud, s * (VM - 0.26), 0.79), E(ud, s * (VM + 0.05), 1.05), 0.006 * M, cOscuro);
            gema(solido, ico1, E(ud, s * (VM + 0.06), 1.06), 0.02, 0.028, 0.02, 0, cOscuro, 0.3);
            cil(vidrios, ud - 0.3, s * (VM - 0.15), 0.77, 0.88, 0.033, 12, cCristal, cCristal);
          }
          // la jarra de agua y la lámpara de la mesa (de noche, encendida)
          cil(vidrios, u1 - 0.3, s * (VM - 0.2), 0.77, 0.98, 0.07, 14, cCristal, cCristal, 0.055);
          cil(solido, u0 + 0.3, s * VM, 0.77, 0.79, 0.07, 12, cMetal, cMetal);
          barra(solido, E(u0 + 0.3, s * VM, 0.79), E(u0 + 0.3, s * VM, 1.1), 0.008 * M, cMetal);
          cj(noche ? focos : solido, u0 + 0.2, u0 + 0.4, s * VM - 0.12, s * VM + 0.12, 1.08, 1.14, noche ? cLuz.clone().multiplyScalar(0.9) : cCarpeta[2]);
          if (noche) brillos.push([E(u0 + 0.3, s * VM, 1.02), 0.7]);
          // el carrito con cajas de archivo, detrás de la mesa
          const uc = u1 + 0.6, vc = s * (VM + 1.6);
          cj(solido, uc - 0.4, uc + 0.4, vc - 0.3, vc + 0.3, 0.12, 0.16, cMetal);
          cj(solido, uc - 0.4, uc + 0.4, vc - 0.3, vc + 0.3, 0.55, 0.59, cMetal);
          for (const [a, b] of [[-0.37, -0.27], [-0.37, 0.27], [0.37, -0.27], [0.37, 0.27]]) barra(solido, E(uc + a, vc + b, 0.04), E(uc + a, vc + b, 0.9), 0.012 * M, cMetal);
          for (let b = 0; b < 4; b++) {
            const hb = b < 2 ? 0.16 : 0.59, ub = uc + (b % 2 ? 0.19 : -0.19);
            cj(solido, ub - 0.17, ub + 0.17, vc - 0.24, vc + 0.24, hb, hb + 0.27, cCaja.clone().multiplyScalar(0.88 + 0.14 * hz(b + s * 5, 21)), { tope: cCaja.clone().multiplyScalar(1.05) });
          }
          sombras.push([u0, u1, Math.min(vt0, vt1), Math.max(vt0, vt1), 0.5]);
          sombras.push([uc - 0.4, uc + 0.4, vc - 0.3, vc + 0.3, 0.3]);
          // la carpeta que pasa de mano en mano (una por mesa)
          carpetas.push({ s, u0: UM - (ND - 1) / 2 * PD, vp: s * (VM + 0.12), col: cCarpeta[s > 0 ? 1 : 0], fase: hz(s + 2, 22) });
        }

        // ================= la barandilla del pozo (pasamanos, balaustres y postes) con su paso al centro
        for (const s of [-1, 1]) {
          const va = s * 1.0, vb = s * VH;
          cj(madera, UB - 0.06, UB + 0.06, va, vb, 0.86, 0.95, cMaderaC);
          cj(madera, UB - 0.05, UB + 0.05, va, vb, 0.0, 0.1, cMaderaO);
          for (let v = Math.min(va, vb) + 0.12; v < Math.max(va, vb); v += 0.22) cil(madera, UB, v, 0.1, 0.86, 0.025, 8, cMadera, null, 0.02);
          for (const v of [va, s * 5.4]) cj(madera, UB - 0.09, UB + 0.09, v - 0.09, v + 0.09, 0, 1.05, cMaderaO, { tope: cMaderaC });
          sombras.push([UB - 0.05, UB + 0.05, Math.min(va, vb), Math.max(va, vb), 0.35]);
        }

        // ================= las bancas del público: asiento, respaldo y costados, en dos bloques a los lados del pasillo
        const FILAS = [4.7, 5.9, 7.1, 8.3], asientos = [];
        for (const fu of FILAS) for (const s of [-1, 1]) {
          const va = s * 1.0, vb = s * 8.8;
          cj(madera, fu - 0.22, fu + 0.22, va, vb, 0.4, 0.46, cMadera, { tope: cMaderaC });
          cj(madera, fu + 0.2, fu + 0.27, va, vb, 0.46, 0.98, cMadera.clone().multiplyScalar(0.92));
          cj(madera, fu + 0.18, fu + 0.29, va, vb, 0.98, 1.03, cMaderaC);
          for (const v of [va, vb, (va + vb) / 2]) cj(madera, fu - 0.26, fu + 0.29, v - 0.04, v + 0.04, 0, 0.98, cMaderaO);
          for (let v = Math.min(va, vb) + 0.45; v < Math.max(va, vb) - 0.3; v += 0.68) asientos.push([fu, v]);
          sombras.push([fu - 0.22, fu + 0.27, Math.min(va, vb), Math.max(va, vb), 0.35]);
        }

        // ================= la sombra de contacto: rectángulos suaves bajo lo que se asienta en el piso
        const KS = ctx.CFG.sombra_contacto || (dia ? 0.4 : 0.22);
        const so = { pos: [], a: [], idx: [] };
        const sombraRect = (u0, u1, v0, v1, pad) => {
          const anillo = (d, al) => [[u0 - d, v0 - d], [u1 + d, v0 - d], [u1 + d, v1 + d], [u0 - d, v1 + d]].map(([u, v]) => ({ P: E(u, v, 0.02), a: al }));
          const I = anillo(0, 1), O = anillo(pad, 0), q = so.pos.length / 3;
          for (const x of I.concat(O)) { so.pos.push(...x.P); so.a.push(x.a); }
          so.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; so.idx.push(q + i, q + 4 + i, q + 4 + j, q + i, q + 4 + j, q + j); }
        };
        for (const [a, b, e, f, pad] of sombras) sombraRect(a, b, e, f, pad);
        sombraRect(U0, U0 + 0.02, -VH, VH, 1.0);
        for (const s of [-1, 1]) sombraRect(U0, U1, s * VH - 0.01, s * VH + 0.01, 0.8);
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
        poner(madera, { desfase: 1 }, 3);
        poner(solido, { desfase: 1 }, 3);
        poner(veg, {}, 3);
        poner(vidrios, { desfase: 2 }, 3);
        poner(papeles, { desfase: 4 }, 4);
        for (const acc of [estrado, atril, mesas]) { const m = poner(acc, { desfase: 1 }, 3); if (m) vivos.push(m); }
        const matFoc = poner(focos, { desfase: 3 }, 4); if (matFoc) matFoc.uniforms.uBrillo.value = noche ? 1.7 : 1;

        // ---- la carpeta que pasa de mano: una malla por mesa que se mueve en `en`
        const accC = malla.nueva();
        caja(accC, T0, -0.12, 0.12, -0.16, 0.16, 0, 0.03, cCarpeta[0], { tope: cCarpeta[0].clone().multiplyScalar(1.1) });
        const gC = malla.geometria(accC), matC = malla.material(); mats.push(matC); vivos.push(matC);
        const movibles = carpetas.map((cp) => { const m = new THREE.Mesh(gC, matC); m.frustumCulled = false; m.renderOrder = 5; scene.add(m); return { ...cp, m }; });

        // ---- las luces de noche (puntos que tiemblan apenas)
        const uPx = { value: 1 }, uT = { value: 0 };
        if (brillos.length) {
          const g = new THREE.BufferGeometry(), pos = new Float32Array(brillos.length * 3), fa = new Float32Array(brillos.length), ta = new Float32Array(brillos.length);
          brillos.forEach(([b, k], i) => { pos.set(b, i * 3); fa[i] = hz(i, 23); ta[i] = k; });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 1)); g.setAttribute("aS", new THREE.BufferAttribute(ta, 1));
          const mB = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uTam: { value: 2.4 * M }, cA: { value: cLuz.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx, uTam, uT; attribute float aF, aS; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uTam * aS * uPx / max(1e-3, -mv.z), 1.5, 34.0); vA = 0.9 + 0.06 * sin(uT * 2.3 + aF * 40.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.5 * vA * exp(-r * r * 4.5); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          const mb = new THREE.Points(g, mB); mb.frustumCulled = false; mb.renderOrder = 9; scene.add(mb);
        }

        // ================= la gente: jueces en toga, delegados, el orador, el público y quien entra por el pasillo
        const PG = 1.12;
        const toga = new THREE.CylinderGeometry(0.21, 0.27, 0.6, 14).translate(0, 0.84 + 0.3, 0);
        const hombros = new THREE.CylinderGeometry(0.17, 0.235, 0.08, 14).translate(0, 1.44, 0);
        const cuello = new THREE.BoxGeometry(0.03, 0.12, 0.08).translate(0.2, 1.32, 0);
        const flJue = ctx.flota("persona", NJ, { tamano: K * PG, orden: 6, semilla: (p.semilla * 11 + np * 5) % 997, pose: { nombre: "sentado", banco: false },
          color: () => cToga, adjuntos: [{ geo: toga, color: cToga, grupo: "torso" }, { geo: hombros, color: cToga.clone().multiplyScalar(1.15), grupo: "torso" },
            { geo: cuello, color: cCuello, grupo: "torso" }] });
        const traje = [tonos.linea.clone().lerp(tonos.muro, 0.3), tonos.asfalto.clone().lerp(tonos.linea, 0.3), tonos.medio.clone().lerp(tonos.linea, 0.55),
          lin(COL.costa).lerp(tonos.linea, 0.55)].map((x) => x.multiplyScalar(oscuro ? 1.5 : 1));
        const flDel = ctx.flota("persona", delegados.length, { tamano: K * PG, orden: 6, semilla: (p.semilla * 13 + np * 7) % 991, pose: { nombre: "sentado", banco: false },
          color: (i) => traje[Math.floor(hz(i, 24) * traje.length) % traje.length] });
        const flOra = p.orador ? ctx.flota("persona", 1, { tamano: K * PG, orden: 6, semilla: (p.semilla * 3 + np) % 991, pose: { nombre: "clasificar", mesa: 0.98, periodo: 2.2 },
          color: () => traje[1] }) : null;
        const NP = clamp(p.publico | 0, 0, 20);
        const orden = asientos.map((a, i) => [hz(i, 25) - (a[0] < 6 ? 0.35 : 0) - (Math.abs(a[1]) < 5 ? 0.15 : 0), i]).sort((a, b) => a[0] - b[0]).slice(0, NP).map((x) => asientos[x[1]]);
        const flPub = NP ? ctx.flota("persona", NP, { tamano: K * PG, orden: 6, semilla: (p.semilla * 17 + np * 3 + 2) % 997, pose: { nombre: "sentado", banco: false },
          color: (i, vars) => vars[Math.floor(hz(i, 26) * vars.length) % vars.length] }) : null;
        const flAnd = NP ? ctx.flota("persona", 1, { tamano: K * PG, orden: 6, semilla: (p.semilla * 19 + np * 5) % 991,
          color: (i, vars) => vars[Math.floor(hz(i + 3, 27) * vars.length) % vars.length] }) : null;

        return { id: p.id, M, K, W2, D2, E, T0, mats, vivos, uPx, uT, jueces, flJue, delegados, flDel, flOra, orden, flPub, flAnd, movibles, PD, ND, s3 };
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
        // los jueces miran a la sala (+u); los delegados, a la otra mesa; el público, al estrado (−u)
        s.jueces.forEach(([u, v], i) => { const [x, y] = s.W2(u, v), [dx, dy] = s.D2(1, 0); s.flJue.poner(i, x, y, dx, dy, 1, 0, 0); });
        s.flJue.listo();
        s.delegados.forEach(([u, v, sv], i) => { const [x, y] = s.W2(u, v), [dx, dy] = s.D2(0, sv); s.flDel.poner(i, x, y, dx, dy, 1, 0, 0); });
        s.flDel.listo();
        if (s.flOra) {
          // el orador: de frente al estrado, gira despacio hacia una mesa y hacia la otra (puro de t)
          const a = Math.PI + 0.32 * Math.sin(TAU * t / 9.0) + 0.08 * Math.sin(TAU * t / 3.1);
          const [x, y] = s.W2(UO, 0), [dx, dy] = s.D2(Math.cos(a), Math.sin(a));
          s.flOra.poner(0, x, y, dx, dy, 1, 0, 0); s.flOra.listo();
        }
        if (s.flPub) {
          s.orden.forEach(([u, v], i) => { const [x, y] = s.W2(u, v), [dx, dy] = s.D2(-1, 0); s.flPub.poner(i, x, y, dx, dy, 1, 0, 0); });
          s.flPub.listo();
          // alguien entra por el pasillo, se queda de pie junto a la barandilla y vuelve a salir (ciclo de 24 s)
          const PER = 24, f = ((t + 5) % PER) / PER;
          const ida = s3l(f / 0.35), vuelta = s3l((f - 0.6) / 0.35), pos = ida - vuelta;
          const u = 10.5 + (UB + 0.7 - 10.5) * pos, anda = (f < 0.35 || (f > 0.6 && f < 0.95));
          const du = f < 0.47 ? -1 : 1, [x, y] = s.W2(u, 0.25), [dx, dy] = s.D2(anda ? du : -1, 0);
          const k = f < 0.03 ? f / 0.03 : f > 0.97 ? (1 - f) / 0.03 : 1;
          s.flAnd.poner(0, x, y, dx, dy, k, 0, anda ? 0.9 : 0); s.flAnd.listo();
        }
        // la carpeta: cada 9 s pasa del delegado n al n + 1 (sube, cruza y baja); entre pases queda quieta frente a él
        for (const c of s.movibles) {
          const PER = 9, tt = t / PER + c.fase, n = Math.floor(tt), f = tt - n, tramos = Math.max(1, s.ND - 1);
          const i0 = ((n % tramos) + tramos) % tramos, q = s3l((f - 0.7) / 0.22);
          const u = c.u0 + (i0 + q) * s.PD + 0.3, h = 0.775 + 0.12 * Math.sin(Math.PI * q);
          c.m.position.set(...s.E(u, c.vp, h));
          c.m.rotation.set(0, 0.15 * Math.sin(Math.PI * q), 0);
        }
      }
    },
  };
  function s3l(x) { const v = Math.max(0, Math.min(1, x)); return v * v * (3 - 2 * v); }
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
