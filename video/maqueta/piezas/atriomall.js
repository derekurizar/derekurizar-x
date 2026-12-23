// Pieza «atriomall» (ficha: atriomall.json; reglas: scripts/maqueta_tipos/atriomall.py): el ESCENARIO interior de un centro
// comercial de varios niveles (3–6) alrededor de una o dos plazas con su vacío, abierto al frente como una maqueta (el corte:
// el frente de las galerías no se dibuja). Centrada en `lugar` y orientada por `rumbo` (u: hacia donde mira el frente
// abierto; v: a su izquierda). Todo en METROS locales × `tamano`.
// Lo verificado que dibuja (sesión del Oakland Place): dos plazas interiores en cinco niveles; tragaluces en el techo; dos
// vitrinas grandes de ancla sin logo ni texto; las marcas que abren como vitrinas genéricas que se encienden; un interior
// despejado con luz pareja. Lo demás es GENÉRICO y no afirma nada: la forma y el alto del vacío, las barandas de vidrio, las
// gradas eléctricas (ilustración, sin cifra), el número de vitrinas, el lado y el nivel de cada ancla, los materiales, la
// gente y sus bolsas. Ningún logo, rótulo, texto ni marca: las franjas sobre las vitrinas van lisas.
// Lo que se mueve (puro de t): las gradas eléctricas (los peldaños corren, una persona sube o baja en cada una), la gente que
// camina por las galerías con su pose y sus bolsas, quien se asoma a la baranda o mira una vitrina. FASES (la fase manda,
// evento `fase`): «vitrinas» (0–1) enciende las vitrinas una a una en un orden fijo por semilla; sin evento, el parámetro
// `vitrinas`. «anclas» (0–1) abre las anclas: la primera en la mitad de la fase y la segunda en la otra (el tapial baja y su
// interior se enciende); sin evento, el parámetro `abrir`.
// De noche: los interiores de las vitrinas encendidas, las luces de los plafones y las franjas bajo los bordes del vacío emiten.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  // ---- la traza (la misma en atriomall.py)
  const HN = 5.4, LOSA = 0.55, GAL = 5.5, PROF = 10, BASE = 0.15;
  const U_FONDO = -21, U_TIENDA = -11, U_GAL = -5.5, U_CORTE = 11, U_PISO = 17;
  const FALDON = 0.45;   // el faldón de plafón bajo cada borde de losa
  const RUN = HN / Math.tan(Math.PI / 6), FLAT = 1.0, ESC_W = 1.2, VEL = 0.5, PASO = 0.42;
  const PLACA_IN = 1.2, PLACA_OUT = 2.2, LANE_A = U_GAL + 1.4, LANE_B = U_GAL + 4.2;   // carriles: niveles pares e impares
  const EXT_FRENTE = 95, EXT_LADO = 65, EXT_ATRAS = 95, EXT_TECHO = 260;   // EXT_TECHO: hasta dónde sigue la cubierta detrás (solo se ve)   // `cerrado`: el resto del mall alrededor del corte (= atriomall.py)
  const fr = (x) => x - Math.floor(x);
  function traza(p) {
    const N = Math.max(3, Math.min(6, p.niveles | 0 || 5)), dos = (p.plazas | 0) === 2;
    const vacios = dos ? [[-24, -4], [4, 24]] : [[-13, 13]];
    const VG = vacios[vacios.length - 1][1] + GAL, VS = VG + PROF;
    const nA = Math.max(0, Math.min(2, p.anclas === undefined ? 2 : p.anclas | 0));
    const anclas = (dos ? [[-23, -5], [5, 23]] : [[-17.5, -1.5], [1.5, 17.5]]).slice(0, nA);
    // las gradas de cada vacío: vA (abajo, nivel par) y vB (arriba)
    const gradas = vacios.map(([v0, v1]) => { const m = (v0 + v1) / 2, h = RUN / 2 + FLAT; return { vA: m - h, vB: m + h, m }; });
    return { N, dos, vacios, VG, VS, anclas, gradas, top: N * HN };
  }

  MAQ.PIEZAS.atriomall = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const ico = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      // ---- los tonos (todos del estilo)
      const cLuzB = lin(COL.luz);
      const cPiso = tonos.muro.clone().lerp(cLuzB, 0.46).lerp(tonos.arena, 0.12).multiplyScalar(oscuro ? 1 : 0.95);   // porcelanato claro pulido
      const cBrillo = cPiso.clone().lerp(cLuzB, 0.55);   // el reflejo del pulido (y de noche, el de las vitrinas)
      const cCenit = cPiso.clone().lerp(cLuzB, 0.7).lerp(lin(COL.luces), 0.08);   // la luz cenital del tragaluz sobre el piso
      const cPisoB = cPiso.clone().lerp(tonos.asfalto, 0.25);
      const cLosa = tonos.muro.clone().lerp(cLuzB, 0.18).multiplyScalar(0.9);
      const cPlafon = tonos.muro.clone().lerp(cLuzB, 0.45);
      const cFascia = cLuzB.clone().lerp(tonos.muro, 0.25);
      const cMetal = tonos.pavimento.clone().lerp(tonos.muro, 0.5).multiplyScalar(1.05);
      const cMetalO = tonos.pavimento.clone().lerp(tonos.asfalto, 0.5).multiplyScalar(0.85);
      const cHule = tonos.linea.clone().lerp(tonos.asfalto, 0.3);
      const cPiedra = tonos.muro.clone().lerp(tonos.arena, 0.35).lerp(tonos.asfalto, 0.12);
      const cPilastra = tonos.muro.clone().lerp(tonos.asfalto, 0.28);
      const cFranja = tonos.techo.clone().lerp(tonos.linea, 0.35).lerp(tonos.muro, 0.2);
      const cTapial = tonos.muro.clone().lerp(cLuzB, 0.25).lerp(tonos.secundario, 0.08);
      const cTapialJ = cTapial.clone().multiplyScalar(0.8);
      const cExt = tonos.muro.clone().lerp(tonos.asfalto, 0.18);
      const cExtJ = cExt.clone().multiplyScalar(0.82);
      const cTecho = tonos.techo.clone().lerp(tonos.muro, 0.4);
      const cVidrio = lin(COL.costa).lerp(cLuzB, 0.55);
      const cCielo = lin(COL.costa).lerp(cLuzB, 0.35).lerp(tonos.secundario, 0.06);   // el vidrio de la cubierta
      const cVerde = tonos.verde.clone().multiplyScalar(oscuro ? 1.15 : 0.85), cVerde2 = cVerde.clone().lerp(tonos.campo2, 0.35);
      const cTronco = tonos.linea.clone().lerp(lin(COL.tierra_media), 0.6);
      const cMaceta = tonos.muro.clone().lerp(tonos.asfalto, 0.4);
      const cTierra = lin(COL.tierra_media).multiplyScalar(0.55);
      const cMadera = lin(COL.tierra_media).lerp(tonos.arena, 0.4);
      // la luz de adentro (lo que se enciende): claro, para que «apagar» lo note
      const cLuz = cLuzB.clone().lerp(lin(COL.luces), 0.3);
      const cMuroInt = cLuz.clone().lerp(tonos.muro, 0.12);
      const cPisoInt = cLuz.clone().lerp(tonos.arena, 0.35).multiplyScalar(0.92);
      const HUES = [tonos.secundario, tonos.acento, tonos.verde, tonos.campo, tonos.medio, lin(COL.costa), tonos.mal, tonos.arena, tonos.techo];
      const merc = (k, j) => HUES[Math.floor(k * HUES.length) % HUES.length].clone().lerp(cLuz, 0.25 + 0.2 * j);
      const UP = [0, 1, 0], DOWN = [0, -1, 0];

      // ---- caras con la luz horneada (4 puntos; ref = hacia dónde es «afuera»); plana: casi sin sombreado (lo que emite)
      const cara = (acc, P, col, ref, plana) => {
        const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
        if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const l = plana ? 0.9 + 0.1 * sombra(nx, Math.abs(ny), nz) : sombra(nx, ny, nz), q = acc.pos.length / 3;
        for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
        acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
      };
      const tubo = (acc, A, B, r, seg, col) => {
        const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
        let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
        const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
        const o = (t) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * r), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
        for (let i = 0; i < seg; i++) {
          const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg, m = o((t0 + t1) / 2);
          cara(acc, [S(A, o(t0)), S(A, o(t1)), S(B, o(t1)), S(B, o(t0))], col, m);
        }
      };
      const gema = (acc, P, rx, ry, rz, rot, col) => {
        const cr = Math.cos(rot), sr = Math.sin(rot), cc = new THREE.Color();
        for (let i = 0; i < ico.length; i += 9) {
          const v = [];
          for (let j = 0; j < 9; j += 3) { const x = ico[i + j] * rx, y = ico[i + j + 1] * ry, z = ico[i + j + 2] * rz; v.push([P[0] + x * cr - z * sr, P[1] + y, P[2] + x * sr + z * cr]); }
          const e1 = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1;
          cc.copy(col).multiplyScalar(sombra(nx / n, Math.abs(ny / n), nz / n));
          const q = acc.pos.length / 3;
          for (const w of v) { acc.pos.push(w[0], w[1], w[2]); acc.col.push(cc.r, cc.g, cc.b); }
          acc.idx.push(q, q + 1, q + 2);
        }
      };

      return piezas.map((p, np) => {
        const T = traza(p), K = p.tamano || 1, M = metros(1) * K;
        const r = (p.rumbo || 0) * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = (p.semilla || 1) * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const D2 = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const Y0 = ctx.suelo(p.x, p.y) + (p.cerrado !== false ? +p.sube || 0 : 0);   // `cerrado`: sobre lo más alto de la huella (atriomall.py)
        const FALDA = 1.2 + (p.cerrado !== false ? (+p.baja || 0) / (metros(1) * K) : 0);   // m: el faldón del porcelanato hasta lo más bajo
        const Z = (h) => Y0 + (BASE + h) * M;
        const P3 = (u, v, h) => { const [x, y] = W2(u, v); return [x, Z(h), -y]; };
        const dirL = (du, dv) => { const [dx, dy] = D2(du, dv); return [dx, 0, -dy]; };
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); const m = malla.poner(acc, mat, orden); return { mat, m }; };
        const piso = malla.nueva(), solido = malla.nueva(), vidrio = malla.nueva(), interior = malla.nueva(), luces = malla.nueva();
        const tapial = malla.nueva(), verde = malla.nueva(), brillo = malla.nueva(), cenit = malla.nueva(), vidrioT = malla.nueva();
        const kTrag = clamp(p.tragaluz === undefined ? 1 : +p.tragaluz, 0, 1);
        const nMac = Math.max(0, Math.min(20, p.macetas === undefined ? 8 : p.macetas | 0));
        // una caja alineada (u0..u1, v0..v1, h0..h1 en metros), seis caras
        const caja = (acc, u0, u1, v0, v1, h0, h1, col, op = {}) => {
          if (u1 < u0) [u0, u1] = [u1, u0]; if (v1 < v0) [v0, v1] = [v1, v0];
          const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
          const L = [[u1, v0, u1, v1], [u1, v1, u0, v1], [u0, v1, u0, v0], [u0, v0, u1, v0]];
          for (const [a, b, c2, d] of L) cara(acc, [P3(a, b, h0), P3(c2, d, h0), P3(c2, d, h1), P3(a, b, h1)], op.lado || col, dirL((a + c2) / 2 - cu, (b + d) / 2 - cv), op.plana);
          if (!op.sinTope) cara(acc, [P3(u0, v0, h1), P3(u1, v0, h1), P3(u1, v1, h1), P3(u0, v1, h1)], op.tapa || col, UP, op.plana);
          if (!op.sinFondo) cara(acc, [P3(u0, v0, h0), P3(u1, v0, h0), P3(u1, v1, h0), P3(u0, v1, h0)], op.fondo || col, DOWN, op.plana);
        };
        const quad = (acc, A, B, C, D, col, ref, plana) => cara(acc, [P3(...A), P3(...B), P3(...C), P3(...D)], col, ref, plana);
        const conGrupo = (acc, g, luz, f) => { const d = acc.pos.length / 3; f(); malla.marcarGrupo(acc, d, g); if (luz) malla.marcarLuz(acc, d, luz); };
        const conLuz = (acc, v, f) => { const d = acc.pos.length / 3; f(); malla.marcarLuz(acc, d, v); };

        // ================= el piso de la planta baja (losas claras con juntas) y su canto de corte
        caja(piso, U_FONDO, U_PISO, -T.VS, T.VS, -BASE, 0, cPiso, { lado: cPisoB });
        // franjas de piedra más oscura que enmarcan cada vacío en la planta baja
        for (const [v0, v1] of T.vacios) {
          for (const [a0, a1, b0, b1] of [[U_GAL, U_CORTE, v0 - 0.6, v0], [U_GAL, U_CORTE, v1, v1 + 0.6], [U_GAL - 0.6, U_GAL, v0 - 0.6, v1 + 0.6]])
            caja(solido, a0, a1, b0, b1, 0, 0.012, cPisoB, { sinFondo: true });
        }

        // ================= `cerrado`: el porcelanato sigue afuera del corte (hacia el ojo y a los lados) con sus franjas de piedra
        // cada 9 m, para que ningún suelo del mundo asome en el piso de la planta baja
        const cerrado = p.cerrado !== false, WX = T.VS + 0.4 + EXT_LADO;
        if (cerrado) {
          caja(piso, U_PISO, U_PISO + EXT_FRENTE, -WX, WX, -BASE - FALDA, 0, cPiso, { lado: cPisoB });
          for (const s of [-1, 1]) caja(piso, U_FONDO - EXT_ATRAS, U_PISO, s * T.VS, s * WX, -BASE - FALDA, 0, cPiso, { lado: cPisoB });
          caja(piso, U_FONDO - EXT_ATRAS, U_FONDO, -T.VS, T.VS, -BASE - FALDA, 0, cPiso, { lado: cPisoB });
          // las franjas: a lo ancho (paralelas al corte) y a lo largo, más oscuras, como las que enmarcan los vacíos
          for (let u = U_PISO + 0.6; u < U_PISO + EXT_FRENTE - 1; u += 9) caja(solido, u, u + 0.6, -WX, WX, 0, 0.012, cPisoB, { sinFondo: true });
          for (let v = -WX + 4.5; v < WX - 1; v += 9) caja(solido, U_PISO, U_PISO + EXT_FRENTE, v, v + 0.6, 0, 0.012, cPisoB, { sinFondo: true });
        }

        // ================= las losas de los niveles (con el hueco de cada vacío y de las anclas de doble altura) y el techo
        const losa = (L) => {
          const h1 = L * HN + (L === T.N ? 0.7 : 0), h0 = L * HN - LOSA, col = { lado: cFascia, fondo: cPlafon, tapa: L === T.N ? cTecho : cPiso };
          // la franja de atrás: galería (U_TIENDA..U_GAL) entera; tiendas (U_FONDO..U_TIENDA) sin el hueco de las anclas en el nivel 1
          caja(L === T.N ? solido : piso, U_TIENDA, U_GAL, -T.VS, T.VS, h0, h1, cLosa, col);
          const cortes = L === 1 ? T.anclas.slice().sort((a, b) => a[0] - b[0]) : [];
          let v = -T.VS;
          for (const [a, b] of cortes) { if (a > v) caja(L === T.N ? solido : piso, U_FONDO, U_TIENDA, v, a, h0, h1, cLosa, col); v = b; }
          if (v < T.VS) caja(L === T.N ? solido : piso, U_FONDO, U_TIENDA, v, T.VS, h0, h1, cLosa, col);
          // los dedos: los costados (galería + tiendas) y el puente del medio (dos plazas)
          const vE = T.vacios[T.vacios.length - 1][1];
          caja(L === T.N ? solido : piso, U_GAL, U_CORTE, vE, T.VS, h0, h1, cLosa, col);
          caja(L === T.N ? solido : piso, U_GAL, U_CORTE, -T.VS, -vE, h0, h1, cLosa, col);
          if (T.dos) caja(L === T.N ? solido : piso, U_GAL, U_CORTE, T.vacios[0][1], T.vacios[1][0], h0, h1, cLosa, col);
          // el canto del corte cerrado con su faldón de plafón (los dedos y el puente)
          const dedos = [[vE, T.VS], [-T.VS, -vE]].concat(T.dos ? [[T.vacios[0][1], T.vacios[1][0]]] : []);
          for (const [a0, a1] of dedos) caja(solido, U_CORTE - 0.14, U_CORTE + 0.02, a0, a1, h0 - FALDON, h0, cFascia, { fondo: cPlafon, sinTope: true });
        };
        for (let L = 1; L <= T.N; L++) losa(L);

        // ================= los muros de afuera (paneles con sus juntas) y el pretil del techo
        {
          const hT = T.top + 0.7;
          caja(solido, U_FONDO - 0.4, U_FONDO, -T.VS - 0.4, T.VS + 0.4, 0, hT + 1.0, cExt);
          for (const s of [-1, 1]) caja(solido, U_FONDO, U_CORTE, s * T.VS, s * (T.VS + 0.4), 0, hT + 1.0, cExt, { lado: cExt });
          // juntas verticales y horizontales de los paneles (afuera)
          for (let v = -T.VS + 4; v < T.VS - 1; v += 4) caja(solido, U_FONDO - 0.48, U_FONDO - 0.4, v - 0.06, v + 0.06, 0.3, hT + 0.9, cExtJ);
          for (let L = 1; L <= T.N; L++) caja(solido, U_FONDO - 0.5, U_FONDO - 0.4, -T.VS - 0.4, T.VS + 0.4, L * HN - 0.5, L * HN - 0.3, cExtJ);
          for (const s of [-1, 1]) {
            for (let u = U_FONDO + 4; u < U_CORTE - 1; u += 4) caja(solido, u - 0.06, u + 0.06, s * (T.VS + 0.4), s * (T.VS + 0.48), 0.3, hT + 0.9, cExtJ);
            for (let L = 1; L <= T.N; L++) caja(solido, U_FONDO, U_CORTE, s * (T.VS + 0.4), s * (T.VS + 0.5), L * HN - 0.5, L * HN - 0.3, cExtJ);
          }
        }

        // ================= `cerrado`: la cubierta del resto del mall (detrás y a los lados, a la altura del techo) y, a los lados del
        // corte, el muro del frente de piso a techo con la junta de cada nivel: arriba ya no asoma el suelo del mundo
        if (cerrado) {
          const hT = T.top + 0.7, cTechoJ = cTecho.clone().multiplyScalar(0.86), cMaq = cTecho.clone().lerp(cMetalO, 0.5);
          caja(solido, U_FONDO - EXT_TECHO, U_FONDO - 0.4, -WX - 40, WX + 40, hT - 0.7, hT, cTecho, { lado: cFascia });
          caja(solido, U_FONDO - EXT_TECHO, U_FONDO - EXT_TECHO + 6, -WX - 40, WX + 40, hT, hT + 22, cExt, { tapa: cTecho });   // el cuerpo de atrás: cierra el horizonte
          for (const s of [-1, 1]) {
            caja(solido, U_FONDO - 0.4, U_CORTE + 0.4, s * (T.VS + 0.4), s * WX, hT - 0.7, hT, cTecho, { lado: cFascia });
            // el muro del frente a cada lado del corte, con la junta de cada nivel y su pilastra cada 8 m
            caja(solido, U_CORTE, U_CORTE + 0.4, s * (T.VS + 0.4), s * WX, 0, hT - 0.7, cExt, { lado: cExt });
            for (let L = 1; L <= T.N; L++) caja(solido, U_CORTE + 0.4, U_CORTE + 0.5, s * (T.VS + 0.4), s * WX, L * HN - 0.5, L * HN - 0.3, cExtJ);
            for (let v = T.VS + 4; v < WX - 1; v += 8) caja(solido, U_CORTE + 0.4, U_CORTE + 0.7, s * v - 0.3, s * v + 0.3, 0, hT - 0.7, cPilastra);
            // el pretil del borde del frente
            caja(solido, U_CORTE, U_CORTE + 0.5, s * (T.VS + 0.4), s * WX, hT, hT + 1.0, cExt);
          }
          // las juntas de la cubierta (una retícula de losas de 6 m) y las cajas de máquinas, genéricas
          for (let u = U_FONDO - EXT_TECHO + 6; u < U_CORTE; u += 6) caja(solido, u - 0.06, u + 0.06, -WX, WX, hT, hT + 0.03, cTechoJ, { sinFondo: true });
          for (let v = -WX + 6; v < WX; v += 6) caja(solido, U_FONDO - EXT_TECHO, U_FONDO - 0.4, v - 0.06, v + 0.06, hT, hT + 0.03, cTechoJ, { sinFondo: true });
          for (let i = 0; i < 10; i++) {
            const u = U_FONDO - 8 - (EXT_ATRAS - 16) * hz(i, 401), v = (hz(i, 402) - 0.5) * 2 * (WX - 8), a = 2 + 3 * hz(i, 403), b = 2 + 3 * hz(i, 404);
            caja(solido, u - a, u + a, v - b, v + b, hT, hT + 1.4 + 1.2 * hz(i, 405), cMaq, { tapa: cMaq.clone().multiplyScalar(1.08) });
          }
        }

        // ================= las vitrinas: cada una con su interior que se enciende (un grupo por vitrina)
        // una tienda en el marco de su frente: a a lo largo del frente, d hacia adentro
        const vitrinas = [];   // {g, rank}
        const frentes = [];    // dónde se para quien mira una vitrina
        let gSig = 3;
        const tienda = (lado, L, a0, a1, op = {}) => {
          // lado: "f" (el fondo: frente en u = U_TIENDA, mira +u) o ±1 (los costados: frente en v = ±VG, mira hacia el centro)
          const B = lado === "f" ? (a, d, h) => [U_TIENDA - d, a, h] : (a, d, h) => [a, lado * (T.VG + d), h];
          const ref = (da, dd) => lado === "f" ? dirL(-dd, da) : dirL(da, lado * dd);
          const Q = (acc, A, Bp, C, D, col, rf, plana) => quad(acc, B(...A), B(...Bp), B(...C), B(...D), col, rf, plana);
          const bx = (acc, A0, A1, D0, D1, h0, h1, col, o) => {
            const p0 = B(A0, D0, 0), p1 = B(A1, D1, 0);
            caja(acc, p0[0], p1[0], p0[1], p1[1], h0, h1, col, o);
          };
          const h0 = L * HN + 0.01, alto = op.alto || HN, h1 = L * HN + alto - LOSA, hv = h1 - 1.3, D = PROF - 0.35;
          const g = op.g || (gSig <= 127 ? gSig++ : 3 + ((gSig++ - 3) % 125));
          const k = hz(g * 13 + L, 5), tono = cMuroInt.clone().lerp(merc(hz(g, 6), 0), 0.12 + 0.12 * hz(g, 7));
          if (!op.g) vitrinas.push({ g, rank: hz(g * 7 + 1, 9) });
          frentes.push({ lado, L, a: (a0 + a1) / 2, ancla: !!op.g });
          // ---- el interior (luz, grupo g)
          conGrupo(interior, g, 0.85, () => {
            Q(interior, [a0, 0.3, h0], [a1, 0.3, h0], [a1, D, h0], [a0, D, h0], cPisoInt, UP, true);
            Q(interior, [a0, D, h0], [a1, D, h0], [a1, D, h1], [a0, D, h1], tono, ref(0, -1), true);
            Q(interior, [a0, 0, h1], [a1, 0, h1], [a1, D, h1], [a0, D, h1], cLuz, DOWN, true);
            Q(interior, [a0 + 0.12, 0, h0], [a0 + 0.12, D, h0], [a0 + 0.12, D, h1], [a0 + 0.12, 0, h1], tono.clone().multiplyScalar(0.94), ref(1, 0), true);
            Q(interior, [a1 - 0.12, 0, h0], [a1 - 0.12, D, h0], [a1 - 0.12, D, h1], [a1 - 0.12, 0, h1], tono.clone().multiplyScalar(0.94), ref(-1, 0), true);
            // las lámparas del cielo (paneles más claros)
            for (let a = a0 + 1.5; a < a1 - 1; a += 2.5) for (let d = 1.5; d < D; d += 3) bx(interior, a - 0.4, a + 0.4, d - 0.4, d + 0.4, h1 - 0.04, h1 - 0.01, cLuzB, { plana: true });
          });
          // ---- la mercancía (luz, grupo g)
          conGrupo(interior, g, 0.6, () => {
            const W = a1 - a0, tipo = op.ancla || ["ropa", "estantes", "mesas", "mostrador", "ropa", "estantes"][Math.floor(k * 6) % 6];
            if (tipo === "ropa" || tipo === "ancla_ropa") {
              const filas = tipo === "ancla_ropa" ? [2.2, 4.4, 6.6, 8.6] : [2.6, 5.4];
              for (const d of filas) {
                for (let a = a0 + 1.0; a < a1 - 1.6; a += tipo === "ancla_ropa" ? 3.2 : W) {
                  const b = Math.min(a1 - 0.8, a + (tipo === "ancla_ropa" ? 2.4 : W - 2));
                  bx(interior, a, a + 0.05, d - 0.03, d + 0.03, h0, h0 + 1.5, cMetal, { plana: true });
                  bx(interior, b - 0.05, b, d - 0.03, d + 0.03, h0, h0 + 1.5, cMetal, { plana: true });
                  bx(interior, a, b, d - 0.025, d + 0.025, h0 + 1.45, h0 + 1.5, cMetal, { plana: true });
                  for (let x = a + 0.15, j = 0; x < b - 0.12; x += 0.17, j++) {
                    const c = merc(hz(g * 31 + j, Math.round(d * 10)), 0.3 * hz(j, 3));
                    bx(interior, x, x + 0.11, d - 0.22, d + 0.22, h0 + 0.65 + 0.15 * hz(g + j, 4), h0 + 1.42, c, { plana: true });
                  }
                }
              }
              // maniquíes cerca del vidrio
              for (let j = 0, n = tipo === "ancla_ropa" ? 5 : 2; j < n; j++) {
                const a = a0 + (j + 1) * W / (n + 1), c = merc(hz(g + j, 11), 0.2), Pb = B(a, 0.9, h0);
                bx(interior, a - 0.35, a + 0.35, 0.55, 1.25, h0, h0 + 0.25, cPisoInt.clone().multiplyScalar(0.9), { plana: true });
                tubo(interior, P3(Pb[0], Pb[1], h0 + 0.25), P3(Pb[0], Pb[1], h0 + 1.35), 0.17 * M, 12, c);
                gema(interior, P3(Pb[0], Pb[1], h0 + 1.55), 0.12 * M, 0.15 * M, 0.12 * M, 0, cLuz);
              }
            } else if (tipo === "estantes" || tipo === "hogar") {
              for (let a = a0 + 0.4; a < a1 - 0.6; a += 1.3) {
                bx(interior, a, a + 1.2, D - 0.6, D - 0.05, h0, h0 + 2.4, tono.clone().multiplyScalar(0.85), { plana: true });
                for (let j = 0; j < 4; j++) bx(interior, a + 0.08, a + 1.12, D - 0.75, D - 0.6, h0 + 0.3 + j * 0.55, h0 + 0.62 + j * 0.55, merc(hz(g * 5 + Math.round(a * 3), j), 0.15), { plana: true });
              }
              const nI = Math.max(1, Math.floor(W / 4));
              for (let j = 0; j < nI; j++) {
                const a = a0 + (j + 0.5) * W / nI;
                bx(interior, a - 0.8, a + 0.8, 3.5, 5.0, h0, h0 + 0.85, cMadera.clone().lerp(cLuz, 0.4), { plana: true });
                for (let q = 0; q < 4; q++) bx(interior, a - 0.65 + q * 0.34, a - 0.4 + q * 0.34, 3.8, 4.7, h0 + 0.85, h0 + 1.0 + 0.2 * hz(g + q, j), merc(hz(g + q, 21 + j), 0.2), { plana: true });
              }
            } else if (tipo === "mesas") {
              for (let a = a0 + 1.4; a < a1 - 1.2; a += 2.6) for (const d of [2.6, 6.0]) {
                bx(interior, a - 0.9, a + 0.9, d - 0.6, d + 0.6, h0, h0 + 0.8, cMadera.clone().lerp(cLuz, 0.3), { plana: true });
                for (let q = 0; q < 6; q++) bx(interior, a - 0.75 + (q % 3) * 0.55, a - 0.4 + (q % 3) * 0.55, d - 0.45 + Math.floor(q / 3) * 0.5, d - 0.1 + Math.floor(q / 3) * 0.5, h0 + 0.8, h0 + 0.95 + 0.12 * hz(g + q, 31), merc(hz(g * 3 + q, 32), 0.15), { plana: true });
              }
              for (let a = a0 + 0.5; a < a1 - 0.5; a += 1.2) bx(interior, a, a + 1.1, D - 0.4, D - 0.05, h0 + 0.6, h0 + 2.6, merc(hz(g, 33 + Math.round(a)), 0.35), { plana: true });
            } else if (tipo === "mostrador") {     // mostrador: vitrinas bajas en U y estantes al fondo
              bx(interior, a0 + 0.6, a1 - 0.6, D - 2.4, D - 1.7, h0, h0 + 1.0, cLuz.clone().lerp(tonos.muro, 0.3), { plana: true });
              bx(interior, a0 + 0.6, a0 + 1.3, 1.6, D - 2.4, h0, h0 + 1.0, cLuz.clone().lerp(tonos.muro, 0.3), { plana: true });
              bx(interior, a1 - 1.3, a1 - 0.6, 1.6, D - 2.4, h0, h0 + 1.0, cLuz.clone().lerp(tonos.muro, 0.3), { plana: true });
              for (let a = a0 + 0.4; a < a1 - 0.6; a += 0.9) bx(interior, a, a + 0.8, D - 0.35, D - 0.05, h0 + 0.9, h0 + 2.3, merc(hz(g, 41 + Math.round(a * 2)), 0.25), { plana: true });
            }
            if (tipo === "ancla_super") {
              // góndolas perpendiculares al frente, con sus filas de producto, y las cajas junto al vidrio
              for (let a = a0 + 2.0; a < a1 - 1.5; a += 2.6) {
                bx(interior, a - 0.45, a + 0.45, 3.2, D - 0.8, h0, h0 + 1.8, tono.clone().multiplyScalar(0.8), { plana: true });
                for (let j = 0; j < 3; j++) for (const s of [-1, 1]) {
                  for (let d = 3.4; d < D - 1.0; d += 1.1)
                    bx(interior, a + s * 0.45, a + s * 0.52, d, d + 1.0, h0 + 0.25 + j * 0.52, h0 + 0.62 + j * 0.52, merc(hz(Math.round(a * 7) + j, Math.round(d * 3) + (s > 0 ? 1 : 0)), 0.1), { plana: true });
                }
              }
              for (let a = a0 + 2.0; a < a1 - 1.5; a += 3.4) {
                bx(interior, a - 0.3, a + 0.3, 1.2, 2.6, h0, h0 + 0.95, cLuz.clone().lerp(tonos.muro, 0.35), { plana: true });
                bx(interior, a - 0.32, a + 0.32, 1.3, 2.0, h0 + 0.95, h0 + 1.0, cHule, { plana: true });
              }
            }
            if (tipo === "ancla_ropa") {
              // el departamento de hogar al fondo: anaqueles altos con lo que se apila
              for (let a = a0 + 0.6; a < a1 - 0.8; a += 1.5) {
                bx(interior, a, a + 1.4, D - 0.7, D - 0.05, h0, h0 + 3.6, tono.clone().multiplyScalar(0.82), { plana: true });
                for (let j = 0; j < 5; j++) bx(interior, a + 0.08, a + 1.32, D - 0.85, D - 0.7, h0 + 0.3 + j * 0.65, h0 + 0.7 + j * 0.65, merc(hz(Math.round(a * 11), j + 50), 0.2), { plana: true });
              }
            }
          });
          // ---- la franja lisa sobre el vidrio con su línea de luz (que se enciende con la vitrina)
          conGrupo(interior, g, 1, () => bx(interior, a0 + 0.4, a1 - 0.4, -0.22, -0.17, hv - 0.09, hv - 0.02, op.ancla ? tonos.acento.clone().lerp(cLuz, 0.5) : cLuz, { plana: true }));
          // ---- el frente (sólido, sin grupo): pilastras, franja lisa, zócalo y marcos del vidrio
          bx(solido, a0 - 0.3, a0 + 0.3, -0.2, 0.35, L * HN, L * HN + alto - LOSA, cPilastra);
          bx(solido, a1 - 0.3, a1 + 0.3, -0.2, 0.35, L * HN, L * HN + alto - LOSA, cPilastra);
          bx(solido, a0 + 0.3, a1 - 0.3, -0.15, 0.3, hv, h1, cFranja, { lado: cFranja.clone().multiplyScalar(0.92) });
          const mid = (a0 + a1) / 2, puerta = op.ancla ? 3.2 : 1.1;
          for (const [s0, s1] of [[a0 + 0.3, mid - puerta], [mid + puerta, a1 - 0.3]]) {
            if (s1 - s0 < 0.3) continue;
            bx(solido, s0, s1, 0, 0.12, L * HN, L * HN + 0.3, cMetalO);
            Q(vidrio, [s0, 0.06, L * HN + 0.3], [s1, 0.06, L * HN + 0.3], [s1, 0.06, hv], [s0, 0.06, hv], cVidrio, ref(0, -1));
            for (const x of [s0, s1]) bx(solido, x - 0.04, x + 0.04, 0, 0.12, L * HN, hv, cMetalO);
            if (alto > HN) bx(solido, s0, s1, 0, 0.12, L * HN + HN - LOSA - 0.05, L * HN + HN - LOSA + 0.05, cMetalO);
          }
          bx(solido, mid - puerta - 0.04, mid + puerta + 0.04, 0, 0.12, hv - 0.12, hv, cMetalO);
          // el tapial de un ancla cerrada (baja con la fase «anclas»)
          if (op.g) {
            const d0 = tapial.pos.length / 3;
            bx(tapial, a0 + 0.3, a1 - 0.3, -0.5, -0.3, L * HN, hv - 0.15, cTapial);
            for (let a = a0 + 1.5; a < a1 - 0.6; a += 1.25) bx(tapial, a - 0.03, a + 0.03, -0.53, -0.5, L * HN + 0.05, hv - 0.2, cTapialJ);
            bx(tapial, a0 + 0.3, a1 - 0.3, -0.55, -0.5, L * HN + 0.05, L * HN + 0.4, cTapialJ);
            malla.marcarGrupo(tapial, d0, op.g);
          }
          return g;
        };
        // reparte un tramo de frente en tiendas de 6.5–10 m (un tramo de < 3 m es muro liso)
        const tramo = (lado, L, a0, a1) => {
          const W = a1 - a0;
          if (W < 3) {
            const B = lado === "f" ? (a, d) => [U_TIENDA - d, a] : (a, d) => [a, lado * (T.VG + d)];
            const p0 = B(a0, -0.2), p1 = B(a1, 0.35); caja(solido, p0[0], p1[0], p0[1], p1[1], L * HN, (L + 1) * HN - LOSA, cPiedra);
            return;
          }
          const n = Math.max(1, Math.round(W / (7 + 2.5 * hz(L * 17 + Math.round(a0), 3))));
          for (let i = 0; i < n; i++) tienda(lado, L, a0 + W * i / n, a0 + W * (i + 1) / n);
        };
        const anclasG = [];
        T.anclas.forEach(([a, b], i) => { anclasG.push(tienda("f", 0, a, b, { g: i + 1, alto: 2 * HN, ancla: i === 0 ? "ancla_ropa" : "ancla_super" })); });
        for (let L = 0; L < T.N; L++) {
          // el fondo: sin las anclas en los niveles 0 y 1
          const cortes = L <= 1 ? T.anclas.slice().sort((x, y) => x[0] - y[0]) : [];
          let v = -T.VG;
          for (const [a, b] of cortes) { if (a > v) tramo("f", L, v, a); v = b; }
          if (v < T.VG) tramo("f", L, v, T.VG);
          for (const s of [-1, 1]) tramo(s, L, U_TIENDA, U_CORTE);
        }
        // las rinconeras del fondo (donde el fondo se junta con los costados)
        for (const s of [-1, 1]) caja(solido, U_FONDO, U_TIENDA, s * T.VG, s * T.VS, 0, T.top, cPiedra);

        // ================= los bordes del vacío: canto claro, franja de luz y baranda de vidrio
        const placas = [];   // {L, v0, v1, vac}
        T.gradas.forEach((G, iv) => {
          for (let L = 1; L < T.N; L++) {
            const vE = L % 2 === 1 ? G.vB : G.vA, sg = L % 2 === 1 ? 1 : -1;
            const a = vE - sg * PLACA_IN, b = vE + sg * PLACA_OUT;
            placas.push({ L, v0: Math.min(a, b), v1: Math.max(a, b), vac: iv, sg, vE });
          }
        });
        const baranda = (L, uA, vA, uB, vB, nu, nv) => {
          // del punto A al B (alineado con u o con v), con la normal (nu, nv) hacia el vacío
          const h = L * HN, eu = nu * 0.1, ev = nv * 0.1, au = Math.abs(uB - uA) > 0.01;
          const Ls = au ? Math.abs(uB - uA) : Math.abs(vB - vA);
          if (Ls < 0.3) return;
          const ua = Math.min(uA, uB), ub = Math.max(uA, uB), va = Math.min(vA, vB), vb = Math.max(vA, vB);
          if (au) {
            const vv = vA - ev;
            caja(solido, ua, ub, vv - 0.07, vv + 0.07, h, h + 0.1, cMetalO);
            quad(vidrio, [ua, vv, h + 0.1], [ub, vv, h + 0.1], [ub, vv, h + 1.02], [ua, vv, h + 1.02], cVidrio, dirL(nu, nv));
            caja(solido, ua, ub, vv - 0.05, vv + 0.05, h + 1.02, h + 1.1, cMetal);
            const n = Math.max(1, Math.round(Ls / 1.6));
            for (let i = 0; i <= n; i++) { const u = ua + Ls * i / n; caja(solido, u - 0.03, u + 0.03, vv - 0.06, vv + 0.06, h + 0.1, h + 1.04, cMetal); }
          } else {
            const uu = uA - eu;
            caja(solido, uu - 0.07, uu + 0.07, va, vb, h, h + 0.1, cMetalO);
            quad(vidrio, [uu, va, h + 0.1], [uu, vb, h + 0.1], [uu, vb, h + 1.02], [uu, va, h + 1.02], cVidrio, dirL(nu, nv));
            caja(solido, uu - 0.05, uu + 0.05, va, vb, h + 1.02, h + 1.1, cMetal);
            const n = Math.max(1, Math.round(Ls / 1.6));
            for (let i = 0; i <= n; i++) { const v = va + Ls * i / n; caja(solido, uu - 0.06, uu + 0.06, v - 0.03, v + 0.03, h + 0.1, h + 1.04, cMetal); }
          }
        };
        T.vacios.forEach(([v0, v1], iv) => {
          for (let L = 1; L <= T.N; L++) {
            const h = L * HN;
            // el canto claro de la losa y, debajo, la franja de luz
            // el canto con su faldón de plafón (el borde de la losa cerrado: ningún hueco entre niveles)
            caja(solido, U_GAL - 0.05, U_GAL + 0.08, v0, v1, h - LOSA - FALDON, h + 0.02, cFascia, { sinTope: true, fondo: cPlafon });
            caja(solido, U_GAL, U_CORTE, v0 - 0.08, v0 + 0.05, h - LOSA - FALDON, h + 0.02, cFascia, { sinTope: true, fondo: cPlafon });
            caja(solido, U_GAL, U_CORTE, v1 - 0.05, v1 + 0.08, h - LOSA - FALDON, h + 0.02, cFascia, { sinTope: true, fondo: cPlafon });
            if (L === T.N) continue;
            conLuz(luces, 1, () => {
              caja(luces, U_GAL - 0.2, U_GAL - 0.05, v0, v1, h - LOSA - FALDON - 0.04, h - LOSA - FALDON + 0.02, cLuzB, { plana: true });
              caja(luces, U_GAL, U_CORTE, v0 - 0.2, v0 - 0.05, h - LOSA - FALDON - 0.04, h - LOSA - FALDON + 0.02, cLuzB, { plana: true });
              caja(luces, U_GAL, U_CORTE, v1 + 0.05, v1 + 0.2, h - LOSA - FALDON - 0.04, h - LOSA - FALDON + 0.02, cLuzB, { plana: true });
            });
            // la baranda: atrás (con el paso a la placa de las gradas), a los lados; al frente, el corte
            const pl = placas.filter((q) => q.L === L && q.vac === iv);
            let v = v0;
            for (const q of pl.sort((a, b) => a.v0 - b.v0)) { baranda(L, U_GAL, v, U_GAL, q.v0, 1, 0); v = q.v1; }
            baranda(L, U_GAL, v, U_GAL, v1, 1, 0);
            baranda(L, U_GAL, v0, U_CORTE - 0.2, v0, 0, 1);
            baranda(L, U_GAL, v1, U_CORTE - 0.2, v1, 0, -1);
          }
        });

        // ================= las columnas redondas (de piso a techo) en los bordes del vacío
        T.vacios.forEach(([v0, v1]) => {
          const us = [U_GAL - 0.6, (U_GAL + U_CORTE) / 2 - 0.3, U_CORTE - 1.0];
          for (const u of us) for (const v of [v0 - 0.6, v1 + 0.6]) {
            tubo(solido, P3(u, v, 0), P3(u, v, T.top), 0.42 * M, 16, cFascia.clone().lerp(tonos.muro, 0.3));
            for (let L = 0; L < T.N; L++) tubo(solido, P3(u, v, L * HN), P3(u, v, L * HN + 0.25), 0.5 * M, 16, cMetalO);
          }
        });

        // ================= los plafones: luces en el cielo de las galerías
        conLuz(luces, 1, () => {
          for (let L = 1; L <= T.N; L++) {
            const h = L * HN - LOSA - 0.02;
            for (let v = -T.VG + 2; v < T.VG - 1; v += 3) caja(luces, U_TIENDA + 2.4, U_TIENDA + 3.1, v - 0.35, v + 0.35, h - 0.03, h, cLuzB, { plana: true });
            for (const s of [-1, 1]) for (let u = U_GAL + 1; u < U_CORTE - 1; u += 3) caja(luces, u - 0.35, u + 0.35, s * (T.VG - 2.75) - 0.35, s * (T.VG - 2.75) + 0.35, h - 0.03, h, cLuzB, { plana: true });
          }
        });

        // ================= las gradas eléctricas: dos por tramo (sube y baja), en cruz de un nivel al otro
        const gradas = [];   // {uc, vS, vE, hS, hE, sube, mesh, dir3, len}
        const matPeld = malla.material({}); mats.push(matPeld);
        T.gradas.forEach((G) => {
          for (let L = 0; L < T.N - 1; L++) {
            const par = L % 2 === 0, vS = par ? G.vA : G.vB, vE = par ? G.vB : G.vA, sg = Math.sign(vE - vS), hS = L * HN, hE = (L + 1) * HN;
            const lane = par ? LANE_A : LANE_B;
            for (const [du, sube] of [[-0.68, true], [0.68, false]]) {
              const uc = lane + du, w = ESC_W / 2;
              const pts = [[vS, hS], [vS + sg * FLAT, hS], [vE - sg * FLAT, hE], [vE, hE]];
              for (let i = 0; i < 3; i++) {
                const [va, ha] = pts[i], [vb, hb] = pts[i + 1];
                // la cama (oscura), el fondo y los costados de la armadura
                quad(solido, [uc - w, va, ha + 0.02], [uc + w, va, ha + 0.02], [uc + w, vb, hb + 0.02], [uc - w, vb, hb + 0.02], cHule, UP);
                quad(solido, [uc - w - 0.08, va, ha - 0.95], [uc + w + 0.08, va, ha - 0.95], [uc + w + 0.08, vb, hb - 0.95], [uc - w - 0.08, vb, hb - 0.95], cMetal, DOWN);
                for (const s of [-1, 1]) {
                  quad(solido, [uc + s * (w + 0.08), va, ha - 0.95], [uc + s * (w + 0.08), vb, hb - 0.95], [uc + s * (w + 0.08), vb, hb + 0.12], [uc + s * (w + 0.08), va, ha + 0.12], cMetal, dirL(s, 0));
                  quad(vidrio, [uc + s * w, va, ha + 0.12], [uc + s * w, vb, hb + 0.12], [uc + s * w, vb, hb + 0.95], [uc + s * w, va, ha + 0.95], cVidrio, dirL(s, 0));
                  tubo(solido, P3(uc + s * w, va, ha + 1.0), P3(uc + s * w, vb, hb + 1.0), 0.05 * M, 8, cHule);
                }
              }
              // las cabezas: la curva del pasamanos y el peine de cada punta
              for (const [vv, hh, s2] of [[vS, hS, -sg], [vE, hE, sg]]) {
                caja(solido, uc - w - 0.08, uc + w + 0.08, Math.min(vv, vv + s2 * 0.4), Math.max(vv, vv + s2 * 0.4), hh - 0.95, hh + 0.03, cMetal, { tapa: cMetalO });
                for (const s of [-1, 1]) tubo(solido, P3(uc + s * w, vv, hh + 1.0), P3(uc + s * w, vv + s2 * 0.4, hh + 0.75), 0.05 * M, 8, cHule);
              }
              // los peldaños que corren (una malla que se corre un paso y vuelve: puro de t)
              const acc = malla.nueva(), va = vS + sg * FLAT, vb = vE - sg * FLAT, len = Math.hypot(vb - va, HN), n = Math.floor((len - 2 * PASO) / PASO);
              for (let j = 0; j < n; j++) {
                const f = (PASO * (j + 0.5)) / len, v = va + (vb - va) * f, h = hS + (hE - hS) * f;
                caja(acc, uc - w + 0.06, uc + w - 0.06, v - 0.04, v + 0.04, h + 0.02, h + 0.11, cMetal, { sinFondo: true });
              }
              const mesh = malla.poner(acc, matPeld, 3);
              const A3 = P3(uc, va, hS), B3 = P3(uc, vb, hE);
              const dir3 = [(B3[0] - A3[0]) / len, (B3[1] - A3[1]) / len, (B3[2] - A3[2]) / len];   // por metro de cinta
              gradas.push({ uc, va, vb, hS, hE, sube, mesh, dir3, len, sg });
            }
          }
          // las placas donde se sube y se baja, pegadas a la galería
        });
        for (const q of placas) {
          const h = q.L * HN;
          caja(piso, U_GAL, LANE_B + 1.5, q.v0, q.v1, h - LOSA, h, cLosa, { lado: cFascia, fondo: cPlafon, tapa: cPiso });
          const vf = q.sg > 0 ? q.v1 : q.v0;
          baranda(q.L, U_GAL + 0.2, vf, LANE_B + 1.5, vf, 0, q.sg);
          baranda(q.L, LANE_B + 1.5, q.v0, LANE_B + 1.5, q.v1, 1, 0);
        }

        // ================= la cubierta de cada vacío: un brocal de plafón, una banda de vidrio con montantes y una bóveda de
        // vidrio sobre su retícula de costillas y correas (genérica: la fuente dice «tragaluces», no su forma ni su número)
        const BOV = 12;   // segmentos del arco
        T.vacios.forEach(([v0, v1], iv) => {
          if (kTrag <= 0.02) return;
          const h = T.top + 0.7, hb = h + 0.55, hc = hb + 1.1, vm = (v0 + v1) / 2, R = (v1 - v0) / 2, sube = R * 0.42;
          // el brocal: el borde del hueco del techo, forrado de plafón por dentro y con su franja de luz (de noche)
          for (const [a0, a1, b0, b1] of [[U_GAL - 0.35, U_CORTE, v0 - 0.35, v0], [U_GAL - 0.35, U_CORTE, v1, v1 + 0.35], [U_GAL - 0.35, U_GAL, v0, v1]])
            caja(solido, a0, a1, b0, b1, h - 0.9, hb, cFascia, { tapa: cMetalO, fondo: cPlafon });
          conLuz(luces, 1, () => {
            caja(luces, U_GAL, U_CORTE, v0 + 0.02, v0 + 0.12, h - 0.85, h - 0.75, cLuzB, { plana: true });
            caja(luces, U_GAL, U_CORTE, v1 - 0.12, v1 - 0.02, h - 0.85, h - 0.75, cLuzB, { plana: true });
          });
          // la banda de vidrio (claristorio) con sus montantes
          quad(vidrioT, [U_GAL, v0, hb], [U_CORTE, v0, hb], [U_CORTE, v0, hc], [U_GAL, v0, hc], cCielo, dirL(0, -1));
          quad(vidrioT, [U_GAL, v1, hb], [U_CORTE, v1, hb], [U_CORTE, v1, hc], [U_GAL, v1, hc], cCielo, dirL(0, 1));
          quad(vidrioT, [U_GAL, v0, hb], [U_GAL, v1, hb], [U_GAL, v1, hc], [U_GAL, v0, hc], cCielo, dirL(-1, 0));
          const nU = Math.max(6, Math.round((U_CORTE - U_GAL) / 1.5)), du = (U_CORTE - U_GAL) / nU;
          for (let i = 0; i <= nU; i++) for (const vv of [v0, v1]) caja(solido, U_GAL + i * du - 0.05, U_GAL + i * du + 0.05, vv - 0.05, vv + 0.05, hb, hc, cMetalO);
          for (let v = v0; v <= v1 + 0.01; v += (v1 - v0) / 10) caja(solido, U_GAL - 0.05, U_GAL + 0.05, v - 0.05, v + 0.05, hb, hc, cMetalO);
          for (const hh of [hb, hc]) {
            for (const vv of [v0, v1]) caja(solido, U_GAL, U_CORTE, vv - 0.08, vv + 0.08, hh - 0.08, hh + 0.08, cMetalO);
            caja(solido, U_GAL - 0.08, U_GAL + 0.08, v0, v1, hh - 0.08, hh + 0.08, cMetalO);
          }
          // la bóveda: el arco a lo ancho del vacío, de costilla en costilla
          const arco = (j) => { const a = Math.PI * j / BOV; return [vm - R * Math.cos(a), hc + sube * Math.sin(a)]; };
          for (let j = 0; j < BOV; j++) {
            const [va, ha] = arco(j), [vb, hb2] = arco(j + 1);
            quad(vidrioT, [U_GAL, va, ha], [U_CORTE, va, ha], [U_CORTE, vb, hb2], [U_GAL, vb, hb2], cCielo, UP);
            // el testero del fondo (abanico de vidrio)
            cara(vidrioT, [P3(U_GAL, va, ha), P3(U_GAL, vb, hb2), P3(U_GAL, vm, hc), P3(U_GAL, vm, hc)], cCielo, dirL(-1, 0));
          }
          // las costillas (arcos) cada ~1.5 m y las correas a lo largo de cada junta del arco: la retícula que se ve desde abajo
          for (let i = 0; i <= nU; i++) {
            const u = U_GAL + i * du, grueso = i === 0 || i === nU || i % 3 === 0;
            for (let j = 0; j < BOV; j++) {
              const [va, ha] = arco(j), [vb, hb2] = arco(j + 1);
              tubo(solido, P3(u, va, ha - 0.06), P3(u, vb, hb2 - 0.06), (grueso ? 0.1 : 0.06) * M, 6, cMetalO);
            }
          }
          for (let j = 1; j < BOV; j++) {
            const [va, ha] = arco(j);
            tubo(solido, P3(U_GAL, va, ha - 0.08), P3(U_CORTE, va, ha - 0.08), (j === BOV / 2 ? 0.1 : 0.05) * M, 6, cMetalO);
          }
          // los tensores bajo la bóveda (de lado a lado, cada tres costillas)
          for (let i = 0; i <= nU; i += 3) tubo(solido, P3(U_GAL + i * du, v0, hc), P3(U_GAL + i * du, v1, hc), 0.035 * M, 6, cMetalO);
          // la luz cenital que entra: un paño claro sobre el piso de la plaza con la sombra de la retícula (solo de día)
          if (!noche) {
            const nV = 10, dv = (v1 - v0 - 1.0) / nV, du2 = (U_CORTE - U_GAL - 1.2) / Math.max(4, Math.round(nU / 1.5));
            for (let a = U_GAL + 0.6; a < U_CORTE - 0.6 - 0.01; a += du2) for (let k = 0; k < nV; k++) {
              const b = v0 + 0.5 + k * dv;
              caja(cenit, a + 0.07, a + du2 - 0.07, b + 0.05, b + dv - 0.05, 0.004, 0.009, cCenit.clone().multiplyScalar(0.97 + 0.06 * hz(iv * 101 + k, Math.round(a * 3))), { plana: true, sinFondo: true });
            }
          }
        });

        // ================= el reflejo del porcelanato pulido: el brillo de las vitrinas y de las columnas sobre el piso
        {
          const tiras = [];
          for (const f of frentes) if (f.L === 0) tiras.push(f);
          const ref = (u0, u1, v0, v1) => caja(brillo, u0, u1, v0, v1, 0.003, 0.007, cBrillo, { plana: true, sinFondo: true });
          const d0 = brillo.pos.length / 3;
          for (const f of tiras) {
            const W = f.ancla ? 8 : 3.2;
            if (f.lado === "f") { ref(U_TIENDA + 0.15, U_TIENDA + 1.0, f.a - W, f.a + W); ref(U_TIENDA + 1.0, U_TIENDA + 1.8, f.a - W * 0.6, f.a + W * 0.6); }
            else { const s0 = f.lado * T.VG; ref(f.a - W, f.a + W, s0 - f.lado * 1.0, s0 - f.lado * 0.15); ref(f.a - W * 0.6, f.a + W * 0.6, s0 - f.lado * 1.8, s0 - f.lado * 1.0); }
          }
          T.vacios.forEach(([v0, v1]) => {
            for (const u of [U_GAL - 0.6, (U_GAL + U_CORTE) / 2 - 0.3, U_CORTE - 1.0]) for (const v of [v0 - 0.6, v1 + 0.6]) ref(u + 0.45, u + 2.2, v - 0.18, v + 0.18);
          });
          if (noche) malla.marcarLuz(brillo, d0, 0.35);
        }

        // ================= la plaza de abajo: sin pasto ni árboles en el suelo; una banca redonda de piedra con su maceta
        // grande, bancas largas de piedra y madera, y las macetas (`macetas`) con sus plantas
        const anillo = (acc, u, v, r0, r1, h0, h1, col, colTapa, seg = 24) => {
          for (let i = 0; i < seg; i++) {
            const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg, am = (a0 + a1) / 2;
            const pt = (r, a, hh) => [u + r * Math.cos(a), v + r * Math.sin(a), hh];
            quad(acc, pt(r1, a0, h0), pt(r1, a1, h0), pt(r1, a1, h1), pt(r1, a0, h1), col, dirL(Math.cos(am), Math.sin(am)));
            if (r0 > 0) quad(acc, pt(r0, a0, h0), pt(r0, a1, h0), pt(r0, a1, h1), pt(r0, a0, h1), col, dirL(-Math.cos(am), -Math.sin(am)));
            if (r0 > 0) quad(acc, pt(r0, a0, h1), pt(r1, a0, h1), pt(r1, a1, h1), pt(r0, a1, h1), colTapa || col, UP);
            else cara(acc, [P3(u, v, h1), P3(...pt(r1, a0, h1)), P3(...pt(r1, a1, h1)), P3(u, v, h1)], colTapa || col, UP);
          }
        };
        const cMacetaC = cMaceta.clone().lerp(cPiedra, 0.55), cMacetaO = cMaceta.clone().multiplyScalar(0.8);
        const maceta = (u, v, h, r, k, alta) => {
          // la maceta (cilindro con su borde y la tierra) y la planta: un follaje de mata o, si es alta, tallos con su copa
          anillo(solido, u, v, 0, r * 0.82, h, h + 0.12, cMacetaO, cMacetaO, 18);
          anillo(solido, u, v, 0, r, h + 0.12, h + r * 1.5, cMacetaC, cTierra, 18);
          anillo(solido, u, v, r * 0.86, r * 1.04, h + r * 1.5, h + r * 1.5 + 0.06, cMacetaO, cMacetaC, 18);
          const top = h + r * 1.5;
          if (alta) {
            for (let j = 0; j < 3; j++) {
              const a = TAU * (j / 3 + hz(k, j)), uu = u + 0.25 * r * Math.cos(a), vv = v + 0.25 * r * Math.sin(a), ht = top + r * (1.7 + 0.6 * hz(k, j + 5));
              tubo(solido, P3(uu, vv, top), P3(uu + 0.2 * Math.cos(a), vv + 0.2 * Math.sin(a), ht), 0.05 * M, 8, cTronco);
              for (let q = 0; q < 4; q++) {
                const b = TAU * (q / 4 + hz(k + j, q));
                gema(verde, P3(uu + 0.35 * r * Math.cos(b), vv + 0.35 * r * Math.sin(b), ht + 0.15 * r * q), 0.55 * r * M, 0.42 * r * M, 0.55 * r * M, b, (q + j) % 2 ? cVerde : cVerde2);
              }
            }
          } else {
            for (let j = 0; j < 7; j++) {
              const a = TAU * (j / 7 + hz(k, j + 9)), rr = r * (0.2 + 0.45 * hz(k, j + 12));
              gema(verde, P3(u + rr * Math.cos(a), v + rr * Math.sin(a), top + r * (0.35 + 0.55 * hz(k, j + 15))), 0.5 * r * M, 0.45 * r * M, 0.5 * r * M, a, j % 2 ? cVerde2 : cVerde);
            }
          }
        };
        T.vacios.forEach(([v0, v1], iv) => {
          const vm = (v0 + v1) / 2, uc = 8.0;
          // la banca redonda de piedra con su asiento de madera y, al centro, la maceta grande
          anillo(solido, uc, vm, 1.55, 2.45, 0, 0.4, cPiedra, cPiedra);
          anillo(solido, uc, vm, 1.62, 2.38, 0.4, 0.47, cMadera, cMadera);
          maceta(uc, vm, 0, 1.0, iv * 31 + 3, true);
          // bancas largas: base de piedra y asiento de madera con sus listones
          for (const s of [-1, 1]) for (const su of [-1, 1]) {
            const ub = uc + su * 3.6, v = vm + s * 5.6;
            caja(solido, ub - 0.32, ub + 0.32, v - 1.3, v + 1.3, 0, 0.36, cPiedra);
            for (let q = 0; q < 3; q++) caja(solido, ub - 0.3 + q * 0.21, ub - 0.12 + q * 0.21, v - 1.25, v + 1.25, 0.36, 0.44, cMadera);
          }
        });
        // las macetas: primero alrededor de cada plaza, luego en el frente y después en los puentes de los niveles
        {
          const cand = [];
          T.vacios.forEach(([v0, v1]) => { const vm = (v0 + v1) / 2; for (const [u, dv] of [[4.2, -8.3], [11.6, 8.3], [11.6, -8.3], [4.2, 8.3]]) cand.push([u, vm + dv, 0, 0.55]); });
          for (const s of [-1, 1]) for (const u of [U_CORTE + 1.5, U_PISO - 2]) cand.push([u, s * (T.VG - 0.95), 0, 0.5]);
          for (let L = 1; L < T.N; L++) {
            if (T.dos) for (const s of [-1, 1]) cand.push([U_CORTE - 1.0, s * 3.0, L * HN, 0.42]);
            else for (const s of [-1, 1]) cand.push([U_CORTE - 1.0, s * (T.VG - 1.0), L * HN, 0.42]);
          }
          cand.slice(0, nMac).forEach(([u, v, h, r], i) => maceta(u, v, h, r, 200 + i * 17, i % 3 === 1));
        }

        // ================= mallas a la escena
        const rPiso = poner(piso, { juntas: 0.9 * M, textura: 0.1, sombra: 0.55 }, 1);
        poner(brillo, { juntas: 0.9 * M, textura: 0.05, sombra: 0.45, luz: noche }, 1);
        poner(cenit, { juntas: 0.9 * M, sombra: 0.15 }, 1);
        poner(solido, {}, 2);
        poner(verde, {}, 2);
        const rInt = poner(interior, { luz: true, grupos: Math.min(128, gSig) }, 2);
        const rLuces = poner(luces, { luz: true }, 2);
        const rTap = poner(tapial, { grupos: 2 }, 2);
        const rVid = poner(vidrio, { alfa: noche ? 0.16 : 0.24 }, 5);
        if (rVid && rVid.m) rVid.m.renderOrder = 5;
        const rVidT = poner(vidrioT, { alfa: (noche ? 0.12 : 0.2) + 0.14 * kTrag }, 5);
        if (rVidT && rVidT.m) rVidT.m.renderOrder = 5;

        // ================= la gente: caminan por las galerías (con bolsas), se asoman a la baranda, miran una vitrina; uno por grada
        const nG = Math.max(0, Math.min(80, p.gente === undefined ? 36 : p.gente | 0));
        const lineas = [];   // {L, u0, v0, u1, v1}
        for (let L = 0; L < T.N; L++) {
          lineas.push({ L, u0: U_TIENDA + 2.75, v0: -T.VG + 1.5, u1: U_TIENDA + 2.75, v1: T.VG - 1.5 });
          for (const s of [-1, 1]) lineas.push({ L, u0: U_TIENDA + 2, v0: s * (T.VG - 2.75), u1: (L ? U_CORTE : U_PISO) - 1.5, v1: s * (T.VG - 2.75) });
          if (T.dos && L) lineas.push({ L, u0: U_GAL + 0.8, v0: 0, u1: U_CORTE - 1.5, v1: 0 });
          if (!L) { lineas.push({ L, u0: 0.8, v0: -T.VG + 2, u1: 0.8, v1: T.VG - 2 }); lineas.push({ L, u0: 13.5, v0: -T.VG + 2, u1: 13.5, v1: T.VG - 2 }); }
        }
        const roles = [];
        for (let i = 0; i < nG; i++) {
          const q = hz(i, 61), Lr = hz(i, 62) < 0.38 ? 0 : 1 + Math.floor(hz(i, 63) * (T.N - 1));
          if (q < 0.68 || (q < 0.84 && !Lr)) {
            const cand = lineas.filter((l) => l.L === Lr), l = cand[Math.floor(hz(i, 64) * cand.length) % cand.length];
            roles.push({ tipo: "cam", L: Lr, l, len: Math.hypot(l.u1 - l.u0, l.v1 - l.v0), s0: hz(i, 65), vel: 0.95 + 0.4 * hz(i, 66), off: (hz(i, 67) - 0.5) * 1.8, bolsa: hz(i, 68) < 0.62 });
          } else if (q < 0.84) {
            // se asoma a la baranda de un vacío
            const iv = Math.floor(hz(i, 69) * T.vacios.length) % T.vacios.length, [v0, v1] = T.vacios[iv];
            const pl = placas.filter((x) => x.L === Lr && x.vac === iv);
            let v = v0 + 1 + (v1 - v0 - 2) * hz(i, 70), tries = 0;
            while (pl.some((x) => v > x.v0 - 0.8 && v < x.v1 + 0.8) && tries++ < 6) v = v0 + 1 + (v1 - v0 - 2) * hz(i, 71 + tries);
            roles.push({ tipo: "quieto", L: Lr, u: U_GAL - 0.55, v, du: 1, dv: 0, pose: "de_pie" });
          } else {
            // mira una vitrina
            const cand = frentes.filter((f) => f.L === Lr && !f.ancla), f = cand.length ? cand[Math.floor(hz(i, 72) * cand.length) % cand.length] : frentes[0];
            if (!f) continue;
            const a = f.a + (hz(i, 73) - 0.5) * 2;
            if (f.lado === "f") roles.push({ tipo: "quieto", L: f.L, u: U_TIENDA + 1.1, v: a, du: -1, dv: 0, pose: "de_pie" });
            else roles.push({ tipo: "quieto", L: f.L, u: a, v: f.lado * (T.VG - 1.1), du: 0, dv: f.lado, pose: "de_pie" });
          }
        }
        if (nG > 0) gradas.forEach((G, j) => roles.push({ tipo: "esc", G, s0: hz(j, 81) }));
        const PJ = p.personajes !== false && MAQ.GENTE;
        const TIPOS = ["vecina_urbana", "vecino_urbano", "joven_urbano", "universitaria", "vecina_urbana", "universitario", "cliente", "vecino_urbano", "nina", "nino"];
        const opG = { tamano: K, orden: 3, semilla: ((p.semilla || 1) * 13 + np * 7) % 997, pose: (j) => roles[j] && roles[j].pose ? roles[j].pose : null };
        const fl = !roles.length ? null : PJ ? MAQ.GENTE.flota(ctx, (j) => {
          const t = TIPOS[Math.floor(hz(j, 91) * TIPOS.length) % TIPOS.length];
          return (t === "nina" || t === "nino") && roles[j] && roles[j].tipo === "esc" ? "vecina_urbana" : t;
        }, roles.length, opG) : ctx.flota("persona", roles.length, opG);
        // las bolsas de compras (sin marca): una caja de papel con su asa, colgada al costado derecho
        const bolsa = (col) => [
          { geo: new THREE.BoxGeometry(0.34, 0.38, 0.11).translate(0, 0.0, 0), color: col },
          { geo: new THREE.TorusGeometry(0.09, 0.012, 4, 10, Math.PI).translate(0, 0.19, 0), color: col.clone().multiplyScalar(0.7) },
        ];
        const BOLSAS = [bolsa(tonos.acento.clone()), bolsa(cLuzB.clone().lerp(tonos.arena, 0.3)), bolsa(tonos.secundario.clone()), bolsa(lin(COL.tierra_media).lerp(tonos.arena, 0.5))];
        if (fl) roles.forEach((q, j) => { if (q.tipo === "cam" && q.bolsa) q.adj = fl.adjunto(j, BOLSAS[Math.floor(hz(j, 93) * BOLSAS.length) % BOLSAS.length], { desfase: [0, 0.5, 0.3], radio_m: 0.2, sombra: false }); });

        // ---- el orden en que se encienden las vitrinas (por semilla), en 0..1
        const orden = vitrinas.slice().sort((a, b) => a.rank - b.rank);
        orden.forEach((v, i) => { v.r = i / Math.max(1, orden.length); });
        MAQ.ATRIOMALL.piezas[p.id] = { traza: T, M, W2 };
        return { id: p.id, p, T, M, W2, D2, Z, mats, rInt, rTap, rLuces, vitrinas, gradas, roles, fl, nVit: orden.length, anclasG, hz };
      });
    },
    en(t, lista, ctx) {
      const { malla, clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.12 * kb;
        // ---- la fase manda: lo escrito en este cuadro; si nadie escribió, el parámetro
        const lee = (nombre, par) => (ctx.faseEscrita && ctx.faseEscrita(s.id, nombre) ? clamp(ctx.fase(s.id, nombre), 0, 1) : clamp(par, 0, 1));
        const fV = lee("vitrinas", s.p.vitrinas === undefined ? 1 : +s.p.vitrinas);
        const fA = lee("anclas", s.p.abrir === undefined ? 1 : +s.p.abrir);
        if (s.rInt) {
          const mI = s.rInt.mat, ven = 0.12;
          for (const v of s.vitrinas) { const k = clamp((fV * (1 + ven) - v.r) / ven, 0, 1); malla.apagar(mI, v.g, 1 - k); }
          const nA = s.anclasG.length;
          s.anclasG.forEach((g, i) => {
            const k = nA === 1 ? fA : clamp((fA - 0.5 * i) / 0.5, 0, 1), kk = k * k * (3 - 2 * k);
            malla.apagar(mI, g, 1 - kk);
            if (s.rTap) malla.hundir(s.rTap.mat, g, kk * (2 * HN) * s.M);
          });
        }
        // ---- las gradas: los peldaños corren un paso y vuelven (seek puro); quien va en ella sube o baja
        for (const G of s.gradas) {
          const off = fr(t * VEL / PASO) * PASO * (G.sube ? 1 : -1) * s.M;
          G.mesh.position.set(G.dir3[0] * off, G.dir3[1] * off, G.dir3[2] * off);
        }
        if (!s.fl) continue;
        s.roles.forEach((q, j) => {
          if (q.tipo === "cam") {
            const l = q.l, L2 = 2 * q.len, ph = ((q.s0 * L2 + q.vel * t) % L2 + L2) % L2, ida = ph < q.len, d = ida ? ph : L2 - ph;
            const du = (l.u1 - l.u0) / q.len, dv = (l.v1 - l.v0) / q.len, sg = ida ? 1 : -1;
            const u = l.u0 + du * d - dv * q.off, v = l.v0 + dv * d + du * q.off;
            const [x, y] = s.W2(u, v), [dx, dy] = s.D2(du * sg, dv * sg);
            s.fl.poner(j, x, y, dx, dy, 1, 0, q.vel, { z: s.Z(q.L * HN) });
            if (q.adj) q.adj.poner(1, [0.06 * Math.sin(t * 5.6 + j), 0.5, 0.3], 0.12 * Math.sin(t * 5.6 + j));
          } else if (q.tipo === "quieto") {
            const [x, y] = s.W2(q.u, q.v), [dx, dy] = s.D2(q.du, q.dv);
            s.fl.poner(j, x, y, dx, dy, 1, 0, 0, { z: s.Z(q.L * HN) });
          } else {
            const G = q.G, a = fr(t * VEL / G.len + q.s0), f = G.sube ? a : 1 - a;
            const v = G.va + (G.vb - G.va) * f, h = G.hS + (G.hE - G.hS) * f;
            const [x, y] = s.W2(G.uc, v), [dx, dy] = s.D2(0, G.sg * (G.sube ? 1 : -1));
            s.fl.poner(j, x, y, dx, dy, 1, 0, 0, { z: s.Z(h + 0.08) });
          }
        });
        s.fl.listo();
      }
    },
  };
  MAQ.ATRIOMALL = { HN, LOSA, GAL, PROF, U_FONDO, U_TIENDA, U_GAL, U_CORTE, U_PISO, traza, piezas: {} };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
