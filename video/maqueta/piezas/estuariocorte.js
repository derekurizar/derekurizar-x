// Pieza «estuariocorte» (ficha: estuariocorte.json; reglas: scripts/maqueta_tipos/estuariocorte.py): el corte longitudinal
// genérico (esquema, no a escala, sin lugar real) de un lago de tierras bajas unido al mar por un río largo, como un tubo
// de agua. Centrado en `lugar` y orientado por `rumbo` (s: del río que entra al mar; v: de la CARA del corte, que pasa
// por el eje del agua, al fondo del bloque). Todo en METROS × `tamano`; z = altura sobre el nivel del mar.
// - EL PERFIL: el río que entra y su DELTA bajo de humedal (canales, carrizo, hojas flotantes, bosque inundable), el LAGO
//   de fondo plano con la superficie apenas sobre la línea del NIVEL DEL MAR, la SALIDA, el ESTRECHO hondo, el ENSANCHE
//   somero con manglar bajo de raíces zancudas en la orilla, el tramo bajo, la BOCA con su playa y el MAR. Selva baja en
//   las orillas. `tramo` corta el bloque (lago · rio · todo).
// - LAS DOS AGUAS en la cara: la CAPA DULCE clara arriba, con su corriente hacia el mar (partículas y flechas), y la CUÑA
//   de agua de mar en el acento pegada al fondo, con la HALOCLINA nítida (una línea clara) y la PUNTA en tono salobre.
//   Fases (la fase manda; sin evento, su parámetro): `cuna` (dónde está la punta: 1 = toca la salida del lago y no
//   entra), `crecida` (sube el agua aguas arriba y empuja la cuña a la boca), `fluir` (la corriente), `renovar` (el agua
//   nueva que cruza el lago del delta a la salida) y `nivel` (la línea del nivel del mar se dibuja del mar al lago).
// - `margen_oeste` alarga el bloque aguas arriba (el río que entra entre humedal con charcas y bosque inundable de
//   raíces tablares) y `ribera_alta` hacia el fondo (la ribera que sube en lomas bajas de selva, más alta y tupida lejos):
//   llenan el cuadro donde se veía el canto o el vacío. En 0, el bloque de siempre (mismas cuentas, mismo azar).
// Seek puro (todo de t y de las fases del cuadro); sin colores escritos (ctx.tonos, ctx.COL); sin texto ni números.
// Publica MAQ.ESTUARIOCORTE (la geometría y, por pieza, su estado del cuadro). La misma cuenta vive en estuariocorte.py.
(function (MAQ) {
  const ST = 1000, WV = 220, D = 100, HF = 12, TAU = 2 * Math.PI, RW = 4, RF = 4, RR = RW + RF;
  const LO_MAX = 400, LB_MAX = 650, HB_MAX = 60;
  const S_LAGO0 = 160, S_SALIDA = 440, S_ENS0 = 575, S_ENS1 = 725, S_BOCA = 840;
  const TRAMOS = { lago: [0, 520], rio: [400, 1000], todo: [0, 1000] };
  const NUDOS = [[0, -7], [60, -7], [130, -5], [165, -9], [215, -42], [395, -42], [430, -38], [470, -58], [560, -58], [600, -20],
    [700, -20], [740, -30], [830, -30], [870, -38], [1000, -75]];
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const fase = (s) => ((s * 0.6180339887) % 1) * TAU;
  const fondo = (s, ph) => {
    let z = s > NUDOS[0][0] ? NUDOS[NUDOS.length - 1][1] : NUDOS[0][1];
    for (let i = 0; i + 1 < NUDOS.length; i++) {
      const [a, za] = NUDOS[i], [b, zb] = NUDOS[i + 1];
      if (s >= a && s <= b) { z = za + (zb - za) * liso(0, 1, (s - a) / (b - a)); break; }
    }
    const lago = liso(S_LAGO0 + 40, S_LAGO0 + 60, s) * (1 - liso(S_SALIDA - 50, S_SALIDA - 30, s));
    return z + 0.9 * Math.sin(s / 17 + ph) * (1 - lago);
  };
  const sup = (s) => s < S_LAGO0 ? 3 + 1.6 * (1 - liso(0, S_LAGO0, s)) : s <= S_SALIDA ? 3 : 3 * (1 - liso(S_SALIDA, S_BOCA + 20, s));
  const subida = (s, c) => c * 4 * (1 - liso(S_SALIDA - 20, S_BOCA, s));
  // cauce_entrada (cau, 0–1): el río que entra, más ancho hasta el lago (de la cara a su orilla: + CAU_M m). Desde b4
  // (2026-12-18) también abierto: sin árboles a CLARO_M × cau de su orilla (humedal bajo, carrizo y manchones), el agua
  // más clara que el lago y rayas de corriente a todo lo largo que se abren en abanico en el lago
  const CAU_M = 60, CLARO_M = 34, rioExtra = (s, cau) => (cau > 0 ? cau * CAU_M * (1 - liso(150, 190, s)) : 0);
  const ancho = (s, ph, cau) => {
    let a = 11 + 3 * Math.sin(s / 37 + ph) + rioExtra(s, cau || 0);
    if (s > 150 && s < 450) { const e = 1 - Math.pow((s - 300) / 148, 2); if (e > 0) a = Math.max(a, 190 * Math.pow(e, 0.4) + 8 * Math.sin(s / 23 + ph) * e); }
    if (s > S_ENS0 && s < S_ENS1) { const f = Math.sin(Math.PI * (s - S_ENS0) / (S_ENS1 - S_ENS0)); a = Math.max(a, 12 + 100 * Math.pow(f, 1.2) + 6 * Math.sin(s / 29 + ph) * f); }
    return Math.max(a, (WV + 60) * liso(S_BOCA - 5, S_BOCA + 50, s));
  };
  const delta = (s) => liso(40, 70, s) * (1 - liso(170, 200, s));
  // el humedal: el delta y, con margen_oeste (ex.lo > 0), el que sigue aguas arriba; sus charcas
  const humedal = (s, ex) => (ex && ex.lo > 0 ? Math.max(delta(s), 1 - liso(35, 65, s)) : delta(s));
  const charca = (s, v, ph) => Math.max(0, Math.sin(s / 27 + ph) * Math.sin(v / 19 + 1.3 * ph) - 0.3);
  const extension = (p) => { const mo = Math.min(1, Math.max(0, +p.margen_oeste || 0)), ra = Math.min(1, Math.max(0, +p.ribera_alta || 0));
    const cau = Math.min(1, Math.max(0, +p.cauce_entrada || 0));
    return { lo: LO_MAX * mo, lb: LB_MAX * ra, hb: HB_MAX * ra, cau }; };
  const vcanal = (s, k, ph) => (s - 60) * [0.35, 0.85, 1.5][k] + 4 * Math.sin(s / 19 + k + ph);
  const suelo = (s, v, ph, ex) => {
    const W = ancho(s, ph, ex && ex.cau), zs = sup(s), zb = fondo(s, ph);
    if (v < W) return zb + (zs - 1.2 - zb) * Math.pow(v / W, 2.2);
    const d = v - W, dc = delta(s), dl = humedal(s, ex);
    const zl = zs + 1.6 + 3.5 * liso(0, 45, d) + 1.2 * Math.sin(s / 41 + ph) * Math.sin(v / 33);
    let zd = zs + 0.5 + 0.3 * Math.sin(s / 13 + v / 17);
    if (dl > dc) zd -= (dl - dc) * 2.2 * charca(s, v, ph);
    let z = zl + (zd - zl) * dl;
    z = (zs - 1.2) + (z - (zs - 1.2)) * liso(0, 6, d);
    if (dc > 0) for (let k = 0; k < 3; k++) { const q = (v - vcanal(s, k, ph)) / 3.2; z -= dc * 3.2 * Math.exp(-q * q); }
    if (ex && ex.lb > 0 && v > WV) z += ex.hb * liso(WV + 30, WV + 0.85 * ex.lb, v) * (0.7 + 0.3 * Math.sin(s / 110 + ph));
    return z;
  };
  const sPunta = (cuna, crecida) => {
    const ce = Math.min(1, Math.max(0, cuna)) * (1 - Math.min(1, Math.max(0, crecida)));
    return S_BOCA - 25 - (S_BOCA - 25 - S_SALIDA) * ce;
  };
  // la z de la haloclina (el techo de la cuña) en s, o null donde no hay cuña; con t, la onda interna (lenta, chica)
  const interfaz = (s, sp, ph, c, t) => {
    const zt = sup(s) + subida(s, c);
    let z;
    if (s >= S_BOCA) z = zt - HF * (1 - 0.85 * liso(S_BOCA + 10, ST, s));
    else if (s <= sp) return null;
    else { const q = (S_BOCA - s) / (S_BOCA - sp), top = zt - HF; z = top - (top - fondo(s, ph)) * Math.pow(q, 2.2); }
    if (t !== undefined) z += 0.55 * Math.sin(s / 29 - 0.8 * t + ph) * liso(sp, sp + 60, s);
    return z;
  };
  MAQ.ESTUARIOCORTE = { ST, WV, D, HF, S_LAGO0, S_SALIDA, S_ENS0, S_ENS1, S_BOCA, TRAMOS, LO_MAX, LB_MAX, HB_MAX, CAU_M, CLARO_M, rioExtra, fondo, sup, subida, ancho, suelo, humedal, charca, extension, sPunta, interfaz, piezas: {} };
  const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

  MAQ.PIEZAS.estuariocorte = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      MAQ.ESTUARIOCORTE.piezas = {};
      const noche = !!ES.noche, oscuro = ES.modo === 1, plano = ES.modo === 4;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      const ico = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const paleta = (TD, PB) => {
        // ---- los tonos (todos del estilo)
        const cAgua = tonos.agua.clone();
        // el agua clara y fría de la capa dulce (tono_dulce): el tono del agua del estilo, saturado y aclarado (en plano,
        // donde el agua es casi negra, del todo: se distingue a simple vista de la cuña en el acento y del suelo oscuro)
        const fria = (() => { const b0 = tonos.agua.clone().lerp(C("costa", "secundario"), 0.5), h = {}; b0.getHSL(h);
          return new THREE.Color().setHSL(h.h, Math.max(0.72, h.s), plano ? 0.4 : clamp(h.l, 0.22, 0.42)); })();
        const kTD = plano ? Math.min(1, 1.4 * TD) : 0.45 * TD;
        const cDulce = tonos.agua.clone().lerp(C("costa", "secundario"), oscuro ? 0.28 : 0.42).multiplyScalar(oscuro ? 1.1 : 1.04).lerp(fria, kTD);
        const cNueva = cDulce.clone().lerp(C("costa", "secundario"), 0.45).multiplyScalar(1.06);
        const cSal = tonos.acento.clone().multiplyScalar(oscuro ? 1.0 : 0.94);
        const cSalobre = cSal.clone().lerp(cDulce, 0.55);
        const cHalo = C("luz", "costa").lerp(cDulce, 0.15).multiplyScalar(oscuro ? 1.25 : 1.1);
        const cNivel = C("luz", "costa").lerp(tonos.linea, oscuro ? 0.1 : 0.35);
        const cFlecha = cDulce.clone().lerp(C("luz", "costa"), 0.55);
        const cSed = tonos.arena.clone().lerp(C("tierra_media", "secundario"), 0.35).multiplyScalar(0.82);
        const cSedH = cSed.clone().lerp(tonos.asfalto, 0.35).multiplyScalar(0.7);
        const cSuelo = tonos.verde.clone().lerp(tonos.campo2, 0.35).multiplyScalar(oscuro ? 1.0 : 0.62);
        const cHumedal = tonos.campo.clone().lerp(tonos.agua, 0.22).multiplyScalar(oscuro ? 1.05 : 0.9);
        const cLodo = C("tierra_media", "secundario").lerp(tonos.arena, 0.3).multiplyScalar(0.72);
        const cPlaya = tonos.arena.clone();
        const cHumus = C("tierra_media", "secundario").lerp(tonos.asfalto, 0.45).multiplyScalar(0.68);
        const cRoca = C("tierra_media", "secundario").lerp(tonos.muro, 0.35).multiplyScalar(oscuro ? 0.9 : 0.76);
        const cRoca2 = plano ? cRoca.clone().lerp(tonos.linea, 0.09) : tonos.muro.clone().lerp(tonos.asfalto, 0.45).multiplyScalar(0.78);
        // peso_bloque: lo hondo de las caras (suelo y roca) se funde con el fondo del cuadro (en plano, del todo)
        const cBg = C("fondo", "exterior").lerp(tonos.linea, plano ? 0.035 : 0), kBg = Math.min(1, (1 - PB) * (plano ? 1.7 : 0.5));
        const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.2).multiplyScalar(oscuro ? 1.25 : 0.8);
        const cLatif = tonos.verde.clone().lerp(tonos.campo, 0.4).multiplyScalar(oscuro ? 1.3 : 0.9);
        const cMangle = tonos.verde.clone().lerp(tonos.agua, 0.12).multiplyScalar(oscuro ? 1.0 : 0.5);
        const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
        const cRaiz = cTronco.clone().lerp(C("tierra_media", "secundario"), 0.3);
        const cCarrizo = tonos.campo.clone().lerp(C("tierra_alta", "secundario"), 0.25).multiplyScalar(oscuro ? 1.2 : 0.95);
        const cHoja = tonos.verde.clone().lerp(tonos.campo, 0.5).multiplyScalar(oscuro ? 1.3 : 1.0);
        const cAlga = tonos.verde.clone().lerp(tonos.agua, 0.3).multiplyScalar(oscuro ? 1.3 : 0.9);
        const cPart = cDulce.clone().lerp(C("luz", "costa"), 0.5);
        // b4: el agua del cauce que entra, más clara que el lago (el agua nueva aclarada; tono ilustrativo) y sus rayas
        // (el azul de la capa dulce de la cara, más luminoso: se lee agua y no arena junto al lago claro), su lecho y sus rayas
        const cCauce = cDulce.clone().lerp(fria, 0.35).lerp(C("luz", "costa"), 0.12).multiplyScalar(oscuro ? 1.2 : 1.08);
        const cCauceF = cDulce.clone().lerp(fria, 0.5).multiplyScalar(oscuro ? 0.85 : 0.72);
        const cRaya = cCauce.clone().lerp(C("luz", "costa"), 0.8);
        const cPartS = cSal.clone().lerp(C("luz", "costa"), 0.25);
        // la orilla y la vida (b2): la franja mojada clara, el agua somera, el borde del agua, los manchones, las aves
        const cOrilla = tonos.arena.clone().lerp(cLodo, 0.3).multiplyScalar(oscuro ? 1.35 : 1.08);
        const cSomero = cAgua.clone().lerp(tonos.campo, 0.32).lerp(C("costa", "secundario"), 0.18).multiplyScalar(oscuro ? 1.45 : 1.12)
          .lerp(cDulce.clone().lerp(C("costa", "secundario"), 0.22), kTD);
        const cHondo = cAgua.clone().multiplyScalar(oscuro ? 1.05 : 0.9).lerp(cDulce.clone().multiplyScalar(0.74), kTD);
        const cEspuma = C("luz", "costa").lerp(cAgua, 0.2);
        const cMancha = tonos.verde.clone().lerp(tonos.campo, 0.55).multiplyScalar(oscuro ? 1.45 : 1.05);
        const cMancha2 = tonos.campo.clone().lerp(C("tierra_alta", "secundario"), 0.3).multiplyScalar(oscuro ? 1.35 : 1.0);
        const cAve = tonos.muro.clone().lerp(C("luz", "costa"), 0.85).multiplyScalar(oscuro ? 1.2 : 1.05);
        const cPata = tonos.asfalto.clone().lerp(tonos.linea, 0.15).multiplyScalar(oscuro ? 0.9 : 0.4);
        const cPico = tonos.medio.clone().lerp(tonos.arena, 0.4);
        return { cAgua, cDulce, cNueva, cSal, cSalobre, cHalo, cNivel, cFlecha, cSed, cSedH, cSuelo, cHumedal, cLodo, cPlaya, cHumus, cRoca, cRoca2, cBg, cCopa, cLatif, cMangle, cTronco, cRaiz, cCarrizo, cHoja, cAlga, cPart, cPartS, cOrilla, cSomero, cHondo, cEspuma, cMancha, cMancha2, cAve, cPata, cPico, kTD, kBg, fria, cCauce, cCauceF, cRaya };
      };

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K, ph = fase(p.semilla), SELVA = clamp(p.selva, 0, 1);
        const TD = clamp(p.tono_dulce === undefined ? 0.7 : +p.tono_dulce, 0, 1), PB = clamp(p.peso_bloque === undefined ? 0.5 : +p.peso_bloque, 0, 1);
        const { cAgua, cDulce, cNueva, cSal, cSalobre, cHalo, cNivel, cFlecha, cSed, cSedH, cSuelo, cHumedal, cLodo, cPlaya, cHumus, cRoca, cRoca2, cBg, cCopa, cLatif, cMangle, cTronco, cRaiz, cCarrizo, cHoja, cAlga, cPart, cPartS, cOrilla, cSomero, cHondo, cEspuma, cMancha, cMancha2, cAve, cPata, cPico, kTD, kBg, fria, cCauce, cCauceF, cRaya } = paleta(TD, PB);
        // sa0..sb: el tramo (lo de siempre); sa..sb y 0..VB: lo que se dibuja, con margen_oeste y ribera_alta
        const [sa0, sb] = TRAMOS[p.tramo] || TRAMOS.todo, sc = (sa0 + sb) / 2, LEN0 = sb - sa0;
        const ex = extension(p), sa = sa0 - ex.lo, LEN = sb - sa, VB = WV + ex.lb;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const y0 = ctx.suelo(p.x, p.y) - 0.8 * M;
        const W2 = (s, v) => { const u = s - sc, w = v - WV / 2; return [p.x + (u * ux - w * uy) * M, p.y + (u * uy + w * ux) * M]; };
        const E = (s, v, z) => { const [x, y] = W2(s, v); return [x, y0 + (D + z) * M, -y]; };
        const g = (s, v) => suelo(s, v, ph, ex), W = (s) => ancho(s, ph, ex.cau), hum = (s) => humedal(s, ex);
        const rioW = (s) => 11 + 3 * Math.sin(s / 37 + ph) + rioExtra(s, ex.cau);   // el cauce del río que entra, sin el lago
        // b4: el claro del cauce (cauce_entrada > 0): sin árboles a menos de 6 + CLARO_M × cau de su orilla, hasta el lago
        const claro = (s, v) => ex.cau > 0 && s < S_LAGO0 + 25 && v - rioW(s) < (6 + CLARO_M * ex.cau) * (1 - liso(S_LAGO0 - 5, S_LAGO0 + 25, s)) + 5;
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const q = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (q(ix, iy) * (1 - sx) + q(ix + 1, iy) * sx) * (1 - sy) + (q(ix, iy + 1) * (1 - sx) + q(ix + 1, iy + 1) * sx) * sy;
        };
        const nueva = () => malla.nueva();
        const tapa = nueva(), cortes = nueva(), veg = nueva(), hojas = nueva();
        const mats = [];
        // la dirección (en three) de los ejes del bloque y las normales de sus caras
        const dS = [ux, 0, -uy], dV = [-uy, 0, -ux];
        const nFr = [-dV[0], 0, -dV[2]], nAt = dV, nIz = [-dS[0], 0, -dS[2]], nDe = dS;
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
        // una vara (raíz, tallo) de A a B: prisma de 4 caras de `gr` m de grueso (A, B en el mundo)
        const vara = (acc, A, B, gr, col) => {
          const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(d[0], d[1], d[2]) || 1, t = [d[0] / l, d[1] / l, d[2] / l];
          let a = Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
          let n1 = [t[1] * a[2] - t[2] * a[1], t[2] * a[0] - t[0] * a[2], t[0] * a[1] - t[1] * a[0]]; const k1 = Math.hypot(...n1) || 1; n1 = n1.map((x) => x / k1);
          const n2 = [t[1] * n1[2] - t[2] * n1[1], t[2] * n1[0] - t[0] * n1[2], t[0] * n1[1] - t[1] * n1[0]];
          const h = gr * M / 2, of = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([p1, p2]) => [n1[0] * p1 * h + n2[0] * p2 * h, n1[1] * p1 * h + n2[1] * p2 * h, n1[2] * p1 * h + n2[2] * p2 * h]);
          for (let k = 0; k < 4; k++) {
            const o0 = of[k], o1 = of[(k + 1) % 4], nn = [o0[0] + o1[0], o0[1] + o1[1], o0[2] + o1[2]], ln = Math.hypot(...nn) || 1;
            const l2 = sombra(nn[0] / ln, Math.abs(nn[1] / ln), nn[2] / ln), q = acc.pos.length / 3;
            for (const V of [[A, o0], [A, o1], [B, o1], [B, o0]]) { acc.pos.push(V[0][0] + V[1][0], V[0][1] + V[1][1], V[0][2] + V[1][2]); acc.col.push(col.r * l2, col.g * l2, col.b * l2); }
            acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
        };

        // ================= la tapa: el lecho bajo el agua, las orillas, el delta, la selva, la playa
        const colTapa = (s, v, z) => {
          const zs = sup(s), n1 = ruido(s, v, 60, 1), n2 = ruido(s, v, 14, 2);
          let c;
          if (z < zs - 0.4) {
            c = cSed.clone().lerp(cSedH, liso(2, 40, zs - z) * 0.9 + 0.1 * n1);
            // el fondo somero junto a la orilla, claro: se lee la orilla a través del agua
            const dw = v - W(s);
            if (dw > -14 && dw < 1) c.lerp(cOrilla, 0.6 * (1 - liso(0.4, 3.4, zs - z)) * liso(-14, -3, dw));
            // b4: bajo el cauce abierto (cauce_entrada), el lecho toma el azul del agua: a través de ella se lee agua, no arena
            if (ex.cau > 0 && s < S_LAGO0 + 40) {
              const kc = Math.min(1, 1.2 * ex.cau) * (1 - liso(rioW(s) - 4, rioW(s) + 2, v)) * (1 - liso(S_LAGO0 - 10, S_LAGO0 + 40, s));
              c.lerp(cCauceF, 0.85 * kc);
            }
          } else {
            const d = v - W(s);
            c = cSuelo.clone().lerp(cHumedal, hum(s)).multiplyScalar(0.9 + 0.2 * n1);
            c = cLodo.clone().lerp(c, liso(0, 8, d));
            // la franja mojada de la orilla: lodo y arena claros entre el agua y la vegetación
            c.lerp(cOrilla, 0.62 * (1 - liso(2.5, 7, d)) * (1 - 0.5 * hum(s)) * (0.8 + 0.2 * n1));
            if (s > S_BOCA - 70) c.lerp(cPlaya, liso(S_BOCA - 70, S_BOCA - 10, s) * (1 - liso(4, 34, d)));
          }
          return c.multiplyScalar(0.93 + 0.12 * n2);
        };
        { const ds = 3, dv = 4, nu = Math.ceil(LEN / ds), nv = Math.ceil(WV / dv), P = [], Cc = [];
          for (let j = 0; j <= nv; j++) { const v = WV * j / nv, f = [], fc = [];
            for (let i = 0; i <= nu; i++) { const s = sa + LEN * i / nu, z = g(s, v); f.push(E(s, v, z)); fc.push(colTapa(s, v, z)); }
            P.push(f); Cc.push(fc); }
          lamina(tapa, P, Cc); }
        // la ribera de atrás (ribera_alta): la misma tapa, más rala (comparte el borde v = WV cada dos columnas)
        if (ex.lb > 0) { const ds = 6, dv = 6, nu = Math.ceil(LEN / ds), nv = Math.ceil(ex.lb / dv), P = [], Cc = [];
          for (let j = 0; j <= nv; j++) { const v = WV + ex.lb * j / nv, f = [], fc = [];
            for (let i = 0; i <= nu; i++) { const s = sa + LEN * i / nu, z = g(s, v); f.push(E(s, v, z)); fc.push(colTapa(s, v, z)); }
            P.push(f); Cc.push(fc); }
          lamina(tapa, P, Cc); }

        // ================= las caras del bloque bajo el terreno: sedimento o suelo arriba, roca en capas
        const colCorte = (s, v, z, top, lf) => {
          const d = top - z, mojado = top < sup(s) - 0.4;
          if (d < 4) return (mojado ? cSed.clone().lerp(cSedH, 0.5) : cHumus.clone()).multiplyScalar(0.92 + 0.1 * ruido(s + v, z, 9, 5));
          const b = 0.5 + 0.5 * Math.sin(z / 9 + 0.6 * Math.sin((s + v) / 70 + ph) + 2.2 * ruido(s + v, z, 50, 6));
          const c = cRoca.clone().lerp(cRoca2, 0.55 * b).multiplyScalar(0.9 + 0.12 * ruido(s + v, z, 16, 7));
          // hacia el fondo del cuadro: el color del fondo tal como se ve (sin la luz de la cara)
          return kBg > 0 ? c.lerp(cBg.clone().multiplyScalar(1 / Math.max(0.3, lf || 1)), kBg * liso(3, 45, d)) : c;
        };
        const FIL = [0, 0.03, 0.06, 0.18, 0.32, 0.48, 0.64, 0.82, 1];
        const cara = (pts, n) => {
          const P = [], Cc = [], lf = sombra(n[0], n[1], n[2]);
          for (const f of FIL) { P.push([]); Cc.push([]); }
          for (const [s, v] of pts) {
            const zt = g(s, v), dz = Math.min(4, (zt + D) * 0.2);
            FIL.forEach((f, k) => { const z = k === 0 ? zt : k === 1 ? zt - dz * 0.5 : k === 2 ? zt - dz : (zt - dz) + (-D - (zt - dz)) * ((f - 0.06) / 0.94);
              P[k].push(E(s, v, z)); Cc[k].push(colCorte(s, v, z, zt, lf)); });
          }
          lamina(cortes, P, Cc, n);
        };
        const alo = (v, paso) => { const a = [], n = Math.ceil(LEN / paso); for (let i = 0; i <= n; i++) a.push([sa + LEN * i / n, v]); return a; };
        const ancho_ = (s) => { const a = [], n = Math.round(110 * VB / WV); for (let j = 0; j <= n; j++) a.push([s, VB * j / n]); return a; };
        const FR = alo(0, 2), AT = alo(VB, 3), IZ = ancho_(sa), DE = ancho_(sb);
        cara(FR, nFr); cara(AT, nAt); cara(IZ, nIz); cara(DE, nDe);

        // ================= la vegetación: selva baja en las orillas, manglar bajo en el ensanche, el delta con su humedal
        const NT = Math.round(1700 * SELVA * LEN0 / 1000);
        const copas = [];   // las copas de hoja ancha del humedal (donde se posan las aves): {s, v, z} con z = su tope

        for (let i = 0, k = 0; i < NT * 8 && k < NT; i++) {
          const s = sa0 + 3 + (LEN0 - 6) * hz(i, 20), v = 3 + (WV - 6) * hz(i, 21), d = v - W(s);
          if (d < 5 || s > S_BOCA - 25 || claro(s, v)) continue;
          const z = g(s, v); if (z < sup(s) + 0.3) continue;
          const dl = hum(s), man = s > S_ENS0 + 8 && s < S_ENS1 - 8 && d < 22;
          if (dl > 0.5 && hz(i, 22) > 0.32) continue;                 // el delta es humedal: pocos árboles, de hoja ancha
          if (hz(i, 23) > 0.45 + 0.4 * ruido(s, v, 70, 24) + (man ? 0.35 : 0)) continue;
          const B = E(s, v, z - 0.3), rot = TAU * hz(i, 28);
          if (man) {
            // mangle bajo (5–8 m): copa ancha y oscura sobre raíces zancudas que arquean hasta el agua
            const hT = 5 + 3 * hz(i, 25), rc = 2.6 + 1.4 * hz(i, 26), col = cMangle.clone().multiplyScalar(0.85 + 0.3 * hz(i, 27));
            const zr = hT * 0.38;
            vara(veg, E(s, v, z + zr), E(s, v, z + hT * 0.72), 0.32, cTronco);
            for (let q = 0; q < 6; q++) {
              const a = rot + TAU * q / 6 + 0.4 * hz(i * 7 + q, 29), ca = Math.cos(a), sa_ = Math.sin(a), r1 = 0.9 + 0.3 * hz(i * 7 + q, 30), r2 = 1.9 + 0.8 * hz(i * 7 + q, 31);
              const P0 = E(s, v, z + zr), P1 = E(s + ca * r1, v + sa_ * r1, z + zr + 0.35), P2 = E(s + ca * r2, v + sa_ * r2, g(s + ca * r2, v + sa_ * r2) - 0.5);
              vara(veg, P0, P1, 0.16, cRaiz); vara(veg, P1, P2, 0.14, cRaiz);
            }
            solido(veg, ico, [B[0], B[1] + hT * 0.78 * M, B[2]], rc, hT * 0.22, rc * (0.85 + 0.3 * hz(i, 32)), rot, col);
            solido(veg, ico, [B[0] + 0.9 * M * Math.cos(rot), B[1] + hT * 0.86 * M, B[2] + 0.9 * M * Math.sin(rot)], rc * 0.6, hT * 0.16, rc * 0.6, rot, col.clone().multiplyScalar(1.08));
          } else {
            // selva baja (o bosque de hoja ancha en el delta): tronco y copa en dos bultos
            const lat = dl > 0.5, hT = (lat ? 10 : 8) + 6 * hz(i, 25), rc = (lat ? 4.2 : 3.4) + 2.2 * hz(i, 26);
            const col = (lat ? cLatif : cCopa).clone().multiplyScalar(0.8 + 0.32 * hz(i, 27));
            if (lat) copas.push({ s, v, z: z - 0.3 + hT * 0.97 });
            solido(veg, oct, [B[0], B[1] + hT * 0.3 * M, B[2]], 0.55, hT * 0.32, 0.55, 0, cTronco);
            solido(veg, ico, [B[0], B[1] + hT * 0.68 * M, B[2]], rc, hT * 0.3, rc * (0.85 + 0.3 * hz(i, 32)), rot, col);
            solido(veg, ico, [B[0] + rc * 0.45 * M * Math.cos(rot), B[1] + hT * 0.8 * M, B[2] + rc * 0.45 * M * Math.sin(rot)], rc * 0.62, hT * 0.2, rc * 0.62, rot, col.clone().multiplyScalar(1.1));
          }
          k++;
        }
        // un árbol de hoja ancha del humedal: tronco, raíces tablares (4 aletas) y copa en dos bultos; `agua`: su pie en la charca
        const arbolHumedo = (s, v, z, i, kk, esc) => {
          const hT = (11 + 7 * hz(i, kk)) * esc, rc = (4 + 2.4 * hz(i, kk + 1)) * esc, rot = TAU * hz(i, kk + 2);
          const col = cLatif.clone().multiplyScalar(0.78 + 0.34 * hz(i, kk + 3)), B = E(s, v, z - 0.3);
          copas.push({ s, v, z: z - 0.3 + hT * 0.97 });
          solido(veg, oct, [B[0], B[1] + hT * 0.32 * M, B[2]], 0.6 * esc, hT * 0.34, 0.6 * esc, 0, cTronco);
          for (let q = 0; q < 4; q++) {
            const a = rot + TAU * q / 4, r1 = 1.6 * esc;
            vara(veg, E(s, v, z + 2.2 * esc), E(s + Math.cos(a) * r1, v + Math.sin(a) * r1, z - 0.4), 0.28, cRaiz);
          }
          solido(veg, ico, [B[0], B[1] + hT * 0.7 * M, B[2]], rc, hT * 0.28, rc * (0.85 + 0.3 * hz(i, kk + 4)), rot, col);
          solido(veg, ico, [B[0] + rc * 0.45 * M * Math.cos(rot), B[1] + hT * 0.82 * M, B[2] + rc * 0.45 * M * Math.sin(rot)], rc * 0.6, hT * 0.18, rc * 0.6, rot, col.clone().multiplyScalar(1.1));
        };
        // una copa de selva (la ribera de atrás): más alta y ancha lejos, para que la masa se cierre
        const arbolSelva = (s, v, z, i, kk, esc) => {
          const hT = (9 + 7 * hz(i, kk)) * esc, rc = (3.6 + 2.6 * hz(i, kk + 1)) * esc, rot = TAU * hz(i, kk + 2), B = E(s, v, z - 0.3);
          const col = cCopa.clone().lerp(cLatif, 0.35 * hz(i, kk + 5)).multiplyScalar(0.76 + 0.34 * hz(i, kk + 3));
          solido(veg, oct, [B[0], B[1] + hT * 0.3 * M, B[2]], 0.55 * esc, hT * 0.32, 0.55 * esc, 0, cTronco);
          solido(veg, ico, [B[0], B[1] + hT * 0.68 * M, B[2]], rc, hT * 0.3, rc * (0.85 + 0.3 * hz(i, kk + 4)), rot, col);
          solido(veg, ico, [B[0] + rc * 0.45 * M * Math.cos(rot), B[1] + hT * 0.8 * M, B[2] + rc * 0.45 * M * Math.sin(rot)], rc * 0.62, hT * 0.2, rc * 0.62, rot, col.clone().multiplyScalar(1.1));
        };
        // margen_oeste: el bosque inundable a los dos lados del río que entra (de pie en la tierra baja o en la charca)
        if (ex.lo > 0) {
          const NW = Math.round(6.5 * ex.lo * WV / 1000 * (0.5 + 0.5 * SELVA));
          for (let i = 0, k = 0; i < NW * 8 && k < NW; i++) {
            const s = sa + 3 + (ex.lo + 40) * hz(i, 120), v = 3 + (WV - 6) * hz(i, 121);
            if (s > sa0 + 40 || v - W(s) < 7 || claro(s, v)) continue;
            const z = g(s, v), zs = sup(s); if (z < zs - 0.9) continue;
            if (hz(i, 122) > 0.55 + 0.4 * ruido(s, v, 60, 123)) continue;      // claros del humedal
            arbolHumedo(s, v, z, i, 124, 0.85 + 0.3 * hz(i, 130)); k++;
          }
        }
        // ribera_alta: la selva de la ribera de atrás, tupida, sobre las lomas
        if (ex.lb > 0) {
          const area = LEN * ex.lb, NB = Math.min(4200, Math.round(3.4 * area / 1000 * (0.5 + 0.5 * SELVA)));
          for (let i = 0, k = 0; i < NB * 6 && k < NB; i++) {
            const s = sa + 4 + (LEN - 8) * hz(i, 140), v = WV + 2 + (ex.lb - 6) * hz(i, 141), z = g(s, v);
            if (z < sup(s) + 0.3 || s > S_BOCA - 25) continue;
            const lej = liso(WV, VB, v);
            if (hz(i, 142) > 0.62 + 0.35 * ruido(s, v, 90, 143) + 0.25 * lej) continue;
            if (hum(s) > 0.5 && lej < 0.3) arbolHumedo(s, v, z, i, 144, 1); else arbolSelva(s, v, z, i, 150, 1 + 0.7 * lej);
            k++;
          }
        }
        // el carrizo del delta: matas de tallos junto a los canales y a la orilla del lago
        if (sa < 210) {
          const NR = 520;
          for (let i = 0, k = 0; i < NR * 8 && k < NR; i++) {
            const s = 40 + 175 * hz(i, 40), v = 2 + (WV - 4) * hz(i, 41); if (s < sa + 2 || s > sb - 2) continue;
            const dl = hum(s) + 0.6 * liso(150, 170, s) * (1 - liso(205, 225, s)), z = g(s, v), zs = sup(s);
            if (dl < 0.3 || z < zs - 0.6 || z > zs + 1.4 || v < W(s) - 1.5) continue;
            const n = 4 + Math.floor(4 * hz(i, 42)), col = cCarrizo.clone().multiplyScalar(0.82 + 0.3 * hz(i, 43));
            for (let q = 0; q < n; q++) {
              const a = TAU * hz(i * 11 + q, 44), rr = 0.7 * hz(i * 11 + q, 45), h = 2.2 + 1.8 * hz(i * 11 + q, 46);
              const B = E(s + Math.cos(a) * rr, v + Math.sin(a) * rr, Math.max(z, zs) - 0.2);
              solido(veg, oct, [B[0], B[1] + h * 0.5 * M, B[2]], 0.14, h * 0.5, 0.14, a, col);
            }
            k++;
          }
        }
        // las hojas flotantes (genéricas): en los canales del delta y en la orilla del lago junto a él
        if (sa < 230) {
          const NH = 260;
          for (let i = 0, k = 0; i < NH * 10 && k < NH; i++) {
            const s = 50 + 180 * hz(i, 50), v = 1 + (WV - 2) * hz(i, 51); if (s < sa + 2 || s > sb - 2) continue;
            const z = g(s, v), zs = sup(s), orilla = Math.abs(v - W(s)) < 14 || delta(s) > 0.3;
            if (!orilla || z > zs - 0.3 || zs - z > 6) continue;
            const rr = 0.8 + 0.8 * hz(i, 52), a0 = TAU * hz(i, 53), col = cHoja.clone().multiplyScalar(0.85 + 0.3 * hz(i, 54)), q0 = hojas.pos.length / 3, l = sombra(0, 1, 0);
            const Cn = E(s, v, zs + 0.1);
            hojas.pos.push(...Cn); hojas.col.push(col.r * l, col.g * l, col.b * l);
            for (let q = 0; q <= 7; q++) { const a = a0 + TAU * q / 8 * 0.92; const P = E(s + Math.cos(a) * rr, v + Math.sin(a) * rr, zs + 0.1); hojas.pos.push(...P); hojas.col.push(col.r * l, col.g * l, col.b * l); }
            for (let q = 0; q < 7; q++) hojas.idx.push(q0, q0 + 1 + q, q0 + 2 + q);
            k++;
          }
        }

        // margen_oeste: carrizo en las orillas del río y de las charcas, y hojas flotantes en el agua quieta
        if (ex.lo > 0) {
          const NR = Math.round(420 * ex.lo / LO_MAX);
          for (let i = 0, k = 0; i < NR * 10 && k < NR; i++) {
            const s = sa + 2 + (ex.lo + 38) * hz(i, 160), v = 2 + (WV - 4) * hz(i, 161), z = g(s, v), zs = sup(s);
            if (s > sa0 + 40 || z < zs - 0.5 || z > zs + 0.9 || v < W(s) - 1.5) continue;
            const n = 4 + Math.floor(4 * hz(i, 162)), col = cCarrizo.clone().multiplyScalar(0.82 + 0.3 * hz(i, 163));
            for (let q = 0; q < n; q++) {
              const a = TAU * hz(i * 11 + q, 164), rr = 0.7 * hz(i * 11 + q, 165), h = 2.2 + 1.8 * hz(i * 11 + q, 166);
              const B = E(s + Math.cos(a) * rr, v + Math.sin(a) * rr, Math.max(z, zs) - 0.2);
              solido(veg, oct, [B[0], B[1] + h * 0.5 * M, B[2]], 0.14, h * 0.5, 0.14, a, col);
            }
            k++;
          }
          const NH = Math.round(220 * ex.lo / LO_MAX);
          for (let i = 0, k = 0; i < NH * 12 && k < NH; i++) {
            const s = sa + 2 + (ex.lo + 38) * hz(i, 170), v = 1 + (WV - 2) * hz(i, 171), z = g(s, v), zs = sup(s);
            if (s > sa0 + 40 || z > zs - 0.3 || zs - z > 6 || (v < W(s) - 5 && v > 1.5)) continue;
            const rr = 0.8 + 0.8 * hz(i, 172), a0 = TAU * hz(i, 173), col = cHoja.clone().multiplyScalar(0.85 + 0.3 * hz(i, 174)), q0 = hojas.pos.length / 3, l = sombra(0, 1, 0);
            hojas.pos.push(...E(s, v, zs + 0.1)); hojas.col.push(col.r * l, col.g * l, col.b * l);
            for (let q = 0; q <= 7; q++) { const a = a0 + TAU * q / 8 * 0.92; hojas.pos.push(...E(s + Math.cos(a) * rr, v + Math.sin(a) * rr, zs + 0.1)); hojas.col.push(col.r * l, col.g * l, col.b * l); }
            for (let q = 0; q < 7; q++) hojas.idx.push(q0, q0 + 1 + q, q0 + 2 + q);
            k++;
          }
        }

        // b4: el claro del cauce (cauce_entrada): matas de carrizo bajo en el humedal abierto a lo largo de la orilla del río,
        // ralas y con claros (el agua y el lodo se ven entre ellas), y algún arbusto bajo de hoja ancha lejos del agua
        if (ex.cau > 0) {
          const s0c = sa + 3, s1c = Math.min(sb - 2, S_LAGO0 + 10), NRC = Math.round(360 * ex.cau * (s1c - s0c) / 560);
          for (let i = 0, k = 0; i < NRC * 10 && k < NRC; i++) {
            const s = s0c + (s1c - s0c) * hz(i, 300), wr = rioW(s), v = wr + 1 + (4 + CLARO_M * ex.cau) * Math.pow(hz(i, 301), 0.8);
            const z = g(s, v), zs = sup(s);
            if (v > WV - 3 || z < zs - 0.5 || z > zs + 1.8) continue;
            if (hz(i, 302) > 0.3 + 0.55 * ruido(s, v, 30, 303)) continue;          // claros: no es una franja pareja
            const n = 4 + Math.floor(5 * hz(i, 304)), col = cCarrizo.clone().multiplyScalar(0.8 + 0.32 * hz(i, 305));
            for (let q = 0; q < n; q++) {
              const a = TAU * hz(i * 13 + q, 306), rr = 0.9 * hz(i * 13 + q, 307), h = 1.8 + 1.8 * hz(i * 13 + q, 308);
              const B = E(s + Math.cos(a) * rr, v + Math.sin(a) * rr, Math.max(z, zs) - 0.2);
              solido(veg, oct, [B[0], B[1] + h * 0.5 * M, B[2]], 0.15, h * 0.5, 0.15, a, col);
            }
            if (v - wr > 14 && hz(i, 309) > 0.8) {   // un arbusto bajo del humedal (3–5 m): rompe la franja sin tapar el agua
              const hb = 3 + 2 * hz(i, 310), rb = 1.8 + 1.2 * hz(i, 311), Bq = E(s, v, z - 0.2), cb = cLatif.clone().multiplyScalar(0.78 + 0.3 * hz(i, 312));
              solido(veg, oct, [Bq[0], Bq[1] + hb * 0.25 * M, Bq[2]], 0.3, hb * 0.25, 0.3, 0, cTronco);
              solido(veg, ico, [Bq[0], Bq[1] + hb * 0.68 * M, Bq[2]], rb, hb * 0.32, rb * 0.9, TAU * hz(i, 313), cb);
            }
            k++;
          }
          // hojas flotantes en el remanso de la orilla del cauce
          const NHC = Math.round(140 * ex.cau * (s1c - s0c) / 560);
          for (let i = 0, k = 0; i < NHC * 10 && k < NHC; i++) {
            const s = s0c + (s1c - s0c) * hz(i, 320), v = rioW(s) - 1 - 7 * Math.pow(hz(i, 321), 1.3), z = g(s, v), zs = sup(s);
            if (v < 2 || z > zs - 0.3 || zs - z > 6) continue;
            const rr = 0.8 + 0.8 * hz(i, 322), a0 = TAU * hz(i, 323), col = cHoja.clone().multiplyScalar(0.85 + 0.3 * hz(i, 324)), q0 = hojas.pos.length / 3, l = sombra(0, 1, 0);
            hojas.pos.push(...E(s, v, zs + 0.1)); hojas.col.push(col.r * l, col.g * l, col.b * l);
            for (let q = 0; q <= 7; q++) { const a = a0 + TAU * q / 8 * 0.92; hojas.pos.push(...E(s + Math.cos(a) * rr, v + Math.sin(a) * rr, zs + 0.1)); hojas.col.push(col.r * l, col.g * l, col.b * l); }
            for (let q = 0; q < 7; q++) hojas.idx.push(q0, q0 + 1 + q, q0 + 2 + q);
            k++;
          }
        }

        // la orilla del lago (b2): un cinturón de carrizo en matas con claros y hojas flotantes en el agua somera,
        // alrededor de todo el lago (no solo junto al delta): la orilla se lee de lejos
        const sL0 = Math.max(sa + 2, 150), sL1 = Math.min(sb - 2, S_SALIDA + 5);
        if (sL1 > sL0 + 20) {
          const fr = (sL1 - sL0) / (S_SALIDA + 5 - 150), NRL = Math.round(340 * fr), NHL = Math.round(230 * fr);
          for (let i = 0, k = 0; i < NRL * 10 && k < NRL; i++) {
            const s = sL0 + (sL1 - sL0) * hz(i, 200), v = W(s) - 3 + 9 * hz(i, 201), z = g(s, v), zs = sup(s);
            if (v > WV - 2 || z < zs - 0.7 || z > zs + 1.6) continue;
            if (hz(i, 202) > 0.35 + 0.6 * ruido(s, v, 40, 203)) continue;          // claros entre las matas
            const n = 5 + Math.floor(5 * hz(i, 204)), col = cCarrizo.clone().multiplyScalar(0.8 + 0.32 * hz(i, 205));
            for (let q = 0; q < n; q++) {
              const a = TAU * hz(i * 13 + q, 206), rr = 1.1 * hz(i * 13 + q, 207), h = 2.4 + 2.0 * hz(i * 13 + q, 208);
              const B = E(s + Math.cos(a) * rr, v + Math.sin(a) * rr, Math.max(z, zs) - 0.2);
              solido(veg, oct, [B[0], B[1] + h * 0.5 * M, B[2]], 0.16, h * 0.5, 0.16, a, col);
            }
            k++;
          }
          for (let i = 0, k = 0; i < NHL * 10 && k < NHL; i++) {
            const s = sL0 + (sL1 - sL0) * hz(i, 210), v = W(s) - 1.5 - 13 * Math.pow(hz(i, 211), 1.4), z = g(s, v), zs = sup(s);
            if (v < 2 || z > zs - 0.3 || zs - z > 4.5) continue;
            const rr = 0.9 + 0.9 * hz(i, 212), a0 = TAU * hz(i, 213), col = cHoja.clone().multiplyScalar(0.85 + 0.3 * hz(i, 214)), q0 = hojas.pos.length / 3, l = sombra(0, 1, 0);
            hojas.pos.push(...E(s, v, zs + 0.1)); hojas.col.push(col.r * l, col.g * l, col.b * l);
            for (let q = 0; q <= 7; q++) { const a = a0 + TAU * q / 8 * 0.92; hojas.pos.push(...E(s + Math.cos(a) * rr, v + Math.sin(a) * rr, zs + 0.1)); hojas.col.push(col.r * l, col.g * l, col.b * l); }
            for (let q = 0; q < 7; q++) hojas.idx.push(q0, q0 + 1 + q, q0 + 2 + q);
            k++;
          }
        }

        // ================= las mallas estáticas
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); return malla.poner(acc, mat, orden); };
        poner(tapa, { desfase: 0, textura: 0.35 }, 2);
        poner(cortes, {}, 3);
        poner(veg, {}, 3);
        const mHojas = poner(hojas, { desfase: 3 }, 8);

        // ================= el agua (dinámica: la cuña, la crecida y la renovación cambian con las fases)
        const dinamica = (n, idx, op, orden) => {
          const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
          const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
          geo.setIndex(n > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1));
          const mat = malla.material(op || {}); mats.push(mat);
          const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m);
          return { pos, col, geo, mat, m };
        };
        // la superficie del agua vista desde arriba: una lámina en todo el bloque; donde la tierra queda encima, la tapa
        const SUP = (() => {
          const nu = Math.ceil(LEN / 4), nv = ex.cau > 0 ? 44 : 22, Cn = nu + 1, idx = [];
          for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) { const a = i * Cn + j, b = a + 1, c = a + Cn, d = c + 1; idx.push(a, c, b, b, c, d); }
          const D_ = dinamica(Cn * (nv + 1), idx, { alfa: (oscuro ? 0.62 : 0.5) + (plano ? 0.32 : 0.1) * kTD, desfase: 2 }, 7), l = sombra(0, 1, 0);
          // la pluma del cauce que entra (cauce_entrada): de su boca, en abanico hacia el lago
          const vM = 0.5 * rioW(150);
          const pts = [];
          for (let i = 0; i <= nv; i++) for (let j = 0; j <= nu; j++) {
            const s = sa + LEN * j / nu, v = WV * i / nv, hd = sup(s) - g(s, v);
            // b2: el agua somera de la orilla más clara que la honda (tono ilustrativo) y, frente a la entrada del río,
            // la pluma del agua que llega (el tono del agua nueva), que se abre en abanico hacia el lago
            const c = cHondo.clone().lerp(cSomero, 1 - liso(0.6, 5, hd)).multiplyScalar(0.94 + 0.1 * ruido(s, v, 50, 8));
            const hw = 45 + 0.6 * Math.max(0, s - 160), pl = liso(135, 165, s) * (1 - liso(200, 320, s)) * (1 - liso(0.55 * hw, hw, Math.abs(v - 0.45 * (s - 60)))) * (1 - liso(0, 4, -hd));
            c.lerp(cNueva, 0.42 * pl * (0.6 + 0.4 * ruido(s, v, 22, 9)));
            if (ex.cau > 0) {
              const ds = s - 150, hw2 = vM + 6 + 0.75 * Math.max(0, ds), vc = vM + 0.3 * Math.max(0, ds);
              const p2 = ex.cau * liso(-60, 0, ds) * (1 - liso(140, 260, ds)) * (1 - liso(0.5 * hw2, hw2, Math.abs(v - vc))) * (1 - liso(0, 4, -hd));
              c.lerp(cCauce, 0.8 * p2 * (0.7 + 0.3 * ruido(s, v, 26, 10)));
              // el cauce que entra lleva el agua nueva (claro y continuo hasta la pluma); las charcas del humedal, más oscuras
              const rw = rioW(s), enRio = (1 - liso(rw - 2, rw + 4, v)) * (1 - liso(165, 200, s));
              c.lerp(cCauce, Math.min(1, 1.1 * ex.cau) * enRio * (0.9 + 0.1 * ruido(s, v, 18, 11)));
              if (s < S_LAGO0) c.lerp(cAgua, 0.5 * ex.cau * liso(rw + 3, rw + 10, v) * (1 - liso(S_LAGO0 - 20, S_LAGO0, s)));
            }
            pts.push([s, v]); D_.col.set([c.r * l, c.g * l, c.b * l], pts.length * 3 - 3);
          }
          return { ...D_, pts };
        })();
        // las caras de agua: la cuña (del lecho a la haloclina) y la capa dulce (de ahí a la superficie), por columna
        const caraAgua = (pts, n, out) => {
          const Cn = pts.length, idx = [];
          for (let k = 0; k + 1 < RR; k++) { if (k === RW - 1) continue; for (let j = 0; j + 1 < Cn; j++) { const a = k * Cn + j, b = a + 1, c = a + Cn, d = c + 1; idx.push(a, c, b, b, c, d); } }
          const D_ = dinamica(RR * Cn, idx, { desfase: 1 }, 5);
          return { ...D_, pts, Cn, zg: pts.map(([s, v]) => g(s, v)), l: sombra(n[0], n[1], n[2]), out };
        };
        const AG = [caraAgua(FR, nFr, [0, -0.12]), caraAgua(AT, nAt, [0, 0.12]), caraAgua(IZ, nIz, [-0.12, 0]), caraAgua(DE, nDe, [0.12, 0])];
        // la haloclina: una banda clara en la cara del frente, sobre el techo de la cuña
        const HALO = (() => {
          const Cn = FR.length, idx = [];
          for (let j = 0; j + 1 < Cn; j++) { const a = j, b = j + 1, c = Cn + j, d = c + 1; idx.push(a, c, b, b, c, d); }
          const D_ = dinamica(2 * Cn, idx, { desfase: 4 }, 6);
          for (let i = 0; i < 2 * Cn; i++) D_.col.set([cHalo.r, cHalo.g, cHalo.b], i * 3);
          D_.mat.uniforms.uBrillo.value = noche ? 1.45 : 1.15;
          return D_;
        })();
        // las plantas sumergidas del fondo somero (genéricas): cintas en la cara, en el delta y en el ensanche, que se mecen
        const ALG = [];
        for (let i = 0; i < 400 && ALG.length < 80; i++) {
          const s = hz(i, 60) < 0.4 ? 68 + 90 * hz(i, 61) : S_ENS0 + 22 + (S_ENS1 - S_ENS0 - 44) * hz(i, 61);
          if (s < sa + 3 || s > sb - 3) continue;
          const zb = g(s, 0), alto = Math.min(3 + 3.5 * hz(i, 62), sup(s) - zb - 1.5);
          if (alto < 1.5) continue;
          ALG.push({ s, zb, alto, f: TAU * hz(i, 63), a: 0.6 + 0.6 * hz(i, 64), w: 0.5 + 0.35 * hz(i, 65), col: cAlga.clone().multiplyScalar(0.8 + 0.35 * hz(i, 66)) });
        }
        const ALGA = ALG.length ? (() => {
          const idx = [];
          ALG.forEach((_, a) => { for (let k = 0; k < 3; k++) { const q = a * 8 + k * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } });
          const D_ = dinamica(ALG.length * 8, idx, { desfase: 3 }, 6), l = sombra(nFr[0], nFr[1], nFr[2]);
          ALG.forEach((A, a) => { for (let k = 0; k < 8; k++) { const c = A.col.clone().multiplyScalar(l * (0.85 + 0.2 * (k >> 1) / 3)); D_.col.set([c.r, c.g, c.b], (a * 8 + k) * 3); } });
          return D_;
        })() : null;

        // ================= lo que se mueve: partículas de la corriente, flechas, la línea del nivel del mar
        const uPx = { value: 1 };
        const mkPts = (n, color, orden) => {
          const g_ = new THREE.BufferGeometry();
          g_.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
          g_.setAttribute("aS", new THREE.BufferAttribute(new Float32Array(n), 1)); g_.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(n), 1));
          const mat = new THREE.ShaderMaterial({ uniforms: { uPx, cA: { value: color.clone() } }, transparent: true, depthWrite: false,
            vertexShader: "uniform float uPx; attribute float aS, aA; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.003 ? clamp(aS * uPx / max(1e-3, -mv.z), 1.5, 30.0) : 0.0; vA = aA; }",
            fragmentShader: sRGB + "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = vA * (1.0 - smoothstep(0.5, 1.0, r)); if (a < 0.01) discard; gl_FragColor = vec4(srgb(cA), a); }" });
          const m = new THREE.Points(g_, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); return g_;
        };
        // la corriente de la capa dulce: el tiempo de viaje por s (rápida en lo angosto, lenta en el lago)
        const TT = [0], SS = [sa];
        for (let s = sa; s < sb; s += 2) { const vel = 24 * clamp(14 / W(s + 1), 0.1, 1.3); TT.push(TT[TT.length - 1] + 2 / vel); SS.push(s + 2); }
        const TTOT = TT[TT.length - 1];
        const sDeT = (tau) => { let lo = 0, hi = TT.length - 1; while (hi - lo > 1) { const mi = (lo + hi) >> 1; if (TT[mi] <= tau) lo = mi; else hi = mi; } const f = (tau - TT[lo]) / ((TT[hi] - TT[lo]) || 1); return SS[lo] + (SS[hi] - SS[lo]) * f; };
        const NPF = Math.round(260 * LEN / 1000), NPW = Math.round(90 * LEN / 1000);
        const PF = Array.from({ length: NPF }, (_, i) => ({ t0: hz(i, 70) * TTOT, df: 0.12 + 0.76 * hz(i, 71), s: 1.1 + 0.7 * hz(i, 72) }));
        const PW = Array.from({ length: NPW }, (_, i) => ({ fw: 0.06 + 0.94 * hz(i, 73), dz: 0.2 + 0.6 * hz(i, 74), f: TAU * hz(i, 75), s: 1.0 + 0.6 * hz(i, 76) }));
        const gPF = NPF ? mkPts(NPF, cPart, 9) : null, gPW = NPW ? mkPts(NPW, cPartS, 9) : null;
        // las flechas de la corriente, en la capa dulce, hacia el mar
        const NA = Math.max(2, Math.round(LEN / 170));
        const gA = new THREE.BufferGeometry();
        gA.setAttribute("position", new THREE.BufferAttribute(new Float32Array(NA * 9 * 3), 3));
        gA.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(NA * 9), 1));
        const mA = new THREE.ShaderMaterial({ uniforms: { cA: { value: cFlecha.clone() }, uK: { value: noche ? 0.8 : 0.9 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
          vertexShader: "attribute float aA; varying float vA; void main(){ vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader: sRGB + "uniform vec3 cA; uniform float uK; varying float vA; void main(){ if (vA < 0.01) discard; gl_FragColor = vec4(srgb(cA), vA * uK); }" });
        { const m = new THREE.Mesh(gA, mA); m.frustumCulled = false; m.renderOrder = 10; scene.add(m); }
        // la línea del nivel del mar: rayas a z = 0 en la cara, que se dibujan del mar hacia el lago (aS = s de cada raya)
        const NIV = (() => {
          const pos = [], as = [], idx = [];
          for (let s = sb - 2; s > sa + 1; s -= 11) {
            const s1 = Math.max(sa + 1, s - 6.5), q = pos.length / 3;
            for (const [ss, zz] of [[s, -0.45], [s1, -0.45], [s1, 0.45], [s, 0.45]]) { pos.push(...E(ss, -0.3, zz)); as.push(s); }
            idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
          const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
          geo.setAttribute("aS", new THREE.BufferAttribute(new Float32Array(as), 1)); geo.setIndex(idx);
          const mat = new THREE.ShaderMaterial({ uniforms: { cA: { value: cNivel.clone() }, uCorte: { value: 1e9 }, uK: { value: noche ? 0.95 : 0.9 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
            vertexShader: "attribute float aS; varying float vS; void main(){ vS = aS; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uCorte, uK; varying float vS; void main(){ if (vS < uCorte) discard; gl_FragColor = vec4(srgb(cA), uK); }" });
          const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = 11; scene.add(m);
          return mat;
        })();

        // ================= b2: la vida del delta y de la orilla del lago (la boca del río con su corriente, los manchones
        // flotantes, las aves posadas y el borde del agua). Todo genérico: ninguna especie, ningún número
        const AVES = clamp(Math.round(p.aves_delta === undefined ? 12 : +p.aves_delta), 0, 24);
        const FLOT = clamp(p.flotantes === undefined ? 0.6 : +p.flotantes, 0, 1);
        const L3 = (du, dv, dz) => [(du * ux - dv * uy) * M, dz * M, -(du * uy + dv * ux) * M];
        const agua = (s, v, m) => s > sa + 3 && s < sb - 3 && v > 2 && v < WV - 2 && g(s, v) < sup(s) - (m || 0.8);
        // las entradas del río al lago: el cauce principal (junto a la cara) y los canales del delta que llegan al agua abierta
        const BOCAS = [];
        for (const c of [{ vp: (s) => Math.min(6 + 0.5 * rioExtra(s, ex.cau), W(s) * 0.5), s0: 20 - 150 * ex.cau, rio: true }, ...[0, 1, 2].map((k) => ({ vp: (s) => vcanal(s, k, ph), s0: 70 }))]) {
          let sm = null;
          for (let s = 110; s < 240; s += 1) { const v = c.vp(s); if (v > 0 && v < WV - 30 && W(s) > v + 25 && (!c.rio || W(s) > rioW(s) + 12) && g(s, v) < sup(s) - 0.8) { sm = s; break; } }
          if (sm === null || sm < sa + 12 || sm > sb - 60) continue;
          const v1 = c.vp(sm), v0 = c.vp(sm - 4), dd = [4, v1 - v0 + 1.2], dl = Math.hypot(dd[0], dd[1]);
          BOCAS.push({ s: sm, v: v1, d: [dd[0] / dl, dd[1] / dl], vp: c.vp, s0: Math.max(sa + 3, c.s0, sm - 95 - 150 * (c.rio ? ex.cau : 0)), main: !BOCAS.length && !!c.rio });
        }
        // la corriente que entra: partículas que bajan por el cauce y se abren en abanico en el lago, frenando
        const CORR = [];
        BOCAS.forEach((b, nb) => { const n = b.main ? Math.round(70 + 90 * ex.cau) : 45;
          for (let i = 0; i < n; i++) { const j = nb * 131 + i; CORR.push({ b, T: 38 + 22 * hz(j, 220), f0: hz(j, 221), a: (hz(j, 222) - 0.5) * 1.5, L: 55 + 75 * hz(j, 223), j: (hz(j, 224) - 0.5) * 6, sz: 0.8 + 0.5 * hz(j, 225) }); } });
        const gCO = CORR.length ? mkPts(CORR.length, cPart.clone().lerp(cNueva, 0.3).multiplyScalar(1.1), 9) : null;
        // las flechas de la entrada, planas sobre el agua, que avanzan hacia el lago
        const NB2 = BOCAS.length * 2, gB = NB2 ? new THREE.BufferGeometry() : null;
        if (gB) {
          gB.setAttribute("position", new THREE.BufferAttribute(new Float32Array(NB2 * 9 * 3), 3));
          gB.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(NB2 * 9), 1));
          const m = new THREE.Mesh(gB, mA); m.frustumCulled = false; m.renderOrder = 10; scene.add(m);
        }
        // los manchones flotantes (plantas acuáticas genéricas en matas): frente a la entrada y junto a la orilla del lago
        const MAN = [];
        if (FLOT > 0) {
          const matF = malla.material({ desfase: 3 }); mats.push(matF);
          const NMF = Math.round(16 * FLOT);
          for (let i = 0; i < NMF * 12 && MAN.length < NMF; i++) {
            let s0, v0;
            if (i % 2 === 0 && BOCAS.length) { const b = BOCAS[i % BOCAS.length], a = (hz(i, 230) - 0.5) * 1.3, dd = 25 + 95 * hz(i, 231), ca = Math.cos(a), sn = Math.sin(a);
              s0 = b.s + (b.d[0] * ca - b.d[1] * sn) * dd; v0 = b.v + (b.d[0] * sn + b.d[1] * ca) * dd; }
            else { s0 = 175 + 260 * hz(i, 232); v0 = W(s0) - 6 - 22 * hz(i, 233); }
            const R = 2.5 + 4.5 * hz(i, 234);
            if (!agua(s0, v0, 1.2) || !agua(s0 + R, v0, 0.6) || !agua(s0 - R, v0, 0.6) || !agua(s0, v0 + R, 0.6) || !agua(s0, v0 - R, 0.6)) continue;
            if (MAN.some((q) => Math.hypot(q.s - s0, q.v - v0) < q.R + R + 4)) continue;
            const acc = nueva(), n = Math.round(R * R * 1.5) + 5, ro = TAU * hz(i, 235);
            for (let q = 0; q < n; q++) {
              const a = TAU * hz(i * 97 + q, 236), rr = Math.sqrt(hz(i * 97 + q, 237)), du = Math.cos(a) * rr * R, dv = Math.sin(a) * rr * R * 0.7;
              const du2 = du * Math.cos(ro) - dv * Math.sin(ro), dv2 = du * Math.sin(ro) + dv * Math.cos(ro), r0 = 0.45 + 0.45 * hz(i * 97 + q, 238);
              const col = cMancha.clone().lerp(cMancha2, hz(i * 97 + q, 239) * 0.7).multiplyScalar(0.82 + 0.3 * hz(i * 97 + q, 240));
              solido(acc, ico, L3(du2, dv2, 0.12 + 0.12 * hz(i * 97 + q, 241)), r0, 0.18 + 0.1 * (1 - rr), r0 * 0.9, a, col);
            }
            const m = new THREE.Mesh(malla.geometria(acc), matF); m.frustumCulled = false; m.renderOrder = 8; scene.add(m);
            MAN.push({ m, s: s0, v: v0, R, f: TAU * hz(i, 242), w: 0.03 + 0.03 * hz(i, 243) });
          }
        }
        // b4: con cauce_entrada, manchones flotantes también a los lados del cauce (contra la orilla y junto a la cara)
        if (FLOT > 0 && ex.cau > 0) {
          const matC = malla.material({ desfase: 3 }); mats.push(matC);
          const NMC = Math.round(12 * FLOT * ex.cau), s0c = sa + 8, s1c = Math.min(sb - 8, S_LAGO0 - 6);
          for (let i = 0, n0 = MAN.length; i < NMC * 14 && MAN.length - n0 < NMC && s1c > s0c + 20; i++) {
            const s0 = s0c + (s1c - s0c) * hz(i, 330), wr = rioW(s0), R = 2.2 + 3.2 * hz(i, 331);
            const v0 = hz(i, 332) < 0.7 ? wr - R - 1.5 - 4 * hz(i, 333) : R + 3 + 3 * hz(i, 333);
            if (!agua(s0, v0, 1.2) || !agua(s0 + R, v0, 0.6) || !agua(s0 - R, v0, 0.6) || !agua(s0, v0 + R, 0.6) || !agua(s0, v0 - R, 0.6)) continue;
            if (MAN.some((q) => Math.hypot(q.s - s0, q.v - v0) < q.R + R + 6)) continue;
            const acc = nueva(), n = Math.round(R * R * 1.5) + 5, ro = TAU * hz(i, 334);
            for (let q = 0; q < n; q++) {
              const a = TAU * hz(i * 89 + q, 335), rr = Math.sqrt(hz(i * 89 + q, 336)), du = Math.cos(a) * rr * R * 1.3, dv = Math.sin(a) * rr * R * 0.6;
              const du2 = du * Math.cos(ro * 0.2) - dv * Math.sin(ro * 0.2), dv2 = du * Math.sin(ro * 0.2) + dv * Math.cos(ro * 0.2), r0 = 0.45 + 0.45 * hz(i * 89 + q, 337);
              const col = cMancha.clone().lerp(cMancha2, hz(i * 89 + q, 338) * 0.7).multiplyScalar(0.82 + 0.3 * hz(i * 89 + q, 339));
              solido(acc, ico, L3(du2, dv2, 0.12 + 0.12 * hz(i * 89 + q, 340)), r0, 0.18 + 0.1 * (1 - rr), r0 * 0.9, a, col);
            }
            const m = new THREE.Mesh(malla.geometria(acc), matC); m.frustumCulled = false; m.renderOrder = 8; scene.add(m);
            MAN.push({ m, s: s0, v: v0, R, f: TAU * hz(i, 341), w: 0.03 + 0.03 * hz(i, 342) });
          }
        }
        // b4: las rayas de la corriente del cauce (cauce_entrada): trazos claros y finos sobre el agua que bajan por todo
        // el cauce y se abren en abanico al entrar al lago, frenando y apagándose (más visibles con fluir)
        let RAY = null;
        if (ex.cau > 0) {
          const sS = sa + 4, sE = Math.min(sb - 6, S_LAGO0 + 70 + 40 * ex.cau), NRY = Math.round((60 + 80 * ex.cau) * (sE - sS) / 600);
          const R_ = Array.from({ length: NRY }, (_, i) => ({ fv: 0.12 + 0.78 * hz(i, 350), f0: hz(i, 351), vel: 7 + 4 * hz(i, 352), L: 9 + 9 * hz(i, 353), w: 0.7 + 0.5 * hz(i, 354) }));
          const idx = []; for (let i = 0; i < NRY; i++) { const q = i * 4; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
          const geo = new THREE.BufferGeometry();
          geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(NRY * 4 * 3), 3));
          geo.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(NRY * 4), 1)); geo.setIndex(idx);
          const mat = new THREE.ShaderMaterial({ uniforms: { cA: { value: cRaya.clone() }, uK: { value: noche ? 0.75 : 0.9 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
            vertexShader: "attribute float aA; varying float vA; void main(){ vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uK; varying float vA; void main(){ if (vA < 0.01) discard; gl_FragColor = vec4(srgb(cA), vA * uK); }" });
          const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = 10; scene.add(m);
          // el carril de una raya: dentro del cauce, a una fracción de su ancho; en el lago, se abre (las de afuera, más)
          const carril = (q, x) => x <= S_LAGO0 ? Math.max(1.5, q.fv * rioW(x)) : q.fv * rioW(S_LAGO0) + (x - S_LAGO0) * (0.15 + 0.75 * (q.fv - 0.12));
          RAY = { geo, R_, sS, sE, carril, N: NRY };
        }
        // las aves posadas (zancudas claras genéricas): en el lodo del delta y de la orilla, picoteando; y en las copas
        const AV = [];
        if (AVES > 0) {
          const matA = malla.material({}); mats.push(matA);
          const cue = nueva(), cab = nueva(), V3_ = (x, y, z) => [x * M, y * M, z * M];
          solido(cue, ico, V3_(0, 0.64, 0), 0.25, 0.13, 0.14, 0, cAve);
          vara(cue, V3_(-0.18, 0.66, 0), V3_(-0.42, 0.6, 0), 0.08, cAve);
          for (const sd of [1, -1]) { vara(cue, V3_(0.02, 0.6, sd * 0.05), V3_(0.03, 0.3, sd * 0.06), 0.035, cPata); vara(cue, V3_(0.03, 0.3, sd * 0.06), V3_(0.0, 0.0, sd * 0.07), 0.03, cPata); }
          vara(cab, V3_(0.17, 0.7, 0), V3_(0.27, 0.88, 0), 0.08, cAve); vara(cab, V3_(0.27, 0.88, 0), V3_(0.21, 1.02, 0), 0.07, cAve);
          solido(cab, ico, V3_(0.24, 1.06, 0), 0.075, 0.055, 0.06, 0, cAve);
          vara(cab, V3_(0.29, 1.06, 0), V3_(0.48, 1.02, 0), 0.03, cPico);
          const gCu = malla.geometria(cue), gCa = malla.geometria(cab);
          const sitios = [], NPO = Math.round(AVES * 0.35), NLO = AVES - NPO;
          // dónde el agua toca la orilla del fondo (sin crecida), y las orillas de los canales del delta
          const orillaV0 = (s) => { const zt = sup(s), w0 = W(s); let lo = Math.max(0.5, w0 - 3), hi = Math.min(VB - 1, w0 + 45);
            if (w0 >= WV - 4 || g(s, lo) >= zt || g(s, hi) < zt) return -1;
            for (let it = 0; it < 14; it++) { const mi = (lo + hi) / 2; if (g(s, mi) < zt) lo = mi; else hi = mi; } return hi; };
          for (let i = 0; i < 1600 && sitios.length < NLO; i++) {
            let s, v;
            if (i % 2 === 0) { s = 130 + 130 * hz(i, 250); const vs = orillaV0(s); if (vs < 0) continue; v = vs + 0.4 + 1.4 * hz(i, 251); }
            else { s = 85 + 105 * hz(i, 250); const k = hz(i, 257) < 0.5 ? 0 : 1; v = vcanal(s, k, ph) + (hz(i, 251) < 0.5 ? -1 : 1) * (3.4 + 0.8 * hz(i, 258)); }
            if (s < sa + 6 || s > sb - 6 || v < 2 || v > WV - 3) continue;
            const z = g(s, v), zs = sup(s);
            if (z < zs - 0.45 || z > zs + 0.9) continue;
            if (sitios.some((q) => Math.hypot(q.s - s, q.v - v) < 6)) continue;
            sitios.push({ s, v, z: null, i });
          }
          const cs = copas.filter((q) => q.s > Math.max(sa + 6, 60) && q.s < Math.min(sb - 6, 210));
          for (let i = 0; i < 400 && cs.length && sitios.length < AVES; i++) {
            const q = cs[Math.floor(hz(i, 252) * cs.length) % cs.length];
            if (sitios.some((o) => Math.hypot(o.s - q.s, o.v - q.v) < 12)) continue;
            // una colonia: de 1 a 3 aves en la misma copa, separadas (blancas sobre el verde: se leen de lejos)
            const nc = Math.min(AVES - sitios.length, 1 + Math.floor(3 * hz(i, 259)));
            for (let c = 0; c < nc; c++) { const a = TAU * (c / 3 + hz(i, 260)), rr = c ? 1.8 : 0;
              sitios.push({ s: q.s + Math.cos(a) * rr, v: q.v + Math.sin(a) * rr, z: q.z - 0.3 * (c ? 1 : 0), i: 500 + i * 3 + c }); }
          }
          sitios.forEach((o) => {
            const G = new THREE.Group(); scene.add(G);
            const mb = new THREE.Mesh(gCu, matA); mb.frustumCulled = false; mb.renderOrder = 9; G.add(mb);
            const mn = new THREE.Mesh(gCa, matA); mn.frustumCulled = false; mn.renderOrder = 9; G.add(mn);
            G.scale.setScalar(3 * (0.9 + 0.2 * hz(o.i, 253)));
            AV.push({ ...o, G, mn, rot: TAU * hz(o.i, 254), ph: 20 * hz(o.i, 255), ciclo: 7 + 5 * hz(o.i, 256), esc: G.scale.x });
          });
        }
        // el borde del agua: una franja clara que tiembla donde el agua toca la orilla (sube con la crecida)
        let BOR = null;
        { const Cn = Math.ceil(LEN / 2.5) + 1, idx = [];
          for (let j = 0; j + 1 < Cn; j++) { const a = j, b = j + 1, c = Cn + j, d = c + 1; idx.push(a, c, b, b, c, d); }
          const geo = new THREE.BufferGeometry();
          geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(2 * Cn * 3), 3));
          geo.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(2 * Cn), 1)); geo.setIndex(idx);
          const mat = new THREE.ShaderMaterial({ uniforms: { cA: { value: cEspuma.clone() }, uK: { value: noche ? 0.7 : 0.8 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
            vertexShader: "attribute float aA; varying float vA; void main(){ vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uK; varying float vA; void main(){ if (vA < 0.01) discard; gl_FragColor = vec4(srgb(cA), vA * uK); }" });
          const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = 8; scene.add(m);
          BOR = { geo, Cn, sv: new Float32Array(Cn), cB: null }; }
        const VIDA = { BOCAS, CORR, gCO, gB, NB2, MAN, AV, BOR, RAY };

        const st = { id: p.id, K, M, E, W2, g, ph, VIDA, noche, sa, sb, LEN, sa0, LEN0, VB, ex, mats, uPx, SUP, AG, HALO, ALG, ALGA, PF, PW, gPF, gPW, NA, gA, NIV, mHojas, sDeT, TTOT,
          cc: { sal: cSal, salobre: cSalobre, dulce: cDulce, nueva: cNueva },
          par: { cuna: clamp(p.cuna, 0, 1), crecida: clamp(p.crecida, 0, 1), fluir: clamp(p.fluir, 0, 1), renovar: clamp(p.renovar, 0, 1), nivel: clamp(p.nivel, 0, 1) },
          cuadro: null };
        // el estado del cuadro (lo que la pieza publica para sus eventos): las fases leídas y dónde está la punta de la cuña
        st.estado = () => st.cuadro;
        MAQ.ESTUARIOCORTE.piezas[p.id] = st;
        return st;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo && m !== s.HALO.mat) m.uniforms.uBrillo.value = 1 + 0.3 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        // ---- las fases (la fase manda; sin evento, el parámetro)
        const lee = (nm) => (ctx.faseEscrita(s.id, nm) ? clamp(ctx.fase(s.id, nm), 0, 1) : s.par[nm]);
        const cuna = lee("cuna"), crecida = lee("crecida"), fluir = lee("fluir"), renovar = lee("renovar"), nivel = lee("nivel");
        const sp = sPunta(cuna, crecida), flujo = clamp(fluir + 0.5 * crecida, 0, 1);
        s.cuadro = { t, cuna, crecida, fluir, renovar, nivel, s_punta: sp };
        const zTop = (x) => sup(x) + subida(x, crecida);
        const sR = (S_LAGO0 - 30) + (S_SALIDA + 20 - (S_LAGO0 - 30)) * renovar;
        // ---- la superficie
        { const P = s.SUP.pos;
          s.SUP.pts.forEach(([x, v], i) => { const Q = s.E(x, v, zTop(x) + 0.12 * Math.sin(x / 9 + v / 13 - 1.3 * t)); P[i * 3] = Q[0]; P[i * 3 + 1] = Q[1]; P[i * 3 + 2] = Q[2]; });
          s.SUP.geo.attributes.position.needsUpdate = true; }
        if (s.mHojas) s.mHojas.position.y = 4 * crecida * s.M;
        // ---- las caras de agua: cuña y capa dulce
        const kTip = (x) => 1 - liso(sp, sp + 0.25 * (S_BOCA - sp) + 10, x);
        const zI = new Map(), cSalC = s.cc.sal, cSalobreC = s.cc.salobre, cDulceC = s.cc.dulce, cNuevaC = s.cc.nueva;
        for (const F of s.AG) {
          const { pts, Cn, zg, pos, col, l, out } = F;
          for (let j = 0; j < Cn; j++) {
            const [x, v] = pts[j], z0 = zg[j], zt = Math.max(z0, zTop(x));
            let zi = interfaz(x, sp, s.ph, crecida, t); zi = zi === null ? z0 : Math.min(zt, Math.max(z0, zi));
            if (F === s.AG[0]) zI.set(j, zi);
            const xx = x + out[0], vv = v + out[1];
            const kt = x < S_BOCA ? kTip(x) : 0, ren = renovar > 0 && x < S_SALIDA + 30 ? 0.7 * (1 - liso(sR - 40, sR, x)) : 0;
            for (let k = 0; k < RR; k++) {
              const sal = k < RW, f = sal ? k / (RW - 1) : (k - RW) / (RF - 1), z = sal ? z0 + (zi - z0) * f : zi + (zt - zi) * f;
              const Q = s.E(xx, vv, z), o = (k * Cn + j) * 3;
              pos[o] = Q[0]; pos[o + 1] = Q[1]; pos[o + 2] = Q[2];
              let r, gg, bb;
              if (sal) { const m = (0.76 + 0.24 * f) * l; r = cSalC.r + (cSalobreC.r - cSalC.r) * kt; gg = cSalC.g + (cSalobreC.g - cSalC.g) * kt; bb = cSalC.b + (cSalobreC.b - cSalC.b) * kt; r *= m; gg *= m; bb *= m; }
              else { const m = (0.84 + 0.16 * f) * l; r = cDulceC.r + (cNuevaC.r - cDulceC.r) * ren; gg = cDulceC.g + (cNuevaC.g - cDulceC.g) * ren; bb = cDulceC.b + (cNuevaC.b - cDulceC.b) * ren; r *= m; gg *= m; bb *= m; }
              col[o] = r; col[o + 1] = gg; col[o + 2] = bb;
            }
          }
          F.geo.attributes.position.needsUpdate = true; F.geo.attributes.color.needsUpdate = true;
        }
        // ---- la haloclina (en la cara del frente, donde hay cuña)
        { const FR = s.AG[0], P = s.HALO.pos, Cn = FR.Cn;
          for (let j = 0; j < Cn; j++) {
            const x = FR.pts[j][0], zi = zI.get(j), hay = zi > FR.zg[j] + 0.25, h = hay ? 0.55 * Math.min(1, (zi - FR.zg[j]) / 1.5) : 0;
            const A = s.E(x, -0.32, zi + h), B = s.E(x, -0.32, zi - h);
            P.set(A, j * 3); P.set(B, (Cn + j) * 3);
          }
          s.HALO.geo.attributes.position.needsUpdate = true; }
        // ---- las plantas sumergidas
        if (s.ALGA) {
          const P = s.ALGA.pos;
          s.ALG.forEach((A, a) => {
            for (let k = 0; k < 4; k++) {
              const f = k / 3, dx = A.a * Math.pow(f, 1.5) * Math.sin(1.1 * t + A.f + f * 1.4), z = A.zb + A.alto * f - 0.3, w = A.w * (1 - 0.6 * f);
              P.set(s.E(A.s + dx - w / 2, -0.22, z), (a * 8 + k * 2) * 3); P.set(s.E(A.s + dx + w / 2, -0.22, z), (a * 8 + k * 2 + 1) * 3);
            }
          });
          s.ALGA.geo.attributes.position.needsUpdate = true;
        }
        // ---- la corriente: partículas en la capa dulce (al mar) y casi quietas en la cuña
        if (s.gPF) {
          const P = s.gPF.attributes.position.array, S = s.gPF.attributes.aS.array, A = s.gPF.attributes.aA.array;
          s.PF.forEach((q, i) => {
            const tau = ((q.t0 + t) % s.TTOT + s.TTOT) % s.TTOT, x = s.sDeT(tau), zt = zTop(x), z0 = s.g(x, 0);
            let zi = interfaz(x, sp, s.ph, crecida, t); zi = zi === null ? z0 : Math.max(z0, zi);
            const z = zt - q.df * Math.min(zt - zi, HF + 2) - 0.3;
            P.set(s.E(x, -0.5, z), i * 3); S[i] = q.s * s.M;
            A[i] = (0.25 + 0.6 * flujo) * liso(s.sa, s.sa + 12, x) * (1 - liso(s.sb - 12, s.sb, x)) * (zt - zi > 1.2 ? 1 : 0);
          });
          s.gPF.attributes.position.needsUpdate = true; s.gPF.attributes.aS.needsUpdate = true; s.gPF.attributes.aA.needsUpdate = true;
        }
        if (s.gPW) {
          const P = s.gPW.attributes.position.array, S = s.gPW.attributes.aS.array, A = s.gPW.attributes.aA.array, sEnd = Math.min(s.sb - 4, ST - 4);
          s.PW.forEach((q, i) => {
            const x = sp + 4 + (sEnd - sp - 4) * q.fw + 1.6 * Math.sin(0.35 * t + q.f), z0 = s.g(x, 0), zi0 = interfaz(x, sp, s.ph, crecida, t);
            const zi = zi0 === null ? z0 : Math.max(z0, zi0), z = z0 + (zi - z0) * q.dz;
            P.set(s.E(x, -0.5, z), i * 3); S[i] = q.s * s.M;
            A[i] = (x > s.sa + 2 && x < s.sb - 2 && zi - z0 > 2) ? 0.55 : 0;
          });
          s.gPW.attributes.position.needsUpdate = true; s.gPW.attributes.aS.needsUpdate = true; s.gPW.attributes.aA.needsUpdate = true;
        }
        // ---- las flechas de la corriente
        { const P = s.gA.attributes.position.array, A = s.gA.attributes.aA.array, span = s.LEN - 50;
          for (let a = 0; a < s.NA; a++) {
            const q = ((a / s.NA + t * (10 + 10 * flujo) / span) % 1 + 1) % 1, x = s.sa + 25 + span * q, zc = zTop(x) - HF * 0.42;
            const al = flujo * Math.pow(Math.sin(Math.PI * q), 0.6), L_ = 1 + 0.3 * flujo;
            const at = (dx, dz) => s.E(x + dx * L_, -0.7, zc + dz);
            const pts = [at(-12, -1.1), at(3, -1.1), at(3, 1.1), at(-12, -1.1), at(3, 1.1), at(-12, 1.1), at(3, -3.2), at(11, 0), at(3, 3.2)];
            pts.forEach((w, j) => { P.set(w, (a * 9 + j) * 3); A[a * 9 + j] = al; });
          }
          s.gA.attributes.position.needsUpdate = true; s.gA.attributes.aA.needsUpdate = true; }
        // ---- b2: la vida de la orilla (todo de t y de las fases del cuadro)
        const VI = s.VIDA, Wx = (x) => ancho(x, s.ph, s.ex.cau), fr = (x) => x - Math.floor(x);
        // la corriente que entra por la boca del río y se abre en el lago
        if (VI.gCO) {
          const P = VI.gCO.attributes.position.array, S = VI.gCO.attributes.aS.array, A = VI.gCO.attributes.aA.array;
          VI.CORR.forEach((q, i) => {
            const b = q.b, u = fr(t / q.T + q.f0);
            let x, v, al;
            if (u < 0.4) { const w = u / 0.4; x = b.s0 + (b.s - b.s0) * w; v = b.vp(x) + (b.main ? 0.35 + 2.2 * s.ex.cau : 0.35) * q.j; al = liso(0, 0.12, w); }
            else { const w = (u - 0.4) / 0.6, dd = q.L * (1 - Math.pow(1 - w, 2)), a = q.a * Math.sqrt(w), ca = Math.cos(a), sn = Math.sin(a);
              const dx = b.d[0] * ca - b.d[1] * sn, dv = b.d[0] * sn + b.d[1] * ca;
              x = b.s + dx * dd - dv * q.j; v = b.v + dv * dd + dx * q.j; al = 1 - liso(0.55, 1, w); }
            const zt = zTop(x), seco = s.g(x, v) > zt - 0.25 || x < s.sa + 2 || x > s.sb - 2 || v < 0.6 || v > WV - 1;
            P.set(s.E(x, v, zt + 0.22), i * 3); S[i] = q.sz * s.M; A[i] = seco ? 0 : (0.3 + 0.6 * flujo) * al * (s.noche ? 0.6 : 1);
          });
          VI.gCO.attributes.position.needsUpdate = true; VI.gCO.attributes.aS.needsUpdate = true; VI.gCO.attributes.aA.needsUpdate = true;
        }
        if (VI.gB) {
          const P = VI.gB.attributes.position.array, A = VI.gB.attributes.aA.array;
          VI.BOCAS.forEach((b, nb) => {
            for (let k = 0; k < 2; k++) {
              const a = nb * 2 + k, q = fr(t / 8 + k / 2 + 0.31 * nb), dd = -6 + 70 * q, L_ = b.main ? 1.5 : 1.15;
              const ox = b.s + b.d[0] * dd, ov = b.v + b.d[1] * dd, zt = zTop(ox) + 0.3;
              const at = (dx, dy) => s.E(ox + (b.d[0] * dx - b.d[1] * dy) * L_, ov + (b.d[1] * dx + b.d[0] * dy) * L_, zt);
              const al = flujo * Math.pow(Math.sin(Math.PI * q), 0.7) * (s.g(ox, ov) < zt - 0.6 ? 1 : 0);
              [at(-10, -1.1), at(2, -1.1), at(2, 1.1), at(-10, -1.1), at(2, 1.1), at(-10, 1.1), at(2, -3), at(9, 0), at(2, 3)].forEach((w, j) => { P.set(w, (a * 9 + j) * 3); A[a * 9 + j] = al; });
            }
          });
          VI.gB.attributes.position.needsUpdate = true; VI.gB.attributes.aA.needsUpdate = true;
        }
        // b4: las rayas del cauce: bajan por el cauce y se abren en el lago (de t: posición = función de t y su semilla)
        if (VI.RAY) {
          const R = VI.RAY, P = R.geo.attributes.position.array, A = R.geo.attributes.aA.array, span = R.sE - R.sS;
          R.R_.forEach((q, i) => {
            const u = fr(t * q.vel / span + q.f0), x = R.sS + span * u, xt = Math.max(R.sS, x - q.L * (1 - 0.35 * liso(S_LAGO0, R.sE, x)));
            const v = R.carril(q, x), vt = R.carril(q, xt), zt = zTop(x) + 0.28, ztt = zTop(xt) + 0.28;
            let ds = x - xt, dv = v - vt; const ln = Math.hypot(ds, dv) || 1; ds /= ln; dv /= ln;
            const w = q.w, wt = 0.3 * q.w;
            const seco = s.g(x, v) > zTop(x) - 0.3 || s.g(xt, vt) > zTop(xt) - 0.3 || v > WV - 2 || vt < 0.8;
            const al = seco ? 0 : (0.25 + 0.75 * flujo) * liso(0, 0.06, u) * (1 - liso(0.82, 1, u)) * (1 - 0.55 * liso(S_LAGO0 + 10, R.sE, x));
            P.set(s.E(xt + dv * wt, vt - ds * wt, ztt), i * 12); P.set(s.E(xt - dv * wt, vt + ds * wt, ztt), i * 12 + 3);
            P.set(s.E(x + dv * w, v - ds * w, zt), i * 12 + 6); P.set(s.E(x - dv * w, v + ds * w, zt), i * 12 + 9);
            A[i * 4] = al * 0.35; A[i * 4 + 1] = al * 0.35; A[i * 4 + 2] = al; A[i * 4 + 3] = al;
          });
          R.geo.attributes.position.needsUpdate = true; R.geo.attributes.aA.needsUpdate = true;
        }
        // los manchones flotantes: se mecen y derivan apenas; suben con la crecida
        for (const Mf of VI.MAN) {
          const x = Mf.s + 1.6 * Math.sin(Mf.w * t + Mf.f), v = Mf.v + 1.1 * Math.cos(0.8 * Mf.w * t + 1.7 * Mf.f);
          const Q = s.E(x, v, zTop(x) + 0.04 * Math.sin(0.9 * t + Mf.f));
          Mf.m.position.set(Q[0], Q[1], Q[2]); Mf.m.rotation.set(0, 0.06 * Math.sin(0.5 * Mf.w * t + Mf.f), 0);
        }
        // las aves: en el lodo picotean (el cuello baja y sube); en las copas, giran la cabeza
        for (const Av of VI.AV) {
          const enCopa = Av.z !== null, zb = enCopa ? Av.z - 0.45 * Av.esc : Math.max(s.g(Av.s, Av.v), zTop(Av.s)) - 0.05;
          const Q = s.E(Av.s, Av.v, zb); Av.G.position.set(Q[0], Q[1], Q[2]);
          Av.G.rotation.set(0, Av.rot + (enCopa ? 0.5 : 0.2) * Math.sin(0.13 * t + Av.ph), 0);
          const c = fr((t + Av.ph) / Av.ciclo), pica = !enCopa && c > 0.6 && c < 0.8 ? Math.sin(Math.PI * (c - 0.6) / 0.2) : 0;
          const pv = [0.17 * s.M, 0.7 * s.M], a = -1.0 * pica + 0.07 * Math.sin(1.3 * t + Av.ph), ca = Math.cos(a), sn = Math.sin(a);
          Av.mn.rotation.set(0, 0, a); Av.mn.position.set(pv[0] - (pv[0] * ca - pv[1] * sn), pv[1] - (pv[0] * sn + pv[1] * ca), 0);
        }
        // el borde del agua: dónde toca la orilla (solo cambia con la crecida) y su brillo que tiembla
        if (VI.BOR) {
          const B = VI.BOR, P = B.geo.attributes.position.array, A = B.geo.attributes.aA.array, Cn = B.Cn;
          if (B.cB !== crecida) {
            B.cB = crecida;
            for (let j = 0; j < Cn; j++) {
              const x = s.sa + s.LEN * j / (Cn - 1), zt = zTop(x), w0 = Wx(x);
              let lo = Math.max(0.5, w0 - 3), hi = Math.min(s.VB - 1, w0 + 45), vs = -1;
              if (w0 < WV - 4 && s.g(x, lo) < zt && s.g(x, hi) >= zt) { for (let it = 0; it < 14; it++) { const mi = (lo + hi) / 2; if (s.g(x, mi) < zt) lo = mi; else hi = mi; } vs = lo; }
              B.sv[j] = vs;
              const vv = vs > 0 ? vs : 0;
              P.set(s.E(x, Math.max(0.4, vv - 2.6), zt + 0.2), j * 3); P.set(s.E(x, Math.max(0.4, vv - 0.2), zt + 0.2), (Cn + j) * 3);
            }
            B.geo.attributes.position.needsUpdate = true;
          }
          for (let j = 0; j < Cn; j++) {
            const x = s.sa + s.LEN * j / (Cn - 1), ok = B.sv[j] > 0 && (j === 0 || B.sv[j - 1] > 0) && (j === Cn - 1 || B.sv[j + 1] > 0);
            const al = ok ? 0.5 + 0.3 * Math.sin(x / 5.5 - 1.5 * t + s.ph) : 0;
            A[j] = al * 0.55; A[Cn + j] = al;
          }
          B.geo.attributes.aA.needsUpdate = true;
        }
        // ---- la línea del nivel del mar: se dibuja del mar hacia el lago con `nivel`
        s.NIV.uniforms.uCorte.value = nivel <= 0.001 ? 1e9 : s.sb - (s.sb - s.sa) * nivel - 1;
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
