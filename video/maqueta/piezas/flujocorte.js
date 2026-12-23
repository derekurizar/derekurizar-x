// Pieza «flujocorte» (ficha: flujocorte.json; reglas: scripts/maqueta_tipos/flujocorte.py): una ladera de volcán genérica
// cortada de perfil con su cauce (esquema, no a escala, sin lugar real) para contar cómo nace y cómo corre un flujo
// piroclástico. Centrada en `lugar` y orientada por `rumbo` (u: de la cumbre al pie, el sentido en que baja el flujo; v: hacia
// el fondo; la cara del corte es v = −WV). Todo en METROS × `tamano`; z = altura sobre el pie del bloque, que baja D.
// - EL ESCENARIO: el cono con su cráter cerca de la cara del corte; roca y ceniza desnudas arriba, matorral, bosque en la
//   ladera media y campos en el llano; la ESTRUCTURA DE COLAPSO del flanco alto (una olla somera); el CAUCE, una barranca de
//   fondo de arena gris oscura con crestas de bloques que serpentea hasta el pie; las caras del bloque en capas de lava y
//   ceniza paralelas a la ladera; el vapor claro de la cumbre (siempre; de noche, un brillo leve en el cráter).
// - LAS FASES (la fase manda: lo que escribe un evento `fase`; sin ninguno, el parámetro `fase`):
//   columna  0–0.42 la columna sube desde el cráter, 0.42–0.6 se frena y se ensancha arriba, 0.6–1 se desploma: cae alrededor
//            del cráter y rueda por los flancos.
//   derrumbe lo acumulado en la olla del flanco (bloques) falla por partes, de la más baja a la más alta, y baja al cauce
//            con su polvo.
//   correr   tres pulsos sucesivos bajan por el cauce: la BASE DENSA pegada al suelo (gris oscuro, con bloques que ruedan) y
//            encima la NUBE turbulenta, gris más oscura que el vapor y algo más ancha que el cauce; cada pulso deja depósito.
//   cauce    la base se queda en el cauce (el depósito con sus bloques) y la nube se separa: sube, se abre a favor del viento
//            y suelta ceniza; el depósito echa hilos de vapor.
// - Sin brillo en el flujo (ni de día ni de noche); sin gente, casas ni vehículos; sin texto ni números.
// PUBLICA en MAQ.FLUJOCORTE: {alto, vc, cono, constantes, piezas[id] = {W2(u, v) → [x, y], E(u, v, z) → [x, y, z] three,
// crater() → [x, y, z], estado → {columna, derrumbe, correr, cauce, frentes: [s0, s1, s2] (m por el cauce), largo}}}.
(function (MAQ) {
  const L = 1000, WV = 400, D = 120, TAU = 2 * Math.PI;
  const HC = 700, R0 = 1350, UC = -560, VCO = -WV + 40;   // el corte pasa casi por el eje: la cara es la sección entera del cono
  const UH = -330, US = -395, VC0 = -WV + 12, WC = 34, UFIN = 950;   // el cauce corre pegado a la cara del corte: el corte lo parte
  const T = 16, LP = 260, NPUL = 3, VMIN = -WV + 1.2;
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const fase = (s) => ((s * 0.6180339887) % 1) * TAU;
  const vc = (u, ph) => VC0 + 5 * Math.sin(u / 230 + ph) + 2 * Math.sin(u / 97 + 2 * ph);
  const prof = (u) => 24 * liso(UH - 10, UH + 110, u) * (1 - 0.35 * liso(300, 1000, u));
  const cono = (u, v) => {
    const r = Math.hypot(u - UC, (v - VCO) * 1.1);
    const H = r < R0 ? HC * Math.pow(1 - r / R0, 1.6) : 0;
    return [H - 46 * Math.exp(-(r / 44) * (r / 44)), r];
  };
  const alto = (u, v, ph) => {
    let [h, r] = cono(u, v);
    h += 5 * Math.sin(u / 83 + ph) * Math.sin(v / 71 + 0.5 * ph) * liso(60, 260, r);
    h += 3 * Math.sin(u / 140 + ph) * Math.sin(v / 120) * liso(R0 - 200, R0 + 100, r);
    const vs = vc(US, ph);
    h -= 30 * Math.exp(-((u - US) / 70) * ((u - US) / 70) - ((v - vs) / 80) * ((v - vs) / 80));
    if (u > UH - 60) { const d = Math.abs(v - vc(u, ph)) / WC; h -= prof(u) * (1 - liso(0.5, 1.0, d)); }
    return h;
  };
  MAQ.FLUJOCORTE = { alto, vc, cono, L, WV, D, HC, R0, UC, VCO, UH, US, WC, T, LP, piezas: {} };
  const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
  const HCOL = (a) => 130 + 300 * Math.min(1, Math.max(0, a));   // hasta dónde sube la columna (m sobre el cráter): cabe en el cuadro
  const DEF = { columna: { columna: 0.5 }, derrumbe: { derrumbe: 0.45 }, correr: { derrumbe: 1, correr: 0.55 },
    cauce: { derrumbe: 1, correr: 1, cauce: 0.6 } };

  MAQ.PIEZAS.flujocorte = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      const ico = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      // ---- los tonos (todos del estilo)
      const cGris = tonos.muro.clone().lerp(tonos.asfalto, 0.5);
      const cRoca = C("tierra_media", "secundario").lerp(tonos.asfalto, 0.55).multiplyScalar(oscuro ? 0.95 : 0.72);
      const cCeniza = cGris.clone().lerp(C("tierra_media", "secundario"), 0.25).multiplyScalar(oscuro ? 1.0 : 0.86);
      const cMatorral = tonos.campo2.clone().lerp(cCeniza, 0.45);
      const cBosque = tonos.verde.clone().lerp(tonos.campo2, 0.3).multiplyScalar(oscuro ? 0.95 : 0.72);
      const cCampo = tonos.campo.clone().lerp(tonos.verde, 0.2);
      const cCampo2 = tonos.campo2.clone().lerp(tonos.arena, 0.25);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.15).multiplyScalar(oscuro ? 1.2 : 0.8);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
      const cLecho = tonos.asfalto.clone().lerp(tonos.arena, 0.5).multiplyScalar(oscuro ? 1.05 : 0.95);
      const cPared = cRoca.clone().lerp(C("tierra_alta", "secundario"), 0.2);
      const cLava = tonos.asfalto.clone().lerp(C("tierra_media", "secundario"), 0.3).multiplyScalar(oscuro ? 0.95 : 0.7);
      const cTefra = tonos.arena.clone().lerp(cGris, 0.45).multiplyScalar(oscuro ? 0.95 : 0.9);
      const cHumus = C("tierra_media", "secundario").lerp(tonos.asfalto, 0.45).multiplyScalar(0.7);
      const cBase = tonos.asfalto.clone().lerp(tonos.linea, 0.3).multiplyScalar(oscuro ? 0.85 : 0.6);
      const cBloque = cGris.clone().lerp(tonos.asfalto, 0.35).multiplyScalar(oscuro ? 1.05 : 0.8);
      const cBloqueR = cBloque.clone().lerp(tonos.mal, 0.18);
      const kN = noche ? 0.5 : 1;
      const cNube = cGris.clone().lerp(tonos.asfalto, 0.3).multiplyScalar(kN * (oscuro ? 0.95 : 0.7));
      const cCol = cGris.clone().lerp(tonos.asfalto, 0.15).multiplyScalar(kN * (oscuro ? 1.0 : 0.8));
      const cVapor = tonos.muro.clone().lerp(C("luz", "costa"), 0.7).multiplyScalar(noche ? 0.32 : 1.15);
      const cPolvo = cGris.clone().lerp(tonos.arena, 0.35).multiplyScalar(kN);
      const cBrasa = C("luces", "acento");
      // PLANO (modo 4: todo es del azul del fondo): la sección se pinta como una lámina de dibujo técnico, en el ocre del
      // estilo (`tierra`) y la línea clara; la base casi negra (exterior), la nube y la columna claras (de la línea), el
      // vapor blanco (luz): cada parte en un valor distinto del azul de fondo
      const plano = ES.modo === 4;
      const cOcre = C("tierra", "tierra_media"), cLin = C("linea", "secundario"), cFon = C("fondo", "exterior"), cExt = C("exterior", "fondo");
      const P4 = plano ? {
        tefra: cOcre.clone().lerp(cLin, 0.18), lava: cOcre.clone().multiplyScalar(0.42).lerp(cExt, 0.35),
        ceniza: cLin.clone().lerp(cOcre, 0.35).multiplyScalar(0.92), humus: cExt.clone().lerp(cOcre, 0.25),
        base: cExt.clone().multiplyScalar(0.55), seccion: cExt.clone().multiplyScalar(0.45), bloque: cLin.clone().lerp(cOcre, 0.3).multiplyScalar(0.78),
        bloqueR: cOcre.clone().lerp(cLin, 0.1), nube: cLin.clone().lerp(cFon, 0.42), col: cLin.clone().lerp(cFon, 0.3),
        vapor: C("luz", "linea"), polvo: cOcre.clone().lerp(cLin, 0.45).multiplyScalar(0.85),
        lecho: cExt.clone().lerp(cFon, 0.5), pared: cFon.clone().lerp(cLin, 0.1) } : null;

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K, ph = fase(p.semilla);
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const y0 = ctx.suelo(p.x, p.y) - 0.8 * M;
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, z) => { const [x, y] = W2(u, v); return [x, y0 + (D + z) * M, -y]; };
        const h = (u, v) => alto(u, v, ph);
        // contraste (0–1): la cara del corte más clara y con capas marcadas, la base más oscura y la nube más clara y alta
        // (siempre más oscura que el vapor de la cumbre)
        const KC = clamp(p.contraste === undefined ? 1 : p.contraste, 0, 1);
        const cBaseP = cBase.clone().multiplyScalar(1 - 0.42 * KC), cBloqueP = cBloque.clone().multiplyScalar(1 - 0.25 * KC);
        const cBloqueRP = cBloqueR.clone().multiplyScalar(1 - 0.25 * KC), cSeccion = cBaseP.clone().multiplyScalar(0.8);
        const cNubeP = cNube.clone().lerp(cVapor, 0.42 * KC).multiplyScalar(noche ? 1 : 0.94);
        const cTefraP = cTefra.clone().lerp(tonos.arena, 0.35 * KC).multiplyScalar(1 + 0.2 * KC);
        const cLavaP0 = cLava.clone().multiplyScalar(1 - 0.22 * KC), cHumusP0 = cHumus.clone().multiplyScalar(1 - 0.1 * KC);
        // en plano: hacia la lámina de dibujo (P4), tanto como pida el contraste
        const aP = (viejo, nuevo) => (P4 ? viejo.clone().lerp(nuevo, 0.3 + 0.7 * KC) : viejo);
        const cTefraQ = aP(cTefraP, P4 && P4.tefra), cLavaP = aP(cLavaP0, P4 && P4.lava), cHumusP = aP(cHumusP0, P4 && P4.humus);
        const cCenizaQ = P4 ? aP(cTefraP, P4.ceniza) : cTefraP.clone().lerp(cVapor, 0.25);
        const cBaseQ = aP(cBaseP, P4 && P4.base), cSeccionQ = aP(cSeccion, P4 && P4.seccion);
        const cBloqueQ = aP(cBloqueP, P4 && P4.bloque), cBloqueRQ = aP(cBloqueRP, P4 && P4.bloqueR);
        const cNubeQ = aP(cNubeP, P4 && P4.nube), cVaporQ = aP(cVapor, P4 && P4.vapor), cPolvoQ = aP(cPolvo, P4 && P4.polvo);
        const cLechoQ = aP(cLecho, P4 && P4.lecho), cParedQ = aP(cPared, P4 && P4.pared);
        const cBlqM = aP(cBloque, P4 && P4.bloque), cBlqMR = aP(cBloqueR, P4 && P4.bloqueR);
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const q = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (q(ix, iy) * (1 - sx) + q(ix + 1, iy) * sx) * (1 - sy) + (q(ix, iy + 1) * (1 - sx) + q(ix + 1, iy + 1) * sx) * sy;
        };
        const suelo = malla.nueva(), cortes = malla.nueva(), veg = malla.nueva(), lecho = malla.nueva();
        const mats = [];
        const lamina = (acc, P, Cc, nFija) => {
          const R = P.length, Cn = P[0].length, q0 = acc.pos.length / 3;
          for (let i = 0; i < R; i++) for (let j = 0; j < Cn; j++) {
            let l;
            if (nFija) { l = sombra(nFija[0], nFija[1], nFija[2]); l += (Math.max(l, 0.95) - l) * 0.65 * KC; if (plano) l = Math.max(l, 0.88 + 0.12 * KC); }   // la cara se lee de frente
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
        // un sólido (plantilla no indexada) en P (three), con escala rx, ry, rz (m) y giro; devuelve [desde, hasta) de sus vértices
        const solido = (acc, arr, P, rx, ry, rz, rot, col, inc) => {
          const cr = Math.cos(rot), sr = Math.sin(rot), c = new THREE.Color(), q0 = acc.pos.length / 3;
          const ci = Math.cos(inc || 0), si = Math.sin(inc || 0);
          for (let i = 0; i < arr.length; i += 9) {
            const w = [];
            for (let j = 0; j < 9; j += 3) {
              let x = arr[i + j] * rx, y = arr[i + j + 1] * ry, z = arr[i + j + 2] * rz;
              const y2 = y * ci - z * si, z2 = y * si + z * ci; y = y2; z = z2;
              w.push([P[0] + (x * cr - z * sr) * M, P[1] + y * M, P[2] + (x * sr + z * cr) * M]);
            }
            const e1 = [w[1][0] - w[0][0], w[1][1] - w[0][1], w[1][2] - w[0][2]], e2 = [w[2][0] - w[0][0], w[2][1] - w[0][1], w[2][2] - w[0][2]];
            let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
            const n = Math.hypot(nx, ny, nz) || 1; c.copy(col).multiplyScalar(sombra(nx / n, Math.abs(ny / n), nz / n));
            const q = acc.pos.length / 3;
            for (const x of w) { acc.pos.push(x[0], x[1], x[2]); acc.col.push(c.r, c.g, c.b); }
            acc.idx.push(q, q + 1, q + 2);
          }
          return [q0, acc.pos.length / 3];
        };

        // ================= la tapa: el color por zona
        const colTapa = (u, v) => {
          const [, rr] = cono(u, v), n1 = ruido(u, v, 150, 1), n2 = ruido(u, v, 34, 2);
          const ang = Math.atan2(v - VCO, u - UC), surco = Math.pow(0.5 + 0.5 * Math.cos(ang * 46 + 3 * Math.sin(rr / 90)), 8);
          let c;
          if (rr < 80) c = cRoca.clone().multiplyScalar(0.7 + 0.3 * liso(30, 80, rr));
          else if (rr < 460) {
            c = cRoca.clone().lerp(cCeniza, liso(90, 220, rr)).lerp(cMatorral, liso(300, 460, rr) * (0.6 + 0.4 * n1));
            c.multiplyScalar(1 - 0.18 * surco * (1 - liso(300, 460, rr)));
          } else if (rr < 1150) c = cMatorral.clone().lerp(cBosque, clamp(liso(440, 560, rr) * (0.7 + 0.5 * (n1 - 0.3)), 0, 1)).lerp(cCampo, liso(1050, 1150, rr));
          else { const parcela = Math.floor(u / 90 + 0.3 * Math.sin(v / 70)) + 7 * Math.floor(v / 110); c = cCampo.clone().lerp(cCampo2, 0.25 + 0.5 * hz(parcela & 1023, 3)); }
          // la olla del flanco: ceniza más oscura
          const vs = vc(US, ph), dol = ((u - US) / 80) * ((u - US) / 80) + ((v - vs) / 90) * ((v - vs) / 90);
          c.lerp(cCeniza.clone().multiplyScalar(0.8), 0.8 * Math.exp(-dol * 1.6));
          // el cauce: lecho de arena gris oscura y paredes de roca
          if (u > UH - 20) {
            const d = Math.abs(v - vc(u, ph)) / WC, pr = liso(UH - 10, UH + 60, u);
            c.lerp(cParedQ, pr * (1 - liso(0.85, 1.15, d)));
            c.lerp(cLechoQ.clone().multiplyScalar(0.9 + 0.2 * n2), pr * (1 - liso(0.45, 0.6, d)));
          }
          return c.multiplyScalar(0.92 + 0.12 * n2);
        };
        { const du = 10, dv = 13, nu = Math.ceil(2 * L / du), nv = Math.ceil(2 * WV / dv), P = [], Cc = [];
          for (let j = 0; j <= nv; j++) { const v = -WV + 2 * WV * j / nv, f = [], fc = [];
            for (let i = 0; i <= nu; i++) { const u = -L + 2 * L * i / nu; f.push(E(u, v, h(u, v))); fc.push(colTapa(u, v)); }
            P.push(f); Cc.push(fc); }
          lamina(suelo, P, Cc); }
        // el cauce más fino (la tapa es gruesa para sus paredes): una lámina propia de su lecho y paredes
        { const P = [], Cc = [], NO = 11;
          for (let u = UH - 20; u <= L; u += 5) {
            const f = [], fc = [], c0 = vc(u, ph);
            for (let j = 0; j <= NO; j++) { const o = (-1.15 + 2.3 * j / NO) * WC, v = Math.max(-WV, c0 + o), d = Math.abs(o) / WC;
              f.push(E(u, v, h(u, v) + 0.25)); fc.push((d < 0.55 ? cLechoQ.clone().multiplyScalar(0.9 + 0.2 * ruido(u, o, 9, 4)) : cParedQ.clone().multiplyScalar(0.85 + 0.2 * ruido(u, o, 14, 5))).lerp(colTapa(u, v), liso(0.95, 1.15, d))); }
            P.push(f); Cc.push(fc); }
          lamina(lecho, P, Cc); }

        // ================= las caras del bloque: suelo arriba, capas de lava y ceniza paralelas a la ladera
        const colCorte = (u, v, z, top) => {
          const d = top - z;
          if (d < 5 && cono(u, v)[1] > 520) return cHumusP.clone().multiplyScalar(0.92 + 0.1 * ruido(u, z, 12, 5));
          const b0 = 0.5 + 0.5 * Math.sin(d / (11 + 13 * KC) + 0.8 * Math.sin(u / 120 + ph) + 2.0 * ruido(u, z, 60, 6));
          const b = b0 + (liso(0.25, 0.75, b0) - b0) * KC;          // con contraste, capas de borde nítido
          const lente = liso(0.72, 0.86, ruido(u * 0.6, d, 40, 8));
          const filo = KC * (1 - liso(1.5, 4, d)) * (cono(u, v)[1] > 520 ? 0 : 1);   // un filo claro en el borde de la cara
          // capas finas de ceniza clara entre las de lava y tefra (cada tantas, paralelas a la ladera)
          const fina = KC * (1 - liso(0.1, 0.22, Math.abs(((d / (34 + 8 * KC) + 0.35 * Math.sin(u / 160 + ph)) % 1 + 1) % 1 - 0.5) * 2)) * (d > 12 ? 1 : 0);
          return cTefraQ.clone().lerp(cLavaP, 0.6 * b + 0.4 * lente).lerp(cCenizaQ, 0.75 * fina).lerp(cCenizaQ, 0.6 * filo)
            .multiplyScalar((0.9 + 0.12 * ruido(u, z, 18, 7)) * (1 - (plano ? 0.1 : 0.18) * liso(200, 700, d)));
        };
        const FIL = [0, 0.004, 0.01]; for (let k = 1; k <= 56; k++) FIL.push(0.01 + 0.99 * Math.pow(k / 56, 1.35));
        const FIL2 = [0, 0.004, 0.01]; for (let k = 1; k <= 110; k++) FIL2.push(0.01 + 0.99 * Math.pow(k / 110, 1.2));   // la cara del corte, más fina
        const cara = (pts, n, fil) => {
          const P = [], Cc = [], FL = fil || FIL;
          for (let k = 0; k < FL.length; k++) { P.push([]); Cc.push([]); }
          for (const [u, v] of pts) {
            const zt = h(u, v);
            FL.forEach((f, k) => { const z = zt + (-D - zt) * f; P[k].push(E(u, v, z)); Cc[k].push(colCorte(u, v, z, zt)); });
          }
          lamina(cortes, P, Cc, n);
        };
        const nF = [uy, 0, ux], nB = [-uy, 0, -ux], nU = [ux, 0, -uy];
        const alo = (v, n) => { const a = []; for (let i = 0; i <= n; i++) a.push([-L + 2 * L * i / n, v]); return a; };
        const ancho = (u) => { const a = []; for (let j = 0; j <= 80; j++) a.push([u, -WV + 2 * WV * j / 80]); return a; };
        cara(alo(-WV, 500), nF, FIL2); cara(alo(WV, 160), nB); cara(ancho(-L), nU.map((x) => -x)); cara(ancho(L), nU);

        // ================= la vegetación: bosque en la ladera media, matorral más arriba; nada en el cauce ni en la olla
        const NT = 720;
        for (let i = 0, k = 0; i < 9000 && k < NT; i++) {
          const u = -L + 15 + (2 * L - 30) * hz(i, 20), v = -WV + 12 + (2 * WV - 24) * hz(i, 21), [, rr] = cono(u, v);
          if (rr < 400 || rr > 1120) continue;
          if (u > UH - 40 && Math.abs(v - vc(u, ph)) < WC * 1.25) continue;
          if (Math.hypot((u - US) / 90, (v - vc(US, ph)) / 100) < 1) continue;
          const dens = liso(400, 560, rr) * (0.35 + 0.65 * ruido(u, v, 120, 22)) * (1 - 0.5 * liso(1000, 1120, rr));
          if (hz(i, 23) > dens) continue;
          const z = h(u, v), al = 14 + 10 * hz(i, 24), rc = 6 + 4 * hz(i, 25), B = E(u, v, z - 1);
          const col = cCopa.clone().lerp(cMatorral, 0.35 * (1 - liso(460, 620, rr))).multiplyScalar(0.8 + 0.3 * hz(i, 26));
          solido(veg, oct, [B[0], B[1] + al * 0.25 * M, B[2]], 0.9, al * 0.3, 0.9, 0, cTronco);
          solido(veg, ico, [B[0], B[1] + al * 0.62 * M, B[2]], rc, al * 0.42, rc * (0.85 + 0.3 * hz(i, 27)), TAU * hz(i, 28), col);
          k++;
        }
        // matorral bajo y piedras sueltas en la ceniza alta
        for (let i = 0, k = 0; i < 4000 && k < 260; i++) {
          const u = -L + 15 + (2 * L - 30) * hz(i, 30), v = -WV + 10 + (2 * WV - 20) * hz(i, 31), [, rr] = cono(u, v);
          if (rr < 150 || rr > 480) continue;
          if (u > UH - 40 && Math.abs(v - vc(u, ph)) < WC * 1.2) continue;
          const z = h(u, v), s = 2.5 + 3 * hz(i, 32), B = E(u, v, z);
          if (rr > 320) solido(veg, oct, [B[0], B[1] + s * 0.3 * M, B[2]], s, s * 0.55, s * 0.9, TAU * hz(i, 33), cMatorral.clone().multiplyScalar(0.75 + 0.3 * hz(i, 34)));
          else solido(veg, ico, [B[0], B[1] + s * 0.2 * M, B[2]], s * 0.8, s * 0.5, s * 0.7, TAU * hz(i, 33), cBloque.clone().multiplyScalar(0.8 + 0.3 * hz(i, 34)));
          k++;
        }
        // crestas de bloques en el lecho (de flujos viejos)
        for (let i = 0; i < 46; i++) {
          const u = UH + 60 + (UFIN - UH - 80) * hz(i, 40), o = (hz(i, 41) - 0.5) * WC * 0.9, v = vc(u, ph) + o, s = 2 + 3.5 * hz(i, 42), B = E(u, v, h(u, v));
          solido(lecho, ico, [B[0], B[1] + s * 0.25 * M, B[2]], s, s * 0.6, s * 0.85, TAU * hz(i, 43), cBloque.clone().multiplyScalar(0.85 + 0.3 * hz(i, 44)), 0.4 * hz(i, 45));
        }

        // ================= el camino del cauce (s en m a lo largo del fondo)
        const PU = [], PV = [], PZ = [], PS = [], TU = [], TV = [];
        for (let u = UH; u <= UFIN + 0.1; u += 4) { const v = vc(u, ph); PU.push(u); PV.push(v); PZ.push(h(u, v)); }
        for (let i = 0; i < PU.length; i++) {
          const a = Math.max(0, i - 1), b = Math.min(PU.length - 1, i + 1), du = PU[b] - PU[a], dv = PV[b] - PV[a], l = Math.hypot(du, dv) || 1;
          TU.push(du / l); TV.push(dv / l);
          PS.push(i ? PS[i - 1] + Math.hypot(PU[i] - PU[i - 1], PV[i] - PV[i - 1], PZ[i] - PZ[i - 1]) : 0);
        }
        const STOT = PS[PS.length - 1];
        const en = (s, o, libre) => {   // el punto del cauce a s (m) y desplazado o (m) a lo ancho → [u, v] (sin `libre`, dentro del bloque)
          s = Math.min(STOT, Math.max(0, s));
          let a = 0, b = PS.length - 1;
          while (b - a > 1) { const m = (a + b) >> 1; if (PS[m] <= s) a = m; else b = m; }
          const f = (s - PS[a]) / ((PS[b] - PS[a]) || 1), u = PU[a] + (PU[b] - PU[a]) * f, v = PV[a] + (PV[b] - PV[a]) * f;
          const tu = TU[a] + (TU[b] - TU[a]) * f, tv = TV[a] + (TV[b] - TV[a]) * f;
          return [u - tv * o, libre ? v + tu * o : Math.max(VMIN, v + tu * o)];
        };

        // ================= la base densa: una lámina por el cauce cuyo grueso se calcula cada cuadro (de t)
        // El corte parte el cauce: la lámina va de la cara (columna 1) al borde de adentro; la columna 0 es su SECCIÓN, una pared
        // en la cara que va del fondo (se queda en el piso) al lomo de la base: ahí se lee la base densa de perfil, con sus bloques.
        const base = malla.nueva(), NO = 10, OB = 0.74 * WC, PERF = [], PISO = [], PARED = [];
        { const q0 = 0;
          for (let i = 0; i < PU.length; i++) {
            const oMin = Math.max(-OB, (VMIN - PV[i]) / (TU[i] || 1));
            for (let j = 0; j < NO; j++) {
              const jj = Math.max(1, j), o = oMin + (OB - oMin) * (jj - 1) / (NO - 2), fo = o / OB;
              const u = PU[i] - TV[i] * o, v = Math.max(VMIN, PV[i] + TU[i] * o), z = h(u, v) + 0.35;
              const P = E(u, v, z); base.pos.push(...P); PISO.push(P[1]); PERF.push(Math.pow(Math.max(0, 1 - fo * fo), 0.55)); PARED.push(j === 0);
              const salpica = hz(i * 31 + j, 50) > 0.78 ? 0.7 : 1;
              let c;
              if (j === 0) {      // la sección: base oscura con bloques claros salpicados (de ceniza a bolones)
                const pinta = hz(i * 31, 53) > (plano ? 0.62 : 0.55) ? cBloqueQ.clone().multiplyScalar(1.15) : cSeccionQ;
                c = pinta.clone().multiplyScalar((0.85 + 0.25 * ruido(PS[i], 0, 6, 54)) * (plano ? 1 : sombra(uy, 0, ux) * (1 + 0.4 * KC)));
              } else {
                const ln = sombra(0.15 * fo, 1, 0.1);
                c = (hz(i * 31 + j, 51) > 0.93 ? cBloqueRQ : hz(i * 31 + j, 55) > (plano ? 0.86 : 2) ? cBloqueQ : cBaseQ).clone().multiplyScalar(salpica * (0.9 + 0.2 * ruido(PS[i], o, 8, 52)) * ln);
              }
              base.col.push(c.r, c.g, c.b);
            }
          }
          for (let i = 0; i + 1 < PU.length; i++) for (let j = 0; j + 1 < NO; j++) { const a = q0 + i * NO + j, b = a + 1, c = a + NO, d = c + 1; base.idx.push(a, c, b, b, c, d); }
        }

        // ================= los bloques que se mueven: los de la base (por pulso) y los de la olla (lo acumulado)
        const blq = malla.nueva(), BL = [];
        const plantilla = (rx, ry, rz, rot, inc, col) => {   // la forma relativa (m) y el color de cada vértice
          const acc = malla.nueva(); solido(acc, ico, [0, 0, 0], rx, ry, rz, rot, col, inc);
          const rel = acc.pos.map((x) => x / M), q0 = blq.pos.length / 3;
          blq.pos.push(...acc.pos.map(() => 0)); blq.col.push(...acc.col);
          for (let k = 0; k < acc.pos.length / 3; k++) blq.idx.push(q0 + k);
          return { rel, q0, n: acc.pos.length / 3 };
        };
        for (let i = 0; i < 230; i++) {
          const sz = 1.8 + 4.5 * Math.pow(hz(i, 60), 2);
          BL.push({ tipo: 0, k: i % NPUL, lag: Math.pow(hz(i, 61), 1.8) * 0.95, o: (hz(i, 62) - 0.5) * 1.3 * OB, sz,
            fin: STOT * (0.22 + 0.76 * hz(i, 63)), ph: TAU * hz(i, 64),
            ...plantilla(sz, sz * (0.6 + 0.3 * hz(i, 65)), sz * (0.75 + 0.4 * hz(i, 66)), TAU * hz(i, 67), hz(i, 68), (hz(i, 69) > 0.9 ? cBlqMR : cBlqM).clone().multiplyScalar(0.85 + 0.3 * hz(i, 70))) });
        }
        const vsO = vc(US, ph);
        for (let i = 0, k = 0; i < 900 && k < 150; i++) {
          const a = TAU * hz(i, 80), rho = Math.sqrt(hz(i, 81)), du = Math.cos(a) * rho * 62, dv = Math.sin(a) * rho * 58;
          const sz = 6 + 8 * hz(i, 82), cap = (1 - rho * rho) * 40 * (0.4 + 0.6 * hz(i, 83));
          const g = du > 18 ? 0 : du > -22 ? 1 : 2;
          BL.push({ tipo: 1, g, u0: US + du, v0: vsO + dv, z0: cap, sz, vida: 260 + 160 * hz(i, 84), o: (hz(i, 85) - 0.5) * WC, ph: TAU * hz(i, 86),
            ...plantilla(sz, sz * (0.6 + 0.3 * hz(i, 87)), sz * (0.8 + 0.3 * hz(i, 88)), TAU * hz(i, 89), hz(i, 90), (hz(i, 91) > 0.88 ? cBlqMR : cBlqM).clone().multiplyScalar(0.8 + 0.35 * hz(i, 92))) });
          k++;
        }

        // ================= las mallas
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); return malla.poner(acc, mat, orden); };
        poner(suelo, { desfase: 0, textura: 0.4 }, 2);
        poner(cortes, {}, 3);
        poner(lecho, { desfase: 2 }, 3);
        poner(veg, {}, 3);
        const mBase = poner(base, { desfase: 4 }, 4);
        const mBlq = poner(blq, {}, 4);

        // ================= las líneas de la maqueta partida: el perfil del cono sobre la cara, las aristas del bloque, la
        // orilla de la barranca y (en plano) las curvas de nivel de la tapa. Fijas: no se mueven ni dicen ninguna cifra.
        if (COL.linea) {
          const v3 = (q) => new THREE.Vector3(...E(q[0], q[1], q[2]));
          const cadena = (tramos) => {   // tramos: [[[u, v, z], …], …] → una cinta con un salto entre tramo y tramo
            const out = []; let s0 = 0;
            for (const tr of tramos) {
              if (tr.length < 2) continue;
              tr.forEach((q, i) => { const P3 = v3(q); if (i) s0 += P3.distanceTo(out[out.length - 1].v); out.push({ v: P3, s: s0, salto: i === tr.length - 1 }); });
            }
            return out;
          };
          const aL = plano ? 0.95 : 0.5, lev = 1.2;
          const perfil = [], fondoL = [];
          for (let i = 0; i <= 400; i++) { const u = -L + 2 * L * i / 400; perfil.push([u, -WV - 0.6, h(u, -WV) + lev]); fondoL.push([u, -WV - 0.6, -D + 0.5]); }
          const esqA = [[-L, -WV - 0.6, -D + 0.5], [-L, -WV - 0.6, h(-L, -WV) + lev]], esqB = [[L, -WV - 0.6, -D + 0.5], [L, -WV - 0.6, h(L, -WV) + lev]];
          const fondoT = []; for (let j = 0; j <= 40; j++) { const v = -WV + 2 * WV * j / 40; fondoT.push([L + 0.6, v, h(L, v) + lev]); }
          const c1 = cadena([perfil]);
          if (c1.length) ctx.cinta(c1, COL.linea, plano ? 3.2 : 2.2, aL, 9);
          const c2 = cadena([fondoL, esqA, esqB, fondoT]);
          if (c2.length) ctx.cinta(c2, COL.linea, plano ? 1.8 : 1.2, aL * 0.8, 9);
          // la orilla de adentro de la barranca (la de afuera la quita el corte): así se lee el cauce desde arriba
          const orilla = []; for (let u = UH + 10; u <= L; u += 6) { const v = Math.min(WV, vc(u, ph) + WC * 0.98); orilla.push([u, v, h(u, v) + 2.5]); }
          const c3 = cadena([orilla]);
          if (c3.length) ctx.cinta(c3, COL.linea, plano ? 2.0 : 1.4, aL * 0.75, 9);
          if (plano) {               // curvas de nivel del cono, cada 100 m, cortadas por la cara y por el bloque
            const tramos = [];
            for (let z = 100; z < HC - 40; z += 100) {
              const r = R0 * (1 - Math.pow(z / HC, 1 / 1.6)); let tr = [];
              for (let a = 0; a <= 240; a++) {
                const th = TAU * a / 240, u = UC + r * Math.cos(th), v = VCO + r * Math.sin(th) / 1.1;
                if (v < -WV + 2 || v > WV || u < -L || u > L || (u > UH - 40 && Math.abs(v - vc(u, ph)) < WC * 1.1)) { if (tr.length > 1) tramos.push(tr); tr = []; continue; }
                tr.push([u, v, h(u, v) + 3]);
              }
              if (tr.length > 1) tramos.push(tr);
            }
            const c4 = cadena(tramos);
            if (c4.length) ctx.cinta(c4, COL.linea, 1.3, 0.32, 8);
          }
        }

        // ================= las bocanadas (columna, nube, polvo, vapor, ceniza que cae): puntos con su color
        const uPx = { value: 1 }, puntos = [];
        const NPT = 1500;
        const mkPts = (n, aditivo, orden) => {
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
          g.setAttribute("aS", new THREE.BufferAttribute(new Float32Array(n), 1));
          g.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(n), 1));
          g.setAttribute("aC", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
          const mat = new THREE.ShaderMaterial({ uniforms: { uPx }, transparent: true, depthWrite: false, blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending,
            vertexShader: "uniform float uPx; attribute float aS, aA; attribute vec3 aC; varying float vA; varying vec3 vC; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.003 ? clamp(aS * uPx / max(1e-3, -mv.z), 1.5, 520.0) : 0.0; vA = aA; vC = aC; }",
            fragmentShader: sRGB + (aditivo
              ? "varying float vA; varying vec3 vC; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = vA * exp(-r * r * 3.5); gl_FragColor = vec4(srgb(vC) * a, a); }"
              : "varying float vA; varying vec3 vC; void main(){ vec2 q = gl_PointCoord - 0.5; float r = length(q) * 2.0; if (r > 1.0) discard; float a = vA * exp(-r * r * 2.3); if (a < 0.004) discard; float sh = 1.08 - 0.3 * (q.y + 0.5) - 0.1 * r; gl_FragColor = vec4(srgb(vC * sh), a); }") });
          const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); puntos.push(mat); return g;
        };
        const gP = mkPts(NPT, false, 11), gG = noche ? mkPts(6, true, 12) : null;
        const CR = E(UC, VCO, cono(UC, VCO)[0] + 4);
        if (gG) {      // un brillo leve en el cráter, solo de noche (nunca en el flujo)
          for (let i = 0; i < 6; i++) {
            gG.attributes.position.array.set([CR[0] + (hz(i, 95) - 0.5) * 30 * M, CR[1] + (2 + 6 * hz(i, 96)) * M, CR[2] + (hz(i, 97) - 0.5) * 30 * M], i * 3);
            gG.attributes.aS.array[i] = (40 + 50 * hz(i, 98)) * M; gG.attributes.aA.array[i] = 0.32;
            gG.attributes.aC.array.set([cBrasa.r, cBrasa.g, cBrasa.b], i * 3);
          }
        }
        const pub = MAQ.FLUJOCORTE.piezas[p.id] = { W2, E, crater: () => CR.slice(), estado: { columna: 0, derrumbe: 0, correr: 0, cauce: 0, frentes: [0, 0, 0], largo: STOT } };
        return { id: p.id, p, M, mats, puntos, uPx, hz, h, E, en, STOT, PU, PS, vsO, NO, OB, PISO, PERF, PARED, TB: 1 + 0.4 * KC, KC, mBase, mBlq, BL, gP, NPT,
          cNube: cNubeQ, cCol: P4 ? aP(cCol, P4.col) : cCol.clone().lerp(cNubeP, 0.4 * KC), cVapor: cVaporQ, cPolvo: cPolvoQ, hc: HCOL(p.alto_columna), dens: clamp(p.densidad_nube, 0, 1), pub };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.3 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        const { p, M, hz, h, E, en, STOT } = s;
        // ---- la fase manda: lo escrito en este cuadro; sin evento, el parámetro `fase`
        const alguna = !!(ctx.faseEscrita && ctx.faseEscrita(s.id)), def = alguna ? {} : (DEF[p.fase] || DEF.correr);
        const lee = (n, d) => (ctx.faseEscrita && ctx.faseEscrita(s.id, n) ? clamp(ctx.fase(s.id, n), 0, 1) : d);
        const fCau = lee("cauce", def.cauce || 0), fCol = lee("columna", def.columna || 0);
        // la columna que se desploma se abre en flujo por la ladera: sin «correr» escrito, su caída suelta el primer pulso
        const deCol = 0.5 * liso(0.7, 1, fCol);
        const fCor = lee("correr", fCau > 0 ? 1 : Math.max(def.correr || 0, deCol)), fDer = lee("derrumbe", def.derrumbe || 0);
        // ---- los frentes de los pulsos (m por el cauce): sucesivos, frenan al llegar al pie
        const A = [], F = [], AMP = [1, 0.82, 0.66];
        for (let k = 0; k < NPUL; k++) { const a = clamp((fCor - 0.16 * k) / 0.62, 0, 1); A.push(a); F.push(a > 0 ? STOT * (1 - Math.pow(1 - a, 1.5)) : -1); }
        const FMAX = Math.max(...F), slump = 1 - 0.55 * fCau;
        const grueso = (x) => {         // el grueso (fracción de T) a s = x
          let d = 0;
          for (let k = 0; k < NPUL; k++) {
            if (A[k] <= 0) continue;
            const e = F[k] - x; if (e < -8) continue;
            const cab = liso(-8, 12, e), cuerpo = e < 12 ? 1.25 : 1.25 + (0.5 - 1.25) * liso(12, LP, e);
            d = Math.max(d, cab * cuerpo * AMP[k] * slump);
          }
          return FMAX > 0 ? Math.max(d, 0.36 * liso(FMAX - 2, FMAX - 30, x)) : d;
        };
        // ---- la base densa
        { const P = s.mBase.geometry.attributes.position.array, { NO, PISO, PERF } = s;
          for (let i = 0; i < s.PU.length; i++) {
            const g = grueso(s.PS[i]), vis = g > 0.01;
            for (let j = 0; j < NO; j++) { const q = i * NO + j; P[q * 3 + 1] = !vis ? PISO[q] - 3 * M : s.PARED[q] ? PISO[q] - 0.6 * M : PISO[q] + (T * s.TB * g * PERF[q] + 0.25) * M; }
          }
          s.mBase.geometry.attributes.position.needsUpdate = true; }
        // ---- los bloques
        { const P = s.mBlq.geometry.attributes.position.array;
          const pon = (B, u, v, z) => { const c = E(u, v, z); for (let k = 0; k < B.n; k++) { const q = (B.q0 + k) * 3; P[q] = c[0] + B.rel[k * 3] * M; P[q + 1] = c[1] + B.rel[k * 3 + 1] * M; P[q + 2] = c[2] + B.rel[k * 3 + 2] * M; } };
          const quita = (B) => { for (let k = 0; k < B.n; k++) { const q = (B.q0 + k) * 3; P[q] = 0; P[q + 1] = -1e5; P[q + 2] = 0; } };
          // lo acumulado en la olla: quieto hasta que su derrumbe llega (sea cual sea la fase de antes), cayendo durante él
          const verOlla = fDer < 1 && (fDer > 0 || fCau === 0);
          for (const B of s.BL) {
            if (B.tipo === 0) {
              if (A[B.k] <= 0) { quita(B); continue; }
              const sp = F[B.k] - B.lag * LP; if (sp <= 0) { quita(B); continue; }
              const sx = Math.min(sp, B.fin), mueve = sp < B.fin && A[B.k] < 1;
              const [u, v] = en(sx, B.o), z0 = h(u, v) + T * s.TB * grueso(sx) * 0.8 * Math.max(0, 1 - (B.o / (s.OB * 1.1)) ** 2);
              pon(B, u, v, z0 + B.sz * 0.35 + (mueve ? B.sz * 0.6 * Math.abs(Math.sin(t * 3.1 + B.ph)) : 0));
            } else {
              if (!verOlla) { quita(B); continue; }
              const a = clamp((fDer - (0.06 + 0.27 * B.g)) / 0.5, 0, 1);
              if (a >= 1) { quita(B); continue; }
              if (a <= 0) { pon(B, B.u0, B.v0, h(B.u0, B.v0) + B.z0 + B.sz * 0.3); continue; }
              const [pu, pv] = en(Math.pow(a, 1.6) * B.vida, B.o), w = liso(0, 0.3, a);
              const u = B.u0 + (pu - B.u0) * w, v = B.v0 + (pv - B.v0) * w;
              pon(B, u, v, h(u, v) + B.z0 * (1 - w) + B.sz * 0.35 + B.sz * 0.8 * Math.abs(Math.sin(t * 2.7 + B.ph)) * (1 - liso(0.8, 1, a)));
            }
          }
          s.mBlq.geometry.attributes.position.needsUpdate = true; }
        // ---- las bocanadas
        const g = s.gP, PP = g.attributes.position.array, SS = g.attributes.aS.array, AA = g.attributes.aA.array, CC = g.attributes.aC.array;
        let n = 0;
        const puff = (u, v, z, d, a, c) => { if (n >= s.NPT || a < 0.004) return; PP.set(E(u, v, z), n * 3); SS[n] = d * M; AA[n] = Math.min(1, a); CC[n * 3] = c.r; CC[n * 3 + 1] = c.g; CC[n * 3 + 2] = c.b; n++; };
        const zCr = cono(UC, VCO)[0];
        // el vapor claro de la cumbre (siempre): sube y se inclina con el viento hacia el fondo
        for (let i = 0; i < 36; i++) {
          const fr = ((hz(i, 100) + t / (14 + 6 * hz(i, 101))) % 1 + 1) % 1, zz = zCr + 20 + fr * 200;
          puff(UC + 30 * (hz(i, 102) - 0.5) + fr * 60, VCO + 30 * (hz(i, 103) - 0.5) + fr * 140 + 8 * Math.sin(t * 0.7 + i), zz, (28 + 60 * fr) * (0.8 + 0.4 * hz(i, 104)), 0.42 * liso(0, 0.12, fr) * (1 - liso(0.6, 1, fr)), s.cVapor);
        }
        // la columna: sube, se frena, se desploma
        if (fCol > 0 && fCol < 1) {
          const KCq = s.KC, HCc = s.hc, Z = HCc * liso(0, 0.42, fCol), frena = liso(0.42, 0.6, fCol), cl = clamp((fCol - 0.6) / 0.4, 0, 1);
          const apaga = 1 - liso(0.9, 1, fCol);   // la columna manda mientras corre su fase: lo de antes no la apaga
          for (let i = 0; i < 260; i++) {
            const q = Math.pow((i + hz(i, 110)) / 260, 0.9), zq = q * HCc;
            if (zq > Z + 25) continue;
            const cabeza = liso(Z - 0.2 * HCc, Z, zq) * (0.6 + frena);
            const ang = TAU * hz(i, 111) + t * 0.18 * (hz(i, 112) - 0.5), Rz = (38 + 0.15 * zq) * (1 + 0.9 * cabeza * frena) * (0.3 + 0.7 * Math.sqrt(hz(i, 113)));
            // el desplome: lo de arriba cae primero (una cortina que baja de la cabeza) y, al tocar el flanco, una parte se va
            // por el cauce como flujo; el resto rueda por los flancos alrededor del cráter
            const c0 = q * 0.4 * (1 - 0.5 * KCq) + (1 - q) * 0.4 * KCq, cc = clamp((cl - c0) / 0.6, 0, 1);
            const alCauce = hz(i, 116) < 0.5;
            let uu, vv;
            if (alCauce) {
              const lleg = liso(0.45, 1, cc), [pu, pv] = s.en(lleg * (120 + 520 * hz(i, 117)), (hz(i, 118) - 0.3) * WC * 1.6, true);
              const ua = UC + Math.cos(ang) * Rz, va = VCO + Math.sin(ang) * Rz, w = liso(0.15, 0.6, cc);
              uu = ua + (pu - ua) * w; vv = va + (pv - va) * w;
            } else {
              const sal = Rz + cc * (140 + 320 * q) * (1 + 0.7 * Math.cos(ang)), sn = Math.sin(ang);   // rueda por los flancos que quedan (no por delante del corte)
              uu = UC + Math.cos(ang) * sal; vv = Math.max(VMIN + 6, VCO + (sn < 0 ? 0.3 * sn * Rz + 0.15 * sn * (sal - Rz) : sn * sal));
            }
            const zg = h(uu, vv) + 14 + 30 * hz(i, 114), zA = zCr + 10 + zq + 6 * Math.sin(t * 1.1 + i);
            const z = zA + (zg - zA) * Math.pow(liso(0, 0.6, cc), 1.6);
            const d = (44 + 0.09 * zq) * (0.8 + 0.5 * hz(i, 115)) * (1 + 0.6 * cabeza * frena + 0.6 * cc) * (1 + 0.1 * Math.sin(t * 1.6 + 3 * i));
            puff(uu, vv, z, d, (0.78 - 0.2 * cc) * apaga * (0.6 + 0.4 * s.dens), s.cCol);
          }
        }
        // el polvo de lo que se derrumba
        if (fDer > 0 && fDer < 1) {
          for (let gi = 0; gi < 3; gi++) {
            const a = clamp((fDer - (0.06 + 0.27 * gi)) / 0.5, 0, 1); if (a <= 0 || a >= 1) continue;
            for (let i = 0; i < 45; i++) {
              const sd = Math.pow(a, 1.6) * 330 * (0.55 + 0.45 * hz(gi * 50 + i, 120)), [pu, pv] = en(sd, (hz(gi * 50 + i, 121) - 0.5) * WC * 1.6), w = liso(0, 0.3, a);
              const u = US + (pu - US) * w, v = s.vsO + (pv - s.vsO) * w;
              puff(u, v, h(u, v) + 8 + 30 * hz(gi * 50 + i, 122) + 4 * Math.sin(t * 1.4 + i), 34 + 40 * hz(gi * 50 + i, 123), 0.62 * Math.sin(Math.PI * a), s.cPolvo);
            }
          }
        }
        // la nube de cada pulso: encima de la base, turbulenta, algo más ancha que el cauce; con «cauce», se separa y se abre
        const NPP = Math.round(110 + 120 * s.dens);
        // la nube de los pulsos se adelgaza cuando empieza otra cosa (la columna o el derrumbe traen la suya)
        const nubeK = 1 - 0.75 * Math.max(liso(0, 0.25, fCol < 1 ? fCol : 0), liso(0, 0.25, fDer < 1 ? fDer : 0));
        for (let k = 0; k < NPUL; k++) {
          if (A[k] <= 0) continue;
          for (let i = 0; i < NPP; i++) {
            const id = k * 400 + i, lag = Math.pow(hz(id, 130), 1.05), sp = F[k] - lag * Math.max(LP * 1.1, 0.85 * F[k]);
            if (sp < 0) continue;
            const cab = 1 - liso(0, 0.35, lag), anchoN = WC * (1.6 + 1.6 * fCau);
            const o = (hz(id, 131) - 0.3) * anchoN + 6 * Math.sin(t * 0.9 + 7 * hz(id, 132)) + fCau * (120 + 220 * hz(id, 133));
            const [u, v] = en(sp, o, true), piso = h(u, Math.max(VMIN, v)), [uc, vcc] = en(sp, 0), tope = Math.max(piso, h(uc, vcc) + T * s.TB * grueso(sp) * 0.9);
            // se enrosca: cada bocanada gira sobre su eje a lo largo del cauce (de t), más alto con contraste
            const gira = t * (0.9 + 0.8 * hz(id, 139)) + TAU * hz(id, 138), rr = (6 + 14 * hz(id, 136)) * (1 + 0.8 * s.KC);
            const sube = 20 + 95 * (1 + 0.45 * s.KC) * Math.pow(hz(id, 134), 1.1) * (1 + 0.4 * cab) + 30 * lag + fCau * (120 + 160 * hz(id, 135)) + rr * (1 + Math.sin(gira));
            const d = (30 + 44 * hz(id, 136)) * (1 + 0.5 * cab) * (1 + 0.3 * fCau) * (1 + 0.12 * Math.sin(t * 1.7 + 11 * hz(id, 137)));
            const al = (0.5 + 0.4 * s.dens) * (1 - 0.4 * liso(0.7, 1, lag)) * (1 - 0.93 * fCau) * nubeK;
            puff(u + rr * 0.6 * Math.cos(gira), v, tope + sube, d, al, s.cNube);
          }
        }
        // la ceniza que cae de la nube a favor del viento y los hilos de vapor del depósito (con «cauce»)
        if (fCau > 0 && FMAX > 0) {
          for (let i = 0; i < 150; i++) {
            const sp = FMAX * (0.15 + 0.85 * hz(i, 140)), [u, v] = en(sp, (hz(i, 141) - 0.5) * WC * 2 + 60 + 120 * hz(i, 142) * fCau);
            const fr = ((hz(i, 143) + t / (3 + 2 * hz(i, 144))) % 1 + 1) % 1, z0 = h(u, v), alto_ = 60 + 90 * fCau;
            puff(u, v, z0 + alto_ * (1 - fr), 3.5 + 3 * hz(i, 145), 0.35 * fCau * liso(0, 0.1, fr) * (1 - liso(0.85, 1, fr)), s.cNube);
          }
          for (let i = 0; i < 40; i++) {
            const sp = FMAX * (0.1 + 0.88 * hz(i, 150)), [u, v] = en(sp, (hz(i, 151) - 0.5) * WC * 0.8), fr = ((hz(i, 152) + t / (6 + 4 * hz(i, 153))) % 1 + 1) % 1;
            puff(u + fr * 12, v + fr * 20, h(u, v) + T * s.TB * 0.36 + fr * 50, 8 + 22 * fr, 0.32 * fCau * liso(0, 0.15, fr) * (1 - liso(0.5, 1, fr)), s.cVapor);
          }
        }
        for (let i = n; i < s.NPT; i++) AA[i] = 0;
        g.attributes.position.needsUpdate = true; g.attributes.aS.needsUpdate = true; g.attributes.aA.needsUpdate = true; g.attributes.aC.needsUpdate = true;
        Object.assign(s.pub.estado, { columna: fCol, derrumbe: fDer, correr: fCor, cauce: fCau, frentes: F.map((x) => Math.max(0, x)), largo: STOT });
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
