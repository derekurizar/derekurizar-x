// Pieza «llanuracaliza» (ficha: llanuracaliza.json; reglas: scripts/maqueta_tipos/llanuracaliza.py): un bloque-diagrama
// GENÉRICO de una llanura de caliza bajo la selva (esquema, no a escala, sin lugar real). Centrado en `lugar` y girado por
// `rumbo` (u: hacia `rumbo`; v: a su izquierda; la CARA del corte que se mira es v = −WV). METROS × K (K = tamano_m / 400);
// z = altura sobre el piso medio de la llanura (0); el bloque baja D y se apoya en el suelo del mundo.
// - ARRIBA: lomas bajas (sin pendientes fuertes) y una hondonada suave hacia el SUMIDERO; el piso de la selva con su
//   hojarasca, la VEREDA de tierra con piedras sueltas y el DOSEL cerrado de copas de caras planas en varios verdes, con
//   emergentes y algunas palmas (todo genérico: ni altura ni especie); en los cantos, troncos y arbustos.
// - EL SUMIDERO (al borde del corte, para verse en sección): el techo hundido de una caverna, la boca abierta en la llanura,
//   la garganta y la caverna que se ensancha abajo con agua en el fondo; arbustos en la orilla.
// - EL CORTE (cuatro caras): el suelo delgado y pedregoso arriba; la caliza en capas casi horizontales con sus juntas y sus
//   poros; GRIETAS que bajan desde el suelo hasta CAVIDADES (huecos oscuros) o hasta la caverna del sumidero.
// - LA FASE «lluvia» (ctx.fase(id, "lluvia"), o `lluvia_desde` + `lluvia_s`, o `lluvia` fija): cae la lluvia, el dosel se
//   mece más, el suelo se oscurece, el agua baja por las grietas (un frente que desciende, con gotas que corren por ellas),
//   las cavidades se llenan desde abajo y sube el agua del sumidero. Nada de esto se mueve antes de su fase (A1, A2).
// - CON VIDA sin lluvia: el dosel se mece y el agua del sumidero brilla; con `personas`, gente que camina por la vereda.
// - De noche (ES.noche) no hay luces que inventar: el dosel y la caliza se aclaran para leerse sobre el fondo oscuro.
// Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin); sin texto ni números. Seek puro. La misma cuenta vive en el .py.
(function (MAQ) {
  const L = 200, WV = 120, D = 52, SUELO = 2.6, TAU = 2 * Math.PI;
  const US = -64, ZW0 = -27, ZSUBE = 3.5;
  // el perfil del sumidero: [z, radio] de la boca a la caverna (lineal entre nodos; fuera, el de la punta)
  const PERFIL = [[12, 13], [-3, 13], [-8, 10.5], [-13, 15], [-19, 21], [-26, 23], [-31, 20], [-35, 13], [-37.5, 0]];
  const ZBOT = -37.5;
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const fase = (s) => ((s * 0.6180339887) % 1) * TAU;
  const radio = (z) => {
    if (z >= PERFIL[0][0]) return PERFIL[0][1];
    for (let i = 1; i < PERFIL.length; i++) {
      const [za, ra] = PERFIL[i - 1], [zb, rb] = PERFIL[i];
      if (z >= zb) return ra + (rb - ra) * (za - z) / (za - zb);
    }
    return 0;
  };
  // las lomas bajas (± 5 m) y la hondonada suave hacia el sumidero: la misma cuenta en el .py
  const alto = (u, v, ph, sum) => {
    const b = 2.6 * Math.sin(u / 47 + ph) * Math.cos(v / 39 - 0.6 * ph) + 1.6 * Math.sin(u / 23 + v / 31 + 2 * ph) + 1.2 * Math.cos(v / 57 + ph);
    if (!sum) return b;
    const d2 = ((u - US) * (u - US) + (v + WV) * (v + WV)) / (42 * 42);
    return b * (1 - 0.9 * Math.exp(-d2)) - 2 * Math.exp(-d2 * 1.6);
  };
  const vereda = (u, ph) => -38 + 16 * Math.sin(u / 62 + 0.5 * ph);
  // Lo que la pieza PUBLICA (m472): sus constantes y, por id, su estado (MAQ.LLANURACALIZA.piezas[id]): la geometría
  // (E, W2, h, radio, US, WV, D) y lluvia(t) (la fase del cuadro, 0–1), nivel(t) (la z del agua del sumidero). Nadie la copia.
  MAQ.LLANURACALIZA = { alto, radio, vereda, L, WV, D, US, ZW0, ZSUBE, ZBOT, SUELO, piezas: {} };
  const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

  MAQ.PIEZAS.llanuracaliza = {
    orden: 74,                                     // después de los eventos: lee la fase «lluvia» de este cuadro
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp, uComun, GLSL_COMUN } = ctx;
      MAQ.LLANURACALIZA.piezas = {};
      const noche = !!ES.noche, oscuro = ES.modo === 1 || noche, dia = !!ES.dia;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      const ico = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      // ---- los tonos (todos del estilo)
      const verdes = [
        tonos.verde.clone().multiplyScalar(noche ? 1.25 : 0.82),
        tonos.verde.clone().lerp(tonos.bien, 0.35).multiplyScalar(noche ? 1.05 : 0.7),
        tonos.campo2.clone().lerp(tonos.verde, 0.6).multiplyScalar(noche ? 1.3 : 0.86),
        tonos.verde.clone().lerp(tonos.linea, 0.22).multiplyScalar(noche ? 1.4 : 0.9),
        tonos.verde.clone().lerp(tonos.medio, 0.18).multiplyScalar(noche ? 1.1 : 0.9),
      ];
      const cEmerg = tonos.verde.clone().lerp(tonos.medio, 0.1).lerp(tonos.bien, 0.12).multiplyScalar(noche ? 1.3 : 0.95);
      const cPalma = tonos.verde.clone().lerp(tonos.campo2, 0.45).lerp(tonos.medio, 0.1).multiplyScalar(noche ? 1.3 : 0.92);
      const cArbusto = tonos.verde.clone().lerp(tonos.linea, 0.3).multiplyScalar(noche ? 1.05 : 0.62);
      const cTronco = tonos.linea.clone().lerp(C("tierra_media"), noche ? 0.55 : 0.45);
      const cSoto = tonos.verde.clone().lerp(tonos.linea, 0.45).multiplyScalar(noche ? 1.0 : 0.55);
      const cHojarasca = C("tierra_media").lerp(tonos.linea, 0.45).multiplyScalar(noche ? 0.6 : 0.7);
      const cVereda = C("tierra_media").lerp(tonos.arena, 0.35).multiplyScalar(noche ? 1.0 : 0.95);
      const cSuelo = C("tierra_media").lerp(tonos.asfalto, 0.4).multiplyScalar(oscuro ? 0.95 : 0.72);
      const cSueloM = cSuelo.clone().multiplyScalar(0.62);
      const cPiedra = tonos.muro.clone().lerp(tonos.pavimento, 0.45).multiplyScalar(oscuro ? 1.0 : 0.92);
      const cCal1 = tonos.muro.clone().lerp(tonos.arena, 0.35).lerp(C("tierra_alta"), 0.12).multiplyScalar(oscuro ? 1.05 : 0.95);
      const cCal2 = cCal1.clone().lerp(tonos.pavimento, 0.35).multiplyScalar(0.86);
      const cJunta = cCal1.clone().lerp(tonos.asfalto, 0.35).multiplyScalar(0.62);
      const cPoro = cCal1.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.5);
      const cHueco = tonos.linea.clone().lerp(tonos.asfalto, 0.5).multiplyScalar(oscuro ? 0.55 : 0.32);
      const cGrieta = tonos.linea.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(oscuro ? 0.7 : 0.42);
      const cAguaC = tonos.agua.clone().lerp(C("costa"), 0.4).multiplyScalar(oscuro ? 1.9 : 1.2);
      const cAgua = tonos.agua.clone().lerp(C("costa"), 0.3).lerp(tonos.verde, 0.12).multiplyScalar(oscuro ? 1.5 : 1.0);
      const cGota = tonos.agua.clone().lerp(C("costa"), 0.5).multiplyScalar(oscuro ? 2.2 : 1.3);
      const cLluvia = C("costa").lerp(tonos.agua, 0.35);
      const c = new THREE.Color();

      // ---- el material del dosel: se mece (vertex shader, puro de uT) y más con la lluvia (uMece)
      const matVeg = () => new THREE.ShaderMaterial({
        uniforms: { ...uComun(), uBrillo: { value: 1 }, uMece: { value: 0.3 } },
        side: THREE.DoubleSide,
        vertexShader: "attribute vec3 color; attribute float aMece; uniform float uT, uMece; varying vec3 vCol, vPos;" +
          "void main(){ vCol = color; vec4 w = modelMatrix * vec4(position, 1.0); float f = aMece * uMece;" +
          " w.x += f * (sin(uT * 0.85 + w.x * 0.09 + w.z * 0.05) + 0.45 * sin(uT * 2.3 + w.z * 0.23));" +
          " w.z += f * 0.6 * sin(uT * 1.15 + w.x * 0.07 + 1.3); vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
        fragmentShader: GLSL_COMUN + "uniform float uBrillo; varying vec3 vCol, vPos;" +
          "void main(){ gl_FragColor = vec4(salida(niebla(vCol * uBrillo, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }" });

      return piezas.map((p, np) => {
        const K = p.tamano_m / 400, M = metros(1) * K, ph = fase(p.semilla), SUM = !!p.sumidero, CORTE = p.corte !== false;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const y0 = ctx.suelo(p.x, p.y);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, z) => { const [x, y] = W2(u, v); return [x, y0 + (D + z) * M, -y]; };
        const h = (u, v) => alto(u, v, ph, SUM);
        const wd = (du, dv, dz) => [du * ux - dv * uy, dz, -(du * uy + dv * ux)];
        const vV = (u) => vereda(u, ph);
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const q = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (q(ix, iy) * (1 - sx) + q(ix + 1, iy) * sx) * (1 - sy) + (q(ix, iy + 1) * (1 - sx) + q(ix + 1, iy + 1) * sx) * sy;
        };
        const mats = [];
        const solido = malla.nueva(), piedras = malla.nueva();
        const cara = (acc, P, col, ref) => {
          const [A, B, , Dd] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [Dd[0] - A[0], Dd[1] - A[1], Dd[2] - A[2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
          if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
          for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
          acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        };
        const geo = (pos, col, idx, extra) => {
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(pos instanceof Float32Array ? pos : new Float32Array(pos), 3));
          g.setAttribute("color", new THREE.BufferAttribute(col instanceof Float32Array ? col : new Float32Array(col), 3));
          for (const [n, arr, k] of extra || []) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(arr), k));
          g.setIndex(idx);
          return g;
        };
        const ponerMalla = (g, mat, orden) => { const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); mats.push(mat); return m; };
        const enHueco = (u, v, extra) => SUM && Math.hypot(u - US, v + WV) < radio(0) + (extra || 0);

        // ================= la tapa: el piso de la selva, la vereda y la hondonada del sumidero (con su boca abierta)
        { const du = 3, dv = 3, nu = Math.round(2 * L / du), nv = Math.round(2 * WV / dv);
          const pos = [], col = [], idx = [], dentro = [], R0 = radio(0);
          for (let j = 0; j <= nv; j++) { const v0 = -WV + 2 * WV * j / nv;
            for (let i = 0; i <= nu; i++) { let u = -L + 2 * L * i / nu, v = v0;
              const dd = Math.hypot(u - US, v + WV), adentro = SUM && dd < R0;
              dentro.push(adentro ? 1 : 0);
              if (adentro) { const a = Math.atan2(v + WV, u - US); u = US + R0 * Math.cos(a); v = -WV + R0 * Math.max(0, Math.sin(a)); }
              const z = h(u, v), nx = (h(u - 1.5, v) - h(u + 1.5, v)) / 3, ny = (h(u, v - 1.5) - h(u, v + 1.5)) / 3;
              const nn = wd(nx * 1.6, ny * 1.6, 1), ln = Math.hypot(...nn), l = sombra(nn[0] / ln, nn[1] / ln, nn[2] / ln);
              const n1 = ruido(u, v, 9, 11), n2 = ruido(u, v, 3, 12), dvr = Math.abs(v - vV(u));
              c.copy(cSoto).lerp(cHojarasca, 0.55 * liso(0.5, 0.9, n1)).multiplyScalar(0.85 + 0.25 * n2);
              if (SUM) c.lerp(cSuelo.clone().lerp(cPiedra, 0.25 * n2), 0.7 * (1 - liso(R0 + 1, R0 + 9, dd)));
              c.lerp(cVereda.clone().multiplyScalar(0.9 + 0.2 * n2), 1 - liso(1.2, 2.4, dvr));
              const P = E(u, v, z); pos.push(...P); col.push(c.r * l, c.g * l, c.b * l);
            } }
          for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
            const a = j * (nu + 1) + i, b = a + 1, cc = a + nu + 1, d = cc + 1;
            if (dentro[a] + dentro[b] + dentro[cc] + dentro[d] >= 3) continue;
            idx.push(a, cc, b, b, cc, d);
          }
          const mat = malla.material({ textura: 0.25 }); ponerMalla(geo(pos, col, idx), mat, 2);
        }
        // piedras sueltas en la vereda y en la orilla de la boca (el suelo pedregoso)
        { const NPd = 260;
          for (let i = 0; i < NPd; i++) {
            let u, v;
            if (i < 190) { u = -L + 4 + (2 * L - 8) * hz(i, 300); v = vV(u) + (hz(i, 301) - 0.5) * 4.2; }
            else if (SUM) { const a = Math.PI * hz(i, 302), rr = radio(0) + 1 + 7 * hz(i, 303); u = US + rr * Math.cos(a); v = -WV + 1 + rr * Math.sin(a); }
            else continue;
            const s = 0.25 + 0.45 * hz(i, 304), a = hz(i, 305) * TAU, P = E(u, v, h(u, v) + s * 0.2);
            const ca = Math.cos(a), sa = Math.sin(a), col = cPiedra.clone().multiplyScalar(0.78 + 0.3 * hz(i, 306));
            const tr = []; for (let k = 0; k < ico.length; k += 3) { const x = ico[k] * s * 1.3, y = ico[k + 1] * s * 0.6, z = ico[k + 2] * s;
              tr.push([P[0] + (x * ca - z * sa) * M, P[1] + y * M, P[2] + (x * sa + z * ca) * M]); }
            for (let k = 0; k < tr.length; k += 3) { const q = piedras.pos.length / 3;
              const e1 = [tr[k + 1][0] - tr[k][0], tr[k + 1][1] - tr[k][1], tr[k + 1][2] - tr[k][2]], e2 = [tr[k + 2][0] - tr[k][0], tr[k + 2][1] - tr[k][1], tr[k + 2][2] - tr[k][2]];
              let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0]; const n = Math.hypot(nx, ny, nz) || 1;
              const l = sombra(nx / n, Math.abs(ny / n), nz / n);
              for (const w of tr.slice(k, k + 3)) { piedras.pos.push(...w); piedras.col.push(col.r * l, col.g * l, col.b * l); }
              piedras.idx.push(q, q + 1, q + 2); }
          }
        }

        // ================= el corte: las caras del bloque (capas, juntas, poros, grietas y cavidades)
        // los rasgos de cada cara, en sus coordenadas (w a lo largo de la cara, z): cavidades {w, z, rx, rz} y grietas
        // {w0, w1, z1, amp, fz, hondo}: bajan del suelo (o, las hondas, del fondo de una cavidad) hasta z1
        const rasgos = (cara, wmin, wmax, nCav, evita) => {
          const cav = [], gr = [];
          for (let i = 0; i < nCav; i++) {
            let w = wmin + (wmax - wmin) * (i + 0.25 + 0.5 * hz(i + cara * 17, 400)) / nCav;
            if (evita && Math.abs(w - evita) < 40) w = evita + (w >= evita ? 40 : -40);
            const z = -15 - 26 * hz(i + cara * 17, 401), rx = 7 + 8 * hz(i + cara * 17, 402), rz = 2.8 + 3.2 * hz(i + cara * 17, 403);
            cav.push({ w, z, rx, rz });
            for (const sg of [-1, 1]) {
              if (sg > 0 && hz(i + cara * 17, 404) < 0.35) continue;
              gr.push({ w0: w + sg * (rx * 0.4 + 6 + 10 * hz(i * 3 + cara, 405 + sg)), w1: w + sg * rx * 0.25, z1: z + rz * 0.9, amp: 1.2 + 2.2 * hz(i, 407 + sg), fz: hz(i + cara, 409 + sg) * TAU, hondo: false });
            }
            if (z - rz > -D + 8 && hz(i + cara * 17, 411) < 0.75) gr.push({ w0: w + (hz(i, 412) - 0.5) * rx * 0.6, w1: w + (hz(i, 413) - 0.5) * 14, z0: z - rz * 0.85, z1: -D + 2, amp: 1.5, fz: hz(i, 414) * TAU, hondo: true });
          }
          // grietas que no llevan a ninguna cavidad visible (el agua sigue bajando por ellas)
          for (let i = 0; i < 3; i++) { const w = wmin + 12 + (wmax - wmin - 24) * hz(i + cara * 31, 420);
            if (evita && Math.abs(w - evita) < 34) continue;
            gr.push({ w0: w, w1: w + (hz(i, 421) - 0.5) * 16, z1: -18 - 22 * hz(i + cara, 422), amp: 1 + 2 * hz(i, 423), fz: hz(i, 424) * TAU, hondo: false }); }
          // en la cara del frente, dos grietas que llegan a la caverna del sumidero
          if (evita !== null && evita !== undefined && SUM) {
            gr.push({ w0: US - 30, w1: US - radio(-14) + 0.6, z1: -14, amp: 1.6, fz: 0.7, hondo: false });
            gr.push({ w0: US + 31, w1: US + radio(-17) - 0.6, z1: -17, amp: 2.0, fz: 2.1, hondo: false });
          }
          return { cav, gr };
        };
        const ruta = (g, z, ztop) => { const z0 = g.hondo ? g.z0 : ztop, s = clamp((z0 - z) / Math.max(1, z0 - g.z1), 0, 1);
          return [g.w0 + (g.w1 - g.w0) * s + g.amp * Math.sin(z / 5.5 + g.fz) * Math.sin(Math.PI * s), s]; };
        // el color de un punto de una cara: seco, mojado, el tipo (0 caliza, 1 grieta, 2 cavidad, 3 suelo) y su avance s
        const punto = (w, z, ztop, fila, R) => {
          const out = { a: null, b: null, tipo: 0, s: 0 };
          if (fila <= 1) {                                  // el suelo delgado y pedregoso
            const pd = hz(Math.round(w * 1.1) * 131 + fila, 430) < 0.2;
            out.a = (pd ? cPiedra.clone().multiplyScalar(0.8) : cSuelo.clone().multiplyScalar(0.88 + 0.2 * ruido(w, z, 3, 431)));
            out.b = pd ? out.a.clone().multiplyScalar(0.85) : cSueloM.clone(); out.tipo = 3; return out;
          }
          // la caliza en capas casi horizontales: su junta y su poro
          const zz = z + 0.6 * Math.sin(w / 80 + ph), th = 5.2, li = Math.floor(zz / th), fr = zz / th - li;
          let col = ((li & 1) ? cCal1 : cCal2).clone().multiplyScalar(0.9 + 0.14 * hz(li + 500, 432) + 0.06 * ruido(w, z, 14, 433));
          if (!CORTE) { out.a = col; out.b = col; return out; }
          if (fr < 0.07) col = cJunta.clone();
          else if (hz(Math.round(w * 0.8) * 977 + Math.round(z * 1.1), 434) < 0.06) col = cPoro.clone();
          out.a = col; out.b = col;
          for (const q of R.cav) {
            const dw = (w - q.w) / q.rx, dz = (z - q.z) / q.rz, e = dw * dw + dz * dz + 0.18 * (ruido(w, z, 3, 435) - 0.5);
            if (e < 1) { out.a = cHueco.clone().multiplyScalar(0.75 + 0.45 * clamp((q.z + q.rz - z) / (2 * q.rz), 0, 1)); out.b = cAguaC.clone();
              out.tipo = 2; out.s = clamp((z - (q.z - q.rz)) / (2 * q.rz), 0, 1); return out; }
            if (e < 1.5) { out.a = col.clone().multiplyScalar(0.62 + 0.3 * (e - 1) / 0.5); out.b = out.a; }
          }
          for (const g of R.gr) {
            if (z > (g.hondo ? g.z0 : ztop) || z < g.z1) continue;
            const [pw, s] = ruta(g, z, ztop), wid = (g.hondo ? 0.8 : 1.05) * (1 - 0.35 * s);
            if (Math.abs(w - pw) < wid) { out.a = cGrieta.clone(); out.b = cAguaC.clone().multiplyScalar(0.92); out.tipo = 1; out.s = g.hondo ? 0.72 + 0.28 * s : s; return out; }
          }
          return out;
        };
        const CARAS = [];
        const ROWS = 58;
        // una cara: `col(j)` → [u, v] a lo largo de ella, w = su coordenada, `fuera` = su normal (u, v), `dina` = se moja
        const hacerCara = (n, colj, wDe, fuera, R, hueco, dina) => {
          const nW = wd(fuera[0], fuera[1], 0), l = sombra(nW[0], nW[1], nW[2]) * 0.98;
          const N = (n + 1) * ROWS, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), seco = new Float32Array(N * 3), moj = new Float32Array(N * 3);
          const tipo = new Uint8Array(N), sv = new Float32Array(N), zs = new Float32Array(N), ws = new Float32Array(N);
          for (let j = 0; j <= n; j++) {
            const [u, v] = colj(j), w = wDe(u, v), tp = h(u, v), sz = SUELO * (0.8 + 0.45 * ruido(w, 0, 6, 436));
            for (let k = 0; k < ROWS; k++) {
              const z = k === 0 ? tp : k === 1 ? tp - sz : k === 2 ? tp - sz - 0.25 : (tp - sz - 0.25) + (-D - (tp - sz - 0.25)) * ((k - 2) / (ROWS - 3));
              const i = k * (n + 1) + j, P = E(u, v, z), q = punto(w, z, tp - sz, k, R);
              pos.set(P, i * 3); zs[i] = z; ws[i] = w; tipo[i] = q.tipo; sv[i] = q.s;
              seco.set([q.a.r * l, q.a.g * l, q.a.b * l], i * 3); moj.set([q.b.r * l, q.b.g * l, q.b.b * l], i * 3);
              col.set([q.a.r * l, q.a.g * l, q.a.b * l], i * 3);
            }
          }
          const idx = [];
          for (let k = 0; k + 1 < ROWS; k++) for (let j = 0; j < n; j++) {
            const a = k * (n + 1) + j, b = a + 1, cc = a + n + 1, d = cc + 1;
            if (hueco) { const wc = (ws[a] + ws[b]) / 2, zc = (zs[a] + zs[cc]) / 2; if (zc > ZBOT && Math.abs(wc - US) < radio(zc)) continue; }
            idx.push(a, cc, b, b, cc, d);
          }
          const g = geo(pos, col, idx), mat = malla.material({}); ponerMalla(g, mat, 3);
          if (dina) CARAS.push({ g, col, seco, moj, tipo, sv, N });
        };
        const nF = 266, nS = 120;
        const RF = rasgos(0, -L + 6, L - 6, 4, US), RD = rasgos(1, -WV + 6, WV - 6, 2, null), RI = rasgos(2, -WV + 6, WV - 6, 2, null), RB = { cav: [], gr: [] };
        hacerCara(nF, (j) => [-L + 2 * L * j / nF, -WV], (u) => u, [0, -1], RF, SUM, CORTE);
        hacerCara(nS, (j) => [L, -WV + 2 * WV * j / nS], (u, v) => v, [1, 0], RD, false, CORTE);
        hacerCara(nS, (j) => [-L, WV - 2 * WV * j / nS], (u, v) => -v, [-1, 0], RI, false, CORTE);
        hacerCara(60, (j) => [L - 2 * L * j / 60, WV], (u) => -u, [0, 1], RB, false, false);
        // el piso del bloque (se ve desde abajo en una toma rasante)
        cara(solido, [E(-L, -WV, -D), E(L, -WV, -D), E(L, WV, -D), E(-L, WV, -D)], cJunta.clone().multiplyScalar(0.8), [0, -1, 0]);

        // ================= el sumidero: la pared de la garganta y la caverna (la mitad de atrás de una superficie de giro)
        let agua = null;
        if (SUM) {
          const NA = 28, NZ = 44, pos = [], col = [], idx = [];
          for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NA; i++) {
            const a = Math.PI * i / NA, ztop = h(US + radio(0) * Math.cos(a), -WV + radio(0) * Math.sin(a));
            const z = j === 0 ? ztop : ztop + (ZBOT - ztop) * Math.pow(j / NZ, 1.0), R = Math.max(0.01, radio(z));
            const u = US + R * Math.cos(a), v = -WV + R * Math.sin(a);
            const q = punto(u, z, ztop - SUELO, z > ztop - SUELO ? 0 : 3, { cav: [], gr: [] });
            // la luz adentro: menos al fondo y bajo el techo de la caverna
            const kk = (0.58 + 0.32 * liso(-14, -2, z)) * (0.85 + 0.25 * Math.sin(a));
            c.copy(q.a).multiplyScalar(kk); pos.push(...E(u, v, z)); col.push(c.r, c.g, c.b);
          }
          for (let j = 0; j < NZ; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + 1, cc = a + NA + 1, d = cc + 1; idx.push(a, cc, b, b, cc, d); }
          ponerMalla(geo(pos, col, idx), malla.material({}), 3);
          // el agua del fondo: su sección en la cara del corte y su superficie (se reescriben cada cuadro con el nivel)
          const NWZ = 12, NWA = 24, nV = (NWZ + 1) * 2 + NWA + 2;
          const wp = new Float32Array(nV * 3), wc = new Float32Array(nV * 3), wi = [];
          for (let k = 0; k < NWZ; k++) { const a = 2 * k; wi.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
          const f0 = (NWZ + 1) * 2;
          for (let i = 0; i < NWA; i++) wi.push(f0, f0 + 1 + i, f0 + 2 + i);
          const lS = sombra(0, 1, 0), lF = sombra(...wd(0, -1, 0));
          for (let i = 0; i < nV; i++) { const l = i < f0 ? lF * 0.82 : lS; wc.set([cAgua.r * l, cAgua.g * l, cAgua.b * l], i * 3); }
          const gW = geo(wp, wc, wi), mW = malla.material({ desfase: 2 }); ponerMalla(gW, mW, 4);
          agua = { gW, wp, NWZ, NWA, f0, mW };
        }

        // ================= el dosel, las palmas, los troncos del canto y los arbustos (se mecen)
        const V = { pos: [], col: [], idx: [], mec: [] };
        const grumo = (cx, cy, cz, sx, sy, sz, rot, col, m0, m1, aclara, k0) => {
          const cr = Math.cos(rot), sr = Math.sin(rot);
          for (let i = 0, f = 0; i < ico.length; i += 9, f++) {
            const w = [];
            for (let j = 0; j < 9; j += 3) { const x = ico[i + j] * sx, y = ico[i + j + 1] * sy, z = ico[i + j + 2] * sz; w.push([cx + x * cr - z * sr, cy + y, cz + x * sr + z * cr, ico[i + j + 1]]); }
            const e1 = [w[1][0] - w[0][0], w[1][1] - w[0][1], w[1][2] - w[0][2]], e2 = [w[2][0] - w[0][0], w[2][1] - w[0][1], w[2][2] - w[0][2]];
            let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
            const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n; if (ny < 0 && Math.abs(ny) > 0.95) ny = -ny;
            c.copy(col).multiplyScalar(sombra(nx, Math.abs(ny), nz) * (0.84 + 0.32 * hz(k0, 300 + f)) * (1 + (aclara || 0) * Math.max(0, ny)));
            const q = V.pos.length / 3;
            for (const x of w) { V.pos.push(x[0], x[1], x[2]); V.col.push(c.r, c.g, c.b); V.mec.push(m0 + (m1 - m0) * (x[3] * 0.5 + 0.5)); }
            V.idx.push(q, q + 1, q + 2);
          }
        };
        const tronco = (P, alto_, rr, curva, n) => {
          const nn = n || 7;
          for (let i = 0; i < nn; i++) {
            const a0 = TAU * i / nn, a1 = TAU * (i + 1) / nn, am = (a0 + a1) / 2, q = V.pos.length / 3;
            c.copy(cTronco).multiplyScalar(sombra(Math.cos(am), 0, Math.sin(am)));
            const top = [P[0] + (curva ? curva[0] : 0), P[1] + alto_, P[2] + (curva ? curva[1] : 0)];
            for (const [b, a, s] of [[P, a0, 1], [P, a1, 1], [top, a1, 0.6], [top, a0, 0.6]]) {
              V.pos.push(b[0] + Math.cos(a) * rr * s, b[1], b[2] + Math.sin(a) * rr * s); V.col.push(c.r, c.g, c.b); V.mec.push(b === top ? 0.35 : 0); }
            V.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
        };
        const palma = (u, v, k) => {
          const P = E(u, v, h(u, v) - 0.3), Hp = (20 + 5 * hz(k, 50)) * M, ca = (hz(k, 51) - 0.5) * 2.4 * M, cb = (hz(k, 52) - 0.5) * 2.4 * M;
          tronco(P, Hp, 0.38 * M, [ca, cb], 7);
          const T = [P[0] + ca, P[1] + Hp, P[2] + cb], NH = 8;
          for (let f = 0; f < NH; f++) {
            const a = TAU * (f + 0.4 * hz(k, 60 + f)) / NH, lg = (5.5 + 1.5 * hz(k, 70 + f)) * M, an = 0.9 * M, cs = Math.cos(a), sn = Math.sin(a);
            const mid = [T[0] + cs * lg * 0.55, T[1] + 0.9 * M, T[2] + sn * lg * 0.55], tip = [T[0] + cs * lg, T[1] - 2.6 * M, T[2] + sn * lg];
            const px = -sn * an, pz = cs * an, col = cPalma.clone().multiplyScalar((0.82 + 0.3 * hz(k, 80 + f)) * sombra(0, 0.85, 0.3));
            const q = V.pos.length / 3;
            for (const [x, y, z, m] of [[T[0], T[1], T[2], 0.5], [mid[0] + px, mid[1], mid[2] + pz, 0.9], [tip[0], tip[1], tip[2], 1.2], [mid[0] - px, mid[1], mid[2] - pz, 0.9]]) {
              V.pos.push(x, y, z); V.col.push(col.r, col.g, col.b); V.mec.push(m); }
            V.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
          grumo(T[0], T[1] - 0.3 * M, T[2], 0.9 * M, 0.8 * M, 0.9 * M, 0, cTronco.clone().lerp(cPalma, 0.3), 0.4, 0.5, 0, k + 7);
        };
        const dens = clamp(p.densidad_dosel, 0, 1), emer = clamp(p.emergentes, 0, 1), HB = 24;
        const sp = 10, nU = Math.ceil(2 * L / sp), nVv = Math.ceil(2 * WV / sp);
        for (let a = 0; a < nU; a++) for (let b = 0; b < nVv; b++) {
          const q = a * 2003 + b, u = -L + (a + 0.2 + 0.6 * hz(q, 30)) * sp, v = -WV + (b + 0.2 + 0.6 * hz(q, 31)) * sp;
          if (Math.abs(u) > L - 2.5 || Math.abs(v) > WV - 2.5) continue;
          if (hz(q, 32) > dens) continue;
          const em = hz(q, 33) < emer, R = sp * (em ? 0.82 + 0.15 * hz(q, 35) : 0.66 + 0.16 * hz(q, 35));
          if (Math.abs(v - vV(u)) < R + 1.6 || enHueco(u, v, R * 0.6 + 2)) continue;
          if (hz(q, 34) < 0.06 && !em) { palma(u, v, q); continue; }
          const Ht = HB * (em ? 1.3 + 0.15 * hz(q, 36) : 0.85 + 0.18 * hz(q, 36)), Rm = R * M, Ry = Rm * (em ? 0.45 : 0.55);
          const P = E(u, v, h(u, v)), yc = P[1] + Ht * M - Ry * 0.8;
          const col = em ? cEmerg.clone().multiplyScalar(0.92 + 0.16 * hz(q, 37)) : verdes[Math.floor(hz(q, 38) * verdes.length) % verdes.length].clone().multiplyScalar(0.86 + 0.26 * hz(q, 39));
          const borde = Math.abs(u) > L - sp * 1.6 || Math.abs(v) > WV - sp * 1.6 || Math.abs(v - vV(u)) < R + 7 || enHueco(u, v, 16);
          if (borde) tronco([P[0], P[1] - 0.3 * M, P[2]], yc - P[1], (em ? 0.75 : 0.45) * M, null, 7);
          grumo(P[0], yc, P[2], Rm, Ry, Rm * (0.85 + 0.3 * hz(q, 40)), hz(q, 41) * TAU, col, 0.55, 1, dia ? 0.12 : 0.05, q);
          if (em) for (let k = 0; k < 2; k++) {
            const az = hz(q, 42 + k) * TAU, d = Rm * 0.55, rr = Rm * 0.55;
            grumo(P[0] + Math.cos(az) * d, yc - Ry * 0.3, P[2] + Math.sin(az) * d, rr, Ry * 0.75, rr, hz(q, 58 + k) * TAU, col.clone().multiplyScalar(0.9 + 0.2 * hz(q, 62 + k)), 0.45, 0.95, 0.08, q + k + 1);
          }
        }
        // los arbustos: en los cantos, a la orilla de la vereda y en la boca del sumidero (el canto no queda hueco)
        { const pa = 6, na = Math.ceil(2 * L / pa), nb = Math.ceil(2 * WV / pa);
          for (let a = 0; a < na; a++) for (let b = 0; b < nb; b++) {
            const q = a * 1013 + b + 77, u = -L + (a + hz(q, 20)) * pa, v = -WV + (b + hz(q, 21)) * pa;
            if (Math.abs(u) > L - 1.5 || Math.abs(v) > WV - 1.5 || enHueco(u, v, 1.2)) continue;
            const dvr = Math.abs(v - vV(u)), canto = Math.abs(u) > L - 9 || Math.abs(v) > WV - 9;
            const orilla = (dvr > 2.6 && dvr < 7) || (SUM && enHueco(u, v, 8));
            if (!(canto || orilla) || hz(q, 22) > (orilla ? 0.55 : 0.8)) continue;
            const P = E(u, v, h(u, v)), R = (1.8 + 2.0 * hz(q, 23)) * M, Hh = (2.4 + 3.4 * hz(q, 24)) * M;
            grumo(P[0], P[1] + Hh * 0.5, P[2], R, Hh * 0.6, R * (0.8 + 0.4 * hz(q, 25)), hz(q, 26) * TAU, cArbusto.clone().multiplyScalar(0.8 + 0.4 * hz(q, 27)), 0, 0.3, 0, q);
          }
        }
        const mVeg = matVeg(); mVeg.uniforms.uMece.value = 0.3 * M; mats.push(mVeg);
        { const g = geo(V.pos, V.col, V.idx, [["aMece", V.mec, 1]]); const m = new THREE.Mesh(g, mVeg); m.frustumCulled = false; m.renderOrder = 3; scene.add(m); }

        // ================= las mallas estáticas
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        poner(solido, {}, 3); poner(piedras, {}, 3);

        // ================= lo que se mueve: la lluvia, las gotas que bajan por las grietas, las que caen en la caverna
        const uPx = { value: 1 }, uT = { value: 0 }, uAL = { value: 0 };
        const mkPts = (n, color, orden) => {
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
          g.setAttribute("aS", new THREE.BufferAttribute(new Float32Array(n), 1)); g.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(n), 1));
          const mat = new THREE.ShaderMaterial({ uniforms: { uPx, cA: { value: color.clone() } }, transparent: true, depthWrite: false,
            vertexShader: "uniform float uPx; attribute float aS, aA; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.003 ? clamp(aS * uPx / max(1e-3, -mv.z), 1.5, 40.0) : 0.0; vA = aA; }",
            fragmentShader: sRGB + "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = vA * (1.0 - smoothstep(0.55, 1.0, r)); if (a < 0.01) discard; gl_FragColor = vec4(srgb(cA), a); }" });
          const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); return g;
        };
        // las gotas: por cada grieta de las caras que se mojan, unas que corren hacia abajo (cara, grieta, desfase)
        const GOTAS = [];
        if (CORTE) {
          const caras = [[RF, (w, z) => E(w, -WV - 0.7, z), (w) => h(w, -WV)], [RD, (w, z) => E(L + 0.7, w, z), (w) => h(L, w)], [RI, (w, z) => E(-L - 0.7, -w, z), (w) => h(-L, -w)]];
          caras.forEach(([R, Pde, top], ci) => R.gr.forEach((g, gi) => { for (let k = 0; k < 6; k++) GOTAS.push({ g, Pde, top, f0: hz(ci * 97 + gi * 7 + k, 450), T: 2.6 + 1.6 * hz(ci * 97 + gi * 7 + k, 451) }); }));
        }
        const NGO = GOTAS.length, NGS = SUM ? 24 : 0;
        const gGo = NGO + NGS ? mkPts(NGO + NGS, cGota, 9) : null;
        const GS = []; for (let i = 0; i < NGS; i++) { const a = Math.PI * (0.1 + 0.8 * hz(i, 460)), rr = radio(-12) * (0.4 + 0.5 * hz(i, 461)); GS.push({ u: US + rr * Math.cos(a), v: -WV + rr * Math.sin(a), f0: hz(i, 462), T: 1.1 + 0.6 * hz(i, 463) }); }
        // la lluvia: segmentos que caen sobre la tapa del bloque (alfa = lo que diga la fase)
        let mLluvia = null;
        { const ND = 2400, pos = [], at = [];
          for (let i = 0; i < ND; i++) {
            const u = -L + 3 + (2 * L - 6) * hz(i, 60), v = -WV + 3 + (2 * WV - 6) * hz(i, 61), z0 = h(u, v) + (enHueco(u, v) ? -10 : 0), P = E(u, v, z0), T = E(u, v, z0 + 70 + 40 * hz(i, 66));
            for (const e of [0, 1]) { pos.push(P[0], P[1], P[2]); at.push(T[1] - P[1], hz(i, 64), e, 1.3 + 0.7 * hz(i, 65)); }
          }
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
          g.setAttribute("aF", new THREE.BufferAttribute(new Float32Array(at), 4));
          const mat = new THREE.ShaderMaterial({ uniforms: { uT, uM: { value: M }, cA: { value: cLluvia.clone() }, uA: uAL }, transparent: true, depthWrite: false,
            vertexShader: "uniform float uT, uM; attribute vec4 aF; varying float vA; void main(){ float a = fract(uT / aF.w + aF.y); vec3 p = position + vec3(0.0, aF.x * (1.0 - a) + aF.z * 5.0 * uM, 0.0); vA = smoothstep(0.0, 0.1, a) * (1.0 - smoothstep(0.85, 1.0, a)); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uA; varying float vA; void main(){ gl_FragColor = vec4(srgb(cA), uA * vA); }" });
          mLluvia = new THREE.LineSegments(g, mat); mLluvia.frustumCulled = false; mLluvia.renderOrder = 10; mLluvia.visible = false; scene.add(mLluvia);
        }
        // la gente por la vereda (si se pide: la referencia no pone personas en la escena)
        const NPer = clamp(p.personas | 0, 0, 6);
        const flP = NPer ? ctx.flota("persona", NPer, { tamano: K * 1.4, lev: 0, orden: 6, semilla: (p.semilla * 13 + np * 7) % 991, pose: "caminar" }) : null;
        const PER = []; for (let i = 0; i < NPer; i++) PER.push({ s: i % 2 ? -1 : 1, f0: hz(i, 470), vel: 1.0 + 0.35 * hz(i, 471) });

        // ---- el estado que la pieza publica: la fase del cuadro y el nivel del agua (una sola cuenta)
        const lluvia0 = clamp(+p.lluvia || 0, 0, 1), desde = p.lluvia_desde === null || p.lluvia_desde === undefined ? null : +p.lluvia_desde, ls = Math.max(0.3, +p.lluvia_s || 4);
        const kDe = (t) => { const f = ctx.cuadro && typeof ctx.fase === "function" ? +ctx.fase(p.id, "lluvia") || 0 : 0;
          return f > 0 ? clamp(f, 0, 1) : desde !== null ? Math.max(lluvia0, liso(desde, desde + ls, t)) : lluvia0; };
        const nivel = (k) => ZW0 + ZSUBE * liso(0.3, 1, k);
        const st = { id: p.id, K, M, E, W2, h, wd, ux, uy, mats, mVeg, uPx, uT, uAL, mLluvia, CARAS, agua, gGo, GOTAS, GS, flP, PER, vV, kMemo: -1,
          lluvia: kDe, nivel: (t) => nivel(kDe(t)), ruta };
        MAQ.LLANURACALIZA.piezas[p.id] = st;
        return st;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.3 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        const k = s.lluvia(t);
        // ---- la lluvia y el viento en el dosel
        s.mLluvia.visible = k > 0.01;
        s.uAL.value = 0.55 * liso(0, 0.2, k);
        s.mVeg.uniforms.uMece.value = (0.3 + 0.55 * liso(0, 0.3, k)) * s.M;
        // ---- el corte: el frente mojado baja por las grietas, las cavidades se llenan desde abajo, el suelo se oscurece
        const front = 1.1 * liso(0.1, 0.85, k) - 0.05, fill = 0.1 + 0.55 * liso(0.4, 1, k), wS = 0.6 * liso(0, 0.25, k);
        if (s.kMemo !== k) {
          for (const F of s.CARAS) {
            const { col, seco, moj, tipo, sv, N } = F;
            for (let i = 0; i < N; i++) {
              const ty = tipo[i]; if (!ty) continue;
              const w = ty === 3 ? wS : ty === 1 ? 1 - liso(front - 0.05, front + 0.05, sv[i]) : 1 - liso(fill - 0.04, fill + 0.04, sv[i]);
              const o = i * 3;
              col[o] = seco[o] + (moj[o] - seco[o]) * w; col[o + 1] = seco[o + 1] + (moj[o + 1] - seco[o + 1]) * w; col[o + 2] = seco[o + 2] + (moj[o + 2] - seco[o + 2]) * w;
            }
            F.g.attributes.color.needsUpdate = true;
          }
          s.kMemo = k;
        }
        // ---- el agua del sumidero: su sección en el corte y su superficie al nivel del cuadro (brilla)
        if (s.agua) {
          const A = s.agua, zw = s.nivel(t), wp = A.wp;
          for (let j = 0; j <= A.NWZ; j++) {
            const z = ZBOT + (zw - ZBOT) * j / A.NWZ, R = radio(z) * 0.995;
            wp.set(s.E(US - R, -WV - 0.08, z), 2 * j * 3); wp.set(s.E(US + R, -WV - 0.08, z), (2 * j + 1) * 3);
          }
          const Rw = radio(zw) * 0.995;
          wp.set(s.E(US, -WV, zw + 0.02), A.f0 * 3);
          for (let i = 0; i <= A.NWA; i++) { const a = Math.PI * i / A.NWA; wp.set(s.E(US + Rw * Math.cos(a), -WV + Rw * Math.sin(a), zw + 0.02), (A.f0 + 1 + i) * 3); }
          A.gW.attributes.position.needsUpdate = true;
          A.mW.uniforms.uBrillo.value = (1 + 0.3 * kb) * (1 + 0.1 * Math.sin(t * 1.3) + 0.05 * Math.sin(t * 3.1 + 1));
        }
        // ---- las gotas: corren por la parte mojada de cada grieta; en la caverna caen del techo al agua
        if (s.gGo) {
          const P = s.gGo.attributes.position.array, S = s.gGo.attributes.aS.array, Al = s.gGo.attributes.aA.array;
          let i = 0;
          for (const q of s.GOTAS) {
            const g = q.g, f = ((q.f0 + t / q.T) % 1 + 1) % 1, z0 = g.hondo ? g.z0 : q.top(g.w0) - SUELO, z = z0 + (g.z1 - z0) * f;
            const [w, sg] = s.ruta(g, z, z0), se = g.hondo ? 0.72 + 0.28 * sg : sg;
            P.set(q.Pde(w, z), i * 3); S[i] = 2.2 * s.M;
            Al[i] = k > 0.02 ? 0.95 * (1 - liso(front - 0.04, front + 0.02, se)) * liso(0, 0.05, f) * (1 - liso(0.92, 1, f)) : 0; i++;
          }
          const zw = s.nivel(t);
          for (const q of s.GS) {
            const f = ((q.f0 + t / q.T) % 1 + 1) % 1, z = -11 + (zw + 11) * f * f;
            P.set(s.E(q.u, q.v, z), i * 3); S[i] = 1.8 * s.M; Al[i] = 0.9 * liso(0.15, 0.5, k) * liso(0, 0.08, f) * (1 - liso(0.94, 1, f)); i++;
          }
          s.gGo.attributes.position.needsUpdate = true; s.gGo.attributes.aA.needsUpdate = true; s.gGo.attributes.aS.needsUpdate = true;
        }
        // ---- la gente por la vereda
        if (s.flP) {
          const a = -L + 6, bb = L - 6, span = bb - a;
          s.PER.forEach((c, i) => {
            const f = ((c.f0 + t * c.vel / span) % 1 + 1) % 1, u = c.s > 0 ? a + span * f : bb - span * f, v = s.vV(u);
            const v2 = s.vV(u + c.s), du = c.s, dv = v2 - v, n = Math.hypot(du, dv) || 1;
            const [x, y] = s.W2(u, v), dx = (du * s.ux - dv * s.uy) / n, dy = (du * s.uy + dv * s.ux) / n;
            s.flP.poner(i, x, y, dx, dy, 1, 0, c.vel, { z: s.E(u, v, s.h(u, v))[1] });
          });
          s.flP.listo();
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
