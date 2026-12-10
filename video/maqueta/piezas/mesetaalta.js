// Pieza «mesetaalta» (ficha: mesetaalta.json; reglas: scripts/maqueta_tipos/mesetaalta.py): una altiplanicie genérica casi
// plana, fría y abierta, cuyo borde cae a un barranco hondo con un río abajo. Sin lugar real ni paraje con nombre.
// Centrada en `lugar` y orientada por `rumbo` (u: hacia el barranco; v: a su izquierda, a lo largo del borde). METROS × tamano.
// - EL TERRENO (la misma cuenta que mesetaalta.py → Geo): la meseta con ondas de pocos metros, pasto bajo y suelo rocoso
//   (manchas de roca clara entre el pasto); el BORDE, la caída empinada (no vertical, sin cota) al BARRANCO, su fondo de
//   grava con bloques y el RÍO; del otro lado la meseta sigue, un poco más baja.
// - SOBRE LA MESETA: afloramientos de roca clara genérica (bloques medio enterrados) y piedras sueltas; manchones de
//   pino y junípero (nunca en el borde); PARCELAS de papa, habas y trigo (surcos), con su CERCO DE PIEDRA y agaves encima;
//   la CARRETERA (un firme de tono neutro, sin pintura) con carros que pasan; casas chicas de adobe o madera con techo de
//   teja, paja, tejamanil o lámina y un CORRAL de postes afuera.
// - CON VIDA (seek puro): un rebaño de ovejas que pasta y se mueve despacio, con su pastora a pie; carros por la carretera;
//   el agua del río que corre (destellos); humo de algunas casas; nubes altas que pasan (nunca bajas ni lluvia).
// - DE NOCHE (ES.noche): ventanas y faros encendidos.
// Publica MAQ.MESETA = {geo, constantes, piezas: {id: {G, W2, M, ux, uy}}}. Sin colores escritos; sin texto.
(function (MAQ) {
  const HF = 6, WF = 16, UA = -650, VA = -560, VB = 560, FD = 260, AX = [-250, 140], TAU = 2 * Math.PI;
  const lisoF = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const fase = (s) => ((s * 0.6180339887) % 1) * TAU;
  // la cuenta del terreno (espejo de mesetaalta.py → Geo)
  const geo = (P, ph) => {
    const HP = HF + P, WT = WF + 0.8 * P + 40, UB = 200 + 2 * WT + 260;
    const ue = (v) => 200 + 24 * Math.sin(v / 170 + ph) + 9 * Math.sin(v / 63 + 2 * ph);
    const uc = (v) => ue(v) + WT;
    const ur = (v) => -70 + 28 * Math.sin(v / 230 + ph);
    const top = (u, v) => HP + 4 * Math.sin(u / 140 + ph) * Math.sin(v / 190 + 0.7 * ph) + 2.5 * Math.sin((u + v) / 90 + 2 * ph) - 0.1 * P * lisoF(-1, 1, u - uc(v));
    const floor = (v) => HF + 1.5 * Math.sin(v / 80 + ph);
    const xc = (u, v) => Math.min(1, Math.max(0, (Math.abs(u - uc(v)) - WF) / (WT - WF)));
    const corte = (u, v) => { const x = xc(u, v); return Math.min(1, Math.max(0, Math.pow(x, 1.5) + 0.035 * Math.sin(6 * Math.PI * x) * 4 * x * (1 - x))); };
    const fade = (u, v) => lisoF(UA - FD, UA, u) * lisoF(UB + FD, UB, u) * lisoF(VA - FD, VA, v) * lisoF(VB + FD, VB, v);
    const alto = (u, v) => { const fl = floor(v); return fade(u, v) * (fl + (top(u, v) - fl) * corte(u, v)); };
    const vis = (u, v) => Math.max(0, alto(u, v) - 0.6);
    const hroad = (v) => vis(ur(v), v) + 0.12;
    return { P, HP, WT, UB, ue, uc, ur, top, floor, xc, corte, fade, alto, vis, hroad };
  };
  MAQ.MESETA = { geo, HF, WF, UA, VA, VB, FD, AX, piezas: {} };

  MAQ.PIEZAS.mesetaalta = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      const liso = lisoF, C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      const neg = (d) => [-d[0], -d[1], -d[2]], UP = [0, 1, 0];
      const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      // ---- los tonos (todos del estilo)
      const cPasto = tonos.campo.clone().lerp(C("tierra_alta", "costa"), 0.22);
      const cPasto2 = tonos.campo2.clone().lerp(C("tierra_alta", "costa"), 0.3);
      const cTierra = C("tierra_media").lerp(tonos.arena, 0.35).multiplyScalar(oscuro ? 0.95 : 0.85);
      const cRoca = tonos.muro.clone().lerp(tonos.pavimento, 0.35).lerp(tonos.asfalto, 0.18).multiplyScalar(oscuro ? 1.05 : dia ? 0.8 : 0.88);
      const cRoca2 = cRoca.clone().lerp(tonos.asfalto, 0.3).multiplyScalar(0.88);
      const cPared = cRoca.clone().lerp(C("tierra_media"), 0.35).lerp(tonos.asfalto, 0.15).multiplyScalar(oscuro ? 0.85 : 0.62);
      const cGrava = tonos.arena.clone().lerp(tonos.asfalto, 0.3).lerp(cRoca, 0.2);
      const cAgua = tonos.agua.clone().lerp(C("costa", "secundario"), 0.12);
      const cBrilloAgua = C("costa", "secundario").lerp(C("luz", "luces"), 0.3);
      const cPino = tonos.verde.clone().lerp(tonos.campo2, 0.3).multiplyScalar(dia ? 0.55 : oscuro ? 1.0 : 0.72);
      const cJuni = tonos.verde.clone().lerp(C("costa", "secundario"), 0.12).multiplyScalar(dia ? 0.5 : oscuro ? 0.95 : 0.66);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
      const cPiedra = cRoca.clone().lerp(C("tierra_media"), 0.15).multiplyScalar(0.86);
      const cAgave = tonos.verde.clone().lerp(C("costa", "secundario"), 0.35).multiplyScalar(dia ? 0.75 : oscuro ? 1.15 : 0.9);
      const cSurco = C("tierra_media").lerp(tonos.asfalto, 0.25).multiplyScalar(oscuro ? 0.9 : 0.68);
      const cPapa = tonos.verde.clone().lerp(tonos.campo2, 0.25).multiplyScalar(oscuro ? 1.2 : 0.85);
      const cHaba = tonos.bien.clone().lerp(tonos.verde, 0.6).multiplyScalar(oscuro ? 1.0 : 0.82);
      const cTrigo = C("tierra_alta", "costa").lerp(tonos.medio, 0.2).multiplyScalar(oscuro ? 0.85 : 0.98);
      const cAdobe = tonos.muro.clone().lerp(C("tierra_media"), 0.42).lerp(tonos.arena, 0.15);
      const cMadera = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.55) : tonos.linea.clone().lerp(tonos.techo, 0.45);
      const cTeja = tonos.mal.clone().lerp(C("tierra_media"), 0.5).multiplyScalar(oscuro ? 0.9 : 0.85);
      const cPaja = C("tierra_alta", "costa").lerp(tonos.arena, 0.4).multiplyScalar(oscuro ? 0.85 : 0.88);
      const cTejaman = cMadera.clone().lerp(tonos.arena, 0.35);
      const cLamina = tonos.pavimento.clone().lerp(tonos.muro, 0.25).lerp(C("costa"), 0.12).multiplyScalar(oscuro ? 1.15 : 1.0);
      const cFirme = tonos.asfalto.clone().lerp(tonos.arena, 0.42).lerp(C("tierra_media"), 0.12).multiplyScalar(oscuro ? 1.0 : 0.92);
      const cHombro = cFirme.clone().lerp(cTierra, 0.5);
      const cHueco = tonos.suelo.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.22);
      const cLuz = C("luces", "acento"), cHumo = tonos.muro.clone().lerp(C("costa"), 0.5);
      const cNube = tonos.muro.clone().lerp(C("costa", "secundario"), 0.6).lerp(C("luz", "costa"), 0.4);
      const cLana = tonos.muro.clone().lerp(C("costa", "secundario"), 0.55).lerp(C("luz", "costa"), 0.25).multiplyScalar(oscuro ? 1.0 : 1.05);
      const cCara = tonos.linea.clone().lerp(C("tierra_media"), 0.3).multiplyScalar(oscuro ? 1.4 : 0.7);

      // ---- caras con la luz horneada (de aldeabarranca: 4 puntos; ref = afuera; sin ref, arriba)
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
      const cono = (acc, P, r, h, seg, col) => {
        const T = [P[0], P[1] + h, P[2]];
        for (let i = 0; i < seg; i++) {
          const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg, am = (a0 + a1) / 2;
          cara(acc, [[P[0] + r * Math.cos(a0), P[1], P[2] + r * Math.sin(a0)], [P[0] + r * Math.cos(a1), P[1], P[2] + r * Math.sin(a1)], T, T],
            col, [Math.cos(am), r / h, Math.sin(am)]);
        }
      };
      const gema = (acc, P, rx, ry, rz, rot, col) => {
        const cr = Math.cos(rot), sr = Math.sin(rot), c = new THREE.Color();
        for (let i = 0; i < oct.length; i += 9) {
          const v = [];
          for (let j = 0; j < 9; j += 3) { const x = oct[i + j] * rx, y = oct[i + j + 1] * ry, z = oct[i + j + 2] * rz; v.push([P[0] + x * cr - z * sr, P[1] + y, P[2] + x * sr + z * cr]); }
          const e1 = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; c.copy(col).multiplyScalar(sombra(nx / n, Math.abs(ny / n), nz / n));
          const q = acc.pos.length / 3;
          for (const w of v) { acc.pos.push(w[0], w[1], w[2]); acc.col.push(c.r, c.g, c.b); }
          acc.idx.push(q, q + 1, q + 2);
        }
      };
      const lamina = (acc, P, Cc) => {
        const R = P.length, Cn = P[0].length, q0 = acc.pos.length / 3;
        for (let i = 0; i < R; i++) for (let j = 0; j < Cn; j++) {
          const a = P[Math.max(0, i - 1)][j], b = P[Math.min(R - 1, i + 1)][j], c = P[i][Math.max(0, j - 1)], d = P[i][Math.min(Cn - 1, j + 1)];
          const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const l = sombra(nx / n, ny / n, nz / n), col = Cc[i][j];
          acc.pos.push(...P[i][j]); acc.col.push(col.r * l, col.g * l, col.b * l);
        }
        for (let i = 0; i + 1 < R; i++) for (let j = 0; j + 1 < Cn; j++) {
          const a = q0 + i * Cn + j, b = a + 1, c = a + Cn, d = c + 1;
          acc.idx.push(a, c, b, b, c, d);
        }
      };
      const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K, ph = fase(p.semilla), G = geo(clamp(p.profundidad_barranco, 60, 400), ph);
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.suelo(x, y) + h * M, -y]; };
        const Eg = (u, v, lev) => E(u, v, G.vis(u, v) + lev);
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const mats = [];
        const poner = (acc, op, orden) => { const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        const nueva = () => malla.nueva();
        const cerca = (u, v) => u > G.ue(v) - 55 && u < G.uc(v) + G.WT + 50;          // el borde y el barranco (nada se pone ahí)

        // ================= las parcelas (rectángulos locales [u0, u1, v0, v1, clase]) y la aldea: lo que reserva suelo
        const PARC = [[-560, -460, -420, -300, 0], [-440, -350, -470, -360, 2], [-560, -470, -250, -150, 1], [-20, 80, -440, -340, 2],
          [-10, 90, 230, 330, 0], [-420, -340, 330, 450, 1], [-560, -480, 40, 150, 2], [10, 95, 380, 470, 1]].slice(0, clamp(p.parcelas | 0, 0, 8));
        const enParc = (u, v, m) => PARC.some(([u0, u1, v0, v1]) => u > u0 - m && u < u1 + m && v > v0 - m && v < v1 + m);
        const enRoad = (u, v, m) => Math.abs(u - G.ur(v)) < m;
        const enAldea = (u, v, m) => Math.hypot(u - AX[0], v - AX[1]) < m;

        // ================= el terreno: filas en u (densas en el barranco), columnas en v
        const filas = [];
        const uD0 = 200 - 60, uD1 = 200 + 2 * G.WT + 60;
        for (let u = UA - FD - 20; u < uD0; u += 14) filas.push(u);
        for (let u = uD0; u < uD1; u += 5) filas.push(u);
        for (let u = uD1; u <= G.UB + FD + 20; u += 14) filas.push(u);
        const Pt = [], Ct = [];
        for (const u of filas) {
          const fila = [], filc = [];
          for (let v = VA - FD - 20; v <= VB + FD + 20; v += 11) {
            const h = G.alto(u, v), xx = G.xc(u, v), n1 = ruido(u, v, 80, 11), n2 = ruido(u, v, 13, 12), n3 = ruido(u, v, 30, 14);
            fila.push(E(u, v, h - 0.6));
            const sl = Math.abs(G.alto(u + 2.5, v) - G.alto(u - 2.5, v)) / 5;
            let c = cPasto.clone().lerp(cPasto2, 0.55 * n1).lerp(cTierra, 0.12 * n2);
            c.lerp(cRoca, 0.32 * liso(0.66, 0.85, n3) * (0.5 + 0.5 * ruido(u, v, 4, 16)));                      // el suelo rocoso: roca entre el pasto
            if (enAldea(u, v, 120)) c.lerp(cTierra, 0.3 * (1 - liso(60, 120, Math.hypot(u - AX[0], v - AX[1]))));
            if (xx < 1) {
              const pared = cPared.clone().lerp(cRoca2, 0.5 * n2).lerp(cRoca, 0.3 * liso(0.4, 0.8, ruido(u * 0.6, h * 3, 9, 15)));
              c.lerp(pared, liso(0.35, 0.9, sl));
              if (xx < 0.12) c = cGrava.clone().lerp(cRoca2, 0.35 * n2);                          // el fondo de grava
              else if (xx < 0.3) c.lerp(cGrava, 0.6 * (1 - liso(0.12, 0.3, xx)));
            }
            filc.push(c.multiplyScalar(0.94 + 0.1 * n2));
          }
          Pt.push(fila); Ct.push(filc);
        }
        const tierra = nueva(); lamina(tierra, Pt, Ct);

        const solido = nueva(), veg = nueva(), cultivo = nueva(), suelos = nueva(), muros = nueva(), techos = nueva(), huecos = nueva(), focos = nueva(), agua = nueva();
        const brillos = [], humos = [];

        // ================= el río: una franja de agua por el fondo
        {
          const P = [], Cc = [];
          for (let v = VA - FD * 0.85; v <= VB + FD * 0.85; v += 8) {
            const w = 8.5 + 2.2 * Math.sin(v / 47 + ph), u0 = G.uc(v), f = [], fc = [];
            for (const d of [-1, -0.5, 0, 0.5, 1]) { f.push(E(u0 + d * w, v, G.vis(u0, v) + 0.55)); fc.push(cAgua.clone().multiplyScalar(Math.abs(d) === 1 ? 0.9 : 1)); }
            P.push(f); Cc.push(fc);
          }
          lamina(agua, P, Cc);
        }
        // bloques y piedras en el fondo y al pie de las paredes; peñas en la pared
        for (let k = 0; k < 260; k++) {
          const v = VA - 120 + (VB - VA + 240) * hz(k, 20), sg = hz(k, 21) < 0.5 ? -1 : 1, d = WF * 0.6 + (G.WT * 0.35) * Math.pow(hz(k, 22), 1.6);
          const u = G.uc(v) + sg * d;
          if (Math.abs(u - G.uc(v)) < 11) continue;
          const rr = k % 7 === 0 ? 2.5 + 3 * hz(k, 23) : 0.6 + 1.4 * hz(k, 23);
          gema(solido, Eg(u, v, rr * 0.2), rr * 1.3 * M, rr * 0.7 * M, rr * M, TAU * hz(k, 24), (k % 3 ? cRoca2 : cPared).clone().multiplyScalar(0.8 + 0.35 * hz(k, 25)));
        }
        for (let k = 0; k < 140; k++) {
          const v = VA + (VB - VA) * hz(k, 26), sg = hz(k, 27) < 0.5 ? -1 : 1, x = 0.45 + 0.5 * hz(k, 28);
          const u = G.uc(v) + sg * (WF + x * (G.WT - WF)), rr = 2 + 4.5 * hz(k, 29);
          gema(solido, Eg(u, v, rr * 0.1), rr * 1.5 * M, rr * 0.8 * M, rr * 1.2 * M, TAU * hz(k, 30), cRoca.clone().lerp(cPared, 0.4 * hz(k, 31)).multiplyScalar(0.8 + 0.3 * hz(k, 32)));
        }

        // ================= los afloramientos de roca clara sobre la meseta y las piedras sueltas
        const AFL = [];
        const NA = clamp(p.afloramientos | 0, 0, 40);
        for (let k = 0; k < 400 && AFL.length < NA; k++) {
          const u = k === 0 ? 60 : UA + 40 + (G.UB - UA - 80) * hz(k, 40), v = k === 0 ? -40 : VA + 40 + (VB - VA - 80) * hz(k, 41);
          if (cerca(u, v) || enRoad(u, v, 26) || enAldea(u, v, 110) || enParc(u, v, 14)) continue;
          AFL.push([u, v]);
          const n = 5 + Math.floor(8 * hz(k, 42)), ang = TAU * hz(k, 43);
          for (let j = 0; j < n; j++) {
            const a = ang + (hz(k * 31 + j, 44) - 0.5) * 1.2, d = 14 * (hz(k * 31 + j, 45) - 0.5) * 1.6, o = 5 * (hz(k * 31 + j, 46) - 0.5);
            const uu = u + Math.cos(ang) * d - Math.sin(ang) * o, vv = v + Math.sin(ang) * d + Math.cos(ang) * o, rr = 0.8 + 2.4 * hz(k * 31 + j, 47);
            gema(solido, Eg(uu, vv, rr * 0.18), rr * 1.4 * M, rr * 0.75 * M, rr * M, a, cRoca.clone().multiplyScalar(0.84 + 0.3 * hz(k * 31 + j, 48)));
          }
        }
        for (let k = 0; k < 700; k++) {
          const u = UA + (G.UB - UA) * hz(k, 50), v = VA + (VB - VA) * hz(k, 51);
          if ((u > G.ue(v) - 8 && u < G.uc(v) + G.WT + 8) || enRoad(u, v, 7) || enParc(u, v, 2) || enAldea(u, v, 60)) continue;
          if (ruido(u, v, 30, 14) < 0.5 && hz(k, 52) < 0.6) continue;
          const rr = 0.25 + 0.6 * hz(k, 53);
          gema(solido, Eg(u, v, rr * 0.15), rr * 1.3 * M, rr * 0.6 * M, rr * M, TAU * hz(k, 54), cRoca.clone().multiplyScalar(0.8 + 0.35 * hz(k, 55)));
        }

        // ================= los manchones de pino y junípero (nunca en el borde)
        const pino = (P, al, k) => {
          tubo(veg, [P[0], P[1] - 0.4 * M, P[2]], [P[0], P[1] + al * 0.35 * M, P[2]], 0.035 * al * M, 5, cTronco);
          for (let j = 0; j < 3; j++) cono(veg, [P[0], P[1] + al * (0.22 + 0.22 * j) * M, P[2]], al * (0.27 - 0.06 * j) * M, al * (0.42 - 0.06 * j) * M, 7,
            cPino.clone().multiplyScalar(0.86 + 0.22 * hz(k, 60 + j)));
        };
        const junipero = (P, al, k) => {
          tubo(veg, [P[0], P[1] - 0.2 * M, P[2]], [P[0], P[1] + al * 0.3 * M, P[2]], 0.05 * al * M, 5, cTronco);
          for (let j = 0; j < 3; j++) { const a = TAU * hz(k, 63 + j), rr = j ? al * 0.16 : 0;
            gema(veg, [P[0] + Math.cos(a) * rr * M, P[1] + al * (0.55 + 0.12 * j) * M, P[2] + Math.sin(a) * rr * M], al * 0.34 * M, al * 0.36 * M, al * 0.32 * M, a,
              cJuni.clone().multiplyScalar(0.84 + 0.26 * hz(k, 66 + j))); }
        };
        const NT = clamp(p.arboles | 0, 0, 400);
        let nT = 0;
        for (let g = 0; g < 200 && nT < NT; g++) {
          const lejos = hz(g, 70) < 0.25;
          const cu = lejos ? G.uc(0) + G.WT + 80 + (G.UB - G.uc(0) - G.WT - 80) * hz(g, 71) : UA + 30 + (200 - 90 - UA) * hz(g, 71), cv = VA + 30 + (VB - VA - 60) * hz(g, 72);
          if (enRoad(cu, cv, 30) || enAldea(cu, cv, 70) || enParc(cu, cv, 20)) continue;
          const n = 4 + Math.floor(12 * hz(g, 73)), R = 10 + 22 * hz(g, 74);
          for (let j = 0; j < n && nT < NT; j++) {
            const k = g * 41 + j, a = TAU * hz(k, 75), d = R * Math.sqrt(hz(k, 76)), u = cu + Math.cos(a) * d, v = cv + Math.sin(a) * d;
            if (u > G.ue(v) - 60 && u < G.uc(v) + G.WT + 60) continue;
            if (enRoad(u, v, 12) || enParc(u, v, 4) || enAldea(u, v, 45)) continue;
            const P = Eg(u, v, 0);
            if (hz(k, 77) < 0.6) pino(P, 8 + 8 * hz(k, 78), k); else junipero(P, 3 + 3.5 * hz(k, 78), k);
            nT++;
          }
        }

        // ================= las parcelas: surcos, y su cerco de piedra con agaves encima
        const agave = (P, s, k) => {
          for (let j = 0; j < 9; j++) {
            const a = TAU * (j / 9 + hz(k, 80)), inc = 0.55 + 0.35 * hz(k * 9 + j, 81), L = s * (0.8 + 0.4 * hz(k * 9 + j, 82)) * M;
            const ca = Math.cos(a), sa = Math.sin(a), w = 0.09 * s * M;
            const T = [P[0] + ca * L * Math.cos(inc), P[1] + L * Math.sin(inc), P[2] + sa * L * Math.cos(inc)];
            const A = [P[0] - sa * w, P[1], P[2] + ca * w], B = [P[0] + sa * w, P[1], P[2] - ca * w];
            cara(veg, [A, B, T, T], cAgave.clone().multiplyScalar(0.85 + 0.25 * hz(k * 9 + j, 83)), [ca, 0.5, sa]);
            cara(veg, [B, A, T, T], cAgave.clone().multiplyScalar(0.7), [-ca, 0.5, -sa]);
          }
        };
        const muroPiedra = (pts, k0) => {                            // un cerco de piedra seca: tramos de ~2.6 m de alto y tono que varían
          for (let i = 0; i + 1 < pts.length; i++) {
            const [a, b] = [pts[i], pts[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 2.6));
            const tu = (b[0] - a[0]) / L, tv = (b[1] - a[1]) / L, nu = -tv, nv = tu;
            for (let q = 0; q < n; q++) {
              const k = k0 * 997 + i * 131 + q, s0 = L * q / n, s1 = L * (q + 1) / n - 0.05, hh = 0.85 + 0.35 * hz(k, 85), w = 0.35 + 0.08 * hz(k, 86);
              const at = (s, o, y) => { const u = a[0] + tu * s + nu * o, v = a[1] + tv * s + nv * o; return E(u, v, G.vis(u, v) + y); };
              const cc = cPiedra.clone().multiplyScalar(0.8 + 0.3 * hz(k, 87));
              const ref = (sg) => { const [x, y] = [(ux * nu - uy * nv) * sg, (uy * nu + ux * nv) * sg]; return [x, 0, -y]; };
              cara(muros, [at(s0, w, -0.2), at(s1, w, -0.2), at(s1, w * 0.75, hh), at(s0, w * 0.75, hh)], cc, ref(1));
              cara(muros, [at(s0, -w, -0.2), at(s1, -w, -0.2), at(s1, -w * 0.75, hh), at(s0, -w * 0.75, hh)], cc.clone().multiplyScalar(0.92), ref(-1));
              cara(muros, [at(s0, w * 0.75, hh), at(s1, w * 0.75, hh), at(s1, -w * 0.75, hh), at(s0, -w * 0.75, hh)], cc.clone().multiplyScalar(1.05), null);
              const tt = [tu * ux - tv * uy, 0, -(tu * uy + tv * ux)];
              cara(muros, [at(s1, -w, -0.2), at(s1, w, -0.2), at(s1, w * 0.75, hh), at(s1, -w * 0.75, hh)], cc.clone().multiplyScalar(0.85), tt);
              cara(muros, [at(s0, -w, -0.2), at(s0, w, -0.2), at(s0, w * 0.75, hh), at(s0, -w * 0.75, hh)], cc.clone().multiplyScalar(0.85), neg(tt));
              if (hz(k, 88) < 0.5) gema(muros, at((s0 + s1) / 2 + 0.6 * (hz(k, 89) - 0.5), 0, hh + 0.12), 0.35 * M, 0.2 * M, 0.28 * M, TAU * hz(k, 90), cc);
              if (hz(k, 91) < 0.17) agave(at((s0 + s1) / 2, 0, hh), 0.9 + 0.5 * hz(k, 92), k);
            }
          }
        };
        PARC.forEach(([u0, u1, v0, v1, cl], ip) => {
          const ccol = [cPapa, cHaba, cTrigo][cl], paso = [1.6, 1.8, 0.9][cl], alto = [0.45, 0.9, 0.7][cl];
          // el suelo labrado
          {
            const P = [], Cc = [];
            for (let u = u0; u <= u1 + 1e-6; u += (u1 - u0) / 12) {
              const f = [], fc = [];
              for (let v = v0; v <= v1 + 1e-6; v += (v1 - v0) / 12) { f.push(Eg(u, v, 0.05)); fc.push((cl === 2 ? cTrigo.clone().lerp(cSurco, 0.35) : cSurco).clone().multiplyScalar(0.9 + 0.15 * ruido(u, v, 12, 93))); }
              P.push(f); Cc.push(fc);
            }
            lamina(suelos, P, Cc);
          }
          // los surcos con su siembra: un prisma bajo por surco, a lo largo de v
          for (let u = u0 + 2.5; u < u1 - 2.5; u += paso) {
            const k = ip * 1000 + Math.round(u * 3), P = [], Cc = [];
            const ws = cl === 2 ? paso * 0.5 : paso * 0.32;
            for (let v = v0 + 2.5; v <= v1 - 2.5 + 1e-6; v += (v1 - v0 - 5) / 10) {
              const h = alto * (0.8 + 0.3 * ruido(u, v, 9, 94)), cc = ccol.clone().multiplyScalar(0.82 + 0.3 * ruido(u, v, 6, 95));
              P.push([Eg(u - ws, v, 0.05), Eg(u, v, h), Eg(u + ws, v, 0.05)]); Cc.push([cc.clone().multiplyScalar(0.85), cc, cc.clone().multiplyScalar(0.85)]);
            }
            lamina(cultivo, P, Cc);
            if (cl === 1 && hz(k, 96) < 0.9) for (let v = v0 + 4; v < v1 - 4; v += 2.4) gema(cultivo, Eg(u, v, alto * 0.9), 0.45 * M, 0.35 * M, 0.45 * M, TAU * hz(k + Math.round(v), 97), cHaba.clone().multiplyScalar(0.8 + 0.3 * hz(k + Math.round(v), 98)));
          }
          // el cerco, con la entrada abierta a la mitad del lado que da a la carretera
          const ent = (v0 + v1) / 2, lado = Math.abs(u1 - G.ur(ent)) < Math.abs(u0 - G.ur(ent)) ? u1 : u0;
          const otro = lado === u1 ? u0 : u1;
          muroPiedra([[lado, ent + 3], [lado, v1], [otro, v1], [otro, v0], [lado, v0], [lado, ent - 3]], ip + 1);
        });

        // ================= la carretera: un firme neutro sin pintura, con orillas de tierra
        const RV = [];
        for (let v = VA - FD * 0.5; v <= VB + FD * 0.5 + 1e-6; v += 6) RV.push(v);
        const dirRoad = (v) => { const d = G.ur(v + 1) - G.ur(v - 1); const L = Math.hypot(d, 2); return [d / L, 2 / L]; };
        const tira = (acc, t0, t1, col, lev, k) => {
          const P = [], Cc = [];
          for (const v of RV) {
            const [du, dv] = dirRoad(v), nu = dv, nv = -du, f = [], fc = [];
            for (let j = 0; j <= 4; j++) { const tt = t0 + (t1 - t0) * j / 4, uu = G.ur(v) + nu * tt, vv = v + nv * tt;
              f.push(E(uu, vv, G.hroad(v) + lev)); fc.push(col.clone().multiplyScalar(0.9 + 0.14 * ruido(uu, vv, 5, k) - (j === 2 ? 0.04 * ruido(v, 0, 3, k + 1) : 0))); }
            P.push(f); Cc.push(fc);
          }
          lamina(acc, P, Cc);
        };
        tira(suelos, -5.2, 5.2, cHombro, -0.04, 100);
        tira(suelos, -3.4, 3.4, cFirme, 0.03, 102);

        // ================= la aldea chica: casas de adobe o madera con su corral
        const NC = clamp(p.casas | 0, 0, 16), casas = [];
        for (let k = 0; k < 300 && casas.length < NC; k++) {
          const a = TAU * hz(k, 110), d = 14 + 85 * Math.sqrt(hz(k, 111)), u = AX[0] + Math.cos(a) * d, v = AX[1] + Math.sin(a) * d;
          if (enRoad(u, v, 22) || enParc(u, v, 10) || casas.some((c) => Math.hypot(c.u - u, c.v - v) < 21)) continue;
          casas.push({ u, v, ang: TAU * hz(k, 112), k });
        }
        const marco = (cu, cv, ang) => {
          const a = ang + r, ax = Math.cos(a), ay = Math.sin(a), [cx, cy] = W2(cu, cv), y0 = ctx.suelo(cx, cy) + G.vis(cu, cv) * M;
          const F = (s, t, y) => [cx + (ax * s - ay * t) * M, y0 + y * M, -(cy + (ay * s + ax * t) * M)];
          return { F, S: [ax, 0, -ay], T: [-ay, 0, -ax] };
        };
        const caja = (acc, B, s0, s1, t0, t1, y0, y1, col, sinTapa) => {
          const F = B.F;
          if (!sinTapa) cara(acc, [F(s0, t0, y1), F(s1, t0, y1), F(s1, t1, y1), F(s0, t1, y1)], col, UP);
          cara(acc, [F(s1, t0, y0), F(s1, t1, y0), F(s1, t1, y1), F(s1, t0, y1)], col, B.S);
          cara(acc, [F(s0, t0, y0), F(s0, t1, y0), F(s0, t1, y1), F(s0, t0, y1)], col, neg(B.S));
          cara(acc, [F(s0, t1, y0), F(s1, t1, y0), F(s1, t1, y1), F(s0, t1, y1)], col, B.T);
          cara(acc, [F(s0, t0, y0), F(s1, t0, y0), F(s1, t0, y1), F(s0, t0, y1)], col, neg(B.T));
        };
        const vano = (B, tf, lado, s0, s1, y0, y1, prendido) => {
          const F = B.F, t = tf + lado * 0.04, ref = lado > 0 ? B.T : neg(B.T);
          cara(prendido ? focos : huecos, [F(s0, t, y0), F(s1, t, y0), F(s1, t, y1), F(s0, t, y1)], prendido ? cLuz : cHueco, ref);
          cara(muros, [F(s0 - 0.08, t, y1), F(s1 + 0.08, t, y1), F(s1 + 0.08, t, y1 + 0.1), F(s0 - 0.08, t, y1 + 0.1)], cMadera, ref);   // el dintel
          if (prendido) brillos.push([...F((s0 + s1) / 2, tf + lado * 0.5, (y0 + y1) / 2), 1]);
        };
        const techoDos = (B, L, Wd, H, ov, col, tipo) => {               // a dos aguas, cumbrera a lo largo de s
          const rise = Wd * (tipo === 1 ? 0.75 : 0.42), yR = H + rise, th = tipo === 1 ? 0.28 : 0.07;
          const n = Math.max(6, Math.round((2 * L + 2 * ov) / (tipo === 0 ? 0.35 : tipo === 2 ? 0.25 : 0.6)));
          for (const sg of [1, -1]) {
            for (let i = 0; i < n; i++) {
              const a = -L - ov + (2 * L + 2 * ov) * i / n, b = -L - ov + (2 * L + 2 * ov) * (i + 1) / n;
              const cc = col.clone().multiplyScalar((sg > 0 ? 1 : 0.92) * (tipo === 1 ? 0.92 + 0.12 * hz(i, 113) : i % 2 ? 0.86 : 1.02));
              cara(techos, [B.F(a, sg * (Wd + ov), H - ov * rise / Wd + th), B.F(b, sg * (Wd + ov), H - ov * rise / Wd + th), B.F(b, 0, yR + th), B.F(a, 0, yR + th)], cc, null);
            }
            cara(techos, [B.F(-L - ov, sg * (Wd + ov), H - ov * rise / Wd), B.F(L + ov, sg * (Wd + ov), H - ov * rise / Wd), B.F(L + ov, sg * (Wd + ov), H - ov * rise / Wd + th), B.F(-L - ov, sg * (Wd + ov), H - ov * rise / Wd + th)], col.clone().multiplyScalar(0.7), sg > 0 ? B.T : neg(B.T));
          }
          caja(techos, B, -L - ov, L + ov, -0.14, 0.14, yR + th - 0.02, yR + th + 0.12, col.clone().multiplyScalar(0.8));
          return yR;
        };
        const lamTecho = (B, s0, s1, t0, t1, yA, yB, col) => {
          const F = B.F, n = Math.max(4, Math.min(16, Math.round((s1 - s0) / 0.55)));
          for (let i = 0; i < n; i++) {
            const a = s0 + (s1 - s0) * i / n, b = s0 + (s1 - s0) * (i + 1) / n;
            cara(techos, [F(a, t0, yB + 0.06), F(b, t0, yB + 0.06), F(b, t1, yA + 0.06), F(a, t1, yA + 0.06)], col.clone().multiplyScalar(i % 2 ? 0.86 : 1.02), null);
          }
          cara(techos, [F(s0, t0, yB), F(s1, t0, yB), F(s1, t1, yA), F(s0, t1, yA)], col.clone().multiplyScalar(0.42), [0, -1, 0]);
        };
        const corrales = [];
        for (const c of casas) {
          const k = c.k, B = marco(c.u, c.v, c.ang), L = 2.6 + 1.2 * hz(k, 120), Wd = 2.0 + 0.7 * hz(k, 121), H = 2.3 + 0.3 * hz(k, 122);
          const madera = hz(k, 123) < 0.3, tipo = Math.floor(4 * hz(k, 124));          // 0 teja · 1 paja · 2 tejamanil · 3 lámina
          const cm = (madera ? cMadera.clone().lerp(cTejaman, 0.3) : cAdobe).clone().multiplyScalar(0.9 + 0.15 * hz(k, 125));
          caja(muros, B, -L - 0.12, L + 0.12, -Wd - 0.12, Wd + 0.12, -0.3, 0.4, cPiedra.clone().multiplyScalar(0.9));   // el cimiento de piedra
          caja(muros, B, -L, L, -Wd, Wd, 0.4, H, cm, true);
          if (madera) for (let s = -L + 0.3; s < L; s += 0.3) for (const sg of [1, -1]) cara(muros, [B.F(s, sg * (Wd + 0.01), 0.4), B.F(s + 0.04, sg * (Wd + 0.01), 0.4), B.F(s + 0.04, sg * (Wd + 0.01), H), B.F(s, sg * (Wd + 0.01), H)], cm.clone().multiplyScalar(0.72), sg > 0 ? B.T : neg(B.T));
          else for (let y = 0.8; y < H; y += 0.42) for (const sg of [1, -1]) cara(muros, [B.F(-L, sg * (Wd + 0.01), y), B.F(L, sg * (Wd + 0.01), y), B.F(L, sg * (Wd + 0.01), y + 0.03), B.F(-L, sg * (Wd + 0.01), y + 0.03)], cm.clone().multiplyScalar(0.84), sg > 0 ? B.T : neg(B.T));
          const on = noche && hz(k, 126) < 0.7;
          vano(B, Wd, 1, -0.45, 0.45, 0.4, 2.0, false);
          vano(B, Wd, 1, L * 0.45 - 0.4, L * 0.45 + 0.4, 1.15, 1.75, on);
          vano(B, -Wd, -1, -0.35, 0.35, 1.2, 1.7, noche && hz(k, 127) < 0.3);
          if (tipo === 3) {
            for (const ss of [-L, L]) cara(muros, [B.F(ss, -Wd, H), B.F(ss, Wd, H), B.F(ss, Wd, H + 0.5), B.F(ss, -Wd, H)], cm, ss > 0 ? B.S : neg(B.S));
            cara(muros, [B.F(-L, Wd, H), B.F(L, Wd, H), B.F(L, Wd, H + 0.5), B.F(-L, Wd, H + 0.5)], cm, B.T);
            lamTecho(B, -L - 0.4, L + 0.4, -Wd - 0.5, Wd + 0.5, H + 0.6, H - 0.05, cLamina.clone().multiplyScalar(0.92 + 0.12 * hz(k, 128)));
          } else {
            const col = [cTeja, cPaja, cTejaman][tipo].clone().multiplyScalar(0.92 + 0.12 * hz(k, 128));
            const yR = H + Wd * (tipo === 1 ? 0.75 : 0.42);
            for (const ss of [-L, L]) cara(muros, [B.F(ss, -Wd, H), B.F(ss, Wd, H), B.F(ss, 0, yR), B.F(ss, 0, yR)], cm, ss > 0 ? B.S : neg(B.S));
            techoDos(B, L, Wd, H, tipo === 1 ? 0.65 : 0.45, col, tipo);
          }
          if (hz(k, 129) < 0.5) humos.push({ P: B.F(-L * 0.5, 0, H + Wd * 0.6), f: hz(k, 130) });
          // el corral de postes y dos travesaños, a un costado
          const cs = hz(k, 131) < 0.5 ? 1 : -1, s0 = cs * (L + 1.5), s1 = cs * (L + 1.5 + 6 + 3 * hz(k, 132)), t0 = -3.5 - 1.5 * hz(k, 133), t1 = 3 + 1.5 * hz(k, 134);
          const esq = [[s0, t0], [s1, t0], [s1, t1], [s0, t1]];
          for (let e = 0; e < 4; e++) {
            const [a0, b0] = esq[e], [a1, b1] = esq[(e + 1) % 4], Le = Math.hypot(a1 - a0, b1 - b0), n = Math.max(2, Math.round(Le / 1.6));
            for (let q = 0; q < n; q++) { const s = a0 + (a1 - a0) * q / n, t = b0 + (b1 - b0) * q / n; caja(solido, B, s - 0.06, s + 0.06, t - 0.06, t + 0.06, -0.1, 1.15 + 0.12 * hz(k + q, 135), cMadera); }
            const nr = [(b1 - b0) / Le, -(a1 - a0) / Le], ref = [B.S[0] * nr[0] + B.T[0] * nr[1], 0, B.S[2] * nr[0] + B.T[2] * nr[1]];
            if (e !== 3) for (const y of [0.45, 0.95]) cara(solido, [B.F(a0, b0, y), B.F(a1, b1, y), B.F(a1, b1, y + 0.08), B.F(a0, b0, y + 0.08)], cMadera.clone().multiplyScalar(0.9), ref);
          }
          corrales.push({ B, s0, s1, t0, t1 });
          // leña junto a la casa
          if (hz(k, 136) < 0.5) for (let q = 0; q < 4; q++) caja(solido, B, -L + 0.3 + q * 0.2, -L + 0.45 + q * 0.2, -Wd - 0.3, -Wd - 1.5, 0, 0.45 + 0.08 * (q % 2), cMadera.clone().multiplyScalar(0.9 + 0.2 * hz(k + q, 137)));
          // una vereda de tierra de la casa a la carretera
          {
            const [du, dv] = [G.ur(c.v) - c.u, 0], n = Math.max(2, Math.round(Math.abs(du) / 6)), P = [], Cc = [];
            for (let i = 0; i <= n; i++) { const uu = c.u + du * i / n, vv = c.v + 6 * Math.sin(i / n * Math.PI) * (hz(k, 138) - 0.5);
              P.push([Eg(uu, vv - 0.9, 0.06), Eg(uu, vv + 0.9, 0.06)]); Cc.push([cTierra, cTierra.clone().multiplyScalar(0.92)]); }
            if (Math.abs(du) < 160) lamina(suelos, P, Cc);
          }
        }

        // ================= las mallas fijas
        poner(tierra, { desfase: 0 }, 2);
        poner(agua, { desfase: 2 }, 2);
        poner(suelos, { desfase: 3 }, 2);
        poner(cultivo, { desfase: 4 }, 3);
        poner(muros, {}, 3);
        poner(techos, {}, 3);
        poner(solido, { desfase: 1 }, 3);
        poner(veg, {}, 3);
        poner(huecos, { desfase: 2 }, 3);
        const matFoc = malla.material({ desfase: 3, luz: true }); malla.poner(focos, matFoc, 4); if (matFoc.uniforms && matFoc.uniforms.uBrillo) matFoc.uniforms.uBrillo.value = noche ? 1.7 : 1;

        // ================= lo que se mueve en shaders: brillos, humo
        const uPx = { value: 1 }, uT = { value: 0 };
        if (brillos.length) {
          const g = new THREE.BufferGeometry(), pos = new Float32Array(brillos.length * 3), fa = new Float32Array(brillos.length * 2);
          brillos.forEach((b, i) => { pos.set(b.slice(0, 3), i * 3); fa[i * 2] = hz(i, 170); fa[i * 2 + 1] = b[3] || 1; });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 2));
          const matB = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uTam: { value: 3.4 * M }, cA: { value: cLuz.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx, uTam, uT; attribute vec2 aF; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(aF.y * uTam * uPx / max(1e-3, -mv.z), 1.5, 30.0); vA = 0.85 + 0.1 * sin(uT * 6.1 + aF.x * 40.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.5 * vA * exp(-r * r * 4.5); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          const m = new THREE.Points(g, matB); m.frustumCulled = false; m.renderOrder = 9; scene.add(m);
        }
        if (humos.length) {
          const NPh = 7, g = new THREE.BufferGeometry(), pos = new Float32Array(humos.length * NPh * 3), fa = new Float32Array(humos.length * NPh * 2);
          humos.forEach((h, i) => { for (let j = 0; j < NPh; j++) { pos.set(h.P, (i * NPh + j) * 3); fa[(i * NPh + j) * 2] = h.f; fa[(i * NPh + j) * 2 + 1] = j / NPh; } });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 2));
          const vi = [Math.cos(r + 2.2), -Math.sin(r + 2.2)];
          const matH = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uM: { value: M }, uV: { value: new THREE.Vector2(vi[0], vi[1]) }, cA: { value: cHumo.clone() }, uK: { value: noche ? 0.16 : 0.45 } },
            transparent: true, depthWrite: false,
            vertexShader: "uniform float uPx, uT, uM; uniform vec2 uV; attribute vec2 aF; varying float vA; void main(){ float a = fract(uT / 8.0 + aF.x + aF.y); vec3 p = position + vec3(uV.x * a * a * 8.0, a * 10.0, uV.y * a * a * 8.0) * uM; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp((1.0 + 3.2 * a) * uM * uPx / max(1e-3, -mv.z), 1.0, 60.0); vA = (1.0 - a) * smoothstep(0.0, 0.15, a); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * vA * exp(-r * r * 2.6); if (a < 0.004) discard; gl_FragColor = vec4(srgb(cA), a); }" });
          const m = new THREE.Points(g, matH); m.frustumCulled = false; m.renderOrder = 8; scene.add(m);
        }
        const mkPts = (n, attrs, vs, fs, orden, aditivo, col) => {
          const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
          for (const [nm, d] of attrs) g.setAttribute(nm, new THREE.BufferAttribute(new Float32Array(n * d), d));
          const mat = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uM: { value: M }, cA: { value: col.clone() }, uK: { value: 1 } },
            transparent: true, depthWrite: false, blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending, vertexShader: vs, fragmentShader: sRGB + fs });
          const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); return { g, mat };
        };
        // los destellos del agua que corre (posición = función de t, en `en`)
        const NG = 220, destellos = mkPts(NG, [["aA", 1]],
          "uniform float uPx, uM; attribute float aA; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(2.2 * uM * uPx / max(1e-3, -mv.z), 1.2, 10.0); vA = aA; }",
          "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * vA * exp(-r * r * 3.0); gl_FragColor = vec4(srgb(cA) * a, a); }", 7, true, cBrilloAgua);
        destellos.mat.uniforms.uK.value = noche ? 0.35 : 0.7;
        const gl = Array.from({ length: NG }, (_, i) => ({ s0: hz(i, 200), o: (hz(i, 201) - 0.5) * 1.5, f: hz(i, 202), vel: 1.6 + 1.2 * hz(i, 203) }));
        // las nubes altas: grupos de bocanadas que pasan despacio a lo largo del borde (nunca bajas)
        const NN = clamp(p.nubes | 0, 0, 16), NPu = 9;
        let nubes = null;
        if (NN) {
          const N = mkPts(NN * NPu, [["aS", 1], ["aA", 1]],
            "uniform float uPx; attribute float aS, aA; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.003 ? clamp(aS * uPx / max(1e-3, -mv.z), 2.0, 420.0) : 0.0; vA = aA; }",
            "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * vA * exp(-r * r * 2.4); if (a < 0.004) discard; gl_FragColor = vec4(srgb(cA * (1.04 - 0.12 * r)), a); }",
            11, false, cNube);
          N.mat.uniforms.cA.value.multiplyScalar(noche ? 0.5 : 1); N.mat.uniforms.uK.value = noche ? 0.45 : 0.75;
          const grupos = [];
          for (let a = 0; a < NN; a++) grupos.push({ u: UA + 80 + (G.UB - UA) * hz(a, 210), q0: hz(a, 211), z: G.HP + 170 + 140 * hz(a, 212),
            b: Array.from({ length: NPu }, (_, j) => ({ du: (hz(a * 17 + j, 213) - 0.5) * 120, dv: (hz(a * 17 + j, 214) - 0.5) * 160, dz: (hz(a * 17 + j, 215) - 0.4) * 26, s: 50 + 50 * hz(a * 17 + j, 216) })) });
          nubes = { g: N.g, grupos };
        }

        // ================= el rebaño: ovejas (una malla por oveja, la misma geometría) y la pastora
        const NO = clamp(p.ovejas | 0, 0, 40), ovejas = [];
        const RB = [40, -190];
        if (NO) {
          const acc = nueva(), m1 = 1;                                       // en METROS del objeto (x adelante), × M al poner
          gema(acc, [0, 0.72 * m1, 0], 0.62, 0.36, 0.38, 0, cLana);
          gema(acc, [-0.15, 0.82, 0], 0.45, 0.3, 0.33, 0, cLana.clone().multiplyScalar(1.04));
          gema(acc, [0.68, 0.72, 0], 0.2, 0.14, 0.12, 0, cCara);            // la cabeza, baja: pasta
          gema(acc, [0.6, 0.8, 0.12], 0.05, 0.03, 0.1, 0, cCara); gema(acc, [0.6, 0.8, -0.12], 0.05, 0.03, 0.1, 0, cCara);
          const pata = (x, z) => { const s = 0.045; for (const [P, Q, ref] of [[[x - s, 0, z - s], [x + s, 0, z - s], [1, 0, 0]], [[x + s, 0, z - s], [x + s, 0, z + s], [0, 0, 1]], [[x + s, 0, z + s], [x - s, 0, z + s], [-1, 0, 0]], [[x - s, 0, z + s], [x - s, 0, z - s], [0, 0, -1]]])
            cara(acc, [P, Q, [Q[0], 0.5, Q[2]], [P[0], 0.5, P[2]]], cCara, ref); };
          pata(0.35, 0.16); pata(0.35, -0.16); pata(-0.38, 0.16); pata(-0.38, -0.16);
          for (let i = 0; i < acc.pos.length; i++) acc.pos[i] *= M;
          const geom = malla.geometria(acc), matO = malla.material({}); mats.push(matO);
          for (let i = 0; i < NO; i++) {
            const mesh = new THREE.Mesh(geom, matO); mesh.frustumCulled = false; mesh.renderOrder = 3; scene.add(mesh);
            const a = TAU * hz(i, 220), d = (3 + 2.2 * Math.sqrt(NO)) * Math.sqrt(hz(i, 221));
            ovejas.push({ mesh, ou: Math.cos(a) * d, ov: Math.sin(a) * d, f: TAU * hz(i, 222), w: 0.15 + 0.15 * hz(i, 223), rumbo: TAU * hz(i, 224), esc: 0.85 + 0.25 * hz(i, 225) });
          }
        }
        // el centro del rebaño en t (se mueve despacio por el pasto, lejos del borde)
        const centroR = (t) => [RB[0] + 26 * Math.sin(t / 40 + ph), RB[1] + 30 * Math.sin(t / 55 + 0.5 * ph)];
        const flPast = NO ? ctx.flota("mujer", 1, { tamano: K, orden: 6, semilla: (p.semilla * 13 + np * 7) % 991, pieza: p.id,
          pose: (i, t) => { const a = centroR(t), b = centroR(t + 0.5); return Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.18 ? "caminar" : "de_pie"; } }) : null;
        // dos vecinos: uno camina de su casa a la carretera y vuelve; otro de pie junto a su puerta
        const vec = casas.slice(0, 2).map((c, i) => ({ c, i }));
        const flVec = vec.length ? ctx.flota("persona", vec.length, { tamano: K, orden: 6, semilla: (p.semilla * 29 + np * 3) % 991, pieza: p.id,
          pose: (i) => (i === 0 ? "caminar" : "de_pie") }) : null;

        // ================= los carros de la carretera (van y vienen)
        const NV = clamp(p.vehiculos | 0, 0, 3), RL = [0];
        for (let i = 1; i < RV.length; i++) RL.push(RL[i - 1] + Math.hypot(G.ur(RV[i]) - G.ur(RV[i - 1]), RV[i] - RV[i - 1]));
        const LT = RL[RL.length - 1], LC = LT + 80, veh = [];
        for (let i = 0; i < NV; i++) {
          const fl = ctx.flota("carro", 1, { tamano: K, orden: 5, luces: true, semilla: (p.semilla + i * 7) % 991, pieza: p.id,
            color: (j, vs) => vs[(i * 3 + p.semilla) % vs.length] });
          veh.push({ fl, s0: LC * ((i * 0.37 + 0.3 + 0.05 * hz(i, 190)) % 1), v: 12 + 3 * hz(i, 191), sg: i % 2 ? -1 : 1 });
        }

        MAQ.MESETA.piezas[p.id] = { G, W2, ux, uy, M, tamano: K, centroRebano: centroR };
        return { id: p.id, M, ux, uy, W2, G, E, mats, uPx, uT, destellos, gl, nubes, NPu, ovejas, centroR, flPast, vec, flVec, veh, RV, RL, LT, LC, ph };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.35 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        const G = s.G, dW = (du, dv) => [du * s.ux - dv * s.uy, du * s.uy + dv * s.ux];
        // el agua que corre: destellos que bajan por el río (hacia +v), puros de t
        {
          const g = s.destellos.g, P = g.attributes.position.array, A = g.attributes.aA.array, V0 = VA - FD * 0.7, SP = VB - VA + FD * 1.4;
          s.gl.forEach((q, i) => {
            const v = V0 + ((((q.s0 * SP + q.vel * t) % SP) + SP) % SP), w = 8.5 + 2.2 * Math.sin(v / 47 + s.ph), u = G.uc(v) + q.o * w;
            P.set(s.E(u, v, G.vis(G.uc(v), v) + 0.62), i * 3);
            const ph = (t * 0.9 + q.f * 7) % 1;
            A[i] = Math.pow(Math.sin(Math.PI * ph), 2) * lisoF(V0, V0 + 60, v) * (1 - lisoF(V0 + SP - 60, V0 + SP, v));
          });
          g.attributes.position.needsUpdate = true; g.attributes.aA.needsUpdate = true;
        }
        // las nubes altas que pasan
        if (s.nubes) {
          const { g, grupos } = s.nubes, P = g.attributes.position.array, S = g.attributes.aS.array, A = g.attributes.aA.array, V0 = VA - FD, SP = VB - VA + 2 * FD;
          grupos.forEach((gr, a) => {
            const q = ((gr.q0 + t * 3 / SP) % 1 + 1) % 1, vc = V0 + q * SP, al = Math.sin(Math.PI * q);
            gr.b.forEach((pf, k) => {
              const i = a * s.NPu + k;
              P.set(s.E(gr.u + pf.du, vc + pf.dv, gr.z + pf.dz), i * 3); S[i] = pf.s * s.M; A[i] = Math.min(1, al * 2.2);
            });
          });
          g.attributes.position.needsUpdate = true; g.attributes.aS.needsUpdate = true; g.attributes.aA.needsUpdate = true;
        }
        // las ovejas pastan: cada una se mueve poco alrededor de su lugar en el rebaño, y el rebaño avanza despacio
        if (s.ovejas.length) {
          const c = s.centroR(t);
          s.ovejas.forEach((o) => {
            const u = c[0] + o.ou + 1.3 * Math.sin(t * o.w + o.f), v = c[1] + o.ov + 1.1 * Math.sin(t * o.w * 0.8 + o.f * 1.7);
            const [x, y] = s.W2(u, v), z = ctx.suelo(x, y) + G.vis(u, v) * s.M;
            const ang = o.rumbo + 0.5 * Math.sin(t * o.w * 0.6 + o.f) + Math.atan2(s.uy, s.ux);
            o.mesh.position.set(x, z, -y); o.mesh.rotation.set(0, ang, 0); o.mesh.scale.setScalar(o.esc);
          });
        }
        if (s.flPast) {
          const c = s.centroR(t), c2 = s.centroR(t + 0.5), du = c2[0] - c[0], dv = c2[1] - c[1], L = Math.hypot(du, dv);
          const u = c[0] - 9, v = c[1] - 7, [x, y] = s.W2(u, v);
          const [dx, dy] = L > 0.05 ? dW(du / L, dv / L) : dW(0.6, 0.8);
          s.flPast.poner(0, x, y, dx, dy, 1, 0, L * 2 * s.M / ctx.metros(1)); s.flPast.listo();
        }
        if (s.flVec) {
          s.vec.forEach(({ c }, i) => {
            if (i === 0) {
              const tgt = G.ur(c.v) - 7, L = Math.abs(tgt - c.u) || 1, per = 2 * L / 1.1, q = ((t / per) % 1 + 1) % 1, ida = q < 0.5, f = ida ? q * 2 : 2 - q * 2;
              const u = c.u + (tgt - c.u) * f + 3, v = c.v + 3, sg = (tgt > c.u ? 1 : -1) * (ida ? 1 : -1), [x, y] = s.W2(u, v), [dx, dy] = dW(sg, 0);
              s.flVec.poner(i, x, y, dx, dy, 1, 0, 1.1 * s.M / ctx.metros(1));
            } else {
              const a = c.ang + Math.PI / 2, u = c.u + Math.cos(c.ang + Math.PI / 2) * 4.2, v = c.v + Math.sin(c.ang + Math.PI / 2) * 4.2, [x, y] = s.W2(u, v), [dx, dy] = dW(Math.cos(a), Math.sin(a));
              s.flVec.poner(i, x, y, dx, dy, 1, 0, 0);
            }
          });
          s.flVec.listo();
        }
        for (const c of s.veh) {
          const q = ((((c.s0 + c.v * t) % s.LC) + s.LC) % s.LC) - 40, sv = c.sg > 0 ? q : s.LT - q;
          const k = clamp(Math.min(q + 6, s.LT + 6 - q) / 12, 0, 1);
          let i = 1; while (i < s.RL.length - 1 && s.RL[i] < sv) i++;
          const f = clamp((sv - s.RL[i - 1]) / Math.max(1e-6, s.RL[i] - s.RL[i - 1]), 0, 1), vv = s.RV[i - 1] + (s.RV[i] - s.RV[i - 1]) * f;
          const d = G.ur(vv + 1) - G.ur(vv - 1), Ld = Math.hypot(d, 2), tu = d / Ld * c.sg, tv = 2 / Ld * c.sg;
          const u = G.ur(vv) + tv * 1.7, v = vv - tu * 1.7;
          const [x, y] = s.W2(u, v), [dx, dy] = dW(tu, tv);
          c.fl.poner(0, x, y, dx, dy, k, 0, c.v * s.M / ctx.metros(1));
          c.fl.listo();
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
