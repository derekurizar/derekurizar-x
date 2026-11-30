// Pieza «laderabarrio» (ficha: laderabarrio.json; reglas: scripts/maqueta_tipos/laderabarrio.py): un sector GENÉRICO de
// ladera de barranco poblado, de cerca. TERRAZAS de casas apiñadas de block (algunas pintadas), madera y lámina (alguna
// covacha), cada fila sobre su andador de concreto con su muro de contención; una casa de DOS PLANTAS (block abajo, madera
// arriba) con su ESCALERA EMPINADA por fuera; la VEREDA de gradas con pasamanos que baja de la calle de arriba al río;
// RELLENO de tierra con basura entre las filas, en las orillas y en la otra orilla; el RÍO turbio al fondo, que corre.
// Centrada en `lugar` (el medio de la ladera, u = UC) y orientada por `rumbo` (u: ladera abajo; v: a su izquierda).
// Todo en METROS locales × `tamano`. Nada afirma un lugar real: trazo, terrazas y número de casas son ilustrativos; sin
// marcas, cintas ni rótulos en las casas; sin tinacos, antenas ni cables (ninguna fuente los describe).
// Lo que se mueve (función pura de t): vecinos de pie en sus puertas (hablan, gesticulan, se quedan); con `salen_con_bulto`
// unos pocos salen de su casa con un bulto al hombro desde `salen_s`, van por el andador, bajan la escalerita a la vereda y
// suben por ella a la calle; el río corre con su espuma; las copas se mecen. De noche: puertas, ventanas y focos.
// Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin). «resaltar» la pieza aviva las casas y a quienes salen.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const BASE = 0.1, UC = 27;
  const PERFIL = [[-16, 24], [0, 24], [54, 2.5], [55.5, 0], [63, 0], [67.5, 5], [72, 5]];
  const U0 = -16, U1 = 72, V0 = -30, V1 = 30, H0 = 24;
  const UR0 = 55.5, UR1 = 63;                       // el cauce
  const NF = 6, P = 50 / NF;                         // las filas de casas (terrazas) y su paso
  const AND = 1.6;                                   // el ancho del andador de cada fila
  const LS = 0.6;                                    // la huella de una grada de la vereda
  const zg = (u) => {
    if (u <= PERFIL[0][0]) return PERFIL[0][1];
    for (let i = 1; i < PERFIL.length; i++) {
      const [a, za] = PERFIL[i - 1], [b, zb] = PERFIL[i];
      if (u <= b) return za + (zb - za) * (u - a) / ((b - a) || 1);
    }
    return PERFIL[PERFIL.length - 1][1];
  };
  const vc = (u) => 1.2 * Math.sin(u / 7);
  const ufila = (r) => 2 + (r + 1) * P - 1.9;        // el frente de las casas de la fila r (el andador va de ahí a + AND)
  const hfila = (r) => zg(ufila(r) - 4.9) + 0.15;    // el piso de la fila r
  const gradaTop = (u) => { const j = Math.floor(u / LS); return zg(j * LS) + 0.03; };
  const pieVereda = (u) => (u <= 0 ? H0 + 0.12 : u >= 54 ? zg(u) + 0.05 : gradaTop(u));
  const poli = (pts) => {                            // [[u, v, h]] → recorrido por metros
    const S = [0];
    for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const L = S[S.length - 1];
    const at = (s) => {
      const x = Math.max(0, Math.min(L, s));
      let i = 1; while (i < S.length - 1 && S[i] < x) i++;
      const a = pts[i - 1], b = pts[i], f = (x - S[i - 1]) / ((S[i] - S[i - 1]) || 1);
      const du = b[0] - a[0], dv = b[1] - a[1], n = Math.hypot(du, dv) || 1;
      return { u: a[0] + du * f, v: a[1] + dv * f, h: a[2] + (b[2] - a[2]) * f, du: du / n, dv: dv / n };
    };
    return { L, at };
  };

  MAQ.PIEZAS.laderabarrio = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      const ico1 = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      const c = new THREE.Color();
      // ---- los tonos (todos del estilo)
      const cTierra = lin(COL.tierra_media).lerp(tonos.arena, 0.2).multiplyScalar(oscuro ? 0.85 : 0.8);
      const cTierra2 = lin(COL.tierra_alta).lerp(lin(COL.tierra_media), 0.5).multiplyScalar(oscuro ? 0.7 : 0.7);
      const cRelleno = lin(COL.tierra_media).lerp(tonos.asfalto, 0.35).multiplyScalar(oscuro ? 0.8 : 0.66);
      const cPasto = tonos.verde.clone().lerp(tonos.campo2, 0.35).multiplyScalar(oscuro ? 1.15 : 0.85);
      const cCorte = lin(COL.tierra_media).lerp(tonos.suelo, 0.3).multiplyScalar(oscuro ? 0.9 : 0.6);
      const cCorte2 = cCorte.clone().multiplyScalar(0.8);
      const cGrada = tonos.pavimento.clone().lerp(tonos.arena, 0.12).multiplyScalar(oscuro ? 1.15 : 1.0);
      const cConc = tonos.pavimento.clone().multiplyScalar(oscuro ? 1.0 : 0.82);
      const cJunta = cGrada.clone().multiplyScalar(0.7);
      const cAsfalto = tonos.asfalto.clone().multiplyScalar(oscuro ? 1.2 : 1.0);
      const cBlock = tonos.muro.clone().lerp(tonos.pavimento, 0.45).multiplyScalar(oscuro ? 1.0 : 0.96);
      const cZocalo = tonos.muro.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.78);
      const pintas = [tonos.secundario, tonos.agua, tonos.arena, tonos.verde, lin(COL.costa)];
      const cMadera = lin(COL.tierra_alta).lerp(lin(COL.tierra_media), 0.55).multiplyScalar(oscuro ? 0.75 : 0.9);
      const cLamina = tonos.techo.clone().lerp(tonos.pavimento, 0.35);
      const cOxido = tonos.techo.clone().lerp(lin(COL.tierra_media), 0.55).multiplyScalar(0.85);
      const cMetal = tonos.asfalto.clone().lerp(tonos.pavimento, 0.5);
      const cOscuro = tonos.linea.clone().lerp(tonos.asfalto, 0.4);
      const cHueco = tonos.suelo.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.25);
      const cTrapo = lin(COL.costa).lerp(tonos.arena, 0.2).multiplyScalar(0.7);
      const cAgua = tonos.agua.clone().lerp(lin(COL.tierra_media), 0.5).multiplyScalar(oscuro ? 0.9 : 0.7);
      const cEspuma = lin(COL.costa).lerp(tonos.arena, 0.3).multiplyScalar(oscuro ? 0.8 : 0.85);
      const cLodo = lin(COL.tierra_media).lerp(tonos.asfalto, 0.5).multiplyScalar(0.6);
      const cLuz = lin(COL.luces);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.12).multiplyScalar(oscuro ? 1.5 : dia ? 0.85 : 0.95);
      const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => { const uu = u - UC; return [p.x + (uu * ux - v * uy) * M, p.y + (uu * uy + v * ux) * M]; };
        const D2 = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.suelo(x, y) + (h + BASE) * M, -y]; };
        const VD = (s) => [-uy * s, 0, -ux * s];
        const UD = (s) => [ux * s, 0, -uy * s];
        const cara = (acc, Pp, col, ref) => {
          const [A, B, , D] = Pp, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
          if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
          for (const v of Pp) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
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
        const gema = (acc, tri, Pp, rx, ry, rz, rot, col, plana = 0) => {
          const cr = Math.cos(rot), sr = Math.sin(rot), v = [];
          for (let i = 0; i < tri.length; i += 3) {
            const x = tri[i] * rx * M, y = tri[i + 1] * ry * M, z = tri[i + 2] * rz * M;
            v.push(Pp[0] + x * cr - z * sr, Pp[1] + y, Pp[2] + x * sr + z * cr);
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
        const cil = (acc, u, v, h0, h1, rr, seg, col) => {
          const C = E(u, v, (h0 + h1) / 2);
          for (let i = 0; i < seg; i++) {
            const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg;
            const Pp = [E(u + rr * Math.cos(a0), v + rr * Math.sin(a0), h0), E(u + rr * Math.cos(a1), v + rr * Math.sin(a1), h0),
              E(u + rr * Math.cos(a1), v + rr * Math.sin(a1), h1), E(u + rr * Math.cos(a0), v + rr * Math.sin(a0), h1)];
            cara(acc, Pp, col, [0, 1, 2].map((j) => (Pp[0][j] + Pp[1][j]) / 2 - C[j]));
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
        const huecos = malla.nueva(), focos = malla.nueva(), veg = malla.nueva(), corte = malla.nueva(), agua = malla.nueva();
        const brillos = [];
        const enVereda = (u, v) => u > -0.5 && u < 55 && Math.abs(v - vc(u)) < 1.1;

        // ================= las casas: se reparten primero (el suelo sabe dónde hay terrazas)
        const NCASAS = clamp(p.casas | 0, 20, 70);
        const filas = [];
        let dosK = -1;
        for (let rr = 0; rr < NF; rr++) {
          const uf = ufila(rr), hf = hfila(rr), vv = vc(uf - 2.5), lista = [];
          // del lado −v (de la vereda hacia afuera) y del lado +v
          for (const s of [-1, 1]) {
            let v = vv + s * 3.2, i = 0;
            while (true) {
              const forzada = s < 0 && i === 0 && rr === 2 && p.casa_dos_pisos;
              const w = forzada ? 6.6 : 3.4 + 2.6 * hz(rr * 50 + i + (s > 0 ? 25 : 0), 1);
              const va = s > 0 ? v : v - w, vb = s > 0 ? v + w : v;
              if (va < V0 + 1.2 || vb > V1 - 1.2) break;
              lista.push({ fila: rr, uf, hf, va, vb, s, d: forzada ? 5.4 : 4.2 + 1.4 * hz(rr * 50 + i + (s > 0 ? 25 : 0), 2), forzada });
              v += s * (w + 0.18 + 0.45 * hz(rr * 50 + i, 3));
              i++;
            }
          }
          filas.push({ uf, hf, vv, lista });
        }
        let todas = [];
        filas.forEach((f) => { todas = todas.concat(f.lista); });
        // si sobran, se quitan por azar fijo (quedan lotes de relleno); la forzada no se quita
        const orden = todas.map((ca, i) => [ca.forzada ? -1 : hz(i, 4), i]).sort((a, b) => a[0] - b[0]);
        const quitar = new Set(orden.slice(Math.min(todas.length, NCASAS)).map((x) => x[1]));
        todas = todas.filter((_, i) => !quitar.has(i));
        // los andadores: de la casa más a −v a la más a +v de cada fila, sin pisar la vereda (escalerita a cada lado)
        filas.forEach((f, rr) => {
          const mias = todas.filter((ca) => ca.fila === rr);
          f.lados = {};
          for (const s of [-1, 1]) {
            const ls = mias.filter((ca) => ca.s === s);
            if (!ls.length) continue;
            const ext = s < 0 ? Math.min(...ls.map((ca) => ca.va)) : Math.max(...ls.map((ca) => ca.vb));
            f.lados[s] = { a: f.vv + s * 2.9, b: ext + s * 0.2 };
          }
        });

        // ================= el terreno: calle de arriba, ladera de tierra con pasto ralo y relleno, cauce y la otra orilla
        const us = [];
        for (let u = U0; u < U1; u += 1) us.push(u);
        for (const [b] of PERFIL) us.push(b);
        us.push(U1);
        const uu = [...new Set(us.map((x) => Math.round(x * 100) / 100))].sort((a, b) => a - b);
        for (let iu = 0; iu < uu.length - 1; iu++) {
          const u = uu[iu], u1 = uu[iu + 1], um = (u + u1) / 2;
          for (let v = V0; v < V1 - 1e-6; v += 1) {
            const v1 = Math.min(V1, v + 1), vm = (v + v1) / 2, k = Math.round(um) * 131 + Math.round(vm);
            let col;
            if (um < 0) col = cGrada.clone().multiplyScalar(0.9);
            else if (um < 54) {
              const parche = hz(Math.floor(um / 3) * 37 + Math.floor(vm / 3), 5);
              col = parche < 0.3 ? cPasto : parche < 0.62 ? cTierra : cRelleno;
              if (Math.abs(vm) > 25 || um > 48) col = hz(k, 6) < 0.7 ? cRelleno : cTierra2;
              if (enVereda(um, vm)) col = cTierra2;
            } else if (um < UR1 + 0.5) col = cLodo;
            else col = hz(k, 7) < 0.6 ? cRelleno : cTierra2;
            col = col.clone().multiplyScalar(0.88 + 0.16 * hz(k, 8));
            cara(suelo, [E(u, v, zg(u)), E(u1, v, zg(u1)), E(u1, v1, zg(u1)), E(u, v1, zg(u))], col);
          }
        }
        // el corte: paredes de tierra a los lados, atrás y al frente, con capas
        for (const s of [-1, 1]) {
          const v = s < 0 ? V0 : V1;
          for (let iu = 0; iu < uu.length - 1; iu++) {
            const u = uu[iu], u1 = uu[iu + 1], z0 = zg(u), z1 = zg(u1);
            cara(corte, [E(u, v, -BASE), E(u1, v, -BASE), E(u1, v, Math.max(-BASE, z1 - 0.5)), E(u, v, Math.max(-BASE, z0 - 0.5))], cCorte.clone().multiplyScalar(0.92 + 0.12 * hz(Math.round(u) + s * 50, 9)), VD(s));
            cara(corte, [E(u, v, Math.max(-BASE, z0 - 0.5)), E(u1, v, Math.max(-BASE, z1 - 0.5)), E(u1, v, z1), E(u, v, z0)], cCorte2, VD(s));
            if (z0 > 3) for (let i = 0; i < 3; i++) { const h = z0 * (0.2 + 0.25 * i) + 0.4 * hz(Math.round(u) + i * 9, 10); cara(corte, [E(u, v + s * 0.005, h), E(u1, v + s * 0.005, h - 0.4), E(u1, v + s * 0.005, h - 0.3), E(u, v + s * 0.005, h + 0.1)], cCorte2, VD(s)); }
          }
        }
        for (const [ub, zz, sg] of [[U0, H0, -1], [U1, zg(U1), 1]]) {
          cara(corte, [E(ub, V0, -BASE), E(ub, V1, -BASE), E(ub, V1, zz - 0.5), E(ub, V0, zz - 0.5)], cCorte, UD(sg));
          cara(corte, [E(ub, V0, zz - 0.5), E(ub, V1, zz - 0.5), E(ub, V1, zz), E(ub, V0, zz)], cCorte2, UD(sg));
        }

        // ================= el río turbio: agua en franjas, orillas de lodo y piedras (la espuma se mueve en `en`)
        if (p.rio_fondo) {
          for (let u = UR0 + 0.4; u < UR1 - 0.4 - 1e-6; u += 0.9) {
            const u1 = Math.min(UR1 - 0.4, u + 0.9);
            for (let v = V0; v < V1 - 1e-6; v += 3) {
              const k = Math.round(u * 3) * 97 + Math.round(v);
              cara(agua, [E(u, v, 0.18), E(u1, v, 0.18), E(u1, v + 3, 0.18), E(u, v + 3, 0.18)], cAgua.clone().multiplyScalar(0.9 + 0.18 * hz(k, 11)));
            }
          }
          for (let i = 0; i < 34; i++) {
            const lado = i % 2, u = lado ? UR1 - 0.5 - 0.6 * hz(i, 12) : UR0 + 0.3 + 0.6 * hz(i, 12), v = V0 + 1 + 58 * hz(i, 13), sz = 0.2 + 0.35 * hz(i, 14);
            gema(solido, ico1, E(u, v, 0.1 + sz * 0.3), sz, sz * 0.6, sz * 1.2, hz(i, 15) * 3, cZocalo.clone().multiplyScalar(0.7 + 0.3 * hz(i, 16)));
          }
        }

        // ================= la calle de arriba: asfalto, banquetas, el murito del borde y casas del otro lado
        cj(solido, -10, -4, V0, V1, H0 - 0.2, H0 + 0.02, cAsfalto);
        for (let v = V0 + 1; v < V1 - 1; v += 4) cj(rayas, -7.06, -6.94, v, v + 2, H0 + 0.02, H0 + 0.025, cGrada);
        cj(solido, -4, -0.7, V0, V1, H0 - 0.2, H0 + 0.15, cConc, { tope: cGrada });
        cj(solido, -11.6, -10, V0, V1, H0 - 0.2, H0 + 0.15, cConc, { tope: cGrada });
        // el murito del borde, abierto en la boca de la vereda
        for (const [ma, mb] of [[V0, vc(0) - 1.0], [vc(0) + 1.0, V1]]) {
          cj(solido, -0.7, 0, ma, mb, H0, H0 + 0.95, cZocalo.clone().multiplyScalar(1.05), { tope: cGrada.clone().multiplyScalar(0.9) });
          for (let v = ma + 2.4; v < mb; v += 2.4) cj(rayas, -0.72, 0.02, v, v + 0.04, H0 + 0.15, H0 + 0.95, cZocalo.clone().multiplyScalar(0.8), { sinTope: true });
        }
        const casasCalle = [];
        for (let v = V0 + 0.6, i = 0; v < V1 - 3; i++) {
          const w = 5 + 3 * hz(i + 900, 17);
          casasCalle.push({ va: v, vb: Math.min(V1 - 0.6, v + w), dos: hz(i + 900, 18) < 0.55, i });
          v += w + 0.1;
        }

        // ================= la vereda: gradas de concreto con nariz, pasamanos de tubo, del río a la calle
        const NG = Math.ceil(54 / LS);
        for (let j = 0; j < NG; j++) {
          const ua = j * LS, ub = Math.min(54, ua + LS), vm = vc((ua + ub) / 2), top = zg(ua) + 0.03;
          cj(solido, ua, ub, vm - 0.8, vm + 0.8, zg(ub) - 0.3, top, cConc.clone().multiplyScalar(0.92 + 0.12 * hz(j, 19)), { tope: cGrada.clone().multiplyScalar(0.94 + 0.1 * hz(j, 20)) });
          cj(rayas, ub - 0.05, ub, vm - 0.8, vm + 0.8, top - 0.04, top + 0.004, cJunta);
          if (j % 4 === 1) {
            const pu = (ua + ub) / 2, pv = vm + 0.9;
            barra(solido, E(pu, pv, top - 0.05), E(pu, pv, top + 0.95), 0.025 * M, cMetal, 5);
            const j2 = j + 4;
            if (j2 < NG) { const pu2 = j2 * LS + LS / 2, pv2 = vc(pu2) + 0.9; barra(solido, E(pu, pv, top + 0.95), E(pu2, pv2, zg(j2 * LS) + 0.03 + 0.95), 0.028 * M, cMetal, 5); }
          }
        }
        cj(solido, 54, UR0 + 0.2, vc(54) - 0.8, vc(54) + 0.8, -0.1, zg(54) + 0.05, cConc, { tope: cGrada });

        // ================= los andadores de cada fila: losa con su muro de contención y la escalerita a la vereda
        filas.forEach((f) => {
          for (const s of [-1, 1]) {
            const L = f.lados[s]; if (!L) continue;
            const v0 = Math.min(L.a, L.b), v1 = Math.max(L.a, L.b);
            cj(solido, f.uf, f.uf + AND, v0, v1, zg(f.uf + AND) - 0.3, f.hf, cConc.clone().multiplyScalar(0.9), { tope: cGrada.clone().multiplyScalar(0.92) });
            for (let v = v0 + 1.5; v < v1; v += 1.5) cj(rayas, f.uf, f.uf + AND, v - 0.015, v + 0.015, f.hf, f.hf + 0.004, cJunta);
            for (let h = zg(f.uf + AND) + 0.4; h < f.hf - 0.1; h += 0.4) cj(rayas, f.uf + AND, f.uf + AND + 0.012, v0, v1, h, h + 0.02, cConc.clone().multiplyScalar(0.7), { sinTope: true });
            // escalerita empinada del andador a la vereda (baja hacia la vereda, de L.a a la orilla de la vereda)
            const ve = f.vv + s * 0.8, hv = gradaTop(f.uf + AND / 2), n = Math.max(3, Math.ceil((f.hf - hv) / 0.33));
            for (let k = 0; k < n; k++) {
              const fa = k / n, fb = (k + 1) / n, va = L.a + (ve - L.a) * fa, vb = L.a + (ve - L.a) * fb, ht = f.hf + (hv - f.hf) * fb;
              cj(solido, f.uf + 0.1, f.uf + AND - 0.1, va, vb, Math.min(zg(f.uf + AND), ht) - 0.3, ht, cConc, { tope: cGrada.clone().multiplyScalar(0.96 + 0.06 * (k % 2)) });
            }
            barra(solido, E(f.uf + 0.12, L.a, f.hf + 0.9), E(f.uf + 0.12, ve, hv + 0.9), 0.025 * M, cMetal, 5);
            barra(solido, E(f.uf + 0.12, L.a, f.hf), E(f.uf + 0.12, L.a, f.hf + 0.9), 0.025 * M, cMetal, 5);
          }
        });

        // ================= cada casa: zócalo, muros (block, block pintado, madera o lámina), puerta, ventanas, techo con peso
        const puertas = [];
        const casaMuro = (k, u0, u1, v0, v1, hf, hw, tipo, dosOpt) => {
          const colM = tipo === "madera" ? cMadera.clone().multiplyScalar(0.88 + 0.22 * hz(k, 21))
            : tipo === "lamina" ? cOxido.clone().lerp(cLamina, hz(k, 22)).multiplyScalar(0.9)
              : tipo === "pintada" ? cBlock.clone().lerp(pintas[Math.floor(hz(k, 23) * pintas.length) % pintas.length], 0.45)
                : cBlock.clone().multiplyScalar(0.9 + 0.14 * hz(k, 24));
          cj(muros, u0, u1, v0, v1, hf, hf + hw, colM);
          if (tipo === "lamina") {
            for (let v = v0 + 0.25; v < v1 - 0.05; v += 0.25) cj(rayas, u1, u1 + 0.025, v, v + 0.05, hf, hf + hw, colM.clone().multiplyScalar(0.75), { sinTope: true });
            for (let u = u0 + 0.25; u < u1 - 0.05; u += 0.25) for (const vv of [v0 - 0.025, v1]) cj(rayas, u, u + 0.05, vv, vv + 0.025, hf, hf + hw, colM.clone().multiplyScalar(0.75), { sinTope: true });
          } else {
            const paso = tipo === "madera" ? 0.25 : 0.4;
            for (let h = hf + paso; h < hf + hw - 0.1; h += paso) cj(rayas, u0 - 0.012, u1 + 0.012, v0 - 0.012, v1 + 0.012, h, h + 0.02, colM.clone().multiplyScalar(0.72), { sinTope: true });
            if (tipo !== "madera") cj(solido, u0 - 0.03, u1 + 0.03, v0 - 0.03, v1 + 0.03, hf + hw - 0.12, hf + hw, colM.clone().multiplyScalar(0.85), { sinTope: true });
          }
          return colM;
        };
        const ventana = (k, uF, wv, h0, luzOn) => {
          const w0 = wv - 0.5, w1 = wv + 0.5, h1 = h0 + 0.85, col = luzOn ? cLuz.clone().multiplyScalar(0.42 + 0.2 * hz(k, 25)) : cHueco;
          cj(luzOn ? focos : huecos, uF, uF + 0.03, w0, w1, h0, h1, col);
          for (let i = 0; i <= 4; i++) { const bv = w0 + (w1 - w0) * i / 4; barra(solido, E(uF + 0.06, bv, h0), E(uF + 0.06, bv, h1), 0.012 * M, cOscuro, 4); }
          cj(solido, uF, uF + 0.12, w0 - 0.06, w1 + 0.06, h0 - 0.08, h0, cZocalo);
          if (luzOn && hz(k, 26) < 0.5) brillos.push(E(uF + 0.4, wv, h0 + 0.45));
        };
        const puerta = (k, uF, dv, hf, luzP, abierta) => {
          cj(luzP ? focos : huecos, uF, uF + 0.03, dv - 0.45, dv + 0.45, hf, hf + 2.0, luzP ? cLuz.clone().multiplyScalar(0.55) : cHueco);
          for (const e of [-1, 1]) cj(solido, uF, uF + 0.06, dv + e * 0.45 - 0.05, dv + e * 0.45 + 0.05, hf, hf + 2.05, cMadera.clone().multiplyScalar(0.8));
          cj(solido, uF, uF + 0.06, dv - 0.5, dv + 0.5, hf + 2.0, hf + 2.1, cMadera.clone().multiplyScalar(0.8));
          if (!abierta) cj(solido, uF + 0.01, uF + 0.05, dv - 0.4, dv + 0.4, hf + 0.02, hf + 1.96, cMetal.clone().lerp(cMadera, 0.5).multiplyScalar(0.9));
          if (luzP) brillos.push(E(uF + 0.4, dv, hf + 1.4));
        };
        const techoLamina = (k, u0, u1, v0, v1, top, carga) => {
          const o = 0.35, ta = top + 0.45, tb = top + 0.05, rust = hz(k, 30) < 0.55;
          const cT = (rust ? cOxido : cLamina).clone().multiplyScalar(0.92 + 0.12 * hz(k, 31));
          const hT = (u) => ta + (tb - ta) * (u - (u0 - o)) / (u1 - u0 + 2 * o);
          for (let v = v0 - o; v < v1 + o - 1e-6; v += 0.24) {
            const vv = Math.min(v1 + o, v + 0.24), t2 = cT.clone().multiplyScalar(Math.round((v - v0) / 0.24) % 2 ? 1.1 : 0.94);
            cara(techo, [E(u0 - o, v, hT(u0 - o)), E(u1 + o, v, hT(u1 + o)), E(u1 + o, vv, hT(u1 + o)), E(u0 - o, vv, hT(u0 - o))], t2);
          }
          cara(techo, [E(u1 + o, v0 - o, tb - 0.07), E(u1 + o, v1 + o, tb - 0.07), E(u1 + o, v1 + o, tb), E(u1 + o, v0 - o, tb)], cT.clone().multiplyScalar(0.7), UD(1));
          if (!carga) return;
          for (let i = 0; i < 2 + Math.floor(hz(k, 32) * 3); i++) {
            const pu = u0 + (u1 - u0) * hz(k * 7 + i, 33), pv = v0 + (v1 - v0) * hz(k * 7 + i, 34), sz = 0.14 + 0.1 * hz(k * 7 + i, 35);
            gema(techo, ico1, E(pu, pv, hT(pu) + sz * 0.5), sz, sz * 0.7, sz, hz(i, 36) * 3, cZocalo.clone().multiplyScalar(0.8 + 0.3 * hz(i + k, 37)));
          }
          for (let i = 0; i < 1 + Math.floor(hz(k, 38) * 2); i++) {
            const pv = v0 + (v1 - v0) * (0.2 + 0.6 * hz(k * 5 + i, 39)), pa = u0 + 0.3, pb = u1 - 0.3 - (u1 - u0) * 0.3 * hz(i, 40);
            barra(techo, E(pa, pv, hT(pa) + 0.05), E(pb, pv + 0.4 * (hz(i + k, 41) - 0.5), hT(pb) + 0.05), 0.05 * M, cMadera.clone().multiplyScalar(0.75), 4);
          }
          if (hz(k, 42) < 0.16) {   // una silla vieja quebrada sobre el techo
            const su = (u0 + u1) / 2, sv = (v0 + v1) / 2 + 0.5, sh = hT(su);
            for (const [a, b] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) barra(techo, E(su + a, sv + b, sh), E(su + a * 0.8, sv + b, sh + 0.42), 0.018 * M, cMadera, 4);
            cj(techo, su - 0.24, su + 0.24, sv - 0.24, sv + 0.24, sh + 0.42, sh + 0.46, cMadera);
            barra(techo, E(su - 0.22, sv - 0.2, sh + 0.44), E(su - 0.34, sv - 0.2, sh + 0.9), 0.018 * M, cMadera, 4);
          }
        };
        todas.forEach((ca, k) => {
          const u1 = ca.uf, u0 = ca.uf - ca.d, v0 = ca.va, v1 = ca.vb, hf = ca.hf;
          const tipo = ca.forzada ? "block" : hz(k, 43) < 0.13 ? "lamina" : hz(k, 44) < 0.18 ? "madera" : hz(k, 45) < 0.45 ? "pintada" : "block";
          const dos = ca.forzada || (tipo !== "lamina" && hz(k, 46) < 0.16);
          const hw = tipo === "lamina" ? 2.2 + 0.2 * hz(k, 47) : 2.45 + 0.35 * hz(k, 47);
          cj(solido, u0 - 0.05, u1 + 0.05, v0 - 0.05, v1 + 0.05, zg(u1) - 0.3, hf, cZocalo.clone().multiplyScalar(0.9 + 0.15 * hz(k, 48)), { tope: cZocalo });
          casaMuro(k, u0, u1, v0, v1, hf, hw, tipo);
          let top = hf + hw;
          const ancho = v1 - v0;
          // la puerta de abajo (en la casa de dos plantas, del lado contrario a la escalera) y su ventana
          const dvP = ca.forzada ? v1 - 1.1 : (ca.s > 0 ? v0 + 0.9 : v1 - 0.9);
          const luzP = noche && hz(k, 49) < 0.55;
          puerta(k, u1, dvP, hf, luzP, true);
          if (ancho > 3.2) ventana(k, u1, ca.forzada ? v0 + 3.8 : (ca.s > 0 ? Math.min(v1 - 0.8, v0 + 2.3) : Math.max(v0 + 0.8, v1 - 2.3)), hf + 1.0, noche && hz(k, 50) < 0.7);
          puertas.push({ u: u1 + 0.55, v: dvP, h: hf, fila: ca.fila, s: ca.s, k, forzada: ca.forzada });
          if (dos) {   // la planta de arriba, de madera en tablas, con su ventana
            const h2 = 2.35, a0 = u0 + 0.1, a1 = u1 - 0.1, cm = cMadera.clone().multiplyScalar(0.86 + 0.22 * hz(k, 51));
            cj(solido, u0 - 0.04, u1 + 0.08, v0 - 0.04, v1 + 0.04, top, top + 0.14, cConc);   // la losa
            cj(muros, a0, a1, v0 + 0.1, v1 - 0.1, top + 0.14, top + h2, cm);
            for (let h = top + 0.36; h < top + h2 - 0.05; h += 0.22) cj(rayas, a0 - 0.012, a1 + 0.012, v0 + 0.088, v1 - 0.088, h, h + 0.018, cm.clone().multiplyScalar(0.7), { sinTope: true });
            const lz = noche && hz(k, 52) < 0.65;
            ventana(k + 500, a1, ca.forzada ? v1 - 1.4 : (v0 + v1) / 2, top + 1.0, lz);
            if (ca.forzada) {
              // la escalera empinada por fuera, sobre el andador: huellas sueltas, larguero, pasamanos y el descanso arriba
              const vA = v0 + 0.35, vB = v0 + 2.9, n = 9, hTop = top + 0.14;
              const uA = u1 + 0.12, uB = u1 + 0.95;
              for (let i = 1; i <= n; i++) {
                const vv = vA + (vB - vA) * (i - 0.5) / n, hh = hf + (hTop - hf) * i / (n + 1);
                cj(solido, uA, uB, vv - 0.16, vv + 0.16, hh - 0.06, hh, cConc.clone().multiplyScalar(0.95 + 0.08 * (i % 2)), { tope: cGrada });
              }
              cj(solido, uA, uB, vB, vB + 1.3, hTop - 0.16, hTop, cConc, { tope: cGrada });   // el descanso
              barra(solido, E(uB, vB + 0.05, hf), E(uB, vB + 0.05, hTop - 0.16), 0.05 * M, cMetal, 6);
              barra(solido, E(uB, vB + 1.25, hf), E(uB, vB + 1.25, hTop - 0.16), 0.05 * M, cMetal, 6);
              barra(solido, E(uB - 0.04, vA, hf + 0.05), E(uB - 0.04, vB, hTop - 0.1), 0.04 * M, cMetal.clone().multiplyScalar(0.85), 5);
              barra(solido, E(uB, vA, hf + 0.95), E(uB, vB, hTop + 0.9), 0.025 * M, cMetal, 5);
              barra(solido, E(uB, vB, hTop + 0.9), E(uB, vB + 1.3, hTop + 0.9), 0.025 * M, cMetal, 5);
              for (const vv of [vA, vB, vB + 1.3]) { const hb = vv <= vA ? hf : hTop; barra(solido, E(uB, vv, hb), E(uB, vv, hb + 0.92), 0.02 * M, cMetal, 4); }
              puerta(k + 700, a1, vB + 0.65, hTop, noche, false);
            }
            top += h2;
          }
          techoLamina(k, u0, u1, v0, v1, top, true);
        });
        // las casas del otro lado de la calle (el fondo): dos plantas de block, puertas a la calle
        casasCalle.forEach((cc) => {
          const k = 2000 + cc.i, u0 = U0 + 0.3, u1 = -11.6, hf = H0 + 0.15;
          const hw = cc.dos ? 5.2 : 2.8, tipo = hz(k, 53) < 0.5 ? "pintada" : "block";
          casaMuro(k, u0, u1, cc.va, cc.vb, hf, hw, tipo);
          puerta(k, u1, cc.va + 1.0, hf, noche && hz(k, 54) < 0.6, false);
          if (cc.vb - cc.va > 4) ventana(k, u1, cc.va + 3.0, hf + 1.0, noche && hz(k, 55) < 0.6);
          if (cc.dos) { ventana(k + 1, u1, cc.va + 1.2, hf + 3.6, noche && hz(k, 56) < 0.5); if (cc.vb - cc.va > 4) ventana(k + 2, u1, cc.va + 3.0, hf + 3.6, noche && hz(k, 57) < 0.5); }
          cj(solido, u0 - 0.1, u1 + 0.1, cc.va - 0.05, cc.vb + 0.05, hf + hw, hf + hw + 0.5, cZocalo.clone().multiplyScalar(1.05));   // el pretil
        });

        // ================= relleno con basura: entre las filas, en las orillas, al pie y en la otra orilla
        const basura = (u, v, i) => {
          const a = 0.12 + 0.28 * hz(i, 60), col = [cMetal, cTrapo, cTierra2, tonos.secundario.clone().multiplyScalar(0.6), tonos.agua.clone().multiplyScalar(0.6)][i % 5].clone().multiplyScalar(0.75 + 0.35 * hz(i, 61));
          if (i % 3 === 0) gema(solido, ico1, E(u, v, zg(u) + a * 0.4), a * 1.2, a * 0.7, a, hz(i, 62) * 3, col, 0.2);   // bolsas
          else cj(solido, u - a, u + a, v - a * 0.7, v + a * 0.7, zg(u) - 0.05, zg(u) + a * 0.8, col);
        };
        let ib = 0;
        filas.forEach((f) => {
          for (let i = 0; i < 18; i++, ib++) {
            const u = f.uf + AND + 0.2 + 1.4 * hz(ib, 63), v = V0 + 1 + 58 * hz(ib, 64);
            if (!enVereda(u, v)) basura(u, v, ib);
          }
        });
        for (let i = 0; i < 70; i++, ib++) { const s = i % 2 ? 1 : -1, u = 1 + 52 * hz(ib, 65), v = s * (27.3 + 2.2 * hz(ib, 66)); basura(u, v, ib); }
        for (let i = 0; i < 50; i++, ib++) { const u = 50 + 5 * hz(ib, 67), v = V0 + 1 + 58 * hz(ib, 68); if (!enVereda(u, v)) basura(u, v, ib); }
        if (p.rio_fondo) for (let i = 0; i < 60; i++, ib++) { const u = UR1 + 0.6 + 8 * hz(ib, 69), v = V0 + 1 + 58 * hz(ib, 70); basura(u, v, ib); }
        // matas en las orillas y en la otra orilla
        for (let i = 0; i < 46; i++) {
          const u = i < 30 ? 2 + 50 * hz(i, 71) : UR1 + 2 + 7 * hz(i, 71), v = i < 30 ? (i % 2 ? 1 : -1) * (25.5 + 4 * hz(i, 72)) : V0 + 2 + 56 * hz(i, 72), sz = 0.45 + 0.5 * hz(i, 73);
          gema(veg, ico1, E(u, v, zg(u) + sz * 0.4), sz, sz * 0.75, sz, hz(i, 74) * 3, cCopa.clone().multiplyScalar(0.7 + 0.35 * hz(i, 75)), 0.2);
        }

        // ================= los árboles (las copas se mecen)
        const arboles = [];
        for (const [au, av, k] of [[8, -27.5, 0], [33, 27.8, 1], [46, -27.2, 2], [68, 10, 3], [69, -16, 4]]) {
          const h0 = zg(au), ht = 2.8 + 1.0 * hz(k, 76);
          cil(veg, au, av, h0 - 0.1, h0 + ht, 0.18, 12, cTronco);
          const copa = malla.nueva(), Pv = E(au, av, h0 + ht);
          for (let i = 0; i < 14; i++) {
            const a = TAU * hz(i + k * 40, 77), rr = 1.9 * Math.sqrt(hz(i + k * 40, 78)), hh = h0 + ht + 0.6 + 1.4 * hz(i + k * 40, 79), sz = 0.9 + 0.7 * hz(i + k * 40, 80);
            gema(copa, ico1, E(au + rr * Math.cos(a), av + rr * Math.sin(a), hh), sz, sz * 0.72, sz, hz(i, 81) * 3, cCopa.clone().multiplyScalar(0.82 + 0.3 * hz(i + k * 40, 82)), 0.25);
          }
          const g = malla.geometria(copa); g.translate(-Pv[0], -Pv[1], -Pv[2]);
          const mat = malla.material(); mats.push(mat);
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 3; m.position.set(Pv[0], Pv[1], Pv[2]); scene.add(m);
          arboles.push({ m, f: hz(k, 83) * TAU, ax: [ux, -uy] });
        }
        // ================= las mallas fijas
        poner(suelo, { desfase: 2 }, 2);
        poner(corte, {}, 2);
        poner(agua, { desfase: 2 }, 2);
        poner(rayas, { desfase: 3 }, 3);
        const matMuros = poner(muros, {}, 3); if (matMuros) vivos.push(matMuros);
        const matTecho = poner(techo, {}, 3); if (matTecho) vivos.push(matTecho);
        poner(solido, { desfase: 1 }, 3);
        poner(veg, {}, 3);
        poner(huecos, { desfase: 2 }, 3);
        const matFoc = poner(focos, { desfase: 3 }, 4); if (matFoc) matFoc.uniforms.uBrillo.value = noche ? 1.7 : 1;

        // ---- la espuma y lo que flota en el río: piezas que corren a lo largo (v), puras de t
        const espuma = [];
        if (p.rio_fondo) {
          const accE = malla.nueva();
          gema(accE, ico1, [0, 0, 0], 0.35, 0.05, 0.22, 0, cEspuma, 0.5);
          const gE = malla.geometria(accE);
          const accB = malla.nueva();
          gema(accB, ico1, [0, 0, 0], 0.3, 0.14, 0.25, 0, cTrapo.clone().lerp(tonos.secundario, 0.3), 0.3);
          const gB = malla.geometria(accB);
          const matE = malla.material(); mats.push(matE);
          for (let i = 0; i < 46; i++) {
            const flota = i % 6 === 0, m = new THREE.Mesh(flota ? gB : gE, matE);
            m.frustumCulled = false; m.renderOrder = 4; scene.add(m);
            espuma.push({ m, u: UR0 + 1 + (UR1 - UR0 - 2) * hz(i, 84), f: hz(i, 85), vel: 0.9 + 0.6 * hz(i, 86), esc: 0.7 + 0.8 * hz(i, 87), rot: hz(i, 88) * TAU });
          }
        }

        // ---- los puntos de luz (de noche)
        const uPx = { value: 1 }, uT = { value: 0 };
        if (brillos.length) {
          const g = new THREE.BufferGeometry(), pos = new Float32Array(brillos.length * 3), fa = new Float32Array(brillos.length);
          brillos.forEach((b, i) => { pos.set(b, i * 3); fa[i] = hz(i, 89); });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 1));
          const mB = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uTam: { value: 2.4 * M }, cA: { value: cLuz.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx, uTam, uT; attribute float aF; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uTam * uPx / max(1e-3, -mv.z), 1.5, 30.0); vA = 0.9 + 0.06 * sin(uT * 3.1 + aF * 40.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.5 * vA * exp(-r * r * 4.5); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          const mb = new THREE.Points(g, mB); mb.frustumCulled = false; mb.renderOrder = 9; scene.add(mb);
        }

        // ================= la gente: quienes salen con su bulto y los vecinos que se quedan en sus puertas
        const PG = 1.25;   // la gente un poco más grande para leerse a 60–150 m
        const NS = clamp(p.salen_con_bulto | 0, 0, 4), NVP = clamp(p.vecinos_puerta | 0, 0, 16);
        const salenS = p.salen_s === null || p.salen_s === undefined ? 0.5 : +p.salen_s;
        // quienes salen: de las casas más cercanas a la vereda, filas 1–4 (camino corto, se ven subir)
        const candS = puertas.filter((d) => d.fila >= 1 && d.fila <= 4 && !d.forzada)
          .map((d) => [Math.abs(d.v - vc(d.u)) + 4 * hz(d.k, 90), d]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
        const salen = [];
        for (let j = 0; j < NS && j < candS.length; j++) {
          const d = candS[j], f = filas[d.fila], L = f.lados[d.s];
          const ua = f.uf + 0.85, ve = f.vv + d.s * 0.4, hv = gradaTop(ua);
          const pts = [[d.u, d.v, d.h], [ua, d.v, d.h], [ua, L.a, d.h], [ua, ve, hv]];
          for (let u = Math.floor(ua / LS) * LS - LS * 0.5; u > 0; u -= LS) pts.push([u, vc(u), pieVereda(u)]);
          const vs = d.s > 0 ? 1 : -1;
          pts.push([-0.4, vc(0), H0 + 0.12], [-2.3, vc(0), H0 + 0.15], [-2.3, vs * (16 + 3.5 * j), H0 + 0.15]);
          salen.push({ ruta: poli(pts), t0: salenS + 1.1 * j, d });
        }
        const usadas = new Set(salen.map((s) => s.d.k));
        // los que se quedan: de pie frente a su puerta, de cara al barranco; los más visibles primero
        const candV = puertas.filter((d) => !usadas.has(d.k)).map((d) => [hz(d.k, 91) + (d.fila === 0 ? 0.6 : 0), d]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
        const quedan = [];
        for (let j = 0; j < NVP && j < candV.length; j++) {
          const d = candV[j], lado = hz(j, 92) < 0.5 ? -1 : 1;
          quedan.push({ u: d.u + 0.15 * hz(j, 93), v: d.v + lado * 0.75, h: d.h, du: 1, dv: 0.5 * (hz(j, 94) - 0.5), pose: hz(j, 95) < 0.35 ? "hablar" : hz(j, 95) < 0.5 ? "gesticular" : "de_pie" });
        }
        const obj = MAQ.OBJETOS.migrante ? "migrante" : "persona";
        const flS = salen.length ? ctx.flota(obj, salen.length, { tamano: K * PG, orden: 6, semilla: (p.semilla * 23 + np * 5 + 7) % 991,
          pose: obj === "migrante" ? () => ({ nombre: "cargar", carga: "bulto", botella: false }) : () => ({ nombre: "caminar", mochila: true }),
          color: (i, vars) => vars[Math.floor(hz(i, 96) * vars.length) % vars.length] }) : null;
        const poseQ = quedan.map((q) => q.pose);
        const flQ = quedan.length ? ctx.flota("persona", quedan.length, { tamano: K * PG, orden: 6, semilla: (p.semilla * 13 + np * 7) % 991, pose: (i) => poseQ[i] || "de_pie",
          color: (i, vars) => vars[Math.floor(hz(i, 97) * vars.length) % vars.length] }) : null;

        return { id: p.id, M, W2, D2, mats, vivos, uPx, uT, arboles, espuma, salen, quedan, flS, flQ };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      const VS = 1.05;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo && !(m.uniforms.uBrillo.value > 1.45)) m.uniforms.uBrillo.value = 1 + 0.2 * kb;
        for (const m of s.vivos) if (m.uniforms && m.uniforms.uBrillo && !(m.uniforms.uBrillo.value > 1.45)) m.uniforms.uBrillo.value = 1 + 0.45 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        for (const a of s.arboles) {
          const w = 0.018 * Math.sin(TAU * t / 5.3 + a.f) + 0.008 * Math.sin(TAU * t / 2.1 + a.f * 2);
          a.m.rotation.set(w * a.ax[1], 0, w * a.ax[0]);
        }
        // ---- el río corre hacia −v: cada mancha de espuma da la vuelta al tramo (posición = función de t)
        const LV = V1 - V0 - 1;
        for (const e of s.espuma) {
          const v = V1 - 0.5 - ((e.f * LV + t * e.vel) % LV);
          const [x, y] = s.W2(e.u + 0.25 * Math.sin(t * 0.7 + e.f * 9), v);
          e.m.position.set(x, ctx.suelo(x, y) + (0.2 + BASE) * s.M, -y);
          e.m.scale.setScalar(e.esc * (0.85 + 0.15 * Math.sin(t * 1.3 + e.f * 20)));
          e.m.rotation.set(0, e.rot + t * 0.15, 0);
        }
        const pon = (fl, i, u, v, du, dv, k, vel, h) => {
          const [x, y] = s.W2(u, v), [dx, dy] = s.D2(du, dv);
          fl.poner(i, x, y, dx, dy, k, 0, vel, { lev: Math.max(0, h - zg(u)) * s.M });
        };
        // ---- quienes salen: de pie en su puerta con el bulto hasta su turno; luego andador, escalerita, vereda arriba, calle
        if (s.flS) {
          s.salen.forEach((q, i) => {
            const d = Math.max(0, (t - q.t0) * VS), a = q.ruta.at(d), mov = d > 0 && d < q.ruta.L;
            if (d <= 0) pon(s.flS, i, a.u, a.v, 1, 0, 1, 0, a.h);
            else pon(s.flS, i, a.u, a.v, mov ? a.du : 1, mov ? a.dv : 0, 1, mov ? VS : 0, a.h);
          });
          s.flS.listo();
        }
        if (s.flQ) {
          s.quedan.forEach((q, i) => pon(s.flQ, i, q.u, q.v, q.du, q.dv, 1, 0, q.h));
          s.flQ.listo();
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
