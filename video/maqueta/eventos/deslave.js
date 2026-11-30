// Evento «deslave» (ficha: deslave.json; reglas: scripts/maqueta_tipos/deslave.py): el cerro cae sobre la carretera. De
// una berma de un corte (una pieza `taludcorte`, o un desprendimiento y un pie sueltos) se suelta una masa de tierra
// (un solo suelo arenoso, sin estratos) con trozos del revestimiento de concreto de la berma; cae por la cara, se
// amontona contra el pie y se extiende sobre los carriles del pie hasta el borde del último que cubre. En la pared queda la
// cicatriz de tierra fresca y el borde roto del concreto; al chocar sube el polvo. Los carros de esos carriles frenan antes
// del material (el `frenar` que agrega deslave.py) y lo que quedó debajo se esconde (ctx.ocultar).
// - LA MASA: una malla en coordenadas del deslave (s: unidades desde el desprendimiento, en planta, hacia el pie y más allá;
//   w: −1…1 a lo largo de la vía), posada sobre ctx.altura (el relieve de la pieza). Si el suelo no trae la caída (la
//   pieza no publica su relieve), la cara es una recta de `alto` en `sp`. El frente va en frente(x) (la MISMA cuenta que
//   deslave.py): cae acelerando hasta el pie y se extiende frenando; detrás, en la cara, la capa escurre y se va.
// - EL DEPÓSITO: una cuña contra el pie (a pendiente de reposo) y un lóbulo sobre la vía que se adelgaza hasta el frente.
// Seek puro: todo sale de t − e.t; el azar es ctx.hash. Sin colores escritos.
(function (MAQ) {
  const XR = 0.36, XF = 0.82, RAMPA = 3.5, NW = 41, REPOSO = Math.tan(36 * Math.PI / 180);
  const liso = (a, b, x) => { if (b <= a) return x >= b ? 1 : 0; const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const sq = (v) => v * v;
  const frente = (x, sp, sf, s0) => {
    x = Math.min(1, Math.max(0, x));
    if (x <= XR) return s0 + (sp - s0) * sq(x / XR);
    const u = Math.min(1, (x - XR) / (XF - XR)); return sp + (sf - sp) * (1 - sq(1 - u));
  };

  // los tonos de tierra del estilo; si el estilo no los trae (plano: tierra_* = fondo, sin color), una tierra ocre mezclada
  // de sus variables (medio + mal, apagada hacia el fondo) que se separa de la cara azul y del asfalto oscuro
  function tierras(ctx) {
    const { lin, COL } = ctx, f = lin(COL.fondo), m = lin(COL.tierra_media || COL.fondo);
    const sin = ctx.ES.modo === 4 || Math.abs(m.r - f.r) + Math.abs(m.g - f.g) + Math.abs(m.b - f.b) < 0.02;
    if (!sin) return { sin, media: lin(COL.tierra_media), alta: lin(COL.tierra_alta) };
    const ocre = lin(COL.medio || COL.luces).lerp(lin(COL.mal || COL.acento), 0.22).lerp(f, 0.58);
    return { sin, media: ocre.clone().multiplyScalar(0.82), alta: ocre.clone().lerp(lin(COL.medio || COL.luces), 0.15) };
  }

  function preparar(ctx, e, ie) {
    const { THREE, malla, tonos, lin, COL, ES, hash, scene, metros } = ctx;
    const oscuro = ES.modo === 1, noche = !!ES.noche, M = metros(1);
    const hz = (i, k) => hash(i + 6151 * (ie + 1) + (e.semilla | 0) * 137, k);
    const alt = ctx.altura || ctx.suelo;
    const SP = e.sp, SF = e.sp + e.reach, S0 = Math.min(0.3 * SP, 6 * M), H = e.alto, HD = e.hd;
    const P = (s, w, h) => [e.x0 + e.dx * s + e.tx * w * h, e.y0 + e.dy * s + e.ty * w * h];
    const zPie = alt(e.x0 + e.dx * SP, e.y0 + e.dy * SP);
    const medida = alt(e.x0, e.y0) - zPie, sintetica = medida < 0.5 * H;     // ¿el suelo trae la caída?
    const pend = H / Math.max(SP, 1e-3);                                         // pendiente de la cara (vertical / planta)
    const suelo = (s, x, y) => (sintetica && s < SP) ? Math.max(alt(x, y), zPie + H * (1 - s / SP)) : alt(x, y);
    const hw = (s) => s < SP ? e.hw0 * (0.62 + 0.38 * liso(0, SP, s)) : e.hw0 * (1 + 0.06 * liso(SP, SF, s));
    const ruido = (a, b, cel, k) => {
      const fx = a / cel, fy = b / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
      const v = (p, q) => hz((p & 4095) * 4099 + (q & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
    };
    // el frente del lóbulo: las orillas se atrasan y el borde ondula (ilustrativo)
    // lóbulos de hasta ≈ 2.2 m: el borde no corre paralelo a una raya, así no se cuentan carriles (solo se atrasa)
    const finW = (w, n) => SF - 0.14 * e.reach * w * w - 0.25 * M * n - (0.4 + 1.8 * ruido(w * 7, 0, 1, 31)) * M;
    // el depósito final (espesor vertical, unidades) en (s, w)
    const lat = (w) => Math.pow(Math.max(0, 1 - w * w), 0.6);
    const deposito = (s, w, G, n) => {
      const f = lat(w) * (0.88 + 0.24 * n);
      if (s >= SP) {
        const q = (s - SP) / Math.max(1e-3, finW(w, n) - SP);
        if (q >= 1) return -1;
        const perfil = q < 0.18 ? 0.9 + 0.1 * q / 0.18 : 1 - Math.pow((q - 0.18) / 0.82, 1.5);
        return HD * f * perfil;
      }
      const tope = zPie + HD * f * 0.95 + REPOSO * (SP - s);                   // la cuña contra la cara
      return Math.min(tope - G, 0.9 * H);
    };

    const T0 = tierras(ctx);
    const cTierra = T0.media.clone().lerp(tonos.arena, T0.sin ? 0 : 0.42).multiplyScalar(oscuro ? 1.2 : 0.86);  // húmeda
    const cTierra2 = cTierra.clone().lerp(tonos.asfalto, T0.sin ? 0.12 : 0.25).multiplyScalar(0.85);
    const cFresca = T0.alta.clone().lerp(tonos.arena, T0.sin ? 0 : 0.3).multiplyScalar(oscuro ? 1.15 : 0.95);
    const cCicat = cFresca.clone().lerp(cTierra2, 0.35);
    const cConcreto = (T0.sin ? lin(COL.fondo).lerp(lin(COL.linea), 0.42) : tonos.muro.clone()).lerp(tonos.arena, 0.2).multiplyScalar(oscuro ? 1.05 : 0.98);
    const cConcHum = cConcreto.clone().lerp(tonos.asfalto, 0.3);
    const cPolvo = cFresca.clone().lerp(tonos.arena, 0.4).multiplyScalar(noche ? 0.55 : 1.0);

    // ---- la malla de la masa
    const PASO = Math.max(0.35 * M, Math.min(0.9 * M, SF / 70));
    const NS = Math.max(4, Math.ceil(SF / PASO) + 2), NV = NS * NW;
    const XY = new Float32Array(NV * 2), G = new Float32Array(NV), S = new Float32Array(NS), N1 = new Float32Array(NV);
    const D = new Float32Array(NV), base = new Float32Array(NV * 3);
    for (let j = 0; j < NS; j++) {
      const s = Math.min(SF + 0.4 * M, j * PASO), h = hw(s); S[j] = s;
      for (let i = 0; i < NW; i++) {
        const w = -1 + 2 * i / (NW - 1), q = j * NW + i, [x, y] = P(s, w, h);
        XY[q * 2] = x; XY[q * 2 + 1] = y; G[q] = suelo(s, x, y);
        const n1 = ruido(s / M, w * h / M, 3.5, 11), n2 = ruido(s / M, w * h / M, 1.2, 12);
        N1[q] = n1; D[q] = deposito(s, w, G[q], n1);
        const c = cTierra.clone().lerp(cTierra2, Math.min(1, Math.max(0, 1.3 * n1 - 0.2))).multiplyScalar(0.9 + 0.2 * n2);
        base[q * 3] = c.r; base[q * 3 + 1] = c.g; base[q * 3 + 2] = c.b;
      }
    }
    const idx = [];
    for (let j = 0; j + 1 < NS; j++) for (let i = 0; i + 1 < NW; i++) { const a = j * NW + i, b = a + 1, c = a + NW, d = c + 1; idx.push(a, c, b, b, c, d); }
    const mk = (nv) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(nv * 3), 3));
      g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(nv * 3), 3));
      g.setIndex(nv > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1));
      const m = new THREE.Mesh(g, malla.material({})); m.frustumCulled = false; m.renderOrder = 3; m.visible = false; scene.add(m); return m;
    };
    const masa = mk(NV);

    // ---- la cicatriz en la pared: una lámina pegada a la cara, de la berma hacia abajo, que aparece al soltarse
    const SC = SP * 0.62, NSc = Math.max(3, Math.ceil(SC / PASO) + 1), NVc = NSc * NW, cic = [];
    for (let j = 0; j < NSc; j++) {
      const s = SC * j / (NSc - 1), h = hw(s) * 0.96;
      for (let i = 0; i < NW; i++) {
        const w = -1 + 2 * i / (NW - 1), [x, y] = P(s, w, h), n = ruido(s / M, w * h / M, 2.2, 21);
        const borde = Math.abs(w) > 0.86 + 0.1 * n || s < 0.05 * SC;
        cic.push({ x, y, z: suelo(s, x, y), borde, n, s, w });
      }
    }
    const idxC = [];
    for (let j = 0; j + 1 < NSc; j++) for (let i = 0; i + 1 < NW; i++) { const a = j * NW + i, b = a + 1, c = a + NW, d = c + 1; idxC.push(a, c, b, b, c, d); }
    const gC = new THREE.BufferGeometry(), pC = new Float32Array(NVc * 3), cC = new Float32Array(NVc * 3);
    gC.setAttribute("position", new THREE.BufferAttribute(pC, 3)); gC.setAttribute("color", new THREE.BufferAttribute(cC, 3));
    gC.setIndex(new THREE.BufferAttribute(new Uint32Array(idxC), 1));
    const cicat = new THREE.Mesh(gC, malla.material({})); cicat.frustumCulled = false; cicat.renderOrder = 2; cicat.visible = false; scene.add(cicat);
    const lev = 0.12 * M * Math.sqrt(1 + pend * pend);       // la lámina va apenas delante de la cara
    for (let q = 0; q < NVc; q++) {
      const c = cic[q]; pC[q * 3] = c.x; pC[q * 3 + 1] = c.z + lev * (c.borde ? 0.3 : 1); pC[q * 3 + 2] = -c.y;
    }
    // sombreado de la cicatriz (fijo: la lámina no se mueve)
    for (let j = 0; j < NSc; j++) for (let i = 0; i < NW; i++) {
      const q = j * NW + i, qa = j * NW + Math.max(0, i - 1), qb = j * NW + Math.min(NW - 1, i + 1);
      const qc = Math.max(0, j - 1) * NW + i, qd = Math.min(NSc - 1, j + 1) * NW + i;
      const ax = pC[qb * 3] - pC[qa * 3], ay = pC[qb * 3 + 1] - pC[qa * 3 + 1], az = pC[qb * 3 + 2] - pC[qa * 3 + 2];
      const bx = pC[qd * 3] - pC[qc * 3], by = pC[qd * 3 + 1] - pC[qc * 3 + 1], bz = pC[qd * 3 + 2] - pC[qc * 3 + 2];
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
      const nn = Math.hypot(nx, ny, nz) || 1; nx /= nn; ny /= nn; nz /= nn; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
      const l = ctx.sombra(nx, ny, nz), c = cic[q];
      const k = c.borde ? 0.75 : 1, col = cCicat.clone().lerp(cFresca, 0.5 * c.n).multiplyScalar((0.85 + 0.25 * c.n) * k);
      if (Math.abs(Math.sin(c.w * 9 + c.n * 3)) < 0.12) col.lerp(cTierra2, 0.5);   // surcos de lo que escurrió
      cC[q * 3] = col.r * l; cC[q * 3 + 1] = col.g * l; cC[q * 3 + 2] = col.b * l;
    }

    // ---- trozos: losas del revestimiento de la berma, terrones; y el borde roto del concreto que queda arriba
    const tri = (geo) => Array.from(geo.toNonIndexed().attributes.position.array);
    const T = { caja: tri(new THREE.BoxGeometry(1, 1, 1)), roca: tri(new THREE.IcosahedronGeometry(1, 0)), terron: tri(new THREE.DodecahedronGeometry(1, 0)) };
    const cosas = [];
    const NL = Math.round(9 + 7 * Math.min(1, e.hw0 / (30 * M)));
    for (let i = 0; i < NL; i++) {                                         // losas de concreto (0.12–0.2 m de grueso)
      const lx = (1.0 + 1.6 * hz(i, 1)) * M, lz = (0.7 + 1.2 * hz(i, 2)) * M, ly = (0.12 + 0.08 * hz(i, 3)) * M;
      cosas.push({ tpl: "caja", sc: [lx, ly, lz], c: (hz(i, 4) < 0.5 ? cConcreto : cConcHum).clone().multiplyScalar(0.9 + 0.2 * hz(i, 5)),
        w: (hz(i, 6) - 0.5) * 1.5, s0: S0 * hz(i, 7) * 0.8, lag: (0.5 + 3 * hz(i, 8)) * M, r: 0.5 * lz,
        rest: SP + (SF - SP) * (0.05 + 0.75 * hz(i, 9)), q0: [hz(i, 10) * 6.28, hz(i, 11) * 6.28, hz(i, 12) * 6.28], hunde: 0.25 });
    }
    for (let i = 0; i < 26; i++) {                                        // terrones del mismo suelo
      const k = 100 + i, r = (0.35 + 0.9 * Math.pow(hz(k, 1), 1.5)) * M;
      cosas.push({ tpl: hz(k, 2) < 0.6 ? "terron" : "roca", sc: [r, r * (0.6 + 0.3 * hz(k, 3)), r * (0.8 + 0.3 * hz(k, 4))],
        c: cTierra2.clone().lerp(cFresca, 0.4 * hz(k, 5)).multiplyScalar(0.85 + 0.25 * hz(k, 6)), w: (hz(k, 7) - 0.5) * 1.7,
        s0: S0 * hz(k, 8), lag: (0.2 + 4 * hz(k, 9)) * M, r, rest: SP - 0.15 * SP * hz(k, 13) + (SF - SP) * 0.78 * hz(k, 10),
        q0: [hz(k, 11) * 6.28, hz(k, 12) * 6.28, 0], hunde: 0.45 });
    }
    // el borde roto del concreto en la berma (arriba de la cicatriz): losas que quedan colgando, inclinadas
    const bordes = [];
    for (let i = 0; i < 9; i++) {
      const k = 300 + i, w = -0.9 + 1.8 * (i + 0.5) / 9 + 0.06 * (hz(k, 1) - 0.5);
      if (hz(k, 2) < 0.25) continue;
      const h = hw(0) * 0.96, [x, y] = P(0, w, h);
      bordes.push({ x, y, z: suelo(0, x, y), sc: [(1.1 + 0.8 * hz(k, 3)) * M, (0.14 + 0.05 * hz(k, 4)) * M, (0.8 + 0.6 * hz(k, 5)) * M],
        cae: 0.25 + 0.55 * hz(k, 6), giro: (hz(k, 7) - 0.5) * 0.5, c: cConcHum.clone().multiplyScalar(0.9 + 0.2 * hz(k, 8)) });
    }
    let NT = 0; for (const c of cosas) NT += T[c.tpl].length / 9; NT += bordes.length * T.caja.length / 9;
    const gd = new THREE.BufferGeometry(), dpos = new Float32Array(NT * 9), dcol = new Float32Array(NT * 9);
    gd.setAttribute("position", new THREE.BufferAttribute(dpos, 3)); gd.setAttribute("color", new THREE.BufferAttribute(dcol, 3));
    const trozos = new THREE.Mesh(gd, malla.material({})); trozos.frustumCulled = false; trozos.renderOrder = 3; trozos.visible = false; scene.add(trozos);

    // ---- el polvo: bocanadas que nacen donde pasa el frente y se van
    const polvo = [], geoP = new THREE.IcosahedronGeometry(1, 2);
    for (let i = 0; i < 14; i++) {
      const k = 500 + i, xb = XR - 0.06 + 0.42 * hz(k, 1);
      const mat = new THREE.MeshBasicMaterial({ color: cPolvo.clone().multiplyScalar(0.92 + 0.16 * hz(k, 2)), transparent: true, opacity: 0, depthWrite: false });
      const m = new THREE.Mesh(geoP, mat); m.frustumCulled = false; m.renderOrder = 6; m.visible = false; scene.add(m);
      polvo.push({ m, xb, w: (hz(k, 3) - 0.5) * 1.6, r0: (1.2 + 1.6 * hz(k, 4)) * M, sube: (0.5 + 0.8 * hz(k, 5)) * M, deriva: (hz(k, 6) - 0.5) * 1.2 * M });
    }
    return { e, masa, cicat, trozos, polvo, NS, NV, XY, G, S, N1, D, base, cosas, bordes, T, dpos, dcol, SP, SF, S0, H, HD, pend, hw, P, suelo, zPie, sintetica,
      tmp: { m: new THREE.Matrix4(), m2: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), v: new THREE.Vector3(), s: new THREE.Vector3() } };
  }

  // el espesor (vertical, unidades) en (s, w) en la fracción x, con el frente en sf
  function espesor(Pp, s, w, q, x, sf, tr) {
    const d = sf - s, a = liso(0, RAMPA * ctx_M(Pp), d);
    if (a <= 0) return -0.3 * ctx_M(Pp);
    const Dq = Pp.D[q];
    const capa = 1.4 * ctx_M(Pp) * Math.sqrt(1 + Pp.pend * Pp.pend);       // la capa que baja por la cara (≈ 1.4 m normal)
    const cabeza = 1 + 1.3 * Math.exp(-sq(d / (RAMPA * ctx_M(Pp)) - 0.7) * 2.5);
    if (Dq > 0) {                                                            // el depósito crece y se asienta
      const llega = liso(0, 0.22, x - XR + 0.04);
      return Math.max(Dq * a * (0.35 + 0.65 * llega), capa * a * cabeza * (1 - llega) * (s < Pp.SP ? 1 : 0.6));
    }
    // en la cara, arriba de la cuña: pasa y escurre (queda una capa delgada que se va adelgazando)
    const pasa = Math.exp(-Math.max(0, d) / (2.2 * RAMPA * ctx_M(Pp)));
    return capa * a * (cabeza * pasa + 0.12 * (1 - liso(XR, 1, x))) - 0.18 * ctx_M(Pp);
  }
  const ctx_M = (Pp) => Pp.M1;

  function dibujar(t, Pp, ctx) {
    const { e } = Pp, { sombra, THREE } = ctx, D = Math.max(0.3, e.dur), tr = t - e.t, x = Math.min(1, Math.max(0, tr / D));
    const sf = frente(x, Pp.SP, Pp.SF + 0.2 * Pp.M1, Pp.S0), mueve = 1 - liso(XF - 0.05, 1, x);
    const { XY, G, S, N1, base, NS } = Pp, pos = Pp.masa.geometry.attributes.position.array, col = Pp.masa.geometry.attributes.color.array;
    for (let j = 0; j < NS; j++) for (let i = 0; i < NW; i++) {
      const q = j * NW + i, w = -1 + 2 * i / (NW - 1), s = S[j];
      const sfw = sf - 0.1 * (Pp.SF - Pp.SP) * w * w * liso(Pp.SP, Pp.SF, sf);
      let th = espesor(Pp, s, w, q, x, sfw, tr);
      th *= Math.pow(Math.max(0, 1 - w * w), 0.35);
      if (th > 0) th += 0.12 * Pp.M1 * mueve * Math.sin(1.7 * s / Pp.M1 - 7 * tr + 3 * w + 5 * N1[q]);
      pos[q * 3] = XY[q * 2]; pos[q * 3 + 1] = G[q] + (th > 0 ? th : th - 0.25 * Pp.M1); pos[q * 3 + 2] = -XY[q * 2 + 1];
    }
    for (let j = 0; j < NS; j++) for (let i = 0; i < NW; i++) {
      const q = j * NW + i, qa = j * NW + Math.max(0, i - 1), qb = j * NW + Math.min(NW - 1, i + 1);
      const qc = Math.max(0, j - 1) * NW + i, qd = Math.min(NS - 1, j + 1) * NW + i;
      const ax = pos[qb * 3] - pos[qa * 3], ay = pos[qb * 3 + 1] - pos[qa * 3 + 1], az = pos[qb * 3 + 2] - pos[qa * 3 + 2];
      const bx = pos[qd * 3] - pos[qc * 3], by = pos[qd * 3 + 1] - pos[qc * 3 + 1], bz = pos[qd * 3 + 2] - pos[qc * 3 + 2];
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
      const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
      const l = sombra(nx, ny, nz), d = sf - S[j];
      const rev = 0.45 * Math.exp(-sq(d / (RAMPA * Pp.M1) - 0.5)) * mueve;   // la cabeza revuelta, más clara
      let r = base[q * 3], g = base[q * 3 + 1], b = base[q * 3 + 2];
      r += (Pp.cF.r - r) * rev; g += (Pp.cF.g - g) * rev; b += (Pp.cF.b - b) * rev;
      col[q * 3] = r * l; col[q * 3 + 1] = g * l; col[q * 3 + 2] = b * l;
    }
    Pp.masa.geometry.attributes.position.needsUpdate = true; Pp.masa.geometry.attributes.color.needsUpdate = true;
    Pp.masa.visible = true;
    Pp.cicat.visible = x > 0.03;
    // la superficie de la masa en (s, w): para posar los trozos
    const sup = (s, w) => {
      const h = Pp.hw(s), [X, Y] = Pp.P(s, w, h), g = Pp.suelo(s, X, Y);
      const jj = Math.min(NS - 1, Math.max(0, Math.round(s / (S[1] - S[0])))), ii = Math.min(NW - 1, Math.max(0, Math.round((w + 1) / 2 * (NW - 1))));
      const z = pos[(jj * NW + ii) * 3 + 1];
      return { X, Y, g, z: Math.max(g, z) };
    };
    // ---- trozos
    const { dpos, dcol, tmp, T } = Pp; let n = 0;
    const pegar = (tpl, sc, c, X, Y, Z, rx, ry, rz) => {
      tmp.e.set(rx, ry, rz); tmp.q.setFromEuler(tmp.e); tmp.v.set(X, Z, -Y); tmp.s.set(sc[0], sc[1], sc[2]);
      const m = tmp.m.compose(tmp.v, tmp.q, tmp.s).elements, V = T[tpl];
      for (let o = 0; o < V.length; o += 9) {
        const pt = [];
        for (let z = 0; z < 3; z++) { const a = V[o + z * 3], b = V[o + z * 3 + 1], cc = V[o + z * 3 + 2];
          pt.push([m[0] * a + m[4] * b + m[8] * cc + m[12], m[1] * a + m[5] * b + m[9] * cc + m[13], m[2] * a + m[6] * b + m[10] * cc + m[14]]); }
        const e1 = [pt[1][0] - pt[0][0], pt[1][1] - pt[0][1], pt[1][2] - pt[0][2]], e2 = [pt[2][0] - pt[0][0], pt[2][1] - pt[0][1], pt[2][2] - pt[0][2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const nn = Math.hypot(nx, ny, nz) || 1, l = sombra(nx / nn, ny / nn, nz / nn);
        for (let z = 0; z < 3; z++) { dpos.set(pt[z], n * 9 + z * 3); dcol[n * 9 + z * 3] = c.r * l; dcol[n * 9 + z * 3 + 1] = c.g * l; dcol[n * 9 + z * 3 + 2] = c.b * l; }
        n++;
      }
    };
    const az = Math.atan2(e.dy, e.dx);                                       // el giro del tumbo: alrededor del eje de la vía
    for (const c of Pp.cosas) {
      const lleva = sf - c.lag - c.s0;
      if (lleva <= 0) {                                                      // aún en su sitio, en lo alto (solo si ya se soltó)
        if (x < 0.02) continue;
        const S1 = sup(c.s0, c.w); pegar(c.tpl, c.sc, c.c, S1.X, S1.Y, S1.g + 0.3 * c.r, c.q0[0], c.q0[1], c.q0[2]); continue;
      }
      const s = Math.min(c.s0 + lleva, c.rest), quieto = liso(0, 3 * Pp.M1, sf - c.lag - c.rest), S1 = sup(s, c.w * 0.85);
      const vuelta = (s - c.s0) / Math.max(0.2 * Pp.M1, c.r);
      const z = S1.z + c.r * (0.35 - (0.35 + c.hunde) * quieto);
      pegar(c.tpl, c.sc, c.c, S1.X, S1.Y, z, c.q0[0] + vuelta * Math.cos(az), c.q0[1], c.q0[2] + vuelta * Math.sin(az));
    }
    if (x > 0.03) for (const b of Pp.bordes) {                               // el borde roto: se inclina hacia el vacío
      const k = liso(0.03, 0.2, x) * b.cae;
      pegar("caja", b.sc, b.c, b.x, b.y, b.z + 0.1 * Pp.M1, k * Math.sin(az) * 0.9, -az + b.giro, -k * Math.cos(az) * 0.9);
    }
    Pp.trozos.geometry.setDrawRange(0, n * 3);
    Pp.trozos.geometry.attributes.position.needsUpdate = true; Pp.trozos.geometry.attributes.color.needsUpdate = true;
    Pp.trozos.visible = n > 0;
    // ---- polvo
    for (const p of Pp.polvo) {
      const a = (x - p.xb) * D;
      if (a <= 0) { p.m.visible = false; continue; }
      const op = 0.42 * liso(0, 0.25, a) * Math.exp(-a / 1.5);
      if (op < 0.01) { p.m.visible = false; continue; }
      const s = frente(p.xb, Pp.SP, Pp.SF, Pp.S0), S1 = sup(Math.max(Pp.SP - 0.5 * Pp.M1, s), p.w), r = p.r0 * (1 + 1.3 * a);
      p.m.position.set(S1.X + e.tx * p.deriva * a, S1.z + 0.4 * r + p.sube * a, -(S1.Y + e.ty * p.deriva * a));
      p.m.scale.set(r * 1.3, r * 0.8, r * 1.3); p.m.material.opacity = op; p.m.visible = true;
    }
    // ---- lo que quedó debajo, en los carriles cubiertos, se esconde a medida que lo cubre la masa
    if (e.flujo && e.zona) ctx.ocultar(e.flujo, { poligono: e.zona }, liso(XR - 0.02, XR + 0.25, x));
  }
  const clave = (e) => [e.t, e.x0, e.y0, e.sp, e.reach].map(String).join("|");

  MAQ.EVENTOS.deslave = {
    orden: 45,
    armar(ctx, lista) {
      const P = lista.map((e, i) => {
        const p = preparar(ctx, e, i); p.M1 = ctx.metros(1);
        const T0 = tierras(ctx); p.cF = T0.alta.clone().lerp(ctx.tonos.arena, T0.sin ? 0 : 0.45);
        return p;
      });
      return { lista, P };
    },
    inicio(t, st) {
      if (!st) return;
      for (const P of st.P) { P.masa.visible = false; P.cicat.visible = false; P.trozos.visible = false; for (const p of P.polvo) p.m.visible = false; }
    },
    aplicar(t, e, ctx, st) {
      if (!st || t < e.t) return;
      let i = st.lista.indexOf(e); if (i < 0) { const k = clave(e); i = st.P.findIndex((P) => clave(P.e) === k); }
      if (i >= 0) dibujar(t, st.P[i], ctx);
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
