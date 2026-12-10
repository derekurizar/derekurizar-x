// Pieza «trasladopalo» (ficha: trasladopalo.json; reglas: scripts/maqueta_tipos/trasladopalo.py): un escenario GENÉRICO
// de monte del altiplano: la loma con árboles altos, un claro con un árbol grande y, a su pie, un fuego ceremonial con
// bailadores en ronda; del claro baja una vereda de tierra hasta un pueblo lejano de pocas casas. Un tronco largo sin
// ramas queda tendido al arranque de la vereda y luego va en hombros de una fila de decenas de hombres vereda abajo.
// Centrada en `lugar` (el arranque de la vereda) y orientada por `rumbo` (u: del árbol al pueblo; v: a su izquierda).
// Todo en METROS locales × `tamano`. Nada afirma un lugar real: ni la especie del árbol, ni la ruta, ni la distancia, ni
// cómo se carga más allá de «en hombros»; el fuego no lleva objetos del rito.
// Lo que se mueve (función pura de t): las llamas, las chispas y el humo; los bailadores giran (fase «fuego»: 0 apagado →
// 1 encendido; sin fase, el parámetro `fuego`); el tronco sube a los hombros y la fila lo lleva (fase «cargar»; sin
// fase, `cargar_s` o `cargar`). De noche (ES.noche): el fuego alumbra el claro y pocas ventanas del pueblo se encienden.
// Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin). «resaltar» la pieza aviva el fuego, el tronco y la fila.
// Para leerse de lejos (crítica del 2026-12-09): el fuego es grande (llamas de 2.5–3 m), `escala_gente` agranda a la
// gente y al tronco juntos (se leen como hombres con un tronco a 60–120 m) y `borde` (laderas|bosque) cierra el bloque
// con un faldón de monte que sube hasta cerros de 45–70 m a ≈ 340 m (sin el corte de tierra ni el suelo del mundo).
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const BASE = 0.1;
  const H0 = 14;
  const U0 = -62, U1 = 132, V0 = -42, V1 = 42;
  const UC0 = -44, UC1 = -20, UL = 52;
  const US = -26, UF = 100;
  const ARBOL = [-39, -9], FUEGO = [-33, -5.5];
  const PASO = 1.5, RB = 3.6;                       // paso de la vereda; radio de la ronda
  const FZ = 1.6;                                    // cuánto más grande el fuego que el de antes (se lee a 40–80 m)
  const RU = 340, RV = 360, CS = 10;                // el faldón del borde: cuánto sale del bloque y su celda
  const s3 = (x) => { const v = Math.max(0, Math.min(1, x)); return v * v * (3 - 2 * v); };
  const zg = (u, v) => {
    let z;
    if (u <= UC0) z = H0 + 12 * s3((UC0 - u) / (UC0 - U0));
    else if (u <= UC1) z = H0;
    else if (u < UL) z = H0 * (1 - s3((u - UC1) / (UL - UC1)));
    else z = 0;
    const lado = Math.max(0, Math.abs(v) - 20), fade = u < 64 ? 1 : Math.max(0, 1 - (u - 64) / 24);
    return z + 0.016 * lado * lado * fade;
  };
  // el faldón (borde laderas|bosque): fuera del bloque el monte sigue desde su orilla y sube a cerros de 45–70 m
  const ondas = (u, v, f) => 0.5 + 0.25 * Math.sin(u / 61 + f) * Math.cos(v / 47 - f * 0.7) + 0.25 * Math.sin((u + v) / 33 + f * 1.9);
  const zs = (u, v, f) => {
    const cu = Math.max(U0, Math.min(U1, u)), cv = Math.max(V0, Math.min(V1, v)), d = Math.hypot(u - cu, v - cv);
    if (d <= 1e-6) return zg(u, v);
    return zg(cu, cv) + (45 + 25 * ondas(u, v, f)) * s3((d - 30) / 280) + 3 * ondas(v, u, f + 2) * s3(d / 30);
  };
  const vc = (u) => (u > US ? 5 * Math.sin((u - US) / 22) : 0);
  const RUTA = (() => { const p = []; for (let u = US; u <= UF + 1e-6; u += PASO) p.push([u, vc(u)]); return p; })();
  const PR = (() => {
    const S = [0];
    for (let i = 1; i < RUTA.length; i++) S.push(S[i - 1] + Math.hypot(RUTA[i][0] - RUTA[i - 1][0], RUTA[i][1] - RUTA[i - 1][1]));
    const L = S[S.length - 1];
    const at = (s) => {
      const x = Math.max(0, Math.min(L, s));
      let i = 1; while (i < S.length - 1 && S[i] < x) i++;
      const a = RUTA[i - 1], b = RUTA[i], f = (x - S[i - 1]) / ((S[i] - S[i - 1]) || 1);
      const du = b[0] - a[0], dv = b[1] - a[1], n = Math.hypot(du, dv) || 1;
      return { u: a[0] + du * f, v: a[1] + dv * f, du: du / n, dv: dv / n };
    };
    return { L, at };
  })();
  const cercaVereda = (u, v, m) => u > US - 2 && u < UF + 3 && Math.abs(v - vc(u)) < m;

  MAQ.PIEZAS.trasladopalo = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      const ico1 = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      const ico0 = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const c = new THREE.Color();
      // ---- los tonos (todos del estilo)
      const cPasto = tonos.verde.clone().lerp(tonos.campo2, 0.4).multiplyScalar(oscuro ? 1.05 : 0.8);
      const cPasto2 = tonos.verde.clone().lerp(lin(COL.tierra_alta), 0.35).multiplyScalar(oscuro ? 0.95 : 0.74);
      const cTierra = lin(COL.tierra_media).lerp(tonos.arena, 0.3).multiplyScalar(oscuro ? 0.9 : 0.85);
      const cTierra2 = cTierra.clone().multiplyScalar(0.8);
      const cCorte = lin(COL.tierra_media).lerp(tonos.suelo, 0.3).multiplyScalar(oscuro ? 0.85 : 0.6);
      const cCorte2 = cCorte.clone().multiplyScalar(0.8);
      const cRoca = tonos.muro.clone().lerp(tonos.asfalto, 0.35).multiplyScalar(oscuro ? 1.0 : 0.85);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.55) : tonos.linea.clone().lerp(lin(COL.tierra_media), 0.45);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.15).multiplyScalar(oscuro ? 1.35 : dia ? 0.7 : 0.8);
      const cCorteza = lin(COL.tierra_media).lerp(tonos.arena, 0.25).multiplyScalar(oscuro ? 1.3 : 1.0);
      const cMaderaC = lin(COL.tierra_alta).lerp(tonos.arena, 0.55).multiplyScalar(oscuro ? 1.15 : 1.0);
      const cLena = lin(COL.tierra_media).lerp(tonos.linea, 0.6).multiplyScalar(0.8);
      const cCeniza = tonos.pavimento.clone().lerp(tonos.asfalto, 0.5).multiplyScalar(0.6);
      const cAdobe = tonos.muro.clone().lerp(tonos.arena, 0.45).multiplyScalar(oscuro ? 1.0 : 0.95);
      const cTeja = tonos.techo.clone().lerp(lin(COL.tierra_media), 0.45).multiplyScalar(0.9);
      const cHueco = tonos.suelo.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.25);
      const cLuz = lin(COL.luces);
      const cLlama = lin(COL.luces).lerp(lin(COL.acento), 0.35);
      const cLlama2 = lin(COL.acento).lerp(lin(COL.luces), 0.25);
      const cHumo = tonos.pavimento.clone().lerp(tonos.arena, 0.2);
      const cHombre = tonos.linea.clone().lerp(tonos.secundario, 0.15);
      const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const D2 = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.suelo(x, y) + (h + BASE) * M, -y]; };
        const G = (u, v, h) => E(u, v, zg(u, v) + h);      // h metros sobre el terreno de la pieza
        const TL = (a, b, h) => [a * M, h * M, -b * M];
        const VD = (s) => [-uy * s, 0, -ux * s];
        const UD = (s) => [ux * s, 0, -uy * s];
        const cara = (acc, P, col, ref) => {
          const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
          if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
          for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
          acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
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
        // un tubo de A a B (escena) con radios ra → rb
        const barra = (acc, A, B, ra, rb, col, seg = 6) => {
          const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
          let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1); p1 = p1.map((x) => x / pl);
          const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
          for (let i = 0; i < seg; i++) {
            const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg, o = (t, rr) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr);
            const va = o(t0, ra), vb = o(t1, ra), wa = o(t0, rb), wb = o(t1, rb), nm = o((t0 + t1) / 2, 1);
            cara(acc, [[A[0] + va[0], A[1] + va[1], A[2] + va[2]], [A[0] + vb[0], A[1] + vb[1], A[2] + vb[2]],
              [B[0] + wb[0], B[1] + wb[1], B[2] + wb[2]], [B[0] + wa[0], B[1] + wa[1], B[2] + wa[2]]], col, nm);
          }
        };
        const caja = (acc, T, a0, a1, b0, b1, c0, c1, col, tope) => {
          const C = T((a0 + a1) / 2, (b0 + b1) / 2, (c0 + c1) / 2);
          const caras = [
            [[a0, b0, c1], [a1, b0, c1], [a1, b1, c1], [a0, b1, c1]],
            [[a0, b0, c0], [a1, b0, c0], [a1, b0, c1], [a0, b0, c1]],
            [[a0, b1, c0], [a1, b1, c0], [a1, b1, c1], [a0, b1, c1]],
            [[a0, b0, c0], [a0, b1, c0], [a0, b1, c1], [a0, b0, c1]],
            [[a1, b0, c0], [a1, b1, c0], [a1, b1, c1], [a1, b0, c1]],
          ];
          caras.forEach((q, k) => {
            const V = q.map((x) => T(x[0], x[1], x[2])), m = [0, 1, 2].map((j) => (V[0][j] + V[1][j] + V[2][j] + V[3][j]) / 4 - C[j]);
            cara(acc, V, k === 0 && tope ? tope : col, m);
          });
        };
        const mats = [], vivos = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        const suelo = malla.nueva(), corte = malla.nueva(), sendero = malla.nueva(), veg = malla.nueva(), solido = malla.nueva();
        const casas = malla.nueva(), techo = malla.nueva(), huecos = malla.nueva(), focos = malla.nueva(), fogon = malla.nueva();
        const brillos = [];
        const EG = clamp(+p.escala_gente || 1, 1, 2.6), RBp = RB + 0.8 * (EG - 1), RCL = Math.max(9.5, RBp + 4);
        const enClaro = (u, v) => Math.hypot(u - FUEGO[0], v - FUEGO[1]) < RCL;
        const enPueblo = (u, v) => p.pueblo_lejos && u > 88 && u < 128 && Math.abs(v) < 30;

        // ================= el terreno: loma, claro, ladera y valle; pasto, tierra y los costados del bloque
        const DS = 2;
        for (let u = U0; u < U1 - 1e-6; u += DS) for (let v = V0; v < V1 - 1e-6; v += DS) {
          const u1 = Math.min(U1, u + DS), v1 = Math.min(V1, v + DS), um = (u + u1) / 2, vm = (v + v1) / 2, k = Math.round(u) * 131 + Math.round(v);
          const parche = hz(Math.floor(u / 6) * 37 + Math.floor(v / 6), 1);
          let col = parche < 0.55 ? cPasto : parche < 0.85 ? cPasto2 : cTierra;
          if (enClaro(um, vm)) col = Math.hypot(um - FUEGO[0], vm - FUEGO[1]) < 6 ? cTierra2 : cTierra;
          if (enPueblo(um, vm) && Math.abs(vm - vc(Math.min(um, UF))) < 9) col = cTierra;
          col = col.clone().multiplyScalar(0.9 + 0.14 * hz(k, 3));
          cara(suelo, [E(u, v, zg(u, v)), E(u1, v, zg(u1, v)), E(u1, v1, zg(u1, v1)), E(u, v1, zg(u, v1))], col);
        }
        // los costados del bloque: corte de tierra con una franja oscura arriba
        const lado = (pa, pb, ref) => {
          const n = Math.ceil(Math.hypot(pb[0] - pa[0], pb[1] - pa[1]) / DS);
          for (let i = 0; i < n; i++) {
            const a = [pa[0] + (pb[0] - pa[0]) * i / n, pa[1] + (pb[1] - pa[1]) * i / n], b = [pa[0] + (pb[0] - pa[0]) * (i + 1) / n, pa[1] + (pb[1] - pa[1]) * (i + 1) / n];
            const za = zg(a[0], a[1]), zb = zg(b[0], b[1]);
            cara(corte, [E(a[0], a[1], -BASE), E(b[0], b[1], -BASE), E(b[0], b[1], Math.max(-BASE, zb - 0.6)), E(a[0], a[1], Math.max(-BASE, za - 0.6))], cCorte.clone().multiplyScalar(0.92 + 0.12 * hz(i, 4)), ref);
            cara(corte, [E(a[0], a[1], Math.max(-BASE, za - 0.6)), E(b[0], b[1], Math.max(-BASE, zb - 0.6)), E(b[0], b[1], zb), E(a[0], a[1], za)], cCorte2, ref);
          }
        };
        const BORDE = p.borde === "laderas" || p.borde === "bosque" ? p.borde : "bloque";
        if (BORDE === "bloque") {
          lado([U0, V0], [U1, V0], VD(-1)); lado([U0, V1], [U1, V1], VD(1));
          lado([U0, V0], [U0, V1], UD(-1)); lado([U1, V0], [U1, V1], UD(1));
        }
        // el faldón: el monte que sigue fuera del bloque (las líneas de la malla coinciden con sus orillas: sin costura)
        const fase0 = 0.37 * (p.semilla % 17);
        const zf = (u, v) => zs(u, v, fase0);
        const falda = malla.nueva(), vegF = malla.nueva();
        if (BORDE !== "bloque") {
          const lin3 = (a, b, n) => { const o = []; for (let i = 0; i <= n; i++) o.push(a + (b - a) * i / n); return o; };
          const UL_ = [...lin3(U0 - RU, U0, RU / CS).slice(0, -1), ...lin3(U0, U1, 20).slice(0, -1), ...lin3(U1, U1 + RU, RU / CS)];
          const VL_ = [...lin3(V0 - RV, V0, RV / CS).slice(0, -1), ...lin3(V0, V1, 8).slice(0, -1), ...lin3(V1, V1 + RV, RV / CS)];
          for (let i = 0; i < UL_.length - 1; i++) for (let j = 0; j < VL_.length - 1; j++) {
            const u = UL_[i], u1 = UL_[i + 1], v = VL_[j], v1 = VL_[j + 1];
            if (u >= U0 - 1e-6 && u1 <= U1 + 1e-6 && v >= V0 - 1e-6 && v1 <= V1 + 1e-6) continue;   // dentro del bloque
            const um = (u + u1) / 2, vm = (v + v1) / 2, parche = hz(Math.floor(um / 24) * 41 + Math.floor(vm / 24), 90);
            const lejos = Math.min(1, Math.hypot(um - Math.max(U0, Math.min(U1, um)), vm - Math.max(V0, Math.min(V1, vm))) / 260);
            let col = parche < 0.5 ? cPasto : parche < 0.82 ? cPasto2 : cCopa.clone().lerp(cPasto2, 0.5);
            col = col.clone().multiplyScalar((0.9 + 0.12 * hz(i * 97 + j, 91)) * (1 - 0.12 * lejos));
            cara(falda, [E(u, v, zf(u, v)), E(u1, v, zf(u1, v)), E(u1, v1, zf(u1, v1)), E(u, v1, zf(u, v1))], col);
          }
          // los árboles del faldón: bosque tupido o manchas en las laderas (tronco y dos o tres copas, más simples que los de cerca)
          const NA = BORDE === "bosque" ? 620 : 260;
          for (let i = 0, n = 0; i < NA * 3 && n < NA; i++) {
            const u = U0 - RU + 6 + (U1 - U0 + 2 * RU - 12) * hz(i, 92), v = V0 - RV + 6 + (V1 - V0 + 2 * RV - 12) * hz(i, 93);
            const d = Math.hypot(u - Math.max(U0, Math.min(U1, u)), v - Math.max(V0, Math.min(V1, v)));
            if (d < 75 + 30 * hz(i, 102)) continue;        // cerca del bloque, pasto abierto: los árboles no tapan la escena
            if (BORDE === "laderas" && ondas(u * 1.7, v * 1.7, fase0 + 4) < 0.55) continue;     // en manchas
            const h0 = zf(u, v), ht = 12 + 10 * hz(i, 94), rc = 2.2 + 1.6 * hz(i, 95);
            barra(vegF, E(u, v, h0 - 0.4), E(u, v, h0 + ht * 0.6), 0.28 + 0.01 * ht, 0.12, cTronco.clone().multiplyScalar(0.85 + 0.2 * hz(i, 96)), 6);
            const nm = 2 + (hz(i, 97) < 0.5 ? 1 : 0);
            for (let j = 0; j < nm; j++) {
              const f = nm > 1 ? j / (nm - 1) : 0, sz = rc * (1.15 - 0.45 * f);
              gema(vegF, j === 0 ? ico1 : ico0, E(u + 0.6 * (hz(i * 5 + j, 98) - 0.5) * rc, v + 0.6 * (hz(i * 5 + j, 99) - 0.5) * rc, h0 + ht * (0.55 + 0.4 * f)), sz, sz * 0.9, sz, hz(i + j, 100) * 3,
                cCopa.clone().multiplyScalar((0.7 + 0.35 * hz(i * 5 + j, 101)) * (1 - 0.1 * Math.min(1, d / 260))), 0.2);
            }
            n++;
          }
        }

        // ================= la vereda: una cinta de tierra pisada con orillas más claras y piedras sueltas
        for (let i = 1; i < RUTA.length; i++) {
          const [ua, va] = RUTA[i - 1], [ub, vb] = RUTA[i];
          const du = ub - ua, dv = vb - va, n = Math.hypot(du, dv) || 1, pu = -dv / n, pv = du / n;
          const w = 1.1 + 0.25 * hz(i, 5), we = w + 0.45;
          const P = (u, v, o, h) => E(u + pu * o, v + pv * o, zg(u + pu * o, v + pv * o) + h);
          cara(sendero, [P(ua, va, -w, 0.05), P(ub, vb, -w, 0.05), P(ub, vb, w, 0.05), P(ua, va, w, 0.05)], cTierra.clone().multiplyScalar(0.95 + 0.1 * hz(i, 6)));
          for (const s of [-1, 1]) cara(sendero, [P(ua, va, s * w, 0.05), P(ub, vb, s * w, 0.05), P(ub, vb, s * we, 0.035), P(ua, va, s * we, 0.035)], cTierra2.clone().lerp(cPasto2, 0.4));
          if (hz(i, 7) < 0.5) { const s = hz(i, 8) < 0.5 ? -1 : 1, o = s * (w + 0.3), sz = 0.14 + 0.16 * hz(i, 9); gema(solido, ico0, P(ua + du * 0.5, va + dv * 0.5, o, sz * 0.3), sz, sz * 0.6, sz, hz(i, 10) * 3, cRoca.clone().multiplyScalar(0.8 + 0.3 * hz(i, 11))); }
        }

        // ================= los árboles altos (genéricos: tronco y copa en masas), rocas y matorral
        const vivosArb = [];
        const arbol = (acc, u, v, ht, rc, k, tono) => {
          const h0 = zg(u, v);
          barra(acc, E(u, v, h0 - 0.3), E(u, v, h0 + ht * 0.72), 0.22 + 0.012 * ht, 0.1, cTronco.clone().multiplyScalar(0.85 + 0.25 * hz(k, 12)), 12);
          const nm = 4 + Math.floor(hz(k, 13) * 3);
          for (let j = 0; j < nm; j++) {
            const f = j / (nm - 1), a = TAU * hz(k * 7 + j, 14), rr = rc * 0.45 * (1 - f) * hz(k * 7 + j, 15);
            const hh = h0 + ht * (0.5 + 0.45 * f), sz = rc * (1 - 0.45 * f) * (0.75 + 0.3 * hz(k * 7 + j, 16));
            gema(acc, ico1, E(u + rr * Math.cos(a), v + rr * Math.sin(a), hh), sz, sz * 0.85, sz, hz(j + k, 17) * 3, (tono || cCopa).clone().multiplyScalar(0.75 + 0.35 * hz(k * 7 + j, 18)), 0.2);
          }
        };
        let nArb = 0;
        for (let i = 0; i < 520 && nArb < 120; i++) {
          const u = U0 + 2 + (U1 - U0 - 4) * hz(i, 20), v = V0 + 2 + (V1 - V0 - 4) * hz(i, 21);
          if (cercaVereda(u, v, 7) || enClaro(u, v) || Math.hypot(u - ARBOL[0], v - ARBOL[1]) < 8) continue;
          if (enPueblo(u, v) && Math.abs(v) < 26) continue;
          if (u > UL && u < 88 && Math.abs(v) < 18 && hz(i, 22) < 0.75) continue;      // el valle, más abierto
          if (Math.abs(v) < 18 && u > UC1 && u < UL && hz(i, 23) < 0.6) continue;       // la ladera, claros de pasto
          if (u > UC1 && u < UF && Math.abs(v - vc(u)) < 16 && hz(i, 28) < 0.85) continue;   // el corredor de la vereda, abierto
          // alrededor del claro y del arranque de la fila, el monte más ralo y más bajo: el fuego y la fila se ven desde 60–220 m
          const cerca = u > -56 && u < 30 && Math.abs(v - FUEGO[1]) < 36;
          if (cerca && hz(i, 29) < 0.6) continue;
          const ht = cerca ? 8 + 6 * hz(i, 24) : 12 + 10 * hz(i, 24), rc = 1.8 + 1.4 * hz(i, 25);
          if (nArb < 14 && Math.abs(v) < 26 && u < 30) {   // los cercanos se mecen
            const copa = malla.nueva(), Pv = E(u, v, zg(u, v));
            arbol(copa, u, v, ht, rc, i);
            const g = malla.geometria(copa); g.translate(-Pv[0], -Pv[1], -Pv[2]);
            const mat = malla.material(); mats.push(mat);
            const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 3; m.position.set(Pv[0], Pv[1], Pv[2]); scene.add(m);
            vivosArb.push({ m, f: hz(i, 26) * TAU, w: 0.6 + 0.4 * hz(i, 27) });
          } else arbol(veg, u, v, ht, rc, i);
          nArb++;
        }
        for (let i = 0; i < 90; i++) {   // matorral
          const u = U0 + 4 + (U1 - U0 - 8) * hz(i, 30), v = V0 + 3 + (V1 - V0 - 6) * hz(i, 31);
          if (cercaVereda(u, v, 2.4) || enClaro(u, v) || (enPueblo(u, v) && Math.abs(v) < 26)) continue;
          const sz = 0.5 + 0.7 * hz(i, 32);
          gema(veg, ico1, E(u, v, zg(u, v) + sz * 0.35), sz * 1.2, sz * 0.7, sz, hz(i, 33) * 3, cCopa.clone().lerp(cPasto2, 0.4).multiplyScalar(0.75 + 0.3 * hz(i, 34)), 0.2);
        }
        for (let i = 0; i < 40; i++) {   // rocas
          const u = U0 + 4 + (U1 - U0 - 8) * hz(i, 35), v = V0 + 3 + (V1 - V0 - 6) * hz(i, 36);
          if (cercaVereda(u, v, 2.2) || enClaro(u, v) || enPueblo(u, v)) continue;
          const sz = 0.3 + 0.8 * hz(i, 37);
          gema(solido, ico0, E(u, v, zg(u, v) + sz * 0.2), sz * 1.3, sz * 0.7, sz, hz(i, 38) * 3, cRoca.clone().multiplyScalar(0.75 + 0.35 * hz(i, 39)));
        }

        // ================= el árbol grande del claro: tronco ancho, raíces y ramas gruesas
        {
          const [au, av] = ARBOL, h0 = zg(au, av), ht = 24;
          const vA = malla.nueva();
          barra(vA, E(au, av, h0 - 0.4), E(au, av, h0 + ht * 0.62), 0.85, 0.42, cTronco, 16);
          for (let j = 0; j < 7; j++) { const a = TAU * (j / 7 + 0.05 * hz(j, 40)); barra(vA, E(au + 0.5 * Math.cos(a), av + 0.5 * Math.sin(a), h0 + 0.7), E(au + 2.3 * Math.cos(a), av + 2.3 * Math.sin(a), h0 - 0.1), 0.32, 0.08, cTronco.clone().multiplyScalar(0.9), 8); }
          const ramas = [];
          for (let j = 0; j < 6; j++) {
            const a = TAU * (j / 6 + 0.1 * hz(j, 41)), hb = h0 + ht * (0.4 + 0.08 * j), la = 4 + 2.5 * hz(j, 42);
            const tip = [au + la * Math.cos(a), av + la * Math.sin(a), hb + 3 + 2 * hz(j, 43)];
            barra(vA, E(au, av, hb), E(tip[0], tip[1], tip[2]), 0.32, 0.12, cTronco, 8);
            ramas.push(tip);
          }
          ramas.push([au, av, h0 + ht * 0.8]);
          ramas.forEach((tp, j) => {
            for (let q = 0; q < 4; q++) {
              const a = TAU * hz(j * 9 + q, 44), rr = 1.6 * hz(j * 9 + q, 45), sz = 2.6 + 1.2 * hz(j * 9 + q, 46);
              gema(vA, ico1, E(tp[0] + rr * Math.cos(a), tp[1] + rr * Math.sin(a), tp[2] + 1.2 * hz(q + j, 47)), sz, sz * 0.8, sz, hz(q, 48) * 3, cCopa.clone().multiplyScalar(0.78 + 0.3 * hz(j * 9 + q, 49)), 0.2);
            }
          });
          const Pv = E(au, av, h0), g = malla.geometria(vA); g.translate(-Pv[0], -Pv[1], -Pv[2]);
          const mat = malla.material(); mats.push(mat);
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 3; m.position.set(Pv[0], Pv[1], Pv[2]); scene.add(m);
          vivosArb.push({ m, f: 1.3, w: 0.45 });
        }

        // ================= el fuego: círculo de piedras, ceniza y leña cruzada (las llamas se mueven en `en`)
        const [fu, fv] = FUEGO, fh = zg(fu, fv);
        for (let j = 0; j < 14; j++) {
          const a = TAU * j / 14, sz = (0.2 + 0.08 * hz(j, 50)) * FZ;
          gema(fogon, ico0, E(fu + 0.95 * FZ * Math.cos(a), fv + 0.95 * FZ * Math.sin(a), fh + sz * 0.35), sz * 1.2, sz * 0.8, sz, a, cRoca.clone().multiplyScalar(0.8 + 0.3 * hz(j, 51)));
        }
        for (let a = 0; a < 16; a++) { const a0 = TAU * a / 16, a1 = TAU * (a + 1) / 16; cara(fogon, [E(fu, fv, fh + 0.04), E(fu + 0.8 * FZ * Math.cos(a0), fv + 0.8 * FZ * Math.sin(a0), fh + 0.03), E(fu + 0.8 * FZ * Math.cos(a1), fv + 0.8 * FZ * Math.sin(a1), fh + 0.03), E(fu, fv, fh + 0.04)], cCeniza); }
        for (let j = 0; j < 6; j++) {
          const a = TAU * j / 6 + 0.3 * hz(j, 52);
          barra(fogon, E(fu + 0.75 * FZ * Math.cos(a), fv + 0.75 * FZ * Math.sin(a), fh + 0.08), E(fu + 0.05 * Math.cos(a), fv + 0.05 * Math.sin(a), fh + 0.55 * FZ), 0.07 * FZ, 0.06 * FZ, cLena.clone().multiplyScalar(0.85 + 0.3 * hz(j, 53)), 6);
        }
        // las llamas: lenguas (conos facetados) en sus propios ejes; `en` las estira y las apaga
        const accL = malla.nueva(), accL2 = malla.nueva();
        const lengua = (acc, rr, hh, col) => {
          const seg = 7;
          for (let i = 0; i < seg; i++) {
            const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg;
            cara(acc, [TL(rr * Math.cos(a0), rr * Math.sin(a0), 0), TL(rr * Math.cos(a1), rr * Math.sin(a1), 0), TL(0, 0, hh), TL(0, 0, hh)], col, [Math.cos((a0 + a1) / 2), 0.3, -Math.sin((a0 + a1) / 2)]);
          }
        };
        lengua(accL, 0.42 * FZ, FZ, cLlama2); lengua(accL2, 0.22 * FZ, FZ, cLlama);
        const matL = malla.material({ luz: true }); mats.push(matL); vivos.push(matL);
        const gL = malla.geometria(accL), gL2 = malla.geometria(accL2);
        const llamas = [];
        for (let j = 0; j < 7; j++) {
          const a = TAU * j / 7, rr = j === 0 ? 0 : 0.32 * FZ;
          for (const [g, esc] of [[gL, 1], [gL2, 0.7]]) {
            const m = new THREE.Mesh(g, matL); m.frustumCulled = false; m.renderOrder = 6; scene.add(m);
            const P = E(fu + rr * Math.cos(a), fv + rr * Math.sin(a), fh + 0.3 * FZ + (esc < 1 ? 0.05 : 0));
            m.position.set(P[0], P[1], P[2]);
            llamas.push({ m, h: (j === 0 ? 1.9 : 1.05 + 0.4 * hz(j, 54)) * esc, f: hz(j, 55) * TAU, w: esc, rr: rr / FZ, a });
          }
        }
        // el resplandor en el suelo (aditivo), que crece con el fuego
        const uFuego = { value: 0 }, uPx = { value: 1 }, uT = { value: 0 };
        {
          const g = new THREE.CircleGeometry(1, 40); g.rotateX(-Math.PI / 2);
          const mR = new THREE.ShaderMaterial({ uniforms: { uFuego, uT, cA: { value: cLuz.clone() }, uK: { value: noche ? 0.55 : 0.18 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uFuego, uT, uK; varying vec2 vP; void main(){ float r = length(vP); float a = uK * uFuego * exp(-r * r * 3.2) * (0.9 + 0.1 * sin(uT * 9.0)); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          const m = new THREE.Mesh(g, mR); m.frustumCulled = false; m.renderOrder = 4;
          const P = E(fu, fv, fh + 0.06); m.position.set(P[0], P[1], P[2]); m.scale.setScalar((noche ? 12 : 9) * FZ * M); scene.add(m);
        }
        // chispas y humo (puntos que suben; su brillo lo da uFuego)
        {
          const N = 46, g = new THREE.BufferGeometry(), pos = new Float32Array(N * 3), fa = new Float32Array(N * 3);
          const P = E(fu, fv, fh + 0.5 * FZ);
          for (let i = 0; i < N; i++) { pos.set(P, i * 3); fa.set([hz(i, 56), hz(i, 57), i < 26 ? 0 : 1], i * 3); }
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 3));
          const mC = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uFuego, uM: { value: M * FZ }, cA: { value: cLuz.clone() }, cH: { value: cHumo.clone() }, uKh: { value: noche ? 0.12 : 0.3 } }, transparent: true, depthWrite: false,
            vertexShader: "uniform float uPx, uT, uM; attribute vec3 aF; varying float vA; varying float vH; void main(){ float per = aF.z > 0.5 ? 6.0 : 1.6; float a = fract(uT / per + aF.x); float sube = aF.z > 0.5 ? 9.0 : 5.0; vec3 p = position + vec3(sin(aF.y * 40.0 + uT * 1.3) * (0.2 + a * 1.2), a * sube, cos(aF.y * 31.0 + uT * 1.1) * (0.2 + a * 1.2)) * uM; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; float s = aF.z > 0.5 ? (0.5 + 2.4 * a) : 0.09; gl_PointSize = clamp(s * uM * uPx / max(1e-3, -mv.z), 1.0, 90.0); vA = (1.0 - a) * smoothstep(0.0, 0.1, a); vH = aF.z; }",
            fragmentShader: sRGB + "uniform vec3 cA, cH; uniform float uFuego, uKh; varying float vA; varying float vH; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; if (vH > 0.5) { float a = uKh * uFuego * vA * exp(-r * r * 2.6); if (a < 0.004) discard; gl_FragColor = vec4(srgb(cH), a); } else { float a = uFuego * vA * exp(-r * r * 3.0); if (a < 0.01) discard; gl_FragColor = vec4(srgb(cA) * a, a); } }" });
          const m = new THREE.Points(g, mC); m.frustumCulled = false; m.renderOrder = 8; scene.add(m);
        }

        // ================= el pueblo lejano: casas genéricas de adobe con teja a dos aguas
        if (p.pueblo_lejos) {
          let k = 0; const hechas = [];
          for (let i = 0; i < 160 && k < 22; i++) {
            const u = 90 + 36 * hz(i, 60), v = -26 + 52 * hz(i, 61);
            if (Math.abs(v - vc(Math.min(u, UF))) < 4.5 + (u > UF ? 3 : 0)) continue;
            const la = 5 + 3 * hz(i, 62), lb = 4 + 2 * hz(i, 63), ht = 2.6 + 0.6 * hz(i, 64), giro = (hz(i, 65) < 0.5 ? 0 : 1) * Math.PI / 2 + 0.12 * (hz(i, 66) - 0.5);
            const cg = Math.cos(giro), sg = Math.sin(giro);
            const T = (a, b, h) => E(u + a * cg - b * sg, v + a * sg + b * cg, h);
            const h0 = zg(u, v) - 0.2, col = cAdobe.clone().multiplyScalar(0.88 + 0.2 * hz(i, 67));
            if (hechas.some((q) => Math.hypot(q[0] - u, q[1] - v) < 8.5)) continue;   // sin encimarse
            hechas.push([u, v]);
            caja(casas, T, -la / 2, la / 2, -lb / 2, lb / 2, h0, h0 + ht, col);
            caja(casas, T, -la / 2 - 0.05, la / 2 + 0.05, -lb / 2 - 0.05, lb / 2 + 0.05, h0, h0 + 0.5, col.clone().multiplyScalar(0.7));
            // la teja a dos aguas con su alero
            const o = 0.5, hc = h0 + ht + 1.3, tc = cTeja.clone().multiplyScalar(0.88 + 0.2 * hz(i, 68));
            for (const s of [-1, 1]) {
              for (let a = -la / 2 - o; a < la / 2 + o - 1e-6; a += 0.3) {
                const a1 = Math.min(la / 2 + o, a + 0.3), tt = tc.clone().multiplyScalar(Math.round((a + la) / 0.3) % 2 ? 1.08 : 0.93);
                cara(techo, [T(a, s * (lb / 2 + o), h0 + ht - 0.15), T(a1, s * (lb / 2 + o), h0 + ht - 0.15), T(a1, 0, hc), T(a, 0, hc)], tt);
              }
            }
            for (const s of [-1, 1]) cara(casas, [T(s * la / 2, -lb / 2, h0 + ht), T(s * la / 2, lb / 2, h0 + ht), T(s * la / 2, 0, hc - 0.1), T(s * la / 2, 0, hc - 0.1)], col, s > 0 ? UD(1) : UD(-1));
            // la puerta y una ventana en la cara larga que mira a la vereda; de noche, pocas encendidas
            const sf = (v - vc(Math.min(u, UF))) > 0 ? -1 : 1, bf = sf * (lb / 2 + 0.03);
            const luzP = noche && hz(i, 69) < 0.22, luzV = noche && hz(i, 70) < 0.28;
            caja(luzP ? focos : huecos, T, -0.5, 0.5, bf - 0.02, bf + 0.02, h0 + 0.4, h0 + 2.2, luzP ? cLuz.clone().multiplyScalar(0.55) : cHueco);
            caja(luzV ? focos : huecos, T, 1.2, 2.1, bf - 0.02, bf + 0.02, h0 + 1.2, h0 + 2.0, luzV ? cLuz.clone().multiplyScalar(0.5) : cHueco);
            if (luzP) brillos.push({ P: T(0, bf * 1.15, h0 + 1.6), k: 1 });
            if (luzV) brillos.push({ P: T(1.65, bf * 1.15, h0 + 1.6), k: 0.8 });
            k++;
          }
        }

        // ================= las mallas fijas
        poner(suelo, { desfase: 2 }, 2);
        poner(corte, {}, 2);
        poner(sendero, { desfase: 3 }, 3);
        poner(veg, {}, 3);
        poner(falda, { desfase: 2 }, 2);
        poner(vegF, {}, 3);
        poner(solido, { desfase: 1 }, 3);
        poner(casas, {}, 3);
        poner(techo, {}, 3);
        poner(huecos, { desfase: 2 }, 3);
        const matFog = poner(fogon, {}, 3); if (matFog) vivos.push(matFog);
        const matFoc = poner(focos, { desfase: 3, luz: true }, 4); if (matFoc) matFoc.uniforms.uBrillo.value = 1.7;
        if (brillos.length) {
          const g = new THREE.BufferGeometry(), pos = new Float32Array(brillos.length * 3), fa = new Float32Array(brillos.length * 2);
          brillos.forEach((b, i) => { pos.set(b.P, i * 3); fa[i * 2] = hz(i, 71); fa[i * 2 + 1] = b.k; });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 2));
          const mB = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uTam: { value: 3.2 * M }, cA: { value: cLuz.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx, uTam, uT; attribute vec2 aF; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uTam * uPx / max(1e-3, -mv.z), 1.5, 30.0); vA = aF.y * (0.9 + 0.06 * sin(uT * 2.3 + aF.x * 40.0)); }",
            fragmentShader: sRGB + "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.55 * vA * exp(-r * r * 4.5); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          const m = new THREE.Points(g, mB); m.frustumCulled = false; m.renderOrder = 9; scene.add(m);
        }
        // el resplandor del fuego en el aire (un punto grande que tiembla)
        const gF = new THREE.BufferGeometry(); gF.setAttribute("position", new THREE.BufferAttribute(new Float32Array(E(fu, fv, fh + 1.2 * FZ)), 3));
        const mF = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uFuego, uTam: { value: (noche ? 13 : 4) * FZ * M }, cA: { value: cLuz.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: "uniform float uPx, uTam, uT, uFuego; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uTam * uPx / max(1e-3, -mv.z), 2.0, 260.0); vA = uFuego * (0.85 + 0.1 * sin(uT * 8.1) + 0.05 * sin(uT * 13.7)); }",
          fragmentShader: sRGB + "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.5 * vA * exp(-r * r * 3.5); gl_FragColor = vec4(srgb(cA) * a, a); }" });
        const pF = new THREE.Points(gF, mF); pF.frustumCulled = false; pF.renderOrder = 9; scene.add(pF);

        // ================= el tronco: cilindro largo sin ramas, con corteza en anillos y los cortes claros en las puntas
        const LT = clamp(+p.largo_tronco_m || 24, 10, 35);
        const accT = malla.nueva();
        {
          const seg = 14, n = Math.ceil(LT / 1.5);
          for (let i = 0; i < n; i++) {
            const x0 = -LT / 2 + LT * i / n, x1 = -LT / 2 + LT * (i + 1) / n;
            const r0 = 0.27 - 0.1 * (i / n), r1 = 0.27 - 0.1 * ((i + 1) / n);
            for (let j = 0; j < seg; j++) {
              const a0 = TAU * j / seg, a1 = TAU * (j + 1) / seg, col = cCorteza.clone().multiplyScalar(0.85 + 0.25 * hz(i * 31 + j, 72));
              cara(accT, [TL(x0, r0 * Math.cos(a0), r0 * Math.sin(a0)), TL(x1, r1 * Math.cos(a0), r1 * Math.sin(a0)), TL(x1, r1 * Math.cos(a1), r1 * Math.sin(a1)), TL(x0, r0 * Math.cos(a1), r0 * Math.sin(a1))], col,
                [0, Math.sin((a0 + a1) / 2), -Math.cos((a0 + a1) / 2)]);
            }
          }
          for (const [x, rr, s] of [[-LT / 2, 0.27, -1], [LT / 2, 0.17, 1]]) {
            for (let j = 0; j < seg; j++) {
              const a0 = TAU * j / seg, a1 = TAU * (j + 1) / seg;
              cara(accT, [TL(x, 0, 0), TL(x, rr * Math.cos(a0), rr * Math.sin(a0)), TL(x, rr * Math.cos(a1), rr * Math.sin(a1)), TL(x, 0, 0)], cMaderaC, [s, 0, 0]);
            }
          }
        }
        const matT = malla.material(); mats.push(matT); vivos.push(matT);
        const mT = new THREE.Mesh(malla.geometria(accT), matT); mT.frustumCulled = false; mT.renderOrder = 5; mT.scale.set(1, EG, EG); scene.add(mT);

        // ================= la gente: los bailadores en ronda y la fila de cargadores (solo hombres)
        const PG = EG;
        const NB = clamp(p.bailadores | 0, 4, 20), NC = clamp(p.cargadores | 0, 10, 80);
        const porLado = Math.max(2, Math.floor(LT / (0.7 * EG)));
        const cargs = [];
        for (let i = 0; i < NC; i++) {
          const lado = i % 2 ? 1 : -1, j = Math.floor(i / 2);
          if (j < porLado) cargs.push({ lado, f: (j + 0.5) / Math.min(porLado, Math.ceil(NC / 2)), off: 0.43 * EG, fuera: false });
          else { const j2 = j - porLado, n2 = Math.max(1, Math.ceil(NC / 2) - porLado); cargs.push({ lado, f: (j2 + 0.5) / n2, off: 1.25 * EG, fuera: true }); }
        }
        cargs.forEach((cg, i) => { cg.f = clamp(cg.f, 0.02, 0.98) + 0.012 * (hz(i, 73) - 0.5); });
        const poseB = new Array(NB).fill("caminar"), poseC = new Array(NC).fill("de_pie");
        const flB = ctx.flota("persona", NB, { tamano: K * PG, orden: 6, semilla: (p.semilla * 13 + np * 7) % 991, pose: (i) => poseB[i],
          color: (i, vars) => vars[Math.floor(hz(i, 74) * vars.length) % vars.length] });
        // m: la fila se lee como hombres de lejos: camisas que alternan claro y oscuro a lo largo de cada lado (cada hombre se
        // separa de su vecino) y, a los de bajo el tronco, el brazo de adentro alzado con la mano sobre el tronco
        const varsO = (vars) => vars.map((v) => v.clone()).sort((a, b) => (a.r + a.g + a.b) - (b.r + b.g + b.b));
        const colC = new Array(NC);
        const cClaro = cHombre.clone().multiplyScalar(1.15), cPiel = lin(COL.tierra_media).lerp(tonos.secundario, 0.28);
        const flC = ctx.flota("persona", NC, { tamano: K * PG, orden: 6, semilla: (p.semilla * 17 + np * 3 + 2) % 997, pose: (i) => poseC[i],
          color: (i, vars) => {
            const j = Math.floor(i / 2), vo = varsO(vars), osc = vo.slice(0, Math.max(1, Math.ceil(vo.length / 3)));
            const col = (j + (i % 2)) % 2 === 0 ? cClaro.clone().multiplyScalar(0.92 + 0.12 * hz(i, 76))
              : osc[Math.floor(hz(i, 77) * osc.length) % osc.length].clone().multiplyScalar(0.8 + 0.15 * hz(i, 79));
            colC[i] = col; return col;
          } });
        // el brazo alzado: hombro → codo (afuera y arriba del tronco) → mano sobre el tronco, en el marco del hombre
        // (x adelante, y arriba, z hacia el tronco); de pie con el tronco tendido, se esconde
        const brazos = [];
        cargs.forEach((cg, i) => {
          if (cg.fuera) { brazos.push(null); return; }
          const col = colC[i] || cClaro, Ms = M * EG, rT = 0.27 - 0.1 * clamp(cg.f, 0, 1);
          const off = 0.43, P = (x, y, z) => [x * Ms, y * Ms, z * Ms * cg.lado];
          const hom = P(0.03, 1.37, 0.2), codo = P(0.2, 1.62 + 0.12, off - 0.37), mano = P(0.13, 1.62 + rT + 0.04, off - 0.06);
          const acc = malla.nueva();
          barra(acc, hom, codo, 0.062 * Ms, 0.055 * Ms, col, 8);
          barra(acc, codo, mano, 0.055 * Ms, 0.047 * Ms, col, 8);
          const pu = [mano[0] + (mano[0] - codo[0]) * 0.25, mano[1] + (mano[1] - codo[1]) * 0.25, mano[2] + (mano[2] - codo[2]) * 0.25];
          barra(acc, mano, pu, 0.05 * Ms, 0.04 * Ms, cPiel, 8);
          const mat = malla.material(); mats.push(mat);
          const m = new THREE.Mesh(malla.geometria(acc), mat); m.frustumCulled = false; m.renderOrder = 6; m.visible = false; scene.add(m);
          brazos.push(m);
        });

        return { id: p.id, M, K, W2, D2, E, G, mats, vivos, uPx, uT, uFuego, vivosArb, llamas, mT, LT, flB, flC, poseB, poseC, NB, NC, cargs, EG, RBp, brazos,
          fuego: !!p.fuego, cargar: clamp(+p.cargar || 0, 0, 1), cargarS: p.cargar_s === null || p.cargar_s === undefined ? null : +p.cargar_s,
          cargarDur: Math.max(4, +p.cargar_dur || 40), hz, yaw: Math.atan2(uy, ux) };
      });
    },
    en(t, lista, ctx) {
      const { clamp, THREE } = ctx;
      const X = new THREE.Vector3(1, 0, 0), dir = new THREE.Vector3();
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo && !(m.uniforms.uBrillo.value > 1.45)) m.uniforms.uBrillo.value = 1 + 0.25 * kb;
        for (const m of s.vivos) if (m.uniforms && m.uniforms.uBrillo && !(m.uniforms.uBrillo.value > 1.45)) m.uniforms.uBrillo.value = 1 + 0.6 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        for (const a of s.vivosArb) {
          const w = a.w * (0.012 * Math.sin(TAU * t / 6.1 + a.f) + 0.006 * Math.sin(TAU * t / 2.3 + a.f * 2));
          a.m.rotation.set(w, 0, 0.6 * w);
        }
        // ---- las fases (la fase manda: si un evento la escribió, vale lo escrito)
        const F = (ctx.cuadro && ctx.cuadro.fases && ctx.cuadro.fases[s.id]) || {};
        const kF = "fuego" in F ? clamp(F.fuego, 0, 1) : (s.fuego ? 1 : 0);
        let kC, mueve = false, velC = 1.1;
        const s0 = s.LT / 2 + 1, s1 = PR.L - s.LT / 2 - 4;
        if ("cargar" in F) { kC = clamp(F.cargar, 0, 1); mueve = kC > 0.08 && kC < 0.999; }
        else if (s.cargarS !== null) {
          const q = (t - s.cargarS) / s.cargarDur;
          kC = t < s.cargarS ? 0 : q < 0.04 ? 0.08 * s3(q / 0.04) : Math.min(1, 0.08 + 0.92 * (q - 0.04) / 0.96);
          mueve = q > 0.04 && q < 1; velC = (s1 - s0) / (s.cargarDur * 0.96);
        } else kC = s.cargar;
        // ---- el fuego: las lenguas crecen con kF y tiemblan
        s.uFuego.value = kF;
        for (const l of s.llamas) {
          const fl = 0.75 + 0.18 * Math.sin(t * 7.3 + l.f) + 0.1 * Math.sin(t * 12.9 + l.f * 3) + 0.06 * Math.sin(t * 3.1 + l.f * 5);
          const k = s3(kF * 1.6 - l.rr * 1.2);
          l.m.visible = k > 0.02;
          l.m.scale.set(Math.max(0.001, k * (0.9 + 0.12 * Math.sin(t * 5.1 + l.f))), Math.max(0.001, k * l.h * fl), Math.max(0.001, k));
          l.m.rotation.set(0.12 * Math.sin(t * 2.7 + l.f), l.f + t * 0.4, 0.12 * Math.cos(t * 3.3 + l.f));
        }
        // ---- los bailadores: entran uno a uno con el fuego y giran en ronda
        const W = 0.24;                       // rad/s de la ronda
        for (let i = 0; i < s.NB; i++) {
          const kin = s3((kF - 0.25 - 0.6 * i / s.NB) / 0.15);
          const a = TAU * i / s.NB + W * t, rr = s.RBp + 0.25 * Math.sin(t * 0.9 + i);
          const u = FUEGO[0] + rr * Math.cos(a), v = FUEGO[1] + rr * Math.sin(a);
          const [x, y] = s.W2(u, v), [dx, dy] = s.D2(-Math.sin(a), Math.cos(a));
          s.poseB[i] = "caminar";
          s.flB.poner(i, x, y, dx, dy, kin, 0, kin > 0.5 ? W * rr : 0, { lev: 0 });
        }
        s.flB.listo();
        // ---- el tronco: tendido al arranque; sube a los hombros (kC 0 → 0.08) y recorre la vereda (0.08 → 1)
        const lev = s3(kC / 0.08), sc = s0 + (s1 - s0) * clamp((kC - 0.08) / 0.92, 0, 1);
        const A = PR.at(sc - s.LT / 2), B = PR.at(sc + s.LT / 2);
        const hA = zg(A.u, A.v) + (0.26 + lev * 1.36) * s.EG, hB = zg(B.u, B.v) + (0.26 + lev * 1.36) * s.EG;
        const PA = s.E(A.u, A.v, hA), PB = s.E(B.u, B.v, hB);
        // el tronco va al revés de la marcha: la punta gruesa atrás (A), la delgada adelante (B)
        dir.set(PB[0] - PA[0], PB[1] - PA[1], PB[2] - PA[2]).normalize();
        s.mT.position.set((PA[0] + PB[0]) / 2, (PA[1] + PB[1]) / 2, (PA[2] + PB[2]) / 2);
        s.mT.quaternion.setFromUnitVectors(X, dir);
        // ---- los cargadores: a los dos lados del tronco, sobre el terreno; caminan si la fila avanza
        const lu = B.u - A.u, lv = B.v - A.v, ln = Math.hypot(lu, lv) || 1, tu = lu / ln, tv = lv / ln;
        for (let i = 0; i < s.NC; i++) {
          const cg = s.cargs[i], f = cg.f;
          const u = A.u + lu * f - tv * cg.lado * cg.off, v = A.v + lv * f + tu * cg.lado * cg.off;
          const [x, y] = s.W2(u, v);
          let dx, dy;
          if (kC <= 0.001) {   // tendido: de pie a su lado, mirando el tronco; algunos hablan
            [dx, dy] = s.D2(tv * cg.lado, -tu * cg.lado);
            s.poseC[i] = s.hz(i, 78) < 0.25 ? "hablar" : "de_pie";
          } else {
            [dx, dy] = s.D2(tu, tv);
            s.poseC[i] = mueve ? "caminar" : "de_pie";
          }
          s.flC.poner(i, x, y, dx, dy, 1, 0, mueve ? velC : 0, { lev: 0 });
          const br = s.brazos[i];
          if (br) {
            br.visible = lev > 0.85;
            if (br.visible) {
              // el marco del hombre: x = adelante (la marcha), y = arriba, z = a su derecha (el lado del tronco va en la geometría)
              const P0 = s.G(u, v, 0), fx = tu, fz = tv, [wx, wy] = s.D2(fx, fz);
              br.position.set(P0[0], P0[1] - (1 - lev) * 1.36 * s.EG * s.M, P0[2]);
              br.rotation.set(0, Math.atan2(wy, wx), 0);
            }
          }
        }
        s.flC.listo();
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
