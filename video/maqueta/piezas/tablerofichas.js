// Pieza «tablerofichas» (ficha: tablerofichas.json; reglas: scripts/maqueta_tipos/tablerofichas.py): un esquema GENÉRICO de
// 2 a 6 fichas gruesas con su objeto encima, sobre un tablero de corte en una mesa de trabajo, que entran una a una y se
// conectan con canales en relieve. Dónde va cada ficha (`puestos`) y cuánto mide el tablero (`medio`) llegan del .py.
// Ejes locales (los de three, ya girados por `rumbo`): x = a la derecha de quien lee, y = arriba desde la MESA, z = hacia él.
// FASES (0–1; la fase manda y, sin evento, su parámetro):
//   «aparecer»  i/N = las primeras i fichas puestas: cada una cae, se asienta y después sale su objeto.
//   «conectar»  j/C = las primeras j conexiones completas: el canal avanza con su punta de flecha.
//   «activar»   i/N = la ficha i arriba y en el acento (entre dos, una baja y la otra sube); «activar-i», una sola.
// Solo, puro de t: el vapor, los engranajes y las cuentas que corren por los canales dibujados.
// Sin texto: el rótulo es el nombre del lugar «ficha-N»; lo escribe la capa 2D. Sin colores escritos.
// Publica MAQ.TABLEROFICHAS.piezas[id] = {estado()} → {aparecer, conectar, activas: [0–1 por ficha]}.
(function (MAQ) {
  const TAU = 2 * Math.PI, TH = 3.4, BASE = 0.12, HW = 1.3, ALTO = 0.5, CARA = 0.56, SUBE = 0.75, SEG = 48;
  const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const s3 = (x) => { const v = cl(x); return v * v * (3 - 2 * v); };
  const mix = (a, b, k) => a + (b - a) * k;

  // aQ: (cuánto se tiñe con el acento, su sombreado, libre, lo que emite)
  const VERT = `attribute vec3 color; attribute vec4 aQ; varying vec3 vCol, vPos; varying vec4 vQ;
    void main(){ vCol = color; vQ = aQ; vec4 w = modelMatrix * vec4(position, 1.0); vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
  const FRAG = `
    uniform vec3 uLamP, cLam, cAc; uniform float uLamK, uAmb, uRad, uBri, uAct, uTope;
    varying vec3 vCol, vPos; varying vec4 vQ;
    void main(){
      vec3 c = mix(vCol, cAc * vQ.y, vQ.x * uAct);
      float d = distance(vPos, uLamP) / uRad, k = exp(-d * d);
      vec3 h = max(uHora, vec3(0.05)), luz = min(vec3(uAmb) * uHora + cLam * (uLamK * k), vec3(uTope)) / h;
      gl_FragColor = vec4(salida(niebla(mix(c * luz, c / h, clamp(vQ.w, 0.0, 1.0)) * uBri, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0);
    }`;

  MAQ.TABLEROFICHAS = { TH, HW, SUBE, piezas: {} };
  MAQ.PIEZAS.tablerofichas = {
    orden: 34,
    armar(ctx, lista) {
      const { THREE, scene, tonos, lin, COL } = ctx;
      return lista.map((p, np) => {
        const noche = !!ctx.ES.noche, K = p.tamano * ctx.metros(1), hz = (i, k) => ctx.hash(i + p.semilla * 131 + np * 17, k);
        const giro = p.rumbo * Math.PI / 180 + Math.PI / 2, cg = Math.cos(giro), sg = Math.sin(giro);
        const raiz = new THREE.Group(), suelo = ctx.suelo(p.x, p.y), alto = p.mesa ? TH : 0;
        raiz.position.set(p.x, suelo + alto * K, -p.y); raiz.rotation.y = giro; raiz.scale.setScalar(K); scene.add(raiz);
        const sh = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return ctx.sombra((x * cg + z * sg) / l, y / l, (-x * sg + z * cg) / l); };
        const [BX, BZ] = p.medio, N = p.fichas.length;

        // ---------- los colores: mezclas de los del estilo
        const C = (k) => lin(COL[k]), m2 = (a, b, k) => a.clone().lerp(b, k);
        const blanco = C("costa"), tinta = ctx.ES.modo === 1 || ctx.ES.modo === 4 ? C("exterior").multiplyScalar(0.6) : tonos.linea.clone();
        const calido = C("tierra_alta"), oro = C("tierra_media"), verde = C("tierra_baja"), azul = C("mar"), azulH = C("mar_hondo"), acento = tonos.acento.clone();
        const papel = m2(blanco, oro, 0.1), papelV = m2(papel, calido, 0.2), madera = m2(calido, tinta, 0.36), maderaO = m2(calido, tinta, 0.62), maderaC = m2(calido, tinta, 0.16);
        const fichaC = m2(papel, calido, 0.14), fichaT = m2(papel, blanco, 0.4), tapete = m2(m2(azulH, tinta, 0.5), verde, 0.22), gris = m2(m2(papel, tinta, 0.42), azulH, 0.12);
        const metal = m2(m2(blanco, tinta, 0.42), azulH, 0.12), metalO = m2(metal, tinta, 0.45), oscuro = m2(tinta, azulH, 0.2), muro = m2(m2(blanco, calido, 0.3), tinta, 0.16), piedra = m2(papel, tinta, 0.14);
        const ropa = m2(m2(azulH, tinta, 0.3), blanco, 0.08), piel = m2(m2(calido, blanco, 0.3), oro, 0.15);

        // ---------- el material: los uniformes se comparten; cada ficha lleva el suyo (uAct)
        const U = { ...ctx.uComun(), uLamP: { value: new THREE.Vector3() }, cLam: { value: m2(C("luces"), blanco, 0.35) }, cAc: { value: acento }, uLamK: { value: 0 }, uAmb: { value: 1 }, uRad: { value: (Math.max(BX, BZ) * 0.75 + 6) * K }, uBri: { value: 1 }, uTope: { value: noche ? 0.8 : 1.08 } };
        const material = () => new THREE.ShaderMaterial({ uniforms: { ...U, uAct: { value: 0 } }, vertexShader: VERT, fragmentShader: ctx.GLSL_COMUN + FRAG, side: THREE.DoubleSide });
        const mat = material();
        // un acumulador puede llevar `m` (una matriz: lo que se le suma sale girado o corrido) y `w` (cuánto se tiñe)
        const nueva = () => ({ pos: [], col: [], q: [], idx: [], m: null, w: 0 });
        const vv = new THREE.Vector3();
        const pt = (acc, P) => { if (!acc.m) return P; vv.set(P[0], P[1], P[2]).applyMatrix4(acc.m); return [vv.x, vv.y, vv.z]; };
        const nm = (acc, n) => { if (!acc.m) return n; vv.set(n[0], n[1], n[2]).transformDirection(acc.m); return [vv.x, vv.y, vv.z]; };
        const con = (acc, m, f) => { const a = acc.m; acc.m = a ? a.clone().multiply(m) : m; f(); acc.m = a; };
        const mover = (x, y, z, ry = 0, rx = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, "YXZ")).setPosition(x, y, z);
        const v = (acc, P, c, k, em) => { const q = pt(acc, P); acc.pos.push(q[0], q[1], q[2]); acc.col.push(c.r * k, c.g * k, c.b * k); acc.q.push(acc.w, k, 0, em || 0); return acc.pos.length / 3 - 1; };
        const poli = (acc, P, c, n, em = 0) => { const r = nm(acc, n), k = em ? 1 : sh(r[0], r[1], r[2]), a = P.map((x) => v(acc, x, c, k, em)); for (let i = 1; i + 1 < a.length; i++) acc.idx.push(a[0], a[i], a[i + 1]); };
        const cj = (acc, x0, x1, y0, y1, z0, z1, c, tapa) => {
          poli(acc, [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], tapa || c, [0, 1, 0]); poli(acc, [[x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0]], c, [0, -1, 0]);
          poli(acc, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], c, [0, 0, 1]); poli(acc, [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], c, [0, 0, -1]);
          poli(acc, [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], c, [1, 0, 0]); poli(acc, [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], c, [-1, 0, 0]);
        };
        // un torno: perfil [[r, y, color?], …] de abajo arriba; ez aplasta su fondo (una sección elíptica)
        const torno = (acc, cx, cy, cz, per, seg, c, ez = 1, em = 0) => { for (let j = 0; j + 1 < per.length; j++) { const [r0, y0] = per[j], [r1, y1] = per[j + 1], cc = per[j][2] || c, nr = y1 - y0, ny = r0 - r1;
          for (let i = 0; i < seg; i++) { const a = TAU * i / seg, b = TAU * (i + 1) / seg, m = (a + b) / 2, P = (r, y, t) => [cx + r * Math.cos(t), cy + y, cz + r * ez * Math.sin(t)]; poli(acc, [P(r0, y0, b), P(r0, y0, a), P(r1, y1, a), P(r1, y1, b)], cc, [nr * Math.cos(m), ny, nr * Math.sin(m) / ez], em); } } };
        const elip = (acc, x, y, z, rx, ry, rz, c, f0 = 0, f1 = 1, seg = 20, em = 0) => { const P = []; for (let i = 0; i <= 12; i++) { const t = Math.PI * mix(f0, f1, i / 12); P.push([rx * Math.sin(t), -ry * Math.cos(t)]); } torno(acc, x, y, z, P, seg, c, rz / rx, em); };
        const tubo = (acc, pts, r, seg, c) => { for (let j = 0; j + 1 < pts.length; j++) { const a = pts[j], b = pts[j + 1], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, e = d.map((x) => x / l);
          let u = Math.abs(e[1]) < 0.9 ? [e[2], 0, -e[0]] : [1, 0, 0]; const ul = Math.hypot(...u); u = u.map((x) => x / ul);
          const w = [e[1] * u[2] - e[2] * u[1], e[2] * u[0] - e[0] * u[2], e[0] * u[1] - e[1] * u[0]], ra = Array.isArray(r) ? r[j] : r, rb = Array.isArray(r) ? r[j + 1] : r, o = (t) => [0, 1, 2].map((i) => Math.cos(t) * u[i] + Math.sin(t) * w[i]), S = (P, n, q) => [P[0] + n[0] * q, P[1] + n[1] * q, P[2] + n[2] * q];
          const fa = [], fb = []; for (let i = 0; i < seg; i++) { const n0 = o(TAU * i / seg), n1 = o(TAU * (i + 1) / seg); fa.push(S(a, n0, ra)); fb.push(S(b, n0, rb)); poli(acc, [S(a, n0, ra), S(a, n1, ra), S(b, n1, rb), S(b, n0, rb)], c, o(TAU * (i + 0.5) / seg)); }
          if (j === 0) poli(acc, fa, c, e.map((x) => -x)); if (j + 2 === pts.length) poli(acc, fb, c, e); } };
        // una losa de esquinas redondas con bisel
        const contorno = (hx, hz_, r, n = 7) => { const P = []; for (let e = 0; e < 4; e++) for (let i = 0; i <= n; i++) { const t = Math.PI / 2 * (e + i / n), sx = e === 0 || e === 3 ? 1 : -1, sz = e < 2 ? 1 : -1; P.push([sx * (hx - r) + r * Math.cos(t), sz * (hz_ - r) + r * Math.sin(t)]); } return P; };
        const faja = (acc, A, ya, B, yb, c) => { const n = A.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n, dx = A[j][0] - A[i][0], dz = A[j][1] - A[i][1], l = Math.hypot(dx, dz) || 1, nx = dz / l, nz = -dx / l, off = (A[i][0] - B[i][0]) * nx + (A[i][1] - B[i][1]) * nz;
          poli(acc, [[A[i][0], ya, A[i][1]], [A[j][0], ya, A[j][1]], [B[j][0], yb, B[j][1]], [B[i][0], yb, B[i][1]]], c, [nx * (yb - ya), off, nz * (yb - ya)]); } };
        const losa = (acc, hx, hz_, r, y0, y1, b, c, tapa) => { const A = contorno(hx, hz_, r), B = contorno(hx - b, hz_ - b, Math.max(0.02, r - b)); faja(acc, A, y0, A, y1 - b, c); faja(acc, A, y1 - b, B, y1, c); poli(acc, B.map((q) => [q[0], y1, q[1]]), tapa || c, [0, 1, 0]); };
        const geo = (acc) => { const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n); g.setAttribute("position", f(acc.pos, 3)); g.setAttribute("color", f(acc.col, 3)); g.setAttribute("aQ", f(acc.q, 4)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(acc.idx), 1)); return g; };
        const poner = (acc, padre, mt) => { const m = new THREE.Mesh(geo(acc), mt || mat); m.frustumCulled = false; m.renderOrder = 3; (padre || raiz).add(m); return m; };
        // sombras de contacto: óvalos suaves
        const KS = (ctx.CFG.sombra_contacto || 0.28) + 0.1;
        const contacto = (ov, y, padre) => { const pos = [], al = [], idx = [], n = 28; for (const [x, z, rx, rz] of ov) { const q = pos.length / 3; pos.push(x, y, z); al.push(1);
          for (const [f, a] of [[0.75, 0.9], [1.28, 0]]) for (let i = 0; i < n; i++) { const t = TAU * i / n, e = (c) => Math.sign(c) * Math.pow(Math.abs(c), 0.65); pos.push(x + e(Math.cos(t)) * rx * f, y, z + e(Math.sin(t)) * rz * f); al.push(a); }
          for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(q, q + 1 + i, q + 1 + j, q + 1 + i, q + 1 + n + i, q + 1 + n + j, q + 1 + i, q + 1 + n + j, q + 1 + j); } }
          const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(al), 1)); g.setIndex(idx);
          const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uK: { value: KS } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
            vertexShader: "attribute float aA; varying float vA; void main(){ vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: "uniform float uK; varying float vA; void main(){ gl_FragColor = vec4(0.0, 0.0, 0.0, uK * vA); }" }));
          m.frustumCulled = false; m.renderOrder = 4; (padre || raiz).add(m); return m; };

        // ================= EL TABLERO DE CORTE: su canto, su cuadrícula y su marco
        const tab = nueva(), claroT = m2(tapete, papel, 0.17), medioT = m2(tapete, papel, 0.08);
        losa(tab, BX, BZ, 0.35, 0, BASE, 0.03, m2(tapete, tinta, 0.35), tapete);
        const raya = (x0, x1, z0, z1, c, y = BASE + 0.006) => poli(tab, [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], c, [0, 1, 0]);
        const gx = BX - 0.38, gz = BZ - 0.38, nx = Math.max(2, Math.round(2 * gx / 0.75)), nz = Math.max(2, Math.round(2 * gz / 0.75));
        for (let i = 1; i < nx; i++) { const x = mix(-gx, gx, i / nx); raya(x - 0.01, x + 0.01, -gz, gz, medioT); }
        for (let i = 1; i < nz; i++) { const z = mix(-gz, gz, i / nz); raya(-gx, gx, z - 0.01, z + 0.01, medioT); }
        for (const s of [-1, 1]) { raya(s * gx - 0.022, s * gx + 0.022, -gz, gz, claroT, BASE + 0.009); raya(-gx, gx, s * gz - 0.022, s * gz + 0.022, claroT, BASE + 0.009); }
        for (let i = 0; i <= nx * 4; i++) { const x = mix(-gx, gx, i / (nx * 4)), l = i % 4 ? 0.09 : 0.17; raya(x - 0.009, x + 0.009, gz, gz + l, claroT); }
        poner(tab);

        // ================= LA MESA
        const MX = BX + 3.9, MZ0 = -BZ - 3.2, MZ1 = BZ + 3.0, sombras = [];
        if (p.mesa) {
          const mesa = nueva(), NT = Math.max(6, Math.round((MZ1 - MZ0) / 1.55));
          for (let i = 0; i < NT; i++) { const z0 = mix(MZ0, MZ1, i / NT), z1 = mix(MZ0, MZ1, (i + 1) / NT) - 0.03, c = m2(maderaC, madera, 0.25 + 0.55 * hz(i, 1)); cj(mesa, -MX, MX, -0.32, 0, z0, z1, c);
            for (let j = 0; j < 12; j++) { const l = 1.2 + 3.4 * hz(i * 12 + j, 2), x = mix(-MX + 0.2, MX - l - 0.2, hz(i * 12 + j, 3)), z = z0 + 0.1 + (z1 - z0 - 0.25) * hz(i * 12 + j, 4), g = 0.014 + 0.014 * hz(i * 12 + j, 5); poli(mesa, [[x, 0.005, z + g], [x + l, 0.005, z + g * 0.4 + 0.04], [x + l, 0.005, z - g * 0.4 + 0.04], [x, 0.005, z - g]], m2(c, tinta, 0.26), [0, 1, 0]); } }
          for (const [a, b] of [[MZ1 - 0.8, MZ1 - 0.58], [MZ0 + 0.58, MZ0 + 0.8]]) cj(mesa, -MX + 0.6, MX - 0.6, -1.0, -0.32, a, b, maderaO);
          for (const s of [-1, 1]) { cj(mesa, s * MX * 0.45 - 1.6, s * MX * 0.45 + 1.6, -0.94, -0.4, MZ1 - 0.58, MZ1 - 0.5, madera); cj(mesa, s * MX * 0.45 - 0.4, s * MX * 0.45 + 0.4, -0.7, -0.62, MZ1 - 0.5, MZ1 - 0.4, metalO);
            for (const z of [MZ0 + 0.7, MZ1 - 0.7]) cj(mesa, s * (MX - 0.75) - 0.22, s * (MX - 0.75) + 0.22, -TH, -0.32, z - 0.22, z + 0.22, maderaO); }
          poner(mesa); sombras.push([0, 0, BX + 0.12, BZ + 0.12]);
        }

        // ================= EL CUARTO: piso, alfombra, muro con corcho, repisa y ventana
        if (p.cuarto) {
          const q = nueva(), X = BX + 44, Z0 = MZ0 - 3.4, Z1 = BZ + 30, AM = 18;
          cj(q, -X, X, -TH - 0.02, -TH + 0.03, Z0 - 0.4, Z1, m2(maderaO, tinta, 0.35)); const np_ = Math.round(2 * X / 1.6); for (let i = 0; i < np_; i++) cj(q, mix(-X, X, i / np_) + 0.015, mix(-X, X, (i + 1) / np_) - 0.015, -TH + 0.03, -TH + 0.09, Z0, Z1, m2(maderaO, madera, 0.55 * hz(i, 6)));
          con(q, mover(0, -TH, (MZ0 + MZ1) / 2), () => { losa(q, MX + 1.6, (MZ1 - MZ0) / 2 + 1.5, 0.5, 0.08, 0.17, 0.03, m2(ropa, calido, 0.3), m2(ropa, papel, 0.28)); losa(q, MX + 1.2, (MZ1 - MZ0) / 2 + 1.1, 0.4, 0.1, 0.185, 0.01, m2(ropa, calido, 0.3), m2(ropa, papel, 0.14)); });
          cj(q, -X, X, -TH, AM, Z0 - 0.4, Z0, muro); cj(q, -X, X, -TH, -TH + 0.7, Z0, Z0 + 0.12, m2(blanco, tinta, 0.08)); cj(q, -X, X, 0.2, 0.32, Z0, Z0 + 0.09, m2(muro, tinta, 0.18));
          for (let i = 0; i < 2 * X / 1.5; i++) cj(q, -X + 1.5 * i, -X + 1.5 * i + 0.06, -TH + 0.7, 0.2, Z0, Z0 + 0.05, m2(muro, tinta, 0.14));
          { // el corcho con notas en blanco prendidas
            const w = Math.min(6.2, BX * 0.8), y0 = 1.9, y1 = 6.5; cj(q, -w - 0.18, w + 0.18, y0 - 0.18, y1 + 0.18, Z0, Z0 + 0.16, madera); cj(q, -w, w, y0, y1, Z0 + 0.1, Z0 + 0.19, m2(m2(calido, oro, 0.4), tinta, 0.14));
            const n = Math.round(w * 1.7); for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const id = i * 2 + j; if (hz(id, 7) < 0.14) continue; const x = mix(-w + 0.7, w - 0.7, (i + 0.5) / n) + 0.25 * (hz(id, 8) - 0.5), y = mix(y0, y1, j ? 0.73 : 0.28) + 0.35 * (hz(id, 9) - 0.5), a = 0.36 + 0.16 * hz(id, 10), h = 0.45 + 0.32 * hz(id, 11), c = [papel, m2(papel, azul, 0.3), m2(papel, oro, 0.4), papelV][Math.floor(hz(id, 12) * 4) % 4];
              con(q, mover(x, y, Z0 + 0.2 + 0.004 * id, 0, 0, 0.16 * (hz(id, 13) - 0.5)), () => { cj(q, -a, a, -h, h, 0, 0.012, c); for (let k = 0; k < 4; k++) cj(q, -a * 0.72, a * (0.1 + 0.6 * hz(id + k, 14)), h * (0.42 - 0.3 * k) - 0.018, h * (0.42 - 0.3 * k) + 0.018, 0.012, 0.018, m2(c, tinta, 0.4)); elip(q, 0, h - 0.1, 0.05, 0.065, 0.065, 0.065, id % 3 ? metalO : azul, 0, 1, 10); }); } }
          { // la repisa con carpetas y una planta
            const x0 = BX * 0.8 + 1.4 > 5 ? Math.min(BX * 0.8 + 1.4, 7.8) : 5, x1 = x0 + 9; for (const y of [2.6, 5.6]) { cj(q, x0, x1, y - 0.16, y, Z0, Z0 + 1.35, maderaC); for (let k = 0; k < 2; k++) cj(q, mix(x0, x1, 0.12 + 0.76 * k) - 0.07, mix(x0, x1, 0.12 + 0.76 * k) + 0.07, y - 0.75, y - 0.16, Z0, Z0 + 0.95, maderaO);
              let x = x0 + 0.25, i = y * 40 | 0; while (x < x1 - 1.3) { const g = 0.28 + 0.3 * hz(i, 15), h = 1.35 + 0.5 * hz(i, 16), c = m2([azulH, verde, papelV, calido, gris][Math.floor(hz(i, 17) * 5) % 5], tinta, 0.2); if (hz(i, 18) > 0.12) { cj(q, x, x + g, y, y + h, Z0 + 0.1, Z0 + 1.05, c); cj(q, x + g * 0.22, x + g * 0.78, y + h * 0.55, y + h * 0.82, Z0 + 1.05, Z0 + 1.065, papel); } x += g + 0.03; i++; }
              torno(q, x1 - 0.6, y, Z0 + 0.65, [[0.26, 0], [0.38, 0.5], [0.42, 0.52], [0.42, 0.6], [0.32, 0.6], [0, 0.55]], 16, m2(calido, papel, 0.2)); for (let k = 0; k < 13; k++) { const a = TAU * k / 13 + hz(k, 19), l = 0.5 + 0.4 * hz(k, 20), r = 0.3 + 0.5 * hz(k, 21), B = [x1 - 0.6 + Math.cos(a) * r, y + 0.55 + l, Z0 + 0.7 + Math.sin(a) * r * 0.7]; tubo(q, [[x1 - 0.6, y + 0.5, Z0 + 0.65], B], 0.018, 5, m2(verde, tinta, 0.4)); elip(q, B[0], B[1], B[2], 0.17, 0.24, 0.08, m2(verde, k % 2 ? tinta : oro, 0.25), 0, 1, 8); } } }
          { // la ventana: de día clara, de noche honda
            const x1 = -(Math.min(6.2, BX * 0.8) + 1.4), x0 = Math.max(-X + 0.9, x1 - 5.2), y0 = 1.2, y1 = 7.2, z = Z0; cj(q, x0 - 0.3, x1 + 0.3, y0 - 0.3, y1 + 0.3, z, z + 0.2, m2(blanco, tinta, 0.1)); poli(q, [[x0, y0, z + 0.21], [x1, y0, z + 0.21], [x1, y1, z + 0.21], [x0, y1, z + 0.21]], noche ? m2(azulH, tinta, 0.75) : m2(blanco, azul, 0.32), [0, 0, 1], noche ? 0.4 : 0.85);
            const mb = m2(blanco, tinta, 0.14); cj(q, (x0 + x1) / 2 - 0.08, (x0 + x1) / 2 + 0.08, y0, y1, z + 0.2, z + 0.32, mb); cj(q, x0, x1, mix(y0, y1, 0.62) - 0.07, mix(y0, y1, 0.62) + 0.07, z + 0.2, z + 0.32, mb); cj(q, x0 - 0.5, x1 + 0.5, y0 - 0.45, y0 - 0.28, z, z + 0.55, mb); }
          poner(q);
        }

        // ================= LOS ÚTILES
        let taza = null; const LAM = [-BX + 0.9, 5.0, -BZ + 0.1];
        if (p.utiles) {
          const a = nueva(), lz = nueva();
          const lapiz = (x, z, g, l, c, y = 0.085) => con(a, mover(x, y, z, g), () => { tubo(a, [[-l / 2, 0, 0], [l / 2 - 0.3, 0, 0]], 0.085, 6, c); tubo(a, [[l / 2 - 0.3, 0, 0], [l / 2 - 0.08, 0, 0]], [0.085, 0.03], 6, maderaC); tubo(a, [[l / 2 - 0.08, 0, 0], [l / 2, 0, 0]], [0.03, 0.004], 6, oscuro); tubo(a, [[-l / 2 - 0.12, 0, 0], [-l / 2, 0, 0]], 0.088, 8, metal); tubo(a, [[-l / 2 - 0.26, 0, 0], [-l / 2 - 0.12, 0, 0]], 0.08, 8, m2(calido, blanco, 0.4)); });
          const hoja = (x, z, g, y, sd, l = 2.0, an = 2.6) => con(a, mover(x, y, z, g), () => { cj(a, -l / 2, l / 2, 0, 0.012, -an / 2, an / 2, sd % 2 ? papel : papelV); const ln = m2(papel, tinta, 0.42), R = (x0, x1, z0, z1) => poli(a, [[x0, 0.016, z1], [x1, 0.016, z1], [x1, 0.016, z0], [x0, 0.016, z0]], ln, [0, 1, 0]);
            for (const [bx, bz] of [[-0.5, -0.75], [0.45, -0.75], [0.45, 0.05]]) { for (const s of [-1, 1]) { R(bx - 0.26, bx + 0.26, bz + s * 0.2 - 0.012, bz + s * 0.2 + 0.012); R(bx + s * 0.26 - 0.012, bx + s * 0.26 + 0.012, bz - 0.2, bz + 0.2); } } R(-0.22, 0.17, -0.76, -0.74); R(0.44, 0.46, -0.53, -0.17); for (let k = 0; k < 4; k++) R(-0.75, -0.75 + 0.5 + 0.8 * hz(sd * 5 + k, 22), 0.5 + 0.16 * k, 0.525 + 0.16 * k); });
          { // la lámpara articulada: base, dos brazos con sus codos y la pantalla
            const x = -BX - 1.9, z = -BZ - 1.3, J = [x - 0.5, 3.2, z - 0.2], H = [LAM[0] - 0.55, 5.75, LAM[2] - 0.35]; torno(a, x, 0, z, [[0.95, 0], [0.95, 0.1], [0.85, 0.2], [0.16, 0.26], [0.13, 0.5], [0, 0.52]], 28, oscuro); sombras.push([x, z, 1.1, 1.1]);
            for (const d of [-0.09, 0.09]) { tubo(a, [[x, 0.45, z + d], [J[0], J[1], J[2] + d]], 0.045, 8, metal); tubo(a, [[J[0], J[1], J[2] + d], [H[0], H[1], H[2] + d]], 0.045, 8, metal); } for (const q of [[x, 0.48, z], J, H]) elip(a, q[0], q[1], q[2], 0.17, 0.17, 0.17, metalO, 0, 1, 14);
            con(a, mover(H[0], H[1], H[2], 0, -0.12, 0.3), () => torno(a, 0, -1.02, 0, [[0.98, 0], [0.94, 0.1], [0.62, 0.62], [0.3, 0.86], [0.2, 1.05], [0, 1.08]], 28, oscuro)); con(lz, mover(H[0], H[1], H[2], 0, -0.12, 0.3), () => { torno(lz, 0, -0.95, 0, [[0.92, 0], [0.55, 0.55], [0, 0.6]], 24, m2(C("luces"), blanco, noche ? 0.25 : 0.6), 1, noche ? 1 : 0.45); elip(lz, 0, -0.8, 0, 0.26, 0.28, 0.26, m2(C("luces"), blanco, 0.6), 0, 1, 16, 1); }); }
          { // la taza sobre su plato
            const x = BX + 1.95, z = BZ - 1.0, c = m2(blanco, azul, 0.14); taza = [x, z]; sombras.push([x, z, 1.0, 1.0]); torno(a, x, 0, z, [[0.45, 0], [0.86, 0.12], [0.9, 0.16], [0.5, 0.1], [0, 0.09]], 28, c); torno(a, x, 0.1, z, [[0.3, 0], [0.36, 0.05], [0.54, 0.42], [0.58, 0.86], [0.52, 0.86], [0.5, 0.72]], 28, c); torno(a, x, 0.1, z, [[0.585, 0.6], [0.592, 0.7]], 28, m2(azulH, tinta, 0.2)); torno(a, x, 0.1, z, [[0.51, 0.72], [0, 0.725]], 24, m2(calido, tinta, 0.75));
            const as = []; for (let i = 0; i <= 12; i++) { const t = -1.35 + 2.7 * i / 12; as.push([x + 0.5 + 0.34 * Math.cos(t), 0.58 + 0.25 * Math.sin(t), z + 0.05]); } tubo(a, as, 0.055, 8, c); }
          { // el bote con lápices
            const x = BX + 1.9, z = -BZ - 0.5; sombras.push([x, z, 0.72, 0.72]); torno(a, x, 0, z, [[0.56, 0], [0.56, 1.25], [0.49, 1.25], [0.49, 0.3], [0, 0.3]], 26, m2(verde, tinta, 0.35)); torno(a, x, 0, z, [[0.566, 0.95], [0.566, 1.08]], 26, papel);
            for (let i = 0; i < 6; i++) { const t = TAU * i / 6 + hz(i, 23), r = 0.36, d = 0.2; con(a, new THREE.Matrix4().makeTranslation(x + Math.cos(t) * r * 0.4, 0.35, z + Math.sin(t) * r * 0.4), () => { const l = 1.75 + 0.4 * hz(i, 24), F = (u) => [Math.cos(t) * d * u, u, Math.sin(t) * d * u]; tubo(a, [F(0), F(l - 0.28)], 0.075, 6, [m2(oro, tinta, 0.1), azul, m2(calido, tinta, 0.2), verde, papelV, metalO][i]); tubo(a, [F(l - 0.28), F(l - 0.07)], [0.075, 0.025], 6, maderaC); tubo(a, [F(l - 0.07), F(l)], [0.025, 0.004], 6, oscuro); }); } }
          { // el cuaderno de espiral con su lápiz
            const x = -BX - 1.95, z = 0.4 + 0.2 * BZ; sombras.push([x, z, 1.35, 1.75]); con(a, mover(x, 0, z, 0.1), () => { cj(a, -1.2, 1.2, 0, 0.05, -1.6, 1.6, m2(azulH, tinta, 0.3)); cj(a, -1.14, 1.16, 0.05, 0.24, -1.54, 1.54, papelV, papel); for (let k = 0; k < 12; k++) { cj(a, -0.8, 1.0 - 0.6 * (hz(k, 25) > 0.7 ? 1 : 0) * hz(k, 26), 0.24, 0.246, -1.2 + 0.22 * k, -1.18 + 0.22 * k, m2(papel, azul, 0.35)); const s = []; for (let i = 0; i <= 8; i++) { const t = Math.PI * i / 8; s.push([-1.14 - 0.13 * Math.cos(t), 0.2 + 0.14 * Math.sin(t), -1.4 + 0.25 * k]); } tubo(a, s, 0.02, 5, metal); } }); lapiz(x + 0.25, z + 0.2, 1.05, 2.2, m2(oro, tinta, 0.08), 0.33); }
          const f = BZ + 1.5; hoja(-BX * 0.62, f + 0.1, 0.2, 0.006, 3); hoja(-BX * 0.62 + 1.1, f + 0.2, -0.13, 0.02, 4); sombras.push([-BX * 0.62 + 0.5, f + 0.15, 1.7, 1.5]);
          con(a, mover(BX * 0.35, 0, f - 0.35, -0.05), () => { const L = Math.min(2.6, BX * 0.5); cj(a, -L, L, 0, 0.06, -0.24, 0.24, m2(oro, blanco, 0.35)); for (let i = 0; i <= 40; i++) { const x = mix(-L + 0.1, L - 0.1, i / 40); cj(a, x - 0.009, x + 0.009, 0.06, 0.065, -0.23, -0.23 + (i % 5 ? 0.1 : 0.2), oscuro); } });
          lapiz(BX * 0.42, f + 0.35, 0.28, 2.6, m2(azul, tinta, 0.15)); lapiz(BX * 0.42 + 0.5, f + 0.85, 0.12, 2.1, m2(calido, tinta, 0.15));
          con(a, mover(BX * 0.42 + 2.3, 0, f + 0.55, 0.5), () => { losa(a, 0.42, 0.24, 0.08, 0, 0.26, 0.05, m2(blanco, calido, 0.15)); cj(a, -0.12, 0.43, 0, 0.27, -0.25, 0.25, m2(azulH, papel, 0.2)); });
          for (const [k, y, l] of [[0, 0.2, BX * 0.7], [1, 0.2, BX * 0.62], [2, 0.54, BX * 0.6]]) { const z = -BZ - 1.55 + [0, 0.42, 0.2][k], c = [papel, m2(papel, azul, 0.3), papelV][k]; tubo(a, [[-l + 0.7, y, z], [l + 0.3, y, z + 0.05]], 0.2, 16, c); tubo(a, [[0.1 + 0.3 * k, y, z], [0.35 + 0.3 * k, y, z]], 0.21, 16, metalO); for (const s of [0, 1]) { const x = s ? l + 0.302 : -l + 0.698; tubo(a, [[x - 0.002, y, z + 0.05 * s], [x + 0.002, y, z + 0.05 * s]], 0.13, 12, m2(c, tinta, 0.6)); } } sombras.push([0.3, -BZ - 1.35, BX * 0.68, 0.5]);
          for (let i = 0; i < 5; i++) con(a, mover(BX + 1.3 + 1.3 * hz(i, 27), 0.03, 0.2 * BZ - 1.4 + 1.3 * hz(i, 28), TAU * hz(i, 29)), () => { const o = (l, w) => { const s = []; for (let k = 0; k <= 16; k++) { const t = TAU * k / 16; s.push([Math.sign(Math.cos(t)) * l + w * Math.cos(t), 0, w * Math.sin(t)]); } return s; }; tubo(a, o(0.28, 0.13).slice(0, 15), 0.028, 5, metal); tubo(a, o(0.17, 0.075).slice(2), 0.028, 5, metal); });
          poner(a); poner(lz).userData.sinSombra = true;
        }
        if (sombras.length) contacto(sombras, 0.012);

        // ================= LOS OBJETOS (y = 0 es la cara de la ficha); devuelven lo que gira
        const OBJ = {
          edificio(a) {
            cj(a, -1.0, 1.0, 0, 0.1, -0.72, 0.9, piedra); cj(a, -0.93, 0.93, 0.1, 0.2, -0.68, 0.79, m2(piedra, blanco, 0.3)); cj(a, -0.86, 0.86, 0.2, 0.29, -0.64, 0.68, piedra);
            const mu = m2(papelV, calido, 0.22), vi = noche ? m2(C("luces"), blanco, 0.25) : m2(azulH, tinta, 0.3), em = noche ? 1 : 0; cj(a, -0.76, 0.76, 0.29, 1.32, -0.58, 0.26, mu); cj(a, -0.17, 0.17, 0.29, 0.92, 0.26, 0.285, maderaO); cj(a, -0.21, 0.21, 0.92, 0.98, 0.26, 0.31, blanco); cj(a, -0.008, 0.008, 0.29, 0.92, 0.285, 0.292, tinta);
            for (const x of [-0.49, 0.49]) for (const y of [0.45, 0.88]) { cj(a, x - 0.13, x + 0.13, y - 0.03, y + 0.33, 0.26, 0.275, blanco); poli(a, [[x - 0.1, y, 0.28], [x + 0.1, y, 0.28], [x + 0.1, y + 0.3, 0.28], [x - 0.1, y + 0.3, 0.28]], vi, [0, 0, 1], em); }
            for (const s of [-1, 1]) for (const z of [-0.38, -0.02]) for (const y of [0.45, 0.88]) { cj(a, s > 0 ? 0.76 : -0.775, s > 0 ? 0.775 : -0.76, y - 0.03, y + 0.33, z - 0.12, z + 0.12, blanco); poli(a, [[s * 0.78, y, z - 0.09], [s * 0.78, y, z + 0.09], [s * 0.78, y + 0.3, z + 0.09], [s * 0.78, y + 0.3, z - 0.09]], vi, [s, 0, 0], em); }
            for (const x of [-0.72, -0.25, 0.25, 0.72]) { cj(a, x - 0.1, x + 0.1, 0.29, 0.34, 0.44, 0.64, blanco); torno(a, x, 0.34, 0.54, [[0.085, 0], [0.075, 0.08], [0.064, 0.86]], 14, m2(blanco, papel, 0.4)); cj(a, x - 0.1, x + 0.1, 1.2, 1.26, 0.44, 0.64, blanco); }
            cj(a, -0.86, 0.86, 1.26, 1.42, -0.62, 0.68, piedra); cj(a, -0.92, 0.92, 1.42, 1.48, -0.66, 0.74, blanco); const te = m2(m2(calido, tinta, 0.35), azulH, 0.15), h = 1.96;
            poli(a, [[-0.92, 1.48, 0.72], [0.92, 1.48, 0.72], [0, h, 0.72]], blanco, [0, 0, 1]); poli(a, [[-0.68, 1.53, 0.728], [0.68, 1.53, 0.728], [0, h - 0.11, 0.728]], m2(piedra, tinta, 0.12), [0, 0, 1]); poli(a, [[-0.92, 1.48, -0.66], [0.92, 1.48, -0.66], [0, h, -0.66]], mu, [0, 0, -1]); for (const s of [-1, 1]) poli(a, [[s * 0.97, 1.46, 0.77], [s * 0.97, 1.46, -0.7], [0, h + 0.02, -0.7], [0, h + 0.02, 0.77]], te, [s * 0.5, 0.92, 0]); con(a, mover(0, 1.66, 0.732, 0, Math.PI / 2), () => torno(a, 0, 0, 0, [[0.11, 0], [0.09, 0.02], [0, 0.02]], 18, metalO));
          },
          persona(a) {
            torno(a, 0, 0, 0, [[0.62, 0], [0.62, 0.07], [0.56, 0.11], [0, 0.11]], 32, m2(madera, papel, 0.2)); const pa = m2(oscuro, calido, 0.2), cam = m2(blanco, azul, 0.1);
            for (const s of [-1, 1]) { elip(a, s * 0.15, 0.17, 0.06, 0.1, 0.075, 0.19, m2(tinta, calido, 0.15), 0, 1, 14); tubo(a, [[s * 0.145, 0.18, 0], [s * 0.14, 0.52, 0.01], [s * 0.12, 0.92, 0]], [0.085, 0.1, 0.13], 14, pa);
              const c = s > 0 ? [[0.3, 1.42, 0], [0.4, 1.1, 0.02], [0.2, 0.98, 0.27]] : [[-0.3, 1.42, 0], [-0.41, 1.12, -0.01], [-0.38, 0.84, 0.05]]; tubo(a, c, [0.095, 0.08, 0.065], 12, ropa); for (const q of c.slice(0, 2)) elip(a, q[0], q[1], q[2], q === c[0] ? 0.1 : 0.08, q === c[0] ? 0.1 : 0.08, q === c[0] ? 0.1 : 0.08, ropa, 0, 1, 12); elip(a, c[2][0], c[2][1] - (s > 0 ? 0 : 0.05), c[2][2], 0.066, 0.075, 0.06, piel, 0, 1, 12); }
            torno(a, 0, 0.84, 0, [[0.23, 0], [0.25, 0.1], [0.23, 0.26], [0.28, 0.46], [0.29, 0.56], [0.2, 0.66], [0.09, 0.7], [0, 0.71]], 24, ropa, 0.62); con(a, mover(0, 1.36, 0.168, 0, -0.08), () => { poli(a, [[-0.09, 0.14, 0], [0, -0.2, 0.012], [0.09, 0.14, -0.02]], cam, [0, 0, 1]); }); torno(a, 0, 1.5, 0, [[0.075, 0], [0.07, 0.14]], 14, piel); elip(a, 0, 1.79, 0.01, 0.17, 0.2, 0.18, piel); elip(a, 0, 1.83, -0.03, 0.187, 0.195, 0.19, m2(tinta, calido, 0.2), 0.5, 1); elip(a, 0, 1.78, -0.07, 0.18, 0.19, 0.15, m2(tinta, calido, 0.2)); for (const s of [-1, 1]) { elip(a, s * 0.17, 1.77, 0.01, 0.03, 0.05, 0.035, piel, 0, 1, 8); elip(a, s * 0.06, 1.8, 0.178, 0.018, 0.022, 0.012, oscuro, 0, 1, 8); }
            con(a, mover(0.16, 1.08, 0.24, 0.25, -0.2), () => { cj(a, -0.2, 0.2, -0.17, 0.27, 0, 0.05, m2(oro, tinta, 0.12)); cj(a, -0.17, 0.17, -0.14, 0.29, 0.012, 0.038, papel); });
          },
          sello(a) {
            const hue = m2(acento, tinta, 0.25), X = 0.42; con(a, mover(-0.42, 0, 0.12, 0.12), () => { cj(a, -0.56, 0.56, 0, 0.02, -0.76, 0.76, papel); for (let k = 0; k < 5; k++) cj(a, -0.42, 0.1 + 0.3 * hz(k, 30), 0.02, 0.024, -0.62 + 0.13 * k, -0.59 + 0.13 * k, m2(papel, tinta, 0.4));
              const an = (r0, r1, n = 36) => { for (let i = 0; i < n; i++) { const t0 = TAU * i / n, t1 = TAU * (i + 1) / n, F = (r, t) => [r * Math.cos(t), 0.027, 0.33 + r * Math.sin(t)]; poli(a, [F(r0, t0), F(r1, t0), F(r1, t1), F(r0, t1)], hue, [0, 1, 0]); } }; an(0.29, 0.34); an(0.22, 0.24); for (const P of [[[-0.12, 0.33], [-0.07, 0.29], [-0.01, 0.38], [-0.02, 0.45]], [[-0.02, 0.45], [-0.01, 0.38], [0.11, 0.2], [0.15, 0.24]]]) poli(a, P.map((q) => [q[0], 0.028, q[1]]), hue, [0, 1, 0]); });
            con(a, mover(X, 0, -0.08, -0.2), () => { losa(a, 0.5, 0.36, 0.06, 0, 0.08, 0.01, hue); losa(a, 0.52, 0.38, 0.08, 0.08, 0.34, 0.05, madera, maderaC); torno(a, 0, 0.34, 0, [[0.2, 0], [0.13, 0.08], [0.09, 0.3], [0.1, 0.62], [0.16, 0.74]], 22, maderaO); torno(a, 0, 1.0, 0, [[0.13, 0], [0.2, 0.05], [0.2, 0.1]], 22, metal); elip(a, 0, 1.34, 0, 0.29, 0.31, 0.29, madera, 0, 1, 24); });
          },
          hoja(a) {
            cj(a, -0.62, 0.62, 0, 0.12, 0.1, 0.62, maderaO); con(a, mover(0, 0.1, 0.42, 0, -0.3), () => { cj(a, -0.7, 0.7, 0, 1.86, -0.07, 0, madera); cj(a, -0.6, 0.6, 0.08, 1.68, 0, 0.03, papelV); con(a, mover(0.02, 0, 0.032, 0, 0, 0.02), () => { cj(a, -0.6, 0.6, 0.1, 1.68, 0, 0.018, papel); const t = m2(papel, tinta, 0.5); cj(a, -0.46, 0.2, 1.36, 1.43, 0.018, 0.026, m2(azulH, tinta, 0.2)); for (let k = 0; k < 6; k++) { cj(a, -0.46, -0.37, 1.13 - 0.145 * k, 1.2 - 0.145 * k, 0.018, 0.024, t); cj(a, -0.29, 0.08 + 0.38 * hz(k, 31), 1.145 - 0.145 * k, 1.18 - 0.145 * k, 0.018, 0.024, t); } cj(a, 0.08, 0.46, 0.22, 0.24, 0.018, 0.024, t); }); cj(a, -0.26, 0.26, 1.62, 1.78, 0, 0.1, metal); tubo(a, [[-0.18, 1.8, 0.05], [0.18, 1.8, 0.05]], 0.07, 12, metalO); }); con(a, mover(0, 0.05, -0.42, 0, 0.3), () => cj(a, -0.08, 0.08, 0, 1.35, 0, 0.05, maderaO));
          },
          engranaje(a, g, mt) {
            const RA = 0.6, NA = 12, NB = 7, RB = RA * NB / NA, al = 0.62, A = [-0.3, 0.88], B = [A[0] + (RA + RB) * Math.cos(al), A[1] + (RA + RB) * Math.sin(al)], ru = [];
            losa(a, 0.95, 0.5, 0.12, 0, 0.14, 0.04, maderaO, madera); for (const [x, y, w] of [[A[0], A[1], 0.13], [B[0], B[1], 0.1]]) { cj(a, x - w, x + w, 0.12, y + 0.1, -0.3, -0.17, m2(madera, papel, 0.12)); con(a, mover(x, y, -0.2, 0, Math.PI / 2), () => torno(a, 0, 0, 0, [[0.07, 0], [0.07, 0.5], [0, 0.5]], 16, metalO)); }
            const rueda = (r, n, c, q, z) => { const b = nueva(), d = 0.085, per = [], hu = []; for (let i = 0; i < n; i++) for (const [u, rr] of [[-0.27, r - d], [-0.15, r + d], [0.15, r + d], [0.27, r - d]]) { const t = TAU * (i + u) / n; per.push([rr * Math.cos(t), rr * Math.sin(t)]); }
              const nh = r > 0.5 ? 5 : 0; for (let h = 0; h < nh; h++) { const P = []; for (let k = 0; k < 14; k++) { const t = -TAU * k / 14, c0 = TAU * (h + 0.5) / nh; P.push([Math.cos(c0) * r * 0.54 + 0.105 * Math.cos(t), Math.sin(c0) * r * 0.54 + 0.105 * Math.sin(t)]); } hu.push(P); }
              const V2 = (P) => P.map((x) => new THREE.Vector2(x[0], x[1])), tr = THREE.ShapeUtils.triangulateShape(V2(per), hu.map(V2)), todos = per.concat(...hu); for (const [zz, s] of [[0.12, 1], [-0.12, -1]]) for (const x of tr) poli(b, x.map((i) => [todos[i][0], todos[i][1], zz]), c, [0, 0, s]);
              for (const P of [per, ...hu]) for (let i = 0; i < P.length; i++) { const p0 = P[i], p1 = P[(i + 1) % P.length]; poli(b, [[p0[0], p0[1], 0.12], [p1[0], p1[1], 0.12], [p1[0], p1[1], -0.12], [p0[0], p0[1], -0.12]], m2(c, tinta, 0.12), [p1[1] - p0[1], p0[0] - p1[0], 0]); } con(b, mover(0, 0, 0.1, 0, Math.PI / 2), () => torno(b, 0, 0, 0, [[r * 0.3, 0], [r * 0.3, 0.07], [r * 0.24, 0.1], [0, 0.1]], 22, metalO));
              const h = new THREE.Group(); h.position.set(q[0], q[1], z); g.add(h); poner(b, h, mt); ru.push(h); }; rueda(RA, NA, metal, A, 0.02); rueda(RB, NB, m2(oro, tinta, 0.2), B, 0.02);
            return (t) => { const th = t * 0.55; ru[0].rotation.z = th; ru[1].rotation.z = al + Math.PI + Math.PI / NB - (th - al) * NA / NB; };
          },
          gota(a) {
            const ag = m2(azul, blanco, 0.12); torno(a, 0, 0, 0, [[0.6, 0], [0.92, 0.12], [0.95, 0.17], [0.88, 0.17], [0.8, 0.13]], 36, m2(piedra, blanco, 0.4)); torno(a, 0, 0.1, 0, [[0.86, 0.035], [0, 0.036]], 36, m2(azulH, azul, 0.45)); for (const r of [0.62, 0.76]) torno(a, 0, 0.13, 0, [[r, 0], [r - 0.02, 0.018], [r - 0.045, 0]], 36, m2(ag, blanco, 0.4));
            const P = [], n = 22; for (let i = 0; i <= n; i++) { const u = i / n, y = 1.78 * u; const r = u < 0.32 ? 0.56 * Math.sqrt(Math.max(0, 1 - Math.pow(1 - u / 0.32, 2))) : 0.56 * Math.pow(Math.cos((u - 0.32) / 0.68 * Math.PI / 2), 1.35); P.push([r, y]); } torno(a, 0, 0.13, 0, P, 32, ag, 1, 0); elip(a, -0.24, 0.92, 0.41, 0.075, 0.17, 0.04, blanco, 0, 1, 12, 0.8); elip(a, -0.3, 0.64, 0.42, 0.045, 0.06, 0.03, blanco, 0, 1, 10, 0.8);
          },
        };

        // ================= LAS FICHAS
        const fichas = p.fichas.map((f, i) => {
          const [x, z] = p.puestos[i], mt = material(), g = new THREE.Group(); g.position.set(x, BASE, z); raiz.add(g); const F = { f, g, mt, vacia: f.vacia, gira: null };
          if (f.vacia) {      // el hueco: un marco bajo, el fondo hondo y los guiones del borde
            const a = nueva(), A = contorno(HW, HW, 0.3), B = contorno(HW - 0.04, HW - 0.04, 0.26), D = contorno(HW - 0.3, HW - 0.3, 0.16), hondo = m2(tapete, tinta, 0.72), marco = m2(tapete, papel, 0.24); faja(a, A, 0, A, 0.13, marco); faja(a, A, 0.13, B, 0.16, marco); faja(a, B, 0.16, D, 0.1601, marco);
            for (let k = 0; k < D.length; k++) { const j = (k + 1) % D.length, q0 = D[k], q1 = D[j]; poli(a, [[q0[0], 0.16, q0[1]], [q1[0], 0.16, q1[1]], [q1[0], 0.014, q1[1]], [q0[0], 0.014, q0[1]]], hondo, [-(q1[1] - q0[1]), 0, q1[0] - q0[0]]); } poli(a, D.map((q) => [q[0], 0.014, q[1]]), hondo, [0, 1, 0]); F.losa = poner(a, g, mt);
            const b = nueva(); b.w = 1; const lado = HW - 0.15, nl = 5, l = 0.29, c = m2(papel, tapete, 0.12); for (let e = 0; e < 4; e++) con(b, mover(0, 0, 0, e * Math.PI / 2), () => { for (let k = 0; k < nl; k++) { const u = mix(-lado + 0.3, lado - 0.3, k / (nl - 1)); con(b, mover(u, 0, lado), () => losa(b, l / 2, 0.065, 0.05, 0, 0.09, 0.02, c)); } }); F.guiones = poner(b, g, mt); F.guiones.position.y = 0.16;
          } else {
            const a = nueva(); a.w = 1; losa(a, HW, HW, 0.3, 0, ALTO, 0.07, fichaC); a.w = 0.45; losa(a, HW - 0.16, HW - 0.16, 0.2, ALTO - 0.02, CARA, 0.03, fichaC, fichaT); a.w = 0; cj(a, -0.82, 0.82, 0.11, 0.36, HW - 0.02, HW + 0.035, fichaT); for (const s of [-1, 1]) con(a, mover(s * 0.74, 0.235, HW + 0.03, 0, Math.PI / 2), () => torno(a, 0, 0, 0, [[0.035, 0], [0.025, 0.02], [0, 0.022]], 10, metalO));
            F.s = new THREE.Group(); g.add(F.s); F.losa = poner(a, F.s, mt); F.o = new THREE.Group(); F.o.position.y = CARA; F.s.add(F.o); const o = nueva(); F.gira = OBJ[f.objeto](o, F.o, mt) || null; poner(o, F.o, mt);
            const b = nueva(); losa(b, HW - 0.3, HW - 0.3, 0.2, 0, 1, 0.001, m2(oscuro, papel, 0.12)); F.pie = poner(b, g, mt); F.pie.scale.y = 0.001;
          }
          F.som = contacto([[0, 0, HW + 0.12, HW + 0.12]], 0.02, g); return F;
        });

        // ================= LAS CONEXIONES: el canal sale del borde de una ficha y llega al de la siguiente
        const con_ = []; const NC = p.cerrar ? N : N - 1;
        for (let j = 0; j < NC; j++) {
          const jn = (j + 1) % N, A = p.puestos[j], B = p.puestos[jn], punt = p.fichas[j].vacia || p.fichas[jn].vacia, dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz), M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], cz0 = p.disposicion === "arco" ? 6 : 0;
          let n = [dz / L, -dx / L]; if (n[0] * M[0] + n[1] * (M[1] - cz0) < 0) n = [-n[0], -n[1]]; const comba = (p.disposicion === "circulo" || p.disposicion === "arco") && N > 2 ? 0.45 : 0;
          const F = (u) => { const c = 4 * comba * u * (1 - u); return [A[0] + dx * u + n[0] * c, A[1] + dz * u + n[1] * c]; }, fuera = (q, O, m) => Math.max(Math.abs(q[0] - O[0]), Math.abs(q[1] - O[1])) > HW + m;
          let u0 = 0, u1 = 1; while (u0 < 0.5 && !fuera(F(u0), A, 0.08)) u0 += 0.002; while (u1 > 0.5 && !fuera(F(u1), B, 0.1)) u1 -= 0.002;
          const LP = 0.62, uf = Math.max(u0 + 0.02, u1 - LP / L), pts = []; for (let i = 0; i <= SEG; i++) pts.push(F(mix(u0, uf, i / SEG)));
          const T = (i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(SEG, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
          const g = new THREE.Group(); g.position.y = BASE; raiz.add(g); const a = nueva(), cb = punt ? gris : fichaC, fondo = m2(acento, tinta, 0.12), per = punt ? [[-0.15, 0, cb], [-0.15, 0.11, cb], [0.15, 0.11, cb], [0.15, 0]] : [[-0.3, 0, cb], [-0.27, 0.2, fichaT], [-0.17, 0.2, cb], [-0.15, 0.08, fondo], [0.15, 0.08, cb], [0.17, 0.2, fichaT], [0.27, 0.2, cb], [0.3, 0]];
          const cada = []; for (let i = 0; i < SEG; i++) { const t0 = T(i), t1 = T(i + 1), P = (q, t, w, y) => [q[0] - t[1] * w, y, q[1] + t[0] * w];
            if (!punt || i % 12 < 7) for (let k = 0; k + 1 < per.length; k++) { const [w0, y0, c] = per[k], [w1, y1] = per[k + 1], nw = -(y1 - y0), ny = w1 - w0; poli(a, [P(pts[i], t0, w0, y0), P(pts[i], t0, w1, y1), P(pts[i + 1], t1, w1, y1), P(pts[i + 1], t1, w0, y0)], c, [-t0[1] * nw, ny, t0[0] * nw]); }
            if (punt && (i % 12 === 0 || i % 12 === 6)) { const q = i % 12 ? pts[i + 1] : pts[i], t = i % 12 ? t1 : t0, s = i % 12 ? 1 : -1; poli(a, [P(q, t, -0.15, 0), P(q, t, -0.15, 0.11), P(q, t, 0.15, 0.11), P(q, t, 0.15, 0)], cb, [s * t[0], 0, s * t[1]]); }
            cada.push(a.idx.length); }
          const m = poner(a, g), pa = nueva(), cp = punt ? gris : acento, tri = [[LP, 0], [-0.06, 0.52], [-0.06, -0.52]], tr2 = [[LP - 0.12, 0], [0, 0.42], [0, -0.42]], h = punt ? 0.15 : 0.27; faja(pa, tri.slice().reverse(), 0, tri.slice().reverse(), h - 0.05, cp); faja(pa, tri.slice().reverse(), h - 0.05, tr2.slice().reverse(), h, cp); poli(pa, tr2.map((q) => [q[0], h, q[1]]), cp, [0, 1, 0]);
          const pg = new THREE.Group(); g.add(pg); poner(pa, pg); const bolas = []; if (!punt && p.pulso) for (let k = 0; k < 2; k++) { const b = nueva(); elip(b, 0, 0, 0, 0.115, 0.115, 0.115, m2(blanco, C("luces"), 0.25), 0, 1, 14, 0.7); const q = poner(b, g); q.userData.sinSombra = true; bolas.push(q); }
          con_.push({ j, jn, g, m, cada, pts, T, pg, bolas });
        }

        const vapor = taza && MAQ.PARTICULAS ? MAQ.PARTICULAS.nube(ctx, 64, "humo") : null;
        let tz = null; if (taza) { raiz.updateMatrixWorld(true); const q = new THREE.Vector3(taza[0], 1.0, taza[1]).applyMatrix4(raiz.matrixWorld); tz = { x: q.x, y: -q.z, lev: 1.0 * p.tamano }; }
        raiz.updateMatrixWorld(true); U.uLamP.value.set(BX * -0.12, 1.2, -BZ * 0.1).applyMatrix4(raiz.matrixWorld);
        U.uAmb.value = noche ? (p.utiles ? 0.8 : 1) : 1; U.uLamK.value = p.utiles ? (noche ? 0.46 : 0.05) : 0;
        const s = { id: p.id, p, U, N, NC, fichas, con_, vapor, tz, estado: { aparecer: 0, conectar: 0, activas: [] } };
        MAQ.TABLEROFICHAS.piezas[p.id] = { estado: () => ({ ...s.estado }) };
        return s;
      });
    },
    en(t, lista, ctx) {
      const A = MAQ.ANIMAR;
      for (const s of lista) {
        const { p, N, NC } = s, fz = (n) => cl(ctx.faseEscrita(s.id, n) ? +ctx.fase(s.id, n) || 0 : +p[n] || 0), fA = fz("aparecer"), fC = fz("conectar");
        const br = ctx.cuadro.brillo[s.id]; s.U.uBri.value = 1 + 0.22 * (br ? cl((br - 1) / 0.9, 0, 1.2) : 0);
        // ---- cuál está activa: «activar» = i/N (entre dos, una baja y la otra sube); «activar-i», esa sola
        const pos = ctx.faseEscrita(s.id, "activar") ? cl(+ctx.fase(s.id, "activar") || 0) * N : +p.activa || 0, act = [], ent = [];
        s.fichas.forEach((F, i) => {
          const u = cl(fA * N - i + 1e-6); ent.push(u); let w = s3(1 - Math.abs(pos - (i + 1))); const n1 = "activar-" + (i + 1); if (ctx.faseEscrita(s.id, n1)) w = cl(+ctx.fase(s.id, n1) || 0); w *= cl((u - 0.85) / 0.15); act.push(w);
          F.g.visible = u > 0.002; if (!F.g.visible) return; F.mt.uniforms.uAct.value = w; const cae = A.rebote(cl(u / 0.68), 1, 0.12);
          if (F.vacia) { const k = s3(u / 0.5); F.losa.scale.set(mix(0.6, 1, k), Math.max(0.01, k), mix(0.6, 1, k)); const q = A.sobrepaso(cl((u - 0.4) / 0.6), 1.4); F.guiones.visible = u > 0.4; F.guiones.scale.set(Math.max(0.01, q), Math.max(0.01, q) * (1 + 1.6 * w), Math.max(0.01, q)); F.som.material.uniforms.uK.value = 0; return; }
          const sube = SUBE * w; F.s.position.y = 3.4 * (1 - cae) + sube; F.s.scale.setScalar(Math.max(0.01, s3(u * 6))); F.pie.visible = sube > 0.004; F.pie.scale.y = Math.max(0.001, sube + 0.02);
          const o = u >= 1 ? 1 : A.sobrepaso(cl((u - 0.5) / 0.5), 1.7); F.o.visible = o > 0.01; F.o.scale.setScalar(Math.max(0.01, o)); if (F.gira) F.gira(t); F.som.material.uniforms.uK.value = ((ctx.CFG.sombra_contacto || 0.28) + 0.1) * s3(cae) * (1 - 0.35 * w);
        });
        for (const c of s.con_) {
          const lista_ = Math.min(ent[c.j], ent[c.jn]) >= 0.999, k = lista_ ? cl(fC * NC - c.j + 1e-6) : 0; c.g.visible = k > 0.002; if (!c.g.visible) continue;
          const v = s3(k) * SEG, n = Math.min(SEG, Math.ceil(v)), i0 = Math.min(SEG - 1, Math.floor(v)), fr = v - i0; c.m.geometry.setDrawRange(0, n ? c.cada[n - 1] : 0);
          const d = c.T(Math.round(v)), P = (i, f) => [mix(c.pts[i][0], c.pts[i + 1][0], f), mix(c.pts[i][1], c.pts[i + 1][1], f)], q = P(i0, fr); c.pg.position.set(q[0], 0, q[1]); c.pg.rotation.y = -Math.atan2(d[1], d[0]); c.pg.scale.setScalar(Math.max(0.01, k >= 1 ? 1 : A.sobrepaso(cl(k * 4), 1.2)));
          c.bolas.forEach((b, m) => { const x = t / 1.9 + m / 2 + c.j * 0.23, u = x - Math.floor(x), e = Math.min(1, 3 * Math.sin(Math.PI * u)) * cl((s3(k) - u) * 8), i = Math.min(SEG - 1, Math.floor(u * SEG)), z = P(i, u * SEG - i); b.visible = e > 0.02; b.position.set(z[0], 0.17, z[1]); b.scale.setScalar(Math.max(0.01, e)); });
        }
        if (s.vapor) { s.vapor.limpiar(); const per = 2.6; for (let i = 0; i < 4; i++) { const x = t / per + i / 4, c = Math.floor(x); s.vapor.rafaga((x - c) * per, { x: s.tz.x, y: s.tz.y, lev: s.tz.lev, radio_m: 0.3 * p.tamano, alto_m: 1.9 * p.tamano, dur: per, cuantas: 8, semilla: c * 7 + i + p.semilla, k: 0.8 }); } s.vapor.listo(); }
        s.estado = { aparecer: fA, conectar: fC, activas: act };
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
