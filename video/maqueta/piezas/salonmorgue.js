// Pieza «salonmorgue» (ficha: salonmorgue.json; reglas: scripts/maqueta_tipos/salonmorgue.py): un trozo GENÉRICO de ladera
// de barrio con una VEREDA empinada de gradas entre casas de block, madera y lámina, que sube a un SALÓN COMUNAL sencillo
// (galera de block con techo de lámina a dos aguas) cuya PUERTA se abre; adentro, en hilera, quedan BULTOS cubiertos sin
// ningún detalle. Centrada en `lugar` (la puerta del salón) y orientada por `rumbo` (u: de la puerta ladera abajo por la
// vereda; v: a su izquierda). Todo en METROS locales × `tamano`. Nada de esto afirma un lugar real: trazo, salón y casas
// son genéricos; ni sangre ni cuerpos: solo bultos bajo sábanas.
// Lo que se mueve (función pura de t, nada se acumula): con `puerta_s` las dos hojas se abren hacia adentro; con `bajan_s`
// los bomberos (muñecos sin rostro ni rótulos, de un mismo tono) bajan en fila por la vereda y salen por abajo; con
// `suben_s` las camillas cubiertas suben por la vereda cargadas por bomberos y vecinos, entran al salón y su bulto queda en
// la hilera; quienes cargaron se quedan en la explanada. Los demás vecinos miran desde sus puertas; las copas se mecen.
// De noche (ES.noche): ventanas y puertas encendidas, el foco de la entrada y el salón por dentro.
// Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin). «resaltar» la pieza aviva la puerta, las camillas y los bultos.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const BASE = 0.1;
  const H0 = 10, UA = -2, UB = 28;                 // la explanada a H0 hasta UA; la ladera baja recta hasta UB
  const U0 = -16, U1 = 31, V0 = -17, V1 = 17;
  const UP = -4.5;                                 // la fachada del salón (la puerta)
  const SU0 = -13, SV = 7.5, HS = 3.4, HR = 1.5;   // el salón: fondo, medio ancho, alero y caballete
  const HF = H0 + 0.15;                            // el piso del salón
  const LS = 0.7;                                  // la huella de cada grada
  const UBU = -9.0;                                // la hilera de bultos (centro en u)
  const zg = (u) => (u <= UA ? H0 : u >= UB ? 0 : H0 * (UB - u) / (UB - UA));
  const vc = (u) => (u > UA ? 0.9 * Math.sin((u - UA) / 6) : 0);
  const gradaTop = (u) => { const j = Math.floor((u - UA) / LS); return zg(UA + j * LS) + 0.03; };
  // la altura de lo que pisa la gente en u (m sobre el suelo del mundo, sin BASE)
  const pie = (u) => (u >= UB ? 0.05 : u > UA ? gradaTop(u) : u > UP ? H0 + 0.12 : HF);
  // la ruta de la vereda, de abajo hasta dentro del salón (u, v)
  const RUTA = (() => {
    const p = [];
    for (let u = UB + 2.5; u > UA; u -= 0.75) p.push([u, vc(u)]);
    p.push([UA, 0], [-3.4, 0], [UP, 0], [-7.4, 0]);
    return p;
  })();
  const poli = (pts) => {
    const S = [0];
    for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const L = S[S.length - 1];
    const at = (s) => {
      const x = Math.max(0, Math.min(L, s));
      let i = 1; while (i < S.length - 1 && S[i] < x) i++;
      const a = pts[i - 1], b = pts[i], f = (x - S[i - 1]) / ((S[i] - S[i - 1]) || 1);
      const du = b[0] - a[0], dv = b[1] - a[1], n = Math.hypot(du, dv) || 1;
      return { u: a[0] + du * f, v: a[1] + dv * f, du: du / n, dv: dv / n };
    };
    return { L, at, S };
  };
  const PR = poli(RUTA);
  const sEn = (u) => { let best = 0, bd = 1e9; for (let i = 0; i < RUTA.length; i++) { const d = Math.abs(RUTA[i][0] - u); if (d < bd) { bd = d; best = PR.S[i]; } } return best; };
  // los sitios de pie en la explanada (u, v): a la derecha quienes esperan; a la izquierda quienes ya cargaron
  const EXP = [];
  for (const v0 of [2.3, -2.3]) for (let c = 0; c < 6; c++) for (const u of [-3.7, -2.7]) EXP.push([u + 0.15 * (c % 2), Math.sign(v0) * (Math.abs(v0) + 0.85 * c)]);

  MAQ.PIEZAS.salonmorgue = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      const ico1 = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      const ico2 = new THREE.IcosahedronGeometry(1, 2).toNonIndexed().attributes.position.array;
      const c = new THREE.Color();
      // ---- los tonos (todos del estilo)
      const cTierra = lin(COL.tierra_media).lerp(tonos.arena, 0.25).multiplyScalar(oscuro ? 0.85 : 0.82);
      const cTierra2 = lin(COL.tierra_alta).lerp(lin(COL.tierra_media), 0.5).multiplyScalar(oscuro ? 0.7 : 0.72);
      const cPasto = tonos.verde.clone().lerp(tonos.campo2, 0.35).multiplyScalar(oscuro ? 1.15 : 0.88);
      const cCorte = lin(COL.tierra_media).lerp(tonos.suelo, 0.3).multiplyScalar(oscuro ? 0.9 : 0.62);
      const cCorte2 = cCorte.clone().multiplyScalar(0.8);
      const cPiso = tonos.pavimento.clone().lerp(tonos.arena, 0.2).multiplyScalar(oscuro ? 1.1 : 0.95);
      const cGrada = tonos.pavimento.clone().lerp(tonos.arena, 0.12).multiplyScalar(oscuro ? 1.15 : 1.0);
      const cConc = tonos.pavimento.clone().multiplyScalar(oscuro ? 1.0 : 0.82);
      const cJunta = cPiso.clone().multiplyScalar(0.7);
      const cBlock = tonos.muro.clone().lerp(tonos.pavimento, 0.45).multiplyScalar(oscuro ? 1.0 : 0.96);
      const cZocalo = tonos.muro.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.78);
      const pintas = [tonos.secundario, tonos.agua, tonos.arena, tonos.verde, lin(COL.costa)];
      const cMadera = lin(COL.tierra_alta).lerp(lin(COL.tierra_media), 0.55).multiplyScalar(oscuro ? 0.75 : 0.9);
      const cLamina = tonos.techo.clone().lerp(tonos.pavimento, 0.35);
      const cOxido = tonos.techo.clone().lerp(lin(COL.tierra_media), 0.55).multiplyScalar(0.85);
      const cMetal = tonos.asfalto.clone().lerp(tonos.pavimento, 0.5);
      const cOscuro = tonos.linea.clone().lerp(tonos.asfalto, 0.4);
      const cHueco = tonos.suelo.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.25);
      const cSabana = lin(COL.costa).lerp(tonos.arena, 0.08).multiplyScalar(oscuro ? 0.92 : 1.02);
      const cAcento = lin(COL.acento).multiplyScalar(oscuro ? 1 : 0.92);
      const cLuz = lin(COL.luces);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.12).multiplyScalar(oscuro ? 1.5 : dia ? 0.85 : 0.95);
      const cBom = tonos.linea.clone().lerp(tonos.secundario, 0.22).multiplyScalar(oscuro ? 1.7 : 1.05);
      const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const D2 = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.suelo(x, y) + (h + BASE) * M, -y]; };
        const TL = (a, b, h) => [a * M, h * M, -b * M];
        const VD = (s) => [-uy * s, 0, -ux * s];
        const UD = (s) => [ux * s, 0, -uy * s];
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
        const cil = (acc, u, v, h0, h1, rr, seg, col, tapa) => {
          const C = E(u, v, (h0 + h1) / 2);
          for (let i = 0; i < seg; i++) {
            const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg;
            const P = [E(u + rr * Math.cos(a0), v + rr * Math.sin(a0), h0), E(u + rr * Math.cos(a1), v + rr * Math.sin(a1), h0),
              E(u + rr * Math.cos(a1), v + rr * Math.sin(a1), h1), E(u + rr * Math.cos(a0), v + rr * Math.sin(a0), h1)];
            cara(acc, P, col, [0, 1, 2].map((j) => (P[0][j] + P[1][j]) / 2 - C[j]));
            if (tapa) { const Tp = E(u, v, h1); cara(acc, [P[3], P[2], Tp, Tp], tapa, [0, 1, 0]); }
          }
        };
        const barra = (acc, A, B, rr, col, seg = 6) => {
          const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
          let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1); p1 = p1.map((x) => x / pl);
          const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
          for (let i = 0; i < seg; i++) {
            const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg, o = (t) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr);
            const va = o(t0), vb = o(t1), nm = o((t0 + t1) / 2);
            cara(acc, [[A[0] + va[0], A[1] + va[1], A[2] + va[2]], [A[0] + vb[0], A[1] + vb[1], A[2] + vb[2]],
              [B[0] + vb[0], B[1] + vb[1], B[2] + vb[2]], [B[0] + va[0], B[1] + va[1], B[2] + va[2]]], col, nm);
          }
        };
        const mats = [], vivos = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        const suelo = malla.nueva(), rayas = malla.nueva(), muros = malla.nueva(), solido = malla.nueva(), techo = malla.nueva();
        const huecos = malla.nueva(), focos = malla.nueva(), veg = malla.nueva(), corte = malla.nueva();
        const brillos = [];
        const cercaVereda = (u, v) => u > UA - 0.5 && Math.abs(v - vc(u)) < 1.4;

        // ================= el terreno: la explanada arriba, la ladera recta, el pie; pasto ralo y tierra pisada
        for (let u = U0; u < U1 - 1e-6; u += 1) for (let v = V0; v < V1 - 1e-6; v += 1) {
          const u1 = Math.min(U1, u + 1), v1 = Math.min(V1, v + 1), um = (u + u1) / 2, vm = (v + v1) / 2, k = Math.round(u) * 131 + Math.round(v);
          const parche = hz(Math.floor(u / 3) * 37 + Math.floor(v / 3), 1);
          let col = parche < 0.45 ? cPasto : cTierra;
          if (cercaVereda(um, vm) || (um > UB && Math.abs(vm) < 3)) col = cTierra2;
          if (um > UA && um < UB && Math.abs(Math.abs(vm) - 16) < 1.2 && hz(k, 2) < 0.6) col = cTierra2;     // relleno suelto en las orillas
          col = col.clone().multiplyScalar(0.9 + 0.14 * hz(k, 3));
          // la quiebra de la ladera cae justo en u = UA y UB: los vértices toman su altura
          cara(suelo, [E(u, v, zg(u)), E(u1, v, zg(u1)), E(u1, v1, zg(u1)), E(u, v1, zg(u))], col);
        }
        // el corte: paredes de tierra a los lados y atrás (bloque-diagrama), con una franja de tierra vegetal arriba
        for (const s of [-1, 1]) {
          const v = s < 0 ? V0 : V1;
          for (let u = U0; u < U1 - 1e-6; u += 1) {
            const u1 = Math.min(U1, u + 1), z0 = zg(u), z1 = zg(u1);
            cara(corte, [E(u, v, -BASE), E(u1, v, -BASE), E(u1, v, Math.max(-BASE, z1 - 0.45)), E(u, v, Math.max(-BASE, z0 - 0.45))], cCorte.clone().multiplyScalar(0.92 + 0.12 * hz(Math.round(u) + s * 50, 4)), VD(s));
            cara(corte, [E(u, v, Math.max(-BASE, z0 - 0.45)), E(u1, v, Math.max(-BASE, z1 - 0.45)), E(u1, v, z1), E(u, v, z0)], cCorte2, VD(s));
            if (z0 > 2) for (let i = 0; i < 2; i++) { const h = z0 * (0.3 + 0.35 * i) + 0.4 * hz(Math.round(u) + i * 9, 5); cara(corte, [E(u, v + s * 0.005, h), E(u1, v + s * 0.005, h - 0.33), E(u1, v + s * 0.005, h - 0.25), E(u, v + s * 0.005, h + 0.08)], cCorte2, VD(s)); }
          }
        }
        cara(corte, [E(U0, V0, -BASE), E(U0, V1, -BASE), E(U0, V1, H0 - 0.45), E(U0, V0, H0 - 0.45)], cCorte, UD(-1));
        cara(corte, [E(U0, V0, H0 - 0.45), E(U0, V1, H0 - 0.45), E(U0, V1, H0), E(U0, V0, H0)], cCorte2, UD(-1));
        for (let i = 0; i < 3; i++) { const h = 1.6 + 2.9 * i + 0.5 * hz(i, 6); cara(corte, [E(U0 - 0.005, V0, h), E(U0 - 0.005, V1, h + 0.3), E(U0 - 0.005, V1, h + 0.4), E(U0 - 0.005, V0, h + 0.1)], cCorte2, UD(-1)); }

        // ================= la vereda: gradas de concreto, el pie con su losa y un pasamanos de tubo
        const NG = Math.ceil((UB - UA) / LS);
        for (let j = 0; j < NG; j++) {
          const ua = UA + j * LS, ub = Math.min(UB, ua + LS), vm = vc((ua + ub) / 2), top = zg(ua) + 0.03;
          cj(solido, ua, ub, vm - 0.85, vm + 0.85, zg(ub) - 0.3, top, cConc.clone().multiplyScalar(0.92 + 0.12 * hz(j, 7)), { tope: cGrada.clone().multiplyScalar(0.94 + 0.1 * hz(j, 8)) });
          cj(rayas, ub - 0.05, ub, vm - 0.85, vm + 0.85, top - 0.04, top + 0.004, cJunta);
          if (j % 3 === 1) {
            const pu = (ua + ub) / 2, pv = vm + 0.95;
            barra(solido, E(pu, pv, top - 0.05), E(pu, pv, top + 0.95), 0.025 * M, cMetal);
            const j2 = j + 3;
            if (j2 < NG) { const ua2 = UA + j2 * LS, pu2 = ua2 + LS / 2, pv2 = vc(pu2) + 0.95; barra(solido, E(pu, pv, top + 0.95), E(pu2, pv2, zg(ua2) + 0.03 + 0.95), 0.028 * M, cMetal); }
          }
        }
        cj(solido, UB, U1, vc(UB) - 0.9, vc(UB) + 0.9, -0.1, 0.05, cConc, { tope: cGrada });
        for (let u = UB + 1; u < U1; u += 1) cj(rayas, u - 0.02, u + 0.02, vc(UB) - 0.9, vc(UB) + 0.9, 0.05, 0.054, cJunta);

        // ================= las casas: block, block pintado o madera, sobre su zócalo; techo de lámina con piedras y maderas
        const casas = [];
        const FA = [[0.4, 5.2], [6.0, 11.0], [11.8, 16.6], [17.4, 22.2], [23.0, 27.4]];
        const FB = [[1.0, 6.4], [7.4, 12.6], [13.6, 19.0], [20.0, 26.0]];
        for (const s of [-1, 1]) {
          FA.forEach(([a, b], i) => casas.push({ s, u0: a + 0.3 * hz(i + s * 20, 9), u1: b - 0.3 * hz(i + s * 20, 10), vn: 2.15, prof: 4.2 + 1.0 * hz(i + s * 20, 11), fila: 0 }));
          FB.forEach(([a, b], i) => casas.push({ s, u0: a + 0.3 * hz(i + s * 30, 12), u1: b - 0.3 * hz(i + s * 30, 13), vn: 8.4, prof: 4.6 + 1.6 * hz(i + s * 30, 14), fila: 1 }));
        }
        const puertas = [];   // dónde se para quien mira: [u, v, du, dv, h]
        casas.forEach((ca, k) => {
          const { s, u0, u1 } = ca, vA = s * ca.vn, vB = s * (ca.vn + ca.prof), v0 = Math.min(vA, vB), v1 = Math.max(vA, vB);
          const hf = zg(u0) + 0.15, madera = hz(k, 15) < 0.15, pintada = !madera && hz(k, 16) < 0.45, dos = hz(k, 17) < 0.2;
          const hw = 2.45 + 0.35 * hz(k, 18);
          const colM = madera ? cMadera.clone().multiplyScalar(0.9 + 0.2 * hz(k, 19))
            : pintada ? cBlock.clone().lerp(pintas[Math.floor(hz(k, 20) * pintas.length) % pintas.length], 0.45) : cBlock.clone().multiplyScalar(0.92 + 0.12 * hz(k, 21));
          // el zócalo (piedra y block) que la aplana sobre la ladera
          cj(solido, u0 - 0.05, u1 + 0.05, v0 - 0.05, v1 + 0.05, zg(u1) - 0.25, hf, cZocalo.clone().multiplyScalar(0.9 + 0.15 * hz(k, 22)), { tope: cZocalo });
          cj(muros, u0, u1, v0, v1, hf, hf + hw, colM);
          // juntas del block o tablas de la madera: anillos finos alrededor
          for (let h = hf + (madera ? 0.25 : 0.4); h < hf + hw - 0.1; h += madera ? 0.25 : 0.4) cj(rayas, u0 - 0.012, u1 + 0.012, v0 - 0.012, v1 + 0.012, h, h + 0.02, colM.clone().multiplyScalar(0.72), { sinTope: true });
          let top = hf + hw;
          cj(solido, u0 - 0.03, u1 + 0.03, v0 - 0.03, v1 + 0.03, top - 0.12, top, colM.clone().multiplyScalar(0.85), { sinTope: true });   // la solera
          if (dos) {   // la planta de arriba, de madera en tablas
            const h2 = 2.3, cm = cMadera.clone().multiplyScalar(0.88 + 0.2 * hz(k, 23));
            cj(muros, u0 + 0.1, u1 - 0.1, v0 + 0.1, v1 - 0.1, top, top + h2, cm);
            for (let h = top + 0.22; h < top + h2 - 0.05; h += 0.22) cj(rayas, u0 + 0.088, u1 - 0.088, v0 + 0.088, v1 - 0.088, h, h + 0.018, cm.clone().multiplyScalar(0.7), { sinTope: true });
            const wv = s > 0 ? v0 + 0.08 : v1 - 0.08, luz2 = noche && hz(k, 24) < 0.6;
            cj(luz2 ? focos : huecos, (u0 + u1) / 2 - 0.5, (u0 + u1) / 2 + 0.5, wv - 0.03, wv + 0.03, top + 0.9, top + 1.7, luz2 ? cLuz.clone().multiplyScalar(0.5) : cHueco);
            cj(luz2 ? focos : huecos, u1 - 0.12, u1 - 0.06, (v0 + v1) / 2 - 0.5, (v0 + v1) / 2 + 0.5, top + 0.9, top + 1.7, luz2 ? cLuz.clone().multiplyScalar(0.45) : cHueco);
            top += h2;
          }
          // la puerta hacia la vereda (o el callejón) y su descanso; la ventana con reja
          const vf = s > 0 ? v0 : v1, out = -s, du = u0 + 1.1;
          const luzP = noche && hz(k, 25) < 0.55;
          cj(luzP ? focos : huecos, du - 0.45, du + 0.45, vf, vf + out * 0.03, hf, hf + 2.0, luzP ? cLuz.clone().multiplyScalar(0.55) : cHueco);
          for (const e of [-1, 1]) cj(solido, du + e * 0.45 - 0.05, du + e * 0.45 + 0.05, vf, vf + out * 0.06, hf, hf + 2.05, cMadera.clone().multiplyScalar(0.8));
          cj(solido, du - 0.5, du + 0.5, vf, vf + out * 0.06, hf + 2.0, hf + 2.1, cMadera.clone().multiplyScalar(0.8));
          const dep = ca.fila === 0 ? 0.42 : 0.65;
          cj(solido, du - 0.6, du + 0.6, vf, vf + out * dep, zg(du + 0.6) - 0.2, hf, cConc, { tope: cGrada.clone().multiplyScalar(0.95) });
          if (luzP) brillos.push(E(du, vf + out * 0.4, hf + 1.4));
          puertas.push({ u: du, v: vf + out * dep * 0.55, du: 0, dv: out, h: hf, k });
          const ventana = (wu, wv, eje, luzOn) => {
            const w0 = wu - 0.55, w1 = wu + 0.55, h0 = hf + 1.0, h1 = hf + 1.9, col = luzOn ? cLuz.clone().multiplyScalar(0.42 + 0.2 * hz(k, 26)) : cHueco;
            if (eje === "v") {
              cj(luzOn ? focos : huecos, w0, w1, wv, wv + out * 0.03, h0, h1, col);
              for (let i = 0; i <= 5; i++) { const bu = w0 + (w1 - w0) * i / 5; barra(solido, E(bu, wv + out * 0.06, h0), E(bu, wv + out * 0.06, h1), 0.012 * M, cOscuro, 4); }
              cj(solido, w0 - 0.06, w1 + 0.06, wv, wv + out * 0.12, h0 - 0.08, h0, cZocalo);
            } else {
              cj(luzOn ? focos : huecos, u1, u1 + 0.03, wu - 0.55, wu + 0.55, h0, h1, col);
              for (let i = 0; i <= 5; i++) { const bv = wu - 0.55 + 1.1 * i / 5; barra(solido, E(u1 + 0.06, bv, h0), E(u1 + 0.06, bv, h1), 0.012 * M, cOscuro, 4); }
              cj(solido, u1, u1 + 0.12, wu - 0.61, wu + 0.61, h0 - 0.08, h0, cZocalo);
            }
            if (luzOn && hz(k, 27) < 0.5) brillos.push(eje === "v" ? E(wu, wv + out * 0.4, h0 + 0.5) : E(u1 + 0.4, wu, h0 + 0.5));
          };
          ventana(Math.min(u1 - 0.8, du + 2.0), vf, "v", noche && hz(k, 28) < 0.7);
          ventana((v0 + v1) / 2, 0, "u", noche && hz(k, 29) < 0.65);
          // el techo de lámina, a un agua (alto arriba de la ladera), con su canal: tiras alternas, alero y lo que lo pisa
          const o = 0.35, ta = top + 0.45, tb = top + 0.05, rust = hz(k, 30) < 0.55;
          const cT = (rust ? cOxido : cLamina).clone().multiplyScalar(0.92 + 0.12 * hz(k, 31));
          const hT = (u) => ta + (tb - ta) * (u - (u0 - o)) / (u1 - u0 + 2 * o);
          for (let v = v0 - o; v < v1 + o - 1e-6; v += 0.22) {
            const vv = Math.min(v1 + o, v + 0.22), t2 = cT.clone().multiplyScalar(Math.round((v - v0) / 0.22) % 2 ? 1.1 : 0.94);
            cara(techo, [E(u0 - o, v, hT(u0 - o)), E(u1 + o, v, hT(u1 + o)), E(u1 + o, vv, hT(u1 + o)), E(u0 - o, vv, hT(u0 - o))], t2);
          }
          cara(techo, [E(u1 + o, v0 - o, tb - 0.06), E(u1 + o, v1 + o, tb - 0.06), E(u1 + o, v1 + o, tb), E(u1 + o, v0 - o, tb)], cT.clone().multiplyScalar(0.7), UD(1));
          for (let i = 0; i < 2 + Math.floor(hz(k, 32) * 3); i++) {   // piedras
            const pu = u0 + (u1 - u0) * hz(k * 7 + i, 33), pv = v0 + (v1 - v0) * hz(k * 7 + i, 34), sz = 0.14 + 0.1 * hz(k * 7 + i, 35);
            gema(techo, ico1, E(pu, pv, hT(pu) + sz * 0.5), sz, sz * 0.7, sz, hz(i, 36) * 3, cZocalo.clone().multiplyScalar(0.8 + 0.3 * hz(i + k, 37)));
          }
          for (let i = 0; i < 1 + Math.floor(hz(k, 38) * 2); i++) {   // maderas
            const pv = v0 + (v1 - v0) * (0.2 + 0.6 * hz(k * 5 + i, 39)), pa = u0 + 0.3, pb = u1 - 0.3 - (u1 - u0) * 0.3 * hz(i, 40);
            barra(techo, E(pa, pv, hT(pa) + 0.05), E(pb, pv + 0.4 * (hz(i + k, 41) - 0.5), hT(pb) + 0.05), 0.05 * M, cMadera.clone().multiplyScalar(0.75), 4);
          }
          if (hz(k, 42) < 0.18) {   // una silla vieja tirada en el techo
            const su = (u0 + u1) / 2 + 0.6, sv = (v0 + v1) / 2, sh = hT(su);
            for (const [a, b] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) barra(techo, E(su + a, sv + b, sh), E(su + a * 0.8, sv + b, sh + 0.42), 0.018 * M, cMadera, 4);
            cj(techo, su - 0.24, su + 0.24, sv - 0.24, sv + 0.24, sh + 0.42, sh + 0.46, cMadera);
            for (const b of [-0.2, 0.2]) barra(techo, E(su - 0.22, sv + b, sh + 0.44), E(su - 0.34, sv + b, sh + 0.9), 0.018 * M, cMadera, 4);
          }
          ca.hf = hf; ca.v0 = v0; ca.v1 = v1; ca.top = top;
        });
        // arbustos en los patios del fondo y basura suelta en las orillas
        for (let i = 0; i < 26; i++) {
          const s = i % 2 ? 1 : -1, u = 0.5 + 27 * hz(i, 43), v = s * (15.2 + 1.5 * hz(i, 44)), sz = 0.4 + 0.45 * hz(i, 45);
          gema(veg, ico1, E(u, v, zg(u) + sz * 0.4), sz, sz * 0.75, sz, hz(i, 46) * 3, cCopa.clone().multiplyScalar(0.7 + 0.35 * hz(i, 47)), 0.2);
        }
        for (let i = 0; i < 40; i++) {
          const s = i % 2 ? 1 : -1, u = 1 + 26 * hz(i, 48), v = s * (16.0 + 0.9 * hz(i, 49)), a = 0.12 + 0.25 * hz(i, 50);
          const col = [cMetal, cSabana.clone().multiplyScalar(0.7), cTierra2, tonos.secundario.clone().multiplyScalar(0.7)][i % 4];
          cj(solido, u - a, u + a, v - a * 0.7, v + a * 0.7, zg(u) - 0.05, zg(u) + a * 0.8, col.clone().multiplyScalar(0.8 + 0.3 * hz(i, 51)));
        }

        // ================= el salón comunal: losa y explanada, muros de block, ventanas con reja, techo a dos aguas
        cj(solido, SU0 - 0.4, UA, -SV - 0.7, SV + 0.7, H0 - 0.35, H0 + 0.12, cConc, { tope: cPiso });
        for (let v = -SV; v <= SV + 1e-6; v += 1.5) cj(rayas, UP, UA, v - 0.015, v + 0.015, H0 + 0.12, H0 + 0.124, cJunta);
        cj(solido, SU0, UP, -SV, SV, H0 + 0.12, HF, cPiso.clone().multiplyScalar(noche ? 1.25 : 1.06));
        const T = 0.2, cS = cBlock.clone().lerp(lin(COL.costa), 0.25).multiplyScalar(1.02), cS2 = cS.clone().multiplyScalar(0.97);
        const juntas = (u0, u1, v0, v1, h0, h1) => { for (let h = h0 + 0.4; h < h1 - 0.05; h += 0.4) cj(rayas, u0 - 0.01, u1 + 0.01, v0 - 0.01, v1 + 0.01, h, h + 0.02, cS.clone().multiplyScalar(0.78), { sinTope: true }); };
        const seg = (u0, u1, v0, v1, h0, h1, col = cS) => { cj(muros, u0, u1, v0, v1, HF + h0, HF + h1, col); juntas(u0, u1, v0, v1, HF + h0, HF + h1); };
        // el frente (u = UP): puerta de 3.2 m y dos ventanas grandes
        const FU0 = UP - T, DV = 1.6, DH = 2.7, WV0 = 3.2, WV1 = 6.0, WH0 = 1.0, WH1 = 2.3;
        for (const s of [-1, 1]) {
          const a = (x) => s * x;
          seg(FU0, UP, a(WV1), a(SV), 0, HS);
          seg(FU0, UP, a(WV0), a(WV1), 0, WH0);
          seg(FU0, UP, a(WV0), a(WV1), WH1, HS);
          seg(FU0, UP, a(DV), a(WV0), 0, HS);
          // la ventana: reja de barrotes y marco
          for (let i = 0; i <= 12; i++) { const bv = a(WV0 + (WV1 - WV0) * i / 12); barra(solido, E(UP - 0.1, bv, HF + WH0), E(UP - 0.1, bv, HF + WH1), 0.014 * M, cOscuro, 4); }
          for (const h of [WH0 + 0.02, (WH0 + WH1) / 2, WH1 - 0.02]) barra(solido, E(UP - 0.1, a(WV0), HF + h), E(UP - 0.1, a(WV1), HF + h), 0.02 * M, cOscuro, 4);
          cj(solido, UP - 0.02, UP + 0.12, a(WV0 - 0.08), a(WV1 + 0.08), HF + WH0 - 0.08, HF + WH0, cZocalo);
        }
        seg(FU0, UP, -DV, DV, DH, HS);
        // el marco de la puerta y el escalón
        for (const s of [-1, 1]) cj(solido, UP - 0.25, UP + 0.05, s * DV - 0.08, s * DV + 0.08, HF, HF + DH + 0.08, cMetal);
        cj(solido, UP - 0.25, UP + 0.05, -DV - 0.08, DV + 0.08, HF + DH, HF + DH + 0.1, cMetal);
        cj(solido, UP, UP + 0.45, -DV - 0.2, DV + 0.2, H0 + 0.12, HF + 0.02, cGrada);
        // los costados y el fondo, con ventanas de banda arriba (huecos que de noche se encienden)
        for (const s of [-1, 1]) {
          const v0 = s * SV, v1 = s * (SV - T);
          seg(SU0, UP, v0, v1, 0, 2.3, cS2);
          seg(SU0, UP, v0, v1, 2.9, HS, cS2);
          for (let u = SU0; u < UP - 1e-6; u += 1.7) {
            const ua = u, ub = Math.min(UP, u + 1.7);
            seg(ua, ua + 0.35, v0, v1, 2.3, 2.9, cS2);
            cj(noche ? focos : huecos, ua + 0.35, ub, v0, v0 + s * 0.02, HF + 2.3, HF + 2.9, noche ? cLuz.clone().multiplyScalar(0.5) : cHueco);
          }
        }
        seg(SU0, SU0 + T, -SV, SV, 0, HS, cS2);
        // los hastiales: triángulos de block bajo el caballete, al frente y atrás
        for (const [ua, ub, ref] of [[UP, FU0, 1], [SU0, SU0 + T, -1]]) {
          for (const uu of [ua, ub]) cara(muros, [E(uu, -SV, HF + HS), E(uu, SV, HF + HS), E(uu, 0, HF + HS + HR), E(uu, 0, HF + HS + HR)], cS, UD(uu === ua ? ref : -ref));
          for (let h = HF + HS + 0.4; h < HF + HS + HR - 0.1; h += 0.4) { const w = SV * (1 - (h - HF - HS) / HR); cj(rayas, Math.min(ua, ub) - 0.01, Math.max(ua, ub) + 0.01, -w, w, h, h + 0.02, cS.clone().multiplyScalar(0.78), { sinTope: true }); }
        }
        // el techo de lámina a dos aguas (caballete a lo largo de u), con aleros, cumbrera y tablas de remate
        const RU0 = SU0 - 0.5, RU1 = UP + 0.6, RV = SV + 0.6, hEave = HF + HS - 0.6 * HR / SV;
        for (const s of [-1, 1]) {
          for (let u = RU0; u < RU1 - 1e-6; u += 0.24) {
            const u1 = Math.min(RU1, u + 0.24), t2 = cLamina.clone().multiplyScalar((Math.round((u - RU0) / 0.24) % 2 ? 1.08 : 0.93) * (0.97 + 0.05 * hz(Math.round(u * 5), 52)));
            cara(techo, [E(u, s * RV, hEave), E(u1, s * RV, hEave), E(u1, 0, HF + HS + HR + 0.05), E(u, 0, HF + HS + HR + 0.05)], t2);
          }
          barra(techo, E(RU0, s * RV, hEave - 0.05), E(RU1, s * RV, hEave - 0.05), 0.06 * M, cMadera.clone().multiplyScalar(0.8), 4);
          for (const uu of [RU0, RU1]) barra(techo, E(uu, s * RV, hEave - 0.04), E(uu, 0, HF + HS + HR + 0.02), 0.06 * M, cMadera.clone().multiplyScalar(0.85), 4);
        }
        cj(techo, RU0, RU1, -0.18, 0.18, HF + HS + HR + 0.02, HF + HS + HR + 0.12, cLamina.clone().multiplyScalar(0.8));
        // el foco sobre la puerta y la luz de adentro
        cj(solido, UP + 0.02, UP + 0.3, -0.15, 0.15, HF + DH + 0.25, HF + DH + 0.32, cMetal);
        cil(noche ? focos : solido, UP + 0.2, 0, HF + DH + 0.17, HF + DH + 0.25, 0.1, 12, noche ? cLuz : cMetal, null);
        if (noche) { brillos.push(E(UP + 0.5, 0, HF + DH + 0.05)); brillos.push(E(-8.5, 0, HF + 2.9)); brillos.push(E(-8.5, 0, HF + 1.2)); }
        cil(noche ? focos : solido, -8.5, 0, HF + HS - 0.05, HF + HS, 0.12, 12, noche ? cLuz : cMetal, null);

        // ================= los árboles (las copas se mecen)
        const arboles = [];
        for (const [au, av, k] of [[-3.0, 11.8, 0], [-11.5, -11.0, 1], [-14.0, 12.5, 2], [26.0, -12.5, 3]]) {
          const h0 = zg(au), ht = 2.6 + 0.8 * hz(k, 53);
          cil(veg, au, av, h0 - 0.1, h0 + ht, 0.17, 12, cTronco, null);
          const copa = malla.nueva(), Pv = E(au, av, h0 + ht);
          for (let b = 0; b < 3; b++) { const a = TAU * (b / 3 + hz(b + k * 5, 54) * 0.2); barra(copa, Pv, E(au + Math.cos(a), av + Math.sin(a), h0 + ht + 1.1), 0.08 * M, cTronco, 5); }
          for (let i = 0; i < 14; i++) {
            const a = TAU * hz(i + k * 40, 55), rr = 1.8 * Math.sqrt(hz(i + k * 40, 56)), hh = h0 + ht + 1.2 + 1.3 * hz(i + k * 40, 57), sz = 0.85 + 0.65 * hz(i + k * 40, 58);
            gema(copa, ico1, E(au + rr * Math.cos(a), av + rr * Math.sin(a), hh), sz, sz * 0.72, sz, hz(i, 59) * 3, cCopa.clone().multiplyScalar(0.82 + 0.3 * hz(i + k * 40, 60)), 0.25);
          }
          const g = malla.geometria(copa); g.translate(-Pv[0], -Pv[1], -Pv[2]);
          const mat = malla.material(); mats.push(mat);
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 3; m.position.set(Pv[0], Pv[1], Pv[2]); scene.add(m);
          arboles.push({ m, f: hz(k, 61) * TAU, ax: [ux, -uy] });
        }

        // ================= las mallas fijas
        poner(suelo, { desfase: 2 }, 2);
        poner(corte, {}, 2);
        poner(rayas, { desfase: 3 }, 3);
        poner(muros, {}, 3);
        poner(techo, {}, 3);
        poner(solido, { desfase: 1 }, 3);
        poner(veg, {}, 3);
        poner(huecos, { desfase: 2 }, 3);
        const matFoc = poner(focos, { desfase: 3 }, 4); if (matFoc) matFoc.uniforms.uBrillo.value = noche ? 1.7 : 1;

        // ---- las dos hojas de la puerta (lámina con costillas), con la bisagra en el origen
        const hoja = (sg) => {
          const acc = malla.nueva(), b0 = sg > 0 ? 0.03 : -1.57, b1 = sg > 0 ? 1.57 : -0.03;
          caja(acc, TL, -0.03, 0.03, b0, b1, 0.02, DH - 0.04, cMetal.clone().lerp(cS, 0.35));
          for (let h = 0.35; h < DH - 0.2; h += 0.45) caja(acc, TL, -0.045, 0.045, b0 + 0.05, b1 - 0.05, h, h + 0.05, cMetal.clone().multiplyScalar(0.85));
          caja(acc, TL, -0.06, 0.06, sg > 0 ? b1 - 0.12 : b0 + 0.04, sg > 0 ? b1 - 0.04 : b0 + 0.12, 1.0, 1.15, cOscuro);
          const mat = malla.material(); mats.push(mat); vivos.push(mat);
          const m = new THREE.Mesh(malla.geometria(acc), mat); m.frustumCulled = false; m.renderOrder = 5; scene.add(m); return m;
        };
        const hojas = [hoja(1), hoja(-1)];
        const bis = [E(UP - 0.12, -DV, HF), E(UP - 0.12, DV, HF)];

        // ---- el bulto cubierto (sin forma de nada: un lomo bajo la sábana), en sus ejes
        const bulto = (acc, h) => {
          caja(acc, TL, -0.95, 0.95, -0.33, 0.33, h - 0.1, h + 0.06, cSabana.clone().multiplyScalar(0.9), { tope: cSabana.clone().multiplyScalar(0.96) });
          gema(acc, ico2, TL(0, 0, h + 0.06), 0.88, 0.17, 0.27, 0, cSabana, 0.15);
        };
        const NC = clamp(p.camillas | 0, 0, 6);
        const camillas = [], bultos = [];
        const accC = malla.nueva();
        for (const b of [-0.3, 0.3]) barra(accC, TL(-1.18, b, 0), TL(1.18, b, 0), 0.025 * M, cMadera.clone().multiplyScalar(0.8));
        for (const a of [-0.95, 0.95]) barra(accC, TL(a, -0.3, 0), TL(a, 0.3, 0), 0.02 * M, cMadera.clone().multiplyScalar(0.8));
        caja(accC, TL, -0.95, 0.95, -0.29, 0.29, -0.03, 0.01, cAcento.clone().lerp(cMetal, 0.45));
        bulto(accC, 0.12);
        for (const a of [-0.45, 0.45]) caja(accC, TL, a - 0.04, a + 0.04, -0.36, 0.36, 0.0, 0.26, cOscuro);
        const gC = malla.geometria(accC);
        const accB = malla.nueva();
        caja(accB, TL, -1.0, 1.0, -0.38, 0.38, 0, 0.05, cMadera.clone().multiplyScalar(0.7));
        bulto(accB, 0.12);
        const gB = malla.geometria(accB);
        const matC = malla.material(); mats.push(matC); vivos.push(matC);
        const slots = [];
        for (let i = 0; i < NC; i++) {
          const m = new THREE.Mesh(gC, matC); m.frustumCulled = false; m.renderOrder = 5; m.visible = false; scene.add(m); camillas.push(m);
          const b = new THREE.Mesh(gB, matC); b.frustumCulled = false; b.renderOrder = 5; scene.add(b); bultos.push(b);
          const sv = (i - (NC - 1) / 2) * 1.0;
          slots.push(sv);
          b.position.set(...E(UBU, sv, HF + 0.005)); b.rotation.set(0, Math.atan2(uy, ux), 0);
        }

        // ---- los puntos de luz (de noche)
        const uPx = { value: 1 }, uT = { value: 0 };
        if (brillos.length) {
          const g = new THREE.BufferGeometry(), pos = new Float32Array(brillos.length * 3), fa = new Float32Array(brillos.length);
          brillos.forEach((b, i) => { pos.set(b, i * 3); fa[i] = hz(i, 62); });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 1));
          const mB = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uTam: { value: 2.4 * M }, cA: { value: cLuz.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx, uTam, uT; attribute float aF; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uTam * uPx / max(1e-3, -mv.z), 1.5, 30.0); vA = 0.9 + 0.06 * sin(uT * 3.1 + aF * 40.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.5 * vA * exp(-r * r * 4.5); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          const mb = new THREE.Points(g, mB); mb.frustumCulled = false; mb.renderOrder = 9; scene.add(mb);
        }

        // ================= la gente: bomberos, vecinos que cargan y vecinos que miran
        const PG = 1.1;
        const NB = clamp(p.bomberos | 0, 0, 8), NV = clamp(p.vecinos | 0, 0, 16);
        const bajan = p.bajan_s === null || p.bajan_s === undefined ? null : +p.bajan_s;
        const suben = p.suben_s === null || p.suben_s === undefined ? null : +p.suben_s;
        const puertaS = p.puerta_s === null || p.puerta_s === undefined ? null : +p.puerta_s;
        // quién carga cada camilla: adelante un bombero (si hay), atrás un vecino; si no alcanzan los bomberos, dos vecinos
        let pool = 0;
        const carga = [];
        for (let i = 0; i < NC; i++) {
          const fr = i < NB ? { q: "b", i } : (pool < NV ? { q: "v", i: pool++ } : null);
          const bk = pool < NV ? { q: "v", i: pool++ } : null;
          carga.push({ fr, bk });
        }
        const rolB = new Array(NB).fill(null), rolV = new Array(NV).fill(null);
        carga.forEach((c2, i) => { if (c2.fr) (c2.fr.q === "b" ? rolB : rolV)[c2.fr.i] = { cam: i, lado: 1 }; if (c2.bk) rolV[c2.bk.i] = { cam: i, lado: -1 }; });
        if (suben === null) for (let j = 0; j < NV; j++) rolV[j] = null;   // sin subida, todos miran
        // los que miran: en el descanso de su puerta, de cara a la vereda; los demás, en la explanada
        const ordenP = puertas.map((d, i) => [d.u + 3 * hz(i, 63) + (Math.abs(d.v) > 6 ? 12 : 0), i]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
        const miran = [];
        let kp = 0;
        for (let j = 0; j < NV; j++) if (!rolV[j]) {
          if (kp < puertas.length) { const d = puertas[ordenP[kp++]]; miran[j] = { u: d.u, v: d.v, du: 0.35 * (hz(j, 64) - 0.5), dv: d.dv, h: d.h }; }
          else { const e = EXP[(6 + kp++) % EXP.length]; miran[j] = { u: e[0], v: e[1], du: 1, dv: -0.3 * Math.sign(e[1]), h: H0 + 0.12 }; }
        }
        const poseB = new Array(Math.max(1, NB)).fill("de_pie"), poseV = new Array(Math.max(1, NV)).fill("de_pie");
        const flB = NB ? ctx.flota("persona", NB, { tamano: K * PG, orden: 6, semilla: (p.semilla * 17 + np * 3 + 2) % 997, pose: (i) => poseB[i],
          color: (i) => cBom.clone().multiplyScalar(0.95 + 0.08 * hz(i, 65)) }) : null;
        const flV = NV ? ctx.flota("persona", NV, { tamano: K * PG, orden: 6, semilla: (p.semilla * 13 + np * 7) % 991, pose: (i) => poseV[i],
          color: (i, vars) => vars[Math.floor(hz(i, 66) * vars.length) % vars.length] }) : null;

        return { id: p.id, M, K, W2, D2, E, mats, vivos, uPx, uT, arboles, hojas, bis, camillas, bultos, slots, carga, rolB, rolV, miran,
          flB, flV, poseB, poseV, NB, NV, NC, bajan, suben, puertaS, yaw: Math.atan2(uy, ux), hz };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      const s3 = (x) => { const v = clamp(x, 0, 1); return v * v * (3 - 2 * v); };
      const VB = 1.3, VS = 1.0, ENT = 1.5;     // bajan (m/s), suben con carga (m/s), lo que dura entrar en escena (m)
      const sTop = PR.L - 1.15;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo && !(m.uniforms.uBrillo.value > 1.45)) m.uniforms.uBrillo.value = 1 + 0.25 * kb;
        for (const m of s.vivos) if (m.uniforms && m.uniforms.uBrillo && !(m.uniforms.uBrillo.value > 1.45)) m.uniforms.uBrillo.value = 1 + 0.6 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        for (const a of s.arboles) {
          const w = 0.018 * Math.sin(TAU * t / 5.3 + a.f) + 0.008 * Math.sin(TAU * t / 2.1 + a.f * 2);
          a.m.rotation.set(w * a.ax[1], 0, w * a.ax[0]);
        }
        // ---- la puerta: sin puerta_s queda abierta (el salón ya sirve); con él, se abre hacia adentro
        const abre = s.puertaS === null ? 1 : s3((t - s.puertaS) / 1.4), th = abre * 1.75;
        s.hojas[0].position.set(...s.bis[0]); s.hojas[0].rotation.set(0, s.yaw + th, 0);
        s.hojas[1].position.set(...s.bis[1]); s.hojas[1].rotation.set(0, s.yaw - th, 0);
        // ---- poner a alguien en (u, v), de cara a (du, dv), sobre lo que pisa
        const pon = (fl, i, u, v, du, dv, k, vel, h) => {
          const [x, y] = s.W2(u, v), [dx, dy] = s.D2(du, dv), hh = h === undefined ? pie(u) : h;
          fl.poner(i, x, y, dx, dy, k, 0, vel, { lev: Math.max(0, hh - zg(u)) * s.M });
        };
        // ---- las camillas: suben espaciadas 6 m; la primera llega a la puerta ≈ 8 s después de suben_s
        const estado = [];
        for (let i = 0; i < s.NC; i++) {
          if (s.suben === null) { estado.push({ fase: "dentro" }); continue; }
          const s0 = sTop - 8 * VS - 6 * i, sc = s0 + (t - s.suben) * VS;
          const tLlega = s.suben + (sTop - s0) / VS;
          if (t < s.suben || sc < 1.15) { estado.push({ fase: "abajo" }); continue; }
          if (t < tLlega) estado.push({ fase: "sube", sc, k: Math.min(s3((t - s.suben) / 0.6), s3((sc - 1.15) / ENT)) });
          else if (t < tLlega + 1.2) estado.push({ fase: "deja", sc: sTop, k: 1, td: t - tLlega });
          else estado.push({ fase: "dentro", td: t - tLlega - 1.2 });
        }
        estado.forEach((e, i) => {
          const m = s.camillas[i];
          s.bultos[i].visible = e.fase === "dentro";
          if (e.fase !== "sube" && e.fase !== "deja") { m.visible = false; return; }
          const a = PR.at(e.sc), f = PR.at(e.sc + 1.15), bk = PR.at(e.sc - 1.15);
          const hb = pie(bk.u), hf = pie(f.u), hc = (hb + hf) / 2 + 0.86;
          m.visible = e.k > 0.02; m.scale.setScalar(Math.max(0.001, e.k));
          m.position.set(...s.E(a.u, a.v, hc));
          m.rotation.set(0, s.yaw + Math.atan2(a.dv, a.du), Math.atan2(hf - hb, 2.3));
        });
        // dónde queda quien cargó: sale del salón y se para en la explanada (lado izquierdo)
        const tras = (cam, lado, slot) => {
          const e = estado[cam];
          const a = PR.at(sTop + lado * 1.15), dest = EXP[12 + slot % 12], q = s3(e.td / 3.0);
          return { u: a.u + (dest[0] - a.u) * q, v: a.v + (dest[1] - a.v) * q, du: q < 1 ? dest[0] - a.u : 1, dv: q < 1 ? dest[1] - a.v : 0.2, mov: q > 0 && q < 1 };
        };
        const cargador = (fl, poses, i, rol, slot) => {
          const e = estado[rol.cam];
          if (e.fase === "abajo") { fl.poner(i, 0, 0, 1, 0, 0, 0, 0, { lev: 0 }); poses[i] = "de_pie"; return; }
          if (e.fase === "sube" || e.fase === "deja") {
            const a = PR.at(e.sc + rol.lado * 1.15), mov = e.fase === "sube";
            poses[i] = rol.lado < 0 ? { nombre: "empujar", alto: 0.86 } : mov ? "caminar" : "de_pie";
            pon(fl, i, a.u, a.v, a.du, a.dv, e.k, mov ? VS : 0); return;
          }
          const p2 = tras(rol.cam, rol.lado, slot);
          poses[i] = p2.mov ? "caminar" : (slot % 3 === 1 ? "hablar" : "de_pie");
          pon(fl, i, p2.u, p2.v, p2.du, p2.dv, 1, p2.mov ? 1.1 : 0);
        };
        // ---- los bomberos
        if (s.flB) {
          for (let i = 0; i < s.NB; i++) {
            const rol = s.rolB[i];
            if (rol && s.suben !== null && t >= s.suben) { cargador(s.flB, s.poseB, i, rol, i * 2); continue; }
            const ex = EXP[i % 12];
            const t0 = s.bajan === null ? null : s.bajan + i * 1.4;
            if (t0 === null || t < t0) { s.poseB[i] = i % 3 === 2 ? "hablar" : "de_pie"; pon(s.flB, i, ex[0], ex[1], 1, -0.15, 1, 0); continue; }
            // de su sitio a la boca de la vereda y luego vereda abajo; salen por el pie
            const d0 = Math.hypot(ex[0] - UA, ex[1]), dd = (t - t0) * VB;
            if (dd < d0) {
              const q = dd / d0;
              s.poseB[i] = "caminar"; pon(s.flB, i, ex[0] + (UA - ex[0]) * q, ex[1] * (1 - q), UA - ex[0], -ex[1], 1, VB); continue;
            }
            const sv = sEn(UA) - (dd - d0);
            const a = PR.at(sv), k = s3(sv / ENT);
            s.poseB[i] = "caminar"; pon(s.flB, i, a.u, a.v, -a.du, -a.dv, sv <= 0 ? 0 : k, VB);
          }
          s.flB.listo();
        }
        // ---- los vecinos: los que cargan y los que miran desde sus puertas
        if (s.flV) {
          for (let j = 0; j < s.NV; j++) {
            const rol = s.rolV[j];
            if (rol) { cargador(s.flV, s.poseV, j, rol, j * 2 + 1); continue; }
            const w = s.miran[j];
            s.poseV[j] = s.hz(j, 67) < 0.3 ? "hablar" : s.hz(j, 67) < 0.42 ? "gesticular" : "de_pie";
            pon(s.flV, j, w.u, w.v, w.du, w.dv, 1, 0, w.h);
          }
          s.flV.listo();
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
