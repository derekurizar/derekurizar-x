// Pieza «milpaseca» (ficha: milpaseca.json; reglas: scripts/maqueta_tipos/milpaseca.py): una parcela genérica de milpa en un
// valle seco, centrada en `lugar` y orientada por `rumbo` (u: a lo largo de los surcos; v: a su izquierda, LADERA ARRIBA). Todo
// en METROS locales (u, v) × `tamano`. Genérica: sin lugar real, sin nombres, sin ropa de ningún pueblo, sin cifras.
// - El suelo: una ladera suave (un plano que sube hacia +v, publicado como relieve en milpaseca.py: la gente de esta y de otras
//   piezas lo pisa) con su falda hasta el suelo del mundo; la parcela de tierra en `surcos` lomos con su hondo, una calle de
//   tierra al medio (por donde caminan) y una cabecera abajo; afuera, zacate seco con monte bajo y unos árboles pelones.
// - La milpa: maíz (caña y seis hojas en arco, cada mata distinta por semilla) sobre cada lomo y frijol (matitas al pie, una
//   de cada dos). Cada mata tiene su versión verde y su versión marchita (hojas caídas y enrolladas, color paja); el VERDOR
//   (verdor_inicial → verdor_final entre marchita_s y marchita_s + marchita_dur) decide cuántas están verdes: las matas se
//   marchitan por manchas (azar fijo + ruido), en 24 grupos de vértices (malla.marcarGrupo + malla.hundir: la verde se hunde
//   mientras la marchita sale), y las verdes que quedan amarillean un poco (uTinte). Sin cifra de matas ni porcentaje.
// - El cerco de palo (postes y dos travesaños, con su tranca abierta frente al rancho), el rancho (bajareque con zócalo, techo
//   de paja a dos aguas con fleco, corredor con dos horcones, puerta y ventana), su fogón de tres piedras con comal y humo,
//   la leña apilada y el tonel de agua (duelas, aros, agua adentro). Genéricos y sin rótulo.
// - Los cerros pardos alrededor: un anillo de lomas bajas de tierra seca con monte bajo en las faldas.
// - La gente (`personas`, objeto persona, sin rostro): revisan una mata (pose clasificar, las manos entre las hojas), una
//   carga una cubeta del tonel a la parcela y vuelve, otra camina despacio por la calle o por la cabecera, otra de pie en la
//   cabecera mirando la milpa. Nadie labra. De noche, la mitad, y se encienden la puerta del rancho y el fogón.
// Lo que se mueve (puro de t): la gente, el humo, el agua del tonel (brillo), el marchitarse. «resaltar» aviva la milpa.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  // la traza (la misma en milpaseca.py)
  const SR = 1.5, PL = 24, CALLE = 3.4, CABE = 3.6, SL = 0.07, FALL = 0.3, NG = 24;
  const lisa = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const traza = (n) => {
    const PW = n * SR + CALLE, n1 = Math.ceil(n / 2);
    const fila = (j) => j < n1 ? -PW / 2 + SR * (j + 0.5) : -PW / 2 + n1 * SR + CALLE + SR * (j - n1 + 0.5);
    const vC = -PW / 2 + n1 * SR + CALLE / 2;
    const UA = -PL - 24, UB = PL + 7, VA = -PW / 2 - CABE - 8, VB = PW / 2 + 7;
    return { PW, n1, fila, vC, UA, UB, VA, VB };
  };
  const polil = (pts) => { const S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, S, L: S[S.length - 1] }; };
  const enPol = (P, s) => {
    s = Math.max(0, Math.min(P.L, s));
    let k = 1; while (k < P.S.length - 1 && P.S[k] < s) k++;
    const a = P.pts[k - 1], b = P.pts[k], l = (P.S[k] - P.S[k - 1]) || 1, f = (s - P.S[k - 1]) / l;
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, (b[0] - a[0]) / l, (b[1] - a[1]) / l];
  };

  MAQ.PIEZAS.milpaseca = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const ico = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const c = new THREE.Color();
      // ---- los tonos (todos del estilo)
      const cTierra = lin(COL.tierra_media).lerp(tonos.calle, 0.3).multiplyScalar(oscuro ? 0.9 : 0.66);
      const cLomo = cTierra.clone().lerp(lin(COL.tierra_alta), 0.25).multiplyScalar(1.08);
      const cApis = tonos.calle.clone().lerp(lin(COL.tierra_media), 0.45).lerp(tonos.arena, 0.2).multiplyScalar(oscuro ? 1 : 0.9);
      const cZacate = lin(COL.tierra_alta).lerp(tonos.arena, 0.3).lerp(tonos.campo, 0.25).multiplyScalar(oscuro ? 0.95 : 0.9);
      const cCerro = lin(COL.tierra_media).lerp(lin(COL.tierra_alta), 0.45).lerp(tonos.campo, 0.12).multiplyScalar(oscuro ? 0.95 : 0.82);
      const cCerroAlto = cCerro.clone().lerp(tonos.arena, 0.3).multiplyScalar(1.06);
      const cMonte = tonos.verde.clone().lerp(lin(COL.tierra_media), 0.55).lerp(tonos.campo2, 0.15).multiplyScalar(oscuro ? 1.1 : 0.72);
      const cMaiz = tonos.verde.clone().lerp(tonos.campo2, 0.18).multiplyScalar(oscuro ? 1.35 : dia ? 0.95 : 1.05);
      const cFrijol = tonos.verde.clone().lerp(tonos.campo, 0.25).multiplyScalar(oscuro ? 1.15 : 0.8);
      const cSeca = lin(COL.tierra_alta).lerp(lin(COL.tierra_media), 0.4).lerp(tonos.arena, 0.15).multiplyScalar(oscuro ? 0.85 : 0.78);
      const cSecaO = cSeca.clone().lerp(lin(COL.tierra_media), 0.45).multiplyScalar(0.85);
      const cMadera = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.55) : tonos.linea.clone().lerp(tonos.techo, 0.45);
      const cPalo = cMadera.clone().lerp(lin(COL.tierra_media), 0.3).multiplyScalar(oscuro ? 1.1 : 1.05);
      const cTronco = cMadera.clone().lerp(tonos.muro, 0.25);
      const cBajareque = tonos.muro.clone().lerp(lin(COL.tierra_media), 0.4).lerp(tonos.arena, 0.15);
      const cZocalo = cBajareque.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.8);
      const cPaja = lin(COL.tierra_alta).lerp(tonos.medio, 0.3).multiplyScalar(oscuro ? 0.92 : 0.86);
      const cHueco = tonos.suelo.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.22);
      const cPiedra = tonos.muro.clone().lerp(tonos.asfalto, 0.45);
      const cTonel = tonos.asfalto.clone().lerp(lin(COL.mar), 0.45).multiplyScalar(oscuro ? 1.3 : 0.9);
      const cAro = cTonel.clone().multiplyScalar(0.6);
      const cAgua = tonos.agua.clone();
      const cCubeta = tonos.pavimento.clone().lerp(tonos.muro, 0.3);
      const cLuz = lin(COL.luces), cHumo = tonos.muro.clone().lerp(lin(COL.costa), 0.5);
      const UP = [0, 1, 0];
      const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

      // ---- caras con la luz horneada (4 puntos; ref = hacia dónde es «afuera»; sin ref, hacia arriba)
      const cara = (acc, P, col, ref) => {
        const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
        if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
        for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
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
      const disco = (acc, C, r, seg, col) => {
        for (let i = 0; i < seg; i++) {
          const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg;
          cara(acc, [C, [C[0] + r * Math.cos(a0), C[1], C[2] + r * Math.sin(a0)], [C[0] + r * Math.cos(a1), C[1], C[2] + r * Math.sin(a1)], [C[0] + r * Math.cos(a1), C[1], C[2] + r * Math.sin(a1)]], col, UP);
        }
      };
      const gema = (acc, tri, P, rx, ry, rz, rot, col, plana = 0) => {
        const cr = Math.cos(rot), sr = Math.sin(rot), cc = new THREE.Color();
        for (let i = 0; i < tri.length; i += 9) {
          const v = [];
          for (let j = 0; j < 9; j += 3) { const x = tri[i + j] * rx, y = tri[i + j + 1] * ry, z = tri[i + j + 2] * rz; v.push([P[0] + x * cr - z * sr, P[1] + y, P[2] + x * sr + z * cr]); }
          const e1 = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1;
          cc.copy(col).multiplyScalar(plana + (1 - plana) * sombra(nx / n, Math.abs(ny / n), nz / n));
          const q = acc.pos.length / 3;
          for (const w of v) { acc.pos.push(w[0], w[1], w[2]); acc.col.push(cc.r, cc.g, cc.b); }
          acc.idx.push(q, q + 1, q + 2);
        }
      };

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const D2 = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const H = (u, v) => { const [x, y] = W2(u, v); return ctx.altura(x, y); };       // el suelo con la ladera (relieve de la pieza)
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.altura(x, y) + h * M, -y]; };
        const ES0 = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.suelo(x, y) + h * M, -y]; };   // sin el relieve (los cerros)
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const n = clamp(p.surcos | 0, 4, 30), T = traza(n);
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        const suelo = malla.nueva(), surcosA = malla.nueva(), cerros = malla.nueva(), monte = malla.nueva(), solido = malla.nueva();
        const techos = malla.nueva(), huecos = malla.nueva(), focos = malla.nueva();
        const verde = malla.nueva(), seca = malla.nueva();
        const brillos = [], humos = [];
        const FU0 = -PL - 1.8, FU1 = PL + 1.8, FV0 = -T.PW / 2 - CABE, FV1 = T.PW / 2 + 1.6;   // el cerco
        const RCH = { u: -PL - 13, v: FV0 + 7 }, TON = { u: -PL - 8.4, v: FV0 + 3.2 }, GATE = { u: FU0, v: FV0 + 2.2 };

        // ================= el suelo: la ladera con su falda (rejilla de 2 m; tierra de la parcela, apisonado del patio, zacate seco)
        {
          const G = 2, MG = 20, u0 = T.UA - MG, u1 = T.UB + MG, v0 = T.VA - MG, v1 = T.VB + MG;
          const Nu = Math.round((u1 - u0) / G), Nv = Math.round((v1 - v0) / G), q0 = suelo.pos.length / 3;
          for (let i = 0; i <= Nu; i++) for (let j = 0; j <= Nv; j++) {
            const u = u0 + i * G, v = v0 + j * G, n1 = ruido(u, v, 9, 3), n2 = ruido(u, v, 2.6, 4);
            const dP = Math.max(FU0 - u, u - FU1, FV0 - v, v - FV1, 0);
            const dR = Math.hypot(u - RCH.u, (v - RCH.v) * 1.3);
            c.copy(cZacate).multiplyScalar(0.86 + 0.2 * n1 + 0.1 * n2);
            c.lerp(cApis, 1 - lisa(5, 13, dR));
            if (dP === 0) c.copy(cTierra).multiplyScalar(0.9 + 0.14 * n1 + 0.08 * n2);
            const du = Math.max(T.UA - u, u - T.UB, 0), dv = Math.max(T.VA - v, v - T.VB, 0), dd = Math.hypot(du, dv);
            c.lerp(tonos.campo, 0.6 * lisa(MG * 0.45, MG, dd));
            const nr = H(u, v + 1) - H(u, v - 1), l = sombra(0, 1, -nr / 2 / M * 0.5);
            const P = E(u, v, 0.03); suelo.pos.push(...P); suelo.col.push(c.r * l, c.g * l, c.b * l);
          }
          for (let i = 0; i < Nu; i++) for (let j = 0; j < Nv; j++) {
            const a = q0 + i * (Nv + 1) + j, b = a + 1, d = a + Nv + 1, e = d + 1;
            suelo.idx.push(a, d, b, b, d, e);
          }
        }
        // ---- los surcos: lomos a lo largo de u (cresta clara, hondo oscuro), en tramos de 2 m
        const RID = 0.22;
        const rampa = (acc, a, b, v0, v1, h0, h1, c0, c1) => {
          const P = [E(a, v0, h0), E(b, v0, h0), E(b, v1, h1), E(a, v1, h1)];
          const e1 = P[1].map((x, i) => x - P[0][i]), e2 = P[3].map((x, i) => x - P[0][i]);
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const nn = Math.hypot(nx, ny, nz) || 1; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const l = sombra(nx / nn, ny / nn, nz / nn), q = acc.pos.length / 3;
          [c0, c0, c1, c1].forEach((cc, i) => { acc.pos.push(P[i][0], P[i][1], P[i][2]); acc.col.push(cc.r * l, cc.g * l, cc.b * l); });
          acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        };
        for (let j = 0; j < n; j++) {
          const vc = T.fila(j), NU = Math.round(2 * PL / 2);
          for (let i = 0; i < NU; i++) {
            const a = -PL + 2 * PL * i / NU, b = -PL + 2 * PL * (i + 1) / NU, k = j * 101 + i;
            const tono = cLomo.clone().multiplyScalar(0.9 + 0.14 * hz(k, 21) + 0.1 * ruido((a + b) / 2, vc, 5, 22));
            const hondo = tono.clone().multiplyScalar(0.62), cresta = tono.clone().multiplyScalar(1.06);
            rampa(surcosA, a, b, vc - SR / 2, vc, 0.035, 0.035 + RID, hondo, cresta);
            rampa(surcosA, a, b, vc, vc + SR / 2, 0.035 + RID, 0.035, cresta, hondo);
          }
        }

        // ================= la milpa: cada mata, verde y marchita, en su grupo (por manchas: azar + ruido)
        const SP = 1.15, NU = Math.floor(2 * PL / SP);
        const plantas = [];
        for (let j = 0; j < n; j++) for (let i = 0; i < NU; i++) {
          const k = 5000 + j * 211 + i, u = -PL + SP * (i + 0.5) + (hz(k, 1) - 0.5) * 0.35, v = T.fila(j) + (hz(k, 2) - 0.5) * 0.16;
          if (hz(k, 3) < 0.04) continue;                          // alguna falta
          const th = clamp(0.55 * hz(k, 4) + 0.45 * ruido(u, v, 11, 5), 0, 0.999);
          plantas.push({ k, u, v, g: 1 + Math.floor(th * NG), frijol: i % 2 === 0 });
        }
        const hoja = (acc, B, a, hb, L, w, col, droop, k) => {
          // la hoja en arco: de la caña (B, a la altura hb) hacia `a`, sube y cae; droop 0 verde, 1 marchita (cae y se enrolla)
          const [dx, dy] = D2(Math.cos(a), Math.sin(a)), d = [dx, 0, -dy], nrm = [dy, 0, dx];
          const at = (s, up) => [B[0] + d[0] * s * M, B[1] + (hb + up) * M, B[2] + d[2] * s * M];
          const s1 = L * (0.42 - 0.12 * droop), s2 = L * (0.9 - 0.4 * droop);
          const P0 = at(0.02, 0), P1 = at(s1, L * (0.26 - 0.22 * droop)), P2 = at(s2, L * (0.06 - 0.62 * droop));
          const w0 = w * 0.5 * M, w1 = w * (1 - 0.5 * droop) * M;
          const off = (P, ww) => [[P[0] - nrm[0] * ww, P[1], P[2] - nrm[2] * ww], [P[0] + nrm[0] * ww, P[1], P[2] + nrm[2] * ww]];
          const [a0, b0] = off(P0, w0), [a1, b1] = off(P1, w1);
          cara(acc, [a0, b0, b1, a1], col, null);
          cara(acc, [a1, b1, P2, P2], col.clone().multiplyScalar(0.92), null);
        };
        const mata = (acc, q, seco) => {
          const k = q.k, B = E(q.u, q.v, RID), Hm = 1.9 + 0.55 * hz(k, 6), phi = hz(k, 7) * TAU;
          const lean = seco ? 0.18 + 0.2 * hz(k, 8) : 0.05 * hz(k, 8), la = hz(k, 9) * TAU, [lx, ly] = D2(Math.cos(la), Math.sin(la));
          const top = [B[0] + lx * lean * M, B[1] + (seco ? Hm * 0.93 : Hm) * M, B[2] - ly * lean * M];
          const cc = seco ? cSeca.clone().multiplyScalar(0.85 + 0.25 * hz(k, 10)) : cMaiz.clone().multiplyScalar(0.85 + 0.25 * hz(k, 10));
          tubo(acc, B, top, 0.035 * M, 4, seco ? cSecaO : cMaiz.clone().lerp(tonos.campo2, 0.3), 0.018 * M);
          const NH = 6;
          for (let h = 0; h < NH; h++) {
            const f = (h + 0.5) / NH, hb = 0.25 + f * (Hm - 0.55), a = phi + (h % 2 ? Math.PI : 0) + (hz(k * 7 + h, 11) - 0.5) * 0.8;
            const L = (0.95 - 0.45 * Math.abs(f - 0.4)) * (0.9 + 0.2 * hz(k * 7 + h, 12));
            const col = seco ? (h < 3 ? cSecaO : cc) : cc.clone().multiplyScalar(0.92 + 0.12 * f);
            hoja(acc, B, a, hb, L, 0.13, col, seco ? 0.65 + 0.35 * hz(k * 7 + h, 13) : 0.1 * hz(k * 7 + h, 13), k);
          }
          // el cogollo: dos hojas cortas arriba (sin espiga ni mazorca: no se afirma la etapa)
          for (let h = 0; h < 2; h++) {
            const a = phi + h * Math.PI + 0.6;
            const Bt = [top[0], B[1], top[2]];
            hoja(acc, Bt, a, (seco ? Hm * 0.93 : Hm) - 0.3, 0.45, 0.08, seco ? cSecaO : cc, seco ? 0.8 : 0, k);
          }
          if (q.frijol) {
            const [sx, sy] = D2(0, (hz(k, 14) < 0.5 ? -1 : 1) * 0.3), Pf = E(q.u, q.v, RID);
            Pf[0] += sx * M; Pf[2] -= sy * M;
            const cf = seco ? cSecaO.clone().multiplyScalar(0.9) : cFrijol.clone().multiplyScalar(0.85 + 0.25 * hz(k, 15));
            gema(acc, oct, [Pf[0], Pf[1] + (seco ? 0.1 : 0.2) * M, Pf[2]], 0.28 * M, (seco ? 0.12 : 0.22) * M, 0.26 * M, hz(k, 16) * 3, cf, 0.3);
            gema(acc, oct, [Pf[0] + 0.15 * M, Pf[1] + (seco ? 0.08 : 0.32) * M, Pf[2] - 0.1 * M], 0.2 * M, (seco ? 0.08 : 0.16) * M, 0.2 * M, hz(k, 17) * 3, cf.clone().multiplyScalar(1.08), 0.3);
          }
        };
        for (const q of plantas) {
          let q0 = verde.pos.length / 3; mata(verde, q, false); malla.marcarGrupo(verde, q0, q.g);
          q0 = seca.pos.length / 3; mata(seca, q, true); malla.marcarGrupo(seca, q0, q.g);
        }

        // ================= el cerco de palo: postes torcidos y dos travesaños; la tranca abierta frente al rancho
        {
          const borde = [[FU0, FV0], [FU1, FV0], [FU1, FV1], [FU0, FV1], [FU0, FV0]], P = polil(borde), N = Math.round(P.L / 2.4);
          const gs = P.L - (GATE.v - FV0) - 1.6, ge = P.L - (GATE.v - FV0) + 1.6;     // el hueco de la tranca (lado u = FU0)
          let prev = null;
          for (let i = 0; i <= N; i++) {
            const s = P.L * i / N, [u, v] = enPol(P, s), k = 900 + i;
            if (s > gs && s < ge) { prev = null; continue; }
            const hh = 1.25 + 0.2 * hz(k, 1), lx = (hz(k, 2) - 0.5) * 0.12, lz = (hz(k, 3) - 0.5) * 0.12;
            const A = E(u, v, -0.1), B = [A[0] + lx * M, A[1] + (hh + 0.1) * M, A[2] + lz * M];
            tubo(solido, A, B, 0.065 * M, 6, cPalo.clone().multiplyScalar(0.85 + 0.25 * hz(k, 4)), 0.05 * M);
            const cur = { u, v };
            if (prev && i <= N) for (const y of [0.5, 1.0]) tubo(solido, E(prev.u, prev.v, y + 0.02 * hz(k, 5)), E(u, v, y), 0.035 * M, 5, cPalo.clone().multiplyScalar(0.9 + 0.15 * hz(k, 6)));
            prev = cur;
          }
          // la tranca: dos palos apoyados en el poste, abiertos
          const g0 = E(GATE.u, GATE.v - 1.6, 0);
          for (const y of [0.45, 0.95]) tubo(solido, [g0[0], g0[1] + y * M, g0[2]], E(GATE.u - 2.6, GATE.v - 2.4, 0.05), 0.035 * M, 5, cPalo);
        }

        // ================= el rancho: bajareque con zócalo, paja a dos aguas con fleco, corredor con horcones, puerta y ventana
        if (p.rancho !== false) {
          const L2 = 3.2, W2r = 2.2, HW = 2.3, OVF = 1.5, OVB = 0.5, RI = 3.9;
          const y0 = H(RCH.u, RCH.v) - 0.25 * M;
          const F = (du, dv, y) => { const [x, yy] = W2(RCH.u + du, RCH.v + dv); return [x, y0 + y * M, -yy]; };
          const caja = (acc, a0, a1, b0, b1, h0, h1, col, sinTope) => {
            const C = [(a0 + a1) / 2, (b0 + b1) / 2];
            const fz = [[[a0, b0], [a1, b0]], [[a1, b0], [a1, b1]], [[a1, b1], [a0, b1]], [[a0, b1], [a0, b0]]];
            for (const [[pa, pb], [qa, qb]] of fz) {
              const m = F((pa + qa) / 2 - C[0], (pb + qb) / 2 - C[1], 0), o = F(0, 0, 0), ref = [m[0] - o[0], 0, m[2] - o[2]];
              cara(acc, [F(pa, pb, h0), F(qa, qb, h0), F(qa, qb, h1), F(pa, pb, h1)], col, ref);
            }
            if (!sinTope) cara(acc, [F(a0, b0, h1), F(a1, b0, h1), F(a1, b1, h1), F(a0, b1, h1)], col, UP);
          };
          caja(solido, -W2r - 0.06, W2r + 0.06, -L2 - 0.06, L2 + 0.06, 0, 0.6, cZocalo);
          caja(solido, -W2r, W2r, -L2, L2, 0.6, HW + 0.25, cBajareque);
          // los hastiales (triángulos en ±v)
          for (const sg of [-1, 1]) {
            const o = F(0, 0, 0), m = F(0, sg, 0);
            cara(solido, [F(-W2r, sg * L2, HW + 0.25), F(W2r, sg * L2, HW + 0.25), F(0, sg * L2, RI - 0.1), F(0, sg * L2, RI - 0.1)], cBajareque.clone().multiplyScalar(0.95), [m[0] - o[0], 0, m[2] - o[2]]);
          }
          // la puerta (en +u, de cara a la parcela) y la ventana (en −v); de noche, la puerta encendida
          const fr = F(1, 0, 0), o0 = F(0, 0, 0), dF = [fr[0] - o0[0], 0, fr[2] - o0[2]];
          cara(noche ? focos : huecos, [F(W2r + 0.03, -0.5, 0.62), F(W2r + 0.03, 0.5, 0.62), F(W2r + 0.03, 0.5, 2.15), F(W2r + 0.03, -0.5, 2.15)], noche ? cLuz.clone().multiplyScalar(0.65) : cHueco, dF);
          caja(solido, W2r - 0.02, W2r + 0.1, -0.62, -0.5, 0.6, 2.25, cMadera); caja(solido, W2r - 0.02, W2r + 0.1, 0.5, 0.62, 0.6, 2.25, cMadera);
          caja(solido, W2r - 0.02, W2r + 0.1, -0.62, 0.62, 2.15, 2.27, cMadera);
          if (noche) brillos.push(F(W2r + 0.7, 0, 1.2));
          const lv = F(0, -1, 0), dL = [lv[0] - o0[0], 0, lv[2] - o0[2]];
          cara(noche ? focos : huecos, [F(-0.9, -L2 - 0.03, 1.3), F(0.4, -L2 - 0.03, 1.3), F(0.4, -L2 - 0.03, 1.9), F(-0.9, -L2 - 0.03, 1.9)], noche ? cLuz.clone().multiplyScalar(0.45) : cHueco, dL);
          // el techo de paja: dos aguas (cumbrera a lo largo de v), corredor al frente (+u) sobre dos horcones, fleco en los aleros
          const Ls = L2 + 0.55;
          for (const sg of [1, -1]) {
            const ov = sg > 0 ? OVF : OVB, te = sg * (W2r + ov), ye = HW + 0.25 - ov * (RI - HW - 0.25) / W2r;
            for (let q = 0; q < 3; q++) {
              const f0 = q / 3, f1 = (q + 1) / 3 + 0.04, t0 = te * (1 - f0), t1 = te * (1 - Math.min(1, f1)), h0 = ye + (RI - ye) * f0 + 0.12, h1 = ye + (RI - ye) * Math.min(1, f1) + 0.12;
              cara(techos, [F(t0, -Ls, h0), F(t0, Ls, h0), F(t1, Ls, h1), F(t1, -Ls, h1)], cPaja.clone().multiplyScalar(0.86 + 0.07 * q + 0.05 * hz(q + (sg > 0 ? 3 : 0), 50)), null);
              const ext = F(sg, 0, 0), dE = [ext[0] - o0[0], 0, ext[2] - o0[2]];
              cara(techos, [F(t0, -Ls, h0 - 0.2), F(t0, Ls, h0 - 0.2), F(t0, Ls, h0), F(t0, -Ls, h0)], cPaja.clone().multiplyScalar(0.6), dE);
            }
            cara(techos, [F(te, -Ls, ye - 0.08), F(te, Ls, ye - 0.08), F(0, Ls, RI - 0.1), F(0, -Ls, RI - 0.1)], cPaja.clone().multiplyScalar(0.42), [0, -1, 0]);
            const nF = Math.round(2 * Ls / 0.22), ext = F(sg, 0, 0), dE = [ext[0] - o0[0], 0, ext[2] - o0[2]];
            for (let i = 0; i < nF; i++) {
              const s0 = -Ls + 2 * Ls * i / nF, s1 = -Ls + 2 * Ls * (i + 1) / nF, ll = 0.12 + 0.2 * hz(i * 2 + (sg > 0 ? 1 : 0), 51);
              cara(techos, [F(te, s0, ye + 0.08), F(te, s1, ye + 0.08), F(te + sg * 0.04, (s0 + s1) / 2, ye - ll), F(te + sg * 0.04, (s0 + s1) / 2, ye - ll)], cPaja.clone().multiplyScalar(0.66 + 0.16 * hz(i, 52)), dE);
            }
          }
          tubo(techos, F(0, -Ls, RI + 0.08), F(0, Ls, RI + 0.08), 0.12 * M, 8, cPaja.clone().multiplyScalar(0.7));
          const yF = HW + 0.25 - (OVF - 0.25) * (RI - HW - 0.25) / W2r;
          for (const s of [-L2 + 0.2, L2 - 0.2]) tubo(solido, F(W2r + OVF - 0.25, s, 0.1), F(W2r + OVF - 0.25, s, yF + 0.1), 0.09 * M, 8, cMadera);
          tubo(solido, F(W2r + OVF - 0.25, -Ls, yF + 0.05), F(W2r + OVF - 0.25, Ls, yF + 0.05), 0.07 * M, 6, cMadera);
          // la banca del corredor, la leña apilada al costado y el fogón de tres piedras con su comal y humo
          caja(solido, W2r + 0.35, W2r + 0.75, -2.4, -0.9, 0.25, 0.65, cMadera.clone().multiplyScalar(1.1));
          for (let i = 0; i < 12; i++) {
            const a = (i % 4) * 0.22 - 0.33, b = Math.floor(i / 4) * 0.2 + 0.35;
            tubo(solido, F(-1.2 + a + 0.05 * hz(i, 60), L2 + 0.55, b), F(1.0 + a, L2 + 0.55 + 0.1 * hz(i, 61), b), 0.08 * M, 6, cTronco.clone().multiplyScalar(0.8 + 0.3 * hz(i, 62)));
          }
          const FG = [W2r + 3.2, L2 + 1.8];
          for (let i = 0; i < 3; i++) { const a = TAU * i / 3 + 0.3; gema(solido, ico, F(FG[0] + 0.32 * Math.cos(a), FG[1] + 0.32 * Math.sin(a), 0.38), 0.2 * M, 0.17 * M, 0.2 * M, hz(i, 63) * 3, cPiedra.clone().multiplyScalar(0.85 + 0.3 * hz(i, 64)), 0.1); }
          disco(solido, F(FG[0], FG[1], 0.56), 0.36 * M, 14, tonos.asfalto.clone().multiplyScalar(0.55));
          if (noche) { gema(focos, oct, F(FG[0], FG[1], 0.35), 0.18 * M, 0.08 * M, 0.18 * M, 0, cLuz.clone().multiplyScalar(0.85), 0.6); brillos.push(F(FG[0], FG[1], 0.45)); }
          humos.push({ P: F(FG[0], FG[1], 0.7), f: hz(1, 65) });
        }

        // ================= el tonel de agua: duelas (16 lados), dos aros, el agua adentro; una cubeta al pie
        let matAgua = null;
        if (p.tonel !== false) {
          const B = E(TON.u, TON.v, -0.05), R = 0.46, HT = 0.95, seg = 16;
          for (let i = 0; i < seg; i++) {
            const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg, pt = (a, y, rr) => [B[0] + rr * Math.cos(a) * M, B[1] + y * M, B[2] + rr * Math.sin(a) * M];
            const cc = cTonel.clone().multiplyScalar(0.9 + 0.12 * (i % 2));
            cara(solido, [pt(a0, 0, R), pt(a1, 0, R), pt(a1, HT, R), pt(a0, HT, R)], cc, [Math.cos((a0 + a1) / 2), 0, Math.sin((a0 + a1) / 2)]);
            cara(solido, [pt(a0, HT, R), pt(a1, HT, R), pt(a1, HT - 0.4, R * 0.96), pt(a0, HT - 0.4, R * 0.96)], cc.clone().multiplyScalar(0.55), [-Math.cos((a0 + a1) / 2), 0, -Math.sin((a0 + a1) / 2)]);
            for (const y of [0.22, 0.73]) cara(solido, [pt(a0, y, R + 0.015), pt(a1, y, R + 0.015), pt(a1, y + 0.06, R + 0.015), pt(a0, y + 0.06, R + 0.015)], cAro, [Math.cos((a0 + a1) / 2), 0, Math.sin((a0 + a1) / 2)]);
          }
          const ag = malla.nueva(); disco(ag, [B[0], B[1] + (HT - 0.12) * M, B[2]], R * 0.96 * M, seg, cAgua);
          matAgua = poner(ag, { desfase: 2 }, 4);
          const Cb = E(TON.u + 0.85, TON.v - 0.3, 0);
          tubo(solido, Cb, [Cb[0], Cb[1] + 0.3 * M, Cb[2]], 0.13 * M, 12, cCubeta, 0.16 * M);
          disco(solido, [Cb[0], Cb[1] + 0.29 * M, Cb[2]], 0.15 * M, 12, cCubeta.clone().multiplyScalar(0.55));
        }

        // ================= el monte bajo y unos árboles pelones afuera del cerco; los cerros pardos alrededor
        const R0 = Math.hypot(Math.max(-T.UA, T.UB), Math.max(-T.VA, T.VB)) + 22;
        for (let i = 0; i < 170; i++) {
          const a = hz(i, 70) * TAU, rr = 6 + Math.sqrt(hz(i, 71)) * (R0 + 40);
          const u = Math.cos(a) * rr * 1.1, v = Math.sin(a) * rr;
          if (u > FU0 - 2.5 && u < FU1 + 2.5 && v > FV0 - 2.5 && v < FV1 + 2.5) continue;
          if (Math.hypot(u - RCH.u, v - RCH.v) < 9 || Math.hypot(u - TON.u, v - TON.v) < 3) continue;
          const sobre = rr > R0, B = sobre ? ES0(u, v, 0) : E(u, v, 0);
          if (sobre) { const rr2 = Math.hypot(u / 1.1, v); B[1] += cerroH(Math.atan2(v, u / 1.1), rr2) * M; }
          const s = 0.6 + 0.9 * hz(i, 72), cc = cMonte.clone().lerp(cZacate, 0.35 * hz(i, 73)).multiplyScalar(0.85 + 0.25 * hz(i, 74));
          gema(monte, ico, [B[0], B[1] + 0.45 * s * M, B[2]], 0.9 * s * M, 0.6 * s * M, 0.8 * s * M, hz(i, 75) * 3, cc, 0.15);
          if (hz(i, 76) < 0.5) gema(monte, ico, [B[0] + 0.6 * s * M, B[1] + 0.3 * s * M, B[2] + 0.3 * s * M], 0.55 * s * M, 0.4 * s * M, 0.5 * s * M, hz(i, 77) * 3, cc.clone().multiplyScalar(0.9), 0.15);
        }
        const ARB = [[-PL - 20, FV0 + 16], [PL + 6, FV1 + 6], [-PL - 4, FV1 + 8], [PL + 9, FV0 - 5], [-PL - 26, FV0 - 2], [6, FV0 - 9]];
        ARB.forEach(([u0, v0], i) => {
          const u = u0 + (hz(i, 80) - 0.5) * 3, v = v0 + (hz(i, 81) - 0.5) * 3, B = E(u, v, -0.1), Ht = 4.2 + 2 * hz(i, 82);
          const top = [B[0], B[1] + Ht * M, B[2]];
          tubo(solido, B, top, 0.17 * M, 7, cTronco, 0.09 * M);
          for (let b = 0; b < 4; b++) {
            const a = hz(i * 5 + b, 83) * TAU, hb = Ht * (0.55 + 0.1 * b), A = [B[0], B[1] + hb * M, B[2]], L = 1.4 + 0.8 * hz(i * 5 + b, 84);
            const Q = [A[0] + Math.cos(a) * L * M, A[1] + (0.9 + 0.5 * hz(i * 5 + b, 85)) * M, A[2] + Math.sin(a) * L * M];
            tubo(solido, A, Q, 0.06 * M, 5, cTronco, 0.03 * M);
            gema(monte, ico, Q, 0.75 * M, 0.45 * M, 0.7 * M, hz(i, 86), cMonte.clone().lerp(cSeca, 0.35), 0.15);
          }
        });
        function cerroH(a, rr) {
          const x = (rr - R0) / 150; if (x <= 0 || x >= 1) return 0;
          let hm = 0; for (let o = 1; o <= 3; o++) { const ph = hz(o, 90) * TAU; hm += (Math.sin(a * (o * 2 + 1) + ph) * 0.5 + 0.5) / o; }
          const pico = 14 + 26 * hm / 1.83;
          return pico * Math.pow(Math.sin(Math.PI * Math.min(1, x * 1.35)), 1.3) * (x < 0.74 ? 1 : 1 - lisa(0.74, 1, x));
        }
        {
          const NA = 120, NRr = 18, q0 = cerros.pos.length / 3;
          for (let i = 0; i <= NA; i++) for (let j = 0; j <= NRr; j++) {
            const a = TAU * i / NA, rr = R0 + 150 * j / NRr, u = Math.cos(a) * rr * 1.1, v = Math.sin(a) * rr;
            const h = cerroH(a, rr), dh = cerroH(a, rr + 4) - cerroH(a, rr - 4);
            const n1 = ruido(u, v, 25, 91), n2 = ruido(u, v, 8, 92);
            c.copy(cCerro).lerp(cCerroAlto, clamp(h / 34, 0, 1)).lerp(cMonte, 0.35 * lisa(0.55, 0.9, n1) * (1 - clamp(h / 30, 0, 1))).multiplyScalar(0.88 + 0.18 * n2);
            if (j === 0) c.lerp(tonos.campo, 0.5);
            const l = sombra(-Math.cos(a) * dh / 8, 1, Math.sin(a) * dh / 8);
            const P = ES0(u, v, 0.02 + h); cerros.pos.push(...P); cerros.col.push(c.r * l, c.g * l, c.b * l);
          }
          for (let i = 0; i < NA; i++) for (let j = 0; j < NRr; j++) {
            const a = q0 + i * (NRr + 1) + j, b = a + 1, d = a + NRr + 1, e = d + 1;
            cerros.idx.push(a, b, d, b, e, d);
          }
        }

        // ================= las mallas fijas
        poner(suelo, { desfase: 2 }, 2);
        poner(cerros, { desfase: 1, lejos: 0.4 }, 2);
        poner(surcosA, { desfase: 3 }, 3);
        poner(solido, {}, 3); poner(techos, {}, 3); poner(monte, {}, 3);
        poner(huecos, { desfase: 2 }, 4);
        const matFoc = poner(focos, { desfase: 3 }, 4); if (matFoc) matFoc.uniforms.uBrillo.value = 1.7;
        const matV = malla.material({ grupos: NG }), matS = malla.material({ grupos: NG });
        malla.poner(verde, matV, 3); malla.poner(seca, matS, 3);
        const cTin = cSeca.clone().multiplyScalar(sombra(0, 1, 0));
        matV.uniforms.cTinte.value.copy(cTin);

        // ================= el brillo de las luces (tiembla) y el humo del fogón
        const uPx = { value: 1 }, uT = { value: 0 };
        if (brillos.length) {
          const g = new THREE.BufferGeometry(), pos = new Float32Array(brillos.length * 3), fa = new Float32Array(brillos.length);
          brillos.forEach((b, i) => { pos.set(b, i * 3); fa[i] = hz(i, 140); });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 1));
          const mB = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uTam: { value: 3.0 * M }, cA: { value: cLuz.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx, uTam, uT; attribute float aF; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uTam * uPx / max(1e-3, -mv.z), 1.5, 34.0); vA = 0.8 + 0.12 * sin(uT * 7.3 + aF * 40.0) + 0.08 * sin(uT * 2.9 + aF * 17.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.5 * vA * exp(-r * r * 4.5); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          const m = new THREE.Points(g, mB); m.frustumCulled = false; m.renderOrder = 9; scene.add(m);
        }
        if (humos.length) {
          const NPh = 9, g = new THREE.BufferGeometry(), pos = new Float32Array(humos.length * NPh * 3), fa = new Float32Array(humos.length * NPh * 2);
          humos.forEach((h, i) => { for (let j = 0; j < NPh; j++) { pos.set(h.P, (i * NPh + j) * 3); fa[(i * NPh + j) * 2] = h.f; fa[(i * NPh + j) * 2 + 1] = j / NPh; } });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 2));
          const vi = D2(Math.cos(2.2), Math.sin(2.2));
          const mH = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uM: { value: M }, uV: { value: new THREE.Vector2(vi[0], -vi[1]) }, cA: { value: cHumo.clone() }, uK: { value: noche ? 0.14 : 0.4 } },
            transparent: true, depthWrite: false,
            vertexShader: "uniform float uPx, uT, uM; uniform vec2 uV; attribute vec2 aF; varying float vA; void main(){ float a = fract(uT / 7.0 + aF.x + aF.y); vec3 p = position + vec3(uV.x * a * a * 5.0, a * 7.0, uV.y * a * a * 5.0) * uM; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp((0.5 + 2.4 * a) * uM * uPx / max(1e-3, -mv.z), 1.0, 70.0); vA = (1.0 - a) * smoothstep(0.0, 0.12, a); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * vA * exp(-r * r * 2.6); if (a < 0.004) discard; gl_FragColor = vec4(srgb(cA), a); }" });
          const m = new THREE.Points(g, mH); m.frustumCulled = false; m.renderOrder = 8; scene.add(m);
        }

        // ================= la gente: revisan una mata, cargan la cubeta, caminan, miran (nadie labra)
        const PG = 1.15, nP = clamp(p.personas | 0, 0, 6), nPv = noche ? Math.ceil(nP / 2) : nP;
        const ROLES = [
          { tipo: "revisa", u: -PL + 7 + 4 * hz(1, 30), v: T.vC - CALLE / 2 + 0.35, mira: [0, -1] },
          { tipo: "cubeta", ru: polil([[TON.u + 1.2, TON.v + 0.4], [GATE.u - 1.5, GATE.v], [GATE.u + 2.5, FV0 + 1.8], [-PL + 2, T.vC - 0.2], [-PL + 15, T.vC - 0.2]]), v0: 0.85, s0: 0.1 },
          { tipo: "camina", ru: polil([[-PL + 3, T.vC + 0.5], [PL - 3, T.vC + 0.5]]), v0: 0.55, s0: 0.35 },
          { tipo: "mira", u: 4 + 6 * hz(2, 30), v: FV0 + 1.6, mira: [0, 1] },
          { tipo: "revisa", u: PL - 9 - 5 * hz(3, 30), v: T.vC + CALLE / 2 - 0.35, mira: [0, 1] },
          { tipo: "camina", ru: polil([[-PL + 2, FV0 + 1.9], [PL - 2, FV0 + 1.9]]), v0: 0.6, s0: 0.7 },
        ].slice(0, nPv);
        const fl = ROLES.length ? ctx.flota("persona", ROLES.length, { tamano: K * PG, orden: 6, semilla: (p.semilla * 11 + np * 5) % 997,
          pose: (i) => ROLES[i].tipo === "revisa" ? { nombre: "clasificar", mesa: 1.0, periodo: 2.6 } : ROLES[i].tipo === "mira" ? "de_pie" : "caminar" }) : null;
        let cubeta = null;
        const iC = ROLES.findIndex((q) => q.tipo === "cubeta");
        if (iC >= 0) {
          const a = malla.nueva();
          tubo(a, [0, -0.3 * M * PG, 0], [0, 0, 0], 0.13 * M * PG, 12, cCubeta, 0.16 * M * PG);
          disco(a, [0, -0.04 * M * PG, 0], 0.15 * M * PG, 12, cAgua);
          const mat = malla.material(); mats.push(mat);
          cubeta = new THREE.Mesh(malla.geometria(a), mat); cubeta.frustumCulled = false; cubeta.renderOrder = 6; scene.add(cubeta);
        }
        const verdorEn = (t) => {
          const f = p.marchita_dur > 0 ? clamp((t - p.marchita_s) / p.marchita_dur, 0, 1) : (t >= p.marchita_s ? 1 : 0);
          const s = f * f * (3 - 2 * f);
          return p.verdor_inicial + (p.verdor_final - p.verdor_inicial) * s;
        };
        return { id: p.id, M, PG, W2, D2, mats, matV, matS, matAgua, uPx, uT, fl, ROLES, cubeta, iC, verdorEn };
      });
    },
    en(t, lista, ctx) {
      const { clamp, malla } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo && !(m.uniforms.uBrillo.value > 1.5)) m.uniforms.uBrillo.value = 1 + 0.15 * kb;
        s.matV.uniforms.uBrillo.value = 1 + 0.45 * kb; s.matS.uniforms.uBrillo.value = 1 + 0.45 * kb;
        if (s.matAgua) s.matAgua.uniforms.uBrillo.value = 1 + 0.12 * Math.sin(t * 1.7) + 0.06 * Math.sin(t * 4.3);
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        // el verdor: cada grupo g (umbral (g − 0.5)/NG) está verde si el verdor lo pasa; en el cruce la verde baja y la marchita sube
        const vd = clamp(s.verdorEn(t), 0, 1), BAJO = 2.8 * s.M;
        for (let g = 1; g <= NG; g++) {
          const th = (g - 0.5) / NG, x = clamp((vd - th) * NG + 0.5, 0, 1);     // 1 verde · 0 marchita
          malla.hundir(s.matV, g, (1 - x) * BAJO); malla.hundir(s.matS, g, x * BAJO);
        }
        s.matV.uniforms.uTinte.value = 0.28 * (1 - vd);
        if (!s.fl) continue;
        s.ROLES.forEach((q, i) => {
          let u, v, du, dv, sp = 0;
          if (q.ru) {
            const L = q.ru.L || 1, m = ((q.s0 * 2 * L + q.v0 * t) % (2 * L) + 2 * L) % (2 * L), qq = m > L ? 2 * L - m : m, sg = m > L ? -1 : 1;
            [u, v, du, dv] = enPol(q.ru, qq); du *= sg; dv *= sg; sp = q.v0;
          } else { u = q.u; v = q.v; [du, dv] = q.mira; }
          const [x, y] = s.W2(u, v), [dx, dy] = s.D2(du, dv);
          s.fl.poner(i, x, y, dx, dy, 1, 0, sp);
          if (i === s.iC && s.cubeta) {
            const rx = dy, ry = -dx, sw = 0.04 * Math.sin(t * 5.5 * q.v0), bx = x + rx * (0.34 + sw) * s.M * s.PG, by = y + ry * (0.34 + sw) * s.M * s.PG;
            s.cubeta.position.set(bx, ctx.altura(bx, by) + 0.78 * s.M * s.PG, -by);
          }
        });
        s.fl.listo();
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
