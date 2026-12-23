// Pieza «manglarcorte» (ficha: manglarcorte.json; reglas: scripts/maqueta_tipos/manglarcorte.py): un manglar cortado de
// perfil, del mar a tierra firme, como bloque-diagrama GENÉRICO (esquema, no a escala; ningún manglar concreto). Centrado
// en `lugar` y orientado por `rumbo` (u: del mar, u = 0, a tierra firme, u = largo; v: a su izquierda; la CARA DEL CORTE es
// v = −WV). METROS de maqueta; z = altura sobre el nivel medio del agua. El bloque baja DB y se apoya en el suelo del mundo.
// - EL CORTE: el lodo en capas (lodo oscuro arriba, turba con raicillas, arcilla gris, arena) bajo el bosque; arena bajo el
//   mar; el agua translúcida en la cara, con su superficie que ondula.
// - LA ZONACIÓN (rótulos según el INAB; anchos comprimidos, sin medida): el MANGLE ROJO al borde del agua, el tronco sobre
//   raíces zancudas en arco hasta el lodo, raíces que bajan de las ramas, propágulos colgando y costra clara (genérica) en
//   la parte de las raíces que la marea deja al aire; el BLANCO de tronco limpio, sin raíces aéreas; el NEGRO con sus
//   neumatóforos (lápices cortos verticales alrededor del tronco); el BOTONCILLO, arbusto de varios tallos; la tierra firme.
//   Peces pequeños genéricos escondidos entre las raíces del rojo, solo donde hay agua.
// - LAS FASES (la fase manda: si un evento la escribe en el cuadro, vale lo escrito; si no, el parámetro del mismo nombre):
//   «marea» el nivel del agua (0 baja, 1 alta) · «ola» la cresta entra desde el mar, choca con las raíces (salpica, si la fase
//   la mueve un evento) y pierde altura PAREJA, tramo a tramo (un tercio en «ola-100m»), hasta morir donde acaba el agua ·
//   «lodo» las partículas aparecen en el agua, bajan entre las raíces y se asientan; el suelo del rojo y el blanco sube con
//   una capa nueva y clara en el corte (exagerado: esquema).
// - EL PLANO (`contraste`, solo en el estilo plano): cada materia con su propio valor de los tokens (agua azul medio, capas
//   escalonadas, capa nueva crema, raíces en línea clara), la línea del agua nítida y más gruesa en la cresta, y el perfil,
//   el contorno y los límites de capa de la cara del corte en línea clara; las raíces zancudas y el tronco del rojo, OSCUROS
//   con su contorno claro (se leen contra el agua clara y contra el fondo).
// - LO QUE LLENA EL 9:16 (opcional): `hondo_m` baja el bloque (más capas del corte), `fondo` pone el paisaje de atrás (el mar
//   que sigue a la izquierda hasta el horizonte y el manglar que sigue detrás, cada fila más alta); `ola_alto` exagera la
//   ola en pantalla (esquema), con su gorro de espuma en la cresta y la salpicadura en cada fila de raíces que cruza.
// Publica MAQ.MANGLARCORTE (piso, subida, nivel, ancho, ola y piezas[id].estado(t)). Seek puro; sin colores escritos; sin
// texto ni números en el 3D. La misma cuenta del fondo vive en manglarcorte.py.
(function (MAQ) {
  const DB = 5, SUB = 0.2, ZR = 0.2, ZB = 0.44, ZN = 0.6, ZT = 0.76, ZF = 0.88, S100 = 0.5, TAU = 2 * Math.PI;
  const A0 = 0.62, SIG = 1.5, KOLA = -Math.log(0.34) / (S100 - ZR);     // la ola: < 70 cm a la entrada, un tercio en S100
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const fase = (s) => ((s * 0.6180339887) % 1) * TAU;
  const ancho = (L) => Math.min(14, Math.max(5, 0.18 * L));
  const piso = (s, u, v, ph) => -3.0 + 2.55 * liso(0.02, 0.22, s) + 0.45 * liso(0.22, 0.46, s) + 0.35 * liso(0.46, 0.74, s)
    + 0.35 * liso(0.74, 0.88, s) + 0.5 * liso(0.86, 0.95, s) + 0.05 * Math.sin(u / 1.7 + ph) * Math.sin(v / 2.3 + ph);
  const subida = (s) => (0.5 - 0.18 * liso(0.4, 0.52, s)) * liso(0.17, 0.25, s) * (1 - liso(0.6, 0.72, s));
  const nivel = (m) => -0.6 + 1.1 * m;
  // la altura de la ola en u (m), con la cresta en c, su envolvente env y la hondura d del agua ahí; L el largo del bloque
  // (sg: el ancho de la cresta; con `ola_alto` > 1 la cresta se ensancha con su altura para que tenga cuerpo en pantalla)
  const ola = (u, c, env, d, L, sg = SIG) => {
    const A = A0 * env * (u < ZR * L ? 1 : Math.exp(-KOLA / L * (u - ZR * L))) * liso(0, 0.08, d);
    const x = (u - c) / sg, y = (u - c + 2.2 * sg) / sg;
    return A * (Math.exp(-x * x) - 0.22 * Math.exp(-y * y));
  };
  const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
  MAQ.MANGLARCORTE = { piso, subida, nivel, ancho, ola, ZR, ZB, ZN, ZT, ZF, S100, A0, DB, piezas: {} };

  MAQ.PIEZAS.manglarcorte = {
    orden: 8,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp, GLSL_COMUN, uComun } = ctx;
      MAQ.MANGLARCORTE.piezas = {};
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      const L = (n) => lin(COL[n] || COL.secundario);
      const sube = (c, k) => (oscuro ? c.clone().lerp(tonos.muro, 0.2).multiplyScalar(k) : c.clone());
      const ico1 = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      const ico0 = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array;

      return piezas.map((p, np) => {
        const LG = p.largo_m, WV = ancho(LG), H = p.alto_m, sc = H / 8, M = metros(1), ph = fase(p.semilla);
        const DBp = Math.max(DB, Math.min(40, +p.hondo_m || DB)), hondo = DBp > DB + 0.01;
        const XO = clamp(+p.ola_alto || 1, 1, 3), TEL = !!p.fondo, SG = SIG * (1 + 0.25 * (XO - 1));
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const y0 = ctx.suelo(p.x, p.y) - SUB * M, uBaseV = y0 + DBp * M;
        const W2 = (u, v) => [p.x + ((u - LG / 2) * ux - v * uy) * M, p.y + ((u - LG / 2) * uy + v * ux) * M];
        const E = (u, v, z) => { const [x, y] = W2(u, v); return [x, y0 + (DBp + z) * M, -y]; };
        const El = (q) => E(q[0], q[1], q[2]);
        const F0 = (u, v) => piso(u / LG, u, v, ph);
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const vv = (a, b) => hz(((a & 4095) * 4099 + (b & 4095)) % 1000003, k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (vv(ix, iy) * (1 - sx) + vv(ix + 1, iy) * sx) * (1 - sy) + (vv(ix, iy + 1) * (1 - sx) + vv(ix + 1, iy + 1) * sx) * sy;
        };

        // ---- los tonos (todos del estilo)
        let cAgua = tonos.agua.clone(), cAguaH = C("mar_hondo", "mar").lerp(tonos.agua, 0.35).multiplyScalar(oscuro ? 0.55 : 0.5);
        let cClaro = cAgua.clone().lerp(L("luz"), 0.45);
        let cLodo = sube(C("tierra_baja", "secundario").lerp(tonos.asfalto, 0.5).multiplyScalar(0.75), 1.5);
        let cLodoN = sube(C("tierra_baja", "secundario").lerp(tonos.arena, 0.45).multiplyScalar(0.95), 1.2);
        let cTurba = sube(tonos.techo.clone().lerp(tonos.asfalto, 0.55).multiplyScalar(0.72), 1.6);
        let cArcilla = sube(tonos.muro.clone().lerp(tonos.agua, 0.18).lerp(tonos.asfalto, 0.25).multiplyScalar(0.82), 1.25);
        let cArena = sube(tonos.arena.clone().multiplyScalar(0.9), 1.1), cArenaO = sube(tonos.arena.clone().lerp(tonos.techo, 0.3).multiplyScalar(0.78), 1.2);
        let cArenaV = sube(tonos.arena.clone().lerp(tonos.asfalto, 0.5).multiplyScalar(0.8), 1.5), cArenaV2 = sube(tonos.arena.clone().lerp(tonos.asfalto, 0.32).multiplyScalar(0.85), 1.3);
        let cTierra = sube(C("tierra_media", "secundario").lerp(tonos.techo, 0.25).multiplyScalar(0.85), 1.25);
        let cPasto = tonos.campo.clone().lerp(tonos.verde, 0.35), cPasto2 = tonos.campo2.clone().lerp(tonos.verde, 0.2);
        let cRaiz = sube(tonos.techo.clone().lerp(tonos.muro, 0.35).lerp(tonos.asfalto, 0.25).multiplyScalar(0.8), 1.35);
        let cCostra = sube(tonos.arena.clone().lerp(tonos.muro, 0.45).lerp(L("luz"), 0.25), 1.05);
        let cBlancoT = sube(tonos.muro.clone().lerp(tonos.arena, 0.25).multiplyScalar(0.88), 1.1);
        let cNegroT = sube(tonos.asfalto.clone().lerp(tonos.techo, 0.35).multiplyScalar(0.85), 1.6);
        let cBotonT = sube(tonos.techo.clone().lerp(tonos.muro, 0.5).multiplyScalar(0.8), 1.3);
        let cNeumo = sube(tonos.techo.clone().lerp(tonos.muro, 0.5).lerp(tonos.arena, 0.15).multiplyScalar(0.85), 1.25);
        let hRojo = tonos.verde.clone().lerp(tonos.asfalto, 0.25).multiplyScalar(0.85);
        let hBlanco = tonos.verde.clone().lerp(tonos.campo, 0.5).lerp(tonos.arena, 0.12);
        let hNegro = tonos.verde.clone().lerp(tonos.muro, 0.35).multiplyScalar(0.9);
        let hBoton = tonos.verde.clone().lerp(tonos.campo2, 0.4);
        let cProp = tonos.verde.clone().lerp(tonos.techo, 0.45).multiplyScalar(0.9);
        let cDorso = sube(tonos.agua.clone().lerp(tonos.asfalto, 0.55), 1.5), cFlanco = tonos.muro.clone().lerp(L("luz"), 0.35);
        // el cuerpo de la ola (la cresta, de otro tono que el agua) y la línea de las capas del plano (retícula, batimetría, curvas)
        let cOla = cAgua.clone().lerp(L("luz"), 0.3), cOlaPl = 0;
        // ---- «contraste» (0–1, SOLO en el estilo plano, donde todo sale del color del fondo y el corte quedaba casi negro
        // sobre azul marino): cada materia toma su propio valor de los tokens del estilo. El AGUA, un azul medio del token de
        // agua (la línea del agua y la cresta de la ola, en `linea`); las CAPAS del corte, escalonadas (lodo pardo, turba
        // oscura, arcilla gris azulada, arena clara cálida) con su raya clara en cada límite; la CAPA NUEVA de lodo, crema
        // (caliente con tierra): la más clara del corte; las raíces y los troncos, línea clara; las copas, un gris azul medio.
        // Las caras del corte se ven casi planas (la luz del estilo viene de atrás). Con 0, o en otro estilo, los de siempre.
        const ct = ES.modo === 4 ? clamp(p.contraste === undefined ? 1 : +p.contraste, 0, 1) : 0;
        if (ct > 0) {
          const mx = (a, b) => a.clone().lerp(b, ct);
          const Ln = L("linea"), Ti = C("tierra", "tierra_alta"), Ca = C("caliente", "costa"), Ag = tonos.agua.clone();
          // el agua del plano: un azul MEDIO y parejo (antes gris azulado claro: las raíces se perdían en él)
          cAguaH = mx(cAguaH, Ag.clone().multiplyScalar(9)); cAgua = mx(cAgua, Ag.clone().multiplyScalar(13).lerp(Ln, 0.03));
          cClaro = mx(cClaro, Ln.clone());
          // la cresta de la ola: un azul verdoso claro, distinto del agua (cuerpo lleno), con su gorro de espuma en `linea`
          cOla = mx(cOla, Ag.clone().multiplyScalar(21).lerp(Ti, 0.14).lerp(Ln, 0.16)); cOlaPl = ct;
          cLodo = mx(cLodo, Ti.clone().multiplyScalar(0.36).lerp(Ln, 0.05)); cTurba = mx(cTurba, Ti.clone().multiplyScalar(0.15).lerp(Ln, 0.025));
          cArcilla = mx(cArcilla, Ln.clone().multiplyScalar(0.26).lerp(Ti, 0.08));
          cArena = mx(cArena, Ti.clone().lerp(Ca, 0.4).multiplyScalar(0.62)); cArenaO = mx(cArenaO, Ti.clone().lerp(Ca, 0.3).multiplyScalar(0.48));
          cArenaV = mx(cArenaV, Ti.clone().lerp(Ln, 0.3).multiplyScalar(0.42)); cArenaV2 = mx(cArenaV2, Ti.clone().lerp(Ln, 0.4).multiplyScalar(0.55));
          cLodoN = mx(cLodoN, Ca.clone().lerp(Ti, 0.3));
          cTierra = mx(cTierra, Ti.clone().multiplyScalar(0.42)); cPasto = mx(cPasto, Ln.clone().multiplyScalar(0.16).lerp(Ti, 0.18));
          cPasto2 = mx(cPasto2, Ln.clone().multiplyScalar(0.22).lerp(Ti, 0.12));
          // las raíces del rojo: café casi negro (su filo claro y fino lo pone el contorno de la madera); la costra, un pardo
          // apagado (antes crema: se leía como escarcha sobre las raíces)
          cRaiz = mx(cRaiz, Ti.clone().multiplyScalar(0.07).lerp(Ca, 0.02)); cCostra = mx(cCostra, Ti.clone().multiplyScalar(0.26).lerp(Ca, 0.12));
          cBlancoT = mx(cBlancoT, Ln.clone().multiplyScalar(0.58)); cNegroT = mx(cNegroT, Ln.clone().multiplyScalar(0.3).lerp(Ti, 0.2));
          cBotonT = mx(cBotonT, Ln.clone().multiplyScalar(0.34).lerp(Ti, 0.3)); cNeumo = mx(cNeumo, Ln.clone().multiplyScalar(0.55).lerp(Ti, 0.1));
          hRojo = mx(hRojo, Ln.clone().multiplyScalar(0.18).lerp(Ti, 0.06)); hBlanco = mx(hBlanco, Ln.clone().multiplyScalar(0.21));
          hNegro = mx(hNegro, Ln.clone().multiplyScalar(0.19).lerp(Ti, 0.1)); hBoton = mx(hBoton, Ln.clone().multiplyScalar(0.2).lerp(Ti, 0.16));
          cProp = mx(cProp, Ln.clone().multiplyScalar(0.36).lerp(Ti, 0.3));
          cDorso = mx(cDorso, Ln.clone().multiplyScalar(0.3)); cFlanco = mx(cFlanco, Ln.clone().multiplyScalar(0.7));
        }

        // ---- los acumuladores
        const nuevaV = () => ({ pos: [], col: [], idx: [], f: [], a: [] });
        const fijo = { pos: [], col: [], idx: [] }, vivo = nuevaV();
        // la madera del rojo (tronco, ramas, raíces zancudas y las que bajan de las ramas): en el plano va aparte, oscura y con
        // su contorno claro (un borde por la normal: se lee contra el agua clara y contra el fondo); en los otros estilos, en `fijo`
        const raiz = ct > 0 ? { pos: [], col: [], idx: [], nrm: [] } : fijo;
        const push = (acc, P, c, l, f = 0, ax = 0, ay = 0) => { acc.pos.push(P[0], P[1], P[2]); acc.col.push(c.r * l, c.g * l, c.b * l); if (acc.f) { acc.f.push(f); acc.a.push(ax, ay); } return acc.pos.length / 3 - 1; };
        const normal = (P) => {
          const a = P[0], b = P[1], c = P[2], e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
          const nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0], n = Math.hypot(nx, ny, nz) || 1;
          return [nx / n, ny / n, nz / n];
        };
        const poly = (acc, P, col, ref, f = 0, ax = 0, ays = 0) => {
          let n = normal(P);
          if (ref) { let cx = 0, cy = 0, cz = 0; for (const q of P) { cx += q[0]; cy += q[1]; cz += q[2]; }
            const k = P.length; if (n[0] * (cx / k - ref[0]) + n[1] * (cy / k - ref[1]) + n[2] * (cz / k - ref[2]) < 0) n = n.map((x) => -x); }
          else if (n[1] < 0) n = n.map((x) => -x);
          const l = sombra(n[0], n[1], n[2]), q0 = acc.pos.length / 3;
          P.forEach((q, j) => push(acc, q, col, l, f, ax, Array.isArray(ays) ? ays[j] : ays));
          for (let j = 1; j + 1 < P.length; j++) acc.idx.push(q0, q0 + j, q0 + j + 1);
        };
        const tubo = (acc, Al, Bl, r0, r1, n, col, f = 0, ax = 0, ay0 = 0, ay1 = 0, tapas = false) => {
          const d = [Bl[0] - Al[0], Bl[1] - Al[1], Bl[2] - Al[2]], ln = Math.hypot(...d) || 1, a = d.map((x) => x / ln);
          let p1 = Math.abs(a[2]) < 0.9 ? [-a[1], a[0], 0] : [1, 0, 0]; const pl = Math.hypot(...p1); p1 = p1.map((x) => x / pl);
          const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
          if (acc.nrm) {                                       // la raíz del plano: anillos compartidos con su normal (el contorno)
            const q0 = acc.pos.length / 3;
            for (const [C0, rr] of [[Al, r0], [Bl, r1]]) for (let i = 0; i < n; i++) {
              const t = TAU * i / n, d = [0, 1, 2].map((j) => Math.cos(t) * p1[j] + Math.sin(t) * p2[j]);
              push(acc, El([0, 1, 2].map((j) => C0[j] + d[j] * rr)), col, 1); acc.nrm.push(d[0] * ux - d[1] * uy, d[2], -(d[0] * uy + d[1] * ux));
            }
            for (let i = 0; i < n; i++) { const j = (i + 1) % n; acc.idx.push(q0 + i, q0 + j, q0 + n + j, q0 + i, q0 + n + j, q0 + n + i); }
            return;
          }
          const anillo = (C0, rr) => { const o = []; for (let i = 0; i < n; i++) { const t = TAU * i / n; o.push(El([0, 1, 2].map((j) => C0[j] + (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr))); } return o; };
          const RA = anillo(Al, r0), RB = anillo(Bl, r1), eje = El([0, 1, 2].map((k) => (Al[k] + Bl[k]) / 2));
          for (let i = 0; i < n; i++) { const j = (i + 1) % n;
            poly(acc, [RA[i], RA[j], RB[j], RB[i]], col.clone().multiplyScalar(0.94 + 0.08 * ((i * 7) % 3) / 2), eje, f, ax, [ay0, ay0, ay1, ay1]); }
          if (tapas) { poly(acc, RA.slice().reverse(), col, El(Bl), f, ax, ay0); poly(acc, RB, col, El(Al), f, ax, ay1); }
        };
        const gema = (acc, Cl, ru, rv, rz, giro, col, f = 0, ax = 0, ay = 0, tri = ico1, plana = 0.25) => {
          const c1 = Math.cos(giro), s1 = Math.sin(giro), ref = El(Cl), c = new THREE.Color();
          for (let i = 0; i < tri.length; i += 9) {
            const P = [];
            for (let j = 0; j < 9; j += 3) { const x = tri[i + j] * ru, y = tri[i + j + 1] * rv, z = tri[i + j + 2] * rz;
              P.push(El([Cl[0] + x * c1 - y * s1, Cl[1] + x * s1 + y * c1, Cl[2] + z])); }
            let n = normal(P); const m = [(P[0][0] + P[1][0] + P[2][0]) / 3 - ref[0], (P[0][1] + P[1][1] + P[2][1]) / 3 - ref[1], (P[0][2] + P[1][2] + P[2][2]) / 3 - ref[2]];
            if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) n = n.map((x) => -x);
            c.copy(col).multiplyScalar(plana + (1 - plana) * sombra(n[0], n[1], n[2]));
            const q0 = acc.pos.length / 3; for (const q of P) push(acc, q, c, 1, f, ax, ay); acc.idx.push(q0, q0 + 1, q0 + 2);
          }
        };
        // una curva (Bezier cuadrática) hecha tubo, por tramos con su color (la costra donde la marea la deja al aire)
        const zBaja = nivel(0), zAlta = nivel(1);
        const curva = (acc, A, B, Cc, r0, r1, n, col, costra, k0 = 9) => {
          const P = (t) => [0, 1, 2].map((j) => (1 - t) * (1 - t) * A[j] + 2 * (1 - t) * t * B[j] + t * t * Cc[j]);
          for (let i = 0; i < k0; i++) {
            const ta = i / k0, tb = (i + 1) / k0, Pa = P(ta), Pb = P(tb), zm = (Pa[2] + Pb[2]) / 2;
            const enBanda = costra && zm > zBaja + 0.05 && zm < zAlta - 0.1;
            const c = enBanda ? col.clone().lerp(cCostra, ct > 0 ? 0.4 : 0.55) : col;
            tubo(acc, Pa, Pb, r0 + (r1 - r0) * ta, r0 + (r1 - r0) * tb, n, c);
            if (enBanda && hz(Math.floor(A[0] * 97 + A[1] * 31) + i, 7) < (ct > 0 ? 0.35 : 0.7)) {
              const k = (ta + tb) / 2, Q = P(k), g = hz(i + Math.floor(A[0] * 13), 8) * TAU, rr = r0 + (r1 - r0) * k;
              gema(acc.nrm ? fijo : acc, [Q[0] + Math.cos(g) * rr * 0.9, Q[1] + Math.sin(g) * rr * 0.9, Q[2]], 0.045 * sc + 0.02, 0.045 * sc + 0.02, 0.035 * sc + 0.015, g, cCostra.clone().multiplyScalar(0.95 + 0.15 * hz(i, 9)), 0, 0, 0, ico0, 0.4);
            }
          }
          return P;
        };
        const dentroV = (v, m = 0.15) => Math.min(WV - m, Math.max(-WV + m, v));

        // ================= el fondo (la tapa del lodo): sube con la fase «lodo» en el shader (aR = lo que sube en 1)
        const tapa = { pos: [], col: [], idx: [], r: [] };
        { const du = 0.25, dv = 0.5, nu = Math.round(LG / du), nv = Math.round(2 * WV / dv), Z = [];
          for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) Z.push(F0(i * du, -WV + j * dv));
          const z = (i, j) => Z[Math.min(nu, Math.max(0, i)) * (nv + 1) + Math.min(nv, Math.max(0, j))];
          for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
            const u = i * du, v = -WV + j * dv, s = u / LG, h = z(i, j);
            const gx = (z(i + 1, j) - z(i - 1, j)) / (2 * du), gy = (z(i, j + 1) - z(i, j - 1)) / (2 * dv);
            const nl = [-gx, -gy, 1], nn = Math.hypot(...nl);
            const nS = [(nl[0] * ux - nl[1] * uy) / nn, nl[2] / nn, -(nl[0] * uy + nl[1] * ux) / nn];
            const n1 = ruido(u, v, 3, 11), n2 = ruido(u, v, 0.9, 12);
            let c;
            if (s < ZR - 0.02) c = cArenaV.clone().lerp(cArenaV2, 0.35 * n1 + 0.3 * Math.max(0, Math.sin(u * 2.4 + 2 * n1)));
            else if (s < ZF - 0.02) c = cLodo.clone().lerp(cTurba, 0.35 * n1).lerp(cLodoN, 0.15 * liso(0.6, 0.9, n2) + 0.25 * liso(ZN, ZT, s));
            else c = cPasto.clone().lerp(cPasto2, 0.7 * n1).lerp(cTierra, 0.3 * liso(0.6, 0.95, n2) + 0.5 * (1 - liso(ZF, ZF + 0.04, s)));
            c.multiplyScalar(0.9 + 0.14 * n2);
            push(tapa, E(u, v, h), c, sombra(...nS)); tapa.r.push(subida(s));
          }
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j; tapa.idx.push(a, a + nv + 1, a + 1, a + 1, a + nv + 1, a + nv + 2); }
        }
        // ================= las caras del corte: el lodo en capas; y la franja del lodo nuevo (abre con la fase)
        // lo más hondo del bloque (con `hondo_m` alto): capas genéricas que se alternan cada ≈ 4 m (arena en láminas, arcilla
        // oscura, arena gruesa), para que la cara del corte llene el cuadro sin una franja lisa
        const hondura = (x, z, n) => {
          const k = Math.floor(x / 4.2) % 3;
          return k === 0 ? cArena.clone().lerp(cArenaV, 0.35).lerp(cArenaO, 0.5 + 0.5 * Math.sin(z * 5 + 2.5 * n))
            : k === 1 ? cArcilla.clone().multiplyScalar(0.72).lerp(cTurba, 0.3) : cArenaO.clone().lerp(cArena, 0.3 + 0.3 * Math.sin(z * 3.3 + 2 * n));
        };
        const capa = (u, z, top) => {
          const s = u / LG, d = top - z, n = ruido(u * 1.3, z * 2.1, 1.6, 20), w = 0.12 * Math.sin(u / 2.1 + 3 * n);
          let c;
          if (s < ZR - 0.03) {                                    // bajo el mar: arena en láminas y arcilla abajo
            if (d < 0.3) c = cArenaV.clone().lerp(cLodo, 0.3);
            else if (z > -4.2 + w) c = cArenaV.clone().lerp(cArenaV2, 0.5 + 0.5 * Math.sin(z * 5 + 2.5 * n));
            else if (!hondo || z > -8.4 + w) c = cArcilla.clone();
            else if (z > -12.6 + w) c = cArena.clone().lerp(cArenaO, 0.5 + 0.5 * Math.sin(z * 4 + 2 * n));
            else if (z > -16.8 + w) c = cArcilla.clone().multiplyScalar(0.8).lerp(cTurba, 0.25);
            else c = hondura(-16.8 - z + w, z, n);
          } else if (s < ZF) {                                    // bajo el bosque
            if (d < 0.28 + w * 0.3) c = cLodo.clone();
            else if (d < 1.5 + w) c = cTurba.clone().lerp(cLodo, 0.3 * n);
            else if (d < 2.9 + w) c = cArcilla.clone().lerp(cLodo, 0.2 * n);
            else if (!hondo || d < 6.2 + w) c = cArena.clone().lerp(cArenaO, 0.5 + 0.5 * Math.sin(z * 4 + 2 * n));
            else if (d < 10.4 + w) c = cArcilla.clone().multiplyScalar(0.8).lerp(cTurba, 0.25);
            else if (d < 14.6 + w) c = cArenaO.clone().lerp(cArcilla, 0.3 + 0.2 * Math.sin(z * 3 + 2 * n));
            else c = hondura(d - 14.6 - w, z, n);
          } else {                                                // tierra firme
            if (d < 0.25) c = cPasto2.clone().lerp(cTierra, 0.55);
            else if (d < 1.6 + w) c = cTierra.clone();
            else if (d < 3 + w) c = cArcilla.clone().lerp(cTierra, 0.3);
            else if (!hondo || d < 6.4 + w) c = cArena.clone().lerp(cArenaO, 0.5 + 0.5 * Math.sin(z * 4 + 2 * n));
            else if (d < 10.6 + w) c = cArcilla.clone().multiplyScalar(0.8).lerp(cTurba, 0.25);
            else if (d < 14.8 + w) c = cArenaO.clone().lerp(cArcilla, 0.3 + 0.2 * Math.sin(z * 3 + 2 * n));
            else c = hondura(d - 14.8 - w, z, n);
          }
          return c.multiplyScalar(0.88 + 0.16 * ruido(u, z, 0.7, 21));
        };
        const NFR = DBp > 20 ? 64 : hondo ? 40 : 26, FR = Array.from({ length: NFR + 1 }, (_, k) => Math.pow(k / NFR, 1.5));
        const franja = { pos: [], col: [], idx: [], r: [] };
        const seccion = (muestras, nrm) => {
          const l = sombra(...nrm) * (1 - 0.8 * ct) + 0.95 * 0.8 * ct, tops = muestras.map(([u, v]) => F0(u, v));
          for (let i = 0; i + 1 < muestras.length; i++) {
            const [ua, va] = muestras[i], [ub, vb] = muestras[i + 1], ta = tops[i], tb = tops[i + 1];
            for (let k = 0; k < NFR; k++) {
              const za0 = ta + (-DBp - ta) * FR[k], za1 = ta + (-DBp - ta) * FR[k + 1], zb0 = tb + (-DBp - tb) * FR[k], zb1 = tb + (-DBp - tb) * FR[k + 1];
              const q0 = fijo.pos.length / 3;
              push(fijo, E(ua, va, za0), capa(ua, za0, ta), l); push(fijo, E(ub, vb, zb0), capa(ub, zb0, tb), l);
              push(fijo, E(ub, vb, zb1), capa(ub, zb1, tb), l); push(fijo, E(ua, va, za1), capa(ua, za1, ta), l);
              fijo.idx.push(q0, q0 + 1, q0 + 2, q0, q0 + 2, q0 + 3);
            }
            // la franja del lodo nuevo: de la tapa de siempre (aR = 0) a la nueva (aR = subida)
            const ra = subida(ua / LG), rb = subida(ub / LG);
            if (ra + rb > 0.01) {
              const q0 = franja.pos.length / 3, ca = cLodoN.clone().multiplyScalar(0.92 + 0.12 * ruido(ua, 0, 0.8, 22)), cb = cLodoN.clone().multiplyScalar(0.92 + 0.12 * ruido(ub, 0, 0.8, 22));
              push(franja, E(ua, va, ta), ca, l); franja.r.push(0); push(franja, E(ub, vb, tb), cb, l); franja.r.push(0);
              push(franja, E(ub, vb, tb), cb.clone().lerp(cLodo, 0.25), l); franja.r.push(rb); push(franja, E(ua, va, ta), ca.clone().lerp(cLodo, 0.25), l); franja.r.push(ra);
              franja.idx.push(q0, q0 + 1, q0 + 2, q0, q0 + 2, q0 + 3);
            }
          }
        };
        const mU = (v) => { const o = []; for (let u = 0; u <= LG + 1e-6; u += 0.25) o.push([Math.min(u, LG), v]); return o; };
        const mV = (u) => { const o = []; for (let v = -WV; v <= WV + 1e-6; v += 0.5) o.push([u, Math.min(v, WV)]); return o; };
        const nF = [uy, 0, ux], nB = [-uy, 0, -ux], nI = [-ux, 0, uy], nD = [ux, 0, -uy];
        seccion(mU(-WV), nF); seccion(mU(WV), nB); seccion(mV(0), nI); seccion(mV(LG), nD);
        // en el plano, la línea clara del dibujo técnico sobre la cara del corte: el perfil del suelo (fuerte), el contorno
        // del bloque y una raya fina en cada límite de capa (la misma cuenta de `capa`, resuelta por punto fijo)
        if (ct > 0 && ctx.aristas) {
          const vf = -WV - 0.03, fuerte = [], fina = [], du = 0.25, nu = Math.round(LG / du);
          const zona = (u) => (u / LG < ZR - 0.03 ? 0 : u / LG < ZF ? 1 : 2);
          const NK = hondo ? 4 : 2;
          const lim = (u, top, k) => {
            const zn = zona(u), dk = zn === 1 ? [1.5, 2.9, 6.2, 10.4][k] : [1.6, 3, 6.4, 10.6][k], zm = [-4.2, -8.4, -12.6][k];
            if (zn === 0 && k > (hondo ? 2 : 0)) return NaN;
            let z = zn === 0 ? zm : top - dk;
            for (let it = 0; it < 4; it++) { const w = 0.12 * Math.sin(u / 2.1 + 3 * ruido(u * 1.3, z * 2.1, 1.6, 20)); z = zn === 0 ? zm + w : top - dk - w; }
            return z > -DBp + 0.08 && z < top - 0.1 ? z : NaN;
          };
          for (let i = 0; i < nu; i++) {
            const ua = i * du, ub = Math.min(LG, (i + 1) * du), ta = F0(ua, -WV), tb = F0(ub, -WV);
            fuerte.push(...E(ua, vf, ta), ...E(ub, vf, tb));
            if (zona(ua) !== zona(ub)) continue;
            for (let k = 0; k < NK; k++) { const za = lim(ua, ta, k), zb = lim(ub, tb, k); if (za === za && zb === zb) fina.push(...E(ua, vf, za), ...E(ub, vf, zb)); }
          }
          fuerte.push(...E(0, vf, -DBp), ...E(LG, vf, -DBp), ...E(0, vf, -DBp), ...E(0, vf, F0(0, -WV)), ...E(LG, vf, -DBp), ...E(LG, vf, F0(LG, -WV)));
          ctx.aristas(fuerte, { color: COL.linea, px: 1.3, alfa: 0.9 * ct, orden: 6 });
          ctx.aristas(fina, { color: COL.linea, px: 0.7, alfa: 0.5 * ct, orden: 6 });
        }
        // ================= las CAPAS del plano (`mundo.capas`; solo en el plano y cada una si está encendida), en un tono bajo y
        // siempre detrás de las raíces y de la ola (van tras la madera del rojo y antes de la pasada de la ola). La RETÍCULA: una
        // escala fina de 1 m (más marcada cada 5 m) sobre la cara cortada del lodo y sobre la del lado del mar. La BATIMETRÍA:
        // las líneas del fondo del mar que sube hacia la orilla (cada 25 cm de fondo, bajo el agua). Las CURVAS de nivel sobre
        // la tierra que queda alta (cada 15 cm; con `fondo` siguen por el suelo de atrás). Esquema: ninguna cota.
        const CAP = (ctx.CFG && ctx.CFG.capas) || {};
        if (ct > 0 && ctx.aristas) {
          const vf = -WV - 0.035, ORD = 9.55;
          if (CAP.reticula !== false) {
            const fina = [], gruesa = [], top = (u) => F0(u, -WV) - 0.08, zMin = -DBp + 0.04;
            for (let k = 1; k < LG; k++) { const zt = top(k); if (zt > zMin + 0.2) (k % 5 ? fina : gruesa).push(...E(k, vf, zMin), ...E(k, vf, zt)); }
            for (let z = Math.ceil(zMin); z < 3; z++) {
              const acc = z % 5 ? fina : gruesa;
              for (let u = 0.05; u < LG - 0.05; u += 0.5) { const ub = Math.min(LG - 0.05, u + 0.5); if (top(u) > z && top(ub) > z) acc.push(...E(u, vf, z), ...E(ub, vf, z)); }
            }
            // la cara del lado del mar (u = 0), a lo ancho
            const uf = -0.035, top0 = (v) => F0(0, v) - 0.08;
            for (let v = Math.ceil(-WV) + 1; v < WV; v++) { const zt = top0(v); if (zt > zMin + 0.2) (v % 5 ? fina : gruesa).push(...E(uf, v, zMin), ...E(uf, v, zt)); }
            for (let z = Math.ceil(zMin); z < 0; z++) if (top0(0) > z) (z % 5 ? fina : gruesa).push(...E(uf, -WV + 0.05, z), ...E(uf, WV - 0.05, z));
            ctx.aristas(fina, { color: COL.linea, px: 0.6, alfa: 0.2 * ct, orden: ORD });
            ctx.aristas(gruesa, { color: COL.linea, px: 0.9, alfa: 0.32 * ct, orden: ORD });
          }
          // el nivel s (fracción del largo) donde el fondo pasa por z, en [s0, s1] (el fondo sube siempre del mar a tierra)
          const sDe = (z, s0, s1) => { let a = s0, b = s1; for (let it = 0; it < 30; it++) { const m = (a + b) / 2; if (piso(m, 0, 0, 0) < z) a = m; else b = m; } return (a + b) / 2; };
          const isolinea = (acc, s0, k, v0, v1, paso, onda, alto) => {
            let prev = null;
            for (let v = v0; v <= v1 + 1e-6; v += paso) {
              const u = Math.min(LG - 0.05, Math.max(0.05, s0 * LG + onda * Math.sin(v / 2.8 + k * 1.7) + 0.4 * onda * Math.sin(v / 1.1 + k)));
              const q = E(u, v, alto(u, v));
              if (prev) acc.push(...prev, ...q);
              prev = q;
            }
          };
          if (CAP.batimetria !== false) {
            const bat = [];
            for (let z = -2.75, k = 0; z <= -0.74; z += 0.25, k++) {
              const s0 = sDe(z, 0.0, 0.3);
              if (s0 > 0.025 && s0 < 0.17) isolinea(bat, s0, k, -WV + 0.05, WV - 0.05, 0.4, 0.35, (u, v) => F0(u, v) + 0.03);
            }
            ctx.aristas(bat, { color: COL.linea, px: 0.8, alfa: 0.42 * ct, orden: ORD });
          }
          if (CAP.curvas !== false) {
            const cur = [], z0 = Math.ceil(piso(0.74, 0, 0, 0) / 0.15) * 0.15, z1 = piso(0.995, 0, 0, 0);
            for (let z = z0, k = 0; z < z1; z += 0.15, k++) {
              const s0 = sDe(z, 0.6, 1.0);
              isolinea(cur, s0, k, -WV + 0.05, WV - 0.05, 0.4, 0.45, (u, v) => F0(u, v) + 0.04);
              if (TEL) isolinea(cur, s0, k, WV + 0.05, WV + 88, 1.5, 0.45, (u) => F0(Math.min(LG, u), WV + 0.02) + 0.07);
            }
            ctx.aristas(cur, { color: COL.linea, px: 0.8, alfa: 0.38 * ct, orden: ORD });
          }
        }
        // raicillas en la turba de la cara del corte (finas y oscuras), y unas conchas rotas en la arena del mar
        for (let i = 0; i < 150; i++) {
          const u = (ZR + (ZF - ZR) * hz(i, 30)) * LG, top = F0(u, -WV), d = 0.3 + 1.2 * hz(i, 31);
          let a = (hz(i, 32) - 0.5) * 2.2, q = [u, top - d];
          const c = cTurba.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.6 + 0.3 * hz(i, 33)), seg = 3 + Math.floor(3 * hz(i, 34));
          for (let k = 0; k < seg; k++) {
            a += (hz(i * 7 + k, 35) - 0.5) * 1.2;
            const lg = 0.12 + 0.12 * hz(i * 7 + k, 36), q2 = [q[0] + Math.cos(a) * lg, Math.min(top - 0.25, q[1] - Math.abs(Math.sin(a)) * lg)], w = 0.012 + 0.012 * hz(i, 37);
            poly(fijo, [E(q[0], -WV - 0.012, q[1] - w), E(q2[0], -WV - 0.012, q2[1] - w), E(q2[0], -WV - 0.012, q2[1] + w), E(q[0], -WV - 0.012, q[1] + w)], c, El([q[0], 0, q[1]]));
            q = q2;
          }
        }
        for (let i = 0; i < 40; i++) {
          const u = (0.02 + (ZR - 0.06) * hz(i, 38)) * LG, top = F0(u, -WV), z = top - 0.15 - 1.0 * hz(i, 39), rr = 0.04 + 0.04 * hz(i, 40);
          const P = []; for (let k = 0; k < 7; k++) { const t = Math.PI * k / 6; P.push(E(u + rr * Math.cos(t), -WV - 0.012, z + 0.6 * rr * Math.sin(t))); }
          poly(fijo, P, cArena.clone().lerp(L("luz"), 0.35), El([u, 0, z]));
        }

        // ================= los árboles por franja (rojo, blanco, negro, botoncillo): uno al frente de cada una, luego relleno
        const arboles = [];
        const sembrar = (sp, s0, s1, sep, max) => {
          const u0 = s0 * LG, u1 = s1 * LG, v0 = -WV + 1.3, v1 = WV - 1.3, lista = [];
          const ok = (u, v) => lista.every((a) => Math.hypot(a.u - u, a.v - v) >= sep);
          lista.push({ u: u0 + (u1 - u0) * (0.35 + 0.3 * hz(sp.length * 3, 41)), v: -WV + 1.5 });
          if (u1 - u0 > 2.2 * sep) lista.push({ u: u0 + (u1 - u0) * 0.08 + 0.3, v: -WV + 2.6 + 0.6 * hz(sp.length, 42) });
          for (let i = 0; i < 400 && lista.length < max; i++) { const u = u0 + (u1 - u0) * hz(i + sp.length * 997, 43), v = v0 + (v1 - v0) * hz(i + sp.length * 997, 44); if (ok(u, v)) lista.push({ u, v }); }
          for (const a of lista) arboles.push({ sp, u: a.u, v: a.v, g: hz(Math.floor(a.u * 31 + a.v * 7), 45) });
        };
        sembrar("rojo", ZR + 0.035, ZB - 0.01, 3.0 * sc, 30);
        sembrar("blanco", ZB + 0.02, ZN - 0.01, 3.4 * sc, 20);
        sembrar("negro", ZN + 0.02, ZT - 0.01, 3.4 * sc, 20);
        sembrar("botoncillo", ZT + 0.02, ZF - 0.01, 2.3 * sc, 24);

        const copa = (u, v, zc, rad, col, n, i0, plano = 0.75, libre = false) => {
          for (let k = 0; k < n; k++) {
            const a = hz(i0 + k, 50) * TAU, d = rad * (k ? 0.55 + 0.35 * hz(i0 + k, 51) : 0), cu = u + Math.cos(a) * d, cv = libre ? v + Math.sin(a) * d : dentroV(v + Math.sin(a) * d, rad * 0.55);
            const rr = rad * (0.62 + 0.25 * hz(i0 + k, 52)), cz = zc + (hz(i0 + k, 53) - 0.4) * rad * 0.5, cc = col.clone().multiplyScalar(0.88 + 0.22 * hz(i0 + k, 54));
            gema(vivo, [cu, cv, cz], rr, rr * 0.95, rr * plano, a, cc, i0 * 0.7 + k * 0.3, 0, 0.05);
            for (let m = 0; m < 6; m++) {                       // matas de hojas que rompen el contorno
              const b = hz(i0 * 11 + k * 7 + m, 55) * TAU, e = (hz(i0 * 11 + k * 7 + m, 56) - 0.3) * 1.2;
              const q = [cu + Math.cos(b) * rr * 0.9, libre ? cv + Math.sin(b) * rr * 0.9 : dentroV(cv + Math.sin(b) * rr * 0.9, 0.2), cz + e * rr * plano * 0.8];
              gema(vivo, q, rr * 0.34, rr * 0.3, rr * 0.2, b, cc.clone().multiplyScalar(0.92 + 0.2 * hz(m + k, 57)), i0 * 0.7 + k * 0.3 + m * 0.1, 0, 0.07, ico0, 0.35);
            }
          }
        };
        const ramas = (u, v, z0, zc, rad, n, col, rr, i0, acc = fijo, libre = false) => {
          for (let k = 0; k < n; k++) { const a = hz(i0 + k, 58) * TAU + k * TAU / n, d = rad * (0.45 + 0.3 * hz(i0 + k, 59));
            tubo(acc, [u, v, z0], [u + Math.cos(a) * d, libre ? v + Math.sin(a) * d : dentroV(v + Math.sin(a) * d, 0.4), zc + (hz(i0 + k, 60) - 0.3) * rad * 0.3], rr, rr * 0.45, 6, col); }
        };
        const rojos = [];
        arboles.forEach((A, i) => {
          const { u, v, g } = A, zf = F0(u, v);
          if (A.sp === "rojo") {
            const h = H * (0.88 + 0.22 * g), zJ = zf + 0.26 * h, zc = 0.76 * h, rad = 2.1 * sc * (0.9 + 0.2 * g);
            tubo(raiz, [u, v, zJ - 0.4], [u, v, 0.64 * h], 0.17 * sc, 0.12 * sc, 10, cRaiz);
            ramas(u, v, 0.55 * h, zc, rad, 5, cRaiz, 0.08 * sc, i * 13, raiz);
            // las raíces zancudas: arcos del tronco al lodo, alrededor
            const nr = 13 + Math.floor(5 * hz(i, 61));
            for (let k = 0; k < nr; k++) {
              const a = TAU * k / nr + (hz(i * 31 + k, 62) - 0.5) * 0.4, zS = zJ - 0.35 + 1.3 * hz(i * 31 + k, 63);
              let R = (1.3 + 1.3 * hz(i * 31 + k, 64)) * sc * (0.8 + 0.35 * (zS - zJ + 0.35));
              const sv = Math.sin(a); if (sv < 0 && v + sv * R < -WV + 0.15) R = (v + WV - 0.15) / -sv; if (sv > 0 && v + sv * R > WV - 0.15) R = (WV - 0.15 - v) / sv;
              const cu = Math.min(LG - 0.2, Math.max(0.2, u + Math.cos(a) * R)), cv = v + sv * R, zE = F0(cu, cv) - 0.2;
              const S = [u + Math.cos(a) * 0.14 * sc, v + sv * 0.14 * sc, zS], B = [u + Math.cos(a) * R * 0.5, v + sv * R * 0.5, zS + 0.3 * sc];
              const P = curva(raiz, S, B, [cu, cv, zE], 0.075 * sc, 0.055 * sc, 6, cRaiz.clone().multiplyScalar(0.92 + 0.14 * hz(k, 65)), true);
              if (hz(i * 31 + k, 66) < 0.35) {                    // una raíz hija que sale del arco y llega más lejos
                const Q = P(0.45), R2 = R * 0.55, cu2 = Math.min(LG - 0.2, Math.max(0.2, Q[0] + Math.cos(a + 0.5) * R2)), cv2 = dentroV(Q[1] + Math.sin(a + 0.5) * R2);
                curva(raiz, Q, [(Q[0] + cu2) / 2, (Q[1] + cv2) / 2, Q[2] + 0.1], [cu2, cv2, F0(cu2, cv2) - 0.2], 0.05 * sc, 0.04 * sc, 5, cRaiz, true, 6);
              }
            }
            // raíces que bajan de las ramas
            for (let k = 0; k < 3; k++) {
              const a = hz(i * 17 + k, 67) * TAU, d = (1.5 + 0.9 * hz(i * 17 + k, 68)) * sc, cu = u + Math.cos(a) * d, cv = dentroV(v + Math.sin(a) * d, 0.3), zt = 0.6 * h;
              tubo(raiz, [u + Math.cos(a) * 0.3, v + Math.sin(a) * 0.3, 0.56 * h], [cu, cv, zt], 0.05 * sc, 0.045 * sc, 5, cRaiz);
              curva(raiz, [cu, cv, zt], [cu + Math.cos(a) * 0.4, cv, zt * 0.5], [cu + Math.cos(a) * 0.5, dentroV(cv), F0(cu, cv) - 0.2], 0.045 * sc, 0.04 * sc, 5, cRaiz, true, 7);
            }
            copa(u, v, zc, rad, hRojo, 6, i * 19, 0.7);
            // propágulos colgando bajo la copa (lápices largos)
            for (let k = 0; k < 9; k++) {
              const a = hz(i * 23 + k, 69) * TAU, d = rad * (0.3 + 0.6 * hz(i * 23 + k, 70)), pu = u + Math.cos(a) * d, pv = dentroV(v + Math.sin(a) * d, 0.3), z1 = zc - rad * 0.45, lg = (0.45 + 0.2 * hz(k, 71)) * sc;
              tubo(vivo, [pu, pv, z1], [pu, pv, z1 - lg], 0.024 * sc, 0.014 * sc, 6, cProp.clone().multiplyScalar(0.9 + 0.2 * hz(k, 72)), i * 0.7 + k, 0, 0, 0.06, true);
            }
            rojos.push({ u, v, R: 1.8 * sc });
          } else if (A.sp === "blanco") {
            const h = 0.85 * H * (0.9 + 0.2 * g), zc = 0.74 * h, rad = 1.9 * sc * (0.9 + 0.2 * g), lean = (g - 0.5) * 0.4;
            tubo(fijo, [u, v, zf - 0.2], [u + lean, v, 0.6 * h], 0.16 * sc, 0.11 * sc, 10, cBlancoT);
            ramas(u + lean, v, 0.5 * h, zc, rad, 5, cBlancoT, 0.07 * sc, i * 13);
            copa(u + lean, v, zc, rad, hBlanco, 5, i * 19, 0.8);
          } else if (A.sp === "negro") {
            const h = 0.75 * H * (0.9 + 0.2 * g), zc = 0.72 * h, rad = 1.9 * sc * (0.9 + 0.2 * g);
            tubo(fijo, [u, v, zf - 0.2], [u, v, zf + 0.5], 0.27 * sc, 0.18 * sc, 10, cNegroT);
            tubo(fijo, [u, v, zf + 0.5], [u, v, 0.58 * h], 0.18 * sc, 0.12 * sc, 10, cNegroT);
            ramas(u, v, 0.48 * h, zc, rad, 5, cNegroT, 0.075 * sc, i * 13);
            copa(u, v, zc, rad, hNegro, 5, i * 19, 0.65);
            // los neumatóforos: lápices cortos y verticales alrededor del tronco
            const nn = 80 + Math.floor(40 * hz(i, 73));
            for (let k = 0; k < nn; k++) {
              const a = hz(i * 211 + k, 74) * TAU, d = (0.45 + 2.6 * Math.sqrt(hz(i * 211 + k, 75))) * sc, pu = u + Math.cos(a) * d, pv = v + Math.sin(a) * d;
              if (Math.abs(pv) > WV - 0.1 || pu < ZB * LG || pu > ZF * LG) continue;
              const z0 = F0(pu, pv), lg = 0.1 + 0.22 * hz(i * 211 + k, 76) * (1 - 0.4 * d / (3 * sc));
              tubo(fijo, [pu, pv, z0 - 0.05], [pu + 0.01, pv, z0 + lg], 0.024, 0.011, 5, cNeumo.clone().multiplyScalar(0.85 + 0.25 * hz(k, 77)), 0, 0, 0, 0, true);
            }
          } else {
            const h = 0.45 * H * (0.85 + 0.3 * g), zc = 0.7 * h, rad = 1.3 * sc * (0.9 + 0.2 * g);
            for (let k = 0; k < 3; k++) { const a = hz(i * 5 + k, 78) * TAU, d = 0.5 * sc;
              tubo(fijo, [u + Math.cos(a) * 0.08, v + Math.sin(a) * 0.08, zf - 0.15], [u + Math.cos(a) * d, dentroV(v + Math.sin(a) * d, 0.3), 0.62 * h], 0.075 * sc, 0.05 * sc, 7, cBotonT); }
            copa(u, v, zc, rad, hBoton, 4, i * 19, 0.75);
          }
        });
        // ================= la tierra firme: pasto y matas
        for (let i = 0; i < 260; i++) {
          const u = (ZF - 0.02 + (1.0 - ZF + 0.02) * hz(i, 80)) * LG - 0.1, v = -WV + 0.15 + (2 * WV - 0.3) * hz(i, 81), z0 = F0(u, v);
          for (let b = 0; b < 3; b++) { const a = hz(i * 3 + b, 82) * TAU, hb = 0.25 + 0.35 * hz(i * 3 + b, 83), w = 0.035;
            poly(vivo, [E(u - w * Math.sin(a), v + w * Math.cos(a), z0 - 0.02), E(u + w * Math.sin(a), v - w * Math.cos(a), z0 - 0.02), E(u + 0.12 * Math.cos(a), v + 0.12 * Math.sin(a), z0 + hb)],
              cPasto.clone().lerp(cPasto2, hz(i + b, 84)).multiplyScalar(0.85 + 0.25 * hz(i + b, 85)), null, i * 0.4 + b, 0, [0, 0, 0.05]); }
        }
        for (let i = 0; i < 7; i++) {
          const u = (ZF + 0.02 + (0.98 - ZF - 0.02) * hz(i, 86)) * LG, v = dentroV(-WV + 1 + (2 * WV - 2) * hz(i, 87), 0.8), z0 = F0(u, v), rr = (0.5 + 0.4 * hz(i, 88)) * sc;
          gema(vivo, [u, v, z0 + rr * 0.55], rr, rr * 0.9, rr * 0.7, hz(i, 89) * TAU, cPasto2.clone().lerp(tonos.verde, 0.4).multiplyScalar(0.85 + 0.2 * hz(i, 90)), i, 0, 0.04);
        }

        // ================= el paisaje de atrás (`fondo`): el mar que sigue a la izquierda hasta el horizonte y el manglar que
        // sigue detrás del bloque (rojo al borde del agua, luego blanco, negro, botoncillo y la tierra firme), cada fila más alta
        // para que llene el cuadro vertical. Genérico: ningún lugar real; el agua de atrás queda al nivel de `marea`.
        if (TEL) {
          const zMar = nivel(p.marea), VD = 90, UR = 34, vb = WV + 0.02, lFr = sombra(...nF) * (1 - 0.8 * ct) + 0.95 * 0.8 * ct;
          let uSeca = LG * 0.6; for (let u = ZR * LG; u <= LG; u += 0.25) if (F0(u, vb) > zMar) { uSeca = u; break; }
          const cMarF = cAgua.clone().lerp(cAguaH, 0.4);
          const rejilla = (U0, U1, V0, V1, nu, nv, zf, colf) => {
            const q0 = fijo.pos.length / 3;
            for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
              const u = U0 + (U1 - U0) * i / nu, v = V0 + (V1 - V0) * j / nv; push(fijo, E(u, v, zf(u, v)), colf(u, v), sombra(0, 1, 0));
            }
            for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = q0 + i * (nv + 1) + j; fijo.idx.push(a, a + nv + 1, a + 1, a + 1, a + nv + 1, a + nv + 2); }
          };
          // el mar de atrás (hasta lejos) y el suelo del bosque de atrás
          rejilla(-320, uSeca + 0.6, vb, WV + 320, 60, 40, () => zMar - 0.015,
            (u, v) => cMarF.clone().multiplyScalar(0.93 + 0.1 * ruido(u, v, 7, 160)).lerp(cClaro, 0.12 * Math.max(0, Math.sin(u * 0.35 + 3 * ruido(u, v, 11, 161)))));
          rejilla(ZR * LG - 1, LG + UR, vb, vb + VD, Math.round((LG + UR - ZR * LG + 1) / 0.75), 45, (u) => F0(Math.min(LG, u), vb), (u, v) => {
            const s1 = u / LG, n1 = ruido(u, v, 3, 162);
            const c = s1 < ZF - 0.02 ? cLodo.clone().lerp(cTurba, 0.35 * n1).lerp(cLodoN, 0.25 * liso(ZN, ZT, s1)) : cPasto.clone().lerp(cPasto2, 0.7 * n1).lerp(cTierra, 0.3 * (1 - liso(ZF, ZF + 0.04, s1)));
            return c.multiplyScalar(0.9 + 0.12 * ruido(u, v, 0.9, 163));
          });
          // la cara de atrás cortada a lo largo (v = WV), a los lados del bloque: el mar y la tierra firme, del borde al suelo
          const falda = (U0, U1, nu) => {
            const NR = 14;
            for (let i = 0; i < nu; i++) {
              const ua = U0 + (U1 - U0) * i / nu, ub = U0 + (U1 - U0) * (i + 1) / nu, fa = F0(Math.min(LG, ua), vb), fb = F0(Math.min(LG, ub), vb);
              const ta = ua < uSeca ? Math.max(zMar, fa) : fa, tb = ub < uSeca ? Math.max(zMar, fb) : fb;
              const col = (u, z, f, t) => (z > f + 0.01 ? cMarF.clone().lerp(cAguaH, 0.35 + 0.4 * clamp((t - z) / 3, 0, 1)) : capa(Math.max(0, Math.min(LG, u)), z, f));
              for (let k = 0; k < NR; k++) {
                const za0 = ta + (-DBp - ta) * k / NR, za1 = ta + (-DBp - ta) * (k + 1) / NR, zb0 = tb + (-DBp - tb) * k / NR, zb1 = tb + (-DBp - tb) * (k + 1) / NR;
                const q0 = fijo.pos.length / 3;
                push(fijo, E(ua, vb, za0), col(ua, za0, fa, ta), lFr); push(fijo, E(ub, vb, zb0), col(ub, zb0, fb, tb), lFr);
                push(fijo, E(ub, vb, zb1), col(ub, zb1, fb, tb), lFr); push(fijo, E(ua, vb, za1), col(ua, za1, fa, ta), lFr);
                fijo.idx.push(q0, q0 + 1, q0 + 2, q0, q0 + 2, q0 + 3);
              }
            }
          };
          falda(-320, 0, 160); falda(LG, LG + UR, Math.round(UR / 0.5));
          // el manglar de atrás: filas de árboles que suben con la distancia (las de cerca, a la talla del bloque)
          let it = 0;
          for (let dv = 2.2 * sc; dv < VD - 2; dv += (3.2 + 1.6 * dv / VD) * sc) {
            const k = 1 + 1.25 * dv / VD, paso = 3.4 * sc * (1 + 0.5 * dv / VD);
            for (let u = ZR * LG + 0.6 + 1.2 * hz(it, 170); u < LG + UR - 1; u += paso * (0.8 + 0.4 * hz(it, 171)), it++) {
              const v = WV + dv + (hz(it, 172) - 0.5) * 1.4 * sc, s1 = u / LG, g = hz(it, 173), zf = F0(Math.min(LG, u), v);
              if (s1 < ZB) {                                   // rojo, al borde del agua: tronco sobre sus raíces zancudas
                const h = H * k * (0.85 + 0.3 * g), zJ = zf + 0.26 * H, zc = zf + 0.8 * h, rad = 2.1 * sc * k * (0.85 + 0.3 * g);
                tubo(raiz, [u, v, zJ - 0.4], [u, v, zc - 0.3 * rad], 0.17 * sc * k, 0.11 * sc * k, 8, cRaiz);
                ramas(u, v, zc - 0.45 * rad, zc, rad, 4, cRaiz, 0.08 * sc * k, it * 13, raiz, true);
                if (dv < 16) for (let q = 0; q < 7; q++) {
                  const a = TAU * q / 7 + (hz(it * 7 + q, 174) - 0.5) * 0.5, R = (1.2 + 1.1 * hz(it * 7 + q, 175)) * sc, zS = zJ - 0.3 + 0.9 * hz(it * 7 + q, 176);
                  curva(raiz, [u + Math.cos(a) * 0.14 * sc, v + Math.sin(a) * 0.14 * sc, zS], [u + Math.cos(a) * R * 0.5, v + Math.sin(a) * R * 0.5, zS + 0.3 * sc],
                    [u + Math.cos(a) * R, v + Math.sin(a) * R, F0(Math.min(LG, u + Math.cos(a) * R), v) - 0.2], 0.07 * sc, 0.05 * sc, 5, cRaiz, false, 6);
                }
                copa(u, v, zc, rad, hRojo, 5, 5000 + it * 19, 0.7, true);
              } else if (s1 < ZT) {                            // blanco y negro
                const ng = s1 >= ZN, h = (ng ? 0.75 : 0.85) * H * k * (0.85 + 0.3 * g), zc = zf + 0.74 * h, rad = 1.9 * sc * k * (0.85 + 0.3 * g);
                tubo(fijo, [u, v, zf - 0.2], [u, v, zc - 0.3 * rad], (ng ? 0.2 : 0.15) * sc * k, 0.1 * sc * k, 8, ng ? cNegroT : cBlancoT);
                ramas(u, v, zc - 0.45 * rad, zc, rad, 4, ng ? cNegroT : cBlancoT, 0.07 * sc * k, it * 13, fijo, true);
                copa(u, v, zc, rad, ng ? hNegro : hBlanco, 5, 5000 + it * 19, ng ? 0.65 : 0.8, true);
              } else {                                         // botoncillo y, tras él, los árboles de tierra firme
                const tf = s1 >= ZF, h = (tf ? 0.9 : 0.45) * H * k * (0.85 + 0.3 * g), zc = zf + 0.7 * h, rad = (tf ? 2.2 : 1.3) * sc * k * (0.85 + 0.3 * g);
                tubo(fijo, [u, v, zf - 0.15], [u, v, zc - 0.3 * rad], (tf ? 0.16 : 0.08) * sc * k, 0.06 * sc * k, 7, cBotonT);
                copa(u, v, zc, rad, tf ? hBoton.clone().lerp(cPasto2, 0.35) : hBoton, tf ? 5 : 4, 5000 + it * 19, 0.75, true);
              }
            }
          }
        }

        // ================= las mallas: fijo, vivo (se mece), el lodo que sube
        const uTi = { value: 0 }, uLodo = { value: 0 }, uNivel = { value: nivel(p.marea) }, uC = { value: -10 }, uA = { value: 0 }, uPx = { value: 1 }, mats = [];
        const uYA = { value: uBaseV + nivel(p.marea) * M };      // la altura del agua en la escena (la madera sumergida, un poco teñida)
        const matFijo = malla.material({}); mats.push(matFijo);
        malla.poner(fijo, matFijo, 3);
        if (raiz !== fijo && raiz.idx.length) {
          const g = malla.geometria(raiz); g.setAttribute("aN", new THREE.BufferAttribute(new Float32Array(raiz.nrm), 3));
          const matR = new THREE.ShaderMaterial({ uniforms: { ...uComun(), uBrillo: { value: 1 }, cRim: { value: L("linea").clone().lerp(cRaiz, 0.25) }, uRim: { value: ct }, uYA, cAg: { value: cAgua.clone() } },
            vertexShader: "attribute vec3 color; attribute vec3 aN; varying vec3 vCol, vPos, vN; void main(){ vCol = color; vN = aN;" +
              " vPos = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
            fragmentShader: GLSL_COMUN + "uniform float uBrillo, uRim, uYA; uniform vec3 cRim, cAg; varying vec3 vCol, vPos, vN;" +
              " void main(){ vec3 V = normalize(cameraPosition - vPos); float r = 1.0 - abs(dot(normalize(vN), V));" +
              " float sub = 1.0 - smoothstep(uYA - 0.04, uYA + 0.04, vPos.y);" +
              " vec3 c = mix(vCol, cRim, smoothstep(0.5, 0.72, r) * 0.9 * uRim * (1.0 - 0.45 * sub)); c = mix(c, cAg, 0.22 * sub); gl_FragColor = vec4(salida(niebla(c * uBrillo, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }" });
          mats.push(matR);
          const m = new THREE.Mesh(g, matR); m.frustumCulled = false; m.renderOrder = 9.5; scene.add(m);
        }
        const matVivo = new THREE.ShaderMaterial({ uniforms: { ...uComun(), uBrillo: { value: 1 }, uTi, uM: { value: M } }, side: THREE.DoubleSide,
          vertexShader: "attribute vec3 color; attribute float aF; attribute vec2 aA; uniform float uTi, uM; varying vec3 vCol, vPos;" +
            "void main(){ vCol = color; vec3 p = position; p.y += aA.x * uM * (sin(uTi * 1.45 + aF) * 0.8 + 0.2 * sin(uTi * 2.3 + aF * 1.7));" +
            " p.x += aA.y * uM * sin(uTi * 0.9 + aF); p.z += aA.y * uM * 0.6 * cos(uTi * 0.73 + aF * 1.3);" +
            " vPos = (modelMatrix * vec4(p, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }",
          fragmentShader: GLSL_COMUN + "uniform float uBrillo; varying vec3 vCol, vPos; void main(){ gl_FragColor = vec4(salida(niebla(vCol * uBrillo, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }" });
        mats.push(matVivo);
        { const g = malla.geometria(vivo); g.setAttribute("aF", new THREE.BufferAttribute(new Float32Array(vivo.f), 1)); g.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(vivo.a), 2));
          const m = new THREE.Mesh(g, matVivo); m.frustumCulled = false; m.renderOrder = 4; scene.add(m); }
        const matSube = new THREE.ShaderMaterial({ uniforms: { ...uComun(), uBrillo: { value: 1 }, uLodo, uM: { value: M }, cNuevo: { value: cLodoN.clone() } }, side: THREE.DoubleSide,
          vertexShader: "attribute vec3 color; attribute float aR; uniform float uLodo, uM; varying vec3 vCol, vPos; varying float vN;" +
            "void main(){ vCol = color; vN = clamp(aR * uLodo * 5.0, 0.0, 1.0); vec3 p = position; p.y += aR * uLodo * uM;" +
            " vPos = (modelMatrix * vec4(p, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }",
          fragmentShader: GLSL_COMUN + "uniform float uBrillo; uniform vec3 cNuevo; varying vec3 vCol, vPos; varying float vN;" +
            " void main(){ vec3 c = mix(vCol, cNuevo * (0.75 + 0.25 * length(vCol) / max(0.05, length(cNuevo))), 0.5 * vN); gl_FragColor = vec4(salida(niebla(c * uBrillo, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }" });
        mats.push(matSube);
        const ponerR = (acc, mat, orden) => { const g = malla.geometria(acc); g.setAttribute("aR", new THREE.BufferAttribute(new Float32Array(acc.r), 1));
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); return m; };
        ponerR(tapa, matSube, 3);
        ponerR(franja, matSube, 3);

        // ================= el agua: la superficie (con la ola) y los paneles del corte (adelante, atrás y del lado del mar)
        // aQ = (u, arriba?), aS = el fondo de siempre en ese punto, aR = lo que sube con el lodo. La ola, en el shader.
        const agua = { top: { pos: [], col: [], idx: [], q: [], s: [], r: [] }, panel: { pos: [], col: [], idx: [], q: [], s: [], r: [] }, atras: { pos: [], col: [], idx: [], q: [], s: [], r: [] } };
        const vA = (acc, u, v, arriba) => { acc.pos.push(...E(u, v, 0)); acc.col.push(cAgua.r, cAgua.g, cAgua.b); acc.q.push(u, arriba); acc.s.push(F0(u, v)); acc.r.push(subida(u / LG)); return acc.pos.length / 3 - 1; };
        { const du = 0.25, dv = 0.7, nu = Math.round(LG * 0.97 / du), nv = Math.round(2 * WV / dv);
          for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) vA(agua.top, i * du, -WV + 2 * WV * j / nv, 1);
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j; agua.top.idx.push(a, a + nv + 1, a + 1, a + 1, a + nv + 1, a + nv + 2); }
          for (const [acc, v] of [[agua.panel, -WV - 0.005], [agua.atras, WV + 0.005]]) {
            for (let i = 0; i <= nu; i++) { vA(acc, i * du, v, 0); vA(acc, i * du, v, 1); }
            for (let i = 0; i < nu; i++) { const a = 2 * i; acc.idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
          }
          // el lado del mar (u = 0): una cara a lo ancho
          const b0 = agua.panel.pos.length / 3, nvv = Math.round(2 * WV / 0.5);
          for (let j = 0; j <= nvv; j++) { vA(agua.panel, -0.005, -WV + 2 * WV * j / nvv, 0); vA(agua.panel, -0.005, -WV + 2 * WV * j / nvv, 1); }
          for (let j = 0; j < nvv; j++) { const a = b0 + 2 * j; agua.panel.idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
        }
        const uX = { value: XO }, cEsp = ct > 0 ? L("linea").clone() : cClaro.clone().lerp(L("linea"), 0.5).multiplyScalar(1.1);
        const UOLA = { uTi, uLodo, uNivel, uC, uA, uX, uM: { value: M }, uBase: { value: uBaseV }, uE: { value: ZR * LG }, uK: { value: KOLA / LG }, uSig: { value: SG } };
        const matAgua = (modo, alfa) => {
          const m = new THREE.ShaderMaterial({ uniforms: { ...uComun(), ...UOLA, uBrillo: { value: 1 }, uModo: { value: modo }, uAlfa: { value: alfa }, uNoche: { value: noche ? 1 : 0 }, uPl: { value: ct },
            cHondo: { value: cAguaH.clone() }, cClaro: { value: cClaro.clone() }, cBase: { value: cAgua.clone() }, cEsp: { value: cEsp.clone() }, cOla: { value: cOla.clone() }, uOla: { value: cOlaPl } },
            transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
            vertexShader: `attribute vec2 aQ; attribute float aS, aR; uniform float uTi, uLodo, uNivel, uC, uA, uX, uM, uBase, uE, uK, uSig;
              varying vec3 vPos; varying float vSeco, vD, vEsp, vZ, vU, vTop, vRel, vAl;
              void main(){
                float zs = aS + aR * uLodo, d0 = uNivel - zs, u = aQ.x;
                float A = uA * (u < uE ? 1.0 : exp(-uK * (u - uE))) * smoothstep(0.0, 0.08, d0);
                float x = (u - uC) / uSig, y = (u - uC + 2.2 * uSig) / uSig;
                float w = A * (exp(-x * x) - 0.22 * exp(-y * y));
                float amb = (0.035 * sin(u * 0.9 - uTi * 1.3) * (1.0 - smoothstep(uE - 3.0, uE + 2.0, u)) + 0.01 * sin(u * 2.3 + uTi * 1.7)) * smoothstep(0.0, 0.12, d0);
                float zt = uNivel + w + amb;
                float z = aQ.y > 0.5 ? max(zt, zs) : zs;
                vec3 p = position; p.y = uBase + z * uM;
                vSeco = zt - zs; vD = max(0.0, uNivel - zs); vEsp = uA > 0.001 ? w / (0.62 * uX) : 0.0; vZ = z; vU = u; vTop = zt;
                vRel = A > 0.002 ? w / A : 0.0; vAl = A;           // la cresta respecto de SU altura ahí (la ola baja tramo a tramo)
                vPos = (modelMatrix * vec4(p, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
            fragmentShader: GLSL_COMUN + `uniform float uBrillo, uTi, uModo, uAlfa, uNoche, uNivel, uPl, uX; uniform vec3 cHondo, cClaro, cBase, cEsp, cOla; uniform float uOla; varying vec3 vPos; varying float vSeco, vD, vEsp, vZ, vU, vTop, vRel, vAl;
              void main(){
                if (vSeco < 0.0) discard;
                vec3 c; float a;
                if (uModo < 0.5 || uModo > 2.5) {                   // el panel del corte: más espeso abajo, la línea clara arriba
                  float d = clamp((uNivel - vZ) / 3.0, 0.0, 1.0);
                  c = mix(cBase, cHondo, 0.2 + 0.6 * d);
                  float rayo = pow(max(0.0, sin(vU * 0.5 + vZ * 0.4 + uTi * 0.22 + sin(vU * 0.13 + uTi * 0.13) * 2.0)), 8.0) * (1.0 - d) * 0.45;
                  c = mix(c, cClaro, rayo * (0.6 - 0.3 * uNoche));
                  float borde = smoothstep(uNivel - 0.12, uNivel + 0.02, vZ);
                  c = mix(c, cClaro, borde * 0.55 + clamp(vEsp, 0.0, 1.0) * 0.3);
                  a = uAlfa * (0.6 + 0.6 * d) + borde * 0.25;
                  float ln = 0.0, cuerpo = 0.0;
                  if (uPl > 0.0) {                                  // plano: el agua PAREJA (sin rayos ni degradado), un azul medio
                    c = mix(c, cBase, uPl); a = mix(a, uAlfa, uPl);
                    // la línea del agua, nítida; más gruesa donde la ola sube
                    float e = clamp(vEsp, 0.0, 1.0), lw = 0.07 + 0.13 * e; ln = (1.0 - smoothstep(0.55 * lw, lw, vTop - vZ)) * uPl;
                    // la ola con CUERPO: de un poco bajo el nivel hasta la cresta, otro tono que el agua, lleno; por su altura
                    // ahí (vRel), así se lee igual a la entrada que ya entre las raíces, cada vez más baja
                    float h = max(0.0, vTop - uNivel);
                    cuerpo = smoothstep(0.05, 0.22, vRel) * smoothstep(0.02, 0.08, h) * smoothstep(uNivel - 0.45 * h - 0.06, uNivel - 0.3 * h, vZ) * uOla;
                    c = mix(c, cOla * (0.92 + 0.12 * clamp((vZ - uNivel) / max(h, 0.05), 0.0, 1.0)), cuerpo); a = mix(a, 0.96, cuerpo);
                    c = mix(c, cClaro, ln); a = mix(a, 1.0, ln);
                  }
                  // el gorro de espuma en la cara del corte: una banda blanca y burbujeante bajo la cresta (crece con la ola; en el
                  // plano, con la altura de la ola AHÍ: sigue en la cresta mientras baja)
                  float ruidoE = 0.78 + 0.22 * sin(vU * 7.0 + uTi * 5.0) * sin(vU * 3.1 - uTi * 3.3);
                  float eo = mix(clamp(vEsp, 0.0, 1.0), clamp(vRel, 0.0, 1.0) * smoothstep(0.03, 0.1, vAl), uOla);
                  float lf = mix((0.05 + 0.32 * clamp(vEsp, 0.0, 1.0)) * uX, 0.06 + 0.28 * vAl, uOla) * ruidoE;
                  float gorro = smoothstep(mix(0.18, 0.55, uOla), mix(0.45, 0.85, uOla), eo) * (1.0 - smoothstep(0.72 * lf, lf, vTop - vZ));
                  c = mix(c, cEsp, gorro); a = mix(a, 1.0, 0.92 * gorro);
                  // (la pasada de encima, uModo 3: solo la ola, su gorro y la línea del agua, por delante de las raíces del plano)
                  if (uModo > 2.5) { float k = max(max(cuerpo, gorro), ln); if (k < 0.03) discard; a *= smoothstep(0.03, 0.3, k); }
                } else if (uModo < 1.5) {                           // la superficie: ondas, destellos y la espuma en la cresta
                  float o = sin(vPos.x * 1.7 + uTi * 1.1) * sin(vPos.z * 1.3 - uTi * 0.8) + 0.5 * sin((vPos.x + vPos.z) * 3.1 + uTi * 1.9);
                  c = mix(cBase, cHondo, clamp(vD / 3.0, 0.0, 1.0) * 0.6) * (0.92 + 0.07 * o);
                  c = mix(c, cClaro, clamp(pow(max(0.0, o - 0.85), 2.0) * (0.9 - 0.4 * uNoche), 0.0, 0.6));
                  float esp = smoothstep(0.3, 0.85, vEsp);
                  c = mix(c, mix(cClaro * 1.15, cEsp, 0.5), esp * (0.75 + 0.25 * uPl));
                  a = uAlfa + (0.25 + 0.5 * uPl) * esp;
                  if (uOla > 0.0) {                                 // plano: la cresta como una loma llena a lo ancho, con su espuma
                    float h = smoothstep(0.03, 0.1, vAl), cu = smoothstep(0.12, 0.45, vRel) * h * uOla, ec = smoothstep(0.86, 0.97, vRel) * h * uOla;
                    c = mix(mix(cBase, c, 1.0 - uOla), cOla * (0.9 + 0.1 * vRel), cu); c = mix(c, cEsp, ec);
                    a = max(mix(uAlfa, a, 1.0 - uOla), max(0.94 * cu, ec));
                  }
                } else {                                            // atrás: el fondo del agua, más hondo (en el plano, parejo)
                  c = mix(mix(cBase, cHondo, 0.6), cBase * 0.94, uPl);
                  a = uAlfa;
                }
                gl_FragColor = vec4(salida(niebla(c * uBrillo, vPos, gl_FragCoord.xy), gl_FragCoord.xy), clamp(a, 0.0, 1.0)); }`,
          });
          mats.push(m); return m;
        };
        const ponerA = (acc, mat, orden) => { const g = malla.geometria(acc); g.setAttribute("aQ", new THREE.BufferAttribute(new Float32Array(acc.q), 2));
          g.setAttribute("aS", new THREE.BufferAttribute(new Float32Array(acc.s), 1)); g.setAttribute("aR", new THREE.BufferAttribute(new Float32Array(acc.r), 1));
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); return m; };
        // (en el plano el agua pesa más: la cara del corte se lee azul sobre el azul marino del fondo)
        // en el plano la cara del agua es un velo PAREJO (0.7) y la madera del rojo, los peces y el lodo que se asienta van
        // después (se leen oscuros contra el agua media); la ola, su gorro y la línea del agua vuelven a pintarse encima (uModo 3)
        ponerA(agua.atras, matAgua(2, ((oscuro ? 0.8 : 0.72) + 0.06 * ct) * (1 - ct) + 0.9 * ct), 2);
        ponerA(agua.panel, matAgua(0, ((oscuro ? 0.3 : 0.26) + 0.18 * ct) * (1 - ct) + 0.7 * ct), 9);
        if (ct > 0) ponerA(agua.panel, matAgua(3, 0.7), 9.7);
        ponerA(agua.top, matAgua(1, ((oscuro ? 0.6 : 0.52) + 0.1 * ct) * (1 - ct) + 0.48 * ct), 10);

        // ================= el gorro de espuma sobre la cresta (a lo ancho del bloque): borbollones que hierven y el labio que
        // cae hacia adelante. Hecho para una cresta de 1 m (x: a lo largo del corte, y: alto, z: −v); en cada cuadro se pone en
        // la cresta y se escala con su altura (puro de t, por la fase «ola»)
        const espuma = { pos: [], col: [], idx: [], f: [] };
        { const bola = (cx, cy, cz, rx, ry, rz, col, f) => {
            for (let i = 0; i < ico1.length; i += 9) {
              const P = [], N = [];
              for (let j = 0; j < 9; j += 3) { const x = ico1[i + j], y = ico1[i + j + 1], z = ico1[i + j + 2]; P.push([cx + x * rx, cy + y * ry, cz + z * rz]); N.push(x, y, z); }
              const nx = (N[0] + N[3] + N[6]) / 3, ny = (N[1] + N[4] + N[7]) / 3, nz = (N[2] + N[5] + N[8]) / 3, l = 0.55 + 0.45 * sombra(nx, ny, nz);
              const q0 = espuma.pos.length / 3; for (const q of P) { espuma.pos.push(...q); espuma.col.push(col.r * l, col.g * l, col.b * l); espuma.f.push(f); }
              espuma.idx.push(q0, q0 + 1, q0 + 2);
            }
          };
          let i = 0;
          for (let v = -WV + 0.12; v <= WV - 0.12; v += 0.26, i++) {
            for (let k = 0; k < 3; k++) { const h = hz(i * 5 + k, 140), h2 = hz(i * 5 + k, 141), rr = 0.13 + 0.12 * h2;
              bola(-0.25 + 0.6 * h, -0.06 - 0.2 * h + 0.05 * h2, -v + (h2 - 0.5) * 0.14, rr * 1.25, rr * 0.8, rr, cEsp.clone().multiplyScalar(0.9 + 0.14 * h), i * 0.37 + k * 1.3); }
            if (hz(i, 142) < 0.75) { const h = hz(i, 143); bola(0.5 + 0.25 * h, -0.36 - 0.18 * hz(i, 144), -v, 0.1 + 0.06 * h, 0.15 + 0.06 * h, 0.1, cEsp.clone().multiplyScalar(0.95), i * 0.91); }
          }
        }
        const uSA = { value: 0 }, uCc = { value: -100 };
        const matEsp = new THREE.ShaderMaterial({ uniforms: { ...uComun(), uBrillo: { value: 1 }, uTi, uSA, uCc, uFin: { value: LG * 0.97 } }, side: THREE.DoubleSide,
          vertexShader: "attribute vec3 color; attribute float aF; uniform float uTi, uSA, uCc; varying vec3 vCol, vPos; varying float vU;" +
            " void main(){ vCol = color; vec3 p = position; p.y += 0.05 * sin(uTi * 6.3 + aF * 2.3); p.x += 0.04 * sin(uTi * 4.7 + aF * 1.7);" +
            " vU = uCc + p.x * uSA; vPos = (modelMatrix * vec4(p, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }",
          fragmentShader: GLSL_COMUN + "uniform float uBrillo, uFin; varying vec3 vCol, vPos; varying float vU;" +
            " void main(){ if (vU < 0.0 || vU > uFin) discard; gl_FragColor = vec4(salida(niebla(vCol * uBrillo, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }" });
        mats.push(matEsp);
        const mEsp = new THREE.Mesh(malla.geometria(espuma), matEsp);
        mEsp.geometry.setAttribute("aF", new THREE.BufferAttribute(new Float32Array(espuma.f), 1));
        mEsp.frustumCulled = false; mEsp.renderOrder = 11; mEsp.rotation.y = r; mEsp.visible = false; scene.add(mEsp);

        // ================= las partículas de lodo: aparecen con la fase, bajan entre las raíces y se asientan (puro de uLodo)
        { const NP = 700, pos = [], q = [], s = [], rr = [], tt = [];
          for (let i = 0; i < NP; i++) {
            const u = (0.17 + 0.45 * hz(i, 120)) * LG, v = -WV + 0.2 + (2 * WV - 0.4) * Math.pow(hz(i, 121), 1.8);
            pos.push(...E(u, v, 0)); q.push(0.15 + 0.8 * hz(i, 122), 0.62 * hz(i, 123)); s.push(F0(u, v)); rr.push(subida(u / LG)); tt.push(0.08 + 0.08 * hz(i, 124));
          }
          const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
          g.setAttribute("aQ", new THREE.BufferAttribute(new Float32Array(q), 2)); g.setAttribute("aS", new THREE.BufferAttribute(new Float32Array(s), 1));
          g.setAttribute("aR", new THREE.BufferAttribute(new Float32Array(rr), 1)); g.setAttribute("aT", new THREE.BufferAttribute(new Float32Array(tt), 1));
          const mat = new THREE.ShaderMaterial({ uniforms: { uTi, uLodo, uNivel, uPx, uM: { value: M }, uBase: { value: uBaseV }, cA: { value: cLodoN.clone().lerp(tonos.arena, 0.2) }, uK: { value: noche ? 0.85 : 0.8 } },
            transparent: true, depthWrite: false,
            vertexShader: `attribute vec2 aQ; attribute float aS, aR, aT; uniform float uTi, uLodo, uNivel, uPx, uM, uBase; varying float vA;
              void main(){
                float zs = aS + aR * uLodo, d = uNivel - zs, k = clamp((uLodo - aQ.y) / 0.3, 0.0, 1.0), ke = k * k * (3.0 - 2.0 * k);
                float z = mix(zs + aQ.x * max(d, 0.0), zs + 0.04, ke) + 0.04 * sin(uTi * 0.6 + aQ.x * 20.0) * (1.0 - ke);
                vA = smoothstep(0.0, 0.05, uLodo) * (1.0 - smoothstep(0.82, 1.0, k)) * step(0.1, d);
                vec3 p = position; p.y = uBase + z * uM; p.x += 0.06 * uM * sin(uTi * 0.4 + aQ.y * 30.0) * (1.0 - ke);
                vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
                gl_PointSize = vA > 0.0 ? max(1.5, aT * uM * uPx / max(1e-3, -mv.z)) : 0.0; }`,
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * vA * (1.0 - smoothstep(0.5, 1.0, r)); if (a < 0.004) discard; gl_FragColor = vec4(srgb(cA), a); }" });
          const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = ct > 0 ? 9.6 : 8; scene.add(m);
        }

        // ================= los peces pequeños entre las raíces del rojo (siluetas genéricas)
        const pez = malla.nueva();
        { const NQ = 8, NA = 10, hH = (q) => 0.03 + 0.17 * Math.pow(Math.sin(Math.PI * Math.pow(q, 0.8)), 0.8), xq = (q) => 0.5 - 0.8 * q;
          for (let i = 0; i <= NQ; i++) { const q = i / NQ, h = hH(q);
            for (let j = 0; j <= NA; j++) { const a = -Math.PI / 2 + TAU * j / NA, sn = Math.sin(a), c = cFlanco.clone().lerp(cDorso, liso(0.1, 0.7, sn)).lerp(L("luz"), 0.25 * liso(-0.3, -0.9, sn));
              pez.pos.push(xq(q), h * sn, 0.4 * h * Math.cos(a)); const l = sombra(0, sn, Math.cos(a)); pez.col.push(c.r * l, c.g * l, c.b * l); }
            if (i) for (let j = 0; j < NA; j++) { const a = (i - 1) * (NA + 1) + j, b = a + NA + 1; pez.idx.push(a, b, a + 1, a + 1, b, b + 1); } }
          const q0 = pez.pos.length / 3, ca = cDorso.clone().lerp(cFlanco, 0.3);
          for (const P of [[-0.28, 0, 0], [-0.48, 0.13, 0], [-0.44, 0, 0], [-0.48, -0.13, 0]]) { pez.pos.push(...P); pez.col.push(ca.r, ca.g, ca.b); }
          pez.idx.push(q0, q0 + 1, q0 + 2, q0, q0 + 2, q0 + 3);
        }
        const gPez = malla.geometria(pez), matPez = malla.material({}); mats.push(matPez);
        const peces = [];
        for (let i = 0, k = 0; i < 200 && peces.length < clamp(p.peces | 0, 0, 30); i++) {
          const u = (ZR + 0.01 + (ZB - ZR - 0.03) * hz(i, 130)) * LG, v = -WV + 0.5 + 3.2 * hz(i, 131);
          if (peces.some((o) => Math.hypot(o.u - u, (o.v - v) * 1.5) < 1.0)) continue;
          const m = new THREE.Mesh(gPez, matPez); m.frustumCulled = false; m.renderOrder = ct > 0 ? 9.6 : 5; scene.add(m);
          peces.push({ m, u, v, fz: hz(i, 132), dir: hz(i, 133) < 0.5 ? 1 : -1, w: 0.4 + 0.5 * hz(i, 134), a: hz(i, 135) * TAU, tam: (0.28 + 0.14 * hz(i, 136)) * Math.max(0.8, sc) });
          k++;
        }
        // ================= las salpicaduras al chocar con las raíces (kit partículas), solo si un evento mueve la ola
        // las filas de raíces que la cresta cruza (cada 1.25 m del borde del rojo hacia tierra) y, en cada una, tres puntos a
        // lo ancho cerca de la cara del corte
        const nube = MAQ.PARTICULAS ? MAQ.PARTICULAS.nube(ctx, 700, "salpica") : null;
        const filas = []; for (let u = ZR * LG + 0.5; u < ZT * LG; u += 1.25 * Math.max(0.8, sc)) filas.push(u);
        // (lejos de la cara: el kit reparte las gotas alrededor y una gota fuera del bloque caería al suelo del mundo)
        const vsal = [-WV + 1.9, -WV + 3.2, -WV + 4.5].map((v) => dentroV(v, 1.9));

        const st = { p, LG, WV, F0, SG, uYA, M, uBase: uBaseV, mats, uTi, uLodo, uNivel, uC, uA, uPx, peces, nube, filas, vsal, mEsp, uSA, uCc, E, W2, r, sc, XO, DB: DBp,
          fase(n) { return (ctx.cuadro && ctx.faseEscrita && ctx.faseEscrita(p.id, n)) ? clamp(ctx.fase(p.id, n), 0, 1) : clamp(+p[n] || 0, 0, 1); },
          escrita(n) { return !!(ctx.cuadro && ctx.faseEscrita && ctx.faseEscrita(p.id, n)); },
          // el estado del cuadro: las fases, el nivel, dónde acaba el agua, la cresta y su envolvente
          estado(t) {
            const F = { marea: st.fase("marea"), ola: st.fase("ola"), lodo: st.fase("lodo") }, z = nivel(F.marea), vF = -WV + 1;
            let fin = LG * 0.97;
            for (let u = 0; u <= LG * 0.97; u += 0.25) if (F0(u, vF) + subida(u / LG) * F.lodo > z - 0.02) { fin = u; break; }
            const ini = -3 * SG, c = ini + (fin + SG - ini) * F.ola, env = liso(0, 0.04, F.ola) * (1 - liso(0.92, 1, F.ola));
            return { F, nivel: z, fin, cresta: c, env, altura: (u) => XO * ola(u, c, env, z - F0(u, vF) - subida(u / LG) * F.lodo, LG, SG) };
          },
        };
        MAQ.MANGLARCORTE.piezas[p.id] = st;
        return st;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.p.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.22 * kb;
        const e = s.estado(t);
        s.uTi.value = t; s.uLodo.value = e.F.lodo; s.uNivel.value = e.nivel; s.uYA.value = s.uBase + e.nivel * s.M; s.uC.value = e.cresta; s.uA.value = A0 * e.env * s.XO;
        s.uPx.value = ctx.cuadro.pxKm || 1;
        // los peces: se sostienen entre las raíces y se mueven poco; solo donde hay agua que los cubra
        for (const P of s.peces) {
          const zs = s.F0(P.u, P.v) + subida(P.u / s.LG) * e.F.lodo, d = e.nivel - zs;
          if (d < 0.45) { P.m.visible = false; continue; }
          P.m.visible = true;
          const du = 0.25 * Math.sin(t * P.w + P.a), z = zs + 0.18 + (d - 0.38) * P.fz + 0.04 * Math.sin(t * P.w * 1.3 + P.a);
          const q = s.E(P.u + du, P.v, z), k = P.tam * ctx.metros(1);
          P.m.position.set(q[0], q[1], q[2]);
          P.m.rotation.set(0, s.r + (P.dir < 0 ? Math.PI : 0) + 0.15 * Math.sin(t * 5 + P.a), 0);
          P.m.scale.set(k, k, k);
        }
        // el gorro de espuma: sobre la cresta, escalado con su altura; solo dentro del agua del bloque
        const c = e.cresta, vF = -s.WV + 1, dC = e.nivel - s.F0(c, vF) - subida(c / s.LG) * e.F.lodo;
        const amp = (u) => A0 * s.XO * e.env * (u < ZR * s.LG ? 1 : Math.exp(-KOLA / s.LG * (u - ZR * s.LG)));
        const aC = amp(c) * liso(0, 0.08, dC);
        s.mEsp.visible = aC > 0.04 && c > -s.SG && c < e.fin + 0.5;
        if (s.mEsp.visible) {
          const q = s.E(c, 0, e.nivel + e.altura(c)), k = ctx.metros(1);
          s.mEsp.position.set(q[0], q[1], q[2]); s.mEsp.scale.set(k * aC, k * aC, k);
          s.uSA.value = aC; s.uCc.value = c;
        }
        // las salpicaduras: en cada fila de raíces cuando la cresta la cruza (cada vez más chicas: la ola baja pareja) y, mientras
        // la cresta va entre las raíces, la que levanta ella misma. Con la fase escrita, por cuándo pasa la cresta; con el
        // parámetro quieto, un ciclo de t en las filas que tiene encima
        if (s.nube) {
          s.nube.limpiar();
          if (e.env > 0.01) {
            const esc = s.escrita("ola"), span = e.fin + 4 * s.SG, Tn = 9, dur = 1.2;
            s.filas.forEach((u, i) => {
              if (u > e.fin) return;
              const tr = esc ? (e.F.ola - (u + 3 * s.SG) / span) * Tn : (Math.abs(u - c) < 1.5 * s.SG ? (t * 0.9 + i * 0.37) % dur : -1), kA = amp(u);
              s.vsal.forEach((v, j) => {
                const d = e.nivel - s.F0(u, v) - subida(u / s.LG) * e.F.lodo;
                if (d < 0.08) return;
                const [x, y] = s.W2(u - 0.15, v);
                s.nube.rafaga(tr - 0.07 * j, { x, y, lev: d + 0.45 * kA, radio_m: 1.1 * kA + 0.55, alto_m: 2.2 * kA + 0.5, dur, cuantas: 18, semilla: i * 7 + j + 3, k: clamp(0.45 + kA, 0, 1) });
              });
            });
            if (aC > 0.04 && c > ZR * s.LG - s.SG && c < e.fin) {
              for (let j = 0; j < 3; j++) {
                const ph = t + j * 0.4, n = Math.floor(ph / dur), v = s.vsal[j], [x, y] = s.W2(c + 0.25 * aC, v);
                const d = e.nivel - s.F0(c, v) - subida(c / s.LG) * e.F.lodo;
                s.nube.rafaga(ph - n * dur, { x, y, lev: d + 0.8 * aC, radio_m: 1.2 * aC + 0.4, alto_m: 1.6 * aC + 0.3, dur, cuantas: 22, semilla: 300 + j * 17 + (n % 50) * 3, k: clamp(0.5 + aC, 0, 1) });
              }
            }
          }
          s.nube.listo();
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
