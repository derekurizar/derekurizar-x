// Pieza «monticuloarrasado» (ficha: monticuloarrasado.json; reglas: scripts/maqueta_tipos/monticuloarrasado.py): un potrero
// GENÉRICO en el borde de una ciudad, un bloque de `tamano_m` de lado centrado en `lugar` y girado por `rumbo` (u: hacia
// `rumbo`; v: a su izquierda). Todo en METROS. Nada afirma un sitio, una colonia, una máquina ni un número (Esquema).
// - El POTRERO: una malla de alturas de todo el bloque (pasto con su ruido de tono), el canto de tierra, el cerco de postes y
//   alambre, árboles en el margen.
// - El MONTÍCULO: loma de barro de color neutro, con la cima plana (sin la parte de arriba), semiejes RU = min(3·alto, 38) y
//   RV = 0.82·RU, en (0, 0). Fase «arrasar» (0→1): un FRENTE DE CORTE baja de +v a −v y deja detrás la tierra recién cortada;
//   lo que queda delante también baja; la PILA de tierra en (0, −RV − 12) crece y se va en los volteos; al final, el terreno
//   plano y raspado, y la calle central (u = 0) trazada.
// - La LOTIFICACIÓN: calles de tierra en u = ±44 (y la central al final), filas de lotes de 12 × 18 m con estacas y cordel
//   (las de encima del montículo aparecen al final de «arrasar»), postes de luz de madera.
// - Las MÁQUINAS: tractores de oruga con cuchilla (cabina abierta con techo, operador, escape), que van y vienen en su carril
//   empujando la tierra hasta la pila, con tierra delante de la cuchilla y polvo; volteos que cargan junto a la pila, salen
//   cargados por la calle del este y vuelven vacíos. Antes de «arrasar» esperan; después se estacionan.
// - Fase «poblar» (0→1): en cada lote sube una CASA de una planta (techo plano con pretil o lámina a dos aguas, puerta,
//   ventanas con marco, muro bajo con portón, tinaco), una tras otra.
// - Obreros (flota persona): rastrillan, clavan estacas en cuclillas, dirigen, hablan, caminan por las calles.
// - De noche (ES.noche): ventanas encendidas (malla.marcarLuz), postes de luz con su charco y faros de las máquinas.
// La fase manda: ctx.fase(id, "arrasar" | "poblar") si un evento la escribe; si no, `arrasar_s`/`poblar_s`; si no, `estado`.
// Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin); sin texto ni números.
(function (MAQ) {
  const UC = 44, LOTE_V = 12, LOTE_U = 18;
  const FILAS = [[4, 22, -1], [-22, -4, 1], [22, 40, 1], [-40, -22, -1], [48, 66, -1], [-66, -48, 1]];   // [u0, u1, frente]
  MAQ.MONTICULOARRASADO = { UC, LOTE_V, LOTE_U, FILAS, piezas: {} };
  MAQ.PIEZAS.monticuloarrasado = {
    orden: 9,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, TAU = 2 * Math.PI;
      // ---- los tonos (todos del estilo)
      const cPasto = tonos.campo.clone().lerp(tonos.verde, 0.35);
      const cBarro = tonos.arena.clone().lerp(lin(COL.tierra_media), 0.5).multiplyScalar(oscuro ? 0.95 : 0.9);
      const cFresco = tonos.arena.clone().lerp(lin(COL.tierra_alta), 0.35).multiplyScalar(oscuro ? 1.05 : 1.02);
      const cRaspa = cBarro.clone().lerp(cFresco, 0.5).multiplyScalar(0.95);
      const cCalle = tonos.calle.clone().lerp(cBarro, 0.35);
      const cCanto = cBarro.clone().multiplyScalar(0.7);
      const cOsc = tonos.asfalto.clone().lerp(tonos.linea, 0.1).multiplyScalar(oscuro ? 1.0 : 0.5);
      const cLlanta = tonos.asfalto.clone().multiplyScalar(oscuro ? 0.75 : 0.35);
      const cMetal = tonos.asfalto.clone().lerp(tonos.pavimento, 0.45);
      const cAcero = tonos.linea.clone().lerp(tonos.muro, 0.55).multiplyScalar(oscuro ? 1.0 : 0.85);
      const cMaq = tonos.medio.clone().lerp(tonos.muro, 0.22);
      const cMadera = lin(COL.tierra_alta).lerp(lin(COL.tierra_media), 0.55).multiplyScalar(oscuro ? 0.75 : 0.85);
      const cConc = tonos.pavimento.clone().lerp(tonos.muro, 0.35);
      const cLamina = tonos.techo.clone().lerp(tonos.asfalto, 0.15);
      const cEstaca = tonos.secundario.clone();
      const cCordel = tonos.muro.clone().lerp(tonos.linea, 0.3);
      const cVidrio = noche ? lin(COL.luces).lerp(lin(COL.luz || COL.luces), 0.3) : tonos.agua.clone().lerp(tonos.linea, 0.3).multiplyScalar(0.72);
      const cFaro = noche ? lin(COL.luces) : tonos.muro.clone().lerp(tonos.linea, 0.4);
      const cLuz = lin(COL.luces);
      const MUROS = [tonos.muro.clone(), tonos.muro.clone().lerp(tonos.secundario, 0.25), tonos.muro.clone().lerp(lin(COL.costa), 0.3),
        tonos.muro.clone().lerp(lin(COL.tierra_alta), 0.3), tonos.muro.clone().lerp(tonos.medio, 0.22), tonos.muro.clone().lerp(tonos.bien, 0.2)];
      const CABS = [tonos.secundario.clone(), tonos.medio.clone().lerp(tonos.muro, 0.15), tonos.bien.clone().multiplyScalar(0.85), lin(COL.costa).multiplyScalar(0.9)];
      const camisas = [tonos.mal.clone(), tonos.medio.clone(), tonos.bien.clone(), lin(COL.costa).multiplyScalar(0.85), tonos.secundario.clone()];
      const oct = new THREE.OctahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      const s3 = (x) => { const v = clamp(x, 0, 1); return v * v * (3 - 2 * v); };

      // ---- caras con la luz horneada (ref = hacia dónde es «afuera»)
      const cara = (acc, P, col, ref) => {
        const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
        if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
        for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
        acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
      };
      const bx = (acc, X, x0, x1, y0, y1, z0, z1, col, op = {}) => {
        const C = X((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
        const F = [[[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]],
          [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]],
          [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]];
        F.forEach((q, k) => {
          if ((k === 0 && op.sinTope) || (k === 5 && !op.fondo)) return;
          const V = q.map((a) => X(a[0], a[1], a[2])), m = [0, 1, 2].map((j) => (V[0][j] + V[1][j] + V[2][j] + V[3][j]) / 4 - C[j]);
          cara(acc, V, k === 0 && op.tope ? op.tope : col, m);
        });
      };
      const tubo = (acc, A, B, r, seg, col, tapa, r2) => {
        const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
        let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
        const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
        const rb = r2 === undefined ? r : r2;
        const o = (t, rr) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
        for (let i = 0; i < seg; i++) {
          const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg;
          cara(acc, [S(A, o(t0, r)), S(A, o(t1, r)), S(B, o(t1, rb)), S(B, o(t0, rb))], col, o((t0 + t1) / 2, 1));
          if (tapa) { cara(acc, [S(B, o(t0, rb)), S(B, o(t1, rb)), B, B], tapa, a); cara(acc, [S(A, o(t0, r)), S(A, o(t1, r)), A, A], tapa, a.map((x) => -x)); }
        }
      };
      const gema = (acc, P, rx, ry, rz, rot, col) => {
        const cr = Math.cos(rot), sr = Math.sin(rot), c = new THREE.Color();
        for (let i = 0; i < oct.length; i += 9) {
          const v = [];
          for (let j = 0; j < 9; j += 3) { const x = oct[i + j] * rx, y = Math.max(0, oct[i + j + 1]) * ry, z = oct[i + j + 2] * rz; v.push([P[0] + x * cr - z * sr, P[1] + y, P[2] + x * sr + z * cr]); }
          const e1 = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; c.copy(col).multiplyScalar(sombra(nx / n, Math.abs(ny / n), nz / n));
          const q = acc.pos.length / 3;
          for (const w of v) { acc.pos.push(w[0], w[1], w[2]); acc.col.push(c.r, c.g, c.b); }
          acc.idx.push(q, q + 1, q + 2);
        }
      };
      const XL = (x, y, z) => [x, y, z];

      // ---- el TRACTOR de oruga con cuchilla (metros; x adelante, y arriba, z a un lado): sólido y faros (luz)
      const tractorGeo = (cCam) => {
        const a = malla.nueva(), X = XL;
        for (const zz of [-1.05, 1.05]) {
          bx(a, X, -2.1, 1.7, 0.05, 0.8, zz - 0.32, zz + 0.32, cLlanta, { tope: cOsc });
          for (const x of [-2.1, 1.7]) tubo(a, [x, 0.42, zz - 0.32], [x, 0.42, zz + 0.32], 0.38, 12, cLlanta, cOsc);
          for (let x = -2.0; x <= 1.6; x += 0.3) bx(a, X, x, x + 0.1, 0.78, 0.86, zz - 0.33, zz + 0.33, cOsc);
          for (const x of [-1.3, -0.5, 0.3, 1.0]) tubo(a, [x, 0.22, zz - 0.34], [x, 0.22, zz + 0.34], 0.17, 10, cMetal, cOsc);
          bx(a, X, -1.95, 1.6, 0.86, 0.94, zz - 0.36, zz + 0.36, cMaq.clone().multiplyScalar(0.85));
        }
        bx(a, X, -1.9, 1.75, 0.8, 1.15, -0.75, 0.75, cMaq.clone().multiplyScalar(0.8));
        bx(a, X, -0.1, 1.9, 1.15, 2.05, -0.62, 0.62, cMaq, { tope: cMaq.clone().multiplyScalar(1.08) });
        bx(a, X, 1.9, 1.96, 1.2, 1.95, -0.52, 0.52, cOsc);
        for (let y = 1.3; y < 1.95; y += 0.14) bx(a, X, 1.95, 1.98, y, y + 0.05, -0.48, 0.48, cMetal);
        for (const s of [-1, 1]) for (let x = 0.2; x < 1.5; x += 0.25) bx(a, X, x, x + 0.1, 1.4, 1.85, s * 0.62 - 0.01, s * 0.62 + 0.01, cOsc);
        // asiento, respaldo, palancas y el operador sin rostro
        bx(a, X, -1.3, -0.7, 1.15, 1.5, -0.35, 0.35, cOsc); bx(a, X, -1.4, -1.28, 1.5, 2.05, -0.35, 0.35, cOsc);
        for (const s of [-0.18, 0.18]) tubo(a, [-0.35, 1.15, s], [-0.55, 1.75, s], 0.03, 5, cAcero, null);
        bx(a, X, -1.2, -0.85, 1.5, 2.2, -0.24, 0.24, cCam);
        gema(a, [-1.02, 2.22, 0], 0.17, 0.36, 0.17, 0, cOsc.clone().lerp(cMadera, 0.4));
        for (const s of [-1, 1]) tubo(a, [-1.0, 2.05, s * 0.25], [-0.55, 1.75, s * 0.18], 0.06, 6, cCam, null);
        // el techo sobre cuatro postes
        for (const x of [-1.7, -0.15]) for (const s of [-1, 1]) tubo(a, [x, 0.95, s * 0.82], [x, 2.95, s * 0.82], 0.06, 8, cOsc, null);
        bx(a, X, -1.85, 0.0, 2.95, 3.06, -0.92, 0.92, cMaq.clone().multiplyScalar(0.9), { fondo: true });
        // el escape
        tubo(a, [0.9, 2.05, 0.34], [0.9, 2.95, 0.34], 0.07, 10, cOsc, cOsc);
        tubo(a, [0.9, 2.95, 0.34], [0.84, 3.05, 0.34], 0.08, 10, cOsc, cOsc);
        // los brazos de empuje, los pistones y la cuchilla curva
        for (const s of [-1, 1]) {
          tubo(a, [-0.3, 0.55, s * 1.42], [2.35, 0.5, s * 1.25], 0.11, 8, cMaq.clone().multiplyScalar(0.85), cOsc);
          tubo(a, [1.4, 1.7, s * 0.58], [2.35, 1.05, s * 0.6], 0.08, 8, cAcero, cOsc);
        }
        const perfil = [[2.42, 0.02], [2.56, 0.45], [2.53, 0.9], [2.38, 1.3]];
        for (let k = 0; k < 3; k++) {
          const [p0, p1] = [perfil[k], perfil[k + 1]];
          cara(a, [[p0[0], p0[1], -1.75], [p0[0], p0[1], 1.75], [p1[0], p1[1], 1.75], [p1[0], p1[1], -1.75]], cMaq.clone().multiplyScalar(0.95 + 0.05 * k), [1, 0, 0]);
          cara(a, [[p0[0] - 0.08, p0[1], -1.75], [p0[0] - 0.08, p0[1], 1.75], [p1[0] - 0.08, p1[1], 1.75], [p1[0] - 0.08, p1[1], -1.75]], cMaq.clone().multiplyScalar(0.6), [-1, 0, 0]);
        }
        for (const s of [-1, 1]) bx(a, X, 2.3, 2.6, 0.02, 1.32, s * 1.68 - 0.06, s * 1.68 + 0.06, cMaq.clone().multiplyScalar(0.75));
        bx(a, X, 2.4, 2.62, 0.0, 0.12, -1.76, 1.76, cAcero);
        bx(a, X, 2.3, 2.42, 1.25, 1.38, -1.7, 1.7, cMaq.clone().multiplyScalar(0.8));
        const f = malla.nueva(), d0 = f.pos.length / 3;
        for (const s of [-1, 1]) cara(f, [[1.99, 1.72, s * 0.3 - 0.1], [1.99, 1.72, s * 0.3 + 0.1], [1.99, 1.9, s * 0.3 + 0.1], [1.99, 1.9, s * 0.3 - 0.1]], cFaro, [1, 0, 0]);
        malla.marcarLuz(f, d0, noche ? 1 : 0);
        return [a, f];
      };
      // ---- el VOLTEO (x adelante): sólido, vidrios y faros (luz)
      const volteoGeo = (cCab) => {
        const a = malla.nueva(), g = malla.nueva(), X = XL;
        bx(a, X, -3.4, 3.4, 0.55, 0.85, -0.5, 0.5, cOsc);
        for (const x of [2.6, -1.5, -2.7]) for (const s of [-1, 1]) {
          tubo(a, [x, 0.5, s * 0.82], [x, 0.5, s * 1.18], 0.5, 14, cLlanta, cOsc);
          tubo(a, [x, 0.5, s * 1.18], [x, 0.5, s * 1.2], 0.22, 10, cMetal, cMetal);
        }
        bx(a, X, 1.6, 3.0, 0.85, 2.75, -1.1, 1.1, cCab, { tope: cCab.clone().multiplyScalar(1.08) });
        bx(a, X, 3.0, 4.1, 0.85, 1.75, -0.95, 0.95, cCab.clone().multiplyScalar(0.95), { tope: cCab.clone().multiplyScalar(1.05) });
        for (const s of [-1, 1]) bx(a, X, 2.0, 3.5, 0.85, 1.05, s * 1.15 - 0.1, s * 1.15 + 0.1, cCab.clone().multiplyScalar(0.8));
        bx(a, X, 4.1, 4.15, 0.95, 1.65, -0.7, 0.7, cOsc);
        bx(a, X, 4.1, 4.3, 0.55, 0.82, -1.1, 1.1, cOsc);
        for (const s of [-1, 1]) tubo(a, [3.0, 2.3, s * 1.1], [3.1, 2.3, s * 1.35], 0.03, 4, cOsc, null);
        const cCaja = cMetal.clone().multiplyScalar(1.1);
        bx(a, X, -3.4, 1.4, 0.9, 1.05, -1.22, 1.22, cCaja);
        for (const s of [-1, 1]) {
          bx(a, X, -3.4, 1.4, 1.05, 2.25, s * 1.22 - 0.06, s * 1.22 + 0.06, cCaja, { tope: cCaja.clone().multiplyScalar(0.85) });
          for (let x = -3.1; x < 1.3; x += 0.75) bx(a, X, x, x + 0.1, 1.05, 2.25, s * 1.28 - 0.04, s * 1.28 + 0.04, cCaja.clone().multiplyScalar(0.8));
        }
        bx(a, X, 1.3, 1.4, 1.05, 2.6, -1.22, 1.22, cCaja); bx(a, X, 1.4, 2.25, 2.55, 2.65, -1.15, 1.15, cCaja.clone().multiplyScalar(0.9));
        bx(a, X, -3.48, -3.38, 1.05, 2.2, -1.22, 1.22, cCaja.clone().multiplyScalar(0.85));
        cara(g, [[3.02, 1.85, -0.95], [3.02, 1.85, 0.95], [3.02, 2.6, 0.95], [3.02, 2.6, -0.95]], cVidrio, [1, 0, 0]);
        for (const s of [-1, 1]) cara(g, [[1.9, 1.85, s * 1.11], [2.85, 1.85, s * 1.11], [2.85, 2.55, s * 1.11], [1.9, 2.55, s * 1.11]], cVidrio, [0, 0, s]);
        const d0 = g.pos.length / 3;
        for (const s of [-1, 1]) cara(g, [[4.16, 1.2, s * 0.75 - 0.15], [4.16, 1.2, s * 0.75 + 0.15], [4.16, 1.42, s * 0.75 + 0.15], [4.16, 1.42, s * 0.75 - 0.15]], cFaro, [1, 0, 0]);
        malla.marcarLuz(g, 0, 0); malla.marcarLuz(g, d0, noche ? 1 : 0);
        return [a, g];
      };

      return piezas.map((p, np) => {
        const M = metros(1), L = p.L, H = p.H, ALTO = p.alto, RU = p.RU, RV = p.RV;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const base0 = ctx.altura(p.x, p.y);
        const W = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, h) => { const [x, y] = W(u, v); return [x, base0 + h * M, -y]; };
        const XW = (x, y, z) => E(x, z, y);
        const cw = (acc, u0, u1, v0, v1, h0, h1, col, op) => bx(acc, XW, u0, u1, h0, h1, v0, v1, col, op);
        const twu = (acc, u0, v0, h0, u1, v1, h1, rr, seg, col, tapa) => tubo(acc, E(u0, v0, h0), E(u1, v1, h1), rr * M, seg, col, tapa);
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const muro = (acc, u0, v0, u1, v1, h0, h1, th, col, tope) => {
          const Lm = Math.hypot(u1 - u0, v1 - v0) || 1, du = (u1 - u0) / Lm, dv = (v1 - v0) / Lm, nu = -dv * th / 2, nv = du * th / 2;
          const c = [[u0 + nu, v0 + nv], [u1 + nu, v1 + nv], [u1 - nu, v1 - nv], [u0 - nu, v0 - nv]], C = E((u0 + u1) / 2, (v0 + v1) / 2, (h0 + h1) / 2);
          for (let i = 0; i < 4; i++) {
            const a = c[i], b = c[(i + 1) % 4], V = [E(a[0], a[1], h0), E(b[0], b[1], h0), E(b[0], b[1], h1), E(a[0], a[1], h1)];
            cara(acc, V, col, [0, 1, 2].map((j) => (V[0][j] + V[1][j] + V[2][j] + V[3][j]) / 4 - C[j]));
          }
          cara(acc, c.map((a) => E(a[0], a[1], h1)), tope || col, [0, 1, 0]);
        };
        const losa = (acc, u0, u1, v0, v1, h, cu, cv, colf) => {
          const nu = Math.max(1, Math.round((u1 - u0) / cu)), nv = Math.max(1, Math.round((v1 - v0) / cv)), l = sombra(0, 1, 0);
          for (let i = 0, k = 0; i < nu; i++) for (let j = 0; j < nv; j++, k++) {
            const a = u0 + (u1 - u0) * i / nu, b = u0 + (u1 - u0) * (i + 1) / nu, e = v0 + (v1 - v0) * j / nv, f = v0 + (v1 - v0) * (j + 1) / nv;
            const cc = colf((a + b) / 2, (e + f) / 2, k), q = acc.pos.length / 3;
            for (const [uu, vv] of [[a, e], [b, e], [b, f], [a, f]]) { const P = E(uu, vv, h); acc.pos.push(P[0], P[1], P[2]); acc.col.push(cc.r * l, cc.g * l, cc.b * l); }
            acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
        };
        const out = { id: p.id, M, H, L, ALTO, RU, RV, r, ux, uy, E, W, noche, s3, p };

        // ================= EL TERRENO: alturas (montículo, frente de corte, pila) como función pura de A
        const PV = -RV - 12, PRU = 13, PRV = 8;
        const h0 = (u, v) => {
          const d = Math.hypot(u / RU, v / RV); if (d >= 1) return 0;
          const pr = d < 0.36 ? 1 - 0.04 * d : (1 - 0.0144) * (1 - s3((d - 0.36) / 0.64));
          return ALTO * pr * (0.93 + 0.12 * ruido(u, v, 11, 3)) + (d < 0.4 ? 0.25 * (ruido(u, v, 3, 4) - 0.5) : 0);
        };
        const vfrente = (A) => RV + 6 - (2 * RV + 14) * A;
        const corte = (v, A) => s3((v - (vfrente(A) - 4)) / 8);      // 1 = ya pasó el frente
        const pila = (u, v, A) => {
          const hp = ALTO * 0.32 * Math.pow(Math.max(0, Math.sin(Math.PI * clamp(A, 0, 1))), 0.8);
          if (hp <= 0) return 0;
          const d2 = (u / PRU) * (u / PRU) + ((v - PV) / PRV) * ((v - PV) / PRV);
          return d2 >= 1 ? 0 : hp * Math.pow(1 - d2, 1.1) * (0.9 + 0.2 * ruido(u, v, 4, 5));
        };
        const hMont = (u, v, A) => {
          const b = h0(u, v); if (b <= 0) return 0;
          const k = corte(v, A);
          return b * ((1 - 0.5 * A) * (1 - k) + 0.3 * Math.pow(1 - A, 1.3) * k);
        };
        const hAt = (u, v, A) => hMont(u, v, A) + pila(u, v, A);
        out.hAt = hAt;
        const tonoPasto = (u, v) => cPasto.clone().multiplyScalar(0.84 + 0.2 * ruido(u, v, 17, 11) + 0.08 * ruido(u, v, 4, 12));
        const NG = Math.round(clamp(L / 2.4, 60, 150)), NV = NG + 1, paso = L / NG;
        const gPos = new Float32Array(NV * NV * 3), gCol = new Float32Array(NV * NV * 3), gIdx = [];
        const base = [];       // por vértice: [u, v, tono del pasto]
        for (let j = 0; j < NV; j++) for (let i = 0; i < NV; i++) { const u = -H + i * paso, v = -H + j * paso; base.push([u, v, tonoPasto(u, v)]); }
        for (let j = 0; j < NG; j++) for (let i = 0; i < NG; i++) { const a = j * NV + i; gIdx.push(a, a + 1, a + NV + 1, a, a + NV + 1, a + NV); }
        const caja = [];       // los vértices que cambian con A
        base.forEach(([u, v], k) => { if (Math.abs(u) <= RU + 6 && v >= PV - PRV - 6 && v <= RV + 6) caja.push(k); });
        const geoT = new THREE.BufferGeometry();
        geoT.setAttribute("position", new THREE.BufferAttribute(gPos, 3)); geoT.setAttribute("color", new THREE.BufferAttribute(gCol, 3));
        geoT.setIndex(new THREE.BufferAttribute(new Uint32Array(gIdx), 1));
        const cTmp = new THREE.Color(), lUp = sombra(0, 1, 0);
        const terreno = (A, todos) => {
          const lista = todos ? base.map((_, k) => k) : caja;
          for (const k of lista) {
            const [u, v, cp] = base[k];
            const hm = hMont(u, v, A), hpl = pila(u, v, A), h = hm + hpl + 0.02;
            const e = 0.8, dhu = (hAt(u + e, v, A) - hAt(u - e, v, A)) / (2 * e), dhv = (hAt(u, v + e, A) - hAt(u, v - e, A)) / (2 * e);
            const dx = dhu * ux - dhv * uy, dy = dhu * uy + dhv * ux, nn = Math.hypot(dx, 1, dy);
            const l0 = sombra(-dx / nn, 1 / nn, dy / nn), l = Math.max(0.35, l0 + 1.3 * (l0 - lUp)) * (1 - 0.22 * clamp(1 - 1 / nn, 0, 1) * 3);   // el relieve se lee: luz exagerada y pendiente más oscura
            const d = Math.hypot(u / RU, v / RV), b = h0(u, v);
            cTmp.copy(cp);
            const kM = s3((1.1 - d) / 0.14);                         // el montículo: barro neutro, sin pasto
            if (kM > 0) cTmp.lerp(cBarro.clone().multiplyScalar(0.86 + 0.2 * ruido(u, v, 6, 7)), kM);
            const kC = corte(v, A) * (A > 0 ? 1 : 0), kR = kC * s3((1.3 - d) / 0.25);   // lo raspado detrás del frente
            if (kR > 0) cTmp.lerp(cRaspa.clone().multiplyScalar(0.9 + 0.14 * ruido(u, v, 2.5, 8)), kR);
            const cort = b > 0 ? clamp((b - hm) / Math.max(0.5, ALTO * 0.12), 0, 1) : 0;   // la tierra recién cortada
            if (cort > 0) cTmp.lerp(cFresco.clone().multiplyScalar(0.92 + 0.12 * ruido(u, v, 2, 9)), cort * 0.85);
            if (hpl > 0.05) cTmp.lerp(cFresco.clone().multiplyScalar(0.95 + 0.1 * ruido(u, v, 1.5, 10)), clamp(hpl / 0.6, 0, 1));
            const P = E(u, v, h); gPos[k * 3] = P[0]; gPos[k * 3 + 1] = P[1]; gPos[k * 3 + 2] = P[2];
            gCol[k * 3] = cTmp.r * l; gCol[k * 3 + 1] = cTmp.g * l; gCol[k * 3 + 2] = cTmp.b * l;
          }
          geoT.attributes.position.needsUpdate = true; geoT.attributes.color.needsUpdate = true;
        };
        terreno(0, true);
        const matT = malla.material({ desfase: 1 });
        const mT = new THREE.Mesh(geoT, matT); mT.frustumCulled = false; mT.renderOrder = 2; scene.add(mT);
        Object.assign(out, { terreno, matT, Aprev: 0 });

        const fijo = malla.nueva(), rayas = malla.nueva();
        // ---- el canto del bloque
        for (const [a, b, c, d] of [[-H, -H, H, -H], [H, -H, H, H], [H, H, -H, H], [-H, H, -H, -H]]) {
          const n = 24;
          for (let k = 0; k < n; k++) {
            const q0 = k / n, q1 = (k + 1) / n, P0 = [a + (c - a) * q0, b + (d - b) * q0], P1 = [a + (c - a) * q1, b + (d - b) * q1];
            const mid = [(P0[0] + P1[0]) / 2, (P0[1] + P1[1]) / 2], nrm = E(mid[0] * 1.1, mid[1] * 1.1, 0), C0 = E(mid[0], mid[1], 0);
            cara(fijo, [E(P0[0], P0[1], -3), E(P1[0], P1[1], -3), E(P1[0], P1[1], 0.02), E(P0[0], P0[1], 0.02)], cCanto.clone().multiplyScalar(0.9 + 0.12 * hz(k, 20)), [nrm[0] - C0[0], 0, nrm[2] - C0[2]]);
          }
        }
        // ---- las calles de tierra de la lotificación (u = ±UC) con sus huellas
        const tonoCalle = (u, v, k) => cCalle.clone().multiplyScalar(0.9 + 0.12 * ruido(u, v, 7, 21) + 0.04 * hz(k, 22));
        for (const s of [-1, 1]) {
          losa(fijo, s * UC - 4, s * UC + 4, -H, H, 0.07, 2, 4, tonoCalle);
          for (const du of [-1.6, 1.6]) losa(rayas, s * UC + du - 0.25, s * UC + du + 0.25, -H, H, 0.09, 0.5, 8, (u, v, k) => cCalle.clone().multiplyScalar(0.78 + 0.06 * hz(k, 23)));
        }

        // ================= LA LOTIFICACIÓN: filas, lotes, estacas y casas (grupos: casa i → i + 1; luego estacas y calle central)
        const Vmax = H - 16, cap = Math.max(1, Math.floor(2 * Vmax / LOTE_V));
        const filas = FILAS.filter(([u0, u1]) => Math.max(Math.abs(u0), Math.abs(u1)) <= H - 6);
        const n = clamp(p.lotes | 0, 1, 80), cnt = filas.map(() => 0);
        for (let k = 0, i = 0; k < n && i < 1000; i++) { const f = i % filas.length; if (cnt[f] < cap) { cnt[f]++; k++; } }
        const LOTES = [];
        filas.forEach(([u0, u1, fr], fi) => {
          for (let j = 0; j < cnt[fi]; j++) {
            const vc = -cnt[fi] * LOTE_V / 2 + LOTE_V / 2 + j * LOTE_V;
            LOTES.push({ u0, u1, fr, vc, fi, centro: Math.max(h0((u0 + u1) / 2, vc), h0(u0, vc), h0(u1, vc), pila((u0 + u1) / 2, vc, 0.5)) > 0 });
          }
        });
        const matG = malla.material({ desfase: 1, luz: true });
        malla.encender(matG, noche ? 1 : 0);
        // cada parte que aparece o sube es su propia malla (el pase de sombras no ve malla.hundir): pie en P0, escala en y
        const parte = (acc, u, v, orden) => {
          const P0 = E(u, v, 0);
          for (let k = 0; k < acc.pos.length; k += 3) { acc.pos[k] -= P0[0]; acc.pos[k + 1] -= P0[1]; acc.pos[k + 2] -= P0[2]; }
          if (!acc.luz) malla.marcarLuz(acc, 0, 0);
          malla.marcarLuz(acc, acc.pos.length / 3, 0);
          const m = new THREE.Mesh(malla.geometria(acc), matG); m.frustumCulled = false; m.renderOrder = orden || 3;
          m.position.set(P0[0], P0[1], P0[2]); scene.add(m); return m;
        };
        // la calle central (sobre lo arrasado), las estacas y el cordel
        const gCalle = malla.nueva();
        losa(gCalle, -4, 4, -H + 0.5, H - 0.5, 0.11, 2, 4, tonoCalle);
        for (const du of [-1.6, 1.6]) losa(gCalle, du - 0.25, du + 0.25, -H + 0.5, H - 0.5, 0.13, 0.5, 8, (u, v, k) => cCalle.clone().multiplyScalar(0.78 + 0.06 * hz(k, 24)));
        const gEst = malla.nueva(), gEstC = malla.nueva();
        LOTES.forEach((lt) => {
          const gr = lt.centro ? gEstC : gEst;
          const v0 = lt.vc - LOTE_V / 2 + 0.3, v1 = lt.vc + LOTE_V / 2 - 0.3, a = lt.u0 + 0.3, b = lt.u1 - 0.3;
          for (const [uu, vv] of [[a, v0], [b, v0], [b, v1], [a, v1]]) {
            cw(gr, uu - 0.06, uu + 0.06, vv - 0.06, vv + 0.06, 0.0, 0.85, cMadera);
            cw(gr, uu - 0.07, uu + 0.07, vv - 0.07, vv + 0.07, 0.7, 0.88, cEstaca);
          }
          for (const [p0, p1] of [[[a, v0], [b, v0]], [[b, v0], [b, v1]], [[b, v1], [a, v1]], [[a, v1], [a, v0]]])
            muro(gr, p0[0], p0[1], p1[0], p1[1], 0.5, 0.55, 0.06, cCordel);
        });
        const mCalle = parte(gCalle, 0, 0, 2), mEst = gEst.pos.length ? parte(gEst, 0, 0) : null, mEstC = gEstC.pos.length ? parte(gEstC, 0, 0) : null;
        // las casas
        const CASAS = [];
        LOTES.forEach((lt, i) => {
          const gr = malla.nueva();
          const fr = lt.fr, uf = fr < 0 ? lt.u0 : lt.u1;                  // el frente del lote (la calle queda hacia fr)
          const U = (f) => uf - fr * f;                                     // f: metros desde el frente hacia adentro
          const wv = 8 + 1.6 * hz(i, 31), dd = 9 + 2.5 * hz(i, 32), f0 = 2.6, f1 = f0 + dd, vc = lt.vc + (hz(i, 33) - 0.5) * 1.2;
          const va = vc - wv / 2, vb = vc + wv / 2, hm = 2.9 + 0.3 * hz(i, 34);
          const cM = MUROS[Math.floor(hz(i, 35) * MUROS.length) % MUROS.length].clone().multiplyScalar(0.94 + 0.1 * hz(i, 36));
          const plano = hz(i, 37) < 0.62, ext = [fr * ux, 0, -fr * uy];
          const ua = Math.min(U(f0), U(f1)), ub = Math.max(U(f0), U(f1));
          cw(gr, ua - 0.12, ub + 0.12, va - 0.12, vb + 0.12, 0.0, 0.35, cConc.clone().multiplyScalar(0.85));
          cw(gr, ua, ub, va, vb, 0.35, hm, cM);
          if (plano) {
            cw(gr, Math.min(U(f0 - 0.45), U(f1 + 0.15)), Math.max(U(f0 - 0.45), U(f1 + 0.15)), va - 0.2, vb + 0.2, hm, hm + 0.22, cConc, { fondo: true, tope: cConc.clone().multiplyScalar(1.06) });
            for (const [p0, p1] of [[[U(f0 - 0.3), va - 0.1], [U(f0 - 0.3), vb + 0.1]], [[U(f1), va - 0.1], [U(f1), vb + 0.1]], [[U(f0 - 0.3), va - 0.1], [U(f1), va - 0.1]], [[U(f0 - 0.3), vb + 0.1], [U(f1), vb + 0.1]]])
              muro(gr, p0[0], p0[1], p1[0], p1[1], hm + 0.22, hm + 0.62, 0.15, cM.clone().multiplyScalar(0.92));
            if (hz(i, 38) < 0.6) { const tu = U(f1 - 1.6), tv = vb - 1.4; twu(gr, tu, tv, hm + 0.22, tu, tv, hm + 1.3, 0.55, 14, cOsc.clone().lerp(cMetal, 0.5), cOsc); }
          } else {
            const fm = (f0 + f1) / 2, hc = hm + 1.25;
            for (const [fa, fb] of [[f0 - 0.5, fm], [f1 + 0.3, fm]]) {
              const P = [E(U(fa), va - 0.3, hm - 0.12), E(U(fa), vb + 0.3, hm - 0.12), E(U(fb), vb + 0.3, hc), E(U(fb), va - 0.3, hc)];
              cara(gr, P, cLamina.clone().multiplyScalar(fa < fm ? 1.0 : 0.9), [0, 1, 0]);
              for (let q = 1; q < 8; q++) { const vq = va - 0.3 + (wv + 0.6) * q / 8; twu(gr, U(fa), vq, hm - 0.08, U(fb), vq, hc + 0.04, 0.035, 4, cLamina.clone().multiplyScalar(0.75), null); }
            }
            for (const vv of [va, vb]) cara(gr, [E(U(f0), vv, hm), E(U(f1), vv, hm), E(U(fm), vv, hc - 0.05), E(U(fm), vv, hc - 0.05)], cM.clone().multiplyScalar(0.95), [vv < vc ? uy : -uy, 0, vv < vc ? ux : -ux]);
          }
          // la puerta, las ventanas con marco y el muro bajo con su portón
          const fp = f0 - 0.03, vp = hz(i, 39) < 0.5 ? va + 1.2 : vb - 2.2;
          const quad = (vv0, vv1, h0q, h1q, col, dz) => cara(gr, [E(U(fp - dz), vv0, h0q), E(U(fp - dz), vv1, h0q), E(U(fp - dz), vv1, h1q), E(U(fp - dz), vv0, h1q)], col, ext);
          quad(vp - 0.1, vp + 1.1, 0.35, 2.35, cM.clone().multiplyScalar(0.7), 0.02);
          quad(vp, vp + 1.0, 0.35, 2.25, cMadera, 0.04);
          const vent = vp < vc ? [vp + 2.0, vb - 0.9] : [va + 0.9, vp - 0.8];
          const nVen = vent[1] - vent[0] > 3.6 ? 2 : 1, wVen = (vent[1] - vent[0] - (nVen - 1) * 0.8) / nVen;
          const dLuz = [];
          for (let k = 0; k < nVen; k++) {
            const w0 = vent[0] + k * (wVen + 0.8), w1 = w0 + wVen;
            quad(w0 - 0.12, w1 + 0.12, 0.95, 2.35, cM.clone().multiplyScalar(0.72), 0.02);
            const dl = gr.pos.length / 3; quad(w0, w1, 1.05, 2.25, cVidrio, 0.05); dLuz.push([dl, gr.pos.length / 3]);
            for (let x = 1; x < 3; x++) { const ww = w0 + (w1 - w0) * x / 3; muro(gr, U(fp - 0.08), ww, U(fp - 0.08), ww + 0.001, 1.05, 2.25, 0.05, cOsc); }
          }
          const vg0 = vp - 0.6, vg1 = vp + 1.6, uw = U(0.35);
          for (const [w0, w1] of [[lt.vc - LOTE_V / 2 + 0.4, vg0], [vg1, lt.vc + LOTE_V / 2 - 0.4]]) if (w1 - w0 > 0.3) muro(gr, uw, w0, uw, w1, 0.0, 1.15, 0.18, cM.clone().multiplyScalar(0.9), cConc);
          for (let k = 0; k <= 8; k++) { const ww = vg0 + (vg1 - vg0) * k / 8; twu(gr, uw, ww, 0, uw, ww, 1.1, 0.025, 4, cOsc, null); }
          twu(gr, uw, vg0, 1.1, uw, vg1, 1.1, 0.03, 4, cOsc, null);
          malla.marcarLuz(gr, 0, 0);
          for (const [a2, b2] of dLuz) for (let k = a2; k < b2; k++) gr.luz[k] = noche ? (hz(i * 31 + k, 41) < 0.85 ? 1 : 0) : 0;
          const m = parte(gr, U((f0 + f1) / 2), vc);
          CASAS.push({ m, orden: 0.6 * (lt.fi * 0.12 + hz(i, 40) * 0.5 + (lt.centro ? 0.35 : 0)) });
        });
        const ordMax = Math.max(1e-6, ...CASAS.map((c) => c.orden));
        CASAS.forEach((c) => { c.orden = 0.72 * c.orden / ordMax; });
        Object.assign(out, { matG, CASAS, mCalle, mEst, mEstC });

        // ================= el cerco del potrero, los postes de luz y los árboles del margen
        const LUCES = [], charcos = [];
        const hueco = (u) => Math.abs(u) < 5.5 || Math.abs(u - UC) < 5.5 || Math.abs(u + UC) < 5.5;
        const cerco = (u0, v0, u1, v1, k0) => {
          const Lc = Math.hypot(u1 - u0, v1 - v0), nn = Math.max(1, Math.round(Lc / 4));
          for (let k = 0; k <= nn; k++) {
            const q = k / nn, uu = u0 + (u1 - u0) * q, vv = v0 + (v1 - v0) * q;
            if (Math.abs(v1 - v0) < 1 && hueco(uu)) continue;
            twu(fijo, uu, vv, 0, uu, vv, 1.35 + 0.1 * hz(k, k0), 0.07, 5, cMadera.clone().multiplyScalar(0.85 + 0.2 * hz(k, k0 + 1)), null);
            if (k < nn && !(Math.abs(v1 - v0) < 1 && hueco(uu + (u1 - u0) / nn * 0.5))) {
              const ub = u0 + (u1 - u0) * (k + 1) / nn, vb = v0 + (v1 - v0) * (k + 1) / nn;
              if (!(Math.abs(v1 - v0) < 1 && hueco(ub))) for (const hh of [0.55, 0.9, 1.25]) muro(rayas, uu, vv, ub, vb, hh, hh + 0.03, 0.03, cOsc.clone().lerp(cMetal, 0.5));
            }
          }
        };
        const HC = H - 1.5;
        cerco(-HC, -HC, HC, -HC, 50); cerco(-HC, HC, HC, HC, 52); cerco(-HC, -HC, -HC, HC, 54); cerco(HC, -HC, HC, HC, 56);
        for (const s of [-1, 1]) for (let v = -Vmax + 6; v <= Vmax; v += 36) {
          const u = s * (UC + 4.6);
          twu(fijo, u, v, 0, u, v, 7.5, 0.13, 8, cMadera, cMadera);
          twu(fijo, u, v - 0.8, 7.0, u, v + 0.8, 7.0, 0.05, 4, cMadera, null);
          twu(fijo, u, v, 6.6, u - s * 1.4, v, 7.1, 0.04, 4, cMetal, null);
          cw(fijo, u - s * 1.6 - 0.25, u - s * 1.6 + 0.25, v - 0.18, v + 0.18, 6.85, 7.1, cOsc);
          LUCES.push([E(u - s * 1.6, v, 6.8), 0.8, 0]); charcos.push([u - s * 2.4, v, 0.1, 8]);
        }
        const ARB = [];
        for (const sv of [-1, 1]) for (let u = -H + 6; u <= H - 6; u += 9 + 6 * hz(u * 7 + sv, 60)) if (!hueco(u)) ARB.push([u, sv * (H - 5.5 - 2 * hz(u, 61))]);
        out.ARB = ARB;
        out.flA = ARB.length ? ctx.flota("arbol", ARB.length, { tamano: 1.3, lev: 0.04, orden: 5, semilla: (p.semilla * 3 + 1) % 97 }) : null;

        malla.poner(fijo, malla.material({ desfase: 2 }), 2);
        malla.poner(rayas, malla.material({ desfase: 4 }), 3);

        // ================= las máquinas
        const NT = clamp(p.tractores | 0, 1, 4), NVo = clamp(p.volteos | 0, 0, 3);
        const carriles = [-0.36, 0.36, 0, 0.7].slice(0, NT).map((x) => x * RU);
        const matMov = malla.material(), matLuz = malla.material({ luz: true }); malla.encender(matLuz, noche ? 1 : 0);
        const matPolvo = malla.material({ alfa: 0.42 });
        const tierraG = malla.nueva(); gema(tierraG, [0, 0, 0], 1, 1, 1, 0, cFresco);
        const geoTierra = malla.geometria(tierraG);
        const polvoG = malla.nueva(); gema(polvoG, [0, 0, 0], 1, 1, 1, 0.4, cFresco.clone().lerp(tonos.muro, 0.4));
        const geoPolvo = malla.geometria(polvoG);
        const mk = (geo, mat, par, orden) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = orden || 4; par.add(m); return m; };
        out.tractores = carriles.map((cu, i) => {
          const [a, f] = tractorGeo(camisas[(i + 1) % camisas.length]);
          const g = new THREE.Group(); g.scale.setScalar(M); scene.add(g);
          mk(malla.geometria(a), matMov, g); mk(malla.geometria(f), matLuz, g);
          const tierra = mk(geoTierra, matMov, g); tierra.position.set(3.05, 0.02, 0);
          const polvo = [0, 1, 2].map(() => mk(geoPolvo, matPolvo, scene, 6));
          return { g, tierra, polvo, cu, per: 9 + 2.5 * hz(i, 70), ph: hz(i, 71), park0: [cu, RV + 14], park1: [cu * 1.15, -(H - 9)] };
        });
        out.volteos = [];
        for (let i = 0; i < NVo; i++) {
          const [a, gl] = volteoGeo(CABS[(i + Math.floor(hz(2, 72) * CABS.length)) % CABS.length]);
          const g = new THREE.Group(); g.scale.setScalar(M); scene.add(g);
          mk(malla.geometria(a), matMov, g); mk(malla.geometria(gl), matLuz, g);
          const carga = mk(geoTierra, matMov, g); carga.position.set(-1.0, 1.9, 0);
          out.volteos.push({ g, carga, ph: i / Math.max(1, NVo), park: [UC, RV + 8 + 11 * i] });
        }
        // la ruta de los volteos: de la pila a la calle del este y fuera del bloque
        const RUTA = [[PRU + 6, PV], [UC, PV], [UC, -H - 14]];
        const LR = [0]; for (let k = 1; k < RUTA.length; k++) LR.push(LR[k - 1] + Math.hypot(RUTA[k][0] - RUTA[k - 1][0], RUTA[k][1] - RUTA[k - 1][1]));
        Object.assign(out, { RUTA, LR, PV });

        // ================= los obreros
        const OB = [["caminar", -UC + 1.5, 0, 0, 0], ["cuclillas", -UC - 4.6, 12.3, -1, 0], ["rastrillar", -2.5, PV - 14, 0, 1], ["de_pie", UC - 3.2, PV + 6, -1, 0],
          ["hablar", -UC + 3.2, RV + 16, 1, 0], ["de_pie", -UC + 4.0, RV + 17.2, -1, -0.4], ["rastrillar", 2.5, PV - 13, 0.3, 1], ["caminar2", UC + 2.6, 0, 0, 0],
          ["cuclillas", UC + 4.6, -30.3, 1, 0], ["de_pie", -1.5, RV + 22, 0.2, -1]].slice(0, clamp(p.obreros | 0, 0, 10));
        out.OB = OB;
        out.flP = OB.length ? ctx.flota("persona", OB.length, { tamano: 1.25, lev: 0.06, orden: 6, semilla: p.semilla % 991,
          color: (i) => camisas[(i + p.semilla) % camisas.length], pose: (i) => (OB[i][0].startsWith("caminar") ? "caminar" : OB[i][0] === "cuclillas" ? { nombre: "cuclillas", alto: 0.15 } : OB[i][0]) }) : null;

        // ================= luces de noche: charcos y puntos
        const charco = malla.nueva();
        if (noche) for (const [u, v, h, R] of charcos) {
          const nn = 22, q = charco.pos.length / 3, nucleo = cLuz.clone().multiplyScalar(0.18);
          const C = E(u, v, h); charco.pos.push(C[0], C[1], C[2]); charco.col.push(nucleo.r, nucleo.g, nucleo.b);
          for (let i = 0; i < nn; i++) { const a = TAU * i / nn, P = E(u + R * Math.cos(a), v + R * Math.sin(a), h); charco.pos.push(P[0], P[1], P[2]); charco.col.push(0, 0, 0); }
          for (let i = 0; i < nn; i++) charco.idx.push(q, q + 1 + i, q + 1 + ((i + 1) % nn));
        }
        if (noche && charco.pos.length) { const mC = new THREE.Mesh(malla.geometria(charco), malla.material({ aditivo: true, desfase: 5 })); mC.frustumCulled = false; mC.renderOrder = 5; scene.add(mC); }
        const NL = Math.max(1, LUCES.length);
        const gP = new THREE.BufferGeometry(), posP = new Float32Array(NL * 3), aP = new Float32Array(NL * 2);
        LUCES.forEach(([P, a, k], j) => { posP.set(P, j * 3); aP[j * 2] = noche ? a : 0; aP[j * 2 + 1] = k; });
        gP.setAttribute("position", new THREE.BufferAttribute(posP, 3)); gP.setAttribute("aK", new THREE.BufferAttribute(aP, 2));
        const matP = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 }, uTam: { value: M }, cA: { value: cLuz } },
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: "attribute vec2 aK; uniform float uPx, uTam; varying vec2 vK; void main(){ vK = aK; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
            " gl_PointSize = aK.x > 0.0 ? clamp(3.0 * uTam * uPx / max(1e-3, -mv.z), 2.0, 64.0) : 0.0; }",
          fragmentShader: "uniform vec3 cA; varying vec2 vK; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;" +
            " vec3 s = mix(cA * 12.92, 1.055 * pow(max(cA, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, cA));" +
            " float a = vK.x * (exp(-r * r * 6.0) + 0.6 * exp(-r * r * 40.0)); gl_FragColor = vec4(s * a, a); }" });
        const mP = new THREE.Points(gP, matP); mP.frustumCulled = false; mP.renderOrder = 9; scene.add(mP);

        const F_A0 = p.estado === "intacto" ? 0 : 1, F_P0 = p.estado === "poblado" ? 1 : 0;
        Object.assign(out, { matP, F_A0, F_P0, mats: [matT, matG, matMov] });
        MAQ.MONTICULOARRASADO.piezas[p.id] = { hAt, W, E, RU, RV, H, ALTO, pila: [0, PV] };
        return out;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx, PI = Math.PI;
      const fr = (x) => ((x % 1) + 1) % 1;
      for (const s of lista) {
        const p = s.p, s3 = s.s3;
        // ---- las fases: el evento manda; si no, el segundo propio; si no, el estado
        const fase = (nom, t0, dur, f0) => (ctx.faseEscrita && ctx.faseEscrita(s.id, nom)) ? clamp(+ctx.fase(s.id, nom) || 0, 0, 1)
          : (t0 !== null && t0 !== undefined ? clamp((t - t0) / Math.max(0.1, dur), 0, 1) : f0);
        const A = fase("arrasar", p.arrasar_s, p.arrasar_dur, s.F_A0), P = fase("poblar", p.poblar_s, p.poblar_dur, s.F_P0);
        // ---- el resalte: el montículo toma el acento
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.25 * kb;
        if (s.matT.uniforms.cTinte) { s.matT.uniforms.cTinte.value.copy(ctx.tonos.acento); s.matT.uniforms.uTinte.value = 0.32 * clamp(kb, 0, 1) * (1 - A); }
        s.matP.uniforms.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        // ---- el terreno (solo si cambió A: es función pura de A)
        if (Math.abs(A - s.Aprev) > 1e-6 || s.Aprev < 0) { s.terreno(A, false); s.Aprev = A; }
        // ---- los grupos: estacas, la calle central y las casas
        const ver = (m, k) => { if (!m) return; m.visible = k > 0.002; m.scale.set(1, Math.max(1e-3, k), 1); };
        ver(s.mEst, 1 - s3((P - 0.05) / 0.2));
        ver(s.mEstC, s3((A - 0.85) / 0.12) * (1 - s3((P - 0.05) / 0.2)));
        if (s.mCalle) s.mCalle.visible = A > 0.9;
        for (const c of s.CASAS) ver(c.m, s3((P - c.orden) / 0.28));
        // ---- los tractores: esperan, van y vienen empujando hacia la pila, se estacionan
        const w = s3(A / 0.05) * (1 - s3((A - 0.9) / 0.1));
        const vf = s.RV + 6 - (2 * s.RV + 14) * A;
        s.tractores.forEach((tr, i) => {
          const q = fr(t / tr.per + tr.ph), ida = q < 0.58;
          const qq = ida ? s3(q / 0.58) : 1 - s3((q - 0.58) / 0.42);
          const vA = Math.min(vf + 15, s.RV + 14), vB = Math.max(vf - 2, s.PV + 2);
          let u = tr.cu, v = vA + (vB - vA) * qq;
          const park = A < 0.5 ? tr.park0 : tr.park1;
          u = park[0] + (u - park[0]) * w; v = park[1] + (v - park[1]) * w;
          const h = s.hAt(u, v, A), hf = s.hAt(u, v - 2, A), hb = s.hAt(u, v + 2, A);
          const Pp = s.E(u, v, Math.max(h, (hf + hb) / 2) + 0.03);
          tr.g.position.set(Pp[0], Pp[1], Pp[2]);
          tr.g.rotation.set(0, s.r - PI / 2, Math.atan2(hf - hb, 4) + (ida && w > 0.5 ? 0.015 * Math.sin(t * 9 + i) : 0));
          const carga = w * (ida ? s3(qq / 0.4) : Math.max(0, 1 - (q - 0.58) / 0.08));
          tr.tierra.scale.set(0.85 * carga + 1e-4, 0.7 * carga + 1e-4, 1.6 * carga + 1e-4);
          tr.polvo.forEach((m, j) => {
            const pj = fr(t * 0.55 + j / 3 + i * 0.37), k = w * (ida ? 1 : 0.35) * (1 - pj) * (0.6 + 2.6 * pj);
            const ang = s.r - PI / 2, side = (j - 1) * 1.6;
            const lu = u + side, lv = v - 3.4 + 2.5 * pj;
            const Q = s.E(lu, lv, s.hAt(lu, lv, A) + 0.4 + 2.4 * pj);
            m.position.set(Q[0], Q[1], Q[2]); m.rotation.set(0, ang + j, 0);
            m.scale.setScalar(Math.max(1e-4, k * s.M));
          });
        });
        // ---- los volteos: cargan junto a la pila, salen por la calle del este y vuelven vacíos
        const LT = s.LR[s.LR.length - 1], vel = 7, TC = 4, TI = LT / vel, TH = 2, PER = TC + 2 * TI + TH;
        const ruta = (d) => {
          d = clamp(d, 0, LT); let k = 1; while (k < s.LR.length - 1 && d > s.LR[k]) k++;
          const a = s.RUTA[k - 1], bb = s.RUTA[k], q = (d - s.LR[k - 1]) / Math.max(1e-6, s.LR[k] - s.LR[k - 1]);
          return [a[0] + (bb[0] - a[0]) * q, a[1] + (bb[1] - a[1]) * q];
        };
        s.volteos.forEach((vo) => {
          const tc = fr(t / PER + vo.ph) * PER;
          let d, ida = true, carga;
          if (tc < TC) { d = 0; carga = s3(tc / TC); }
          else if (tc < TC + TI) { d = (tc - TC) * vel; carga = 1; }
          else if (tc < TC + TI + TH) { d = LT; carga = 0; }
          else { d = LT - (tc - TC - TI - TH) * vel; carga = 0; ida = false; }
          const [u0, v0] = ruta(d), [u1, v1] = ruta(d + 2), [u2, v2] = ruta(d - 2);
          let ang = Math.atan2(v1 - v2, u1 - u2) + (ida ? 0 : PI);
          const lado = ida ? -1.7 : 1.7, ddu = u1 - u2, ddv = v1 - v2, nl = Math.hypot(ddu, ddv) || 1;
          let u = u0 + (-ddv / nl) * lado * (ida ? 1 : -1), v = v0 + (ddu / nl) * lado * (ida ? 1 : -1);
          u = vo.park[0] + (u - vo.park[0]) * w; v = vo.park[1] + (v - vo.park[1]) * w;
          if (w < 0.5) ang = -PI / 2;
          const fuera = v < -s.H + 1.5;
          const Pp = s.E(u, v, 0.05);
          vo.g.position.set(Pp[0], Pp[1], Pp[2]); vo.g.rotation.set(0, s.r + ang, 0);
          vo.g.scale.setScalar(fuera ? 1e-4 : s.M);
          const kc = carga * w;
          vo.carga.scale.set(2.2 * kc + 1e-4, 0.75 * kc + 1e-4, 1.1 * kc + 1e-4);
        });
        // ---- los árboles y los obreros
        if (s.flA) { s.ARB.forEach(([u, v], i) => { const [x, y] = s.W(u, v); s.flA.poner(i, x, y, 1, 0, 1, 0, 0); }); s.flA.listo(); }
        if (s.flP) {
          s.OB.forEach((o, i) => {
            let u = o[1], v = o[2], du = o[3], dv = o[4], velP = 0;
            if (o[0].startsWith("caminar")) {
              const v0 = o[0] === "caminar" ? -36 : s.RV + 40, v1 = o[0] === "caminar" ? 36 : -20, Lc = Math.abs(v1 - v0);
              const per = 2 * Lc / 1.1 + 6, q = fr(t / per + i * 0.29), irr = q < 0.5;
              const qq = clamp(((irr ? q : q - 0.5) - 0.03) / 0.44, 0, 1);
              v = irr ? v0 + (v1 - v0) * qq : v1 + (v0 - v1) * qq; du = 0; dv = Math.sign(v1 - v0) * (irr ? 1 : -1); velP = qq > 0 && qq < 1 ? 1.1 : 0;
            } else if (o[0] === "de_pie" && Math.abs(du) + Math.abs(dv) < 1e-6) { du = 1; }
            const nn = Math.hypot(du, dv) || 1; du /= nn; dv /= nn;
            const [x, y] = s.W(u, v), dx = du * s.ux - dv * s.uy, dy = du * s.uy + dv * s.ux;
            s.flP.poner(i, x, y, dx, dy, 1, 0, velP);
          });
          s.flP.listo();
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
