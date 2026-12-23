// Pieza «golfeteorilla» (ficha: golfeteorilla.json; reglas: scripts/maqueta_tipos/golfeteorilla.py): la orilla de un
// ensanche de río tropical de tierras bajas junto al mar, genérica (esquema, no a escala), sin lugar real dibujado. Centrada
// en `lugar` (la línea del agua donde nace el muelle) y orientada por `rumbo` (u: de la tierra al agua abierta; v: a su
// izquierda). Todo en METROS × `tamano`; z = altura sobre el espejo del agua (negativa hacia abajo).
// - LA ORILLA: plana e inundable; el lodo oscuro en la franja del agua; el MANGLAR bajo (mangle de 5 a 8 m con sus raíces
//   zancudas en arco y raíces que cuelgan de las ramas, `manglar`) y, detrás, la SELVA BAJA inundable (copas anchas y
//   sotobosque; nada de selva alta). Plantas emergentes, hojas de ninfea con alguna flor y matas de JACINTO flotante.
// - EL AGUA: ancha, verde oscura y somera, con su oleaje fino y destellos. En el fondo, pastos en cinta y tallos de hojas
//   chicas que se mecen, ramas hundidas y piedras.
// - EL MUELLE chico de madera sobre pilotes con el RANCHO de palma en la punta (genéricos, `muelle`), su farol y su lámpara;
//   visitantes de la biblioteca de personajes en la baranda (`en_muelle`). LANCHAS de motor genéricas, sin toldo (objeto
//   `lancha`): la de visitantes LLEGA (fase «lancha»), frena y se queda junto al muelle, lejos del manatí; las otras
//   amarradas o cruzando lejos. CAYUCOS genéricos (objeto `cayuco`, por defecto ninguno). AVES zancudas genéricas que
//   picotean en el lodo y otras que vuelan en círculo.
// - EL MANATÍ (`manatis`): voluminoso, sin aleta dorsal, gris pardo con pliegues, hocico romo, aletas delanteras y cola en
//   pala; pace junto al fondo, da la vuelta y cada tanto sube a respirar (la nariz rompe el agua: anillo y salpicadura).
//   El ritmo es ilustrativo (sin cifra). Nunca en grupo, con cría ni junto a una lancha.
// - CON CORTE (`corte` y la fase «corte»): la orilla como bloque-diagrama; la tierra y el sedimento en capas en las caras y,
//   en el agua, una VENTANA translúcida: la capa dulce de arriba en otro tono (con vetas que corren) sobre el agua salobre
//   casi quieta, con el límite nítido (`capa_dulce` y la fase «capa»); rayos de luz y partículas. SIN CORTE, la tierra, la
//   selva y el agua siguen alrededor hasta la otra orilla, baja, a lo lejos (un grupo que la fase «corte» hunde).
// - LA FASE MANDA: si un evento escribe «lancha», «corte» o «capa» (ctx.faseEscrita), vale lo escrito; si no, `llegada`,
//   `corte` y `capa_dulce`. Nada de lo que gobierna una fase se mueve antes de su evento.
// - DE NOCHE (ES.noche): la lámpara del rancho y el farol del muelle encendidos, con su halo y su reflejo en el agua; las
//   luces de las lanchas las pone su objeto.
// - LA HONDURA (`fondo_alto`, 1 = la de siempre): con menos, el sedimento de la cara se adelgaza y el agua de la ventana se
//   hace más honda (el espejo sube sobre el suelo del mundo): el agua llena el cuadro y el manatí nada a media agua, en la
//   salobre bajo la capa dulce. `manati_escala` (1–1.6) lo agranda para que se lea como el protagonista.
// Publica MAQ.GOLFETEORILLA (constantes, alto(u, v, ph, dw), hondo(fondo_alto) → {f, dw, db}, MANATI y
// piezas[id].manati(t, i) → {u, v, z}); el lugar «manati» lo sigue (tramos de golfeteorilla.py). Sin colores escritos
// (ctx.tonos, ctx.COL, ctx.lin); sin texto ni números en el 3D; seek puro (todo de t y de ctx.hash).
(function (MAQ) {
  const UL = 45, UC = 40, VB = 30, HT = 0.5, DW = 7.5, SED = 2.5, DB = DW + SED, HM = 1.15;
  const VM = 12, MU0 = -6, MU1 = 16, MW = 1.0, RU0 = 16, RU1 = 22, RV = 3.2;
  const UX = UC + 650, VX = VB + 350, UBK = UL + 260, ZH = -0.42 * DW;
  const TAU = 2 * Math.PI;
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const fase = (s) => ((s * 0.6180339887) % 1) * TAU;
  // la línea de la orilla (u) a lo largo de v: ondulada por la semilla
  const orillaU = (v, ph) => 2.2 * Math.sin(v / 9.5 + ph) + 1.1 * Math.sin(v / 4.1 + 2 * ph);
  // la tierra y el fondo (m sobre el espejo): la tierra a HT, el lodo que baja al agua y el fondo somero hasta DW. Con `dw`
  // (más hondo que DW: `fondo_alto` < 1) solo la parte de afuera baja de más, hacia la cara del corte: la orilla no cambia
  const alto = (u, v, ph, dw) => {
    const w = u - orillaU(v, ph);
    return HT - (HT + 0.35) * liso(-5, 1, w) - (0.78 * DW - 0.35) * liso(1, 16, w) - 0.22 * DW * liso(14, 30, w)
      - (dw > DW ? (dw - DW) * liso(16, 34, w) : 0)
      + 0.1 * Math.sin(u / 3.7 + ph) * Math.sin(v / 4.3 + ph) * (1 - liso(-6, -3, w))
      + 0.28 * Math.sin(u / 5.1 + ph) * Math.sin(v / 6.7 + 0.7 * ph) * liso(3, 9, w);
  };
  // `fondo_alto` (0.3–1; 1 = el de siempre): el sedimento de la cara se adelgaza y el agua de la ventana se hace más honda
  // (el espejo sube sobre el suelo del mundo), así el agua llena el cuadro de la ventana. Lo mismo en golfeteorilla.py
  const hondo = (fa) => { const f = Math.min(1, Math.max(0.3, Number.isFinite(+fa) ? +fa : 1)), dw = DW * (1 + 1.8 * (1 - f)); return { f, dw, db: dw + SED * f }; };
  // el manatí y su paso (lo mismo en golfeteorilla.py: el lugar «manati» que lo sigue)
  const MANATI = [{ u: UC - 3, vc: -11, Av: 8 }, { u: UC - 9.5, vc: -15, Av: 6 }];
  const PUB = MAQ.GOLFETEORILLA = { UL, UC, VB, HT, DW, SED, DB, HM, VM, ZH, orillaU, alto, hondo, MANATI, piezas: {} };
  const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

  MAQ.PIEZAS.golfeteorilla = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp, GLSL_COMUN, uComun } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      const sube = (c, k) => (oscuro ? c.clone().lerp(tonos.muro, 0.2).multiplyScalar(k) : c.clone());
      const ico1 = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      const ico0 = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array;

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K, ph = fase(p.semilla);
        // la hondura de esta orilla (`fondo_alto`): DW y DB de la pieza; con 1, los de siempre
        const HO = hondo(p.fondo_alto), DW = HO.dw, DB = HO.db, ESC = clamp(Number.isFinite(+p.manati_escala) ? +p.manati_escala : 1, 1, 1.6);
        // dónde nace el muelle a lo largo de la orilla (`muelle_v`; defecto, el de siempre) · el fondo bajo el corte · el límite
        const VM = Number.isFinite(+p.muelle_v) ? +p.muelle_v : PUB.VM, SEDI = (p.fondo || "sedimento") === "sedimento";
        const LIM = clamp(Number.isFinite(+p.limite_capas) ? +p.limite_capas : 0.7, 0, 1);
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const y0 = ctx.suelo(p.x, p.y);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, z) => { const [x, y] = W2(u, v); return [x, y0 + (DB + z) * M, -y]; };
        const El = (q) => E(q[0], q[1], q[2]);
        const A = (u, v) => alto(u, v, ph, DW);
        const L = (n) => lin(COL[n] || COL.secundario);
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz(((a & 4095) * 4099 + (b & 4095)) % 1000003, k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };

        // ---- los tonos (todos del estilo)
        const cAgua = tonos.agua.clone().lerp(tonos.verde, 0.5).multiplyScalar(oscuro ? 0.8 : 0.6);
        const cAguaH = C("mar_hondo", "mar").lerp(tonos.verde, 0.3).multiplyScalar(oscuro ? 0.55 : 0.45);
        const cDulce = tonos.verde.clone().lerp(C("tierra_alta", "secundario"), 0.4).lerp(tonos.arena, 0.15).multiplyScalar(oscuro ? 1.2 : 1.05);
        const cSal = C("mar_hondo", "mar").lerp(C("mar", "secundario"), 0.2).multiplyScalar(oscuro ? 0.75 : 0.5);
        const cClaro = tonos.agua.clone().lerp(L("luz"), 0.4);
        const cHojar = sube(C("tierra_media", "secundario").lerp(tonos.verde, 0.35).multiplyScalar(0.62), 1.5);
        const cPasto = tonos.campo.clone().lerp(tonos.verde, 0.5).multiplyScalar(0.8);
        const cLodo = sube(C("tierra_baja", "secundario").lerp(tonos.asfalto, 0.5).lerp(C("tierra_media", "secundario"), 0.15).multiplyScalar(0.6), 1.6);
        const cLimo = sube(C("tierra_baja", "secundario").lerp(tonos.agua, 0.3).multiplyScalar(0.7), 1.3);
        const cTierra = sube(C("tierra_media", "secundario").lerp(tonos.techo, 0.2).multiplyScalar(0.8), 1.25);
        const cTurba = sube(C("tierra_media", "secundario").lerp(tonos.asfalto, 0.55).multiplyScalar(0.6), 1.5);
        const cArcilla = sube(tonos.techo.clone().lerp(C("tierra_alta", "secundario"), 0.4).multiplyScalar(0.82), 1.25);
        const cArena = sube(tonos.arena.clone().multiplyScalar(0.88), 1.1);
        const cRoca = sube(tonos.muro.clone().lerp(tonos.asfalto, 0.5), 1.2);
        const cMangle = tonos.verde.clone().lerp(tonos.asfalto, 0.12).multiplyScalar(oscuro ? 0.85 : 0.6);
        const cMangle2 = tonos.verde.clone().lerp(tonos.campo2, 0.35).multiplyScalar(oscuro ? 0.9 : 0.7);
        const cCopa = [tonos.verde.clone().multiplyScalar(0.72), tonos.verde.clone().lerp(tonos.campo2, 0.45).multiplyScalar(0.8),
          tonos.campo.clone().lerp(tonos.verde, 0.3).multiplyScalar(0.75), tonos.verde.clone().lerp(C("tierra_media", "secundario"), 0.18).multiplyScalar(0.68)];
        const cRaiz = sube(C("tierra_alta", "secundario").lerp(tonos.asfalto, 0.45).lerp(tonos.muro, 0.15).multiplyScalar(0.7), 1.4);
        const cTronco = sube(C("tierra_alta", "secundario").lerp(tonos.asfalto, 0.35).lerp(tonos.muro, 0.2).multiplyScalar(0.75), 1.3);
        const cJunco = tonos.campo.clone().lerp(tonos.arena, 0.25).lerp(tonos.verde, 0.3);
        const cNinfa = tonos.verde.clone().lerp(tonos.agua, 0.15).multiplyScalar(0.85), cFlorB = tonos.muro.clone().lerp(L("luz"), 0.55);
        const cJacinto = tonos.verde.clone().lerp(tonos.campo, 0.4).multiplyScalar(0.95), cFlorJ = tonos.secundario.clone().lerp(L("luz"), 0.45);
        const cPlanta = tonos.verde.clone().lerp(tonos.agua, 0.3).multiplyScalar(0.72), cPlanta2 = tonos.campo2.clone().lerp(tonos.agua, 0.25).multiplyScalar(0.8);
        const cMadera = sube(C("tierra_alta", "secundario").lerp(C("tierra_media", "secundario"), 0.5).multiplyScalar(oscuro ? 0.75 : 0.85), 1.2);
        const cMaderaO = cMadera.clone().multiplyScalar(0.68), cMaderaC = cMadera.clone().lerp(tonos.arena, 0.3);
        const cPaja = sube(tonos.arena.clone().lerp(C("tierra_alta", "secundario"), 0.45).multiplyScalar(0.92), 1.15), cPajaO = cPaja.clone().multiplyScalar(0.72);
        const cManati = sube(C("tierra_media", "secundario").lerp(tonos.asfalto, 0.45).lerp(tonos.muro, 0.22).multiplyScalar(0.62), 1.7);
        const cManatiV = cManati.clone().lerp(tonos.muro, 0.3), cManatiA = cManati.clone().lerp(tonos.verde, 0.3), cOjo = tonos.asfalto.clone().multiplyScalar(0.35);
        const cAve = tonos.muro.clone().lerp(L("luz"), 0.6), cAveO = tonos.asfalto.clone().lerp(tonos.linea, 0.15).multiplyScalar(oscuro ? 0.9 : 0.4), cPico = tonos.medio.clone().lerp(tonos.arena, 0.4);
        const cLuz = L("luces"), cApagado = tonos.muro.clone().lerp(tonos.asfalto, 0.3);
        // el sedimento del fondo (fondo «sedimento»): limo gris oliva en láminas, con arena fina y capas oscuras de materia vegetal
        const cLimoS = sube(C("tierra_baja", "secundario").lerp(tonos.muro, 0.25).lerp(tonos.asfalto, 0.2).lerp(tonos.verde, 0.05).multiplyScalar(0.66), 1.35);
        const cArenaS = sube(tonos.arena.clone().lerp(cLimoS, 0.45).multiplyScalar(0.86), 1.1);
        const cOrgS = sube(C("tierra_media", "secundario").lerp(tonos.asfalto, 0.6).multiplyScalar(0.5), 1.6);

        // ---- los acumuladores (bloque y alrededor): fijo · vivo (se mece: aF fase, aA amplitudes) · luz
        const nuevaV = () => ({ pos: [], col: [], idx: [], f: [], a: [] });
        const fijo = nuevaV(), vivo = nuevaV(), luzA = { pos: [], col: [], idx: [] };
        const xFijo = nuevaV(), xVivo = nuevaV();
        const push = (acc, P, c, l, f = 0, ax = 0, ay = 0) => { acc.pos.push(P[0], P[1], P[2]); acc.col.push(c.r * l, c.g * l, c.b * l); if (acc.f) { acc.f.push(f); acc.a.push(ax, ay); } return acc.pos.length / 3 - 1; };
        const normal = (P) => {
          const a = P[0], b = P[1], c = P[2], e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
          const nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0], n = Math.hypot(nx, ny, nz) || 1;
          return [nx / n, ny / n, nz / n];
        };
        // un polígono convexo ya en la escena (abanico) con su luz; `ref`: de dónde se aleja la normal (sin ref: hacia arriba)
        const poly = (acc, P, col, ref, f = 0, ax = 0, ays = 0) => {
          let n = normal(P);
          if (ref) { let cx = 0, cy = 0, cz = 0; for (const q of P) { cx += q[0]; cy += q[1]; cz += q[2]; }
            const k = P.length; if (n[0] * (cx / k - ref[0]) + n[1] * (cy / k - ref[1]) + n[2] * (cz / k - ref[2]) < 0) n = n.map((x) => -x); }
          else if (n[1] < 0) n = n.map((x) => -x);
          const l = sombra(n[0], n[1], n[2]), q0 = acc.pos.length / 3;
          P.forEach((q, j) => push(acc, q, col, l, f, ax, Array.isArray(ays) ? ays[j] : ays));
          for (let j = 1; j + 1 < P.length; j++) acc.idx.push(q0, q0 + j, q0 + j + 1);
        };
        // un tubo de A a B (en la escena), radios r0 → r1 (unidades de la escena), n lados
        const tubo = (acc, Aq, Bq, r0, r1, n, col, f = 0, ax = 0, ay0 = 0, ay1 = 0, tapas = false) => {
          const d = [Bq[0] - Aq[0], Bq[1] - Aq[1], Bq[2] - Aq[2]], ln = Math.hypot(...d) || 1, a = d.map((x) => x / ln);
          let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
          const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
          const anillo = (C0, rr) => { const o = []; for (let i = 0; i < n; i++) { const t = TAU * i / n; o.push([0, 1, 2].map((j) => C0[j] + (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr)); } return o; };
          const RA = anillo(Aq, r0), RB = anillo(Bq, r1), eje = [0, 1, 2].map((k) => (Aq[k] + Bq[k]) / 2);
          for (let i = 0; i < n; i++) { const j = (i + 1) % n;
            poly(acc, [RA[i], RA[j], RB[j], RB[i]], col.clone().multiplyScalar(0.95 + 0.07 * ((i * 7) % 3) / 2), eje, f, ax, [ay0, ay0, ay1, ay1]); }
          if (tapas) { poly(acc, RA.slice().reverse(), col, Bq, f, ax, ay0); poly(acc, RB, col, Aq, f, ax, ay1); }
        };
        // un icosaedro aplastado en la escena: centro, radios (a lo largo de `a` —ángulo en el plano del mundo—, de través, vertical)
        const gema = (acc, Cq, ra, rb, rz, a, col, f = 0, ax = 0, ay = 0, tri = ico1, plana = 0.25) => {
          const ca = Math.cos(a), sa = Math.sin(a), c = new THREE.Color();
          for (let i = 0; i < tri.length; i += 9) {
            const P = [];
            for (let j = 0; j < 9; j += 3) { const x = tri[i + j] * ra, y = tri[i + j + 1] * rb, z = tri[i + j + 2] * rz;
              P.push([Cq[0] + x * ca - y * sa, Cq[1] + z, Cq[2] - (x * sa + y * ca)]); }
            let n = normal(P); const m = [(P[0][0] + P[1][0] + P[2][0]) / 3 - Cq[0], (P[0][1] + P[1][1] + P[2][1]) / 3 - Cq[1], (P[0][2] + P[1][2] + P[2][2]) / 3 - Cq[2]];
            if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) n = n.map((x) => -x);
            c.copy(col).multiplyScalar(plana + (1 - plana) * sombra(n[0], n[1], n[2]));
            const q0 = acc.pos.length / 3; for (const q of P) push(acc, q, c, 1, f, ax, ay); acc.idx.push(q0, q0 + 1, q0 + 2);
          }
        };
        // una caja en la escena: centro, medios lados (a lo largo de `a`, de través, vertical)
        const caja = (acc, Cq, ha, hb, hc, a, col, f = 0, ax = 0) => {
          const ca = Math.cos(a), sa = Math.sin(a), V = (x, y, z) => [Cq[0] + x * ha * ca - y * hb * sa, Cq[1] + z * hc, Cq[2] - (x * ha * sa + y * hb * ca)];
          const F = [[[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]], [[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]],
            [[-1, -1, -1], [-1, 1, -1], [-1, 1, 1], [-1, -1, 1]], [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]], [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1]]];
          for (const q of F) poly(acc, q.map((e) => V(...e)), col, Cq, f, ax, 0);
        };
        // en local: (u, v, z) y medidas en metros → escena; ángulos locales → del mundo
        const tuboL = (acc, a, b, r0, r1, n, col, f, ax, ay0, ay1, tapas) => tubo(acc, El(a), El(b), r0 * M, r1 * M, n, col, f, ax, ay0, ay1, tapas);
        const gemaL = (acc, c, ra, rb, rz, th, col, f, ax, ay, tri, plana) => gema(acc, El(c), ra * M, rb * M, rz * M, th + r, col, f, ax, ay, tri, plana);
        const cajaL = (acc, c, ha, hb, hc, th, col, f, ax) => caja(acc, El(c), ha * M, hb * M, hc * M, th + r, col, f, ax);

        // ================= el terreno (tierra, lodo y fondo) en una rejilla de la región [u0, u1] × [v0, v1]
        const colT = (u, v, h) => {
          const n1 = ruido(u, v, 5, 11), n2 = ruido(u, v, 1.4, 12);
          let c;
          if (h > 0.25) c = cHojar.clone().lerp(cPasto, 0.35 * n1).lerp(cTierra, 0.25 * liso(0.65, 0.95, n2));
          else if (h > -0.55) c = cLodo.clone().lerp(cLimo, 0.25 * n1);
          else c = cLimo.clone().lerp(cLodo, 0.35 * n1).lerp(cPlanta, 0.22 * liso(0.55, 0.9, n2)).multiplyScalar(0.92 - 0.25 * clamp(-h / DW, 0, 1));
          return c.multiplyScalar(0.9 + 0.14 * n2);
        };
        const terreno = (acc, u0, u1, v0, v1, du, dv) => {
          const nu = Math.max(1, Math.round((u1 - u0) / du)), nv = Math.max(1, Math.round((v1 - v0) / dv)), Z = [];
          const su = (u1 - u0) / nu, sv = (v1 - v0) / nv;
          for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) Z.push(A(u0 + su * i, v0 + sv * j));
          const z = (i, j) => Z[i * (nv + 1) + j];
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
            const ua = u0 + su * i, va = v0 + sv * j, hm = (z(i, j) + z(i + 1, j) + z(i + 1, j + 1) + z(i, j + 1)) / 4;
            poly(acc, [E(ua, va, z(i, j)), E(ua + su, va, z(i + 1, j)), E(ua + su, va + sv, z(i + 1, j + 1)), E(ua, va + sv, z(i, j + 1))], colT(ua + su / 2, va + sv / 2, hm), null);
          }
        };
        terreno(fijo, -UL, UC, -VB, VB, 0.6, 0.6);

        // ================= las caras del corte: tierra y sedimento en capas; el agua de la ventana (panel translúcido)
        const FR = [0, 0.02, 0.05, 0.1, 0.17, 0.27, 0.4, 0.56, 0.76, 1];
        const FRS = Array.from({ length: 29 }, (_, k) => Math.pow(k / 28, 1.35));   // más fino: las láminas del sedimento se leen
        const capa = (s, z, top) => {
          const d = top - z, n = ruido(s * 1.7, z * 1.7, 2.2, 20);
          let c;
          // el fondo «sedimento»: láminas de limo y arena fina con capas oscuras (sin la arcilla roja)
          const lamina = () => { const b = 0.5 + 0.5 * Math.sin(z * 4.1 + 1.6 * n + 0.15 * s), o = liso(0.82, 0.97, 0.5 + 0.5 * Math.sin(z * 2.3 + 0.9 * n));
            return cLimoS.clone().lerp(cArenaS, 0.55 * b).lerp(cOrgS, 0.55 * o); };
          if (top > 0.2) c = d < 0.3 ? cHojar.clone() : d < 1.3 ? cTierra.clone() : d < 3.2 ? cTurba.clone().lerp(cTierra, 0.3 * n) : SEDI ? lamina() : cArcilla.clone().lerp(cArena, 0.5 + 0.5 * Math.sin(z / 1.1 + 2.2 * n));
          else if (SEDI) c = d < 0.35 ? cLimo.clone().lerp(cPlanta, 0.3).lerp(cLodo, 0.25 * n) : d < 0.9 ? cOrgS.clone().lerp(cLodo, 0.5 + 0.3 * n) : lamina();
          else c = d < 0.6 ? cLimo.clone().lerp(cLodo, 0.4) : d < 1.6 ? cLodo.clone() : cArcilla.clone().lerp(cArena, 0.5 + 0.5 * Math.sin(z / 1.1 + 2.2 * n));
          return c.multiplyScalar(0.88 + 0.16 * ruido(s, z, 0.9, 21));
        };
        const panel = { pos: [], col: [], idx: [], q: [] };
        const seccion = (muestras, nrm) => {
          const l = sombra(...nrm), cols = muestras.map(([u, v]) => A(u, v));
          for (let i = 0; i + 1 < muestras.length; i++) {
            const [ua, va, sa] = muestras[i], [ub, vb, sb] = muestras[i + 1], ta = cols[i], tb = cols[i + 1];
            const fr = SEDI ? FRS : FR;
            for (let k = 0; k + 1 < fr.length; k++) {
              const za0 = ta + (-DB - ta) * fr[k], za1 = ta + (-DB - ta) * fr[k + 1], zb0 = tb + (-DB - tb) * fr[k], zb1 = tb + (-DB - tb) * fr[k + 1];
              const q0 = fijo.pos.length / 3;
              push(fijo, E(ua, va, za0), capa(sa, za0, ta), l); push(fijo, E(ub, vb, zb0), capa(sb, zb0, tb), l);
              push(fijo, E(ub, vb, zb1), capa(sb, zb1, tb), l); push(fijo, E(ua, va, za1), capa(sa, za1, ta), l);
              fijo.idx.push(q0, q0 + 1, q0 + 2, q0, q0 + 2, q0 + 3);
            }
            const wa = Math.min(0, ta), wb = Math.min(0, tb);
            if (wa >= 0 && wb >= 0) continue;
            const q0 = panel.pos.length / 3;
            for (const [P, s, z] of [[E(ua, va, 0), sa, 0], [E(ub, vb, 0), sb, 0], [E(ub, vb, wb), sb, wb], [E(ua, va, wa), sa, wa]]) {
              panel.pos.push(...P); panel.col.push(cAgua.r, cAgua.g, cAgua.b); panel.q.push(s, z); }
            panel.idx.push(q0, q0 + 1, q0 + 2, q0, q0 + 2, q0 + 3);
          }
        };
        { const fu = (u0, u1, v, d) => { const o = []; for (let u = u0; u <= u1 + 1e-6; u += 0.4) o.push([u, v, d * u]); return o; };
          const fv = (v0, v1, u) => { const o = []; for (let v = v0; v <= v1 + 1e-6; v += 0.4) o.push([u, v, -v]); return o; };
          seccion(fv(-VB, VB, UC), [ux, 0, -uy]); seccion(fv(-VB, VB, -UL), [-ux, 0, uy]);
          seccion(fu(-UL, UC, -VB, 1), [uy, 0, ux]); seccion(fu(-UL, UC, VB, -1), [-uy, 0, -ux]); }

        // ================= el espejo del agua (con q = (u, v) para el oleaje del shader)
        const espejo = (acc, u0, u1, v0, v1, du, saltar) => {
          const nu = Math.max(1, Math.round((u1 - u0) / du)), nv = Math.max(1, Math.round((v1 - v0) / du)), su = (u1 - u0) / nu, sv = (v1 - v0) / nv, b = acc.pos.length / 3;
          for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = u0 + i * su, v = v0 + j * sv; acc.pos.push(...E(u, v, 0)); acc.col.push(cAgua.r, cAgua.g, cAgua.b); acc.q.push(u, v); }
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
            const u = u0 + (i + 0.5) * su, v = v0 + (j + 0.5) * sv;
            if (saltar && Math.min(A(u - su / 2, v - sv / 2), A(u + su / 2, v - sv / 2), A(u + su / 2, v + sv / 2), A(u - su / 2, v + sv / 2)) > 0.04) continue;
            const a = b + i * (nv + 1) + j; acc.idx.push(a, a + nv + 1, a + 1, a + 1, a + nv + 1, a + nv + 2);
          }
        };
        const aguaB = { pos: [], col: [], idx: [], q: [] };
        espejo(aguaB, -8, UC, -VB, VB, 1, true);

        // ================= la vegetación
        // el mangle rojo bajo: tronco, raíces zancudas en arco hasta el lodo, raíces que cuelgan y copa densa (h 5–8 m)
        const mangle = (acF, acV, u, v, h, s) => {
          const z0 = A(u, v), g = hz(s, 200);
          tuboL(acF, [u, v, z0 + 0.9], [u, v, z0 + 0.5 * h], 0.17, 0.11, 8, cTronco);
          const nr = 9 + Math.floor(5 * hz(s, 201));
          for (let j = 0; j < nr; j++) {
            const a = TAU * (j + 0.4 * hz(s * 17 + j, 202)) / nr, zs = z0 + 0.9 + 1.7 * hz(s * 17 + j, 203), R = 1.3 + 1.6 * hz(s * 17 + j, 204);
            const ue = u + Math.cos(a) * R, ve = v + Math.sin(a) * R, ze = A(ue, ve) - 0.2;
            const P0 = [u + Math.cos(a) * 0.12, v + Math.sin(a) * 0.12, zs], P1 = [u + Math.cos(a) * R * 0.5, v + Math.sin(a) * R * 0.5, zs + 0.35 + 0.3 * hz(s + j, 205)], P2 = [ue, ve, ze];
            let prev = P0;
            for (let k = 1; k <= 7; k++) { const t = k / 7, mt = 1 - t, Q = [0, 1, 2].map((d) => mt * mt * P0[d] + 2 * mt * t * P1[d] + t * t * P2[d]);
              tuboL(acF, prev, Q, 0.065 - 0.02 * (k - 1) / 7, 0.065 - 0.02 * k / 7, 6, cRaiz.clone().multiplyScalar(0.92 + 0.12 * hz(s + j, 206))); prev = Q; }
          }
          // ramas y raíces aéreas que cuelgan de ellas
          const nb = 3 + Math.floor(2 * hz(s, 207));
          for (let j = 0; j < nb; j++) {
            const a = TAU * j / nb + hz(s, 208) * TAU, R = 1.2 + 0.9 * hz(s * 5 + j, 209), zb = z0 + 0.42 * h + 0.5 * hz(s * 5 + j, 210);
            const B = [u + Math.cos(a) * R, v + Math.sin(a) * R, z0 + 0.62 * h];
            tuboL(acF, [u, v, zb], B, 0.08, 0.05, 6, cTronco);
            if (j < 2) { const ub = u + Math.cos(a) * R * 0.8, vb = v + Math.sin(a) * R * 0.8; tuboL(acF, [ub, vb, z0 + 0.6 * h], [ub, vb, A(ub, vb) - 0.1], 0.03, 0.028, 5, cRaiz); }
          }
          const nl = 5 + Math.floor(3 * hz(s, 211)), rs = h / 6.5;
          for (let j = 0; j < nl; j++) {
            const a = TAU * j / nl + hz(s * 3 + j, 212), rr = (j === 0 ? 0 : 1.1 + 0.8 * hz(s * 3 + j, 213)) * rs, zc = z0 + h * (j === 0 ? 0.86 : 0.66 + 0.16 * hz(s * 3 + j, 214));
            const cc = cMangle.clone().lerp(cMangle2, 0.5 * hz(s * 3 + j, 215) + 0.2 * g);
            gemaL(acV, [u + Math.cos(a) * rr, v + Math.sin(a) * rr, zc], (1.5 + 0.5 * hz(s + j, 216)) * rs, (1.4 + 0.5 * hz(s + j, 217)) * rs, (1.0 + 0.3 * hz(s + j, 218)) * rs, hz(s + j, 219) * TAU, cc, s * 1.3 + j * 0.2, 0, 0.05 * rs);
          }
        };
        // un árbol de la selva baja: tronco con dos ramas y copa ancha en bultos
        const arbol = (acF, acV, u, v, h, s) => {
          const z0 = A(u, v), ct = cCopa[Math.floor(hz(s, 230) * cCopa.length)];
          tuboL(acF, [u, v, z0 - 0.2], [u, v, z0 + 0.58 * h], 0.24 + 0.08 * hz(s, 231), 0.15, 8, cTronco);
          for (let j = 0; j < 2; j++) { const a = hz(s * 7 + j, 232) * TAU; tuboL(acF, [u, v, z0 + 0.45 * h], [u + Math.cos(a) * 1.6, v + Math.sin(a) * 1.6, z0 + 0.7 * h], 0.11, 0.06, 6, cTronco); }
          const nl = 5 + Math.floor(4 * hz(s, 233)), rs = h / 10;
          for (let j = 0; j < nl; j++) {
            const a = TAU * j / nl + hz(s * 3 + j, 234), rr = (j === 0 ? 0 : 1.5 + 1.3 * hz(s * 3 + j, 235)) * rs, zc = z0 + h * (j === 0 ? 0.9 : 0.7 + 0.14 * hz(s * 3 + j, 236));
            gemaL(acV, [u + Math.cos(a) * rr, v + Math.sin(a) * rr, zc], (2.2 + 0.8 * hz(s + j, 237)) * rs, (2.0 + 0.8 * hz(s + j, 238)) * rs, (1.3 + 0.4 * hz(s + j, 239)) * rs, hz(s + j, 240) * TAU,
              ct.clone().multiplyScalar(0.88 + 0.2 * hz(s + j, 241)), s * 0.9 + j * 0.3, 0, 0.06 * rs);
          }
        };
        const mata = (acV, u, v, rr, s) => { const z0 = A(u, v);
          for (let j = 0; j < 3; j++) gemaL(acV, [u + (hz(s + j, 250) - 0.5) * rr, v + (hz(s + j, 251) - 0.5) * rr, z0 + rr * 0.45], rr * 0.6, rr * 0.55, rr * 0.45, hz(s + j, 252) * TAU,
            cCopa[(s + j) % cCopa.length].clone().multiplyScalar(0.8 + 0.2 * hz(s + j, 253)), s + j, 0, 0.04); };
        const lejosMuelle = (u, v, m) => !p.muelle || !(u > MU0 - m && u < RU1 + m && Math.abs(v - VM) < (u > RU0 - m ? RV : MW) + m);
        // el manglar de la franja de la orilla (no donde nace el muelle)
        const NMA = Math.round(p.manglar * 26);
        for (let i = 0, k = 0; i < 200 && k < NMA; i++) {
          const v = -VB + 1.5 + (2 * VB - 3) * hz(i, 260), w = -4.5 + 5.5 * hz(i, 261), u = orillaU(v, ph) + w;
          if (!lejosMuelle(u, v, 2.6)) continue;
          mangle(fijo, vivo, u, v, 5 + 3 * hz(i, 262), i); k++;
        }
        // la selva baja (detrás del manglar; sin manglar, llega al agua)
        const uSelva = p.manglar > 0.05 ? -7.5 : -3.5;
        for (let i = 0; i < 9; i++) for (let j = 0; j < 12; j++) {
          const s = i * 12 + j, u = -UL + 2.5 + (i + 0.2 + 0.6 * hz(s, 270)) * ((-UL + 2.5 - uSelva) / -9) , v = -VB + 2 + (j + 0.2 + 0.6 * hz(s, 271)) * ((2 * VB - 4) / 12);
          if (u - orillaU(v, ph) > uSelva + 1 || !lejosMuelle(u, v, 3)) continue;
          arbol(fijo, vivo, u, v, 8 + 5 * hz(s, 272), 1000 + s);
          if (hz(s, 273) < 0.7) mata(vivo, u + 2.2 * (hz(s, 274) - 0.5) * 2, v + 2.2 * (hz(s, 275) - 0.5) * 2, 0.8 + 0.6 * hz(s, 276), 2000 + s);
        }
        // plantas emergentes en la línea del agua (juncos y hojas anchas), sin especie
        const junco = (acc, u, v, n, s) => { const z0 = A(u, v);
          for (let b = 0; b < n; b++) {
            const a = hz(s * 31 + b, 280) * TAU, h = 0.9 + 1.0 * hz(s * 31 + b, 281), du = 0.3 * Math.cos(a), dv = 0.3 * Math.sin(a), w = 0.05;
            const B0 = [u + du * 0.3, v + dv * 0.3, Math.min(z0, 0) - 0.1], T = [u + du + 0.12 * hz(s + b, 282), v + dv, Math.max(z0, 0) + h];
            poly(acc, [El([B0[0] - w * Math.sin(a), B0[1] + w * Math.cos(a), B0[2]]), El([B0[0] + w * Math.sin(a), B0[1] - w * Math.cos(a), B0[2]]), El(T)],
              cJunco.clone().multiplyScalar(0.82 + 0.25 * hz(s + b, 283)), null, s * 0.9 + b * 0.3, 0, [0, 0, 0.16]);
          } };
        for (let i = 0; i < 46; i++) {
          const v = -VB + 1 + (2 * VB - 2) * hz(i, 285), u = orillaU(v, ph) + 0.3 + 2.2 * hz(i, 286);
          if (!lejosMuelle(u, v, 1.5)) continue;
          junco(vivo, u, v, 4 + Math.floor(4 * hz(i, 287)), 3000 + i);
        }
        // las hojas de ninfea (con alguna flor) en el agua baja
        const ninfa = (acc, u, v, rr, s) => {
          const P = [], gap = hz(s, 290) * TAU;
          for (let k = 0; k <= 12; k++) { const t = gap + 0.35 + (TAU - 0.7) * k / 12; P.push(El([u + rr * Math.cos(t), v + rr * Math.sin(t), 0.025])); }
          P.unshift(El([u, v, 0.03]));
          poly(acc, P, cNinfa.clone().multiplyScalar(0.85 + 0.25 * hz(s, 291)), null, s * 0.7, 0.012, 0.02);
        };
        for (let i = 0; i < 22; i++) {
          const v = -VB + 2 + (2 * VB - 4) * hz(i, 293), u = orillaU(v, ph) + 3 + 7 * hz(i, 294);
          if (!lejosMuelle(u, v, 3) || (u > 6 && v > VM - 6 && v < VM + 18)) continue;
          const n = 4 + Math.floor(6 * hz(i, 295));
          for (let k = 0; k < n; k++) {
            const uu = u + 2.2 * (hz(i * 13 + k, 296) - 0.5) * 2, vv = v + 2.2 * (hz(i * 13 + k, 297) - 0.5) * 2;
            if (A(uu, vv) > -0.3) continue;
            ninfa(vivo, uu, vv, 0.22 + 0.25 * hz(i * 13 + k, 298), 4000 + i * 13 + k);
            if (hz(i * 13 + k, 299) < 0.18) gemaL(vivo, [uu + 0.1, vv, 0.1], 0.11, 0.11, 0.07, 0, cFlorB, 4000 + i, 0.012, 0.02, ico1, 0.45);
          }
        }
        // el jacinto de agua: matas de rosetas flotantes (hojas redondas sobre su pecíolo inflado) y su espiga de flores
        const NJ = Math.round(p.jacinto * 14);
        const roseta = (acc, u, v, s, fl) => {
          const nh = 5 + Math.floor(3 * hz(s, 300)), f = s * 0.37;
          for (let j = 0; j < nh; j++) {
            const a = TAU * j / nh + hz(s, 301), d = 0.12 + 0.06 * hz(s + j, 302), l = 0.2 + 0.1 * hz(s + j, 303);
            gemaL(acc, [u + Math.cos(a) * d, v + Math.sin(a) * d, 0.06], 0.07, 0.05, 0.05, a, cJacinto.clone().multiplyScalar(0.85), f, 0.015, 0.015, ico0, 0.4);
            const b0 = [u + Math.cos(a) * (d + 0.03), v + Math.sin(a) * (d + 0.03), 0.09], sa = -Math.sin(a), ca = Math.cos(a), cc = [b0[0] + Math.cos(a) * l * 0.55, b0[1] + Math.sin(a) * l * 0.55, 0.09 + l * 0.75];
            const P = [];
            for (let k = 0; k < 8; k++) { const t = TAU * k / 8, rx = l * 0.42, ry = l * 0.38; P.push(El([cc[0] + Math.cos(a) * Math.cos(t) * rx * 0.5 + sa * Math.sin(t) * ry, cc[1] + Math.sin(a) * Math.cos(t) * rx * 0.5 + ca * Math.sin(t) * ry, cc[2] + Math.cos(t) * rx * 0.85])); }
            poly(acc, P, cJacinto.clone().multiplyScalar(0.9 + 0.2 * hz(s + j, 304)), El([u, v, 0]), f, 0.015, 0.03);
          }
          if (fl) { tuboL(acc, [u, v, 0.05], [u, v, 0.55], 0.018, 0.014, 5, cJacinto, f, 0.015, 0.015, 0.04);
            for (let k = 0; k < 6; k++) { const a = k * 2.4; gemaL(acc, [u + 0.05 * Math.cos(a), v + 0.05 * Math.sin(a), 0.36 + 0.035 * k], 0.06, 0.05, 0.035, a, cFlorJ.clone().multiplyScalar(0.92 + 0.12 * hz(s + k, 305)), f, 0.015, 0.04, ico0, 0.5); } }
        };
        for (let i = 0, k = 0; i < 80 && k < NJ; i++) {
          const v = -VB + 3 + (2 * VB - 6) * hz(i, 310), u = orillaU(v, ph) + 1.2 + 6 * hz(i, 311);
          if (!lejosMuelle(u, v, 3.5) || (u > 4 && v > VM - 5 && v < VM + 18)) continue;
          const R = 1.2 + 2.2 * hz(i, 312), n = Math.round(R * R * 3.2);
          for (let j = 0; j < n; j++) {
            const a = hz(i * 97 + j, 313) * TAU, d = R * Math.sqrt(hz(i * 97 + j, 314));
            roseta(vivo, u + Math.cos(a) * d * 1.3, v + Math.sin(a) * d, 5000 + i * 97 + j, hz(i * 97 + j, 315) < 0.22);
          }
          k++;
        }
        // el fondo: pastos en cinta y tallos de hojas chicas (más junto a las caras del corte), ramas hundidas y piedras
        const cinta = (acc, u, v, s, zb) => { const z0 = zb === undefined ? A(u, v) : zb, h = 0.8 + 1.5 * hz(s, 320), a = hz(s, 321) * TAU, w = 0.05, ca = Math.cos(a), sa = Math.sin(a), n = 5;
          const cc = (hz(s, 322) < 0.5 ? cPlanta : cPlanta2).clone().multiplyScalar(0.85 + 0.3 * hz(s, 323));
          for (let k = 0; k < n; k++) { const t0 = k / n, t1 = (k + 1) / n, b0 = 0.25 * t0 * t0, b1 = 0.25 * t1 * t1;
            const P = [El([u - sa * w + ca * b0, v + ca * w + sa * b0, z0 + h * t0]), El([u + sa * w + ca * b0, v - ca * w + sa * b0, z0 + h * t0]),
              El([u + sa * w * 0.9 + ca * b1, v - ca * w * 0.9 + sa * b1, z0 + h * t1]), El([u - sa * w * 0.9 + ca * b1, v + ca * w * 0.9 + sa * b1, z0 + h * t1])];
            poly(acc, P, cc, null, s * 0.5, 0, [0.22 * t0 * t0, 0.22 * t0 * t0, 0.22 * t1 * t1, 0.22 * t1 * t1]); } };
        const tallo = (acc, u, v, s, zb) => { const z0 = zb === undefined ? A(u, v) : zb, h = 1.0 + 1.6 * hz(s, 330);
          tuboL(acc, [u, v, z0], [u, v, z0 + h], 0.018, 0.012, 4, cPlanta2, s * 0.5, 0, 0, 0.18);
          for (let k = 1; k < 7; k++) { const t = k / 7, a = k * 2.1 + hz(s, 331) * TAU, zc = z0 + h * t;
            gemaL(acc, [u + 0.09 * Math.cos(a), v + 0.09 * Math.sin(a), zc], 0.11, 0.03, 0.025, a, cPlanta.clone().multiplyScalar(0.9 + 0.2 * hz(s + k, 332)), s * 0.5, 0, 0.18 * t * t, ico0, 0.4); } };
        for (let i = 0; i < 70; i++) {
          const cerca = i < 42, lado = i % 3;
          let u, v;
          if (cerca && lado === 0) { u = UC - 0.6 - 7 * hz(i, 340); v = -VB + 1 + (2 * VB - 2) * hz(i, 341); }
          else if (cerca) { u = 8 + (UC - 9) * hz(i, 340); v = (lado === 1 ? -1 : 1) * (VB - 0.6 - 5 * hz(i, 341)); }
          else { u = 8 + (UC - 9) * hz(i, 340); v = -VB + 1 + (2 * VB - 2) * hz(i, 341); }
          if (A(u, v) > -1.5) continue;
          const n = 6 + Math.floor(12 * hz(i, 342));
          for (let k = 0; k < n; k++) { const uu = clamp(u + 1.6 * (hz(i * 41 + k, 343) - 0.5) * 2, -UL, UC - 0.25), vv = clamp(v + 1.6 * (hz(i * 41 + k, 344) - 0.5) * 2, -VB + 0.25, VB - 0.25);
            if (hz(i * 41 + k, 345) < 0.72) cinta(vivo, uu, vv, 6000 + i * 41 + k); else tallo(vivo, uu, vv, 6000 + i * 41 + k); }
        }
        for (let i = 0; i < 36; i++) {
          const u = 6 + (UC - 6.5) * hz(i, 350), v = -VB + 0.6 + (2 * VB - 1.2) * hz(i, 351), z0 = A(u, v);
          if (z0 > -0.8) continue;
          gemaL(fijo, [u, v, z0], 0.25 + 0.45 * hz(i, 352), 0.22 + 0.3 * hz(i, 353), 0.2, hz(i, 354) * TAU, cRoca.clone().lerp(cLodo, 0.4).multiplyScalar(0.85 + 0.25 * hz(i, 355)), 0, 0, 0, ico0);
        }
        for (let i = 0; i < 7; i++) {
          const u = 10 + (UC - 12) * hz(i, 356), v = -VB + 3 + (2 * VB - 6) * hz(i, 357), a = hz(i, 358) * TAU, l = 2 + 3 * hz(i, 359);
          const a0 = [u - Math.cos(a) * l / 2, v - Math.sin(a) * l / 2], a1 = [u + Math.cos(a) * l / 2, v + Math.sin(a) * l / 2];
          tuboL(fijo, [a0[0], a0[1], A(a0[0], a0[1]) + 0.1], [a1[0], a1[1], A(a1[0], a1[1]) + 0.12], 0.12, 0.07, 7, cRaiz.clone().multiplyScalar(0.7));
          tuboL(fijo, [u, v, A(u, v) + 0.12], [u + Math.cos(a + 0.8) * 1.1, v + Math.sin(a + 0.8) * 1.1, A(u, v) + 0.5], 0.05, 0.03, 5, cRaiz.clone().multiplyScalar(0.7));
        }

        // ================= el jacinto en la cara del corte: balsas de rosetas flotando con sus raíces que cuelgan en la capa dulce
        if (p.corte && p.jacinto > 0) {
          const balsas = [[UC - 2.2, -VB + 4.5, 1.5], [UC - 1.6, -VB + 8.2, 1.0], [UC - 1.4, 4.2, 1.1], [UC - 8, -VB + 1.6, 1.2]].slice(0, 1 + Math.round(3 * p.jacinto));
          balsas.forEach(([ub, vb, R], i) => {
            const n = Math.round(R * R * 4.5);
            for (let j = 0; j < n; j++) {
              const a = hz(i * 53 + j, 317) * TAU, d = R * Math.sqrt(hz(i * 53 + j, 318)), uu = Math.min(UC - 0.3, ub + Math.cos(a) * d * 1.2), vv = vb + Math.sin(a) * d, ss = 5800 + i * 53 + j;
              roseta(vivo, uu, vv, ss, hz(ss, 319) < 0.3);
              const nr = 3 + Math.floor(3 * hz(ss, 324));
              for (let k = 0; k < nr; k++) { const ar = hz(ss * 3 + k, 325) * TAU, lr = 0.35 + 0.55 * hz(ss * 3 + k, 326);
                tuboL(vivo, [uu + 0.04 * Math.cos(ar), vv + 0.04 * Math.sin(ar), 0.02], [uu + 0.12 * Math.cos(ar), vv + 0.12 * Math.sin(ar), -lr], 0.022, 0.008, 4, cOrgS, ss * 0.37, 0, 0.015, 0.05); }
            }
          });
        }

        // ================= el fondo bajo el corte («sedimento»): el lecho de limo alrededor del bloque, con pastos sumergidos, piedras y ramas
        if (SEDI) {
          const ZL = -DB + 0.25, U0 = -UL - 30, U1 = UC + 115, V1 = VB + 80;
          const colL = (u, v) => {
            const n1 = ruido(u, v, 7, 60), n2 = ruido(u, v, 1.8, 61), rip = 0.5 + 0.5 * Math.sin(u * 1.3 + 1.7 * Math.sin(v / 6.5 + ph) + 2.2 * n1);
            const alga = liso(0.56, 0.82, ruido(u, v, 9, 62));
            return cOrgS.clone().lerp(cLimoS, 0.35 + 0.35 * n1).lerp(cArenaS, 0.4 * rip * liso(0.2, 0.7, n2)).lerp(cPlanta, 0.2 * alga).multiplyScalar(0.88 + 0.14 * n2 + 0.06 * rip);
          };
          const lTop = sombra(0, 1, 0);
          const lecho = (u0, u1, v0, v1, du) => {
            const nu = Math.max(1, Math.round((u1 - u0) / du)), nv = Math.max(1, Math.round((v1 - v0) / du)), su = (u1 - u0) / nu, sv = (v1 - v0) / nv;
            const z = (u, v) => ZL + 0.06 * Math.sin(u * 0.9 + 1.3 * Math.sin(v * 0.21)) + 0.1 * (ruido(u, v, 6, 63) - 0.5);
            // color por vértice (sin baldosas): el lecho es casi plano, la luz de arriba
            const b = fijo.pos.length / 3;
            for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = u0 + su * i, v = v0 + sv * j; push(fijo, E(u, v, z(u, v)), colL(u, v), lTop); }
            for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = b + i * (nv + 1) + j; fijo.idx.push(a, a + 1, a + nv + 1, a + 1, a + nv + 2, a + nv + 1); }
          };
          lecho(UC, UC + 60, -V1, V1, 1.2); lecho(UC + 60, U1, -V1, V1, 3); lecho(U0, -UL, -V1, V1, 3);
          for (const sd of [-1, 1]) lecho(-UL, UC, sd > 0 ? VB : -V1, sd > 0 ? V1 : -VB, 1.6);
          // el canto del lecho (una losa: no se confunde con el suelo del mundo)
          const canto = (a, b, ref) => { const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6));
            for (let k = 0; k < n; k++) { const pa = [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n], pb = [a[0] + (b[0] - a[0]) * (k + 1) / n, a[1] + (b[1] - a[1]) * (k + 1) / n];
              poly(fijo, [E(pa[0], pa[1], -DB), E(pb[0], pb[1], -DB), E(pb[0], pb[1], ZL + 0.02), E(pa[0], pa[1], ZL + 0.02)], cOrgS.clone().lerp(cLimoS, 0.3), El(ref)); } };
          canto([U0, -V1], [U1, -V1], [0, 0, ZL]); canto([U0, V1], [U1, V1], [0, 0, ZL]); canto([U0, -V1], [U0, V1], [0, 0, ZL]); canto([U1, -V1], [U1, V1], [0, 0, ZL]);
          // los pastos sumergidos en manchas (más delante de la cara del corte y en sus costados), piedras y ramas hundidas
          for (let i = 0; i < 300; i++) {
            const lado = i % 6, f = i < 220;
            let u, v;
            if (lado < 4) { u = UC + 1.5 + (f ? 90 : 110) * Math.pow(hz(i, 600), 1.15); v = (hz(i, 601) - 0.5) * 2 * (VB + (f ? 35 : 70)); }
            else { u = -UL + 2 + (UC + UL - 3) * hz(i, 600); v = (lado === 4 ? -1 : 1) * (VB + 1.5 + 40 * Math.pow(hz(i, 601), 1.4)); }
            const n = 7 + Math.floor(14 * hz(i, 602)), R = 0.9 + 1.6 * hz(i, 603);
            for (let k = 0; k < n; k++) { const a = hz(i * 37 + k, 604) * TAU, d = R * Math.sqrt(hz(i * 37 + k, 605)), uu = u + Math.cos(a) * d, vv = v + Math.sin(a) * d;
              if (uu < UC + 0.4 && Math.abs(vv) < VB + 0.4) continue;
              if (hz(i * 37 + k, 606) < 0.75) cinta(vivo, uu, vv, 6600 + i * 37 + k, ZL); else tallo(vivo, uu, vv, 6600 + i * 37 + k, ZL); }
          }
          for (let i = 0; i < 80; i++) {
            const u = UC + 1 + 95 * hz(i, 610), v = (hz(i, 611) - 0.5) * 2 * (VB + 45);
            gemaL(fijo, [u, v, ZL], 0.25 + 0.5 * hz(i, 612), 0.2 + 0.35 * hz(i, 613), 0.18 + 0.1 * hz(i, 614), hz(i, 615) * TAU, cRoca.clone().lerp(cLimoS, 0.45).multiplyScalar(0.85 + 0.25 * hz(i, 616)), 0, 0, 0, ico0);
          }
          for (let i = 0; i < 10; i++) {
            const u = UC + 4 + 50 * hz(i, 620), v = (hz(i, 621) - 0.5) * 2 * (VB + 25), a = hz(i, 622) * TAU, l = 2 + 3.5 * hz(i, 623);
            const a0 = [u - Math.cos(a) * l / 2, v - Math.sin(a) * l / 2], a1 = [u + Math.cos(a) * l / 2, v + Math.sin(a) * l / 2];
            tuboL(fijo, [a0[0], a0[1], ZL + 0.08], [a1[0], a1[1], ZL + 0.12], 0.13, 0.07, 8, cRaiz.clone().multiplyScalar(0.7));
            tuboL(fijo, [u, v, ZL + 0.1], [u + Math.cos(a + 0.9) * 1.2, v + Math.sin(a + 0.9) * 1.2, ZL + 0.55], 0.05, 0.03, 6, cRaiz.clone().multiplyScalar(0.7));
          }
        }

        // ================= el muelle de madera sobre pilotes y el rancho de palma en la punta
        const lamparas = [];
        if (p.muelle) {
          const pil = (u, v) => tuboL(fijo, [u, v, A(u, v) - 0.4], [u, v, HM - 0.03], 0.11, 0.1, 12, cMaderaO.clone().multiplyScalar(0.9 + 0.2 * hz(Math.round(u * 7 + v * 13), 360)), 0, 0, 0, 0, true);
          for (let u = MU0 + 0.6; u <= MU1 + 0.01; u += 2.4) { pil(u, VM - MW + 0.08); pil(u, VM + MW - 0.08);
            cajaL(fijo, [u, VM, HM - 0.32], 0.07, MW + 0.05, 0.08, 0, cMaderaO); }
          for (const sd of [-1, 1]) cajaL(fijo, [(MU0 + RU0) / 2, VM + sd * (MW - 0.08), HM - 0.18], (RU0 - MU0) / 2, 0.06, 0.12, 0, cMaderaO);
          for (let u = MU0, k = 0; u < RU0 - 0.1; u += 0.27, k++) cajaL(fijo, [u + 0.12, VM, HM - 0.03], 0.115, MW, 0.03, (hz(k, 361) - 0.5) * 0.02, (k % 3 === 0 ? cMaderaC : cMadera).clone().multiplyScalar(0.9 + 0.18 * hz(k, 362)));
          // la plataforma de la punta
          for (let u = RU0 + 0.15; u <= RU1 - 0.1; u += 1.95) for (let v = VM - RV + 0.15; v <= VM + RV; v += 2.1) pil(u, v);
          for (let u = RU0 + 0.15; u <= RU1 - 0.1; u += 1.95) cajaL(fijo, [u, VM, HM - 0.32], 0.07, RV, 0.08, 0, cMaderaO);
          for (let v = VM - RV, k = 0; v < VM + RV - 0.1; v += 0.27, k++) cajaL(fijo, [(RU0 + RU1) / 2, v + 0.12, HM - 0.03], (RU1 - RU0) / 2, 0.115, 0.03, 0, (k % 4 === 1 ? cMaderaC : cMadera).clone().multiplyScalar(0.9 + 0.18 * hz(k, 363)));
          // la baranda (abierta donde entra el pasillo y en la escalera de la punta)
          const baranda = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 1.5)), th = Math.atan2(b[1] - a[1], b[0] - a[0]);
            for (let k = 0; k <= n; k++) { const t = k / n; cajaL(fijo, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, HM + 0.47], 0.05, 0.05, 0.47, th, cMaderaO); }
            for (const zz of [HM + 0.92, HM + 0.5]) cajaL(fijo, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, zz], l / 2, 0.04, 0.035, th, cMadera); };
          baranda([RU0 + 0.05, VM - RV + 0.05], [RU1 - 0.05, VM - RV + 0.05]); baranda([RU0 + 0.05, VM + RV - 0.05], [RU1 - 0.05, VM + RV - 0.05]);
          baranda([RU1 - 0.05, VM - RV + 0.05], [RU1 - 0.05, VM - 0.8]); baranda([RU1 - 0.05, VM + 0.8], [RU1 - 0.05, VM + RV - 0.05]);
          baranda([RU0 + 0.05, VM - RV + 0.05], [RU0 + 0.05, VM - MW - 0.1]); baranda([RU0 + 0.05, VM + MW + 0.1], [RU0 + 0.05, VM + RV - 0.05]);
          // la escalera al agua en la punta
          for (const sd of [-1, 1]) tuboL(fijo, [RU1 + 0.1, VM + sd * 0.45, HM + 0.6], [RU1 + 0.45, VM + sd * 0.45, -0.9], 0.045, 0.045, 8, cMaderaO);
          for (let k = 0; k < 4; k++) { const t = (k + 1) / 5; cajaL(fijo, [RU1 + 0.1 + 0.35 * t, VM, HM + 0.6 - (HM + 1.5) * t], 0.06, 0.45, 0.025, 0, cMadera); }
          // las bitas
          for (const [u, sd] of [[5, 1], [11.5, 1], [3, -1], [9, -1]]) tuboL(fijo, [u, VM + sd * (MW - 0.15), HM - 0.03], [u, VM + sd * (MW - 0.15), HM + 0.35], 0.09, 0.09, 12, cMaderaO, 0, 0, 0, 0, true);
          // bancas junto a la baranda
          for (const sd of [-1, 1]) { const vb = VM + sd * (RV - 0.45);
            cajaL(fijo, [(RU0 + RU1) / 2, vb, HM + 0.45], (RU1 - RU0) / 2 - 0.7, 0.2, 0.03, 0, cMaderaC);
            for (const uu of [RU0 + 1, (RU0 + RU1) / 2, RU1 - 1]) cajaL(fijo, [uu, vb, HM + 0.22], 0.04, 0.16, 0.22, 0, cMaderaO); }
          // el rancho: horcones, vigas, techo de palma a cuatro aguas en capas, con su caballete
          const ue0 = RU0 + 0.45, ue1 = RU1 - 0.45, ve0 = VM - RV + 0.45, ve1 = VM + RV - 0.45, ZE = HM + 2.45, ZR = HM + 4.7;
          for (const [u, v] of [[ue0, ve0], [ue1, ve0], [ue0, ve1], [ue1, ve1], [(ue0 + ue1) / 2, ve0], [(ue0 + ue1) / 2, ve1]])
            tuboL(fijo, [u, v, HM - 0.03], [u, v, ZE + 0.05], 0.12, 0.1, 12, cTronco);
          for (const [a, b] of [[[ue0, ve0], [ue1, ve0]], [[ue0, ve1], [ue1, ve1]], [[ue0, ve0], [ue0, ve1]], [[ue1, ve0], [ue1, ve1]]])
            tuboL(fijo, [a[0], a[1], ZE], [b[0], b[1], ZE], 0.09, 0.09, 8, cTronco);
          const o = 0.75, Eq = [[ue0 - o, ve0 - o], [ue1 + o, ve0 - o], [ue1 + o, ve1 + o], [ue0 - o, ve1 + o]], R0 = [ue0 + 1.7, VM], R1 = [ue1 - 1.7, VM];
          const zEave = ZE - 0.3;
          const agua4 = [[Eq[0], Eq[1], R1, R0], [Eq[1], Eq[2], R1, R1], [Eq[2], Eq[3], R0, R1], [Eq[3], Eq[0], R0, R0]];
          const NB = 6, cen = El([(ue0 + ue1) / 2, VM, ZE]);
          agua4.forEach(([e0, e1, r1, r0], fc) => {
            for (let k = 0; k < NB; k++) {
              const t0 = k / NB, t1 = Math.min(1, (k + 1.25) / NB), lp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
              const a0 = lp(e0, r0, t0), b0 = lp(e1, r1, t0), a1 = lp(e0, r0, t1), b1 = lp(e1, r1, t1), za = zEave + (ZR - zEave) * t0, zb = zEave + (ZR - zEave) * t1;
              const cc = (k % 2 ? cPaja : cPaja.clone().lerp(cPajaO, 0.3)).clone().multiplyScalar(0.9 + 0.16 * hz(fc * 11 + k, 365));
              poly(fijo, [El([a0[0], a0[1], za]), El([b0[0], b0[1], za]), El([b1[0], b1[1], zb]), El([a1[0], a1[1], zb])], cc, cen);
              // el borde de cada capa: un fleco que cuelga
              poly(fijo, [El([a0[0], a0[1], za]), El([b0[0], b0[1], za]), El([b0[0], b0[1], za - 0.16]), El([a0[0], a0[1], za - 0.16])], cPajaO, cen);
            }
          });
          tuboL(fijo, [R0[0] - 0.3, VM, ZR + 0.05], [R1[0] + 0.3, VM, ZR + 0.05], 0.16, 0.16, 10, cPajaO, 0, 0, 0, 0, true);
          // la lámpara del rancho y el farol del arranque del muelle (luz de noche)
          const lampara = (u, v, z, rr) => { const q0 = luzA.pos.length / 3;
            const g = new THREE.CylinderGeometry(rr * M, rr * 1.15 * M, rr * 1.6 * M, 14).toNonIndexed(), P = g.attributes.position.array, c0 = El([u, v, z]);
            for (let i = 0; i < P.length; i += 3) { luzA.pos.push(c0[0] + P[i], c0[1] + P[i + 1], c0[2] + P[i + 2]); const c = noche ? cLuz : cApagado; luzA.col.push(c.r, c.g, c.b); luzA.idx.push(q0 + i / 3); }
            lamparas.push(c0); };
          tuboL(fijo, [(ue0 + ue1) / 2, VM, ZR - 0.2], [(ue0 + ue1) / 2, VM, ZE - 0.35], 0.015, 0.015, 4, cRaiz);
          lampara((ue0 + ue1) / 2, VM, ZE - 0.45, 0.14);
          tuboL(fijo, [MU0 + 0.4, VM - MW - 0.25, A(MU0 + 0.4, VM - MW - 0.25) - 0.1], [MU0 + 0.4, VM - MW - 0.25, HT + 2.7], 0.06, 0.05, 10, cMaderaO);
          tuboL(fijo, [MU0 + 0.4, VM - MW - 0.25, HT + 2.65], [MU0 + 0.4, VM - MW + 0.15, HT + 2.65], 0.03, 0.03, 6, cMaderaO);
          lampara(MU0 + 0.4, VM - MW + 0.15, HT + 2.5, 0.12);
        }

        // ================= alrededor (sin corte): la tierra, la selva y el agua siguen hasta la otra orilla
        let ext = null;
        const aguaX = { pos: [], col: [], idx: [], q: [] };
        if (!p.corte) {
          terreno(xFijo, -UBK, -UL, -VX, VX, 8, 8);
          for (const sd of [-1, 1]) { const v0 = sd > 0 ? VB : -VX, v1 = sd > 0 ? VX : -VB;
            terreno(xFijo, -UL, 14, v0, v1, 2.5, 2.5); terreno(xFijo, 14, UC, v0, v1, 6, 6);
            espejo(aguaX, -8, UC, v0, v1, 3, true); }
          terreno(xFijo, UC, UX - 60, -VX, VX, 18, 18);
          espejo(aguaX, UC, UX - 60, -VX, VX, 60, false);
          // el dosel de la selva (más allá de los árboles del bloque): una superficie de copas con su borde
          const dosel = (u0, u1, v0, v1, d, base, alto1, s) => {
            const nu = Math.max(1, Math.round((u1 - u0) / d)), nv = Math.max(1, Math.round((v1 - v0) / d)), su = (u1 - u0) / nu, sv = (v1 - v0) / nv;
            const hD = (u, v) => base + alto1 * (0.55 + 0.45 * ruido(u, v, 9, s) + 0.25 * ruido(u, v, 3, s + 1));
            for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
              const ua = u0 + su * i, va = v0 + sv * j, n = ruido(ua, va, 14, s + 2);
              const cc = cCopa[Math.floor(ruido(ua, va, 22, s + 3) * 3.99)].clone().multiplyScalar(0.8 + 0.25 * n);
              poly(xVivo, [E(ua, va, hD(ua, va)), E(ua + su, va, hD(ua + su, va)), E(ua + su, va + sv, hD(ua + su, va + sv)), E(ua, va + sv, hD(ua, va + sv))], cc, null, (ua + va) * 0.05, 0, 0.12);
            }
            const bord = (pts, ref) => { for (let k = 0; k + 1 < pts.length; k++) { const [a, b] = [pts[k], pts[k + 1]];
              poly(xVivo, [E(a[0], a[1], HT), E(b[0], b[1], HT), E(b[0], b[1], hD(b[0], b[1])), E(a[0], a[1], hD(a[0], a[1]))], cCopa[0].clone().multiplyScalar(0.62), El(ref)); } };
            const lin2 = (a, b, n) => Array.from({ length: n + 1 }, (_, k) => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
            return { bord, lin2 };
          };
          const D1 = dosel(-UBK, -UL, -VX, VX, 6, HT + 3, 7, 500);
          D1.bord(D1.lin2([-UL, -VB], [-UL, VB], 15), [-UL - 20, 0]);
          for (const sd of [-1, 1]) { const v0 = sd > 0 ? VB : -VX, v1 = sd > 0 ? VX : -VB;
            const D2 = dosel(-UL, -10, v0, v1, 5, HT + 3, 7, 520);
            D2.bord(D2.lin2([-10, v0], [-10, v1], Math.round((v1 - v0) / 5)), [-30, (v0 + v1) / 2]);
            D2.bord(D2.lin2([-UL, sd * VB], [-10, sd * VB], 7), [-30, sd * (VB + 10)]);
            // el manglar de la franja, siguiendo la orilla
            const nm = Math.round(p.manglar * 60);
            for (let i = 0; i < nm; i++) { const v = sd * (VB + 3 + 200 * (i + hz(i * 3 + sd, 380)) / nm), u = orillaU(v, ph) - 4 + 5 * hz(i * 3 + sd, 381);
              mangle(xFijo, xVivo, u, v, 5 + 3 * hz(i * 3 + sd, 382), 7000 + i * 3 + sd); }
            for (let i = 0; i < 26; i++) { const v = sd * (VB + 3 + 120 * hz(i * 5 + sd, 383)), u = -12 - 30 * hz(i * 5 + sd, 384);
              arbol(xFijo, xVivo, u, v, 8 + 5 * hz(i * 5 + sd, 385), 8000 + i * 5 + sd); }
            if (p.manglar <= 0.05) for (let i = 0; i < 30; i++) { const v = sd * (VB + 3 + 200 * hz(i * 7 + sd, 386)), u = orillaU(v, ph) - 6 + 3 * hz(i * 7 + sd, 387);
              arbol(xFijo, xVivo, u, v, 8 + 4 * hz(i * 7 + sd, 388), 9000 + i * 7 + sd); }
          }
          // la otra orilla, baja, a lo lejos
          { const u0 = UX - 60;
            for (let j = 0; j < 40; j++) { const va = -VX + (2 * VX) * j / 40, vb = -VX + (2 * VX) * (j + 1) / 40;
              poly(xFijo, [E(u0, va, -DW), E(u0, vb, -DW), E(u0, vb, HT), E(u0, va, HT)], cLodo.clone().multiplyScalar(0.9), E(u0 - 20, (va + vb) / 2, 0));
              poly(xFijo, [E(u0, va, HT), E(u0, vb, HT), E(UX, vb, HT), E(UX, va, HT)], cHojar, null); }
            const D3 = dosel(u0 + 4, UX, -VX, VX, 12, HT + 2, 8, 540);
            D3.bord(D3.lin2([u0 + 4, -VX], [u0 + 4, VX], 60), [u0 - 30, 0]); }
          // los bordes de afuera, hasta el suelo del mundo
          const falda = (a, b, ref) => { const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 20));
            for (let k = 0; k < n; k++) { const pa = [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n], pb = [a[0] + (b[0] - a[0]) * (k + 1) / n, a[1] + (b[1] - a[1]) * (k + 1) / n];
              const ta = Math.max(0, A(pa[0], pa[1])), tb = Math.max(0, A(pb[0], pb[1]));
              poly(xFijo, [E(pa[0], pa[1], -DB), E(pb[0], pb[1], -DB), E(pb[0], pb[1], tb), E(pa[0], pa[1], ta)], cTurba, El(ref)); } };
          falda([-UBK, -VX], [-UBK, VX], [0, 0]); falda([-UBK, -VX], [UX, -VX], [0, 0]); falda([-UBK, VX], [UX, VX], [0, 0]); falda([UX, -VX], [UX, VX], [0, 0]);
        }

        // ================= las mallas y sus materiales
        const uTi = { value: 0 }, mats = [];
        const matFijo = malla.material({ textura: 0.35 }); mats.push(matFijo);
        const ponerM = (acc, mat, orden, padre) => { if (!acc.idx.length) return null; const m = new THREE.Mesh(malla.geometria(acc), mat); m.frustumCulled = false; m.renderOrder = orden; (padre || scene).add(m); return m; };
        ponerM(fijo, matFijo, 3);
        const matVivo = new THREE.ShaderMaterial({ uniforms: { ...uComun(), uBrillo: { value: 1 }, uTi, uM: { value: M } }, side: THREE.DoubleSide,
          vertexShader: "attribute vec3 color; attribute float aF; attribute vec2 aA; uniform float uTi, uM; varying vec3 vCol, vPos;" +
            "void main(){ vCol = color; vec3 p = position; p.y += aA.x * uM * (sin(uTi * 1.3 + aF) * 0.8 + 0.2 * sin(uTi * 2.1 + aF * 1.7));" +
            " p.x += aA.y * uM * sin(uTi * 0.85 + aF); p.z += aA.y * uM * 0.6 * cos(uTi * 0.7 + aF * 1.3);" +
            " vPos = (modelMatrix * vec4(p, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }",
          fragmentShader: GLSL_COMUN + "uniform float uBrillo; varying vec3 vCol, vPos; void main(){ gl_FragColor = vec4(salida(niebla(vCol * uBrillo, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }" });
        mats.push(matVivo);
        const ponerV = (acc, orden, padre) => { if (!acc.idx.length) return null; const g = malla.geometria(acc); g.setAttribute("aF", new THREE.BufferAttribute(new Float32Array(acc.f), 1)); g.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(acc.a), 2));
          const m = new THREE.Mesh(g, matVivo); m.frustumCulled = false; m.renderOrder = orden; (padre || scene).add(m); return m; };
        ponerV(vivo, 4);
        if (luzA.idx.length) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(luzA.pos), 3)); g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(luzA.col), 3));
          g.setAttribute("aLuz", new THREE.BufferAttribute(new Float32Array(luzA.pos.length / 3).fill(noche ? 1 : 0), 1)); g.computeVertexNormals();
          const mL = malla.material({ luz: true }); mats.push(mL); const m = new THREE.Mesh(g, mL); m.frustumCulled = false; m.renderOrder = 4; scene.add(m); }
        // el agua: modo 0 = el panel de la ventana (dos capas, vetas, rayos), 1 = el espejo (oleaje y destellos)
        const uCapa = { value: 0 }, uKc = { value: 1 };
        const matAgua = (modo, alfa) => {
          const m = new THREE.ShaderMaterial({ uniforms: { ...uComun(), uBrillo: { value: 1 }, uTi, uModo: { value: modo }, uAlfa: { value: alfa }, uNoche: { value: noche ? 1 : 0 },
            cHondo: { value: cAguaH.clone() }, cClaro: { value: cClaro.clone() }, cDulce: { value: cDulce.clone() }, cSal: { value: cSal.clone() }, uDW: { value: DW }, uZH: { value: ZH }, uCapa, uKc, uLim: { value: LIM } },
            transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
            vertexShader: "attribute vec3 color; attribute vec2 aQ; varying vec3 vCol, vPos; varying vec2 vQ; void main(){ vCol = color; vQ = aQ; vPos = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
            fragmentShader: GLSL_COMUN + `uniform float uBrillo, uTi, uModo, uAlfa, uNoche, uDW, uZH, uCapa, uKc, uLim; uniform vec3 cHondo, cClaro, cDulce, cSal; varying vec3 vCol, vPos; varying vec2 vQ;
              void main(){
                vec3 c; float a;
                if (uModo < 0.5) {
                  float z = vQ.y, s = vQ.x, d = clamp(-z / uDW, 0.0, 1.0);
                  // el límite (haloclina): con uLim ondula menos y se afila; nunca número
                  float zh = uZH + (1.0 - 0.8 * uLim) * (0.16 * sin(s * 0.19 + uTi * 0.22) + 0.07 * sin(s * 0.53 - uTi * 0.35));
                  float an = 0.06 * (1.0 - uLim) + 0.012;
                  float arriba = smoothstep(zh - an, zh + an, z);
                  vec3 uno = mix(vCol, cHondo, 0.2 + 0.6 * d);
                  // con límite, cada capa con su tono y su luz: la dulce clara arriba y más honda al bajar; la salobre oscura y quieta
                  float dd = clamp((z - zh) / max(0.05, -zh), 0.0, 1.0), ds = clamp((zh - z) / max(0.05, uDW + zh), 0.0, 1.0);
                  vec3 dul = mix(cDulce, mix(cDulce * 0.84, cDulce * 1.12, dd), uLim);
                  vec3 sal = mix(mix(cSal, cHondo, 0.35 * d), mix(cSal * 1.08, mix(cSal, cHondo, 0.45) * 0.78, ds), uLim);
                  vec3 dos = mix(sal, dul, arriba);
                  c = mix(uno, dos, uCapa);
                  float veta = pow(max(0.0, sin(s * 0.75 + uTi * 1.2 + 2.6 * sin(z * 1.9 + s * 0.11))), 9.0) * arriba;
                  float veta2 = pow(max(0.0, sin(s * 0.33 - uTi * 0.08 + 1.7 * sin(z * 0.9))), 14.0) * (1.0 - arriba);
                  c = mix(c, cClaro, (veta * (0.32 + 0.1 * uLim) + veta2 * 0.08) * uCapa);
                  // la línea del límite: una raya clara y nítida con su sombra justo debajo
                  float w = 0.05 + 0.13 * uLim;
                  float lim = 1.0 - smoothstep(w * 0.55, w, abs(z - zh));
                  float som = smoothstep(0.0, w, zh - z) * (1.0 - smoothstep(w, w * 5.0, zh - z));
                  c = mix(c, cClaro * 1.15, lim * (0.4 + 0.6 * uLim) * uCapa);
                  c *= 1.0 - som * 0.3 * uLim * uCapa;
                  float rayo = pow(max(0.0, sin(s * 0.42 + z * 0.16 + uTi * 0.22 + sin(s * 0.11 + uTi * 0.13) * 2.0)), 8.0) * (1.0 - d) * 0.5;
                  c = mix(c, cClaro, rayo * (0.55 - 0.3 * uNoche) * (1.0 - 0.4 * uLim));
                  float borde = smoothstep(-0.2, 0.0, z);
                  c = mix(c, cClaro, borde * 0.5);
                  float a0 = uAlfa * (0.55 + 0.5 * d) + borde * 0.2 + uCapa * (0.1 + 0.16 * (1.0 - arriba));
                  // con límite, el agua de la ventana tiene cuerpo (una losa de dos aguas, no una pecera): el talud de adentro casi no se ve
                  float a1 = 0.8 + 0.1 * (1.0 - arriba) + borde * 0.1;
                  a = max(mix(a0, max(a0, a1), uLim * uCapa), lim * 0.95 * uLim * uCapa) * uKc;
                } else {
                  float o = sin(vQ.x * 1.5 + uTi * 1.0) * sin(vQ.y * 1.2 - uTi * 0.75) + 0.5 * sin((vQ.x + vQ.y) * 2.8 + uTi * 1.7);
                  c = vCol * (0.92 + 0.07 * o);
                  float brillo = pow(max(0.0, o - 0.85), 2.0) * (0.85 - 0.4 * uNoche);
                  c = mix(c, cClaro, clamp(brillo, 0.0, 0.55));
                  a = uAlfa;
                }
                gl_FragColor = vec4(salida(niebla(c * uBrillo, vPos, gl_FragCoord.xy), gl_FragCoord.xy), a); }` });
          mats.push(m); return m;
        };
        const ponerQ = (acc, mat, orden, padre) => { if (!acc.idx.length) return null; const g = malla.geometria(acc); g.setAttribute("aQ", new THREE.BufferAttribute(new Float32Array(acc.q), 2));
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = orden; (padre || scene).add(m); return m; };
        const mPanel = ponerQ(panel, matAgua(0, oscuro ? 0.48 : 0.46), 9);
        const matEspejo = matAgua(1, oscuro ? 0.8 : 0.78);
        ponerQ(aguaB, matEspejo, 10);
        if (!p.corte) {
          ext = new THREE.Group(); scene.add(ext);
          const mx = new THREE.Mesh(malla.geometria(xFijo), matFijo); mx.frustumCulled = false; mx.renderOrder = 3; ext.add(mx);
          ponerV(xVivo, 4, ext); ponerQ(aguaX, matEspejo, 10, ext);
        }

        // ================= las partículas que flotan en el agua de la ventana (puro de t)
        let mPart = null;
        { const NP = 260, pos = [], fa = [];
          for (let i = 0, k = 0; i < 900 && k < NP; i++) {
            const lado = i % 3, u = lado === 0 ? UC - 0.4 - 5 * hz(i, 390) : 6 + (UC - 6.5) * hz(i, 390), v = lado === 0 ? -VB + 0.5 + (2 * VB - 1) * hz(i, 391) : (lado === 1 ? -1 : 1) * (VB - 0.4 - 4 * hz(i, 391));
            const zb = A(u, v), z = zb + (0 - zb) * (0.05 + 0.9 * hz(i, 392));
            if (zb > -1) continue;
            pos.push(...E(u, v, z)); fa.push(hz(i, 393) * TAU, 0.6 + 0.8 * hz(i, 394)); k++;
          }
          const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("aF", new THREE.BufferAttribute(new Float32Array(fa), 2));
          const mat = new THREE.ShaderMaterial({ uniforms: { uTi, uM: { value: M }, cA: { value: L("luz").lerp(cAgua, 0.35) }, uK: { value: noche ? 0.35 : 0.28 }, uKc, uPx: { value: (1.6 + (noche ? 0.4 : 0)) * ctx.W / 1080 } },
            transparent: true, depthWrite: false,
            vertexShader: "attribute vec2 aF; uniform float uTi, uM, uPx; varying float vA; void main(){ vec3 p = position + uM * vec3(0.3 * sin(uTi * 0.21 + aF.x), 0.25 * sin(uTi * 0.17 * aF.y + aF.x * 2.0), 0.3 * cos(uTi * 0.19 + aF.x * 1.3)); vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = uPx * aF.y * 1.6; vA = 0.6 + 0.4 * sin(uTi * 0.7 + aF.x * 3.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uK, uKc; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * uKc * vA * (1.0 - smoothstep(0.3, 1.0, r)); if (a < 0.003) discard; gl_FragColor = vec4(srgb(cA), a); }" });
          mPart = new THREE.Points(g, mat); mPart.frustumCulled = false; mPart.renderOrder = 8; scene.add(mPart);
        }

        // ================= el halo de las lámparas y su reflejo en el agua (de noche)
        let halo = null;
        if (noche && lamparas.length) {
          const pos = [], tam = [];
          for (const c0 of lamparas) { pos.push(...c0); tam.push(3.2 * M); }
          for (const c0 of lamparas) { pos.push(c0[0], y0 + (DB + 0.03) * M, c0[2]); tam.push(5.5 * M); }
          const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("aS", new THREE.BufferAttribute(new Float32Array(tam), 1));
          const mat = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 }, uTi, cA: { value: cLuz.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "attribute float aS; uniform float uPx; varying float vI; void main(){ vI = float(gl_VertexID); vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(aS * uPx / max(1e-3, -mv.z), 2.0, 260.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uTi; varying float vI; void main(){ vec2 q = gl_PointCoord - 0.5; float r = length(q) * 2.0; if (r > 1.0) discard; float a = exp(-r * r * 5.0) * 0.5 + exp(-r * r * 40.0) * 0.5; a *= 0.9 + 0.1 * sin(uTi * 3.0 + vI); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          halo = new THREE.Points(g, mat); halo.frustumCulled = false; halo.renderOrder = 11; scene.add(halo);
        }

        // ================= el manatí: cuerpo torneado (sin aleta dorsal), aletas delanteras y la cola en pala
        const NMT = clamp(p.manatis | 0, 0, 2), manatis = [];
        if (NMT) {
          const perfil = [[-1.18, 0.0], [-1.15, 0.2], [-1.0, 0.3], [-0.75, 0.4], [-0.4, 0.52], [0.0, 0.6], [0.35, 0.6], [0.7, 0.53], [1.0, 0.42], [1.2, 0.35], [1.38, 0.29], [1.5, 0.23], [1.57, 0.15], [1.61, 0.0]];
          const rAt = (x) => { for (let i = 1; i < perfil.length; i++) if (x <= perfil[i][0]) { const [a, ra] = perfil[i - 1], [b, rb] = perfil[i], t = (x - a) / (b - a), s = t * t * (3 - 2 * t); return ra + (rb - ra) * s; } return 0; };
          const yc = (x) => -0.07 * liso(0.9, 1.55, x);
          const body = { pos: [], col: [], idx: [] };
          const NQ = 40, NA = 22;
          for (let i = 0; i <= NQ; i++) {
            const x = -1.18 + (1.61 + 1.18) * i / NQ, rr = rAt(x), xn = Math.min(1.6, x + 0.02), dr = (rAt(xn) - rAt(Math.max(-1.18, x - 0.02))) / 0.04;
            for (let j = 0; j <= NA; j++) {
              const a = -Math.PI / 2 + TAU * j / NA, s = Math.sin(a), cz = Math.cos(a);
              const ry = rr * (s < 0 ? 0.8 : 0.9), rz = rr * (x > 1.35 ? 1.12 : 1.0), y = yc(x) + ry * s, z = rz * cz;
              let c = cManati.clone().lerp(cManatiV, liso(-0.1, -0.8, s));
              const n1 = ruido(x * 2.3, a * 1.4, 1, 400);
              if (s > 0.2) c.lerp(cManatiA, 0.35 * liso(0.55, 0.85, n1));                              // algas en el lomo
              c.multiplyScalar(0.93 + 0.07 * Math.sin(x * 26 + 1.3 * Math.sin(a * 3)) * liso(0.75, 1.2, x) + 0.06 * (ruido(x * 6, a * 3, 1, 401) - 0.5));   // pliegues del cuello y piel
              if (x > 1.5 && s > -0.4 && s < 0.5) c.multiplyScalar(0.85);                                 // el hocico con sus cerdas
              const nn = [-dr, s * 1.1, cz], ln = Math.hypot(...nn) || 1;
              const l = 0.35 + 0.65 * sombra(nn[0] / ln, nn[1] / ln, nn[2] / ln);
              body.pos.push(x, y, z); body.col.push(c.r * l, c.g * l, c.b * l);
            }
            if (i) for (let j = 0; j < NA; j++) { const a = (i - 1) * (NA + 1) + j, b = a + NA + 1; body.idx.push(a, b, a + 1, a + 1, b, b + 1); }
          }
          // ojos chicos y fosas nasales arriba del hocico
          const disco = (cx, cy, cz, rr, nz, col) => { const q0 = body.pos.length / 3; body.pos.push(cx, cy, cz); body.col.push(col.r, col.g, col.b);
            for (let k = 0; k <= 10; k++) { const t = TAU * k / 10; body.pos.push(cx + rr * Math.cos(t) * (nz ? 1 : 0.6), cy + rr * Math.sin(t) * (nz ? 1 : 0.4), cz + (nz ? 0 : rr * Math.cos(t))); body.col.push(col.r, col.g, col.b); }
            for (let k = 1; k <= 10; k++) body.idx.push(q0, q0 + k, q0 + k + 1); };
          for (const sd of [1, -1]) { disco(1.3, 0.04, sd * (rAt(1.3) * 1.0 + 0.004), 0.028, true, cOjo); }
          for (const sd of [1, -1]) { const q0 = body.pos.length / 3, cx = 1.56, cy = yc(1.56) + rAt(1.56) * 0.9 + 0.004, cz = sd * 0.05;
            body.pos.push(cx, cy, cz); body.col.push(cOjo.r, cOjo.g, cOjo.b);
            for (let k = 0; k <= 8; k++) { const t = TAU * k / 8; body.pos.push(cx + 0.022 * Math.cos(t), cy, cz + 0.014 * Math.sin(t)); body.col.push(cOjo.r, cOjo.g, cOjo.b); }
            for (let k = 1; k <= 8; k++) body.idx.push(q0, q0 + k, q0 + k + 1); }
          const gBody = malla.geometria(body);
          // la aleta delantera (una pala aplastada desde su base) y la cola en pala (disco redondo, horizontal)
          const aleta = { pos: [], col: [], idx: [] };
          gema(aleta, [0.2, -0.02, 0], 0.27, 0.12, 0.045, 0, cManati.clone().multiplyScalar(0.92), 0, 0, 0, ico1, 0.35);
          const gAleta = malla.geometria(aleta);
          const cola = { pos: [], col: [], idx: [] };
          { const out = []; for (let k = 0; k <= 24; k++) { const t = -Math.PI / 2 + Math.PI * k / 24, ra = 0.42; out.push([-0.12 - ra * 1.05 * Math.cos(t) * (0.9 + 0.1 * Math.cos(2 * t)), 0, ra * 1.15 * Math.sin(t)]); }
            const P = [[0.05, 0, 0.16]].concat(out.map((q) => [q[0] - 0.2 * (1 - Math.abs(q[2]) / 0.5), 0, q[2]])).concat([[0.05, 0, -0.16]]);
            const top = P.map((q) => [q[0], 0.05, q[2]]), bot = P.map((q) => [q[0], -0.05, q[2]]);
            const lT = 0.35 + 0.65 * sombra(0, 1, 0), lB = 0.35 + 0.65 * sombra(0, -1, 0), cc = cManati.clone().multiplyScalar(0.9);
            const q0 = cola.pos.length / 3; cola.pos.push(-0.25, 0.06, 0); cola.col.push(cc.r * lT, cc.g * lT, cc.b * lT);
            for (const q of top) { cola.pos.push(...q); cola.col.push(cc.r * lT, cc.g * lT, cc.b * lT); }
            for (let k = 1; k < top.length; k++) cola.idx.push(q0, q0 + k, q0 + k + 1);
            const q1 = cola.pos.length / 3; cola.pos.push(-0.25, -0.06, 0); cola.col.push(cc.r * lB, cc.g * lB, cc.b * lB);
            for (const q of bot) { cola.pos.push(...q); cola.col.push(cc.r * lB, cc.g * lB, cc.b * lB); }
            for (let k = 1; k < bot.length; k++) cola.idx.push(q1, q1 + k + 1, q1 + k);
            for (let k = 0; k + 1 < top.length; k++) { const a = q0 + 1 + k, b = q1 + 1 + k; cola.idx.push(a, b, a + 1, a + 1, b, b + 1); } }
          const gCola = malla.geometria(cola);
          // transparente de nombre (alfa casi 1) para dibujarse DESPUÉS del panel de la ventana (9) y ANTES del espejo (10): la ventana
          // no lo lava y el espejo sí; escribe su profundidad y lleva un tinte de agua
          const matM = malla.material({ alfa: 0.999 }); matM.depthWrite = true; matM.uniforms.cTinte.value.copy(cSal.clone().lerp(cDulce, 0.5)); matM.uniforms.uTinte.value = 0.16; mats.push(matM);
          for (let i = 0; i < NMT; i++) {
            const g = new THREE.Group(); scene.add(g);
            const mb = new THREE.Mesh(gBody, matM); mb.frustumCulled = false; mb.renderOrder = 9.5; mb.userData.sinSombra = true; g.add(mb);
            const mc = new THREE.Mesh(gCola, matM); mc.frustumCulled = false; mc.renderOrder = 9.5; mc.userData.sinSombra = true; mc.position.set(-1.12, 0.0, 0); g.add(mc);
            const fl = [1, -1].map((sd) => { const m = new THREE.Mesh(gAleta, matM); m.frustumCulled = false; m.renderOrder = 9.5; m.userData.sinSombra = true; m.position.set(0.95, -0.24, sd * 0.47); m.scale.set(1, 1, sd); g.add(m); return m; });
            const { u: uM, vc, Av } = MANATI[i];
            manatis.push({ g, mc, fl, u: uM, vc, Av, w: TAU / (52 + 14 * hz(i, 410)), f0: hz(i, 411) * TAU, Tb: 30 + 9 * hz(i, 412), tb0: (i === 0 ? 4 : 19) + 3 * hz(i, 413), sem: i });
          }
        }
        const anillo = (() => { const g = new THREE.RingGeometry(0.75, 1, 40); g.rotateX(-Math.PI / 2);
          const mat = new THREE.ShaderMaterial({ uniforms: { cA: { value: cClaro.clone() }, uA: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
            vertexShader: "varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uA; void main(){ gl_FragColor = vec4(srgb(cA), uA); }" });
          return Array.from({ length: Math.max(1, NMT) * 2 }, () => { const m = new THREE.Mesh(g, mat.clone()); m.frustumCulled = false; m.renderOrder = 11; m.visible = false; scene.add(m); return m; }); })();
        const salpica = MAQ.PARTICULAS ? MAQ.PARTICULAS.nube(ctx, 60, "salpica") : null;
        // dónde va cada manatí en t (local): pace junto al fondo, da la vuelta (por el lado de la ventana) y sube a respirar.
        // Su altura es la del fondo de siempre (`alto` sin hondura): con `fondo_alto` < 1 el fondo baja y él nada a media
        // agua, en la salobre bajo la capa dulce; con `manati_escala` (1–1.6) es más grande y su vientre no toca el fondo
        const manatiEn = (Mt, t) => {
          const v = Mt.vc + Mt.Av * Math.sin(Mt.w * t + Mt.f0), dv = Mt.Av * Mt.w * Math.cos(Mt.w * t + Mt.f0), sg = clamp(dv / (Mt.Av * Mt.w) * 2.2, -1, 1);
          const zg = alto(Mt.u, v, ph) + 0.78 * ESC, zs = -0.62 * ESC, tc = ((t - Mt.tb0) % Mt.Tb + Mt.Tb) % Mt.Tb;
          let z, pitch, resp = -1;
          if (tc < 6) { const k = liso(0, 6, tc); z = zg + (zs - zg) * k; pitch = 0.5 * Math.sin(Math.PI * Math.min(1, tc / 6) * 0.8) + 0.05; }
          else if (tc < 9) { z = zs + 0.04 * Math.sin((tc - 6) * 2); pitch = 0.36 - 0.06 * (tc - 6) / 3; resp = tc - 6; }
          else if (tc < 16) { const k = liso(9, 16, tc); z = zs + (zg - zs) * k; pitch = -0.42 * Math.sin(Math.PI * (tc - 9) / 7) + 0.18 * (1 - k); }
          else { z = zg + 0.07 * Math.sin(t * 0.9 + Mt.f0); pitch = -0.16 + 0.05 * Math.sin(t * 0.7 + Mt.f0); }
          return { u: Mt.u, v, z, th: Math.PI / 2 * sg, pitch, resp, nado: Math.abs(dv) + (tc < 16 ? 0.6 : 0) };
        };

        // ================= las lanchas (objeto `lancha`, sin toldo): la que llega por su camino, las amarradas y la que cruza
        const NL = clamp(p.lanchas | 0, 0, 3), poseL = [];
        // con el muelle más al sur (`muelle_v` < 12), la lancha baja antes hacia la tierra: nunca pasa junto al manatí
        const sL = clamp((PUB.VM - VM) / 12, 0, 1);
        const P0 = p.corte ? [UC - 5, VB - 3] : [110, 60], P1 = p.corte ? [UC - 5 - 7 * sL, VM + 5 + 3 * sL] : [60, 22], P2 = [24, VM + 2.6], P3 = [10, VM + 2.6];
        const ruta = (() => { const N = 80, pts = [], ac = [0];
          for (let i = 0; i <= N; i++) { const t = i / N, a = (1 - t) ** 3, b = 3 * (1 - t) ** 2 * t, c = 3 * (1 - t) * t * t, d = t ** 3; pts.push([a * P0[0] + b * P1[0] + c * P2[0] + d * P3[0], a * P0[1] + b * P1[1] + c * P2[1] + d * P3[1]]); }
          for (let i = 1; i <= N; i++) ac.push(ac[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
          const Lr = ac[N];
          return { Lr, en(s) { const x = clamp(s, 0, 1) * Lr; let i = 1; while (i < N && ac[i] < x) i++; const f = (x - ac[i - 1]) / ((ac[i] - ac[i - 1]) || 1), a = pts[i - 1], b = pts[i];
            return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, b[0] - a[0], b[1] - a[1]]; } }; })();
        const flL = NL ? ctx.flota("lancha", NL, { tamano: K, lev: 0, orden: 6, semilla: (p.semilla + 7) % 97, pieza: p.id, pose: (i) => poseL[i] }) : null;
        // los cayucos (por defecto ninguno)
        const NC = clamp(p.cayucos | 0, 0, 2);
        const flC = NC ? ctx.flota("cayuco", NC, { tamano: K, lev: 0, orden: 6, semilla: (p.semilla + 3) % 97, pieza: p.id, pose: "remar" }) : null;
        // la gente del rancho (biblioteca de personajes), en la baranda mirando el agua
        // (los dos primeros en la baranda del costado; 3.º y 4.º en la punta, de cara al agua abierta; 5.º y 6.º en el pasillo, llegando)
        const NPe = p.muelle ? clamp(p.en_muelle | 0, 0, 6) : 0, posesP = ["gesticular", "de_pie", "hablar", "de_pie", "de_pie", "hablar"];
        const SITIOS = [[RU0 + 2.0, VM - RV + 0.75, -Math.PI / 2 + 0.25], [RU0 + 3.1, VM - RV + 0.8, -Math.PI / 2 - 0.1], [RU1 - 0.8, VM - 0.9, 0.15], [RU1 - 0.85, VM + 1.4, -0.1],
          [RU0 - 1.4, VM - 0.4, 0.35], [RU0 - 2.6, VM + 0.35, -0.5]];
        const PJ = p.personajes !== false && !!MAQ.GENTE;
        const opP = { tamano: K, orden: 6, semilla: (p.semilla * 11 + np * 5) % 997, pose: (j) => posesP[j % posesP.length] };
        const flP = NPe ? (PJ ? MAQ.GENTE.flota(ctx, ["vecina_urbana", "vecino_urbano", "universitaria", "joven_urbano"], NPe, opP) : ctx.flota("persona", NPe, opP)) : null;

        // ================= las aves (genéricas): zancudas claras en el lodo que picotean y otras que vuelan en círculo
        const NAV = clamp(p.aves | 0, 0, 8), NVU = Math.floor(NAV / 3), NZA = NAV - NVU, aves = [];
        if (NAV) {
          const matA = malla.material({}); mats.push(matA);
          const cuerpoZ = { pos: [], col: [], idx: [] }, cuelloZ = { pos: [], col: [], idx: [] };
          gema(cuerpoZ, [0, 0.66, 0], 0.24, 0.12, 0.13, 0, cAve, 0, 0, 0, ico1, 0.45);
          tubo(cuerpoZ, [-0.2, 0.68, 0], [-0.4, 0.62, 0], 0.07, 0.02, 6, cAve);
          for (const sd of [1, -1]) { tubo(cuerpoZ, [0.0, 0.6, sd * 0.05], [0.02, 0.32, sd * 0.06], 0.014, 0.012, 5, cAveO); tubo(cuerpoZ, [0.02, 0.32, sd * 0.06], [0.0, 0.0, sd * 0.07], 0.012, 0.01, 5, cAveO); }
          const N0 = [0.18, 0.7, 0], N1 = [0.26, 0.86, 0], N2 = [0.2, 1.0, 0], H0 = [0.24, 1.06, 0];
          tubo(cuelloZ, N0, N1, 0.045, 0.035, 6, cAve); tubo(cuelloZ, N1, N2, 0.035, 0.03, 6, cAve);
          gema(cuelloZ, H0, 0.06, 0.04, 0.045, 0, cAve, 0, 0, 0, ico1, 0.45);
          tubo(cuelloZ, [0.28, 1.06, 0], [0.45, 1.03, 0], 0.016, 0.003, 6, cPico);
          const gCZ = malla.geometria(cuerpoZ), gNZ = malla.geometria(cuelloZ);
          // sitios en el agua baja de la orilla (lejos del muelle)
          for (let i = 0, k = 0; i < 80 && k < NZA; i++) {
            const v = -VB + 3 + (2 * VB - 6) * hz(i, 420);
            let u = orillaU(v, ph) - 1; for (let it = 0; it < 30 && A(u, v) > -0.12; it++) u += 0.15;
            if (!lejosMuelle(u, v, 4)) continue;
            const g = new THREE.Group(); scene.add(g);
            const mb = new THREE.Mesh(gCZ, matA); mb.frustumCulled = false; mb.renderOrder = 9.5; g.add(mb);
            const mn = new THREE.Mesh(gNZ, matA); mn.frustumCulled = false; mn.renderOrder = 5; g.add(mn);
            const pz = E(u, v, Math.max(A(u, v), -0.3));
            g.position.set(pz[0], pz[1], pz[2]); g.scale.setScalar(M * (0.95 + 0.15 * hz(i, 421)));
            aves.push({ tipo: "z", g, mn, rot: r + (hz(i, 422) < 0.5 ? 0.3 : -0.3) + (hz(i, 423) - 0.5) * 1.2, ph: hz(i, 424) * 20 });
            k++;
          }
          // las que vuelan: cuerpo oscuro y alas que baten
          const cuerpoV = { pos: [], col: [], idx: [] }, alaV = { pos: [], col: [], idx: [] };
          gema(cuerpoV, [0, 0, 0], 0.3, 0.09, 0.1, 0, cAveO, 0, 0, 0, ico1, 0.45);
          tubo(cuerpoV, [0.25, 0.02, 0], [0.45, 0.05, 0], 0.045, 0.03, 6, cAveO); tubo(cuerpoV, [0.45, 0.05, 0], [0.58, 0.04, 0], 0.016, 0.003, 5, cPico);
          poly(alaV, [[0.12, 0, 0], [-0.12, 0, 0], [-0.2, 0, 0.55], [0.0, 0, 0.75], [0.1, 0, 0.4]], cAveO.clone().multiplyScalar(1.1), null);
          const gCV = malla.geometria(cuerpoV), gAV = malla.geometria(alaV);
          for (let i = 0; i < NVU; i++) {
            const g = new THREE.Group(); scene.add(g);
            const mb = new THREE.Mesh(gCV, matA); mb.frustumCulled = false; mb.renderOrder = 9.5; g.add(mb);
            const al = [1, -1].map((sd) => { const m = new THREE.Mesh(gAV, matA); m.frustumCulled = false; m.renderOrder = 5; m.scale.set(1, 1, sd); g.add(m); return m; });
            aves.push({ tipo: "v", g, al, cu: 18 + 6 * hz(i, 430), cv: -6 + 10 * hz(i, 431), R: 16 + 10 * hz(i, 432), h: 13 + 5 * hz(i, 433), w: (0.12 + 0.05 * hz(i, 434)) * (i % 2 ? -1 : 1), f0: hz(i, 435) * TAU });
          }
        }

        const S = { id: p.id, mats, uTi, uCapa, uKc, mPanel, mPart, ext, manatis, manatiEn, anillo, salpica, flL, poseL, NL, ruta, flC, NC, flP, NPe, SITIOS, aves, halo,
          E, W2, M, K, r, ux, uy, y0, p, P3, VM, DB, ESC };
        PUB.piezas[p.id] = { manati: (t, i) => { const Mt = manatis[i || 0]; return Mt ? manatiEn(Mt, t) : null; }, E, DW, DB, escala: ESC };
        return S;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const p = s.p, b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.22 * kb;
        s.uTi.value = t;
        // LA FASE MANDA: lo escrito por un evento; si no, el parámetro
        const kc = clamp(ctx.faseEscrita(s.id, "corte") ? ctx.fase(s.id, "corte") : (p.corte ? 1 : 0), 0, 1);
        const kl = clamp(ctx.faseEscrita(s.id, "lancha") ? ctx.fase(s.id, "lancha") : p.llegada, 0, 1);
        const kcap = clamp(ctx.faseEscrita(s.id, "capa") ? ctx.fase(s.id, "capa") : p.capa_dulce, 0, 1);
        s.uCapa.value = kcap; s.uKc.value = kc;
        if (s.mPanel) s.mPanel.visible = kc > 0.005;
        if (s.ext) { const k = kc * kc * (3 - 2 * kc); s.ext.position.y = -k * (s.DB + 25) * s.M; s.ext.visible = kc < 0.995; }
        const W = (u, v) => s.W2(u, v), dirW = (du, dv) => [du * s.ux - dv * s.uy, du * s.uy + dv * s.ux];
        // el manatí
        if (s.salpica) s.salpica.limpiar();
        s.manatis.forEach((Mt, i) => {
          const q = s.manatiEn(Mt, t), P = s.E(q.u, q.v, q.z), [dx, dy] = dirW(Math.cos(q.th), Math.sin(q.th));
          Mt.g.position.set(P[0], P[1], P[2]); Mt.g.scale.setScalar(s.M * s.ESC);
          Mt.g.rotation.set(0, Math.atan2(dy, dx), q.pitch);
          const amp = 0.16 + 0.12 * Math.min(1, q.nado);
          Mt.mc.rotation.set(0, 0, amp * Math.sin(t * 1.7 + Mt.f0));
          Mt.fl.forEach((m, k) => m.rotation.set((k ? -1 : 1) * 0.15, -0.55 + 0.18 * Math.sin(t * 1.1 + Mt.f0 + k), -0.35 + 0.12 * Math.sin(t * 1.1 + Mt.f0 + k * 0.5)));
          // la respiración: la nariz rompe el agua con su anillo y su salpicadura
          const an = s.anillo[i * 2], an2 = s.anillo[i * 2 + 1];
          const tr = q.resp;
          const nx = q.u + Math.cos(q.th) * 1.55 * s.ESC * Math.cos(q.pitch), ny = q.v + Math.sin(q.th) * 1.55 * s.ESC * Math.cos(q.pitch);
          const [wx, wy] = W(nx, ny);
          for (const [m, d] of [[an, 0], [an2, 0.8]]) {
            const k = tr >= d ? (tr - d) / 2.6 : -1;
            if (k >= 0 && k < 1) { const Q = s.E(nx, ny, 0.03); m.visible = true; m.position.set(Q[0], Q[1], Q[2]); m.scale.setScalar(s.M * s.ESC * (0.3 + 1.6 * k)); m.material.uniforms.uA.value = 0.55 * (1 - k) * (1 - k); }
            else m.visible = false;
          }
          if (s.salpica && tr >= 0) s.salpica.rafaga(tr, { x: wx, y: wy, lev: 0.02, radio_m: 0.7 * s.K * s.ESC, alto_m: 0.7 * s.K * s.ESC, dur: 1.3, cuantas: 22, semilla: 31 + i, k: 1 });
        });
        if (s.salpica) s.salpica.listo();
        // las lanchas: la 1.ª llega por su camino (fase «lancha»), frena y se queda; las otras amarradas o cruzando lejos
        if (s.flL) {
          for (let i = 0; i < s.NL; i++) {
            let u, v, du, dv, vel = 0, pose, k = 1;
            if (i === 0) {
              if (kl >= 0.995) { [u, v] = s.P3; du = -1; dv = 0; pose = { nombre: "amarrada", pasajeros: p.visitantes, toldo: false }; }
              else { const q = s.ruta.en(kl); [u, v, du, dv] = q; vel = kl > 0 ? 0.4 + 4.2 * Math.pow(Math.sin(Math.PI * Math.min(1, kl * 0.9 + 0.1)), 0.7) * (1 - 0.7 * kl) : 0;
                pose = { nombre: "navegar", pasajeros: p.visitantes, toldo: false }; }
            } else if (i === 1) { u = 6.5; v = s.VM - 2.6; du = 1; dv = 0; pose = { nombre: "amarrada", pasajeros: 0, toldo: false }; }
            else if (p.corte) { u = RU1 + 2.5; v = s.VM; du = 0; dv = 1; pose = { nombre: "amarrada", pasajeros: 0, toldo: false }; }
            else { const f = ((t / 150 + 0.37) % 1 + 1) % 1; u = 190; v = -VX + 60 + (2 * VX - 120) * f; du = 0; dv = 1; vel = 5; pose = { nombre: "navegar", pasajeros: 3, toldo: false };
              k = Math.min(1, f / 0.05, (1 - f) / 0.05) * (1 - kc); }
            s.poseL[i] = pose;
            const [x, y] = W(u, v), [dx, dy] = dirW(du, dv), n = Math.hypot(dx, dy) || 1;
            s.flL.poner(i, x, y, dx / n, dy / n, k, 0, vel);
          }
          s.flL.listo();
        }
        // los cayucos: van y vienen lejos del muelle
        if (s.flC) {
          for (let i = 0; i < s.NC; i++) {
            const w = TAU / (70 + 20 * i), A0 = p.corte ? 11 : 60, vc = p.corte ? -12 : 0, uu = p.corte ? UC - 14 - 5 * i : 75 + 30 * i;
            const v = vc + A0 * Math.sin(w * t + i * 2.1), dv = Math.cos(w * t + i * 2.1), sg = clamp(dv * 3, -1, 1), th = Math.PI / 2 * sg;
            const [x, y] = W(uu, v), [dx, dy] = dirW(Math.cos(th), Math.sin(th));
            s.flC.poner(i, x, y, dx, dy, p.corte ? 1 : 1 - kc, 0, 1.2 * Math.abs(dv));
          }
          s.flC.listo();
        }
        // la gente del rancho
        if (s.flP) { for (let j = 0; j < s.NPe; j++) { const [u, v, th] = s.SITIOS[j], [x, y] = W(u, v), [dx, dy] = dirW(Math.cos(th), Math.sin(th)); s.flP.poner(j, x, y, dx, dy, 1, 0, 0); } s.flP.listo(); }
        // las aves
        for (const Av of s.aves) {
          if (Av.tipo === "z") {
            const c = ((t + Av.ph) % 9) / 9, pica = c > 0.62 && c < 0.8 ? Math.sin(Math.PI * (c - 0.62) / 0.18) : 0;
            Av.g.rotation.set(0, Av.rot + 0.25 * Math.sin(t * 0.13 + Av.ph), 0);
            // el cuello y la cabeza giran en la base del cuello (picotear): la base se queda donde está
            const pv = [0.18, 0.7, 0], a = -1.05 * pica + 0.06 * Math.sin(t * 1.3 + Av.ph), ca = Math.cos(a), sa = Math.sin(a);
            Av.mn.rotation.set(0, 0, a);
            Av.mn.position.set(pv[0] - (pv[0] * ca - pv[1] * sa), pv[1] - (pv[0] * sa + pv[1] * ca), 0);
          } else {
            const a = Av.f0 + Av.w * t, u = Av.cu + Av.R * Math.cos(a), v = Av.cv + Av.R * Math.sin(a), P = s.E(u, v, Av.h + 0.8 * Math.sin(t * 0.4 + Av.f0));
            const du = -Math.sin(a) * Math.sign(Av.w), dv = Math.cos(a) * Math.sign(Av.w), [dx, dy] = dirW(du, dv);
            Av.g.position.set(P[0], P[1], P[2]); Av.g.scale.setScalar(s.M * 1.4); Av.g.rotation.set(0, Math.atan2(dy, dx), 0);
            const bat = Math.sin(t * 5.5 + Av.f0);
            Av.al.forEach((m, k) => m.rotation.set((k ? 1 : -1) * 0.55 * bat, 0, 0));
          }
        }
        if (s.halo) s.halo.material.uniforms.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
