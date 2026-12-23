// Pieza «manglartala» (ficha: manglartala.json; reglas: scripts/maqueta_tipos/manglartala.py): el BORDE de un manglar
// genérico de la costa sur visto desde su estero, centrado en `lugar` (el claro, a la altura de la siembra) y orientado por
// `rumbo` = tierra adentro (v: del estero al potrero; u: a lo largo de la orilla, rumbo − 90). METROS locales × `tamano`.
// Un esquema: sin lugar real, sin nombres, sin cifras ni texto; nada de lo que las fuentes no dicen (ni estacas, ni
// cubetas, ni machetes, ni ramas apiladas, ni hileras).
// - El ESTERO poco hondo y turbio, con su ondita; el LODO que sale a la orilla, brillante donde el agua lo deja.
// - La zonación: MANGLE ROJO al borde del agua (raíces zancudas en arco hasta el lodo, con la costra clara abajo, raíces
//   que bajan de las ramas y propágulos que cuelgan), en tramos con HUECOS; MANGLE BLANCO (tronco limpio) y NEGRO (con sus
//   neumatóforos, lápices cortos alrededor) en medio; BOTONCILLO, arbustivo, hacia tierra firme. Las copas se mecen.
// - Tierra adentro: la CERCA de postes y alambre con su TRANQUERA abierta, el POTRERO con matas y árboles de sombra y dos
//   CASAS aisladas al fondo (de noche, sus ventanas encendidas). Del otro lado del estero, la otra orilla de manglar.
// - Fase «talar»: en el claro (`ancho_claro`) los árboles caen uno tras otro (rebotan al golpear, salpica el lodo) y quedan
//   los TOCONES (el del rojo con sus raíces) y los troncos tendidos; las copas se retiran y algunos restos flotan.
// - Fase «sembrar»: los vecinos (personaje campesino) salen del potrero por la tranquera y, en cuclillas, clavan
//   PROPÁGULOS parados en MANCHONES de 10–15 separados 5 m (nucleación); al final asoman sus primeras hojas.
// - Fase «comer»: el GANADO (objeto vaca) entra por la tranquera y, manchón por manchón, se come y pisotea lo sembrado.
// - Fase «resembrar»: OTRA zona del borde, un hueco del manglar abierto al estero a `resiembra_lado` del claro, lejos de
//   la cerca y del potrero, con el bosque en medio (el ganado no llega): otros vecinos salen del bosque, se acuclillan y
//   clavan propágulos parados en manchones de 10–15 separados 5 m; asoman las hojas. La primera siembra, comida, no cambia.
// Cada fase: ctx.fase(id, nombre) si un evento la escribe (la fase manda); si no, su parámetro fijo o `<fase>_desde` +
// `<fase>_s`. Nada se mueve antes de su fase (A1, A2): solo respiran la gente y el ganado, se mecen las copas y corre el agua.
// Publica MAQ.MANGLARTALA (la traza y piezas[id] con talar(t), sembrar(t), comer(t), resembrar(t) y los manchones de las
// dos siembras). Seek puro.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  // la traza (la misma en manglartala.py)
  const VF = 15.5, VS = 1.0, PASO = 5;
  const DR = 21, VR = -1.5;                          // la resiembra: su centro a (lado·(ancho_claro/2 + DR), VR)
  const resiembra = (nm, CL, lado) => { const ur = (lado < 0 ? -1 : 1) * (CL + DR); return manchones(nm).map(([u, v]) => [ur + u, v - VS + VR]); };
  const manchones = (nm) => {
    nm = Math.max(2, Math.min(8, nm | 0));
    const filas = nm >= 4 ? 2 : 1, nc = Math.ceil(nm / filas), out = [];
    for (let j = 0; j < nm; j++) {
      const r = Math.floor(j / nc), c = j % nc, ncr = r === filas - 1 ? nm - nc * (filas - 1) : nc;
      out.push([(c - (ncr - 1) / 2) * PASO, VS + (filas > 1 ? (r === 0 ? -PASO / 2 : PASO / 2) : 0)]);
    }
    return out;
  };
  const lisa = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const cl01 = (x) => Math.min(1, Math.max(0, x));
  const polil = (pts) => { const S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, S, L: S[S.length - 1] }; };
  const enPol = (P, s) => {
    s = Math.max(0, Math.min(P.L, s));
    let k = 1; while (k < P.S.length - 1 && P.S[k] < s) k++;
    const a = P.pts[k - 1], b = P.pts[k], l = (P.S[k] - P.S[k - 1]) || 1, f = (s - P.S[k - 1]) / l;
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, (b[0] - a[0]) / l, (b[1] - a[1]) / l];
  };
  const ESPERA = [[0, 0], [1.3, 0.6], [-0.9, 1.1], [0.6, 1.8], [2.2, -0.4], [-1.8, 0.2]];
  const POSE_ESPERA = ["de_pie", { nombre: "hablar" }, "de_pie", { nombre: "gesticular" }, "de_pie", { nombre: "hablar" }];
  MAQ.MANGLARTALA = { VF, VS, PASO, DR, VR, manchones, resiembra, piezas: {} };
  const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

  MAQ.PIEZAS.manglartala = {
    orden: 74,                                       // después de los eventos: lee las fases del cuadro
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp, uComun, GLSL_COMUN } = ctx;
      MAQ.MANGLARTALA.piezas = {};
      const noche = !!ES.noche, oscuro = ES.modo === 1 || noche;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      const ico = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const ico1 = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      const c = new THREE.Color();
      // ---- los tonos (todos del estilo)
      const cLodo = C("tierra_media").lerp(tonos.asfalto, 0.5).multiplyScalar(oscuro ? 0.85 : 0.62);
      const cMojado = cLodo.clone().lerp(tonos.agua, 0.18).multiplyScalar(0.62);
      const cHojarasca = cLodo.clone().lerp(tonos.verde, 0.22).lerp(C("tierra_alta"), 0.12);
      const cRemovido = cLodo.clone().multiplyScalar(0.7).lerp(tonos.asfalto, 0.2);
      const cFirme = C("tierra_media").lerp(tonos.arena, 0.3).multiplyScalar(oscuro ? 0.95 : 0.8);
      const cPasto = tonos.verde.clone().lerp(tonos.campo2, 0.4).multiplyScalar(noche ? 1.25 : 0.9);
      const cPastoSeco = cPasto.clone().lerp(C("tierra_alta"), 0.4);
      const cSendero = C("tierra_media").lerp(tonos.arena, 0.2).multiplyScalar(oscuro ? 0.9 : 0.75);
      const cAguaH = tonos.agua.clone().lerp(C("tierra_media"), 0.5).lerp(tonos.verde, 0.16).multiplyScalar(oscuro ? 0.8 : 0.66);
      const cAguaB = tonos.agua.clone().lerp(C("tierra_media"), 0.66).lerp(tonos.verde, 0.14).multiplyScalar(oscuro ? 0.9 : 0.82);
      const cReflejo = (noche ? lin(COL.luces).lerp(tonos.agua, 0.6) : tonos.pavimento.clone().lerp(C("costa"), 0.4));
      const VERDES = {
        rojo: [tonos.verde.clone().multiplyScalar(noche ? 1.05 : 0.62), tonos.verde.clone().lerp(tonos.bien, 0.25).multiplyScalar(noche ? 1.0 : 0.58)],
        blanco: [tonos.verde.clone().lerp(tonos.campo2, 0.45).multiplyScalar(noche ? 1.35 : 0.95), tonos.verde.clone().lerp(tonos.medio, 0.2).multiplyScalar(noche ? 1.3 : 0.9)],
        negro: [tonos.verde.clone().lerp(tonos.linea, 0.25).multiplyScalar(noche ? 1.2 : 0.78), tonos.verde.clone().lerp(tonos.muro, 0.18).multiplyScalar(noche ? 1.2 : 0.74)],
        boton: [tonos.verde.clone().lerp(tonos.campo2, 0.25).lerp(tonos.linea, 0.15).multiplyScalar(noche ? 1.25 : 0.82), tonos.verde.clone().lerp(tonos.medio, 0.28).multiplyScalar(noche ? 1.2 : 0.8)],
        sombra: [tonos.verde.clone().lerp(tonos.bien, 0.2).multiplyScalar(noche ? 1.25 : 0.8), tonos.verde.clone().lerp(tonos.campo2, 0.3).multiplyScalar(noche ? 1.3 : 0.86)],
      };
      const cTronco = tonos.linea.clone().lerp(C("tierra_media"), noche ? 0.55 : 0.42);
      const cTroncoRojo = cTronco.clone().lerp(tonos.muro, 0.22);
      const cTroncoClaro = cTronco.clone().lerp(tonos.muro, 0.38);
      const cRaiz = cTronco.clone().lerp(C("tierra_media"), 0.3).multiplyScalar(0.92);
      const cCostra = tonos.arena.clone().lerp(tonos.muro, 0.45).multiplyScalar(oscuro ? 1.0 : 0.95);
      const cCorte = C("tierra_alta").lerp(tonos.arena, 0.35).multiplyScalar(oscuro ? 1.0 : 0.95);
      const cPropCuelga = tonos.verde.clone().lerp(C("tierra_media"), 0.35).multiplyScalar(noche ? 1.2 : 0.82);
      const cProp = tonos.verde.clone().lerp(C("tierra_media"), 0.42).multiplyScalar(oscuro ? 1.35 : 1.0);
      const cPropPunta = cProp.clone().lerp(tonos.mal, 0.25).multiplyScalar(0.8);
      const cBrote = tonos.verde.clone().lerp(tonos.bien, 0.25).lerp(tonos.campo2, 0.25).multiplyScalar(oscuro ? 1.6 : 1.2);
      const cPoste = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.5) : tonos.linea.clone().lerp(tonos.techo, 0.4);
      const cAlambre = tonos.linea.clone().lerp(tonos.muro, 0.5).multiplyScalar(oscuro ? 1.3 : 0.6);
      const cMuro = tonos.muro.clone().lerp(tonos.arena, 0.25), cTecho = tonos.techo.clone(), cHueco = tonos.asfalto.clone().multiplyScalar(0.5);
      const cLuz = lin(COL.luces);
      const UP = [0, 1, 0];

      // ---- caras con la luz horneada (de milpaselva: mismas firmas, otra pieza)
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
      const correr = (acc, desde, o) => { for (let i = desde * 3; i < acc.pos.length; i += 3) { acc.pos[i] -= o[0]; acc.pos[i + 1] -= o[1]; acc.pos[i + 2] -= o[2]; } };
      // el material de lo que se mece (puro de uT)
      const matVeg = () => new THREE.ShaderMaterial({
        uniforms: { ...uComun(), uBrillo: { value: 1 }, uMece: { value: 0.3 } },
        side: THREE.DoubleSide,
        vertexShader: "attribute vec3 color; attribute float aMece; uniform float uT, uMece; varying vec3 vCol, vPos;" +
          "void main(){ vCol = color; vec4 w = modelMatrix * vec4(position, 1.0); float f = aMece * uMece;" +
          " w.x += f * (sin(uT * 0.8 + w.x * 0.09 + w.z * 0.05) + 0.4 * sin(uT * 2.1 + w.z * 0.23));" +
          " w.z += f * 0.6 * sin(uT * 1.1 + w.x * 0.07 + 1.3); vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
        fragmentShader: GLSL_COMUN + "uniform float uBrillo; varying vec3 vCol, vPos;" +
          "void main(){ gl_FragColor = vec4(salida(niebla(vCol * uBrillo, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }" });
      const geoVeg = (acc) => {
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(acc.pos), 3));
        g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(acc.col), 3));
        g.setAttribute("aMece", new THREE.BufferAttribute(new Float32Array(acc.mec), 1));
        g.setIndex(acc.pos.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(acc.idx), 1) : new THREE.BufferAttribute(new Uint16Array(acc.idx), 1));
        return g;
      };
      // el agua del estero: turbia, con su ondita y un brillo que corre (puro de uT)
      const matAgua = () => new THREE.ShaderMaterial({
        uniforms: { ...uComun(), uBrillo: { value: 1 }, cRef: { value: cReflejo.clone() }, uRef: { value: noche ? 0.12 : 0.1 } },
        side: THREE.DoubleSide,
        vertexShader: "attribute vec3 color; uniform float uT; varying vec3 vCol, vPos; void main(){ vCol = color; vec4 w = modelMatrix * vec4(position, 1.0);" +
          " w.y += 0.012 * sin(uT * 1.3 + w.x * 0.6 + w.z * 0.4) + 0.008 * sin(uT * 0.7 - w.z * 0.9); vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
        fragmentShader: GLSL_COMUN + "uniform float uBrillo, uRef; uniform vec3 cRef; varying vec3 vCol, vPos;" +
          "void main(){ vec2 q = vPos.xz; float n = ruido2(q * 0.12 + vec2(uT * 0.05, 0.0));" +
          " float o = sin(q.x * 1.3 + q.y * 3.1 + uT * 0.9 + 5.0 * n) * sin(q.x * 0.7 - q.y * 1.4 - uT * 0.5);" +
          " vec3 c = vCol * (0.94 + 0.08 * n) + cRef * uRef * smoothstep(0.7, 0.98, o) * (0.5 + ruido2(q * 0.3));" +
          " gl_FragColor = vec4(salida(niebla(c * uBrillo, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }" });

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K;
        const r = p.rumbo * Math.PI / 180, wx = Math.cos(r), wy = Math.sin(r), ax = wy, ay = -wx;
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ax + v * wx) * M, p.y + (u * ay + v * wy) * M];
        const D2 = (du, dv) => [du * ax + dv * wx, du * ay + dv * wy];
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        // el suelo (m): el lodo sale del agua y sube apenas hacia tierra firme; la orilla queda irregular
        const hS = (u, v) => -0.14 + 0.28 * lisa(-12, -1, v + 2.2 * (ruido(u, 0, 9, 1) - 0.5)) + 0.06 * lisa(8, 15, v) + 0.03 * (ruido(u, v, 3, 2) - 0.5);
        const HW = 0.05;                                    // el agua (m sobre el suelo del mundo); sube y baja poco
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.altura(x, y) + h * M, -y]; };
        const CL = clamp(+p.ancho_claro || 20, 18, 44) / 2;
        const enClaro = (u, v) => v < VF - 0.5 && Math.abs(u) < CL + 1.6 * (ruido(0, v, 6, 3) - 0.5);
        const MC = manchones(p.manchones), NM = MC.length, NPR = clamp(p.propagulos | 0, 10, 15);
        const PUERTA = [0, VF - 1.6], PUERTA2 = [0, VF + 3];
        const W0 = [7.5, VF + 3.8];                          // donde esperan los vecinos (en el potrero, junto a la tranquera)
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        const suelo = malla.nueva(), solido = malla.nueva(), techos = malla.nueva(), focos = malla.nueva(), agua = malla.nueva();
        const veg = { pos: [], col: [], idx: [], mec: [], m0: 0 };

        // ================= los manchones: centros, la dirección desde la tranquera y sus propágulos (de lado a lado)
        // `desde`: de dónde llega quien siembra (la tranquera; en la resiembra, el bosque detrás del hueco); `sal`: el azar
        const hacerMan = (MCx, desde, sal) => MCx.map(([u, v], m) => {
          let fu = u - desde[0], fv = v - desde[1]; const fl = Math.hypot(fu, fv) || 1; fu /= fl; fv /= fl;
          const su = -fv, sv = fu, ps = [];
          for (let k = 0; k < NPR; k++) {
            const a = k * 2.39996 + hz(m + sal, 5) * TAU, rr = 0.25 * Math.sqrt(k + 0.5) * (0.9 + 0.2 * hz((m + sal) * 31 + k, 6));
            ps.push([u + rr * Math.cos(a), v + rr * Math.sin(a)]);
          }
          ps.sort((A, B) => ((A[0] - u) * su + (A[1] - v) * sv) - ((B[0] - u) * su + (B[1] - v) * sv));
          const arrod = ps.map((q) => [q[0] - fu * 0.52, q[1] - fv * 0.52]);
          return { u, v, fu, fv, su, sv, ps, arrod };
        });
        const MAN = hacerMan(MC, PUERTA, 0);
        // ================= la resiembra: otro hueco del borde, abierto al estero, con el bosque entre él y el claro
        const LADO = +p.resiembra_lado < 0 ? -1 : 1, MC2 = resiembra(p.manchones, CL, LADO), NM2 = MC2.length;
        const UR = LADO * (CL + DR), HR = Math.max(...MC2.map((q) => Math.abs(q[0] - UR))) + 2.6;
        const ENTRA2 = [UR, VR + 7.5];                     // detrás del hueco, entre los árboles: de ahí salen los vecinos
        const MAN2 = hacerMan(MC2, ENTRA2, 5000);
        const enHueco = (u, v, extra = 0) => Math.abs(u - UR) < HR + extra + 1.4 * (ruido(0, v, 5, 44) - 0.5) && v < VR + 5.6 + extra + 1.6 * (ruido(u, 0, 6, 45) - 0.5);
        const cercaDeManchon = (u, v, r0) => MAN.some((m) => Math.hypot(u - m.u, v - m.v) < r0);

        // ================= el suelo (rejilla de 1.5 m): lodo, lodo mojado en la orilla, hojarasca, tierra firme, potrero
        {
          const G = 1.5, u0 = -95, u1 = 95, v0 = -15, v1 = VF + 62;
          const Nu = Math.round((u1 - u0) / G), Nv = Math.round((v1 - v0) / G), q0 = suelo.pos.length / 3;
          for (let i = 0; i <= Nu; i++) for (let j = 0; j <= Nv; j++) {
            const u = u0 + i * G, v = v0 + j * G, n1 = ruido(u, v, 8, 3), n2 = ruido(u, v, 2.2, 4), h = hS(u, v);
            c.copy(cLodo).multiplyScalar(0.86 + 0.18 * n1 + 0.1 * n2);
            c.lerp(cMojado, 1 - lisa(HW - 0.02, HW + 0.12, h));                       // brillante y oscuro donde el agua lo deja
            if (v > -2 && !enClaro(u, v) && !enHueco(u, v)) c.lerp(cHojarasca, 0.5 * lisa(-2, 4, v) * lisa(0.35, 0.7, ruido(u, v, 4, 7)));
            c.lerp(cFirme, lisa(9, 14, v + 1.5 * (n1 - 0.5)));
            if (v > VF - 0.4) {
              c.copy(cPasto).multiplyScalar(0.85 + 0.2 * n1 + 0.1 * n2).lerp(cPastoSeco, 0.45 * lisa(0.5, 0.85, ruido(u, v, 7, 8)));
              const dS = Math.abs(u - 0.0 + 0.4 * (v - VF) * (ruido(0, v, 9, 9) - 0.5));
              c.lerp(cSendero, 0.75 * (1 - lisa(0.9, 2.6, dS)) * (1 - lisa(VF + 10, VF + 20, v)));   // el paso del ganado
            } else if (Math.abs(u) < 2.4 && v > VF - 6) c.lerp(cSendero, 0.4 * lisa(VF - 6, VF - 1, v));
            const P = E(u, v, h + 0.01), s = sombra(0, 1, 0); suelo.pos.push(...P); suelo.col.push(c.r * s, c.g * s, c.b * s);
          }
          for (let i = 0; i < Nu; i++) for (let j = 0; j < Nv; j++) {
            const a = q0 + i * (Nv + 1) + j, b = a + 1, d = a + Nv + 1, e = d + 1;
            suelo.idx.push(a, d, b, b, d, e);
          }
        }
        // ================= el estero (de la orilla a la otra orilla) y la otra orilla: un lodo y una fila de manglar
        {
          const G = 2.5, u0 = -120, u1 = 120, v0 = -112, v1 = -2;
          const Nu = Math.round((u1 - u0) / G), Nv = Math.round((v1 - v0) / G), q0 = agua.pos.length / 3;
          for (let i = 0; i <= Nu; i++) for (let j = 0; j <= Nv; j++) {
            const u = u0 + i * G, v = v0 + j * G, n1 = ruido(u, v, 14, 11);
            const somero = lisa(-22, -5, v) + lisa(-82, -95, v);
            c.copy(cAguaH).lerp(cAguaB, clamp(0.85 * somero + 0.25 * (n1 - 0.5), 0, 1));
            const P = E(u, v, HW); agua.pos.push(...P); agua.col.push(c.r, c.g, c.b);
          }
          for (let i = 0; i < Nu; i++) for (let j = 0; j < Nv; j++) {
            const a = q0 + i * (Nv + 1) + j, b = a + 1, d = a + Nv + 1, e = d + 1;
            agua.idx.push(a, d, b, b, d, e);
          }
          // la otra orilla: lodo y una fila de copas bajas de manglar con algunos troncos
          for (let i = 0; i < 70; i++) {
            const u = -118 + 236 * (i + hz(i, 120)) / 70, v = -96 - 10 * hz(i, 121);
            const rr = 2.4 + 1.4 * hz(i, 122), H = 4 + 3 * hz(i, 123), B = E(u, v, HW);
            tubo(solido, B, [B[0], B[1] + H * 0.7 * M, B[2]], 0.16 * M, 6, cTronco);
            for (let b = 0; b < 3; b++) {
              const a = hz(i * 3 + b, 124) * TAU, Q = [B[0] + Math.cos(a) * rr * 0.6 * M, B[1] + (H + 0.6 * hz(i * 3 + b, 125)) * M, B[2] + Math.sin(a) * rr * 0.6 * M];
              veg.m0 = 0.4; gema(veg, ico, Q, rr * M, rr * 0.55 * M, rr * 0.9 * M, hz(i, 126) * 3, VERDES.rojo[(i + b) % 2].clone().multiplyScalar(0.9 + 0.2 * hz(i * 3 + b, 127)), 0.15, 0.4);
            }
          }
        }

        // ================= los mangles
        // tipo: rojo (raíces zancudas, propágulos colgando), blanco (tronco limpio), negro (neumatóforos), boton (arbustivo)
        // corte: null = en pie (todo en las mallas compartidas); un número = TALADO: el tocón queda en `solido` y el tronco y la
        // copa se devuelven aparte ({tronco, copa, pivote, centro}) para caer.
        const mangle = (u, v, tipo, k, corte) => {
          const B = E(u, v, hS(u, v) - 0.05), rojo = tipo === "rojo", boton = tipo === "boton";
          const H = (rojo ? 6.5 + 3 * hz(k, 1) : tipo === "boton" ? 2.6 + 1.4 * hz(k, 1) : 5.2 + 3 * hz(k, 1));
          const R = (rojo ? 0.17 + 0.05 * hz(k, 2) : boton ? 0.09 : 0.14 + 0.05 * hz(k, 2));
          const lx = (hz(k, 3) - 0.5) * 0.5, lz = (hz(k, 4) - 0.5) * 0.5;      // un poco inclinado
          const at = (h) => [B[0] + lx * h / H * M, B[1] + h * M, B[2] + lz * h / H * M];
          const top = at(H * 0.82), colT = rojo ? cTroncoRojo : tipo === "blanco" ? cTroncoClaro : cTronco;
          const tron = corte ? malla.nueva() : solido, copa = corte ? { pos: [], col: [], idx: [], mec: [], m0: 0 } : veg;
          const h0 = corte ? corte : 0;
          // el tronco (y el tocón con su corte claro, si se tala)
          if (corte) {
            tubo(solido, at(0), at(corte), R * 1.08 * M, 12, colT.clone().multiplyScalar(0.92), R * M);
            disco(solido, [at(corte)[0], at(corte)[1] + 0.012 * M, at(corte)[2]], R * M, 12, cCorte.clone().multiplyScalar(0.85 + 0.2 * hz(k, 5)));
          }
          if (boton) {
            for (let s = 0; s < 3; s++) {
              const a = TAU * s / 3 + hz(k, 6), A = at(Math.max(h0, 0)), T = [top[0] + Math.cos(a) * 0.7 * M, top[1] - 0.2 * M, top[2] + Math.sin(a) * 0.7 * M];
              tubo(tron, A, T, R * 0.8 * M, 8, colT, R * 0.45 * M);
            }
          } else tubo(tron, at(h0), top, R * M, 12, colT.clone().multiplyScalar(0.9 + 0.2 * hz(k, 7)), R * 0.6 * M);
          // las ramas y la copa: masas de caras planas, achatadas (el rojo, más oscura y en sombrilla)
          const rr = rojo ? 2.6 + 0.9 * hz(k, 8) : boton ? 1.3 + 0.5 * hz(k, 8) : 2.1 + 0.8 * hz(k, 8);
          const cc = top.slice(); cc[1] += (rojo ? 0.6 : 0.4) * M;
          const nb = rojo ? 6 : boton ? 3 : 5, ver = VERDES[tipo];
          for (let b = 0; b < nb; b++) {
            const a = hz(k * 7 + b, 9) * TAU, dd = b ? rr * 0.55 : 0, Q = [cc[0] + Math.cos(a) * dd * M, cc[1] + ((b ? -0.35 : 0.2) + 0.5 * hz(k * 7 + b, 10)) * rr * 0.4 * M, cc[2] + Math.sin(a) * dd * M];
            if (b) tubo(tron, at(H * (0.55 + 0.08 * b / nb)), [Q[0], Q[1] - rr * 0.2 * M, Q[2]], R * 0.32 * M, 6, colT, R * 0.14 * M);
            copa.m0 = 1; gema(copa, b % 2 ? ico : ico1, Q, rr * (b ? 0.72 : 1) * M, rr * (rojo ? 0.42 : 0.55) * M, rr * (b ? 0.66 : 0.92) * M, hz(k * 7 + b, 11) * 3, ver[(k + b) % 2].clone().multiplyScalar(0.86 + 0.24 * hz(k * 7 + b, 12)), 0.12, 1);
          }
          if (rojo) {
            // las raíces zancudas: arcos del tronco al lodo (y la costra clara en lo que la marea deja al aire)
            const NR = 9 + Math.floor(4 * hz(k, 13));
            for (let i = 0; i < NR; i++) {
              const a = TAU * (i + 0.4 * hz(k * 13 + i, 14)) / NR, hA = 0.55 + 1.3 * hz(k * 13 + i, 15), RG = 1.2 + 1.3 * hz(k * 13 + i, 16);
              const A = at(hA), Gp = E(u + Math.cos(a) * RG, v + Math.sin(a) * RG, hS(u, v) - 0.06), Cq = [A[0] + (Gp[0] - A[0]) * 0.75, A[1] + 0.35 * hA * M, A[2] + (Gp[2] - A[2]) * 0.75];
              let prev = A;
              for (let s = 1; s <= 6; s++) {
                const f = s / 6, g = 1 - f, P = [g * g * A[0] + 2 * g * f * Cq[0] + f * f * Gp[0], g * g * A[1] + 2 * g * f * Cq[1] + f * f * Gp[1], g * g * A[2] + 2 * g * f * Cq[2] + f * f * Gp[2]];
                const baja = P[1] - B[1] < 0.45 * M;
                tubo(solido, prev, P, (0.055 - 0.02 * f) * M, 6, baja ? cCostra.clone().multiplyScalar(0.85 + 0.2 * hz(i, 17)) : cRaiz, (0.055 - 0.02 * f) * M);
                prev = P;
              }
            }
            if (!corte) {
              // raíces que bajan de las ramas (aéreas) y propágulos que cuelgan bajo la copa
              for (let i = 0; i < 3; i++) {
                const a = hz(k * 5 + i, 18) * TAU, d = rr * (0.45 + 0.25 * hz(k * 5 + i, 19)), Tp = [cc[0] + Math.cos(a) * d * M, cc[1] - rr * 0.35 * M, cc[2] + Math.sin(a) * d * M];
                const Gp = [Tp[0] + Math.cos(a) * 0.4 * M, E(u, v, hS(u, v) - 0.05)[1], Tp[2] + Math.sin(a) * 0.4 * M];
                tubo(solido, Tp, Gp, 0.03 * M, 5, cRaiz, 0.04 * M);
              }
              for (let i = 0; i < 12; i++) {
                const a = hz(k * 12 + i, 20) * TAU, d = rr * (0.3 + 0.6 * hz(k * 12 + i, 21)), Tp = [cc[0] + Math.cos(a) * d * M, cc[1] - rr * 0.34 * M, cc[2] + Math.sin(a) * d * M];
                const L = 0.38 + 0.15 * hz(k * 12 + i, 22);
                veg.m0 = 0.9; tubo(veg, Tp, [Tp[0], Tp[1] - L * M, Tp[2]], 0.022 * M, 5, cPropCuelga.clone().multiplyScalar(0.9 + 0.2 * hz(i, 23)), 0.012 * M);
              }
            }
          }
          if (tipo === "negro") {
            // los neumatóforos: lápices cortos que salen del lodo alrededor del tronco
            for (let i = 0; i < 34; i++) {
              const a = hz(k * 34 + i, 24) * TAU, d = 0.5 + 1.8 * Math.sqrt(hz(k * 34 + i, 25)), uu = u + Math.cos(a) * d, vv = v + Math.sin(a) * d;
              const Pb = E(uu, vv, hS(uu, vv) - 0.02), hh = 0.06 + 0.16 * hz(k * 34 + i, 26);
              tubo(solido, Pb, [Pb[0], Pb[1] + hh * M, Pb[2]], 0.016 * M, 4, cRaiz.clone().multiplyScalar(0.9 + 0.25 * hz(i, 27)), 0.01 * M);
            }
          }
          return corte ? { tron, copa, pivote: at(corte), centro: cc, H: H - corte, R, rr } : null;
        };
        // dónde va cada árbol: una rejilla con azar; la zona por lo lejos del agua; huecos en el borde
        const CAIDOS = [];
        {
          const G = 3.3;
          let k = 0;
          for (let u = -84; u <= 84; u += G) for (let v = -10.5; v <= 13.6; v += G) {
            k++;
            const uu = u + (hz(k, 30) - 0.5) * G * 0.9, vv = v + (hz(k, 31) - 0.5) * G * 0.9;
            if (vv > 13.8) continue;
            const vz = vv + 2.5 * (ruido(uu, 0, 9, 32) - 0.5);
            let tipo = vz < -1.8 ? "rojo" : vz < 9 ? (hz(k, 33) < 0.5 ? "blanco" : "negro") : "boton";
            if (tipo === "rojo" && hS(uu, vv) < HW - 0.12 && hz(k, 39) < 0.5) continue;      // muy adentro del agua: menos
            if (tipo === "rojo" && ruido(uu, 0, 13, 34) < 0.3) continue;                    // los huecos del borde
            if (tipo !== "rojo" && hz(k, 35) < 0.18) continue;
            if (Math.abs(uu) < 2.6 && vv > VF - 5) continue;                                  // el paso de la tranquera
            if (enHueco(uu, vv, tipo === "rojo" ? 2.2 : tipo === "boton" ? 0.4 : 0.9)) continue;   // el hueco de la resiembra
            const talado = enClaro(uu, vv);
            if (talado) {
              if (cercaDeManchon(uu, vv, 1.6) || hz(k, 36) < 0.35 || CAIDOS.length >= 36) continue;
              if (Math.abs(uu) < 2.2 && vv > VS) continue;
              const corte = tipo === "rojo" ? 1.95 + 0.2 * hz(k, 37) : tipo === "boton" ? 0.35 + 0.2 * hz(k, 37) : 0.45 + 0.45 * hz(k, 37);
              CAIDOS.push({ u: uu, v: vv, tipo, k, corte });
            } else mangle(uu, vv, tipo, k, null);
          }
        }
        // los talados: tocón en `solido`; tronco y copa en un pivote que cae hacia un lado libre (no sobre la siembra)
        const matCaido = malla.material({}); mats.push(matCaido);
        const mVeg = matVeg(); mats.push(mVeg);
        const caidos = CAIDOS.map((T, j) => {
          const g = mangle(T.u, T.v, T.tipo, T.k, T.corte);
          let mejor = null;
          for (let tr = 0; tr < 10; tr++) {
            const a = hz(T.k * 10 + tr, 40) * TAU, du = Math.cos(a), dv = Math.sin(a), L = g.H;
            let mal = 0;
            for (let s = 0.2; s <= 1.0001; s += 0.2) { const uu = T.u + du * L * s, vv = T.v + dv * L * s; if (cercaDeManchon(uu, vv, 2.2)) mal += 3; if (vv > VF - 1) mal += 2; if (Math.abs(uu) < 2 && vv > VS) mal += 1; }
            if (dv < -0.3) mal += 2;                                     // hacia el agua, mejor no (se lee el claro)
            if (!mejor || mal < mejor.mal) mejor = { mal, du, dv };
            if (mal === 0) break;
          }
          const [fx, fy] = D2(mejor.du, mejor.dv), f3 = [fx, 0, -fy];
          const piv = g.pivote;
          correr(g.tron, 0, piv); correr(g.copa, 0, g.centro);
          const grp = new THREE.Group(); grp.position.set(piv[0], piv[1], piv[2]); scene.add(grp);
          const mT = new THREE.Mesh(malla.geometria(g.tron), matCaido); mT.frustumCulled = false; mT.renderOrder = 3; grp.add(mT);
          const mC = new THREE.Mesh(geoVeg(g.copa), mVeg); mC.frustumCulled = false; mC.renderOrder = 3;
          mC.position.set(g.centro[0] - piv[0], g.centro[1] - piv[1], g.centro[2] - piv[2]); grp.add(mC);
          const eje = new THREE.Vector3(f3[2], 0, -f3[0]).normalize();
          const orden = hz(j, 41);
          return { grp, mT, mC, eje, f3, piv, corte: T.corte, R: g.R, H: g.H, orden, u: T.u, v: T.v, du: mejor.du, dv: mejor.dv };
        });
        caidos.sort((a, b) => a.orden - b.orden);
        caidos.forEach((c0, j) => { c0.a = 0.6 * j / Math.max(1, caidos.length - 1); });

        // ================= la cerca (postes cada 3 m, tres hilos) con la tranquera abierta, y el potrero
        {
          const poste = (u, v, alto, r0, col) => { const P = E(u, v, hS(u, v) - 0.2); tubo(solido, P, [P[0], P[1] + (alto + 0.2) * M, P[2]], r0 * M, 7, col, r0 * 0.85 * M); };
          const hilo = (A, B, y) => {
            const P = E(A[0], A[1], hS(A[0], A[1]) + y), Q = E(B[0], B[1], hS(B[0], B[1]) + y), w = 0.022 * M;
            cara(solido, [[P[0], P[1] - w, P[2]], [Q[0], Q[1] - w, Q[2]], [Q[0], Q[1] + w, Q[2]], [P[0], P[1] + w, P[2]]], cAlambre, null);
          };
          for (const lado of [-1, 1]) {
            let prev = null;
            for (let u = 2.3; u <= 92; u += 3) {
              const uu = lado * u, vv = VF + 0.25 * (hz(Math.round(u * 10) + (lado > 0 ? 0 : 999), 50) - 0.5);
              poste(uu, vv, u < 2.5 ? 1.6 : 1.3 + 0.15 * hz(Math.round(u), 51), u < 2.5 ? 0.1 : 0.065, cPoste.clone().multiplyScalar(0.85 + 0.3 * hz(Math.round(u * 3) + lado, 52)));
              if (prev) for (const y of [0.45, 0.85, 1.2]) hilo(prev, [uu, vv], y);
              prev = [uu, vv];
            }
          }
          // la tranquera abierta hacia el potrero, colgada del poste de la izquierda (palos genéricos)
          const hx = -2.3, L = 3.6;
          for (const y of [0.35, 0.75, 1.15]) tubo(solido, E(hx - 0.15, VF + 0.15, hS(hx, VF) + y), E(hx - 0.15, VF + L, hS(hx, VF + L) + y), 0.045 * M, 6, cPoste);
          tubo(solido, E(hx - 0.15, VF + L, hS(hx, VF + L)), E(hx - 0.15, VF + L, hS(hx, VF + L) + 1.25), 0.05 * M, 6, cPoste);
          tubo(solido, E(hx - 0.15, VF + 0.2, hS(hx, VF) + 0.35), E(hx - 0.15, VF + L, hS(hx, VF + L) + 1.15), 0.04 * M, 6, cPoste);
          // matas del potrero (zacate alto en manchas), que se mecen poco
          for (let i = 0; i < 520; i++) {
            const u = -90 + 180 * hz(i, 60), v = VF + 1.2 + 58 * hz(i, 61);
            if (Math.abs(u) < 3.5 && v < VF + 14) continue;
            const s = 0.25 + 0.45 * hz(i, 62), B = E(u, v, hS(u, v));
            veg.m0 = 0.18; gema(veg, ico, [B[0], B[1] + 0.12 * s * M, B[2]], 0.55 * s * M, 0.35 * s * M, 0.5 * s * M, hz(i, 63) * 3, cPasto.clone().lerp(cPastoSeco, 0.6 * hz(i, 64)).multiplyScalar(0.8 + 0.25 * hz(i, 65)), 0.2, 0.18);
          }
          // árboles de sombra en el potrero
          for (let i = 0; i < 4; i++) {
            const u = [-34, 27, -58, 55][i] + 6 * (hz(i, 66) - 0.5), v = VF + [24, 31, 40, 20][i], B = E(u, v, hS(u, v) - 0.1), H = 5 + 2 * hz(i, 67);
            tubo(solido, B, [B[0], B[1] + H * M, B[2]], 0.3 * M, 12, cTronco, 0.2 * M);
            for (let b = 0; b < 6; b++) {
              const a = hz(i * 6 + b, 68) * TAU, d = b ? 2.4 : 0, Q = [B[0] + Math.cos(a) * d * M, B[1] + (H + 0.6 + 0.8 * hz(i * 6 + b, 69) - (b ? 0.7 : 0)) * M, B[2] + Math.sin(a) * d * M];
              if (b) tubo(solido, [B[0], B[1] + H * 0.7 * M, B[2]], Q, 0.12 * M, 6, cTronco, 0.06 * M);
              veg.m0 = 0.7; gema(veg, ico1, Q, 2.8 * (b ? 0.75 : 1) * M, 1.7 * M, 2.6 * (b ? 0.7 : 1) * M, hz(i * 6 + b, 70) * 3, VERDES.sombra[(i + b) % 2].clone().multiplyScalar(0.88 + 0.2 * hz(i * 6 + b, 71)), 0.12, 0.7);
            }
          }
        }
        // ================= dos casas aisladas al fondo (genéricas: paredes, techo a dos aguas, puerta y ventana)
        if (p.casas !== false) {
          for (let i = 0; i < 2; i++) {
            const uc = i ? 34 : -30, vc = VF + (i ? 50 : 44), la = 7 + 1.5 * hz(i, 80), lb = 5 + hz(i, 81), Hm = 2.6, Ht = 1.4;
            const F = (du, dv, h) => E(uc + du, vc + dv, hS(uc, vc) + h);
            const [x0, y0] = W2(uc, vc), [dxu] = [D2(1, 0)];
            malla.caja(solido, x0, y0, la * M, lb * M, 0, Hm * M, Math.atan2(dxu[1], dxu[0]), cMuro.clone().multiplyScalar(0.9 + 0.15 * hz(i, 82)), { z: hS(uc, vc) * M });
            for (const sg of [1, -1]) {
              const ve = sg * (lb / 2 + 0.5);
              cara(techos, [F(-la / 2 - 0.5, ve, Hm - 0.3), F(la / 2 + 0.5, ve, Hm - 0.3), F(la / 2 + 0.5, 0, Hm + Ht), F(-la / 2 - 0.5, 0, Hm + Ht)], cTecho.clone().multiplyScalar(sg > 0 ? 0.85 : 1.0), null);
            }
            for (const su of [-1, 1]) cara(solido, [F(su * la / 2, -lb / 2, Hm), F(su * la / 2, lb / 2, Hm), F(su * la / 2, 0, Hm + Ht), F(su * la / 2, 0, Hm + Ht)], cMuro, [0, 0, 0].map((_, q) => F(su, 0, 0)[q] - F(0, 0, 0)[q]));
            // la puerta y la ventana en la cara que mira al estero (−v)
            const fr = -lb / 2 - 0.03, nrm = [0, 0, 0].map((_, q) => F(0, -1, 0)[q] - F(0, 0, 0)[q]);
            cara(solido, [F(-0.5, fr, 0.02), F(0.5, fr, 0.02), F(0.5, fr, 2.0), F(-0.5, fr, 2.0)], cHueco, nrm);
            const q0 = focos.pos.length / 3;
            cara(noche ? focos : solido, [F(1.6, fr, 1.0), F(2.6, fr, 1.0), F(2.6, fr, 1.8), F(1.6, fr, 1.8)], noche ? cLuz.clone().multiplyScalar(0.9) : cHueco, nrm);
            if (noche) malla.marcarLuz(focos, q0, 1);
          }
        }

        // ================= lo sembrado: propágulos (un grupo cada uno), sus hojas (ídem) y el lodo removido (uno por manchón)
        // (la misma traza para las dos siembras; `sal` cambia el azar de la segunda y deja la primera como era)
        const armarSembrado = (MANx, sal) => {
        const props = malla.nueva(), hojas = malla.nueva(), marcas = malla.nueva();
        MANx.forEach((m, mi) => {
          // el lodo removido del manchón: un disco irregular, más oscuro
          const q0 = marcas.pos.length / 3, B = E(m.u, m.v, hS(m.u, m.v) + 0.025), NS = 16;
          for (let s = 0; s < NS; s++) {
            const a0 = TAU * s / NS, a1 = TAU * (s + 1) / NS, r0 = 1.15 + 0.25 * hz((mi + sal) * 16 + s, 90), r1 = 1.15 + 0.25 * hz((mi + sal) * 16 + ((s + 1) % NS), 90);
            cara(marcas, [B, [B[0] + Math.cos(a0) * r0 * M, B[1], B[2] + Math.sin(a0) * r0 * M], [B[0] + Math.cos(a1) * r1 * M, B[1], B[2] + Math.sin(a1) * r1 * M], [B[0] + Math.cos(a1) * r1 * M, B[1], B[2] + Math.sin(a1) * r1 * M]], cRemovido.clone().multiplyScalar(0.9 + 0.15 * hz(mi + sal, 91)), UP);
          }
          malla.marcarGrupo(marcas, q0, mi + 1);
          m.ps.forEach((q, k) => {
            const g = 1 + mi * NPR + k, kk = (mi + sal) * 97 + k, L = 0.3 + 0.08 * hz(kk, 92), tl = (hz(kk, 93) - 0.5) * 0.06;
            const P0 = E(q[0], q[1], hS(q[0], q[1]) - 0.12), P1 = E(q[0] + tl, q[1] - tl, hS(q[0], q[1]) + L);
            const a0 = props.pos.length / 3;
            tubo(props, P0, P1, 0.032 * M, 7, cProp.clone().multiplyScalar(0.9 + 0.2 * hz(kk, 94)), 0.022 * M);
            tubo(props, [P1[0], P1[1] - 0.04 * M, P1[2]], [P1[0], P1[1] + 0.05 * M, P1[2]], 0.024 * M, 7, cPropPunta, 0.012 * M);
            malla.marcarGrupo(props, a0, g);
            // las primeras hojas: dos pares en la punta
            const b0 = hojas.pos.length / 3, phi = hz(kk, 95) * TAU;
            for (let h = 0; h < 4; h++) {
              const a = phi + h * Math.PI / 2 + (h > 1 ? 0.4 : 0), dx = Math.cos(a), dz = Math.sin(a), Lh = (h > 1 ? 0.1 : 0.14) * (0.9 + 0.2 * hz(kk * 4 + h, 96)), w = 0.035 * M;
              const T0 = [P1[0], P1[1] + (h > 1 ? 0.05 : 0.02) * M, P1[2]], T1 = [T0[0] + dx * Lh * M, T0[1] + 0.05 * M, T0[2] + dz * Lh * M], nrm = [-dz, 0, dx];
              cara(hojas, [[T0[0] - nrm[0] * w * 0.2, T0[1], T0[2] - nrm[2] * w * 0.2], [T0[0] + nrm[0] * w * 0.2, T0[1], T0[2] + nrm[2] * w * 0.2], [T1[0] + nrm[0] * w, T1[1], T1[2] + nrm[2] * w], [T1[0] - nrm[0] * w, T1[1], T1[2] - nrm[2] * w]], cBrote.clone().multiplyScalar(0.9 + 0.2 * hz(kk, 97)), null);
            }
            malla.marcarGrupo(hojas, b0, g);
          });
        });
        return { props, hojas, marcas };
        };
        const S1 = armarSembrado(MAN, 0), S2 = armarSembrado(MAN2, 5000);
        const NGP = NM * NPR, NGP2 = NM2 * NPR;

        // ================= restos de la tala que flotan junto a la orilla del claro (ramas sueltas)
        const restos = [];
        for (let i = 0; i < 6; i++) {
          const acc = malla.nueva(), L = 1.2 + 1.2 * hz(i, 100), a = hz(i, 101) * TAU;
          tubo(acc, [-L / 2 * M, 0, 0], [L / 2 * M, 0, 0], 0.06 * M, 6, cTronco, 0.04 * M);
          for (let b = 0; b < 3; b++) { const s = (b - 1) * L * 0.3, dz = (hz(i * 3 + b, 102) - 0.5) * 0.8; tubo(acc, [s * M, 0, 0], [(s + 0.35) * M, 0.06 * M, dz * M], 0.025 * M, 5, cTronco, 0.015 * M); gema(acc, ico, [(s + 0.35) * M, 0.08 * M, dz * M], 0.3 * M, 0.12 * M, 0.25 * M, a, VERDES.rojo[b % 2].clone().multiplyScalar(0.8), 0.2); }
          const mat = malla.material({}); mats.push(mat);
          const mesh = new THREE.Mesh(malla.geometria(acc), mat); mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.visible = false; scene.add(mesh);
          const u0 = (hz(i, 103) - 0.5) * 2 * (CL + 2), v0 = -8.5 - 6 * hz(i, 104);
          restos.push({ mesh, u0, v0, a, va: (hz(i, 105) - 0.5) * 0.05, deriva: (hz(i, 106) - 0.5) * 0.08, cual: Math.floor(hz(i, 107) * Math.max(1, caidos.length)) });
        }

        // ================= las mallas
        const matSuelo = poner(suelo, { desfase: 2, textura: 0.45 }, 2);
        poner(solido, {}, 3); poner(techos, {}, 3);
        if (focos.idx.length) { const m = malla.material({ desfase: 3, luz: true }); mats.push(m); malla.poner(focos, m, 4); m.uniforms.uBrillo.value = 1.6; }
        const mAgua = matAgua(); mats.push(mAgua);
        const meshAgua = new THREE.Mesh(malla.geometria(agua), mAgua); meshAgua.frustumCulled = false; meshAgua.renderOrder = 2; scene.add(meshAgua);
        const ponerSembrado = (S, ngp, nm) => {
          const matProp = malla.material({ grupos: ngp }); mats.push(matProp); malla.poner(S.props, matProp, 4);
          const matHoja = malla.material({ grupos: ngp }); mats.push(matHoja); malla.poner(S.hojas, matHoja, 4);
          const matMarca = malla.material({ grupos: nm, desfase: 3 }); mats.push(matMarca); malla.poner(S.marcas, matMarca, 3);
          for (let g = 1; g <= ngp; g++) { malla.hundir(matProp, g, 3 * M); malla.hundir(matHoja, g, 3 * M); }
          for (let g = 1; g <= nm; g++) malla.hundir(matMarca, g, 0.4 * M);
          return { matProp, matHoja, matMarca };
        };
        const { matProp, matHoja, matMarca } = ponerSembrado(S1, NGP, NM);
        const R2 = ponerSembrado(S2, NGP2, NM2);
        { const m = new THREE.Mesh(geoVeg(veg), mVeg); m.frustumCulled = false; m.renderOrder = 3; scene.add(m); }
        const salpica = MAQ.PARTICULAS ? MAQ.PARTICULAS.nube(ctx, Math.max(1, caidos.length) * 10, "salpica") : null;

        // ================= la gente (personaje campesino; `personajes: false` = persona) y el ganado (objeto vaca)
        const NP = clamp(p.gente | 0, 0, 6), NS = Math.min(NP, NM);
        const AN = MAQ.ANIMAR;
        const esc = (i, n) => (AN && AN.escalonar ? AN.escalonar(i, Math.max(1, n), { cada: 0.05, tope: 0.18 }) : 0.05 * i);
        const curP = [], curV = [];
        const tipoP = p.personajes !== false ? "campesino" : "persona";
        const opP = { tamano: K, orden: 6, semilla: (p.semilla * 13 + np * 7) % 991, pieza: p.id, pose: (j) => (curP[j] ? curP[j].pose : "de_pie") };
        const flP = NP ? (MAQ.GENTE ? MAQ.GENTE.flota(ctx, () => tipoP, NP, opP) : ctx.flota(tipoP, NP, opP)) : null;
        const ASIG = []; for (let i = 0; i < NS; i++) { ASIG.push([]); } for (let j = 0; j < NM; j++) if (NS) ASIG[j % NS].push(j);
        const RUTA_IDA = [], RUTA_VUELTA = [];
        for (let i = 0; i < NS; i++) {
          const W = [W0[0] + ESPERA[i][0], W0[1] + ESPERA[i][1]], m0 = MAN[ASIG[i][0]], mL = MAN[ASIG[i][ASIG[i].length - 1]];
          RUTA_IDA.push(polil([W, [1.1 + 0.3 * i, VF + 1.6], [0.6 + 0.2 * i, VF - 1.8], m0.arrod[0]]));
          RUTA_VUELTA.push(polil([mL.arrod[NPR - 1], [0.6 + 0.2 * i, VF - 1.8], [1.1 + 0.3 * i, VF + 1.6], W]));
        }
        const dMaxP = NS > 1 ? esc(NS - 1, NS) : 0, A_ = 0.14, B_ = 0.12, CAM = 0.16;
        // la persona i con la fase «sembrar» ks → {u, v, du, dv, pose, vel} y, para lo sembrado, plant[m][k] (0–1)
        const persona = (i, ks, plant) => {
          const W = [W0[0] + ESPERA[i % ESPERA.length][0], W0[1] + ESPERA[i % ESPERA.length][1]];
          const quieto = { u: W[0], v: W[1], du: -0.3 + 0.2 * ((i % 3) - 1), dv: -1, pose: POSE_ESPERA[i % POSE_ESPERA.length], vel: 0 };
          if (i >= NS) return quieto;
          const L = ASIG[i], sl = clamp((ks - esc(i, NS)) / Math.max(0.2, 1 - dMaxP), 0, 1);
          const marcar = (hasta, kk, ins) => L.forEach((m, li) => { for (let k = 0; k < NPR; k++) plant[m][k] = li < hasta ? 1 : li > hasta ? 0 : k < kk ? 1 : k === kk ? ins : 0; });
          if (sl <= 0) { marcar(-1, 0, 0); return quieto; }
          if (sl < A_) { marcar(-1, 0, 0); const R = RUTA_IDA[i], q = enPol(R, R.L * lisa(0, 1, sl / A_)); return { u: q[0], v: q[1], du: q[2], dv: q[3], pose: "caminar", vel: 1.1 }; }
          if (sl > 1 - B_) { marcar(L.length, 0, 0); const R = RUTA_VUELTA[i], f = (sl - 1 + B_) / B_, q = enPol(R, R.L * lisa(0, 1, f)); return f >= 1 ? quieto : { u: q[0], v: q[1], du: q[2], dv: q[3], pose: "caminar", vel: 1.1 }; }
          const x = (sl - A_) / (1 - A_ - B_) * L.length, li = Math.min(L.length - 1, Math.floor(x)), fr = x - li, m = MAN[L[li]];
          if (li > 0 && fr < CAM) {      // de un manchón al siguiente
            marcar(li, 0, 0);
            const a = MAN[L[li - 1]].arrod[NPR - 1], b = m.arrod[0], s = lisa(0, 1, fr / CAM), du = b[0] - a[0], dv = b[1] - a[1], l = Math.hypot(du, dv) || 1;
            return { u: a[0] + du * s, v: a[1] + dv * s, du: du / l, dv: dv / l, pose: "caminar", vel: 1.0 };
          }
          const pf = li > 0 ? (fr - CAM) / (1 - CAM) : fr, y = pf * NPR, kk = Math.min(NPR - 1, Math.floor(y)), g = y - kk;
          const ins = lisa(0.3, 0.85, g);
          marcar(li, kk, ins);
          const a = m.arrod[Math.max(0, kk - 1)], b = m.arrod[kk], s = kk ? lisa(0, 0.3, g) : 1;
          return { u: a[0] + (b[0] - a[0]) * s, v: a[1] + (b[1] - a[1]) * s, du: m.fu, dv: m.fv, pose: { nombre: "cuclillas", alto: 0.12 }, vel: 0 };
        };
        // el ganado: pasta en el potrero; con «comer» entra por la tranquera y recorre sus manchones comiendo
        const NG = MAQ.OBJETOS.vaca ? clamp(p.ganado | 0, 0, 8) : 0;
        const flV = NG ? ctx.flota("vaca", NG, { tamano: K, orden: 5, semilla: (p.semilla * 17 + np * 3) % 991, pieza: p.id, pose: (j) => (curV[j] ? curV[j].pose : "comer") }) : null;
        const PAST = [], ASV = [], RUTA_V = [];
        for (let i = 0; i < NG; i++) {
          const u = NG > 1 ? -15 + 30 * i / (NG - 1) + 3 * (hz(i, 110) - 0.5) : 4, v = VF + 8 + 9 * hz(i, 111);
          PAST.push({ u, v, a: Math.atan2(-1, (hz(i, 112) - 0.5) * 3) + (hz(i, 113) - 0.5) * 1.2 });
          const L = []; if (NG <= NM) { for (let j = 0; j < NM; j++) if (j % NG === i) L.push(j); } else L.push(i % NM);
          ASV.push(L);
          const m0 = MAN[L[0]], lado = NG > NM && i >= NM ? 1.3 : 0;
          RUTA_V.push(polil([[u, v], [PUERTA2[0] + 0.3 * (i % 2), PUERTA2[1]], [PUERTA[0], PUERTA[1]], [m0.u - m0.fu * 1.8 + m0.su * lado, m0.v - m0.fv * 1.8 + m0.sv * lado]]));
        }
        const dMaxV = NG > 1 ? esc(NG - 1, NG) * 1.4 : 0, AV = 0.24, CAMV = 0.25;
        const vaca = (i, kc, comido) => {
          const P0 = PAST[i], sl = clamp((kc - esc(i, NG) * 1.4) / Math.max(0.2, 1 - dMaxV), 0, 1), L = ASV[i], lado = NG > NM && i >= NM ? 1.3 : 0;
          const gira = P0.a + 0.25 * Math.sin(0.0 + i * 1.7);
          if (sl <= 0) return { u: P0.u, v: P0.v, du: Math.cos(gira), dv: Math.sin(gira), pose: "comer", vel: 0 };
          const R = RUTA_V[i];
          if (sl < AV) { const q = enPol(R, R.L * lisa(0, 1, sl / AV)); return { u: q[0], v: q[1], du: q[2], dv: q[3], pose: "caminar", vel: 1.0 }; }
          const x = (sl - AV) / (1 - AV) * L.length, li = Math.min(L.length - 1, Math.floor(x)), fr = x >= L.length ? 1 : x - li, m = MAN[L[li]];
          L.forEach((j, lj) => { if (lj < li) comido[j] = 1; });
          const ini = [m.u - m.fu * 1.8 + m.su * (0.35 + lado), m.v - m.fv * 1.8 + m.sv * (0.35 + lado)], fin = [m.u - m.fu * 0.7 - m.su * (0.35 - lado), m.v - m.fv * 0.7 - m.sv * (0.35 - lado)];
          if (li > 0 && fr < CAMV) {
            const a = (() => { const n = MAN[L[li - 1]]; return [n.u - n.fu * 0.7 - n.su * (0.35 - lado), n.v - n.fv * 0.7 - n.sv * (0.35 - lado)]; })();
            const s = lisa(0, 1, fr / CAMV), du = ini[0] - a[0], dv = ini[1] - a[1], l = Math.hypot(du, dv) || 1;
            return { u: a[0] + du * s, v: a[1] + dv * s, du: du / l, dv: dv / l, pose: "caminar", vel: 0.8 };
          }
          const e = li > 0 ? (fr - CAMV) / (1 - CAMV) : fr;
          comido[L[li]] = Math.max(comido[L[li]], cl01(e * 1.15));
          const s = lisa(0, 1, e);
          return { u: ini[0] + (fin[0] - ini[0]) * s, v: ini[1] + (fin[1] - ini[1]) * s, du: m.fu + 0.25 * m.su * Math.sin(e * 6), dv: m.fv + 0.25 * m.sv * Math.sin(e * 6), pose: e < 0.04 ? "caminar" : "comer", vel: e < 0.04 ? 0.5 : 0 };
        };

        // la resiembra: otros vecinos (los mismos `gente`, hasta un sembrador por manchón) que no se ven antes de su fase;
        // con «resembrar» salen del bosque detrás del hueco, siembran sus manchones en cuclillas y se quedan de pie al final
        const NS2 = Math.min(NP, NM2), curP2 = [];
        const opP2 = Object.assign({}, opP, { semilla: (p.semilla * 29 + np * 11 + 5) % 991, pose: (j) => (curP2[j] ? curP2[j].pose : "de_pie") });
        const flP2 = NS2 ? (MAQ.GENTE ? MAQ.GENTE.flota(ctx, () => tipoP, NS2, opP2) : ctx.flota(tipoP, NS2, opP2)) : null;
        const ASIG2 = []; for (let i = 0; i < NS2; i++) ASIG2.push([]); for (let j = 0; j < NM2; j++) if (NS2) ASIG2[j % NS2].push(j);
        const SAL2 = [], RUTA2 = [];
        for (let i = 0; i < NS2; i++) {
          const S0 = [ENTRA2[0] + (i - (NS2 - 1) / 2) * 1.8 + 0.6 * (hz(i, 130) - 0.5), ENTRA2[1] + 0.8 * hz(i, 131)];
          SAL2.push(S0);
          const m0 = MAN2[ASIG2[i][0]];
          RUTA2.push(polil([S0, [m0.arrod[0][0] * 0.4 + S0[0] * 0.6, VR + 4.2], m0.arrod[0]]));
        }
        const dMax2 = NS2 > 1 ? esc(NS2 - 1, NS2) : 0, A2 = 0.2, B2 = 0.1;
        const persona2 = (i, kr, plant) => {
          const L = ASIG2[i], sl = clamp((kr - esc(i, NS2)) / Math.max(0.2, 1 - dMax2), 0, 1);
          const marcar = (hasta, kk, ins) => L.forEach((m, li) => { for (let k = 0; k < NPR; k++) plant[m][k] = li < hasta ? 1 : li > hasta ? 0 : k < kk ? 1 : k === kk ? ins : 0; });
          if (sl <= 0) { marcar(-1, 0, 0); const S0 = SAL2[i]; return { u: S0[0], v: S0[1], du: 0, dv: -1, pose: "de_pie", vel: 0, k: 0 }; }
          if (sl < A2) { marcar(-1, 0, 0); const R = RUTA2[i], f = sl / A2, q = enPol(R, R.L * lisa(0, 1, f)); return { u: q[0], v: q[1], du: q[2], dv: q[3], pose: "caminar", vel: 1.0, k: lisa(0, 0.18, f) }; }
          if (sl > 1 - B2) {             // terminan: se paran junto a su último manchón, mirando lo sembrado
            marcar(L.length, 0, 0);
            const m = MAN2[L[L.length - 1]], a = m.arrod[NPR - 1];
            return { u: a[0] - m.fu * 0.5, v: a[1] - m.fv * 0.5, du: m.fu, dv: m.fv, pose: i % 2 ? { nombre: "hablar" } : "de_pie", vel: 0, k: 1 };
          }
          const x = (sl - A2) / (1 - A2 - B2) * L.length, li = Math.min(L.length - 1, Math.floor(x)), fr = x - li, m = MAN2[L[li]];
          if (li > 0 && fr < CAM) {
            marcar(li, 0, 0);
            const a = MAN2[L[li - 1]].arrod[NPR - 1], b = m.arrod[0], s = lisa(0, 1, fr / CAM), du = b[0] - a[0], dv = b[1] - a[1], l = Math.hypot(du, dv) || 1;
            return { u: a[0] + du * s, v: a[1] + dv * s, du: du / l, dv: dv / l, pose: "caminar", vel: 1.0, k: 1 };
          }
          const pf = li > 0 ? (fr - CAM) / (1 - CAM) : fr, y = pf * NPR, kk = Math.min(NPR - 1, Math.floor(y)), g = y - kk;
          marcar(li, kk, lisa(0.3, 0.85, g));
          const a = m.arrod[Math.max(0, kk - 1)], b = m.arrod[kk], s = kk ? lisa(0, 0.3, g) : 1;
          return { u: a[0] + (b[0] - a[0]) * s, v: a[1] + (b[1] - a[1]) * s, du: m.fu, dv: m.fv, pose: { nombre: "cuclillas", alto: 0.12 }, vel: 0, k: 1 };
        };

        // ---- las fases: la fase manda (un evento la escribe); si no, su parámetro y su `desde`
        const fasePar = (nombre, fija, desde, dur) => (t) => {
          if (ctx.faseEscrita && ctx.faseEscrita(p.id, nombre)) return clamp(+ctx.fase(p.id, nombre) || 0, 0, 1);
          const f = ctx.fase ? +ctx.fase(p.id, nombre) || 0 : 0;
          if (f > 0) return clamp(f, 0, 1);
          const d = desde === null || desde === undefined ? null : +desde;
          return d !== null ? Math.max(clamp(+fija || 0, 0, 1), cl01((t - d) / Math.max(0.3, +dur || 1))) : clamp(+fija || 0, 0, 1);
        };
        const talar = fasePar("talar", p.talar, p.talar_desde, p.talar_s), sembrar = fasePar("sembrar", p.sembrar, p.sembrar_desde, p.sembrar_s), comer = fasePar("comer", p.comer, p.comer_desde, p.comer_s);
        const resembrar = fasePar("resembrar", p.resembrar, p.resembrar_desde, p.resembrar_s);
        const st = { id: p.id, p, M, K, W2, D2, E, hS, HW, mats, mVeg, mAgua, meshAgua, caidos, restos, salpica, matProp, matHoja, matMarca, NGP, NM, NPR, MAN,
          flP, NP, NS, persona, curP, flV, NG, vaca, curV, talar, sembrar, comer, talar_s: Math.max(0.5, +p.talar_s || 6), AN,
          resembrar, MAN2, NM2, R2, flP2, NS2, persona2, curP2 };
        st.manchonesXY = MAN.map((m) => W2(m.u, m.v));
        st.resiembraXY = MAN2.map((m) => W2(m.u, m.v));
        MAQ.MANGLARTALA.piezas[p.id] = st;
        return st;
      });
    },
    en(t, lista, ctx) {
      const { clamp, malla } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo && !(m.uniforms.uBrillo.value > 1.5)) m.uniforms.uBrillo.value = 1 + 0.2 * kb;
        if (s.mVeg.uniforms.uT) s.mVeg.uniforms.uT.value = t;
        s.mVeg.uniforms.uMece.value = 0.22 * s.M;
        s.meshAgua.position.y = 0.02 * s.M * Math.sin(TAU * t / 40);         // la marea: se mueve poco y sin cota
        const kt = s.talar(t), ks = s.sembrar(t), kc = s.comer(t);
        // ---- la tala: cada árbol cae en su ventana (rebota al golpear), se desliza del tocón y su copa se retira
        if (s.salpica) s.salpica.limpiar();
        const W = 0.18, resta = 0.06, imp = 1 / (1 + 2 * Math.sqrt(resta) + 2 * resta);
        for (const c0 of s.caidos) {
          const u = cl01((kt - c0.a) / W);
          const th = (Math.PI / 2 - 0.04) * (s.AN && s.AN.rebote ? s.AN.rebote(u, 2, resta) : u * u);
          c0.grp.quaternion.setFromAxisAngle(c0.eje, th);
          const baja = (c0.corte - c0.R) * s.M * lisa(imp * 0.6, imp, u), corre = 0.5 * s.M * lisa(imp * 0.4, 1, u);
          c0.grp.position.set(c0.piv[0] + c0.f3[0] * corre, c0.piv[1] - baja, c0.piv[2] + c0.f3[2] * corre);
          const kc0 = 1 - lisa(c0.a + 0.22, c0.a + 0.36, kt);
          c0.mC.scale.setScalar(Math.max(0.001, kc0)); c0.mC.visible = kc0 > 0.01;
          if (s.salpica && u > 0) {
            const tr = (u - imp) * W * s.talar_s;
            if (tr >= 0 && tr < 1.4) {
              const [x, y] = s.W2(c0.u + c0.du * c0.H * 0.8, c0.v + c0.dv * c0.H * 0.8);
              s.salpica.rafaga(tr, { x, y, lev: 0.1, radio_m: 1.2 * s.K, alto_m: 0.9 * s.K, dur: 1.4, cuantas: 10, semilla: 7 + c0.orden * 100, k: 0.8 });
            }
          }
        }
        if (s.salpica) s.salpica.listo();
        // los restos que flotan: aparecen cuando cae su árbol; se mecen y van a la deriva despacio
        for (const r0 of s.restos) {
          const c0 = s.caidos[r0.cual], k = c0 ? lisa(c0.a + 0.15, c0.a + 0.3, kt) : 0;
          r0.mesh.visible = k > 0.01;
          if (!r0.mesh.visible) continue;
          const u = r0.u0 + r0.deriva * t, v = r0.v0 - 0.6 * (1 - k), P = s.E(u, v, s.HW + 0.02 + 0.015 * Math.sin(t * 1.2 + r0.a * 3));
          r0.mesh.position.set(P[0], P[1] + s.meshAgua.position.y, P[2]);
          r0.mesh.rotation.set(0.05 * Math.sin(t * 0.9 + r0.a), r0.a + r0.va * t, 0.04 * Math.sin(t * 1.1 + r0.a * 2));
          r0.mesh.scale.setScalar(Math.max(0.001, k));
        }
        // ---- la siembra: la gente y lo sembrado
        const plant = s.MAN.map(() => new Array(s.NPR).fill(0));
        if (!s.NS) s.MAN.forEach((m, mi) => { for (let k = 0; k < s.NPR; k++) plant[mi][k] = lisa(0, 1, (ks * s.NM * s.NPR - mi * s.NPR - k)); });
        if (s.flP) {
          for (let i = 0; i < s.NP; i++) {
            const q = s.persona(i, ks, plant); s.curP[i] = q;
            const [x, y] = s.W2(q.u, q.v), [dx, dy] = s.D2(q.du, q.dv);
            s.flP.poner(i, x, y, dx, dy, 1, 0, q.vel, { z: s.E(q.u, q.v, s.hS(q.u, q.v) + 0.01)[1] });
          }
          s.flP.listo();
        }
        // ---- el ganado
        const comido = new Array(s.NM).fill(0);
        if (s.flV) {
          for (let i = 0; i < s.NG; i++) {
            const q = s.vaca(i, kc, comido); s.curV[i] = q;
            const [x, y] = s.W2(q.u, q.v), [dx, dy] = s.D2(q.du, q.dv);
            s.flV.poner(i, x, y, dx, dy, 1, 0, q.vel, { z: s.E(q.u, q.v, s.hS(q.u, q.v) + 0.01)[1] });
          }
          s.flV.listo();
        } else for (let j = 0; j < s.NM; j++) comido[j] = lisa(j / s.NM, (j + 1) / s.NM, kc);
        // ---- propágulos, hojas y lodo removido: hundidos hasta que se siembran; las hojas al final; lo comido se hunde
        const hoja = lisa(0.86, 0.99, ks);
        s.MAN.forEach((m, mi) => {
          let alguno = 0;
          for (let k = 0; k < s.NPR; k++) {
            const g = 1 + mi * s.NPR + k, pl = plant[mi][k], ce = lisa((k + 0.2) / s.NPR, (k + 1) / s.NPR, comido[mi]);
            alguno = Math.max(alguno, pl);
            const hP = pl <= 0.001 ? 3 : -0.3 * (1 - pl) + 0.24 * ce;
            malla.hundir(s.matProp, g, hP * s.M);
            const e = hoja * (pl >= 0.999 ? 1 : 0) * (1 - lisa(0, 0.5, ce));
            malla.hundir(s.matHoja, g, (e <= 0.01 ? 3 : 0.1 * (1 - e)) * s.M);
          }
          malla.hundir(s.matMarca, mi + 1, (alguno > 0 ? 0.4 * (1 - lisa(0, 0.3, alguno)) : 0.4) * s.M);
        });
        // ---- la resiembra (otra zona, donde el ganado no llega): sus vecinos, sus propágulos y sus hojas; nada se come
        const kr = s.resembrar(t), plant2 = s.MAN2.map(() => new Array(s.NPR).fill(0));
        if (!s.NS2) s.MAN2.forEach((m, mi) => { for (let k = 0; k < s.NPR; k++) plant2[mi][k] = lisa(0, 1, (kr * 0.9 * s.NM2 * s.NPR - mi * s.NPR - k)); });
        if (s.flP2) {
          for (let i = 0; i < s.NS2; i++) {
            const q = s.persona2(i, kr, plant2); s.curP2[i] = q;
            const [x, y] = s.W2(q.u, q.v), [dx, dy] = s.D2(q.du, q.dv);
            s.flP2.poner(i, x, y, dx, dy, q.k, 0, q.vel, { z: s.E(q.u, q.v, s.hS(q.u, q.v) + 0.01)[1] });
          }
          s.flP2.listo();
        }
        const hoja2 = lisa(0.8, 0.97, kr);
        s.MAN2.forEach((m, mi) => {
          let alguno = 0;
          for (let k = 0; k < s.NPR; k++) {
            const g = 1 + mi * s.NPR + k, pl = plant2[mi][k];
            alguno = Math.max(alguno, pl);
            malla.hundir(s.R2.matProp, g, (pl <= 0.001 ? 3 : -0.3 * (1 - pl)) * s.M);
            const e = hoja2 * (pl >= 0.999 ? 1 : 0);
            malla.hundir(s.R2.matHoja, g, (e <= 0.01 ? 3 : 0.1 * (1 - e)) * s.M);
          }
          malla.hundir(s.R2.matMarca, mi + 1, (alguno > 0 ? 0.4 * (1 - lisa(0, 0.3, alguno)) : 0.4) * s.M);
        });
        s.estado = { talar: kt, sembrar: ks, comer: kc, comido: comido.slice(), resembrar: kr };
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
