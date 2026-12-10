// Pieza «oficinaplanos» (ficha: oficinaplanos.json; reglas: scripts/maqueta_tipos/oficinaplanos.py): una oficina de
// planificación GENÉRICA de mediados del siglo XX, abierta como maqueta (sin techo, muros laterales bajos en corte),
// centrada en `lugar` y orientada por `rumbo` (u: del muro del fondo hacia el frente abierto; v: a su izquierda). Todo en
// METROS locales (u, v) × `tamano`. No es ninguna oficina real: los muebles, la gente y la ciudad del fondo son genéricos.
// El lugar: piso de losetas en damero; al fondo, un muro en dos tonos con dos VENTANALES de marco de acero y, al centro, un
// CORCHO enmarcado donde termina colgado el plano; los lados en corte. Al centro, la MESA GRANDE con el PLANO de una ciudad
// genérica (un shader propio: damero, dos avenidas, orilla, marco y cajetín vacío) y dos lámparas de brazo; a los lados, las
// MESAS DE DIBUJO inclinadas (hoja trazada, regla T, escuadra, lámpara, banco) con sus dibujantes; el ARCHIVERO de planos con
// su cesto de rollos, el ESCRITORIO con la máquina de escribir, el archivo metálico, el perchero y las plantas. Detrás del
// muro, la CIUDAD: acera con árboles y faroles, la calle y dos filas de edificios de azotea plana.
// FASES (ctx.fase(id, …), 0–1; la fase manda; sin evento, su parámetro; con un evento `fase` de ese nombre, 0 antes de él):
//   «desenrollar»: el rollo avanza sobre la mesa destapando el plano y el jefe camina del ventanal a la mesa.
//   «espiral»: la tinta sale del centro del plano y gira contra las agujas del reloj; detrás de la punta, cada sector que la
//   espiral cierra se tiñe en el acento, uno tras otro (idealizada: ningún sector es una zona con número).
//   «colgar»: los dos ayudantes levantan el plano, lo llevan al muro, lo suben y lo clavan en el corcho.
// Lo que se mueve solo (función pura de t): los dibujantes trazan, su regla T y su escuadra cambian de sitio cada pocos
// segundos; los ayudantes alisan el plano; gente que pasa por las aceras. De noche (ES.noche) se encienden las lámparas, las
// hojas y el plano bajo ellas y las ventanas de la ciudad. Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin); sin texto ni
// números en el 3D. Publica MAQ.OFICINAPLANOS.piezas[id] = {W2, E, estado()} (las fases de este cuadro y dónde va el plano).
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const BASE = 0.10, ACERA = 0.06;
  const U0 = -5.2, U1 = 5.2, VH = 7.5, WT = 0.25, HW = 3.4, HL = 1.05;   // el muro del fondo, el frente, la media anchura
  const VS = 2.75, VW = 7.15, HV0 = 0.95, HV1 = 3.0;                    // el muro macizo (|v| < VS), los ventanales, alféizar y dintel
  const UT = -0.2, HT = 0.9, TL = 2.6, TA = 1.8;                        // la mesa grande: centro, alto, largo (v) y fondo (u)
  const PW = 2.2, PD = 1.5;                                             // el plano: ancho (v) y fondo (u)
  const UE = -5.15, HE0 = 1.15, HE1 = 2.6;                              // el borde del plano contra el muro: de dónde sube y hasta dónde
  const JW = [-4.5, 3.0], JT = [-1.52, 0.55], JA = [-1.25, 2.6];        // el jefe: en el ventanal, frente al plano, a un lado
  const PG = 1.08;                                                      // la gente, un poco más grande para leerse
  const ALFA = 17 * Math.PI / 180;                                      // la inclinación de los tableros
  const SLOTS = [[0.3, -3.7], [0.3, 3.7], [-2.6, -3.7], [-2.6, 3.7], [3.05, -3.7], [3.05, 3.7], [0.3, -5.95], [0.3, 5.95]];
  // la espiral del plano (metros del plano): r = R0 + B·θ, 3¼ vueltas; los sectores van por largo de arco (LS)
  const R0 = 0.014, TMAX = 6.5 * Math.PI, BSP = (0.655 - R0) / TMAX, LS = 0.27;
  const s3 = (x) => { const v = Math.max(0, Math.min(1, x)); return v * v * (3 - 2 * v); };
  const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

  // EL PLANO: papel, ciudad genérica, la espiral que se dibuja hasta uTip y los sectores que se tiñen detrás de la punta
  const VERT_PLANO = "uniform vec2 uTam; varying vec3 vPos; varying vec2 vQ; void main(){ vQ = (uv - 0.5) * uTam; vec4 w = modelMatrix * vec4(position, 1.0); vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }";
  const FRAG_PLANO = `
    uniform vec3 cPapel, cManz, cLinea, cTinta, cZ0, cZ1, cZ2, cZ3, cPunta, cDorso;
    uniform float uDes, uTip, uPunta, uL, uEmit, uBrillo;
    uniform vec2 uTam;
    varying vec3 vPos; varying vec2 vQ;
    const float R0 = ${R0.toFixed(4)}, BB = ${BSP.toFixed(6)}, TMAX = ${TMAX.toFixed(4)}, LS = ${LS.toFixed(3)}, TH0 = 1.5708, T2 = 6.283185;
    float px;
    float cov(float d, float w){ return 1.0 - smoothstep(w - px, w + px, d); }
    float sarc(float th){ return R0 * th + 0.5 * BB * th * th; }
    float tharc(float s){ return (-R0 + sqrt(R0 * R0 + 2.0 * BB * max(s, 0.0))) / BB; }
    void main(){
      vec2 q = vQ;
      px = max(length(fwidth(q)) * 0.75, 1e-5);
      float fr = (q.y + 0.5 * uTam.y) / uTam.y;
      if (fr > uDes + 1e-4) discard;
      if (!gl_FrontFacing) { vec3 cb = cDorso * uL * uBrillo; gl_FragColor = vec4(salida(niebla(cb, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); return; }
      vec3 c = cPapel * (0.97 + 0.05 * ruido2(q * 38.0));
      // la ciudad genérica: una mancha de borde irregular con su damero y dos avenidas
      float e = length(q / vec2(0.99, 0.64)) + 0.06 * (ruido2(q * 6.0 + 3.0) - 0.5);
      float city = 1.0 - smoothstep(0.95, 0.99, e);
      vec2 gf = abs(fract(q / 0.085 + 0.5) - 0.5) * 0.085;
      float dg = min(gf.x, gf.y);
      float av1 = abs(dot(q - vec2(-0.12, 0.05), vec2(0.5, -0.866)));
      float av2 = abs(dot(q - vec2(0.18, -0.12), vec2(0.342, -0.94)));
      float vias = max(cov(dg, 0.0065), max(cov(av1, 0.009), cov(av2, 0.009)));
      c = mix(c, cManz, city * (1.0 - vias) * 0.6);
      c = mix(c, cLinea, city * cov(abs(dg - 0.0065), 0.0011) * 0.45);
      c = mix(c, cLinea, city * max(cov(abs(av1 - 0.009), 0.0012), cov(abs(av2 - 0.009), 0.0012)) * 0.5);
      c = mix(c, cLinea, cov(abs(e - 0.97), 0.0016) * 0.55);
      // un barranco afuera de la mancha: dos líneas que serpentean
      float bq = q.y - (0.6 + 0.035 * sin(q.x * 9.0) + 0.02 * sin(q.x * 23.0 + 1.0));
      c = mix(c, cLinea, (1.0 - city) * max(cov(abs(bq), 0.0013), cov(abs(bq - 0.03), 0.0011)) * 0.45);
      // los sectores: el punto cae entre la vuelta thp y la siguiente (thp + 2π); se tiñe cuando la punta ya pasó la de afuera
      float r = length(q);
      float phi = mod(atan(q.y, q.x) - TH0, T2);
      float nv = floor((r - R0) / (T2 * BB) - phi / T2);
      float thp = phi + T2 * nv;
      float rin = R0 + BB * thp, rout = rin + T2 * BB;
      if (uTip > 0.0) {
        float pas = uTip - max(thp + T2, 0.0);
        float wipe = clamp(pas / 0.3, 0.0, 1.0);
        vec3 cz = cZ0; float done = clamp((uTip - T2) / 0.5, 0.0, 1.0), borde = 0.0;
        if (thp >= 0.0) {
          float sk = sarc(thp) / LS, k = floor(sk), m = mod(k, 3.0);
          cz = m < 0.5 ? cZ1 : (m < 1.5 ? cZ2 : cZ3);
          done = clamp((uTip - tharc((k + 1.0) * LS) - T2) / 0.45, 0.0, 1.0);
          float thk = tharc(floor(sk + 0.5) * LS);
          borde = cov(r * abs(thp - thk), 0.0022) * wipe * step(0.5, floor(sk + 0.5));
        }
        c = mix(c, cz, wipe * (0.3 + 0.38 * done));
        c = mix(c, cTinta, borde * 0.55);
        // la tinta: la vuelta de adentro (si ya pasó la punta) y la de afuera
        float tin = 0.0;
        if (thp >= 0.0 && thp <= uTip) tin = max(tin, cov(r - rin, 0.0058));
        if (thp + T2 <= uTip) tin = max(tin, cov(rout - r, 0.0058));
        tin = max(tin, cov(r, 0.011));
        c = mix(c, cTinta, tin);
        // la punta que dibuja
        float tt = min(uTip, TMAX), rt = R0 + BB * tt;
        vec2 pt = rt * vec2(cos(tt + TH0), sin(tt + TH0));
        float h = uPunta * exp(-dot(q - pt, q - pt) / (0.022 * 0.022));
        c = mix(c, cPunta, h * 0.85);
      }
      // el marco y el cajetín (vacío: sin texto)
      vec2 hb = 0.5 * uTam - abs(q);
      c = mix(c, cLinea, cov(abs(min(hb.x, hb.y) - 0.035), 0.0016) * 0.8);
      vec2 cq = q - vec2(0.5 * uTam.x - 0.035 - 0.19, -0.5 * uTam.y + 0.035 + 0.075);
      vec2 ca = abs(cq) - vec2(0.19, 0.075);
      float caj = max(cov(abs(max(ca.x, ca.y)), 0.0013) * step(max(ca.x, ca.y), 0.002), cov(abs(cq.y), 0.0011) * step(ca.x, 0.0));
      c = mix(c, cLinea, caj * 0.7);
      vec3 o = niebla(c * uL * uBrillo, vPos, gl_FragCoord.xy) + c * uEmit;
      gl_FragColor = vec4(salida(o, gl_FragCoord.xy), 1.0);
    }`;

  MAQ.OFICINAPLANOS = MAQ.OFICINAPLANOS || { piezas: {} };
  MAQ.PIEZAS.oficinaplanos = {
    orden: 8,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      const ico1 = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      const c = new THREE.Color();
      // ---- los tonos (todos del estilo)
      const cLoseta = tonos.muro.clone().lerp(lin(COL.costa), 0.25).lerp(tonos.arena, 0.2).multiplyScalar(oscuro ? 0.95 : 0.92);
      const cLoseta2 = lin(COL.tierra_media).lerp(tonos.mal, 0.2).lerp(tonos.muro, 0.3).lerp(cLoseta, 0.5).multiplyScalar(oscuro ? 0.9 : 0.86);
      const cMuro = tonos.muro.clone().lerp(lin(COL.costa), 0.38).lerp(tonos.verde, 0.06);
      const cMuroB = tonos.muro.clone().lerp(tonos.verde, 0.22).lerp(tonos.medio, 0.12).multiplyScalar(oscuro ? 0.95 : 0.82);
      const cCorte = tonos.pavimento.clone().multiplyScalar(oscuro ? 1.2 : 0.75);
      const cMadera = lin(COL.tierra_alta).lerp(lin(COL.tierra_media), 0.6).multiplyScalar(oscuro ? 0.72 : 0.8);
      const cMaderaO = cMadera.clone().multiplyScalar(0.72), cMaderaC = cMadera.clone().multiplyScalar(1.2);
      const cMetal = tonos.asfalto.clone().lerp(tonos.pavimento, 0.35);
      const cMetalC = tonos.pavimento.clone().lerp(tonos.muro, 0.35).multiplyScalar(oscuro ? 1.1 : 0.95);
      const cMetalV = tonos.verde.clone().lerp(tonos.pavimento, 0.55).multiplyScalar(oscuro ? 1.1 : 0.85);
      const cMarco = tonos.linea.clone().lerp(tonos.muro, 0.3);
      const cOscuro = tonos.linea.clone().lerp(tonos.asfalto, 0.4);
      const cPapel = lin(COL.costa).lerp(tonos.arena, 0.12);
      const cTablero = lin(COL.costa).lerp(tonos.verde, 0.2).multiplyScalar(oscuro ? 1 : 0.95);
      const cGrafito = tonos.linea.clone().lerp(cPapel, 0.35);
      const cAcril = tonos.agua.clone().lerp(lin(COL.costa), 0.45);
      const cCorcho = lin(COL.tierra_alta).lerp(tonos.arena, 0.35).multiplyScalar(oscuro ? 0.9 : 0.82);
      const cVidrio = dia ? lin(COL.costa).lerp(tonos.agua, 0.45) : noche ? tonos.agua.clone().lerp(tonos.asfalto, 0.6).multiplyScalar(0.55)
        : tonos.agua.clone().lerp(lin(COL.costa), 0.35).multiplyScalar(oscuro ? 0.8 : 1);
      const cHoja = tonos.verde.clone().lerp(tonos.campo2, 0.15).multiplyScalar(oscuro ? 1.4 : dia ? 0.85 : 0.95);
      const cMaceta = lin(COL.tierra_media).lerp(tonos.muro, 0.4).multiplyScalar(0.85);
      const cMimbre = lin(COL.tierra_alta).lerp(tonos.arena, 0.5).multiplyScalar(oscuro ? 0.85 : 0.9);
      const cLuz = lin(COL.luces);
      const cAcera = tonos.pavimento.clone().lerp(tonos.muro, 0.4).multiplyScalar(oscuro ? 1.05 : 0.95);
      const cCalle = tonos.asfalto.clone().lerp(tonos.calle, 0.35);
      const cRaya = lin(COL.costa).lerp(tonos.calle, 0.3);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.12).multiplyScalar(oscuro ? 1.5 : dia ? 0.85 : 0.95);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
      const cFach = [tonos.muro.clone().lerp(lin(COL.costa), 0.35), tonos.arena.clone().lerp(tonos.muro, 0.45), tonos.muro.clone().lerp(tonos.mal, 0.18),
        lin(COL.costa).lerp(tonos.agua, 0.18).lerp(tonos.muro, 0.35), lin(COL.tierra_alta).lerp(tonos.muro, 0.55), tonos.muro.clone().lerp(tonos.verde, 0.15)];
      const cVentana = noche ? tonos.asfalto.clone().lerp(tonos.agua, 0.2).multiplyScalar(0.6) : tonos.agua.clone().lerp(tonos.asfalto, 0.55).multiplyScalar(oscuro ? 0.9 : 0.75);
      const cVentLuz = cLuz.clone().lerp(lin(COL.costa), 0.25);
      const cToldo = [tonos.mal.clone().lerp(tonos.muro, 0.35), tonos.medio.clone().lerp(tonos.muro, 0.3), tonos.verde.clone().lerp(tonos.muro, 0.35)];
      // la ropa (el tinte de la persona): camisas claras de oficina, el saco oscuro del jefe
      const cCamisas = [lin(COL.costa).lerp(tonos.arena, 0.1), lin(COL.costa).lerp(tonos.agua, 0.3), lin(COL.costa).lerp(tonos.arena, 0.35), tonos.muro.clone().lerp(lin(COL.costa), 0.5)];
      const cSaco = tonos.linea.clone().lerp(tonos.asfalto, 0.3).multiplyScalar(oscuro ? 1.5 : 0.95);
      const cRopaCalle = [tonos.medio.clone().lerp(tonos.linea, 0.4), tonos.mal.clone().lerp(tonos.linea, 0.35), lin(COL.costa).lerp(tonos.muro, 0.3), tonos.asfalto.clone().lerp(tonos.linea, 0.3)];

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const D2 = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.suelo(x, y) + (h + BASE) * M, -y]; };
        const E0 = (u, v, h) => E(u, v, h - BASE);                       // afuera: alturas sobre el suelo del mundo
        const vec = (du, dv, dh) => { const [dx, dy] = D2(du, dv); return [dx, dh, -dy]; };   // una dirección local → escena (unitaria)
        // un marco local (origen y tres ejes en u, v, h): T(a, b, n) → punto de la escena; R(a, b, n) → relativo al origen
        const marco = (u0, v0, h0, A, B, N) => {
          const O = E(u0, v0, h0), a = vec(...A), b = vec(...B), n = vec(...N);
          const R = (x, y, z) => [(a[0] * x + b[0] * y + n[0] * z) * M, (a[1] * x + b[1] * y + n[1] * z) * M, (a[2] * x + b[2] * y + n[2] * z) * M];
          return { O, a, b, n, R, T: (x, y, z) => { const d = R(x, y, z); return [O[0] + d[0], O[1] + d[1], O[2] + d[2]]; } };
        };
        // ---- caras con la luz horneada (4 puntos de escena; ref = hacia dónde es «afuera»; sin ref, hacia arriba)
        const cara = (acc, P, col, ref) => {
          const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
          if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
          for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
          acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        };
        const caja = (acc, T, a0, a1, b0, b1, c0, c1, col, op = {}) => {
          const C = T((a0 + a1) / 2, (b0 + b1) / 2, (c0 + c1) / 2);
          const caras = [
            [[a0, b0, c1], [a1, b0, c1], [a1, b1, c1], [a0, b1, c1]],
            [[a0, b0, c0], [a1, b0, c0], [a1, b0, c1], [a0, b0, c1]],
            [[a0, b1, c0], [a1, b1, c0], [a1, b1, c1], [a0, b1, c1]],
            [[a0, b0, c0], [a0, b1, c0], [a0, b1, c1], [a0, b0, c1]],
            [[a1, b0, c0], [a1, b1, c0], [a1, b1, c1], [a1, b0, c1]],
          ];
          caras.forEach((q, k) => {
            if (k === 0 && op.sinTope) return;
            const V = q.map((a) => T(a[0], a[1], a[2])), m = [0, 1, 2].map((j) => (V[0][j] + V[1][j] + V[2][j] + V[3][j]) / 4 - C[j]);
            cara(acc, V, k === 0 && op.tope ? op.tope : col, m);
          });
        };
        const cj = (acc, u0, u1, v0, v1, h0, h1, col, op) => caja(acc, E, Math.min(u0, u1), Math.max(u0, u1), Math.min(v0, v1), Math.max(v0, v1), h0, h1, col, op);
        const cj0 = (acc, u0, u1, v0, v1, h0, h1, col, op) => caja(acc, E0, Math.min(u0, u1), Math.max(u0, u1), Math.min(v0, v1), Math.max(v0, v1), h0, h1, col, op);
        const losa = (acc, F, u0, u1, v0, v1, h, cu, cv, col) => {
          const nu = Math.max(1, Math.round((u1 - u0) / cu)), nv = Math.max(1, Math.round((v1 - v0) / cv)), l = sombra(0, 1, 0);
          for (let i = 0, k = 0; i < nu; i++) for (let j = 0; j < nv; j++, k++) {
            const a = u0 + (u1 - u0) * i / nu, b = u0 + (u1 - u0) * (i + 1) / nu, e = v0 + (v1 - v0) * j / nv, f = v0 + (v1 - v0) * (j + 1) / nv;
            const cc = col(i, j, k), q = acc.pos.length / 3;
            for (const [uu, vv] of [[a, e], [b, e], [b, f], [a, f]]) { const P = F(uu, vv, h); acc.pos.push(P[0], P[1], P[2]); acc.col.push(cc.r * l, cc.g * l, cc.b * l); }
            acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
        };
        const gema = (acc, tri, P, rx, ry, rz, rot, col, plana = 0) => {
          const cr = Math.cos(rot), sr = Math.sin(rot), v = [];
          for (let i = 0; i < tri.length; i += 3) {
            const x = tri[i] * rx * M, y = tri[i + 1] * ry * M, z = tri[i + 2] * rz * M;
            v.push(P[0] + x * cr - z * sr, P[1] + y, P[2] + x * sr + z * cr);
          }
          for (let i = 0; i < v.length; i += 9) {
            const e1 = [v[i + 3] - v[i], v[i + 4] - v[i + 1], v[i + 5] - v[i + 2]], e2 = [v[i + 6] - v[i], v[i + 7] - v[i + 1], v[i + 8] - v[i + 2]];
            let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
            const n = Math.hypot(nx, ny, nz) || 1, sb = sombra(nx / n, Math.abs(ny / n), nz / n);
            c.copy(col).multiplyScalar(plana + (1 - plana) * sb);
            const q = acc.pos.length / 3;
            for (let j = 0; j < 9; j += 3) { acc.pos.push(v[i + j], v[i + j + 1], v[i + j + 2]); acc.col.push(c.r, c.g, c.b); }
            acc.idx.push(q, q + 1, q + 2);
          }
        };
        const cilF = (acc, F, u, v, h0, h1, r0, seg, col, tapa, r1) => {
          const C = F(u, v, (h0 + h1) / 2), rt = r1 === undefined ? r0 : r1;
          for (let i = 0; i < seg; i++) {
            const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg;
            const P = [F(u + r0 * Math.cos(a0), v + r0 * Math.sin(a0), h0), F(u + r0 * Math.cos(a1), v + r0 * Math.sin(a1), h0),
              F(u + rt * Math.cos(a1), v + rt * Math.sin(a1), h1), F(u + rt * Math.cos(a0), v + rt * Math.sin(a0), h1)];
            cara(acc, P, col, [0, 1, 2].map((j) => (P[0][j] + P[1][j]) / 2 - C[j]));
            if (tapa) { const Tp = F(u, v, h1); cara(acc, [P[3], P[2], Tp, Tp], tapa, [0, 1, 0]); }
          }
        };
        const cil = (acc, u, v, h0, h1, r0, seg, col, tapa, r1) => cilF(acc, E, u, v, h0, h1, r0, seg, col, tapa, r1);
        // un tubo entre dos puntos de escena (cualquier dirección), con `seg` caras
        const tubo = (acc, A, B, rr, seg, col) => {
          const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
          let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
          const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
          const o = (t) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
          for (let i = 0; i < seg; i++) {
            const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg, va = o(t0), vb = o(t1);
            cara(acc, [S(A, va), S(A, vb), S(B, vb), S(B, va)], col, o((t0 + t1) / 2));
          }
        };
        const barra = (acc, A, B, rr, col) => tubo(acc, A, B, rr, 4, col);
        const mats = [], vivos = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        const suelo = malla.nueva(), juntas = malla.nueva(), muros = malla.nueva(), solido = malla.nueva(), madera = malla.nueva();
        const vidrios = malla.nueva(), focos = malla.nueva(), papeles = malla.nueva(), hojas = malla.nueva(), veg = malla.nueva();
        const mesaG = malla.nueva(), estaciones = malla.nueva(), afuera = malla.nueva(), fachadas = malla.nueva(), ventanas = malla.nueva();
        const brillos = [], sombras = [];
        const dirU = vec(1, 0, 0);

        // ================= el piso: losetas en damero (con su variación), el zócalo y el corte del piso al frente
        losa(suelo, E, U0, U1, -VH, VH, 0, 0.5, 0.5, (i, j, k) => c.copy((i + j) % 2 ? cLoseta2 : cLoseta).multiplyScalar(0.94 + 0.08 * hz(k, 11)).clone());
        cj(solido, U0 - WT, U1 + 0.02, -VH - WT, VH + WT, -BASE, 0, cCorte, { sinTope: true });

        // ================= el muro del fondo: dos tonos, el muro macizo al centro con el corcho, los dos ventanales, el dintel
        cj(muros, U0 - WT, U0, -VH - WT, VH + WT, 0, HV0, cMuroB, {});
        cj(muros, U0 - WT, U0, -VS, VS, HV0, HV1, cMuro);
        for (const s of [-1, 1]) cj(muros, U0 - WT, U0, s * VW, s * (VH + WT), HV0, HV1, cMuro);
        cj(muros, U0 - WT, U0, -VH - WT, VH + WT, HV1, HW, cMuro, { tope: cCorte });
        cj(madera, U0, U0 + 0.03, -VH, VH, 0, 0.12, cMaderaO);                                   // el zócalo
        cj(madera, U0, U0 + 0.035, -VS, VS, 1.08, 1.13, cMaderaC);                               // el guardasilla del muro macizo
        cj(muros, U0, U0 + 0.012, -VS, VS, 0.12, 1.08, cMuroB);
        // el corcho enmarcado (aquí termina colgado el plano)
        cj(madera, U0, U0 + 0.04, -1.38, 1.38, 0.93, 2.77, cMaderaO);
        cj(papeles, U0, U0 + 0.03, -1.31, 1.31, 1.0, 2.7, cCorcho);
        // hojas sueltas clavadas a los lados del corcho, con sus trazos y chinches
        for (const s of [-1, 1]) {
          const v0 = s * 1.95, w = 0.27, h0 = 1.55, h1 = 2.2;
          cara(papeles, [E(U0 + 0.012, v0 - w, h0), E(U0 + 0.012, v0 + w, h0), E(U0 + 0.012, v0 + w, h1), E(U0 + 0.012, v0 - w, h1)], cPapel.clone().multiplyScalar(0.96), dirU);
          for (let k = 0; k < 4; k++) {
            const hh = h0 + 0.12 + 0.11 * k, a = -w + 0.05 + 0.1 * hz(k + s * 9, 12), b = w - 0.05 - 0.15 * hz(k + s * 9, 13);
            cara(papeles, [E(U0 + 0.014, v0 + a, hh), E(U0 + 0.014, v0 + b, hh), E(U0 + 0.014, v0 + b, hh + 0.006), E(U0 + 0.014, v0 + a, hh + 0.006)], cGrafito, dirU);
          }
          for (const vv of [v0 - w + 0.03, v0 + w - 0.03]) gema(solido, ico1, E(U0 + 0.02, vv, h1 - 0.03), 0.012, 0.012, 0.012, 0, tonos.mal, 0.4);
        }
        // los ventanales: alféizar, marco de acero, parteluces, travesaños y vidrio
        for (const s of [-1, 1]) {
          const va = s * VS, vb = s * VW, v0 = Math.min(va, vb), v1 = Math.max(va, vb);
          cj(solido, U0 - 0.14, U0 + 0.1, v0 - 0.05, v1 + 0.05, HV0 - 0.05, HV0, cMuro.clone().multiplyScalar(1.06));
          cj(solido, U0 - 0.16, U0 - 0.1, v0, v1, HV0, HV0 + 0.06, cMarco);
          cj(solido, U0 - 0.16, U0 - 0.1, v0, v1, HV1 - 0.06, HV1, cMarco);
          const NP = 6;
          for (let k = 0; k <= NP; k++) { const vv = v0 + (v1 - v0) * k / NP, ww = k === 0 || k === NP ? 0.05 : 0.025; cj(solido, U0 - 0.16, U0 - 0.1, vv - ww, vv + ww, HV0, HV1, cMarco); }
          for (const hh of [1.62, 2.32]) cj(solido, U0 - 0.16, U0 - 0.1, v0, v1, hh - 0.022, hh + 0.022, cMarco);
          cara(vidrios, [E(U0 - 0.13, v0, HV0), E(U0 - 0.13, v1, HV0), E(U0 - 0.13, v1, HV1), E(U0 - 0.13, v0, HV1)], cVidrio, dirU);
        }

        // ================= los muros laterales, en corte (maqueta abierta): muro bajo con remate de corte y zócalo
        for (const s of [-1, 1]) {
          cj(muros, U0 - WT, U1, s * VH, s * (VH + WT), 0, HL, cMuroB, { tope: cCorte });
          cj(madera, U0, U1, s * VH, s * (VH - 0.03), 0, 0.12, cMaderaO);
          cj(madera, U0, U1, s * VH, s * (VH - 0.035), 0.86, 0.91, cMaderaC);
        }

        // ================= LA MESA GRANDE: cubierta, faldón, patas, travesaños, cajón; tintero, regla y dos lámparas de brazo
        {
          const u0 = UT - TA / 2, u1 = UT + TA / 2, v0 = -TL / 2, v1 = TL / 2;
          cj(mesaG, u0, u1, v0, v1, HT - 0.05, HT, cMadera, { tope: cMaderaC });
          cj(mesaG, u0 + 0.06, u1 - 0.06, v0 + 0.06, v1 - 0.06, HT - 0.17, HT - 0.05, cMaderaO);
          for (const a of [u0 + 0.06, u1 - 0.15]) for (const b of [v0 + 0.06, v1 - 0.15]) cj(mesaG, a, a + 0.09, b, b + 0.09, 0, HT - 0.05, cMaderaO);
          for (const a of [u0 + 0.08, u1 - 0.13]) cj(mesaG, a, a + 0.05, v0 + 0.1, v1 - 0.1, 0.15, 0.21, cMaderaO);
          cj(mesaG, UT - 0.03, UT + 0.03, v0 + 0.1, v1 - 0.1, 0.15, 0.2, cMaderaO);
          cj(mesaG, u1 - 0.06, u1 - 0.04, -0.55, 0.55, HT - 0.155, HT - 0.065, cMadera);
          barra(mesaG, E(u1 - 0.025, -0.12, HT - 0.11), E(u1 - 0.025, 0.12, HT - 0.11), 0.01 * M, cMetal);
          // sobre la mesa, fuera del plano: el tintero, una regla y un lápiz
          cil(solido, u1 - 0.1, v1 - 0.12, HT, HT + 0.06, 0.035, 12, cOscuro, cOscuro.clone().multiplyScalar(1.3));
          cil(solido, u1 - 0.1, v1 - 0.12, HT + 0.06, HT + 0.08, 0.015, 12, cOscuro, cOscuro);
          cj(solido, u1 - 0.13, u1 - 0.09, -0.9, -0.1, HT, HT + 0.008, cMaderaC.clone().lerp(cPapel, 0.4));
          barra(solido, E(u1 - 0.12, 0.3, HT + 0.006), E(u1 - 0.1, 0.48, HT + 0.006), 0.004 * M, tonos.mal);
          // las dos lámparas de brazo en las esquinas de atrás, con la pantalla sobre el plano
          for (const s of [-1, 1]) {
            const pu = u0 + 0.08, pv = s * (TL / 2 - 0.08), su = UT - 0.42, sv = s * 0.72, hs = HT + 0.66;
            cj(solido, pu - 0.05, pu + 0.05, pv - 0.05, pv + 0.05, HT - 0.06, HT + 0.03, cMetal);
            barra(solido, E(pu, pv, HT + 0.03), E(pu, pv, HT + 0.62), 0.014 * M, cMetal);
            barra(solido, E(pu, pv, HT + 0.62), E(su, sv, hs + 0.06), 0.012 * M, cMetal);
            gema(solido, ico1, E(pu, pv, HT + 0.62), 0.025, 0.025, 0.025, 0, cMetal, 0.3);
            cil(solido, su, sv, hs - 0.08, hs + 0.05, 0.15, 16, cMetalV, cMetalV.clone().multiplyScalar(1.1), 0.06);
            cil(noche ? focos : solido, su, sv, hs - 0.075, hs - 0.07, 0.12, 12, noche ? cLuz : cMetalV.clone().multiplyScalar(0.7), noche ? cLuz : cMetalV.clone().multiplyScalar(0.7));
            if (noche) brillos.push([E(su, sv, hs - 0.1), 1.1]);
          }
          sombras.push([u0, u1, v0, v1, 0.6]);
        }

        // ================= LAS MESAS DE DIBUJO: tablero inclinado sobre caballetes, hoja trazada, bandeja, lámpara y banco
        const NM = clamp(p.mesas | 0, 2, 8), ND = clamp(p.dibujantes | 0, 2, 8);
        const estac = [];
        const sl = Math.sin(ALFA), cl = Math.cos(ALFA);
        for (let i = 0; i < NM; i++) {
          const [uc, vc] = SLOTS[i], hc = 1.0, ud = uc + 0.79, ocupada = i < ND;
          const F = marco(uc, vc, hc, [0, 1, 0], [-cl, 0, sl], [sl, 0, cl]);
          const hb = (u) => hc + (uc - u) * Math.tan(ALFA) - 0.035 / cl;   // la cara de abajo del tablero en u
          // el tablero: canto de madera, cubierta clara y la bandeja de lápices en la orilla de abajo
          caja(estaciones, F.T, -0.62, 0.62, -0.45, 0.45, -0.035, 0, cMaderaC, { tope: cTablero.clone().multiplyScalar(0.96 + 0.06 * hz(i, 14)) });
          caja(estaciones, F.T, -0.62, 0.62, -0.5, -0.45, -0.035, 0.03, cMadera);
          // la hoja con su dibujo genérico: un contorno, unas líneas y un cajetín (sin texto)
          const desdeH = hojas.pos.length / 3;
          cara(hojas, [F.T(-0.43, -0.31, 0.003), F.T(0.43, -0.31, 0.003), F.T(0.43, 0.31, 0.003), F.T(-0.43, 0.31, 0.003)], cPapel.clone().multiplyScalar(0.97 + 0.03 * hz(i, 15)));
          const raya = (a0, b0, a1, b1, w) => {
            const dA = a1 - a0, dB = b1 - b0, l = Math.hypot(dA, dB) || 1, oa = -dB / l * w, ob = dA / l * w;
            cara(hojas, [F.T(a0 - oa, b0 - ob, 0.005), F.T(a1 - oa, b1 - ob, 0.005), F.T(a1 + oa, b1 + ob, 0.005), F.T(a0 + oa, b0 + ob, 0.005)], cGrafito);
          };
          const ra = -0.32 + 0.12 * hz(i, 16), rb = -0.18 + 0.1 * hz(i, 17), rw = 0.28 + 0.16 * hz(i, 18), rh = 0.22 + 0.12 * hz(i, 19);
          raya(ra, rb, ra + rw, rb, 0.003); raya(ra + rw, rb, ra + rw, rb + rh, 0.003); raya(ra + rw, rb + rh, ra, rb + rh, 0.003); raya(ra, rb + rh, ra, rb, 0.003);
          raya(ra + rw * 0.4, rb, ra + rw * 0.4, rb + rh, 0.002);
          for (let k = 0; k < 3; k++) { const bb = -0.26 + 0.18 * hz(i * 7 + k, 20); raya(0.05 + 0.1 * hz(i + k, 21), bb, 0.38, bb + 0.05 * (hz(i + k, 22) - 0.5), 0.002); }
          raya(0.22, -0.29, 0.41, -0.29, 0.002); raya(0.22, -0.29, 0.22, -0.2, 0.002); raya(0.22, -0.2, 0.41, -0.2, 0.002);
          if (noche) malla.marcarLuz(hojas, desdeH, ocupada ? 0.42 : 0.15);
          // los caballetes: dos patas en A por lado, el pie, el travesaño y el riel bajo el tablero
          for (const a of [-0.5, 0.5]) {
            barra(estaciones, E(uc - 0.36, vc + a, 0), E(uc - 0.18, vc + a, hb(uc - 0.18)), 0.022 * M, cMetal);
            barra(estaciones, E(uc + 0.36, vc + a, 0), E(uc + 0.18, vc + a, hb(uc + 0.18)), 0.022 * M, cMetal);
            barra(estaciones, E(uc - 0.44, vc + a, 0.025), E(uc + 0.44, vc + a, 0.025), 0.022 * M, cMetal);
            sombras.push([uc - 0.44, uc + 0.44, vc + a - 0.03, vc + a + 0.03, 0.22]);
          }
          barra(estaciones, E(uc - 0.1, vc - 0.5, 0.28), E(uc - 0.1, vc + 0.5, 0.28), 0.018 * M, cMetal);
          caja(estaciones, F.T, -0.52, 0.52, -0.06, 0.06, -0.08, -0.035, cMetal);
          // la lámpara de brazo en la esquina de arriba a la izquierda: abrazadera, poste, brazo y pantalla
          const pl = F.T(-0.58, 0.45, 0), [plx, ply, plz] = pl;
          caja(estaciones, F.T, -0.62, -0.54, 0.4, 0.47, -0.06, 0.04, cMetal);
          const top = [plx, ply + 0.5 * M, plz], su = uc - 0.12, sv = vc - 0.3, hs = 1.62;
          barra(estaciones, pl, top, 0.011 * M, cMetal);
          barra(estaciones, top, E(su, sv, hs + 0.05), 0.01 * M, cMetal);
          gema(estaciones, ico1, top, 0.02, 0.02, 0.02, 0, cMetal, 0.3);
          cil(estaciones, su, sv, hs - 0.07, hs + 0.05, 0.13, 14, cMetalV, cMetalV.clone().multiplyScalar(1.1), 0.05);
          cil(noche && ocupada ? focos : estaciones, su, sv, hs - 0.065, hs - 0.06, 0.1, 12, noche && ocupada ? cLuz : cMetalV.clone().multiplyScalar(0.7), noche && ocupada ? cLuz : cMetalV.clone().multiplyScalar(0.7));
          if (noche && ocupada) brillos.push([E(su, sv, hs - 0.1), 0.9]);
          // el banco redondo (corrido atrás si nadie se sienta)
          const bu = ocupada ? ud : ud + 0.25, bv = vc + (ocupada ? 0 : 0.15);
          cil(estaciones, bu, bv, 0.43, 0.48, 0.19, 16, cMadera, cMaderaC);
          cil(estaciones, bu, bv, 0.08, 0.43, 0.025, 8, cMetal);
          for (let k = 0; k < 4; k++) { const a = TAU * k / 4 + 0.4; barra(estaciones, E(bu, bv, 0.3), E(bu + 0.24 * Math.cos(a), bv + 0.24 * Math.sin(a), 0), 0.013 * M, cMetal); }
          cil(estaciones, bu, bv, 0.17, 0.19, 0.17, 12, cMetal);
          sombras.push([bu - 0.2, bu + 0.2, bv - 0.2, bv + 0.2, 0.25]);
          estac.push({ i, uc, vc, ud, F, ocupada, fase: hz(i, 23), per: 6 + 3 * hz(i, 24), per2: 4.5 + 2 * hz(i, 25) });
        }

        // ================= EL ARCHIVERO DE PLANOS (cajones planos, rollos encima) y EL CESTO DE ROLLOS
        {
          const u0 = U0 + 0.02, u1 = U0 + 1.0, v0 = -6.75, v1 = -5.1;
          cj(madera, u0 + 0.04, u1 - 0.04, v0 + 0.04, v1 - 0.04, 0, 0.08, cMetal);
          cj(madera, u0, u1, v0, v1, 0.08, 0.92, cMetalC, { tope: cMetalC.clone().multiplyScalar(1.08) });
          for (let k = 0; k < 6; k++) {
            const h0 = 0.12 + k * 0.13;
            cj(madera, u1, u1 + 0.02, v0 + 0.06, v1 - 0.06, h0, h0 + 0.11, cMetalC.clone().multiplyScalar(0.95 + 0.06 * hz(k, 26)));
            barra(madera, E(u1 + 0.035, (v0 + v1) / 2 - 0.18, h0 + 0.075), E(u1 + 0.035, (v0 + v1) / 2 + 0.18, h0 + 0.075), 0.008 * M, cMetal);
          }
          for (let k = 0; k < 3; k++) {
            const ru = u0 + 0.25 + 0.24 * k, rr = 0.045 + 0.012 * hz(k, 27), dv = 0.15 * (hz(k, 28) - 0.5);
            tubo(papeles, E(ru, v0 + 0.1 + dv, 0.92 + rr), E(ru + 0.05 * (hz(k, 29) - 0.5), v1 - 0.12 + dv, 0.92 + rr), rr * M, 12, cPapel.clone().multiplyScalar(0.9 + 0.08 * hz(k, 30)));
          }
          sombras.push([u0, u1, v0, v1, 0.4]);
          const cu = U0 + 0.55, cv = -4.45;
          cil(madera, cu, cv, 0, 0.6, 0.23, 16, cMimbre, null, 0.26);
          for (const hh of [0.15, 0.32, 0.49]) cil(madera, cu, cv, hh, hh + 0.025, 0.23 + 0.05 * hh + 0.006, 16, cMimbre.clone().multiplyScalar(0.8));
          cil(madera, cu, cv, 0.57, 0.61, 0.268, 16, cMimbre.clone().multiplyScalar(0.85), cOscuro);
          for (let k = 0; k < 7; k++) {
            const a = TAU * hz(k, 31), rr = 0.14 * Math.sqrt(hz(k, 32)), du = rr * Math.cos(a), dv = rr * Math.sin(a), L = 0.95 + 0.35 * hz(k, 33);
            const tu = du * 0.6 + 0.08 * (hz(k, 34) - 0.5), tv = dv * 0.6 + 0.08 * (hz(k, 35) - 0.5), rad = 0.032 + 0.016 * hz(k, 36);
            const col = cPapel.clone().lerp(k % 3 === 0 ? tonos.agua : cCorcho, 0.15 + 0.2 * hz(k, 37));
            const A = E(cu + du, cv + dv, 0.05), B = E(cu + du + tu, cv + dv + tv, 0.05 + L);
            tubo(papeles, A, B, rad * M, 10, col);
            cilF(papeles, (uu, vv, hh) => E(uu, vv, hh), cu + du + tu, cv + dv + tv, 0.05 + L - 0.001, 0.05 + L, rad * 0.98, 10, col, col.clone().multiplyScalar(0.8));
          }
          sombras.push([cu - 0.26, cu + 0.26, cv - 0.26, cv + 0.26, 0.25]);
        }

        // ================= EL ESCRITORIO con la máquina de escribir, el teléfono y su silla; EL ARCHIVO METÁLICO
        {
          const u0 = 3.3, u1 = 4.7, v0 = 6.65, v1 = 7.35, h = 0.76;
          cj(madera, u0, u1, v0, v1, h - 0.04, h, cMadera, { tope: cMaderaC });
          cj(madera, u0 + 0.03, u0 + 0.48, v0 + 0.03, v1 - 0.03, 0.04, h - 0.04, cMadera);
          for (let k = 0; k < 3; k++) { cj(madera, u0 + 0.06, u0 + 0.45, v0, v0 + 0.03, 0.08 + 0.21 * k, 0.26 + 0.21 * k, cMaderaC); barra(madera, E(u0 + 0.18, v0 - 0.015, 0.2 + 0.21 * k), E(u0 + 0.33, v0 - 0.015, 0.2 + 0.21 * k), 0.007 * M, cMetal); }
          cj(madera, u1 - 0.06, u1 - 0.02, v0 + 0.03, v1 - 0.03, 0, h - 0.04, cMaderaO);
          cj(madera, u0 + 0.48, u1 - 0.06, v1 - 0.06, v1 - 0.03, 0.25, h - 0.04, cMaderaO);
          // la máquina de escribir: cuerpo, teclado en gradas, rodillo con sus perillas y la hoja
          const tu = 4.08, tv = 6.88;
          cj(solido, tu - 0.21, tu + 0.21, tv - 0.14, tv + 0.16, h, h + 0.09, cOscuro, { tope: cOscuro.clone().multiplyScalar(1.25) });
          for (let fila = 0; fila < 4; fila++) {
            const vv = tv - 0.13 + 0.035 * fila, hh = h + 0.03 + 0.017 * fila;
            for (let k = 0; k < 10; k++) { const uu = tu - 0.16 + 0.035 * k + (fila % 2) * 0.012; cj(solido, uu - 0.011, uu + 0.011, vv - 0.011, vv + 0.011, hh, hh + 0.018, cMetalC); }
          }
          cj(solido, tu - 0.08, tu + 0.08, tv - 0.165, tv - 0.15, h + 0.025, h + 0.04, cMetalC);
          tubo(solido, E(tu - 0.25, tv + 0.12, h + 0.15), E(tu + 0.25, tv + 0.12, h + 0.15), 0.035 * M, 12, cOscuro);
          for (const s of [-1, 1]) tubo(solido, E(tu + s * 0.25, tv + 0.12, h + 0.15), E(tu + s * 0.29, tv + 0.12, h + 0.15), 0.028 * M, 10, cMetal);
          cara(papeles, [E(tu - 0.105, tv + 0.1, h + 0.17), E(tu + 0.105, tv + 0.1, h + 0.17), E(tu + 0.105, tv + 0.16, h + 0.41), E(tu - 0.105, tv + 0.16, h + 0.41)], cPapel, vec(0, -1, 0));
          // el teléfono, los papeles y la lámpara del escritorio
          cj(solido, 4.47, 4.63, 6.95, 7.15, h, h + 0.07, cOscuro, { tope: cOscuro.clone().multiplyScalar(1.3) });
          tubo(solido, E(4.48, 7.05, h + 0.1), E(4.62, 7.05, h + 0.1), 0.02 * M, 8, cOscuro);
          for (const s of [-1, 1]) gema(solido, ico1, E(4.55 + s * 0.075, 7.05, h + 0.09), 0.03, 0.025, 0.035, 0, cOscuro, 0.3);
          for (let k = 0; k < 4; k++) cj(papeles, 3.6 - 0.01 * k, 3.86 + 0.01 * k, 6.78 + 0.01 * hz(k, 38), 7.1, h + 0.006 * k, h + 0.006 * (k + 1), cPapel.clone().multiplyScalar(0.92 + 0.07 * hz(k, 39)));
          cil(solido, 3.45, 7.2, h, h + 0.02, 0.07, 12, cMetal, cMetal);
          barra(solido, E(3.45, 7.2, h + 0.02), E(3.5, 7.12, h + 0.38), 0.009 * M, cMetal);
          cil(noche ? focos : solido, 3.53, 7.08, h + 0.3, h + 0.4, 0.1, 12, noche ? cLuz.clone().multiplyScalar(0.9) : cMetalV, noche ? cLuz : cMetalV, 0.05);
          if (noche) brillos.push([E(3.53, 7.08, h + 0.28), 0.7]);
          // la silla de la máquina
          const cu = 4.08, cv = 6.08;
          cj(solido, cu - 0.21, cu + 0.21, cv - 0.2, cv + 0.2, 0.42, 0.47, cMadera, { tope: cMaderaC });
          cj(solido, cu - 0.2, cu + 0.2, cv - 0.26, cv - 0.21, 0.47, 0.9, cMadera);
          for (const [a, b] of [[-0.18, -0.17], [-0.18, 0.17], [0.18, -0.17], [0.18, 0.17]]) cj(solido, cu + a - 0.02, cu + a + 0.02, cv + b - 0.02, cv + b + 0.02, 0, 0.42, cMaderaO);
          sombras.push([u0, u1, v0, v1, 0.45]);
          sombras.push([cu - 0.22, cu + 0.22, cv - 0.26, cv + 0.2, 0.25]);
          // el archivo metálico de cuatro gavetas (con su tarjetero vacío)
          const au0 = 2.3, au1 = 2.82, av0 = 6.72, av1 = 7.42;
          cj(solido, au0, au1, av0, av1, 0, 1.32, cMetalV, { tope: cMetalV.clone().multiplyScalar(1.1) });
          for (let k = 0; k < 4; k++) {
            const h0 = 0.06 + 0.315 * k;
            cj(solido, au0 + 0.03, au1 - 0.03, av0 - 0.02, av0, h0, h0 + 0.29, cMetalV.clone().multiplyScalar(1.06));
            barra(solido, E(au0 + 0.16, av0 - 0.035, h0 + 0.17), E(au1 - 0.16, av0 - 0.035, h0 + 0.17), 0.009 * M, cMetal);
            cj(solido, (au0 + au1) / 2 - 0.06, (au0 + au1) / 2 + 0.06, av0 - 0.025, av0 - 0.02, h0 + 0.21, h0 + 0.25, cPapel);
          }
          sombras.push([au0, au1, av0, av1, 0.35]);
        }

        // ================= EL PERCHERO (sombrero y saco) y LAS PLANTAS a los lados del corcho
        {
          const pu = U0 + 0.45, pv = 7.05;
          for (let k = 0; k < 3; k++) { const a = TAU * k / 3 + 0.3; barra(solido, E(pu, pv, 0.15), E(pu + 0.3 * Math.cos(a), pv + 0.3 * Math.sin(a), 0), 0.015 * M, cMaderaO); }
          tubo(solido, E(pu, pv, 0.1), E(pu, pv, 1.82), 0.025 * M, 10, cMaderaO);
          gema(solido, ico1, E(pu, pv, 1.84), 0.045, 0.045, 0.045, 0, cMaderaO, 0.3);
          for (let k = 0; k < 4; k++) { const a = TAU * k / 4; barra(solido, E(pu, pv, 1.7), E(pu + 0.17 * Math.cos(a), pv + 0.17 * Math.sin(a), 1.76), 0.01 * M, cMaderaO); }
          const hu = pu + 0.15, hv = pv;
          cil(solido, hu, hv, 1.72, 1.735, 0.17, 16, cSaco.clone().multiplyScalar(1.1), cSaco.clone().multiplyScalar(1.15));
          cil(solido, hu, hv, 1.735, 1.85, 0.1, 16, cSaco, cSaco.clone().multiplyScalar(1.2), 0.09);
          gema(solido, ico1, E(pu - 0.12, pv - 0.05, 1.32), 0.16, 0.38, 0.12, 0.3, cSaco.clone().lerp(tonos.medio, 0.25), 0.2);
          sombras.push([pu - 0.3, pu + 0.3, pv - 0.3, pv + 0.3, 0.2]);
          for (const s of [-1, 1]) {
            const mu = U0 + 0.33, mv = s * 2.2;
            cil(solido, mu, mv, 0, 0.5, 0.18, 16, cMaceta, null, 0.22);
            cil(veg, mu, mv, 0.45, 0.48, 0.2, 16, cMaceta.clone().multiplyScalar(0.5), cMaceta.clone().multiplyScalar(0.45));
            for (let i = 0; i < 9; i++) {
              const a = TAU * hz(i + (s + 1) * 20, 40), rr = 0.15 * Math.sqrt(hz(i + (s + 1) * 20, 41)), hh = 0.75 + 0.7 * hz(i + (s + 1) * 20, 42);
              gema(veg, ico1, E(mu + rr * Math.cos(a), mv + rr * Math.sin(a), hh), 0.2, 0.3, 0.2, hz(i, 43) * 3, cHoja.clone().multiplyScalar(0.8 + 0.3 * hz(i + s * 7, 44)), 0.25);
            }
            sombras.push([mu - 0.2, mu + 0.2, mv - 0.2, mv + 0.2, 0.2]);
          }
        }

        // ================= LA CIUDAD DE FONDO: acera, calle, acera, dos filas de edificios, árboles y faroles
        const transeuntes = [];
        if (p.ciudad) {
          const VC = 34, uA = U0 - WT;
          losa(afuera, E0, -8.0, uA, -VC, VC, ACERA, 1.2, 1.2, (i, j, k) => c.copy(cAcera).multiplyScalar(0.94 + 0.08 * hz(k, 45)).clone());
          cj0(afuera, -8.15, -8.0, -VC, VC, 0, ACERA + 0.005, cAcera.clone().multiplyScalar(0.85));
          losa(afuera, E0, -14.8, -8.15, -VC, VC, 0.02, 6.65, 4, () => cCalle);
          for (let v = -VC + 1; v < VC - 2; v += 4.5) cj0(afuera, -11.55, -11.4, v, v + 2.2, 0.02, 0.028, cRaya);
          losa(afuera, E0, -16.2, -14.8, -VC, VC, ACERA, 1.4, 1.2, (i, j, k) => c.copy(cAcera).multiplyScalar(0.92 + 0.08 * hz(k, 46)).clone());
          cj0(afuera, -14.95, -14.8, -VC, VC, 0, ACERA + 0.005, cAcera.clone().multiplyScalar(0.85));
          losa(afuera, E0, -42, -16.2, -VC, VC, 0.04, 6.5, 6.8, () => cAcera.clone().multiplyScalar(0.88));
          // los edificios: fila de enfrente (2–4 pisos) y fila de atrás (3–7), azotea plana con cornisa y pretil
          const edificio = (uf, prof, va, vb, pisos, ci, k) => {
            const H = 3.6 + 3.1 * (pisos - 1), col = cFach[ci % cFach.length].clone().multiplyScalar(0.92 + 0.12 * hz(k, 47));
            cj0(fachadas, uf - prof, uf, va, vb, 0, H, col, { tope: col.clone().lerp(tonos.techo, 0.5).multiplyScalar(0.9) });
            cj0(fachadas, uf - 0.02, uf + 0.12, va - 0.06, vb + 0.06, H - 0.32, H - 0.12, col.clone().multiplyScalar(1.12));
            cj0(fachadas, uf - prof, uf + 0.02, va, va + 0.18, H, H + 0.5, col.clone().multiplyScalar(0.95));
            cj0(fachadas, uf - prof, uf + 0.02, vb - 0.18, vb, H, H + 0.5, col.clone().multiplyScalar(0.95));
            cj0(fachadas, uf - 0.18, uf + 0.02, va, vb, H, H + 0.5, col.clone().multiplyScalar(0.98));
            cj0(fachadas, uf - 0.02, uf + 0.08, va - 0.04, vb + 0.04, 3.45, 3.6, col.clone().multiplyScalar(0.88));
            // la planta baja: vitrinas y puerta con su toldo
            const w = vb - va, nv = Math.max(1, Math.floor((w - 0.6) / 2.4));
            for (let j = 0; j < nv; j++) {
              const v0 = va + 0.4 + (w - 0.8) * j / nv + 0.15, v1 = va + 0.4 + (w - 0.8) * (j + 1) / nv - 0.15;
              const d = ventanas.pos.length / 3;
              cara(ventanas, [E0(uf + 0.015, v0, 0.35), E0(uf + 0.015, v1, 0.35), E0(uf + 0.015, v1, 2.6), E0(uf + 0.015, v0, 2.6)], noche && hz(k * 13 + j, 48) < 0.55 ? cVentLuz.clone().multiplyScalar(0.85) : cVentana.clone().multiplyScalar(1.1), dirU);
              if (noche && hz(k * 13 + j, 48) < 0.55) malla.marcarLuz(ventanas, d, 0.85);
              if (hz(k * 7 + j, 49) < 0.6) {
                const ct = cToldo[Math.floor(hz(k + j, 50) * 3) % 3];
                cara(fachadas, [E0(uf, v0 - 0.1, 2.95), E0(uf, v1 + 0.1, 2.95), E0(uf + 0.9, v1 + 0.1, 2.5), E0(uf + 0.9, v0 - 0.1, 2.5)], ct, vec(0.45, 0, 1));
                cara(fachadas, [E0(uf + 0.9, v0 - 0.1, 2.5), E0(uf + 0.9, v1 + 0.1, 2.5), E0(uf + 0.9, v1 + 0.1, 2.32), E0(uf + 0.9, v0 - 0.1, 2.32)], ct.clone().multiplyScalar(0.85), dirU);
              }
            }
            // los pisos de arriba: ventanas en fila
            const nc = Math.max(1, Math.floor((w - 0.4) / 1.7));
            for (let f = 1; f < pisos; f++) for (let j = 0; j < nc; j++) {
              const vm = va + (w) * (j + 0.5) / nc, h0 = 3.6 + 3.1 * (f - 1) + 0.9, h1 = h0 + 1.45;
              const enc = noche && hz(k * 31 + f * 7 + j, 51) < 0.45, d = ventanas.pos.length / 3;
              cara(ventanas, [E0(uf + 0.015, vm - 0.5, h0), E0(uf + 0.015, vm + 0.5, h0), E0(uf + 0.015, vm + 0.5, h1), E0(uf + 0.015, vm - 0.5, h1)], enc ? cVentLuz.clone().multiplyScalar(0.7 + 0.3 * hz(k + f + j, 52)) : cVentana, dirU);
              if (enc) malla.marcarLuz(ventanas, d, 0.9);
              cj0(fachadas, uf, uf + 0.07, vm - 0.56, vm + 0.56, h0 - 0.08, h0, col.clone().multiplyScalar(1.1));
            }
            // en la azotea: un tinaco o una caseta
            if (hz(k, 53) < 0.55) { const tu = uf - prof * (0.3 + 0.4 * hz(k, 54)), tv = va + w * (0.25 + 0.5 * hz(k, 55)); cilF(fachadas, E0, tu, tv, H, H + 1.2, 0.55, 12, cMetalC, cMetalC.clone().multiplyScalar(1.1)); }
            else cj0(fachadas, uf - prof * 0.6, uf - prof * 0.6 + 2.2, va + 1, va + 3, H, H + 2.2, col.clone().multiplyScalar(0.9), { tope: col.clone().lerp(tonos.techo, 0.5) });
          };
          let k = 0;
          for (const [uf, pmin, pmax, prf, desf] of [[-16.3, 2, 4, 8, 0], [-25.5, 3, 7, 11, 3.1]]) {
            let v = -VC + desf;
            while (v < VC - 4) {
              const w = Math.min(VC - v, 5 + 4.5 * hz(k, 56)), pisos = pmin + Math.floor((pmax - pmin + 1) * hz(k, 57));
              edificio(uf, prf * (0.8 + 0.3 * hz(k, 58)), v, v + w, Math.min(pmax, pisos), Math.floor(hz(k, 59) * 6), k);
              v += w + (hz(k, 60) < 0.25 ? 1.3 : 0.05);
              k++;
            }
          }
          // los árboles y los faroles de las aceras (de noche, los faroles encendidos)
          const arbol = (u, v, i) => {
            const hh = 3.2 + 1.6 * hz(i, 61);
            cilF(veg, E0, u, v, ACERA, ACERA + hh * 0.55, 0.13, 8, cTronco);
            for (let j = 0; j < 4; j++) {
              const a = TAU * hz(i * 5 + j, 62);
              gema(veg, ico1, E0(u + 0.6 * Math.cos(a), v + 0.6 * Math.sin(a), hh * (0.62 + 0.16 * hz(i + j, 63))), 1.2, 1.0, 1.2, a, cCopa.clone().multiplyScalar(0.82 + 0.3 * hz(i * 3 + j, 64)), 0.2);
            }
          };
          let ia = 0;
          for (let v = -VC + 3; v < VC - 2; v += 7.2) arbol(-15.45, v + 1.5 * hz(ia, 65), ia++);
          for (const v of [-31, -24, -17, -10.5, 10.5, 17, 24, 31]) arbol(-7.2, v, ia++);
          for (const [u, v] of [[-7.6, -13.8], [-7.6, 0], [-7.6, 13.8], [-15.6, -21], [-15.6, 7], [-15.6, 28]]) {
            cilF(solido, E0, u, v, ACERA, ACERA + 4.2, 0.07, 8, cMetal);
            const s = u > -10 ? -1 : 1;
            barra(solido, E0(u, v, ACERA + 4.1), E0(u + s * 0.9, v, ACERA + 4.3), 0.04 * M, cMetal);
            cilF(noche ? focos : solido, E0, u + s * 0.9, v, ACERA + 4.1, ACERA + 4.3, 0.18, 10, noche ? cLuz : cMetalC, noche ? cLuz : cMetalC, 0.12);
            if (noche) brillos.push([E0(u + s * 0.9, v, ACERA + 4.05), 2.6]);
          }
          // la gente que pasa por las dos aceras (va y viene; se asoma y se va en los extremos)
          for (let i = 0; i < 6; i++) transeuntes.push({ u: i < 3 ? -6.3 - 0.4 * hz(i, 66) : -15.9 + 0.2 * hz(i, 66), v0: hz(i, 67) * 60, sp: (0.9 + 0.5 * hz(i, 68)) * (hz(i, 69) < 0.5 ? 1 : -1) });
        }

        // ================= la sombra de contacto: rectángulos suaves bajo lo que se asienta en el piso
        const KS = ctx.CFG.sombra_contacto || (dia ? 0.4 : 0.22);
        const so = { pos: [], a: [], idx: [] };
        const sombraRect = (u0, u1, v0, v1, pad) => {
          const anillo = (d, al) => [[u0 - d, v0 - d], [u1 + d, v0 - d], [u1 + d, v1 + d], [u0 - d, v1 + d]].map(([u, v]) => ({ P: E(u, v, 0.012), a: al }));
          const I = anillo(0, 1), O = anillo(pad, 0), q = so.pos.length / 3;
          for (const x of I.concat(O)) { so.pos.push(...x.P); so.a.push(x.a); }
          so.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; so.idx.push(q + i, q + 4 + i, q + 4 + j, q + i, q + 4 + j, q + j); }
        };
        for (const [a, b, e, f, pad] of sombras) sombraRect(a, b, e, f, pad);
        sombraRect(U0, U0 + 0.02, -VH, VH, 0.9);
        for (const s of [-1, 1]) sombraRect(U0, U1, s * VH - 0.01, s * VH + 0.01, 0.6);
        const gS = new THREE.BufferGeometry();
        gS.setAttribute("position", new THREE.BufferAttribute(new Float32Array(so.pos), 3));
        gS.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(so.a), 1));
        gS.setIndex(so.idx);
        const mS = new THREE.Mesh(gS, new THREE.ShaderMaterial({ uniforms: { uK: { value: KS * 0.75 } }, transparent: true, depthWrite: false,
          polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
          vertexShader: "attribute float aA; varying float vA; void main(){ vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader: "uniform float uK; varying float vA; void main(){ float a = uK * vA * vA; gl_FragColor = vec4(0.0, 0.0, 0.0, a); }" }));
        mS.frustumCulled = false; mS.renderOrder = 4; scene.add(mS);

        // ================= las mallas fijas
        poner(suelo, { desfase: 2 }, 2);
        poner(afuera, { desfase: 2, textura: 0.4 }, 2);
        poner(muros, {}, 3);
        poner(madera, { desfase: 1 }, 3);
        poner(solido, { desfase: 1 }, 3);
        poner(veg, {}, 3);
        poner(fachadas, { lejos: 0.4 }, 3);
        poner(ventanas, noche ? { desfase: 2, luz: true } : { desfase: 2 }, 3);
        poner(papeles, { desfase: 3 }, 4);
        poner(hojas, noche ? { desfase: 4, luz: true } : { desfase: 4 }, 4);
        poner(vidrios, { alfa: 0.32, desfase: 2 }, 6);
        for (const acc of [mesaG, estaciones]) { const m = poner(acc, { desfase: 1 }, 3); if (m) vivos.push(m); }
        const matFoc = poner(focos, { desfase: 3 }, 4); if (matFoc) matFoc.uniforms.uBrillo.value = noche ? 1.7 : 1;

        // ================= lo que se mueve: la regla T y la escuadra de cada mesa ocupada
        const matMov = malla.material({ desfase: 5 }); mats.push(matMov); vivos.push(matMov);
        const moviles = [];
        for (const st of estac) {
          if (!st.ocupada) continue;
          const accT = malla.nueva(), accE = malla.nueva(), R = st.F.R;
          caja(accT, R, -0.6, 0.5, -0.028, 0.028, 0.004, 0.011, cMaderaC.clone().lerp(cPapel, 0.3), { tope: cMaderaC.clone().lerp(cPapel, 0.45) });
          caja(accT, R, -0.68, -0.6, -0.08, 0.08, -0.045, 0.016, cMadera);
          const tri = [[0, 0.03], [0.24, 0.03], [0, 0.27]], h0 = 0.004, h1 = 0.009, col = cAcril;
          cara(accE, [R(tri[0][0], tri[0][1], h1), R(tri[1][0], tri[1][1], h1), R(tri[2][0], tri[2][1], h1), R(tri[2][0], tri[2][1], h1)], col);
          for (let k = 0; k < 3; k++) { const A = tri[k], B = tri[(k + 1) % 3]; cara(accE, [R(A[0], A[1], h0), R(B[0], B[1], h0), R(B[0], B[1], h1), R(A[0], A[1], h1)], col.clone().multiplyScalar(0.85), R((A[0] + B[0]) / 2 - 0.08, (A[1] + B[1]) / 2 - 0.1, 0)); }
          const mT = new THREE.Mesh(malla.geometria(accT), matMov), mE = new THREE.Mesh(malla.geometria(accE), matMov);
          for (const m of [mT, mE]) { m.frustumCulled = false; m.renderOrder = 5; scene.add(m); }
          moviles.push({ st, mT, mE });
        }

        // ================= EL PLANO (un shader propio), su ROLLO y las CHINCHES del corcho
        const cZ0 = tonos.acento.clone().multiplyScalar(0.9);
        const U = { ...ctx.uComun(), uTam: { value: new THREE.Vector2(PW, PD) }, uDes: { value: 1 }, uTip: { value: -1 }, uPunta: { value: 0 }, uL: { value: 1 },
          uEmit: { value: 0 }, uBrillo: { value: 1 },
          cPapel: { value: cPapel.clone() }, cManz: { value: cPapel.clone().lerp(tonos.muro, 0.4).multiplyScalar(0.9) }, cLinea: { value: tonos.linea.clone().lerp(cPapel, 0.3) },
          cTinta: { value: tonos.linea.clone().lerp(tonos.acento, 0.35).multiplyScalar(0.75) }, cZ0: { value: cZ0 },
          cZ1: { value: tonos.acento.clone().lerp(cPapel, 0.3) }, cZ2: { value: tonos.acento.clone().lerp(cPapel, 0.55) }, cZ3: { value: tonos.acento.clone().multiplyScalar(0.8).lerp(tonos.muro, 0.2) },
          cPunta: { value: cLuz.clone() }, cDorso: { value: cPapel.clone().multiplyScalar(0.85) } };
        const matPlano = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT_PLANO, fragmentShader: ctx.GLSL_COMUN + FRAG_PLANO, side: THREE.DoubleSide,
          polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
        const plano = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 1, 1), matPlano);
        plano.frustumCulled = false; plano.renderOrder = 5; scene.add(plano);
        // el rollo: un cilindro de papel a lo ancho del plano, con la luz horneada para su posición en la mesa
        const gR = new THREE.CylinderGeometry(1, 1, 1, 20, 1, false);
        gR.rotateZ(-Math.PI / 2);
        {
          const A3 = vec(0, 1, 0), B3 = vec(-1, 0, 0), N3 = vec(0, 0, 1), nrm = gR.attributes.normal, n = nrm.count, col = new Float32Array(n * 3);
          for (let i = 0; i < n; i++) {
            const lx = nrm.getX(i), ly = nrm.getY(i), lz = nrm.getZ(i);
            const wx = A3[0] * lx + B3[0] * ly + N3[0] * lz, wy = A3[1] * lx + B3[1] * ly + N3[1] * lz, wz = A3[2] * lx + B3[2] * ly + N3[2] * lz;
            const l = sombra(wx, wy, wz), cc = Math.abs(lx) > 0.9 ? cPapel.clone().multiplyScalar(0.82) : cPapel;
            col[i * 3] = cc.r * l; col[i * 3 + 1] = cc.g * l; col[i * 3 + 2] = cc.b * l;
          }
          gR.setAttribute("color", new THREE.BufferAttribute(col, 3));
        }
        const matRollo = malla.material({ desfase: 2 }); mats.push(matRollo);
        const rollo = new THREE.Mesh(gR, matRollo); rollo.frustumCulled = false; rollo.renderOrder = 5; scene.add(rollo);
        const pines = malla.nueva();
        for (const a of [-1, 1]) for (const b of [-1, 1]) gema(pines, ico1, E(UE + 0.012, a * (PW / 2 - 0.05), 1.85 + b * (PD / 2 - 0.05)), 0.018, 0.018, 0.018, 0, tonos.mal, 0.4);
        const matPin = malla.material({}); mats.push(matPin);
        const mPin = new THREE.Mesh(malla.geometria(pines), matPin); mPin.frustumCulled = false; mPin.renderOrder = 5; scene.add(mPin);

        // ---- las luces de noche (puntos que tiemblan apenas)
        const uPx = { value: 1 }, uT = { value: 0 };
        if (brillos.length) {
          const g = new THREE.BufferGeometry(), pos = new Float32Array(brillos.length * 3), fa = new Float32Array(brillos.length), ta = new Float32Array(brillos.length);
          brillos.forEach(([b, k], i) => { pos.set(b, i * 3); fa[i] = hz(i, 70); ta[i] = k; });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 1)); g.setAttribute("aS", new THREE.BufferAttribute(ta, 1));
          const mB = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uTam: { value: 2.0 * M }, cA: { value: cLuz.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx, uTam, uT; attribute float aF, aS; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uTam * aS * uPx / max(1e-3, -mv.z), 1.5, 34.0); vA = 0.9 + 0.06 * sin(uT * 2.3 + aF * 40.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.5 * vA * exp(-r * r * 4.5); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          const mb = new THREE.Points(g, mB); mb.frustumCulled = false; mb.renderOrder = 9; scene.add(mb);
        }

        // ================= la gente
        const camisa = (i, salt) => cCamisas[Math.floor(hz(i, salt) * cCamisas.length) % cCamisas.length];
        const sentados = estac.filter((st) => st.ocupada);
        const flDib = ctx.flota("persona", sentados.length, { tamano: K * PG, orden: 6, semilla: (p.semilla * 11 + np * 5) % 997,
          pose: (i) => ({ nombre: "sentado_escribir", mesa: 0.78, banco: false, papel: false, periodo: 2.4 + 0.9 * hz(i, 71) }), color: (i) => camisa(i, 72) });
        // los dibujantes de más: de pie junto a un compañero, mirando su hoja
        const extra = [];
        for (let j = 0; j < ND - NM && j < NM; j++) { const st = estac[j], sd = st.vc < 0 ? -1 : 1; extra.push({ u: st.ud - 0.15, v: st.vc + sd * 0.95, du: -0.7, dv: -sd * 0.75 }); }
        const flExt = extra.length ? ctx.flota("persona", extra.length, { tamano: K * PG, orden: 6, semilla: (p.semilla * 5 + np * 3 + 1) % 991, pose: "hablar", color: (i) => camisa(i + 20, 73) }) : null;
        // los oficinistas: la máquina, el archivero de planos, el archivo metálico y el ventanal de la izquierda
        const OFI = [{ u: 4.08, v: 6.08, du: 0, dv: 1, pose: { nombre: "sentado_escribir", mesa: 0.69, banco: false, papel: false, periodo: 1.6 } },
          { u: U0 + 1.42, v: -5.9, du: -1, dv: 0, pose: { nombre: "clasificar", mesa: 0.85, periodo: 2.6 } },
          { u: 2.56, v: 6.3, du: 0, dv: 1, pose: { nombre: "clasificar", mesa: 0.92, periodo: 3.1 } },
          { u: U0 + 0.7, v: -3.3, du: -1, dv: 0.25, pose: "de_pie" }].slice(0, clamp(p.oficinistas | 0, 0, 4));
        const flOfi = OFI.length ? ctx.flota("persona", OFI.length, { tamano: K * PG, orden: 6, semilla: (p.semilla * 17 + np * 3 + 2) % 997, pose: (i) => OFI[i].pose, color: (i) => camisa(i + 40, 74) }) : null;
        // los dos ayudantes y el jefe: su pose la decide el estado de las fases (lo deja `en` antes de ponerlos)
        const est = { ayu: ["de_pie", "de_pie"], jefe: "de_pie" };
        const flAyu = ctx.flota("persona", 2, { tamano: K * PG, orden: 6, semilla: (p.semilla * 19 + np * 5) % 991, pose: (i) => est.ayu[i], color: (i) => camisa(i + 60, 75) });
        const flJefe = p.jefe ? ctx.flota("persona", 1, { tamano: K * PG, orden: 6, semilla: (p.semilla * 23 + np) % 991, pose: () => est.jefe, color: () => cSaco }) : null;
        const flCalle = transeuntes.length ? ctx.flota("persona", transeuntes.length, { tamano: K * PG, orden: 6, semilla: (p.semilla * 29 + np * 7) % 997,
          color: (i) => cRopaCalle[Math.floor(hz(i, 76) * cRopaCalle.length) % cRopaCalle.length] }) : null;

        // los eventos «fase» de esta pieza: antes del primero de cada fase, esa fase vale 0 (nada antes de la voz)
        const t0 = {};
        for (const ev of (ctx.M.eventos || [])) if (ev.tipo === "fase" && ev.pieza === p.id) t0[ev.nombre] = Math.min(t0[ev.nombre] === undefined ? 1e9 : t0[ev.nombre], ev.t);
        const s = { id: p.id, p, M, K, W2, D2, E, vec, mats, vivos, uPx, uT, plano, matPlano, rollo, mPin, moviles, sentados, flDib, extra, flExt, OFI, flOfi,
          est, flAyu, flJefe, transeuntes, flCalle, t0, noche, estado: {} };
        MAQ.OFICINAPLANOS.piezas[p.id] = { W2, E, estado: () => Object.assign({}, s.estado) };
        return s;
      });
    },
    en(t, lista, ctx) {
      const { clamp, THREE } = ctx;
      const mB = new THREE.Matrix4(), va = new THREE.Vector3(), vb = new THREE.Vector3(), vn = new THREE.Vector3();
      const nrm = (a) => { const l = Math.hypot(a[0], a[1]) || 1; return [a[0] / l, a[1] / l]; };
      const mezcla = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
      for (const s of lista) {
        const p = s.p;
        const fz = (n, par) => {
          if (ctx.faseEscrita && ctx.faseEscrita(s.id, n)) return clamp(+ctx.fase(s.id, n) || 0, 0, 1);
          const a = s.t0[n]; return a !== undefined && t < a ? 0 : clamp(+par, 0, 1);
        };
        const fC = fz("colgar", p.colgar), fE = fz("espiral", p.espiral), fD = fC > 0 ? 1 : fz("desenrollar", p.desenrollar);
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo && !(m.uniforms.uBrillo.value > 1.5)) m.uniforms.uBrillo.value = 1 + 0.25 * kb;
        for (const m of s.vivos) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.6 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;

        // ---- EL PLANO: dónde va (en la mesa, en el aire, contra el muro) y cuánto está dibujado
        let pu = UT, ph = HT + 0.004, th = 0;
        const k1 = s3(fC / 0.12), k2 = s3((fC - 0.12) / 0.43), k3 = s3((fC - 0.55) / 0.27);
        if (fC > 0 && fC <= 0.55) { ph = HT + 0.004 + (HE0 - HT - 0.004) * k1; pu = UT + (UE + PD / 2 - UT) * k2; }
        else if (fC > 0.55) { th = k3 * Math.PI / 2; const he = HE0 + (HE1 - HE0) * k3; pu = UE + (PD / 2) * Math.cos(th); ph = he - (PD / 2) * Math.sin(th); }
        const A3 = s.vec(0, 1, 0), B3 = s.vec(-Math.cos(th), 0, Math.sin(th)), N3 = s.vec(Math.sin(th), 0, Math.cos(th));
        va.set(...A3); vb.set(...B3); vn.set(...N3);
        mB.makeBasis(va, vb, vn);
        s.plano.quaternion.setFromRotationMatrix(mB);
        s.plano.position.set(...s.E(pu, 0, ph));
        s.plano.scale.set(PW * s.M, PD * s.M, 1);
        const U = s.matPlano.uniforms;
        U.uDes.value = fD;
        U.uTip.value = fE > 0 ? fE * TMAX : -1;
        U.uPunta.value = fE > 0 && fE < 1 ? 1 : 0;
        U.uL.value = ctx.sombra(N3[0], N3[1], N3[2]);
        U.uEmit.value = s.noche ? (fC > 0.5 ? 0.09 : 0.15) : 0;
        U.uBrillo.value = 1 + 0.4 * kb;
        s.plano.visible = fD > 0.002;
        // el rollo: en la orilla de lo desenrollado, más delgado mientras avanza
        const rr = 0.012 + 0.045 * Math.sqrt(Math.max(0, 1 - fD));
        s.rollo.visible = fC <= 0 && fD < 0.995;
        if (s.rollo.visible) {
          s.rollo.quaternion.setFromRotationMatrix(mB);
          s.rollo.position.set(...s.E(UT + PD / 2 - fD * PD, 0, HT + rr));
          s.rollo.scale.set(PW * 1.02 * s.M, rr * s.M, rr * s.M);
        }
        s.mPin.visible = fC >= 0.84;
        s.estado = { desenrollar: fD, espiral: fE, colgar: fC, plano: { u: pu, h: ph, giro: th } };

        // ---- las reglas T y las escuadras: cambian de sitio cada pocos segundos y quedan quietas entre cambios
        for (const mv of s.moviles) {
          const st = mv.st, q = t / st.per + st.fase, n = Math.floor(q), f = q - n;
          const S = (m) => -0.22 + 0.4 * ctx.hash(m * 13 + st.i * 101, 77);
          const sT = S(n) + (S(n + 1) - S(n)) * s3((f - 0.8) / 0.2);
          const q2 = t / st.per2 + st.fase * 1.7, n2 = Math.floor(q2), f2 = q2 - n2;
          const A = (m) => -0.32 + 0.48 * ctx.hash(m * 17 + st.i * 37, 78);
          const aE = A(n2) + (A(n2 + 1) - A(n2)) * s3((f2 - 0.75) / 0.25);
          mv.mT.position.set(...st.F.T(0, sT, 0));
          mv.mE.position.set(...st.F.T(aE, sT, 0));
        }

        // ---- la gente
        s.sentados.forEach((st, i) => { const [x, y] = s.W2(st.ud, st.vc), [dx, dy] = s.D2(-1, 0); s.flDib.poner(i, x, y, dx, dy, 1, 0, 0); });
        s.flDib.listo();
        if (s.flExt) { s.extra.forEach((e, i) => { const [x, y] = s.W2(e.u, e.v), [dx, dy] = s.D2(e.du, e.dv); s.flExt.poner(i, x, y, dx, dy, 1, 0, 0); }); s.flExt.listo(); }
        if (s.flOfi) { s.OFI.forEach((o, i) => { const [x, y] = s.W2(o.u, o.v), [dx, dy] = s.D2(o.du, o.dv); s.flOfi.poner(i, x, y, dx, dy, 1, 0, 0); }); s.flOfi.listo(); }
        // los ayudantes: alisan el plano; con «colgar» lo levantan, lo llevan, lo suben contra el corcho y se apartan
        const dMuro = (sd) => nrm([-0.45, -0.89 * sd]);
        [-1, 1].forEach((sd, i) => {
          let pos, dir, vel = 0;
          if (fC <= 0) { pos = [UT, sd * 1.72]; dir = [0, -sd]; s.est.ayu[i] = { nombre: "clasificar", mesa: HT / PG, periodo: 2.6 + 0.5 * i }; }
          else if (fC <= 0.12) { pos = [UT, sd * (1.72 - 0.1 * k1)]; dir = [0, -sd]; s.est.ayu[i] = { nombre: "empujar", alto: ph / PG }; }
          else if (fC <= 0.55) { pos = [pu, sd * 1.62]; dir = [0, -sd]; vel = k2 > 0.02 && k2 < 0.98 ? 0.7 : 0; s.est.ayu[i] = { nombre: "empujar", alto: ph / PG }; }
          else if (fC <= 0.86) { const d = nrm(mezcla([0, -sd], dMuro(sd), k3)); pos = [pu - d[0] * 0.52, sd * PW / 2 - d[1] * 0.52]; dir = d; s.est.ayu[i] = { nombre: "empujar", alto: ph / PG }; }
          else {
            const k = s3((fC - 0.86) / 0.14), d0 = dMuro(sd), p0 = [UE - d0[0] * 0.52, sd * PW / 2 - d0[1] * 0.52];
            pos = mezcla(p0, [UE + 0.95, sd * 1.75], k); dir = nrm(mezcla(d0, [-1, 0], k));
            s.est.ayu[i] = k < 0.3 ? { nombre: "empujar", alto: ph / PG } : "de_pie";
          }
          const [x, y] = s.W2(pos[0], pos[1]), [dx, dy] = s.D2(dir[0], dir[1]);
          s.flAyu.poner(i, x, y, dx, dy, 1, 0, vel);
        });
        s.flAyu.listo();
        // el jefe: en el ventanal; con «desenrollar» camina a la mesa; señala mientras se dibuja la espiral; al colgar, a un lado
        if (s.flJefe) {
          let pos, dir, vel = 0;
          const alPlano = (P) => nrm([UT - P[0], 0 - P[1]]);
          if (fC > 0) {
            const k = s3(fC / 0.2), anda = k > 0.01 && k < 0.99;
            pos = mezcla(JT, JA, k); dir = anda ? nrm([JA[0] - JT[0], JA[1] - JT[1]]) : nrm([UE - JA[0], -JA[1]]);
            s.est.jefe = anda ? "caminar" : "de_pie"; vel = anda ? 1.3 : 0;
          } else if (fD <= 0) { pos = JW; dir = [-1, 0]; s.est.jefe = "de_pie"; }
          else {
            const k = s3(fD / 0.85), anda = k < 0.99, ruta = nrm([JT[0] - JW[0], JT[1] - JW[1]]);
            pos = mezcla(JW, JT, k);
            const gi = s3((k - 0.82) / 0.18); dir = nrm(mezcla(k < 0.02 ? mezcla([-1, 0], ruta, k / 0.02) : ruta, alPlano(JT), gi));
            s.est.jefe = anda ? "caminar" : fE > 0 && fE < 1 ? { nombre: "gesticular", periodo: 1.1 } : fE >= 1 ? "hablar" : "de_pie";
            vel = anda ? 1.2 : 0;
          }
          const [x, y] = s.W2(pos[0], pos[1]), [dx, dy] = s.D2(dir[0], dir[1]);
          s.flJefe.poner(0, x, y, dx, dy, 1, 0, vel); s.flJefe.listo();
        }
        // la gente de la calle: va y viene por su acera (posición = función de t), se asoma y se va en los extremos
        if (s.flCalle) {
          s.transeuntes.forEach((g, i) => {
            const L = 60, v = (((g.v0 + g.sp * t) % L) + L) % L - 30, k = clamp((30 - Math.abs(v)) / 2, 0, 1);
            const [x, y] = s.W2(g.u, v), [dx, dy] = s.D2(0, Math.sign(g.sp));
            s.flCalle.poner(i, x, y, dx, dy, k, 0, Math.abs(g.sp));
          });
          s.flCalle.listo();
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
