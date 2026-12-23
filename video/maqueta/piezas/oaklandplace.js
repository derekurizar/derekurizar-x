// Pieza «oaklandplace» (ficha: oaklandplace.json; reglas: scripts/maqueta_tipos/oaklandplace.py): el complejo Oakland Place
// de la zona 10 como ESCENARIO sobre su lote, en METROS reales, centrado en (x, y) y orientado por `rumbo` (u: de la
// ampliación hacia el mall; v: a su izquierda; −v: la avenida del frente, sin nombre). La disposición es ILUSTRATIVA.
// - El MALL DE 2008: fachada de vidrio templado entre pilastras de piedra, zócalo y cornisa de piedra, el acceso de vidrio
//   con marco de piedra y marquesina, costados de piedra con bandas de ventanas y el tragaluz largo del techo.
// - El NIVEL DE 2015 (fase «nivel»): una banda de vitrinas de un nivel al frente, con toldo y jardineras en su losa.
// - ROOFTOP (fase «rooftop»): el estacionamiento de 9 niveles (losas, columnas, antepechos, carros en cada nivel) que sube
//   losa por losa; el núcleo de vidrio de elevadores; el bloque comercial de 2 niveles alrededor de una plaza al aire
//   libre con prados, árboles, mesas y gente; el techo retráctil (arcos y rieles, los paneles recogidos: abierto) y el
//   puente al segundo nivel del mall. Ninguna marca ni rótulo.
// - La AMPLIACIÓN (fases «obra» y «abrir»): obra = vallas, la fosa con tablestacas, dos grúas torre que giran, volteos que
//   entran y salen, obreros, pilas de material y caseta; los 5 niveles suben como estructura de concreto; abrir = la
//   fachada (vitrinas abajo, paneles y aletas arriba), el techo con dos tragaluces grandes y filas chicas, y el PARQUE (prados,
//   senderos, fuente cuyos chorros bailan, juegos infantiles, pet park con perros, fire pits con bancas, faroles, árboles).
// - SUBSUELO (fase «subsuelo»): la ampliación se levanta y deja ver sus 4 sótanos en corte (losas, columnas, rampa, carros).
// - ENCENDER (fase «encender», de noche): las ventanas de interiores (luz cálida genérica), por partes: el mall, el nivel,
//   Rooftop y la ampliación con el parque. Sin evento, de noche todo encendido.
// La fase manda: cada pieza lee ctx.fase(id, nombre) y, si es 0, lo que dice su `epoca`. Puro de t; sin colores escritos.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const s3 = (x) => { const v = Math.min(1, Math.max(0, x)); return v * v * (3 - 2 * v); };
  const cl = (x) => Math.min(1, Math.max(0, x));
  // ---- la disposición (m): [u0, u1, v0, v1]
  const LOTE = [-128, 120, -122, 118];
  const MALL = [-12, 118, -108, 40], H_MALL = 19, PISO = 6;
  const NIVEL = [-12, 38, -116, -108], H_NIV = 5.5;
  const PARQ = [-12, 50, 44, 116], H_DK = 3.0, N_DK = 9;
  const RT = [54, 118, 44, 116], PLZ = [68, 104, 58, 102], H_RT = 5.5;
  const AMP = [-98, -22, -70, 116], H_AM = 5.2, N_AM = 5;
  const H_SO = 3.5, N_SO = 4, LIFT = H_SO * N_SO;
  const CARRIL = [-21, -13];
  const PQ = [[-126, -26, -118, -74], [-126, -102, -74, 40]];
  const FUENTE = [-62, -96, 7], JUEGOS = [-104, -88, -114, -100], PET = [-124, -104, -40, -8], FIRE = [[-38, -106], [-34, -88]];
  // ---- los grupos de la malla (hundir / apagar)
  const G = { mall: 1, nivel: 2, deck: 3, rt1: 12, rt2: 13, rtt: 14, amp: 15, ampc: 20, ampt: 25, obra: 26, sot: 27, park: 28, sup1: 29, sup2: 30 };
  const NG = 30;

  MAQ.OAKLANDPLACE = MAQ.OAKLANDPLACE || { piezas: {} };

  // el estado de las fases en t (lo publica la pieza para sus eventos)
  function estado(ctx, s) {
    const f = (n) => ctx.fase(s.id, n), ep = s.p.epoca, noche = s.noche;
    const fN = f("nivel"), fR = f("rooftop"), fO = f("obra"), fA = f("abrir"), fS = f("subsuelo"), fE = f("encender");
    const nivel = fN > 0 ? fN : (ep >= 2015 ? 1 : 0);
    const rooftop = fR > 0 ? fR : (ep >= 2016 ? 1 : 0);
    const abrir = fA > 0 ? fA : (ep >= 2023 && fO <= 0 ? 1 : 0);
    const obra = fO > 0 ? fO : 0;
    const P = abrir > 0 ? 1 : obra;                     // cuánto va la estructura de la ampliación
    return { nivel, rooftop, obra, abrir, P, sub: fS > 0 ? fS : 0, enc: fE > 0 ? fE : (noche ? 1 : 0) };
  }

  MAQ.PIEZAS.oaklandplace = {
    orden: 9,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      // ---- los tonos (todos del estilo)
      const cPiedra = tonos.muro.clone().lerp(tonos.arena, 0.42).multiplyScalar(oscuro ? 1.0 : 1.02);
      const cPiedraO = cPiedra.clone().multiplyScalar(0.8);
      const cPiedraC = cPiedra.clone().lerp(tonos.muro, 0.5).multiplyScalar(1.04);
      const cConc = tonos.pavimento.clone().lerp(tonos.muro, 0.35).multiplyScalar(dia ? 0.98 : oscuro ? 1.1 : 0.95);
      const cConcO = cConc.clone().multiplyScalar(0.74);
      const cPanel = tonos.muro.clone().lerp(tonos.linea, 0.22).multiplyScalar(oscuro ? 1.05 : 1.0);
      const cAleta = tonos.linea.clone().lerp(tonos.muro, 0.4).multiplyScalar(0.8);
      const cOsc = tonos.asfalto.clone().lerp(tonos.linea, 0.1).multiplyScalar(oscuro ? 1.0 : 0.5);
      const cMetal = tonos.asfalto.clone().lerp(tonos.pavimento, 0.5);
      const cAcero = tonos.linea.clone().lerp(tonos.muro, 0.55).multiplyScalar(oscuro ? 1.0 : 0.85);
      const cAsf = tonos.asfalto.clone().multiplyScalar(oscuro ? 1.0 : 0.92);
      const cRaya = tonos.muro.clone().multiplyScalar(0.95);
      const cAcera = tonos.pavimento.clone().lerp(tonos.arena, 0.2);
      const cPlaza = tonos.pavimento.clone().lerp(tonos.muro, 0.25).lerp(tonos.arena, 0.15);
      const cPasto = tonos.bien.clone().lerp(lin(COL.tierra_media), 0.3).multiplyScalar(oscuro ? 0.8 : 0.82);
      const cPasto2 = cPasto.clone().multiplyScalar(0.88);
      const cTierra = tonos.arena.clone().lerp(lin(COL.tierra_media), 0.45).multiplyScalar(0.86);
      const cFosa = cTierra.clone().lerp(tonos.asfalto, 0.35).multiplyScalar(0.72);
      const cValla = tonos.muro.clone().lerp(tonos.secundario, 0.22);
      const cGrua = tonos.medio.clone().lerp(tonos.muro, 0.3);
      const cMadera = lin(COL.tierra_alta).lerp(lin(COL.tierra_media), 0.55).multiplyScalar(oscuro ? 0.75 : 1.0);
      const cBlando = tonos.secundario.clone().lerp(tonos.muro, 0.3);
      const cJuego = tonos.medio.clone(), cJuego2 = lin(COL.costa).multiplyScalar(0.9);
      const cAgua = tonos.agua.clone().lerp(tonos.muro, 0.25);
      const cChorro = tonos.agua.clone().lerp(tonos.muro, 0.65).multiplyScalar(1.1);
      const cToldo = tonos.secundario.clone().lerp(tonos.muro, 0.15);
      const cLuz = lin(COL.luces);
      const cVid = tonos.agua.clone().lerp(tonos.linea, 0.3).multiplyScalar(0.7);
      const cVidC = tonos.agua.clone().lerp(tonos.muro, 0.45).multiplyScalar(0.85);
      const cVent = noche ? cLuz.clone().lerp(lin(COL.luz), 0.35) : cVid;
      const cVit = noche ? cLuz.clone().lerp(lin(COL.luz), 0.2) : cVidC.clone().multiplyScalar(0.9);
      const cTecho = cConc.clone().multiplyScalar(0.9);
      // el mall de 2008: piedra natural cálida (arena con algo de tierra) y vidrio templado azul verdoso con montantes finos
      const cPiedraM = tonos.arena.clone().lerp(lin(COL.tierra_alta), 0.38).lerp(tonos.muro, 0.18).multiplyScalar(oscuro ? 0.95 : 1.0);
      const cPiedraMC = cPiedraM.clone().lerp(tonos.muro, 0.22).multiplyScalar(1.03);
      const cPiedraMO = cPiedraM.clone().multiplyScalar(0.72);
      const cJunta = cPiedraM.clone().lerp(tonos.asfalto, 0.45).multiplyScalar(0.7);
      const cVidM = tonos.agua.clone().lerp(tonos.bien, 0.35).lerp(tonos.asfalto, 0.3).multiplyScalar(0.8);
      const cVidM2 = tonos.agua.clone().lerp(tonos.bien, 0.25).lerp(tonos.muro, 0.3).multiplyScalar(0.95);
      const cMont = tonos.linea.clone().lerp(tonos.muro, 0.7);
      const cTechoM = tonos.pavimento.clone().lerp(tonos.linea, 0.45).multiplyScalar(oscuro ? 0.9 : 0.78);     // la membrana del techo (genérica): más oscura que la piedra

      // ---- caras con la luz horneada (4 puntos; ref = hacia dónde es «afuera»)
      const cara = (acc, P, col, ref) => {
        const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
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
        const o = (t, rr) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
        for (let i = 0; i < seg; i++) {
          const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg;
          cara(acc, [S(A, o(t0, r)), S(A, o(t1, r)), S(B, o(t1, r)), S(B, o(t0, r))], col, o((t0 + t1) / 2, 1));
          if (tapa) cara(acc, [S(B, o(t0, r)), S(B, o(t1, r)), B, B], tapa, a);
        }
      };

      return piezas.map((p, np) => {
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W = (u, v) => [p.x + u * ux - v * uy, p.y + u * uy + v * ux];
        // la base: el punto más alto del lote (lo demás se apoya en un zócalo que baja hasta el más bajo)
        let base = -1e9, bajo = 1e9;
        for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) {
          const [x, y] = W(LOTE[0] + (LOTE[1] - LOTE[0]) * i / 6, LOTE[2] + (LOTE[3] - LOTE[2]) * j / 6), h = ctx.altura(x, y);
          base = Math.max(base, h); bajo = Math.min(bajo, h);
        }
        const E = (u, v, h) => { const [x, y] = W(u, v); return [x, base + h, -y]; };
        const sol = malla.nueva();
        // de noche el mall de 2008 (vidrio y acceso) brilla más que las torres del entorno (`iluminar_mall`, luz cálida genérica)
        const il = noche ? Math.max(0, Math.min(1, p.iluminar_mall == null ? 0 : +p.iluminar_mall)) : 0;
        const cVentM = noche ? cVent.clone().multiplyScalar(1 + 0.45 * il) : cVent;
        const fuera = (uu, vv) => { const q = E(uu, vv, 0), o = E(0, 0, 0); return [q[0] - o[0], 0, q[2] - o[2]]; };
        // caja de u0..u1, v0..v1, h0..h1 (sin fondo salvo op.fondo; op.tope: otro color arriba; op.sin: caras que no van)
        const caja = (u0, u1, v0, v1, h0, h1, col, op = {}) => {
          const C = [(u0 + u1) / 2, (v0 + v1) / 2], sin = op.sin || "";
          const F = [["t", [[u0, v0, h1], [u1, v0, h1], [u1, v1, h1], [u0, v1, h1]], [0, 1, 0]],
            ["s", [[u0, v0, h0], [u1, v0, h0], [u1, v0, h1], [u0, v0, h1]], fuera(0, -1)],
            ["n", [[u0, v1, h0], [u1, v1, h0], [u1, v1, h1], [u0, v1, h1]], fuera(0, 1)],
            ["o", [[u0, v0, h0], [u0, v1, h0], [u0, v1, h1], [u0, v0, h1]], fuera(-1, 0)],
            ["e", [[u1, v0, h0], [u1, v1, h0], [u1, v1, h1], [u1, v0, h1]], fuera(1, 0)]];
          for (const [k, Q, n] of F) { if (sin.indexOf(k) >= 0) continue; cara(sol, Q.map((q) => E(q[0], q[1], q[2])), k === "t" && op.tope ? op.tope : col, n); }
          if (op.fondo) cara(sol, [E(u0, v0, h0), E(u1, v0, h0), E(u1, v1, h0), E(u0, v1, h0)], col, [0, -1, 0]);
          void C;
        };
        // un panel vertical de cara a `n` ("s", "n", "o", "e") en el plano u = c o v = c
        const panel = (lado, c, a0, a1, h0, h1, col) => {
          const Q = lado === "s" || lado === "n" ? [[a0, c, h0], [a1, c, h0], [a1, c, h1], [a0, c, h1]] : [[c, a0, h0], [c, a1, h0], [c, a1, h1], [c, a0, h1]];
          const n = { s: fuera(0, -1), n: fuera(0, 1), o: fuera(-1, 0), e: fuera(1, 0) }[lado];
          cara(sol, Q.map((q) => E(q[0], q[1], q[2])), col, n);
        };
        const piso = (u0, u1, v0, v1, h, col) => cara(sol, [E(u0, v0, h), E(u1, v0, h), E(u1, v1, h), E(u0, v1, h)], col, [0, 1, 0]);
        const disco = (u, v, R, h, col, n = 20) => { for (let i = 0; i < n; i++) { const a = TAU * i / n, b = TAU * (i + 1) / n;
          cara(sol, [E(u, v, h), E(u + R * Math.cos(a), v + R * Math.sin(a), h), E(u + R * Math.cos(b), v + R * Math.sin(b), h), E(u, v, h)], col, [0, 1, 0]); } };
        const cil = (u, v, R, h0, h1, col, n = 14, tapa) => tubo(sol, E(u, v, h0), E(u, v, h1), R, n, col, tapa === undefined ? col : tapa);
        const tu = (u0, v0, h0, u1, v1, h1, R, n, col) => tubo(sol, E(u0, v0, h0), E(u1, v1, h1), R, n, col, null);
        // grupos y luces
        const grupo = (g, fn) => { const d = sol.pos.length / 3; fn(); malla.marcarGrupo(sol, d, g); };
        const luz = (fn) => { const d = sol.pos.length / 3; fn(); if (noche) malla.marcarLuz(sol, d, 1); };
        const LUCES = [];        // [u, v, h, a, clase, grupo]: clase 0 farol, 1 chica, 2 roja, 3 fuego
        const CHARCOS = [];      // [u, v, R, grupo]

        // ================= el lote: zócalo, piso, acera con bordillo, carril de carros (siempre)
        const zb = Math.max(1.2, base - bajo + 1.0);
        caja(LOTE[0], LOTE[1], LOTE[2], LOTE[3], -zb, 0.1, cConc.clone().multiplyScalar(0.82), { tope: cPlaza });
        piso(LOTE[0], LOTE[1], LOTE[2], LOTE[2] + 5, 0.14, cAcera);
        for (let u = LOTE[0]; u < LOTE[1]; u += 3) piso(u, u + 0.12, LOTE[2], LOTE[2] + 5, 0.15, cAcera.clone().multiplyScalar(0.86));
        caja(LOTE[0], LOTE[1], LOTE[2] - 0.3, LOTE[2], -0.3, 0.2, cConc);
        piso(CARRIL[0], CARRIL[1], LOTE[2] + 5, LOTE[3], 0.15, cAsf);
        for (let v = LOTE[2] + 8; v < LOTE[3] - 4; v += 6) piso(-17.12, -16.88, v, v + 3, 0.17, cRaya);
        // los faroles de la acera y árboles (los árboles son flota)
        for (let u = LOTE[0] + 8; u < LOTE[1]; u += 24) {
          cil(u, LOTE[2] + 1.2, 0.09, 0.1, 7.5, cMetal, 8); tu(u, LOTE[2] + 1.2, 7.4, u, LOTE[2] + 2.6, 7.6, 0.05, 5, cMetal);
          caja(u - 0.35, u + 0.35, LOTE[2] + 2.3, LOTE[2] + 3.0, 7.35, 7.6, cOsc);
          LUCES.push([u, LOTE[2] + 2.65, 7.25, 0.8, 0, 0]); CHARCOS.push([u, LOTE[2] + 3, 9, 0]);
        }
        // la plaza del frente del mall: jardineras con bancas
        for (let u = 42; u < 116; u += 14) {
          if (u > 52 && u < 74) continue;
          caja(u, u + 6, -115, -112.5, 0.1, 0.7, cPiedraO, { tope: cPasto });
          caja(u + 0.5, u + 5.5, -111.9, -111.3, 0.1, 0.5, cMadera);
        }

        // ================= el MALL DE 2008 (grupo mall): vidrio templado (reflejo azul verdoso, montantes finos) entre
        // pilastras de piedra natural de tono cálido (sillares con juntas y tono por pieza), bandas y cornisa de piedra,
        // el acceso principal de vidrio con marco de piedra alto, marquesina y un volumen de acceso que sube sobre la caja,
        // y dos accesos de doble altura. `realce_mall` enfría el entorno y le abre la vista (ver ENTORNO).
        grupo(G.mall, () => {
          const [u0, u1, v0, v1] = MALL;
          const sill = (a0, a1, b0, b1, h0, h1, alto, k0) => {     // un macizo de sillares: núcleo oscuro (las juntas) y piezas
            caja(a0 + 0.04, a1 - 0.04, b0 + 0.04, b1, h0, h1, cJunta);
            let i = 0; for (let h = h0; h < h1 - 0.05; h += alto, i++) { const hh = Math.min(h1, h + alto) - 0.07;
              caja(a0, a1, b0, b1, h + 0.035, hh, cPiedraM.clone().multiplyScalar(0.9 + 0.16 * hz(k0 + i * 13, 31)), { tope: cPiedraMC }); }
          };
          caja(u0, u1, v0 + 1.2, v1, 0.1, H_MALL, cPiedraM, { tope: cTechoM });
          // la fachada del frente: zócalo oscuro, vidrio entre pilastras (dos tonos por paño: abajo el interior, arriba el cielo)
          caja(u0, u1, v0, v0 + 1.2, 0.1, 0.9, cPiedraMO);
          const bahia = (u) => u >= 46 && u < 78;
          luz(() => { for (let u = u0; u < u1 - 0.1; u += 10) { if (bahia(u)) continue;
            for (let k = 0; k < 3; k++) { const h0 = 0.9 + k * PISO, h1 = (k + 1) * PISO - 0.9, hm = h0 + (h1 - h0) * 0.42, j = hz(u * 3 + k, 5);
              if (noche) panel("s", v0 + 0.7, u + 0.8, u + 9.2, h0, h1, cVentM.clone().multiplyScalar(0.75 + 0.3 * j));
              else { panel("s", v0 + 0.7, u + 0.8, u + 9.2, h0, hm, cVidM.clone().multiplyScalar(0.94 + 0.1 * j)); panel("s", v0 + 0.7, u + 0.8, u + 9.2, hm, h1, cVidM2.clone().multiplyScalar(0.94 + 0.1 * j)); } } } });
          // los montantes finos (cada 2.1 m) y un travesaño por piso
          for (let u = u0; u < u1 - 0.1; u += 10) {
            if (bahia(u)) continue;
            for (let m = u + 0.8 + 2.1; m < u + 9.2; m += 2.1) caja(m - 0.05, m + 0.05, v0 + 0.55, v0 + 0.7, 0.9, H_MALL - 1.2, cMont);
            for (let k = 0; k < 3; k++) { const hm = 0.9 + k * PISO + (PISO - 1.8) * 0.42; caja(u + 0.8, u + 9.2, v0 + 0.55, v0 + 0.7, hm - 0.05, hm + 0.05, cMont); }
          }
          // las pilastras de sillares, las bandas de piedra por piso (con juntas verticales) y la cornisa con su moldura
          let kp = 0;
          for (let u = u0; u <= u1 + 0.1; u += 10) if (u < 46 || u > 78) sill(u - 0.8, u + 0.8, v0 - 0.3, v0 + 1.2, 0.1, H_MALL, 1.5, 100 + 17 * kp++);
          for (let k = 1; k < 3; k++) for (let u = u0; u < u1 - 0.1; u += 2.6) { if (u + 2.6 > 46 && u < 78) continue;
            caja(u + 0.04, Math.min(u1, u + 2.6) - 0.04, v0 - 0.1, v0 + 1.2, k * PISO - 0.9, k * PISO + 0.9, cPiedraMC.clone().multiplyScalar(0.93 + 0.12 * hz(k * 97 + Math.round(u), 32)));
            caja(u, Math.min(u1, u + 2.6), v0 + 0.02, v0 + 1.2, k * PISO - 0.88, k * PISO + 0.88, cJunta); }
          caja(u0 - 0.3, u1 + 0.3, v0 - 0.5, v1 + 0.3, H_MALL - 0.7, H_MALL, cPiedraMO);
          caja(u0 - 0.6, u1 + 0.6, v0 - 0.8, v1 + 0.6, H_MALL, H_MALL + 1.2, cPiedraMC, { tope: cTechoM });
          // el pretil de piedra sobre la cornisa (el techo, más oscuro, queda dentro)
          for (const [a0, a1, b0, b1] of [[u0 - 0.6, u1 + 0.6, v0 - 0.8, v0 + 0.2], [u0 - 0.6, u1 + 0.6, v1 - 0.4, v1 + 0.6], [u0 - 0.6, u0 + 0.4, v0 - 0.8, v1 + 0.6], [u1 - 0.4, u1 + 0.6, v0 - 0.8, v1 + 0.6]])
            caja(a0, a1, b0, b1, H_MALL + 1.2, H_MALL + 1.9, cPiedraMC, { tope: cPiedraM });
          caja(u0 - 0.8, u1 + 0.8, v0 - 1.0, v0 - 0.4, H_MALL + 1.2, H_MALL + 1.5, cPiedraM);
          // el ACCESO PRINCIPAL: marco de sillares que sube sobre la caja, vidrio de doble altura, dintel y remate
          const HA = 27;
          sill(45.5, 48.5, -114.5, v0 + 1.2, 0.1, HA, 1.8, 900); sill(75.5, 78.5, -114.5, v0 + 1.2, 0.1, HA, 1.8, 960);
          caja(45.5, 78.5, -114.5, v0 + 1.2, HA - 3, HA, cPiedraMC, { tope: cPiedraMO });
          caja(45, 79, -115.2, v0 + 1.2, HA, HA + 0.6, cPiedraMO, { tope: cPiedraM });
          luz(() => { if (noche) panel("s", -113.4, 48.5, 75.5, 0.1, HA - 3, cVentM.clone().multiplyScalar(1 + 0.15 * il));
            else { panel("s", -113.4, 48.5, 75.5, 0.1, 10, cVidM); panel("s", -113.4, 48.5, 75.5, 10, HA - 3, cVidM2); } });
          for (let u = 51.5; u < 75; u += 3) caja(u - 0.05, u + 0.05, -113.6, -113.3, 0.1, HA - 3, cMont);
          for (let h = 4.5; h < HA - 3; h += 4.5) caja(48.5, 75.5, -113.6, -113.3, h - 0.05, h + 0.05, cMont);
          // el volumen de acceso detrás del marco: rompe la caja por encima del techo, con su banda de vidrio
          caja(48, 76, v0 + 1.2, -92, H_MALL, HA - 1, cPiedraM, { tope: cTecho });
          luz(() => { panel("n", -91.95, 50, 74, H_MALL + 1.5, HA - 3.5, noche ? cVentM : cVidM2); });
          caja(47.5, 76.5, v0 + 1.2, -91.5, HA - 1, HA - 0.2, cPiedraMC, { tope: cPiedraMO });
          // la marquesina: losa con frente de piedra, tirantes y luces abajo; las puertas oscuras con su marco
          caja(49, 75, -121, -114.5, 5.0, 5.7, cPiedraMC, { fondo: true, tope: cPiedraMO });
          caja(49, 75, -121.2, -120.8, 4.7, 5.9, cPiedraMO);
          for (const u of [51, 73]) { cil(u, -120.2, 0.2, 0.1, 5.0, cAcero, 12); tu(u, -120.6, 5.7, u, -113.6, 9.5, 0.08, 6, cAcero); }
          for (const u of [52, 58, 66, 72]) LUCES.push([u, -118, 4.85, 0.5, 1, G.mall]);
          for (let u = 54; u < 70.1; u += 4) { caja(u + 0.08, u + 3.92, -113.75, -113.45, 0.1, 3.2, cOsc); caja(u - 0.1, u + 0.1, -113.9, -113.4, 0.1, 3.4, cMont); }
          caja(53.8, 70.2, -113.9, -113.4, 3.2, 3.5, cMont);
          // dos ACCESOS DE DOBLE ALTURA (bahías 8–18 y 98–108): marco de piedra, vidrio, puertas y una visera
          for (const a of [8, 98]) {
            sill(a + 0.4, a + 1.6, -110.6, v0, 0.1, 13.2, 1.5, 300 + a); sill(a + 8.4, a + 9.6, -110.6, v0, 0.1, 13.2, 1.5, 340 + a);
            caja(a + 0.4, a + 9.6, -110.6, v0, 11.6, 13.2, cPiedraMC, { tope: cPiedraMO });
            luz(() => { if (noche) panel("s", -110.1, a + 1.6, a + 8.4, 0.1, 11.6, cVentM.clone().multiplyScalar(1.1));
              else { panel("s", -110.1, a + 1.6, a + 8.4, 0.1, 5, cVidM); panel("s", -110.1, a + 1.6, a + 8.4, 5, 11.6, cVidM2); } });
            for (let m = a + 3.3; m < a + 8; m += 1.7) caja(m - 0.04, m + 0.04, -110.3, -110.0, 0.1, 11.6, cMont);
            caja(a + 1.6, a + 8.4, -110.3, -110.0, 5.8, 5.9, cMont);
            caja(a + 2.6, a + 7.4, -110.35, -110.15, 0.1, 2.9, cOsc);
            caja(a, a + 10, -113, -110.6, 3.6, 3.95, cPiedraMC, { fondo: true, tope: cPiedraMO });
            LUCES.push([a + 5, -112, 3.5, 0.45, 1, G.mall]);
          }
          // los costados de piedra con bandas de ventanas
          luz(() => { for (let k = 0; k < 3; k++) {
            const h0 = k * PISO + 2.2, h1 = k * PISO + 4.4, cv = noche ? cVentM : cVidM;
            panel("e", u1 + 0.05, v0 + 4, v1 - 4, h0, h1, cv); panel("o", u0 - 0.05, v0 + 4, v1 - 4, h0, h1, cv);
            panel("n", v1 + 0.05, u0 + 4, u1 - 4, h0, h1, cv); } });
          // la luz que sale del vidrio al piso de la plaza del frente y del acceso (charcos del grupo mall)
          if (il > 0) { CHARCOS.push([62, -121, 16, G.mall, 1.6 * il]); for (const u of [6, 30, 94, 110]) CHARCOS.push([u, -117, 9, G.mall, 0.9 * il]);
            LUCES.push([62, -114.5, HA - 1.4, 0.6 * il, 0, G.mall]); }
          for (let k = 0; k < 3; k++) for (let v = v0 + 4; v < v1 - 3; v += 6) { caja(u1 - 0.1, u1 + 0.25, v - 0.2, v + 0.2, k * PISO + 2.1, k * PISO + 4.5, cPiedraMO); caja(u0 - 0.25, u0 + 0.1, v - 0.2, v + 0.2, k * PISO + 2.1, k * PISO + 4.5, cPiedraMO); }
          // el techo: tragaluz largo (el interior abierto de tres pisos), equipos y un pretil interior
          const tv = -40, tw = 9;
          for (let u = 2; u < 108; u += 6) {
            cara(sol, [E(u, tv - tw, H_MALL + 1.2), E(u + 6, tv - tw, H_MALL + 1.2), E(u + 6, tv, H_MALL + 4.5), E(u, tv, H_MALL + 4.5)], cVidC, [0, 1, 0]);
            cara(sol, [E(u, tv + tw, H_MALL + 1.2), E(u + 6, tv + tw, H_MALL + 1.2), E(u + 6, tv, H_MALL + 4.5), E(u, tv, H_MALL + 4.5)], cVidC.clone().multiplyScalar(0.9), [0, 1, 0]);
            tu(u, tv - tw, H_MALL + 1.25, u, tv, H_MALL + 4.55, 0.1, 4, cAcero); tu(u, tv + tw, H_MALL + 1.25, u, tv, H_MALL + 4.55, 0.1, 4, cAcero);
          }
          tu(2, tv, H_MALL + 4.6, 108, tv, H_MALL + 4.6, 0.18, 6, cAcero);
          for (let i = 0; i < 7; i++) { const u = 6 + i * 15 + 4 * hz(i, 7), v = 4 + 22 * hz(i, 8);
            caja(u, u + 5 + 3 * hz(i, 9), v, v + 4, H_MALL + 1.2, H_MALL + 3 + 1.2 * hz(i, 10), cMetal, { tope: cMetal.clone().multiplyScalar(1.1) });
            if (i % 2 === 0) cil(u + 2, v + 7, 1.2, H_MALL + 1.2, H_MALL + 3.4, cMetal, 14, cOsc); }
        });

        // ================= el NIVEL DE 2015 (grupo nivel): una banda de vitrinas de un nivel al frente
        grupo(G.nivel, () => {
          const [u0, u1, v0, v1] = NIVEL;
          caja(u0, u1, v0, v1, 0.1, H_NIV, cPiedraC, { tope: cTecho, sin: "s" });
          luz(() => { for (let u = u0 + 0.5; u < u1 - 1; u += 5) panel("s", v0 - 0.05, u + 0.3, u + 4.7, 0.5, H_NIV - 1.3, cVit.clone().multiplyScalar(noche ? 0.85 + 0.25 * hz(u, 11) : 1)); });
          for (let u = u0 + 0.5; u <= u1 - 0.4; u += 5) caja(u - 0.25, u + 0.25, v0 - 0.3, v0 + 0.2, 0.1, H_NIV, cPiedra);
          caja(u0, u1, v0 - 0.4, v0 + 0.2, H_NIV - 1.3, H_NIV, cPiedra, { tope: cPiedraC });
          for (let u = u0 + 0.8; u < u1 - 1; u += 5) cara(sol, [E(u, v0 - 0.3, H_NIV - 1.4), E(u + 4.4, v0 - 0.3, H_NIV - 1.4), E(u + 4.4, v0 - 2.0, H_NIV - 2.2), E(u, v0 - 2.0, H_NIV - 2.2)], cToldo.clone().multiplyScalar(0.9 + 0.12 * hz(u, 12)), [0, 1, 0]);
          for (let u = u0 + 3; u < u1 - 3; u += 8) caja(u, u + 4, v0 + 1.5, v0 + 3, H_NIV, H_NIV + 0.6, cPiedraO, { tope: cPasto });
          caja(u0, u1, v0 - 0.1, v1, H_NIV, H_NIV + 0.9, cPiedraC, { sin: "t" });
        });

        // ================= el estacionamiento en superficie (antes de Rooftop y antes de la ampliación)
        const estac = (u0, u1, v0, v1, g, filas) => grupo(g, () => {
          piso(u0, u1, v0, v1, 0.18, cAsf);
          for (const vf of filas) for (let u = u0 + 2; u <= u1 - 2; u += 2.6) piso(u - 0.06, u + 0.06, vf - 2.6, vf + 2.6, 0.2, cRaya);
        });
        estac(PARQ[0], RT[1], PARQ[2] + 4, PARQ[3] - 2, G.sup1, [56, 76, 96, 110]);
        estac(AMP[0], AMP[1], AMP[2], AMP[3] - 2, G.sup2, [-58, -30, -2, 26, 54, 82, 104]);

        // ================= ROOFTOP: el estacionamiento de 9 niveles (un grupo por losa)
        for (let i = 1; i <= N_DK; i++) grupo(G.deck + i - 1, () => {
          const [u0, u1, v0, v1] = PARQ, h = i * H_DK;
          for (let u = u0 + 0.5; u <= u1 - 0.4; u += 7.6) for (let v = v0 + 0.5; v <= v1 - 0.4; v += 8.9) caja(u - 0.35, u + 0.35, v - 0.35, v + 0.35, h - H_DK, h - 0.3, cConc);
          caja(u0, u1, v0, v1, h - 0.35, h, cConc, { tope: cAsf, fondo: false });
          luz(() => { if (noche) cara(sol, [E(u0 + 1, v0 + 1, h - 0.4), E(u1 - 1, v0 + 1, h - 0.4), E(u1 - 1, v1 - 1, h - 0.4), E(u0 + 1, v1 - 1, h - 0.4)], cLuz.clone().multiplyScalar(0.55), [0, -1, 0]); });
          // antepechos de concreto con su malla de aletas
          for (const [a, b, c, d] of [[u0, v0, u1, v0], [u1, v0, u1, v1], [u1, v1, u0, v1], [u0, v1, u0, v0]]) {
            const hor = b === d, lado = hor ? (b === v0 ? "s" : "n") : (a === u0 ? "o" : "e");
            if (hor) { caja(Math.min(a, c), Math.max(a, c), b - 0.15, b + 0.15, h, h + 1.0, cConcO.clone().multiplyScalar(1.12), { tope: cConc }); }
            else { caja(a - 0.15, a + 0.15, Math.min(b, d), Math.max(b, d), h, h + 1.0, cConcO.clone().multiplyScalar(1.12), { tope: cConc }); }
            const L = hor ? Math.abs(c - a) : Math.abs(d - b);
            for (let s = 1.5; s < L; s += 3) {
              const uu = hor ? Math.min(a, c) + s : a, vv = hor ? b : Math.min(b, d) + s;
              if (i < N_DK) caja(uu - (hor ? 0.08 : 0.25), uu + (hor ? 0.08 : 0.25), vv - (hor ? 0.25 : 0.08), vv + (hor ? 0.25 : 0.08), h + 1.0, h + H_DK - 0.35, cAleta);
            }
            void lado;
          }
          if (i === N_DK) for (let u = u0 + 8; u < u1; u += 16) for (const v of [v0 + 8, v1 - 8]) { cil(u, v, 0.08, h, h + 6, cMetal, 6); caja(u - 0.3, u + 0.3, v - 0.3, v + 0.3, h + 5.8, h + 6.1, cOsc); LUCES.push([u, v, h + 5.7, 0.6, 1, G.deck + i - 1]); }
        });

        // ================= ROOFTOP: el bloque comercial de 2 niveles alrededor de la plaza
        const anillo = (h0, h1, col) => {
          const [u0, u1, v0, v1] = RT, [a0, a1, b0, b1] = PLZ;
          caja(u0, u1, v0, b0, h0, h1, col, { tope: cTecho }); caja(u0, u1, b1, v1, h0, h1, col, { tope: cTecho });
          caja(u0, a0, b0, b1, h0, h1, col, { tope: cTecho }); caja(a1, u1, b0, b1, h0, h1, col, { tope: cTecho });
        };
        grupo(G.rt1, () => {
          const [u0, u1, v0, v1] = RT, [a0, a1, b0, b1] = PLZ;
          anillo(0.1, H_RT, cPanel);
          // la plaza al aire libre: piso, prados, jardineras, mesas
          piso(a0, a1, b0, b1, 0.2, cPlaza);
          piso(a0 + 8, a1 - 8, b0 + 10, b1 - 10, 0.26, cPasto);
          for (const [u, v] of [[a0 + 3, b0 + 3], [a1 - 7, b0 + 3], [a0 + 3, b1 - 7], [a1 - 7, b1 - 7]]) caja(u, u + 4, v, v + 4, 0.2, 0.8, cPiedraO, { tope: cPasto2 });
          for (let k = 0; k < 14; k++) { const u = a0 + 3 + (a1 - a0 - 6) * hz(k, 21), v = (k % 2 ? b0 + 3.5 + 4 * hz(k, 22) : b1 - 7.5 + 4 * hz(k, 22));
            cil(u, v, 0.7, 0.75, 0.82, cMadera, 12, cMadera); cil(u, v, 0.08, 0.2, 0.78, cMetal, 6); }
          // los frentes de restaurantes hacia la plaza: vidrio con toldos (sin rótulos)
          luz(() => {
            for (let u = a0 + 1; u < a1 - 1; u += 6) { panel("n", b0 - 0.05, u, u + 5, 0.4, H_RT - 1.2, cVit.clone().multiplyScalar(noche ? 0.8 + 0.3 * hz(u, 23) : 1)); panel("s", b1 + 0.05, u, u + 5, 0.4, H_RT - 1.2, cVit.clone().multiplyScalar(noche ? 0.8 + 0.3 * hz(u, 24) : 1)); }
            for (let v = b0 + 1; v < b1 - 1; v += 6) { panel("e", a0 - 0.05, v, v + 5, 0.4, H_RT - 1.2, cVit); panel("o", a1 + 0.05, v, v + 5, 0.4, H_RT - 1.2, cVit); }
          });
          for (let u = a0 + 1; u < a1 - 1; u += 6) for (const [vv, d] of [[b0, 1], [b1, -1]]) cara(sol, [E(u, vv + 0.1 * d, H_RT - 1.3), E(u + 5, vv + 0.1 * d, H_RT - 1.3), E(u + 5, vv + 2.2 * d, H_RT - 2.0), E(u, vv + 2.2 * d, H_RT - 2.0)], cToldo.clone().multiplyScalar(0.85 + 0.2 * hz(u + d, 25)), [0, 1, 0]);
          // fachada exterior: bandas de ventanas
          luz(() => { panel("s", v0 - 0.05, u0 + 2, u1 - 2, 1.6, H_RT - 1.2, cVent); panel("e", u1 + 0.05, v0 + 2, v1 - 2, 1.6, H_RT - 1.2, cVent); panel("n", v1 + 0.05, u0 + 2, u1 - 2, 1.6, H_RT - 1.2, cVent); });
          for (let u = u0 + 4; u < u1; u += 4) caja(u - 0.15, u + 0.15, v0 - 0.3, v0, 0.1, H_RT, cAleta);
          // el núcleo de vidrio de los elevadores, entre el estacionamiento y el bloque
          luz(() => { for (const [a, b] of [[50.5, 66], [50.5, 78]]) { panel("s", b, a, a + 3.2, 0.1, N_DK * H_DK + 3, cVidC); panel("o", a, b, b + 9, 0.1, N_DK * H_DK + 3, cVidC); } });
          for (const [a, b] of [[50.5, 66], [50.5, 78]]) { caja(a, a + 3.4, b, b + 9, N_DK * H_DK + 3, N_DK * H_DK + 4, cConc); for (const [x, y] of [[a, b], [a + 3.2, b], [a, b + 9], [a + 3.2, b + 9]]) caja(x - 0.12, x + 0.12, y - 0.12, y + 0.12, 0.1, N_DK * H_DK + 3, cAcero); }
        });
        grupo(G.rt2, () => {
          const [u0, u1, v0, v1] = RT, [a0, a1, b0, b1] = PLZ;
          anillo(H_RT, 2 * H_RT, cPanel.clone().multiplyScalar(0.97));
          caja(u0, u1, v0 - 0.3, v1 + 0.3, 2 * H_RT, 2 * H_RT + 1.1, cPanel, { sin: "t" });
          luz(() => { panel("s", v0 - 0.05, u0 + 2, u1 - 2, H_RT + 1.4, 2 * H_RT - 1.2, cVent); panel("e", u1 + 0.05, v0 + 2, v1 - 2, H_RT + 1.4, 2 * H_RT - 1.2, cVent); panel("n", v1 + 0.05, u0 + 2, u1 - 2, H_RT + 1.4, 2 * H_RT - 1.2, cVent);
            for (let u = a0 + 1; u < a1 - 1; u += 6) { panel("n", b0 - 0.05, u, u + 5, H_RT + 1.0, 2 * H_RT - 1.2, cVent); panel("s", b1 + 0.05, u, u + 5, H_RT + 1.0, 2 * H_RT - 1.2, cVent); } });
          // terrazas con baranda de vidrio hacia la plaza
          for (const [vv, d] of [[b0, 1], [b1, -1]]) { caja(a0, a1, Math.min(vv, vv + 2.5 * d), Math.max(vv, vv + 2.5 * d), H_RT - 0.3, H_RT, cConc, { fondo: true });
            cara(sol, [E(a0, vv + 2.5 * d, H_RT), E(a1, vv + 2.5 * d, H_RT), E(a1, vv + 2.5 * d, H_RT + 1.1), E(a0, vv + 2.5 * d, H_RT + 1.1)], cVidC, [0, 0, 0]);
            tu(a0, vv + 2.5 * d, H_RT + 1.1, a1, vv + 2.5 * d, H_RT + 1.1, 0.05, 4, cAcero); }
          // el puente de vidrio al segundo nivel del mall
          caja(72, 80, MALL[3], RT[2], PISO - 0.2, PISO + 0.2, cConc, { fondo: true });
          luz(() => { panel("o", 72, MALL[3], RT[2], PISO + 0.2, PISO + 3.4, cVidC); panel("e", 80, MALL[3], RT[2], PISO + 0.2, PISO + 3.4, cVidC); });
          caja(71.8, 80.2, MALL[3], RT[2], PISO + 3.4, PISO + 3.8, cAcero);
        });
        grupo(G.rtt, () => {
          // el techo retráctil: rieles sobre el anillo, arcos de acero y los paneles recogidos en un extremo (abierto)
          const [a0, a1, b0, b1] = PLZ, H = 2 * H_RT + 1.1;
          for (const v of [b0 - 1, b1 + 1]) { caja(a0 - 4, a1 + 4, v - 0.4, v + 0.4, H, H + 0.6, cAcero); }
          for (const u of [a0 + 2, a0 + 12, a0 + 22, a1 - 2]) {
            let prev = null;
            for (let k = 0; k <= 12; k++) { const v = b0 - 1 + (b1 - b0 + 2) * k / 12, q = (v - (b0 + b1) / 2) / ((b1 - b0) / 2 + 1), h = H + 0.6 + 4.2 * (1 - q * q);
              if (prev) tu(u, prev[0], prev[1], u, v, h, 0.22, 6, cAcero); prev = [v, h]; }
          }
          for (let j = 0; j < 4; j++) { const u = a1 - 2 - j * 0.9;
            for (let k = 0; k < 12; k++) { const v0 = b0 - 1 + (b1 - b0 + 2) * k / 12, v1 = b0 - 1 + (b1 - b0 + 2) * (k + 1) / 12;
              const qa = (v0 - (b0 + b1) / 2) / ((b1 - b0) / 2 + 1), qb = (v1 - (b0 + b1) / 2) / ((b1 - b0) / 2 + 1);
              cara(sol, [E(u - 0.8, v0, H + 1.0 + 4.2 * (1 - qa * qa)), E(u, v0, H + 1.0 + 4.2 * (1 - qa * qa)), E(u, v1, H + 1.0 + 4.2 * (1 - qb * qb)), E(u - 0.8, v1, H + 1.0 + 4.2 * (1 - qb * qb))], cVidC.clone().lerp(tonos.muro, 0.4), [0, 1, 0]); } }
          for (const [u, v] of [[PLZ[0] + 5, PLZ[2] + 5], [PLZ[1] - 5, PLZ[3] - 5], [PLZ[0] + 5, PLZ[3] - 5], [PLZ[1] - 5, PLZ[2] + 5]]) {
            cil(u, v, 0.08, 0.2, 4.2, cMetal, 6); LUCES.push([u, v, 4.1, 0.55, 1, G.rt1]); }
        });

        // ================= la AMPLIACIÓN: estructura por nivel (obra), fachada por nivel (abrir), techo
        const [A0, A1, B0, B1] = AMP;
        for (let i = 0; i < N_AM; i++) grupo(G.amp + i, () => {
          const h0 = i * H_AM, h1 = (i + 1) * H_AM;
          for (let u = A0; u <= A1 + 0.1; u += 9.5) for (let v = B0; v <= B1 + 0.1; v += 9.3) {
            const borde = u <= A0 + 0.1 || u >= A1 - 0.1 || v <= B0 + 0.1 || v >= B1 - 0.1;
            if (borde) caja(u - 0.45, u + 0.45, v - 0.45, v + 0.45, h0, h1 - 0.4, cConc);
          }
          caja(A0 - 0.3, A1 + 0.3, B0 - 0.3, B1 + 0.3, h1 - 0.45, h1, cConc, { tope: cConcO, fondo: true });
          if (i === 0) caja(A0 + 6, A1 - 6, B0 + 6, B1 - 6, 0.1, H_AM * N_AM - 0.5, cConcO, { tope: cConcO });   // el núcleo (oscuro: lo de adentro)
        });
        for (let i = 0; i < N_AM; i++) grupo(G.ampc + i, () => {
          const h0 = i * H_AM + (i ? 0 : 0.1), h1 = (i + 1) * H_AM - 0.45, o = 0.6;
          if (i === 0) {
            luz(() => { for (let u = A0 + 1; u < A1 - 1; u += 6) { panel("s", B0 - o, u + 0.3, u + 5.7, 0.4, h1 - 0.6, cVit.clone().multiplyScalar(noche ? 0.8 + 0.3 * hz(u, 31) : 1)); panel("n", B1 + o, u + 0.3, u + 5.7, 0.4, h1 - 0.6, cVit); }
              for (let v = B0 + 1; v < B1 - 1; v += 6) { panel("o", A0 - o, v + 0.3, v + 5.7, 0.4, h1 - 0.6, cVit.clone().multiplyScalar(noche ? 0.8 + 0.3 * hz(v, 32) : 1)); panel("e", A1 + o, v + 0.3, v + 5.7, 0.4, h1 - 0.6, cVit); } });
            for (let u = A0 + 1; u <= A1 - 0.9; u += 6) caja(u - 0.2, u + 0.2, B0 - o - 0.2, B0 - o + 0.1, 0.1, h1, cAleta);
            for (let v = B0 + 1; v <= B1 - 0.9; v += 6) caja(A0 - o - 0.2, A0 - o + 0.1, v - 0.2, v + 0.2, 0.1, h1, cAleta);
          } else {
            // paneles claros con franjas de vidrio y aletas verticales («materiales actualizados», genéricos)
            caja(A0 - o, A1 + o, B0 - o, B1 + o, h0, h0 + 1.6, cPanel, { sin: "t" });
            luz(() => { const c = cVent.clone().multiplyScalar(noche ? 0.7 + 0.15 * i : 1);
              panel("s", B0 - o - 0.02, A0, A1, h0 + 1.6, h1, c); panel("n", B1 + o + 0.02, A0, A1, h0 + 1.6, h1, c);
              panel("o", A0 - o - 0.02, B0, B1, h0 + 1.6, h1, c); panel("e", A1 + o + 0.02, B0, B1, h0 + 1.6, h1, c); });
            for (let u = A0 + 2; u < A1; u += 3) { const w = (Math.floor(u / 3) + i) % 3 === 0 ? 0.9 : 0.25;
              caja(u - w / 2, u + w / 2, B0 - o - 0.7, B0 - o, h0 + 1.6, h1, cAleta); caja(u - w / 2, u + w / 2, B1 + o, B1 + o + 0.7, h0 + 1.6, h1, cAleta); }
            for (let v = B0 + 2; v < B1; v += 3) caja(A0 - o - 0.7, A0 - o, v - 0.2, v + 0.2, h0 + 1.6, h1, cAleta);
            caja(A0 - o, A1 + o, B0 - o, B1 + o, h1, h1 + 0.45, cPanel.clone().multiplyScalar(0.92), { sin: "t" });
          }
        });
        grupo(G.ampt, () => {
          const H = N_AM * H_AM;
          caja(A0 - 0.6, A1 + 0.6, B0 - 0.6, B1 + 0.6, H - 0.45, H + 1.2, cPanel, { tope: cTecho });
          // los dos tragaluces grandes (sobre las dos plazas interiores, genéricos) y filas de tragaluces chicos
          for (const vc of [-22, 62]) {
            const w = 12, l0 = A0 + 14, l1 = A1 - 14;
            for (let u = l0; u < l1; u += 4) {
              cara(sol, [E(u, vc - w, H + 1.2), E(u + 4, vc - w, H + 1.2), E(u + 4, vc, H + 5.5), E(u, vc, H + 5.5)], cVidC, [0, 1, 0]);
              cara(sol, [E(u, vc + w, H + 1.2), E(u + 4, vc + w, H + 1.2), E(u + 4, vc, H + 5.5), E(u, vc, H + 5.5)], cVidC.clone().multiplyScalar(0.88), [0, 1, 0]);
              tu(u, vc - w, H + 1.25, u, vc, H + 5.55, 0.1, 4, cAcero); tu(u, vc + w, H + 1.25, u, vc, H + 5.55, 0.1, 4, cAcero);
            }
            for (const x of [l0, l1]) cara(sol, [E(x, vc - w, H + 1.2), E(x, vc + w, H + 1.2), E(x, vc, H + 5.5), E(x, vc, H + 5.5)], cVidC, null);
            tu(l0, vc, H + 5.6, l1, vc, H + 5.6, 0.16, 6, cAcero);
          }
          for (let k = 0; k < 6; k++) { const v = 14 + k * 5.5; for (let u = A0 + 10; u < A1 - 10; u += 7) caja(u, u + 4, v, v + 2, H + 1.2, H + 1.7, cVidC, { tope: cVidC }); }
          for (let i = 0; i < 5; i++) caja(A0 + 6 + 12 * i, A0 + 10 + 12 * i, B1 - 14, B1 - 8, H + 1.2, H + 3.2, cMetal);
          // el acceso de la ampliación hacia el parque: un portal de doble altura
          caja(-72, -48, B0 - 5, B0 - 0.6, 2 * H_AM - 0.4, 2 * H_AM + 0.4, cPanel, { fondo: true });
          for (const u of [-71, -49]) cil(u, B0 - 4.4, 0.3, 0.1, 2 * H_AM - 0.4, cAcero, 12);
        });

        // ================= los 4 SÓTANOS (bajo la ampliación; la fase «subsuelo» levanta la ampliación y los deja ver en corte)
        grupo(G.sot, () => {
          const u0 = A0 + 1, u1 = A1 - 1, v0 = B0 + 1, v1 = B1 - 1, dz = -LIFT;
          for (let k = 0; k < N_SO; k++) {
            const h = dz + k * H_SO;
            caja(u0, u1, v0, v1, h - 0.4, h, cConc, { tope: cAsf.clone().multiplyScalar(1.15), fondo: true });
            for (let u = u0 + 4; u < u1 - 2; u += 2.6) for (const vf of [v0 + 12, v0 + 40, v0 + 68, v0 + 96, v0 + 124, v0 + 152]) if (vf < v1 - 4) piso(u - 0.06, u + 0.06, vf - 2.5, vf + 2.5, h + 0.02, cRaya);
            for (let u = u0 + 6; u < u1 - 3; u += 9.5) for (let v = v0 + 6; v < v1 - 3; v += 9.3) caja(u - 0.35, u + 0.35, v - 0.35, v + 0.35, h, h + H_SO - 0.4, cConc);
            luz(() => { for (let v = v0 + 8; v < v1 - 4; v += 14) cara(sol, [E(u0 + 3, v, h + H_SO - 0.45), E(u1 - 3, v, h + H_SO - 0.45), E(u1 - 3, v + 0.5, h + H_SO - 0.45), E(u0 + 3, v + 0.5, h + H_SO - 0.45)], cLuz.clone().multiplyScalar(0.8), [0, -1, 0]); });
            // la rampa entre niveles, junto al muro del fondo
            cara(sol, [E(u0 + 2, v1 - 16, h), E(u0 + 8, v1 - 16, h), E(u0 + 8, v1 - 2, h + H_SO - 0.4), E(u0 + 2, v1 - 2, h + H_SO - 0.4)], cAsf, [0, 1, 0]);
          }
          caja(u0, u1, v0, v1, -0.4, 0.05, cConc, { tope: cConc, fondo: true });
          // muros del corte: el fondo y los costados (el frente, abierto)
          caja(u0 - 0.6, u0, v0, v1, dz - 0.4, 0.05, cConcO); caja(u1, u1 + 0.6, v0, v1, dz - 0.4, 0.05, cConcO); caja(u0, u1, v1, v1 + 0.6, dz - 0.4, 0.05, cConcO);
          for (let k = 0; k <= N_SO; k++) caja(u0, u1, v0 - 0.15, v0 + 0.1, dz + k * H_SO - 0.4, dz + k * H_SO, cPiedraC);
        });

        // ================= la OBRA (grupo obra): vallas, fosa, tablestacas, pilas, caseta, mástiles de las grúas
        const GR = [[-66, 20, 46], [-40, 92, 40]];
        grupo(G.obra, () => {
          piso(A0 + 1, A1 - 1, B0 + 1, B1 - 1, 0.22, cFosa);
          for (let k = 0; k < 18; k++) { const u = A0 + 4 + (A1 - A0 - 8) * hz(k, 41), v = B0 + 4 + (B1 - B0 - 8) * hz(k, 42);
            piso(u, u + 3 + 4 * hz(k, 43), v, v + 2 + 3 * hz(k, 44), 0.24, cFosa.clone().multiplyScalar(0.85 + 0.25 * hz(k, 45))); }
          for (const [a, b, c, d] of [[A0, B0, A1, B0], [A1, B0, A1, B1], [A1, B1, A0, B1], [A0, B1, A0, B0]]) {
            const L = Math.hypot(c - a, d - b), n = Math.round(L / 2.4);
            for (let k = 0; k < n; k += 2) { const q = k / n, q2 = (k + 1) / n;
              cara(sol, [E(a + (c - a) * q, b + (d - b) * q, 0.1), E(a + (c - a) * q2, b + (d - b) * q2, 0.1), E(a + (c - a) * q2, b + (d - b) * q2, 1.1), E(a + (c - a) * q, b + (d - b) * q, 1.1)], cMetal.clone().multiplyScalar(0.85), [0, 0, 0]); }
            for (let k = 0; k <= Math.round(L / 3); k++) { const q = k / Math.round(L / 3); cil(a + (c - a) * q, b + (d - b) * q, 0.05, 1.1, 2.1, cRaya, 5); }
            tu(a, b, 2.0, c, d, 2.0, 0.05, 4, cRaya); tu(a, b, 1.55, c, d, 1.55, 0.05, 4, cValla);
          }
          // vallas de lámina del predio (frente y costado del parque)
          const valla = (a, b, c, d) => { const L = Math.hypot(c - a, d - b), n = Math.max(1, Math.round(L / 2.5));
            for (let k = 0; k < n; k++) { const q = k / n, q2 = (k + 1) / n;
              cara(sol, [E(a + (c - a) * q, b + (d - b) * q, 0.1), E(a + (c - a) * q2, b + (d - b) * q2, 0.1), E(a + (c - a) * q2, b + (d - b) * q2, 2.4), E(a + (c - a) * q, b + (d - b) * q, 2.4)], cValla.clone().multiplyScalar(0.92 + 0.1 * hz(k + a, 46)), [0, 0, 0]);
              cil(a + (c - a) * q, b + (d - b) * q, 0.05, 0.1, 2.5, cMetal, 5); } };
          valla(LOTE[0] + 1, LOTE[2] + 6, -22, LOTE[2] + 6); valla(LOTE[0] + 1, LOTE[2] + 6, LOTE[0] + 1, LOTE[3] - 1);
          // pilas de varillas, tarimas de block, caseta
          for (let k = 0; k < 4; k++) { const u = -120 + 4 * k, v = -60;
            caja(u, u + 3, v, v + 2.4, 0.1, 0.25, cMadera); for (let j = 0; j < 4; j++) caja(u + 0.1, u + 2.9, v + 0.1, v + 2.3, 0.25 + j * 0.25, 0.45 + j * 0.25, cConc.clone().multiplyScalar(0.9 + 0.06 * (j % 2))); }
          for (let k = 0; k < 18; k++) { const v = -30 + (k % 9) * 0.3, h = 0.3 + Math.floor(k / 9) * 0.12; tu(-122, v, h, -110, v, h, 0.05, 4, lin(COL.tierra_alta).lerp(tonos.asfalto, 0.45)); }
          caja(-124, -112, 0, 6, 0.4, 3.1, cPanel, { tope: cPanel.clone().multiplyScalar(0.85), fondo: true });
          luz(() => { for (const v of [1.5, 4.5]) panel("e", -111.9, v - 1, v + 0.4, 1.5, 2.5, cVent); });
          // los mástiles de las grúas torre (la torre fija; la pluma gira aparte)
          for (const [u, v, H] of GR) {
            caja(u - 3, u + 3, v - 3, v + 3, 0.1, 1.2, cConc);
            for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) tu(u + a * 0.9, v + b * 0.9, 1.2, u + a * 0.9, v + b * 0.9, H, 0.09, 4, cGrua);
            for (let h = 1.2; h < H - 1; h += 1.8) for (const [a, b, c, d] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]])
              tu(u + a * 0.9, v + b * 0.9, h, u + c * 0.9, v + d * 0.9, h + 1.8, 0.04, 3, cGrua);
          }
        });

        // ================= el PARQUE (grupo park)
        grupo(G.park, () => {
          for (const [u0, u1, v0, v1] of PQ) piso(u0, u1, v0, v1, 0.22, cPasto);
          // senderos
          const sendero = (pts, w) => { for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = pts[i], [c, d] = pts[i + 1], L = Math.hypot(c - a, d - b) || 1, nu = -(d - b) / L * w / 2, nv = (c - a) / L * w / 2;
            cara(sol, [E(a + nu, b + nv, 0.27), E(c + nu, d + nv, 0.27), E(c - nu, d - nv, 0.27), E(a - nu, b - nv, 0.27)], cPlaza, [0, 1, 0]); disco(c, d, w / 2, 0.27, cPlaza, 10); } };
          sendero([[-28, -112], [-50, -104], [-62, -96], [-80, -92], [-100, -96], [-114, -84], [-114, -50], [-113, -20], [-114, 30]], 3.2);
          sendero([[-62, -96], [-60, -78], [-60, -74]], 3.2);
          sendero([[-120, -116], [-100, -112], [-86, -104]], 2.4);
          // la fuente: pila redonda con su borde, el agua y las boquillas (los chorros son otra malla)
          const [fu, fv, fr] = FUENTE;
          disco(fu, fv, fr + 2.5, 0.28, cPlaza.clone().multiplyScalar(1.05), 28);
          cil(fu, fv, fr, 0.2, 0.75, cPiedraC, 28, null);
          disco(fu, fv, fr - 0.1, 0.55, cAgua, 28);
          for (let k = 0; k < 28; k++) { const a = TAU * k / 28, b = TAU * (k + 1) / 28;
            cara(sol, [E(fu + fr * Math.cos(a), fv + fr * Math.sin(a), 0.75), E(fu + fr * Math.cos(b), fv + fr * Math.sin(b), 0.75), E(fu + (fr + 0.5) * Math.cos(b), fv + (fr + 0.5) * Math.sin(b), 0.75), E(fu + (fr + 0.5) * Math.cos(a), fv + (fr + 0.5) * Math.sin(a), 0.75)], cPiedraC, [0, 1, 0]); }
          cil(fu, fv, fr + 0.5, 0.2, 0.75, cPiedraO, 28, null);
          // los juegos: piso blando, resbaladero, columpios, sube y baja
          const [j0, j1, k0, k1] = JUEGOS;
          piso(j0, j1, k0, k1, 0.3, cBlando);
          caja(j0 + 2, j0 + 5, k0 + 2, k0 + 5, 0.3, 2.6, cJuego, { tope: cJuego2 });
          for (const [a, b] of [[j0 + 2, k0 + 2], [j0 + 5, k0 + 2], [j0 + 2, k0 + 5], [j0 + 5, k0 + 5]]) cil(a, b, 0.09, 2.6, 4.2, cJuego, 6);
          cara(sol, [E(j0 + 5, k0 + 2.8, 2.6), E(j0 + 5, k0 + 4.2, 2.6), E(j0 + 10, k0 + 4.2, 0.4), E(j0 + 10, k0 + 2.8, 0.4)], cJuego2, [0, 1, 0]);
          for (const u of [j1 - 7, j1 - 1.5]) for (const s of [-1, 1]) tu(u, k1 - 4 + s * 1.2, 0.3, u, k1 - 4, 3.0, 0.07, 6, cJuego);
          tu(j1 - 7, k1 - 4, 3.0, j1 - 1.5, k1 - 4, 3.0, 0.08, 6, cJuego);
          for (const u of [j1 - 5.5, j1 - 3]) { tu(u, k1 - 4, 3.0, u, k1 - 4, 1.0, 0.025, 3, cMetal); caja(u - 0.35, u + 0.35, k1 - 4.15, k1 - 3.85, 0.95, 1.05, cJuego2); }
          caja(j0 + 2, j0 + 8, k1 - 2.2, k1 - 1.8, 0.75, 0.95, cJuego2); cil(j0 + 5, k1 - 2, 0.2, 0.3, 0.75, cJuego, 8);
          // el pet park: cerca baja y su piso
          const [p0, p1, q0, q1] = PET;
          piso(p0, p1, q0, q1, 0.25, cPasto2);
          for (const [a, b, c, d] of [[p0, q0, p1, q0], [p1, q0, p1, q1], [p1, q1, p0, q1], [p0, q1, p0, q0]]) {
            const L = Math.hypot(c - a, d - b), n = Math.round(L / 2);
            for (let k = 0; k <= n; k++) { const q = k / n; cil(a + (c - a) * q, b + (d - b) * q, 0.05, 0.2, 1.2, cMetal, 5); }
            tu(a, b, 1.15, c, d, 1.15, 0.04, 4, cMetal); tu(a, b, 0.6, c, d, 0.6, 0.03, 3, cMetal);
          }
          // los fire pits: cazo redondo de piedra y bancas alrededor
          for (const [u, v] of FIRE) {
            disco(u, v, 5.2, 0.28, cPlaza.clone().multiplyScalar(0.95), 22);
            cil(u, v, 1.2, 0.28, 0.75, cPiedraO, 18, cOsc);
            for (let k = 0; k < 4; k++) { const a = TAU * k / 4 + 0.4, bu = u + 3.6 * Math.cos(a), bv = v + 3.6 * Math.sin(a);
              const tu_ = -Math.sin(a), tv_ = Math.cos(a);
              cara(sol, [E(bu - tu_ * 1.2, bv - tv_ * 1.2, 0.5), E(bu + tu_ * 1.2, bv + tv_ * 1.2, 0.5), E(bu + tu_ * 1.2 + Math.cos(a) * 0.5, bv + tv_ * 1.2 + Math.sin(a) * 0.5, 0.5), E(bu - tu_ * 1.2 + Math.cos(a) * 0.5, bv - tv_ * 1.2 + Math.sin(a) * 0.5, 0.5)], cMadera, [0, 1, 0]);
              cil(bu, bv, 0.12, 0.28, 0.5, cMadera, 6); }
            LUCES.push([u, v, 1.0, 0.9, 3, G.park]);
          }
          // bancas y faroles del parque
          for (const [u, v] of [[-44, -100], [-78, -98], [-96, -90], [-108, -60], [-108, -10], [-108, 20], [-30, -84]]) caja(u - 1.1, u + 1.1, v - 0.3, v + 0.3, 0.3, 0.75, cMadera);
          for (const [u, v] of [[-36, -96], [-70, -86], [-92, -106], [-112, -70], [-111, -30], [-112, 10], [-52, -110]]) {
            cil(u, v, 0.07, 0.25, 4.2, cMetal, 8); cil(u, v, 0.3, 4.2, 4.6, cOsc, 10); LUCES.push([u, v, 4.3, 0.7, 0, G.park]); CHARCOS.push([u, v, 6.5, G.park]); }
        });
        malla.marcarGrupo(sol, sol.pos.length / 3, 0);

        // ================= el ENTORNO (entorno "zona10"): la ciudad densa alrededor del lote (ilustración genérica): la
        // avenida del frente (sin nombre: dos calzadas con camellón, rayas, paso de cebra, faroles), calles de 14 m en
        // cuadrícula, manzanas llenas de edificios (torres de 8–20 niveles, algunos de 4–7, uno que otro jardín) que siguen
        // el suelo del mundo, árboles en las aceras y tráfico. De noche, parte de las ventanas de las torres se encienden,
        // más tenues que el vidrio del mall.
        const ENT = { carros: [], arboles: [], carriles: [], zs: null, mesh: null };
        if (p.entorno === "zona10") {
          const R = Math.max(200, Math.min(900, +p.entorno_radio_m || 450)), ent = malla.nueva();
          const zs = (u, v) => { const [x, y] = W(u, v), a = ctx.altura(x, y), b = ctx.sueloVisto ? ctx.sueloVisto(x, y) : a; return Math.max(a, isFinite(b) ? b : a); };
          const EA = (u, v, z) => { const [x, y] = W(u, v); return [x, z, -y]; };
          ENT.zs = zs;
          const dentroLote = (u, v) => u > LOTE[0] - 0.5 && u < LOTE[1] + 0.5 && v > LOTE[2] - 0.5 && v < LOTE[3] + 0.5;
          const cuerda = (c) => Math.sqrt(Math.max(0, R * R - c * c));
          // los tonos del entorno
          const cAsfE = cAsf.clone().multiplyScalar(oscuro ? 0.85 : 0.62), cAceraE = cAcera.clone().multiplyScalar(oscuro ? 1.0 : 1.06);
          // con `realce_mall` los cuerpos del entorno se enfrían (gris neutro, menos contraste) y ninguno lleva la piedra cálida
          // del mall; sin él, los tonos de siempre
          const RM = Math.max(0, Math.min(1, p.realce_mall == null ? 0 : +p.realce_mall));
          const gris = tonos.pavimento.clone().lerp(tonos.linea, 0.35).lerp(tonos.agua, 0.1), neutro = (c) => c.clone().lerp(gris, 0.7 * RM).multiplyScalar(1 - 0.1 * RM), cTechoE = neutro(cTecho);
          const cuerpos = [cConc.clone().multiplyScalar(1.05), cPanel.clone(), RM > 0 ? cConc.clone().lerp(tonos.muro, 0.3) : cPiedraC.clone().multiplyScalar(0.95), cConc.clone().lerp(tonos.arena, 0.3 * (1 - RM)), cPanel.clone().lerp(tonos.secundario, 0.12)].map(neutro);
          // el corredor de vista: con `realce_mall`, lo que está frente a la fachada (al otro lado de la avenida) no sube más
          // que la visual de una cámara de cerca (elevación ≥ 20°) al borde de la plaza del frente: la fachada no queda tapada
          const tope = (pu0, pu1, pv1, sb) => { if (RM <= 0 || pv1 > -122 || pu1 < -60 || pu0 > 180) return 1e9;
            return Math.tan(20 * Math.PI / 180) * (-122 - (pv1 - sb)) - 1.0; };
          const cVidT = cVid.clone().multiplyScalar(1.15), cVidT2 = cVid.clone().lerp(tonos.linea, 0.3);
          const cLuzT = cLuz.clone().lerp(tonos.muro, 0.35).multiplyScalar(0.62);
          // un suelo que sigue el relieve (celdas de ≤ paso m)
          const suelo = (u0, u1, v0, v1, lev, col, paso) => {
            const nu = Math.max(1, Math.ceil((u1 - u0) / paso)), nv = Math.max(1, Math.ceil((v1 - v0) / paso)), Z = [];
            for (let i = 0; i <= nu; i++) { Z.push([]); for (let j = 0; j <= nv; j++) Z[i].push(zs(u0 + (u1 - u0) * i / nu, v0 + (v1 - v0) * j / nv) + lev); }
            for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
              const a = u0 + (u1 - u0) * i / nu, b = u0 + (u1 - u0) * (i + 1) / nu, c = v0 + (v1 - v0) * j / nv, d = v0 + (v1 - v0) * (j + 1) / nv;
              cara(ent, [EA(a, c, Z[i][j]), EA(b, c, Z[i + 1][j]), EA(b, d, Z[i + 1][j + 1]), EA(a, d, Z[i][j + 1])], col, [0, 1, 0]);
            }
          };
          const cajaA = (u0, u1, v0, v1, z0, z1, col, tope) => {
            cara(ent, [EA(u0, v0, z1), EA(u1, v0, z1), EA(u1, v1, z1), EA(u0, v1, z1)], tope || col, [0, 1, 0]);
            cara(ent, [EA(u0, v0, z0), EA(u1, v0, z0), EA(u1, v0, z1), EA(u0, v0, z1)], col, fuera(0, -1));
            cara(ent, [EA(u0, v1, z0), EA(u1, v1, z0), EA(u1, v1, z1), EA(u0, v1, z1)], col, fuera(0, 1));
            cara(ent, [EA(u0, v0, z0), EA(u0, v1, z0), EA(u0, v1, z1), EA(u0, v0, z1)], col, fuera(-1, 0));
            cara(ent, [EA(u1, v0, z0), EA(u1, v1, z0), EA(u1, v1, z1), EA(u1, v0, z1)], col, fuera(1, 0));
          };
          const lucesE = (fn, v) => { const d = ent.pos.length / 3; fn(); if (noche) malla.marcarLuz(ent, d, v); };
          // ---- la cuadrícula: calles a lo largo de v (intervalos en u) y a lo largo de u (intervalos en v)
          const CU = [[-142, -128], [120, 134]], CV = [[118, 132]], AV = [-150, -122], BU = [[-128, 120]], BV = [];
          for (let x = -142; x - 84 > -R; x -= 98) { BU.push([x - 84, x]); if (x - 98 > -R) CU.push([x - 98, x - 84]); }
          for (let x = 134; x + 84 < R; x += 98) { BU.push([x, x + 84]); if (x + 98 < R) CU.push([x + 84, x + 98]); }
          for (let y = 132; y + 84 < R; y += 98) { BV.push([y, y + 84]); if (y + 98 < R) CV.push([y + 84, y + 98]); }
          for (let y = -150; y - 84 > -R; y -= 98) { BV.push([y - 84, y]); if (y - 98 > -R) CV.push([y - 98, y - 84]); }
          BV.push([-122, 118]);
          const enCalle = (u, v) => CU.some(([a, b]) => u > a - 0.5 && u < b + 0.5) || CV.some(([a, b]) => v > a - 0.5 && v < b + 0.5) || (v > AV[0] - 0.5 && v < AV[1] + 0.5);
          // el asfalto: cada calle es una banda que sigue el suelo, cortada por el círculo
          for (const [a, b] of CU) { const L = cuerda((a + b) / 2) - 2; if (L > 20) suelo(a, b, -L, L, 0.3, cAsfE, 10); }
          for (const [a, b] of CV) { const L = cuerda((a + b) / 2) - 2; if (L > 20) suelo(-L, L, a, b, 0.32, cAsfE, 10); }
          const LA = cuerda(-136) - 2;
          suelo(-LA, LA, AV[0], AV[1], 0.34, cAsfE.clone().multiplyScalar(0.97), 8);
          // el camellón de la avenida (bordillo y prado), las rayas de los carriles y el paso de cebra (frente a la calle del costado)
          for (let u = -LA; u < LA; u += 12) {
            const u2 = Math.min(LA, u + 12); if (u2 > CU[0][0] - 1 && u < CU[0][1] + 1) continue;
            const z0 = Math.min(zs(u, -136), zs(u2, -136));
            cajaA(u, u2, -137.5, -134.5, z0 + 0.2, Math.max(zs(u, -136), zs(u2, -136)) + 0.55, cConc, cPasto);
          }
          for (const vr of [-126.2, -130.3, -141.7, -145.8]) for (let u = -LA + 2; u < LA - 4; u += 9) {
            if (u > CU[0][0] - 9 && u < CU[0][1] + 2) continue;
            cara(ent, [EA(u, vr - 0.08, zs(u, vr) + 0.4), EA(u + 3, vr - 0.08, zs(u + 3, vr) + 0.4), EA(u + 3, vr + 0.08, zs(u + 3, vr) + 0.4), EA(u, vr + 0.08, zs(u, vr) + 0.4)], cRaya, [0, 1, 0]);
          }
          for (let v = AV[0] + 0.8; v < AV[1] - 0.6; v += 1.2) { const u0 = CU[0][0] + 2, u1 = CU[0][1] - 2;
            cara(ent, [EA(u0, v, zs(u0, v) + 0.42), EA(u1, v, zs(u1, v) + 0.42), EA(u1, v + 0.6, zs(u1, v) + 0.42), EA(u0, v + 0.6, zs(u0, v) + 0.42)], cRaya, [0, 1, 0]); }
          // los faroles de la avenida (en la acera de enfrente, con su brazo hacia el asfalto)
          for (let u = -LA + 10; u < LA - 6; u += 30) {
            if (u > CU[0][0] - 3 && u < CU[0][1] + 3) continue;
            const z = zs(u, -151.4);
            tubo(ent, EA(u, -151.4, z), EA(u, -151.4, z + 9), 0.12, 8, cMetal, null); tubo(ent, EA(u, -151.4, z + 8.8), EA(u, -149, z + 9.2), 0.06, 5, cMetal, null);
            lucesE(() => cajaA(u - 0.4, u + 0.4, -149.4, -148.6, z + 8.9, z + 9.25, noche ? cLuz : cOsc), 1);
            LUCES.push([u, -149, z - base + 8.8, 0.75, 0, 0]);
          }
          // ---- las manzanas: parcelas con su acera y su edificio
          const filaFrente = (b0, b1) => b0 >= -234 - 1 && b1 <= -150 + 1;
          let ne = 0;
          for (const [a0, a1] of BU) for (const [b0, b1] of BV) {
            if (a0 >= -128 - 1 && a1 <= 120 + 1 && b0 >= -122 - 1 && b1 <= 118 + 1) continue;     // el lote
            const nu = Math.max(1, Math.round((a1 - a0) / 42)), nv = Math.max(1, Math.round((b1 - b0) / 42));
            for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
              const pu0 = a0 + (a1 - a0) * i / nu, pu1 = a0 + (a1 - a0) * (i + 1) / nu, pv0 = b0 + (b1 - b0) * j / nv, pv1 = b0 + (b1 - b0) * (j + 1) / nv;
              const cu = (pu0 + pu1) / 2, cv = (pv0 + pv1) / 2, dist = Math.hypot(cu, cv);
              if (dist > R - 8) continue;
              const id = ne++, h1 = hz(id, 201), lejos = dist > 0.62 * R, frente = filaFrente(pv0, pv1);
              suelo(pu0, pu1, pv0, pv1, 0.55, cAceraE.clone().multiplyScalar(0.94 + 0.08 * hz(id, 202)), 15);
              if (h1 < 0.09 && !frente) {     // un jardín con árboles
                suelo(pu0 + 4, pu1 - 4, pv0 + 4, pv1 - 4, 0.68, cPasto, 15);
                for (let k = 0; k < 4; k++) ENT.arboles.push([pu0 + 8 + (pu1 - pu0 - 16) * hz(id + k, 203), pv0 + 8 + (pv1 - pv0 - 16) * hz(id + k, 204), 0.68, 0.8 + 0.35 * hz(id + k, 205)]);
                continue;
              }
              let torre = h1 >= 0.34 || frente;
              let nf = torre ? (frente ? 8 + Math.floor(hz(id, 206) * 4) : 8 + Math.floor(hz(id, 206) * 13)) : 4 + Math.floor(hz(id, 206) * 4);
              let hp = torre ? 3.4 : 3.2;
              const sb = 3 + 2.5 * hz(id, 207), hmax = tope(pu0, pu1, pv1, sb);
              let sinPodio = false;
              if (nf * hp + 3 > hmax) { nf = Math.floor(hmax / 3.2); hp = 3.2; torre = nf >= 8; sinPodio = true;
                if (nf < 2) {     // una plaza con árboles en vez de un edificio que tape
                  suelo(pu0 + 4, pu1 - 4, pv0 + 4, pv1 - 4, 0.68, cPasto, 15);
                  for (let k = 0; k < 4; k++) ENT.arboles.push([pu0 + 8 + (pu1 - pu0 - 16) * hz(id + k, 203), pv0 + 8 + (pv1 - pv0 - 16) * hz(id + k, 204), 0.68, 0.7 + 0.25 * hz(id + k, 205)]);
                  continue; } }
              let u0 = pu0 + sb, u1 = pu1 - sb, v0 = pv0 + sb, v1 = pv1 - sb;
              let zb = -1e9, zm = 1e9;
              for (const [uu, vv] of [[u0, v0], [u1, v0], [u1, v1], [u0, v1], [cu, cv]]) { const z = zs(uu, vv); zb = Math.max(zb, z); zm = Math.min(zm, z); }
              zb += 0.55;
              const cuerpo = cuerpos[Math.floor(hz(id, 208) * cuerpos.length) % cuerpos.length], vidrio = torre && hz(id, 209) < 0.4;
              let z0 = zb;
              cajaA(u0 - 0.3, u1 + 0.3, v0 - 0.3, v1 + 0.3, zm - 0.6, zb + 0.5, cConcO);       // el zócalo hasta el suelo más bajo
              z0 = zb + 0.5;
              // el podio (2 niveles, la manzana casi entera) y la torre más angosta encima
              if (torre && !sinPodio && (u1 - u0) > 30 && hz(id, 210) < 0.55) {
                const hpd = 4.6;
                cajaA(u0, u1, v0, v1, z0, z0 + 2 * hpd, cuerpo.clone().multiplyScalar(0.92), cTechoE);
                lucesE(() => { for (let f = 0; f < 2; f++) for (const [lado, c, A, B] of [["s", v0, u0, u1], ["n", v1, u0, u1], ["o", u0, v0, v1], ["e", u1, v0, v1]]) {
                  const nseg = Math.max(1, Math.round((B - A) / 6));
                  for (let q = 0; q < nseg; q++) { const s0 = A + (B - A) * q / nseg + 0.5, s1 = A + (B - A) * (q + 1) / nseg - 0.5, za = z0 + f * hpd + 0.6, zb2 = z0 + (f + 1) * hpd - 0.8;
                    const on = noche && hz(id * 31 + f * 7 + q, 211) < 0.45, col = noche ? (on ? cLuzT : cVidT2) : cVidT.clone().multiplyScalar(0.95);
                    const off = 0.08, Q = lado === "s" ? [[s0, c - off], [s1, c - off]] : lado === "n" ? [[s0, c + off], [s1, c + off]] : lado === "o" ? [[c - off, s0], [c - off, s1]] : [[c + off, s0], [c + off, s1]];
                    const d = ent.pos.length / 3;
                    cara(ent, [EA(Q[0][0], Q[0][1], za), EA(Q[1][0], Q[1][1], za), EA(Q[1][0], Q[1][1], zb2), EA(Q[0][0], Q[0][1], zb2)], col, { s: fuera(0, -1), n: fuera(0, 1), o: fuera(-1, 0), e: fuera(1, 0) }[lado]);
                    if (noche) malla.marcarLuz(ent, d, on ? 0.55 : 0); } } }, 0);
                z0 += 2 * hpd;
                const ku = (u1 - u0) * (0.18 + 0.1 * hz(id, 212)), kv = (v1 - v0) * (0.18 + 0.1 * hz(id, 213));
                u0 += ku; u1 -= ku; v0 += kv; v1 -= kv; nf = Math.max(6, nf - 2);
              }
              const zt = z0 + nf * hp;
              cajaA(u0, u1, v0, v1, z0, zt, vidrio ? cVidT2.clone().multiplyScalar(0.9) : cuerpo, cTechoE);
              // las filas de ventanas: una por piso, en paños; de noche, unas encendidas (tenues) y otras no
              const caras = [["s", v0, u0, u1], ["n", v1, u0, u1], ["o", u0, v0, v1], ["e", u1, v0, v1]];
              for (let f = 0; f < nf; f++) for (const [lado, c, A, B] of caras) {
                const nseg = lejos ? 1 : Math.max(1, Math.round((B - A) / 9));
                for (let q = 0; q < nseg; q++) {
                  const s0 = A + (B - A) * q / nseg + 0.7, s1 = A + (B - A) * (q + 1) / nseg - 0.7;
                  const za = z0 + f * hp + (vidrio ? 0.35 : 0.85), zb2 = z0 + (f + 1) * hp - (vidrio ? 0.3 : 0.55);
                  const on = noche && hz(id * 131 + f * 17 + q * 5 + lado.charCodeAt(0), 214) < (f === 0 ? 0.6 : 0.34);
                  const col = noche ? (on ? cLuzT.clone().multiplyScalar(0.8 + 0.4 * hz(id + f, 215)) : cVidT2) : (vidrio ? cVidT : cVidT2).clone().multiplyScalar(0.9 + 0.15 * hz(id * 7 + f + q, 216));
                  const off = 0.08, Q = lado === "s" ? [[s0, c - off], [s1, c - off]] : lado === "n" ? [[s0, c + off], [s1, c + off]] : lado === "o" ? [[c - off, s0], [c - off, s1]] : [[c + off, s0], [c + off, s1]];
                  const d = ent.pos.length / 3;
                  cara(ent, [EA(Q[0][0], Q[0][1], za), EA(Q[1][0], Q[1][1], za), EA(Q[1][0], Q[1][1], zb2), EA(Q[0][0], Q[0][1], zb2)], col, { s: fuera(0, -1), n: fuera(0, 1), o: fuera(-1, 0), e: fuera(1, 0) }[lado]);
                  if (on) malla.marcarLuz(ent, d, 0.55);
                }
              }
              // aristas (pilastras en las esquinas), la corona y el pretil, y los equipos del techo
              for (const [uu, vv] of [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]) cajaA(uu - 0.45, uu + 0.45, vv - 0.45, vv + 0.45, z0, zt + 0.4, cuerpo.clone().multiplyScalar(1.06));
              cajaA(u0 - 0.35, u1 + 0.35, v0 - 0.35, v0 + 0.25, zt, zt + 1.1, cuerpo.clone().multiplyScalar(1.08));
              cajaA(u0 - 0.35, u1 + 0.35, v1 - 0.25, v1 + 0.35, zt, zt + 1.1, cuerpo.clone().multiplyScalar(1.08));
              cajaA(u0 - 0.35, u0 + 0.25, v0, v1, zt, zt + 1.1, cuerpo.clone().multiplyScalar(1.08));
              cajaA(u1 - 0.25, u1 + 0.35, v0, v1, zt, zt + 1.1, cuerpo.clone().multiplyScalar(1.08));
              if (torre) { const mu = (u0 + u1) / 2, mv = (v0 + v1) / 2, a = Math.min(7, (u1 - u0) * 0.28), b = Math.min(6, (v1 - v0) * 0.28);
                cajaA(mu - a, mu + a, mv - b, mv + b, zt, zt + 3.2 + 1.5 * hz(id, 217), cMetal, cMetal.clone().multiplyScalar(1.1));
                if (hz(id, 218) < 0.35) { cajaA(u0 + 2, u0 + 5, v0 + 2, v0 + 5, zt, zt + 1.6, cMetal); LUCES.push([u0 + 3.5, v0 + 3.5, zt - base + 2.2, 0.5, 2, 0]); } }
              // los árboles de su acera (los lados que dan a una calle)
              for (const [lado, c, A, B] of [["s", pv0 + 2.2, pu0, pu1], ["n", pv1 - 2.2, pu0, pu1], ["o", pu0 + 2.2, pv0, pv1], ["e", pu1 - 2.2, pv0, pv1]]) {
                const fuera_ = lado === "s" ? [cu, pv0 - 5] : lado === "n" ? [cu, pv1 + 5] : lado === "o" ? [pu0 - 5, cv] : [pu1 + 5, cv];
                if (!enCalle(fuera_[0], fuera_[1])) continue;
                for (let s = A + 5; s < B - 4; s += 13) { const [tu_, tv_] = lado === "s" || lado === "n" ? [s, c] : [c, s];
                  if (Math.hypot(tu_, tv_) < R - 6 && hz(id * 17 + Math.round(s), 219) < 0.8) ENT.arboles.push([tu_, tv_, 0.55, 0.62 + 0.3 * hz(id + Math.round(s), 220)]); }
              }
            }
          }
          if (ent.luz) malla.marcarLuz(ent, ent.pos.length / 3, 0);
          const matE = malla.material({ luz: noche, desfase: 1 });
          ENT.mesh = malla.poner(ent, matE, 3);
          // ---- los carriles del tráfico (genérico, sin sentido afirmado de la avenida real)
          const vel0 = 6.5;
          for (const vc of [-124.2, -128.3, -132.4]) ENT.carriles.push({ eje: "u", c: vc, d: 1, a: -LA + 4, b: LA - 4, w: 3 });
          for (const vc of [-139.6, -143.7, -147.8]) ENT.carriles.push({ eje: "u", c: vc, d: -1, a: -LA + 4, b: LA - 4, w: 3 });
          for (const [a, b] of CV) { const L = cuerda((a + b) / 2) - 6; if (L > 30) { ENT.carriles.push({ eje: "u", c: (a + b) / 2 - 1.8, d: 1, a: -L, b: L, w: 1 }); ENT.carriles.push({ eje: "u", c: (a + b) / 2 + 1.8, d: -1, a: -L, b: L, w: 1 }); } }
          for (const [a, b] of CU) { const L = cuerda((a + b) / 2) - 6; if (L > 30) { ENT.carriles.push({ eje: "v", c: (a + b) / 2 + 1.8, d: 1, a: -L, b: L, w: 1 }); ENT.carriles.push({ eje: "v", c: (a + b) / 2 - 1.8, d: -1, a: -L, b: L, w: 1 }); } }
          const NT = Math.max(0, Math.min(120, p.trafico | 0)), pesoT = ENT.carriles.reduce((s_, c) => s_ + c.w, 0);
          const cuenta = ENT.carriles.map((c) => Math.floor(NT * c.w / pesoT));
          let resto = NT - cuenta.reduce((s_, x) => s_ + x, 0);
          for (let i = 0; resto > 0; i = (i + 1) % cuenta.length, resto--) cuenta[i]++;
          ENT.carriles.forEach((c, i) => { c.v = vel0 * (0.8 + 0.4 * hz(i, 221)); for (let j = 0; j < cuenta[i]; j++) ENT.carros.push([i, (j + 0.35 * hz(i * 13 + j, 222)) / cuenta[i]]); });
        }

        // ================= las mallas: la fija (con grupos y luz) y los chorros de la fuente
        const matS = malla.material({ grupos: NG, luz: noche, desfase: 1 });
        const mS = malla.poner(sol, matS, 3);
        const NJ = 13, jet = malla.nueva(), HJ = 4.2;
        for (let j = 0; j < NJ; j++) {
          const d0 = jet.pos.length / 3, [fu, fv, fr] = FUENTE, a = TAU * j / (NJ - 1), R = j === NJ - 1 ? 0 : fr * 0.62;
          tubo(jet, E(fu + R * Math.cos(a), fv + R * Math.sin(a), 0.5), E(fu + R * Math.cos(a), fv + R * Math.sin(a), 0.5 + (j === NJ - 1 ? 1.6 : 1) * HJ), j === NJ - 1 ? 0.28 : 0.14, 8, cChorro, cChorro);
          malla.marcarGrupo(jet, d0, j + 1);
        }
        const matJ = malla.material({ grupos: NJ, desfase: 2 });
        malla.poner(jet, matJ, 4);

        // ================= las grúas: la parte que gira (pluma, contrapluma, cabina, carro y gancho)
        const cGancho = tonos.mal.clone().lerp(tonos.medio, 0.4);
        const gruas = GR.map(([gu, gv, H], i) => {
          const a = malla.nueva(), L = 42, C = 12;
          const B = (acc, x0, x1, y0, y1, z0, z1, col) => {
            const F = [[[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0]], [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1]],
              [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]],
              [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0]], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]]];
            for (const f of F) cara(acc, f.slice(0, 4), col, f[4]); };
          for (const [y0, z0] of [[0, -0.8], [0, 0.8], [1.6, 0]]) tubo(a, [-C, y0, z0], [L, y0, z0], 0.08, 4, cGrua, null);
          for (let x = -C; x < L; x += 2) { tubo(a, [x, 0, -0.8], [x + 2, 1.6, 0], 0.04, 3, cGrua, null); tubo(a, [x, 0, 0.8], [x + 2, 1.6, 0], 0.04, 3, cGrua, null); tubo(a, [x, 0, -0.8], [x, 0, 0.8], 0.04, 3, cGrua, null); }
          tubo(a, [0, 0, 0], [0, 7, 0], 0.18, 6, cGrua, null); tubo(a, [0, 7, 0], [L * 0.7, 1.6, 0], 0.04, 3, cAcero, null); tubo(a, [0, 7, 0], [-C, 1.6, 0], 0.04, 3, cAcero, null);
          B(a, -C, -C + 4, -0.5, 1.6, -1.2, 1.2, cConc);
          B(a, 1.0, 3.2, -2.4, 0, -1.1, 1.1, cPanel);
          const m = new THREE.Mesh(malla.geometria(a), malla.material({ desfase: 1 })); m.frustumCulled = false; m.renderOrder = 4; scene.add(m);
          const ca = malla.nueva(); tubo(ca, [0, 0, 0], [0, -1, 0], 0.03, 3, cOsc, null);
          const mc = new THREE.Mesh(malla.geometria(ca), m.material); mc.frustumCulled = false; scene.add(mc);
          const gh = malla.nueva(); B(gh, -0.5, 0.5, -0.9, 0, -0.3, 0.3, cGancho); B(gh, -0.25, 0.25, -2.2, -0.9, -0.25, 0.25, cOsc);
          const mg = new THREE.Mesh(malla.geometria(gh), m.material); mg.frustumCulled = false; scene.add(mg);
          LUCES.push([gu, gv, H + 7.3, 0.8, 2, G.obra]);
          return { m, mc, mg, gu, gv, H, L, ph: hz(i, 51), a0: TAU * hz(i, 52) };
        });

        // ================= los charcos de luz (de noche) y los puntos de luz
        let mCh = null;
        if (noche && CHARCOS.length) {
          const ch = malla.nueva();
          for (const [u, v, R, g, ik] of CHARCOS) {
            const n = 20, q = ch.pos.length / 3, d0 = q, nuc = cLuz.clone().multiplyScalar(0.2 * (ik == null ? 1 : ik)), C = E(u, v, 0.32);
            ch.pos.push(C[0], C[1], C[2]); ch.col.push(nuc.r, nuc.g, nuc.b);
            for (let i = 0; i < n; i++) { const a = TAU * i / n, P = E(u + R * Math.cos(a), v + R * Math.sin(a), 0.32); ch.pos.push(P[0], P[1], P[2]); ch.col.push(0, 0, 0); }
            for (let i = 0; i < n; i++) ch.idx.push(q, q + 1 + i, q + 1 + ((i + 1) % n));
            malla.marcarGrupo(ch, d0, g);
          }
          const mt = malla.material({ aditivo: true, desfase: 5, grupos: NG });
          mCh = new THREE.Mesh(malla.geometria(ch), mt); mCh.frustumCulled = false; mCh.renderOrder = 5; scene.add(mCh);
        }
        const NL = Math.max(1, LUCES.length);
        const gP = new THREE.BufferGeometry(), posP = new Float32Array(NL * 3), aP = new Float32Array(NL * 2);
        LUCES.forEach(([u, v, h, a, k], j) => { posP.set(E(u, v, h), j * 3); aP[j * 2] = noche ? a : (k === 2 ? a * 0.5 : 0); aP[j * 2 + 1] = k; });
        gP.setAttribute("position", new THREE.BufferAttribute(posP, 3)); gP.setAttribute("aK", new THREE.BufferAttribute(aP, 2));
        const matP = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 }, cA: { value: cLuz }, cB: { value: tonos.mal.clone() } },
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: "attribute vec2 aK; uniform float uPx; varying vec2 vK; void main(){ vK = aK; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
            " float m = aK.y < 0.5 ? 3.2 : (aK.y < 1.5 ? 1.6 : (aK.y < 2.5 ? 1.2 : 2.6)); gl_PointSize = aK.x > 0.0 ? clamp(m * uPx / max(1e-3, -mv.z), 2.0, 48.0) : 0.0; }",
          fragmentShader: "uniform vec3 cA, cB; varying vec2 vK; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;" +
            " vec3 c = (vK.y > 1.5 && vK.y < 2.5) ? cB : cA; vec3 s = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c));" +
            " float a = vK.x * (exp(-r * r * 6.0) + 0.6 * exp(-r * r * 40.0)); gl_FragColor = vec4(s * a, a); }" });
        const mP = new THREE.Points(gP, matP); mP.frustumCulled = false; mP.renderOrder = 9; scene.add(mP);

        // ================= lo que se mueve: carros, árboles, gente, perros, volteos, obreros
        // los lugares de carros: [u, v, h, rumbo local, clase] (clase: sup1, sup2, deck i, sot k, calle)
        const SLOT = [];
        for (const vf of [56, 76, 96, 110]) for (let u = PARQ[0] + 3.3; u <= RT[1] - 3; u += 2.6) SLOT.push([u, vf + (hz(u * 7 + vf, 61) < 0.5 ? -1.4 : 1.4), 0.2, Math.PI / 2, "sup1"]);
        for (const vf of [-58, -30, -2, 26, 54, 82, 104]) for (let u = AMP[0] + 3.3; u <= AMP[1] - 3; u += 2.6) SLOT.push([u, vf + (hz(u * 5 + vf, 62) < 0.5 ? -1.4 : 1.4), 0.2, Math.PI / 2, "sup2"]);
        for (let i = 0; i < N_DK; i++) for (const vf of [52, 70, 88, 106]) for (let u = PARQ[0] + 3; u <= PARQ[1] - 3; u += 2.6) SLOT.push([u, vf + (hz(u * 3 + vf + i, 63) < 0.5 ? -1.4 : 1.4), i * H_DK, Math.PI / 2, "d" + i]);
        for (let k = 0; k < N_SO; k++) for (const vf of [-57, -29, -1, 27, 55, 83]) for (let u = AMP[0] + 5; u <= AMP[1] - 4; u += 2.6) SLOT.push([u, vf + (hz(u * 11 + vf + k, 64) < 0.5 ? -1.4 : 1.4), -LIFT + k * H_SO, Math.PI / 2, "s" + k]);
        const occ = Math.min(1, Math.max(0, (p.carros | 0) / 100));
        const PARK = SLOT.filter((s, i) => hz(i, 65) < occ);
        const NMOV = p.carros > 0 ? 4 : 0;
        const flC = PARK.length ? ctx.flota("carro", PARK.length, { tamano: 1, orden: 5, semilla: p.semilla % 991, pieza: p.id, luces: false }) : null;
        const flM = NMOV ? ctx.flota("carro", NMOV, { tamano: 1, orden: 5, semilla: (p.semilla + 1) % 991, pieza: p.id }) : null;
        // los árboles: acera, plaza del frente, parque y plaza de Rooftop
        const ARB = [];
        for (let u = LOTE[0] + 20; u < LOTE[1]; u += 24) ARB.push([u, LOTE[2] + 3.5, 0, "acera", 0.85]);
        for (let u = 44; u < 116; u += 14) if (u <= 52 || u >= 74) ARB.push([u + 3, -113.8, 0.7, "acera", 0.7]);
        for (let k = 0; k < 34; k++) { const zz = k < 22 ? 0 : 1, Z = PQ[zz], u = Z[0] + 3 + (Z[1] - Z[0] - 6) * hz(k, 71), v = Z[2] + 3 + (Z[3] - Z[2] - 6) * hz(k, 72);
          if (Math.hypot(u - FUENTE[0], v - FUENTE[1]) < FUENTE[2] + 6) continue;
          if (u > JUEGOS[0] - 3 && u < JUEGOS[1] + 3 && v > JUEGOS[2] - 3 && v < JUEGOS[3] + 3) continue;
          if (u > PET[0] - 2 && u < PET[1] + 2 && v > PET[2] - 2 && v < PET[3] + 2) continue;
          if (FIRE.some(([a, b]) => Math.hypot(u - a, v - b) < 7)) continue;
          ARB.push([u, v, 0.2, "park", 0.8 + 0.4 * hz(k, 73)]); }
        for (const [u, v] of [[PLZ[0] + 5, PLZ[2] + 5], [PLZ[1] - 5, PLZ[2] + 5], [PLZ[0] + 5, PLZ[3] - 5], [PLZ[1] - 5, PLZ[3] - 5]]) ARB.push([u, v, 0.8, "rt", 0.6]);
        const flA = ctx.flota("arbol", ARB.length, { tamano: 1, orden: 5, semilla: (p.semilla + 3) % 991, pieza: p.id });
        // la gente (de la biblioteca de personajes si `personajes`): acera, frente, plaza de Rooftop, parque
        const NGT = Math.max(0, Math.min(60, p.gente | 0)), GEN = [];
        for (let i = 0; i < NGT; i++) {
          const z = hz(i, 81), q = hz(i, 82);
          if (z < 0.3) GEN.push({ zona: "acera", u0: LOTE[0] + 4 + (LOTE[1] - LOTE[0] - 8) * q, v: LOTE[2] + 1.6 + 2.2 * hz(i, 83), dir: hz(i, 84) < 0.5 ? 1 : -1 });
          else if (z < 0.45) GEN.push({ zona: "frente", u0: 50 + 24 * q, v: -116 - 2 * hz(i, 83), entra: hz(i, 87) < 0.6, f0: hz(i, 88) });
          else if (z < 0.65) GEN.push({ zona: "rt", u: PLZ[0] + 3 + (PLZ[1] - PLZ[0] - 6) * q, v: PLZ[2] + 4 + (PLZ[3] - PLZ[2] - 8) * hz(i, 83), sent: hz(i, 85) < 0.5 });
          else if (z < 0.78) GEN.push({ zona: "juegos", u: JUEGOS[0] + 2 + (JUEGOS[1] - JUEGOS[0] - 4) * q, v: JUEGOS[2] + 2 + (JUEGOS[3] - JUEGOS[2] - 4) * hz(i, 83), nino: true });
          else if (z < 0.88) GEN.push({ zona: "fuego", f: FIRE[i % 2], a: TAU * hz(i, 83) });
          else GEN.push({ zona: "parque", s0: q });
        }
        const tipos = ["vecina_urbana", "vecino_urbano", "joven_urbano", "ejecutiva", "universitaria"], ninos = ["nino", "nina"];
        const camisas = [tonos.mal.clone(), tonos.medio.clone(), tonos.bien.clone(), lin(COL.costa).multiplyScalar(0.85), tonos.secundario.clone()];
        const opG = { tamano: 1.3, lev: 0, orden: 6, semilla: p.semilla % 991, pieza: p.id, color: (i) => camisas[(i + p.semilla) % camisas.length],
          pose: (i) => { const g = GEN[i]; return g.zona === "rt" ? (g.sent ? { nombre: "sentado", banco: false } : "hablar") : g.zona === "fuego" ? { nombre: "sentado", banco: false } : g.zona === "frente" ? (g.entra ? "caminar" : "de_pie") : "caminar"; } };
        const reparto = (j) => (GEN[j] && GEN[j].nino ? ninos[j % 2] : tipos[Math.floor(hz(j, 86) * tipos.length) % tipos.length]);
        const flG = NGT ? (p.personajes !== false && MAQ.GENTE ? MAQ.GENTE.flota(ctx, reparto, NGT, opG) : ctx.flota("persona", NGT, opG)) : null;
        const NPE = NGT ? 3 : 0;
        const flPe = NPE ? ctx.flota("perro", NPE, { tamano: 1.2, orden: 6, semilla: (p.semilla + 5) % 991, pieza: p.id, pose: () => "trotar" }) : null;
        // la obra: volteos y obreros
        const NOB = Math.max(0, Math.min(12, p.obreros | 0));
        const flV = NOB ? ctx.flota("volteo", 2, { tamano: 1, orden: 5, semilla: (p.semilla + 7) % 991, pieza: p.id, pose: () => "rodar" }) : null;
        const OB = []; for (let i = 0; i < NOB; i++) OB.push([A0 + 8 + (A1 - A0 - 16) * hz(i, 91), B0 + 10 + (B1 - B0 - 20) * hz(i, 92), ["cargar", "rastrillar", "de_pie", "caminar", "cuclillas"][i % 5], TAU * hz(i, 93)]);
        const opO = { tamano: 1.3, orden: 6, semilla: (p.semilla + 11) % 991, pieza: p.id, color: () => tonos.medio.clone(), pose: (i) => OB[i][2] };
        const flO = NOB ? (p.personajes !== false && MAQ.GENTE ? MAQ.GENTE.flota(ctx, () => "albanil", NOB, opO) : ctx.flota("persona", NOB, opO)) : null;

        // el entorno: sus carros y sus árboles
        const flCE = ENT.carros.length ? ctx.flota("carro", ENT.carros.length, { tamano: 1, orden: 5, semilla: (p.semilla + 13) % 991, pieza: p.id }) : null;
        const flAE = ENT.arboles.length ? ctx.flota("arbol", ENT.arboles.length, { tamano: 1, orden: 5, semilla: (p.semilla + 17) % 991, pieza: p.id }) : null;
        const s = { id: p.id, p, noche, W, E, r, ux, uy, base, matS, matJ, NJ, HJ, mS, mCh, gruas, matP, aP, gP, LUCES,
          PARK, NMOV, flC, flM, ARB, flA, GEN, flG, flPe, NPE, flV, flO, OB, ENT, flCE, flAE };
        MAQ.OAKLANDPLACE.piezas[p.id] = { estado: (c) => estado(c || ctx, s), E, W, base, MALL, NIVEL, PARQ, RT, PLZ, AMP, LIFT, FUENTE };
        return s;
      });
    },
    en(t, lista, ctx) {
      const { malla } = ctx;
      for (const s of lista) {
        const st = estado(ctx, s), M = s.matS;
        const b = ctx.cuadro.brillo[s.id], kb = b ? Math.min(1.2, Math.max(0, (b - 1) / 0.9)) : 0;
        M.uniforms.uBrillo.value = 1 + 0.35 * kb;
        const oculto = 600;
        const sube = (g, k, h) => malla.hundir(M, g, k <= 0.002 ? oculto : (1 - s3(k)) * h);
        const lift = s3(st.sub) * LIFT;
        // el nivel de 2015
        sube(G.nivel, st.nivel, H_NIV + 1);
        // Rooftop: las losas una por una, el anillo y el techo
        const dk = []; for (let i = 0; i < N_DK; i++) { dk.push(cl((st.rooftop - i * 0.06) / 0.12)); sube(G.deck + i, dk[i], H_DK * (i + 1) + 1); }
        const r1 = cl((st.rooftop - 0.58) / 0.14), r2 = cl((st.rooftop - 0.72) / 0.14), rt = cl((st.rooftop - 0.86) / 0.14);
        sube(G.rt1, r1, H_RT + 1); sube(G.rt2, r2, 2 * H_RT + 2); sube(G.rtt, rt, 2 * H_RT + 6);
        sube(G.sup1, st.rooftop > 0.002 ? 0 : 1, 0.5);
        // la ampliación: la estructura sube con la obra; la fachada, el techo y el parque con abrir
        const P = st.P, ka = [];
        for (let i = 0; i < N_AM; i++) { ka.push(cl((P - 0.22 - 0.14 * i) / 0.14)); const k = ka[i]; malla.hundir(M, G.amp + i, k <= 0.002 ? oculto : (1 - s3(k)) * (H_AM * (i + 1) + 1) - lift); }
        for (let i = 0; i < N_AM; i++) { const k = cl((st.abrir - 0.06 * i) / 0.3); malla.hundir(M, G.ampc + i, k <= 0.002 ? oculto : (1 - s3(k)) * H_AM - lift); }
        { const k = cl((st.abrir - 0.3) / 0.25); malla.hundir(M, G.ampt, k <= 0.002 ? oculto : (1 - s3(k)) * 8 - lift); }
        const kPark = cl((st.abrir - 0.4) / 0.35);
        sube(G.park, kPark, 1.0);
        const kSot = P > 0.2 ? 1 : 0;
        malla.hundir(M, G.sot, kSot ? -lift : oculto);
        const kObra = st.obra > 0 && st.abrir < 0.35 ? Math.min(cl(st.obra / 0.06), 1 - cl(st.abrir / 0.35)) : 0;
        sube(G.obra, kObra, 3);
        sube(G.sup2, st.obra > 0.002 || st.abrir > 0.002 ? 0 : 1, 0.5);
        // de noche: las luces por partes (encender)
        const e = st.enc, eM = cl(e / 0.25), eN = cl((e - 0.2) / 0.25), eR = cl((e - 0.4) / 0.3), eA = cl((e - 0.65) / 0.3);
        const ap = (g, k) => malla.apagar(M, g, s.noche ? 1 - k : 0);
        ap(G.mall, eM); ap(G.nivel, eN);
        for (let i = 0; i < N_DK; i++) ap(G.deck + i, eR);
        ap(G.rt1, eR); ap(G.rt2, eR); ap(G.rtt, eR);
        for (let i = 0; i < N_AM; i++) { ap(G.amp + i, eA); ap(G.ampc + i, eA); }
        ap(G.ampt, eA); ap(G.park, eA); ap(G.sot, s.noche ? eA : 1); ap(G.obra, eA);
        if (s.mCh) { const mt = s.mCh.material; for (let g = 1; g <= NG; g++) malla.hundir(mt, g, 0);
          malla.hundir(mt, G.park, kPark > 0.95 && eA > 0.5 ? 0 : oculto); malla.hundir(mt, G.mall, eM > 0.5 ? 0 : oculto); }
        // los puntos de luz: cada uno con su parte
        const vis = (g) => g === 0 ? (s.noche ? 1 : 0) : g === G.mall ? eM : g === G.park ? (kPark > 0.95 ? eA : 0) : g === G.rt1 ? (r1 > 0.95 ? eR : 0) : g === G.obra ? (kObra > 0.5 ? 1 : 0) : g >= G.deck && g < G.deck + N_DK ? (dk[g - G.deck] > 0.95 ? eR : 0) : 0;
        s.LUCES.forEach(([, , , a, k, g], j) => { const vk = vis(g); s.aP[j * 2] = s.noche ? a * vk * (k === 3 ? 0.85 + 0.15 * Math.sin(t * 7.3 + j) : 1) : (k === 2 ? a * 0.5 * vk : 0); });
        s.gP.attributes.aK.needsUpdate = true;
        s.matP.uniforms.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        // la fuente: los chorros bailan (suben y bajan por turnos, el del centro más alto)
        for (let j = 0; j < s.NJ; j++) {
          const c = j === s.NJ - 1, a = c ? 0.55 + 0.45 * Math.sin(t * 1.3) : 0.5 + 0.5 * Math.sin(t * 2.1 + j * 0.9) * Math.cos(t * 0.7 + j * 0.3);
          const H = (c ? 1.6 : 1) * s.HJ;
          malla.hundir(s.matJ, j + 1, kPark > 0.95 ? (1 - Math.max(0.08, a)) * H : oculto);
        }
        // las grúas: la pluma gira despacio a un lado y al otro; el carro corre; el gancho sube y baja
        for (const g of s.gruas) {
          const on = kObra > 0.5 && P < 0.98;
          const ph = t / 30 + g.ph, phi = g.a0 + 0.9 * Math.sin(TAU * ph), xc = g.L * (0.45 + 0.35 * Math.sin(TAU * ph * 1.7 + 1));
          const P0 = s.E(g.gu, g.gv, g.H), sc = on ? 1 : 1e-4;
          g.m.position.set(P0[0], P0[1], P0[2]); g.m.rotation.set(0, s.r + phi, 0); g.m.scale.setScalar(sc);
          const [wx, wy] = s.W(g.gu + xc * Math.cos(phi), g.gv + xc * Math.sin(phi));
          const hk = 6 + (g.H - 10) * (0.5 + 0.5 * Math.cos(TAU * ph * 2.3)), top = s.base + g.H, yk = s.base + hk;
          g.mc.position.set(wx, top, -wy); g.mc.scale.set(sc, Math.max(0.1, top - yk) * sc, sc);
          g.mg.position.set(wx, yk, -wy); g.mg.rotation.set(0, s.r + phi, 0); g.mg.scale.setScalar(sc);
        }
        // los carros: en su lugar si su parte está; los del sótano solo con el corte abierto; 4 entran y salen por el carril
        if (s.flC) {
          const vu = (lc) => { const ruX = Math.cos(s.r + lc), ruY = Math.sin(s.r + lc); return [ruX, ruY]; };
          s.PARK.forEach(([u, v, h, lc, cual], i) => {
            let k = 0, z = h;
            if (cual === "sup1") k = st.rooftop > 0.002 ? 0 : 1;
            else if (cual === "sup2") k = st.obra > 0.002 || st.abrir > 0.002 ? 0 : 1;
            else if (cual[0] === "d") k = dk[+cual.slice(1)] > 0.98 ? 1 : 0;
            else if (cual[0] === "s") { k = st.sub > 0.05 && kSot ? 1 : 0; z = h + lift; }
            const [x, y] = s.W(u, v), [dx, dy] = vu(lc);
            s.flC.poner(i, x, y, dx, dy, k, 0, 0, { z: s.base + z + 0.05 });
          });
          s.flC.listo();
        }
        if (s.flM) {
          for (let j = 0; j < s.NMOV; j++) {
            const per = 36, q = (((t / per + j / s.NMOV) % 1) + 1) % 1, ida = q < 0.5, qq = s3(ida ? q * 2 : (q - 0.5) * 2);
            const vA = LOTE[2] + 1, vB = PARQ[2] + 6, v = ida ? vA + (vB - vA) * qq : vB + (vA - vB) * qq, u = ida ? -18.9 : -15.1;
            const [x, y] = s.W(u, v), d = ida ? 1 : -1, ddx = -s.uy * d, ddy = s.ux * d;
            const k = qq > 0.03 && qq < 0.97 ? 1 : 0;
            s.flM.poner(j, x, y, ddx, ddy, k, 0, 6, { z: s.base + 0.2 });
          }
          s.flM.listo();
        }
        // los árboles
        s.ARB.forEach(([u, v, h, z, e], i) => { const k = z === "park" ? (kPark > 0.95 ? 1 : 0) : z === "rt" ? (r1 > 0.98 ? 1 : 0) : 1;
          const [x, y] = s.W(u, v); s.flA.poner(i, x, y, 1, 0, k * e, 0, 0, { z: s.base + h }); });
        s.flA.listo();
        // la gente
        if (s.flG) {
          s.GEN.forEach((g, i) => {
            let u, v, dx = 1, dy = 0, vel = 0, k = 1, h = 0.15;
            if (g.zona === "acera") { const L = LOTE[1] - LOTE[0] - 8, per = 2 * L / 1.2, q = (((t / per + g.u0 / L) % 1) + 1) % 1, a = q < 0.5 ? q * 2 : 2 - q * 2;
              u = LOTE[0] + 4 + L * a; v = g.v; dx = q < 0.5 ? 1 : -1; vel = 1.2; }
            else if (g.zona === "frente" && g.entra) {     // entra por el acceso: de la acera a las puertas, y otra vez
              const per = 9, q = (((t / per + g.f0) % 1) + 1) % 1, uu = 54.5 + 15 * ((g.u0 - 50) / 24);
              u = g.u0 + (uu - g.u0) * Math.min(1, q / 0.88); v = -121.5 + 7.6 * Math.min(1, q / 0.88); dx = uu - g.u0; dy = 7.6; vel = 1.1; k = q < 0.9 ? 1 : 0; }
            else if (g.zona === "frente") { u = g.u0; v = g.v; dx = 0; dy = 1; }
            else if (g.zona === "rt") { u = g.u; v = g.v; h = 0.25; dx = Math.cos(i); dy = Math.sin(i); k = r1 > 0.98 ? 1 : 0; }
            else if (g.zona === "juegos") { const a = t * 0.5 + i * 2.1; u = g.u + 1.5 * Math.sin(a); v = g.v + 1.2 * Math.sin(a * 1.3); dx = Math.cos(a); dy = 1.3 * Math.cos(a * 1.3) * 0.9; vel = 0.9; h = 0.32; k = kPark > 0.95 ? 1 : 0; }
            else if (g.zona === "fuego") { u = g.f[0] + 3.3 * Math.cos(g.a); v = g.f[1] + 3.3 * Math.sin(g.a); dx = -Math.cos(g.a); dy = -Math.sin(g.a); h = 0.3; k = kPark > 0.95 ? 1 : 0; }
            else { const RU = [[-28, -112], [-50, -104], [-62, -96], [-80, -92], [-100, -96], [-114, -84], [-114, -50], [-113, -20]], Ls = []; let tot = 0;
              for (let m = 0; m + 1 < RU.length; m++) { const l = Math.hypot(RU[m + 1][0] - RU[m][0], RU[m + 1][1] - RU[m][1]); Ls.push(l); tot += l; }
              const per = 2 * tot / 1.1, q = (((t / per + g.s0) % 1) + 1) % 1, ida = q < 0.5; let d = (ida ? q * 2 : 2 - q * 2) * tot, m = 0;
              while (m < Ls.length - 1 && d > Ls[m]) { d -= Ls[m]; m++; }
              const A = RU[m], B = RU[m + 1], f = Math.min(1, d / Ls[m]);
              u = A[0] + (B[0] - A[0]) * f + 0.8; v = A[1] + (B[1] - A[1]) * f; dx = (B[0] - A[0]) * (ida ? 1 : -1); dy = (B[1] - A[1]) * (ida ? 1 : -1); vel = 1.1; h = 0.3; k = kPark > 0.95 ? 1 : 0; }
            const n = Math.hypot(dx, dy) || 1, [x, y] = s.W(u, v);
            s.flG.poner(i, x, y, (dx * s.ux - dy * s.uy) / n, (dx * s.uy + dy * s.ux) / n, k, 0, vel, { z: s.base + h });
          });
          s.flG.listo();
        }
        // los perros del pet park
        if (s.flPe) {
          for (let j = 0; j < s.NPE; j++) { const a = t * (0.35 + 0.1 * j) + j * 2, u = (PET[0] + PET[1]) / 2 + 7 * Math.sin(a), v = (PET[2] + PET[3]) / 2 + 12 * Math.sin(a * 0.7 + j);
            const dx = 7 * Math.cos(a), dy = 8.4 * Math.cos(a * 0.7 + j), n = Math.hypot(dx, dy) || 1, [x, y] = s.W(u, v);
            s.flPe.poner(j, x, y, (dx * s.ux - dy * s.uy) / n, (dx * s.uy + dy * s.ux) / n, kPark > 0.95 ? 1 : 0, 0, 2, { z: s.base + 0.28 }); }
          s.flPe.listo();
        }
        // la obra: dos volteos entran del frente a la fosa y vuelven; los obreros en la fosa
        if (s.flV) {
          for (let j = 0; j < 2; j++) {
            const per = 40, q = (((t / per + j * 0.5) % 1) + 1) % 1, ida = q < 0.45, vuelta = q > 0.55;
            const pts = [[-17, LOTE[2] + 2], [-17, -60], [-40, -40]];
            let u, v, d;
            if (ida || vuelta) { const f = s3(ida ? q / 0.45 : (1 - q) / 0.45), L1 = Math.hypot(pts[1][1] - pts[0][1], 0), L2 = Math.hypot(pts[2][0] - pts[1][0], pts[2][1] - pts[1][1]), dd = f * (L1 + L2);
              if (dd < L1) { u = pts[0][0]; v = pts[0][1] + dd; d = [0, 1]; } else { const ff = (dd - L1) / L2; u = pts[1][0] + (pts[2][0] - pts[1][0]) * ff; v = pts[1][1] + (pts[2][1] - pts[1][1]) * ff; d = [(pts[2][0] - pts[1][0]) / L2, (pts[2][1] - pts[1][1]) / L2]; }
              if (vuelta) d = [-d[0], -d[1]]; }
            else { u = pts[2][0]; v = pts[2][1]; d = [-0.75, 0.66]; }
            const [x, y] = s.W(u, v);
            s.flV.poner(j, x, y, d[0] * s.ux - d[1] * s.uy, d[0] * s.uy + d[1] * s.ux, kObra > 0.5 ? 1 : 0, 0, 4, { z: s.base + 0.25 });
          }
          s.flV.listo();
        }
        if (s.flO) {
          s.OB.forEach(([u, v, , a], i) => { const [x, y] = s.W(u, v), k = kObra > 0.5 && !(s.noche && i > 1) ? 1 : 0;
            s.flO.poner(i, x, y, Math.cos(s.r + a), Math.sin(s.r + a), k, 0, 0, { z: s.base + 0.24 }); });
          s.flO.listo();
        }
        // el entorno: el tráfico corre por sus carriles (puro de t: cada carro en s = s0 + v·t, vuelta al tramo) y los árboles
        if (s.flCE) {
          const E_ = s.ENT;
          E_.carros.forEach(([ic, s0], i) => {
            const c = E_.carriles[ic], L = c.b - c.a, q = ((((s0 * L + c.v * t) % L) + L) % L), w = c.d > 0 ? c.a + q : c.b - q;
            const [u, v] = c.eje === "u" ? [w, c.c] : [c.c, w], [x, y] = s.W(u, v);
            const du = c.eje === "u" ? c.d : 0, dv = c.eje === "v" ? c.d : 0;
            s.flCE.poner(i, x, y, du * s.ux - dv * s.uy, du * s.uy + dv * s.ux, q > 5 && q < L - 5 ? 1 : 0, 0, c.v, { z: E_.zs(u, v) + 0.36 });
          });
          s.flCE.listo();
        }
        if (s.flAE) {
          s.ENT.arboles.forEach(([u, v, h, e], i) => { const [x, y] = s.W(u, v); s.flAE.poner(i, x, y, 1, 0, e, 0, 0, { z: s.ENT.zs(u, v) + h }); });
          s.flAE.listo();
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
