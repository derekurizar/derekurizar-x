// Pieza «campopetrolero» (ficha: campopetrolero.json; reglas: scripts/maqueta_tipos/campopetrolero.py): un CAMPO PETROLERO
// GENÉRICO en la selva baja, en bloque-diagrama (esquema, no a escala, sin lugar real: ninguna medida, marca, rótulo ni
// número de pozos como dato). Centrado en `lugar` y orientado por `rumbo` (u: de la estación de tanques, al oeste, a lo largo
// del camino principal; v: a su izquierda; la CARA DEL CORTE es v = −WV, la del frente). METROS × `tamano`; z = altura sobre
// el suelo del mundo: el bloque baja D y arriba queda la selva (D + alto).
// - LOS CLAROS: cada pozo en su plataforma de grava con bordo, su ramal de camino de terracería y su lámpara. Los
//   productores llevan el cabezal y, con `bombas`, un balancín genérico (símbolo, no dato); los inyectores, solo el cabezal
//   y su caja de medición.
// - LAS LÍNEAS: cada plataforma manda su línea a una troncal (una al sur del camino, otra al norte) que llega a la
//   ESTACIÓN: tanques genéricos dentro de su dique, dos piletas, la caseta, una torre con baliza; de ella sale la tubería
//   al borde del bloque. Una línea de agua más delgada va de la estación a los inyectores.
// - ALREDEDOR: selva (árboles en tres alturas, algunos emergentes), humedales con su agua y carrizo.
// - EN EL CORTE (`corte`): suelo, arcillas, caliza, la capa sello, el YACIMIENTO y el agua de fondo; los productores suben
//   crudo en pulsos y los inyectores bajan agua en pulsos; en el yacimiento el fluido corre despacio hacia los productores.
// - CON VIDA: balancines que cabecean, pulsos por las líneas, un camión cisterna genérico que va y viene por el camino,
//   operarios genéricos (dos hablando junto a la caseta, los demás caminando por la orilla del camino). De noche: lámparas
//   con su charco, la caseta encendida, la baliza de la torre y los faros del camión.
// LAS FASES (ctx.fase(id, nombre); «la fase manda»; sin evento, el campo opera y se inyecta con t):
//   operar (si se escribe: 0 = quieto, 1 = opera) · parar (1 = los balancines se detienen y los pulsos se apagan; el camión
//   se estaciona) · sellar (1 = además los pozos del corte quedan grises, quietos: genérico, sin técnica) · inyectar (si se
//   escribe, manda en los inyectores; si no, siguen a operar) · abrir (la ladera que tapa la cara del corte se corre; solo
//   si se escribe).
// PUBLICA en MAQ.CAMPOPETROLERO: L, WV, profundo, alto, capas, ranuras, cajaPad y piezas[id] = {ranuras, W(u, v), k(t)}.
// Seek puro (todo de t; el azar fijo es ctx.hash). Sin colores escritos; sin texto.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const L = 240, WV = 150, DS = 20, PADH = 0.9, RH = 0.7, EH = 0.9, VR = -15;
  const EST = [-222, -140, -2, 80];
  const HUM = [[-190, -110, 26], [-40, -58, 16], [95, 28, 17], [175, -62, 15], [-60, 122, 20], [150, 124, 17], [20, 120, 12]];
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const fase = (s) => ((s * 0.6180339887) % 1) * TAU;
  const profundo = (corte, hondo) => (corte ? 110 + 60 * hondo : DS);
  const ranuras = (npz, niy) => {
    const nt = npz + niy, iny = new Set([0, nt - 1, 1, nt - 2].slice(0, niy)), o = [];
    for (let i = 0; i < nt; i++) {
      const u = -100 + 300 * (i + 0.5) / nt, frente = i % 2 === 0, j = Math.floor(i / 2) % 2;
      o.push({ i, u, v: frente ? -100 + 8 * j : 72 - 8 * j, frente, iny: iny.has(i) });
    }
    return o;
  };
  const cajaPad = (s) => (s.iny ? [s.u - 8, s.u + 8.5, s.v - 8, s.v + 8] : [s.u - 15.5, s.u + 8.5, s.v - 10, s.v + 10]);
  const ramal = (s) => { const [, , v0, v1] = cajaPad(s), ub = s.u + 5; return s.frente ? [ub, v1, VR - 3] : [ub, VR + 3, v0]; };
  const cdist = (u, v, u0, u1, v0, v1) => Math.hypot(Math.max(u0 - u, 0, u - u1), Math.max(v0 - v, 0, v - v1));
  const alto = (u, v, ph, sl) => {
    let h = 0.8 * Math.sin(u / 31 + ph) * Math.sin(v / 23 + 0.7 * ph) + 0.6 * Math.sin((u - v) / 47 + 2 * ph);
    for (const [hu, hv, hr] of HUM) { const q = Math.hypot(u - hu, v - hv) / hr; if (q < 1.25) h -= 1.4 * (1 - liso(0.55, 1.25, q)); }
    let m = (u >= -L && u <= 226) ? 1 - liso(3, 8, Math.abs(v - VR)) : 0;
    if (m > 0) h = h * (1 - m) + RH * m;
    for (const s of sl) {
      const [ub, va, vb] = ramal(s);
      m = 1 - liso(0, 5, cdist(u, v, ub - 2.5, ub + 2.5, Math.min(va, vb), Math.max(va, vb)));
      if (m > 0) h = h * (1 - m) + RH * m;
      const [u0, u1, v0, v1] = cajaPad(s);
      m = 1 - liso(0, 6, cdist(u, v, u0, u1, v0, v1));
      if (m > 0) h = h * (1 - m) + PADH * m;
    }
    m = 1 - liso(0, 7, cdist(u, v, EST[0], EST[1], EST[2], EST[3]));
    if (m > 0) h = h * (1 - m) + EH * m;
    return h;
  };
  const capas = (u, v, D, ph) => {
    const domo = 9 * Math.exp(-(((u - 40) / 150) ** 2));
    const y0 = D * 0.12 + 2 * Math.sin(u / 43 + ph);
    const y1 = D * 0.30 + domo + 3 * Math.sin(u / 61 + ph) + 1.5 * Math.sin(v / 37);
    return { y0, y1, s1: y1 + D * 0.08 + 2 * Math.sin(u / 29 + 2 * ph), r1: D * 0.66 + 3 * Math.sin(u / 53 + 0.7 * ph) };
  };
  MAQ.CAMPOPETROLERO = { L, WV, profundo, alto, capas, ranuras, cajaPad, piezas: {} };
  const SRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

  MAQ.PIEZAS.campopetrolero = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      // ---- los tonos (todos del estilo)
      const cSelva = tonos.verde.clone().lerp(tonos.campo, 0.2).multiplyScalar(0.78), cSelva2 = tonos.verde.clone().lerp(C("tierra_media"), 0.2).multiplyScalar(0.7);
      const cSuelo0 = tonos.campo.clone().lerp(tonos.verde, 0.55).multiplyScalar(0.85), cSuelo1 = tonos.campo2.clone().lerp(tonos.verde, 0.4).multiplyScalar(0.82);
      const cHumSuelo = tonos.verde.clone().lerp(tonos.agua, 0.35).multiplyScalar(0.7);
      const cAguaHum = tonos.agua.clone().lerp(tonos.verde, 0.3).multiplyScalar(oscuro ? 1.2 : 0.9);
      const cGrava = tonos.pavimento.clone().lerp(tonos.arena, 0.4).multiplyScalar(0.92);
      const cTierra = C("tierra_media").lerp(tonos.arena, 0.4).multiplyScalar(0.85), cLodo = cTierra.clone().lerp(tonos.asfalto, 0.35);
      const cBordo = C("tierra_media").lerp(tonos.arena, 0.2).multiplyScalar(0.72);
      const cSueloC = C("tierra_media").lerp(tonos.verde, 0.2).multiplyScalar(0.78), cArcilla = C("tierra_alta").lerp(tonos.arena, 0.3).multiplyScalar(0.78);
      const cCaliza = tonos.muro.clone().lerp(tonos.arena, 0.4).multiplyScalar(0.8), cSello = C("tierra_media").lerp(tonos.asfalto, 0.45).multiplyScalar(0.62);
      const cYac = tonos.asfalto.clone().lerp(tonos.mal, 0.25).lerp(C("tierra_media"), 0.25).multiplyScalar(oscuro ? 1.1 : 0.8);
      const cAguaF = tonos.agua.clone().lerp(tonos.muro, 0.5).multiplyScalar(0.62);
      const cConcreto = tonos.pavimento.clone().lerp(tonos.muro, 0.35), cConcretoO = cConcreto.clone().multiplyScalar(0.74);
      const cMuro = tonos.muro.clone().lerp(tonos.pavimento, 0.4), cTecho = tonos.techo.clone().lerp(tonos.linea, 0.25);
      const cMetal = tonos.linea.clone().lerp(tonos.pavimento, 0.4).multiplyScalar(dia ? 1.0 : 1.1), cMetalO = cMetal.clone().multiplyScalar(0.7);
      const cHueco = tonos.linea.clone().lerp(tonos.asfalto, 0.5).multiplyScalar(0.45);
      const cBomba = tonos.secundario.clone().lerp(tonos.linea, 0.3), cBombaO = cBomba.clone().multiplyScalar(0.72);
      const cTanque = tonos.pavimento.clone().lerp(tonos.muro, 0.5).multiplyScalar(0.95), cTanqueO = cTanque.clone().multiplyScalar(0.78);
      const cTubo = tonos.asfalto.clone().lerp(tonos.pavimento, 0.55).multiplyScalar(dia ? 1.05 : 1.15), cTuboA = cTubo.clone().lerp(tonos.agua, 0.25);
      const cPileta = tonos.agua.clone().lerp(tonos.asfalto, 0.55).multiplyScalar(0.8);
      const cTronco = C("tierra_alta").lerp(tonos.asfalto, 0.4).multiplyScalar(0.7);
      const cCarriz = tonos.campo.clone().lerp(tonos.verde, 0.4).multiplyScalar(0.9);
      const cCab = tonos.muro.clone().lerp(tonos.linea, 0.2), cCist = tonos.pavimento.clone().lerp(tonos.linea, 0.3), cLlanta = tonos.asfalto.clone().multiplyScalar(0.6);
      const cLuz = C("luces", "acento");
      const cVidrio = noche ? cLuz.clone().multiplyScalar(1.2) : tonos.agua.clone().lerp(tonos.linea, 0.4).multiplyScalar(0.55);
      // lo que corre: el crudo (abstracto, el acento), el agua de inyección, el fluido del yacimiento
      const cFCrudo = C("acento").lerp(tonos.mal, 0.3).multiplyScalar(oscuro ? 1.5 : 1.1);
      const cFAgua = tonos.agua.clone().lerp(C("costa"), 0.45).multiplyScalar(oscuro ? 2.0 : 1.25);
      const cFYac = C("acento").lerp(tonos.mal, 0.45).multiplyScalar(oscuro ? 1.2 : 0.95);
      const OCT0 = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const OCT1 = new THREE.OctahedronGeometry(1, 1).toNonIndexed().attributes.position.array;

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
      const gema = (acc, P, rx, ry, rz, rot, col, fino) => {
        const OCT = fino ? OCT1 : OCT0, cr = Math.cos(rot), sr = Math.sin(rot), c = new THREE.Color();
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
        const K = p.tamano, M = metros(1) * K, ph = fase(p.semilla), CORTE = !!p.corte, BOMBAS = p.bombas !== false;
        const D = profundo(CORTE, p.hondo || 1);
        const NPZ = clamp(p.pozos | 0, 4, 12), NIY = clamp(p.inyectores | 0, 1, 4), SL = ranuras(NPZ, NIY);
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const base0 = ctx.suelo ? ctx.suelo(p.x, p.y) : ctx.altura(p.x, p.y);
        const W = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, h) => { const [x, y] = W(u, v); return [x, base0 + h * M, -y]; };
        const H = (u, v) => D + alto(clamp(u, -L, L), clamp(v, -WV, WV), ph, SL);
        const haciaU = (s) => [s * ux, 0.1, -s * uy], haciaV = (s) => [-s * uy, 0.1, -s * ux];
        const ejeV = new THREE.Vector3(-uy, 0, -ux).normalize();
        const quad = (acc, P4, col, ref) => cara(acc, P4.map(([u, v, h]) => E(u, v, h)), col, ref || [0, 1, 0]);
        const twu = (acc, u0, v0, h0, u1, v1, h1, rr, seg, col, tapa) => tubo(acc, E(u0, v0, h0), E(u1, v1, h1), rr * M, seg, col, tapa);
        const caja = (acc, u0, u1, v0, v1, z0, z1, col, tope) => {
          const P = (a, b, c) => E(a, b, c);
          quad(acc, [[u0, v0, z1], [u1, v0, z1], [u1, v1, z1], [u0, v1, z1]], tope || col, [0, 1, 0]);
          cara(acc, [P(u0, v0, z0), P(u1, v0, z0), P(u1, v0, z1), P(u0, v0, z1)], col, haciaV(-1));
          cara(acc, [P(u0, v1, z0), P(u1, v1, z0), P(u1, v1, z1), P(u0, v1, z1)], col, haciaV(1));
          cara(acc, [P(u0, v0, z0), P(u0, v1, z0), P(u0, v1, z1), P(u0, v0, z1)], col, haciaU(-1));
          cara(acc, [P(u1, v0, z0), P(u1, v1, z0), P(u1, v1, z1), P(u1, v0, z1)], col, haciaU(1));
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
            const Q = E(uu, vv, hh), c = colf(uu, vv, hh);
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
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const m = new THREE.Mesh(malla.geometria(acc), malla.material(op || {})); m.frustumCulled = false; m.renderOrder = orden || 3; scene.add(m); mats.push(m.material); return m; };
        // una malla con su ORIGEN en E(u, v, h): se arma en coordenadas del mundo y se corre al origen (para girarla)
        const aparte = (armar, u, v, h, orden) => {
          const a = nueva(); armar(a); if (!a.idx.length) return null;
          const P0 = E(u, v, h);
          for (let i = 0; i < a.pos.length; i += 3) { a.pos[i] -= P0[0]; a.pos[i + 1] -= P0[1]; a.pos[i + 2] -= P0[2]; }
          const m = new THREE.Mesh(malla.geometria(a), malla.material({})); m.frustumCulled = false; m.renderOrder = orden || 4;
          m.position.set(P0[0], P0[1], P0[2]); scene.add(m); mats.push(m.material); return m;
        };
        const suelo = nueva(), cortes = nueva(), solido = nueva(), equipo = nueva(), tubos = nueva(), plantas = nueva(), vid = nueva(), agua = nueva();
        const luces = [];
        const ZR = D + RH, ZP = D + PADH, ZE = D + EH;

        // ================= el terreno de la selva (con los humedales hundidos)
        const enHum = (u, v, m) => HUM.some(([a, b, rr]) => Math.hypot(u - a, v - b) < rr * m);
        losa(suelo, -L, L, -WV, WV, 5, 5, H, (u, v, h) => {
          let c = cSuelo0.clone().lerp(cSuelo1, ruido(u, v, 19, 3));
          let hum = 0;
          for (const [a, b2, rr] of HUM) hum = Math.max(hum, 1 - liso(0.7, 1.15, Math.hypot(u - a, v - b2) / rr));
          c.lerp(cHumSuelo, 0.75 * hum);
          return c.multiplyScalar(0.86 + 0.16 * ruido(u, v, 6, 4));
        });
        // el agua de los humedales: un espejo irregular un poco arriba del fondo, con carrizo en la orilla
        HUM.forEach(([hu, hv, hr], k) => {
          const n = 28, Cc = E(hu, hv, D - 0.55), q = agua.pos.length / 3, l = sombra(0, 1, 0);
          agua.pos.push(Cc[0], Cc[1], Cc[2]); agua.col.push(cAguaHum.r * l, cAguaHum.g * l, cAguaHum.b * l);
          for (let i = 0; i < n; i++) {
            const a = TAU * i / n, rr = hr * (0.66 + 0.14 * Math.sin(3 * a + k) + 0.06 * Math.sin(7 * a + 2 * k)), P = E(hu + rr * Math.cos(a), hv + rr * Math.sin(a), D - 0.55);
            const c = cAguaHum.clone().multiplyScalar(0.9);
            agua.pos.push(P[0], P[1], P[2]); agua.col.push(c.r * l, c.g * l, c.b * l);
          }
          for (let i = 0; i < n; i++) agua.idx.push(q, q + 1 + i, q + 1 + ((i + 1) % n));
          for (let i = 0; i < 22; i++) {
            const a = TAU * hz(k * 50 + i, 5), rr = hr * (0.72 + 0.12 * hz(k * 50 + i, 6)), u = hu + rr * Math.cos(a), v = hv + rr * Math.sin(a), h = H(u, v);
            for (let j = 0; j < 3; j++) { const du = (hz(i * 3 + j, 7 + k) - 0.5) * 0.8, dv = (hz(i * 3 + j, 9 + k) - 0.5) * 0.8;
              twu(plantas, u + du, v + dv, h - 0.1, u + du * 1.8, v + dv * 1.8, h + 1.4 + 0.8 * hz(i + j, 11), 0.06, 3, cCarriz, null); }
          }
        });

        // ================= las caras del bloque: con corte, las capas; sin él, tierra lisa
        const limites = (u, v) => {
          const top = H(u, v);
          if (!CORTE) return { z: [0, Math.max(1, top - 5), top], c: [cArcilla, cSueloC] };
          const c = capas(u, v, D, ph), z = [0, c.y0, c.y1, c.s1, c.r1, top - 6, top];
          for (let i = 1; i < z.length; i++) z[i] = Math.max(z[i], z[i - 1]);
          return { z, c: [cAguaF, cYac, cSello, cCaliza, cArcilla, cSueloC] };
        };
        const caraBloque = (pts, ref, frente) => {
          for (let k = 0; k + 1 < pts.length; k++) {
            const [ua, va] = pts[k], [ub, vb] = pts[k + 1], A = limites(ua, va), B = limites(ub, vb);
            for (let j = 0; j + 1 < A.z.length; j++) {
              if (A.z[j + 1] - A.z[j] < 0.01 && B.z[j + 1] - B.z[j] < 0.01) continue;
              const col = (frente ? A.c[j] : A.c[j].clone().multiplyScalar(0.82)).clone().multiplyScalar(0.94 + 0.08 * ruido(ua + vb, j * 9, 30, 14));
              quad(cortes, [[ua, va, A.z[j]], [ub, vb, B.z[j]], [ub, vb, B.z[j + 1]], [ua, va, A.z[j + 1]]], col, ref);
            }
          }
        };
        const borde = (a, b, n, f) => { const o = []; for (let i = 0; i <= n; i++) o.push(f(a + (b - a) * i / n)); return o; };
        caraBloque(borde(-L, L, 192, (u) => [u, -WV]), haciaV(-1), true);
        caraBloque(borde(-L, L, 96, (u) => [u, WV]), haciaV(1), false);
        caraBloque(borde(-WV, WV, 60, (v) => [-L, v]), haciaU(-1), false);
        caraBloque(borde(-WV, WV, 60, (v) => [L, v]), haciaU(1), false);
        quad(cortes, [[-L - 0.2, -WV - 0.2, 0], [L + 0.2, -WV - 0.2, 0], [L + 0.2, -WV - 0.2, 1.2], [-L - 0.2, -WV - 0.2, 1.2]], cAguaF.clone().multiplyScalar(0.55), haciaV(-1));

        // ================= lo que corre: pulsos sobre una línea (arriba) o sobre la cara del corte
        const DASH = [], dash = nueva();
        const pulsos = (pts, ancho, lev, tipo, vel, cara0, pozo) => {
          let s = 0;
          for (let k = 0; k + 1 < pts.length; k++) {
            const [ua, va, ha] = pts[k], [ub, vb, hb] = pts[k + 1], Lk = Math.hypot(ub - ua, vb - va, hb - ha), n = Math.max(1, Math.floor(Lk / 2.4));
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
              DASH.push({ i0, s: s + Lk * (q + 0.5) / n, vel, tipo, pozo: !!pozo });
            }
            s += Lk;
          }
        };
        // una tubería sobre durmientes: el tubo por la polilínea, sus codos, los apoyos y los pulsos encima
        const tuberia = (pts, rr, col, tipo, vel, apoyos) => {
          for (let k = 0; k + 1 < pts.length; k++) {
            const [ua, va, ha] = pts[k], [ub, vb, hb] = pts[k + 1];
            twu(tubos, ua, va, ha, ub, vb, hb, rr, 10, col, null);
            const Lk = Math.hypot(ub - ua, vb - va);
            if (apoyos && Lk > 1) for (let s = 3; s < Lk - 1; s += 9) { const f = s / Lk, u = ua + (ub - ua) * f, v = va + (vb - va) * f, h = ha + (hb - ha) * f, pu = -(vb - va) / Lk, pv = (ub - ua) / Lk;
              caja(solido, u - 0.3 - Math.abs(pu) * 0.6, u + 0.3 + Math.abs(pu) * 0.6, v - 0.3 - Math.abs(pv) * 0.6, v + 0.3 + Math.abs(pv) * 0.6, H(u, v) - 0.2, h - rr, cConcretoO, cConcreto); }
          }
          for (let k = 1; k + 1 < pts.length; k++) { const [u, v, h] = pts[k]; cil(tubos, u, v, h - rr * 1.1, h + rr * 1.1, rr * 1.12, 10, col.clone().multiplyScalar(0.88), col); }
          pulsos(pts, rr * 0.55, rr + 0.06, tipo, vel, false);
        };

        // ================= los caminos de terracería (con rodadas y charcos de lodo)
        const camino = (u0, u1, v0, v1, cu, cv) => losa(suelo, u0, u1, v0, v1, cu, cv, () => ZR + 0.06, (u, v) => {
          const c = cTierra.clone().multiplyScalar(0.86 + 0.16 * ruido(u, v, 2.4, 6));
          return ruido(u, v, 7, 12) > 0.72 ? c.lerp(cLodo, 0.6) : c;
        });
        camino(-L, 226, VR - 3, VR + 3, 3, 1.5);
        for (let k = 0; k < 2; k++) { const v = VR + (k ? 1.6 : -1.6); losa(suelo, -L, 226, v - 0.25, v + 0.25, 6, 0.5, () => ZR + 0.08, (u) => cLodo.clone().multiplyScalar(0.82 + 0.1 * ruido(u, v, 3, 13))); }
        SL.forEach((s) => { const [ub, va, vb] = ramal(s); camino(ub - 2.5, ub + 2.5, Math.min(va, vb), Math.max(va, vb), 1.6, 3); });

        // ================= las plataformas: grava, bordo, cabezal, balancín o caja de inyección, lámpara
        const BAL = [];   // {viga, manivela, fi}
        const lampara = (u, v, z0, h) => { twu(equipo, u, v, z0, u, v, z0 + h, 0.12, 6, cMetalO, null); caja(equipo, u - 0.6, u + 0.3, v - 0.25, v + 0.25, z0 + h - 0.3, z0 + h, cMetal); luces.push([u - 0.2, v, z0 + h - 0.4, 0.75]); };
        const cabezal = (u, v) => {
          cil(equipo, u, v, ZP, ZP + 0.35, 0.9, 16, cConcretoO, cConcreto);                 // el contrapozo
          cil(equipo, u, v, ZP + 0.35, ZP + 0.65, 0.55, 16, cMetalO, cMetal);
          cil(equipo, u, v, ZP + 0.65, ZP + 1.9, 0.22, 12, cMetal, null);                    // el árbol
          for (const z of [ZP + 0.95, ZP + 1.5]) cil(equipo, u, v, z - 0.12, z + 0.12, 0.34, 12, cMetalO, cMetal);
          twu(equipo, u, v - 0.9, ZP + 1.2, u, v + 0.9, ZP + 1.2, 0.12, 8, cMetal, cMetalO);  // la cruz con sus válvulas
          for (const s of [-1, 1]) { twu(equipo, u, v + s * 0.55, ZP + 1.2, u, v + s * 0.55, ZP + 1.65, 0.04, 4, cMetalO, null); twu(equipo, u - 0.22, v + s * 0.55, ZP + 1.65, u + 0.22, v + s * 0.55, ZP + 1.65, 0.035, 4, cBombaO, null); }
          cil(equipo, u, v, ZP + 1.9, ZP + 2.05, 0.3, 12, cMetalO, cMetal);
          // la baranda de cuatro postes
          for (const [a, b] of [[-1.6, -1.6], [1.6, -1.6], [1.6, 1.6], [-1.6, 1.6]]) twu(equipo, u + a, v + b, ZP, u + a, v + b, ZP + 1.1, 0.06, 5, cBomba, null);
          for (const [a, b, c, d] of [[-1.6, -1.6, 1.6, -1.6], [1.6, -1.6, 1.6, 1.6], [-1.6, 1.6, -1.6, -1.6]]) twu(equipo, u + a, v + b, ZP + 1.05, u + c, v + d, ZP + 1.05, 0.05, 4, cBomba, null);
        };
        SL.forEach((s) => {
          const [u0, u1, v0, v1] = cajaPad(s), { u, v } = s;
          losa(suelo, u0, u1, v0, v1, 2.5, 2.5, () => ZP + 0.05, (a, b) => cGrava.clone().multiplyScalar(0.86 + 0.16 * ruido(a, b, 1.6, 8)));
          // el bordo de tierra alrededor, abierto donde entra el ramal
          const [ub] = ramal(s), lado = s.frente ? v1 : v0;
          for (const [a0, a1, b0, b1] of [[u0 - 1.2, u0, v0 - 1.2, v1 + 1.2], [u1, u1 + 1.2, v0 - 1.2, v1 + 1.2],
            [u0, u1, s.frente ? v0 - 1.2 : v1, s.frente ? v0 : v1 + 1.2], [u0, ub - 3, s.frente ? lado : lado - 1.2, s.frente ? lado + 1.2 : lado], [ub + 3, u1, s.frente ? lado : lado - 1.2, s.frente ? lado + 1.2 : lado]])
            caja(solido, a0, a1, b0, b1, ZP - 0.4, ZP + 0.55, cBordo);
          cabezal(u, v);
          lampara(u1 - 1.5, s.frente ? v0 + 1.5 : v1 - 1.5, ZP, 6.5);
          if (s.iny) {
            caja(equipo, u + 2.2, u + 4.4, v - 0.8, v + 0.8, ZP, ZP + 1.4, cBombaO, cBomba);       // la caja de medición
            twu(equipo, u + 2.2, v, ZP + 0.8, u + 0.3, v, ZP + 0.8, 0.1, 8, cTuboA, null);
            return;
          }
          if (!BOMBAS) return;
          // el balancín: patín, poste en A, caja de engranes, motor; la viga y la manivela giran aparte
          caja(equipo, u - 12.5, u + 0.4, v - 1.1, v + 1.1, ZP, ZP + 0.4, cBombaO, cBomba);
          const ZA = ZP + 5.6;
          for (const sv of [-1, 1]) { twu(equipo, u - 6.2, v + sv * 1.0, ZP + 0.4, u - 4, v + sv * 0.32, ZA, 0.13, 6, cBomba, null); twu(equipo, u - 2.0, v + sv * 1.0, ZP + 0.4, u - 4, v + sv * 0.32, ZA, 0.11, 6, cBombaO, null); }
          twu(equipo, u - 5.4, v - 0.8, ZP + 2.6, u - 2.8, v - 0.8, ZP + 2.6, 0.06, 4, cBombaO, null);
          caja(equipo, u - 4.4, u - 3.6, v - 0.45, v + 0.45, ZA - 0.3, ZA + 0.05, cMetalO);
          caja(equipo, u - 9.9, u - 8.1, v - 0.7, v + 0.7, ZP + 0.4, ZP + 2.0, cBomba, cBombaO);
          caja(equipo, u - 12.2, u - 10.6, v - 0.5, v + 0.5, ZP + 0.4, ZP + 1.3, cMetalO, cMetal);
          twu(equipo, u - 10.6, v, ZP + 0.85, u - 9.9, v, ZP + 1.2, 0.18, 6, cHueco, null);       // la banda del motor
          twu(equipo, u, v, ZP + 2.05, u, v, ZP + 3.1, 0.05, 5, cMetal, null);                    // la varilla pulida
          const ZC = ZP + 2.0;
          const viga = aparte((a) => {
            caja(a, u - 9.2, u + 0.1, v - 0.32, v + 0.32, ZA + 0.05, ZA + 0.75, cBomba, cBombaO);
            // la cabeza de caballo: un arco de cajas al frente
            for (let j = 0; j < 7; j++) { const g0 = -1.1 + 0.42 * j, g1 = g0 + 0.42, ang = (j - 3) * 0.17;
              caja(a, u - 0.1 + 0.7 * Math.cos(ang) - 0.25, u + 0.75 + 0.7 * Math.cos(ang) - 0.7, v - 0.38, v + 0.38, ZA + 0.4 + g0 * 1.35, ZA + 0.4 + g1 * 1.35, cBombaO, cBomba); }
            twu(a, u + 0.15, v, ZA - 1.1, u + 0.15, v, ZP + 3.1, 0.035, 4, cHueco, null);           // el cable
            caja(a, u - 9.4, u - 8.6, v - 0.8, v + 0.8, ZA - 0.2, ZA + 0.3, cMetalO);               // el balancín de cola
          }, u - 4, v, ZA + 0.2, 4);
          const manivela = aparte((a) => {
            for (const sv of [-1, 1]) {
              caja(a, u - 9.3, u - 8.7, v + sv * 0.85, v + sv * 1.05, ZC - 0.3, ZC + 1.4, cMetalO);
              caja(a, u - 9.9, u - 8.1, v + sv * 0.8, v + sv * 1.1, ZC + 0.8, ZC + 1.9, cBombaO, cBomba);     // el contrapeso
            }
            twu(a, u - 9, v - 1.2, ZC, u - 9, v + 1.2, ZC, 0.14, 8, cMetal, cMetalO);
          }, u - 9, v, ZC, 4);
          BAL.push({ viga, manivela, fi: TAU * hz(s.i, 40), w: 1.9 + 0.5 * hz(s.i, 41) });
        });

        // ================= la estación: tanques en su dique, piletas, caseta, torre, el múltiple
        losa(suelo, EST[0], EST[1], EST[2], EST[3], 3, 3, () => ZE + 0.05, (a, b) => cGrava.clone().multiplyScalar(0.84 + 0.16 * ruido(a, b, 2, 15)));
        const TQ = [[-205, 14], [-189, 14], [-205, 31], [-189, 31]];
        for (const [a0, a1, b0, b1] of [[-215, -179, 4, 5.2], [-215, -179, 40.8, 42], [-215, -213.8, 4, 42], [-180.2, -179, 4, 42]]) caja(solido, a0, a1, b0, b1, ZE, ZE + 1.3, cConcretoO, cConcreto);
        TQ.forEach(([u, v], k) => {
          const R = 6.2, h = 8 + (k % 2) * 0.6;
          cil(equipo, u, v, ZE, ZE + 0.3, R + 0.4, 24, cConcretoO, cConcreto);
          cil(equipo, u, v, ZE + 0.3, ZE + h, R, 28, cTanque, null);
          for (let z = ZE + 2.2; z < ZE + h - 0.5; z += 2.2) cil(equipo, u, v, z - 0.08, z + 0.08, R + 0.05, 28, cTanqueO, null);
          cil(equipo, u, v, ZE + h, ZE + h + 0.9, R, 28, cTanqueO, cTanque, 1.2);   // el techo cónico
          cil(equipo, u, v, ZE + h + 0.9, ZE + h + 1.2, 0.6, 10, cMetalO, cMetal);
          // la escalera y su baranda arriba
          for (const sv of [-0.4, 0.4]) twu(equipo, u + R + 0.3, v + sv, ZE + 0.3, u + R + 0.3, v + sv, ZE + h + 1.1, 0.05, 4, cMetal, null);
          for (let z = ZE + 0.8; z < ZE + h; z += 0.6) twu(equipo, u + R + 0.3, v - 0.4, z, u + R + 0.3, v + 0.4, z, 0.03, 3, cMetal, null);
          luces.push([u + R + 0.5, v, ZE + h + 0.8, 0.45]);
        });
        // las piletas: fosas con su agua oscura y su borde de concreto (genéricas)
        for (const [a0, a1, b0, b1] of [[-215, -196, 52, 72], [-190, -171, 52, 72]]) {
          caja(solido, a0 - 1, a1 + 1, b0 - 1, b1 + 1, ZE, ZE + 0.7, cConcretoO, cConcreto);
          quad(agua, [[a0, b0, ZE + 0.45], [a1, b0, ZE + 0.45], [a1, b1, ZE + 0.45], [a0, b1, ZE + 0.45]], cPileta, [0, 1, 0]);
        }
        // la caseta: muros, zócalo, ventanas, puerta, techo con alero
        { const u0 = -166, u1 = -150, v0 = 20, v1 = 30, z1 = ZE + 3.2;
          caja(solido, u0, u1, v0, v1, ZE, ZE + 0.4, cConcretoO);
          caja(solido, u0 + 0.1, u1 - 0.1, v0 + 0.1, v1 - 0.1, ZE + 0.4, z1, cMuro);
          for (let uu = u0 + 1.5; uu < u1 - 2; uu += 3.4) quad(vid, [[uu, v0 - 0.02, ZE + 1.4], [uu + 2, v0 - 0.02, ZE + 1.4], [uu + 2, v0 - 0.02, ZE + 2.6], [uu, v0 - 0.02, ZE + 2.6]], cVidrio, haciaV(-1));
          for (let vv = v0 + 1.5; vv < v1 - 2; vv += 3.4) quad(vid, [[u1 + 0.02, vv, ZE + 1.4], [u1 + 0.02, vv + 2, ZE + 1.4], [u1 + 0.02, vv + 2, ZE + 2.6], [u1 + 0.02, vv, ZE + 2.6]], cVidrio, haciaU(1));
          quad(solido, [[u0 - 0.02, 23.5, ZE + 0.4], [u0 - 0.02, 25, ZE + 0.4], [u0 - 0.02, 25, ZE + 2.5], [u0 - 0.02, 23.5, ZE + 2.5]], cTronco, haciaU(-1));
          caja(solido, u0 - 0.8, u1 + 0.8, v0 - 0.8, v1 + 0.8, z1, z1 + 0.25, cTecho);
          luces.push([u1 + 0.6, v0 - 0.6, ZE + 2.9, 0.6]);
          caja(equipo, u1 + 1, u1 + 2.6, v1 - 3, v1 - 1, ZE, ZE + 1.6, cMetalO, cMetal);   // un generador genérico
        }
        // la torre: celosía de tres patas con baliza
        { const u = -146, v = 44, hT = 30, n = 10;
          const pata = (k, z) => { const a = TAU * k / 3 + 0.3, rr = 1.6 * (1 - 0.7 * z / hT); return [u + rr * Math.cos(a), v + rr * Math.sin(a), ZE + z]; };
          caja(solido, u - 2.4, u + 2.4, v - 2.4, v + 2.4, ZE, ZE + 0.4, cConcreto);
          for (let k = 0; k < 3; k++) {
            const A = pata(k, 0.4), B = pata(k, hT); twu(equipo, A[0], A[1], A[2], B[0], B[1], B[2], 0.1, 5, cMetal, null);
            for (let j = 0; j < n; j++) { const z0 = 0.4 + (hT - 0.4) * j / n, z1 = 0.4 + (hT - 0.4) * (j + 1) / n, P = pata(k, z0), Q = pata((k + 1) % 3, z1), R2 = pata((k + 1) % 3, z0);
              twu(equipo, P[0], P[1], P[2], Q[0], Q[1], Q[2], 0.04, 3, cMetalO, null); twu(equipo, P[0], P[1], P[2], R2[0], R2[1], R2[2], 0.04, 3, cMetalO, null); }
          }
          cil(equipo, u, v, ZE + hT, ZE + hT + 0.6, 0.3, 8, cMetalO, cMetal);
          luces.push([u, v, ZE + hT + 0.9, 0.95]);
        }
        lampara(-142, 0.5, ZE, 7); lampara(-219, 0.5, ZE, 7); lampara(-219, 78, ZE, 7);
        // el múltiple donde llegan las troncales
        caja(equipo, -160, -142, 5, 8, ZE, ZE + 0.5, cConcretoO, cConcreto);
        twu(equipo, -159, 6.5, ZE + 1.2, -143, 6.5, ZE + 1.2, 0.35, 10, cTubo, cMetal);
        for (let uu = -157; uu <= -144; uu += 3.2) cil(equipo, uu, 6.5, ZE + 1.5, ZE + 2.0, 0.22, 8, cMetalO, cMetal);
        // las alcantarillas donde las líneas cruzan el camino
        for (const uu of [-154, -158]) caja(solido, uu - 1.2, uu + 1.2, VR - 3.4, VR + 3.4, ZR - 0.2, ZR + 0.3, cConcretoO, cConcreto);

        // ================= las líneas: de cada plataforma a su troncal, las troncales a la estación, la salida
        const ZT = ZR + 0.75, ZI = ZR + 1.25;
        const frP = SL.filter((s) => s.frente && !s.iny), atP = SL.filter((s) => !s.frente && !s.iny);
        const frI = SL.filter((s) => s.frente && s.iny), atI = SL.filter((s) => !s.frente && s.iny);
        const maxU = (l, d) => (l.length ? Math.max(...l.map((s) => s.u + 1.5)) : d);
        SL.forEach((s) => {
          const uf = s.u + 1.5, vt = s.iny ? (s.frente ? -27 : -3) : (s.frente ? -23 : -7), z = s.iny ? ZI : ZT;
          const pts = [[s.u + 0.4, s.v, ZP + 0.8], [uf, s.v, ZP + 0.8], [uf, s.v + (s.frente ? 1 : -1) * 2, z], [uf, vt, z]];
          if (s.iny) tuberia(pts.slice().reverse(), 0.22, cTuboA, "agua", 7, true);
          else tuberia(pts, 0.28, cTubo, "crudo", 6, true);
        });
        if (frP.length) tuberia([[maxU(frP, -150), -23, ZT], [-154, -23, ZT], [-154, 5, ZE + 1.2], [-152, 6.5, ZE + 1.2]], 0.4, cTubo, "crudo", 6, true);
        if (atP.length) tuberia([[maxU(atP, -150), -7, ZT], [-146, -7, ZT], [-146, 5, ZE + 1.2], [-145, 6.5, ZE + 1.2]], 0.4, cTubo, "crudo", 6, true);
        if (frI.length) tuberia([[-158, 6.5, ZE + 1.2], [-158, -27, ZI], [maxU(frI, -150), -27, ZI]], 0.24, cTuboA, "agua", 7, true);
        if (atI.length) tuberia([[-139, 6.5, ZE + 1.2], [-139, -3, ZI], [maxU(atI, -139), -3, ZI]], 0.24, cTuboA, "agua", 7, true);
        // del múltiple a los tanques y de los tanques a la salida, por el borde del bloque
        tuberia([[-152, 6.5, ZE + 1.2], [-176, 6.5, ZE + 1.2], [-176, 22.5, ZE + 1.6], [-182.5, 22.5, ZE + 1.6]], 0.4, cTubo, "crudo", 6, false);
        tuberia([[-211.5, 22.5, ZE + 1.6], [-217, 22.5, ZE + 1.6], [-217, 24, ZE + 1.4], [-L + 0.3, 24, ZE + 1.4]], 0.5, cTubo, "crudo", 6, true);
        caja(solido, -L - 0.1, -L + 2.5, 22, 26, ZE - 0.5, ZE + 0.4, cConcretoO, cConcreto);

        // ================= la selva: árboles en tres alturas (algunos emergentes), sin especie
        const libre = (u, v) => {
          if (Math.abs(v - VR) < 7) return false;
          if (cdist(u, v, EST[0] - 3, EST[1] + 3, EST[2] - 3, EST[3] + 3) < 2) return false;
          if (enHum(u, v, 0.85)) return false;
          if (v > -30 && v < 9) return false;                      // las troncales y la línea de agua
          if (u < -L + 4 && Math.abs(v - 24) < 5) return false;
          for (const s of SL) {
            const [u0, u1, v0, v1] = cajaPad(s); if (cdist(u, v, u0, u1, v0, v1) < 5) return false;
            const [ub, va, vb] = ramal(s); if (cdist(u, v, ub - 5, ub + 4.5, Math.min(va, vb), Math.max(va, vb)) < 2) return false;
          }
          return Math.abs(u) < L - 2.5 && Math.abs(v) < WV - 2.5;
        };
        let nt = 0;
        for (let i = 0; i < 3600 && nt < 1350; i++) {
          const u = -L + 2 * L * hz(i, 60), v = -WV + 2 * WV * hz(i, 61);
          if (!libre(u, v)) continue;
          nt++;
          const em = hz(i, 65) < 0.06, sub = !em && hz(i, 65) < 0.35;
          const ht = em ? 17 + 6 * hz(i, 66) : sub ? 3 + 2.5 * hz(i, 66) : 8 + 5 * hz(i, 66);
          const rc = em ? 6 + 2 * hz(i, 67) : sub ? 2 + 1 * hz(i, 67) : 3.4 + 1.8 * hz(i, 67), h = H(u, v);
          const col = (hz(i, 69) < 0.5 ? cSelva : cSelva2).clone().multiplyScalar(0.78 + 0.34 * hz(i, 70));
          twu(plantas, u, v, h - 0.3, u, v, h + ht, em ? 0.55 : 0.28, em ? 6 : 4, cTronco, null);
          gema(plantas, E(u, v, h + ht + rc * 0.25), rc * M, rc * (em ? 0.45 : 0.7) * M, rc * M, hz(i, 68) * TAU, col, em);
          if (em || (!sub && hz(i, 74) < 0.5)) gema(plantas, E(u + 0.4 * rc * (hz(i, 71) - 0.5), v + 0.4 * rc * (hz(i, 72) - 0.5), h + ht - rc * 0.25), rc * 0.85 * M, rc * 0.55 * M, rc * 0.85 * M, hz(i, 73) * TAU, col.clone().multiplyScalar(0.85), false);
        }

        // ================= el FALDÓN (`faldon_m`): selva baja y humedales al pie del bloque, sobre el suelo del mundo
        // (tapa el suelo de la receta alrededor: el primer plano es selva, no potrero). Borde de afuera irregular.
        const F0 = clamp(+p.faldon_m || 0, 0, 600), CF = F0 <= 240 ? 6 : F0 <= 420 ? 10 : 15, F = Math.round(F0 / CF) * CF;
        if (F > 0) {
          const fal = nueva(), nu = Math.round((2 * L + 2 * F) / CF), nv = Math.round((2 * WV + 2 * F) / CF);
          const G = (u, v, h) => { const [x, y] = W(u, v); return [x, (ctx.suelo ? ctx.suelo(x, y) : ctx.altura(x, y)) + h * M, -y]; };
          const fuera = (u, v) => cdist(u, v, -L, L, -WV, WV);
          const alcance = (u, v) => F * (0.74 + 0.26 * ruido(u, v, 70, 80));
          // los humedales del faldón: charcas repartidas en el anillo (lugar fijo por la semilla)
          const HF = [];
          for (let i = 0; i < 60 && HF.length < Math.round(3 + F / 45); i++) {
            const u = -L - F + (2 * L + 2 * F) * hz(i, 81), v = -WV - F + (2 * WV + 2 * F) * hz(i, 82), r = 9 + 0.09 * F * hz(i, 83), d = fuera(u, v);
            if (d > r + 10 && d < alcance(u, v) - r - 6 && HF.every(([a, b, rr]) => Math.hypot(u - a, v - b) > rr + r + 12)) HF.push([u, v, r]);
          }
          const humF = (u, v) => { let m = 0; for (const [a, b, rr] of HF) m = Math.max(m, 1 - liso(0.7, 1.25, Math.hypot(u - a, v - b) / rr)); return m; };
          const q0 = fal.pos.length / 3;
          for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
            const u = -L - F + CF * i, v = -WV - F + CF * j, hm = humF(u, v);
            // afuera del alcance el faldón se hunde bajo el suelo del mundo: el borde sale curvo, no en escalones
            const sale = liso(0, 2.5 * CF, fuera(u, v) - alcance(u, v));
            const h = 0.45 + 0.35 * ruido(u, v, 23, 84) - 0.5 * hm - 2.2 * sale, Q = G(u, v, h);
            const c = cSuelo0.clone().lerp(cSuelo1, ruido(u, v, 19, 85)).multiplyScalar(0.8).lerp(cSelva2, 0.35 + 0.2 * ruido(u, v, 11, 117)).lerp(cHumSuelo, 0.75 * hm).multiplyScalar(0.84 + 0.18 * ruido(u, v, 5, 86));
            const l = sombra(0.05 * (ruido(u, v, 9, 87) - 0.5), 1, 0.05 * (ruido(u, v, 9, 88) - 0.5));
            fal.pos.push(Q[0], Q[1], Q[2]); fal.col.push(c.r * l, c.g * l, c.b * l);
          }
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
            const uc = -L - F + CF * (i + 0.5), vc = -WV - F + CF * (j + 0.5), d = fuera(uc, vc);
            if (d <= 0 || d > alcance(uc, vc) + 3 * CF) continue;
            const a = q0 + i * (nv + 1) + j, b = a + nv + 1; fal.idx.push(a, b, b + 1, a, b + 1, a + 1);
          }
          // el agua de las charcas y su carrizo
          HF.forEach(([hu, hv, hr], k) => {
            const n = 24, Cc = G(hu, hv, 0.42), q = agua.pos.length / 3, l = sombra(0, 1, 0);
            agua.pos.push(Cc[0], Cc[1], Cc[2]); agua.col.push(cAguaHum.r * l, cAguaHum.g * l, cAguaHum.b * l);
            for (let i = 0; i < n; i++) {
              const a = TAU * i / n, rr = hr * (0.7 + 0.13 * Math.sin(3 * a + k) + 0.06 * Math.sin(5 * a + 2 * k)), P = G(hu + rr * Math.cos(a), hv + rr * Math.sin(a), 0.42), c = cAguaHum.clone().multiplyScalar(0.9);
              agua.pos.push(P[0], P[1], P[2]); agua.col.push(c.r * l, c.g * l, c.b * l);
            }
            for (let i = 0; i < n; i++) agua.idx.push(q, q + 1 + i, q + 1 + ((i + 1) % n));
            for (let i = 0; i < 16; i++) {
              const a = TAU * hz(k * 40 + i, 89), rr = hr * (0.78 + 0.14 * hz(k * 40 + i, 90)), u = hu + rr * Math.cos(a), v = hv + rr * Math.sin(a);
              for (let j = 0; j < 3; j++) { const du = (hz(i * 3 + j, 91 + k) - 0.5) * 0.9, dv = (hz(i * 3 + j, 92 + k) - 0.5) * 0.9, A = G(u + du, v + dv, 0.3), B = G(u + du * 1.8, v + dv * 1.8, 1.9 + 0.9 * hz(i + j, 93));
                tubo(plantas, A, B, 0.07 * M, 3, cCarriz, null); }
            }
          });
          // la selva baja: árboles de 4–11 m, algunos emergentes; nada pegado a la cara del bloque ni en el agua
          const area = (2 * L + 2 * F) * (2 * WV + 2 * F) - 4 * L * WV, NTF = Math.min(2600, Math.round(area / 300));
          let nf = 0;
          for (let i = 0; i < NTF * 3 && nf < NTF; i++) {
            const u = -L - F + (2 * L + 2 * F) * hz(i, 94), v = -WV - F + (2 * WV + 2 * F) * hz(i, 95), d = fuera(u, v);
            if (d < 7 || d > alcance(u, v) - 3 || humF(u, v) > 0.15) continue;
            nf++;
            const em = hz(i, 96) < 0.04, bajo = !em && hz(i, 96) < 0.4;
            const ht = em ? 13 + 5 * hz(i, 97) : bajo ? 2.5 + 2 * hz(i, 97) : 5 + 5 * hz(i, 97), rc = em ? 5 + 1.6 * hz(i, 98) : bajo ? 1.8 + 1 * hz(i, 98) : 3 + 1.6 * hz(i, 98);
            const col = (hz(i, 99) < 0.5 ? cSelva : cSelva2).clone().multiplyScalar(0.76 + 0.34 * hz(i, 110) - 0.1 * liso(0, F, d) * hz(i, 111));
            tubo(plantas, G(u, v, 0.1), G(u, v, ht), (em ? 0.45 : 0.24) * M, em ? 5 : 3, cTronco, null);
            gema(plantas, G(u, v, ht + rc * 0.25), rc * M, rc * (em ? 0.45 : 0.68) * M, rc * M, hz(i, 112) * TAU, col, em);
            if (em || hz(i, 113) < 0.3) gema(plantas, G(u + 0.4 * rc * (hz(i, 114) - 0.5), v + 0.4 * rc * (hz(i, 115) - 0.5), ht - rc * 0.2), rc * 0.85 * M, rc * 0.5 * M, rc * 0.85 * M, hz(i, 116) * TAU, col.clone().multiplyScalar(0.86), false);
          }
          poner(fal, { desfase: 2 }, 2);
        }

        // ================= el corte: los pozos y el yacimiento que se mueve
        let mHuecos = null;
        if (CORTE) {
          const huecos = nueva();
          const pozoPts = (s) => {
            const top = H(s.u, -WV), c = capas(s.u, -WV, D, ph), zt = s.iny ? c.y0 + 0.25 * (c.y1 - c.y0) : c.y0 + 0.65 * (c.y1 - c.y0), o = [];
            for (let f = 0; f <= 1.001; f += 0.125) o.push([s.u + 3 * Math.sin(f * 2.2 + s.i) * f, -WV, top + (zt - top) * f]);
            return o;
          };
          SL.forEach((s) => {
            const pts = pozoPts(s);
            for (let k = 0; k + 1 < pts.length; k++) {
              const [ua, , za] = pts[k], [ub, , zb] = pts[k + 1], l = Math.hypot(ub - ua, zb - za) || 1, nu = -(zb - za) / l, nz = (ub - ua) / l;
              cara(equipo, [E(ua - nu * 1.4, -WV - 0.15, za - nz * 1.4), E(ub - nu * 1.4, -WV - 0.15, zb - nz * 1.4), E(ub + nu * 1.4, -WV - 0.15, zb + nz * 1.4), E(ua + nu * 1.4, -WV - 0.15, za + nz * 1.4)], cConcreto, haciaV(-1));
              cara(huecos, [E(ua - nu * 0.75, -WV - 0.25, za - nz * 0.75), E(ub - nu * 0.75, -WV - 0.25, zb - nz * 0.75), E(ub + nu * 0.75, -WV - 0.25, zb + nz * 0.75), E(ua + nu * 0.75, -WV - 0.25, za + nz * 0.75)], cHueco, haciaV(-1));
            }
            pulsos(s.iny ? pts : pts.slice().reverse(), 0.45, 0, s.iny ? "agua" : "crudo", s.iny ? 7 : 8, true, true);
          });
          // el fluido del yacimiento: corre despacio desde las puntas (donde están los inyectores) hacia los productores
          for (let j = 0; j < 2; j++) for (const lado of [-1, 1]) {
            const pts = [];
            for (let u = lado < 0 ? -L + 8 : L - 8; lado < 0 ? u <= 40 : u >= 40; u += -lado * 10) {
              const c = capas(u, -WV, D, ph), f = 0.35 + 0.3 * j; pts.push([u, -WV, c.y0 + (c.y1 - c.y0) * f + 1.2 * Math.sin(u / 17 + j * 2 + ph)]); }
            pulsos(pts, 0.55, 0, "yac", 2.0 + 0.4 * j, true, false);
          }
          mHuecos = poner(huecos, {}, 4);
        }

        // ================= la LADERA que tapa la cara del corte: solo si un evento escribe la fase «abrir»
        // `cara_cerrada`: «capas» (de siempre desde el 2026-12-09) = la tapa ya enseña el contorno de las capas, veladas y
        // sin los pozos, con la tierra y la selva arriba hasta el borde; «lisa» = una tierra pareja (la de antes).
        let lamina = null;
        if (CORTE) {
          const LISA = p.cara_cerrada === "lisa";
          const pos = [], aU = [], aZ = [], aC = [], idx = [], n = Math.round(2 * L / 4);
          const cT = cSueloC.clone().multiplyScalar(noche ? 0.8 : 0.85), cT2 = cT.clone().lerp(tonos.verde, 0.5).multiplyScalar(1.08);
          // de noche la tapa baja como la cara que tapa (el shader propio no recibe la hora del núcleo)
          const kN = noche ? 0.5 : 1, vela = (c) => c.clone().lerp(cT, 0.3).multiplyScalar(0.86 * kN);
          const cTn = cT.clone().multiplyScalar(kN), cT2n = cT2.clone().multiplyScalar(kN);
          const cLinea = cHueco.clone().lerp(cSello, 0.4).multiplyScalar(noche ? 0.7 : 0.9);
          const vert = (u, v, z, zn, c) => { const q = E(u, v, z); pos.push(q[0], q[1], q[2]); aU.push(u); aZ.push(zn); aC.push(c.r, c.g, c.b); return pos.length / 3 - 1; };
          const tira = (z0f, z1f, v, cf, zn0, zn1, cf1) => {
            const cg = cf1 || cf;
            for (let j = 0; j < n; j++) {
              const ua = -L + 2 * L * j / n, ub = -L + 2 * L * (j + 1) / n;
              const a = vert(ua, v, z0f(ua), zn0, cf(ua)), b = vert(ub, v, z0f(ub), zn0, cf(ub)), c = vert(ub, v, z1f(ub), zn1, cg(ub)), d = vert(ua, v, z1f(ua), zn1, cg(ua));
              idx.push(a, b, c, a, c, d);
            }
          };
          if (LISA) {
            const top = (u) => H(u, -WV) + 0.15, z85 = (u) => -0.2 + 0.85 * (top(u) + 0.2);
            tira(() => -0.2, z85, -WV - 1.2, () => cT, 0, 0.85);
            tira(z85, top, -WV - 1.2, () => cT, 0.85, 1, () => cT2);
          } else {
            // las bandas: las mismas de la cara (limites), veladas; la de arriba, tierra con su borde verde
            const Z = (k) => (u) => (k < 0 ? -0.2 : k >= 6 ? H(u, -WV) + 0.15 : limites(u, -WV).z[k]);
            const bandas = [cAguaF, cYac, cSello, cCaliza, cArcilla].map(vela);
            for (let k = 0; k < 5; k++) tira(k ? Z(k) : Z(-1), Z(k + 1), -WV - 1.2, (u) => bandas[k].clone().multiplyScalar(0.95 + 0.07 * ruido(u, k * 13, 25, 120 + k)), 0, 0);
            tira(Z(5), (u) => H(u, -WV) - 1.5, -WV - 1.2, () => cTn, 0.5, 0.86);
            tira((u) => H(u, -WV) - 1.5, Z(6), -WV - 1.2, () => cT2n, 0.86, 1);
            // el contorno: una raya oscura en cada límite de capa, apenas delante
            for (let k = 1; k <= 5; k++) tira((u) => Z(k)(u) - 0.45, (u) => Z(k)(u) + 0.45, -WV - 1.35, () => cLinea, 0.5, 0.5);
          }
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
          g.setAttribute("aU", new THREE.Float32BufferAttribute(aU, 1));
          g.setAttribute("aZ", new THREE.Float32BufferAttribute(aZ, 1));
          g.setAttribute("aC", new THREE.Float32BufferAttribute(aC, 3));
          g.setIndex(idx);
          const cCanto = C("acento").lerp(C("costa"), 0.4).multiplyScalar(noche ? 1.3 : 1.1);
          const mat = new THREE.ShaderMaterial({
            uniforms: { cE: { value: cCanto }, uOff: { value: 0 }, uL: { value: L }, uDir: { value: new THREE.Vector3(ux * M, 0, -uy * M) } },
            side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -16,
            vertexShader: "uniform float uOff; uniform vec3 uDir; attribute float aU, aZ; attribute vec3 aC; varying float vU, vZ; varying vec3 vC; void main(){ vU = aU + uOff; vZ = aZ; vC = aC; gl_Position = projectionMatrix * modelViewMatrix * vec4(position + uDir * uOff, 1.0); }",
            fragmentShader: SRGB + "uniform vec3 cE; uniform float uOff, uL; varying float vU, vZ; varying vec3 vC; void main(){ if (vU > uL + 0.5) discard;" +
              " float veta = 0.5 + 0.5 * sin(vZ * 38.0 + sin(vU * 0.07) * 2.0); vec3 c = vC * (0.92 + 0.08 * veta);" +
              " float e = (1.0 - smoothstep(0.0, 2.2, vU - uOff + uL)) * step(0.001, uOff); c = mix(c, cE, 0.85 * e);" +
              " gl_FragColor = vec4(srgb(c), 1.0); }" });
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 6; m.visible = false; scene.add(m);
          lamina = { m, mat };
        }

        // ================= el camión cisterna genérico (cabina, tanque, llantas), sin rótulo
        let camion = null;
        if (p.camion !== false) {
          const a = nueva(), u = 0, v = VR, z = ZR + 0.1;
          caja(a, u - 4.6, u + 4.4, v - 1.15, v + 1.15, z + 0.9, z + 1.25, cLlanta, cMetalO);                 // el chasís
          caja(a, u + 2.6, u + 4.6, v - 1.2, v + 1.2, z + 1.25, z + 3.3, cCab, cCab);                         // la cabina
          quad(a, [[u + 4.62, v - 1.0, z + 2.3], [u + 4.62, v + 1.0, z + 2.3], [u + 4.62, v + 1.0, z + 3.1], [u + 4.62, v - 1.0, z + 3.1]], cVidrio, haciaU(1));
          caja(a, u + 4.5, u + 4.8, v - 1.1, v + 1.1, z + 1.0, z + 1.6, cMetalO);                              // la defensa
          twu(a, u - 4.3, v, z + 2.35, u + 2.3, v, z + 2.35, 1.1, 16, cCist, cCist.clone().multiplyScalar(0.85));   // el tanque
          for (const uu of [-3.4, -1.0, 1.4]) twu(a, uu, v, z + 2.35, uu + 0.15, v, z + 2.35, 1.16, 16, cMetalO, null);
          twu(a, -1.0, v, z + 3.4, -1.0, v, z + 3.6, 0.35, 10, cMetalO, cMetal);
          for (const uu of [-3.3, -2.1, 3.4]) for (const sv of [-1, 1]) twu(a, uu, v + sv * 0.95, z + 0.5, uu, v + sv * 1.3, z + 0.5, 0.5, 12, cLlanta, cLlanta.clone().multiplyScalar(1.3));
          const P0 = E(u, v, z);
          for (let i = 0; i < a.pos.length; i += 3) { a.pos[i] -= P0[0]; a.pos[i + 1] -= P0[1]; a.pos[i + 2] -= P0[2]; }
          const m = new THREE.Mesh(malla.geometria(a), malla.material({})); m.frustumCulled = false; m.renderOrder = 4; scene.add(m); mats.push(m.material);
          camion = { m, z };
        }

        poner(suelo, { desfase: 2 }, 2);
        poner(agua, { desfase: 3 }, 3);
        poner(cortes, { desfase: 1 }, 3);
        poner(solido, { desfase: 1 }, 3);
        poner(equipo, {}, 4);
        poner(tubos, {}, 4);
        poner(plantas, {}, 3);
        const mVid = poner(vid, { desfase: 3 }, 4);
        const gDash = malla.geometria(dash), matDash = malla.material({ desfase: 5 });
        const mDash = new THREE.Mesh(gDash, matDash); mDash.frustumCulled = false; mDash.renderOrder = 5; scene.add(mDash); mats.push(matDash);
        const colDash = gDash.attributes.color.array, lTop = sombra(0, 1, 0);
        const FLUJO = { crudo: cFCrudo, agua: cFAgua, yac: cFYac };
        const FONDO = { crudo: cTubo.clone().multiplyScalar(lTop), agua: cTuboA.clone().multiplyScalar(lTop), yac: cYac.clone().multiplyScalar(0.9) };
        const FONDOP = { crudo: cHueco.clone().lerp(cYac, 0.4), agua: cHueco.clone().lerp(tonos.agua, 0.3), yac: cYac.clone() };
        const GRIS = cConcretoO.clone().multiplyScalar(0.8);

        // operarios genéricos: dos hablando junto a la caseta; los demás caminan por la orilla del camino
        const NP = clamp(p.personas | 0, 0, 6);
        const camisas = [tonos.secundario.clone(), tonos.medio.clone(), C("costa").multiplyScalar(0.85), C("tierra_alta").multiplyScalar(0.8)];
        const GENTE = []; for (let i = 0; i < NP; i++) GENTE.push({ f0: hz(i, 100), vel: 1.0 + 0.4 * hz(i, 101), lado: i % 2 ? 1 : -1 });
        const flP = NP ? ctx.flota("persona", NP, { tamano: K * 1.4, lev: 0, orden: 6, semilla: p.semilla % 991, color: (i) => camisas[(i + p.semilla) % camisas.length],
          pose: (i) => (i < 2 ? "hablar" : "caminar") }) : null;

        // las luces: puntos y, de noche, su charco; los faros del camión aparte (se mueven)
        const NL = luces.length, gP = new THREE.BufferGeometry(), posP = new Float32Array((NL + 2) * 3), aP = new Float32Array((NL + 2) * 2);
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

        const pub = MAQ.CAMPOPETROLERO.piezas[p.id] = { ranuras: SL, W, k: () => 1 };
        return { id: p.id, K, M, ux, uy, W, E, mats, vidrio: mVid ? mVid.material : null, BV: noche ? 1.7 : 1.0, mHuecos,
          DASH, colDash, gDash, FLUJO, FONDO, FONDOP, GRIS, BAL, ejeV, camion, flP, GENTE, matP, posP, aP, NL, gP, lamina, noche, pub };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.3 * kb;
        if (s.vidrio && s.vidrio.uniforms && s.vidrio.uniforms.uBrillo) s.vidrio.uniforms.uBrillo.value = s.BV * (1 + 0.2 * kb);
        // las fases («la fase manda»): sin evento, el campo opera y se inyecta
        const op = ctx.faseEscrita(s.id, "operar") ? clamp(ctx.fase(s.id, "operar"), 0, 1) : 1;
        const iy = ctx.faseEscrita(s.id, "inyectar") ? clamp(ctx.fase(s.id, "inyectar"), 0, 1) : op;
        const par = clamp(ctx.fase(s.id, "parar"), 0, 1), sel = clamp(ctx.fase(s.id, "sellar"), 0, 1);
        const kOp = op * (1 - par) * (1 - sel), kIy = iy * (1 - par) * (1 - sel), kQuieto = Math.max(par, sel, 1 - op);
        s.pub.k = () => kOp;
        if (s.lamina) {
          const tapa = ctx.faseEscrita(s.id, "abrir"), ka = tapa ? clamp(ctx.fase(s.id, "abrir"), 0, 1) : 1;
          s.lamina.m.visible = tapa && ka < 0.999;
          s.lamina.mat.uniforms.uOff.value = 2 * 240 * ctx.suave(0, 1, ka);
        }
        if (s.mHuecos && s.mHuecos.material.uniforms && s.mHuecos.material.uniforms.uBrillo) s.mHuecos.material.uniforms.uBrillo.value = 1 + 1.4 * sel;
        // los balancines: la manivela gira y la viga cabecea; al parar, la manivela se queda (sin saltos: un círculo que se encoge)
        for (const B of s.BAL) {
          const th = B.w * t + B.fi, k = kOp, tc = Math.atan2(k * Math.sin(th), k * Math.cos(th) + (1 - k));
          if (B.manivela) B.manivela.quaternion.setFromAxisAngle(s.ejeV, -tc);
          if (B.viga) B.viga.quaternion.setFromAxisAngle(s.ejeV, 0.3 * Math.sin(tc));
        }
        for (const D of s.DASH) {
          const lam = D.tipo === "yac" ? 16 : 9, kk = D.tipo === "agua" ? kIy : kOp;
          const f = (((D.s / lam - t * D.vel / lam) % 1) + 1) % 1, a = (D.pozo ? 0.1 : 0.2) + 0.8 * Math.pow(0.5 + 0.5 * Math.cos(2 * Math.PI * f), 3) * kk;
          let c0 = D.pozo ? s.FONDOP[D.tipo] : s.FONDO[D.tipo];
          if (D.pozo && sel > 0) c0 = c0.clone().lerp(s.GRIS, sel);
          const c1 = s.FLUJO[D.tipo], ae = a * (D.pozo ? 1 - sel : 1), rr = c0.r + (c1.r - c0.r) * ae, gg = c0.g + (c1.g - c0.g) * ae, bb = c0.b + (c1.b - c0.b) * ae;
          for (let j = 0; j < 4; j++) { const o = (D.i0 + j) * 3; s.colDash[o] = rr; s.colDash[o + 1] = gg; s.colDash[o + 2] = bb; }
        }
        s.gDash.attributes.color.needsUpdate = true;
        // el camión: va y viene por el camino con paradas; al parar el campo, se estaciona junto a la estación
        if (s.camion) {
          const U0 = -132, U1 = 214, Lr = U1 - U0, vel = 7, P = 2 * (Lr / vel + 6), f = ((t + 9) % P + P) % P;
          let x, dir;
          const ida = Lr / vel, alto1 = 6;
          if (f < ida) { x = U0 + Lr * ctx.suave(0, 1, f / ida); dir = 1; }
          else if (f < ida + alto1) { x = U1; dir = 1; }
          else if (f < 2 * ida + alto1) { x = U1 - Lr * ctx.suave(0, 1, (f - ida - alto1) / ida); dir = -1; }
          else { x = U0; dir = -1; }
          const xs = -134, ue = x + (xs - x) * ctx.suave(0, 1, kQuieto), de = kQuieto > 0.5 ? -1 : dir, ve = -15 - 1.6 * de;
          const P0 = s.E(ue, ve, s.camion.z);
          s.camion.m.position.set(P0[0], P0[1], P0[2]);
          s.camion.m.rotation.y = de < 0 ? Math.PI : 0;
          const enc = s.noche && kQuieto < 0.5 ? 0.9 : 0;
          for (let j = 0; j < 2; j++) { const F = s.E(ue + de * 4.85, ve + (j ? 0.75 : -0.75) * de, s.camion.z + 1.3); s.posP.set(F, (s.NL + j) * 3); s.aP[(s.NL + j) * 2] = enc; s.aP[(s.NL + j) * 2 + 1] = 1.6; }
          s.gP.attributes.position.needsUpdate = true; s.gP.attributes.aK.needsUpdate = true;
        }
        if (s.flP) {
          const Lr = 330, u0 = -128;
          s.GENTE.forEach((g, i) => {
            if (i < 2) { const [px, py] = s.W(-156 + i * 1.3, 17.5 - i * 0.3), [qx, qy] = s.W(-156 + (1 - i) * 1.3, 17.2 + i * 0.3); s.flP.poner(i, px, py, qx - px, qy - py, 1, 0, 0); return; }
            let x = ((g.f0 * 2 * Lr + t * g.vel) % (2 * Lr) + 2 * Lr) % (2 * Lr), dir = 1;
            if (x > Lr) { x = 2 * Lr - x; dir = -1; }
            const [px, py] = s.W(u0 + x, -15 + g.lado * 3.8);
            s.flP.poner(i, px, py, dir * s.ux, dir * s.uy, 1, 0, g.vel);
          });
          s.flP.listo();
        }
        s.matP.uniforms.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
