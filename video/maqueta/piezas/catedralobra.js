// Pieza «catedralobra» (ficha: catedralobra.json; reglas: scripts/maqueta_tipos/catedralobra.py): la catedral de una ciudad
// colonial nueva, vista de cerca y EN OBRA, en el lado oriente de una plaza de tierra. Genérica: no es la Catedral
// Metropolitana (planta de cruz latina, nave con bóveda de cañón sobre pilares, cúpula con cimborrio, fachada sobria con
// pilastras y tres ingresos; formas simples con aristas claras). Centrada en `lugar` (el centro de la fachada, al pie) y
// orientada por `rumbo` (u: hacia donde mira la fachada y queda la plaza; v: a su izquierda). METROS × `tamano`.
// - POR FASES (la fase «obra»: la escribe el evento `fase`; sin él, el parámetro `obra`; la fase manda): 0 los cimientos
//   (la planta a ras del suelo, zanjas, tierra removida y las criptas abovedadas); 0.4 los muros de piedra y cal a media
//   altura con sus pilares, andamios de madera, la cabria con su polea y su cuerda que sube la piedra, obreros que la cargan,
//   canteros que labran y la carreta con mulas que la trae; 0.56–0.66 suben los muros, se cierran las bóvedas, el cimborrio
//   y la cúpula, y se desarma el andamio; 0.7 estrenada: la nave cerrada con su fachada SIN campanarios ni espadaña, sin
//   andamios ni obreros, y los vecinos entran por la puerta lateral; 0.72–0.95 suben los dos campanarios (con su andamio y
//   unos obreros) y 0.88–0.98 la espadaña; 1 todo completo. Lo que crece crece por hiladas (bandas de 0.8 m): cada banda es
//   su malla y se ve desde la fase en que la obra llega a su altura (seek puro: la visibilidad es función de la fase).
// - EL LUGAR: la plaza de tierra apisonada con sus calles, ranchos de paja y casas de teja alrededor (y alguno dentro),
//   el palacio arzobispal bajo, de una planta, alrededor de un patio (desde `arzobispal_desde`), árboles y matas.
// - CON VIDA (puro de t): dos o tres obreros empujan las barras del torno y la piedra sube colgada de la polea; otros la
//   cargan al gancho, labran bajo el cobertizo de los canteros, asientan la piedra en lo alto del andamio; la carreta con
//   sus mulas entra y se detiene en `llegada_s`; los vecinos pasean (antes del estreno) o entran en fila por la puerta
//   lateral (después); humo de los fogones. De noche: la obra quieta con un vigilante junto a su fogata; con la catedral
//   estrenada, sus ventanas y puertas encendidas; puertas de los ranchos y ventanas del palacio.
// Publica MAQ.CATEDRALOBRA = {FASES, fMuro(z), altoMuro(f), altoTorre(f), piezas: {id: {obra() → la fase de este cuadro}}}.
// Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin); sin texto ni números.
(function (MAQ) {
  const TAU = 2 * Math.PI, BASE = 0.12, BANDA = 0.8;
  // la planta (m): la fachada en u ∈ [−FG, 0]; los muros de las naves en v = ±NV (grueso MT); pilares en v = ±VC; el ábside
  // en u < UE; el crucero en u ∈ TRA con brazos hasta v = ±TRV; las bases de las torres en u ∈ [−8.5, 0], |v| ∈ [10.5, 17]
  const FG = 2.2, NV = 12, MT = 1.4, VC = 5.8, UE = -54, HM = 11, HC = 14, HF = 16.4;
  const TRA = [-44, -34], TRV = 19, CRU = -39, TCU = -4.25, TCV = 13.75;
  const PL = -12.25;                                          // la puerta lateral (en v = −NV)
  const CAB = { pie: 7.5, gancho: 3.0, v: -4.5, torno: 11.2 }; // la cabria (polea) y el torno
  const SUELO_C = [22, 0], SUELO_R = 112;
  const CAMINO = [[118, -30], [92, -31.5], [64, -30], [40, -29], [22, -28]];
  const PROCESION = [[78, -22], [40, -20], [6, -19.5], [-10, -18.6], [-12.25, -15.2], [-12.25, -12.6], [-12.25, -8.5]];
  const F = { techo: 0.6, finObra: 0.66, estreno: 0.68, torre0: 0.72, torre1: 0.95, esp0: 0.88, esp1: 0.98, finTorres: 0.975 };
  const H_TORRE = 30.8, H_ESP = 24.2;
  const K_MURO = [[0.8, 0], [6, 0.4], [11, 0.54], [14, 0.585], [HF, 0.62]];
  const c01 = (x) => Math.min(1, Math.max(0, x));
  const lisa = (a, b, x) => { const v = c01((x - a) / (b - a)); return v * v * (3 - 2 * v); };
  const tramo = (K, z) => { if (z <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (z <= K[i][0]) { const [z0, f0] = K[i - 1], [z1, f1] = K[i]; return f0 + (f1 - f0) * (z - z0) / (z1 - z0); } return K[K.length - 1][1]; };
  const inverso = (K, f) => { if (f <= K[0][1]) return K[0][0]; for (let i = 1; i < K.length; i++) if (f <= K[i][1]) { const [z0, f0] = K[i - 1], [z1, f1] = K[i]; return z0 + (z1 - z0) * (f - f0) / (f1 - f0); } return K[K.length - 1][0]; };
  const fMuro = (z) => tramo(K_MURO, z), altoMuro = (f) => inverso(K_MURO, f);
  const fTorre = (z) => F.torre0 + (F.torre1 - F.torre0) * c01((z - HF) / (H_TORRE - HF));
  const altoTorre = (f) => f < F.torre0 ? HF : HF + (H_TORRE - HF) * c01((f - F.torre0) / (F.torre1 - F.torre0));
  const fEsp = (z) => F.esp0 + (F.esp1 - F.esp0) * c01((z - HF) / (H_ESP - HF));
  const polil = (pts) => { const S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, S, L: S[S.length - 1] }; };
  const enPol = (P, s) => {
    s = Math.max(0, Math.min(P.L, s));
    let k = 1; while (k < P.S.length - 1 && P.S[k] < s) k++;
    const a = P.pts[k - 1], b = P.pts[k], l = (P.S[k] - P.S[k - 1]) || 1, f = (s - P.S[k - 1]) / l;
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, (b[0] - a[0]) / l, (b[1] - a[1]) / l];
  };
  // lo que falta por recorrer a x s de llegar (v m/s; frena suave en τ s) y la velocidad que lleva
  const falta = (x, v, tau) => x <= 0 ? [0, 0] : x < tau ? [v * x * x / (2 * tau), v * x / tau] : [v * (x - tau / 2), v];
  const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
  const PER_H = 18;                                          // el ciclo de la polea (s)
  const s3 = (x) => { const v = c01(x); return v * v * (3 - 2 * v); };

  MAQ.CATEDRALOBRA = { FASES: F, fMuro, altoMuro, altoTorre, piezas: {} };

  MAQ.PIEZAS.catedralobra = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      const ico = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const ico1 = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const c = new THREE.Color();
      // ---- los tonos (todos del estilo; el color de la piedra no se sabe: va neutro)
      const cTierra = C("tierra_media").lerp(tonos.arena, 0.35).multiplyScalar(oscuro ? 0.95 : 0.85);
      const cApis = tonos.calle.clone().lerp(cTierra, 0.6).multiplyScalar(oscuro ? 1.0 : 0.92);
      const cCalle = tonos.calle.clone().lerp(cTierra, 0.42).multiplyScalar(oscuro ? 1.0 : 0.95);
      const cZacate = tonos.campo.clone().lerp(C("tierra_alta"), 0.38).multiplyScalar(oscuro ? 1.0 : 0.95);
      const cRemovida = cTierra.clone().lerp(tonos.asfalto, 0.25).multiplyScalar(0.8);
      const cPiedra = tonos.muro.clone().lerp(C("tierra_alta"), 0.16).lerp(tonos.arena, 0.12);
      const cPiedraC = cPiedra.clone().lerp(C("costa", "muro"), 0.25).multiplyScalar(1.04);
      const cCimiento = cPiedra.clone().lerp(tonos.asfalto, 0.3).multiplyScalar(0.82);
      const cCal = tonos.muro.clone().lerp(C("costa", "muro"), 0.35).multiplyScalar(1.02);
      const cPiso = cPiedra.clone().lerp(tonos.arena, 0.3).multiplyScalar(0.9);
      const cHueco = tonos.suelo.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.22);
      const cInterior = cHueco.clone().lerp(cPiedra, 0.25);
      const cMadera = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.55) : tonos.linea.clone().lerp(tonos.techo, 0.45);
      const cTabla = cMadera.clone().lerp(C("tierra_media"), 0.45).multiplyScalar(oscuro ? 1.05 : 1.12);
      const cCuerda = C("tierra_alta").lerp(tonos.arena, 0.5).multiplyScalar(0.9);
      const cPaja = C("tierra_alta").lerp(tonos.medio, 0.3).multiplyScalar(oscuro ? 0.92 : 0.86);
      const cTeja = tonos.mal.clone().lerp(C("tierra_media"), 0.5).multiplyScalar(oscuro ? 0.9 : 0.85);
      const cAdobe = tonos.muro.clone().lerp(C("tierra_media"), 0.38).lerp(tonos.arena, 0.15);
      const cBajareque = cAdobe.clone().lerp(cTierra, 0.4).multiplyScalar(0.9);
      const cEnlucido = tonos.muro.clone().lerp(C("costa", "muro"), 0.35);
      const cZocalo = tonos.muro.clone().lerp(tonos.asfalto, 0.45).multiplyScalar(0.8);
      const cRoca = tonos.muro.clone().lerp(tonos.asfalto, 0.4).lerp(C("tierra_alta"), 0.15);
      const cBronce = tonos.mal.clone().lerp(tonos.asfalto, 0.55).lerp(C("tierra_alta"), 0.2);
      const cCalBlanca = C("costa", "muro").lerp(tonos.muro, 0.3).multiplyScalar(1.08);
      const cArena = tonos.arena.clone().lerp(C("tierra_alta"), 0.3);
      const cMula = C("tierra_media").lerp(tonos.linea, 0.55).multiplyScalar(oscuro ? 1.2 : 0.72);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.12).multiplyScalar(oscuro ? 1.5 : dia ? 0.85 : 0.95);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
      const cMata = tonos.verde.clone().lerp(tonos.campo2, 0.4).lerp(C("tierra_alta"), 0.22).multiplyScalar(oscuro ? 1.1 : 0.78);
      const cBarro = tonos.mal.clone().lerp(C("tierra_media"), 0.65);
      const cCeniza = tonos.muro.clone().lerp(tonos.asfalto, 0.3).multiplyScalar(0.8);
      const cLuz = C("luces", "acento"), cHumo = tonos.muro.clone().lerp(C("costa", "muro"), 0.5);
      const UP = [0, 1, 0];

      // ---- caras con la luz horneada (4 puntos; ref = hacia dónde es «afuera» en la escena; sin ref, hacia arriba)
      const cara = (acc, P, col, ref) => {
        const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
        if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
        for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
        acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
      };
      const tubo = (acc, A, B, r, seg, col) => {
        const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
        let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
        const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
        const o = (t) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * r), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
        for (let i = 0; i < seg; i++) {
          const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg, va = o(t0), vb = o(t1);
          cara(acc, [S(A, va), S(A, vb), S(B, vb), S(B, va)], col, o((t0 + t1) / 2));
        }
      };
      const disco = (acc, Cc, r, seg, col, abajo) => {
        for (let i = 0; i < seg; i++) {
          const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg, P0 = [Cc[0] + r * Math.cos(a0), Cc[1], Cc[2] + r * Math.sin(a0)], P1 = [Cc[0] + r * Math.cos(a1), Cc[1], Cc[2] + r * Math.sin(a1)];
          cara(acc, [Cc, P0, P1, P1], col, abajo ? [0, -1, 0] : UP);
        }
      };
      const conoE = (acc, P, r, h, seg, col) => {
        const T = [P[0], P[1] + h, P[2]];
        for (let i = 0; i < seg; i++) {
          const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg, am = (a0 + a1) / 2;
          cara(acc, [[P[0] + r * Math.cos(a0), P[1], P[2] + r * Math.sin(a0)], [P[0] + r * Math.cos(a1), P[1], P[2] + r * Math.sin(a1)], T, T], col, [Math.cos(am), r / Math.max(1e-6, Math.abs(h)), Math.sin(am)]);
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
        const sc = (du, dv) => { const [a, b] = D2(du, dv), l = Math.hypot(a, b) || 1; return [a / l, 0, -b / l]; };
        const RU = sc(1, 0), RV = sc(0, 1), nRU = sc(-1, 0), nRV = sc(0, -1);
        const [x0, y0] = W2(0, 0), Y0 = ctx.suelo(x0, y0);
        // un punto de la escena: (u, v) en metros locales, h sobre el piso del lugar (el suelo del mundo + BASE)
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.suelo(x, y) + (h + BASE) * M, -y]; };
        // lo construido va sobre UN plano (el suelo al pie de la fachada): los muros quedan a plomo y sus tapas a nivel
        const Eb = (u, v, h) => { const [x, y] = W2(u, v); return [x, Y0 + (h + BASE) * M, -y]; };
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };

        // ================= los cubos: lo que se ve desde la fase `on` hasta antes de `off` (cada uno, sus mallas)
        const cubos = {};
        const redo = (x) => Math.round(x * 500) / 500;
        const cubo = (on, off = 9) => { on = redo(on); off = redo(off); const k = on + "|" + off; return cubos[k] || (cubos[k] = { on, off, s: malla.nueva(), o: malla.nueva(), f: malla.nueva() }); };
        // parte [z0, z1] en bandas de BANDA (fijas en z): fn(acc, a, b, banda) con el acumulador del cubo de cada banda
        const enBandas = (z0, z1, fz, off, kind, fn) => {
          if (typeof fz === "number") { fn(cubo(fz, off)[kind], z0, z1, 0); return; }
          let a = z0;
          while (a < z1 - 1e-6) {
            const bi = Math.floor(a / BANDA + 1e-6), b = Math.min(z1, (bi + 1) * BANDA);
            fn(cubo(fz((a + b) / 2), off)[kind], a, b, bi);
            a = b;
          }
        };
        const tono = (col, bi, key) => col.clone().multiplyScalar(0.95 + 0.07 * hz(bi * 31 + key * 7, 5));
        // una caja alineada con (u, v) en la escena construida
        const cajaA = (acc, u0, u1, v0, v1, z0, z1, col, tapa = true) => {
          const P = Eb;
          cara(acc, [P(u1, v0, z0), P(u1, v1, z0), P(u1, v1, z1), P(u1, v0, z1)], col, RU);
          cara(acc, [P(u0, v1, z0), P(u0, v0, z0), P(u0, v0, z1), P(u0, v1, z1)], col, nRU);
          cara(acc, [P(u0, v1, z0), P(u1, v1, z0), P(u1, v1, z1), P(u0, v1, z1)], col, RV);
          cara(acc, [P(u1, v0, z0), P(u0, v0, z0), P(u0, v0, z1), P(u1, v0, z1)], col, nRV);
          if (tapa) cara(acc, [P(u0, v0, z1), P(u1, v0, z1), P(u1, v1, z1), P(u0, v1, z1)], col.clone().multiplyScalar(1.04), UP);
        };
        // un muro a lo largo de A → B (u, v), de grueso th centrado en la línea
        const losa = (acc, A, B, th, z0, z1, col, tapa = true) => {
          const du = B[0] - A[0], dv = B[1] - A[1], l = Math.hypot(du, dv) || 1, nu = -dv / l * th / 2, nv = du / l * th / 2;
          const A1 = [A[0] + nu, A[1] + nv], A2 = [A[0] - nu, A[1] - nv], B1 = [B[0] + nu, B[1] + nv], B2 = [B[0] - nu, B[1] - nv];
          const P = (q, z) => Eb(q[0], q[1], z);
          cara(acc, [P(A1, z0), P(B1, z0), P(B1, z1), P(A1, z1)], col, sc(nu, nv));
          cara(acc, [P(B2, z0), P(A2, z0), P(A2, z1), P(B2, z1)], col, sc(-nu, -nv));
          cara(acc, [P(A2, z0), P(A1, z0), P(A1, z1), P(A2, z1)], col, sc(-du, -dv));
          cara(acc, [P(B1, z0), P(B2, z0), P(B2, z1), P(B1, z1)], col, sc(du, dv));
          if (tapa) cara(acc, [P(A1, z1), P(B1, z1), P(B2, z1), P(A2, z1)], col.clone().multiplyScalar(1.04), UP);
        };
        let llave = 0;
        const cajaB = (u0, u1, v0, v1, z0, z1, col, fz, off = 9, kind = "s") => { const key = ++llave; enBandas(z0, z1, fz, off, kind, (acc, a, b, bi) => cajaA(acc, u0, u1, v0, v1, a, b, tono(col, bi, key))); };
        const muroB = (A, B, th, z0, z1, col, fz, off = 9) => { const key = ++llave; enBandas(z0, z1, fz, off, "s", (acc, a, b, bi) => losa(acc, A, B, th, a, b, tono(col, bi, key))); };
        // una cara vertical sobre la línea A → B (mira hacia `fuera`: ±1 a la izquierda de A→B), de la fracción f0 a f1
        const panel = (acc, A, B, fuera, sep, f0, f1, z0, z1, col) => {
          const du = B[0] - A[0], dv = B[1] - A[1], l = Math.hypot(du, dv) || 1, nu = -dv / l * fuera, nv = du / l * fuera;
          const Q = (f, z) => Eb(A[0] + du * f + nu * sep, A[1] + dv * f + nv * sep, z);
          cara(acc, [Q(f0, z0), Q(f1, z0), Q(f1, z1), Q(f0, z1)], col, sc(nu, nv));
        };
        // un medio disco (el arco de un vano) sobre la línea A → B, centrado en la fracción fc, de radio rr (m) a la altura z
        const arco = (acc, A, B, fuera, sep, fc, rr, z, col) => {
          const du = B[0] - A[0], dv = B[1] - A[1], l = Math.hypot(du, dv) || 1, tu = du / l, tv = dv / l, nu = -tv * fuera, nv = tu * fuera;
          const cu = A[0] + du * fc + nu * sep, cv = A[1] + dv * fc + nv * sep;
          for (let i = 0; i < 8; i++) {
            const a0 = Math.PI * i / 8, a1 = Math.PI * (i + 1) / 8;
            const P0 = Eb(cu + tu * rr * Math.cos(a0), cv + tv * rr * Math.cos(a0), z + rr * Math.sin(a0));
            const P1 = Eb(cu + tu * rr * Math.cos(a1), cv + tv * rr * Math.cos(a1), z + rr * Math.sin(a1));
            const Cc = Eb(cu, cv, z);
            cara(acc, [Cc, P0, P1, P1], col, sc(nu, nv));
          }
        };
        // un vano (puerta o ventana) en el muro A → B: el hueco oscuro (encendido de noche con la catedral estrenada) y su marco
        // de piedra que sobresale; crece con su muro (fz)
        const vano = (A, B, fuera, fc, w, z0, z1, fz, op = {}) => {
          const l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, hw = w / 2 / l, f0 = fc - hw, f1 = fc + hw;
          const luz = op.luz !== false, desde = op.desde === undefined ? F.estreno : op.desde;
          const pinta = (kind, col, fzz, off) => enBandas(z0, z1, fzz, off, kind, (acc, a, b) => panel(acc, A, B, fuera, 0.05, f0, f1, a, b, col));
          if (noche && luz) { pinta("o", cHueco, fz, desde); pinta("f", cLuz.clone().multiplyScalar(op.k || 0.55), typeof fz === "number" ? Math.max(fz, desde) : desde, 9); }
          else pinta("o", cHueco, fz, 9);
          if (op.arco) {
            const fa = typeof fz === "number" ? fz : fz(z1 + w / 4);
            arco(cubo(fa, noche && luz ? desde : 9).o, A, B, fuera, 0.05, fc, w / 2, z1, cHueco);
            if (noche && luz) arco(cubo(Math.max(fa, desde), 9).f, A, B, fuera, 0.06, fc, w / 2, z1, cLuz.clone().multiplyScalar(op.k || 0.55));
          }
          if (op.marco === false) return;
          // el marco: dos jambas y el dintel (o la clave del arco), sobresalen 0.2 m
          const du = (B[0] - A[0]) / l, dv = (B[1] - A[1]) / l, nu = -dv * fuera, nv = du * fuera;
          const P = (f, s) => [A[0] + (B[0] - A[0]) * f + nu * s, A[1] + (B[1] - A[1]) * f + nv * s];
          const jw = 0.3 / l, top = op.arco ? z1 + w / 2 + 0.3 : z1 + 0.35;
          for (const [g0, g1] of [[f0 - jw, f0], [f1, f1 + jw]]) muroB(P(g0, 0.1), P(g1, 0.1), 0.2, Math.max(-0.1, z0 - 0.1), op.arco ? z1 : top, cPiedraC, fz);
          if (!op.arco) muroB(P(f0 - jw, 0.12), P(f1 + jw, 0.12), 0.24, z1, top, cPiedraC, fz);
          else muroB(P(fc - 0.28 / l, 0.12), P(fc + 0.28 / l, 0.12), 0.24, z1 + w / 2 - 0.15, z1 + w / 2 + 0.4, cPiedraC, fz);   // la clave
          if (op.repisa) muroB(P(f0 - jw, 0.14), P(f1 + jw, 0.14), 0.28, z0 - 0.18, z0, cPiedraC, fz);
        };

        const mats = [], todos = [];
        const matS = malla.material({ desfase: 1, textura: 0.18 }), matO = malla.material({ desfase: 3 }), matF = malla.material({ desfase: 4 });
        mats.push(matS, matO);
        matF.uniforms.uBrillo.value = noche ? 1.7 : 1;
        const brillos = { siempre: [], obra: [], iglesia: [], palacio: [] }, humos = [];

        // ================= el suelo del lugar: plaza de tierra apisonada, calles, la cuadra de la catedral y el zacate de afuera
        const suelo = malla.nueva(), sendas = malla.nueva(), veg = malla.nueva(), fijo = malla.nueva(), fijoO = malla.nueva(), fijoF = malla.nueva();
        const enRect = (u, v, u0, u1, v0, v1) => Math.max(u0 - u, u - u1, v0 - v, v - v1);   // < 0 adentro (distancia al borde)
        const zonaDe = (u, v) => {
          const dPlaza = enRect(u, v, 8, 102, -50, 50), dCalles = enRect(u, v, -1, 111, -59, 59), dCuadra = enRect(u, v, -72, -1, -26, 52);
          return { dPlaza, dCalles, dCuadra };
        };
        {
          const CS = 4, N = Math.round(2 * SUELO_R / CS), q0 = suelo.pos.length / 3, lS = sombra(0, 1, 0);
          for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
            const u = SUELO_C[0] - SUELO_R + i * CS, v = SUELO_C[1] - SUELO_R + j * CS, rr = Math.hypot(u - SUELO_C[0], v - SUELO_C[1]);
            const { dPlaza, dCalles, dCuadra } = zonaDe(u, v), n1 = ruido(u, v, 13, 3), n2 = ruido(u, v, 4, 4);
            const dentro = Math.min(dCalles, dCuadra);
            const z = c01(lisa(-2, 9, dentro) + 0.45 * (n1 - 0.5) * lisa(-4, 4, dentro));
            c.copy(dPlaza < 0 ? cApis : dCuadra < 0 ? cApis.clone().lerp(cTierra, 0.35) : cCalle).lerp(cZacate, z).multiplyScalar(0.9 + 0.16 * n2).lerp(tonos.campo, lisa(SUELO_R * 0.8, SUELO_R, rr));
            const P = E(u, v, 0.03); suelo.pos.push(...P); suelo.col.push(c.r * lS, c.g * lS, c.b * lS);
          }
          for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
            const u = SUELO_C[0] - SUELO_R + (i + 0.5) * CS, v = SUELO_C[1] - SUELO_R + (j + 0.5) * CS;
            if (Math.hypot(u - SUELO_C[0], v - SUELO_C[1]) > SUELO_R) continue;
            const a = q0 + i * (N + 1) + j, b = a + 1, d = a + N + 1, e = d + 1;
            suelo.idx.push(a, d, b, b, d, e);
          }
        }
        // el camino de la carreta: rodadas sobre la plaza
        const franja = (acc, pts, w, col, lev, desv = 0) => {
          for (let i = 0; i + 1 < pts.length; i++) {
            const [a, b] = [pts[i], pts[i + 1]], du = b[0] - a[0], dv = b[1] - a[1], l = Math.hypot(du, dv) || 1, nu = -dv / l, nv = du / l;
            const n = Math.max(1, Math.round(l / 3));
            for (let k = 0; k < n; k++) {
              const f0 = k / n, f1 = (k + 1) / n, P = (f, s) => E(a[0] + du * f + nu * (desv + s), a[1] + dv * f + nv * (desv + s), lev);
              cara(acc, [P(f0, -w / 2), P(f1, -w / 2), P(f1, w / 2), P(f0, w / 2)], col.clone().multiplyScalar(0.92 + 0.12 * hz(i * 37 + k, 6)), null);
            }
          }
        };
        for (const d of [-0.85, 0.85]) franja(sendas, CAMINO, 0.4, cCalle.clone().multiplyScalar(0.8), 0.05, d);

        // ================= LA CATEDRAL =================
        // ---- cimientos (fase 0): la planta a ras del suelo, en piedra más oscura, y las zanjas con la tierra removida
        const zanjas = (A, B) => {   // una zanja oscura y la tierra amontonada afuera (se tapa al subir los muros)
          const du = B[0] - A[0], dv = B[1] - A[1], l = Math.hypot(du, dv) || 1, mu = (A[0] + B[0]) / 2 + 25, mv = (A[1] + B[1]) / 2;
          const sg = (-dv * mu + du * mv) >= 0 ? 1 : -1, nu = -dv / l * sg, nv = du / l * sg;
          const acc = cubo(0, 0.22).o, acc2 = cubo(0, 0.22).s;
          for (let s = 0; s < l; s += 3) {
            const f0 = s / l, f1 = Math.min(1, (s + 3) / l), P = (f, o) => Eb(A[0] + du * f + nu * o, A[1] + dv * f + nv * o, 0.05);
            cara(acc, [P(f0, 0.75), P(f1, 0.75), P(f1, 1.35), P(f0, 1.35)], cHueco.clone().lerp(cRemovida, 0.35), null);
            const m = [A[0] + du * (f0 + f1) / 2 + nu * 2.4, A[1] + dv * (f0 + f1) / 2 + nv * 2.4];
            gema(acc2, ico1, Eb(m[0], m[1], 0.1), 1.3 * M, (0.35 + 0.25 * hz(s * 7 + sg, 8)) * M, 0.8 * M, Math.atan2(dv, du) + 0.2 * hz(s, 9), cRemovida.clone().multiplyScalar(0.9 + 0.2 * hz(s, 10)), 0.2);
          }
        };
        // los muros de las naves (u de UE a −8.5; el crucero los corta), el crucero, el ábside y la fachada con sus torres
        const MUROS = [];
        const pared = (A, B, th, z1, ext) => { MUROS.push([A, B, th, z1, ext]); };
        for (const sg of [1, -1]) {
          pared([-8.5, sg * (NV - MT / 2)], [TRA[1], sg * (NV - MT / 2)], MT, HM, sg);
          pared([TRA[0], sg * (NV - MT / 2)], [UE, sg * (NV - MT / 2)], MT, HM, sg);
          pared([TRA[1] - MT / 2, sg * NV], [TRA[1] - MT / 2, sg * TRV], MT, HC, 0);       // los brazos del crucero
          pared([TRA[0] + MT / 2, sg * NV], [TRA[0] + MT / 2, sg * TRV], MT, HC, 0);
          pared([TRA[1], sg * (TRV - MT / 2)], [TRA[0], sg * (TRV - MT / 2)], MT, HC, sg);
        }
        const AB = [];                                                          // el ábside: medio octágono de radio NV
        for (let i = 0; i <= 4; i++) { const a = Math.PI / 2 + Math.PI * i / 4; AB.push([UE + NV * Math.cos(a) * 0.9, NV * Math.sin(a)]); }
        for (let i = 0; i < 4; i++) pared(AB[i], AB[i + 1], MT, HC, 0);
        for (const [A, B, th, z1, ext] of MUROS) {
          muroB(A, B, th, -0.4, 0.8, cCimiento, 0);
          muroB(A, B, th, 0.8, z1, cPiedra, fMuro);
          if (ext) zanjas(A, B);
          if (ext) muroB([A[0], A[1] + ext * (MT / 2 + 0.12)], [B[0], B[1] + ext * (MT / 2 + 0.12)], 0.24, z1 - 0.45, z1, cPiedraC, fMuro);   // la cornisa
        }
        for (let i = 0; i < 4; i++) zanjas(AB[i], AB[i + 1]);
        // la fachada: el cuerpo central y las bases de las torres (macizos), el zócalo, las pilastras y las cornisas
        cajaB(-FG, 0, -10.5, 10.5, -0.4, 0.8, cCimiento, 0);
        cajaB(-FG, 0, -10.5, 10.5, 0.8, HF - 0.8, cPiedra, fMuro);
        for (const sg of [1, -1]) {
          const v0 = sg > 0 ? 10.5 : -17, v1 = sg > 0 ? 17 : -10.5;
          cajaB(-8.5, 0, v0, v1, -0.4, 0.8, cCimiento, 0);
          cajaB(-8.5, 0, v0, v1, 0.8, HF - 0.8, cPiedra, fMuro);
          cajaB(-8.9, 0.7, sg > 0 ? 10.3 : -17.4, sg > 0 ? 17.4 : -10.3, HF - 0.8, HF, cPiedraC, fMuro);   // la cornisa alta
          cajaB(-8.5, 0.55, sg > 0 ? 17 : -17.55, sg > 0 ? 17.55 : -17, 8.0, 8.6, cPiedraC, fMuro);        // la cornisa media al costado
          cajaB(-8.5, 0.3, sg > 0 ? 17 : -17.3, sg > 0 ? 17.3 : -17, -0.2, 0.9, cZocalo, 0);               // el zócalo al costado
          zanjas([0.3, sg * 17.3], [-8.5, sg * 17.3]);
        }
        zanjas([0.3, -17.3], [0.3, 17.3]);
        cajaB(-FG, 0.7, -10.5, 10.5, HF - 0.8, HF, cPiedraC, fMuro);
        cajaB(0, 0.55, -17.55, 17.55, 8.0, 8.6, cPiedraC, fMuro);
        for (const [v0, v1] of [[-17.3, -7.8], [-5.4, -1.8], [1.8, 5.4], [7.8, 17.3]]) cajaB(0, 0.3, v0, v1, -0.2, 0.9, cZocalo, 0);
        for (const v of [-16.6, -11, -9.6, -3, 3, 9.6, 11, 16.6]) cajaB(0, 0.35, v - 0.45, v + 0.45, 0.9, HF - 0.8, cPiedraC, fMuro);
        // los vanos de la fachada (sobre la línea u = 0, mirando a +u): tres ingresos, la ventana del coro y las de las torres
        const FA = [0, -17.6], FB = [0, 17.6], fv = (v) => (v + 17.6) / 35.2;
        vano(FA, FB, -1, fv(0), 3.6, 0, 6.2, fMuro, { arco: true, k: 0.7 });
        for (const v of [-6.6, 6.6]) vano(FA, FB, -1, fv(v), 2.4, 0, 4.6, fMuro, { arco: true, k: 0.6 });
        vano(FA, FB, -1, fv(0), 2.2, 10.2, 12.6, fMuro, { arco: true, repisa: true });
        for (const v of [-6.6, 6.6]) vano(FA, FB, -1, fv(v), 1.5, 10.4, 12.6, fMuro, { repisa: true });
        for (const v of [-13.8, 13.8]) for (const [z0, z1] of [[4.4, 6.2], [10.6, 12.6]]) vano(FA, FB, -1, fv(v), 1.3, z0, z1, fMuro, { repisa: true, k: 0.4 });
        for (const sg of [1, -1]) vano([0, sg * 17], [-8.5, sg * 17], sg > 0 ? -1 : 1, 0.5, 1.3, 10.6, 12.6, fMuro, { repisa: true, k: 0.4 });
        // los costados: contrafuertes, ventanas altas y la puerta lateral (la del lado −v, por donde entra la gente)
        for (const sg of [1, -1]) {
          const A = [-8.5, sg * NV], B = [UE, sg * NV], L = -8.5 - UE, fo = sg > 0 ? -1 : 1, fu = (u) => (-8.5 - u) / L;
          for (const u of [-16, -23.5, -31, -49]) {
            cajaB(u - 0.55, u + 0.55, sg > 0 ? NV : -NV - 1.3, sg > 0 ? NV + 1.3 : -NV, -0.3, 0.8, cCimiento, 0);
            cajaB(u - 0.55, u + 0.55, sg > 0 ? NV : -NV - 1.3, sg > 0 ? NV + 1.3 : -NV, 0.8, 9.6, cPiedraC, fMuro);
            cajaB(u - 0.55, u + 0.55, sg > 0 ? NV : -NV - 0.7, sg > 0 ? NV + 0.7 : -NV, 9.6, 10.6, cPiedraC, fMuro);
          }
          for (const u of [-12.25, -19.75, -27.25, -46.5, -51.5]) vano(A, B, fo, fu(u), 1.6, 6.4, 9.0, fMuro, { arco: true, repisa: true, k: 0.45 });
          if (sg < 0) vano(A, B, fo, fu(PL), 2.6, 0, 4.4, fMuro, { arco: true, k: 0.75 });
          // las ventanas de los brazos del crucero y del ábside
          vano([TRA[1], sg * TRV], [TRA[0], sg * TRV], sg > 0 ? -1 : 1, 0.5, 2.4, 7.0, 10.4, fMuro, { arco: true, repisa: true, k: 0.5 });
        }
        for (let i = 1; i < 3; i++) vano(AB[i], AB[i + 1], -1, 0.5, 1.4, 7.0, 10.0, fMuro, { arco: true, repisa: true, k: 0.45 });
        // ---- adentro: los pilares (suben con los muros), el muro alto de la nave mayor y las criptas del principio
        const PIL = [-9, -16.5, -24, -31.5, -46.5, -51];
        for (const sg of [1, -1]) {
          for (const u of PIL) { cajaB(u - 0.7, u + 0.7, sg * VC - 0.7, sg * VC + 0.7, -0.4, 0.8, cCimiento, 0); cajaB(u - 0.7, u + 0.7, sg * VC - 0.7, sg * VC + 0.7, 0.8, 9.6, cPiedra, fMuro); }
          for (const u of [TRA[0] + 0.6, TRA[1] - 0.6]) { cajaB(u - 1.0, u + 1.0, sg * VC - 1.0, sg * VC + 1.0, -0.4, 0.8, cCimiento, 0); cajaB(u - 1.0, u + 1.0, sg * VC - 1.0, sg * VC + 1.0, 0.8, HC, cPiedra, fMuro); }
          muroB([-FG, sg * VC], [TRA[1] + 0.4, sg * VC], 0.9, 9.6, HC, cPiedra, fMuro);
          muroB([TRA[0] - 0.4, sg * VC], [UE, sg * VC], 0.9, 9.6, HC, cPiedra, fMuro);
          for (const u of [-12.25, -19.75, -27.25, -48.5]) vano([-FG, sg * (VC + 0.45)], [UE, sg * (VC + 0.45)], sg > 0 ? -1 : 1, (-FG - u) / (-FG - UE), 1.3, 11.9, 13.3, fMuro, { marco: false, k: 0.4 });
        }
        // el piso de la nave (tapa las criptas al cerrarse) y las criptas abovedadas de la fase de cimientos
        {
          const acc = cubo(0.3).s;
          cara(acc, [Eb(-FG, -NV + MT, 0.06), Eb(UE, -NV + MT, 0.06), Eb(UE, NV - MT, 0.06), Eb(-FG, NV - MT, 0.06)], cPiso, null);
          cara(acc, [Eb(TRA[1] - MT, -TRV + MT, 0.065), Eb(TRA[0] + MT, -TRV + MT, 0.065), Eb(TRA[0] + MT, TRV - MT, 0.065), Eb(TRA[1] - MT, TRV - MT, 0.065)], cPiso, null);
          for (let i = 0; i < 4; i++) cara(acc, [Eb(UE + 0.5, 0, 0.06), Eb(...AB[i], 0.06), Eb(...AB[i + 1], 0.06), Eb(...AB[i + 1], 0.06)], cPiso, null);
        }
        const canon = (acc, a0, a1, cc, R, z0, n, col, ejeV, tapas = true) => {   // bóveda de cañón (el extradós) a lo largo de u (o de v)
          const P = (a, cpos, z) => ejeV ? Eb(cpos, a, z) : Eb(a, cpos, z);
          for (let i = 0; i < n; i++) {
            const t0 = Math.PI * i / n, t1 = Math.PI * (i + 1) / n, tm = (t0 + t1) / 2;
            const ref = ejeV ? [sc(Math.cos(tm), 0)[0], Math.sin(tm), sc(Math.cos(tm), 0)[2]] : [sc(0, Math.cos(tm))[0], Math.sin(tm), sc(0, Math.cos(tm))[2]];
            cara(acc, [P(a0, cc + R * Math.cos(t0), z0 + R * Math.sin(t0)), P(a1, cc + R * Math.cos(t0), z0 + R * Math.sin(t0)), P(a1, cc + R * Math.cos(t1), z0 + R * Math.sin(t1)), P(a0, cc + R * Math.cos(t1), z0 + R * Math.sin(t1))], col.clone().multiplyScalar(0.96 + 0.06 * (i % 2)), ref);
            if (tapas) for (const a of [a0, a1]) cara(acc, [P(a, cc, z0), P(a, cc + R * Math.cos(t0), z0 + R * Math.sin(t0)), P(a, cc + R * Math.cos(t1), z0 + R * Math.sin(t1)), P(a, cc + R * Math.cos(t1), z0 + R * Math.sin(t1))], col.clone().multiplyScalar(0.92), ejeV ? (a === a0 ? nRV : RV) : (a === a0 ? nRU : RU));
          }
        };
        for (const [u, w] of [[-47.5, 2.6], [-51.5, 2.6], [-20, 2.4]]) {
          const acc = cubo(0, 0.3).s, acc2 = cubo(0, 0.3).o;
          canon(acc, -6.5, 6.5, u, w / 2, -0.3, 8, cPiedra.clone().multiplyScalar(0.94), true);
          for (const v of [-6.56, 6.56]) arco(acc2, [u - 3, v], [u + 3, v], v > 0 ? -1 : 1, 0, 0.5, w / 2 - 0.35, -0.3, cHueco);
        }
        // ---- los techos (fase ~0.6): las naves bajas con su terrado, la bóveda de la nave mayor, la del crucero y el ábside
        for (const sg of [1, -1]) {
          for (const [a0, a1] of [[-FG, TRA[1] - 0.3], [TRA[0] + 0.3, UE]]) cajaB(Math.min(a0, a1), Math.max(a0, a1), sg > 0 ? VC + 0.45 : -NV, sg > 0 ? NV : -VC - 0.45, HM - 0.05, HM + 0.45, cCal.clone().multiplyScalar(0.95), 0.555);
        }
        canon(cubo(F.techo).s, -FG, UE, 0, VC + 0.45, HC, 10, cCal, false);
        canon(cubo(F.techo + 0.005).s, -TRV, TRV, CRU, 5.0, HC, 10, cCal, true);
        {
          const acc = cubo(F.techo).s, apex = Eb(UE - 1, 0, HC + 3.6);
          for (let i = 0; i < 4; i++) { const A = AB[i], B = AB[i + 1], m = [(A[0] + B[0]) / 2 - UE, (A[1] + B[1]) / 2]; cara(acc, [Eb(A[0], A[1], HC), Eb(B[0], B[1], HC), apex, apex], cCal.clone().multiplyScalar(0.94 + 0.05 * (i % 2)), [sc(m[0], m[1])[0], 0.9, sc(m[0], m[1])[2]]); }
        }
        // ---- el cimborrio (octágono con ventanas) y la cúpula con su linterna (genéricos)
        const prisma = (acc, cu, cv, R, n, z0, z1, col, rot = Math.PI / 8, tapa = true) => {
          for (let i = 0; i < n; i++) {
            const a0 = rot + TAU * i / n, a1 = rot + TAU * (i + 1) / n, am = (a0 + a1) / 2;
            cara(acc, [Eb(cu + R * Math.cos(a0), cv + R * Math.sin(a0), z0), Eb(cu + R * Math.cos(a1), cv + R * Math.sin(a1), z0), Eb(cu + R * Math.cos(a1), cv + R * Math.sin(a1), z1), Eb(cu + R * Math.cos(a0), cv + R * Math.sin(a0), z1)], col.clone().multiplyScalar(0.97 + 0.05 * (i % 2)), sc(Math.cos(am), Math.sin(am)));
            if (tapa) cara(acc, [Eb(cu, cv, z1), Eb(cu + R * Math.cos(a0), cv + R * Math.sin(a0), z1), Eb(cu + R * Math.cos(a1), cv + R * Math.sin(a1), z1), Eb(cu + R * Math.cos(a1), cv + R * Math.sin(a1), z1)], col, UP);
          }
        };
        const cupula = (fzr, cu, cv, R, z0, hk, n, m, col, rot = Math.PI / 8, off = 9) => {   // anillos: cada uno en su cubo
          for (let j = 0; j < m; j++) {
            const p0 = (Math.PI / 2) * j / m, p1 = (Math.PI / 2) * (j + 1) / m, acc = cubo(typeof fzr === "number" ? fzr : fzr(j / m), off).s;
            for (let i = 0; i < n; i++) {
              const a0 = rot + TAU * i / n, a1 = rot + TAU * (i + 1) / n, am = (a0 + a1) / 2, pm = (p0 + p1) / 2;
              const Q = (a, ph) => Eb(cu + R * Math.cos(ph) * Math.cos(a), cv + R * Math.cos(ph) * Math.sin(a), z0 + hk * R * Math.sin(ph));
              const s2 = sc(Math.cos(am) * Math.cos(pm), Math.sin(am) * Math.cos(pm));
              cara(acc, [Q(a0, p0), Q(a1, p0), Q(a1, p1), Q(a0, p1)], col.clone().multiplyScalar(0.95 + 0.06 * ((i + j) % 2)), [s2[0] * Math.cos(pm), Math.sin(pm) / hk, s2[2] * Math.cos(pm)]);
            }
          }
        };
        const fDrum = (z) => F.techo + 0.04 * c01((z - HC) / 9);
        {
          const key = ++llave;
          enBandas(HC, 22.6, fDrum, 9, "s", (acc, a, b, bi) => prisma(acc, CRU, 0, 6.4, 8, a, b, tono(cCal, bi, key)));
          prisma(cubo(0.645).s, CRU, 0, 6.85, 8, 22.6, 23.1, cPiedraC);
          for (let i = 0; i < 8; i++) {
            const a0 = Math.PI / 8 + TAU * i / 8, a1 = a0 + TAU / 8, A = [CRU + 6.4 * Math.cos(a0), 6.4 * Math.sin(a0)], B = [CRU + 6.4 * Math.cos(a1), 6.4 * Math.sin(a1)];
            vano(A, B, -1, 0.5, 1.3, 16.6, 19.6, fDrum, { arco: true, marco: false, k: 0.4 });
          }
          cupula((q) => 0.648 + 0.012 * q, CRU, 0, 6.4, 23.1, 0.95, 16, 5, cCal);
          prisma(cubo(0.665).s, CRU, 0, 1.3, 8, 29.1, 31.0, cCal.clone().multiplyScalar(0.98));
          for (let i = 0; i < 8; i++) { const a0 = Math.PI / 8 + TAU * i / 8, a1 = a0 + TAU / 8; vano([CRU + 1.3 * Math.cos(a0), 1.3 * Math.sin(a0)], [CRU + 1.3 * Math.cos(a1), 1.3 * Math.sin(a1)], -1, 0.5, 0.5, 29.5, 30.5, 0.665, { marco: false, k: 0.4 }); }
          cupula(0.668, CRU, 0, 1.5, 31.0, 0.8, 8, 2, cCal.clone().multiplyScalar(0.92));
          cajaB(CRU - 0.09, CRU + 0.09, -0.09, 0.09, 32.1, 33.5, cPiedraC, 0.668);
          cajaB(CRU - 0.09, CRU + 0.09, -0.4, 0.4, 32.95, 33.12, cPiedraC, 0.668);
        }
        // ---- los campanarios (fase 0.72–0.95): cuerpo de campanas con sus pilares y su núcleo oscuro, campanas, cornisa,
        // tambor octogonal, cupulín y linterna (forma genérica: no es la de ninguna torre identificada)
        for (const sg of [1, -1]) {
          const cu = TCU, cv = sg * TCV, h = 2.8;
          cajaB(cu - h, cu + h, cv - h, cv + h, HF, 18.0, cPiedra, fTorre);
          const rg = (c0, a) => a < 0 ? [c0 - h - 0.1, c0 - h + 1.4] : [c0 + h - 1.4, c0 + h + 0.1];
          for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) { const [u0, u1] = rg(cu, a), [v0, v1] = rg(cv, b); cajaB(u0, u1, v0, v1, 18.0, 21.8, cPiedraC, fTorre); }
          cajaB(cu - 2.0, cu + 2.0, cv - 2.0, cv + 2.0, 18.0, 21.8, cInterior, fTorre);
          cajaB(cu - h, cu + h, cv - h, cv + h, 21.8, 23.0, cPiedra, fTorre);
          cajaB(cu - h - 0.35, cu + h + 0.35, cv - h - 0.35, cv + h + 0.35, 23.0, 23.5, cPiedraC, fTorre);
          for (const [du, dv] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const P = Eb(cu + du * 2.35, cv + dv * 2.35, 19.0), acc = cubo(fTorre(19.5)).s;
            conoE(acc, P, 0.62 * M, 0.95 * M, 12, cBronce);
            tubo(acc, Eb(cu + du * 2.35, cv + dv * 2.35, 19.9), Eb(cu + du * 2.35, cv + dv * 2.35, 21.8), 0.05 * M, 4, cMadera);
          }
          const key = ++llave;
          enBandas(23.5, 25.7, fTorre, 9, "s", (acc, a, b, bi) => prisma(acc, cu, cv, 2.6, 8, a, b, tono(cPiedra, bi, key)));
          prisma(cubo(fTorre(25.9)).s, cu, cv, 2.85, 8, 25.7, 26.0, cPiedraC);
          for (let i = 0; i < 8; i += 2) { const a0 = Math.PI / 8 + TAU * i / 8, a1 = a0 + TAU / 8; vano([cu + 2.6 * Math.cos(a0), cv + 2.6 * Math.sin(a0)], [cu + 2.6 * Math.cos(a1), cv + 2.6 * Math.sin(a1)], -1, 0.5, 0.7, 24.0, 25.0, fTorre, { marco: false, luz: false }); }
          cupula((q) => fTorre(26 + q * 2.6), cu, cv, 2.6, 26.0, 1.0, 8, 4, cCal.clone().multiplyScalar(0.96));
          prisma(cubo(fTorre(28.9)).s, cu, cv, 0.5, 8, 28.5, 29.5, cPiedraC);
          conoE(cubo(fTorre(29.7)).s, Eb(cu, cv, 29.5), 0.62 * M, 0.5 * M, 8, cCal);
          cajaB(cu - 0.07, cu + 0.07, cv - 0.07, cv + 0.07, 30.0, 30.8, cPiedraC, fTorre(30.4));
          cajaB(cu - 0.07, cu + 0.07, cv - 0.28, cv + 0.28, 30.45, 30.57, cPiedraC, fTorre(30.4));
        }
        // ---- la espadaña (fase 0.88–0.98): un muro sobre el centro de la fachada con tres vanos y sus campanas, su cornisa,
        // el frontón y una cruz chica; y dos remates en las esquinas del cuerpo central
        {
          const u0 = -1.7, u1 = -0.3;
          cajaB(u0, u1, -5.6, 5.6, HF, 17.0, cPiedra, fEsp);
          for (const [v0, v1] of [[-5.6, -4.1], [-2.7, -0.7], [0.7, 2.7], [4.1, 5.6]]) cajaB(u0, u1, v0, v1, 17.0, 19.6, cPiedraC, fEsp);
          cajaB(u0, u1, -5.6, 5.6, 19.6, 20.4, cPiedra, fEsp);
          cajaB(u0 - 0.2, u1 + 0.2, -5.9, 5.9, 20.4, 20.8, cPiedraC, fEsp);
          for (const v of [-3.4, 0, 3.4]) { const acc = cubo(fEsp(18.5)).s; conoE(acc, Eb(-1.0, v, 17.4), 0.55 * M, 0.85 * M, 12, cBronce); tubo(acc, Eb(-1.0, v, 18.2), Eb(-1.0, v, 19.6), 0.04 * M, 4, cMadera); }
          const acc = cubo(fEsp(22)).s, T = [[-5.6, 20.8], [0, 23.0], [5.6, 20.8]];
          for (const u of [u0, u1]) cara(acc, [Eb(u, T[0][0], T[0][1]), Eb(u, T[2][0], T[2][1]), Eb(u, 0, 23.0), Eb(u, 0, 23.0)], cPiedra, u === u1 ? RU : nRU);
          for (const [a, b] of [[0, 1], [1, 2]]) { const nv = b === 1 ? -1 : 1; cara(acc, [Eb(u0, T[a][0], T[a][1]), Eb(u1, T[a][0], T[a][1]), Eb(u1, T[b][0], T[b][1]), Eb(u0, T[b][0], T[b][1])], cPiedraC, [sc(0, nv)[0] * 0.4, 1, sc(0, nv)[2] * 0.4]); }
          cajaB(-1.07, -0.93, -0.07, 0.07, 23.0, 24.2, cPiedraC, fEsp(23.6));
          cajaB(-1.07, -0.93, -0.32, 0.32, 23.7, 23.84, cPiedraC, fEsp(23.6));
          for (const v of [-10, 10]) { cajaB(-0.9, 0.3, v - 0.45, v + 0.45, HF, 17.3, cPiedraC, fEsp(17)); gema(cubo(fEsp(17.5)).s, oct, Eb(-0.3, v, 17.75), 0.42 * M, 0.45 * M, 0.42 * M, 0, cPiedraC, 0.25); }
        }

        // ================= LOS ANDAMIOS (de madera): en la fachada, al costado de la puerta lateral y al otro costado; se
        // levantan nivel a nivel con el muro y se desarman antes del estreno. En las torres, el suyo (0.72–0.975)
        const PASO = 1.8;
        const andamio = (run, z1max, fz, off) => {
          // run: {a0, a1, eje: "u"|"v", fijo (línea de los pies derechos), muro (cara del muro), paso}
          const nb = Math.max(1, Math.round(Math.abs(run.a1 - run.a0) / 2.5)), P = (a, o, z) => run.eje === "v" ? Eb(a, o, z) : Eb(o, a, z);
          const s = Math.sign(run.fijo - run.muro);
          for (let j = 1; j * PASO <= z1max + 0.01; j++) {
            const zl = j * PASO, zp = (j - 1) * PASO, acc = cubo(fz(zl + 0.9), off).s;
            for (let i = 0; i <= nb; i++) {
              const a = run.a0 + (run.a1 - run.a0) * i / nb;
              tubo(acc, P(a, run.fijo, zp - (j === 1 ? 0.3 : 0)), P(a, run.fijo, zl + 1.15), 0.075 * M, 5, cMadera.clone().multiplyScalar(0.9 + 0.2 * hz(i * 13 + j, 11)));
              tubo(acc, P(a, run.muro + s * 0.02, zl - 0.06), P(a, run.fijo + s * 0.2, zl - 0.06), 0.055 * M, 4, cMadera);     // el mechinal
              if (i < nb) {
                const b = run.a0 + (run.a1 - run.a0) * (i + 1) / nb;
                tubo(acc, P(a, run.fijo, zl), P(b, run.fijo, zl), 0.05 * M, 4, cMadera);
                tubo(acc, P(a, run.fijo, zl + 1.0), P(b, run.fijo, zl + 1.0), 0.04 * M, 4, cMadera);
                if ((i + j) % 2 === 0) tubo(acc, P(a, run.fijo + s * 0.05, zp + 0.1), P(b, run.fijo + s * 0.05, zl - 0.1), 0.04 * M, 4, cMadera.clone().multiplyScalar(0.85));
                // los tablones: tres por vano, cada uno con su tono
                for (let k = 0; k < 3; k++) {
                  const o0 = run.muro + s * ((run.ini || 0.75) + k * 0.42), o1 = o0 + s * 0.38, A1 = P(a, o0, zl), A2 = P(b, o0, zl), B2 = P(b, o1, zl), B1 = P(a, o1, zl);
                  cara(acc, [A1, A2, B2, B1], cTabla.clone().multiplyScalar(0.86 + 0.22 * hz(i * 7 + j * 3 + k, 12)), UP);
                  cara(acc, [P(a, o0, zl - 0.06), P(b, o0, zl - 0.06), A2, A1], cTabla.clone().multiplyScalar(0.6), run.eje === "v" ? (s > 0 ? nRV : RV) : (s > 0 ? nRU : RU));
                }
              }
            }
            // la escalera de mano (en el primer vano), de un nivel al siguiente
            const ae = run.a0 + (run.a1 - run.a0) * 0.5 / nb + (j % 2 ? 0 : (run.a1 - run.a0) * 1 / nb), oe = run.fijo + s * 0.45;
            for (const d of [-0.25, 0.25]) tubo(acc, P(ae + d, oe + s * 0.35, zp), P(ae + d, oe, zl + 0.9), 0.035 * M, 4, cMadera);
            for (let q = 0.3; q < PASO; q += 0.32) { const f = q / (PASO + 0.9); tubo(acc, P(ae - 0.25, oe + s * 0.35 * (1 - f), zp + q), P(ae + 0.25, oe + s * 0.35 * (1 - f), zp + q), 0.025 * M, 3, cMadera); }
          }
        };
        andamio({ eje: "u", a0: -17.5, a1: 17.5, fijo: 2.15, muro: 0 }, 14.4, fMuro, F.finObra);
        andamio({ eje: "v", a0: -9.2, a1: -52.8, fijo: -14.75, muro: -NV, ini: 1.45 }, 9.0, fMuro, F.finObra);
        andamio({ eje: "v", a0: -9.2, a1: -31.5, fijo: 14.75, muro: NV, ini: 1.45 }, 9.0, fMuro, F.finObra);
        // el de cada torre: un anillo de pies derechos y tablones alrededor del cuerpo que sube
        for (const sg of [1, -1]) {
          const cu = TCU, cv = sg * TCV, R0 = 3.0, R1 = 3.6;
          for (let j = 1; HF + j * PASO <= 28.4; j++) {
            const zl = HF + j * PASO, zp = HF + (j - 1) * PASO, acc = cubo(fTorre(zl + 0.6), F.finTorres).s;
            const esq = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
            for (let i = 0; i < 4; i++) {
              const [a, b] = esq[i], [c2, d2] = esq[(i + 1) % 4];
              tubo(acc, Eb(cu + a * R1, cv + b * R1, zp), Eb(cu + a * R1, cv + b * R1, zl + 1.1), 0.07 * M, 5, cMadera);
              tubo(acc, Eb(cu + a * R1, cv + b * R1, zl), Eb(cu + c2 * R1, cv + d2 * R1, zl), 0.05 * M, 4, cMadera);
              tubo(acc, Eb(cu + a * R1, cv + b * R1, zl + 1.0), Eb(cu + c2 * R1, cv + d2 * R1, zl + 1.0), 0.04 * M, 4, cMadera);
              const m0 = [a * R0, b * R0], m1 = [c2 * R0, d2 * R0], n0 = [a * R1, b * R1], n1 = [c2 * R1, d2 * R1];
              cara(acc, [Eb(cu + m0[0], cv + m0[1], zl), Eb(cu + m1[0], cv + m1[1], zl), Eb(cu + n1[0], cv + n1[1], zl), Eb(cu + n0[0], cv + n0[1], zl)], cTabla.clone().multiplyScalar(0.9 + 0.15 * hz(i + j * 5 + sg, 13)), UP);
            }
          }
        }

        // ================= EL TALLER DE LA OBRA (fase < 0.66): el cobertizo de los canteros, los bloques que labran, la
        // piedra en bruto que trae la carreta, la piedra labrada junto a la polea, la cal y la arena, maderos, cántaros
        const OB = cubo(0, F.finObra);
        {
          const acc = OB.s, accO = OB.o;
          // el cobertizo: seis horcones y un techo de paja a dos aguas
          const g0 = 11, g1 = 20, gv0 = -25, gv1 = -19, ge = 2.5, gr = 3.6;
          for (const u of [g0, (g0 + g1) / 2, g1]) for (const v of [gv0, gv1]) tubo(acc, Eb(u, v, -0.2), Eb(u, v, ge + 0.05), 0.11 * M, 6, cMadera);
          for (const v of [gv0, gv1]) tubo(acc, Eb(g0 - 0.3, v, ge), Eb(g1 + 0.3, v, ge), 0.08 * M, 5, cMadera);
          const vm = (gv0 + gv1) / 2;
          for (const [va, vb] of [[gv0 - 0.7, vm], [gv1 + 0.7, vm]]) {
            const ref = sc(0, va < vm ? -1 : 1);
            cara(acc, [Eb(g0 - 0.7, va, ge - 0.25), Eb(g1 + 0.7, va, ge - 0.25), Eb(g1 + 0.7, vb, gr), Eb(g0 - 0.7, vb, gr)], cPaja.clone().multiplyScalar(0.95), [ref[0] * 0.5, 1, ref[2] * 0.5]);
            cara(acc, [Eb(g0 - 0.7, va, ge - 0.25), Eb(g1 + 0.7, va, ge - 0.25), Eb(g1 + 0.7, va, ge - 0.05), Eb(g0 - 0.7, va, ge - 0.05)], cPaja.clone().multiplyScalar(0.7), ref);
          }
          tubo(acc, Eb(g0 - 0.8, vm, gr + 0.08), Eb(g1 + 0.8, vm, gr + 0.08), 0.18 * M, 6, cPaja.clone().multiplyScalar(0.8));
          // los bloques que labran (uno por cantero: el golpe cae a 1.05 m de cada uno) y las lascas
          for (const u of [12.5, 15.5, 18.5]) for (const [v, sv] of [[-21.35, 1], [-22.65, -1]]) {
            cajaA(acc, u - 0.5, u + 0.5, v - 0.32, v + 0.32, 0, 0.45, cPiedraC.clone().multiplyScalar(0.95 + 0.08 * hz(u * 3 + sv, 14)));
            for (let i = 0; i < 6; i++) gema(acc, oct, Eb(u + (hz(u * 7 + i, 15) - 0.5) * 2.2, v + sv * (0.2 + 0.9 * hz(u + i, 16)), 0.04), 0.09 * M, 0.04 * M, 0.07 * M, hz(i, 17) * 3, cPiedraC.clone().multiplyScalar(0.9), 0.2);
          }
          // la piedra en bruto (descargada de la carreta) y la labrada en pilas junto a la polea y al cobertizo
          for (let i = 0; i < 26; i++) {
            const a = TAU * hz(i, 18), rr = 2.4 * Math.sqrt(hz(i, 19)), hgt = 0.25 + 0.65 * (1 - rr / 2.4);
            gema(acc, ico, Eb(19.0 + rr * Math.cos(a), -33.0 + rr * Math.sin(a), hgt), (0.32 + 0.18 * hz(i, 20)) * M, (0.25 + 0.12 * hz(i, 21)) * M, (0.3 + 0.15 * hz(i, 22)) * M, hz(i, 23) * 3, cRoca.clone().multiplyScalar(0.85 + 0.3 * hz(i, 24)), 0.15);
          }
          const pila = (cu, cv, nu, nv, nz) => { for (let a = 0; a < nz; a++) for (let i = 0; i < nu - a; i++) for (let j = 0; j < nv; j++) { const u = cu + (i - (nu - a - 1) / 2) * 0.95, v = cv + (j - (nv - 1) / 2) * 0.62; cajaA(acc, u - 0.45, u + 0.45, v - 0.29, v + 0.29, a * 0.46, a * 0.46 + 0.44, cPiedraC.clone().multiplyScalar(0.92 + 0.1 * hz(i * 7 + j * 3 + a, 25))); } };
          pila(6.6, -11.0, 3, 2, 3);
          pila(8.0, -21.5, 3, 2, 2);
          // la cal: una artesa de tablas con la cal blanca; la arena en un montón; maderos para el andamio; cántaros
          cajaA(acc, 6.4, 8.8, -17.2, -15.8, 0, 0.5, cTabla);
          cara(acc, [Eb(6.5, -17.1, 0.44), Eb(8.7, -17.1, 0.44), Eb(8.7, -15.9, 0.44), Eb(6.5, -15.9, 0.44)], cCalBlanca, UP);
          conoE(acc, Eb(10.2, -15.0, 0), 1.3 * M, 0.95 * M, 14, cArena);
          for (let i = 0; i < 7; i++) { const row = i < 4 ? 0 : 1, k = row ? i - 4 : i; tubo(acc, Eb(2.0 + k * 0.24 + row * 0.12, -15.6, 0.1 + row * 0.2), Eb(2.0 + k * 0.24 + row * 0.12, -22.5, 0.1 + row * 0.2), 0.11 * M, 6, cMadera.clone().multiplyScalar(0.9 + 0.2 * hz(i, 26))); }
          for (let i = 0; i < 3; i++) gema(acc, ico1, Eb(9.4 + i * 0.5, -17.6, 0.24), 0.2 * M, 0.23 * M, 0.2 * M, 0, cBarro.clone().multiplyScalar(0.9 + 0.2 * hz(i, 27)), 0.15);
          // la fogata del vigilante (de noche, encendida)
          disco(acc, Eb(13.0, -12.5, 0.05), 0.65 * M, 12, cCeniza);
          for (let i = 0; i < 6; i++) { const a = TAU * i / 6; gema(acc, ico, Eb(13.0 + 0.6 * Math.cos(a), -12.5 + 0.6 * Math.sin(a), 0.1), 0.16 * M, 0.13 * M, 0.15 * M, a, cRoca, 0.2); }
          for (let i = 0; i < 3; i++) { const a = TAU * i / 3 + 0.4; tubo(acc, Eb(13.0 + 0.1 * Math.cos(a), -12.5 + 0.1 * Math.sin(a), 0.1), Eb(13.0 + 0.7 * Math.cos(a), -12.5 + 0.7 * Math.sin(a), 0.06), 0.05 * M, 5, cMadera); }
          if (noche) { conoE(OB.f, Eb(13.0, -12.5, 0.08), 0.28 * M, 0.5 * M, 7, cLuz.clone().multiplyScalar(0.9)); brillos.obra.push(Eb(13.0, -12.5, 0.4), Eb(13.0, -12.5, 0.7)); }
          // la estaca del viento de la cabria y el torno (la base fija; lo que gira va aparte)
          tubo(acc, Eb(13.5, -11.5, -0.2), Eb(13.3, -11.4, 0.6), 0.08 * M, 5, cMadera);
          for (const [a, b] of [[[CAB.torno - 1.1, CAB.v], [CAB.torno + 1.1, CAB.v]], [[CAB.torno, CAB.v - 1.1], [CAB.torno, CAB.v + 1.1]]]) cajaA(acc, Math.min(a[0], b[0]) - 0.12, Math.max(a[0], b[0]) + 0.12, Math.min(a[1], b[1]) - 0.12, Math.max(a[1], b[1]) + 0.12, 0, 0.22, cMadera);
          tubo(acc, Eb(CAB.pie, CAB.v, 0.25), Eb(CAB.torno - 0.4, CAB.v, 0.55), 0.03 * M, 4, cCuerda);    // la cuerda al torno
          disco(accO, Eb(CAB.torno, CAB.v, 0.04), 2.2 * M, 20, cApis.clone().multiplyScalar(0.78));       // el piso pisado alrededor del torno
        }

        // ================= EL PALACIO ARZOBISPAL (bajo, de una planta, alrededor de un patio) y las casas de la plaza
        const fPal = p.arzobispal_desde > 0 ? (z) => Math.min(0.999, p.arzobispal_desde + 0.05 * c01(z / 7)) : 0;
        // una casa en su marco: s a lo largo del frente, t hacia el frente (la puerta en t = +W); `ang` = rumbo local del frente
        const casa = (cu, cv, ang, L, W, hw, tipo, k, fz, op = {}) => {
          const ct = Math.cos(ang), st = Math.sin(ang);
          const Pl = (s, t) => [cu + ct * t - st * s, cv + st * t + ct * s];
          const Fq = (s, t, z) => Eb(...Pl(s, t), z);
          const RT = sc(ct, st), RS = sc(-st, ct), nT = sc(-ct, -st), nS = sc(st, -ct);
          const teja = tipo !== "rancho", col = (teja ? cEnlucido : hz(k, 1) < 0.5 ? cBajareque : cAdobe).clone().multiplyScalar(0.92 + 0.12 * hz(k, 2));
          const tp = teja ? 0.45 : 0.75, ov = teja ? 0.5 : 0.8, yR = hw + W * tp, cR = (teja ? cTeja : cPaja).clone().multiplyScalar(0.9 + 0.14 * hz(k, 3));
          const fzR = typeof fz === "number" ? fz : fz(hw + 0.5);
          const key = ++llave;
          enBandas(-0.2, hw, fz, 9, "s", (acc, a, b, bi) => {
            const cc = tono(col, bi, key);
            cara(acc, [Fq(-L, W, a), Fq(L, W, a), Fq(L, W, b), Fq(-L, W, b)], cc, RT);
            cara(acc, [Fq(L, -W, a), Fq(-L, -W, a), Fq(-L, -W, b), Fq(L, -W, b)], cc, nT);
            cara(acc, [Fq(L, W, a), Fq(L, -W, a), Fq(L, -W, b), Fq(L, W, b)], cc, RS);
            cara(acc, [Fq(-L, -W, a), Fq(-L, W, a), Fq(-L, W, b), Fq(-L, -W, b)], cc, nS);
          });
          const acc = cubo(fzR).s;
          for (const s of [L, -L]) cara(acc, [Fq(s, W, hw), Fq(s, -W, hw), Fq(s, 0, yR), Fq(s, 0, yR)], col, s > 0 ? RS : nS);
          const dth = teja ? 0.16 : 0.32;
          for (const sg of [1, -1]) {
            const te = sg * (W + ov), ye = hw - ov * tp, fuera = sg > 0 ? RT : nT;
            cara(acc, [Fq(-L - 0.35, te, ye + dth), Fq(L + 0.35, te, ye + dth), Fq(L + 0.35, 0, yR + dth), Fq(-L - 0.35, 0, yR + dth)], cR.clone().multiplyScalar(0.95 + 0.05 * (sg > 0 ? 1 : 0)), [fuera[0] * tp, 1, fuera[2] * tp]);
            cara(acc, [Fq(-L - 0.35, te, ye), Fq(L + 0.35, te, ye), Fq(L + 0.35, 0, yR), Fq(-L - 0.35, 0, yR)], cR.clone().multiplyScalar(0.45), [0, -1, 0]);
            cara(acc, [Fq(-L - 0.35, te, ye), Fq(L + 0.35, te, ye), Fq(L + 0.35, te, ye + dth), Fq(-L - 0.35, te, ye + dth)], cR.clone().multiplyScalar(0.7), fuera);
            for (const ss of [L + 0.35, -L - 0.35]) cara(acc, [Fq(ss, te, ye), Fq(ss, 0, yR), Fq(ss, 0, yR + dth), Fq(ss, te, ye + dth)], cR.clone().multiplyScalar(0.62), ss > 0 ? RS : nS);
            if (teja) for (let s = -L - 0.2; s < L + 0.3; s += 0.42) tubo(acc, Fq(s, te, ye + dth + 0.02), Fq(s, 0, yR + dth + 0.02), 0.06 * M, 4, cR.clone().multiplyScalar(0.82 + 0.18 * hz(k * 31 + Math.round(s * 10) + (sg > 0 ? 500 : 0), 4)));
          }
          tubo(acc, Fq(-L - 0.4, 0, yR + dth + 0.04), Fq(L + 0.4, 0, yR + dth + 0.04), (teja ? 0.13 : 0.24) * M, 6, cR.clone().multiplyScalar(0.75));
          if (teja) {   // el zócalo
            cara(acc, [Fq(-L - 0.08, W + 0.08, -0.1), Fq(L + 0.08, W + 0.08, -0.1), Fq(L + 0.08, W + 0.08, 0.55), Fq(-L - 0.08, W + 0.08, 0.55)], cZocalo, RT);
          } else for (const [s, t] of [[-L, W], [L, W], [-L, -W], [L, -W]]) tubo(acc, Fq(s, t, -0.1), Fq(s, t, hw + 0.1), 0.1 * M, 6, cMadera);
          // la puerta (de noche, alguna encendida) y las ventanas
          const puertas = op.puertas || [[(hz(k, 5) - 0.5) * (L - 1.2), teja ? 1.0 : 0.85, teja ? 2.3 : 1.9]];
          for (const [sD, w2, hD] of puertas) {
            const on = noche && hz(k + Math.round(sD * 10), 6) < (op.luz || 0.5);
            const A = Pl(-L, W), B = Pl(L, W), f0 = (sD - w2 / 2 + L) / (2 * L), f1 = (sD + w2 / 2 + L) / (2 * L);
            panel(on ? cubo(fzR).f : cubo(fzR).o, A, B, -1, 0.04, f0, f1, 0, hD, on ? cLuz.clone().multiplyScalar(0.6) : cHueco);
            if (on) brillos[op.brillos || "siempre"].push(Fq(sD, W + 0.5, 0.9));
            for (const ss of [sD - w2 / 2 - 0.06, sD + w2 / 2 + 0.06]) tubo(acc, Fq(ss, W + 0.04, -0.05), Fq(ss, W + 0.04, hD + 0.06), 0.06 * M, 4, cMadera);
            tubo(acc, Fq(sD - w2 / 2 - 0.18, W + 0.04, hD + 0.06), Fq(sD + w2 / 2 + 0.18, W + 0.04, hD + 0.06), 0.06 * M, 4, cMadera);
          }
          for (const sV of (op.ventanas || (teja ? [puertas[0][0] > 0 ? puertas[0][0] - 1.8 : puertas[0][0] + 1.8] : []))) {
            if (Math.abs(sV) > L - 0.5) continue;
            const on = noche && hz(k * 3 + Math.round(sV * 10), 7) < (op.luz || 0.5);
            const A = Pl(-L, W), B = Pl(L, W), f0 = (sV - 0.45 + L) / (2 * L), f1 = (sV + 0.45 + L) / (2 * L);
            panel(on ? cubo(fzR).f : cubo(fzR).o, A, B, -1, 0.04, f0, f1, 1.2, 2.2, on ? cLuz.clone().multiplyScalar(0.5) : cHueco);
            for (let q = 0; q < 3; q++) tubo(acc, Fq(sV - 0.3 + q * 0.3, W + 0.07, 1.2), Fq(sV - 0.3 + q * 0.3, W + 0.07, 2.2), 0.025 * M, 4, cMadera);
            cara(acc, [Fq(sV - 0.55, W + 0.04, 1.08), Fq(sV + 0.55, W + 0.04, 1.08), Fq(sV + 0.55, W + 0.22, 1.08), Fq(sV - 0.55, W + 0.22, 1.08)], cZocalo, UP);
          }
          if (!teja && op.fogon !== false && hz(k, 8) < 0.6) {   // el fogón al frente con su humo
            const [fu, fv] = Pl(L * 0.55, W + 2.0);
            disco(acc, Eb(fu, fv, 0.05), 0.5 * M, 10, cCeniza);
            for (let i = 0; i < 3; i++) { const a = TAU * i / 3 + hz(k, 9); gema(acc, ico, Eb(fu + 0.26 * Math.cos(a), fv + 0.26 * Math.sin(a), 0.12), 0.14 * M, 0.13 * M, 0.13 * M, a, cRoca, 0.2); }
            if (noche) { conoE(cubo(fzR).f, Eb(fu, fv, 0.08), 0.14 * M, 0.18 * M, 6, cLuz.clone().multiplyScalar(0.8)); brillos.siempre.push(Eb(fu, fv, 0.4)); }
            humos.push({ P: Eb(fu, fv, 0.5), f: hz(k, 10) });
          }
        };
        // el palacio: cuatro alas de teja alrededor de su patio, con el portón y ventanas enrejadas hacia la plaza
        {
          const ALAS = [[-7, 34, 0, 12, 3.0, { puertas: [[0, 2.6, 3.4]], ventanas: [-9, -6, -3, 3, 6, 9], luz: 0.7 }], [-33, 34, Math.PI, 12, 3.0, { ventanas: [-6, 0, 6] }],
            [-20, 25, -Math.PI / 2, 10, 3.0, { ventanas: [-5, 0, 5], puertas: [[7, 1.0, 2.3]] }], [-20, 43, Math.PI / 2, 10, 3.0, { ventanas: [-5, 0, 5], puertas: [[-7, 1.0, 2.3]] }]];
          ALAS.forEach(([cu, cv, ang, L, W, op], i) => casa(cu, cv, ang, L, W, 4.6, "teja", 900 + i, fPal, Object.assign({ fogon: false, brillos: "palacio" }, op)));
          const acc = cubo(typeof fPal === "number" ? fPal : fPal(0.5)).s;
          cara(acc, [Eb(-29.9, 28.1, 0.07), Eb(-10.1, 28.1, 0.07), Eb(-10.1, 39.9, 0.07), Eb(-29.9, 39.9, 0.07)], cPiso.clone().multiplyScalar(0.92), null);
        }
        // los ranchos y casas de teja de la plaza (en sus orillas y alguno adentro), cada uno mirando a la plaza
        const CASAS = [[24, 57, -Math.PI / 2], [28, -58, Math.PI / 2], [62, 34, Math.PI * 0.8], [50, -58, Math.PI / 2], [46, 57, -Math.PI / 2],
          [108, -20, Math.PI], [108, 16, Math.PI], [78, 28, -Math.PI * 0.6], [72, -58, Math.PI / 2], [70, 57, -Math.PI / 2], [108, 40, Math.PI], [94, -58, Math.PI / 2]];
        CASAS.slice(0, clamp(p.casas | 0, 0, CASAS.length)).forEach(([cu, cv, ang], i) => {
          const k = 300 + i * 37, dentro = Math.abs(cv) < 45 && cu < 100;
          const rancho = dentro || hz(k, 30) < 0.55;
          casa(cu + (hz(k, 31) - 0.5) * 3, cv + (hz(k, 32) - 0.5) * 2, ang + (hz(k, 33) - 0.5) * 0.12, rancho ? 2.8 + 0.8 * hz(k, 34) : 4.5 + 1.5 * hz(k, 34), rancho ? 2.0 + 0.4 * hz(k, 35) : 3.0 + 0.6 * hz(k, 35), rancho ? 2.2 : 3.4, rancho ? "rancho" : "teja", k, 0);
        });
        // los árboles y las matas de zacate (fuera de la plaza y de las calles)
        const ARBOLES = [[-20, 34], [-74, -32], [-78, 22], [30, -72], [124, 28], [-60, 62], [60, 78], [100, -72], [-40, -62], [-90, -4], [128, -46], [-14, 70]];
        ARBOLES.forEach(([u0, v0], i) => {
          const u = u0 + (hz(i, 40) - 0.5) * 4, v = v0 + (hz(i, 41) - 0.5) * 4, k = 600 + i;
          if (Math.hypot(u - SUELO_C[0], v - SUELO_C[1]) > SUELO_R - 3) return;
          const h = 5 + 3 * hz(k, 42), R = 2 + 1.3 * hz(k, 43);
          tubo(veg, E(u, v, -0.2), E(u + 0.3 * (hz(k, 44) - 0.5), v, h * 0.62), 0.18 * M * (h / 6), 6, cTronco);
          for (let j = 0; j < 6; j++) {
            const a = TAU * j / 6 + hz(k, 45) * 3, d = j === 5 ? 0 : R * 0.55;
            gema(veg, ico1, E(u + d * Math.cos(a), v + d * Math.sin(a), h * 0.68 + (j === 5 ? R * 0.45 : 0.25 * R * hz(k * 7 + j, 46))), R * (0.62 + 0.2 * hz(k * 7 + j, 47)) * M, R * 0.5 * M, R * (0.6 + 0.2 * hz(k * 7 + j, 48)) * M, a, cCopa.clone().multiplyScalar(0.82 + 0.3 * hz(k * 7 + j, 49)), 0.15);
          }
        });
        {
          let n = 0;
          for (let i = 0; i < 1500 && n < 320; i++) {
            const rr = SUELO_R * Math.sqrt(hz(i, 50)), a = TAU * hz(i, 51), u = SUELO_C[0] + rr * Math.cos(a), v = SUELO_C[1] + rr * Math.sin(a);
            const { dCalles, dCuadra } = zonaDe(u, v);
            if (Math.min(dCalles, dCuadra) < 3 || ruido(u, v, 11, 3) < 0.3) continue;
            if (CASAS.some(([cu, cv]) => Math.hypot(u - cu, v - cv) < 7)) continue;
            gema(veg, oct, E(u, v, 0.1), (0.3 + 0.25 * hz(i, 52)) * M, (0.3 + 0.3 * hz(i, 53)) * M, (0.3 + 0.2 * hz(i, 54)) * M, hz(i, 55) * 3, cMata.clone().multiplyScalar(0.8 + 0.35 * hz(i, 56)), 0.25);
            n++;
          }
        }

        // ================= las mallas: las fijas y las de cada cubo (cada una con su `on`/`off`)
        const ponerFija = (acc, mat, orden) => { if (!acc.idx.length) return null; const m = malla.poner(acc, mat, orden); return m; };
        const matSuelo = malla.material({ desfase: 2, textura: 0.3 }), matSendas = malla.material({ desfase: 3 }), matVeg = malla.material({});
        mats.push(matSuelo, matSendas, matVeg);
        ponerFija(suelo, matSuelo, 2); ponerFija(sendas, matSendas, 2); ponerFija(veg, matVeg, 3);
        ponerFija(fijo, matS, 3); ponerFija(fijoO, matO, 4); ponerFija(fijoF, matF, 4);
        const partes = [];
        for (const k in cubos) {
          const q = cubos[k];
          for (const [acc, mat, orden] of [[q.s, matS, 3], [q.o, matO, 4], [q.f, matF, 4]]) { const m = ponerFija(acc, mat, orden); if (m) partes.push({ m, on: q.on, off: q.off }); }
        }

        // ================= lo que se mueve en shaders: los brillos de las luces (tiemblan) y el humo de los fogones
        const uPx = { value: 1 }, uT = { value: 0 };
        const puntos = [];
        for (const [nom, on, off] of [["siempre", 0, 9], ["obra", 0, F.finObra], ["iglesia", F.estreno, 9], ["palacio", p.arzobispal_desde > 0 ? Math.min(0.999, p.arzobispal_desde + 0.05) : 0, 9]]) {
          const L = brillos[nom]; if (!L.length) continue;
          const g = new THREE.BufferGeometry(), pos = new Float32Array(L.length * 3), fa = new Float32Array(L.length);
          L.forEach((b, i) => { pos.set(b, i * 3); fa[i] = hz(i, 140); });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 1));
          const mB = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uTam: { value: 3.2 * M }, cA: { value: cLuz.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx, uTam, uT; attribute float aF; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uTam * uPx / max(1e-3, -mv.z), 1.5, 40.0); vA = 0.8 + 0.12 * sin(uT * 7.3 + aF * 40.0) + 0.08 * sin(uT * 2.9 + aF * 17.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.5 * vA * exp(-r * r * 4.5); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          const m = new THREE.Points(g, mB); m.frustumCulled = false; m.renderOrder = 9; scene.add(m);
          puntos.push({ m, on, off });
        }
        if (humos.length) {
          const NPh = 8, g = new THREE.BufferGeometry(), pos = new Float32Array(humos.length * NPh * 3), fa = new Float32Array(humos.length * NPh * 2);
          humos.forEach((h, i) => { for (let j = 0; j < NPh; j++) { pos.set(h.P, (i * NPh + j) * 3); fa[(i * NPh + j) * 2] = h.f; fa[(i * NPh + j) * 2 + 1] = j / NPh; } });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 2));
          const vi = D2(Math.cos(2.2), Math.sin(2.2));
          const mH = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uM: { value: M }, uV: { value: new THREE.Vector2(vi[0], -vi[1]) }, cA: { value: cHumo.clone() }, uK: { value: noche ? 0.14 : 0.4 } },
            transparent: true, depthWrite: false,
            vertexShader: "uniform float uPx, uT, uM; uniform vec2 uV; attribute vec2 aF; varying float vA; void main(){ float a = fract(uT / 7.0 + aF.x + aF.y); vec3 p = position + vec3(uV.x * a * a * 5.0, a * 7.0, uV.y * a * a * 5.0) * uM; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp((0.5 + 2.4 * a) * uM * uPx / max(1e-3, -mv.z), 1.0, 70.0); vA = (1.0 - a) * smoothstep(0.0, 0.12, a); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * vA * exp(-r * r * 2.6); if (a < 0.004) discard; gl_FragColor = vec4(srgb(cA), a); }" });
          const m = new THREE.Points(g, mH); m.frustumCulled = false; m.renderOrder = 8; scene.add(m);
        }

        // ================= LA CABRIA (la polea), su cuerda, la piedra que sube y el torno con sus barras
        const T = (x, y, z) => [x * M, y * M, z * M];
        const matMov = malla.material({}); mats.push(matMov);
        const mallaDe = (acc, orden = 5) => { const m = new THREE.Mesh(malla.geometria(acc), matMov); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); return m; };
        const unidad = (rr, col, seg = 5) => { const a = malla.nueva(); tubo(a, [0, 0, 0], [0, 1, 0], rr * M, seg, col); return a; };
        const pata1 = mallaDe(unidad(0.13, cMadera, 6)), pata2 = mallaDe(unidad(0.13, cMadera, 6));
        const trav = [mallaDe(unidad(0.06, cMadera)), mallaDe(unidad(0.06, cMadera))];
        const cuerdaG = mallaDe(unidad(0.025, cCuerda, 4)), cuerdaP = mallaDe(unidad(0.025, cCuerda, 4)), viento = mallaDe(unidad(0.02, cCuerda, 4));
        const polea = (() => { const a = malla.nueva(); for (const z of [-0.07, 0.07]) { const q0 = a.pos.length / 3; for (let i = 0; i < 12; i++) { const a0 = TAU * i / 12, a1 = TAU * (i + 1) / 12; cara(a, [T(0, 0, z), T(0.36 * Math.cos(a0), 0.36 * Math.sin(a0), z), T(0.36 * Math.cos(a1), 0.36 * Math.sin(a1), z), T(0.36 * Math.cos(a1), 0.36 * Math.sin(a1), z)], cMadera.clone().multiplyScalar(0.8), [0, 0, z]); } void q0; } tubo(a, T(0, 0, -0.2), T(0, 0, 0.2), 0.05 * M, 6, cMadera); return mallaDe(a); })();
        const piedraM = (() => { const a = malla.nueva(); const P = (x, y, z) => T(x, y, z); const col = cPiedraC.clone().multiplyScalar(0.97);
          for (const [q, n] of [[[[-0.45, 0, -0.3], [0.45, 0, -0.3], [0.45, 0.45, -0.3], [-0.45, 0.45, -0.3]], [0, 0, -1]], [[[-0.45, 0, 0.3], [0.45, 0, 0.3], [0.45, 0.45, 0.3], [-0.45, 0.45, 0.3]], [0, 0, 1]], [[[-0.45, 0, -0.3], [-0.45, 0, 0.3], [-0.45, 0.45, 0.3], [-0.45, 0.45, -0.3]], [-1, 0, 0]], [[[0.45, 0, -0.3], [0.45, 0, 0.3], [0.45, 0.45, 0.3], [0.45, 0.45, -0.3]], [1, 0, 0]], [[[-0.45, 0.45, -0.3], [0.45, 0.45, -0.3], [0.45, 0.45, 0.3], [-0.45, 0.45, 0.3]], [0, 1, 0]]]) cara(a, q.map((v) => P(...v)), col, n);
          for (const s of [-0.2, 0.2]) tubo(a, T(s, 0.45, 0), T(0, 0.95, 0), 0.02 * M, 4, cCuerda);
          return mallaDe(a); })();
        const gancho = mallaDe((() => { const a = malla.nueva(); tubo(a, T(0, 0, 0), T(0, 0.25, 0), 0.04 * M, 6, cRoca); return a; })());
        const torno = (() => {
          const g = new THREE.Group(), a = malla.nueva();
          tubo(a, T(0, 0, 0), T(0, 1.15, 0), 0.42 * M, 14, cMadera.clone().multiplyScalar(0.95));
          disco(a, T(0, 1.15, 0), 0.42 * M, 14, cTabla);
          for (let i = 0; i < 6; i++) { const y = 0.3 + i * 0.12; tubo(a, T(0.43, y, 0), T(0.43, y + 0.05, 0), 0.02 * M, 3, cCuerda); }
          tubo(a, T(-2.0, 1.0, 0), T(2.0, 1.0, 0), 0.06 * M, 6, cMadera);
          tubo(a, T(0, 1.0, -2.0), T(0, 1.0, 2.0), 0.06 * M, 6, cMadera);
          tubo(a, T(0, 1.15, 0), T(0, 1.45, 0), 0.08 * M, 6, cMadera);
          const m = new THREE.Mesh(malla.geometria(a), matMov); m.frustumCulled = false; m.renderOrder = 5; g.add(m);
          const P = Eb(CAB.torno, CAB.v, 0.15); g.position.set(P[0], P[1], P[2]); scene.add(g); return g;
        })();
        const Yv = new THREE.Vector3(0, 1, 0), tv = new THREE.Vector3();
        const vara = (m, A, B) => { tv.set(B[0] - A[0], B[1] - A[1], B[2] - A[2]); const L = tv.length() || 1e-6; m.position.set(A[0], A[1], A[2]); m.quaternion.setFromUnitVectors(Yv, tv.multiplyScalar(1 / L)); m.scale.set(1, L, 1); };
        const cabria = { pata1, pata2, trav, cuerdaG, cuerdaP, viento, polea, piedraM, gancho, torno };

        // ================= la carreta con sus mulas, las mulas de carga (piedra en angarillas)
        const pata = (largo, rr, col) => { const a = malla.nueva(); tubo(a, T(0, 0.05, 0), T(0, -largo + 0.08, 0), rr * M, 6, col); tubo(a, T(0, -largo + 0.1, 0), T(0, -largo, 0), rr * 1.25 * M, 6, cHueco); return malla.geometria(a); };
        const geoPata = pata(0.97, 0.055, cMula);
        const mulaEn = (a, ox, oz, carga) => {
          gema(a, ico1, T(ox, 1.05, oz), 0.72 * M, 0.3 * M, 0.25 * M, 0, cMula, 0.1);
          tubo(a, T(ox + 0.52, 1.12, oz), T(ox + 0.86, 1.5, oz), 0.13 * M, 8, cMula);
          gema(a, ico1, T(ox + 1.0, 1.42, oz), 0.27 * M, 0.12 * M, 0.11 * M, 0, cMula, 0.1);
          for (const z of [-0.06, 0.06]) conoE(a, T(ox + 0.9, 1.52, oz + z), 0.045 * M, 0.24 * M, 5, cMula);
          tubo(a, T(ox - 0.7, 1.14, oz), T(ox - 0.84, 0.62, oz), 0.035 * M, 5, cMula.clone().multiplyScalar(0.6));
          cara(a, [T(ox - 0.4, 1.34, oz - 0.3), T(ox + 0.38, 1.34, oz - 0.3), T(ox + 0.38, 1.34, oz + 0.3), T(ox - 0.4, 1.34, oz + 0.3)], cTabla, UP);
          if (carga) for (const z of [-0.42, 0.42]) {   // las angarillas con un bloque de piedra a cada lado
            const z0 = oz + z - 0.14, z1 = oz + z + 0.14;
            for (const [q, n] of [[[[-0.32, 0.85, z0], [0.32, 0.85, z0], [0.32, 1.25, z0], [-0.32, 1.25, z0]], [0, 0, -1]], [[[-0.32, 0.85, z1], [0.32, 0.85, z1], [0.32, 1.25, z1], [-0.32, 1.25, z1]], [0, 0, 1]], [[[-0.32, 1.25, z0], [0.32, 1.25, z0], [0.32, 1.25, z1], [-0.32, 1.25, z1]], [0, 1, 0]], [[[-0.32, 0.85, z0], [-0.32, 0.85, z1], [-0.32, 1.25, z1], [-0.32, 1.25, z0]], [-1, 0, 0]], [[[0.32, 0.85, z0], [0.32, 0.85, z1], [0.32, 1.25, z1], [0.32, 1.25, z0]], [1, 0, 0]]])
              cara(a, q.map(([x, y, zz]) => T(ox + x, y, zz)), cPiedraC.clone().multiplyScalar(0.95), n);
            tubo(a, T(ox - 0.1, 1.36, oz), T(ox - 0.1, 1.05, oz + z * 1.15), 0.02 * M, 4, cMadera);
          }
        };
        const cuerpoMula = (() => { const a = malla.nueva(); mulaEn(a, 0, 0, true); return malla.geometria(a); })();
        const cuerpoCarreta = (nm) => {
          const a = malla.nueva();
          const zs = nm >= 2 ? [-0.55, 0.55] : nm === 1 ? [0] : [];
          for (const z of zs) mulaEn(a, 3.4, z, false);
          if (zs.length) tubo(a, T(3.9, 1.35, -0.8), T(3.9, 1.35, 0.8), 0.06 * M, 6, cMadera);       // el balancín
          tubo(a, T(3.9, 1.1, 0), T(1.3, 0.95, 0), 0.07 * M, 6, cMadera);                               // la lanza
          const x0 = -1.6, x1 = 1.4, zw = 0.85, yb = 0.8;
          for (let i = 0; i < 5; i++) { const z0 = -zw + 2 * zw * i / 5, z1 = -zw + 2 * zw * (i + 1) / 5; cara(a, [T(x0, yb + 0.1, z0 + 0.01), T(x1, yb + 0.1, z0 + 0.01), T(x1, yb + 0.1, z1 - 0.01), T(x0, yb + 0.1, z1 - 0.01)], cTabla.clone().multiplyScalar(0.9 + 0.15 * hz(i, 60)), UP); }
          for (const z of [-zw, zw]) { cara(a, [T(x0, yb, z), T(x1, yb, z), T(x1, yb + 0.1, z), T(x0, yb + 0.1, z)], cTabla.clone().multiplyScalar(0.7), [0, 0, z > 0 ? 1 : -1]); for (let x = x0 + 0.1; x <= x1; x += 0.5) tubo(a, T(x, yb + 0.1, z), T(x, yb + 0.55, z), 0.03 * M, 4, cMadera); tubo(a, T(x0, yb + 0.55, z), T(x1, yb + 0.55, z), 0.035 * M, 4, cMadera); }
          tubo(a, T(0, 0.75, -1.05), T(0, 0.75, 1.05), 0.06 * M, 6, cMadera);                         // el eje
          for (let i = 0; i < 4; i++) { const xc = -1.1 + (i % 2) * 1.2, zc = i < 2 ? -0.35 : 0.35, y0b = yb + 0.1;
            for (const [q, n] of [[[[xc - 0.45, y0b, zc - 0.28], [xc + 0.45, y0b, zc - 0.28], [xc + 0.45, y0b + 0.42, zc - 0.28], [xc - 0.45, y0b + 0.42, zc - 0.28]], [0, 0, -1]], [[[xc - 0.45, y0b, zc + 0.28], [xc + 0.45, y0b, zc + 0.28], [xc + 0.45, y0b + 0.42, zc + 0.28], [xc - 0.45, y0b + 0.42, zc + 0.28]], [0, 0, 1]], [[[xc - 0.45, y0b + 0.42, zc - 0.28], [xc + 0.45, y0b + 0.42, zc - 0.28], [xc + 0.45, y0b + 0.42, zc + 0.28], [xc - 0.45, y0b + 0.42, zc + 0.28]], [0, 1, 0]], [[[xc - 0.45, y0b, zc - 0.28], [xc - 0.45, y0b, zc + 0.28], [xc - 0.45, y0b + 0.42, zc + 0.28], [xc - 0.45, y0b + 0.42, zc - 0.28]], [-1, 0, 0]], [[[xc + 0.45, y0b, zc - 0.28], [xc + 0.45, y0b, zc + 0.28], [xc + 0.45, y0b + 0.42, zc + 0.28], [xc + 0.45, y0b + 0.42, zc - 0.28]], [1, 0, 0]]])
              cara(a, q.map((v) => T(...v)), cPiedraC.clone().multiplyScalar(0.9 + 0.1 * hz(i, 61)), n); }
          return malla.geometria(a);
        };
        const geoRueda = (() => {
          const a = malla.nueva(), R = 0.75, w = 0.07, n = 18;
          for (let i = 0; i < n; i++) {
            const a0 = TAU * i / n, a1 = TAU * (i + 1) / n, P = (an, z) => T(R * Math.cos(an), R * Math.sin(an), z);
            cara(a, [P(a0, -w), P(a1, -w), P(a1, w), P(a0, w)], cMadera.clone().multiplyScalar(0.8), [Math.cos((a0 + a1) / 2), Math.sin((a0 + a1) / 2), 0]);
            for (const z of [-w, w]) cara(a, [T(0, 0, z), P(a0, z), P(a1, z), P(a1, z)], cTabla.clone().multiplyScalar(0.85 + 0.12 * (Math.floor(i / 3) % 2)), [0, 0, z]);
          }
          for (const z of [-w - 0.005, w + 0.005]) for (const d of [-0.3, 0.3]) cara(a, [T(d - 0.03, -R * 0.92, z), T(d + 0.03, -R * 0.92, z), T(d + 0.03, R * 0.92, z), T(d - 0.03, R * 0.92, z)], cMadera.clone().multiplyScalar(0.55), [0, 0, z]);
          tubo(a, T(0, 0, -0.17), T(0, 0, 0.17), 0.12 * M, 10, cMadera.clone().multiplyScalar(0.6));
          return malla.geometria(a);
        })();
        const matAn = malla.material(), matPatas = malla.material(); mats.push(matAn, matPatas);
        const conPatas = (g, caderas) => caderas.map(([x, y, z, f]) => { const m = new THREE.Mesh(geoPata, matPatas); m.frustumCulled = false; m.renderOrder = 5; m.position.set(...T(x, y, z)); g.add(m); return { m, f }; });
        const ROAD = polil(CAMINO), VC2 = 0.95, TAUF = 1.8, TA = Math.max(0, p.llegada_s);
        const convoy = [];
        let mulasLibres = clamp(p.mulas | 0, 0, 4), cursor = ROAD.L - 1.0;
        for (let i = 0; i < clamp(p.carretas | 0, 0, 3); i++) {
          const nm = Math.min(2, mulasLibres); mulasLibres -= nm;
          const g = new THREE.Group(), mb = new THREE.Mesh(cuerpoCarreta(nm), matAn); mb.frustumCulled = false; mb.renderOrder = 5; g.add(mb); scene.add(g);
          const cad = []; for (const z of nm >= 2 ? [-0.55, 0.55] : nm === 1 ? [0] : []) cad.push([3.88, 0.97, z - 0.14, 0], [3.88, 0.97, z + 0.14, Math.PI], [2.9, 0.97, z - 0.14, Math.PI], [2.9, 0.97, z + 0.14, 0]);
          const patas = conPatas(g, cad);
          const ruedas = [-0.98, 0.98].map((z) => { const m = new THREE.Mesh(geoRueda, matAn); m.frustumCulled = false; m.renderOrder = 5; m.position.set(...T(0, 0.75, z)); g.add(m); return m; });
          const stop = cursor - 4.6; convoy.push({ tipo: "carreta", g, patas, ruedas, stop, paso: 1.3, A: 0.36, fase: hz(i, 64) * TAU, mulas: nm }); cursor = stop - 2.4;
        }
        for (let i = 0; i < mulasLibres; i++) {
          const g = new THREE.Group(), mb = new THREE.Mesh(cuerpoMula, matAn); mb.frustumCulled = false; mb.renderOrder = 5; g.add(mb); scene.add(g);
          const patas = conPatas(g, [[0.48, 0.97, -0.14, 0], [0.48, 0.97, 0.14, Math.PI], [-0.5, 0.97, -0.14, Math.PI], [-0.5, 0.97, 0.14, 0]]);
          const stop = cursor - 1.25; convoy.push({ tipo: "mula", g, patas, ruedas: [], stop, paso: 1.3, A: 0.38, fase: hz(i, 65) * TAU, mulas: 1 }); cursor = stop - 2.6;
        }

        // ================= la gente: obreros (por orden), quien guía la carreta y las mulas, y los vecinos
        const nOb = clamp(p.obreros | 0, 0, 30);
        const ROLES = ["torno", "cantero", "cargar", "albanil", "torno", "cantero", "albanil", "descarga", "albanil_n", "maestro", "cantero", "cargar", "albanil", "calera",
          "cantero", "torno", "albanil_n", "descarga", "albanil", "cantero", "cargar", "albanil_n", "calera", "albanil", "descarga", "maestro", "albanil_n", "cargar", "albanil", "albanil_n"];
        const CANT = [[12.5, -20.3, -1], [15.5, -23.7, 1], [18.5, -20.3, -1], [12.5, -23.7, 1], [15.5, -20.3, -1], [18.5, -23.7, 1]];
        const ALB = [-8, 6, -13, 13, -2.5, 10, -15.5, 2.5];
        const ALBN = [-20, -30, -42, -14, -36, -48];
        const OBR = []; const cnt = {};
        for (let i = 0; i < nOb; i++) {
          const rol = ROLES[i], j = (cnt[rol] = (cnt[rol] || 0) + 1) - 1, o = { rol, j, i };
          if (rol === "cantero") Object.assign(o, { u: CANT[j % 6][0], v: CANT[j % 6][1], mu: 0, mv: CANT[j % 6][2], pose: { nombre: "hachar", tronco: false, periodo: 1.5 + 0.4 * hz(i, 70), fase: hz(i, 71) } });
          else if (rol === "albanil") Object.assign(o, { u: 1.35, v: ALB[j % ALB.length], mu: -1, mv: 0, pose: { nombre: "atender" } });
          else if (rol === "albanil_n") Object.assign(o, { u: ALBN[j % ALBN.length], v: -13.95, mu: 0, mv: 1, pose: { nombre: "atender" } });
          else if (rol === "maestro") Object.assign(o, { u: 9.2 + j * 3, v: -13.8 - j * 6, mu: -0.6, mv: 0.8, pose: { nombre: "hablar" } });
          else if (rol === "calera") Object.assign(o, { u: 7.6, v: -18.2 + j * 3.8, mu: 0, mv: j ? -1 : 1, pose: { nombre: "de_pie" } });
          else if (rol === "torno") o.pose = { nombre: "empujar", alto: 1.0 };
          else if (rol === "cargar") Object.assign(o, { A: [6.6 + (j % 2) * 0.6, -12.2 - (j % 2) * 0.4], B: [3.9 + (j % 2) * 0.5, -5.9 - (j % 2) * 0.8], per: PER_H / (j < 2 ? 1 : 2), ph: (j % 2) * 0.5 });
          else if (rol === "descarga") Object.assign(o, { A: [21.6 - j * 0.9, -29.9], B: [19.6 - j * 0.7, -31.6], per: 11 + 2 * hz(i, 72), ph: hz(i, 73) });
          OBR.push(o);
        }
        const nTorno = OBR.filter((o) => o.rol === "torno").length;
        OBR.filter((o) => o.rol === "torno").forEach((o, k) => { o.k = k; o.dA = TAU * k / Math.max(1, nTorno); });
        const camisas = [tonos.secundario.clone().lerp(tonos.muro, 0.5), cAdobe.clone(), cEnlucido.clone().multiplyScalar(0.95), tonos.medio.clone().lerp(tonos.muro, 0.45), cTabla.clone().multiplyScalar(1.1), C("tierra_alta").lerp(tonos.muro, 0.4)];
        const st = { F: p.obra, torres: false, noche };
        const poseOb = (i) => {
          const o = OBR[i]; if (!o) return null;
          if (st.noche) return { nombre: "de_pie" };
          if (st.torres) return i < 4 ? { nombre: "atender" } : { nombre: "de_pie" };
          if (o.rol === "cargar" || o.rol === "descarga") return { nombre: "cargar", periodo: o.per, fase: o.ph };
          return o.pose;
        };
        const flOb = nOb ? ctx.flota("persona", nOb, { tamano: K, orden: 6, semilla: p.semilla % 991, color: (i) => camisas[i % camisas.length], pose: poseOb }) : null;
        const arrieros = convoy.length ? ctx.flota("persona", convoy.length, { tamano: K, orden: 6, semilla: (p.semilla * 7 + 3) % 991 }) : null;
        // los vecinos: antes del estreno pasean por la plaza o miran la obra; después entran en fila por la puerta lateral
        const nVe = clamp(p.vecinos | 0, 0, 30);
        const SEGS = [[[30, 10], [70, 22]], [[44, -6], [88, -14]], [[60, 30], [26, 26]], [[80, 4], [40, 8]], [[34, -38], [70, -42]], [[90, 30], [96, -10]], [[30, -10], [56, -18]], [[50, 40], [86, 38]]];
        const MIRAN = [[27, -6], [25, 8], [31, 2], [29, -14], [33, 12], [36, -4]];
        const VEC = [];
        for (let i = 0; i < nVe; i++) VEC.push({ i, mira: i % 3 === 2, seg: polil(SEGS[i % SEGS.length]), s0: hz(i, 74), v: 0.8 + 0.3 * hz(i, 75), sp: MIRAN[i % MIRAN.length] });
        const PROC = polil(PROCESION), SDOOR = PROC.L - 4.1, LOOP = PROC.L + 22;
        const flVe = nVe ? ctx.flota("persona", nVe, { tamano: K, orden: 6, semilla: (p.semilla * 13 + 5) % 991, color: (i) => camisas[(i + 2) % camisas.length] }) : null;

        const fase0 = hz(1, 76);
        const angTorno = (tt) => { if (noche) return 0.3; const cy = tt / PER_H + fase0, n = Math.floor(cy), qq = cy - n; return 0.6 * TAU * (n + (qq < 0.08 ? 0 : qq < 0.6 ? s3((qq - 0.08) / 0.52) : 1)); };
        const est = { id: p.id, p, M, W2, D2, Eb, mats, rot: r, angTorno, vara, uPx, uT, partes, puntos, cabria, convoy, ROAD, VC2, TAUF, TA, OBR, flOb, arrieros, VEC, flVe, PROC, SDOOR, LOOP, st, nTorno, ph: fase0 };
        MAQ.CATEDRALOBRA.piezas[p.id] = { obra: () => st.F };
        return est;
      });
    },
    en(t, lista, ctx) {
      const { clamp, hash } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.35 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        // ---- la fase (la manda el evento `fase` si escribió «obra»; si no, el parámetro)
        const Fv = ctx.faseEscrita && ctx.faseEscrita(s.id, "obra") ? ctx.fase(s.id, "obra") : s.p.obra;
        s.st.F = Fv;
        const enObra = Fv < F.finObra, torres = Fv >= F.torre0 - 0.005 && Fv < F.finTorres;
        s.st.torres = torres && !enObra;
        for (const q of s.partes) q.m.visible = Fv >= q.on && Fv < q.off;
        for (const q of s.puntos) q.m.visible = Fv >= q.on && Fv < q.off;
        const noche = s.st.noche, M = s.M, Eb = s.Eb;
        // ---- la cabria: su punta sobre el muro que sube; la piedra sube colgada mientras el torno gira (ciclo de PER_H s)
        const hm = Math.min(HF, altoMuro(Fv)), Hc = hm + 3.4, cb = s.cabria;
        const cyc = t / PER_H + s.ph, nC = Math.floor(cyc), q = noche ? 0.95 : cyc - nC;
        const sube = q < 0.08 ? 0 : q < 0.6 ? s3((q - 0.08) / 0.52) : 1;
        let zs = 0.35, vePiedra = true;
        const top = Hc - 1.55;
        if (q < 0.08) zs = 0.35;
        else if (q < 0.6) zs = 0.35 + (top - 0.35) * sube;
        else if (q < 0.68) zs = top;
        else if (q < 0.92) { vePiedra = false; zs = top + (0.35 - top) * s3((q - 0.7) / 0.2); }
        else { zs = 0.35; vePiedra = q >= 0.93; }
        for (const m of [cb.pata1, cb.pata2, cb.trav[0], cb.trav[1], cb.cuerdaG, cb.cuerdaP, cb.viento, cb.polea, cb.piedraM, cb.gancho, cb.torno]) m.visible = enObra;
        if (enObra) {
          const apex = Eb(CAB.gancho, CAB.v, Hc), f1 = Eb(CAB.pie, CAB.v - 1.8, 0), f2 = Eb(CAB.pie, CAB.v + 1.8, 0);
          const vara = s.vara;
          vara(cb.pata1, f1, apex); vara(cb.pata2, f2, apex);
          for (let k = 0; k < 2; k++) { const fr = 0.3 + 0.3 * k, A = f1.map((x, i) => x + (apex[i] - x) * fr), B = f2.map((x, i) => x + (apex[i] - x) * fr); vara(cb.trav[k], A, B); }
          const Pp = Eb(CAB.gancho, CAB.v, Hc - 0.15); cb.polea.position.set(...Pp); cb.polea.rotation.set(0, s.rot, 0);
          const hook = Eb(CAB.gancho, CAB.v, zs + 0.95);
          vara(cb.cuerdaG, hook, Eb(CAB.gancho, CAB.v, Hc - 0.5));
          vara(cb.cuerdaP, Eb(CAB.pie, CAB.v, 0.25), Eb(CAB.gancho + 0.3, CAB.v, Hc - 0.3));
          vara(cb.viento, Eb(13.3, -11.4, 0.6), apex);
          const ps = Eb(CAB.gancho, CAB.v, zs); cb.piedraM.position.set(...ps); cb.piedraM.rotation.set(0, s.rot, 0); cb.piedraM.visible = vePiedra;
          cb.gancho.position.set(hook[0], hook[1] - 0.25 * M, hook[2]);
          cb.torno.rotation.set(0, s.rot + s.angTorno(t), 0);
        }
        // ---- la carreta y las mulas: entran por el camino, frenan y se detienen en llegada_s (solo mientras hay obra)
        const [dr] = falta(s.TA - t, s.VC2, s.TAUF), vel = falta(s.TA - t, s.VC2, s.TAUF)[1];
        const posConv = s.convoy.map((it) => {
          const scv = it.stop - dr, [u, v, du, dv] = enPol(s.ROAD, scv), [x, y] = s.W2(u, v), [dx, dy] = s.D2(du, dv);
          it.g.position.set(x, ctx.altura(x, y), -y); it.g.rotation.y = Math.atan2(dy, dx); it.g.visible = enObra && scv > 1;
          const mov = vel / s.VC2;
          for (const pt of it.patas) pt.m.rotation.z = it.A * mov * Math.sin(TAU * scv / it.paso + pt.f + it.fase);
          for (const rd of it.ruedas) rd.rotation.z = -scv / 0.75;
          return { scv, u, v, du, dv };
        });
        if (s.arrieros) {
          s.convoy.forEach((it, i) => {
            const pc = posConv[i], [u0, v0, du0, dv0] = enPol(s.ROAD, pc.scv + (it.tipo === "carreta" ? 3.0 : 0.9)), lat = it.tipo === "carreta" ? 1.4 : 0.85;
            const u = u0 - dv0 * lat, v = v0 + du0 * lat, [x, y] = s.W2(u, v), [dx, dy] = s.D2(du0, dv0);
            s.arrieros.poner(i, x, y, dx, dy, enObra && !noche ? 1 : 0, 0, vel);
          });
          s.arrieros.listo();
        }
        // ---- los obreros
        if (s.flOb) {
          const qTorno = s.angTorno(t), dq = (s.angTorno(t + 0.05) - s.angTorno(t - 0.05)) / 0.1;
          const nivel = (z1max) => { let zl = 0; for (let j = 1; j * 1.8 <= z1max + 0.01; j++) if (fMuro(j * 1.8 + 0.9) <= Fv) zl = j * 1.8; return zl; };
          const zFach = nivel(14.4), zNorte = nivel(9.0);
          let zT = 0; for (let j = 1; HF + j * 1.8 <= 28.4; j++) if (fTorre(HF + j * 1.8 + 0.6) <= Fv) zT = HF + j * 1.8;
          s.OBR.forEach((o, i) => {
            let u = 0, v = 0, du = 1, dv = 0, sp = 0, k = 1, z = null;
            if (noche) {
              k = i === 0 && enObra ? 1 : 0; u = 13.0 + 1.4; v = -12.5 + 0.4; du = -1; dv = 0;
            } else if (enObra) {
              if (o.rol === "torno") {
                const a = qTorno + o.dA - 0.3, R = 1.75;
                u = CAB.torno + R * Math.cos(a); v = CAB.v + R * Math.sin(a); du = -Math.sin(a); dv = Math.cos(a); sp = Math.abs(dq) * R;
              } else if (o.rol === "cargar" || o.rol === "descarga") {
                const f = (((t / o.per + o.ph) % 1) + 1) % 1, [A, B] = [o.A, o.B];
                let w, ida = 1;
                if (f < 0.28) w = 0;
                else if (f < 0.74) w = s3((f - 0.28) / 0.46);
                else if (f < 0.9) w = 1;
                else { w = 1 - s3((f - 0.9) / 0.38); ida = -1; }
                if (f < 0.1) { w = 1 - s3((f + 0.1) / 0.38); ida = -1; }
                u = A[0] + (B[0] - A[0]) * w; v = A[1] + (B[1] - A[1]) * w;
                const l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1; du = ida * (B[0] - A[0]) / l; dv = ida * (B[1] - A[1]) / l;
                sp = (f > 0.28 && f < 0.74) || f >= 0.9 || f < 0.1 ? 0.8 : 0;
                if (o.rol === "descarga" && (!s.convoy.length || t < s.TA)) { u = A[0] + 1.5; v = A[1] - 2.5; du = -1; dv = 0; sp = 0; }
              } else if (o.rol === "albanil") {
                u = o.u; v = o.v; du = -1; dv = 0; if (zFach > 0) z = Eb(u, v, zFach + 0.06)[1]; else u = 1.0;
              } else if (o.rol === "albanil_n") {
                u = o.u; v = o.v; du = 0; dv = 1; if (zNorte > 0) z = Eb(u, v, zNorte + 0.06)[1]; else v = -13.6;
              } else { u = o.u; v = o.v; du = o.mu; dv = o.mv; }
            } else if (s.st.torres && i < 4 && zT > 0) {
              const sg = i % 2 ? 1 : -1, side = i < 2 ? 1 : -1;
              u = TCU + side * 3.3; v = sg * TCV + (i < 2 ? 0.8 : -0.8); du = -side; dv = 0; z = Eb(u, v, zT + 0.06)[1];
            } else k = 0;
            const [x, y] = s.W2(u, v), [dx, dy] = s.D2(du, dv);
            s.flOb.poner(i, x, y, dx, dy, k, 0, sp, z === null ? null : { z });
          });
          s.flOb.listo();
        }
        // ---- los vecinos
        if (s.flVe) {
          const estreno = Fv >= F.estreno, nVis = noche ? Math.ceil(s.VEC.length / 2) : s.VEC.length;
          s.VEC.forEach((a, i) => {
            let u, v, du, dv, sp = 0, k = i < nVis ? 1 : 0;
            if (estreno) {
              const sP = (((a.s0 * 0.1 * s.LOOP + i * 2.3 + 0.85 * t) % s.LOOP) + s.LOOP) % s.LOOP;
              [u, v, du, dv] = enPol(s.PROC, Math.min(sP, s.PROC.L)); sp = 0.85;
              if (sP > s.SDOOR) k = 0;
            } else if (a.mira) {
              u = a.sp[0]; v = a.sp[1]; const l = Math.hypot(u, v) || 1; du = -u / l; dv = -v / l;
            } else {
              const L = a.seg.L || 1, m = ((a.s0 * 2 * L + a.v * t) % (2 * L) + 2 * L) % (2 * L), qq = m > L ? 2 * L - m : m, sg = m > L ? -1 : 1;
              [u, v, du, dv] = enPol(a.seg, qq); du *= sg; dv *= sg; sp = a.v;
            }
            const [x, y] = s.W2(u, v), [dx, dy] = s.D2(du, dv);
            s.flVe.poner(i, x, y, dx, dy, k, 0, sp);
          });
          s.flVe.listo();
        }
        void hash;
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
