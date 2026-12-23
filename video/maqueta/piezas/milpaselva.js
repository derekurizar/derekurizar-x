// Pieza «milpaselva» (ficha: milpaselva.json; reglas: scripts/maqueta_tipos/milpaselva.py): una parcela de milpa de hoy en
// tierras bajas, centrada en `lugar` y orientada por `rumbo` (u: a lo largo de los surcos; v: a su izquierda). METROS locales
// (u, v) × `tamano`. Genérica: sin lugar real, sin nombres, sin traje de ningún pueblo, sin cifras ni texto.
// - El suelo plano: la parcela recién quemada en `surcos` lomos (tierra oscura con manchas de ceniza), con TOCONES y algunos
//   árboles en pie (no rasa) y troncos quemados tendidos; alrededor, la RONDA de tierra limpia; afuera, hojarasca.
// - El LINDERO de selva baja: árboles de copas de caras planas en varios verdes, emergentes y palmas, que se mecen (más con
//   la lluvia); al frente (del lado de la cámara) solo monte bajo, para no tapar la parcela.
// - El RANCHO (genérico: horcones y techo de hojas a dos aguas con fleco, abierto), una banca, un costal; el fogón al
//   frente con su humo (de noche, la brasa encendida).
// - La gente (`personas`, personajes de la biblioteca campesino/campesina, sin traje de pueblo): ESPERAN bajo el rancho.
// - Fase «lluvia» (ctx.fase(id, "lluvia"), o `lluvia_desde` + `lluvia_s`, o `lluvia` fija): llegan las nubes desde el
//   fondo, cae la lluvia y la tierra se oscurece. Fase «siembra» (igual, con `siembra*`): salen del rancho, cada quien a su
//   surco, y lo recorren en pasos: caminan, se agachan y dejan la semilla (sin herramienta), y detrás asoman brotes tenues.
//   Nada de esto se mueve antes de su fase (A1, A2). La fase manda: si un evento la escribe, vale la del evento.
// Publica MAQ.MILPASELVA (sus constantes y piezas[id] con lluvia(t), siembra(t) y dónde va cada quien). Seek puro.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  // la traza (la misma en milpaselva.py)
  const SR = 1.3, PL = 20, RONDA = 3.2, CELDA = 1.1, NB = 6;
  const traza = (n) => { const PW = n * SR; return { PW, fila: (j) => -PW / 2 + SR * (j + 0.5), RCH: { u: -PL - 4.6, v: -PW / 2 + 1.2 } }; };
  const filaDe = (i, np, n) => Math.min(n - 1, Math.floor((i + 0.5) * n / Math.max(1, np)));
  const lisa = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const polil = (pts) => { const S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, S, L: S[S.length - 1] }; };
  const enPol = (P, s) => {
    s = Math.max(0, Math.min(P.L, s));
    let k = 1; while (k < P.S.length - 1 && P.S[k] < s) k++;
    const a = P.pts[k - 1], b = P.pts[k], l = (P.S[k] - P.S[k - 1]) || 1, f = (s - P.S[k - 1]) / l;
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, (b[0] - a[0]) / l, (b[1] - a[1]) / l];
  };
  const ESPERA = [[-1.1, -0.7], [0.9, -0.8], [-0.5, 0.8], [1.2, 0.6], [0.1, -0.05], [-1.6, 0.15]];
  const POSE_ESPERA = [() => "de_pie", () => ({ nombre: "hablar" }), () => "de_pie", () => ({ nombre: "cuclillas", quieto: 1 }), () => ({ nombre: "gesticular" }), () => "de_pie"];
  MAQ.MILPASELVA = { SR, PL, RONDA, CELDA, traza, filaDe, piezas: {} };
  const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

  MAQ.PIEZAS.milpaselva = {
    orden: 74,                                       // después de los eventos: lee las fases «lluvia» y «siembra» del cuadro
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp, uComun, GLSL_COMUN } = ctx;
      MAQ.MILPASELVA.piezas = {};
      const noche = !!ES.noche, oscuro = ES.modo === 1 || noche, dia = !!ES.dia;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      const ico = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const c = new THREE.Color();
      // ---- los tonos (todos del estilo)
      const cTierra = C("tierra_media").lerp(tonos.asfalto, 0.35).multiplyScalar(oscuro ? 0.85 : 0.62);
      const cLomo = cTierra.clone().lerp(C("tierra_alta"), 0.18).multiplyScalar(1.1);
      const cCeniza = tonos.pavimento.clone().lerp(tonos.asfalto, 0.45).multiplyScalar(oscuro ? 0.95 : 0.8);
      const cRonda = C("tierra_media").lerp(tonos.arena, 0.4).multiplyScalar(oscuro ? 1.0 : 0.92);
      const cHojarasca = C("tierra_media").lerp(tonos.verde, 0.3).lerp(tonos.linea, 0.25).multiplyScalar(oscuro ? 0.85 : 0.7);
      const cMojada = cTierra.clone().lerp(tonos.agua, 0.12).multiplyScalar(0.5);
      const verdes = [
        tonos.verde.clone().multiplyScalar(noche ? 1.25 : 0.82),
        tonos.verde.clone().lerp(tonos.bien, 0.35).multiplyScalar(noche ? 1.05 : 0.7),
        tonos.campo2.clone().lerp(tonos.verde, 0.6).multiplyScalar(noche ? 1.3 : 0.86),
        tonos.verde.clone().lerp(tonos.linea, 0.22).multiplyScalar(noche ? 1.4 : 0.9),
        tonos.verde.clone().lerp(tonos.medio, 0.18).multiplyScalar(noche ? 1.1 : 0.9),
      ];
      const cPalma = tonos.verde.clone().lerp(tonos.campo2, 0.45).lerp(tonos.medio, 0.1).multiplyScalar(noche ? 1.3 : 0.92);
      const cMonte = tonos.verde.clone().lerp(tonos.linea, 0.3).multiplyScalar(noche ? 1.05 : 0.62);
      const cTronco = tonos.linea.clone().lerp(C("tierra_media"), noche ? 0.55 : 0.45);
      const cQuemado = tonos.asfalto.clone().lerp(tonos.linea, 0.3).multiplyScalar(oscuro ? 0.75 : 0.45);
      const cCorte = C("tierra_alta").lerp(tonos.arena, 0.35).multiplyScalar(oscuro ? 1.0 : 0.95);
      const cMadera = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.55) : tonos.linea.clone().lerp(tonos.techo, 0.45);
      const cHoja = C("tierra_alta").lerp(tonos.medio, 0.3).lerp(tonos.verde, 0.12).multiplyScalar(oscuro ? 0.95 : 0.84);
      const cCostal = tonos.arena.clone().lerp(tonos.muro, 0.4).multiplyScalar(0.95);
      const cPiedra = tonos.muro.clone().lerp(tonos.asfalto, 0.45);
      const cBrote = tonos.verde.clone().lerp(tonos.bien, 0.25).lerp(tonos.campo2, 0.25).multiplyScalar(oscuro ? 1.5 : 1.15);
      const cNube = tonos.muro.clone().lerp(tonos.pavimento, 0.5).lerp(tonos.asfalto, 0.25).multiplyScalar(oscuro ? 0.9 : 1.0);
      const cLluvia = C("costa").lerp(tonos.agua, 0.35);
      const cLuz = lin(COL.luces);
      const UP = [0, 1, 0];

      // ---- caras con la luz horneada
      const cara = (acc, P, col, ref) => {
        const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
        if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
        for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); if (acc.mec) acc.mec.push(acc.m0 || 0); }
        acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
      };
      const tubo = (acc, A, B, r, seg, col, r2) => {
        const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
        let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
        const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
        const o = (t, rr) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
        const rb = r2 === undefined ? r : r2;
        for (let i = 0; i < seg; i++) {
          const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg;
          cara(acc, [S(A, o(t0, r)), S(A, o(t1, r)), S(B, o(t1, rb)), S(B, o(t0, rb))], col, o((t0 + t1) / 2, 1));
        }
      };
      const disco = (acc, Cc, r, seg, col) => {
        for (let i = 0; i < seg; i++) {
          const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg;
          cara(acc, [Cc, [Cc[0] + r * Math.cos(a0), Cc[1], Cc[2] + r * Math.sin(a0)], [Cc[0] + r * Math.cos(a1), Cc[1], Cc[2] + r * Math.sin(a1)], [Cc[0] + r * Math.cos(a1), Cc[1], Cc[2] + r * Math.sin(a1)]], col, UP);
        }
      };
      const gema = (acc, tri, P, rx, ry, rz, rot, col, plana = 0, mece) => {
        const cr = Math.cos(rot), sr = Math.sin(rot), cc = new THREE.Color();
        for (let i = 0; i < tri.length; i += 9) {
          const v = [];
          for (let j = 0; j < 9; j += 3) { const x = tri[i + j] * rx, y = tri[i + j + 1] * ry, z = tri[i + j + 2] * rz; v.push([P[0] + x * cr - z * sr, P[1] + y, P[2] + x * sr + z * cr]); }
          const e1 = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1;
          cc.copy(col).multiplyScalar(plana + (1 - plana) * sombra(nx / n, Math.abs(ny / n), nz / n));
          const q = acc.pos.length / 3;
          for (const w of v) { acc.pos.push(w[0], w[1], w[2]); acc.col.push(cc.r, cc.g, cc.b); if (acc.mec) acc.mec.push(mece === undefined ? 1 : mece); }
          acc.idx.push(q, q + 1, q + 2);
        }
      };
      // el material de la vegetación que se mece (puro de uT; uMece sube con la lluvia)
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
        const K = p.tamano, M = metros(1) * K;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const D2 = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.altura(x, y) + h * M, -y]; };
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const n = clamp(p.surcos | 0, 6, 24), T = traza(n), PW = T.PW, RCH = T.RCH;
        const NP = clamp(p.personas | 0, 0, 6), NS = Math.min(NP, n);
        const TR = clamp(+p.tramo_m || 10, 4, 2 * PL - 2), NCEL = Math.max(2, Math.floor(TR / CELDA));
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        const suelo = malla.nueva(), surcosA = malla.nueva(), solido = malla.nueva(), techos = malla.nueva(), focos = malla.nueva();
        const brotes = malla.nueva(), nubes = malla.nueva();
        const veg = { pos: [], col: [], idx: [], mec: [], m0: 0 };
        const U0 = -PL - RONDA, U1 = PL + RONDA, V0 = -PW / 2 - RONDA, V1 = PW / 2 + RONDA;      // la parcela con su ronda
        const dRect = (u, v, a0, a1, b0, b1) => Math.hypot(Math.max(a0 - u, u - a1, 0), Math.max(b0 - v, v - b1, 0));
        const nearRancho = (u, v, r0) => Math.hypot(u - RCH.u, v - RCH.v) < r0;
        const FOG = { u: RCH.u + 0.6, v: RCH.v - 3.4 };

        // ================= el suelo plano (rejilla de 1.5 m): parcela quemada con ceniza, ronda limpia, patio, hojarasca
        {
          const G = 1.5, MG = 62, u0 = -PL - MG, u1 = PL + MG, v0 = -PW / 2 - 45, v1 = PW / 2 + MG;
          const Nu = Math.round((u1 - u0) / G), Nv = Math.round((v1 - v0) / G), q0 = suelo.pos.length / 3;
          for (let i = 0; i <= Nu; i++) for (let j = 0; j <= Nv; j++) {
            const u = u0 + i * G, v = v0 + j * G, n1 = ruido(u, v, 8, 3), n2 = ruido(u, v, 2.4, 4);
            const dP = dRect(u, v, -PL, PL, -PW / 2, PW / 2), dR = dRect(u, v, U0, U1, V0, V1);
            c.copy(cHojarasca).multiplyScalar(0.85 + 0.2 * n1 + 0.1 * n2);
            if (dR === 0) c.copy(cRonda).multiplyScalar(0.9 + 0.12 * n1 + 0.08 * n2);
            if (dP === 0) { c.copy(cTierra).multiplyScalar(0.88 + 0.16 * n1 + 0.08 * n2); c.lerp(cCeniza, 0.55 * lisa(0.55, 0.8, ruido(u, v, 5, 5))); }
            const dr = Math.hypot(u - RCH.u, (v - RCH.v) * 1.2);
            c.lerp(cRonda, 0.8 * (1 - lisa(3.5, 7, dr)));
            const P = E(u, v, 0.02); suelo.pos.push(...P); suelo.col.push(c.r * sombra(0, 1, 0), c.g * sombra(0, 1, 0), c.b * sombra(0, 1, 0));
          }
          for (let i = 0; i < Nu; i++) for (let j = 0; j < Nv; j++) {
            const a = q0 + i * (Nv + 1) + j, b = a + 1, d = a + Nv + 1, e = d + 1;
            suelo.idx.push(a, d, b, b, d, e);
          }
        }
        // ---- los surcos: lomos a lo largo de u (cresta clara, hondo oscuro), en tramos de 2 m, con ceniza por manchas
        const RID = 0.2;
        const rampa = (acc, a, b, v0, v1, h0, h1, c0, c1) => {
          const P = [E(a, v0, h0), E(b, v0, h0), E(b, v1, h1), E(a, v1, h1)], l = sombra(0, 1, (h1 - h0) / (v1 - v0) * 0.6), q = acc.pos.length / 3;
          [c0, c0, c1, c1].forEach((cc, i) => { acc.pos.push(P[i][0], P[i][1], P[i][2]); acc.col.push(cc.r * l, cc.g * l, cc.b * l); });
          acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        };
        for (let j = 0; j < n; j++) {
          const vc = T.fila(j), NU = Math.round(PL);
          for (let i = 0; i < NU; i++) {
            const a = -PL + 2 * PL * i / NU, b = -PL + 2 * PL * (i + 1) / NU, k = j * 101 + i;
            const tono = cLomo.clone().multiplyScalar(0.88 + 0.14 * hz(k, 21) + 0.1 * ruido((a + b) / 2, vc, 5, 22)).lerp(cCeniza, 0.35 * lisa(0.55, 0.8, ruido((a + b) / 2, vc, 5, 5)));
            const hondo = tono.clone().multiplyScalar(0.62), cresta = tono.clone().multiplyScalar(1.07);
            rampa(surcosA, a, b, vc - SR / 2, vc, 0.03, 0.03 + RID, hondo, cresta);
            rampa(surcosA, a, b, vc, vc + SR / 2, 0.03 + RID, 0.03, cresta, hondo);
          }
        }

        // ================= las filas que se siembran (una por sembrador) y lo que queda en las otras: tocones, árboles, troncos
        const FILAS = []; for (let i = 0; i < NS; i++) FILAS.push(filaDe(i, NS, n));
        const libre = []; for (let j = 0; j < n; j++) if (FILAS.indexOf(j) < 0 && FILAS.indexOf(j - 1) < 0) libre.push(j);
        const filasL = libre.length ? libre : [n - 1];
        // tocones: cilindros de 12 lados, el corte claro arriba, algo quemados abajo
        for (let i = 0; i < 14; i++) {
          const j = filasL[Math.floor(hz(i, 30) * filasL.length)], u = -PL + 2 + (2 * PL - 4) * hz(i, 31), v = T.fila(j) + (hz(i, 32) - 0.5) * 0.4;
          const R = 0.16 + 0.16 * hz(i, 33), Hh = 0.35 + 0.75 * hz(i, 34), B = E(u, v, -0.05), top = E(u, v, Hh);
          tubo(solido, B, [B[0], B[1] + 0.3 * Hh * M, B[2]], R * 1.25 * M, 12, cQuemado, R * 1.05 * M);
          tubo(solido, [B[0], B[1] + 0.3 * Hh * M, B[2]], top, R * 1.05 * M, 12, cTronco.clone().multiplyScalar(0.85 + 0.25 * hz(i, 35)), R * M);
          disco(solido, [top[0], top[1] + 0.01 * M, top[2]], R * M, 12, cCorte.clone().multiplyScalar(0.85 + 0.2 * hz(i, 36)));
          for (let k = 0; k < 3; k++) { const a = hz(i * 3 + k, 37) * TAU; tubo(solido, [B[0], B[1] + 0.08 * M, B[2]], [B[0] + Math.cos(a) * R * 2.6 * M, B[1] - 0.02 * M, B[2] + Math.sin(a) * R * 2.6 * M], R * 0.45 * M, 6, cQuemado, R * 0.15 * M); }
        }
        // troncos quemados tendidos (los restos que se secaron y se quemaron)
        for (let i = 0; i < 6; i++) {
          const j = filasL[Math.floor(hz(i, 40) * filasL.length)], u = -PL + 3 + (2 * PL - 6) * hz(i, 41), v = T.fila(j), a = (hz(i, 42) - 0.5) * 0.7, L = 2 + 2.5 * hz(i, 43);
          const [du, dv] = [Math.cos(a) * L / 2, Math.sin(a) * L / 2], R = 0.12 + 0.1 * hz(i, 44);
          tubo(solido, E(u - du, v - dv, RID + R), E(u + du, v + dv, RID + R * 0.8), R * M, 9, cQuemado.clone().multiplyScalar(0.9 + 0.3 * hz(i, 45)), R * 0.8 * M);
        }
        // árboles que quedaron en pie dentro de la parcela (alto tronco, copa rala)
        const ENPIE = [[PL - 4, PW / 2 - 1.5], [-PL + 12, PW / 2 - 0.6], [PL * 0.35, -PW / 2 + 0.8]];
        const arbol = (u, v, Ht, R, k, rala) => {
          const B = E(u, v, -0.1), top = [B[0], B[1] + Ht * M, B[2]];
          tubo(solido, B, top, R * M, 10, cTronco, R * 0.55 * M);
          const nr = rala ? 3 : 4;
          for (let b = 0; b < nr; b++) {
            const a = hz(k * 7 + b, 50) * TAU, hb = Ht * (0.6 + 0.12 * b), A = [B[0], B[1] + hb * M, B[2]], L = 1.6 + 1.2 * hz(k * 7 + b, 51);
            const Q = [A[0] + Math.cos(a) * L * M, A[1] + (0.8 + 0.6 * hz(k * 7 + b, 52)) * M, A[2] + Math.sin(a) * L * M];
            tubo(solido, A, Q, R * 0.35 * M, 6, cTronco, R * 0.15 * M);
            veg.m0 = 0.7; gema(veg, ico, Q, (rala ? 1.1 : 1.8) * M, (rala ? 0.6 : 1.0) * M, (rala ? 1.0 : 1.6) * M, hz(k, 53) * 3, verdes[(k + b) % 5].clone().multiplyScalar(0.9 + 0.2 * hz(k * 7 + b, 54)), 0.12, 0.7);
          }
        };
        ENPIE.forEach(([u, v], i) => arbol(u, v, 9 + 3 * hz(i, 55), 0.28, 300 + i, true));

        // ================= el lindero de selva baja: árboles, emergentes y palmas alrededor (al frente, solo monte bajo)
        const dens = clamp(+p.selva, 0, 1);
        const palma = (u, v, k) => {
          const B = E(u, v, -0.1), Ht = 6 + 3 * hz(k, 60), lx = (hz(k, 61) - 0.5) * 0.8, lz = (hz(k, 62) - 0.5) * 0.8;
          const top = [B[0] + lx * M, B[1] + Ht * M, B[2] + lz * M];
          tubo(solido, B, top, 0.2 * M, 8, cTronco.clone().lerp(tonos.muro, 0.2), 0.15 * M);
          const NF = 9;
          for (let f = 0; f < NF; f++) {
            const a = TAU * f / NF + hz(k * 11 + f, 63) * 0.5, L = 2.6 + 1.2 * hz(k * 11 + f, 64), dx = Math.cos(a), dz = Math.sin(a);
            const nrm = [-dz, 0, dx], at = (s, up) => [top[0] + dx * s * L * M, top[1] + up * M, top[2] + dz * s * L * M];
            const P0 = at(0, 0), P1 = at(0.45, 0.55), P2 = at(1, -0.9 - 0.5 * hz(k * 11 + f, 65)), w = 0.42 * M;
            const off = (P, ww) => [[P[0] - nrm[0] * ww, P[1], P[2] - nrm[2] * ww], [P[0] + nrm[0] * ww, P[1], P[2] + nrm[2] * ww]];
            const [a1, b1] = off(P1, w), cc = cPalma.clone().multiplyScalar(0.85 + 0.25 * hz(k * 11 + f, 66));
            veg.m0 = 0.8; cara(veg, [P0, P0, b1, a1], cc, null); cara(veg, [a1, b1, P2, P2], cc.clone().multiplyScalar(0.9), null);
          }
        };
        const NT = Math.round(1500 * (0.35 + 0.65 * dens));
        for (let i = 0; i < NT; i++) {
          const u = -PL - 60 + (2 * PL + 120) * hz(i, 70), v = -PW / 2 - 40 + (PW + 100) * hz(i, 71);
          const d = dRect(u, v, U0, U1, V0, V1);
          if (d < 1.5 + 2.5 * hz(i, 72)) continue;
          if (nearRancho(u, v, 9) || Math.hypot(u - FOG.u, v - FOG.v) < 4) continue;
          const frente = v < V0 && u > -PL - 14 && u < PL + 14;              // del lado de la cámara: monte bajo
          if (v < V0 - 3 && !frente && d < 10) continue;
          if (frente || (v < V0 - 3 && hz(i, 73) < 0.55)) {
            const s = 0.5 + 0.8 * hz(i, 74), B = E(u, v, 0), cc = cMonte.clone().lerp(cHojarasca, 0.3 * hz(i, 75)).multiplyScalar(0.85 + 0.25 * hz(i, 76));
            veg.m0 = 0.25; gema(veg, ico, [B[0], B[1] + 0.4 * s * M, B[2]], 0.9 * s * M, 0.55 * s * M, 0.8 * s * M, hz(i, 77) * 3, cc, 0.15, 0.25);
            continue;
          }
          if (hz(i, 78) > 0.35 + 0.65 * dens) continue;
          if (hz(i, 79) < 0.12) { palma(u, v, i); continue; }
          const emerg = hz(i, 80) < 0.05, soto = !emerg && hz(i, 89) < 0.3, Ht = emerg ? 9 + 4 * hz(i, 81) : soto ? 0.6 + 0.8 * hz(i, 81) : 2.6 + 3 * hz(i, 81), R = emerg ? 0.32 : soto ? 0.08 : 0.15 + 0.1 * hz(i, 82);
          const B = E(u, v, -0.1), top = [B[0], B[1] + Ht * M, B[2]];
          tubo(solido, B, top, R * M, 7, cTronco.clone().multiplyScalar(0.85 + 0.25 * hz(i, 83)), R * 0.6 * M);
          const nc = emerg ? 5 : soto ? 2 : 4, rr = emerg ? 3.4 : soto ? 1.1 + 0.6 * hz(i, 84) : 2.2 + 1.3 * hz(i, 84);
          for (let b = 0; b < nc; b++) {
            const a = hz(i * 5 + b, 85) * TAU, dd = b ? rr * 0.55 : 0, Q = [top[0] + Math.cos(a) * dd * M, top[1] + (0.6 + 0.8 * hz(i * 5 + b, 86) - (b ? 0.6 : 0)) * M, top[2] + Math.sin(a) * dd * M];
            const cc = verdes[(i + b) % 5].clone().multiplyScalar(0.85 + 0.25 * hz(i * 5 + b, 87));
            veg.m0 = 1; gema(veg, ico, Q, rr * (b ? 0.75 : 1) * M, rr * 0.6 * M, rr * (b ? 0.7 : 0.95) * M, hz(i * 5 + b, 88) * 3, cc, 0.12, 1);
          }
        }

        // ================= el rancho: horcones y techo de hojas a dos aguas con fleco (abierto); banca y costal
        if (p.rancho !== false) {
          const LU = 2.4, LV = 1.9, HE = 2.05, RI = 3.45, OV = 0.7;
          const F = (du, dv, y) => E(RCH.u + du, RCH.v + dv, y);
          for (const su of [-1, 0, 1]) for (const sv of [-1, 1]) {
            const top = su === 0 ? RI - 0.05 : HE + 0.05;
            if (su === 0 && sv === 1) continue;
            tubo(solido, F(su * LU, su === 0 ? 0 : sv * LV, -0.1), F(su * LU, su === 0 ? 0 : sv * LV, su === 0 ? RI : HE + 0.05), 0.09 * M, 10, cMadera.clone().multiplyScalar(0.9 + 0.2 * hz(su + 3 * sv, 90)), 0.075 * M);
            if (su !== 0) tubo(solido, F(su * LU, sv * LV, top), F(-su * LU, sv * LV, top), 0.07 * M, 8, cMadera);
          }
          tubo(solido, F(LU, 0, 0.1), F(LU, 0, RI), 0.09 * M, 10, cMadera, 0.075 * M);
          tubo(solido, F(-LU - OV, 0, RI), F(LU + OV, 0, RI), 0.08 * M, 8, cMadera);
          // dos aguas: la cumbrera a lo largo de u; cada agua en bandas de hoja con tono propio; fleco en los aleros
          for (const sg of [1, -1]) {
            const ve = sg * (LV + OV), ye = HE - OV * (RI - HE) / LV, NBd = 5;
            for (let q = 0; q < NBd; q++) {
              const f0 = q / NBd, f1 = (q + 1) / NBd + 0.05, v0 = ve * (1 - f0), v1 = ve * (1 - Math.min(1, f1)), h0 = ye + (RI - ye) * f0 + 0.1, h1 = ye + (RI - ye) * Math.min(1, f1) + 0.1;
              const NS2 = 8;
              for (let w = 0; w < NS2; w++) {
                const a = -LU - OV + 2 * (LU + OV) * w / NS2, b = -LU - OV + 2 * (LU + OV) * (w + 1) / NS2;
                cara(techos, [F(a, v0, h0), F(b, v0, h0), F(b, v1, h1), F(a, v1, h1)], cHoja.clone().multiplyScalar(0.8 + 0.08 * q + 0.14 * hz(q * 17 + w + (sg > 0 ? 200 : 0), 91)), null);
              }
              cara(techos, [F(-LU - OV, v0, h0 - 0.16), F(LU + OV, v0, h0 - 0.16), F(LU + OV, v0, h0), F(-LU - OV, v0, h0)], cHoja.clone().multiplyScalar(0.55), [0, 0, 0].map((_, i) => (F(0, sg, 0)[i] - F(0, 0, 0)[i])));
            }
            cara(techos, [F(-LU - OV, ve, ye - 0.06), F(LU + OV, ve, ye - 0.06), F(LU + OV, 0, RI - 0.08), F(-LU - OV, 0, RI - 0.08)], cHoja.clone().multiplyScalar(0.4), [0, -1, 0]);
            const nF = Math.round(2 * (LU + OV) / 0.2), dE = [0, 0, 0].map((_, i) => (F(0, sg, 0)[i] - F(0, 0, 0)[i]));
            for (let i = 0; i < nF; i++) {
              const s0 = -LU - OV + 2 * (LU + OV) * i / nF, s1 = -LU - OV + 2 * (LU + OV) * (i + 1) / nF, ll = 0.15 + 0.25 * hz(i * 2 + (sg > 0 ? 1 : 0), 92);
              cara(techos, [F(s0, ve, ye + 0.08), F(s1, ve, ye + 0.08), F((s0 + s1) / 2, ve + sg * 0.05, ye - ll), F((s0 + s1) / 2, ve + sg * 0.05, ye - ll)], cHoja.clone().multiplyScalar(0.62 + 0.18 * hz(i, 93)), dE);
            }
            // los hastiales abiertos: un triángulo de hoja bajo la cumbrera en cada punta
          }
          for (const su of [-1, 1]) {
            const dE = [0, 0, 0].map((_, i) => (F(su, 0, 0)[i] - F(0, 0, 0)[i]));
            cara(techos, [F(su * (LU + OV), -LV - OV, HE - OV * (RI - HE) / LV + 0.1), F(su * (LU + OV), LV + OV, HE - OV * (RI - HE) / LV + 0.1), F(su * (LU + OV), 0, RI + 0.1), F(su * (LU + OV), 0, RI + 0.1)], cHoja.clone().multiplyScalar(0.48), dE);
          }
          // la banca (tabla sobre dos pares de patas) al fondo y el costal de semilla junto a ella
          const BAN = (a, b, h0, h1, col, du0, dv0) => { const P = (x, y, z) => F(du0 + x, dv0 + y, z);
            for (const [pa, pb, qa, qb, ref] of [[a, -b, a, b, [1, 0]], [-a, -b, -a, b, [-1, 0]], [-a, b, a, b, [0, 1]], [-a, -b, a, -b, [0, -1]]]) {
              const o = F(0, 0, 0), m = F(ref[0], ref[1], 0); cara(solido, [P(pa, pb, h0), P(qa, qb, h0), P(qa, qb, h1), P(pa, pb, h1)], col, [m[0] - o[0], 0, m[2] - o[2]]); }
            cara(solido, [P(-a, -b, h1), P(a, -b, h1), P(a, b, h1), P(-a, b, h1)], col, UP); };
          BAN(1.5, 0.18, 0.4, 0.46, cMadera.clone().multiplyScalar(1.12), -0.2, 1.45);
          for (const x of [-1.25, 1.25]) BAN(0.05, 0.15, 0, 0.4, cMadera, -0.2 + x, 1.45);
          const Cs = F(1.7, 1.25, 0); gema(solido, ico, [Cs[0], Cs[1] + 0.3 * M, Cs[2]], 0.28 * M, 0.34 * M, 0.25 * M, 0.4, cCostal, 0.2);
          gema(solido, oct, [Cs[0], Cs[1] + 0.68 * M, Cs[2]], 0.12 * M, 0.1 * M, 0.12 * M, 0, cCostal.clone().multiplyScalar(0.8), 0.2);
        }
        // el fogón de tres piedras al frente del rancho (de noche, la brasa)
        const brillos = [];
        {
          const Fg = E(FOG.u, FOG.v, 0);
          for (let i = 0; i < 3; i++) { const a = TAU * i / 3 + 0.3, Q = E(FOG.u + 0.32 * Math.cos(a), FOG.v + 0.32 * Math.sin(a), 0.16); gema(solido, ico, Q, 0.2 * M, 0.17 * M, 0.2 * M, hz(i, 94) * 3, cPiedra.clone().multiplyScalar(0.85 + 0.3 * hz(i, 95)), 0.1); }
          for (let i = 0; i < 4; i++) { const a = TAU * i / 4 + 0.7; tubo(solido, [Fg[0] + Math.cos(a) * 0.9 * M, Fg[1] + 0.06 * M, Fg[2] + Math.sin(a) * 0.9 * M], [Fg[0] + Math.cos(a) * 0.1 * M, Fg[1] + 0.12 * M, Fg[2] + Math.sin(a) * 0.1 * M], 0.05 * M, 6, cTronco); }
          gema(noche ? focos : solido, oct, [Fg[0], Fg[1] + 0.1 * M, Fg[2]], 0.2 * M, 0.08 * M, 0.2 * M, 0, noche ? cLuz.clone().multiplyScalar(0.85) : cQuemado, 0.6);
          if (noche) brillos.push([Fg[0], Fg[1] + 0.3 * M, Fg[2]]);
        }

        // ================= los brotes: en cada fila sembrada, uno por paso (grupo = sembrador × tramo), suben al pasar
        const NGB = Math.max(1, NS * NB);
        const vFila = (i) => T.fila(FILAS[i]);
        const uIni = -PL + 0.6;
        for (let i = 0; i < NS; i++) for (let cI = 0; cI < NCEL; cI++) {
          const u = uIni + CELDA * (cI + 1) + 0.38, v = vFila(i) - 0.3, k = 7000 + i * 97 + cI, g = 1 + i * NB + Math.min(NB - 1, Math.floor(cI * NB / NCEL));
          const q0 = brotes.pos.length / 3, B = E(u, v, RID * 0.6), phi = hz(k, 1) * TAU;
          for (let h = 0; h < 3; h++) {
            const a = phi + h * 2.2, [dx, dy] = D2(Math.cos(a), Math.sin(a)), L = 0.13 + 0.06 * hz(k * 3 + h, 2), w = 0.035 * M;
            const top = [B[0] + dx * L * M, B[1] + (0.12 + 0.07 * hz(k * 3 + h, 3)) * M, B[2] - dy * L * M], nrm = [dy, 0, dx];
            cara(brotes, [[B[0] - nrm[0] * w * 0.3, B[1], B[2] - nrm[2] * w * 0.3], [B[0] + nrm[0] * w * 0.3, B[1], B[2] + nrm[2] * w * 0.3], [top[0] + nrm[0] * w, top[1], top[2] + nrm[2] * w], [top[0] - nrm[0] * w, top[1], top[2] - nrm[2] * w]], cBrote.clone().multiplyScalar(0.9 + 0.2 * hz(k, 4)), null);
          }
          malla.marcarGrupo(brotes, q0, g);
        }

        // ================= las nubes: masas de caras planas sobre el fondo; llegan con la lluvia (se acercan desde atrás)
        for (let i = 0; i < 14; i++) {
          const u = -60 + 120 * hz(i, 100), v = PW / 2 + 6 + 50 * hz(i, 101), h = 17 + 9 * hz(i, 102), Q = E(u, v, h), s = 5 + 4 * hz(i, 103);
          for (let b = 0; b < 6; b++) {
            const a = hz(i * 7 + b, 104) * TAU, dd = b ? s * 0.8 : 0, P = [Q[0] + Math.cos(a) * dd * M, Q[1] + (b ? -s * 0.15 + s * 0.3 * hz(i * 7 + b, 105) : 0) * M, Q[2] + Math.sin(a) * dd * 0.6 * M];
            gema(nubes, ico, P, s * (b ? 0.75 : 1) * M, s * 0.45 * M, s * (b ? 0.65 : 0.85) * M, hz(i * 7 + b, 106) * 3, cNube.clone().multiplyScalar(0.88 + 0.2 * hz(i * 7 + b, 107)), 0.35);
          }
        }

        // ================= las mallas
        const matSuelo = poner(suelo, { desfase: 2, textura: 0.4 }, 2), matSurco = poner(surcosA, { desfase: 3 }, 3);
        poner(solido, {}, 3); poner(techos, {}, 3);
        const matFoc = focos.idx.length ? malla.material({ desfase: 3, luz: true }) : null;
        if (matFoc) { malla.marcarLuz(focos, 0, 1); mats.push(matFoc); malla.poner(focos, matFoc, 4); matFoc.uniforms.uBrillo.value = 1.7; }
        const matBrote = malla.material({ grupos: NGB }); mats.push(matBrote); if (brotes.idx.length) malla.poner(brotes, matBrote, 3);
        const matNube = malla.material({ alfa: 0.9 }); const mNube = malla.poner(nubes, matNube, 7); mNube.visible = false;
        const cMoj = cMojada.clone().multiplyScalar(sombra(0, 1, 0));
        for (const m of [matSuelo, matSurco]) if (m) m.uniforms.cTinte.value.copy(cMoj);
        const mVeg = matVeg(); mats.push(mVeg);
        {
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(veg.pos), 3));
          g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(veg.col), 3));
          g.setAttribute("aMece", new THREE.BufferAttribute(new Float32Array(veg.mec), 1));
          g.setIndex(veg.idx);
          const m = new THREE.Mesh(g, mVeg); m.frustumCulled = false; m.renderOrder = 3; scene.add(m);
        }

        // ================= lo que se mueve: la lluvia (segmentos que caen), el brillo de la brasa, el humo (kit partículas)
        const uPx = { value: 1 }, uT = { value: 0 }, uAL = { value: 0 };
        let mLluvia;
        { const ND = 2200, pos = [], at = [];
          for (let i = 0; i < ND; i++) {
            const u = -PL - 30 + (2 * PL + 60) * hz(i, 110), v = -PW / 2 - 22 + (PW + 50) * hz(i, 111), P = E(u, v, 0), Tp = E(u, v, 26 + 12 * hz(i, 112));
            for (const e of [0, 1]) { pos.push(P[0], P[1], P[2]); at.push(Tp[1] - P[1], hz(i, 113), e, 1.1 + 0.5 * hz(i, 114)); }
          }
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
          g.setAttribute("aF", new THREE.BufferAttribute(new Float32Array(at), 4));
          const mat = new THREE.ShaderMaterial({ uniforms: { uT, uM: { value: M }, cA: { value: cLluvia.clone() }, uA: uAL }, transparent: true, depthWrite: false,
            vertexShader: "uniform float uT, uM; attribute vec4 aF; varying float vA; void main(){ float a = fract(uT / aF.w + aF.y); vec3 p = position + vec3(0.0, aF.x * (1.0 - a) + aF.z * 1.6 * uM, 0.0); vA = smoothstep(0.0, 0.1, a) * (1.0 - smoothstep(0.9, 1.0, a)); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uA; varying float vA; void main(){ gl_FragColor = vec4(srgb(cA), uA * vA); }" });
          mLluvia = new THREE.LineSegments(g, mat); mLluvia.frustumCulled = false; mLluvia.renderOrder = 10; mLluvia.visible = false; scene.add(mLluvia);
        }
        if (brillos.length) {
          const g = new THREE.BufferGeometry(), pos = new Float32Array(brillos.length * 3), fa = new Float32Array(brillos.length);
          brillos.forEach((b, i) => { pos.set(b, i * 3); fa[i] = hz(i, 140); });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 1));
          const mB = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uTam: { value: 3.2 * M }, cA: { value: cLuz.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx, uTam, uT; attribute float aF; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uTam * uPx / max(1e-3, -mv.z), 1.5, 34.0); vA = 0.8 + 0.12 * sin(uT * 7.3 + aF * 40.0) + 0.08 * sin(uT * 2.9 + aF * 17.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.5 * vA * exp(-r * r * 4.5); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          const m = new THREE.Points(g, mB); m.frustumCulled = false; m.renderOrder = 9; scene.add(m);
        }
        const humo = MAQ.PARTICULAS ? MAQ.PARTICULAS.nube(ctx, 30, "humo") : null;
        const FOGxy = W2(FOG.u, FOG.v);

        // ================= la gente (personajes de la biblioteca): esperan bajo el rancho; con la siembra, a su surco
        const usaP = p.personajes !== false;
        const TIPOS = usaP ? ["campesino", "campesina"] : ["persona", "mujer"];
        const cur = [];
        const opP = { tamano: K, orden: 6, semilla: (p.semilla * 13 + np * 7) % 991, pieza: p.id, pose: (j) => (cur[j] ? cur[j].pose : "de_pie") };
        const flP = NP ? (MAQ.GENTE ? MAQ.GENTE.flota(ctx, (j) => TIPOS[(j + p.semilla) % 2], NP, opP) : ctx.flota("persona", NP, opP)) : null;
        const AN = MAQ.ANIMAR;
        const retraso = (i) => (AN && AN.escalonar ? AN.escalonar(i, Math.max(1, NS), { cada: 0.05, tope: 0.2 }) : 0.05 * i);
        const RUTA = [];
        for (let i = 0; i < NS; i++) {
          const W = [RCH.u + ESPERA[i][0], RCH.v + ESPERA[i][1]], vw = vFila(i) - 0.62;
          RUTA.push(polil([W, [RCH.u + 3.2, W[1] - 0.2], [-PL - 1.6, vw], [uIni, vw]]));
        }
        const dMax = NS > 1 ? retraso(NS - 1) : 0;
        // dónde va cada quien y con qué pose, función de la fase «siembra» (0–1): 0–A sale del rancho a su surco; luego, por pasos
        const A = 0.28, FW = 0.55;
        const quien = (i, sv) => {
          const W = ESPERA[i % ESPERA.length];
          if (i >= NS || sv <= 0) return { u: RCH.u + W[0], v: RCH.v + W[1], du: 1, dv: -0.15 * W[1], pose: POSE_ESPERA[i % POSE_ESPERA.length](), vel: 0, x: -1 };
          const sl = clamp((sv - retraso(i)) / Math.max(0.2, 1 - dMax), 0, 1);
          if (sl <= 0) return { u: RCH.u + W[0], v: RCH.v + W[1], du: 1, dv: 0, pose: "de_pie", vel: 0, x: -1 };
          if (sl < A) { const R = RUTA[i], q = enPol(R, R.L * lisa(0, 1, sl / A) * 0.98 + R.L * 0.02 * sl / A); return { u: q[0], v: q[1], du: q[2], dv: q[3], pose: "caminar", vel: 1.1, x: -1 }; }
          const x = (sl - A) / (1 - A) * NCEL, cel = Math.min(NCEL - 1, Math.floor(x)), fr = x >= NCEL ? 1 : x - cel;
          const vw = vFila(i) - 0.62;
          if (x >= NCEL) return { u: uIni + CELDA * NCEL, v: vw, du: 1, dv: 0, pose: "de_pie", vel: 0, x };
          const u = uIni + CELDA * (cel + lisa(0, FW, fr));
          return fr < FW ? { u, v: vw, du: 1, dv: 0, pose: "caminar", vel: 0.9, x } : { u, v: vw, du: 1, dv: 0.35, pose: { nombre: "cuclillas", alto: 0.12 }, vel: 0, x };
        };

        // ---- las fases: la fase manda (un evento la escribe); si no, su parámetro y su `desde`
        const fasePar = (nombre, fija, desde, dur) => (t) => {
          if (ctx.faseEscrita && ctx.faseEscrita(p.id, nombre)) return clamp(+ctx.fase(p.id, nombre) || 0, 0, 1);
          const f = ctx.fase ? +ctx.fase(p.id, nombre) || 0 : 0;
          if (f > 0) return clamp(f, 0, 1);
          const d = desde === null || desde === undefined ? null : +desde;
          return d !== null ? Math.max(clamp(+fija || 0, 0, 1), lisa(d, d + Math.max(0.3, +dur || 1), t)) : clamp(+fija || 0, 0, 1);
        };
        const lluvia = fasePar("lluvia", p.lluvia, p.lluvia_desde, p.lluvia_s), siembra = fasePar("siembra", p.siembra, p.siembra_desde, p.siembra_s);
        const st = { id: p.id, p, M, K, W2, D2, mats, matSuelo, matSurco, matBrote, matNube, mNube, mVeg, mLluvia, uPx, uT, uAL, humo, FOGxy, flP, NP, NS, NCEL,
          cur, quien, lluvia, siembra, ux, uy, filas: FILAS };
        st.donde = (i) => cur[i] ? Object.assign({}, cur[i], { xy: W2(cur[i].u, cur[i].v) }) : null;
        MAQ.MILPASELVA.piezas[p.id] = st;
        return st;
      });
    },
    en(t, lista, ctx) {
      const { clamp, malla } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo && !(m.uniforms.uBrillo.value > 1.5)) m.uniforms.uBrillo.value = 1 + 0.2 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        if (s.mVeg.uniforms.uT) s.mVeg.uniforms.uT.value = t;
        const kl = s.lluvia(t), ks = s.siembra(t);
        // ---- la lluvia: las nubes llegan desde el fondo, cae el agua, la tierra se oscurece y el monte se mece más
        const kn = lisa(0, 0.45, kl);
        s.mNube.visible = kl > 0.005;
        const [ox, oy] = s.D2(0, 1), lejos = (1 - kn) * 120 * s.M;
        s.mNube.position.set(ox * lejos, 0, -oy * lejos);
        s.matNube.uniforms.uAlfa.value = 0.92 * lisa(0, 0.3, kl);
        s.mLluvia.visible = kl > 0.05;
        s.uAL.value = 0.55 * lisa(0.15, 0.45, kl);
        const tin = 0.6 * lisa(0.25, 0.9, kl);
        for (const m of [s.matSuelo, s.matSurco]) if (m) m.uniforms.uTinte.value = tin;
        s.mVeg.uniforms.uMece.value = (0.25 + 0.5 * lisa(0.1, 0.5, kl)) * s.M;
        // ---- el humo del fogón (tres ráfagas que se relevan; baja con la lluvia)
        if (s.humo) {
          s.humo.limpiar();
          for (let m = 0; m < 3; m++) {
            const dur = 6, tr = ((t + m * 2) % dur + dur) % dur;
            s.humo.rafaga(tr, { x: s.FOGxy[0], y: s.FOGxy[1], lev: 0.3, radio_m: 0.4 * s.K, alto_m: 5 * s.K, dur, cuantas: 10, semilla: 31 + m, k: 0.55 * (1 - 0.7 * kl) });
          }
          s.humo.listo();
        }
        // ---- la gente y los brotes
        if (s.flP) {
          for (let i = 0; i < s.NP; i++) {
            const q = s.quien(i, ks); s.cur[i] = q;
            const [x, y] = s.W2(q.u, q.v), [dx, dy] = s.D2(q.du, q.dv);
            s.flP.poner(i, x, y, dx, dy, 1, 0, q.vel);
          }
          s.flP.listo();
        }
        const BAJO = 0.45 * s.M;
        for (let i = 0; i < s.NS; i++) {
          const x = s.NP ? (s.cur[i] ? s.cur[i].x : -1) : ks * s.NCEL / 0.72 - 0.28 * s.NCEL / 0.72;
          for (let bq = 0; bq < NB; bq++) {
            const cEnd = Math.ceil((bq + 1) * s.NCEL / NB) - 1, vis = clamp((x - cEnd - 0.7) / 1.6, 0, 1);
            malla.hundir(s.matBrote, 1 + i * NB + bq, (1 - vis) * BAJO);
          }
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
