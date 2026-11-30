// Pieza «geotermica» (ficha: geotermica.json; reglas: scripts/maqueta_tipos/geotermica.py): un campo geotérmico GENÉRICO
// de ciclo binario en la falda de un volcán, en bloque-diagrama (esquema, no a escala, sin lugar real: ninguna medida,
// marca, rótulo ni número de unidades). Centrado en `lugar` y orientado por `rumbo` (u: de la reinyección a la plataforma
// de pozos y al volcán; v: a su izquierda; la CARA DEL CORTE es v = −WV, la del frente). METROS × `tamano`; z = altura
// sobre el suelo del mundo: el bloque baja D y arriba queda la ladera (D + alto).
// - LA PLATAFORMA DE POZOS: cabezales con su árbol de válvulas, un colector y el SEPARADOR (forma genérica) en la misma
//   plataforma; de él salen dos tuberías elevadas sobre marcos (vapor, con su lazo de dilatación, y salmuera).
// - LA PLANTA BINARIA, baja: losa cercada, vaporizadores y precalentadores (intercambiadores de coraza), la TURBINA con su
//   acople que gira y el generador, tanques y bomba del fluido orgánico, una caseta. El circuito ORGÁNICO es cerrado:
//   precalentador → vaporizador → turbina → tanque → bomba → precalentador. Sin torres, aspas, subestación ni línea: solo
//   un cable bajo en postes cortos hasta el borde del bloque, por donde sale la electricidad.
// - LA REINYECCIÓN: la salmuera y el condensado, ya fríos, por una tubería elevada a su plataforma y sus pozos.
// - EN EL CORTE (`corte`): suelo, roca volcánica en dos estratos, la capa sello, el YACIMIENTO líquido que brilla y el
//   basamento; los pozos productores bajan desde un lado y los de reinyección desde el otro al mismo yacimiento.
// - ALREDEDOR: parcelas sin especie con sus surcos, pasto, árboles, un camino de terracería y, si `volcan`, el cono con su
//   cráter y dos domos al fondo.
// - CON VIDA: los dos circuitos corren en pulsos de colores distintos (geotérmico caliente, reinyección más fría, orgánico,
//   la electricidad por el cable), el fluido del yacimiento se mueve despacio hacia los productores, el acople gira; gente
//   opcional por el camino. De noche: lámparas, la caseta encendida y charcos de luz.
// CON UN `geotermizar` ENCIMA MANDA EL EVENTO (m539; A1/A2): cada circuito (geo, rein, org, elec, yac) queda apagado y quieto
// mientras su fase (ctx.fase(id, <circuito>)) es 0, se enciende con ella y avanza con SU reloj (ctx.cuadro.geotermia[id]
// .reloj[circuito]: los segundos que su fase lleva moviéndose; se congela cuando el evento pasa a la siguiente); el acople
// gira con el rotor del evento (fase «giro»: la fracción de vuelta) y la LADERA que tapa la cara del corte la dibuja la
// pieza y se corre con la fase «abrir» (solo si el evento la escribe). Sin evento encima, todo corre con t, como siempre.
// PUBLICA en MAQ.GEOTERMICA, además del relieve (alto, profundo, zYm, L, WV): PADS, capas, cabezales(NPR, NRE),
// caminoPozo(u, ut, D, ph, VOL, v) y rutas(marco) → las rutas de pozos, tuberías y cable en (u, v, h) que recorren sus eventos.
// Seek puro (todo de t; el azar fijo es ctx.hash). Sin colores escritos; sin texto.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const L = 260, WV = 130, DS = 36;
  const UV = 225, VV = 40, RV = 130, HV = 170, RC = 14;
  const DOMOS = [[150, 92, 30, 26], [118, 120, 22, 16]];
  const PADS = [[60, 134, -127, -82, 1.5], [-82, 12, -124, -42, 0], [-218, -158, -127, -90, 0]];
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const fase = (s) => ((s * 0.6180339887) % 1) * TAU;
  const profundo = (corte, hondo) => (corte ? 150 + 80 * hondo : DS);
  const alto = (u, v, ph, volcan) => {
    let h = 2.2 * Math.sin(u / 37 + ph) * Math.sin(v / 29 + 0.7 * ph) + 1.5 * Math.sin((u + v) / 53 + 2 * ph);
    h += 22 * liso(90, 260, u);
    if (volcan) {
      const d = Math.hypot(u - UV, v - VV);
      if (d < RV) h += HV * Math.pow(1 - d / RV, 1.5);
      if (d < RC) h -= 16 * (1 - d / RC) ** 2;
      for (const [du, dv, r, hd] of DOMOS) { const q = Math.hypot(u - du, v - dv) / r; if (q < 1) h += hd * Math.pow(1 - q * q, 0.9); }
    }
    for (const [u0, u1, v0, v1, hp] of PADS) {
      const dx = Math.max(u0 - u, 0, u - u1), dy = Math.max(v0 - v, 0, v - v1), m = 1 - liso(0, 10, Math.hypot(dx, dy));
      if (m > 0) h = h * (1 - m) + hp * m;
    }
    return h;
  };
  // las capas del corte (z absoluta sobre el fondo del bloque)
  const capas = (u, v, D, ph) => ({
    y0: D * 0.13 + 3 * Math.sin(u / 41 + ph),
    y1: D * 0.47 + 6 * Math.sin(u / 63 + ph) + 3 * Math.sin(u / 23 + 2 * ph) + 2 * Math.sin(v / 37),
    s1: D * 0.60 + 5 * Math.sin(u / 71 + 1.3 * ph) + 2 * Math.sin(v / 29 + ph),
    r1: D * 0.80 + 4 * Math.sin(u / 53 + 0.7 * ph),
  });
  const zYm = (u, v, D, ph) => { const c = capas(u, v, D, ph); return (c.y0 + c.y1) / 2; };
  // ---- lo que comparten la pieza y sus eventos (m539): dónde van los cabezales, adónde apunta cada pozo y su camino
  const cabezales = (NPR, NRE) => {
    const UPR = [], URE = [];
    for (let i = 0; i < NPR; i++) UPR.push(68 + (126 - 68) * (i + 0.5) / NPR);
    for (let i = 0; i < NRE; i++) URE.push(-210 + (-166 + 210) * (i + 0.5) / NRE);
    return { UPR, URE };
  };
  const blancoProd = (i, NPR) => 18 + (178 - 18) * (i + 0.5) / NPR, blancoRein = (i, NRE) => -248 + (-150 + 248) * (i + 0.5) / NRE;
  // del cabezal (arriba) al blanco en el yacimiento: baja recto y luego se desvía ([u, v, h]; v = el plano donde se dibuja)
  const caminoPozo = (u, ut, D, ph, VOL, v) => {
    const top = D + alto(u, -WV, ph, VOL), cK = capas(u, -WV, D, ph).s1 + 12, zt = zYm(ut, -WV, D, ph), o = [[u, v, top], [u, v, cK]];
    for (let f = 0.25; f <= 1.001; f += 0.25) { const g = f * f * (3 - 2 * f); o.push([u + (ut - u) * f, v, cK + (zt - cK) * g]); }
    return o;
  };
  // LAS RUTAS que recorre un evento sobre la pieza (los tubos de luz de «geotermizar»), en su marco (u, v, h): salen del
  // marco resuelto de la pieza ({corte, hondo, semilla, volcan, pozos_prod, pozos_rein}) y siguen las tuberías, los pozos y
  // las capas que se dibujan abajo (si una tubería de la pieza cambia de sitio, su ruta se cambia AQUÍ, no en el evento)
  function rutas(m) {
    const cl = (x, a, b) => Math.min(b, Math.max(a, x));
    const CORTE = !!m.corte, VOL = m.volcan !== false, ph = fase(m.semilla || 1), D = profundo(CORTE, m.hondo || 1);
    const NPR = cl(m.pozos_prod | 0 || 4, 1, 8), NRE = cl(m.pozos_rein | 0 || 2, 1, 4), { UPR, URE } = cabezales(NPR, NRE);
    const H = (u, v) => D + alto(cl(u, -L, L), cl(v, -WV, WV), ph, VOL);
    const ZPR = D + PADS[0][4], ZPL = D + PADS[1][4], ZRE = D + PADS[2][4], ZF = ZPL + 0.25;
    const FV = -WV - 0.9;   // delante de la cara del corte
    const zVap = ZPR + 11.5, ZV = ZPL + 4.4, ZB = ZPL + 4.1;
    const tubos = {
      // el cabezal de cada lado al colector, y la corriente que entra al separador
      "cab-a": [[Math.min(66, UPR[0] - 2), -116, ZPR + 2.5], [97, -116, ZPR + 2.5]],
      "cab-b": [[Math.max(130, UPR[NPR - 1] + 2), -116, ZPR + 2.5], [97, -116, ZPR + 2.5]],
      entrada: [[97, -116, ZPR + 2.5], [97, -103.2, ZPR + 2.5], [97, -100, ZPR + 4.5]],
      // del separador salen vapor (arriba, con su lazo) y salmuera (abajo) por SUS tuberías, hasta los intercambiadores
      vapor: [[97, -100, zVap - 0.6], [97, -100, zVap + 0.6], [97, -92, zVap + 0.6], [97, -92, ZV], [52, -92, ZV], [52, -104, ZV], [40, -104, ZV], [40, -92, ZV], [-4, -92, ZV], [-4, -92, ZPL + 6.8], [-4, -108, ZPL + 6.8], [-4, -108, ZF + 3.3]],
      salmuera: [[97, -100, ZPR + 1.0], [101.5, -100, ZPR + 1.0], [101.5, -88, ZPR + 1.0], [101.5, -88, ZB], [-31, -88, ZB], [-31, -88, ZPL + 5.8], [-31, -108, ZPL + 5.8], [-31, -108, ZF + 2.8]],
      // el orgánico (cerrado): líquido de la turbina al tanque, la bomba y los precalentadores; las corazas; el vapor a la turbina
      "org-liquido": [[-61, -80, ZF + 3.0], [-66, -80, ZF + 3.0], [-66, -88, ZF + 3.0], [-66, -96, ZF + 3.0], [-72.6, -96, ZF + 1.2], [-74, -96, ZF + 1.2], [-74, -116, ZF + 1.2], [-72, -116, ZF + 1.2], [-66.5, -116, ZF + 1.2], [-41, -116, ZF + 1.2], [-41, -113.4, ZF + 2.4], [-40, -113.4, ZF + 2.8], [-22.5, -113.6, ZF + 2.8], [-13.5, -113.6, ZF + 3.3]],
      "org-vapor": [[6.5, -113.5, ZF + 3.3], [9.5, -116, ZF + 3.3], [9.5, -116, ZF + 8.6], [9.5, -80, ZF + 8.6], [-57, -80, ZF + 8.6], [-57, -80, ZF + 5.7]],
      // el condensado se junta con la salmuera y vuelve, ya frío, a la plataforma de reinyección
      condensado: [[-14.8, -111.1, ZF + 1.4], [-21.2, -111.1, ZF + 1.4], [-41, -111.1, ZF + 1.4], [-41, -108, ZF + 1.2]],
      retorno: [[-41, -108, ZF + 1.2], [-44, -108, ZF + 1.2], [-44, -108, ZF + 4.1], [-82, -108, ZRE + 4.1], [-150, -108, ZRE + 4.1], [-150, -116, ZRE + 4.1], [Math.min(-213, URE[0] - 3), -116, ZRE + 4.1]],
    };
    for (const vv of [-112, -104]) tubos["coraza" + vv] = [[-40, vv, ZF + 2.8], [-22, vv, ZF + 2.8], [-14, vv, ZF + 3.3], [6, vv, ZF + 3.3]];
    // la electricidad: por el cable bajo hasta el borde del bloque
    const cable = [[-41.5, -77.8, ZF + 6.6], [-41.5, -70, ZF + 6.0]];
    for (let v = -44; v <= WV - 0.5; v += 16) cable.push([-41.5, Math.min(v, WV - 0.5), H(-41.5, Math.min(v, WV - 0.5)) + 5.5]);
    cable.push([-41.5, WV + 6, H(-41.5, WV - 0.5) + 5.5]);
    return { CORTE, VOL, D, ph, NPR, NRE, UPR, URE, H, ZPR, ZPL, ZRE, ZF, FV, tubos, cable,
      // cada pozo productor: del yacimiento por la cara del corte a su cabezal y al colector; cada uno de reinyección, al revés
      pozos: UPR.map((u, i) => caminoPozo(u, blancoProd(i, NPR), D, ph, VOL, FV).reverse().concat([[u, -121, ZPR + 0.8], [u, -121, ZPR + 2.5], [u, -116, ZPR + 2.5]])),
      reinyeccion: URE.map((u, i) => [[u, -116, ZRE + 4.1], [u, -121, ZRE + 4.1], [u, -121, ZRE + 1.1]].concat(caminoPozo(u, blancoRein(i, NRE), D, ph, VOL, FV))),
      turbina: [-57.5, -80, ZF + 3.6], separador: [97, -100, ZPR + 6], intercambiador: [-4, -108, ZF + 3.3], precalentador: [-31, -108, ZF + 2.8],
      yacimiento: (u) => { const c = capas(u, -WV, D, ph); return [c.y0, c.y1]; } };   // el piso y el techo del yacimiento en la cara del corte
  }
  MAQ.GEOTERMICA = { alto, profundo, zYm, L, WV, PADS, capas, cabezales, caminoPozo, rutas };
  const SRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

  MAQ.PIEZAS.geotermica = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      // ---- los tonos (todos del estilo)
      const cPasto = tonos.campo.clone().lerp(tonos.verde, 0.45), cPasto2 = tonos.campo2.clone().lerp(tonos.verde, 0.25);
      const cMonte = tonos.verde.clone().lerp(C("tierra_media"), 0.25).multiplyScalar(0.86);
      const cCeniza = tonos.muro.clone().lerp(C("tierra_alta"), 0.3).lerp(tonos.asfalto, 0.25).multiplyScalar(0.85);
      const cDomo = tonos.muro.clone().lerp(tonos.asfalto, 0.45).multiplyScalar(0.8);
      const cGrava = tonos.pavimento.clone().lerp(tonos.arena, 0.35).multiplyScalar(0.92);
      const cTerra = C("tierra_media").lerp(tonos.arena, 0.45).multiplyScalar(0.9);
      const cParc = [tonos.campo.clone().lerp(C("tierra_media"), 0.35), tonos.campo2.clone().lerp(tonos.verde, 0.5), C("tierra_media").lerp(tonos.arena, 0.3).multiplyScalar(0.9), tonos.verde.clone().lerp(tonos.campo, 0.3)];
      const cSurco = C("tierra_media").lerp(tonos.asfalto, 0.35).multiplyScalar(0.75);
      const cSuelo = C("tierra_media").lerp(tonos.verde, 0.25).multiplyScalar(0.8);
      const cRoca1 = C("tierra_alta").lerp(tonos.muro, 0.3).multiplyScalar(0.74), cRoca2 = C("tierra_media").lerp(tonos.asfalto, 0.3).multiplyScalar(0.7);
      const cSello = C("tierra_media").lerp(tonos.asfalto, 0.4).lerp(tonos.techo, 0.15).multiplyScalar(0.66);
      const cBas = tonos.muro.clone().lerp(tonos.asfalto, 0.6).multiplyScalar(0.6);
      const cYac = tonos.mal.clone().lerp(C("tierra_media"), 0.45).multiplyScalar(oscuro ? 0.9 : 0.72);
      const cGrieta = tonos.mal.clone().lerp(C("luces"), 0.4).multiplyScalar(oscuro ? 1.3 : 1.0);
      const cConcreto = tonos.pavimento.clone().lerp(tonos.muro, 0.35), cConcretoO = cConcreto.clone().multiplyScalar(0.74);
      const cMuro = tonos.muro.clone().lerp(tonos.pavimento, 0.4);
      const cTecho = tonos.techo.clone().lerp(tonos.linea, 0.25);
      const cMetal = tonos.linea.clone().lerp(tonos.pavimento, 0.4).multiplyScalar(dia ? 1.0 : 1.1), cMetalO = cMetal.clone().multiplyScalar(0.7);
      const cHueco = tonos.linea.clone().lerp(tonos.asfalto, 0.5).multiplyScalar(0.45);
      const cGeo = cMetal.clone().lerp(tonos.mal, 0.42), cGeoV = cGeo.clone().lerp(tonos.pavimento, 0.3);
      const cOrg = cMetal.clone().lerp(tonos.bien, 0.45);
      const cGen = tonos.secundario.clone().lerp(tonos.linea, 0.3), cGenO = cGen.clone().multiplyScalar(0.72);
      const cTanque = tonos.pavimento.clone().lerp(tonos.bien, 0.18);
      const cTronco = C("tierra_alta").lerp(tonos.asfalto, 0.4).multiplyScalar(0.7);
      const cHoja = tonos.verde.clone().multiplyScalar(0.78), cHoja2 = tonos.verde.clone().lerp(C("tierra_media"), 0.3).multiplyScalar(0.82);
      const cLuz = C("luces", "acento");
      const cVidrio = noche ? cLuz.clone().multiplyScalar(1.2) : tonos.agua.clone().lerp(tonos.linea, 0.4).multiplyScalar(0.55);
      // los colores de lo que corre (los dos circuitos, la reinyección y la electricidad)
      const cFGeo = tonos.mal.clone().lerp(cLuz, 0.25).multiplyScalar(oscuro ? 1.7 : 1.2);
      const cFRein = tonos.mal.clone().lerp(tonos.agua, 0.55).lerp(C("costa"), 0.15).multiplyScalar(oscuro ? 1.6 : 1.1);
      const cFOrg = tonos.bien.clone().lerp(C("costa"), 0.2).multiplyScalar(oscuro ? 1.6 : 1.15);
      const cFElec = cLuz.clone().multiplyScalar(oscuro ? 1.6 : 1.2);
      const cFYac = tonos.mal.clone().lerp(cLuz, 0.45).multiplyScalar(oscuro ? 1.5 : 1.15);
      const OCT = new THREE.OctahedronGeometry(1, 1).toNonIndexed().attributes.position.array;

      const cara = (acc, P, col, ref) => {
        const [A, B, , Dd] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [Dd[0] - A[0], Dd[1] - A[1], Dd[2] - A[2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
        if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
        for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
        acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
      };
      const tubo = (acc, A, B, r, seg, col, tapa) => {
        const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
        let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
        const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
        const o = (t) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * r), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
        for (let i = 0; i < seg; i++) {
          const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg, va = o(t0), vb = o(t1);
          cara(acc, [S(A, va), S(A, vb), S(B, vb), S(B, va)], col, o((t0 + t1) / 2));
          if (tapa) { cara(acc, [S(B, va), S(B, vb), B, B], tapa, a); cara(acc, [S(A, va), S(A, vb), A, A], tapa, a.map((x) => -x)); }
        }
      };
      const gema = (acc, P, rx, ry, rz, rot, col) => {
        const cr = Math.cos(rot), sr = Math.sin(rot), c = new THREE.Color();
        for (let i = 0; i < OCT.length; i += 9) {
          const v = [];
          for (let j = 0; j < 9; j += 3) { const x = OCT[i + j] * rx, y = OCT[i + j + 1] * ry, z = OCT[i + j + 2] * rz; v.push([P[0] + x * cr - z * sr, P[1] + y, P[2] + x * sr + z * cr]); }
          const e1 = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; c.copy(col).multiplyScalar(sombra(nx / n, Math.abs(ny / n), nz / n));
          const q = acc.pos.length / 3;
          for (const w of v) { acc.pos.push(w[0], w[1], w[2]); acc.col.push(c.r, c.g, c.b); }
          acc.idx.push(q, q + 1, q + 2);
        }
      };

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K, ph = fase(p.semilla), CORTE = !!p.corte, VOL = p.volcan !== false;
        const D = profundo(CORTE, p.hondo || 1);
        const NPR = clamp(p.pozos_prod | 0, 1, 8), NRE = clamp(p.pozos_rein | 0, 1, 4);
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const base0 = ctx.suelo ? ctx.suelo(p.x, p.y) : ctx.altura(p.x, p.y);
        const W = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, h) => { const [x, y] = W(u, v); return [x, base0 + h * M, -y]; };
        const H = (u, v) => D + alto(clamp(u, -L, L), clamp(v, -WV, WV), ph, VOL);
        const haciaU = (s) => [s * ux, 0.1, -s * uy], haciaV = (s) => [-s * uy, 0.1, -s * ux];
        const quad = (acc, P4, col, ref) => cara(acc, P4.map(([u, v, h]) => E(u, v, h)), col, ref || [0, 1, 0]);
        const twu = (acc, u0, v0, h0, u1, v1, h1, rr, seg, col, tapa) => tubo(acc, E(u0, v0, h0), E(u1, v1, h1), rr * M, seg, col, tapa);
        // caja en (u, v, z) alineada a los ejes de la pieza
        const caja = (acc, u0, u1, v0, v1, z0, z1, col, tope) => {
          const P = (a, b, c) => E(a, b, c), cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
          quad(acc, [[u0, v0, z1], [u1, v0, z1], [u1, v1, z1], [u0, v1, z1]], tope || col, [0, 1, 0]);
          cara(acc, [P(u0, v0, z0), P(u1, v0, z0), P(u1, v0, z1), P(u0, v0, z1)], col, haciaV(-1));
          cara(acc, [P(u0, v1, z0), P(u1, v1, z0), P(u1, v1, z1), P(u0, v1, z1)], col, haciaV(1));
          cara(acc, [P(u0, v0, z0), P(u0, v1, z0), P(u0, v1, z1), P(u0, v0, z1)], col, haciaU(-1));
          cara(acc, [P(u1, v0, z0), P(u1, v1, z0), P(u1, v1, z1), P(u1, v0, z1)], col, haciaU(1));
          return cu + cv;
        };
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const losa = (acc, u0, u1, v0, v1, cu, cv, hf, colf) => {
          const nu = Math.max(1, Math.round((u1 - u0) / cu)), nv = Math.max(1, Math.round((v1 - v0) / cv)), q0 = acc.pos.length / 3, P = [];
          for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const uu = u0 + (u1 - u0) * i / nu, vv = v0 + (v1 - v0) * j / nv; P.push([uu, vv, hf(uu, vv)]); }
          for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
            const [uu, vv, hh] = P[i * (nv + 1) + j];
            const i0 = Math.max(0, i - 1), i1 = Math.min(nu, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(nv, j + 1);
            const hu = (P[i1 * (nv + 1) + j][2] - P[i0 * (nv + 1) + j][2]) / ((i1 - i0) * (u1 - u0) / nu);
            const hv = (P[i * (nv + 1) + j1][2] - P[i * (nv + 1) + j0][2]) / ((j1 - j0) * (v1 - v0) / nv);
            const nn = Math.hypot(hu, hv, 1), nx = (-hu * ux + hv * uy) / nn, ny = (-hu * uy - hv * ux) / nn, l = sombra(nx, 1 / nn, -ny);
            const Q = E(uu, vv, hh), c = colf(uu, vv, hh, 1 / nn);
            acc.pos.push(Q[0], Q[1], Q[2]); acc.col.push(c.r * l, c.g * l, c.b * l);
          }
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = q0 + i * (nv + 1) + j, b = a + nv + 1; acc.idx.push(a, b, b + 1, a, b + 1, a + 1); }
        };
        const disco = (acc, u, v, h, R, n, col) => { const Cc = E(u, v, h);
          for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n; cara(acc, [Cc, E(u + R * Math.cos(a0), v + R * Math.sin(a0), h), E(u + R * Math.cos(a1), v + R * Math.sin(a1), h), Cc], col, [0, 1, 0]); } };
        const cil = (acc, u, v, h0, h1, R, n, col, tapa, R1) => {
          const Rb = R1 === undefined ? R : R1;
          for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n, am = (a0 + a1) / 2;
            cara(acc, [E(u + R * Math.cos(a0), v + R * Math.sin(a0), h0), E(u + R * Math.cos(a1), v + R * Math.sin(a1), h0), E(u + Rb * Math.cos(a1), v + Rb * Math.sin(a1), h1), E(u + Rb * Math.cos(a0), v + Rb * Math.sin(a0), h1)], col,
              [Math.cos(am) * ux - Math.sin(am) * uy, 0, -(Math.cos(am) * uy + Math.sin(am) * ux)]); }
          if (tapa) disco(acc, u, v, h1, Rb, n, tapa);
        };
        const nueva = () => malla.nueva();
        const mats = [], mYac = [];
        const poner = (acc, op, orden, lista) => { if (!acc.idx.length) return null; const m = new THREE.Mesh(malla.geometria(acc), malla.material(op || {})); m.frustumCulled = false; m.renderOrder = orden || 3; scene.add(m); (lista || mats).push(m.material); return m; };
        const suelo = nueva(), cortes = nueva(), yac = nueva(), solido = nueva(), equipo = nueva(), tubos = nueva(), plantas = nueva(), parc = nueva(), vid = nueva();
        const luces = [];
        const ZP = [D + PADS[0][4], D + PADS[1][4], D + PADS[2][4]];       // el piso de cada plataforma
        const ZPR = ZP[0], ZPL = ZP[1], ZRE = ZP[2];

        // ================= el terreno: pasto, parcelas, monte en la falda, ceniza arriba, domos de roca, plataformas de grava
        const enPad = (u, v, m) => PADS.some(([u0, u1, v0, v1]) => u > u0 - m && u < u1 + m && v > v0 - m && v < v1 + m);
        losa(suelo, -L, L, -WV, WV, 4, 4, H, (u, v, h, nz) => {
          if (enPad(u, v, 0)) return cGrava.clone().multiplyScalar(0.9 + 0.16 * ruido(u, v, 3, 2));
          const a = h - D;
          let c = cPasto.clone().lerp(cPasto2, ruido(u, v, 22, 3));
          c.lerp(cMonte, 0.8 * liso(28, 50, a) * (1 - liso(105, 125, a)));
          c.lerp(cCeniza, liso(110, 135, a));
          if (VOL) for (const [du, dv, rr] of DOMOS) c.lerp(cDomo, 0.8 * (1 - liso(0.55, 0.95, Math.hypot(u - du, v - dv) / rr)));
          c.lerp(cDomo, 0.4 * clamp((0.75 - nz) * 3, 0, 1));
          return c.multiplyScalar(0.86 + 0.16 * ruido(u, v, 6, 4));
        });

        // ================= las caras del bloque: con corte, las capas; sin él, tierra lisa
        const limites = (u, v) => {
          const top = H(u, v);
          if (!CORTE) return { z: [0, Math.max(1, top - 8), top], c: [cRoca2, cSuelo] };
          const c = capas(u, v, D, ph), z = [0, c.y0, c.y1, c.s1, c.r1, top - 12, top];
          for (let i = 1; i < z.length; i++) z[i] = Math.max(z[i], z[i - 1]);
          return { z, c: [cBas, cYac, cSello, cRoca2, cRoca1, cSuelo] };
        };
        const caraBloque = (pts, ref, frente) => {
          for (let k = 0; k + 1 < pts.length; k++) {
            const [ua, va] = pts[k], [ub, vb] = pts[k + 1], A = limites(ua, va), B = limites(ub, vb);
            for (let j = 0; j + 1 < A.z.length; j++) {
              if (A.z[j + 1] - A.z[j] < 0.01 && B.z[j + 1] - B.z[j] < 0.01) continue;
              const esYac = CORTE && j === 1;
              const col = (frente ? A.c[j] : A.c[j].clone().multiplyScalar(0.82)).clone().multiplyScalar(0.94 + 0.08 * ruido(ua + vb, j * 9, 30, 14));
              quad(esYac ? yac : cortes, [[ua, va, A.z[j]], [ub, vb, B.z[j]], [ub, vb, B.z[j + 1]], [ua, va, A.z[j + 1]]], col, ref);
            }
          }
        };
        const borde = (a, b, n, f) => { const o = []; for (let i = 0; i <= n; i++) o.push(f(a + (b - a) * i / n)); return o; };
        caraBloque(borde(-L, L, 208, (u) => [u, -WV]), haciaV(-1), true);
        caraBloque(borde(-L, L, 104, (u) => [u, WV]), haciaV(1), false);
        caraBloque(borde(-WV, WV, 52, (v) => [-L, v]), haciaU(-1), false);
        caraBloque(borde(-WV, WV, 52, (v) => [L, v]), haciaU(1), false);
        // un zócalo oscuro al pie del bloque
        quad(cortes, [[-L - 0.2, -WV - 0.2, 0], [L + 0.2, -WV - 0.2, 0], [L + 0.2, -WV - 0.2, 1.2], [-L - 0.2, -WV - 0.2, 1.2]], cBas.clone().multiplyScalar(0.6), haciaV(-1));

        // ================= lo que corre: pulsos sobre una línea (arriba) o sobre la cara del corte
        const DASH = [], dash = nueva();
        const pulsos = (pts, ancho, lev, tipo, vel, cara0) => {
          let s = 0;
          for (let k = 0; k + 1 < pts.length; k++) {
            const [ua, va, ha] = pts[k], [ub, vb, hb] = pts[k + 1], Lk = Math.hypot(ub - ua, vb - va, hb - ha), n = Math.max(1, Math.floor(Lk / 2.2));
            const Lh = Math.hypot(ub - ua, vb - va), du = Lh > 1e-6 ? (ub - ua) / Lh : 1, dv = Lh > 1e-6 ? (vb - va) / Lh : 0, vert = Lh < 0.3 * Lk;
            const tu = (ub - ua) / (Lk || 1), tz = (hb - ha) / (Lk || 1);
            for (let q = 0; q < n; q++) {
              const P = (f) => [ua + (ub - ua) * f, va + (vb - va) * f, ha + (hb - ha) * f], A = P((q + 0.12) / n), B = P((q + 0.88) / n), i0 = dash.pos.length / 3;
              let cuatro;
              if (cara0) cuatro = [[A, -1], [B, -1], [B, 1], [A, 1]].map(([a, e]) => E(a[0] - tz * e * ancho, -WV - 0.4, a[2] + tu * e * ancho));
              else if (vert) cuatro = [[A, -1], [B, -1], [B, 1], [A, 1]].map(([a, e]) => E(a[0] + e * ancho, a[1] - lev, a[2]));
              else cuatro = [[A, -1], [B, -1], [B, 1], [A, 1]].map(([a, e]) => E(a[0] - dv * e * ancho, a[1] + du * e * ancho, a[2] + lev));
              for (const Q of cuatro) { dash.pos.push(Q[0], Q[1], Q[2]); dash.col.push(0, 0, 0); }
              dash.idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
              DASH.push({ i0, s: s + Lk * (q + 0.5) / n, vel, tipo });
            }
            s += Lk;
          }
        };
        // una tubería: el tubo por la polilínea (con codos), sus pulsos encima y bandas
        const tuberia = (pts, rr, col, tipo, vel, op = {}) => {
          for (let k = 0; k + 1 < pts.length; k++) {
            const [ua, va, ha] = pts[k], [ub, vb, hb] = pts[k + 1];
            twu(tubos, ua, va, ha, ub, vb, hb, rr, 12, col, null);
            const Lk = Math.hypot(ub - ua, vb - va, hb - ha);
            if (op.bandas) for (let s = 5; s < Lk - 2; s += 7) { const f = s / Lk, f2 = (s + 0.5) / Lk;
              twu(tubos, ua + (ub - ua) * f, va + (vb - va) * f, ha + (hb - ha) * f, ua + (ub - ua) * f2, va + (vb - va) * f2, ha + (hb - ha) * f2, rr * 1.12, 12, col.clone().multiplyScalar(0.8), null); }
          }
          for (let k = 1; k + 1 < pts.length; k++) { const [u, v, h] = pts[k]; cil(tubos, u, v, h - rr * 1.05, h + rr * 1.05, rr * 1.05, 12, col.clone().multiplyScalar(0.9), col); }
          pulsos(pts, rr * 0.55, rr + 0.06, tipo, vel, false);
        };
        // marcos de apoyo bajo un tramo recto horizontal (a lo largo de u o de v)
        const marcos = (u0, v0, u1, v1, z0f, zt, paso, ancho) => {
          const Lk = Math.hypot(u1 - u0, v1 - v0), n = Math.max(1, Math.floor(Lk / paso)), du = (u1 - u0) / Lk, dv = (v1 - v0) / Lk;
          for (let i = 0; i <= n; i++) {
            const u = u0 + (u1 - u0) * i / n, v = v0 + (v1 - v0) * i / n, zb = z0f(u, v) - 0.3;
            const pu = -dv * ancho, pv = du * ancho;
            for (const s of [-1, 1]) { const a = u + s * pu, b = v + s * pv; caja(solido, a - 0.25, a + 0.25, b - 0.25, b + 0.25, zb, zt, cConcretoO); caja(solido, a - 0.55, a + 0.55, b - 0.55, b + 0.55, zb, zb + 0.6, cConcreto); }
            const a0 = u - pu * 1.15, b0 = v - pv * 1.15, a1 = u + pu * 1.15, b1 = v + pv * 1.15;
            caja(solido, Math.min(a0, a1) - 0.3, Math.max(a0, a1) + 0.3, Math.min(b0, b1) - 0.3, Math.max(b0, b1) + 0.3, zt - 0.5, zt, cMetalO);
          }
        };
        const lampara = (u, v, z0, h) => { twu(equipo, u, v, z0, u, v, z0 + h, 0.12, 6, cMetalO, null); caja(equipo, u - 0.5, u + 0.5, v - 0.25, v + 0.25, z0 + h - 0.3, z0 + h, cMetal); luces.push([u, v, z0 + h - 0.4, 0.75]); };

        // ================= la plataforma de pozos productores, el colector y el separador
        const { UPR, URE } = cabezales(NPR, NRE);
        caja(solido, 60, 134, -127, -82, ZPR - 0.4, ZPR + 0.15, cGrava, cGrava.clone().multiplyScalar(1.04));
        for (const u of UPR) {
          caja(solido, u - 1.9, u + 1.9, -122.9, -119.1, ZPR, ZPR + 0.45, cConcreto);
          caja(equipo, u - 1.1, u + 1.1, -122.1, -119.9, ZPR + 0.45, ZPR + 0.6, cHueco);
          cil(equipo, u, -121, ZPR + 0.6, ZPR + 1.3, 0.75, 14, cMetalO, cMetal);
          cil(equipo, u, -121, ZPR + 1.3, ZPR + 3.6, 0.38, 12, cGeo, cGeo);
          for (const z of [ZPR + 1.9, ZPR + 3.0]) { cil(equipo, u, -121, z - 0.15, z + 0.15, 0.62, 14, cMetalO, cMetal); twu(equipo, u - 0.9, -121, z, u + 0.9, -121, z, 0.06, 4, cMetal, null); }
          for (const s of [-1, 1]) { cil(equipo, u + 0.75 * s, -121, ZPR + 3.3, ZPR + 3.5, 0.45, 12, cMetalO, cMetal); }
          tuberia([[u, -121, ZPR + 2.5], [u, -116, ZPR + 2.5]], 0.32, cGeo, "geo", 6);
        }
        tuberia([[66, -116, ZPR + 2.5], [97, -116, ZPR + 2.5], [97, -103.2, ZPR + 2.5]], 0.55, cGeo, "geo", 6);
        tuberia([[130, -116, ZPR + 2.5], [97, -116, ZPR + 2.5]], 0.55, cGeo, "geo", 6);
        marcos(68, -116, 126, -116, () => ZPR + 0.15, ZPR + 1.9, 8, 1.0);
        { // el separador: un recipiente vertical genérico sobre su falda, con plataforma, barandal y escalera
          const u = 97, v = -100, R = 2.6, z0 = ZPR + 0.15, z1 = z0 + 1.6, z2 = z0 + 9.5;
          caja(solido, u - 4, u + 4, v - 4, v + 4, z0, z0 + 0.4, cConcreto);
          cil(equipo, u, v, z0 + 0.4, z1, R * 0.92, 20, cMetalO, null);
          cil(equipo, u, v, z1, z2, R, 24, cGeoV, null);
          for (const z of [z1 + 2.2, z1 + 4.6, z2 - 1.2]) cil(equipo, u, v, z - 0.12, z + 0.12, R * 1.04, 24, cGeo.clone().multiplyScalar(0.85), null);
          cil(equipo, u, v, z2, z2 + 1.3, R, 24, cGeoV, cGeoV, R * 0.35);
          cil(equipo, u, v, z2 - 2.2, z2 - 2.0, R + 1.3, 24, cMetalO, cMetal);
          for (let k = 0; k < 16; k++) { const a = TAU * k / 16; twu(equipo, u + (R + 1.2) * Math.cos(a), v + (R + 1.2) * Math.sin(a), z2 - 2.0, u + (R + 1.2) * Math.cos(a), v + (R + 1.2) * Math.sin(a), z2 - 0.9, 0.04, 4, cMetal, null); }
          for (const d of [-0.35, 0.35]) twu(equipo, u + R + 0.3, v + d, z0 + 0.4, u + R + 0.3, v + d, z2 - 2.0, 0.05, 4, cMetal, null);
          for (let hh = z0 + 0.8; hh < z2 - 2.1; hh += 0.45) twu(equipo, u + R + 0.3, v - 0.35, hh, u + R + 0.3, v + 0.35, hh, 0.03, 3, cMetal, null);
          luces.push([u - R - 1.4, v, z2 - 1.2, 0.7]);
        }
        lampara(63, -85, ZPR + 0.15, 8); lampara(131, -85, ZPR + 0.15, 8);

        // ================= las tuberías elevadas (vapor con lazo de dilatación, salmuera) a la planta
        const ZV = ZPL + 4.4, ZB = ZPL + 4.1, ZT = ZPL + 3.4;
        const zVap = ZPR + 11.5;
        tuberia([[97, -100, zVap - 0.6], [97, -100, zVap + 0.6], [97, -92, zVap + 0.6], [97, -92, ZV], [52, -92, ZV], [52, -104, ZV], [40, -104, ZV], [40, -92, ZV], [-4, -92, ZV], [-4, -92, ZPL + 6.8], [-4, -112, ZPL + 6.8]], 0.95, cGeoV, "geo", 7, { bandas: true });
        for (const vv of [-104, -112]) tuberia([[-4, vv, ZPL + 6.8], [-4, vv, ZPL + 5.2]], 0.5, cGeoV, "geo", 7);
        tuberia([[97, -100, ZPR + 1.0], [101.5, -100, ZPR + 1.0], [101.5, -88, ZPR + 1.0], [101.5, -88, ZB], [-31, -88, ZB], [-31, -88, ZPL + 5.8], [-31, -112, ZPL + 5.8]], 0.7, cGeo, "geo", 6);
        for (const vv of [-104, -112]) tuberia([[-31, vv, ZPL + 5.8], [-31, vv, ZPL + 4.3]], 0.4, cGeo, "geo", 6);
        marcos(92, -90, 14, -90, (u, v) => Math.max(ZPL, H(u, v)), ZT, 9, 3.2);
        marcos(52, -98, 52, -104, (u, v) => H(u, v), ZT, 6, 1.4); marcos(40, -104, 40, -98, (u, v) => H(u, v), ZT, 6, 1.4);

        // ================= la planta binaria: losa, cerco, intercambiadores, turbina, tanques, caseta
        caja(solido, -82, 12, -124, -42, ZPL - 0.5, ZPL + 0.25, cConcreto, cConcreto.clone().multiplyScalar(1.05));
        const ZF = ZPL + 0.25;
        for (let u = -80; u <= 10; u += 10) quad(equipo, [[u - 0.08, -123, ZF + 0.02], [u + 0.08, -123, ZF + 0.02], [u + 0.08, -43, ZF + 0.02], [u - 0.08, -43, ZF + 0.02]], cConcretoO);
        { // el cerco: postes y dos hilos; la puerta al camino
          const per = [[-81, -123], [11, -123], [11, -43], [-81, -43], [-81, -123]];
          for (let k = 0; k + 1 < per.length; k++) {
            const [ua, va] = per[k], [ub, vb] = per[k + 1], Lk = Math.hypot(ub - ua, vb - va), n = Math.round(Lk / 5);
            for (let i = 0; i <= n; i++) { const u = ua + (ub - ua) * i / n, v = va + (vb - va) * i / n; if (k === 2 && u < -52 && u > -66) continue; caja(equipo, u - 0.1, u + 0.1, v - 0.1, v + 0.1, ZF, ZF + 2.2, cMetalO); }
            for (const z of [ZF + 1.0, ZF + 2.0]) {
              if (k === 2) { twu(equipo, ua, va, z, -52, vb, z, 0.04, 3, cMetal, null); twu(equipo, -66, va, z, ub, vb, z, 0.04, 3, cMetal, null); }
              else twu(equipo, ua, va, z, ub, vb, z, 0.04, 3, cMetal, null);
            }
          }
        }
        const shell = (u0, u1, v, zc, R, col) => {          // un intercambiador de coraza horizontal sobre dos sillas
          twu(equipo, u0, v, zc, u1, v, zc, R, 18, col, null);
          for (const uu of [u0, u1]) { twu(equipo, uu - 0.2, v, zc, uu + 0.2, v, zc, R * 1.12, 18, col.clone().multiplyScalar(0.8), col.clone().multiplyScalar(0.9)); }
          twu(equipo, u0 - 0.2, v, zc, u0 - 0.9, v, zc, R * 0.75, 18, col.clone().multiplyScalar(0.85), col.clone().multiplyScalar(0.85));
          for (const uu of [u0 + 2.2, u1 - 2.2]) caja(solido, uu - 0.5, uu + 0.5, v - R * 0.9, v + R * 0.9, ZF, zc - R * 0.55, cConcretoO);
          for (let uu = u0 + 4; uu < u1 - 3; uu += 3.5) twu(equipo, uu, v, zc, uu + 0.2, v, zc, R * 1.04, 18, col.clone().multiplyScalar(0.88), null);
        };
        for (const vv of [-112, -104]) { shell(-14, 6, vv, ZF + 3.3, 1.7, cGeoV.clone().lerp(cOrg, 0.35)); shell(-40, -22, vv, ZF + 2.8, 1.35, cGeo.clone().lerp(cOrg, 0.35)); }
        // condensado del vaporizador al precalentador (se junta con la salmuera) y la salida a la reinyección
        for (const vv of [-112, -104]) tuberia([[-14.8, vv + 0.9, ZF + 1.4], [-21.2, vv + 0.9, ZF + 1.4]], 0.28, cGeo, "geo", 5);
        tuberia([[-41, -108, ZF + 1.2], [-44, -108, ZF + 1.2], [-44, -108, ZF + 4.1], [-82, -108, ZRE + 4.1], [-150, -108, ZRE + 4.1], [-150, -116, ZRE + 4.1], [-213, -116, ZRE + 4.1]], 0.7, cGeo.clone().lerp(tonos.agua, 0.25), "rein", 5);
        for (const vv of [-112, -104]) tuberia([[-41, vv, ZF + 2.8], [-41, -108, ZF + 1.2]], 0.3, cGeo, "geo", 5);
        marcos(-86, -108, -150, -108, (u, v) => H(u, v), ZRE + 3.4, 9, 1.4);
        marcos(-152, -116, -212, -116, (u, v) => H(u, v), ZRE + 3.4, 8, 1.4);
        { // la turbina y el generador sobre su pedestal; el acople que gira va aparte
          caja(solido, -64, -34, -85, -75, ZF, ZF + 1.5, cConcreto, cConcretoO);
          const zc = ZF + 3.6;
          twu(equipo, -61, -80, zc, -54, -80, zc, 2.1, 22, cGen.clone().lerp(cOrg, 0.25), cGenO);
          twu(equipo, -54, -80, zc, -51.5, -80, zc, 1.5, 22, cGen.clone().lerp(cOrg, 0.25), cGenO);
          for (const uu of [-60, -57.5, -55]) twu(equipo, uu, -80, zc, uu + 0.3, -80, zc, 2.25, 22, cGenO, null);
          caja(equipo, -60, -55, -82.6, -77.4, ZF + 1.5, zc - 1.4, cGenO);
          twu(equipo, -51.5, -80, zc, -46.5, -80, zc, 0.35, 12, cMetal, null);
          caja(equipo, -46, -37, -83, -77, ZF + 1.5, zc + 1.6, cGen, cGenO);
          for (let uu = -45.3; uu < -37.2; uu += 1.1) caja(equipo, uu, uu + 0.35, -83.25, -76.75, ZF + 1.8, zc + 1.3, cGenO);
          caja(equipo, -43, -40, -79, -76.6, zc + 1.6, zc + 2.6, cMetalO);
          for (const uu of [-64, -34]) for (const vv of [-85, -75]) twu(equipo, uu, vv, ZF + 1.5, uu, vv, ZF + 2.6, 0.05, 4, cMetal, null);
        }
        const mAcople = (() => {                          // el acople (volante con rayos) entre turbina y generador
          const a = nueva(), u0 = -49, zc = ZF + 3.6;
          twu(a, u0 - 0.5, -80, zc, u0 + 0.5, -80, zc, 1.25, 18, cMetal, cMetalO);
          for (let k = 0; k < 6; k++) { const ang = TAU * k / 6; twu(a, u0 - 0.6, -80 + 1.25 * Math.cos(ang), zc + 1.25 * Math.sin(ang), u0 + 0.6, -80 + 1.25 * Math.cos(ang), zc + 1.25 * Math.sin(ang), 0.22, 6, cGenO, cGenO); }
          const P0 = E(u0, -80, zc);
          for (let i = 0; i < a.pos.length; i += 3) { a.pos[i] -= P0[0]; a.pos[i + 1] -= P0[1]; a.pos[i + 2] -= P0[2]; }
          const m = new THREE.Mesh(malla.geometria(a), malla.material({})); m.frustumCulled = false; m.renderOrder = 4; m.position.set(P0[0], P0[1], P0[2]); scene.add(m); mats.push(m.material); return m;
        })();
        const ejeAcople = new THREE.Vector3(ux, 0, -uy).normalize();
        // tanques y bomba del fluido orgánico
        for (const vv of [-96, -88]) { cil(equipo, -70, vv, ZF, ZF + 0.5, 3.0, 24, cConcretoO, cConcreto); cil(equipo, -70, vv, ZF + 0.5, ZF + 6.5, 2.6, 24, cTanque, null); cil(equipo, -70, vv, ZF + 6.5, ZF + 7.4, 2.6, 24, cTanque, cTanque.clone().multiplyScalar(0.9), 0.5);
          for (const z of [ZF + 2.5, ZF + 4.5]) cil(equipo, -70, vv, z - 0.1, z + 0.1, 2.65, 24, cTanque.clone().multiplyScalar(0.82), null); }
        caja(equipo, -73, -67, -118, -114, ZF, ZF + 0.5, cConcretoO); twu(equipo, -72, -116, ZF + 1.2, -68.5, -116, ZF + 1.2, 0.7, 14, cOrg, cOrg.clone().multiplyScalar(0.8)); caja(equipo, -68.5, -66.5, -117, -115, ZF + 0.5, ZF + 2.0, cGenO);
        // el circuito orgánico, cerrado: precalentador → vaporizador → turbina → tanques → bomba → precalentador
        for (const vv of [-112, -104]) tuberia([[-22.5, vv - 1.6, ZF + 2.8], [-13.5, vv - 1.6, ZF + 3.3]], 0.3, cOrg, "org", 5);
        tuberia([[6.5, -113.5, ZF + 3.3], [9.5, -116, ZF + 3.3], [9.5, -116, ZF + 8.6], [9.5, -80, ZF + 8.6], [-57, -80, ZF + 8.6], [-57, -80, ZF + 5.7]], 0.55, cOrg, "org", 6);
        tuberia([[6.5, -105.5, ZF + 3.3], [9.5, -105.5, ZF + 3.3], [9.5, -105.5, ZF + 8.6]], 0.4, cOrg, "org", 6);
        tuberia([[-61, -80, ZF + 3.0], [-66, -80, ZF + 3.0], [-66, -88, ZF + 3.0], [-67.4, -88, ZF + 3.0]], 0.5, cOrg, "org", 5);
        tuberia([[-72.6, -96, ZF + 1.2], [-74, -96, ZF + 1.2], [-74, -116, ZF + 1.2], [-72, -116, ZF + 1.2]], 0.4, cOrg, "org", 5);
        tuberia([[-66.5, -116, ZF + 1.2], [-41, -116, ZF + 1.2], [-41, -113.4, ZF + 2.4]], 0.4, cOrg, "org", 5);
        tuberia([[-41, -116, ZF + 1.2], [-41, -105.4, ZF + 2.4]], 0.3, cOrg, "org", 5);
        twu(tubos, -66, -88, ZF + 3.0, -66, -96, ZF + 3.0, 0.5, 12, cOrg, null);
        // la caseta (control): muros, ventanas, puerta, techo con alero
        { const u0 = -78, u1 = -64, v0 = -62, v1 = -48, z1 = ZF + 4.2;
          caja(solido, u0, u1, v0, v1, ZF, ZF + 0.4, cConcretoO);
          caja(solido, u0 + 0.2, u1 - 0.2, v0 + 0.2, v1 - 0.2, ZF + 0.4, z1, cMuro);
          caja(solido, u0 - 0.8, u1 + 0.8, v0 - 0.8, v1 + 0.8, z1, z1 + 0.35, cTecho, cTecho.clone().multiplyScalar(0.92));
          for (let uu = u0 + 1.5; uu < u1 - 2; uu += 3.2) { quad(vid, [[uu, v0 + 0.1, ZF + 1.7], [uu + 2, v0 + 0.1, ZF + 1.7], [uu + 2, v0 + 0.1, ZF + 3.3], [uu, v0 + 0.1, ZF + 3.3]], cVidrio, haciaV(-1)); }
          for (let vv = v0 + 2; vv < v1 - 2; vv += 3.4) quad(vid, [[u1 - 0.1, vv, ZF + 1.7], [u1 - 0.1, vv + 2, ZF + 1.7], [u1 - 0.1, vv + 2, ZF + 3.3], [u1 - 0.1, vv, ZF + 3.3]], cVidrio, haciaU(1));
          quad(equipo, [[u1 - 4, v1 + 0.1, ZF + 0.4], [u1 - 2.4, v1 + 0.1, ZF + 0.4], [u1 - 2.4, v1 + 0.1, ZF + 2.6], [u1 - 4, v1 + 0.1, ZF + 2.6]], cHueco, haciaV(1));
          luces.push([u1 - 3.2, v1 + 0.6, ZF + 3.0, 0.6]);
        }
        lampara(-80, -122, ZF, 8); lampara(10, -122, ZF, 8); lampara(10, -44, ZF, 8); lampara(-80, -44, ZF, 8);

        // ================= la plataforma de reinyección
        caja(solido, -218, -158, -127, -90, ZRE - 0.4, ZRE + 0.15, cGrava, cGrava.clone().multiplyScalar(1.04));
        for (const u of URE) {
          caja(solido, u - 1.9, u + 1.9, -122.9, -119.1, ZRE, ZRE + 0.45, cConcreto);
          cil(equipo, u, -121, ZRE + 0.45, ZRE + 1.1, 0.7, 14, cMetalO, cMetal);
          cil(equipo, u, -121, ZRE + 1.1, ZRE + 4.4, 0.36, 12, cGeo.clone().lerp(tonos.agua, 0.25), cMetal);
          cil(equipo, u, -121, ZRE + 2.6, ZRE + 2.9, 0.6, 14, cMetalO, cMetal);
          tuberia([[u, -116, ZRE + 4.1], [u, -121, ZRE + 4.1]], 0.32, cGeo.clone().lerp(tonos.agua, 0.25), "rein", 5);
        }
        lampara(-216, -93, ZRE + 0.15, 8); lampara(-160, -93, ZRE + 0.15, 8);

        // ================= el cable bajo por donde sale la electricidad, hasta el borde del bloque
        { const pts = [[-41.5, -77.8, ZF + 6.2], [-41.5, -77.8, ZF + 6.6], [-41.5, -70, ZF + 6.0]];
          for (let v = -44; v <= WV - 0.5; v += 16) { const vv = Math.min(v, WV - 0.5), z0 = H(-41.5, vv); twu(equipo, -41.5, vv, z0 - 0.3, -41.5, vv, z0 + 5.8, 0.18, 8, cMetalO, null); caja(equipo, -42.4, -40.6, vv - 0.15, vv + 0.15, z0 + 5.4, z0 + 5.7, cMetal); pts.push([-41.5, vv, z0 + 5.5]); }
          const zE = H(-41.5, WV - 0.5); pts.push([-41.5, WV, zE + 5.5]);
          for (let k = 0; k + 1 < pts.length; k++) twu(equipo, pts[k][0], pts[k][1], pts[k][2], pts[k + 1][0], pts[k + 1][1], pts[k + 1][2], 0.12, 6, cHueco, null);
          pulsos(pts, 0.45, 0.25, "elec", 14, false);
          caja(solido, -43, -40, WV - 2, WV, zE - 0.2, zE + 1.4, cConcreto);
        }

        // ================= el camino de terracería y sus ramales
        const CAM = [[-L, -34, L * 0 + 140, -34]], RAM = [[-188, -34, -188, -90], [-60, -34, -60, -42], [100, -34, 100, -82]];
        const ancho = 3.6;
        for (const [u0, v0, u1, v1] of CAM.concat(RAM)) {
          const alongU = Math.abs(u1 - u0) > Math.abs(v1 - v0);
          if (alongU) losa(suelo, Math.min(u0, u1), Math.max(u0, u1), v0 - ancho, v0 + ancho, 4, ancho, (u, v) => H(u, v) + 0.18, (u, v) => cTerra.clone().multiplyScalar(0.9 + 0.15 * ruido(u, v, 4, 9)));
          else losa(suelo, u0 - ancho, u0 + ancho, Math.min(v0, v1), Math.max(v0, v1), ancho, 4, (u, v) => H(u, v) + 0.18, (u, v) => cTerra.clone().multiplyScalar(0.9 + 0.15 * ruido(u, v, 4, 9)));
        }

        // ================= las parcelas (sin especie): surcos y bordes de arbustos
        const libreParc = (u0, u1, v0, v1) => !(u1 > -48 && u0 < -35) && !(v0 < -28) && !(u0 < -184 && u1 > -192);
        let nparc = 0; const PARC = [];
        for (let u = -252; u < 58; u += 36) for (let v = -24; v < 120; v += 28) {
          const u1 = u + 32, v1 = v + 24;
          if (!libreParc(u, u1, v, v1) || hz(nparc + 7 * Math.round(u) + Math.round(v), 30) < 0.22) { nparc++; continue; }
          const ci = (nparc + Math.floor(hz(nparc, 31) * 4)) % 4, cc = cParc[ci], porU = hz(nparc, 32) < 0.5; nparc++;
          PARC.push([u - 1, u1 + 1, v - 1, v1 + 1]);
          losa(parc, u, u1, v, v1, 8, 6, (a, b) => H(a, b) + 0.12, (a, b) => cc.clone().multiplyScalar(0.9 + 0.14 * ruido(a, b, 7, 33)));
          if (porU) for (let s = v + 1.5; s < v1 - 1; s += 2.8) losa(parc, u + 1, u1 - 1, s, s + 0.9, 8, 0.9, (a, b) => H(a, b) + 0.3, () => cSurco);
          else for (let s = u + 1.5; s < u1 - 1; s += 2.8) losa(parc, s, s + 0.9, v + 1, v1 - 1, 0.9, 6, (a, b) => H(a, b) + 0.3, () => cSurco);
        }

        // ================= árboles: monte en la falda, sueltos en el llano y en los linderos
        const libreArb = (u, v) => {
          if (enPad(u, v, 6)) return false;
          if (Math.abs(v + 34) < 6 && u < 146) return false;
          for (const [u0, v0, , v1] of RAM) if (Math.abs(u - u0) < 6 && v < Math.max(v0, v1) + 4 && v > Math.min(v0, v1) - 4) return false;
          if (Math.abs(u + 41.5) < 6) return false;
          if (v < -84 && v > -112 && u > -160 && u < 106) return false;
          if (PARC.some(([a0, a1, b0, b1]) => u > a0 && u < a1 && v > b0 && v < b1)) return false;
          return Math.abs(u) < L - 3 && Math.abs(v) < WV - 3 && (!VOL || Math.hypot(u - UV, v - VV) > 34);
        };
        let nt = 0;
        for (let i = 0; i < 1400 && nt < 340; i++) {
          const u = -L + 2 * L * hz(i, 60), v = -WV + 2 * WV * hz(i, 61), a = H(u, v) - D;
          const dens = 0.12 + 0.85 * liso(18, 40, a) * (1 - liso(100, 122, a));
          if (hz(i, 62) > dens || !libreArb(u, v)) continue;
          nt++;
          const ht = 3.5 + 4.5 * hz(i, 66), rc = 2.2 + 1.8 * hz(i, 67), h = H(u, v);
          twu(plantas, u, v, h - 0.3, u, v, h + ht, 0.28, 6, cTronco, null);
          gema(plantas, E(u, v, h + ht + rc * 0.45), rc * M, rc * 0.9 * M, rc * M, hz(i, 68) * TAU, (hz(i, 69) < 0.5 ? cHoja : cHoja2).clone().multiplyScalar(0.8 + 0.3 * hz(i, 70)));
        }

        // ================= el corte: los pozos y el yacimiento que se mueve
        if (CORTE) {
          const camino = (u, ut, inv) => { const o = caminoPozo(u, ut, D, ph, VOL, -WV); return inv ? o.reverse() : o; };   // el mismo que publica
          const pozo = (pts, tipo) => {
            for (let k = 0; k + 1 < pts.length; k++) {
              const [ua, , za] = pts[k], [ub, , zb] = pts[k + 1], l = Math.hypot(ub - ua, zb - za) || 1, nu = -(zb - za) / l, nz = (ub - ua) / l;
              for (const [w, col, dv] of [[1.4, cConcreto, 0.15], [0.75, cHueco, 0.25]])
                cara(equipo, [E(ua - nu * w, -WV - dv, za - nz * w), E(ub - nu * w, -WV - dv, zb - nz * w), E(ub + nu * w, -WV - dv, zb + nz * w), E(ua + nu * w, -WV - dv, za + nz * w)], col, haciaV(-1));
            }
            pulsos(pts, 0.45, 0, tipo, tipo === "geo" ? 9 : 7, true);
          };
          UPR.forEach((u, i) => pozo(camino(u, blancoProd(i, NPR), true), "geo"));
          URE.forEach((u, i) => pozo(camino(u, blancoRein(i, NRE), false), "rein"));
          // grietas en el yacimiento (el fluido en la roca fracturada) y el movimiento lento hacia los productores
          for (let g = 0; g < 26; g++) {
            const u0 = -L + 8 + (2 * L - 16) * hz(g, 80), c = capas(u0, -WV, D, ph), z0 = c.y0 + 4 + (c.y1 - c.y0 - 8) * hz(g, 81);
            let u = u0, z = z0;
            for (let s = 0; s < 4; s++) {
              const u2 = u + (hz(g * 9 + s, 82) - 0.5) * 16, z2 = z + (hz(g * 9 + s, 83) - 0.3) * 10, cc = capas(u2, -WV, D, ph), zz = clamp(z2, cc.y0 + 2, cc.y1 - 2);
              const l = Math.hypot(u2 - u, zz - z) || 1, nu = -(zz - z) / l * 0.35, nz = (u2 - u) / l * 0.35;
              cara(equipo, [E(u - nu, -WV - 0.12, z - nz), E(u2 - nu, -WV - 0.12, zz - nz), E(u2 + nu, -WV - 0.12, zz + nz), E(u + nu, -WV - 0.12, z + nz)], cGrieta, haciaV(-1));
              u = u2; z = zz;
            }
          }
          for (let j = 0; j < 3; j++) {
            const pts = [];
            for (let u = -246; u <= 176; u += 12) { const c = capas(u, -WV, D, ph), f = 0.25 + 0.25 * j; pts.push([u, -WV, c.y0 + (c.y1 - c.y0) * f + 2.5 * Math.sin(u / 19 + j * 2 + ph)]); }
            pulsos(pts, 0.6, 0, "yac", 2.2 + 0.4 * j, true);
          }
        }

        // ================= la LADERA que tapa la cara del corte (m539): solo se ve si un evento escribe la fase «abrir»
        // (0 = tapada · 1 = descubierta); se corre a lo largo del bloque como una lámina, con su canto encendido
        let lamina = null;
        if (CORTE) {
          const pos = [], aU = [], aZ = [], idx = [], n = Math.round(2 * L / 4);
          for (let j = 0; j <= n; j++) {
            const u = -L + 2 * L * j / n, top = H(u, -WV) + 0.15;
            for (const f of [0, 1]) { const q = E(u, -WV - 1.2, f ? top : -0.2); pos.push(q[0], q[1], q[2]); aU.push(u); aZ.push(f ? 1 : 0); }
            if (j) { const b = (j - 1) * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
          }
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
          g.setAttribute("aU", new THREE.Float32BufferAttribute(aU, 1));
          g.setAttribute("aZ", new THREE.Float32BufferAttribute(aZ, 1));
          g.setIndex(idx);
          const CA = (a, b) => lin(COL[a] || COL[b] || COL.acento);
          const cT = tonos.suelo.clone().lerp(CA("tierra_media"), 0.3).multiplyScalar(noche ? 0.8 : 0.82);
          const cT2 = cT.clone().lerp(tonos.verde || cT, 0.5).multiplyScalar(1.08);
          const cCanto = CA("mal").lerp(tonos.acento, 0.2).multiplyScalar(1.1 * (noche ? 1.3 : 1.0)).lerp(CA("costa"), 0.45).multiplyScalar(1.1);
          const mat = new THREE.ShaderMaterial({
            uniforms: { cA: { value: cT }, cB: { value: cT2 }, cE: { value: cCanto }, uOff: { value: 0 }, uL: { value: L }, uDir: { value: new THREE.Vector3(ux * M, 0, -uy * M) } },
            side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -16,   // tapa también los pulsos de la cara (desfase 5), que desde arriba se le adelantaban
            vertexShader: "uniform float uOff; uniform vec3 uDir; attribute float aU, aZ; varying float vU, vZ; void main(){ vU = aU + uOff; vZ = aZ; gl_Position = projectionMatrix * modelViewMatrix * vec4(position + uDir * uOff, 1.0); }",
            fragmentShader: SRGB + "uniform vec3 cA, cB, cE; uniform float uOff, uL; varying float vU, vZ; void main(){ if (vU > uL + 0.5) discard;" +
              " float veta = 0.5 + 0.5 * sin(vZ * 38.0 + sin(vU * 0.07) * 2.0); vec3 c = mix(cA, cB, smoothstep(0.85, 1.0, vZ)) * (0.9 + 0.1 * veta);" +
              " float e = (1.0 - smoothstep(0.0, 2.2, vU - uOff + uL)) * step(0.001, uOff); c = mix(c, cE, 0.85 * e);" +
              " gl_FragColor = vec4(srgb(c), 1.0); }" });
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 6; m.visible = false; scene.add(m);
          lamina = { m, mat };
        }

        poner(suelo, { desfase: 2 }, 2);
        poner(parc, { desfase: 3 }, 3);
        poner(cortes, { desfase: 1 }, 3);
        poner(yac, { desfase: 1 }, 3, mYac);
        poner(solido, { desfase: 1 }, 3);
        poner(equipo, {}, 4);
        poner(tubos, {}, 4);
        poner(plantas, {}, 3);
        const mVid = poner(vid, { desfase: 3 }, 4, []);
        const gDash = malla.geometria(dash), matDash = malla.material({ desfase: 5 });
        const mDash = new THREE.Mesh(gDash, matDash); mDash.frustumCulled = false; mDash.renderOrder = 5; scene.add(mDash); mats.push(matDash);
        const colDash = gDash.attributes.color.array, lTop = sombra(0, 1, 0);
        const FLUJO = { geo: cFGeo, rein: cFRein, org: cFOrg, elec: cFElec, yac: cFYac };
        const FONDO = { geo: cGeo.clone().multiplyScalar(lTop), rein: cGeo.clone().lerp(tonos.agua, 0.25).multiplyScalar(lTop), org: cOrg.clone().multiplyScalar(lTop), elec: cHueco.clone(), yac: cYac.clone().multiplyScalar(0.9) };

        // gente que pasa por el camino (sin rol)
        const NP = clamp(p.personas | 0, 0, 6);
        const camisas = [tonos.secundario.clone(), tonos.medio.clone(), lin(COL.costa).multiplyScalar(0.85), C("tierra_alta").multiplyScalar(0.8)];
        const GENTE = []; for (let i = 0; i < NP; i++) GENTE.push({ f0: hz(i, 100), vel: 1.0 + 0.4 * hz(i, 101), carril: (i % 2 ? 1 : -1) * (2.2 + 0.3 * hz(i, 102)) });
        const flP = NP ? ctx.flota("persona", NP, { tamano: K * 1.6, lev: 0, orden: 6, semilla: p.semilla % 991, color: (i) => camisas[(i + p.semilla) % camisas.length], pose: () => "caminar" }) : null;

        // las luces: puntos y, de noche, su charco
        const NL = luces.length, gP = new THREE.BufferGeometry(), posP = new Float32Array(NL * 3), aP = new Float32Array(NL * 2);
        luces.forEach(([u, v, h, a], j) => { posP.set(E(u, v, h), j * 3); aP[j * 2] = noche ? a : 0; aP[j * 2 + 1] = 2.4; });
        gP.setAttribute("position", new THREE.BufferAttribute(posP, 3)); gP.setAttribute("aK", new THREE.BufferAttribute(aP, 2));
        const matP = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 }, uTam: { value: M }, cA: { value: cLuz } },
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: "attribute vec2 aK; uniform float uPx, uTam; varying vec2 vK; void main(){ vK = aK; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
            " gl_PointSize = aK.x > 0.0 ? clamp(aK.y * uTam * uPx / max(1e-3, -mv.z), 2.0, 48.0) : 0.0; }",
          fragmentShader: "uniform vec3 cA; varying vec2 vK; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;" +
            " vec3 c = cA; vec3 s = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c));" +
            " float a = vK.x * (exp(-r * r * 6.0) + 0.6 * exp(-r * r * 40.0)); gl_FragColor = vec4(s * a, a); }" });
        const mP = new THREE.Points(gP, matP); mP.frustumCulled = false; mP.renderOrder = 9; scene.add(mP);
        if (noche) { const ch = nueva();
          luces.forEach(([u, v, h]) => { const q = ch.pos.length / 3, hh = H(u, v), R = Math.min(10, (h - hh) * 1.2 + 2), n = 18, c0 = cLuz.clone().multiplyScalar(0.13);
            const zz = hh + 0.45, Cc = E(u, v, zz); ch.pos.push(Cc[0], Cc[1], Cc[2]); ch.col.push(c0.r, c0.g, c0.b);
            for (let i = 0; i < n; i++) { const P = E(u + R * Math.cos(TAU * i / n), v + R * Math.sin(TAU * i / n), zz); ch.pos.push(P[0], P[1], P[2]); ch.col.push(0, 0, 0); }
            for (let i = 0; i < n; i++) ch.idx.push(q, q + 1 + i, q + 1 + ((i + 1) % n)); });
          const mCh = new THREE.Mesh(malla.geometria(ch), malla.material({ aditivo: true, desfase: 5 })); mCh.frustumCulled = false; mCh.renderOrder = 5; scene.add(mCh); }

        return { id: p.id, K, M, ux, uy, W, mats, mYac, vidrio: mVid ? mVid.material : null, BV: noche ? 1.7 : 1.0,
          DASH, colDash, gDash, FLUJO, FONDO, mAcople, ejeAcople, flP, GENTE, matP, lamina };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx, TIPOS = ["geo", "rein", "org", "elec", "yac"];
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.3 * kb;
        // ¿hay un «geotermizar» sobre la pieza? Entonces manda él (m539): la intensidad (su fase) y el reloj de cada circuito
        const GEO = ctx.cuadro.geotermia && ctx.cuadro.geotermia[s.id], F = ctx.cuadro.fases && ctx.cuadro.fases[s.id];
        const KC = {}, TC = {};
        for (const q of TIPOS) { KC[q] = GEO ? clamp(ctx.fase(s.id, q) || 0, 0, 1) : 1; TC[q] = GEO ? (GEO.reloj && GEO.reloj[q]) || 0 : t; }
        // la ladera que tapa el corte: solo con la fase «abrir» escrita (la fase manda)
        if (s.lamina) {
          const tapa = !!F && "abrir" in F, ka = tapa ? clamp(F.abrir, 0, 1) : 1;
          s.lamina.m.visible = tapa && ka < 0.999;
          s.lamina.mat.uniforms.uOff.value = 2 * L * ctx.suave(0, 1, ka);
        }
        const respira = GEO ? 1.06 + KC.yac * (0.06 * Math.sin(TC.yac * 1.3) + 0.03 * Math.sin(TC.yac * 3.1 + 1))
          : 1.06 + 0.06 * Math.sin(t * 1.3) + 0.03 * Math.sin(t * 3.1 + 1);
        for (const m of s.mYac) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = respira * (1 + 0.6 * kb);
        if (s.vidrio && s.vidrio.uniforms && s.vidrio.uniforms.uBrillo) s.vidrio.uniforms.uBrillo.value = s.BV * (1 + 0.2 * kb);
        // el acople: solo, gira con t; con el evento, solidario con su rotor (la fase «giro»: la fracción de vuelta, quieto en 0)
        s.mAcople.quaternion.setFromAxisAngle(s.ejeAcople, GEO ? -2 * Math.PI * (ctx.fase(s.id, "giro") || 0) : (t * 4.2) % (2 * Math.PI));
        for (const D of s.DASH) {
          const lam = D.tipo === "yac" ? 16 : D.tipo === "elec" ? 10 : 9, tt = TC[D.tipo], kk = KC[D.tipo];
          const f = (((D.s / lam - tt * D.vel / lam) % 1) + 1) % 1, a = 0.2 + 0.8 * Math.pow(0.5 + 0.5 * Math.cos(2 * Math.PI * f), 3) * kk;
          const c0 = s.FONDO[D.tipo], c1 = s.FLUJO[D.tipo], rr = c0.r + (c1.r - c0.r) * a, gg = c0.g + (c1.g - c0.g) * a, bb = c0.b + (c1.b - c0.b) * a;
          for (let j = 0; j < 4; j++) { const o = (D.i0 + j) * 3; s.colDash[o] = rr; s.colDash[o + 1] = gg; s.colDash[o + 2] = bb; }
        }
        s.gDash.attributes.color.needsUpdate = true;
        if (s.flP) {
          const Lr = 370, u0 = -250;
          s.GENTE.forEach((g, i) => {
            let x = ((g.f0 * 2 * Lr + t * g.vel) % (2 * Lr) + 2 * Lr) % (2 * Lr), dir = 1;
            if (x > Lr) { x = 2 * Lr - x; dir = -1; }
            const u = u0 + x, v = -34 + g.carril * dir;
            const [px, py] = s.W(u, v);
            s.flP.poner(i, px, py, dir * s.ux, dir * s.uy, 1, 0, g.vel);
          });
          s.flP.listo();
        }
        s.matP.uniforms.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
