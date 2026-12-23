// Pieza «playaanidacion» (ficha: playaanidacion.json; reglas: scripts/maqueta_tipos/playaanidacion.py): una playa GENÉRICA
// de arena negra volcánica del Pacífico, sin lugar real, sin texto, sin marcas, sin luces propias. Centrada en `lugar` (el
// nido) y orientada por `rumbo` (u: del mar hacia tierra; v: a su izquierda). Todo en METROS × `tamano`.
// - EL MAR Y EL OLEAJE: olas que avanzan hacia la orilla (la superficie se levanta en una cresta), rompen en espuma y el agua
//   corre playa arriba y se retira (posición = función de t).
// - LA PLAYA (perfil igual al de playaanidacion.py): zona de mareas mojada en pendiente ≤ 5 %, la berma de la marea alta con
//   su línea de restos, la franja de arena seca sin vegetación y la duna baja con vegetación de playa escasa; detrás, tierra
//   con bosque seco disperso (nunca una hilera junto a la arena ni palmeras), una parcela de cultivo y casas sin luces.
// - LA PARLAMA (una sola, ilustrativa): caparazón oliva en forma de corazón con 6 pares de escudos laterales, 0.65 m; las
//   fases mandan (f > 0 ? f : parámetro): «llegar» (sale del agua y sube arrastrándose con las aletas alternadas, dejando su
//   rastro de 0.75 m sin surco de cola), «cavar» (se asienta en un hoyo genérico y cava con las traseras: la arena vuela),
//   «poner» (los huevos aparecen en el hoyo), «volver» (cubre sin apisonar, da la vuelta y regresa al agua).
// - LA LIBERACIÓN (escena «liberacion» o fases «liberar» y «al_mar»): tres recipientes genéricos con crías, la línea de salida,
//   la barrera opcional de palos con lazo, dos guardarrecursos en ropa neutra y el público (personajes de la biblioteca);
//   las crías salen a la línea y corren al mar, alguna ola las devuelve un poco y el agua las recibe.
// Publica MAQ.PLAYAANIDACION = {perfil, franjas, piezas[id]: {tortuga(), crias(), fases}}. Sin colores escritos.
(function (MAQ) {
  const TAU = 2 * Math.PI, HS = 0.04, LV = 220, VL0 = -16, UT = 140;
  const fr = (x) => x - Math.floor(x);
  const sv = (x) => { const s = Math.max(0, Math.min(1, x)); return s * s * (3 - 2 * s); };
  const franjas = (A) => [-0.55 * A, -0.2 * A, 0.45 * A];
  // la línea de salida de la liberación: a 0.2·A del agua (2026-12-11: la rompiente queda a pocos metros delante de las crías)
  const salida = (A) => -0.55 * A + 0.2 * A;
  const perfil = (u, A) => {
    const [UO, UB, UD] = franjas(A);
    if (u <= UO) return Math.max(-1.2, (u - UO) * 0.05);
    if (u <= UB) return (u - UO) * 0.045;
    const hb0 = (UB - UO) * 0.045;
    if (u <= UB + 3) { const s = (u - UB) / 3; return hb0 + 0.3 * s * s * (3 - 2 * s); }
    const hb = hb0 + 0.3;
    if (u <= UD) return hb + (u - UB - 3) * 0.012;
    const hd = hb + (UD - UB - 3) * 0.012;
    if (u <= UD + 10) { const s = (u - UD) / 10; return hd + 2.4 * s * s * (3 - 2 * s); }
    if (u <= UD + 22) { const s = (u - UD - 10) / 12; return hd + 2.4 - 0.9 * s * s * (3 - 2 * s); }
    return hd + 1.5;
  };
  const subida = (q, A, sem) => { const u0 = franjas(A)[0] - 3, f = (sem * 0.913) % TAU; return [u0 * (1 - q), 2.6 * (1 - q) + 1.5 * Math.sin(q * Math.PI * 2 + f) * Math.sin(q * Math.PI)]; };
  const regreso = (q, A, sem) => { const u0 = franjas(A)[0] - 3, f = (sem * 1.37) % TAU; return [u0 * q, -3.2 * q - 1.1 * Math.sin(q * Math.PI * 1.5 + f) * Math.sin(q * Math.PI)]; };
  // una polilínea [[u, v], …] con su largo acumulado; en(s) → [u, v, du, dv]
  const linea = (pts) => {
    const L = [0];
    for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return { pts, L, largo: L[L.length - 1], en(s) {
      s = Math.max(0, Math.min(this.largo, s));
      let i = 1; while (i < pts.length - 1 && L[i] < s) i++;
      const a = pts[i - 1], b = pts[i], l = (L[i] - L[i - 1]) || 1, f = (s - L[i - 1]) / l;
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, (b[0] - a[0]) / l, (b[1] - a[1]) / l];
    } };
  };
  MAQ.PLAYAANIDACION = MAQ.PLAYAANIDACION || { piezas: {} };
  MAQ.PLAYAANIDACION.perfil = perfil; MAQ.PLAYAANIDACION.franjas = franjas; MAQ.PLAYAANIDACION.salida = salida;

  MAQ.PIEZAS.playaanidacion = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const cTA = lin(COL.tierra_alta), cTM = lin(COL.tierra_media), cCosta = lin(COL.costa);
      // ---- los tonos (todos del estilo): arena negra volcánica (gris muy oscuro con grano), mojada más oscura
      // un tono llevado a una luminancia (lineal): la arena es NEGRA en cualquier estilo, la parlama oliva apagada
      const aLum = (c, L) => { const l = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; return l > 1e-5 ? c.multiplyScalar(L / l) : c; };
      const cArena = aLum(lin(COL.linea).lerp(cTA, 0.3).lerp(tonos.asfalto, 0.3), oscuro ? 0.075 : 0.055);
      const cArenaC = cArena.clone().lerp(tonos.arena, 0.08).multiplyScalar(1.25), cArenaO = cArena.clone().multiplyScalar(0.82);
      const cMojada = cArena.clone().multiplyScalar(0.66).lerp(tonos.agua, 0.12), cBrillo = cMojada.clone().lerp(tonos.agua, 0.35).multiplyScalar(1.25);
      const cRemov = cArena.clone().lerp(tonos.arena, 0.1).multiplyScalar(1.3), cHuella = cArena.clone().multiplyScalar(0.62);
      const cMar = tonos.agua.clone().multiplyScalar(0.8);
      // (b1, 3.ª) el blanco de la espuma: el tono más claro del estilo (en el estilo noche `muro` es casi negro; ahí manda `linea`)
      const lumi = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
      const cBlanco = [lin(COL.linea), cCosta.clone(), tonos.muro.clone()].reduce((a, b) => (lumi(b) > lumi(a) ? b : a));
      const cEspuma = cBlanco.clone().lerp(cCosta, 0.2);
      const cTierra = cTM.clone().lerp(cTA, 0.4).lerp(tonos.arena, 0.2).multiplyScalar(0.85);
      const cVerde = tonos.verde.clone().multiplyScalar(0.72), cVerde2 = tonos.verde.clone().lerp(cTM, 0.3).multiplyScalar(0.7), cSeco = tonos.arena.clone().lerp(cTA, 0.35).multiplyScalar(0.8);
      const cFlor = tonos.secundario.clone().lerp(tonos.muro, 0.4);
      const cTronco = cTA.clone().lerp(tonos.asfalto, 0.45).multiplyScalar(0.7), cMadera = cTA.clone().lerp(tonos.arena, 0.5).multiplyScalar(0.8);
      const cMaderaV = tonos.muro.clone().lerp(cTA, 0.5).multiplyScalar(0.8);   // madera varada, gris por el sol
      const cConcha = tonos.muro.clone().lerp(tonos.arena, 0.3), cAlga = tonos.verde.clone().lerp(tonos.asfalto, 0.6).multiplyScalar(0.6);
      const cMuro = tonos.muro.clone().lerp(cTA, 0.2).multiplyScalar(0.9), cLamina = tonos.asfalto.clone().lerp(tonos.muro, 0.45);
      const cSurco = cTM.clone().lerp(cTA, 0.3).multiplyScalar(0.7), cMilpa = tonos.campo2.clone().lerp(tonos.verde, 0.4);
      // la parlama: oliva o gris verdoso; el plastrón y la piel más claros
      const cCar = aLum(tonos.verde.clone().lerp(cTM, 0.35).lerp(lin(COL.linea), 0.25).lerp(tonos.muro, 0.15), oscuro ? 0.14 : 0.1);
      const cCarO = cCar.clone().multiplyScalar(0.62), cPiel = cCar.clone().lerp(tonos.muro, 0.28), cPielO = cPiel.clone().multiplyScalar(0.75);
      const cPlas = tonos.arena.clone().lerp(tonos.muro, 0.5), cUna = tonos.asfalto.clone().multiplyScalar(0.5), cOjo = tonos.asfalto.clone().multiplyScalar(0.3);
      const cHuevo = tonos.muro.clone().lerp(cCosta, 0.1).multiplyScalar(oscuro ? 1.0 : 1.08), cHoyo = cArena.clone().multiplyScalar(0.38);
      const cCria = tonos.asfalto.clone().multiplyScalar(oscuro ? 0.75 : 0.42), cCriaC = cCria.clone().lerp(tonos.muro, 0.45);
      // el brillo de la arena mojada alrededor de la cría (la película de agua que deja la ola): la silueta oscura se lee encima
      const cBrilloCria = cMojada.clone().lerp(tonos.agua, 0.55).lerp(tonos.muro, 0.3).multiplyScalar(oscuro ? 0.8 : 1.45);
      const cTina = tonos.secundario.clone().lerp(tonos.muro, 0.45), cTinaO = cTina.clone().multiplyScalar(0.55);
      const cPalo = cTA.clone().lerp(tonos.arena, 0.45).multiplyScalar(0.85), cLazo = tonos.muro.clone().lerp(tonos.arena, 0.3);
      const OCT = [new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array, new THREE.OctahedronGeometry(1, 1).toNonIndexed().attributes.position.array];

      // ---- caras con la luz horneada (4 puntos; ref = hacia dónde es «afuera»)
      const cara = (acc, P, col, ref) => {
        const [A0, B, , D] = P, e1 = [B[0] - A0[0], B[1] - A0[1], B[2] - A0[2]], e2 = [D[0] - A0[0], D[1] - A0[1], D[2] - A0[2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
        if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
        for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
        acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
      };
      const tubo = (acc, A0, B, r, seg, col, tapa, r2) => {
        const d = [B[0] - A0[0], B[1] - A0[1], B[2] - A0[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
        let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
        const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]], rb = r2 === undefined ? r : r2;
        const o = (t, rr) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
        for (let i = 0; i < seg; i++) {
          const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg;
          cara(acc, [S(A0, o(t0, r)), S(A0, o(t1, r)), S(B, o(t1, rb)), S(B, o(t0, rb))], col, o((t0 + t1) / 2, 1));
          if (tapa) cara(acc, [S(B, o(t0, rb)), S(B, o(t1, rb)), B, B], tapa, a);
        }
      };
      const gema = (acc, P, rx, ry, rz, rot, col, fino) => {
        const oct = OCT[fino ? 1 : 0], cr = Math.cos(rot), sr = Math.sin(rot), c = new THREE.Color();
        for (let i = 0; i < oct.length; i += 9) {
          const v = [];
          for (let j = 0; j < 9; j += 3) { const x = oct[i + j] * rx, y = oct[i + j + 1] * ry, z = oct[i + j + 2] * rz; v.push([P[0] + x * cr - z * sr, P[1] + y, P[2] + x * sr + z * cr]); }
          const e1 = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; c.copy(col).multiplyScalar(sombra(nx / n, Math.abs(ny / n), nz / n));
          const q = acc.pos.length / 3;
          for (const w of v) { acc.pos.push(w[0], w[1], w[2]); acc.col.push(c.r, c.g, c.b); }
          acc.idx.push(q, q + 1, q + 2);
        }
      };
      // elipsoide de paralelos y meridianos (ejes locales): para lo curvo que se ve de cerca
      const elip = (acc, C, rx, ry, rz, col, nm = 14, np = 8, ry0 = -1) => {
        for (let i = 0; i < np; i++) for (let j = 0; j < nm; j++) {
          const a0 = Math.PI * (ry0 < 0 ? i / np : 0.5 * i / np), a1 = Math.PI * (ry0 < 0 ? (i + 1) / np : 0.5 * (i + 1) / np), b0 = TAU * j / nm, b1 = TAU * (j + 1) / nm;
          const Pt = (a, b) => [C[0] + rx * Math.sin(a) * Math.cos(b), C[1] + ry * Math.cos(a), C[2] + rz * Math.sin(a) * Math.sin(b)];
          const am = (a0 + a1) / 2, bm = (b0 + b1) / 2;
          cara(acc, [Pt(a0, b0), Pt(a0, b1), Pt(a1, b1), Pt(a1, b0)], col, [Math.sin(am) * Math.cos(bm) / rx, Math.cos(am) / ry, Math.sin(am) * Math.sin(bm) / rz]);
        }
      };

      // ================= la parlama (m, ejes propios: x hacia adelante, y arriba, z a su derecha)
      const geoCuerpo = (() => {
        const a = malla.nueva(), NR = 8, NS = 32, H = 0.13, Y0 = 0.1;
        const ox = (th) => Math.cos(th) * (Math.cos(th) > 0 ? 0.28 : 0.34), oz = (th) => Math.sin(th) * 0.29 * (1 - 0.32 * Math.pow(Math.max(0, -Math.cos(th)), 2));
        const P = (rho, th) => [rho * ox(th) - 0.02, Y0 + H * Math.pow(Math.max(0, 1 - rho * rho), 0.55), rho * oz(th)];
        const escudo = (rho, th, x) => {   // [id, posición dentro del escudo 0–1]
          if (rho < 0.42) { const f = (x + 0.36) / 0.12; return [Math.floor(f), fr(f)]; }
          const a = ((th % TAU) + TAU) % TAU;
          if (rho < 0.88) { const lado = a < Math.PI ? 0 : 1, f = ((a % Math.PI) / Math.PI) * 6; return [100 + lado * 10 + Math.floor(f), fr(f)]; }
          const f = a / TAU * 26; return [200 + Math.floor(f), fr(f)];
        };
        for (let i = 0; i < NR; i++) for (let j = 0; j < NS; j++) {
          const r0 = i / NR, r1 = (i + 1) / NR, t0 = TAU * j / NS, t1 = TAU * (j + 1) / NS, rm = (r0 + r1) / 2, tm = (t0 + t1) / 2;
          const Pm = P(rm, tm), [id, f] = escudo(rm, tm, Pm[0]);
          const borde = f < 0.14 || (Math.abs(rm - 0.42) < 0.07) || (Math.abs(rm - 0.88) < 0.06);
          const c = (borde ? cCarO : cCar).clone().multiplyScalar(0.9 + 0.16 * hash(id, 3));
          cara(a, [P(r0, t0), P(r0, t1), P(r1, t1), P(r1, t0)], c, [Pm[0] + 0.02, Pm[1] - 0.02, Pm[2]]);
        }
        // el borde del caparazón y el plastrón (lo que se ve por el costado)
        for (let j = 0; j < NS; j++) {
          const t0 = TAU * j / NS, t1 = TAU * (j + 1) / NS, A0 = P(1, t0), B = P(1, t1);
          const Ai = [A0[0] * 0.86, 0.035, A0[2] * 0.86], Bi = [B[0] * 0.86, 0.035, B[2] * 0.86];
          cara(a, [A0, B, Bi, Ai], cPlas.clone().lerp(cCar, 0.4), [Math.cos((t0 + t1) / 2), -0.3, Math.sin((t0 + t1) / 2)]);
        }
        // el cuello, la cabeza con su pico y los ojos
        elip(a, [0.3, 0.09, 0], 0.08, 0.055, 0.065, cPielO, 12, 6);
        elip(a, [0.38, 0.105, 0], 0.085, 0.06, 0.06, cPiel, 14, 8);
        elip(a, [0.455, 0.095, 0], 0.03, 0.03, 0.035, cPlas.clone().lerp(cPiel, 0.5), 10, 5);
        for (const s of [-1, 1]) elip(a, [0.41, 0.125, s * 0.05], 0.014, 0.012, 0.01, cOjo, 8, 4);
        // la cola corta
        elip(a, [-0.36, 0.06, 0], 0.05, 0.025, 0.03, cPielO, 8, 4);
        return malla.geometria(a);
      })();
      // las aletas (raíz en el origen, hacia +z; el lado izquierdo se espeja): delantera larga con dos uñas, trasera ancha
      const geoAleta = (largo, ancho, unas, s) => {
        const a = malla.nueva(), n = 8, e = 0.012;
        const ed = (k) => { const q = k / n; return [-(ancho * (0.35 + 0.9 * q) * (largo > 0.25 ? 1 : 0.4)) * q * 0.9, ancho * Math.sin(Math.PI * Math.min(1, q * 1.25 + 0.08)) * (1 - 0.35 * q)]; };
        for (let k = 0; k < n; k++) {
          const q0 = k / n, q1 = (k + 1) / n, [b0, w0] = ed(k), [b1, w1] = ed(k + 1), z0 = s * largo * q0, z1 = s * largo * q1;
          const c = cPiel.clone().multiplyScalar(0.88 + 0.1 * hash(k, 9 + (largo > 0.25 ? 1 : 0)));
          const F = [[b0 + w0 * 0.5, 0, z0], [b1 + w1 * 0.5, 0, z1], [b1 - w1 * 0.5, 0, z1], [b0 - w0 * 0.5, 0, z0]];
          cara(a, F.map((p) => [p[0], p[1] + e, p[2]]), c, [0, 1, 0]);
          cara(a, F.map((p) => [p[0], p[1] - e, p[2]]), cPielO, [0, -1, 0]);
          cara(a, [[b0 + w0 * 0.5, e, z0], [b1 + w1 * 0.5, e, z1], [b1 + w1 * 0.5, -e, z1], [b0 + w0 * 0.5, -e, z0]], cPielO, [1, 0, 0]);
        }
        for (let u = 0; u < unas; u++) { const q = 0.32 + 0.1 * u, [b, w] = ed(q * n); elip(a, [b + w * 0.5 + 0.01, 0, s * largo * q], 0.014, 0.01, 0.01, cUna, 6, 3); }
        return malla.geometria(a);
      };
      const geoAD = [geoAleta(0.34, 0.11, 2, -1), geoAleta(0.34, 0.11, 2, 1)], geoAT = [geoAleta(0.17, 0.12, 0, -1), geoAleta(0.17, 0.12, 0, 1)];
      // la cría (m, x adelante): caparazón chato, cabeza y cuatro aletas
      const geoCria = (() => { const a = malla.nueva();
        { const l = sombra(0, 1, 0), c = cBrilloCria, q0 = a.pos.length / 3, nS = 14;   // primero el disco de brillo (NDISCO vértices)
          a.pos.push(-0.008, 0.0015, 0); a.col.push(c.r * l, c.g * l, c.b * l);
          for (let k = 0; k < nS; k++) { const g = TAU * k / nS; a.pos.push(-0.008 + 0.055 * Math.cos(g), 0.0015, 0.04 * Math.sin(g)); a.col.push(c.r * l * 0.8, c.g * l * 0.8, c.b * l * 0.8); }
          for (let k = 0; k < nS; k++) a.idx.push(q0, q0 + 1 + k, q0 + 1 + (k + 1) % nS); }
        elip(a, [0, 0.012, 0], 0.024, 0.012, 0.02, cCria, 10, 5, 1);
        elip(a, [0.03, 0.012, 0], 0.01, 0.008, 0.008, cCriaC, 8, 4);
        for (const s of [-1, 1]) { cara(a, [[0.016, 0.01, s * 0.016], [0.006, 0.01, s * 0.045], [-0.004, 0.01, s * 0.042], [0.0, 0.01, s * 0.016]], cCriaC, [0, 1, 0]);
          cara(a, [[-0.016, 0.01, s * 0.012], [-0.026, 0.01, s * 0.026], [-0.032, 0.01, s * 0.02], [-0.022, 0.01, s * 0.01]], cCriaC, [0, 1, 0]); }
        return malla.geometria(a); })();

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K, A = clamp(+p.ancho_playa_m || 40, 20, 80);
        const [UO, UB, UD] = franjas(A), UL = salida(A), UF = UD + 22;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = (p.semilla | 0) * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k), S = p.semilla | 0;
        const base0 = ctx.suelo ? ctx.suelo(p.x, p.y) : ctx.altura(p.x, p.y);
        const W = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, h) => { const [x, y] = W(u, v); return [x, base0 + (HS + h) * M, -y]; };
        const dirW = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const hP = (u) => perfil(u, A);
        const quad = (acc, P4, col, ref) => cara(acc, P4.map(([u, v, h]) => E(u, v, h)), col, ref || [0, 1, 0]);
        const twu = (acc, u0, v0, h0, u1, v1, h1, rr, seg, col, tapa, r2) => tubo(acc, E(u0, v0, h0), E(u1, v1, h1), rr * M, seg, col, tapa, r2 === undefined ? undefined : r2 * M);
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const m = new THREE.Mesh(malla.geometria(acc), malla.material(op || {})); m.frustumCulled = false; m.renderOrder = orden || 3; scene.add(m); mats.push(m.material); return m; };
        const losa = (acc, u0, u1, v0, v1, cu, cv, hf, colf) => {
          const nu = Math.max(1, Math.round((u1 - u0) / cu)), nv = Math.max(1, Math.round((v1 - v0) / cv)), q0 = acc.pos.length / 3;
          for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
            const uu = u0 + (u1 - u0) * i / nu, vv = v0 + (v1 - v0) * j / nv, P = E(uu, vv, hf(uu, vv)), c = colf(uu, vv);
            const dh = (hf(uu + 0.5, vv) - hf(uu - 0.5, vv)), l = sombra(-dh * ux * 0.7, 1, dh * uy * 0.7);
            acc.pos.push(P[0], P[1], P[2]); acc.col.push(c.r * l, c.g * l, c.b * l);
          }
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = q0 + i * (nv + 1) + j, b = a + nv + 1; acc.idx.push(a, b, b + 1, a, b + 1, a + 1); }
        };
        const subP = linea(Array.from({ length: 49 }, (_, j) => subida(j / 48, A, S)));
        const regP = linea(Array.from({ length: 49 }, (_, j) => regreso(j / 48, A, S)));

        // ================= la playa: arena negra; mojada abajo con su brillo, la berma, la seca con grano, la duna; la tierra atrás
        const colPlaya = (u, v) => {
          const n = ruido(u, v, 9, 1), g = ruido(u, v, 2.2, 2), m = ruido(u * 0.6, v, 25, 3);
          // (b1, 2.ª) la zona que el agua moja llega hasta donde sube la lámina (3–6 m) y su borde va en lóbulos, no recto
          const uMo = UO + 5.2 + 1.6 * (ruido(0, v, 11, 7) - 0.5) * 2 + 0.7 * (ruido(0, v, 3.5, 8) - 0.5) * 2;
          if (u < uMo + 1.3) {   // la zona que el agua moja: más oscura, con el brillo del agua que se acaba de ir
            const k = sv((u - uMo) / 1.3), b = clamp(1 - Math.abs(u - UO - 2.2) / 2.4, 0, 1) * (0.25 + 0.75 * ruido(u, v, 3, 4)) * (0.4 + 0.6 * ruido(u, v, 9, 9));
            return cMojada.clone().lerp(cBrillo, b * 0.6).lerp(cArena, k).multiplyScalar(0.94 + 0.08 * g);
          }
          let c = cArena.clone().lerp(cArenaC, clamp((n - 0.5) * 1.6, 0, 0.6)).lerp(cArenaO, clamp((0.45 - m) * 1.4, 0, 0.5));
          if (u < UB) c.lerp(cMojada, clamp((UB - u) / (UB - UO) * 0.45, 0, 0.35));
          if (u > UD) c.lerp(cTierra, clamp((u - UD - 12) / 10, 0, 1) * 0.7);
          return c.multiplyScalar(0.92 + 0.1 * g);
        };
        const suelo = malla.nueva(), fino = malla.nueva(), solido = malla.nueva(), plantas = malla.nueva(), pasto = malla.nueva(), tierra = malla.nueva();
        losa(suelo, UO - 2, UF, -40, 40, 0.8, 1.0, (u) => hP(u), colPlaya);
        for (const [v0, v1] of [[-LV, -40], [40, LV]]) losa(suelo, UO - 2, UF, v0, v1, 2, 6, (u) => hP(u), colPlaya);
        losa(tierra, UF, UF + UT, -LV, LV, 6, 8, (u) => hP(u), (u, v) => cTierra.clone().lerp(cVerde2, 0.25 * ruido(u, v, 30, 5)).multiplyScalar(0.88 + 0.14 * ruido(u, v, 7, 6)));
        // (las ondas de la resaca ya no van como rayas fijas: el brillo que deja el agua se mueve con cada ola, abajo)
        // la berma: el escalón de la marea alta y su línea de restos (palitos, conchas, algas) y algún tronco varado
        for (let i = 0; i < 700; i++) {
          const v = (hz(i, 20) - 0.5) * 160, u = UB + 0.25 + 0.5 * (ruido(0, v, 7, 21) - 0.5) + 0.35 * (hz(i, 22) - 0.5), q = hz(i, 23), rot = TAU * hz(i, 24);
          if (Math.abs(v - VL0) < 7 && Math.abs(u - UL) < 3) continue;
          const h = hP(u) + 0.01;
          if (q < 0.45) { const l = 0.08 + 0.3 * hz(i, 25); twu(fino, u, v, h, u + l * Math.cos(rot), v + l * Math.sin(rot), h + 0.005, 0.012, 4, cMaderaV.clone().multiplyScalar(0.85 + 0.2 * hz(i, 26))); }
          else if (q < 0.75) gema(solido, E(u, v, h), 0.025 * M, 0.012 * M, 0.02 * M, rot, cConcha.clone().multiplyScalar(0.85 + 0.2 * hz(i, 27)));
          else gema(solido, E(u, v, h), 0.08 * M, 0.02 * M, 0.05 * M, rot, cAlga.clone().multiplyScalar(0.85 + 0.25 * hz(i, 28)));
        }
        for (let i = 0; i < 7; i++) {   // troncos varados: un tronco gris con su par de raíces o ramas cortadas
          const v = (hz(i, 30) - 0.5) * 120, u = UB + 1 + 5 * hz(i, 31), l = 1.5 + 2.5 * hz(i, 32), a = (hz(i, 33) - 0.5) * 1.2, rr = 0.09 + 0.08 * hz(i, 34);
          if (Math.abs(v) < 6 || Math.abs(v - VL0) < 12) continue;
          const u1 = u + l * Math.sin(a), v1 = v + l * Math.cos(a);
          twu(solido, u, v, hP(u) + rr * 0.6, u1, v1, hP(u1) + rr * 0.5, rr, 12, cMaderaV, cMaderaV.clone().multiplyScalar(0.8), rr * 0.75);
          for (let b = 0; b < 2; b++) { const f = 0.2 + 0.6 * b, bu = u + (u1 - u) * f, bv = v + (v1 - v) * f, ga = TAU * hz(i * 2 + b, 35);
            twu(solido, bu, bv, hP(bu) + rr, bu + 0.5 * Math.cos(ga), bv + 0.5 * Math.sin(ga), hP(bu) + rr + 0.3, rr * 0.35, 6, cMaderaV, null, rr * 0.15); }
        }
        // la arena negra volcánica de cerca y a 15–40 m: granos y piedritas (triángulos girados, más claros y más oscuros), conchas
        // sueltas, las ondulitas que deja el viento en la arena seca y las marcas de ola (arcos de arena fina que dejó cada
        // subida del agua, con los mismos lóbulos que la lámina)
        const tri = (acc, u, v, r0, rot, h, c) => { const P = [0, 1, 2].map((q) => { const g = rot + TAU * q / 3 + 0.5 * (hz(q, 44 + (u * 13 | 0)) - 0.5); return [u + r0 * Math.cos(g), v + r0 * Math.sin(g), h]; });
          cara(acc, P.map(([a, b, hh]) => E(a, b, hh)).concat([E(P[2][0], P[2][1], P[2][2])]), c, [0, 1, 0]); };
        for (let i = 0; i < 4200; i++) {
          const u = UO + 3.5 + (UD + 6 - UO - 3.5) * hz(i, 40), v = (hz(i, 41) - 0.5) * 110, r0 = 0.015 + 0.04 * Math.pow(hz(i, 42), 2), q = hz(i, 43);
          if (Math.hypot(u, v) < 1.4) continue;
          tri(fino, u, v, r0, TAU * hz(i, 45), hP(u) + 0.006, q < 0.45 ? cArenaC.clone().multiplyScalar(1.0 + 0.15 * hz(i, 46)) : cArenaO.clone().multiplyScalar(0.8 + 0.12 * hz(i, 46)));
        }
        for (let i = 0; i < 520; i++) {   // conchas sueltas: claras, chatas, de 3 a 8 cm
          const u = UO + 3 + (UD - UO - 3) * Math.pow(hz(i, 47), 1.3), v = (hz(i, 48) - 0.5) * 110;
          if (Math.hypot(u, v) < 1.4) continue;
          const sz = 0.03 + 0.05 * hz(i, 49);
          gema(solido, E(u, v, hP(u) + 0.008), sz * M, sz * 0.35 * M, sz * 0.75 * M, TAU * hz(i, 39), cConcha.clone().multiplyScalar(0.85 + 0.3 * hz(i, 38)));
        }
        const trazo = (acc, pts, w, c) => { for (let k = 1; k < pts.length; k++) { const [u0, v0] = pts[k - 1], [u1, v1] = pts[k];
          quad(acc, [[u0 - w, v0, hP(u0 - w) + 0.007], [u1 - w, v1, hP(u1 - w) + 0.007], [u1 + w, v1, hP(u1 + w) + 0.007], [u0 + w, v0, hP(u0 + w) + 0.007]], c); } };
        for (let i = 0; i < 700; i++) {   // ondulitas del viento en la arena seca: trazos cortos casi paralelos a la orilla, sombra y luz
          const u = UB + 3.5 + (UD - UB - 2.5) * hz(i, 36), v = (hz(i, 37) - 0.5) * 100, L = 1 + 2.5 * hz(i, 35), n = 6, fz = TAU * hz(i, 34);
          if (Math.hypot(u, v) < 1.6) continue;
          const pts = Array.from({ length: n + 1 }, (_, k) => [u + 0.12 * Math.sin(fz + k * 1.3), v + L * (k / n - 0.5)]);
          trazo(fino, pts, 0.025, cArena.clone().multiplyScalar(0.88));
          trazo(fino, pts.map(([a, b]) => [a + 0.06, b]), 0.018, cArena.clone().multiplyScalar(1.07));
        }
        // (b1, 3.ª, 2.ª vuelta) sin las marcas de ola en arcos largos: con la luz rasante de la tarde se leían como cables tendidos
        for (let m = 0; m < 0; m++) {
          const R0 = 2.2 + 0.75 * m + 0.4 * hz(m, 33), cM = cArena.clone().lerp(cArenaC, 0.6).multiplyScalar(1.0 + 0.06 * hz(m, 32));
          let seg = [];
          for (let k = 0; k <= 300; k++) {
            const v = -75 + 150 * k / 300, sigue = ruido(v, m * 7, 5, 31) > 0.5;
            const u = UO + R0 + 0.45 * Math.sin(v * 0.42 + S + 0.8 * Math.sin(v * 0.13)) + 0.5 * (ruido(v, m * 3, 4, 30) - 0.5);
            if (sigue) seg.push([u, v]); if ((!sigue || k === 300) && seg.length > 1) { trazo(fino, seg, 0.022, cM); seg = []; } else if (!sigue) seg = [];
          }
        }
        // ================= la duna: vegetación de playa escasa (rastreras con hojas, matas y zacate)
        const mata = (u, v, R, k, acc) => {
          const nr = 4 + Math.floor(4 * hz(k, 50)), h0 = hP(u);
          for (let b = 0; b < nr; b++) {
            const a = TAU * hz(k * 11 + b, 51), inc = 0.4 * hz(k * 11 + b, 52), hh = R * (0.7 + 0.5 * hz(k * 11 + b, 53)), tu = u + Math.cos(a) * inc * R, tv = v + Math.sin(a) * inc * R;
            twu(acc, u, v, h0, tu, tv, h0 + hh, 0.02, 5, cTronco, null, 0.008);
            gema(acc, E(tu, tv, h0 + hh), R * 0.35 * M, R * 0.25 * M, R * 0.35 * M, TAU * hz(k * 11 + b, 55), (hz(k, 56) < 0.5 ? cVerde : cVerde2).clone().multiplyScalar(0.85 + 0.25 * hz(k * 11 + b, 57)), true);
          }
        };
        const rastrera = (u, v, k) => {   // un guía que se arrastra sobre la arena con hojas de dos lóbulos y alguna flor
          let a = TAU * hz(k, 60), uu = u, vv = v; const n = 6 + Math.floor(8 * hz(k, 61));
          for (let j = 0; j < n; j++) {
            a += (hz(k * 17 + j, 62) - 0.5) * 0.9; const l = 0.35 + 0.2 * hz(k * 17 + j, 63), u1 = uu + l * Math.cos(a), v1 = vv + l * Math.sin(a);
            if (u1 < UD - 3) break;
            twu(plantas, uu, vv, hP(uu) + 0.015, u1, v1, hP(u1) + 0.015, 0.008, 3, cVerde2);
            for (const s of [-1, 1]) { const lu = u1 + s * 0.07 * Math.sin(a), lv = v1 - s * 0.07 * Math.cos(a), hh = hP(lu) + 0.04;
              gema(plantas, E(lu, lv, hh), 0.07 * M, 0.015 * M, 0.06 * M, a + s * 0.6, (hz(k * 17 + j + s, 64) < 0.5 ? cVerde : cVerde2).clone().multiplyScalar(0.9 + 0.2 * hz(k * 17 + j, 65))); }
            if (hz(k * 17 + j, 66) < 0.12) gema(plantas, E(u1, v1, hP(u1) + 0.08), 0.04 * M, 0.03 * M, 0.04 * M, 0, cFlor, true);
            uu = u1; vv = v1;
          }
        };
        const manojo = (u, v, alto, nb, k) => {
          for (let b = 0; b < nb; b++) {
            const a = TAU * hz(k * 13 + b, 70), dd = 0.12 * hz(k * 13 + b, 71), uu = u + dd * Math.cos(a), vv = v + dd * Math.sin(a);
            const inc = 0.5 * alto * hz(k * 13 + b, 72), ia = TAU * hz(k * 13 + b, 73), hh = alto * (0.6 + 0.45 * hz(k * 13 + b, 74)), w = 0.02, h0 = hP(uu);
            const tu = uu + inc * Math.cos(ia), tv = vv + inc * Math.sin(ia), c0 = (hz(k, 76) < 0.5 ? cVerde2 : cSeco).clone().multiplyScalar(0.85 + 0.2 * hz(k * 13 + b, 75));
            const P = [E(uu - w * Math.sin(ia), vv + w * Math.cos(ia), h0), E(uu + w * Math.sin(ia), vv - w * Math.cos(ia), h0), E(tu, tv, h0 + hh)];
            const q = pasto.pos.length / 3;
            for (let j = 0; j < 3; j++) { const c = j < 2 ? c0.clone().multiplyScalar(0.75) : c0; pasto.pos.push(P[j][0], P[j][1], P[j][2]); pasto.col.push(c.r, c.g, c.b); }
            pasto.idx.push(q, q + 1, q + 2);
          }
        };
        for (let i = 0; i < 150; i++) { const u = UD - 1 + 22 * Math.pow(hz(i, 80), 0.8), v = (hz(i, 81) - 0.5) * 2 * 120; if (ruido(u, v, 14, 82) < 0.42) continue; rastrera(u, v, i); }
        for (let i = 0; i < 160; i++) { const u = UD + 2 + 20 * hz(i, 83), v = (hz(i, 84) - 0.5) * 2 * 150; if (ruido(u, v, 12, 85) < 0.5) continue; mata(u, v, 0.35 + 0.6 * hz(i, 86), i, plantas); }
        for (let i = 0; i < 420; i++) { const u = UD + 1 + 21 * hz(i, 87), v = (hz(i, 88) - 0.5) * 2 * 160; if (ruido(u, v, 10, 89) < 0.45) continue; manojo(u, v, 0.25 + 0.35 * hz(i, 90), 7, i); }
        // ================= detrás: bosque seco disperso, una parcela de cultivo y casas bajas (sin luces)
        const arbol = (u, v, alto, k) => {
          const h0 = hP(u), lean = (hz(k, 101) - 0.5) * 0.15, tu = u + alto * 0.45 * lean, tv = v;
          twu(solido, u, v, h0 - 0.1, tu, tv, h0 + alto * 0.55, 0.12 + 0.05 * hz(k, 102), 8, cTronco, null, 0.08);
          const nb = 3 + Math.floor(3 * hz(k, 103));
          for (let b = 0; b < nb; b++) {
            const a = TAU * (b / nb + 0.2 * hz(k * 7 + b, 104)), l = alto * (0.25 + 0.15 * hz(k * 7 + b, 105)), bu = tu + l * Math.cos(a), bv = tv + l * Math.sin(a), bh = h0 + alto * (0.75 + 0.15 * hz(k * 7 + b, 106));
            twu(solido, tu, tv, h0 + alto * 0.5, bu, bv, bh, 0.06, 6, cTronco, null, 0.03);
            gema(plantas, E(bu, bv, bh + 0.2), alto * 0.22 * M, alto * 0.12 * M, alto * 0.22 * M, TAU * hz(k * 7 + b, 107), (hz(k, 108) < 0.5 ? cVerde2 : cSeco).clone().lerp(cVerde, 0.3).multiplyScalar(0.8 + 0.25 * hz(k * 7 + b, 109)), true);
          }
        };
        for (let i = 0; i < 110; i++) { const u = UF + 6 + (UT - 20) * Math.pow(hz(i, 110), 0.9), v = (hz(i, 111) - 0.5) * 2 * (LV - 10);
          if (u < UF + 60 && Math.abs(v - 35) < 22) continue;   // la parcela
          if (ruido(u, v, 40, 112) < 0.35) continue; arbol(u, v, 4 + 5 * hz(i, 113), i); }
        { const pu0 = UF + 14, pu1 = UF + 52, pv0 = 15, pv1 = 55;   // la parcela: surcos y matas bajas en hilera
          for (let k = 0; k < 18; k++) { const v = pv0 + (pv1 - pv0) * (k + 0.5) / 18, h = hP(pu0);
            quad(tierra, [[pu0, v - 0.45, h + 0.02], [pu1, v - 0.45, h + 0.02], [pu1, v + 0.45, h + 0.02], [pu0, v + 0.45, h + 0.02]], cSurco.clone().multiplyScalar(0.92 + 0.1 * hz(k, 115)));
            for (let j = 0; j < 22; j++) { const u = pu0 + 0.8 + (pu1 - pu0 - 1.6) * j / 21; gema(plantas, E(u, v, h + 0.35), 0.3 * M, 0.35 * M, 0.3 * M, TAU * hz(k * 31 + j, 116), cMilpa.clone().multiplyScalar(0.85 + 0.25 * hz(k * 31 + j, 117))); } } }
        const casa = (u, v, la, lb, ha, k) => {   // block encalado, techo de lámina a un agua, puerta y ventana oscuras
          const h0 = hP(u), X = (x, y, z) => E(u + x, v + z, h0 + y), C = [u, h0 + ha / 2, v];
          const cajaP = (x0, x1, y0, y1, z0, z1, col) => { const F = [[[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]]];
            for (const q of F) { const V = q.map((a) => X(a[0], a[1], a[2])), m = [(q[0][0] + q[2][0]) / 2 - (x0 + x1) / 2, 0, -((q[0][2] + q[2][2]) / 2 - (z0 + z1) / 2)]; const d = dirW(m[0], -m[2]); cara(solido, V, col, [d[0], 0, -d[1]]); } };
          cajaP(-la / 2, la / 2, 0, ha, -lb / 2, lb / 2, cMuro.clone().multiplyScalar(0.9 + 0.15 * hz(k, 120)));
          cajaP(-la / 2 - 0.02, la / 2 + 0.02, 0, 0.4, -lb / 2 - 0.02, lb / 2 + 0.02, cMuro.clone().multiplyScalar(0.7));
          cajaP(-la / 2 - 0.03, -la / 2, 0, 2.0, -0.45, 0.45, cOjo); cajaP(-la / 2 - 0.03, -la / 2, 1.0, 1.8, 1.2, 2.2, cOjo);
          cara(solido, [X(-la / 2 - 0.4, ha + 0.5, -lb / 2 - 0.3), X(-la / 2 - 0.4, ha + 0.5, lb / 2 + 0.3), X(la / 2 + 0.4, ha - 0.1, lb / 2 + 0.3), X(la / 2 + 0.4, ha - 0.1, -lb / 2 - 0.3)], cLamina.clone().multiplyScalar(0.9 + 0.15 * hz(k, 121)), [0, 1, 0]);
          void C;
        };
        for (let i = 0; i < 6; i++) { const u = UF + 60 + 60 * hz(i, 125), v = -150 + 300 * (i + hz(i, 126)) / 6; if (Math.abs(v - 35) < 25) continue; casa(u, v, 6 + 3 * hz(i, 127), 4 + 2 * hz(i, 128), 2.6, i); }
        // ================= las mallas fijas
        poner(suelo, { desfase: 1, textura: 1.0 }, 1);
        poner(tierra, { desfase: 1, textura: 0.4 }, 1);
        poner(fino, { desfase: 2 }, 2);
        poner(solido, { desfase: 1 }, 3);
        poner(plantas, {}, 3);
        poner(pasto, {}, 3);

        // ================= el mar (2026-12-11, «el mar necesita mejora»): UN color del agua por la distancia a la orilla
        // (verde azulado claro donde rompe, más oscuro mar adentro, más claro hacia el horizonte), el mismo para el mar fijo
        // de lejos y la superficie que se mueve: sin bandas ni bordes. m-b5: el mar llega hasta el horizonte (≈ 4 km, donde la
        // bruma lo funde con el cielo) y sube suave lejos de la orilla para que nada del mundo de atrás asome «del otro lado».
        const OLA = clamp(p.oleaje === undefined || p.oleaje === null ? 0.6 : +p.oleaje, 0, 1);
        // (b1, 2.ª) la superficie que se mueve llega a 110 m (UW0) y se funde con el mar quieto: sus olas nacen en 0 a ≈ 75 m y
        // todo lo que la distingue (relieve, cara, espuma) se apaga hacia su borde; ya no hay costura recta a 40 m
        const marL = malla.nueva(), U40 = UO - 40, VWM = LV + 60, UW0 = UO - 110;
        // (2026-12-11, b1) el agua sube despacio mar adentro (tapa lo que el ambiente siembra más allá de la orilla) y de modo que
        // el ángulo con que se ve SIEMPRE crece con la distancia (el término d² lo abre): lo que queda más allá de la bruma
        // (≈ 3–9 km, ya del color del cielo) ocupa una franja propia encima de la parte a medio hundir, y el horizonte se funde
        // con el cielo, sin la cresta a 200 m ni el borde a 4 km que dejaban una franja de borde recto encima del mar
        const D0 = 120, PM = 0.075, C2 = 1.2e-5, hMar = (u) => { const d = Math.max(0, U40 - u); return (d < D0 ? PM * d * d / (2 * D0) : PM * (d - D0 / 2)) + C2 * d * d; };
        const cFondo = lin(COL.fondo2 || COL.fondo).lerp(lin(COL.fondo), 0.5);
        // (b1, 3.ª, 2.ª vuelta) el agua SIEMPRE más oscura que la espuma y que el cielo: de noche azul petróleo; de tarde, oscura con un
        // poco del cálido de la arena (el naranja lo pone la hora encima)
        const cHoriz = noche ? cMar.clone().lerp(cFondo, 0.45).lerp(tonos.muro, 0.04).multiplyScalar(0.85) : cMar.clone().lerp(tonos.arena, 0.18).multiplyScalar(0.62);
        const cOrilla = tonos.agua.clone().lerp(tonos.verde, 0.3).lerp(tonos.muro, 0.12).multiplyScalar(noche ? 0.9 : 0.78);
        const cMedio = tonos.agua.clone().lerp(tonos.arena, noche ? 0 : 0.08).multiplyScalar(noche ? 0.8 : 0.68), cProf = tonos.agua.clone().lerp(tonos.asfalto, 0.18).lerp(tonos.arena, noche ? 0 : 0.1).multiplyScalar(noche ? 0.55 : 0.5);
        const colMar = (u, v) => { const d = Math.max(0, UO - u);
          return cOrilla.clone().lerp(cMedio, sv(d / 14)).lerp(cProf, sv((d - 10) / 90)).lerp(cHoriz, sv((d - 160) / 620))
            .multiplyScalar((noche ? 1 : 0.72) * (0.95 + 0.07 * ruido(u, v, 30, 130) + 0.035 * ruido(u * 1.6, v, 7, 137) * (1 - sv((d - 50) / 45)))); };
        const lMar = sombra(0, 1, 0), marRed = (u0, u1, v0, v1, cu, cv, dh) => {   // una red sin sombreado de pendiente: el mar se ve plano
          const nu = Math.max(1, Math.round((u1 - u0) / cu)), nv = Math.max(1, Math.round((v1 - v0) / cv)), q0 = marL.pos.length / 3;
          for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const uu = u0 + (u1 - u0) * i / nu, vv = v0 + (v1 - v0) * j / nv, P = E(uu, vv, hMar(uu) - (dh || 0)), c = colMar(uu, vv);
            marL.pos.push(P[0], P[1], P[2]); marL.col.push(c.r * lMar, c.g * lMar, c.b * lMar); }
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = q0 + i * (nv + 1) + j, b = a + nv + 1; marL.idx.push(a, b, b + 1, a, b + 1, a + 1); } };
        marRed(UO - 400, UW0 + 12, -1400, 1400, 10, 20, 0.06);   // (b1, 2.ª) entra 12 m bajo la que se mueve: sin rendija
        marRed(UO - 4200, UO - 400, -4200, 4200, 150, 300);
        marRed(UO - 9000, UO - 4200, -16000, 16000, 400, 1000);   // (b1) hasta donde la bruma ya es cielo
        for (const [v0, v1] of [[-16000, -4200], [4200, 16000]]) marRed(UO - 4200, UO - 400, v0, v1, 300, 1000);
        for (const [v0, v1] of [[-16000, -1400], [1400, 16000]]) marRed(UO - 400, UO + 0.6, v0, v1, 40, 1000);
        // a los lados de la superficie que se mueve (más allá de la playa), el mar cercano quieto con el mismo color
        for (const [v0, v1] of [[-1400, -VWM], [VWM, 1400]]) marRed(UW0, UO + 0.6, v0, v1, 4, 40);
        poner(marL, { desfase: 1 }, 1);
        // las columnas a lo largo de la orilla: densas en el centro, más abiertas a los lados (x −1…1 → v)
        const vDe = (x, VM) => VM * x * (0.45 + 0.55 * x * x);
        // la superficie que se mueve: de 110 m mar adentro hasta la orilla, filas más densas cerca de donde rompe
        const NUw = 84, NVw = 150, UW1 = UO + 0.6;
        const uW = Array.from({ length: NUw + 1 }, (_, i) => UW0 + (UW1 - UW0) * (1 - Math.pow(1 - i / NUw, 1.8)));
        const vW = Array.from({ length: NVw + 1 }, (_, j) => vDe(2 * j / NVw - 1, VWM));
        const gW = new THREE.BufferGeometry(), posW = new Float32Array((NUw + 1) * (NVw + 1) * 3), colW = new Float32Array((NUw + 1) * (NVw + 1) * 3), idxW = [];
        for (let i = 0; i < NUw; i++) for (let j = 0; j < NVw; j++) { const a = i * (NVw + 1) + j, b = a + NVw + 1; idxW.push(a, b, b + 1, a, b + 1, a + 1); }
        gW.setAttribute("position", new THREE.BufferAttribute(posW, 3)); gW.setAttribute("color", new THREE.BufferAttribute(colW, 3)); gW.setIndex(idxW);
        const matW = malla.material({ desfase: 1 }); mats.push(matW);
        const mW = new THREE.Mesh(gW, matW); mW.frustumCulled = false; mW.renderOrder = 2; scene.add(mW);
        // la lámina que sube por la arena y se retira (opaca: su borde toma el color de la arena mojada, sin línea)
        const NSw = 200, NRs = 6, FRs = [0, 0.3, 0.55, 0.75, 0.9, 1];
        const vS = Array.from({ length: NSw + 1 }, (_, j) => vDe(2 * j / NSw - 1, LV));
        // (b1, 3.ª) `luzK`: de noche, cuánto de su color NO apaga la hora (la luna en la espuma y en la arena mojada: blanco
        // azulado que se lee, no un neón); de día no se usa
        const malla2 = (nr, nc, op, orden, luzK) => {   // una red de nr filas × (nc + 1) columnas que se rehace cada cuadro
          const g = new THREE.BufferGeometry(), pos = new Float32Array(nr * (nc + 1) * 3), col = new Float32Array(nr * (nc + 1) * 3), idx = [];
          const conLuz = luzK > 0 && (noche || luzK >= 1);   // luzK ≥ 1: también de día (luzK − 1 es su valor)
          if (conLuz) { g.setAttribute("aLuz", new THREE.BufferAttribute(new Float32Array(nr * (nc + 1)).fill(luzK >= 1 ? luzK - 1 : luzK), 1)); op = { ...op, luz: true }; }
          for (let r = 0; r < nr - 1; r++) for (let j = 0; j < nc; j++) { const a = r * (nc + 1) + j, b = a + nc + 1; idx.push(a, b, b + 1, a, b + 1, a + 1); }
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
          const mat = malla.material(op); mats.push(mat); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m);
          return { g, pos, col, nr, nc };
        };
        const lam = malla2(NRs, NSw, { desfase: 3, textura: 0.5 }, 3);
        // el brillo de la arena mojada que el agua acaba de dejar (suma luz: donde está seca no se ve)
        const NRb = 12, brillo = malla2(NRb, NSw, { aditivo: true, desfase: 2 }, 3, 0.6);
        // la espuma (suma luz; donde no hay espuma es negra y no se ve): una franja por ola que rompe y la del borde de la lámina,
        // de tres filas (detrás, centro, frente) para que su borde sea irregular y no una línea
        // (b1) cinco filas por franja (0 · detrás · centro · delante · 0): la espuma es una mancha con ancho, borde y centro que
        // cambian a lo largo de la orilla, no una raya
        const NF = 4, NSf = 400, RF = 5, espuma = malla2(RF * (NF + 1), NSf, { aditivo: true, desfase: 4 }, 5, noche ? 0.55 : 1.4);   // de tarde, blanca cálida: la hora no la apaga del todo
        { // sin cuadros entre una franja y la siguiente: rehace el índice por franja
          const idx = [], nc = NSf;
          for (let k = 0; k <= NF; k++) for (let r = 0; r < RF - 1; r++) for (let j = 0; j < nc; j++) { const a = (k * RF + r) * (nc + 1) + j, b = a + nc + 1; idx.push(a, b, b + 1, a, b + 1, a + 1); }
          espuma.g.setIndex(idx); }
        const vF = Array.from({ length: NSf + 1 }, (_, j) => vDe(2 * j / NSf - 1, LV + 40));
        // (b1, 3.ª, 2.ª vuelta) sin labio con altura: a 15–40 m una pared de espuma se lee como cerro; las olas se cuentan con líneas de espuma

        // ================= los rastros de la parlama (ordenados por s: la fase recorta con drawRange)
        const rastro = (P, acc, k0) => {
          const cortes = [], ds = 0.3, n = Math.ceil(P.largo / ds);
          for (let i = 0; i < n; i++) {
            const s0 = i * ds, s1 = Math.min(P.largo, s0 + ds), [u0, v0, du0, dv0] = P.en(s0), [u1, v1, du1, dv1] = P.en(s1);
            const lav = clamp((Math.min(u0, u1) - UO - 1.2) / 2.5, 0, 1);   // lo que el agua lava
            if (lav > 0.02) {
              const w = 0.375, c = colPlaya(u0, v0).lerp(cRemov, 0.45 * lav), ce = colPlaya(u0, v0).lerp(cRemov, 0.85 * lav);
              const L0 = [u0 - dv0 * w, v0 + du0 * w], R0 = [u0 + dv0 * w, v0 - du0 * w], L1 = [u1 - dv1 * w, v1 + du1 * w], R1 = [u1 + dv1 * w, v1 - du1 * w];
              quad(acc, [[R0[0], R0[1], hP(R0[0]) + 0.012], [R1[0], R1[1], hP(R1[0]) + 0.012], [L1[0], L1[1], hP(L1[0]) + 0.012], [L0[0], L0[1], hP(L0[0]) + 0.012]], c);
              // los bordes: la arena que las aletas empujan a los lados (lomitos)
              for (const sg of [-1, 1]) { const a0 = [u0 - sg * dv0 * (w + 0.06), v0 + sg * du0 * (w + 0.06)], a1 = [u1 - sg * dv1 * (w + 0.06), v1 + sg * du1 * (w + 0.06)];
                const b0 = [u0 - sg * dv0 * (w - 0.04), v0 + sg * du0 * (w - 0.04)], b1 = [u1 - sg * dv1 * (w - 0.04), v1 + sg * du1 * (w - 0.04)];
                quad(acc, [[b0[0], b0[1], hP(b0[0]) + 0.014], [b1[0], b1[1], hP(b1[0]) + 0.014], [a1[0], a1[1], hP(a1[0]) + 0.035 * lav], [a0[0], a0[1], hP(a0[0]) + 0.035 * lav]], ce, [0, 1, 0]); }
              // las huellas de las aletas, alternadas y poco hondas (sin surco de cola en el centro)
              const sg = i % 2 ? 1 : -1, cu = (u0 + u1) / 2 - sg * dv0 * 0.2, cv = (v0 + v1) / 2 + sg * du0 * 0.2, ch = cHuella.clone().lerp(colPlaya(cu, cv), 1 - lav);
              const fu = du0 * 0.7 - sg * dv0 * 0.7, fv = dv0 * 0.7 + sg * du0 * 0.7, gu = -fv, gv = fu, lh = 0.16, wh = 0.04;
              quad(acc, [[cu - fu * lh - gu * wh, cv - fv * lh - gv * wh, hP(cu) + 0.016], [cu + fu * lh - gu * wh, cv + fv * lh - gv * wh, hP(cu) + 0.016], [cu + fu * lh + gu * wh, cv + fv * lh + gv * wh, hP(cu) + 0.016], [cu - fu * lh + gu * wh, cv - fv * lh + gv * wh, hP(cu) + 0.016]], ch);
            }
            cortes.push([s1, acc.idx.length]);
          }
          return cortes;
        };
        const accSub = malla.nueva(), accReg = malla.nueva();
        const corteSub = rastro(subP, accSub, 0), corteReg = rastro(regP, accReg, 1);
        const mSub = poner(accSub, { desfase: 3 }, 2), mReg = poner(accReg, { desfase: 3 }, 2);
        // el nido: el hoyo genérico del cuerpo, la arena amontonada, el hoyo de los huevos y la arena removida al cubrir
        const [nu1, nv1, ndu, ndv] = subP.en(subP.largo), nAng = Math.atan2(ndv, ndu);
        const NX = (x, z) => [x * Math.cos(nAng) - z * Math.sin(nAng), x * Math.sin(nAng) + z * Math.cos(nAng)];   // ejes de la parlama en el nido → (u, v)
        const local = (fn) => { const a = malla.nueva(); fn(a); return a; };
        const disco = (a, cx, cz, rx, rz, h, colIn, colOut, n = 20) => { const q = a.pos.length / 3, [cu, cv] = NX(cx, cz), C = E(nu1 + cu, nv1 + cv, hP(nu1 + cu) + h), l = sombra(0, 1, 0);
          a.pos.push(...C); a.col.push(colIn.r * l, colIn.g * l, colIn.b * l);
          for (let i = 0; i < n; i++) { const g = TAU * i / n, [du, dv] = NX(cx + rx * Math.cos(g) * (0.9 + 0.2 * hz(i, 140)), cz + rz * Math.sin(g) * (0.9 + 0.2 * hz(i, 141))), Pk = E(nu1 + du, nv1 + dv, hP(nu1 + du) + h); a.pos.push(...Pk); a.col.push(colOut.r * l, colOut.g * l, colOut.b * l); }
          for (let i = 0; i < n; i++) a.idx.push(q, q + 1 + i, q + 1 + ((i + 1) % n)); };
        const accPoza = local((a) => { disco(a, 0, 0, 0.75, 0.6, 0.02, cArenaO.clone().multiplyScalar(0.75), cRemov); });
        const accMonton = local((a) => { for (let i = 0; i < 9; i++) { const g = Math.PI + (hz(i, 142) - 0.5) * 2.4, d = 0.75 + 0.45 * hz(i, 143), [du, dv] = NX(d * Math.cos(g), d * Math.sin(g));
          gema(a, E(nu1 + du, nv1 + dv, hP(nu1 + du) + 0.02), (0.18 + 0.15 * hz(i, 144)) * M, (0.05 + 0.04 * hz(i, 145)) * M, (0.14 + 0.1 * hz(i, 146)) * M, TAU * hz(i, 147), cRemov.clone().multiplyScalar(0.92 + 0.15 * hz(i, 148)), true); } });
        const HX = -0.36;   // el hoyo de los huevos, bajo la cola
        const accHoyo = local((a) => { disco(a, HX, 0, 0.17, 0.15, 0.03, cHoyo.clone().multiplyScalar(0.5), cHoyo, 16); disco(a, HX, 0, 0.22, 0.2, 0.025, cRemov, cRemov, 16); });
        const accCubierto = local((a) => { for (let i = 0; i < 5; i++) { const [du, dv] = NX(HX + (hz(i, 150) - 0.5) * 0.4, (hz(i, 151) - 0.5) * 0.4);
          gema(a, E(nu1 + du, nv1 + dv, hP(nu1 + du) + 0.025), 0.22 * M, 0.04 * M, 0.2 * M, TAU * hz(i, 152), cRemov.clone().multiplyScalar(0.95 + 0.1 * hz(i, 153)), true); } });
        const NH = 36, accHuevos = malla.nueva(), corteHuevos = [];
        for (let i = 0; i < NH; i++) {   // los huevos, del fondo hacia arriba (en espiral), cantidad ilustrativa
          const g = i * 2.4, rr = 0.1 * Math.sqrt((i % 12) / 12 + 0.05), capa = Math.floor(i / 12), [du, dv] = NX(HX + rr * Math.cos(g), rr * Math.sin(g));
          elip(accHuevos, E(nu1 + du, nv1 + dv, hP(nu1) + 0.018 + capa * 0.016), 0.021 * M, 0.021 * M, 0.021 * M, cHuevo.clone().multiplyScalar(0.94 + 0.08 * hz(i, 155)), 8, 5);
          corteHuevos.push(accHuevos.idx.length);
        }
        const mPoza = poner(accPoza, { desfase: 4 }, 2), mMonton = poner(accMonton, {}, 3), mHoyo = poner(accHoyo, { desfase: 5 }, 3), mCub = poner(accCubierto, {}, 3), mHuevos = poner(accHuevos, {}, 4);
        // la arena que sale volando al cavar (terrones que vuelan en parábola: función de la fase)
        const geoTerron = (() => { const a = malla.nueva(); gema(a, [0, 0, 0], 0.05, 0.035, 0.04, 0, cRemov, true); return malla.geometria(a); })();
        const matT = malla.material({}); mats.push(matT);
        const terrones = Array.from({ length: 10 }, (_, i) => { const m = new THREE.Mesh(geoTerron, matT); m.frustumCulled = false; m.renderOrder = 4; m.scale.setScalar(M); m.visible = false; scene.add(m); return { m, i }; });

        // ================= la parlama: un grupo con el cuerpo y las cuatro aletas
        const matTo = malla.material({}); mats.push(matTo);
        const tort = new THREE.Group(); tort.scale.setScalar(M); scene.add(tort);
        const mk = (g, x, y, z) => { const m = new THREE.Mesh(g, matTo); m.frustumCulled = false; m.renderOrder = 4; m.position.set(x, y, z); tort.add(m); return m; };
        mk(geoCuerpo, 0, 0, 0);
        const aleta = { DI: mk(geoAD[0], 0.17, 0.08, -0.2), DD: mk(geoAD[1], 0.17, 0.08, 0.2), TI: mk(geoAT[0], -0.24, 0.07, -0.14), TD: mk(geoAT[1], -0.24, 0.07, 0.14) };

        // ================= la liberación: los recipientes, la línea de salida, la barrera; las crías; la gente
        const TINAS = [[UL + 0.9, VL0 - 2.2], [UL + 0.9, VL0], [UL + 0.9, VL0 + 2.2]];
        const accLib = malla.nueva();
        for (const [tu, tv] of TINAS) {   // recipiente genérico: tina redonda de 0.7 m con su borde, el fondo oscuro adentro
          const h0 = hP(tu), C0 = E(tu, tv, h0), C1 = E(tu, tv, h0 + 0.34);
          tubo(accLib, C0, C1, 0.36 * M, 20, cTina, null, 0.38 * M);
          tubo(accLib, E(tu, tv, h0 + 0.33), E(tu, tv, h0 + 0.37), 0.4 * M, 20, cTina.clone().multiplyScalar(1.08), null, 0.4 * M);
          const q = accLib.pos.length / 3, l = sombra(0, 1, 0), F = E(tu, tv, h0 + 0.06); accLib.pos.push(...F); accLib.col.push(cTinaO.r * l, cTinaO.g * l, cTinaO.b * l);
          for (let i = 0; i < 20; i++) { const g = TAU * i / 20, Pk = E(tu + 0.35 * Math.cos(g), tv + 0.35 * Math.sin(g), h0 + 0.06); accLib.pos.push(...Pk); accLib.col.push(cTinaO.r * l, cTinaO.g * l, cTinaO.b * l); }
          for (let i = 0; i < 20; i++) accLib.idx.push(q, q + 1 + i, q + 1 + ((i + 1) % 20));
          // la cara de adentro, más oscura
          for (let i = 0; i < 20; i++) { const g0 = TAU * i / 20, g1 = TAU * (i + 1) / 20, rr = 0.345;
            cara(accLib, [E(tu + rr * Math.cos(g0), tv + rr * Math.sin(g0), h0 + 0.06), E(tu + rr * Math.cos(g1), tv + rr * Math.sin(g1), h0 + 0.06), E(tu + rr * Math.cos(g1), tv + rr * Math.sin(g1), h0 + 0.34), E(tu + rr * Math.cos(g0), tv + rr * Math.sin(g0), h0 + 0.34)], cTinaO, (() => { const d = dirW(-Math.cos((g0 + g1) / 2), -Math.sin((g0 + g1) / 2)); return [d[0], 0, -d[1]]; })()); }
        }
        const conBarrera = p.barrera !== false;
        if (conBarrera) {
          // la línea de salida: un surco recto en la arena
          for (let k = 0; k < 20; k++) { const v0 = VL0 - 5 + 10 * k / 20, v1 = VL0 - 5 + 10 * (k + 1) / 20, h = hP(UL) + 0.012; quad(accLib, [[UL - 0.04, v0, h], [UL + 0.04, v0, h], [UL + 0.04, v1, h], [UL - 0.04, v1, h]], cRemov.clone().multiplyScalar(1.1)); }
          // la barrera: palos cada 2 m y un lazo entre ellos
          const UBr = UL + 4.2, palos = [];
          for (let k = 0; k <= 10; k++) { const v = VL0 - 10 + 2 * k, u = UBr + 0.1 * (hz(k, 160) - 0.5), h0 = hP(u); twu(accLib, u, v, h0 - 0.1, u, v, h0 + 1.0, 0.035, 8, cPalo, cPalo.clone().multiplyScalar(0.8)); palos.push([u, v, h0 + 0.9]); }
          for (let k = 1; k < palos.length; k++) { const [a0, b0, c0] = palos[k - 1], [a1, b1, c1] = palos[k], n = 5;
            for (let j = 0; j < n; j++) { const q0 = j / n, q1 = (j + 1) / n, s0 = 0.08 * Math.sin(Math.PI * q0), s1 = 0.08 * Math.sin(Math.PI * q1);
              twu(accLib, a0 + (a1 - a0) * q0, b0 + (b1 - b0) * q0, c0 + (c1 - c0) * q0 - s0, a0 + (a1 - a0) * q1, b0 + (b1 - b0) * q1, c0 + (c1 - c0) * q1 - s1, 0.01, 4, cLazo); } }
        }
        const mLib = poner(accLib, {}, 3);
        // las crías: una malla que se rehace cada cuadro (posición = función de las fases)
        const NDISCO = 15, NC = clamp(p.crias | 0, 20, 200), gcP = geoCria.attributes.position.array, gcC = geoCria.attributes.color.array, gcI = geoCria.index ? geoCria.index.array : null, nvC = gcP.length / 3;
        const gC = new THREE.BufferGeometry(), posC = new Float32Array(NC * nvC * 3), colC = new Float32Array(NC * nvC * 3), idxC = [];
        for (let i = 0; i < NC; i++) { for (let k = 0; k < nvC * 3; k++) colC[i * nvC * 3 + k] = gcC[k]; if (gcI) for (const ix of gcI) idxC.push(i * nvC + ix); else for (let k = 0; k < nvC; k++) idxC.push(i * nvC + k); }
        gC.setAttribute("position", new THREE.BufferAttribute(posC, 3)); gC.setAttribute("color", new THREE.BufferAttribute(colC, 3)); gC.setIndex(idxC);
        const matC = malla.material({}); mats.push(matC);
        const mC = new THREE.Mesh(gC, matC); mC.frustumCulled = false; mC.renderOrder = 5; scene.add(mC);
        const CE = clamp(+p.cria_escala || 3, 1, 4);
        // los rastros de las crías: un trazo fino de arena removida por cría (NT tramos; se rehace con la fase)
        const NT = 10, gR = new THREE.BufferGeometry(), posR = new Float32Array(NC * (NT + 1) * 2 * 3), colR = new Float32Array(NC * (NT + 1) * 2 * 3), idxR = [];
        for (let i = 0; i < NC; i++) for (let k = 0; k < NT; k++) { const a = (i * (NT + 1) + k) * 2; idxR.push(a, a + 2, a + 3, a, a + 3, a + 1); }
        // el surco: un poco más oscuro que la arena (la sombra del hundimiento), más marcado junto a la cría y casi borrado donde
        // empezó; nunca más claro que la arena, para que no se lea como una cinta levantada
        { const lR = sombra(0, 1, 0), cR0 = cArena.clone().multiplyScalar(0.97), cR1 = cArena.clone().multiplyScalar(oscuro ? 0.8 : 0.88);
          for (let i = 0; i < NC; i++) for (let k = 0; k <= NT; k++) { const c = cR0.clone().lerp(cR1, 0.25 + 0.75 * sv(k / NT)); for (let e = 0; e < 2; e++) colR.set([c.r * lR, c.g * lR, c.b * lR], ((i * (NT + 1) + k) * 2 + e) * 3); } }
        gR.setAttribute("position", new THREE.BufferAttribute(posR, 3)); gR.setAttribute("color", new THREE.BufferAttribute(colR, 3)); gR.setIndex(idxR);
        const matR = malla.material({ desfase: 3 }); mats.push(matR);
        const mR = new THREE.Mesh(gR, matR); mR.frustumCulled = false; mR.renderOrder = 4; scene.add(mR);
        const CRIAS = Array.from({ length: NC }, (_, i) => {
          const tina = i % 3, [tu, tv] = TINAS[tina], g = TAU * hz(i, 170), rr = 0.27 * Math.sqrt(hz(i, 171));
          return { tina, tu: tu + rr * Math.cos(g), tv: tv + rr * Math.sin(g), th: 0.08 + 0.03 * hz(i, 172), ang: TAU * hz(i, 173),
            sal: 0.85 * (i / NC) + 0.04 * hz(i, 174), lv: VL0 - 4.5 + 9 * hz(i, 175), d0: 0.5 * hz(i, 176), llega: 0.92 + 0.08 * hz(i, 177),
            ond: 0.03 + 0.05 * hz(i, 178), ph: TAU * hz(i, 179), vuelve: hz(i, 180) < 0.25, abre: 0.9 + 0.7 * hz(i, 181), fan: (hz(i, 182) - 0.5) * 3 };
        });
        // la gente: dos guardarrecursos junto a los recipientes y el público detrás de la barrera
        const PJ = p.personajes !== false && !!MAQ.GENTE;
        const neutra = (j) => tonos.muro.clone().lerp(cTA, 0.25 + 0.2 * (j % 2)).multiplyScalar(0.85);
        const camisas = [tonos.mal.clone(), tonos.medio.clone(), tonos.bien.clone(), cCosta.clone().multiplyScalar(0.85), tonos.muro.clone().multiplyScalar(0.9), tonos.secundario.clone()];
        const est = { libK: 0, marK: 0 };
        const GR = [[UL + 1.5, VL0 - 1.1, -1, 0], [UL + 1.5, VL0 + 1.2, -1, 0.15]];
        const opGR = { tamano: K, lev: 0, orden: 6, semilla: (S + 3) % 991, color: (j) => neutra(j), pose: (j) => (est.libK > 0 && est.libK < 1 ? { nombre: "cuclillas" } : (est.marK > 0 && j === 1 ? null : { nombre: "de_pie" })) };
        const flGR = PJ ? MAQ.GENTE.flota(ctx, (j) => (j % 2 ? "vecina_urbana" : "vecino_urbano"), 2, opGR) : ctx.flota("persona", 2, opGR);
        const NPub = p.publico === false ? 0 : 13, PUB = [];
        for (let j = 0; j < NPub; j++) { const fila = j < 8 ? 0 : 1, v = VL0 - 8 + 16 * ((fila ? j - 8 : j) + 0.5 * hz(j, 190)) / (fila ? 5 : 8); PUB.push([UL + 4.9 + fila * 0.9 + 0.3 * hz(j, 191), v, -1, (hz(j, 192) - 0.5) * 0.6]); }
        const tipoPub = (j) => { const q = hz(j, 193); return q < 0.28 ? "vecino_urbano" : q < 0.56 ? "vecina_urbana" : q < 0.74 ? "joven_urbano" : q < 0.87 ? "nina" : "nino"; };
        const opPub = { tamano: K, lev: 0, orden: 6, semilla: (S + 11) % 991, color: (j) => camisas[(j * 5 + S) % camisas.length], pose: (j, t) => (j % 4 === 1 ? { nombre: "hablar" } : j % 5 === 3 ? { nombre: "gesticular" } : { nombre: "de_pie" }) };
        const flPub = NPub ? (PJ ? MAQ.GENTE.flota(ctx, tipoPub, NPub, opPub) : ctx.flota("persona", NPub, opPub)) : null;

        const s = { id: p.id, A, UO, UB, UD, UL, M, K, W, E, dirW, hP, base0, ux, uy, noche, hz, mats, est,
          fase0: { llegar: clamp(+p.llegar || 0, 0, 1), cavar: clamp(+p.cavar || 0, 0, 1), poner: clamp(+p.poner || 0, 0, 1), volver: clamp(+p.volver || 0, 0, 1), liberar: clamp(+p.liberar || 0, 0, 1), al_mar: clamp(+p.al_mar || 0, 0, 1) },
          escena: p.escena === "liberacion" ? "liberacion" : "anidacion",
          posW, colW, gW, NUw, NVw, uW, vW, UW0, UW1, hMar, VWM, lam, NSw, NRs, FRs, vS, brillo, NRb, espuma, NF, NSf, RF, vF, OLA, S, colMar, colPlaya, lMar, cSh: noche ? cBlanco.clone().lerp(tonos.agua, 0.3).multiplyScalar(0.22) : cHoriz.clone().lerp(tonos.muro, 0.35).multiplyScalar(0.3), cOrilla, cHoriz, cMarA: tonos.agua.clone(), cEspuma, cEspumaB: noche ? cBlanco.clone().lerp(tonos.agua, 0.2) : cBlanco.clone().lerp(cCosta, 0.08), cMojada, cBrillo, ruido,
          subP, regP, mSub, mReg, corteSub, corteReg, nu1, nv1, nAng, NX, mPoza, mMonton, mHoyo, mCub, mHuevos, corteHuevos, NH, terrones, HX,
          tort, aleta, mLib, gC, posC, gcP, nvC, NDISCO, NC, CRIAS, TINAS, CE, NT, gR, posR, mR, flGR, GR, flPub, PUB, NPub };
        MAQ.PLAYAANIDACION.piezas[p.id] = { fases: () => s.fv || s.fase0, tortuga: () => s.tor || null, crias: () => s.nCrias || 0, centroCrias: () => s.cCrias || null };
        return s;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.35 * kb;
        const { E, W, dirW, M, hP, UO, UL, base0 } = s;
        // ---- la fase manda: lo que escribe un evento; si nadie escribió, el parámetro
        const F = {};
        for (const n of ["llegar", "cavar", "poner", "volver", "liberar", "al_mar"]) { const f = typeof ctx.fase === "function" ? clamp(+ctx.fase(s.id, n) || 0, 0, 1) : 0; F[n] = f > 0 ? f : s.fase0[n]; }
        s.fv = F;
        const lib = s.escena === "liberacion" || F.liberar > 0 || F.al_mar > 0;
        // ---- el mar: NF olas por ciclo de PER s; cada una avanza hacia la orilla, se levanta, rompe en espuma (dónde rompe varía a
        // lo largo de la playa) y su agua sube por la arena y se retira. Todo es función de t (y de v, la posición a lo largo de
        // la orilla): sin términos lineales en v, las crestas quedan casi paralelas a la orilla y el salto de una ola a la
        // siguiente pasa donde su altura y su espuma ya son 0 (nunca una línea que cruce en diagonal).
        { const { OLA, S, NF, ruido, hz, colMar, colPlaya, lMar, hMar, UW0, VWM } = s, PER = 10, TR = 1.4, TS = 7, DV = 74;
          const wig = (v) => 0.05 * Math.sin(v / 41 + S) + 0.035 * Math.sin(v / 17 + 2.1 * S) + 0.06 * (ruido(v, 0, 9, 135) - 0.5);
          // (b1, 2.ª) a los lados de la superficie que se mueve las olas se apagan: se funde con el mar quieto, sin costura
          const ladoW = (v) => sv((VWM - Math.abs(v)) / 50);
          const ola = (v) => { const Wv = [], wg = wig(v), lw = ladoW(v);
            for (let k = 0; k < NF; k++) {
              const raw = t / PER + k / NF + wg + 0.012 * k * Math.sin(v / 29 + k), F = fr(raw), c = Math.floor(raw) + 50, ps = 1 - F;
              const Aw = hz(c * 7 + k, 136), Ap = hz((c - 1) * 7 + k, 136);
              // (b1, 2.ª) cada ola rompe a su distancia: unas en la barra (22–34 m), otras cerca de la orilla (7–15 m); así hay
              // dos o tres crestas que rompen a la vez, a distancias distintas, y no una sola raya a la misma altura
              const zb = hz(c * 7 + k, 156), dR = zb < 0.42 ? 22 + 12 * hz(c * 7 + k, 157) : 7 + 8 * hz(c * 7 + k, 157);
              const pb = clamp((dR - 1 + 4 * (ruido(v, c * 5 + k, 13, 139) - 0.5)) / DV, 0.06, 0.6);
              const shape = ps > pb ? sv((1 - ps) / (1 - pb)) : (0.3 + 0.7 * ps / pb) * sv(ps / 0.04);
              // (b1) la cresta se curva a lo largo de la orilla (lóbulos de 10–40 m, ± 2 m, más marcados mar adentro): ninguna raya recta
              const bend = (2.6 * (ruido(v, c * 31 + k, 23, 151) - 0.5) + 1.4 * (ruido(v, c * 37 + k, 8.5, 152) - 0.5)) * (0.55 + 0.9 * ps);
              // (b1) y su altura cambia a lo largo de ella (tramos de 8–25 m más altos que rompen con más espuma, otros casi planos)
              const hv = 0.55 * ruido(v, c * 41 + k, 17, 153) + 0.45 * ruido(v, c * 43 + k, 6, 154);
              Wv.push({ k, F, ps, c, Aw, Ap, pb, hv, H: Math.min(0.32, (0.12 + 0.5 * Aw) * (0.35 + 1.1 * OLA) * (0.25 + 1.35 * hv) * 0.45) * shape * lw, ub: UO - 1 - DV * ps + bend, an: 0.8 + 3.6 * ps });
            }
            return Wv; };
          const alto = (Wv, u, v) => { let h = 0;
            for (const w of Wv) { const d = u - w.ub; h += w.H * Math.exp(-Math.pow(d / (w.an * (d > 0 ? 0.5 : 1)), 2)); }
            return h + 0.022 * (0.5 + OLA) * Math.sin(u * 0.9 + v * 0.31 - t * 1.4) * Math.sin(v * 0.23 - u * 0.37 + t * 0.8) * sv((u - UW0 - 20) / 30) * sv((UO - 1.5 - u) / 5) * ladoW(v); };
          const runR = (tau, A) => tau < TR ? A * (1 - Math.pow(1 - tau / TR, 2)) : tau < TS ? A * (1 - sv((tau - TR) / (TS - TR))) : 0;
          // el agua que sube por la arena: la mayor de las olas que acaban de llegar. (b1, 2.ª) sube 3–6 m (con oleaje 0.6) y su
          // borde va en lóbulos (las cúspides de la playa, ≈ 20 m, y lo propio de cada ola); entre ola y ola queda una lámina
          // baja que nunca deja ver la orilla recta del mar
          const cusp = (v) => 0.84 + 0.16 * Math.abs(Math.sin(v / 10 + 0.5 * Math.sin(v / 23 + S) + S));
          const sube = (Wv, v) => { let r = 1.0 + 0.8 * ruido(v, 3, 6, 159) + 0.3 * Math.sin(t * 0.7 + v / 13), w0 = null, tau = 0; const cu = cusp(v);
            const As = Wv.map((w) => Math.min(s.UL - UO - 2, (3 + 3 * w.Ap) * (0.55 + 0.75 * OLA) * (0.74 + 0.4 * ruido(v, w.c * 13 + w.k, 7, 138)) * cu + 0.5 * (ruido(v, w.c * 3 + w.k, 1.8, 145) - 0.5)));
            Wv.forEach((w, i) => { const tt = w.F * PER, R = runR(tt, As[i]); if (R > r) { r = R; w0 = w; tau = tt; } });
            return { r, w: w0, tau, As }; };
          // la superficie que se mueve: el color del agua por su distancia a la orilla, la cara de la ola más clara
          { const { posW, colW, NUw, NVw, uW, vW } = s; const cara0 = s.cOrilla.clone().multiplyScalar(1.12);
            for (let j = 0; j <= NVw; j++) { const v = vW[j], Wv = ola(v), lw = ladoW(v);
              for (let i = 0; i <= NUw; i++) {
                const u = uW[i], h = alto(Wv, u, v), hd = alto(Wv, u - 0.5, v) - alto(Wv, u + 0.5, v), P = E(u, v, h + hMar(u)), q = (i * (NVw + 1) + j) * 3;
                posW[q] = P[0]; posW[q + 1] = P[1]; posW[q + 2] = P[2];
                // (b1, 2.ª) hacia su borde (110 m y los lados) toma el color exacto del mar quieto
                const eW = sv((u - UW0 - 6) / 30) * lw;
                const c = colMar(u, v).lerp(cara0, eW * clamp(-hd * 0.8, 0, 0.2)).multiplyScalar(lMar * (1 + eW * (clamp(hd * 1.1, -0.22, 0.14) + 0.06 * (ruido(u * 1.3, v + t * 0.4, 4, 131) - 0.5))));
                // (b1, 2.ª) la espuma que queda detrás de cada ola que ya rompió: manchas chicas (≤ 6 m) que viajan con ella y se
                // deshacen; nunca una franja clara ancha que se lea como nube
                let rs = 0;
                for (const w of Wv) { if (w.ps >= w.pb + 0.02) continue;
                  const d = w.ub - u; if (d < 0.3 || d > 6) continue;
                  const vida = sv((w.pb + 0.02 - w.ps) / 0.05) * (1 - sv((w.pb - w.ps) * DV / 9));
                  const n = ruido(u - w.ub, v, 3.2, w.c * 23 + w.k + 160) * 0.65 + ruido(u - w.ub, v * 1.3, 1.3, w.c * 29 + w.k + 161) * 0.35;
                  rs = Math.max(rs, vida * sv((n - 0.5) / 0.18) * sv((6 - d) / 3) * sv((d - 0.3) / 1.0)); }
                // (b1, 3.ª, 2.ª vuelta) sin teñir la superficie: a 15–40 m esas manchas se juntaban en losas claras; la espuma va solo en líneas
                void rs;
                colW[q] = c.r; colW[q + 1] = c.g; colW[q + 2] = c.b;
              }
            }
            s.gW.attributes.position.needsUpdate = true; s.gW.attributes.color.needsUpdate = true; }
          // la lámina (opaca) y el brillo de la arena mojada (aditivo), por columna a lo largo de la orilla
          { const { lam, brillo, NSw, NRs, FRs, NRb, vS, cOrilla, cSh } = s, nc = NSw + 1, cEsp = s.cEspuma.clone().lerp(cOrilla, 0.3).multiplyScalar(s.noche ? 0.5 : 0.85);
            for (let j = 0; j <= NSw; j++) {
              // (b1, 2.ª) la lámina nace bajo el agua (su primera fila, hundida y a una distancia que cambia): la orilla se ve
              // donde el agua de la ola la corta, nunca como una raya recta
              const v = vS[j], Wv = ola(v), sw = sube(Wv, v), ub = UO + sw.r, u0 = UO - 2.2 - 1.6 * ruido(v, 5, 6, 160);
              for (let r = 0; r < NRs; r++) {
                const f = FRs[r], u = u0 + (ub - u0) * f, h = f === 0 ? -0.07 : Math.max(hP(u), -0.02) + 0.03 * (1 - f) + 0.006, P = E(u, v, h), q = (r * nc + j) * 3;
                lam.pos[q] = P[0]; lam.pos[q + 1] = P[1]; lam.pos[q + 2] = P[2];
                // (b1, 3.ª, 2.ª vuelta) la lámina es AGUA oscura (el color del mar en la orilla) que se vuelve arena mojada en su borde;
                // sin restos de espuma ni el verde claro de la orilla: de lejos se juntaban en una losa clara que tapaba el mar
                const cs = colPlaya(u, v), c = f >= 1 ? cs.multiplyScalar(0.97) : colMar(UO - 3, v).lerp(cs.clone().lerp(s.cMojada, 0.5), sv((f - 0.45) / 0.5));
                // restos de espuma que el agua lleva y trae (manchas claras en el medio de la lámina, se mueven con ella)
                if (false) c.lerp(cEsp, 0.3 * sv((ruido(u * 1.4 - sw.r * 1.4, v, 1.1, 149) - 0.5) / 0.3) * Math.sin(Math.PI * (f - 0.2) / 0.75));
                c.multiplyScalar(lMar * (0.96 + 0.06 * ruido(u * 2, v + t * 0.6, 1.5, 144)));
                lam.col[q] = c.r; lam.col[q + 1] = c.g; lam.col[q + 2] = c.b;
              }
              // (b1, 2.ª) de 0.3 m bajo la orilla a 8 m arriba: la franja que el agua acaba de dejar refleja el cielo y se apaga
              // despacio (≈ 3 s), a manchas; la arena mojada de siempre, más abajo, apenas brilla
              for (let r = 0; r < NRb; r++) {
                const rr = -0.3 + 8.3 * r / (NRb - 1), u = UO + rr, P = E(u, v, Math.max(hP(u), -0.02) + 0.004), q = (r * nc + j) * 3;
                let I = 0.1 * sv(1 - rr / 5.5) * ruido(u, v, 4, 162);
                Wv.forEach((w, i) => { const A = sw.As[i], tt = w.F * PER; if (rr >= A || rr < 0) return;
                  const y = 1 - rr / A, x = 0.5 - Math.sin(Math.asin(clamp(1 - 2 * y, -1, 1)) / 3), tu = TR + (TS - TR) * x;
                  if (tt > tu) I = Math.max(I, Math.exp(-(tt - tu) / 3.2)); });
                // a manchas (el agua se va antes de unos tramos que de otros) y nunca blanco: un reflejo, no una franja
                I = Math.min(I, 0.7) * (0.55 + 0.5 * ruido(u * 1.5, v, 2.5, 146)) * (0.25 + 0.75 * sv((ruido(u * 0.7, v, 6, 166) - 0.25) / 0.4)) * (rr < sw.r ? 0 : 1);
                brillo.pos[q] = P[0]; brillo.pos[q + 1] = P[1]; brillo.pos[q + 2] = P[2];
                brillo.col[q] = cSh.r * I; brillo.col[q + 1] = cSh.g * I; brillo.col[q + 2] = cSh.b * I;
              }
            }
            for (const m of [lam, brillo]) { m.g.attributes.position.needsUpdate = true; m.g.attributes.color.needsUpdate = true; } }
          // la espuma: la de cada ola desde que rompe hasta que llega y la del borde de la lámina (fuerte al subir, se deshace al
          // bajar). (b1, 2.ª) a manchas con cortes (tramos de 3–15 m con huecos), el centro ondula 1–3 m a lo largo de la orilla,
          // se abre en abanico tras romper y se apaga mientras viaja; de noche, blanco azulado y tenue (luz de luna), no neón
          { const { espuma, NSf, vF, noche, RF } = s, cEspuma = s.cEspumaB, nc = NSf + 1, kN = noche ? 0.62 : 0.85;
            const pon = (fila, j, u, v, h, a) => { const P = E(u, v, h), q = (fila * nc + j) * 3, A = Math.max(0, a) * kN;
              espuma.pos[q] = P[0]; espuma.pos[q + 1] = P[1]; espuma.pos[q + 2] = P[2];
              espuma.col[q] = cEspuma.r * A; espuma.col[q + 1] = cEspuma.g * A; espuma.col[q + 2] = cEspuma.b * A; };
            for (let j = 0; j <= NSf; j++) {
              // (b1, 3.ª, 2.ª vuelta) lejos a lo largo de la orilla la espuma se amontona en pantalla en una franja clara: se apaga más allá de ±70 m
              const v = vF[j], Wv = ola(v), lado = sv((LV - 8 - Math.abs(v)) / 25) * (0.25 + 0.75 * sv((110 - Math.abs(v)) / 40));
              for (const w of Wv) {
                const roto = (w.pb - w.ps) * DV;   // metros que lleva desde que rompió
                const a = lado * sv((w.pb + 0.03 - w.ps) / 0.06) * sv(w.ps / 0.04) * (0.5 + 0.5 * Math.exp(-Math.max(0, roto) / 12)) * sv((w.ub - UW0 - 30) / 20) * (w.pb > 0.25 ? 0.3 : 1);
                // (b1, 3.ª, 2.ª vuelta) una LÍNEA de espuma fina (≈ 0.3 m) y rota, casi paralela a la orilla con curva suave, que
                // viaja hacia la arena; detrás, manchas que se abren a medida que llega; nunca una franja ancha clara
                const sem = w.c * 17 + w.k, n2 = ruido(v, sem, 2.3, 148), n3 = ruido(v, sem, 1.1, 141);
                const corte = sv((ruido(v, sem, 4.5, 157) - 0.38) / 0.12) * sv((ruido(v, sem + 3, 1.5, 163) - 0.3) / 0.14);   // rota: ≈ la mitad son huecos
                const llega = sv((0.14 - w.ps) / 0.09), abre = sv((roto - 2) / 9);
                const linea = (noche ? 1 : 1.7) * corte * (0.6 + 0.4 * n3) * (1 - llega + llega * sv((n3 - 0.35) / 0.3)) * (0.55 + 0.45 * sv((w.hv - 0.15) / 0.4));
                const encaje = sv((ruido(v * 1.4, sem + 9, 0.9, 141) - 0.35) / 0.3);
                const ub = w.ub + 1.2 * (ruido(v, sem, 9, 158) - 0.5) + 0.6 * (ruido(v, sem, 21, 164) - 0.5), f0 = w.k * RF;
                const uf = ub + 0.15, ufm = ub - 0.05, um = ub - 0.32 - 0.16 * n2, ud = ub - 0.45 - abre * (0.5 + 0.9 * encaje), ud2 = ud - 0.35;
                pon(f0, j, ud2, v, alto(Wv, ud2, v) + hMar(ud2) + 0.04, 0);
                pon(f0 + 1, j, ud, v, alto(Wv, ud, v) + hMar(ud) + 0.045, 0.4 * a * abre * encaje * Math.sqrt(corte));
                pon(f0 + 2, j, um, v, alto(Wv, um, v) + hMar(um) + 0.05, 0.6 * a * linea);
                pon(f0 + 3, j, ufm, v, alto(Wv, ufm, v) + hMar(ufm) + 0.05, a * linea);
                pon(f0 + 4, j, uf, v, alto(Wv, uf, v) + hMar(uf) + 0.04, 0);
              }
              const sw = sube(Wv, v), ub = UO + sw.r, f0 = s.NF * RF;
              const af = sw.w ? (sw.tau < TR ? 0.85 : 0.85 * Math.exp(-(sw.tau - TR) / 1.6)) : 0;
              // la del borde del agua: una línea fina y viva al frente y, detrás, encaje a manchas (con cortes: no un cordón parejo)
              const sem = sw.w ? sw.w.c * 11 + sw.w.k : 0, n1 = ruido(v, sem, 3.4, 143), n2 = ruido(v * 2, 5, 0.7, 147), n4 = ruido(v, sem + 7, 1.2, 155);
              const corte = sv((ruido(v, sem, 12, 165) - 0.42) / 0.16) * sv((ruido(v, sem + 5, 3.2, 167) - 0.3) / 0.2);
              const mancha = sv((0.6 * n1 + 0.4 * n4 - 0.46) / 0.24) * corte, encaje = 0.25 + 0.75 * n2, an = 0.35 + 1.0 * n1;
              const hl = (u) => Math.max(hP(u), -0.02) + 0.045;
              const ua = ub - an - 0.8 * encaje, ub1 = ub - 0.5 * an, ub2 = ub - 0.12;
              pon(f0, j, ua - 0.6, v, hl(ua - 0.6), 0);
              pon(f0 + 1, j, ua, v, hl(ua), 0.18 * af * encaje * mancha * lado);
              pon(f0 + 2, j, ub1, v, hl(ub1), 0.45 * af * mancha * encaje * lado);
              pon(f0 + 3, j, ub2, v, hl(ub2), (noche ? 0.55 : 0.8) * af * mancha * (0.55 + 0.45 * n4) * lado);
              pon(f0 + 4, j, ub + 0.1, v, hl(ub + 0.1), 0);
            }
            espuma.g.attributes.position.needsUpdate = true; espuma.g.attributes.color.needsUpdate = true; }
        }

        // ---- la parlama
        const { tort, aleta, subP, regP, NX, nu1, nv1, nAng } = s;
        const visTor = !lib && (F.llegar > 0 || F.cavar > 0 || F.poner > 0 || F.volver > 0);
        const enNido = F.cavar > 0 || F.poner > 0 || F.volver > 0;
        const sSub = enNido ? subP.largo : F.llegar * subP.largo;
        s.mSub.visible = visTor || false; if (s.mSub) { let lo = 0; for (const [sc, ix] of s.corteSub) { if (sc <= sSub + 1e-6) lo = ix; else break; } s.mSub.geometry.setDrawRange(0, lo); }
        // volver: 0–0.15 cubre, 0.15–0.3 da la vuelta, 0.3–1 regresa
        const cubre = clamp(F.volver / 0.15, 0, 1), gira = clamp((F.volver - 0.15) / 0.15, 0, 1), reg = clamp((F.volver - 0.3) / 0.7, 0, 1);
        const sReg = reg * regP.largo;
        if (s.mReg) { s.mReg.visible = visTor; let lo = 0; for (const [sc, ix] of s.corteReg) { if (sc <= sReg + 1e-6) lo = ix; else break; } s.mReg.geometry.setDrawRange(0, lo); }
        const cavK = F.cavar, ponK = F.poner;
        s.mPoza.visible = visTor && (cavK > 0 || ponK > 0 || F.volver > 0); s.mPoza.scale.set(1, 1, 1);
        s.mMonton.visible = s.mPoza.visible && cavK > 0.05;
        s.mHoyo.visible = visTor && cavK > 0.45 && cubre < 0.6;
        s.mCub.visible = visTor && cubre >= 0.6;
        if (s.mHuevos) { s.mHuevos.visible = visTor && ponK > 0 && cubre < 0.4; s.mHuevos.geometry.setDrawRange(0, ponK > 0 ? s.corteHuevos[Math.max(0, Math.min(s.NH - 1, Math.ceil(ponK * s.NH) - 1))] : 0); }
        tort.visible = visTor;
        let tor = null;
        if (visTor) {
          let u, v, ang, paso = 0, hund = 0, modo = "arrastrar";
          if (F.volver > 0 && gira >= 1) { const [a, b, du, dv] = regP.en(sReg); u = a; v = b; ang = Math.atan2(dv, du); paso = sReg; }
          else if (enNido) { const [cu, cv] = NX(0.05, 0); u = nu1 + cu; v = nv1 + cv; ang = nAng + Math.PI * sv(gira) * (s.hz(1, 200) < 0.5 ? 1 : -1); paso = gira * 1.6; modo = F.volver > 0 ? (gira > 0 ? "arrastrar" : "cubrir") : (ponK > 0 ? "poner" : "cavar"); hund = 0.06 * Math.min(1, cavK * 3) * (1 - gira); }
          else { const [a, b, du, dv] = subP.en(sSub); u = a; v = b; ang = Math.atan2(dv, du); paso = sSub; }
          const agua = u < UO ? clamp((UO - u) / 3, 0, 1) : 0;
          const h = Math.max(hP(u), -0.25) - hund - 0.04 * agua;
          const [x, y] = W(u, v), [dx, dy] = dirW(Math.cos(ang), Math.sin(ang));
          tort.position.set(x, base0 + (HS + h) * M, -y);
          const yaw = Math.atan2(dy, dx), ph = paso / 0.34 * TAU;
          const mov = modo === "arrastrar";
          tort.rotation.set(0, yaw + (mov ? 0.05 * Math.sin(ph) : 0), mov ? 0 : -0.06 * Math.min(1, cavK * 3) * (1 - gira), "YXZ");
          // las aletas: al arrastrarse, alternadas (delantera de un lado con la trasera del otro); al cavar, las traseras por turno
          const dl = mov ? Math.sin(ph) : 0;
          aleta.DI.rotation.set(0, 0.55 * dl - 0.2, mov ? 0.25 * Math.max(0, -Math.cos(ph)) : -0.1);
          aleta.DD.rotation.set(0, 0.55 * dl + 0.2, mov ? -0.25 * Math.max(0, Math.cos(ph)) : 0.1);
          aleta.TI.rotation.set(0, -0.35 * dl, 0); aleta.TD.rotation.set(0, -0.35 * dl, 0);
          if (modo === "cavar" || modo === "cubrir") {
            const ciclos = modo === "cavar" ? 12 * cavK : 4 * cubre, q = fr(ciclos), lado = Math.floor(ciclos) % 2;
            const golpe = Math.sin(Math.PI * q), A1 = lado ? aleta.TD : aleta.TI, A2 = lado ? aleta.TI : aleta.TD, sg = lado ? 1 : -1;
            A1.rotation.set(sg * 0.9 * golpe, 0.25 * golpe * -sg, 0); A2.rotation.set(-sg * 0.15, 0, 0);
          } else if (modo === "poner") { aleta.TI.rotation.set(0.3, 0.2, 0); aleta.TD.rotation.set(-0.3, -0.2, 0); }
          // los terrones de arena que vuelan al cavar
          const cav = modo === "cavar" && cavK > 0 && cavK < 1;
          s.terrones.forEach(({ m, i }) => {
            if (!cav) { m.visible = false; return; }
            const ciclos = 12 * cavK + i * 0.31, q = fr(ciclos * 1.3), lado = (Math.floor(12 * cavK) % 2) ? 1 : -1;
            const [ou, ov] = NX(-0.45 - 0.7 * q, lado * (0.15 + 0.25 * q + 0.1 * s.hz(i, 210)));
            const hh = 0.05 + 0.5 * q * (1 - q) * 4 * (0.6 + 0.4 * s.hz(i, 211));
            m.visible = q > 0.05 && q < 0.95; const P = E(nu1 + ou, nv1 + ov, hP(nu1 + ou) + hh); m.position.set(P[0], P[1], P[2]); m.rotation.set(q * 3, i, 0);
          });
          tor = { x, y, modo, en_agua: agua > 0 };
        } else s.terrones.forEach(({ m }) => { m.visible = false; });
        s.tor = tor;

        // ---- la liberación: recipientes, gente y crías
        if (s.mLib) s.mLib.visible = lib;
        const libK = lib ? F.liberar : 0, marK = lib ? F.al_mar : 0, libE = marK > 0 ? 1 : libK;
        s.est.libK = libE; s.est.marK = marK;
        let nC = 0, sU = 0, sV = 0, nCorre = 0;
        // el camino de una cría al correr (q 0–1): de su sitio en la línea de salida al agua, abriéndose en abanico; a las
        // que la ola devuelve, el agua las sube un poco por la arena y vuelven a bajar (q es la fase, no un reloj)
        const U1 = UO - 0.6, LU = UL - 0.15;
        const corre = (c, q) => {
          // hasta q = 0.9 cruzan la arena seca y la mojada hasta donde llega la ola (UO + 3.6); el último décimo, la franja que
          // el agua cubre y descubre, hasta el borde (U1): con al_mar 0.8–0.9 casi todas siguen en la arena mojada, entre los rastros
          let u = q < 0.9 ? LU + (UO + 3.6 - LU) * q / 0.9 : UO + 3.6 + (U1 - UO - 3.6) * (q - 0.9) / 0.1;
          if (c.vuelve && q > 0.9 && q < 0.985) u += 1.5 * Math.sin(Math.PI * (q - 0.9) / 0.085);
          const v = c.lv + ((c.lv - VL0) * 0.9 * c.abre + c.fan) * q + c.ond * Math.sin(q * 14 + c.ph) * Math.min(1, q * 4);
          return [u, v];
        };
        { const { posC, gcP, nvC, NDISCO, NC, CRIAS, CE, NT, posR } = s; const tmp = [0, 0, 0], wR = 0.006 * CE, colRa = s.gR.attributes.color.array;
          for (let i = 0; i < NC; i++) {
            const c = CRIAS[i]; let u, v, h, ang, mueve = 0, vis = lib ? 1 : 0, qR = 0, moja = 0;
            const qs = clamp((libE - c.sal) / 0.12, 0, 1);
            if (qs < 1) {            // en su recipiente, y saliendo por el borde hasta la línea
              const lu = LU, lv = c.lv, q = sv(qs);
              u = c.tu + (lu - c.tu) * q; v = c.tv + (lv - c.tv) * q; h = hP(u) + (1 - q) * c.th + Math.sin(Math.PI * q) * 0.35;
              ang = qs > 0 ? Math.atan2(lv - c.tv, lu - c.tu) : c.ang; mueve = qs > 0 ? qs * 8 : 0;
            } else {                 // corren al mar en abanico; alguna ola las devuelve un poco; el agua las recibe
              const q = clamp((marK - c.d0) / Math.max(0.3, c.llega - c.d0), 0, 1); qR = q;
              [u, v] = corre(c, q);
              const [u2, v2] = corre(c, Math.min(1, q + 0.004)), back = c.vuelve && q > 0.9 && q < 0.9425;
              h = u < UO ? hP(u) - 0.02 : Math.max(0, hP(u));
              ang = back ? Math.atan2(v - v2, u - u2) + Math.PI : Math.atan2(v2 - v, u2 - u); mueve = q * 60;
              if (q >= 1) vis = 0;
              moja = u >= UO - 0.1 && u < UO + 3.6 ? 1 : 0;   // en la arena mojada: el brillo debajo
              if (vis && q > 0) { sU += u; sV += v; nCorre++; }
            }
            if (vis) nC++;
            // su rastro: de la línea hasta donde va (el agua lo borra en la zona que moja)
            for (let k = 0; k <= NT; k++) {
              const o = (i * (NT + 1) + k) * 6;
              if (!lib || qR <= 0) { posR.fill(0, o, o + 6); continue; }
              const qa = qR * k / NT, [ru, rv] = corre(c, qa), [ru2, rv2] = corre(c, Math.min(1, qa + 0.02));
              const dl = Math.hypot(ru2 - ru, rv2 - rv) || 1, nu = -(rv2 - rv) / dl, nv = (ru2 - ru) / dl;
              const lav = ru < UO + 2.2 ? 0 : 1, w = wR * lav * (0.8 + 0.2 * Math.sin(qa * 40 + c.ph)), hh = Math.max(0, hP(ru)) + 0.003;
              const P0 = E(ru - nu * w, rv - nv * w, hh), P1 = E(ru + nu * w, rv + nv * w, hh);
              posR[o] = P0[0]; posR[o + 1] = P0[1]; posR[o + 2] = P0[2]; posR[o + 3] = P1[0]; posR[o + 4] = P1[1]; posR[o + 5] = P1[2];
              // (b1, 3.ª) el surco toma el color de la arena donde pasa, apenas más oscuro (más junto a la cría): se lee hundido
              const cR = s.colPlaya(ru, rv).multiplyScalar(s.lMar * (0.96 - 0.12 * sv(k / NT)));
              colRa[o] = colRa[o + 3] = cR.r; colRa[o + 1] = colRa[o + 4] = cR.g; colRa[o + 2] = colRa[o + 5] = cR.b;
            }
            const [x, y] = W(u, v), [dx, dy] = dirW(Math.cos(ang), Math.sin(ang)), yaw = Math.atan2(dy, dx), cy = Math.cos(yaw), sy = Math.sin(yaw);
            const sw = 0.5 * Math.sin(mueve * TAU), kk = vis ? M * CE : 0, z0 = base0 + (HS + h) * M;
            for (let k = 0; k < nvC; k++) {
              let lx = gcP[k * 3], ly = gcP[k * 3 + 1], lz = gcP[k * 3 + 2];
              if (k < NDISCO && !moja) { lx = 0; ly = 0; lz = 0; }
              if (Math.abs(lz) > 0.012) { const g = (lx > 0 ? sw : -sw) * Math.sign(lz); lx += g * 0.012; }
              tmp[0] = x + (lx * cy + lz * sy) * kk; tmp[1] = z0 + ly * kk; tmp[2] = -y + (-lx * sy + lz * cy) * kk;
              posC.set(tmp, (i * nvC + k) * 3);
            }
          }
          s.gC.attributes.position.needsUpdate = true; s.gR.attributes.position.needsUpdate = true; s.gR.attributes.color.needsUpdate = true; s.mR.visible = lib && marK > 0; }
        // dónde va el grupo que corre (lo mismo que publica el lugar «crias» del resolver, en unidades de la escena)
        s.cCrias = lib ? (nCorre ? W(sU / nCorre, sV / nCorre) : W(marK > 0 ? U1 : LU + 0.5, VL0)) : null;
        s.nCrias = nC;
        // la gente: solo en la liberación (de noche la playa queda sin gente: nada lo afirma)
        if (s.flGR) { s.GR.forEach((g, j) => {
          if (!lib) { s.flGR.poner(j, 0, 0, 1, 0, 0); return; }
          let u = g[0], v = g[1], du = g[2], dv = g[3], vel = 0;
          if (marK > 0 && j === 1) { const q = fr(t / 16), ida = q < 0.5, w = ida ? q * 2 : 2 - q * 2; v = g[1] + 3 * sv(w); du = 0; dv = ida ? 1 : -1; vel = 0.5; }
          const [x, y] = W(u, v), [dx, dy] = dirW(du, dv), n = Math.hypot(dx, dy) || 1;
          s.flGR.poner(j, x, y, dx / n, dy / n, 1, 0, vel, { z: base0 + (HS + hP(u)) * M }); }); s.flGR.listo(); }
        if (s.flPub) { s.PUB.forEach((g, j) => {
          if (!lib) { s.flPub.poner(j, 0, 0, 1, 0, 0); return; }
          const [x, y] = W(g[0], g[1]), [dx, dy] = dirW(g[2], g[3]), n = Math.hypot(dx, dy) || 1;
          s.flPub.poner(j, x, y, dx / n, dy / n, 1, 0, 0, { z: base0 + (HS + hP(g[0])) * M }); }); s.flPub.listo(); }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
