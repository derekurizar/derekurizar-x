// Evento «socavar» (ficha: socavar.json; reglas: scripts/maqueta_tipos/socavar.py): un socavón por FASES en corte.
// - grieta: la corona del colector se agrieta (la grieta en el acento), el agua sale por ella en gotas y moja la tierra.
// - caverna: el agua se lleva la tierra hacia el colector (terrones que caen y se van corriente abajo); el hueco crece
//   hacia arriba bajo el asfalto, que queda como una costra y se pandea.
// - colapso: la costra cae al hueco del centro afuera, en losas que dan tumbos, con polvo; queda el cráter con el colector
//   cortado en su pared y escombros en el fondo. Los vecinos se alejan del borde; con casa_cae una casa de tres pisos
//   (sin gente) se inclina y cae.
// EL BLOQUE (sin pieza): una cuadra cortada por el eje de la calle, sentada sobre el suelo como un pastel (la calle va
// arriba, a D metros): marco local u (a lo largo de la calle, `rumbo`), v (del eje hacia el fondo, a la izquierda), z
// (0 = la calle, negativo hacia abajo). La cara del corte (v = 0) es una rejilla u × z que se HUNDE hacia el fondo donde hay
// hueco (el colector cortado a lo largo y el elipsoide de la caverna o del cráter): así el hueco se ve hueco. La tapa es
// una rejilla u × v que se pandea y cae.
// CON PIEZA socavon: la pieza dibuja todo (su bloque, su grieta, su tierra que se va, sus losas, su polvo, sus vecinos y,
// con su `casas_caen`, su casa de tres pisos) y el evento solo la mueve: cada cuadro le escribe por ctx.fase su avance
// «socavar» 0–1 (= f/2 de la pieza: 0 intacta · 0.475 caverna · 1 cráter), armado de la cadena de fases (grieta f 0→0.15,
// caverna 0.15→0.95, colapso 0.95→2), y además «grieta», «caverna» y «colapso» 0–1. Así cada fase nace en su frase.
// Varios socavar sobre el mismo lugar o pieza son UNA cadena (como abrircapa). Seek puro: todo sale de t; azar ctx.hash.
// Esquema: capas, hondura del colector y tamaño del cráter son convención del dibujo, sin cotas. Sin colores escritos.
(function (MAQ) {
  const L = 28, B = 16, D = 14, ZCOL = -9, RCOL = 1.5, PARED = 0.3, ZCORONA = ZCOL + RCOL + PARED, ACERA = 4, CASAS = 7;
  const liso = (a, b, x) => { if (b <= a) return x >= b ? 1 : 0; const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const mezcla = (a, b, k) => a + (b - a) * k;
  const VENTANAS = { todo: [["grieta", 0, 0.22], ["caverna", 0.22, 0.58], ["colapso", 0.58, 0.85]] };
  const ORDEN = ["grieta", "caverna", "colapso"];

  function armarGrupo(ctx, evs, ig) {
    const { THREE, malla, tonos, lin, COL, ES, hash, scene, metros, sombra } = ctx;
    const e0 = evs[0], K = e0.tamano || 1, M = metros(1) * K, noche = !!ES.noche, oscuro = ES.modo === 1;
    const sem = (e0.semilla | 0) * 7919 + ig * 104729, hz = (i, k) => hash(i + sem, k);
    const r = (e0.rumbo || 0) * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
    const cx = e0.x, cy = e0.y, y0 = ctx.suelo(cx, cy), bloque = e0.bloque !== false;
    const W2 = (u, v) => [cx + (u * ux - v * uy) * M, cy + (u * uy + v * ux) * M];
    const E = (u, v, z) => { const [x, y] = W2(u, v); return [x, y0 + (D + z) * M, -y]; };
    const nW = (du, dv, dz) => [du * ux - dv * uy, dz, -(du * uy + dv * ux)];   // una dirección local → la de la escena
    const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);

    // ---- los colores (todos del estilo)
    const cAsf = tonos.asfalto.clone().multiplyScalar(oscuro ? 1.0 : 0.82);
    const cAcera = tonos.pavimento.clone().lerp(tonos.muro, 0.25);
    const cGrava = tonos.pavimento.clone().lerp(tonos.arena, 0.45).multiplyScalar(0.8);
    const cRelleno = C("tierra_media").lerp(tonos.muro, 0.3).multiplyScalar(0.82);
    const cTierra = C("tierra_alta").lerp(C("tierra_media"), 0.5).multiplyScalar(0.78);
    const cHonda = cTierra.clone().lerp(tonos.muro, 0.12).multiplyScalar(0.8);
    const cConc = tonos.muro.clone().lerp(tonos.pavimento, 0.4).multiplyScalar(0.9);
    const cHumedo = cTierra.clone().lerp(tonos.agua, 0.22).multiplyScalar(0.55);
    const cAgua = tonos.agua.clone().lerp(C("tierra_media"), 0.25);
    const cAguaV = tonos.agua.clone().lerp(tonos.linea, 0.35);
    const cAcento = C("acento").multiplyScalar(noche || oscuro ? 1.3 : 1.0);
    const cLuz = C("luces");
    const cPolvo = C("tierra_alta").lerp(tonos.arena, 0.5).multiplyScalar(noche ? 0.5 : 1.0);
    const tono = (u, z) => {
      const n = hz(((Math.floor(u * 1.7) & 1023) * 1031 + (Math.floor(z * 2.3) & 1023)), 21);
      let c;
      if (z > -0.35) c = cAsf.clone();
      else if (z > -1.2) c = cGrava.clone().multiplyScalar(0.9 + 0.2 * n);
      else if (z > -4.2 + 0.4 * Math.sin(u * 0.21)) c = cRelleno.clone().lerp(cTierra, liso(-2.6, -4.2, z));
      else c = cTierra.clone().lerp(cHonda, liso(-6, -D, z)).multiplyScalar(0.92 + 0.08 * Math.sin(z * 2.1 + u * 0.05));
      return c.multiplyScalar(0.9 + 0.12 * n);
    };

    // ---- la cadena de fases: ventanas [t0, t1] por fase, el estado inicial (lo anterior a la primera fase, hecho)
    const seg = { grieta: [], caverna: [], colapso: [] };
    for (const e of evs) {
      const d = Math.max(0.4, e.dur || 0), vs = VENTANAS[e.fase] || [[e.fase, 0, 1]];
      for (const [f, a, b] of vs) if (seg[f]) seg[f].push({ t0: e.t + a * d, t1: e.t + b * d, vuelve: e.queda === false, tf: e.t + d });
    }
    const primera = ORDEN.indexOf(e0.fase === "todo" ? "grieta" : e0.fase);
    const INI = {}; ORDEN.forEach((f, i) => { INI[f] = i < primera ? 1 : 0; });
    const avance = (f, t) => {
      let n = INI[f];
      for (const s of seg[f]) {
        if (t < s.t0) break;
        const de = n; n = de + (1 - de) * liso(s.t0, s.t1, t);
        if (s.vuelve && t > s.tf) n = 1 + (de - 1) * liso(s.tf, s.tf + 1.2, t);
      }
      return n;
    };
    const kS = seg.colapso[0];
    const tHuye = kS ? kS.t0 + 0.04 * (kS.t1 - kS.t0) : Infinity;
    const casaCae = evs.some((e) => e.casa_cae), conPolvo = evs.some((e) => e.polvo !== false);
    const huyen = evs.some((e) => e.gente_huye !== false);
    const RVF = casaCae ? 9.5 : 6.4, RUF = 7.4, ZCF = 1.5, RZF = 13.5;          // el cráter final (elipsoide)
    const huecos = (c, k) => {                                                  // el elipsoide del hueco en c (caverna), k (colapso)
      const top = mezcla(ZCORONA + 0.9, -0.9, c), bot = ZCORONA - 0.2;
      let Ru = 1.2 + 5.3 * c, Rv = 1.0 + 4.5 * c, zc = (top + bot) / 2, Rz = (top - bot) / 2;
      const kv = liso(0.08, 0.7, k);
      Ru = mezcla(Ru, RUF, kv); Rv = mezcla(Rv, RVF, kv); zc = mezcla(zc, ZCF, kv); Rz = mezcla(Rz, RZF, kv);
      return { Ru, Rv, zc, Rz, on: c > 0.02 || k > 0 };
    };
    const pasos = (a, b, d) => { const n = Math.max(1, Math.round((b - a) / d)), o = []; for (let i = 0; i <= n; i++) o.push(a + (b - a) * i / n); return o; };
    const rejilla = (NA, NB) => { const idx = []; for (let i = 0; i < NA - 1; i++) for (let j = 0; j < NB - 1; j++) { const a = i * NB + j, c = a + NB; idx.push(a, c, c + 1, a, c + 1, a + 1); } return idx; };
    const dinamica = (nv, idx, orden, mat) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(nv * 3), 3));
      g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(nv * 3), 3));
      g.setIndex(nv > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1));
      const m = new THREE.Mesh(g, mat || malla.material({})); m.frustumCulled = false; m.renderOrder = orden; m.visible = false; scene.add(m); return m;
    };
    const G = { evs, e0, K, M, E, nW, W2, y0, avance, huecos, tHuye, casaCae, conPolvo, huyen, bloque, hz, pid: e0.pieza,
      RUF, RVF, ZCF, RZF, cAcento, cHumedo, cAgua, cAguaV, cConc, tono, cAsf, cAcera };
    // con pieza: solo la cadena (la pieza dibuja; nada propio que se duplique con otra geometría)
    if (!bloque && e0.pieza) { G.solo_fases = true; return G; }

    // ======== EL BLOQUE (sin pieza): cara, tapa, paredes, casas, postes
    if (bloque) {
      const US = pasos(-L, L, 0.5), ZS = pasos(-D, 0, 0.35), VS = pasos(0, B, 0.5);
      G.US = US; G.ZS = ZS; G.VS = VS;
      G.cara = dinamica(US.length * ZS.length, rejilla(US.length, ZS.length), 4);
      G.tapa = dinamica(US.length * VS.length, rejilla(US.length, VS.length), 4);
      G.baseCara = US.map((u) => ZS.map((z) => tono(u, z)));
      G.baseTapa = US.map((u) => VS.map((v) => (v < ACERA ? cAsf.clone().multiplyScalar(0.94 + 0.08 * hz(Math.floor(u * 2) * 37 + Math.floor(v * 2), 5)) :
        cAcera.clone().multiplyScalar(0.95 + 0.08 * hz(Math.floor(u) * 41 + Math.floor(v), 6)))));
      // las paredes quietas: el fondo (v = B) y los dos cabos (u = ±L), con sus capas
      const acc = malla.nueva();
      const cuad = (P4, n, cols) => { const q = acc.pos.length / 3, k = sombra(...n);
        P4.forEach((p, i) => { acc.pos.push(p[0], p[1], p[2]); const c = cols[i]; acc.col.push(c.r * k, c.g * k, c.b * k); });
        acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3); };
      for (const s of [-1, 1]) {
        const u = s * L;
        for (let j = 0; j < ZS.length - 1; j++) for (const [va, vb] of [[0, B / 2], [B / 2, B]]) {
          const za = ZS[j], zb = ZS[j + 1];
          cuad([E(u, va, za), E(u, vb, za), E(u, vb, zb), E(u, va, zb)], nW(s, 0, 0), [tono(u, za), tono(u, za), tono(u, zb), tono(u, zb)].map((c) => c.multiplyScalar(0.88)));
        }
      }
      for (let i = 0; i < US.length - 1; i += 4) {
        const ua = US[i], ub = US[Math.min(US.length - 1, i + 4)];
        for (let j = 0; j < ZS.length - 1; j++) { const za = ZS[j], zb = ZS[j + 1];
          cuad([E(ua, B, za), E(ub, B, za), E(ub, B, zb), E(ua, B, zb)], nW(0, 1, 0), [tono(ua, za), tono(ub, za), tono(ub, zb), tono(ua, zb)].map((c) => c.multiplyScalar(0.7))); }
      }
      // una caja local (u, v, z en metros; rumbo propio en el plano)
      const caja = (A, u0, u1, v0, v1, z0, z1, col, colTapa) => {
        const p = (u, v, z) => E(u, v, z), c = col, ct = colTapa || col;
        const f = (P4, n, cc) => { const q = A.pos.length / 3, k = sombra(...n);
          for (const pt of P4) { A.pos.push(pt[0], pt[1], pt[2]); A.col.push(cc.r * k, cc.g * k, cc.b * k); } A.idx.push(q, q + 1, q + 2, q, q + 2, q + 3); };
        f([p(u0, v0, z0), p(u1, v0, z0), p(u1, v0, z1), p(u0, v0, z1)], nW(0, -1, 0), c);
        f([p(u1, v1, z0), p(u0, v1, z0), p(u0, v1, z1), p(u1, v1, z1)], nW(0, 1, 0), c);
        f([p(u0, v1, z0), p(u0, v0, z0), p(u0, v0, z1), p(u0, v1, z1)], nW(-1, 0, 0), c);
        f([p(u1, v0, z0), p(u1, v1, z0), p(u1, v1, z1), p(u1, v0, z1)], nW(1, 0, 0), c);
        f([p(u0, v0, z1), p(u1, v0, z1), p(u1, v1, z1), p(u0, v1, z1)], [0, 1, 0], ct);
      };
      G.caja = caja;
      // el bordillo de la acera
      caja(acc, -L, L, ACERA - 0.18, ACERA, 0, 0.17, cAcera.clone().lerp(tonos.linea, 0.15));
      // la fila de casas (la del centro, con casa_cae, va aparte: se cae)
      const casa = (A, u0, u1, pisos, ic) => {
        const prof = 6.5 + 2 * hz(ic, 1), v0 = CASAS, v1 = Math.min(B - 0.2, v0 + prof), alto = pisos * 3 + 0.4;
        const cm = tonos.muro.clone().lerp(C("tierra_alta"), 0.15 * hz(ic, 2)).multiplyScalar(0.86 + 0.18 * hz(ic, 3));
        caja(A, u0, u1, v0, v1, 0.15, alto, cm, tonos.techo.clone().lerp(cm, 0.4));
        caja(A, u0, u1, v0, v0 + 0.25, alto, alto + 0.55, cm.clone().multiplyScalar(0.92));              // pretil
        caja(A, u0, u1, v0 - 0.08, v0, 0.15, 0.55, cm.clone().multiplyScalar(0.7));                       // zócalo
        const ancho = u1 - u0, nv = Math.max(1, Math.floor(ancho / 2.6));
        for (let p = 0; p < pisos; p++) for (let w = 0; w < nv; w++) {
          const uc = u0 + ancho * (w + 0.5) / nv, puerta = p === 0 && w === Math.floor(hz(ic, 4) * nv);
          const z0 = p * 3 + (puerta ? 0.18 : 1.1), z1 = p * 3 + (puerta ? 2.3 : 2.3), a = puerta ? 0.55 : 0.6;
          const lit = noche && (puerta ? false : hz(ic * 31 + p * 7 + w, 9) < 0.7);
          const cv = puerta ? cm.clone().lerp(tonos.techo, 0.6).multiplyScalar(0.55) : lit ? cLuz.clone() : tonos.agua.clone().lerp(tonos.asfalto, 0.6).multiplyScalar(0.7);
          caja(A, uc - a, uc + a, v0 - 0.06, v0 + 0.02, z0, z1, cv);
          caja(A, uc - a - 0.12, uc + a + 0.12, v0 - 0.12, v0, z0 - 0.12, z0, cm.clone().lerp(tonos.linea, 0.2));   // repisa/marco
        }
        return { u0, u1, v0, v1, alto };
      };
      let u = -L + 0.6, ic = 0;
      while (u < L - 3) {
        let ancho = 5 + 4 * hz(ic, 11);
        if (casaCae && u < -4.5 && u + ancho > -4.5) ancho = -4.5 - u;
        if (casaCae && u >= -4.5 && u < 4.5) { u = 4.5; continue; }
        const u1 = Math.min(L - 0.6, u + ancho);
        if (u1 - u > 2.4) casa(acc, u, u1 - 0.15, 1 + (hz(ic, 12) < 0.45 ? 1 : 0), ic);
        u = u1; ic++;
      }
      // postes y cables a lo largo de la acera
      const postes = [];
      for (let up = -L + 5; up < L - 2; up += 13) postes.push(up + 1.5 * (hz(Math.round(up), 13) - 0.5));
      const cPoste = tonos.muro.clone().lerp(tonos.linea, 0.3).multiplyScalar(0.8), cCable = tonos.asfalto.clone().multiplyScalar(0.5);
      for (const up of postes) {
        caja(acc, up - 0.13, up + 0.13, 5.6, 5.86, 0.15, 8.6, cPoste);
        caja(acc, up - 0.07, up + 0.07, 4.9, 6.6, 7.9, 8.05, cPoste);
        caja(acc, up - 0.25, up + 0.25, 4.6, 5.05, 7.2, 7.45, noche ? cLuz : cPoste.clone().multiplyScalar(0.8));   // lámpara
      }
      for (let i = 0; i + 1 < postes.length; i++) for (const [vv, zz] of [[5.05, 7.95], [6.45, 7.95], [5.73, 7.4]]) {
        const a = postes[i], b = postes[i + 1], n = 8;
        for (let s = 0; s < n; s++) {
          const ua = a + (b - a) * s / n, ub = a + (b - a) * (s + 1) / n, ca = 0.45 * Math.sin(Math.PI * s / n), cb = 0.45 * Math.sin(Math.PI * (s + 1) / n);
          caja(acc, ua, ub, vv - 0.025, vv + 0.025, zz - Math.max(ca, cb) - 0.03, zz - Math.min(ca, cb) + 0.03, cCable);
        }
      }
      G.quieto = malla.poner(acc, malla.material({}), 3);
      // la casa de tres pisos que cae (aparte, con su propia matriz)
      if (casaCae) {
        const A2 = malla.nueva(); const cs = casa(A2, -4.3, 4.3, 3, 977);
        G.casa = malla.poner(A2, malla.material({}), 3); G.casa.matrixAutoUpdate = false; G.casaD = cs;
      }
    }

    // ======== EL AGUA DEL COLECTOR: una franja a lo largo del fondo que corre (bandas que avanzan)
    const UW = pasos(-L + 0.05, L - 0.05, 0.5), zW = ZCOL - 0.55 * RCOL, vW = Math.sqrt(RCOL * RCOL - (zW - ZCOL) * (zW - ZCOL));
    G.UW = UW; G.zW = zW; G.vW = vW;
    G.agua = dinamica(UW.length * 2, rejilla(UW.length, 2), 5, malla.material({ desfase: 1 }));
    // ======== LA GRIETA: una cinta quebrada sobre la corona, en el acento
    const NG = 22; G.NG = NG; G.grU = []; G.grZ = [];
    for (let i = 0; i <= NG; i++) { G.grU.push(-2.4 + 4.8 * i / NG); G.grZ.push(ZCORONA - 0.12 + 0.22 * (hz(i, 31) - 0.5)); }
    const matG = malla.material({ desfase: 2 }); if (matG.uniforms && matG.uniforms.uBrillo) matG.uniforms.uBrillo.value = noche || oscuro ? 1.6 : 1.25;
    G.grieta = dinamica((NG + 1) * 2, rejilla(NG + 1, 2), 7, matG);
    // ======== GOTAS (agua que sale por la grieta) y TERRONES (la tierra que se va): mallas instanciadas
    const geoG = new THREE.IcosahedronGeometry(1, 1);
    const mG = new THREE.MeshBasicMaterial({ color: cAguaV, transparent: true, opacity: 0.9, depthWrite: false });
    G.gotas = new THREE.InstancedMesh(geoG, mG, 48); G.gotas.frustumCulled = false; G.gotas.renderOrder = 8; scene.add(G.gotas);
    const mT = new THREE.MeshBasicMaterial({ color: cTierra.clone().multiplyScalar(0.8) });
    G.terrones = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), mT, 40); G.terrones.frustumCulled = false; G.terrones.renderOrder = 7; scene.add(G.terrones);
    G.cero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < 48; i++) G.gotas.setMatrixAt(i, G.cero);
    for (let i = 0; i < 40; i++) G.terrones.setMatrixAt(i, G.cero);
    // ======== LOSAS de la costra que caen (geometría que se rehace en cada cuadro)
    const tri = (geo) => Array.from(geo.toNonIndexed().attributes.position.array);
    G.T = tri(new THREE.BoxGeometry(1, 1, 1));
    G.losas = [];
    for (let i = 0; i < 18; i++) {
      const a = hz(i, 41) * Math.PI, rr = 0.15 + 0.75 * Math.sqrt(hz(i, 42));
      const uu = Math.cos(a * 2) * RUF * rr * 0.92, vv = Math.abs(Math.sin(a * 2)) * RVF * rr * 0.9 + 0.3;
      G.losas.push({ u: uu, v: Math.min(RVF - 0.4, vv), rr, lx: 1.4 + 1.6 * hz(i, 43), lz: 1.0 + 1.4 * hz(i, 44), ly: 0.35 + 0.25 * hz(i, 45),
        q: [hz(i, 46) * 2 - 1, hz(i, 47) * 6.28, hz(i, 48) * 2 - 1], c: (vv > ACERA ? cAcera : cAsf).clone().multiplyScalar(0.85 + 0.25 * hz(i, 49)) });
    }
    const NTL = G.losas.length * G.T.length / 9;
    G.losa = dinamica(NTL * 3, [], 6); G.losa.geometry.setIndex(null);
    // ======== POLVO
    G.polvo = [];
    const geoP = new THREE.IcosahedronGeometry(1, 2);
    for (let i = 0; i < 14; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: cPolvo.clone().multiplyScalar(0.9 + 0.2 * hz(i, 51)), transparent: true, opacity: 0, depthWrite: false });
      const m = new THREE.Mesh(geoP, mat); m.frustumCulled = false; m.renderOrder = 9; m.visible = false; scene.add(m);
      G.polvo.push({ m, k0: 0.12 + 0.45 * hz(i, 52), u: (hz(i, 53) - 0.5) * 2 * RUF * 0.8, v: 0.5 + hz(i, 54) * RVF * 0.8, r0: 1.4 + 1.6 * hz(i, 55), sube: 1.2 + 1.5 * hz(i, 56), der: (hz(i, 57) - 0.5) * 2 });
    }
    // ======== VECINOS: de pie mirando al centro; al ceder la calzada se alejan y se quedan lejos
    const NP = Math.max(0, Math.min(12, evs.reduce((a, e) => Math.max(a, e.gente === undefined ? 6 : e.gente | 0), 0)));
    G.gente = [];
    for (let i = 0; i < NP; i++) {
      const s = i % 2 ? 1 : -1, enAcera = hz(i, 61) < 0.55;
      const v = enAcera ? 4.5 + 1.8 * hz(i, 62) : 0.8 + 2.6 * hz(i, 62);
      const u0 = s * (RUF + 0.9 + 5.5 * hz(i, 63));
      G.gente.push({ s, v, u0, lejos: 7 + 5 * hz(i, 64), vel: 2.1 + 0.7 * hz(i, 65), dt: 0.25 * hz(i, 66) });
    }
    G.flota = NP ? ctx.flota("persona", NP, { tamano: K, orden: 6, semilla: (sem % 991),
      pose: (i, t) => { const g = G.gente[i]; return g && G.posGente(g, t).mov ? "caminar" : "de_pie"; } }) : null;
    G.posGente = (g, t) => {
      const a = G.huyen ? t - (G.tHuye + g.dt) : -1;
      if (a <= 0) return { u: g.u0, mov: false, mira: -g.s };
      const d = Math.min(g.lejos, a * g.vel);
      return { u: g.u0 + g.s * d, mov: d < g.lejos, mira: d < g.lejos ? g.s : -g.s };
    };
    G.tmp = { m: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), v: new THREE.Vector3(), s: new THREE.Vector3(), ax: new THREE.Vector3() };
    return G;
  }

  // el avance de las tres fases en t (una fase posterior completa las anteriores)
  function estado(G, t) {
    let g = G.avance("grieta", t), c = G.avance("caverna", t);
    const k = G.avance("colapso", t);
    c = Math.max(c, Math.min(1, 4 * k)); g = Math.max(g, Math.min(1, 4 * c));
    return [g, c, k];
  }

  // ---------- un cuadro
  function dibujar(t, G, ctx) {
    const { sombra } = ctx, { E, nW, M } = G;
    const [g, c, k] = estado(G, t);
    const H = G.huecos(c, k);
    const humedo = (u, z) => { const rw = 0.6 + 3.2 * g + 3.0 * c, d = Math.hypot(u / 1.4, (z - ZCORONA) * 1.0); return (g > 0.01 ? 1 - liso(0.55 * rw, rw, d) : 0) * Math.min(1, 1.5 * g); };
    const vbH = (u, z) => {
      let vb = 0;
      const dz = z - ZCOL;
      if (Math.abs(dz) < RCOL) vb = Math.sqrt(RCOL * RCOL - dz * dz);
      if (H.on) { const q = 1 - (u / H.Ru) ** 2 - ((z - H.zc) / H.Rz) ** 2; if (q > 0) vb = Math.max(vb, H.Rv * Math.sqrt(q)); }
      return Math.min(vb, B - 0.6);
    };
    // ===== el bloque
    if (G.bloque) {
      const { US, ZS, VS } = G, NZ = ZS.length, NV = VS.length;
      const pos = G.cara.geometry.attributes.position.array, col = G.cara.geometry.attributes.color.array;
      for (let i = 0; i < US.length; i++) for (let j = 0; j < NZ; j++) {
        const u = US[i], z = ZS[j], q = i * NZ + j, vb = vbH(u, z), P = E(u, vb, z);
        pos[q * 3] = P[0]; pos[q * 3 + 1] = P[1]; pos[q * 3 + 2] = P[2];
        let cc = G.baseCara[i][j];
        const dz = Math.abs(z - ZCOL), enTubo = dz < RCOL && vb <= Math.sqrt(Math.max(0, RCOL * RCOL - dz * dz)) + 1e-3 && vb > 0;
        if (dz >= RCOL && dz < RCOL + PARED) cc = G.cConc;                      // el anillo del colector en la cara
        else if (enTubo) cc = G.cConc.clone().multiplyScalar(0.6 + 0.25 * (1 - vb / RCOL));
        const w = humedo(u, z);
        let r = cc.r, gg = cc.g, b = cc.b;
        if (w > 0) { r += (G.cHumedo.r - r) * w * 0.8; gg += (G.cHumedo.g - gg) * w * 0.8; b += (G.cHumedo.b - b) * w * 0.8; }
        const ao = vb > 0 && !enTubo ? 0.42 + 0.4 * Math.exp(-vb / 2.2) : 1;   // lo hondo del hueco, más oscuro
        const l = vb > 0 && !enTubo ? 0.85 : sombra(...nW(0, -1, 0));
        col[q * 3] = r * ao * l; col[q * 3 + 1] = gg * ao * l; col[q * 3 + 2] = b * ao * l;
      }
      G.cara.geometry.attributes.position.needsUpdate = true; G.cara.geometry.attributes.color.needsUpdate = true; G.cara.visible = true;
      // la tapa: se pandea sobre la caverna y cae al cráter del centro afuera
      const pT = G.tapa.geometry.attributes.position.array, cT = G.tapa.geometry.attributes.color.array;
      for (let i = 0; i < US.length; i++) for (let j = 0; j < NV; j++) {
        const u = US[i], v = VS[j], q = i * NV + j, z0 = v >= ACERA ? 0.17 : 0;
        let z = z0;
        const qf = 1 - (u / G.RUF) ** 2 - (v / G.RVF) ** 2 - (G.ZCF / G.RZF) ** 2;
        const rr = Math.sqrt((u / G.RUF) ** 2 + (v / G.RVF) ** 2);
        if (c > 0 && rr < 0.95) z -= 0.28 * c * (1 - rr * rr) * (1 - liso(0, 0.2, k));            // la costra se pandea
        let fk = 0;
        if (qf > 0 && k > 0) {
          fk = liso(0.04 + 0.32 * rr, 0.42 + 0.32 * rr, k);
          const piso = G.ZCF - G.RZF * Math.sqrt(Math.max(0, 1 - (u / G.RUF) ** 2 - (v / G.RVF) ** 2)) + 0.45 + 0.4 * G.hz(i * 131 + j, 71);
          z = z + (piso - z) * fk * fk;
        }
        const P = E(u, v, z); pT[q * 3] = P[0]; pT[q * 3 + 1] = P[1]; pT[q * 3 + 2] = P[2];
        const cc = G.baseTapa[i][j], sc = fk > 0.5 ? 0.62 : 1;
        cT[q * 3] = cc.r * sc; cT[q * 3 + 1] = cc.g * sc; cT[q * 3 + 2] = cc.b * sc;
      }
      // sombreado de la tapa (normales por diferencias)
      for (let i = 0; i < US.length; i++) for (let j = 0; j < NV; j++) {
        const q = i * NV + j, qa = Math.max(0, i - 1) * NV + j, qb = Math.min(US.length - 1, i + 1) * NV + j, qc = i * NV + Math.max(0, j - 1), qd = i * NV + Math.min(NV - 1, j + 1);
        const ax = pT[qb * 3] - pT[qa * 3], ay = pT[qb * 3 + 1] - pT[qa * 3 + 1], az = pT[qb * 3 + 2] - pT[qa * 3 + 2];
        const bx = pT[qd * 3] - pT[qc * 3], by = pT[qd * 3 + 1] - pT[qc * 3 + 1], bz = pT[qd * 3 + 2] - pT[qc * 3 + 2];
        let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
        const nn = Math.hypot(nx, ny, nz) || 1; nx /= nn; ny /= nn; nz /= nn; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const l = sombra(nx, ny, nz); cT[q * 3] *= l; cT[q * 3 + 1] *= l; cT[q * 3 + 2] *= l;
      }
      G.tapa.geometry.attributes.position.needsUpdate = true; G.tapa.geometry.attributes.color.needsUpdate = true; G.tapa.visible = true;
      // la casa que cae: se inclina hacia el cráter (gira sobre su arista del frente) y se hunde
      if (G.casa) {
        const kc = liso(0.3, 0.95, k), ang = 0.95 * kc * kc, baja = 9.5 * kc * kc * kc;
        const [px, pz, py] = E(0, CASAS, 0.15), A = nW(1, 0, 0), T = G.tmp;
        T.ax.set(A[0], 0, A[2]).normalize(); T.q.setFromAxisAngle(T.ax, ang);
        const m = T.m.makeTranslation(px, pz - baja * M, py).multiply(new ctx.THREE.Matrix4().makeRotationFromQuaternion(T.q)).multiply(new ctx.THREE.Matrix4().makeTranslation(-px, -pz, -py));
        G.casa.matrix.copy(m);
      }
    }
    // ===== el agua del colector: corre siempre; en el cráter, cortada
    {
      const pA = G.agua.geometry.attributes.position.array, cA = G.agua.geometry.attributes.color.array, n2 = 2;
      const rio = G.huecos(c, k), corte = k > 0.15 ? rio.Ru * Math.sqrt(Math.max(0, 1 - ((G.zW - rio.zc) / rio.Rz) ** 2)) * liso(0.15, 0.6, k) : 0;
      for (let i = 0; i < G.UW.length; i++) for (let s = 0; s < n2; s++) {
        const u = G.UW[i], q = i * n2 + s, fuera = Math.abs(u) < corte;
        const P = E(u, s ? G.vW : 0.02, G.zW - (fuera ? 4 : 0)); pA[q * 3] = P[0]; pA[q * 3 + 1] = P[1]; pA[q * 3 + 2] = P[2];
        const b = 0.5 + 0.5 * Math.sin((u - 2.2 * t) * 1.3 + (s ? 0.8 : 0)), cc = G.cAgua.clone().lerp(G.cAguaV, 0.45 * b);
        cA[q * 3] = cc.r; cA[q * 3 + 1] = cc.g; cA[q * 3 + 2] = cc.b;
      }
      G.agua.geometry.attributes.position.needsUpdate = true; G.agua.geometry.attributes.color.needsUpdate = true; G.agua.visible = true;
    }
    // ===== la grieta: se abre del centro a los lados; en el acento durante la grieta, luego oscura
    {
      const pG = G.grieta.geometry.attributes.position.array, cG = G.grieta.geometry.attributes.color.array;
      const abre = liso(0, 0.7, g), vivo = g > 0 && c < 0.6 ? 1 - liso(0.1, 0.6, c) : 0;
      const pulso = 0.8 + 0.2 * Math.cos(t * 5.0);
      const cc = G.cAcento.clone().lerp(G.cHumedo, 1 - vivo).multiplyScalar(vivo > 0 ? pulso : 0.6);
      for (let i = 0; i <= G.NG; i++) for (let s = 0; s < 2; s++) {
        const u = G.grU[i] * abre, w = (0.08 + 0.12 * abre) * (1 - Math.abs(G.grU[i]) / 2.6);
        const P = E(u, -0.04, G.grZ[i] + (s ? w : -w)); const q = i * 2 + s;
        pG[q * 3] = P[0]; pG[q * 3 + 1] = P[1]; pG[q * 3 + 2] = P[2]; cG[q * 3] = cc.r; cG[q * 3 + 1] = cc.g; cG[q * 3 + 2] = cc.b;
      }
      G.grieta.geometry.attributes.position.needsUpdate = true; G.grieta.geometry.attributes.color.needsUpdate = true;
      G.grieta.visible = g > 0.01 && k < 0.5;
    }
    // ===== gotas: suben de la grieta y se abren en la tierra mojada (ciclos fijos de t)
    {
      const T = G.tmp, kg = g > 0.01 ? Math.min(1, 2 * g) * (1 - liso(0.3, 0.9, c)) : 0;
      for (let i = 0; i < 48; i++) {
        if (kg <= 0.01) { G.gotas.setMatrixAt(i, G.cero); continue; }
        const vida = 1.1 + 0.6 * G.hz(i, 81), f = ((t / vida + G.hz(i, 82)) % 1 + 1) % 1;
        const u0 = (G.hz(i, 83) - 0.5) * 4.4 * liso(0, 0.7, g), ang = (G.hz(i, 84) - 0.5) * 2.2;
        const d = f * (0.6 + 2.6 * g + 1.5 * G.hz(i, 85)), u = u0 + Math.sin(ang) * d, z = ZCORONA + Math.cos(ang) * d * 0.9;
        const P = E(u, -0.12, z), rr = 0.11 * M * (1 - 0.6 * f) * kg;
        T.v.set(P[0], P[1], P[2]); T.s.set(rr, rr, rr); T.q.identity();
        G.gotas.setMatrixAt(i, T.m.compose(T.v, T.q, T.s));
      }
      G.gotas.instanceMatrix.needsUpdate = true;
    }
    // ===== terrones: caen del techo de la caverna al colector y se van con el agua
    {
      const T = G.tmp, kt = c > 0.02 ? (1 - liso(0.85, 1, c)) * (k < 0.05 ? 1 : 0) : 0, Hc = G.huecos(c, 0);
      for (let i = 0; i < 40; i++) {
        if (kt <= 0.01) { G.terrones.setMatrixAt(i, G.cero); continue; }
        const vida = 2.2 + G.hz(i, 91), f = ((t / vida + G.hz(i, 92)) % 1 + 1) % 1;
        const u0 = (G.hz(i, 93) - 0.5) * 1.6 * Hc.Ru, techo = Hc.zc + Hc.Rz * Math.sqrt(Math.max(0, 1 - (u0 / Hc.Ru) ** 2)) - 0.2;
        const v0 = 0.3 + 0.8 * G.hz(i, 94) * Math.max(0.5, Math.min(Hc.Rv, RCOL));
        let u, z, v;
        if (f < 0.35) { const a = f / 0.35; u = u0; v = v0; z = techo + (G.zW + 0.15 - techo) * a * a; }
        else { const a = (f - 0.35) / 0.65; u = u0 + a * 14; v = Math.min(v0, G.vW * 0.8); z = G.zW + 0.12; }
        if (Math.abs(u) > L - 0.5) { G.terrones.setMatrixAt(i, G.cero); continue; }
        const P = E(u, v, z), rr = (0.12 + 0.14 * G.hz(i, 95)) * M * kt;
        T.v.set(P[0], P[1], P[2]); T.s.set(rr, rr * 0.8, rr); T.e.set(f * 9, G.hz(i, 96) * 6, f * 5); T.q.setFromEuler(T.e);
        G.terrones.setMatrixAt(i, T.m.compose(T.v, T.q, T.s));
      }
      G.terrones.instanceMatrix.needsUpdate = true;
    }
    // ===== losas: se sueltan con la costra y caen dando tumbos al fondo
    {
      const T = G.tmp, pL = G.losa.geometry.attributes.position.array, cL = G.losa.geometry.attributes.color.array, V = G.T;
      let n = 0;
      if (k > 0.02) for (const s of G.losas) {
        const fk = liso(0.04 + 0.32 * s.rr, 0.42 + 0.32 * s.rr, k); if (fk <= 0) continue;
        const piso = G.ZCF - G.RZF * Math.sqrt(Math.max(0, 1 - (s.u / G.RUF) ** 2 - (s.v / G.RVF) ** 2)) + 0.5 + s.ly;
        const z = (s.v >= ACERA ? 0.17 : 0) + 0.1 + (piso - 0.1) * fk * fk, gira = fk * fk;
        const P = E(s.u, s.v, z);
        T.e.set(s.q[0] * 1.1 * gira, s.q[1] * gira, s.q[2] * 0.9 * gira); T.q.setFromEuler(T.e);
        T.v.set(P[0], P[1], P[2]); T.s.set(s.lx * M, s.ly * M, s.lz * M);
        const m = T.m.compose(T.v, T.q, T.s).elements;
        for (let o = 0; o < V.length; o += 9) {
          const pt = [];
          for (let zz = 0; zz < 3; zz++) { const a = V[o + zz * 3], b = V[o + zz * 3 + 1], cc = V[o + zz * 3 + 2];
            pt.push([m[0] * a + m[4] * b + m[8] * cc + m[12], m[1] * a + m[5] * b + m[9] * cc + m[13], m[2] * a + m[6] * b + m[10] * cc + m[14]]); }
          const e1 = [pt[1][0] - pt[0][0], pt[1][1] - pt[0][1], pt[1][2] - pt[0][2]], e2 = [pt[2][0] - pt[0][0], pt[2][1] - pt[0][1], pt[2][2] - pt[0][2]];
          const nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0], nn = Math.hypot(nx, ny, nz) || 1;
          const l = sombra(nx / nn, ny / nn, nz / nn);
          for (let zz = 0; zz < 3; zz++) { pL.set(pt[zz], n * 9 + zz * 3); cL[n * 9 + zz * 3] = s.c.r * l; cL[n * 9 + zz * 3 + 1] = s.c.g * l; cL[n * 9 + zz * 3 + 2] = s.c.b * l; }
          n++;
        }
      }
      G.losa.geometry.setDrawRange(0, n * 3);
      G.losa.geometry.attributes.position.needsUpdate = true; G.losa.geometry.attributes.color.needsUpdate = true; G.losa.visible = n > 0;
    }
    // ===== polvo: sube del cráter al caer la costra y se va
    for (const p of G.polvo) {
      const a = (k - p.k0) * 4;
      if (!G.conPolvo || k <= p.k0 || k <= 0) { p.m.visible = false; continue; }
      // la edad de la bocanada, en avance del colapso desde que nace
      const op = 0.34 * liso(0, 0.3, a) * Math.exp(-Math.max(0, a) / 1.6);
      if (op < 0.01) { p.m.visible = false; continue; }
      const r = p.r0 * M * (0.8 + 0.6 * a), P = E(p.u + p.der * a, p.v + 0.3 * a, -1.5 + p.sube * a);
      p.m.position.set(P[0], P[1], P[2]); p.m.scale.set(r * 1.3, r * 0.85, r * 1.3); p.m.material.opacity = op; p.m.visible = true;
    }
    // ===== vecinos
    if (G.flota) {
      G.gente.forEach((gg, i) => {
        const st = G.posGente(gg, t), [x, y] = G.W2(st.u, gg.v), z = G.y0 + (D + (gg.v >= ACERA ? 0.17 : 0)) * M;
        const dx = st.mira * Math.cos((G.e0.rumbo || 0) * Math.PI / 180), dy = st.mira * Math.sin((G.e0.rumbo || 0) * Math.PI / 180);
        G.flota.poner(i, x, y, dx, dy, 1, 0, st.mov ? gg.vel : 0, { z });
      });
      G.flota.listo && G.flota.listo();
    }
  }

  MAQ.EVENTOS.socavar = {
    orden: 46,
    armar(ctx, lista) {
      const grupos = new Map();
      for (const e of [...lista].sort((a, b) => a.t - b.t)) {
        const k = e.pieza ? "p:" + e.pieza : "l:" + e.x + "|" + e.y;
        if (!grupos.has(k)) grupos.set(k, []);
        grupos.get(k).push(e);
      }
      let i = 0; const G = [];
      for (const [, evs] of grupos) G.push(armarGrupo(ctx, evs, i++));
      return { G };
    },
    // las fases a la pieza (la pieza las lee en su `en`); el dibujo va en `en`, que corre en cada cuadro (también antes de t)
    aplicar(t, e, ctx, st) {
      if (!st || !e.pieza || typeof ctx.fase !== "function") return;
      for (const G of st.G) if (G.pid === e.pieza && G.evs[0] === e) {
        const [g, c, k] = estado(G, t);
        ctx.fase(G.pid, "grieta", g); ctx.fase(G.pid, "caverna", c); ctx.fase(G.pid, "colapso", k);
        // el avance que lee la pieza socavon (su f / 2): la grieta, la caverna y el colapso en tramos seguidos
        const f = k > 0 ? 0.95 + 1.05 * k : c > 0 ? 0.15 + 0.8 * c : 0.15 * g;
        if (f > 0) ctx.fase(G.pid, "socavar", f / 2);
      }
    },
    en(t, st, ctx) {
      if (!st) return;
      for (const G of st.G) if (!G.solo_fases) dibujar(t, G, ctx);
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
