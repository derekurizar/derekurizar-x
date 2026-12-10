// Pieza «trebol» (ficha: trebol.json; reglas: scripts/maqueta_tipos/trebol.py): el nudo de El Trébol sobre su traza de
// OpenStreetMap (set de ciudad) y con volumen. Python resuelve las vías del nudo (cosidas y recortadas a RADIO m del
// centro), los cruces a desnivel, la altura ILUSTRATIVA de cada muestra (tableros sobre pilas, rampas que bajan al suelo),
// los puentes, las callecitas, las casas y la nave. Aquí solo se dibuja, según la época:
//   callecitas · sin nudo: callecitas genéricas por las calzadas que convergen, casas bajas, una nave industrial genérica
//                (dientes de sierra y chimenea que humea) y gente que camina;
//   obra       · tierra removida a lo largo de las vías, rampas de tierra, pilas a medio hacer con sus varillas, tableros
//                por tramos, cimbras genéricas (postes y largueros de madera) y obreros sin empresa ni rótulo;
//   1959       · tableros nuevos (concreto claro) sin los lazos («construidos después»), pocos carros;
//   hoy        · asfalto con rayas, barandas, postes de luz y carros. Sin rótulos de destino.
// Solo lo verificado: tableros con asfalto sobre el nudo sin nombre por tablero; callecitas y una fábrica genérica antes de
// la obra (no se afirma tierra: tono neutro); obreros genéricos. Genérico y sin afirmar: cuántos tableros, niveles y lazos
// (salen de la traza), cimbras, anchos, carros (ilustrativos), la forma, el tamaño y el lugar de la nave. Sin texto.
// CON VIDA (puro de t): carros que corren por las vías y suben a los tableros, obreros con su pose, la gente que camina,
// el humo de la chimenea. De noche: postes de luz con su charco, ventanas de la nave, focos de obra.
// «resaltar» la pieza enciende el nudo; con «<id>.puentes», los tableros (sin decir cuál es cuál); con «<id>.fabrica», la nave.
// Con un «transformar» sobre ella (ctx.cuadro.epoca[id].hunde), las casas, la nave y la gente de callecitas que caen dentro de
// la obra se hunden en el turno de lo viejo del evento: la voz dice «tres puentes» y no queda una casa encima de un tablero.
// 3C11 (2026-12-06; opcional, con los defectos la pieza de antes) · `islas` (1959, hoy): las islas entre los ramales (lo que
// trebol.py halla encerrado por las vías) se llenan de pasto con su veta, las rampas bajan en TALUD de pasto en vez de muro,
// árboles (flota «arbol») en arboledas y matas; los lazos llevan postes en su lado de afuera. `trafico`: carros que recorren
// el nudo de orilla a orilla por sus ramales y lazos (trebol.py arma los recorridos; faros de noche).
(function (MAQ) {
  const TAU = 2 * Math.PI;
  MAQ.PIEZAS.trebol = {
    orden: 9,
    epocas: true,   // m376: dibuja cada época (casas, nave, obra): un «transformar» sobre ella no repite el cuerpo (C3D18)
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, dia = !!ES.dia;
      const alt = (x, y) => ctx.altura(x, y);
      // ---- los tonos (todos del estilo)
      const cAsf = tonos.asfalto.clone().multiplyScalar(dia ? 1.0 : 1.12);
      const cConc = tonos.pavimento.clone().lerp(lin(COL.costa), 0.4).multiplyScalar(dia ? 1.05 : 1.2);
      const cConcN = cConc.clone().lerp(lin(COL.costa), 0.25).multiplyScalar(1.06);            // concreto nuevo (1959)
      const cConcO = cConc.clone().multiplyScalar(0.72);
      const cTierra = lin(COL.tierra_media).lerp(tonos.pavimento, 0.15).multiplyScalar(dia ? 0.95 : 1.1);
      const cTierraO = cTierra.clone().multiplyScalar(0.78);
      const cCalle = tonos.pavimento.clone().lerp(lin(COL.tierra_media), 0.4).multiplyScalar(dia ? 1.0 : 1.1);
      const cPasto = tonos.verde.clone().lerp(tonos.bien, 0.25).multiplyScalar(dia ? 0.9 : 1.1);
      const cPintura = lin(COL.costa).lerp(tonos.pavimento, 0.15);
      const cNegro = tonos.linea.clone().lerp(tonos.asfalto, 0.3).multiplyScalar(0.85);
      const cMadera = lin(COL.tierra_media).lerp(lin(COL.tierra_alta), 0.35).multiplyScalar(0.85);
      const cMuro = tonos.pavimento.clone().lerp(lin(COL.tierra_alta), 0.3).multiplyScalar(dia ? 1.0 : 1.15);
      const cTecho = tonos.pavimento.clone().lerp(lin(COL.costa), 0.15).multiplyScalar(0.9);
      const cVidrio = noche ? lin(COL.luces || COL.luz).multiplyScalar(0.9) : tonos.asfalto.clone().lerp(lin(COL.mar), 0.3).multiplyScalar(0.8);
      const cLadrillo = lin(COL.tierra_media).lerp(tonos.mal, 0.25).multiplyScalar(0.8);
      const cHumo = tonos.pavimento.clone().lerp(lin(COL.costa), 0.6).multiplyScalar(dia ? 1.05 : 0.7);
      const cLuz = lin(COL.luces || COL.luz), cAc = lin(COL.acento);
      // la berma y el manto: el pasto del suelo del mundo con su luz de arriba (como lo tiñe mundos/ciudad.js), para que
      // no se lean como bandas verde-gris sobre el pasto
      const cBerma = (tonos.suelo || tonos.verde).clone().multiplyScalar(0.55 + 0.45 * sombra(0, 1, 0) / 1.12);

      return piezas.map((p, np) => {
        const M = metros(1), sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const E = (x, y, z) => [x, z, -y];
        const ep = p.epoca, OBRA = ep === "obra", CALLE = ep === "callecitas", HOY = ep === "hoy", N59 = ep === "1959";
        const cara = (acc, P, col, ref, f = 1) => {
          const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
          if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const l = sombra(nx, ny, nz) * f, q = acc.pos.length / 3;
          for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
          acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        };
        // una caja orientada (u a lo largo de `ang`, v a su izquierda), alturas en m sobre z0 (escena)
        const caja = (acc, cx, cy, ang, a0, a1, b0, b1, h0, h1, col, op = {}) => {
          const ca = Math.cos(ang), sa = Math.sin(ang), z0 = op.z0 !== undefined ? op.z0 : alt(cx, cy);
          const P = (u, v, h) => E(cx + (u * ca - v * sa) * M, cy + (u * sa + v * ca) * M, z0 + h * M);
          const C = P((a0 + a1) / 2, (b0 + b1) / 2, (h0 + h1) / 2);
          [[[a0, b0, h1], [a1, b0, h1], [a1, b1, h1], [a0, b1, h1]], [[a0, b0, h0], [a1, b0, h0], [a1, b0, h1], [a0, b0, h1]],
            [[a0, b1, h0], [a1, b1, h0], [a1, b1, h1], [a0, b1, h1]], [[a0, b0, h0], [a0, b1, h0], [a0, b1, h1], [a0, b0, h1]],
            [[a1, b0, h0], [a1, b1, h0], [a1, b1, h1], [a1, b0, h1]]].forEach((q, k) => {
            const V = q.map((a) => P(a[0], a[1], a[2])), m = [0, 1, 2].map((j) => (V[0][j] + V[1][j] + V[2][j] + V[3][j]) / 4 - C[j]);
            cara(acc, V, k === 0 && op.tope ? op.tope : (op.lados ? op.lados[k] || col : col), m);
          });
        };
        const cono = (acc, x, y, z0, h0, h1, r0, r1, seg, col, tapa) => {
          for (let i = 0; i < seg; i++) {
            const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg, am = (a0 + a1) / 2;
            const Q = (r, a, h) => E(x + r * Math.cos(a) * M, y + r * Math.sin(a) * M, z0 + h * M);
            const P = [Q(r0, a0, h0), Q(r0, a1, h0), Q(r1, a1, h1), Q(r1, a0, h1)];
            cara(acc, P, col, [Math.cos(am), (r0 - r1) * 0.5, -Math.sin(am)]);
            if (tapa) { const T0 = Q(0, 0, h1); cara(acc, [P[3], P[2], T0, T0], tapa, [0, 1, 0]); }
          }
        };
        const ico = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
        const bola = (acc, x, y, z, ru, rh, col, k) => {
          const c = new THREE.Color();
          for (let i = 0; i < ico.length; i += 9) {
            const vs = [];
            for (let j = 0; j < 9; j += 3) {
              const w = 1 + 0.14 * (hz(k * 131 + ((i + j) % 97), 5) - 0.5);
              vs.push([x + ico[i + j] * ru * w * M, z + Math.max(-0.2, ico[i + j + 1]) * rh * w * M, -(y - ico[i + j + 2] * ru * w * M)]);
            }
            const e1 = [vs[1][0] - vs[0][0], vs[1][1] - vs[0][1], vs[1][2] - vs[0][2]], e2 = [vs[2][0] - vs[0][0], vs[2][1] - vs[0][1], vs[2][2] - vs[0][2]];
            let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
            const cx = (vs[0][0] + vs[1][0] + vs[2][0]) / 3 - x, cy = (vs[0][1] + vs[1][1] + vs[2][1]) / 3 - z, cz = (vs[0][2] + vs[1][2] + vs[2][2]) / 3 + y;
            if (nx * cx + ny * cy + nz * cz < 0) { nx = -nx; ny = -ny; nz = -nz; }
            const n = Math.hypot(nx, ny, nz) || 1;
            c.copy(col).multiplyScalar(sombra(nx / n, ny / n, nz / n) * (0.88 + 0.22 * hz(k * 977 + i, 6)));
            const q = acc.pos.length / 3;
            for (const X of vs) { acc.pos.push(X[0], X[1], X[2]); acc.col.push(c.r, c.g, c.b); }
            acc.idx.push(q, q + 1, q + 2);
          }
        };

        // ================= las vías: muestras, normales, alturas (m) y ancho
        const V = p.vias, Z = p.z, NV = V.length;
        const ancho = V.map((c, w) => {
          const L = c.reduce((a, q, i) => a + (i ? Math.hypot(q[0] - c[i - 1][0], q[1] - c[i - 1][1]) : 0), 0);
          return p.lazo[w] ? 6.0 : p.clases[w] === "primaria" ? 8.5 : L > 300 ? 10.5 : L > 160 ? 8.0 : 6.8;
        });
        const usar = V.map((c, w) => !(N59 && p.lazo[w]));
        const marco = V.map((c) => c.map((q, i) => {
          const a = c[Math.max(0, i - 1)], b = c[Math.min(c.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          return { x: q[0], y: q[1], tx: (b[0] - a[0]) / L, ty: (b[1] - a[1]) / L, nx: -(b[1] - a[1]) / L, ny: (b[0] - a[0]) / L, g: alt(q[0], q[1]) };
        }));
        const sAc = V.map((c) => { const s = [0]; for (let i = 1; i < c.length; i++) s.push(s[i - 1] + Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1])); return s; });
        // LEV0: el asfalto del nudo va sobre la berma (0.46 m) y ésta sobre las calles de OSM (calles.js: ≤ 0.42 m)
        const HT = 4.2, LOSA = 1.3, LEV0 = 0.55, LEV_BERMA = 0.46;
        const vias = malla.nueva(), estr = malla.nueva(), tabl = malla.nueva(), obraA = malla.nueva(), mueble = malla.nueva();
        const focos = malla.nueva(), luzA = malla.nueva(), nave = malla.nueva(), vent = malla.nueva(), enc = malla.nueva();
        const berma = malla.nueva(), pint = malla.nueva(), veg = malla.nueva();
        const ISL = !OBRA && !CALLE && (p.islas || 0) > 0;            // 3C11: las islas del nudo
        const RAS = !!p.recorte_vias;                                  // el pasto de las islas a ras del suelo (sin OSM que tapar)
        // la cinta de una vía con su altura: de i0 a i1, desplazada `d` y de ancho `w`, a `lev` m sobre su altura
        const cintaZ = (acc, w, i0, i1, ww, lev, col, fz, tono) => {
          const F = marco[w], base = acc.pos.length / 3; let n = 0;
          for (let i = i0; i <= i1; i++) {
            const f = F[i], h = (fz ? fz(i) : Z[w][i]) + lev;
            const cc = tono ? tono(i) : col;
            for (const s of [1, -1]) { acc.pos.push(...E(f.x + f.nx * ww / 2 * s * M, f.y + f.ny * ww / 2 * s * M, f.g + h * M)); acc.col.push(cc.r, cc.g, cc.b); }
            if (n) { const q = base + 2 * n; acc.idx.push(q - 2, q - 1, q, q - 1, q + 1, q); }
            n++;
          }
        };
        // los costados de un tramo: del borde (z + top) hasta abajo (bot(i): m sobre el suelo)
        const costados = (acc, w, i0, i1, ww, top, bot, col) => {
          const F = marco[w];
          for (let i = i0; i < i1; i++) for (const s of [1, -1]) {
            const a = F[i], b = F[i + 1], ha = Z[w][i] + top, hb = Z[w][i + 1] + top, ba = bot(i), bb = bot(i + 1);
            if (ha - ba < 0.05 && hb - bb < 0.05) continue;
            const P = (f, h) => E(f.x + f.nx * ww / 2 * s * M, f.y + f.ny * ww / 2 * s * M, f.g + h * M);
            cara(acc, [P(a, ba), P(b, bb), P(b, hb), P(a, ha)], col, [a.nx * s, 0, -a.ny * s]);
          }
        };
        const tramos = (w, f) => {        // los tramos [i0, i1] de una vía donde f(i) es cierto
          const out = []; let i0 = -1;
          for (let i = 0; i < V[w].length; i++) { if (f(i)) { if (i0 < 0) i0 = i; } else if (i0 >= 0) { out.push([i0, i - 1]); i0 = -1; } }
          if (i0 >= 0) out.push([i0, V[w].length - 1]);
          return out.map(([a, b]) => [Math.max(0, a - 1), Math.min(V[w].length - 1, b + 1)]);
        };
        // ¿hay una vía de abajo en (x, y)? (para no plantar una pila en el asfalto de otra)
        const sobreVia = (x, y, w0) => {
          for (let w = 0; w < NV; w++) { if (w === w0 || !usar[w]) continue;
            const c = V[w]; for (let i = 0; i < c.length; i++) if (Z[w][i] < 2 && Math.hypot(c[i][0] - x, c[i][1] - y) < ancho[w] / 2 + 3) return true; }
          return false;
        };
        const esPuente = V.map(() => []);
        for (const [w, i0, i1] of p.puentes) for (let i = i0; i <= i1; i++) esPuente[w][i] = true;
        // VÍAS SEPARADAS (1959, hoy): una muestra cuyo eje cae dentro del asfalto de otra vía a su misma altura (donde un ramal
        // se incorpora o se abre) no lleva asfalto propio: lo dibuja la de más prioridad (la más ancha; empate, la primera), y el
        // ramal nace en su orilla. Así no hay dos asfaltos encimados. Y donde `ceder_arterias` dice que otra pieza dibuja la
        // calzada (p.cede, de trebol.py), a ras tampoco: ni asfalto, ni berma, ni bordillo, ni rayas, ni flechas.
        const cede = V.map((c, w) => c.map((q, i) => !!(p.cede && p.cede[w] && p.cede[w][i])));
        const prio = (a, b) => ancho[a] > ancho[b] + 0.01 || (Math.abs(ancho[a] - ancho[b]) <= 0.01 && a < b);
        const cubierto = V.map((c, w) => c.map((q, i) => {
          if (OBRA || CALLE) return false;
          for (let w2 = 0; w2 < NV; w2++) { if (w2 === w || !usar[w2] || !prio(w2, w)) continue;
            const c2 = V[w2]; for (let j = 0; j < c2.length; j++) if (Math.abs(Z[w2][j] - Z[w][i]) < 0.8 && Math.hypot(c2[j][0] - q[0], c2[j][1] - q[1]) < ancho[w2] / 2 - 0.3) return true; }
          return false;
        }));
        const oculta = (w, i) => cede[w][i] || cubierto[w][i];

        const pilas = [], lamparas = [], ejesCarro = [];
        const cBordillo = cConc.clone().lerp(tonos.pavimento, 0.3); let ligada = false;
        // ================= el nudo (obra, 1959, hoy)
        if (!CALLE) {
          for (let w = 0; w < NV; w++) {
            if (!usar[w]) continue;
            const ww = ancho[w], c = V[w], last = c.length - 1;
            if (OBRA) {
              // la tierra removida: una franja ancha PEGADA al suelo (cada orilla a la altura del suelo en ese punto, no a la del
              // eje: en una ladera no flota ni se entierra) y plana. Cada vía su capa, 3 cm sobre la anterior (0.08–0.14 m), para
              // que dos franjas que se cruzan no peleen (z-fighting) ni asome una por la otra
              const F = marco[w], base = obraA.pos.length / 3, lvT = 0.08 + 0.03 * (w % 3);
              F.forEach((f, i) => {
                const cc = cTierra.clone().multiplyScalar(0.86 + 0.24 * hz(w * 300 + i, 1));
                for (const sg of [1, -1]) { const x = f.x + f.nx * (ww + 16) / 2 * sg * M, y = f.y + f.ny * (ww + 16) / 2 * sg * M;
                  obraA.pos.push(...E(x, y, alt(x, y) + lvT * M)); obraA.col.push(cc.r, cc.g, cc.b); }
                if (i) { const q = base + 2 * i; obraA.idx.push(q - 2, q - 1, q, q - 1, q + 1, q); }
              });
            }
            const lev = LEV0 + 0.01 * (w % 5);
            // la calzada: asfalto (1959, hoy); en obra, la terracería donde aún no hay tablero
            const pu = p.puentes.find((q) => q[0] === w);
            const enObraSinTablero = (i) => OBRA && !!esPuente[w][i] && i - pu[1] > (pu[2] - pu[1]) * (0.4 + 0.3 * hz(w, 2));
            // fuera de la obra, un solo tono por vía (sin manchas de muestra en muestra) y solo donde la vía es suya
            const tonoV = (N59 ? cAsf.clone().lerp(tonos.pavimento, 0.12) : cAsf).clone().multiplyScalar(0.97 + 0.04 * hz(w, 3));
            const suya = (i) => !enObraSinTablero(i) && !oculta(w, i);
            for (const [a0, b0] of tramos(w, suya)) cintaZ(vias, w, a0, b0, ww, lev, null, null, (i) => (OBRA ? (esPuente[w][i] ? cConcN : cTierraO.clone().multiplyScalar(1.05 + 0.15 * hz(w * 77 + i, 3)))
              : tonoV));
            // la BERMA (1959, hoy): pasto bajo la vía (solo donde va a ras o en rampa baja: bajo un tablero cruzaría la vía de
            // abajo como una banda), más ancho que las calles de OSM del nudo (≤ 20 m): las tapa sin que
            // asomen sus orillas por fuera del asfalto; pegada al suelo en cada orilla; se angosta en la salida del radio,
            // donde las calles de OSM siguen solas
            // con `recorte_vias` las calles de OSM ya no se dibujan bajo el nudo: no hay berma (no queda nada que tapar)
            if (!OBRA && !p.recorte_vias) {
              const F = marco[w], RR = p.radio || 240, cx0 = p.centro ? p.centro[0] : 0, cy0 = p.centro ? p.centro[1] : 0;
              for (const [a0, b0] of tramos(w, (i) => !cede[w][i] && Z[w][i] < 2)) {
                const base = berma.pos.length / 3;
                for (let i = a0; i <= b0; i++) {
                  const f = F[i], dc = Math.hypot(f.x - cx0, f.y - cy0), kb = clamp((RR - dc) / 30, 0, 1), wb = ww + 1 + 13 * kb;
                  for (const sg of [1, -1]) { const x = f.x + f.nx * wb / 2 * sg * M, y = f.y + f.ny * wb / 2 * sg * M;
                    berma.pos.push(...E(x, y, alt(x, y) + LEV_BERMA * M)); berma.col.push(cBerma.r, cBerma.g, cBerma.b); }
                  if (i > a0) { const q = base + 2 * (i - a0); berma.idx.push(q - 2, q - 1, q, q - 1, q + 1, q); }
                }
              }
            }
            // los costados: rampas macizas (muro hasta el suelo) y tableros (la losa)
            for (const [a, b] of tramos(w, (i) => Z[w][i] > 0.3 && !enObraSinTablero(i))) {
              const colR = OBRA ? cTierraO : N59 ? cConcN : cConc;
              costados(estr, w, a, b, ww, lev, (i) => (Z[w][i] >= HT ? Z[w][i] + lev - LOSA : 0), colR);
              for (const [a2, b2] of tramos(w, (i) => Z[w][i] >= HT && i >= a && i <= b && !enObraSinTablero(i)))
                cintaZ(estr, w, a2, b2, ww, lev - LOSA, cConcO);               // la cara de abajo de la losa
              if (!OBRA) {                                                     // barandas: un pretil a cada lado
                for (const s of [1, -1]) {
                  const F = marco[w];
                  for (let i = a; i < b; i++) {
                    const P = (f, dd, h) => E(f.x + f.nx * (ww / 2 - dd) * s * M, f.y + f.ny * (ww / 2 - dd) * s * M, f.g + h * M);
                    const A = F[i], B = F[i + 1], za = Z[w][i] + lev, zb = Z[w][i + 1] + lev, hp = N59 ? 0.8 : 1.0;
                    cara(estr, [P(A, 0, za), P(B, 0, zb), P(B, 0, zb + hp), P(A, 0, za + hp)], N59 ? cConcN : cConc, [A.nx * s, 0, -A.ny * s]);
                    cara(estr, [P(A, 0.3, za), P(B, 0.3, zb), P(B, 0.3, zb + hp), P(A, 0.3, za + hp)], cConcO.clone().multiplyScalar(1.2), [-A.nx * s, 0, A.ny * s]);
                    cara(estr, [P(A, 0, za + hp), P(B, 0, zb + hp), P(B, 0.3, zb + hp), P(A, 0.3, za + hp)], N59 ? cConcN : cConc, [0, 1, 0]);
                    if (HOY && i % 2 === 0) {                                   // la baranda metálica sobre el pretil
                      cara(estr, [P(A, 0.15, za + hp), P(B, 0.15, zb + hp), P(B, 0.15, zb + hp + 0.35), P(A, 0.15, za + hp + 0.35)], cNegro.clone().lerp(cConc, 0.4), [A.nx * s, 0, -A.ny * s]);
                    }
                  }
                }
              }
            }
            // las pilas bajo los tableros, cada ≈ 22 m, con su viga cabezal
            let sig = 8;
            for (let i = 0; i < c.length; i++) {
              if (sAc[w][i] < sig || Z[w][i] < HT) continue;
              sig = sAc[w][i] + 22;
              const f = marco[w][i];
              if (sobreVia(f.x, f.y, w)) continue;
              const top = Z[w][i] + lev - LOSA, sinT = enObraSinTablero(i);
              const hp = sinT ? top * (0.4 + 0.45 * hz(w * 31 + i, 4)) : top;
              const ang = Math.atan2(f.ty, f.tx), lado = Math.min(ww * 0.3, 2.6);
              for (const s of (ww > 7.5 ? [1, -1] : [0])) {
                const x = f.x + f.nx * lado * s, y = f.y + f.ny * lado * s;
                cono(estr, x, y, f.g, 0, 0.35, 0.95, 0.95, 14, cConcO, null);
                cono(estr, x, y, f.g, 0.35, hp - (sinT ? 0 : 0.9), 0.62, 0.55, 14, OBRA ? cConc.clone().multiplyScalar(0.92) : N59 ? cConcN : cConc, sinT ? cConcO : null);
                if (sinT) for (let k = 0; k < 4; k++) {                       // las varillas que asoman
                  const a = TAU * k / 4 + 0.6, rx = x + Math.cos(a) * 0.32, ry = y + Math.sin(a) * 0.32;
                  cono(estr, rx, ry, f.g, hp, hp + 1.6, 0.04, 0.03, 4, cNegro, null);
                }
              }
              if (!sinT) caja(estr, f.x, f.y, ang, -0.6, 0.6, -ww * 0.42, ww * 0.42, top - 0.95, top, cConcO.clone().multiplyScalar(1.1), { z0: f.g });
              pilas.push([f.x, f.y, ang, w, i, sinT]);
            }
            // la cimbra (obra): postes y largueros de madera bajo el tramo sin tablero (genérica, sin rótulo)
            if (OBRA) for (const [a, b] of tramos(w, enObraSinTablero)) {
              for (let i = a; i <= b; i++) {
                const f = marco[w][i], top = Z[w][i] + lev - 0.2, ang = Math.atan2(f.ty, f.tx);
                for (const v of [-ww * 0.4, 0, ww * 0.4]) {
                  const x = f.x + f.nx * v, y = f.y + f.ny * v;
                  caja(estr, x, y, ang, -0.12, 0.12, -0.12, 0.12, 0, top, cMadera.clone().multiplyScalar(0.9 + 0.2 * hz(i * 7 + v, 5)), { z0: f.g });
                }
                for (let h = 2; h < top; h += 2.4) caja(estr, f.x, f.y, ang, -0.07, 0.07, -ww * 0.44, ww * 0.44, h - 0.1, h + 0.1, cMadera, { z0: f.g });
                if (i < b) caja(estr, f.x, f.y, ang, 0, sAc[w][i + 1] - sAc[w][i], -ww * 0.44, ww * 0.44, top - 0.15, top, cMadera.clone().multiplyScalar(1.1), { z0: f.g });
              }
            }
            // los postes de luz (1959 y hoy), cada ≈ 40 m en un borde
            if (!OBRA && (!p.lazo[w] || ISL)) {
              let sl = 15;
              const lz = !!p.lazo[w], cL = lz ? c.reduce((a, q) => [a[0] + q[0] / c.length, a[1] + q[1] / c.length], [0, 0]) : null;
              for (let i = 0; i < c.length; i++) {
                if (sAc[w][i] < sl) continue;
                sl = sAc[w][i] + (lz ? 48 : 62);
                const f = marco[w][i], s = lz ? ((f.x - cL[0]) * f.nx + (f.y - cL[1]) * f.ny >= 0 ? 1 : -1) : (w % 2 ? 1 : -1);
                const d = ww / 2 - 0.4, x = f.x + f.nx * d * s, y = f.y + f.ny * d * s;
                const z0 = f.g + (Z[w][i] + lev + (Z[w][i] > 0.3 ? 0.5 : 0)) * M, H = N59 ? 8 : 10;
                cono(mueble, x, y, z0, 0, H, 0.11, 0.08, 8, cNegro, null);
                const ax = -f.nx * s, ay = -f.ny * s;                        // el brazo, hacia la vía
                caja(mueble, x + ax * 0.9, y + ay * 0.9, Math.atan2(ay, ax), -0.9, 0.9, -0.06, 0.06, H - 0.1, H + 0.05, cNegro, { z0 });
                caja(focos, x + ax * 1.7, y + ay * 1.7, Math.atan2(ay, ax), -0.35, 0.35, -0.16, 0.16, H - 0.25, H, noche ? cLuz : cNegro.clone().lerp(cConc, 0.5), { z0 });
                lamparas.push([x + ax * 1.7, y + ay * 1.7, f.g + (Z[w][i] + lev) * M]);
              }
            }
            // las rayas (hoy): orillas continuas y, si es ancha, una raya de carril
            // hoy: por cada tramo que es suyo, raya de orilla continua a cada lado, raya de carril si es ancha, bordillo
            // donde va a ras y FLECHAS de sentido pintadas en su salida (al empezar su tramo) y antes de su final
            if (HOY) {
              const F = marco[w], A0 = ctx.CFG.ruta.ancho, DET = p.detalle_ramales !== false;
              for (const [a0, b0] of tramos(w, suya)) {
                const sl = F.slice(a0, b0 + 1), rayas = [];
                const pts = (d, lv) => sl.map((f, k) => ({ v: new THREE.Vector3(f.x + f.nx * d * M, f.g + (Z[w][a0 + k] + lev + lv) * M, -(f.y + f.ny * d * M)), s: sAc[w][a0 + k], salto: k === sl.length - 1 }));
                if (sl.length < 2) continue;
                for (const s of [1, -1]) rayas.push(ctx.cinta(pts(s * (ww / 2 - 0.6), 0.06), cPintura, A0 * 0.45, 0.85, 6));
                if (ww >= 8) rayas.push(ctx.cinta(pts(0, 0.06), cPintura, A0 * 0.35, 0.65, 6, { raya: 9 }));
                if (!ligada) { ctx.linea(p.id, rayas[0]); ligada = true; }
                // el bordillo: 0.25 m de ancho y 0.18 de alto en cada orilla del tramo a ras (en rampa y tablero, el pretil)
                if (DET) for (const s of [1, -1]) for (let i = a0; i < b0; i++) {
                  if (Z[w][i] > 0.3 || Z[w][i + 1] > 0.3) continue;
                  const P = (f, dd, h) => E(f.x + f.nx * (ww / 2 + dd) * s * M, f.y + f.ny * (ww / 2 + dd) * s * M, f.g + h * M);
                  const A = F[i], B = F[i + 1], za = Z[w][i] + lev, zb = Z[w][i + 1] + lev;
                  cara(estr, [P(A, 0.25, za + 0.18), P(B, 0.25, zb + 0.18), P(B, 0, zb + 0.18), P(A, 0, za + 0.18)], cBordillo, [0, 1, 0]);
                  cara(estr, [P(A, 0.25, za - 0.1), P(B, 0.25, zb - 0.1), P(B, 0.25, zb + 0.18), P(A, 0.25, za + 0.18)], cBordillo.clone().multiplyScalar(0.85), [A.nx * s, 0, -A.ny * s]);
                  cara(estr, [P(A, 0, za), P(B, 0, zb), P(B, 0, zb + 0.18), P(A, 0, za + 0.18)], cBordillo.clone().multiplyScalar(0.9), [-A.nx * s, 0, A.ny * s]);
                }
                // las flechas (≈ 6 m: asta y punta, en el sentido de OSM, por carril)
                const L0 = sAc[w][a0], L1 = sAc[w][b0];
                // con `detalle_ramales`, cada tramo lleva su flecha en la entrada y otra antes de la salida (uno corto, una al
                // medio) y una más cada ≈ 70 m si es largo: hacia dónde va cada ramal se lee en cualquier toma
                const LT = L1 - L0, enS = [];
                if (!DET) { if (LT >= 30) enS.push(L0 + 12); if (LT > 110) enS.push(L1 - 18); }
                else if (LT >= 46) { enS.push(L0 + 10); const nm = Math.floor((LT - 20) / 70); for (let k = 1; k <= nm; k++) enS.push(L0 + 10 + (LT - 22) * k / (nm + 1)); enS.push(L1 - 12); }
                else if (LT >= 14) enS.push(L0 + LT / 2);
                for (const sF of enS) {
                  let i = a0; while (i < b0 - 1 && sAc[w][i + 1] < sF) i++;
                  const f = F[i], g = F[i + 1], u = clamp((sF - sAc[w][i]) / Math.max(1e-6, sAc[w][i + 1] - sAc[w][i]), 0, 1);
                  const x0 = f.x + (g.x - f.x) * u, y0 = f.y + (g.y - f.y) * u, gz = f.g + (g.g - f.g) * u, zz = Z[w][i] + (Z[w][i + 1] - Z[w][i]) * u + lev + 0.07;
                  const tx = f.tx, ty = f.ty, nx = f.nx, ny = f.ny;
                  for (const d of (ww >= 8 ? [-ww * 0.24, ww * 0.24] : [0])) {
                    const Q = (a, b) => E(x0 + (tx * a + nx * (b + d)) * M, y0 + (ty * a + ny * (b + d)) * M, gz + zz * M);
                    const q0 = pint.pos.length / 3;
                    for (const [a, b] of [[-3, -0.22], [1, -0.22], [1, 0.22], [-3, 0.22], [1, -0.85], [3.2, 0], [1, 0.85]]) { pint.pos.push(...Q(a, b)); pint.col.push(cPintura.r, cPintura.g, cPintura.b); }
                    pint.idx.push(q0, q0 + 1, q0 + 2, q0, q0 + 2, q0 + 3, q0 + 4, q0 + 5, q0 + 6);
                  }
                }
              }
            }
            if (!OBRA && !p.lazo[w] && sAc[w][last] > 70 && cede[w].filter(Boolean).length < 0.4 * c.length) ejesCarro.push(w);
            // el resaltado del nudo: una banda en el acento sobre cada vía (apagada hasta su resaltar)
            cintaZ(enc, w, 0, last, ww + 1.2, lev + 0.25, cAc);
          }
          // `ocultar_areas_osm` (1959, hoy): un manto de pasto en la huella del nudo (a ≤ 24 m de la orilla de cada vía y dentro
          // del radio) a 0.44 m, entre las calles de OSM (≤ 0.42) y el asfalto: dentro del trébol no asoma ninguna banda de calle
          // de OSM y entre dos ramales queda pasto opaco. Celdas de 4 m; una celda entra si sus cuatro esquinas caen dentro
          // 3C11: con `islas`, el manto llena también las islas encerradas por las vías (isla_runs de trebol.py: [j, i0, i1]…) y
          // lleva una veta suave (un ruido de ≈ 24 m), para que el pasto no sea una lámina lisa
          // EL BORDE (2026-12-08): el manto está 0.44 m sobre el suelo y su orilla sigue la rejilla de 4 m; si quedara en el aire,
          // la tinta (contorno) lo dibujaría como un serrucho. Cada vértice de la orilla baja al suelo y todo el manto lleva el
          // tono del suelo con la luz de su pendiente (la cuenta de mundos/ciudad.js): se funde con el terreno, sin línea.
          // Con `recorte_vias` no va la franja de 24 m (las calles de OSM ya no se dibujan bajo el nudo): solo las islas
          const MANTO = p.ocultar_areas_osm !== false && !p.recorte_vias;
          if (!OBRA && (MANTO || ISL)) {
            const RR = p.radio || 240, cx0 = p.centro ? p.centro[0] : 0, cy0 = p.centro ? p.centro[1] : 0, CEL = 4, NG = Math.ceil(2 * RR / CEL);
            const pts = []; if (MANTO) for (let w = 0; w < NV; w++) if (usar[w]) for (const q of V[w]) pts.push([q[0], q[1], ancho[w] / 2 + 24]);
            const dentro = new Uint8Array((NG + 1) * (NG + 1)), vid = new Int32Array((NG + 1) * (NG + 1)).fill(-1);
            for (let j = 0; j <= NG; j++) for (let i = 0; i <= NG; i++) {
              const x = cx0 - RR + i * CEL, y = cy0 - RR + j * CEL;
              if (Math.hypot(x - cx0, y - cy0) > RR - 6) continue;
              for (const q of pts) if (Math.abs(q[0] - x) < q[2] && Math.abs(q[1] - y) < q[2] && Math.hypot(q[0] - x, q[1] - y) < q[2]) { dentro[j * (NG + 1) + i] = 1; break; }
            }
            if (ISL) { const IR = p.isla_runs || []; for (let k = 0; k + 2 < IR.length; k += 3) for (let i = IR[k + 1]; i <= IR[k + 2]; i++) if (i >= 0 && i <= NG && IR[k] >= 0 && IR[k] <= NG) dentro[IR[k] * (NG + 1) + i] = 1; }
            const sv = (u) => u * u * (3 - 2 * u), hv = (a, b) => hz(a * 7919 + b * 104729 + 5, 61);
            const veta = (i, j) => { const a = i / 6, b = j / 6, i0 = Math.floor(a), j0 = Math.floor(b), fa = sv(a - i0), fb = sv(b - j0);
              return (hv(i0, j0) * (1 - fa) + hv(i0 + 1, j0) * fa) * (1 - fb) + (hv(i0, j0 + 1) * (1 - fa) + hv(i0 + 1, j0 + 1) * fa) * fb; };
            // las celdas que entran (sus cuatro esquinas dentro) y, de cada vértice, si es de la orilla (le falta una celda)
            const llena = new Uint8Array(NG * NG);
            for (let j = 0; j < NG; j++) for (let i = 0; i < NG; i++) { const k = j * (NG + 1) + i;
              llena[j * NG + i] = dentro[k] && dentro[k + 1] && dentro[k + NG + 1] && dentro[k + NG + 2] ? 1 : 0; }
            const celda = (i, j) => i >= 0 && j >= 0 && i < NG && j < NG && llena[j * NG + i] === 1;
            const orilla = (i, j) => !(celda(i - 1, j - 1) && celda(i, j - 1) && celda(i - 1, j) && celda(i, j));
            // a cuántas celdas de la orilla está cada vértice (0 = orilla, hasta 3): la veta se desvanece hacia la orilla
            const hondo = new Uint8Array((NG + 1) * (NG + 1));
            for (let j = 0; j <= NG; j++) for (let i = 0; i <= NG; i++) hondo[j * (NG + 1) + i] = orilla(i, j) ? 0 : 3;
            for (let pasada = 1; pasada < 3; pasada++) for (let j = 1; j < NG; j++) for (let i = 1; i < NG; i++) { const k = j * (NG + 1) + i;
              if (hondo[k] > pasada && Math.min(hondo[k - 1], hondo[k + 1], hondo[k - NG - 1], hondo[k + NG + 1]) < pasada) hondo[k] = pasada; }
            // con `recorte_vias` (nada de OSM que tapar) el pasto va a ras del suelo que SE VE (+6 cm, con desfase): sin escalón
            const DS = 15, cSuelo = tonos.suelo || tonos.verde, cT = new THREE.Color();
            const vtx = (i, j) => { const k = j * (NG + 1) + i; if (vid[k] < 0) { const x = cx0 - RR + i * CEL, y = cy0 - RR + j * CEL, o = orilla(i, j);
              const kv = ISL ? 1 + (0.94 + 0.1 * veta(i, j) - 1) * hondo[k] / 3 : 1;
              const dx = (alt(x + DS * M, y) - alt(x - DS * M, y)) / (2 * DS * M), dn = (alt(x, y + DS * M) - alt(x, y - DS * M)) / (2 * DS * M), L = Math.hypot(dx, 1, dn);
              cT.copy(cSuelo).multiplyScalar((0.55 + 0.45 * sombra(-dx / L, 1 / L, dn / L) / 1.12) * kv);
              const z = RAS ? Math.max(alt(x, y), ctx.sueloVisto(x, y)) + 0.06 * M : alt(x, y) + (o ? -0.05 : LEV_BERMA - 0.02) * M;
              vid[k] = berma.pos.length / 3; berma.pos.push(...E(x, y, z)); berma.col.push(cT.r, cT.g, cT.b); } return vid[k]; };
            for (let j = 0; j < NG; j++) for (let i = 0; i < NG; i++) {
              if (!llena[j * NG + i]) continue;
              const a = vtx(i, j), b = vtx(i + 1, j), c = vtx(i + 1, j + 1), d = vtx(i, j + 1);
              berma.idx.push(a, b, c, a, c, d);
            }
          }
          // 3C11 · los TALUDES: donde una rampa (0.3 m < altura < tablero) tiene talud (p.talud[w][i] = [lado +, lado −], metros
          // hacia afuera, ya recortados por trebol.py para no pisar otra vía), una ladera de pasto baja de la orilla del asfalto
          // (bajo el pretil) al suelo, con el hombro algo abombado; tapa el muro de la rampa
          if (ISL && p.talud) for (let w = 0; w < NV; w++) {
            const T = p.talud[w]; if (!T || !usar[w]) continue;
            const F = marco[w], ww = ancho[w], lev = LEV0 + 0.01 * (w % 5);
            for (const [k, sg] of [[0, 1], [1, -1]]) for (let i = 0; i < V[w].length - 1; i++) {
              const ea = T[i][k], eb = T[i + 1][k]; if (ea < 0.25 && eb < 0.25) continue;
              const A = F[i], B = F[i + 1];
              const arriba = (f, i_) => E(f.x + f.nx * (ww / 2 + 0.03) * sg * M, f.y + f.ny * (ww / 2 + 0.03) * sg * M, f.g + (Z[w][i_] + lev - 0.12) * M);
              const abajo = (f, e, i_, u) => { const x = f.x + f.nx * (ww / 2 + e * u) * sg * M, y = f.y + f.ny * (ww / 2 + e * u) * sg * M;
                const zf = RAS ? Math.max(alt(x, y), ctx.sueloVisto(x, y)) + 0.06 * M : alt(x, y) + (LEV_BERMA - 0.02) * M, zt = f.g + (Z[w][i_] + lev - 0.12) * M; return E(x, y, u >= 1 ? zf : zf + (zt - zf) * 0.58); };
              const col = cBerma.clone().multiplyScalar(0.9 + 0.12 * hz(w * 131 + i, 62)), ref = [A.nx * sg, 0.6, -A.ny * sg];
              cara(veg, [arriba(A, i), arriba(B, i + 1), abajo(B, eb, i + 1, 0.5), abajo(A, ea, i, 0.5)], col, ref);
              cara(veg, [abajo(A, ea, i, 0.5), abajo(B, eb, i + 1, 0.5), abajo(B, eb, i + 1, 1), abajo(A, ea, i, 1)], col.clone().multiplyScalar(0.97), ref);
            }
          }
          // las matas de las islas (genéricas): bolas bajas de verde oscuro, cada una con su tamaño y su tono
          if (ISL) {
            const cMata = tonos.verde.clone().lerp(tonos.suelo || tonos.verde, 0.3).multiplyScalar(dia ? 0.72 : 0.95);
            (p.matas || []).forEach(([x, y, r], i) => bola(veg, x, y, alt(x, y) + (LEV_BERMA - 0.1) * M, r, r * (0.55 + 0.2 * hz(i, 65)),
              cMata.clone().multiplyScalar(0.85 + 0.25 * hz(i, 66)), 700 + i));
          }
          // en obra: montículos de tierra y pilas de tablones junto a las pilas
          if (OBRA) pilas.forEach(([x, y, ang, w], k) => {
            // «la tierra se mueve»: montones CHICOS y BAJOS (≈ 2–3 m, ≤ 1 m de alto) repartidos alrededor de la pila, nunca
            // un montículo que tape el nudo
            if (hz(k, 7) < 0.55) for (let j = 0; j < 3; j++) { const a = ang + 1.4 + (j - 1) * 0.9 + 0.4 * hz(k * 3 + j, 11), d = 7 + 5 * hz(k * 3 + j, 12);
              const bx = x + d * Math.cos(a), by = y + d * Math.sin(a);
              bola(obraA, bx, by, alt(bx, by), 1.2 + 0.9 * hz(k * 3 + j, 8), 0.55 + 0.4 * hz(k * 3 + j, 9), cTierra.clone().multiplyScalar(0.9 + 0.2 * hz(k * 3 + j, 10)), 600 + k * 3 + j); }
            else for (let j = 0; j < 4; j++) caja(obraA, x - 7 * Math.cos(ang + 1.4), y - 7 * Math.sin(ang + 1.4), ang + 0.05 * j, -2.2, 2.2, -0.5, 0.5, j * 0.2, j * 0.2 + 0.18, cMadera.clone().multiplyScalar(0.9 + 0.1 * j));
          });
          // de noche, los charcos de luz (1959 y hoy) y focos de obra
          if (noche) {
            const charco = (x, y, z, rr, col) => {
              const n = 16, q = luzA.pos.length / 3;
              luzA.pos.push(...E(x, y, z)); luzA.col.push(col.r, col.g, col.b);
              for (const [f, a] of [[0.5, 0.55], [1, 0]]) for (let i = 0; i < n; i++) { const t0 = TAU * i / n; luzA.pos.push(...E(x + rr * f * Math.cos(t0) * M, y + rr * f * Math.sin(t0) * M, z)); luzA.col.push(col.r * a, col.g * a, col.b * a); }
              for (let i = 0; i < n; i++) { const j = (i + 1) % n; luzA.idx.push(q, q + 1 + i, q + 1 + j, q + 1 + i, q + 1 + n + i, q + 1 + n + j, q + 1 + i, q + 1 + n + j, q + 1 + j); }
            };
            for (const [x, y, z] of lamparas) charco(x, y, z + 0.4 * M, 7, cLuz.clone().multiplyScalar(0.07));
            if (OBRA) pilas.filter((q, k) => k % 3 === 0).forEach(([x, y, ang], k) => {
              const fx = x + 6 * Math.cos(ang - 1.4), fy = y + 6 * Math.sin(ang - 1.4), g = alt(fx, fy);
              cono(mueble, fx, fy, g, 0, 6, 0.08, 0.07, 6, cNegro, null);
              caja(focos, fx, fy, ang, -0.5, 0.5, -0.2, 0.2, 5.8, 6.4, cLuz, { z0: g });
              charco(fx, fy, g + 0.3 * M, 16, cLuz.clone().multiplyScalar(0.2));
            });
          }
        }

        // ================= las callecitas (época callecitas): calles angostas, casas bajas
        if (CALLE) for (const c of p.callecitas) malla.banda(vias, c, 5.5, 0.3, 4, cCalle.clone().multiplyScalar(0.97 + 0.06 * hz(c.length, 11)));
        if (CALLE) for (const c of p.callecitas) for (const s of [1, -1]) {          // orillas de pasto
          const cc = c.map((q, i) => { const a = c[Math.max(0, i - 1)], b = c[Math.min(c.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [q[0] - (b[1] - a[1]) / L * 3.6 * s, q[1] + (b[0] - a[0]) / L * 3.6 * s]; });
          malla.banda(obraA, cc, 1.6, 0.26, 4, cPasto);
        }

        // ================= la nave industrial genérica (callecitas y obra): dientes de sierra, ventanas y chimenea
        let humo = [], matNave = null;
        const conNave = p.fabrica && (CALLE || OBRA);
        if (conNave) {
          // la nave ASENTADA en el suelo (nunca sobre una plataforma): el patio es una losa delgada que sigue el relieve vértice a
          // vértice (0.12 m, la orilla fundida hacia el pasto) y cada muro arranca del suelo de su esquina (0.4 m enterrado) hasta
          // la cornisa, que va a HH sobre la esquina MÁS ALTA: en una ladera, el lado bajo es más alto, nunca más corto
          const [fx, fy, ang] = p.nave, LL = 28, AA = 12, HH = 8.5, ca = Math.cos(ang), sa = Math.sin(ang);
          const XY = (u, v) => [fx + (u * ca - v * sa) * M, fy + (u * sa + v * ca) * M], gA = (u, v) => alt(...XY(u, v));
          const g = Math.max(gA(-LL, -AA), gA(LL, -AA), gA(LL, AA), gA(-LL, AA), gA(0, 0));
          const P = (u, v, h) => E(...XY(u, v), g + h * M);
          const S = (u, v, h) => E(...XY(u, v), gA(u, v) + h * M);                          // h metros sobre el suelo de (u, v)
          const lado = (acc, u0, v0, u1, v1, h0, h1, col, n) => {                           // un muro de (u0,v0) a (u1,v1): del suelo (+h0) a la cota h1
            const k = Math.max(1, Math.ceil(Math.hypot(u1 - u0, v1 - v0) / 4));
            for (let i = 0; i < k; i++) { const a0 = i / k, a1 = (i + 1) / k, ua = u0 + (u1 - u0) * a0, va = v0 + (v1 - v0) * a0, ub = u0 + (u1 - u0) * a1, vb = v0 + (v1 - v0) * a1;
              cara(acc, [S(ua, va, h0), S(ub, vb, h0), h1 === null ? S(ub, vb, 0.9) : P(ub, vb, h1), h1 === null ? S(ua, va, 0.9) : P(ua, va, h1)], col, n); }
          };
          // el patio: losa delgada pegada al relieve (celdas de ≈ 4 m); su orilla se funde con el pasto y baja a 0.05 m
          { const u0 = -LL - 7, u1 = LL + 7, v0 = -AA - 6, v1 = AA + 11, nu = Math.ceil((u1 - u0) / 4), nv = Math.ceil((v1 - v0) / 4);
            for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
              const ua = u0 + (u1 - u0) * i / nu, ub = u0 + (u1 - u0) * (i + 1) / nu, va = v0 + (v1 - v0) * j / nv, vb = v0 + (v1 - v0) * (j + 1) / nv;
              const borde = i === 0 || j === 0 || i === nu - 1 || j === nv - 1, hb = (iu, jv) => (iu === 0 || jv === 0 || iu === nu || jv === nv ? 0.05 : 0.12);
              const col = cCalle.clone().lerp(cPasto, borde ? 0.45 : 0.08 * hz(i * 31 + j, 15)).multiplyScalar(0.94 + 0.06 * hz(i * 37 + j, 16));
              cara(obraA, [S(ua, va, hb(i, j)), S(ub, va, hb(i + 1, j)), S(ub, vb, hb(i + 1, j + 1)), S(ua, vb, hb(i, j + 1))], col, [0, 1, 0]);
            } }
          // el zócalo de ladrillo (0.9 m sobre el suelo de cada tramo, sigue la ladera) y los muros de la nave hasta la cornisa
          const cZoc = cLadrillo.clone().multiplyScalar(0.8), C4 = [[-LL, -AA], [LL, -AA], [LL, AA], [-LL, AA]];
          for (let k = 0; k < 4; k++) { const [ua, va] = C4[k], [ub, vb] = C4[(k + 1) % 4], um = (ua + ub) / 2, vm = (va + vb) / 2;
            const n = [um * ca - vm * sa, 0, -(um * sa + vm * ca)];
            lado(nave, ua, va, ub, vb, -0.4, null, cZoc, n);
            lado(nave, ua * 0.997, va * 0.99, ub * 0.997, vb * 0.99, 0.9, HH, cMuro.clone().multiplyScalar(0.96 + 0.08 * hz(k, 17)), n); }
          // pilastras cada 8 m en los costados largos (del suelo a la cornisa): el muro no es una caja lisa
          for (const v of [-AA, AA]) for (let u = -LL; u <= LL + 0.1; u += 8) {
            const q = [[u - 0.35, v * 1.0], [u + 0.35, v * 1.0], [u + 0.35, v * 1.04], [u - 0.35, v * 1.04]];
            for (let k = 0; k < 4; k++) { const [ua, va] = q[k], [ub, vb] = q[(k + 1) % 4], um = (ua + ub) / 2 - u, vm = (va + vb) / 2 - v * 1.02;
              lado(nave, ua, va, ub, vb, -0.4, HH, cMuro.clone().multiplyScalar(0.86), [um * ca - vm * sa, 0, -(um * sa + vm * ca)]); }
          }
          caja(nave, fx, fy, ang, -LL - 0.25, LL + 0.25, -AA - 0.25, AA + 0.25, HH, HH + 0.45, cMuro.clone().multiplyScalar(0.85), { z0: g });   // cornisa
          // el techo de dientes de sierra: 6 dientes a lo largo, cada uno con su cara inclinada y su vidriera vertical
          const nd = 6, dd = 2 * LL / nd;
          for (let k = 0; k < nd; k++) {
            const u0 = -LL + k * dd, u1 = u0 + dd, h0 = HH + 0.45, h1 = HH + 4.2;
            cara(nave, [P(u0, -AA, h0), P(u0, AA, h0), P(u1, AA, h1), P(u1, -AA, h1)], cTecho.clone().multiplyScalar(0.92 + 0.12 * hz(k, 12)), [-sa * 0 - ca * 0.4, 1, sa * 0.4]);
            cara(vent, [P(u1, -AA, h0), P(u1, AA, h0), P(u1, AA, h1 - 0.3), P(u1, -AA, h1 - 0.3)], cVidrio, [ca, 0, -sa]);
            cara(nave, [P(u1, -AA, h1 - 0.3), P(u1, AA, h1 - 0.3), P(u1, AA, h1), P(u1, -AA, h1)], cTecho.clone().multiplyScalar(0.7), [ca, 0, -sa]);
            for (const v of [-AA, AA]) cara(nave, [P(u0, v, h0), P(u1, v, h0), P(u1, v, h1), P(u1, v, h1)], cMuro.clone().multiplyScalar(0.9), [-sa * Math.sign(v), 0, -ca * Math.sign(v)]);
          }
          // ventanas en los costados largos y un portón al frente
          for (const v of [-AA - 0.05, AA + 0.05]) for (let u = -LL + 3; u < LL - 2; u += 4.2)
            cara(vent, [P(u, v, 2.4), P(u + 2.4, v, 2.4), P(u + 2.4, v, 5.2), P(u, v, 5.2)], cVidrio, [-sa * Math.sign(v), 0, -ca * Math.sign(v)]);
          cara(nave, [S(LL + 0.45, -3.5, 0.1), S(LL + 0.45, 3.5, 0.1), S(LL + 0.45, 3.5, 5.2), S(LL + 0.45, -3.5, 5.2)], cMadera.clone().multiplyScalar(0.8), [ca, 0, -sa]);   // el portón, desde el suelo
          // la chimenea de ladrillo y una caseta de calderas
          const chx = fx + (-LL + 6) * ca - (AA + 5) * sa, chy = fy + (-LL + 6) * sa + (AA + 5) * ca, gch = alt(chx, chy);   // su base, en el suelo
          caja(nave, chx, chy, ang, -3, 3, -3.2, 3.2, -0.4, 4.5, cLadrillo, { z0: gch, tope: cTecho });
          cono(nave, chx, chy, gch, 4.5, 26, 1.3, 0.85, 14, cLadrillo.clone().multiplyScalar(1.05), null);
          cono(nave, chx, chy, gch, 26, 26.8, 1.05, 1.05, 14, cLadrillo.clone().multiplyScalar(0.75), cNegro);
          // cajas y tambos en el patio
          for (let k = 0; k < 6; k++) caja(nave, fx + (LL + 3) * ca - (-AA + 2 + k * 2.2) * sa, fy + (LL + 3) * sa + (-AA + 2 + k * 2.2) * ca, ang + 0.2 * hz(k, 13), -0.8, 0.8, -0.8, 0.8, 0.1, 1.2 + 0.6 * hz(k, 14), cMadera);   // sobre la losa del patio
          // el humo: 7 bocanadas que suben y se abren (cada una su malla; posición = función de t)
          for (let j = 0; j < 7; j++) {
            const acc = malla.nueva(); bola(acc, 0, 0, 0, 1, 1, cHumo, 900 + j);
            const mt = malla.material({ alfa: 0.5 }); mt.depthWrite = false;
            const m = new THREE.Mesh(malla.geometria(acc), mt); m.frustumCulled = false; m.renderOrder = 7; scene.add(m);
            humo.push({ m, mt, j });
          }
          humo.base = [chx, chy, gch + 26.8 * M];
        }

        // ================= las mallas
        const pone = (acc, mat, orden) => { if (!acc.pos.length) return null; const m = new THREE.Mesh(malla.geometria(acc), mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); return m; };
        const matVias = malla.material({ desfase: 2 }), matEstr = malla.material({ desfase: 1 }), matObra = malla.material({ desfase: 1 }), matMue = malla.material();
        const matFoc = malla.material(), matVent = malla.material();
        matNave = malla.material();
        const mObraA = pone(obraA, matObra, 2), mVias = pone(vias, matVias, 3); pone(estr, matEstr, 4);
        const matBerma = malla.material({ desfase: 1 }); pone(berma, matBerma, 2);
        const matPint = malla.material({ desfase: 3 }); pone(pint, matPint, 4);
        const matVeg = malla.material({ desfase: 1 }); pone(veg, matVeg, 3);
        // las callecitas y sus orillas de pasto (época callecitas): con una obra encima se meten bajo su tierra (vértice a
        // vértice, dentro del radio que ya abrió): así no asoma su terracería por la tierra ni por el jardín de después
        const bajoObra = CALLE ? [mVias, mObraA].filter(Boolean).map((m) => ({ m, p0: Float32Array.from(m.geometry.attributes.position.array) })) : []; pone(mueble, matMue, 5); pone(focos, matFoc, 5);
        const mNave = [pone(nave, matNave, 4), pone(vent, matVent, 5)].filter(Boolean);
        matFoc.uniforms.uBrillo.value = noche ? 1.9 : 1.0; matVent.uniforms.uBrillo.value = noche ? 1.7 : 1.0;
        if (luzA.pos.length) pone(luzA, malla.material({ aditivo: true, desfase: 5 }), 4);
        for (const m of [matVias, matEstr, matNave, matObra, matBerma, matVeg]) m.uniforms.cTinte.value.copy(cAc);
        const matEnc = malla.material({ alfa: 0, desfase: 6 }); matEnc.depthWrite = false; const mEnc = pone(enc, matEnc, 8);
        // los tableros encendidos (elemento «puentes»): una banda en el acento sobre cada tablero y sus orillas
        const puentesOn = malla.nueva(), bordes = [];
        if (!CALLE) for (const [w, i0, i1] of p.puentes) {
          if (!usar[w]) continue;
          const lev = LEV0 + 0.01 * (w % 5) + 0.3, F = marco[w];
          cintaZ(puentesOn, w, i0, i1, ancho[w] + 0.6, lev, cAc);
          for (const s of [1, -1]) bordes.push(ctx.cinta(F.slice(i0, i1 + 1).map((f, k) => ({ v: new THREE.Vector3(f.x + f.nx * (ancho[w] / 2 + 0.4) * s * M, f.g + (Z[w][i0 + k] + lev + 0.8) * M, -(f.y + f.ny * (ancho[w] / 2 + 0.4) * s * M)), s: sAc[w][i0 + k], salto: k === i1 - i0 })), cAc, ctx.CFG.ruta.ancho * 1.4, 0, 9));
        }
        const matPu = malla.material({ alfa: 0, desfase: 7 }); matPu.depthWrite = false; const mPu = pone(puentesOn, matPu, 8);

        // ================= lo que se mueve: carros (1959, hoy), obreros (obra), gente que camina (callecitas)
        const NC = (N59 || HOY) && ejesCarro.length ? clamp(p.carros | 0, 0, 12) : 0;
        ejesCarro.sort((a, b) => (p.puentes.some((q) => q[0] === b) - p.puentes.some((q) => q[0] === a)) || (sAc[b][sAc[b].length - 1] - sAc[a][sAc[a].length - 1]));
        const carros = [];
        for (let i = 0; i < NC; i++) { const w = ejesCarro[i % ejesCarro.length], L = sAc[w][sAc[w].length - 1];
          carros.push({ w, L, s0: hz(i, 20) * L, v: (N59 ? 9 : 11) + 4 * hz(i, 21), d: ancho[w] >= 8 ? (hz(i, 22) < 0.5 ? -1 : 1) * ancho[w] * 0.22 : 0 }); }
        // 2026-12-08 · `carros_tamano` y `carros_color` (los de los carros y los del tráfico): con la cámara a 250 m un carro de
        // tamaño real es un punto oscuro sobre el asfalto; más grande (ilustrativo) y de carrocería clara («claro»; «variado»:
        // las claras y unas pocas de color), el tráfico se lee. Con los defectos (1, «estilo»), los de siempre
        const TC = clamp(+p.carros_tamano || 1, 1, 2.5);
        const cBlancoC = lin(COL.secundario).multiplyScalar(0.94), cGrisC = lin(COL.secundario).lerp(lin(COL.linea), 0.22);
        const carClaros = [cBlancoC, lin(COL.costa), lin(COL.luces || COL.costa).multiplyScalar(0.96), cGrisC, lin(COL.tierra_alta).lerp(lin(COL.costa), 0.5)];
        const carColor = [lin(COL.mal || COL.acento).lerp(cBlancoC, 0.1), lin(COL.medio || COL.luces || COL.acento), lin(COL.mar || COL.costa).lerp(cBlancoC, 0.25)];
        const colorCarro = p.carros_color === "claro" ? (i) => carClaros[Math.floor(hz(i, 41) * carClaros.length) % carClaros.length]
          : p.carros_color === "variado" ? (i) => (hz(i, 42) < 0.72 ? carClaros[Math.floor(hz(i, 41) * carClaros.length) % carClaros.length]
            : carColor[Math.floor(hz(i, 43) * carColor.length) % carColor.length]) : undefined;
        const flC = NC ? ctx.flota("carro", NC, { luces: false, orden: 6, semilla: (p.semilla * 17 + np) % 991, tamano: TC, color: colorCarro }) : null;
        const gente = [];
        if (OBRA && pilas.length) for (let i = 0; i < clamp(p.obreros | 0, 0, 12); i++) {
          const q = pilas[Math.floor(hz(i, 23) * pilas.length)], ang = q[2] + (hz(i, 24) - 0.5) * 2, r = 3.5 + 4 * hz(i, 25);
          const pose = ["descargar", "rastrillar", "caminar", "de_pie"][i % 4];
          gente.push({ x: q[0] + Math.cos(ang) * r, y: q[1] + Math.sin(ang) * r, a: q[2] + Math.PI / 2 * (hz(i, 26) < 0.5 ? 1 : -1), pose, amp: pose === "caminar" ? 7 : pose === "rastrillar" ? 1.2 : 0, fase: hz(i, 27) * TAU });
        }
        const calleL = p.callecitas.map((c) => c.reduce((a, q, i) => a + (i ? Math.hypot(q[0] - c[i - 1][0], q[1] - c[i - 1][1]) : 0), 0));
        if (CALLE) for (let i = 0; i < clamp(p.obreros | 0, 0, 12); i++) { const k = i % p.callecitas.length;
          gente.push({ calle: k, s0: hz(i, 28) * calleL[k], v: (hz(i, 29) < 0.5 ? 1 : -1) * (1.0 + 0.4 * hz(i, 30)), d: (hz(i, 31) < 0.5 ? -1 : 1) * 2.0 }); }
        const camisas = [tonos.mal.clone(), lin(COL.mar).multiplyScalar(0.9), tonos.bien.clone(), lin(COL.costa), tonos.medio.clone(), lin(COL.tierra_media), tonos.secundario.clone()]
          .map((x) => (dia ? x.multiplyScalar(0.7) : x.lerp(lin(COL.costa), 0.25).multiplyScalar(1.25)));
        const flP = gente.length ? ctx.flota("persona", gente.length, { tamano: 1.6, lev: 0.35, orden: 6, semilla: (p.semilla * 13 + np * 7) % 991,
          color: (i) => camisas[(i + Math.floor(hz(1, 32) * camisas.length)) % camisas.length], pose: (i) => gente[i].pose || "caminar" }) : null;
        // las casas bajas (callecitas): el objeto «casa», quieto
        const flH = CALLE && p.casas.length ? ctx.flota("casa", p.casas.length, { orden: 4, semilla: p.semilla % 991 }) : null;
        const casas = p.casas.map(([x, y, a], i) => ({ x, y, a, k: 0.85 + 0.25 * hz(i, 33) }));
        if (flH) { casas.forEach((c, i) => flH.poner(i, c.x, c.y, Math.cos(c.a), Math.sin(c.a), c.k)); flH.listo(); }
        // 3C11 · los árboles de las islas (flota «arbol», quietos) y el TRÁFICO de los recorridos (p.rutas: [{p: [[x, y, z, vis]], n,
        // v}]): cada carro a s = s0 + v·t por su recorrido (vuelve a empezar), a la altura del asfalto, desvanecido en las
        // orillas del nudo y donde otra pieza dibuja la calzada (vis); faros de noche
        const AR = ISL ? (p.arboles || []) : [];
        const flA = AR.length && MAQ.OBJETOS.arbol ? ctx.flota("arbol", AR.length, { tamano: 1, lev: LEV_BERMA - 0.05, orden: 5, semilla: (p.semilla * 3 + np) % 97 }) : null;
        if (flA) { AR.forEach(([x, y, k], i) => { const a = TAU * hz(i, 63); flA.poner(i, x, y, Math.cos(a), Math.sin(a), k, 0); }); flA.listo(); }
        const RT = (!OBRA && !CALLE ? p.rutas || [] : []).map((r) => { const P = r.p, s = [0];
          for (let i = 1; i < P.length; i++) s.push(s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
          return { P, s, L: s[s.length - 1], n: r.n | 0, v: r.v, g: P.map((q) => alt(q[0], q[1])) }; }).filter((r) => r.L > 20);
        const trafico = [];
        RT.forEach((r, k) => { for (let j = 0; j < r.n; j++) trafico.push({ r: k, s0: (j + 0.55 * hz(k * 37 + j, 64)) / r.n * r.L }); });
        const flT = trafico.length && MAQ.OBJETOS.carro ? ctx.flota("carro", trafico.length, { luces: noche, orden: 6, semilla: (p.semilla * 29 + np * 5) % 991, pieza: p.id, tamano: TC,
          color: colorCarro && ((i) => colorCarro(i + 97)) }) : null;

        return { id: p.id, V, Z, marco, sAc, carros, flC, gente, flP, humo, matVias, matBerma, matEstr, matNave, matObra, matEnc, mEnc, matPu, mPu, bordes,
          calles: p.callecitas, calleL, conNave, bajoObra, rObra: -1, lev: (w) => LEV0 + 0.01 * (w % 5), m4: new THREE.Matrix4(), casas, flH, mNave,
          nave: conNave ? [p.nave[0], p.nave[1]] : null, matVeg, RT, trafico, flT };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx, M = ctx.metros(1);
      for (const s of lista) {
        // una obra («transformar») sobre esta pieza: lo de la época vieja dentro de la obra se hunde en el turno de lo viejo
        // del evento (ctx.cuadro.epoca[id].hunde, 0–1); sin obra, nada se hunde
        const EP = ctx.cuadro.epoca && ctx.cuadro.epoca[s.id], hunde = EP && EP.hunde ? EP.hunde : null;
        if (s.flH && hunde) {
          s.casas.forEach((c, i) => {
            const h = hunde(c.x, c.y, i), k = 1 - h;
            s.flH.poner(i, c.x, c.y, Math.cos(c.a), Math.sin(c.a), k > 0.002 ? c.k * (0.75 + 0.25 * k) : 0);
            if (h > 0 && k > 0.002) { s.flH.mesh.getMatrixAt(i, s.m4); s.m4.elements[13] -= h * 6 * M; s.flH.mesh.setMatrixAt(i, s.m4); }
          });
          s.flH.listo();
        }
        if (s.bajoObra.length) {
          const kT = EP ? (() => { const u = clamp(EP.tierra || 0, 0, 1); return u * u * (3 - 2 * u); })() : 0;
          const rT = kT > 0 ? kT * EP.radio_m * M : 0;
          if (Math.abs(rT - s.rObra) > 1e-6) {
            s.rObra = rT;
            for (const b of s.bajoObra) {
              const P = b.m.geometry.attributes.position, a = P.array, p0 = b.p0;
              for (let i = 0; i < a.length; i += 3) { a[i] = p0[i]; a[i + 2] = p0[i + 2];
                a[i + 1] = rT > 0 && Math.hypot(p0[i] - EP.x, -p0[i + 2] - EP.y) < rT ? p0[i + 1] - 0.8 * M : p0[i + 1]; }
              P.needsUpdate = true;
            }
          }
        }
        let kNave = 1;
        if (s.nave && hunde) {
          const h = hunde(s.nave[0], s.nave[1], 9000);
          kNave = 1 - h;
          for (const m of s.mNave) { m.visible = kNave > 0.002; m.position.y = -h * 26 * M; }
        }
        const b = ctx.cuadro.brillo[s.id], kp = b ? clamp((b - 1) / 0.9, 0, 1) : 0;
        const el = [0, 0, 0];
        for (const e of ctx.cuadro.elementos[s.id] || []) if (e.i >= 0 && e.i < 3) el[e.i] = Math.max(el[e.i], clamp(e.k, 0, 1));
        const kA = Math.max(kp, el[0]);                       // el nudo entero
        s.matEnc.uniforms.uAlfa.value = 0.32 * kA; if (s.mEnc) s.mEnc.visible = kA > 0.002;
        s.matVias.uniforms.uTinte.value = 0.2 * kA; s.matObra.uniforms.uTinte.value = 0.15 * kA; s.matBerma.uniforms.uTinte.value = 0.12 * kA;
        s.matVeg.uniforms.uTinte.value = 0.12 * kA;
        const kP = el[1];                                      // los tableros, sin decir cuál es cuál
        s.matPu.uniforms.uAlfa.value = 0.5 * kP; if (s.mPu) s.mPu.visible = kP > 0.002;
        for (const c of s.bordes) c.mat.uniforms.uAlfa.value = kP;
        s.matEstr.uniforms.uTinte.value = 0.35 * kP; s.matEstr.uniforms.uBrillo.value = 1 + 0.25 * kP;
        s.matNave.uniforms.uTinte.value = 0.45 * el[2]; s.matNave.uniforms.uBrillo.value = 1 + 0.3 * el[2];
        // el humo de la chimenea: cada bocanada sube 18 m en 7 s, se abre y se apaga (función de t)
        if (s.humo.length) {
          const [hx, hy, hz0] = s.humo.base;
          for (const h of s.humo) {
            const u = (((t / 7 + h.j / 7) % 1) + 1) % 1, r = 1.4 + 3.2 * u;
            h.m.position.set(hx + 7 * u * u * M, hz0 + (1 + 18 * u) * M, -(hy + 3 * u * M));
            h.m.scale.setScalar(r * M); h.mt.uniforms.uAlfa.value = 0.55 * Math.sin(Math.PI * Math.min(1, u * 1.15)) * (s.conNave ? kNave : 0);
          }
        }
        // los carros: s = s0 + v·t a lo largo de su vía (vuelve a empezar), a la altura de la vía en ese punto
        if (s.flC) {
          s.carros.forEach((c, i) => {
            const u = (((c.s0 + c.v * t) % c.L) + c.L) % c.L, sa = s.sAc[c.w], F = s.marco[c.w], z = s.Z[c.w];
            let k = 0; while (k < sa.length - 2 && sa[k + 1] < u) k++;
            const f = (u - sa[k]) / Math.max(1e-6, sa[k + 1] - sa[k]), A = F[k], B = F[k + 1];
            const x = A.x + (B.x - A.x) * f, y = A.y + (B.y - A.y) * f, nx = A.nx + (B.nx - A.nx) * f, ny = A.ny + (B.ny - A.ny) * f;
            const zz = z[k] + (z[k + 1] - z[k]) * f + s.lev(c.w), kk = clamp(u / 10, 0, 1) * clamp((c.L - u) / 10, 0, 1);
            const px = x + nx * c.d, py = y + ny * c.d;
            const gA = A.g + (B.g - A.g) * f;                // la altura de la vía: el suelo de su muestra + su altura (no el suelo bajo el carro)
            // m372: la altura y la pendiente van a flota.poner {z, sub} (antes se pisaba la matriz: la sombra quedaba en el suelo)
            const Lk = Math.max(1e-6, Math.hypot(B.x - A.x, B.y - A.y)), sub = ((B.g + (z[k + 1] + s.lev(c.w)) * M) - (A.g + (z[k] + s.lev(c.w)) * M)) / Lk;
            s.flC.poner(i, px, py, B.x - A.x, B.y - A.y, kk, 0, null, { z: gA + zz * M, sub });
          });
          s.flC.listo();
        }
        // 3C11 · el tráfico de los recorridos: s = s0 + v·t (vuelve a empezar), a la altura y con la pendiente del asfalto
        if (s.flT) {
          s.trafico.forEach((c, i) => {
            const r = s.RT[c.r], u = (((c.s0 + r.v * t) % r.L) + r.L) % r.L;
            let k = 0; while (k < r.s.length - 2 && r.s[k + 1] < u) k++;
            const A = r.P[k], B = r.P[k + 1], Lk = Math.max(1e-6, r.s[k + 1] - r.s[k]), f = clamp((u - r.s[k]) / Lk, 0, 1);
            const zA = r.g[k] + A[2] * M, zB = r.g[k + 1] + B[2] * M, vis = A[3] + (B[3] - A[3]) * f;
            const kk = clamp(u / 12, 0, 1) * clamp((r.L - u) / 12, 0, 1) * vis;
            s.flT.poner(i, A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, B[0] - A[0], B[1] - A[1], kk, 0, r.v, { z: zA + (zB - zA) * f, sub: (zB - zA) / Lk });
          });
          s.flT.listo();
        }
        // la gente: obreros en su pose (los que caminan van y vienen) o caminantes por las callecitas
        if (s.flP) {
          s.gente.forEach((g, i) => {
            if (g.calle !== undefined) {
              const c = s.calles[g.calle], L = s.calleL[g.calle], u = (((g.s0 + g.v * t) % L) + L) % L;
              let acc = 0, k = 0;
              while (k < c.length - 2 && acc + Math.hypot(c[k + 1][0] - c[k][0], c[k + 1][1] - c[k][1]) < u) { acc += Math.hypot(c[k + 1][0] - c[k][0], c[k + 1][1] - c[k][1]); k++; }
              const lg = Math.hypot(c[k + 1][0] - c[k][0], c[k + 1][1] - c[k][1]) || 1, f = clamp((u - acc) / lg, 0, 1), dx = (c[k + 1][0] - c[k][0]) / lg, dy = (c[k + 1][1] - c[k][1]) / lg;
              const sg = g.v > 0 ? 1 : -1, px = c[k][0] + (c[k + 1][0] - c[k][0]) * f - dy * g.d, py = c[k][1] + (c[k + 1][1] - c[k][1]) * f + dx * g.d;
              const kk = clamp(u / 4, 0, 1) * clamp((L - u) / 4, 0, 1) * (hunde ? 1 - hunde(px, py, 7000 + i) : 1);   // con la obra, la gente se va
              s.flP.poner(i, px, py, dx * sg, dy * sg, kk, 0, Math.abs(g.v));
            } else {
              const ca = Math.cos(g.a), sa = Math.sin(g.a), ph = t * (g.pose === "caminar" ? 0.18 : 0.5) + g.fase;
              const off = g.amp * Math.sin(ph), vel = g.amp * Math.cos(ph) * (g.pose === "caminar" ? 0.18 : 0.5), sg = vel >= 0 ? 1 : -1;
              s.flP.poner(i, g.x + ca * off, g.y + sa * off, g.pose === "caminar" ? ca * sg : ca, g.pose === "caminar" ? sa * sg : sa, 1, 0, Math.abs(vel));
            }
          });
          s.flP.listo();
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
