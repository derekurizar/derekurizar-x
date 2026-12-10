// Evento «lahar» (ficha: lahar.json; reglas: scripts/maqueta_tipos/lahar.py): un lahar de LLUVIA, sin erupción, sobre
// una pieza `aldeabarranca`. Sin texto ni cifras: ilustra, no mide.
// - LA LLUVIA (`lluvia`): trazos que caen alrededor del ojo (en el marco de la cámara, puestos en el mundo: se ven a
//   cualquier distancia); arrecia al empezar y, después, sigue más rala.
// - DESPRENDE: lo alto de la ladera del cono se abre de arriba abajo en una CICATRIZ de tierra fresca (con su corona y sus
//   flancos), y su masa entra al cauce.
// - BAJA Y CRECE: el lodo café, espeso, baja por la barranca con la CABEZA abultada y más clara y las orillas atrasadas;
//   crece en pulsos (`crece`) y sube por las paredes (una lámina plana que el relieve recorta); olas que alcanzan la
//   cabeza. Arrastra `bloques` (ruedan) y `troncos` (con su raíz) en la cabeza.
// - EL PUENTE (`puente`): el lodo se apila contra el puente hasta pasarle encima; sus tramos (losa, bordillos y baranda)
//   salen flotando, giran y se van río abajo; quedan los estribos. Con `desborde`, una capa sale sobre las orillas.
// - EL DEPÓSITO: al pasar, el nivel baja a una capa café húmeda con charcos (con `queda`, el resto del tramo); los tramos
//   del puente, las piedras y los troncos quedan medio enterrados. Sin humo ni nube.
// - LA GENTE Y LOS CARROS: vecinos (`gente`) al final de las calles que bajan a la barranca se dan la vuelta y se alejan
//   del cauce, y se quedan mirando; `carros` llegan por la carretera y se detienen lejos del puente (de noche con faros);
//   los vehículos de la propia aldea dejan de pasar cerca del puente (ctx.ocultar).
// La pieza no publica su puente como malla aparte (núcleo): el puente original queda bajo el lodo y sus tramos los dibuja
// este evento. Seek puro: todo sale de t (ningún estado entre cuadros); el azar es ctx.hash. Sin colores escritos.
(function (MAQ) {
  const TAU = 2 * Math.PI, PASO = 4, NW = 25, WMAX = 1.35;
  const liso = (a, b, x) => { if (a === b) return x >= b ? 1 : 0; const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const cl01 = (x) => Math.min(1, Math.max(0, x));
  const sale = (p) => 1 - (1 - cl01(p)) * (1 - cl01(p));
  const sq = (v) => v * v;
  const frac = (a) => ((a % 1) + 1) % 1;
  const U_TOP = 800, U_CIC = 690;

  // ---- dónde va la cabeza del lodo (m locales sobre el cauce) en la fracción x de `dur` (la cuenta de lahar.py)
  function frente(e, x) {
    const [XS, XP, , XG, XF] = e.fases, sc = e.s_cic, sb = e.s_b, sf = e.s_fin, SG = e.sigue_m;
    if (x <= 0) return 0;
    if (x < XS) return sc * sale(x / XS);
    if (x < XP) return sc + (sb - sc) * Math.pow((x - XS) / (XP - XS), 0.9);
    if (x < XG) return sb + SG * liso(XP, XG, x);
    return sb + SG + (sf - sb - SG) * sale((x - XG) / (XF - XG));
  }
  // cuánto ha crecido (1 → crece) en pulsos: tres escalones mientras baja hasta el puente
  const crecido = (e, x) => {
    const [XS, XP] = e.fases, q = cl01((x - XS) / (XP + 0.04 - XS));
    const esc = (liso(0.04, 0.2, q) + liso(0.36, 0.52, q) + liso(0.68, 0.86, q)) / 3;
    return 1 + (Math.max(1, e.crece) - 1) * esc;
  };

  function preparar(ctx, e, ie) {
    const { THREE, malla, tonos, lin, COL, ES, hash, scene, metros } = ctx;
    const oscuro = ES.modo === 1, noche = !!ES.noche;
    const A = MAQ.ALDEA && MAQ.ALDEA.piezas && MAQ.ALDEA.piezas[e.pieza];
    const G = A ? A.G : MAQ.ALDEA.geo(e.ancho, e.ph);
    const M = metros(1) * e.tamano;
    const r = e.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
    const W2 = (u, v) => [e.fx + (u * ux - v * uy) * M, e.fy + (u * uy + v * ux) * M];
    const dW = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
    const suelo = (u, v) => { const [x, y] = W2(u, v); return ctx.suelo(x, y) + G.vis(u, v) * M; };
    const hz = (i, k) => hash(i + 4517 * (ie + 1) + (e.semilla | 0) * 131, k);
    const ruido = (a, b, cel, k) => {
      const fx = a / cel, fy = b / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
      const v = (p, q) => hz((p & 4095) * 4099 + (q & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
    };

    // ---- los tonos (del estilo): el lodo café, la cabeza más clara, el depósito húmedo, la tierra de la cicatriz
    const cTierra = lin(COL.tierra_media).lerp(tonos.arena, 0.35);
    const cLodo = lin(COL.tierra_media).lerp(tonos.asfalto, 0.4).multiplyScalar(oscuro ? 1.25 : noche ? 1.4 : 0.92);
    const cCabeza = cLodo.clone().lerp(cTierra, 0.45).multiplyScalar(oscuro ? 1.15 : 1.12);
    const cHumedo = cLodo.clone().lerp(tonos.asfalto, 0.18).multiplyScalar(0.74);
    const cCharco = cHumedo.clone().lerp(tonos.agua, 0.16).multiplyScalar(oscuro ? 1.08 : 1.1);
    const cFresca = lin(COL.tierra_alta).lerp(cTierra, 0.5).multiplyScalar(oscuro ? 1.1 : 0.95);
    const cCorona = cFresca.clone().lerp(tonos.asfalto, 0.25).multiplyScalar(0.8);
    const cRoca = tonos.muro.clone().lerp(tonos.asfalto, 0.45);
    const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
    const cRaiz = cTierra.clone().lerp(cLodo, 0.5).multiplyScalar(0.85);
    const cConc = tonos.muro.clone().lerp(tonos.pavimento, 0.5).multiplyScalar(oscuro ? 1 : 0.95);
    const cAsf = tonos.asfalto.clone();
    const cLluvia = lin(COL.costa).lerp(tonos.muro, 0.35).multiplyScalar(noche ? 0.9 : 1.1);

    // ---- el cauce: punto, tangente y medio ancho a la distancia s
    const C = e.cauce, NC = C.length;
    const enC = (s) => {
      s = Math.min(C[NC - 1][2], Math.max(0, s));
      let i = 1; while (i < NC - 1 && C[i][2] < s) i++;
      const a = C[i - 1], b = C[i], f = (s - a[2]) / ((b[2] - a[2]) || 1e-9), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return { u: a[0] + (b[0] - a[0]) * f, v: a[1] + (b[1] - a[1]) * f, tu: (b[0] - a[0]) / L, tv: (b[1] - a[1]) / L, hw: a[3] + (b[3] - a[3]) * f };
    };

    // ---- el puente de la pieza: su losa (para apilarse encima) y los tramos que se lleva
    const vb = G.vb, ubr = G.ur(vb), [bx, by] = W2(ubr, vb);
    const DECK = ctx.suelo(bx, by) + G.hroad(vb) * M;                         // la cara de la losa en el cruce

    // ================= el lodo del cauce (filas a lo largo de s, NW columnas de orilla a orilla)
    const SF = Math.min(C[NC - 1][2], e.s_fin + 30), NS = Math.max(2, Math.ceil(SF / PASO) + 1), NV = NS * NW;
    const cXY = new Float32Array(NV * 2), cW = new Float32Array(NV), cK = new Float32Array(NV), cK2 = new Float32Array(NV), GV = new Float32Array(NV);
    const RS = new Float32Array(NS), FL = new Float32Array(NS), HC = new Float32Array(NS), WB = new Float32Array(NS), DEP = new Float32Array(NS);
    const hmax = 1.5 * Math.max(1, e.crece) * M;
    for (let j = 0; j < NS; j++) {
      const s = Math.min(SF, j * PASO), F = enC(s), nu = -F.tv, nv = F.tu;
      RS[j] = s; FL[j] = suelo(F.u, F.v);
      const rimA = suelo(F.u + nu * 1.2 * F.hw, F.v + nv * 1.2 * F.hw), rimB = suelo(F.u - nu * 1.2 * F.hw, F.v - nv * 1.2 * F.hw);
      HC[j] = Math.max(2 * M, Math.min(rimA, rimB) - FL[j]);
      WB[j] = e.puente ? liso(e.s_b - 36, e.s_b - 13, s) * liso(e.s_b + 36, e.s_b + 13, s) : 0;
      // la capa que queda: delgada en la cicatriz, de un tercio del máximo en la barranca; sobre el puente, lo tapa
      let dep = s < e.s_cic ? 0.35 * M : Math.min(Math.max(1.2 * M, 0.34 * Math.min(hmax, 0.92 * HC[j])), 0.55 * HC[j] + 1.2 * M);
      if (WB[j] > 0) dep = Math.max(dep, WB[j] * (DECK - FL[j] + 1.1 * M));
      DEP[j] = dep;
      for (let i = 0; i < NW; i++) {
        const w = -WMAX + 2 * WMAX * i / (NW - 1), q = j * NW + i, uu = F.u + nu * w * F.hw, vv = F.v + nv * w * F.hw;
        const [x, y] = W2(uu, vv); cXY[q * 2] = x; cXY[q * 2 + 1] = y; cW[q] = w; GV[q] = suelo(uu, vv);
        cK[q] = 0.7 * ruido(s, w * F.hw, 9, 11) + 0.3 * ruido(s, w * F.hw, 3.2, 12);
        cK2[q] = ruido(s, w * F.hw, 16, 13);
      }
    }
    const malla2 = (NA, NB, orden) => {
      const idx = [];
      for (let j = 0; j + 1 < NA; j++) for (let i = 0; i + 1 < NB; i++) { const a = j * NB + i, b = a + 1, c = a + NB, d = c + 1; idx.push(a, c, b, b, c, d); }
      const g = new THREE.BufferGeometry(), N = NA * NB;
      g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
      g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
      g.setIndex(N > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1));
      const m = new THREE.Mesh(g, malla.material({})); m.frustumCulled = false; m.renderOrder = orden; m.visible = false; scene.add(m);
      return m;
    };
    const lodo = malla2(NS, NW, 3);

    // ================= la cicatriz (una lámina sobre la ladera, de U_TOP a U_CIC − 10)
    const CA = 30, CB = 15, cicU = [], cicV = [], cicO = [], cicZ = new Float32Array(CA * CB), cicC = new Float32Array(CA * CB * 3), cicXY = new Float32Array(CA * CB * 2);
    for (let a = 0; a < CA; a++) for (let b = 0; b < CB; b++) {
      const q = a * CB + b, ord = a / (CA - 1), u = U_TOP + 6 - (U_TOP + 6 - (U_CIC - 10)) * ord, w = -1 + 2 * b / (CB - 1);
      const ancho = (9 + 26 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.15 + 0.95 * ord)), 0.8)) * (0.85 + 0.3 * ruido(u, 0, 18, 31));
      const v = G.va(u) + w * ancho, [x, y] = W2(u, v);
      cicXY[q * 2] = x; cicXY[q * 2 + 1] = y; cicU.push(u); cicV.push(v); cicO.push(ord);
      const borde = Math.max(Math.exp(-sq(ord / 0.06)), liso(0.78, 1, Math.abs(w)) * (1 - liso(0.85, 1, ord)));
      cicZ[q] = suelo(u, v) + (0.15 + 0.9 * borde) * M;
      const n1 = ruido(u, v, 7, 32), c = cFresca.clone().lerp(cTierra, 0.5 * n1).lerp(cCorona, 0.7 * borde).multiplyScalar(0.9 + 0.2 * ruido(u, v, 2.5, 33));
      cicC[q * 3] = c.r; cicC[q * 3 + 1] = c.g; cicC[q * 3 + 2] = c.b;
    }
    const cic = malla2(CA, CB, 3);

    // ================= lo que arrastra: bloques, troncos y los tramos del puente (una malla que se rehace en cada cuadro)
    const tri = (geo) => Array.from(geo.toNonIndexed().attributes.position.array);
    const ICO = tri(new THREE.IcosahedronGeometry(1, 1));
    const caja = (sx, sy, sz, x, y, z) => tri(new THREE.BoxGeometry(sx, sy, sz).translate(x, y, z));
    const cil = (r0, r1, L, seg, rotZ, rotY, x, y, z) => {
      const g = new THREE.CylinderGeometry(r1, r0, L, seg, 1, false); g.translate(0, L / 2, 0); g.rotateZ(rotZ); g.rotateY(rotY); g.translate(x, y, z); return tri(g);
    };
    const cosas = [];
    for (let i = 0; i < Math.max(0, e.bloques | 0); i++) {
      const grande = hz(i, 1) < 0.2, rr = grande ? 1.6 + 1.3 * hz(i, 2) : 0.45 + 0.95 * Math.pow(hz(i, 3), 1.4);
      const sx = 1 + 0.35 * (hz(i, 4) - 0.5), sy = 0.7 + 0.25 * hz(i, 5), sz = 1 + 0.35 * (hz(i, 6) - 0.5);
      const V = ICO.map((x, o) => x * [sx, sy, sz][o % 3] * rr);
      for (let o = 0; o < V.length; o += 3) {
        const k = 0.82 + 0.3 * hash(Math.round(ICO[o] * 97) * 7 + Math.round(ICO[o + 1] * 89) * 131 + Math.round(ICO[o + 2] * 83) * 1543 + i * 11, 7);
        V[o] *= k; V[o + 1] *= k; V[o + 2] *= k;
      }
      const parts = [{ V, col: cRoca.clone().lerp(cLodo, 0.25 * hz(i, 8)).multiplyScalar(0.85 + 0.3 * hz(i, 9)) }];
      cosas.push({ clase: "roca", r: rr, parts, off: 3 + 42 * Math.pow(hz(i, 10), 1.2), w: (hz(i, 11) - 0.5) * 1.5,
        q0: new THREE.Quaternion().setFromEuler(new THREE.Euler(TAU * hz(i, 12), TAU * hz(i, 13), TAU * hz(i, 14))) });
    }
    for (let i = 0; i < Math.max(0, e.troncos | 0); i++) {
      const k = 300 + i, L = 6 + 7 * hz(k, 1), rt = 0.2 + 0.12 * hz(k, 2);
      const tronco = cil(rt * 1.15, rt * 0.7, L, 10, -Math.PI / 2, 0, -L / 2, 0, 0);       // a lo largo de x, de −L/2 a L/2
      const ramas = [];
      for (let b = 0; b < 3; b++) {
        const xb = -L / 2 + L * (0.45 + 0.45 * hz(k, 3 + b)), lb = 1.2 + 1.6 * hz(k, 6 + b), ang = (b % 2 ? 1 : -1) * (0.6 + 0.5 * hz(k, 9 + b));
        ramas.push(...cil(rt * 0.45, rt * 0.2, lb, 6, -Math.PI / 2 + 0.25, ang, xb, 0, 0));
      }
      const raiz = ICO.map((x, o) => x * [0.45, 1.1, 1.1][o % 3] * (0.9 + 0.5 * rt * 3) + (o % 3 === 0 ? -L / 2 - 0.2 : 0));
      cosas.push({ clase: "tronco", r: rt, L, off: 2 + 34 * hz(k, 12), w: (hz(k, 13) - 0.5) * 1.3, gira: (hz(k, 14) - 0.5) * 2.2,
        parts: [{ V: tronco, col: cTronco.clone().multiplyScalar(0.85 + 0.3 * hz(k, 15)) }, { V: ramas, col: cTronco.clone().multiplyScalar(0.78) },
          { V: raiz, col: cRaiz.clone().multiplyScalar(0.9 + 0.2 * hz(k, 16)) }] });
    }
    // los tramos del puente: cuatro, a lo largo de la losa (de G.v0 a G.v1), cada uno con su losa, bordillos y baranda
    if (e.puente) {
      const NT = 4, span = G.v1 - G.v0;
      const dr = (v) => { const d = G.ur(v + 1) - G.ur(v - 1), L = Math.hypot(d, 2); return [d / L, 2 / L]; };
      for (let k = 0; k < NT; k++) {
        const vk = G.v0 + span * (k + 0.5) / NT, uk = G.ur(vk), Lk = span / NT - 0.8, kk = 600 + k;
        const V = [], Vb = [];
        V.push(...caja(Lk, 1.1, 10.8, 0, -0.55, 0));
        for (const sg of [1, -1]) {
          Vb.push(...caja(Lk, 0.35, 1.0, 0, 0.17, sg * 4.9));
          Vb.push(...caja(Lk, 0.22, 0.3, 0, 1.0, sg * 5.0));
          for (let p = -Lk / 2 + 0.6; p < Lk / 2; p += 3.2) Vb.push(...caja(0.25, 0.75, 0.25, p, 0.6, sg * 5.0));
        }
        const asf = caja(Lk, 0.05, 7.2, 0, 0.02, 0);
        const [du, dv] = dr(vk), F0 = (() => {                        // dónde cae sobre el cauce: s y w de su centro
          let best = Infinity, sb = e.s_b;
          for (let s = e.s_b - 30; s <= e.s_b + 30; s += 1) { const F = enC(s), d = sq(F.u - uk) + sq(F.v - vk); if (d < best) { best = d; sb = s; } }
          const F = enC(sb); return { s: sb, w: ((uk - F.u) * -F.tv + (vk - F.v) * F.tu) / F.hw };
        })();
        cosas.push({ clase: "tramo", u0: uk, v0: vk, y0: ctx.suelo(...W2(uk, vk)) + G.hroad(vk) * M, du, dv, s0: F0.s, w0: F0.w,
          viaje: 45 + 55 * ((k * 2 + 1) % NT) / NT + 20 * hz(kk, 1), gira: (hz(kk, 2) - 0.5) * 1.8, vuelca: (hz(kk, 3) - 0.5) * 0.5,
          parts: [{ V, col: cConc.clone().multiplyScalar(0.82) }, { V: Vb, col: cConc.clone() }, { V: asf, col: cAsf }] });
      }
    }
    let NTri = 0; for (const c of cosas) for (const p of c.parts) NTri += p.V.length / 9;
    const gd = new THREE.BufferGeometry(), dpos = new Float32Array(Math.max(1, NTri) * 9), dcol = new Float32Array(Math.max(1, NTri) * 9);
    gd.setAttribute("position", new THREE.BufferAttribute(dpos, 3)); gd.setAttribute("color", new THREE.BufferAttribute(dcol, 3));
    const restos = new THREE.Mesh(gd, malla.material({})); restos.frustumCulled = false; restos.renderOrder = 4; restos.visible = false; scene.add(restos);

    // ================= la lluvia (trazos en el marco de la cámara)
    const NL = 2200, gl = new THREE.BufferGeometry(), lpos = new Float32Array(NL * 6);
    gl.setAttribute("position", new THREE.BufferAttribute(lpos, 3));
    const matL = new THREE.LineBasicMaterial({ color: cLluvia, transparent: true, opacity: 0.5, depthWrite: false });
    const lluvia = new THREE.LineSegments(gl, matL); lluvia.frustumCulled = false; lluvia.renderOrder = 9; lluvia.visible = false; scene.add(lluvia);
    const gotas = []; for (let i = 0; i < NL; i++) gotas.push([hz(i + 2000, 1), hz(i + 2000, 2), hz(i + 2000, 3), hz(i + 2000, 4)]);

    return { e, M, G, W2, dW, suelo, enC, lodo, cic, restos, lluvia, matL, gotas, dpos, dcol, cosas, DECK,
      NS, NV, cXY, cW, cK, cK2, GV, RS, FL, HC, WB, DEP, hmax, CA, CB, cicZ, cicC, cicXY, cicO,
      cLodo, cCabeza, cHumedo, cCharco, bx, by,
      tmp: { m: new THREE.Matrix4(), q: new THREE.Quaternion(), q2: new THREE.Quaternion(), v: new THREE.Vector3(), s: new THREE.Vector3(), ax: new THREE.Vector3(), Y: new THREE.Vector3(0, 1, 0), X: new THREE.Vector3(1, 0, 0) } };
  }

  // la altura del lodo (unidades sobre el fondo FL[j]) en la fila j, la columna w y el momento x
  function nivel(P, j, w, x, tr) {
    const { e } = P, [, XP, XR, , XF, XB] = e.fases;
    const fs = frente(e, x), s = P.RS[j], d = fs - s - 9 * w * w;
    if (d <= 0) return 0;
    const mov = 1 - liso(XF - 0.06, XF + 0.04, x);
    const hrow = Math.min(1.5 * crecido(e, x) * P.M, 0.92 * P.HC[j] + (0.6 + 2.6 * e.desborde) * P.M * liso(0.5, 0.9, 1.5 * crecido(e, x) * P.M / (0.92 * P.HC[j])));
    const cab = 1 + 0.55 * mov * Math.exp(-sq((d - 11) / 9));
    const ola = 1 + 0.14 * mov * Math.exp(-sq((frac((d + 24 * tr) / 85) * 85 - 42) / 9));
    let L = hrow * liso(0, 24, d) * cab * ola;
    if (P.WB[j] > 0) {
      const apila = (P.DECK - P.FL[j] + 1.7 * P.M) * P.WB[j] * liso(XP - 0.03, XR, x);   // se apila contra el puente y le pasa encima
      L = Math.max(L, apila * liso(0, 6, d));
    } else if (!e.puente) {
      const sb = Math.abs(s - e.s_b);
      if (sb < 16) L = Math.min(L, Math.max(0.5 * P.M, P.DECK - P.FL[j] - 1.8 * P.M));         // sin `puente`: pasa por debajo
    }
    const rec = liso(XB, 1, x);
    L = L * (1 - rec) + P.DEP[j] * rec * liso(0, 24, d);
    return L;
  }

  function dibujar(t, P, ctx) {
    const { e, M } = P, { sombra } = ctx, D = Math.max(0.5, e.dur), tr = t - e.t, x = tr / D;
    const [XS, , XR, , XF, XB] = e.fases;
    const se = e.queda ? 1 : 1 - liso(D + 0.5, D + 2.5, tr);
    const rec = liso(XB, 1, x), fs = frente(e, x), mov = 1 - liso(XF - 0.06, XF + 0.04, x);
    const vis = (pos, col, NA, NB) => {
      for (let a = 0; a < NA; a++) for (let b = 0; b < NB; b++) {
        const q = a * NB + b, qa = a * NB + Math.max(0, b - 1), qb = a * NB + Math.min(NB - 1, b + 1), qc = Math.max(0, a - 1) * NB + b, qd = Math.min(NA - 1, a + 1) * NB + b;
        const ax = pos[qb * 3] - pos[qa * 3], ay = pos[qb * 3 + 1] - pos[qa * 3 + 1], az = pos[qb * 3 + 2] - pos[qa * 3 + 2];
        const bx = pos[qd * 3] - pos[qc * 3], by = pos[qd * 3 + 1] - pos[qc * 3 + 1], bz = pos[qd * 3 + 2] - pos[qc * 3 + 2];
        let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
        const nn = Math.hypot(nx, ny, nz) || 1; nx /= nn; ny /= nn; nz /= nn; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const l = sombra(nx, ny, nz); col[q * 3] *= l; col[q * 3 + 1] *= l; col[q * 3 + 2] *= l;
      }
    };
    // ---- la cicatriz: se abre de arriba abajo y se queda
    {
      const g = P.cic.geometry, pos = g.attributes.position.array, col = g.attributes.color.array, abre = 1.08 * liso(0, XS * 0.9, x);
      for (let q = 0; q < P.CA * P.CB; q++) {
        const ok = P.cicO[q] < abre;
        pos[q * 3] = P.cicXY[q * 2]; pos[q * 3 + 1] = ok ? P.cicZ[q] : P.cicZ[q] - 2.5 * M; pos[q * 3 + 2] = -P.cicXY[q * 2 + 1];
        col[q * 3] = P.cicC[q * 3]; col[q * 3 + 1] = P.cicC[q * 3 + 1]; col[q * 3 + 2] = P.cicC[q * 3 + 2];
      }
      vis(pos, col, P.CA, P.CB);
      g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; P.cic.visible = abre > 0.02;
    }
    // ---- el lodo del cauce
    const spill = (0.3 + 2.6 * e.desborde) * M;
    {
      const g = P.lodo.geometry, pos = g.attributes.position.array, col = g.attributes.color.array, { NS, cXY, cW, cK, cK2, GV, FL } = P;
      let alguno = false;
      for (let j = 0; j < NS; j++) {
        const dj = fs - P.RS[j];
        for (let i = 0; i < NW; i++) {
          const q = j * NW + i, w = cW[q], aw = Math.abs(w), L = nivel(P, j, w, x, tr) * se;
          let z = FL[j] + L + (cK[q] - 0.5) * 0.35 * M + 0.22 * M * mov * liso(0, 30, dj) * Math.sin(0.35 * P.RS[j] - 5 * tr + 3 * w + 7 * cK[q]) * (1 - rec);
          if (aw > 1) z = Math.min(z, GV[q] + Math.max(spill, P.WB[j] * (P.DECK + 1.7 * M - GV[q])) * (L > 0.2 * M ? 1 : 0));
          if (L < 0.15 * M) z = Math.min(z, GV[q]) - 2.5 * M; else alguno = true;
          pos[q * 3] = cXY[q * 2]; pos[q * 3 + 1] = z; pos[q * 3 + 2] = -cXY[q * 2 + 1];
          const kc = mov * Math.exp(-Math.max(0, dj - 9 * w * w) / 20);
          let c = P.cLodo.clone().multiplyScalar(0.86 + 0.24 * cK[q]).lerp(P.cCabeza, 0.75 * kc);
          if (rec > 0) { c.lerp(P.cHumedo, 0.8 * rec); if (cK2[q] > 0.7 && aw < 0.7) c.lerp(P.cCharco, 0.8 * rec * liso(0.7, 0.78, cK2[q])); }
          col[q * 3] = c.r; col[q * 3 + 1] = c.g; col[q * 3 + 2] = c.b;
        }
      }
      vis(pos, col, NS, NW);
      g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; P.lodo.visible = alguno;
    }
    // la superficie del lodo en (s, w)
    const sobre = (s, w) => {
      const j = Math.min(P.NS - 1, Math.max(0, Math.round(s / PASO))), F = P.enC(s), nu = -F.tv, nv = F.tu;
      const u = F.u + nu * w * F.hw, v = F.v + nv * w * F.hw, [X, Y] = P.W2(u, v), L = nivel(P, j, w, x, tr) * se;
      return { x: X, y: Y, z: P.FL[j] + L, L, F };
    };
    // ---- bloques, troncos y los tramos del puente
    {
      const { dpos, dcol, tmp } = P;
      let nt = 0;
      const pegar = (c, X, Y, Z, q) => {
        tmp.s.set(M, M, M); tmp.v.set(X, Z, -Y); tmp.m.compose(tmp.v, q, tmp.s);
        const m = tmp.m.elements;
        for (const p of c.parts) {
          const V = p.V;
          for (let o = 0; o < V.length; o += 9) {
            const pt = [];
            for (let z = 0; z < 3; z++) { const a = V[o + z * 3], b = V[o + z * 3 + 1], cc = V[o + z * 3 + 2];
              pt.push([m[0] * a + m[4] * b + m[8] * cc + m[12], m[1] * a + m[5] * b + m[9] * cc + m[13], m[2] * a + m[6] * b + m[10] * cc + m[14]]); }
            const e1 = [pt[1][0] - pt[0][0], pt[1][1] - pt[0][1], pt[1][2] - pt[0][2]], e2 = [pt[2][0] - pt[0][0], pt[2][1] - pt[0][1], pt[2][2] - pt[0][2]];
            let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
            const nn = Math.hypot(nx, ny, nz) || 1, l = sombra(nx / nn, ny / nn, nz / nn);
            for (let z = 0; z < 3; z++) { dpos.set(pt[z], nt * 9 + z * 3); dcol[nt * 9 + z * 3] = p.col.r * l; dcol[nt * 9 + z * 3 + 1] = p.col.g * l; dcol[nt * 9 + z * 3 + 2] = p.col.b * l; }
            nt++;
          }
        }
      };
      const rumbo = (du, dv) => { const [X, Y] = P.dW(du, dv); return Math.atan2(Y, X); };
      for (const c of P.cosas) {
        if (se <= 0) break;
        if (c.clase === "roca" || c.clase === "tronco") {
          const s = fs - c.off; if (s < 4 || fs < e.s_cic * 0.5) continue;
          const S = sobre(s, c.w); if (S.L < 0.4 * M) continue;
          if (c.clase === "roca") {
            const [X, Y] = P.dW(S.F.tu, S.F.tv), n = Math.hypot(X, Y) || 1;
            tmp.ax.set(-Y / n, 0, -X / n);
            const q = tmp.q.setFromAxisAngle(tmp.ax, -s / c.r).multiply(c.q0);
            pegar(c, S.x, S.y, S.z + (0.3 - 0.35 * rec) * c.r * M, q);
          } else {
            const yaw = rumbo(S.F.tu, S.F.tv) + c.gira + 0.35 * mov * Math.sin(0.7 * tr + 5 * c.w);
            const q = tmp.q.setFromAxisAngle(tmp.Y, yaw).multiply(tmp.q2.setFromAxisAngle(tmp.X, 0.6 * c.gira + 0.15 * Math.sin(1.3 * tr + c.off)));
            pegar(c, S.x, S.y, S.z + (0.05 - 0.3 * rec) * M, q);
          }
        } else if (c.clase === "tramo") {
          if (x < XR) continue;
          const p = cl01((x - XR) / (XF - XR)), sl = sale(p), s = c.s0 + c.viaje * sl;
          const w = c.w0 * (1 - sale(Math.min(1, p * 2.5))) + Math.max(-0.75, Math.min(0.75, c.w0)) * 0.55 * sale(Math.min(1, p * 2.5));
          const S = sobre(s, w), sube = sale(Math.min(1, p * 4));
          const [X0, Y0] = P.W2(c.u0, c.v0), X = X0 + (S.x - X0) * sube, Y = Y0 + (S.y - Y0) * sube;
          const Z = c.y0 + (S.z - 0.35 * M - c.y0) * sube - 0.55 * M * rec;
          const yaw = rumbo(c.du, c.dv) + c.gira * sl;
          const q = tmp.q.setFromAxisAngle(tmp.Y, yaw).multiply(tmp.q2.setFromAxisAngle(tmp.X, c.vuelca * sube + 0.06 * mov * Math.sin(1.7 * tr + c.gira)));
          pegar(c, X, Y, Z, q);
        }
      }
      P.restos.geometry.setDrawRange(0, nt * 3);
      P.restos.geometry.attributes.position.needsUpdate = true; P.restos.geometry.attributes.color.needsUpdate = true;
      P.restos.visible = nt > 0;
    }
  }

  // ---- la lluvia: trazos alrededor del ojo (puestos en el mundo desde el marco de la cámara de este cuadro)
  function llover(t, P, ctx) {
    const { e } = P, D = Math.max(0.5, e.dur), tr = t - e.t;
    const k = e.lluvia * liso(0, 0.8, tr) * (e.queda ? 1 - 0.45 * liso(D, D + 3, tr) : 1 - liso(D, D + 3, tr));
    if (!(k > 0.01) || tr < 0) { P.lluvia.visible = false; return; }
    const cam = ctx.camera; cam.updateMatrixWorld();
    const me = cam.matrixWorld.elements, dist = Math.max(1e-3, ctx.cuadro.dist || 1), tv = Math.tan(cam.fov * Math.PI / 360), asp = ctx.W / ctx.H;
    const um = ctx.metros(1), pos = P.lluvia.geometry.attributes.position.array, n = Math.round(P.gotas.length * Math.min(1, 0.25 + 0.75 * k));
    for (let i = 0; i < n; i++) {
      const h = P.gotas[i], r = dist * (0.05 + 0.75 * Math.pow(h[0], 1.7)), span = 2.4 * r * tv;
      const xc = (h[1] - 0.5) * 2.3 * r * tv * asp, zc = -r;
      const X = me[0] * xc + me[8] * zc + me[12], Yw = me[1] * xc + me[9] * zc + me[13], Z = me[2] * xc + me[10] * zc + me[14];
      const cae = (frac(h[2] - t * 10 * um / span) - 0.5) * span, len = 0.022 * r * (0.7 + 0.6 * h[3]);
      pos[i * 6] = X; pos[i * 6 + 1] = Yw + cae; pos[i * 6 + 2] = Z;
      pos[i * 6 + 3] = X + 0.12 * len; pos[i * 6 + 4] = Yw + cae - len; pos[i * 6 + 5] = Z + 0.05 * len;
    }
    P.lluvia.geometry.setDrawRange(0, n * 2);
    P.lluvia.geometry.attributes.position.needsUpdate = true;
    P.matL.opacity = (0.18 + 0.32 * k) * (ctx.ES.noche ? 0.6 : 1);
    P.lluvia.visible = true;
  }

  // ---- la gente y los carros que pone el evento (seek puro)
  function gente(t, P, ctx) {
    const { e, G } = P, D = Math.max(0.5, e.dur);
    if (P.flG) {
      e.gente.forEach((g, i) => {
        const ts = e.t + g[2], tau = t - ts, anda = Math.min(g[3], Math.max(0, tau) * 2.4), va = tau > 0 && tau * 2.4 < g[3];
        // antes miran hacia la barranca; se dan la vuelta, caminan de prisa por su calle y se quedan mirando desde lejos
        const [x, y] = P.W2(g[0], g[1] - anda), [dx, dy] = P.dW(0, va ? -1 : 1);
        P.flG.poner(i, x, y, dx, dy, 1, 0, va ? 2.4 : 0);
      });
      P.flG.listo();
    }
    const dr = (v) => { const d = G.ur(v + 1) - G.ur(v - 1), L = Math.hypot(d, 2); return [d / L, 2 / L]; };
    P.carros.forEach((c, i) => {
      const tau = t - e.t, T = 0.3 * D, V0 = 11;
      let q, vel, freno = 0;                                   // q: metros que le faltan para detenerse
      if (tau < 0) { q = V0 * T / 2 - V0 * tau; vel = V0; }
      else if (tau < T) { q = V0 * T / 2 - (V0 * tau - V0 * tau * tau / (2 * T)); vel = V0 * (1 - tau / T); freno = 1; }
      else { q = 0; vel = 0; freno = tau < T + 1.5 ? 1 : 0; }
      const vv = c.vstop - c.sg * q, [du, dv] = dr(vv), tu = du * c.sg, tvv = dv * c.sg;
      const u = G.ur(vv) + tvv * 1.75, v = vv - tu * 1.75, [x, y] = P.W2(u, v), [dx, dy] = P.dW(tu, tvv);
      c.fl.poner(0, x, y, dx, dy, 1, freno, vel * P.M / ctx.metros(1));
      c.fl.listo();
    });
  }

  const clave = (e) => [e.t, e.pieza, e.s_b, e.s_fin, e.crece].map(String).join("|");
  const TIPOS = ["carro", "camion", "carro", "carro"];

  MAQ.EVENTOS.lahar = {
    orden: 46,
    armar(ctx, lista) {
      const P = lista.map((e, i) => {
        const p = preparar(ctx, e, i), G = p.G;
        p.flG = e.gente.length ? ctx.flota("persona", e.gente.length, { tamano: e.tamano, orden: 6, semilla: (e.semilla * 19 + i * 5) % 991 }) : null;
        p.carros = [];
        for (let k = 0; k < Math.max(0, Math.min(4, e.carros | 0)); k++) {
          const sg = k % 2 ? -1 : 1, vstop = sg > 0 ? G.v0 - 105 - 24 * (k >> 1) : G.v1 + 105 + 24 * (k >> 1);
          p.carros.push({ sg, vstop, fl: ctx.flota(TIPOS[k], 1, { tamano: e.tamano, orden: 5, luces: true, semilla: (e.semilla + k * 11) % 991,
            color: (j, vs) => vs[(k * 3 + e.semilla) % vs.length] }) });
        }
        return p;
      });
      return { lista, P };
    },
    inicio(t, st) {
      if (!st) return;
      for (const P of st.P) { P.lodo.visible = false; P.cic.visible = false; P.restos.visible = false; P.lluvia.visible = false; }
    },
    aplicar(t, e, ctx, st) {
      if (!st || t < e.t) return;
      let i = st.lista.indexOf(e); if (i < 0) { const k = clave(e); i = st.P.findIndex((P) => clave(P.e) === k); }
      if (i < 0) return;
      const P = st.P[i], x = (t - e.t) / Math.max(0.5, e.dur);
      // los vehículos de la aldea dejan de pasar cerca del puente antes de que llegue el lodo
      ctx.ocultar(e.pieza, { x: P.bx, y: P.by, r: (Math.abs(P.G.v1 - P.G.v0) / 2 + 120) * P.M }, liso(e.fases[1] - 0.16, e.fases[1] - 0.04, x));
      dibujar(t, P, ctx);
      llover(t, P, ctx);
    },
    en(t, st, ctx) {
      if (!st) return;
      for (const P of st.P) gente(t, P, ctx);
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
