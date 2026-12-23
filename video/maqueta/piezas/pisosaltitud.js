// Pieza «pisosaltitud» (ficha: pisosaltitud.json; reglas: scripts/maqueta_tipos/pisosaltitud.py): un bloque-diagrama
// genérico de una ladera volcánica cortada de lado (esquema, no a escala), del MAR (izquierda) a una CIMA (derecha), con
// los pisos de vegetación apilados por altitud. Centrado en `lugar` y orientado por `rumbo` (u: del mar a la cima; v: a lo
// largo de la costa). Todo en METROS × `tamano`; z = altura de maqueta sobre el mar del bloque (altitud real × EV).
// - LA TAPA: el mar translúcido y su orilla de marea; el MANGLAR (mangle rojo con raíces zancudas hacia el agua, los otros
//   mangles detrás), el ESTERO paralelo a la costa y la BOCABARRA; la barra de arena con la aldea genérica y la lancha;
//   las TIERRAS CÁLIDAS (árboles bajos y ralos, arbustos); el CAFETAL (hileras de cafetos con cereza bajo sombra rala); el
//   BOSQUE NUBOSO (dosel en estratos, helechos arborescentes, niebla); el PINAR abierto (pinos en penachos, pinabetes en
//   parches más abajo, juníperos más arriba); la CIMA de tierra y roca. Los bordes entre pisos van en degradé.
// - LAS CARAS del bloque: el suelo de cada piso arriba y la roca en capas; el agua del mar.
// - LAS FASES (las mueve el evento genérico `fase`): «encender» (0–1) enciende los pisos de abajo arriba, uno por cada
//   1/N (el suelo toma su color, la vegetación brota con sobrepaso); «termica» (0–1) tiñe de cálido abajo a frío arriba.
// - CON VIDA (seek puro: todo de t): la niebla se arrastra y respira; la lancha va y viene por el estero. De noche, las
//   ventanas de la aldea.
// Sin colores escritos (ctx.tonos, ctx.COL); sin texto ni números. La misma cuenta del relieve vive en pisosaltitud.py.
(function (MAQ) {
  const L = 1500, WV = 450, D = 120, TAU = 2 * Math.PI;
  const UMAR = -1250, USH = -1190, UCI = 1280, EV0 = 0.22, LIFT = 1.4, VB = -170, POT = 2.3;
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const fase = (s) => ((s * 0.6180339887) % 1) * TAU;
  const hv = (v, hs, ph) => hs * (1 - 0.05 * (v / WV) * (v / WV) + 0.025 * Math.sin(v / 130 + ph));
  const ue = (v, ph) => USH + 75 + 14 * Math.sin(v / 120 + ph) + 6 * Math.sin(v / 47 + 2 * ph);
  // la altitud «real» (m) en (u, v): la que decide el piso
  const areal = (u, v, hs, ph) => {
    const f = (u - USH) / (UCI - USH), H = hv(v, hs, ph);
    let a;
    if (f <= 1) {
      const fc = Math.max(0, f), s = Math.sin(Math.PI * Math.min(1, fc));
      a = H * Math.pow(fc, POT);
      a += H * s * (0.025 * Math.sin(v / 95 + 0.6 * Math.sin(u / 210) + ph) + 0.012 * Math.sin(u / 70 + v / 55 + 2 * ph));
      const q = Math.pow(0.5 + 0.5 * Math.cos(v / 70 + 0.5 * Math.sin(u / 150) + ph), 8);
      a -= q * H * 0.035 * s;
    } else { const g = (u - UCI) / (L - UCI); a = H * (1 - 0.14 * Math.pow(g, 1.5)); }
    return Math.max(0, a);
  };
  // la altura de maqueta (m sobre el mar del bloque)
  const alto = (u, v, hs, ph, ev) => {
    let z;
    if (u < UMAR) z = -12 + 1.5 * Math.sin(u / 60 + ph) * Math.sin(v / 70);
    else if (u < USH) z = -12 + (12 + LIFT) * liso(UMAR, USH, u);
    else z = LIFT + areal(u, v, hs, ph) * ev + 2.5 * liso(80, 160, v) * (1 - liso(USH + 20, USH + 55, u));
    if (u > UMAR - 30) {
      const e = ue(v, ph), d = (u - e) / 12;
      z += (-2.5 - z) * Math.exp(-d * d);
      if (u < e && z > -2.5) { const w = Math.exp(-((v - VB) / 16) * ((v - VB) / 16)) * liso(UMAR - 40, UMAR + 10, u); z += (-2.5 - z) * w; }
    }
    return z;
  };
  const uDe = (a, hs) => USH + Math.pow(Math.max(0, a) / hs, 1 / POT) * (UCI - USH);
  MAQ.PISOSALTITUD = { alto, areal, ue, uDe, L, WV, D, UMAR, USH, UCI, VB, EV0, piezas: {} };
  const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

  MAQ.PIEZAS.pisosaltitud = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      const geo = (g) => g.toNonIndexed().attributes.position.array;
      const ico = geo(new THREE.IcosahedronGeometry(1, 0)), ico1 = geo(new THREE.IcosahedronGeometry(1, 1));
      const oct = geo(new THREE.OctahedronGeometry(1, 0));
      const cono = geo(new THREE.ConeGeometry(1, 1, 9, 1)), cil = geo(new THREE.CylinderGeometry(1, 1, 1, 7, 1, true));
      // ---- los tonos (todos del estilo)
      const cMar = tonos.agua.clone(), cFondoMar = tonos.arena.clone().lerp(tonos.agua, 0.45).multiplyScalar(0.72);
      const cArena = tonos.arena.clone();
      const cTA = C("tierra_alta", "secundario"), cTM = C("tierra_media", "secundario"), cCosta = C("costa", "secundario");
      const cLodo = cTM.clone().lerp(tonos.asfalto, 0.5).multiplyScalar(0.62);
      const SUELO = {
        manglar: tonos.verde.clone().lerp(tonos.asfalto, 0.35).lerp(cTM, 0.2).multiplyScalar(oscuro ? 0.85 : 0.62),
        seco: tonos.campo2.clone().lerp(cTA, 0.35).lerp(tonos.verde, 0.15).multiplyScalar(oscuro ? 0.95 : 0.82),
        cafetal: cTM.clone().lerp(tonos.verde, 0.42).multiplyScalar(oscuro ? 0.9 : 0.7),
        nuboso: tonos.verde.clone().lerp(tonos.campo2, 0.18).lerp(cMar, 0.08).multiplyScalar(oscuro ? 0.78 : 0.5),
        pinar: tonos.campo2.clone().lerp(cTA, 0.4).multiplyScalar(oscuro ? 1.0 : 0.88),
        cima: tonos.muro.clone().lerp(cTM, 0.45).lerp(tonos.asfalto, 0.15).multiplyScalar(oscuro ? 0.92 : 0.8),
      };
      const k0 = oscuro ? 1.25 : 1;
      const cTronco = (oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4));
      const cRaiz = cTM.clone().lerp(tonos.mal, 0.22).multiplyScalar(0.6 * k0);
      const cMRojo = tonos.verde.clone().lerp(tonos.asfalto, 0.12).multiplyScalar(0.66 * k0);
      const cMOtros = [tonos.verde.clone().lerp(tonos.campo, 0.35).multiplyScalar(0.82 * k0), tonos.verde.clone().lerp(cMar, 0.15).multiplyScalar(0.72 * k0),
        tonos.campo2.clone().lerp(tonos.verde, 0.5).multiplyScalar(0.85 * k0)];
      const cSecoCopa = tonos.campo2.clone().lerp(cTA, 0.45).multiplyScalar(0.86 * k0), cSecoTr = tonos.muro.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.62);
      const cArbusto = tonos.campo2.clone().lerp(cTM, 0.4).multiplyScalar(0.78 * k0);
      const cCafeto = tonos.verde.clone().lerp(tonos.asfalto, 0.1).multiplyScalar(0.56 * k0), cCereza = tonos.mal.clone().multiplyScalar(oscuro ? 1.1 : 0.95);
      const cSombra = tonos.verde.clone().lerp(tonos.campo, 0.42).multiplyScalar(0.88 * k0);
      const cNubCopa = tonos.verde.clone().lerp(cMar, 0.12).multiplyScalar(0.52 * k0), cNubCopa2 = tonos.verde.clone().lerp(tonos.campo2, 0.25).multiplyScalar(0.66 * k0);
      const cMusgo = tonos.campo.clone().lerp(tonos.verde, 0.4).multiplyScalar(0.9 * k0), cHelecho = tonos.campo.clone().lerp(tonos.verde, 0.55).multiplyScalar(0.8 * k0);
      const cPino = tonos.verde.clone().lerp(tonos.campo2, 0.3).multiplyScalar(0.62 * k0), cPinoTr = cTM.clone().lerp(tonos.mal, 0.3).multiplyScalar(0.72);
      const cPinabete = tonos.verde.clone().lerp(cMar, 0.06).multiplyScalar(0.68 * k0), cJuni = tonos.verde.clone().lerp(tonos.campo2, 0.5).lerp(tonos.muro, 0.15).multiplyScalar(0.55 * k0);
      const cZacate = tonos.campo2.clone().lerp(cTA, 0.55).multiplyScalar(0.95);
      const cRoca = tonos.muro.clone().lerp(tonos.asfalto, 0.3).multiplyScalar(oscuro ? 0.95 : 0.78);
      const cRocaB = cTM.clone().lerp(tonos.muro, 0.35).multiplyScalar(oscuro ? 0.9 : 0.78), cRoca2 = tonos.muro.clone().lerp(tonos.asfalto, 0.45).multiplyScalar(0.8);
      const cHumus = cTM.clone().lerp(tonos.asfalto, 0.45).multiplyScalar(0.7);
      const cAdobe = tonos.muro.clone().lerp(cTM, 0.3).lerp(tonos.arena, 0.2), cTeja = tonos.techo.clone().lerp(cTM, 0.3).multiplyScalar(0.85);
      const cHueco = tonos.suelo.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.25), cLuz = C("luces", "acento");
      const cMadera = cTM.clone().lerp(tonos.muro, 0.35).multiplyScalar(0.8);
      const cNube = tonos.muro.clone().lerp(cCosta, 0.55).lerp(C("luz", "costa"), 0.3).multiplyScalar(0.92);
      const cGris = tonos.muro.clone().lerp(tonos.asfalto, 0.5).multiplyScalar(oscuro ? 0.9 : 0.82);
      const cCal = tonos.mal.clone().lerp(tonos.medio, 0.45), cFrio = tonos.agua.clone().lerp(cCosta, 0.35).multiplyScalar(oscuro ? 1.3 : 1.05);

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K, ph = fase(p.semilla), EV = EV0 * p.exageracion;
        const PIS = p.pisos, NP = PIS.length, HS = Math.max(...PIS.map((q) => q.hasta_m));
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const y0 = ctx.suelo(p.x, p.y) - 0.8 * M;
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, z) => { const [x, y] = W2(u, v); return [x, y0 + (D + z) * M, -y]; };
        const h = (u, v) => alto(u, v, HS, ph, EV);
        const A = (u, v) => (u < USH ? 0 : areal(u, v, HS, ph));
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const q = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (q(ix, iy) * (1 - sx) + q(ix + 1, iy) * sx) * (1 - sy) + (q(ix, iy + 1) * (1 - sx) + q(ix + 1, iy + 1) * sx) * sy;
        };
        // ---- los pisos: P(u, v) va de 0 (el primero) a NP − 1 (el último), en degradé donde se traslapan
        const TR = [];
        for (let i = 0; i + 1 < NP; i++) {
          let a = Math.min(PIS[i + 1].desde_m, PIS[i].hasta_m), b = Math.max(PIS[i + 1].desde_m, PIS[i].hasta_m);
          const m = 0.5 * (a + b), w = Math.max(b - a, Math.min(40, 0.15 * m + 4)); a = m - w / 2; b = m + w / 2; TR.push([a, b]);
        }
        const Pde = (u, v) => {
          const a = A(u, v), aE = a + (ruido(u, v, 150, 91) - 0.5) * 2 * Math.min(160, 0.1 * a + 1.5);
          let s = 0; for (const [x0, x1] of TR) s += liso(x0, x1, aE); return s;
        };
        const IDX = {}; PIS.forEach((q, i) => { IDX[q.id] = i; });
        const enBarra = (u, v) => u < USH + 45 && v > 90;
        const elegir = (u, v, i, k) => { const P = Pde(u, v), f0 = Math.floor(P), fr = P - f0; return Math.min(NP - 1, hz(i, k) < fr ? f0 + 1 : f0); };

        const nueva = () => malla.nueva();
        const tapas = PIS.map(nueva), vegs = PIS.map(nueva), mar = nueva(), cortes = nueva(), agua = nueva(), casas = nueva(), focos = nueva();
        const mats = [];

        // ================= la tapa: el color por piso (degradé) y por cercanía al agua
        const colSuelo = (u, v, z) => {
          const n1 = ruido(u, v, 120, 1), n2 = ruido(u, v, 30, 2);
          let c;
          if (u < USH) {
            c = z < 0 ? cFondoMar.clone().lerp(cArena, liso(-12, 0, z) * 0.5) : (enBarra(u, v) ? cArena.clone() : cLodo.clone().lerp(cArena, 0.25));
          } else if (enBarra(u, v) && z > 2.2) c = cArena.clone().lerp(SUELO[PIS[0].id], liso(USH + 30, USH + 45, u) * 0.5);
          else {
            const P = Pde(u, v), f0 = Math.min(NP - 1, Math.floor(P)), f1 = Math.min(NP - 1, f0 + 1);
            c = SUELO[PIS[f0].id].clone().lerp(SUELO[PIS[f1].id], P - f0);
            if (z < 1.0) c.lerp(cLodo, 0.6);                          // las orillas del estero y la marea
            c.multiplyScalar(0.92 + 0.14 * (n1 - 0.5));
          }
          return c.multiplyScalar(0.94 + 0.1 * n2);
        };
        const grupoCelda = (u, v, z) => (u < USH - 4 ? -1 : Math.min(NP - 1, Math.round(Pde(u, v))));
        { const du = 6, dv = 10, nu = Math.ceil(2 * L / du), nv = Math.ceil(2 * WV / dv);
          const P = [], Cc = [], Lt = [], Uu = [], Vv = [], Zz = [];
          for (let j = 0; j <= nv; j++) { const v = -WV + 2 * WV * j / nv, f = [], fc = [], fz = [];
            for (let i = 0; i <= nu; i++) { const u = -L + 2 * L * i / nu, z = h(u, v); f.push(E(u, v, z)); fc.push(colSuelo(u, v, z)); fz.push(z); }
            P.push(f); Cc.push(fc); Zz.push(fz); }
          for (let j = 0; j <= nv; j++) { const fl = [];
            for (let i = 0; i <= nu; i++) {
              const a = P[Math.max(0, j - 1)][i], b = P[Math.min(nv, j + 1)][i], c = P[j][Math.max(0, i - 1)], d = P[j][Math.min(nu, i + 1)];
              const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
              let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
              const n = Math.hypot(nx, ny, nz) || 1; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
              fl.push(sombra(nx / n, ny / n, nz / n)); }
            Lt.push(fl); }
          for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
            const uc = -L + 2 * L * (i + 0.5) / nu, vc = -WV + 2 * WV * (j + 0.5) / nv, g = grupoCelda(uc, vc, Zz[j][i]);
            const acc = g < 0 ? mar : tapas[g], q = acc.pos.length / 3;
            for (const [jj, ii] of [[j, i], [j, i + 1], [j + 1, i], [j + 1, i + 1]]) {
              const c = Cc[jj][ii], l = Lt[jj][ii]; acc.pos.push(...P[jj][ii]); acc.col.push(c.r * l, c.g * l, c.b * l); }
            acc.idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3);
          }
        }

        // ================= primitivas
        const solido = (acc, arr, Pc, rx, ry, rz, rot, col) => {
          const cr = Math.cos(rot), sr = Math.sin(rot), c = new THREE.Color();
          for (let i = 0; i < arr.length; i += 9) {
            const w = [];
            for (let j = 0; j < 9; j += 3) { const x = arr[i + j] * rx, y = arr[i + j + 1] * ry, z = arr[i + j + 2] * rz; w.push([Pc[0] + (x * cr - z * sr) * M, Pc[1] + y * M, Pc[2] + (x * sr + z * cr) * M]); }
            const e1 = [w[1][0] - w[0][0], w[1][1] - w[0][1], w[1][2] - w[0][2]], e2 = [w[2][0] - w[0][0], w[2][1] - w[0][1], w[2][2] - w[0][2]];
            let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
            const n = Math.hypot(nx, ny, nz) || 1; c.copy(col).multiplyScalar(sombra(nx / n, Math.abs(ny / n), nz / n));
            const q = acc.pos.length / 3;
            for (const x of w) { acc.pos.push(x[0], x[1], x[2]); acc.col.push(c.r, c.g, c.b); }
            acc.idx.push(q, q + 1, q + 2);
          }
        };
        const arriba = (B, dz) => [B[0], B[1] + dz * M, B[2]];
        // un palo de sección cuadrada entre dos puntos del mundo (radio en m de maqueta)
        const palo = (acc, P0, P1, rr, col) => {
          const d = [P1[0] - P0[0], P1[1] - P0[1], P1[2] - P0[2]], l = Math.hypot(...d) || 1, t = d.map((x) => x / l);
          let a = Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
          let s = [t[1] * a[2] - t[2] * a[1], t[2] * a[0] - t[0] * a[2], t[0] * a[1] - t[1] * a[0]]; const ls = Math.hypot(...s); s = s.map((x) => x / ls);
          const b = [t[1] * s[2] - t[2] * s[1], t[2] * s[0] - t[0] * s[2], t[0] * s[1] - t[1] * s[0]];
          const R = rr * M, off = [[1, 0], [0, 1], [-1, 0], [0, -1]];
          for (let k = 0; k < 4; k++) {
            const [a1, b1] = off[k], [a2, b2] = off[(k + 1) % 4], q = acc.pos.length / 3;
            const nn = [s[0] * (a1 + a2) + b[0] * (b1 + b2), s[1] * (a1 + a2) + b[1] * (b1 + b2), s[2] * (a1 + a2) + b[2] * (b1 + b2)], ln = Math.hypot(...nn) || 1;
            const l2 = sombra(nn[0] / ln, Math.abs(nn[1] / ln), nn[2] / ln);
            for (const [P, aa, bb] of [[P0, a1, b1], [P0, a2, b2], [P1, a1, b1], [P1, a2, b2]]) {
              acc.pos.push(P[0] + (s[0] * aa + b[0] * bb) * R, P[1] + (s[1] * aa + b[1] * bb) * R, P[2] + (s[2] * aa + b[2] * bb) * R);
              acc.col.push(col.r * l2, col.g * l2, col.b * l2); }
            acc.idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3);
          }
        };
        const quad = (acc, Pq, col, n) => {
          const l = sombra(n[0], n[1], n[2]), q = acc.pos.length / 3;
          for (const v of Pq) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
          acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        };
        // dónde va cada piso en u (con margen para el degradé)
        const rangoU = (q) => [Math.max(USH - 20, uDe(q.desde_m - 80, HS) - 40), Math.min(L - 20, q.id === "cima" ? L - 20 : uDe(q.hasta_m + 120, HS) + 40)];
        const TALLA = new Array(NP).fill(10);

        // ================= la vegetación por piso
        const plantar = {
          manglar(acc, i) {
            const [u0, u1] = rangoU(PIS[i]);
            for (let c = 0, k = 0; c < 22000 && k < 1300; c++) {
              const u = u0 + (Math.max(u0 + 50, Math.min(u1, USH + 330)) - u0) * hz(c, 100), v = -WV + 8 + (2 * WV - 16) * hz(c, 101), z = h(u, v);
              if (z < -0.6 || enBarra(u, v) && z > 2.2) continue;
              if (elegir(u, v, c, 102) !== i) continue;
              const e = ue(v, ph), dAgua = Math.min(Math.abs(u - e) - 14, u - USH + 6, Math.abs(v - VB) - 14 + (u > e ? 999 : 0));
              if (dAgua < 0 && z < 0.4) continue;
              const rojo = dAgua < 26 + 12 * hz(c, 103);
              if (!rojo && hz(c, 104) > 0.75) continue;
              const B = E(u, v, Math.max(z, -0.4)), s = 0.85 + 0.3 * hz(c, 105), rot = TAU * hz(c, 106);
              if (rojo) {
                // mangle rojo: las raíces zancudas que bajan en arco desde el tronco, y la copa oscura encima
                const hub = 4.6 * s, nR = 6;
                for (let a = 0; a < nR; a++) {
                  const an = rot + TAU * a / nR + 0.3 * hz(c * 7 + a, 107), ca = Math.cos(an), sa = Math.sin(an), rr = (4.6 + 1.2 * hz(c * 7 + a, 108)) * s;
                  const Hh = [B[0] + 0.5 * ca * M, B[1] + hub * M, B[2] + 0.5 * sa * M], Mid = [B[0] + 0.62 * rr * ca * M, B[1] + hub * 0.72 * M, B[2] + 0.62 * rr * sa * M];
                  const F = [B[0] + rr * ca * M, B[1] - 0.6 * M, B[2] + rr * sa * M];
                  palo(acc, Hh, Mid, 0.32, cRaiz); palo(acc, Mid, F, 0.3, cRaiz);
                }
                solido(acc, oct, arriba(B, hub + 2.6 * s), 0.7, 3 * s, 0.7, 0, cRaiz);
                solido(acc, ico1, arriba(B, hub + 6.4 * s), 5.6 * s, 2.9 * s, 5.0 * s, rot, cMRojo.clone().multiplyScalar(0.88 + 0.24 * hz(c, 109)));
                TALLA[i] = Math.max(TALLA[i], hub + 10 * s);
              } else {
                // los mangles de atrás (blanco, negro, botoncillo): copas más claras sobre troncos sin zancos
                const cc = cMOtros[Math.floor(hz(c, 110) * 3) % 3].clone().multiplyScalar(0.88 + 0.24 * hz(c, 111)), ht = (8 + 5 * hz(c, 112)) * s;
                solido(acc, oct, arriba(B, ht * 0.3), 0.7, ht * 0.32, 0.7, 0, cTronco);
                solido(acc, ico, arriba(B, ht * 0.7), 4.6 * s, ht * 0.34, 4.2 * s, rot, cc);
              }
              k++;
            }
            // la aldea genérica de la barra (casas chicas de muro claro y techo de dos aguas; de noche, una ventana con luz)
            if (p.aldea) {
              for (let c = 0, k = 0; c < 200 && k < 6; c++) {
                const u = USH + 10 + 26 * hz(c, 120), v = 130 + (WV - 180) * hz(c, 121), z = h(u, v);
                if (z < 2) continue;
                casa(acc, u, v, z, TAU * hz(c, 122), c);
                k++;
              }
            }
          },
          seco(acc, i) {
            const [u0, u1] = rangoU(PIS[i]);
            for (let c = 0, k = 0; c < 26000 && k < 1700; c++) {
              const u = u0 + (u1 - u0) * hz(c, 200), v = -WV + 8 + (2 * WV - 16) * hz(c, 201), z = h(u, v);
              if (z < 1.6 || enBarra(u, v) && z > 2.2 || Math.abs(u - ue(v, ph)) < 30) continue;
              if (elegir(u, v, c, 202) !== i) continue;
              const dens = 0.35 + 0.5 * ruido(u, v, 90, 203);
              if (hz(c, 204) > dens) continue;
              const B = E(u, v, z), rot = TAU * hz(c, 205);
              if (hz(c, 206) < 0.42) {
                // árbol bajo de copa rala: tronco que se abre en dos o tres ramas con copitas separadas
                const ht = 7 + 5 * hz(c, 207);
                solido(acc, oct, arriba(B, ht * 0.28), 0.55, ht * 0.3, 0.55, 0, cSecoTr);
                const nb = 2 + Math.floor(hz(c, 208) * 3);
                for (let b = 0; b < nb; b++) {
                  const an = rot + TAU * b / nb, rr = 2.2 + 1.2 * hz(c * 5 + b, 209), Tp = arriba(B, ht * (0.55 + 0.12 * hz(c * 5 + b, 210)));
                  const Cp = [Tp[0] + Math.cos(an) * rr * M, Tp[1] + 1.4 * M, Tp[2] + Math.sin(an) * rr * M];
                  palo(acc, arriba(B, ht * 0.45), Cp, 0.22, cSecoTr);
                  solido(acc, ico, Cp, 2.1 + 0.8 * hz(c * 5 + b, 211), 1.1, 2.0, an, cSecoCopa.clone().multiplyScalar(0.84 + 0.3 * hz(c * 5 + b, 212)));
                }
                TALLA[i] = Math.max(TALLA[i], ht + 3);
              } else {
                const s = 1.6 + 1.6 * hz(c, 213);
                solido(acc, ico, arriba(B, s * 0.35), s, s * 0.6, s * (0.8 + 0.4 * hz(c, 214)), rot, cArbusto.clone().multiplyScalar(0.84 + 0.3 * hz(c, 215)));
              }
              k++;
            }
          },
          cafetal(acc, i) {
            const [u0, u1] = rangoU(PIS[i]);
            // las hileras de cafetos, a lo largo de la curva de nivel (en v), cada ~9 m ladera arriba
            let n = 0;
            for (let u = u0, f = 0; u < u1; u += 9, f++) {
              for (let v = -WV + 6 + 3 * (f % 2); v < WV - 6; v += 5.5) {
                const uu = u + 2.5 * Math.sin(v / 60 + f), z = h(uu, v), c = f * 977 + Math.round(v * 3);
                if (elegir(uu, v, c, 302) !== i || hz(c, 303) > 0.92) continue;
                const B = E(uu, v, z), s = 0.85 + 0.3 * hz(c, 304);
                solido(acc, ico, arriba(B, 1.7 * s), 2.0 * s, 1.9 * s, 1.8 * s, TAU * hz(c, 305), cCafeto.clone().multiplyScalar(0.86 + 0.26 * hz(c, 306)));
                if (hz(c, 307) < 0.55) for (let b = 0; b < 3; b++) {
                  const an = TAU * hz(c * 3 + b, 308), Cp = arriba(B, (1.2 + 1.5 * hz(c * 3 + b, 309)) * s);
                  solido(acc, oct, [Cp[0] + Math.cos(an) * 1.9 * s * M, Cp[1], Cp[2] + Math.sin(an) * 1.9 * s * M], 0.55, 0.55, 0.55, 0, cCereza);
                }
                n++;
              }
            }
            // los árboles de sombra: altos, de copa ancha y rala (genéricos, sin especie)
            for (let c = 0, k = 0; c < 6000 && k < 260; c++) {
              const u = u0 + (u1 - u0) * hz(c, 320), v = -WV + 12 + (2 * WV - 24) * hz(c, 321);
              if (elegir(u, v, c, 322) !== i) continue;
              const B = E(u, v, h(u, v)), ht = 17 + 7 * hz(c, 323), rot = TAU * hz(c, 324);
              solido(acc, cil, arriba(B, ht * 0.4), 0.6, ht * 0.8, 0.6, 0, cTronco);
              for (let b = 0; b < 3; b++) {
                const an = rot + TAU * b / 3, rr = 3.5 + 2 * hz(c * 3 + b, 325);
                solido(acc, ico, [B[0] + Math.cos(an) * rr * M, B[1] + (ht - 1 + 2 * hz(c * 3 + b, 326)) * M, B[2] + Math.sin(an) * rr * M],
                  4.6 + 1.6 * hz(c * 3 + b, 327), 1.7, 4.2, an, cSombra.clone().multiplyScalar(0.84 + 0.3 * hz(c * 3 + b, 328)));
              }
              TALLA[i] = Math.max(TALLA[i], ht + 3);
              k++;
            }
          },
          nuboso(acc, i) {
            const [u0, u1] = rangoU(PIS[i]);
            for (let c = 0, k = 0; c < 30000 && k < 2600; c++) {
              const u = u0 + (u1 - u0) * hz(c, 400), v = -WV + 6 + (2 * WV - 12) * hz(c, 401);
              if (elegir(u, v, c, 402) !== i) continue;
              const B = E(u, v, h(u, v)), rot = TAU * hz(c, 403);
              if (hz(c, 404) < 0.2) {
                // helecho arborescente: tronco fino y una estrella de frondas
                const ht = 7 + 4 * hz(c, 405);
                solido(acc, cil, arriba(B, ht / 2), 0.35, ht, 0.35, 0, cTronco);
                for (let b = 0; b < 7; b++) {
                  const an = rot + TAU * b / 7, T0 = arriba(B, ht), T1 = [T0[0] + Math.cos(an) * 4 * M, T0[1] - 0.8 * M, T0[2] + Math.sin(an) * 4 * M];
                  solido(acc, oct, [(T0[0] + T1[0]) / 2, (T0[1] + T1[1]) / 2 + 0.3 * M, (T0[2] + T1[2]) / 2], 2.2, 0.25, 0.7, -an, cHelecho);
                }
              } else {
                // árbol del dosel: tronco con musgo y dos o tres estratos de copa apretada
                const ht = 20 + 12 * hz(c, 406), rc = 6.5 + 3 * hz(c, 407);
                solido(acc, cil, arriba(B, ht * 0.35), 0.9, ht * 0.7, 0.9, 0, cTronco);
                solido(acc, cil, arriba(B, ht * 0.22), 1.0, ht * 0.25, 1.0, rot, cMusgo);
                solido(acc, ico1, arriba(B, ht * 0.78), rc, ht * 0.2, rc * 0.92, rot, cNubCopa.clone().multiplyScalar(0.84 + 0.3 * hz(c, 408)));
                solido(acc, ico, arriba(B, ht * 0.97), rc * 0.68, ht * 0.12, rc * 0.64, rot + 1, cNubCopa2.clone().multiplyScalar(0.84 + 0.3 * hz(c, 409)));
                if (hz(c, 410) < 0.5) solido(acc, ico, arriba(B, ht * 0.5), rc * 0.55, ht * 0.1, rc * 0.5, rot + 2, cMusgo.clone().multiplyScalar(0.8));
                TALLA[i] = Math.max(TALLA[i], ht * 1.1);
              }
              k++;
            }
          },
          pinar(acc, i) {
            const [u0, u1] = rangoU(PIS[i]), q = PIS[i];
            for (let c = 0, k = 0; c < 26000 && k < 1700; c++) {
              const u = u0 + (u1 - u0) * hz(c, 500), v = -WV + 6 + (2 * WV - 12) * hz(c, 501);
              if (elegir(u, v, c, 502) !== i) continue;
              const a = A(u, v), g = liso(q.desde_m, q.hasta_m, a);   // 0 abajo · 1 arriba del piso
              const parche = ruido(u, v, 70, 503);                      // los pinabetes, en parches
              const B = E(u, v, h(u, v)), rot = TAU * hz(c, 504), x = hz(c, 505);
              if (x < 0.5 * (1 - g) * liso(0.45, 0.7, parche) * 1.8) {
                // pinabete: copa piramidal en pisos de cono, verde lustroso
                const ht = 22 + 12 * hz(c, 506), rb = 5.5 + 1.5 * hz(c, 507);
                solido(acc, cil, arriba(B, ht * 0.15), 0.6, ht * 0.3, 0.6, 0, cPinoTr);
                for (let b = 0; b < 3; b++) solido(acc, cono, arriba(B, ht * (0.38 + 0.2 * b)), rb * (1 - 0.27 * b), ht * 0.42, rb * (1 - 0.27 * b), rot + b, cPinabete.clone().multiplyScalar(0.88 + 0.22 * hz(c, 508) + 0.06 * b));
                TALLA[i] = Math.max(TALLA[i], ht * 1.05);
              } else if (x < 0.42 + 0.25 * (1 - g) || hz(c, 509) < 0.3) {
                if (hz(c, 510) < 0.3) continue;                        // el pinar es abierto
                // pino: fuste rojizo y la copa en penachos en las puntas de las ramas
                const ht = 22 + 10 * hz(c, 511);
                solido(acc, cil, arriba(B, ht * 0.4), 0.7, ht * 0.8, 0.7, 0, cPinoTr);
                const nb = 4 + Math.floor(hz(c, 512) * 3);
                for (let b = 0; b < nb; b++) {
                  const an = rot + TAU * b / nb + 0.4 * hz(c * 7 + b, 513), hb = ht * (0.62 + 0.34 * hz(c * 7 + b, 514)), rr = 2.2 + 2.6 * (1 - (hb / ht - 0.6) / 0.4) * hz(c * 7 + b, 515);
                  const T0 = arriba(B, hb - 1.2), Cp = [T0[0] + Math.cos(an) * rr * M, T0[1] + 1.4 * M, T0[2] + Math.sin(an) * rr * M];
                  palo(acc, T0, Cp, 0.22, cPinoTr);
                  solido(acc, ico, Cp, 1.9 + 0.6 * hz(c * 7 + b, 516), 1.5, 1.9, an, cPino.clone().multiplyScalar(0.84 + 0.3 * hz(c * 7 + b, 517)));
                }
                solido(acc, ico, arriba(B, ht + 0.6), 1.8, 1.8, 1.8, rot, cPino);
                TALLA[i] = Math.max(TALLA[i], ht + 3);
              } else if (g > 0.25 || hz(c, 518) < 0.25) {
                // junípero: copa baja, redonda y apretada, gris verdosa (más arriba y en lo seco)
                const ht = 6 + 4 * hz(c, 519);
                solido(acc, oct, arriba(B, ht * 0.2), 0.5, ht * 0.25, 0.5, 0, cPinoTr);
                solido(acc, ico1, arriba(B, ht * 0.6), 3.2 + hz(c, 520), ht * 0.45, 3.0, rot, cJuni.clone().multiplyScalar(0.86 + 0.26 * hz(c, 521)));
              } else {
                // el zacate entre los árboles: macollas bajas
                solido(acc, oct, arriba(B, 0.6), 1.6, 1.1, 1.6, rot, cZacate.clone().multiplyScalar(0.85 + 0.3 * hz(c, 522)));
              }
              k++;
            }
          },
          cima(acc, i) {
            const [u0, u1] = rangoU(PIS[i]);
            for (let c = 0, k = 0; c < 8000 && k < 420; c++) {
              const u = u0 + (u1 - u0) * hz(c, 600), v = -WV + 6 + (2 * WV - 12) * hz(c, 601);
              if (elegir(u, v, c, 602) !== i) continue;
              const B = E(u, v, h(u, v) - 0.8), s = 1.5 + 4.5 * Math.pow(hz(c, 603), 2.2);
              solido(acc, ico, arriba(B, s * 0.3), s, s * (0.55 + 0.3 * hz(c, 604)), s * (0.8 + 0.4 * hz(c, 605)), TAU * hz(c, 606),
                (hz(c, 607) < 0.5 ? cRoca : cRocaB).clone().multiplyScalar(0.82 + 0.3 * hz(c, 608)));
              k++;
            }
          },
        };
        // una casa genérica de la aldea: muros claros, techo de dos aguas, puerta y ventana (de noche, con luz)
        const brillos = [];
        function casa(acc, u, v, z, a, i) {
          const la = 8 + 3 * hz(i, 130), an = 5.5 + 1.5 * hz(i, 131), hp = 3, hr = 2.2, ca = Math.cos(a), sa = Math.sin(a);
          const Pt = (x, y, zz) => E(u + x * ca - y * sa, v + x * sa + y * ca, z - 0.3 + zz);
          const wu = (x, y) => { const du = x * ca - y * sa, dv = x * sa + y * ca; return [du * ux - dv * uy, 0, -(du * uy + dv * ux)]; };
          const x0 = -la / 2, x1 = la / 2, ya = -an / 2, yb = an / 2, col = cAdobe.clone().multiplyScalar(0.9 + 0.18 * hz(i, 132));
          quad(acc, [Pt(x0, ya, 0), Pt(x1, ya, 0), Pt(x1, ya, hp), Pt(x0, ya, hp)], col, wu(0, -1));
          quad(acc, [Pt(x1, yb, 0), Pt(x0, yb, 0), Pt(x0, yb, hp), Pt(x1, yb, hp)], col, wu(0, 1));
          quad(acc, [Pt(x0, yb, 0), Pt(x0, ya, 0), Pt(x0, ya, hp), Pt(x0, yb, hp)], col, wu(-1, 0));
          quad(acc, [Pt(x1, ya, 0), Pt(x1, yb, 0), Pt(x1, yb, hp), Pt(x1, ya, hp)], col, wu(1, 0));
          for (const xx of [x0, x1]) { const q = acc.pos.length / 3, l = sombra(...wu(Math.sign(xx), 0));
            for (const V of [Pt(xx, ya, hp), Pt(xx, yb, hp), Pt(xx, 0, hp + hr)]) { acc.pos.push(...V); acc.col.push(col.r * l, col.g * l, col.b * l); }
            acc.idx.push(q, q + 1, q + 2); }
          const ct = cTeja.clone().multiplyScalar(0.9 + 0.15 * hz(i, 133)), ov = 0.6;
          quad(acc, [Pt(x0 - ov, ya - ov, hp - 0.4), Pt(x1 + ov, ya - ov, hp - 0.4), Pt(x1 + ov, 0, hp + hr), Pt(x0 - ov, 0, hp + hr)], ct, [0.3 * wu(0, -1)[0], 1, 0.3 * wu(0, -1)[2]]);
          quad(acc, [Pt(x1 + ov, yb + ov, hp - 0.4), Pt(x0 - ov, yb + ov, hp - 0.4), Pt(x0 - ov, 0, hp + hr), Pt(x1 + ov, 0, hp + hr)], ct, [0.3 * wu(0, 1)[0], 1, 0.3 * wu(0, 1)[2]]);
          quad(acc, [Pt(-0.6, ya - 0.06, 0), Pt(0.6, ya - 0.06, 0), Pt(0.6, ya - 0.06, 2.0), Pt(-0.6, ya - 0.06, 2.0)], cHueco, wu(0, -1));
          const on = noche && hz(i, 134) < 0.85;
          quad(on ? focos : acc, [Pt(x1 - 2.4, ya - 0.07, 1.0), Pt(x1 - 1.3, ya - 0.07, 1.0), Pt(x1 - 1.3, ya - 0.07, 1.9), Pt(x1 - 2.4, ya - 0.07, 1.9)], on ? cLuz : cHueco, wu(0, -1));
          if (on) brillos.push(Pt(x1 - 1.85, ya - 0.6, 1.45));
        }
        PIS.forEach((q, i) => { plantar[q.id](vegs[i], i); });

        // ================= las caras del bloque: el suelo de cada piso arriba, roca en capas, el agua del mar
        const colCorte = (u, v, z, top) => {
          const d = top - z;
          if (d < 10) { const c = u < USH ? cLodo.clone() : colSuelo(u, v, top).lerp(cHumus, 0.45); return c.multiplyScalar(0.8 + 0.1 * ruido(u, z, 12, 5)); }
          const b = 0.5 + 0.5 * Math.sin(z / 18 + 0.6 * Math.sin(u / 110 + ph) + 2.2 * ruido(u, z, 80, 6));
          return cRocaB.clone().lerp(cRoca2, 0.55 * b).multiplyScalar(0.9 + 0.12 * ruido(u, z, 24, 7));
        };
        const FIL = [0, 0.03, 0.06, 0.2, 0.35, 0.5, 0.65, 0.8, 1];
        const lamina = (acc, Pp, Cc, n) => {
          const R = Pp.length, Cn = Pp[0].length, q0 = acc.pos.length / 3, l = sombra(n[0], n[1], n[2]);
          for (let i = 0; i < R; i++) for (let j = 0; j < Cn; j++) { const c = Cc[i][j]; acc.pos.push(...Pp[i][j]); acc.col.push(c.r * l, c.g * l, c.b * l); }
          for (let i = 0; i + 1 < R; i++) for (let j = 0; j + 1 < Cn; j++) { const a = q0 + i * Cn + j, b = a + 1, c = a + Cn, d = c + 1; acc.idx.push(a, c, b, b, c, d); }
        };
        const cara = (pts, n) => {
          const Pp = [], Cc = [];
          for (const f of FIL) { Pp.push([]); Cc.push([]); }
          for (const [u, v] of pts) {
            const top = h(u, v), zt = Math.max(top, -D + 1), dz = Math.min(10, (zt + D) * 0.3);
            FIL.forEach((f, k) => { const z = k === 0 ? zt : k === 1 ? zt - dz * 0.5 : k === 2 ? zt - dz : (zt - dz) + (-D - (zt - dz)) * ((f - 0.06) / 0.94);
              Pp[k].push(E(u, v, z)); Cc[k].push(colCorte(u, v, z, zt)); });
          }
          lamina(cortes, Pp, Cc, n);
          const Wt = pts.filter(([u, v]) => h(u, v) < 0);
          if (Wt.length > 1) { const Pa = [[], []], Ca = [[], []];
            for (const [u, v] of Wt) { const z = h(u, v); Pa[0].push(E(u, v, 0)); Pa[1].push(E(u, v, z)); const c = cMar.clone().lerp(cFondoMar, 0.25); Ca[0].push(c); Ca[1].push(c.clone().multiplyScalar(0.8)); }
            lamina(agua, Pa, Ca, n); }
        };
        const nF = [uy, 0, ux], nB = [-uy, 0, -ux], nU = [ux, 0, -uy];
        const alo = (v) => { const a = []; for (let i = 0; i <= 500; i++) a.push([-L + 2 * L * i / 500, v]); return a; };
        const ancho = (u) => { const a = []; for (let j = 0; j <= 90; j++) a.push([u, -WV + 2 * WV * j / 90]); return a; };
        cara(alo(-WV), nF); cara(alo(WV), nB); cara(ancho(-L), nU.map((x) => -x)); cara(ancho(L), nU);
        // la tapa del agua: el mar y, a ras, el estero y la bocabarra (lo que la tierra no tapa)
        { const uM = USH + 140, Pp = [], Cc = [];
          for (let j = 0; j <= 30; j++) { const v = -WV + 2 * WV * j / 30, f = [], fc = [];
            for (let i = 0; i <= 50; i++) { const u = -L + (uM + L) * i / 50; f.push(E(u, v, 0)); fc.push(cMar.clone().multiplyScalar(0.95 + 0.08 * ruido(u, v, 90, 8))); }
            Pp.push(f); Cc.push(fc); }
          lamina(agua, Pp, Cc, [0, 1, 0]); }
        // el velo térmico: la tapa y la cara del frente, de cálido (abajo) a frío (arriba)
        const velo = nueva();
        { const colT = (a) => cCal.clone().lerp(cFrio, liso(0.02, 0.95, a / HS));
          const du = 12, dv = 18, nu = Math.ceil((L - USH) / du), nv = Math.ceil(2 * WV / dv), Pp = [], Cc = [];
          for (let j = 0; j <= nv; j++) { const v = -WV + 2 * WV * j / nv, f = [], fc = [];
            for (let i = 0; i <= nu; i++) { const u = USH + (L - USH) * i / nu; f.push(E(u, v, Math.max(0.3, h(u, v)) + 1.2)); fc.push(colT(A(u, v))); }
            Pp.push(f); Cc.push(fc); }
          lamina(velo, Pp, Cc, [0, 1, 0]);
          const Pf = [[], []], Cf = [[], []];
          for (let i = 0; i <= 300; i++) { const u = USH + (L - USH) * i / 300, top = h(u, -WV), c = colT(A(u, -WV));
            Pf[0].push(E(u, -WV - 1.2, Math.max(0, top) + 1.2)); Pf[1].push(E(u, -WV - 1.2, Math.max(0, top) * 0.15)); Cf[0].push(c); Cf[1].push(c.clone().multiplyScalar(0.9)); }
          lamina(velo, Pf, Cf, nF); }

        // ================= las mallas
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        poner(mar, { desfase: 0, textura: 0.3 }, 2);
        const matTapa = tapas.map((acc) => poner(acc, { desfase: 0, textura: 0.4 }, 2));
        poner(cortes, {}, 3);
        const matVeg = vegs.map((acc) => { if (!acc.idx.length) return null; malla.marcarGrupo(acc, 0, 1); return poner(acc, { grupos: 1 }, 3); });
        if (focos.idx.length) malla.marcarGrupo(focos, 0, 1);
        const matFoc = poner(focos, { desfase: 2, grupos: 1 }, 4); if (matFoc) matFoc.uniforms.uBrillo.value = 1.7;
        poner(agua, { alfa: oscuro ? 0.62 : 0.55, desfase: 2 }, 7);
        let matVelo = null, meshVelo = null;
        if (velo.idx.length) { matVelo = malla.material({ alfa: 0.5, desfase: 3 }); meshVelo = malla.poner(velo, matVelo, 8); meshVelo.visible = false; }

        // ================= la lancha a remo (genérica) que va y viene por el estero
        let lancha = null;
        if (p.aldea && IDX.manglar !== undefined) {
          const acc = nueva(), m = (x, y, z) => [x * M, y * M, z * M], Lb = 6, Wb = 1.3, Hb = 0.8;
          const casco = [[-Lb, 0, 0], [-Lb * 0.6, 0, Wb], [Lb * 0.7, 0, Wb], [Lb, 0, 0], [Lb * 0.7, 0, -Wb], [-Lb * 0.6, 0, -Wb]];
          for (let k = 0; k < 6; k++) { const a = casco[k], b = casco[(k + 1) % 6], nx = (a[2] + b[2]), nz = -(a[0] + b[0]) * 0.1;
            quad(acc, [m(a[0] * 0.8, -Hb, a[2] * 0.6), m(b[0] * 0.8, -Hb, b[2] * 0.6), m(b[0], Hb * 0.5, b[2]), m(a[0], Hb * 0.5, a[2])], cMadera, [nx, 0.3, nz]); }
          quad(acc, [m(-Lb * 0.55, 0.1, -Wb * 0.85), m(Lb * 0.65, 0.1, -Wb * 0.85), m(Lb * 0.65, 0.1, Wb * 0.85), m(-Lb * 0.55, 0.1, Wb * 0.85)], cHueco.clone().lerp(cMadera, 0.5), [0, 1, 0]);
          palo(acc, m(-0.3, 0.6, -0.4), m(-0.8, 0, -3.4), 0.12, cMadera); palo(acc, m(-0.3, 0.6, 0.4), m(-0.8, 0, 3.4), 0.12, cMadera);
          const mat = malla.material({}); mats.push(mat); const mesh = malla.poner(acc, mat, 5);
          lancha = { mesh };
        }

        // ================= lo que se mueve: la niebla y las ventanas
        const uPx = { value: 1 }, uT = { value: 0 }, puntos = [];
        const mkPts = (n, vs, fs, attrs, orden, aditivo) => {
          const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
          for (const [nm, d] of attrs) g.setAttribute(nm, new THREE.BufferAttribute(new Float32Array(n * d), d));
          const mat = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uM: { value: M }, cA: { value: cNube.clone() }, cB: { value: cLuz.clone() }, uK: { value: 1 } },
            transparent: true, depthWrite: false, blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending, vertexShader: vs, fragmentShader: sRGB + fs });
          const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); puntos.push(mat); return { g, mat, m };
        };
        let ventanas = null;
        if (brillos.length) {
          const B = mkPts(brillos.length,
            "uniform float uPx, uT, uM; attribute float aF; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(4.0 * uM * uPx / max(1e-3, -mv.z), 1.5, 26.0); vA = 0.85 + 0.1 * sin(uT * 6.1 + aF * 40.0); }",
            "uniform vec3 cB; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.55 * uK * vA * exp(-r * r * 4.5); gl_FragColor = vec4(srgb(cB) * a, a); }", [["aF", 1]], 9, true);
          brillos.forEach((b, i) => { B.g.attributes.position.array.set(b, i * 3); B.g.attributes.aF.array[i] = hz(i, 140); });
          ventanas = B;
        }
        // la niebla: grupos de bocanadas pegados al bosque nuboso (y unos bancos chicos en el pinar bajo)
        let niebla = null;
        const NB = clamp(p.niebla, 0, 1);
        if (NB > 0 && (IDX.nuboso !== undefined || IDX.pinar !== undefined)) {
          const G = [], NPu = 9;
          const banda = (q, n, k0_, a0, a1, peso) => { for (let a = 0; a < n; a++) {
            const al = q.desde_m + (q.hasta_m - q.desde_m) * (a0 + (a1 - a0) * hz(a + k0_, 150));
            G.push({ u: uDe(al, HS), q0: hz(a + k0_, 151), off: 14 + 22 * hz(a + k0_, 152), peso, ph2: TAU * hz(a + k0_, 153), piso: IDX[q.id],
              p: Array.from({ length: NPu }, (_, b) => ({ du: (hz((a + k0_) * 31 + b, 154) - 0.5) * 120, dv: (hz((a + k0_) * 31 + b, 155) - 0.5) * 110, dz: (hz((a + k0_) * 31 + b, 156) - 0.3) * 18, s: 70 + 60 * hz((a + k0_) * 31 + b, 157) })) }); } };
          if (IDX.nuboso !== undefined) banda(PIS[IDX.nuboso], Math.round(14 + 20 * NB), 0, 0.15, 0.95, 1);
          if (IDX.pinar !== undefined) banda(PIS[IDX.pinar], Math.round(3 + 5 * NB), 500, 0.0, 0.4, 0.55);
          const N = mkPts(G.length * NPu,
            "uniform float uPx; attribute float aS, aA; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.003 ? clamp(aS * uPx / max(1e-3, -mv.z), 2.0, 460.0) : 0.0; vA = aA; }",
            "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * vA * exp(-r * r * 2.4); if (a < 0.004) discard; gl_FragColor = vec4(srgb(cA * (1.04 - 0.12 * r)), a); }",
            [["aS", 1], ["aA", 1]], 11, false);
          N.mat.uniforms.cA.value.multiplyScalar(noche ? 0.5 : 1); N.mat.uniforms.uK.value = (noche ? 0.3 : 0.4) * (0.45 + 0.55 * NB);
          niebla = { G, NPu, g: N.g };
        }
        const est = { id: p.id, M, mats, matTapa, matVeg, matFoc, matVelo, meshVelo, puntos, uPx, uT, niebla, ventanas, lancha, E, W2, h, A, PIS, NP, IDX, TALLA, HS, ph, ux, uy,
          e0: clamp(p.encendido, 0, 1), t0: clamp(p.termica, 0, 1) };
        MAQ.PISOSALTITUD.piezas[p.id] = { E, W2, h, altitud: A, uDe: (a) => uDe(a, HS), pisos: PIS, encendido: () => est.eK || [], termica: () => est.tK || 0 };
        return est;
      });
    },
    en(t, lista, ctx) {
      const { clamp, malla } = ctx;
      const AN = MAQ.ANIMAR;
      const sobre = (u) => (AN && AN.sobrepaso ? AN.sobrepaso(u, 1.2) : u * u * (3 - 2 * u));
      const liso_ = (a, b, x) => { const v = clamp((x - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        // las fases: el evento decide (si escribió algo), si no, el parámetro
        const fE = ctx.fase(s.id, "encender"), fT = ctx.fase(s.id, "termica");
        const E = fE > 0 ? clamp(fE, 0, 1) : s.e0, T = fT > 0 ? clamp(fT, 0, 1) : s.t0;
        const gris = s.cGris || (s.cGris = ctx.tonos.muro.clone().lerp(ctx.tonos.asfalto, 0.5).multiplyScalar(ctx.ES.modo === 1 ? 0.9 : 0.82));
        const cal = s.cCal || (s.cCal = ctx.tonos.mal.clone().lerp(ctx.tonos.medio, 0.45));
        const fri = s.cFri || (s.cFri = ctx.tonos.agua.clone().lerp(ctx.lin(ctx.COL.costa || ctx.COL.secundario), 0.35));
        const eK = [];
        for (let i = 0; i < s.NP; i++) {
          const e = clamp(E * s.NP - i, 0, 1), ee = liso_(0, 1, e); eK.push(e);
          const wOff = (1 - ee) * 0.8, wT = 0.42 * T * ee, w = Math.min(1, wOff + wT);
          const q = s.PIS[i], mid = 0.5 * (q.desde_m + q.hasta_m), cT = cal.clone().lerp(fri, liso_(0.02, 0.95, mid / s.HS));
          const cTi = w > 0 ? gris.clone().multiplyScalar(wOff / Math.max(1e-6, wOff + wT)).add(cT.multiplyScalar(wT / Math.max(1e-6, wOff + wT))) : gris;
          for (const m of [s.matTapa[i], s.matVeg[i]]) {
            if (!m) continue;
            m.uniforms.uTinte.value = m === s.matTapa[i] ? wOff : w;
            m.uniforms.cTinte.value.copy(m === s.matTapa[i] ? gris : cTi);
            m.uniforms.uBrillo.value = 1 + 0.3 * kb;
          }
          if (s.matVeg[i]) malla.hundir(s.matVeg[i], 1, (1 - sobre(e)) * (s.TALLA[i] + 4) * s.M);
          if (q.id === "manglar" && s.matFoc) { malla.hundir(s.matFoc, 1, (1 - sobre(e)) * (s.TALLA[i] + 4) * s.M); }
        }
        s.eK = eK; s.tK = T;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo && !s.matTapa.includes(m) && !s.matVeg.includes(m) && m !== s.matFoc) m.uniforms.uBrillo.value = 1 + 0.3 * kb;
        if (s.matVelo) { s.meshVelo.visible = T > 0.002; s.matVelo.uniforms.uAlfa.value = 0.42 * T; }
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        const eMang = s.IDX.manglar !== undefined ? eK[s.IDX.manglar] : 1;
        if (s.ventanas) s.ventanas.mat.uniforms.uK.value = liso_(0.6, 1, eMang);
        // la lancha: va y viene por el estero (un viaje cada 90 s), meciéndose
        if (s.lancha) {
          const ph = s.ph, w = TAU * t / 90, v = -WV + 70 + (2 * WV - 140) * (0.5 - 0.5 * Math.cos(w)), dir = Math.sin(w) >= 0 ? 1 : -1;
          const u = ue(v, ph), u2 = ue(v + dir * 2, ph), P = s.E(u, v, 0.15 + 0.12 * Math.sin(1.7 * t));
          const du = u2 - u, dv = dir * 2, dx = (du * s.ux - dv * s.uy), dy = (du * s.uy + dv * s.ux);
          s.lancha.mesh.position.set(P[0], P[1], P[2]);
          s.lancha.mesh.rotation.set(0.03 * Math.sin(1.3 * t), Math.atan2(dy, dx), 0.04 * Math.sin(1.7 * t + 0.5), "YXZ");
          s.lancha.mesh.visible = eMang > 0.5;
        }
        if (s.niebla) {
          const { G, NPu, g } = s.niebla, P = g.attributes.position.array, S = g.attributes.aS.array, Aa = g.attributes.aA.array;
          const SPAN = 2 * WV - 80, VEL = 3.2;
          G.forEach((gr, a) => {
            const q = ((gr.q0 + t * VEL / SPAN) % 1 + 1) % 1, vc = -WV + 40 + q * SPAN, uc = gr.u + 26 * Math.sin(t * 0.07 + gr.ph2);
            const ep = eK[gr.piso] || 0, fin = liso_(0, 0.12, q) * (1 - liso_(0.88, 1, q));
            gr.p.forEach((pf, k) => {
              const u = uc + pf.du, v = vc + pf.dv, i = a * NPu + k, base = Math.max(0, s.h(u, v));
              P.set(s.E(u, v, base + gr.off + pf.dz + 6 * Math.sin(t * 0.11 + pf.du)), i * 3); S[i] = pf.s * s.M;
              Aa[i] = gr.peso * fin * liso_(0.3, 1, ep) * (1 - liso_(WV - 50, WV, Math.abs(v)));
            });
          });
          g.attributes.position.needsUpdate = true; g.attributes.aS.needsUpdate = true; g.attributes.aA.needsUpdate = true;
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
