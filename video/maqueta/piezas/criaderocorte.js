// Pieza «criaderocorte» (ficha: criaderocorte.json; reglas: scripts/maqueta_tipos/criaderocorte.py): un recipiente de agua
// cortado de frente y AGRANDADO (esquema, no a escala) con el ciclo del zancudo adentro. Sin lugar real.
// - EL LUGAR: una losa de patio de cemento con su desagüe y, detrás, el muro de la casa con su zócalo y una lámpara (de noche).
// - EL RECIPIENTE (`recipiente`): un tonel genérico oscuro con aros, una llanta acostada (el agua en el fondo de su hueco) o un
//   depósito de cemento; la mitad de delante quitada: se ven la pared de adentro, el fondo, el borde y la SECCIÓN cortada,
//   clara. Con `tapa` (tonel y pila), una tapa ajustada encima.
// - ADENTRO: el agua estancada, translúcida, con su línea de nivel en la pared; la FILA DE HUEVOS (uno por uno, alargados,
//   negros; blancos al ponerse) a milímetros sobre el agua baja; LARVAS colgadas casi verticales de la superficie (cabeza,
//   tórax, abdomen de segmentos y sifón corto) que se retuercen; PUPAS que flotan con dos tubos en la superficie y paletas
//   al final del abdomen (forma genérica); el ADULTO negro con marcas blancas, la lira clara en el tórax y anillos claros en
//   las patas; motas claras y chatas (sin contorno) que flotan en el agua solo desde «eclosionar» y se van con
//   «cepillar» o «secar» en 1: antes de eclosionar el agua se ve limpia.
// - LAS FASES (la fase manda: si un evento la escribe en el cuadro, vale lo escrito; si no, el parámetro del mismo nombre):
//   «nivel» el agua sube de bajo la fila a cubrirla · «poner» la hembra llega, se posa y pone a lo largo de la fila (con tapa:
//   se posa sobre la tapa y se va) · «eclosionar» los huevos cubiertos se abren y salen las larvas · «pupar» las larvas se
//   vuelven pupas · «emerger» de la pupa sale el adulto, salta a la pared, se posa y vuela · «secar» el agua baja casi al
//   fondo (los huevos quedan en la pared seca) · «cepillar» un cepillo raspa la pared y desprende los huevos.
// Publica MAQ.CRIADEROCORTE (geo, pared, dentro y piezas[id].estado(t)). Seek puro; sin colores escritos; sin texto en el 3D.
(function (MAQ) {
  const PI = Math.PI, ZB = 0.05, LOSA = 2.3;
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const mix = (a, b, k) => a + (b - a) * k;
  // la geometría (la misma cuenta en criaderocorte.py)
  const geo = (rec, alto) => {
    let g;
    if (rec === "pila") { g = { H: 0.55 * alto, A: 0.75 * alto, B: 0.5 * alto, w: 0.08 * alto / 2.4 + 0.04 }; g.zF = ZB + 0.1; g.zT = ZB + g.H; g.Rx = g.A + g.w; }
    else if (rec === "llanta") { const rt = 0.3 * alto; g = { rt, rc: 0.84 * rt, Rm: 0.6 * alto, zc: ZB + rt, slit: 0.45 }; g.zF = g.zc - g.rc; g.zT = g.zc - g.rc * Math.sin(g.slit); g.Rx = g.Rm + rt; }
    else { g = { H: alto, R: 0.46 * alto, w: 0.022 * alto }; g.zF = ZB + 0.06; g.zT = ZB + alto; g.Rx = g.R + g.w; }
    const sp = g.zT - g.zF;
    if (rec === "llanta") Object.assign(g, { zLow: g.zF + 0.42 * sp, zEgg: g.zF + 0.52 * sp, zHigh: g.zF + 0.8 * sp, zDry: g.zF + 0.12 * sp });
    else Object.assign(g, { zLow: g.zF + 0.38 * sp, zEgg: g.zF + 0.43 * sp, zHigh: g.zF + 0.55 * sp, zDry: g.zF + 0.07 * sp });
    g.rec = rec; g.s = 0.17 * alto; g.alto = alto;
    return g;
  };
  const pared = (g, th, z) => {
    if (g.rec === "pila") return 1 / Math.max(Math.abs(Math.cos(th)) / g.A, Math.sin(th) / g.B, 1e-6);
    if (g.rec === "llanta") return g.Rm + Math.sqrt(Math.max(0, g.rc * g.rc - (z - g.zc) * (z - g.zc)));
    return g.R;
  };
  const dentro = (g, th, z) => g.rec === "llanta" ? g.Rm - Math.sqrt(Math.max(0, g.rc * g.rc - (z - g.zc) * (z - g.zc))) : 0;
  // vectores en el marco local [l, f, z]
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const nrm = (a) => { const n = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / n, a[1] / n, a[2] / n]; };
  const lerp3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
  const UP = [0, 0, 1];
  MAQ.CRIADEROCORTE = { geo, pared, dentro, ZB, piezas: {} };

  MAQ.PIEZAS.criaderocorte = {
    orden: 8,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, metros, clamp } = ctx;
      MAQ.CRIADEROCORTE.piezas = {};
      const noche = !!ES.noche;
      const ico1 = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      const ico0 = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
      const claroB = lum(tonos.muro) >= lum(tonos.linea) ? tonos.muro : tonos.linea;
      const tintaB = lum(tonos.muro) >= lum(tonos.linea) ? tonos.linea : tonos.muro;
      // ---- los tonos (todos del estilo)
      const cClaro = claroB.clone().lerp(tonos.arena, 0.12);
      const cNegro = tintaB.clone().lerp(tonos.asfalto, 0.3).multiplyScalar(0.32);
      const cTonelIn = claroB.clone().lerp(tintaB, 0.5).lerp(tonos.agua, 0.08);
      const cTonelOut = claroB.clone().lerp(tintaB, 0.68).lerp(tonos.agua, 0.1);
      const cAro = cTonelOut.clone().multiplyScalar(0.8);
      const cCemento = tonos.pavimento.clone().lerp(claroB, 0.25), cCementoIn = cCemento.clone().lerp(tintaB, 0.25);
      const cHule = tintaB.clone().lerp(tonos.asfalto, 0.5).multiplyScalar(0.55), cHuleIn = cHule.clone().lerp(claroB, 0.25);
      const cSeccion = claroB.clone().lerp(tonos.arena, 0.3);
      const cLosa = tonos.pavimento.clone(), cMuro = tonos.muro.clone().lerp(tonos.arena, 0.15), cZocalo = tonos.techo.clone().lerp(tonos.muro, 0.35);
      const cAgua = tonos.agua.clone().lerp(claroB, 0.12), cNivel = claroB.clone().lerp(tonos.agua, 0.35);
      const cLarva = (lum(tonos.agua) > 0.2 ? tintaB.clone().lerp(claroB, 0.22) : claroB.clone().lerp(tintaB, 0.3)).lerp(tonos.techo, 0.18), cLarvaC = cLarva.clone().multiplyScalar(0.55);
      const cPupa = tintaB.clone().lerp(claroB, 0.22).lerp(tonos.techo, 0.12).multiplyScalar(0.7), cExuvia = cPupa.clone().lerp(claroB, 0.35);
      const cAla = claroB.clone().lerp(tonos.agua, 0.2), cMota = tonos.agua.clone().lerp(claroB, 0.8);
      const cCabeza = tonos.techo.clone().lerp(claroB, 0.25), cCerda = claroB.clone().lerp(tonos.arena, 0.4), cMango = tonos.secundario.clone().lerp(tintaB, 0.3);
      const cLampara = claroB.clone().lerp(tonos.arena, 0.5);

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K;
        const r = p.rumbo * PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const y0 = ctx.suelo(p.x, p.y);
        const g = geo(p.recipiente, p.alto_m), s = g.s, alto = g.alto;
        const tapa = !!p.tapa && g.rec !== "llanta";
        // de local [l, f, z] (m) a la escena; una normal local a la de la escena
        const E = (q) => [p.x + (q[1] * ux - q[0] * uy) * M, y0 + q[2] * M, -(p.y + (q[1] * uy + q[0] * ux) * M)];
        const NS = (n) => [n[1] * ux - n[0] * uy, n[2], -(n[1] * uy + n[0] * ux)];
        const luzDe = (n) => { const m = NS(n); return sombra(m[0], m[1], m[2]); };
        const nueva = () => ({ pos: [], col: [], idx: [] });
        const vert = (acc, q, c, k) => { const e = E(q); acc.pos.push(e[0], e[1], e[2]); acc.col.push(c.r * k, c.g * k, c.b * k); };
        // una cara de 3 o 4 puntos locales; su normal se aleja de `ref` (sgn 1) o va hacia él (sgn −1)
        const cara = (acc, Q, c, ref, sgn = 1, plana = 0) => {
          let n = Q.length === 4 ? cross(sub(Q[2], Q[0]), sub(Q[3], Q[1])) : cross(sub(Q[1], Q[0]), sub(Q[2], Q[0]));
          n = nrm(n);
          if (ref) { let m = [0, 0, 0]; for (const q of Q) m = add(m, q); m = mul(m, 1 / Q.length); if (dot(n, sub(m, ref)) * sgn < 0) n = mul(n, -1); }
          const k = plana + (1 - plana) * luzDe(n), q0 = acc.pos.length / 3;
          for (const q of Q) vert(acc, q, c, k);
          acc.idx.push(q0, q0 + 1, q0 + 2); if (Q.length === 4) acc.idx.push(q0, q0 + 2, q0 + 3);
        };
        // una superficie P(u, v) en nu × nv caras; col(i, j) o un color; ref(u, v) = el punto del que se aleja (o al que va) la normal
        const superficie = (acc, nu, nv, P, col, ref, sgn = 1) => {
          const G = [];
          for (let i = 0; i <= nu; i++) { const fila = []; for (let j = 0; j <= nv; j++) fila.push(P(i / nu, j / nv)); G.push(fila); }
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
            const c = typeof col === "function" ? col(i, j) : col;
            cara(acc, [G[i][j], G[i + 1][j], G[i + 1][j + 1], G[i][j + 1]], c, ref((i + 0.5) / nu, (j + 0.5) / nv), sgn);
          }
        };
        const elipse = (acc, C, a1, a2, a3, c, plana = 0.3, tri = ico1) => {
          for (let i = 0; i < tri.length; i += 9) {
            const Q = [];
            for (let j = 0; j < 9; j += 3) Q.push(add(C, add(mul(a1, tri[i + j]), add(mul(a2, tri[i + j + 1]), mul(a3, tri[i + j + 2])))));
            cara(acc, Q, c, C, 1, plana);
          }
        };
        const tubo = (acc, A, B, r0, r1, n, c) => {
          const d = nrm(sub(B, A)), p1 = nrm(Math.abs(d[2]) < 0.9 ? cross(d, UP) : cross(d, [1, 0, 0])), p2 = cross(d, p1);
          const anillo = (C0, rr, i) => { const t = 2 * PI * i / n; return add(C0, add(mul(p1, Math.cos(t) * rr), mul(p2, Math.sin(t) * rr))); };
          const mid = lerp3(A, B, 0.5);
          for (let i = 0; i < n; i++) cara(acc, [anillo(A, r0, i), anillo(A, r0, i + 1), anillo(B, r1, i + 1), anillo(B, r1, i)], c, mid, 1, 0.15);
        };
        // una caja: centro y tres semiejes
        const caja = (acc, C, a1, a2, a3, c) => {
          const V = (x, y, z) => add(C, add(mul(a1, x), add(mul(a2, y), mul(a3, z))));
          const F = [[[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]], [[-1, -1, -1], [-1, 1, -1], [-1, 1, 1], [-1, -1, 1]],
            [[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]],
            [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1]]];
          for (const q of F) cara(acc, q.map((e) => V(...e)), c, C, 1);
        };
        // la pared: un punto, su normal hacia adentro y su tangente horizontal
        const W = (th, z, frac = 1) => { const r0 = dentro(g, th, z), r1 = pared(g, th, z), rr = r0 + (r1 - r0) * frac; return [rr * Math.cos(th), -rr * Math.sin(th), z]; };
        const nIn = (th, z) => {
          if (g.rec === "llanta") return nrm(sub([g.Rm * Math.cos(th), -g.Rm * Math.sin(th), g.zc], W(th, z)));
          if (g.rec === "pila") { if (Math.sin(th) / g.B >= Math.abs(Math.cos(th)) / g.A) return [0, 1, 0]; return [-Math.sign(Math.cos(th)), 0, 0]; }
          return [-Math.cos(th), Math.sin(th), 0];
        };
        const tH = (th) => { const t = [-Math.sin(th), -Math.cos(th), 0]; return nrm(t); };
        const suelo = (l, f) => {
          if (g.rec !== "llanta") return g.zF;
          const rr = Math.hypot(l, f) - g.Rm; return g.zc - Math.sqrt(Math.max(0, g.rc * g.rc - rr * rr));
        };

        // ================= lo fijo
        const fijo = nueva(), secc = nueva(), losa = nueva(), luces = nueva();
        const L = LOSA * g.Rx, F0 = -0.95 * L, F1 = 0.85 * L;
        caja(losa, [0, (F0 + F1) / 2, ZB / 2], [L, 0, 0], [0, (F1 - F0) / 2, 0], [0, 0, ZB / 2], cLosa);
        // el desagüe: una rejilla oscura en la losa, adelante a la izquierda
        const dl = 0.62 * L, df = 0.5 * F1;
        caja(fijo, [dl, df, ZB + 0.004], [0.16, 0, 0], [0, 0.16, 0], [0, 0, 0.004], tonos.asfalto.clone().multiplyScalar(0.7));
        for (let i = -2; i <= 2; i++) caja(fijo, [dl + i * 0.055, df, ZB + 0.009], [0.012, 0, 0], [0, 0.14, 0], [0, 0, 0.003], cLosa.clone().multiplyScalar(0.85));
        // el muro de la casa, detrás, con zócalo, remate y una lámpara
        const hm = g.zT + 0.9 * alto / 2.4 + 0.4, fm = F0 - 0.08;
        caja(fijo, [0, fm, hm / 2], [L, 0, 0], [0, 0.08, 0], [0, 0, hm / 2], cMuro);
        caja(fijo, [0, fm + 0.09, 0.2], [L, 0, 0], [0, 0.02, 0], [0, 0, 0.2], cZocalo);
        caja(fijo, [0, fm + 0.02, hm + 0.03], [L + 0.05, 0, 0], [0, 0.12, 0], [0, 0, 0.035], cZocalo.clone().multiplyScalar(0.9));
        const lam = [-0.72 * L, fm + 0.14, hm - 0.45];
        caja(fijo, lam, [0.1, 0, 0], [0, 0.06, 0], [0, 0, 0.09], cZocalo);
        { const q = luces.pos.length / 3; elipse(luces, add(lam, [0, 0.08, -0.06]), [0.07, 0, 0], [0, 0.07, 0], [0, 0, 0.07], cLampara, 0.6, ico0); malla.marcarLuz(luces, q, noche ? 1 : 0); }
        const ladoSec = (pts) => { const q = secc.pos.length / 3; cara(secc, pts, cSeccion, add(pts[0], [0, -1, 0]), 1, 0.25); malla.marcarLuz(secc, q, noche ? 0.45 : 0); };

        if (g.rec === "tonel") {
          const R = g.R, w = g.w;
          const Ro = (z) => R + w + 0.022 * alto * (Math.exp(-(((z - ZB - 0.3 * g.H) / (0.025 * alto)) ** 2)) + Math.exp(-(((z - ZB - 0.7 * g.H) / (0.025 * alto)) ** 2)))
            + 0.012 * alto * liso(g.zT - 0.05 * alto, g.zT, z);
          const NU = 40, NZ = 48;
          superficie(fijo, NU, 8, (u, v) => [R * Math.cos(PI * u), -R * Math.sin(PI * u), mix(g.zF, g.zT, v)], cTonelIn, (u, v) => [0, 0, mix(g.zF, g.zT, v)], -1);
          superficie(fijo, NU, NZ, (u, v) => { const z = mix(ZB, g.zT, v), ro = Ro(z); return [ro * Math.cos(PI * u), -ro * Math.sin(PI * u), z]; },
            (i, j) => { const z = mix(ZB, g.zT, (j + 0.5) / NZ); return Ro(z) > R + w + 0.008 * alto ? cAro : cTonelOut; }, (u, v) => [0, 0, mix(ZB, g.zT, v)], 1);
          superficie(fijo, NU, 1, (u, v) => { const rr = mix(R, Ro(g.zT), v); return [rr * Math.cos(PI * u), -rr * Math.sin(PI * u), g.zT]; }, cTonelOut, () => [0, 0, -10], 1);
          superficie(fijo, NU, 4, (u, v) => [R * v * Math.cos(PI * u), -R * v * Math.sin(PI * u), g.zF], cTonelIn.clone().multiplyScalar(0.85), () => [0, 0, -10], 1);
          // la sección cortada: las dos paredes (con el perfil de los aros) y el fondo
          for (const sg of [1, -1]) for (let j = 0; j < NZ; j++) {
            const za = mix(ZB, g.zT, j / NZ), zb = mix(ZB, g.zT, (j + 1) / NZ), ra = j === 0 ? 0 : R, rb = R;
            ladoSec([[sg * (za < g.zF ? 0 : ra), 0, za], [sg * Ro(za), 0, za], [sg * Ro(zb), 0, zb], [sg * (zb <= g.zF ? 0 : rb), 0, zb]]);
          }
          if (tapa) {
            const rt = Ro(g.zT) + 0.02 * alto, z0 = g.zT, z1 = g.zT + 0.035 * alto;
            superficie(fijo, NU, 2, (u, v) => [rt * v * Math.cos(PI * u), -rt * v * Math.sin(PI * u), z1], cTonelOut.clone().multiplyScalar(1.1), () => [0, 0, -10], 1);
            superficie(fijo, NU, 1, (u, v) => [rt * Math.cos(PI * u), -rt * Math.sin(PI * u), mix(z0 - 0.03 * alto, z1, v)], cAro, () => [0, 0, z1], 1);
            ladoSec([[-rt, 0, z0 - 0.03 * alto], [rt, 0, z0 - 0.03 * alto], [rt, 0, z1], [-rt, 0, z1]]);
          }
        } else if (g.rec === "pila") {
          const A = g.A, B = g.B, w = g.w;
          const muro = (a, b, z0, z1, c, ref, sg) => superficie(fijo, 6, 4, (u, v) => [mix(a[0], b[0], u), mix(a[1], b[1], u), mix(z0, z1, v)], c, () => ref, sg);
          muro([-A, -B], [A, -B], g.zF, g.zT, cCementoIn, [0, 0, 1], 1);
          muro([A, -B], [A, 0], g.zF, g.zT, cCementoIn, [0, 0, 1], -1);
          muro([-A, -B], [-A, 0], g.zF, g.zT, cCementoIn, [0, 0, 1], -1);
          superficie(fijo, 6, 4, (u, v) => [mix(-A, A, u), mix(-B, 0, v), g.zF], cCementoIn.clone().multiplyScalar(0.9), () => [0, 0, -10], 1);
          muro([-A - w, -B - w], [A + w, -B - w], ZB, g.zT, cCemento, [0, 0, 1], 1);
          muro([A + w, -B - w], [A + w, 0], ZB, g.zT, cCemento, [0, 0, 1], 1);
          muro([-A - w, -B - w], [-A - w, 0], ZB, g.zT, cCemento, [0, 0, 1], 1);
          for (const [a, b, c2, d] of [[[-A - w, -B - w], [A + w, -B - w], [A + w, -B], [-A - w, -B]], [[A, -B], [A + w, -B], [A + w, 0], [A, 0]], [[-A - w, -B], [-A, -B], [-A, 0], [-A - w, 0]]])
            cara(fijo, [[...a, g.zT], [...b, g.zT], [...c2, g.zT], [...d, g.zT]], cCemento.clone().multiplyScalar(1.08), [0, -0.5, -10], 1);
          for (const sg of [1, -1]) ladoSec([[sg * A, 0, ZB], [sg * (A + w), 0, ZB], [sg * (A + w), 0, g.zT], [sg * A, 0, g.zT]]);
          ladoSec([[-A, 0, ZB], [A, 0, ZB], [A, 0, g.zF], [-A, 0, g.zF]]);
          if (tapa) {
            const z0 = g.zT, z1 = g.zT + 0.04 * alto;
            caja(fijo, [0, -(B + w) / 2 - 0.01, (z0 + z1) / 2], [A + w + 0.03, 0, 0], [0, (B + w) / 2 + 0.01, 0], [0, 0, (z1 - z0) / 2], cCemento.clone().lerp(tintaB, 0.15));
            ladoSec([[-A - w - 0.03, 0.001, z0], [A + w + 0.03, 0.001, z0], [A + w + 0.03, 0.001, z1], [-A - w - 0.03, 0.001, z1]]);
          }
        } else {
          // la llanta acostada: la goma (un toro sin la ranura de adentro) y su hueco
          const { Rm, rt, rc, zc, slit } = g, f0 = -(PI - slit), f1 = PI - slit;
          const T = (th, rho, ph) => { const rr = Rm + rho * Math.cos(ph); return [rr * Math.cos(th), -rr * Math.sin(th), zc + rho * Math.sin(ph)]; };
          const ctr = (th) => [Rm * Math.cos(th), -Rm * Math.sin(th), zc];
          const NU = 48, NV = 24;
          superficie(fijo, NU, NV, (u, v) => T(PI * u, rt, mix(f0, f1, v)), (i, j) => { const ph = mix(f0, f1, (j + 0.5) / NV); return Math.abs(ph) < 0.75 && (i % 2) ? cHule.clone().multiplyScalar(0.7) : cHule; }, (u) => ctr(PI * u), 1);
          superficie(fijo, NU, NV, (u, v) => T(PI * u, rc, mix(f0, f1, v)), cHuleIn, (u) => ctr(PI * u), -1);
          for (const ph of [f0, f1]) superficie(fijo, NU, 1, (u, v) => T(PI * u, mix(rc, rt, v), ph), cHule, (u) => T(PI * u, (rc + rt) / 2, ph - 0.3 * Math.sign(ph)), 1);
          for (const sg of [1, -1]) for (let j = 0; j < NV; j++) {
            const pa = mix(f0, f1, j / NV), pb = mix(f0, f1, (j + 1) / NV), P = (rho, ph) => { const q = T(0, rho, ph); return [sg * q[0], 0, q[2]]; };
            ladoSec([P(rc, pa), P(rt, pa), P(rt, pb), P(rc, pb)]);
          }
        }
        const matFijo = malla.material({ textura: 0.18 }); malla.poner(fijo, matFijo, 3);
        const matSec = malla.material({ textura: 0.08, luz: true }); malla.poner(secc, matSec, 4);
        const matLosa = malla.material({ textura: 0.25, juntas: 0.6 }); malla.poner(losa, matLosa, 2);
        const matLuz = malla.material({ luz: true }); malla.poner(luces, matLuz, 4);

        // ================= lo que vive: los huevos, las larvas y la pupa del adulto (azar fijo)
        const NH = p.huevos, NL = p.larvas, LH = 0.034 * alto, RH = 0.011 * alto, LB = 0.13 * alto, RP = 0.06 * alto;
        const th0 = g.rec === "pila" ? 0.24 * PI : 0.2 * PI, th1 = PI - th0;
        const huevos = [];
        for (let i = 0; i < NH; i++) {
          const th = th0 + (th1 - th0) * (i + 0.5 + 0.35 * (hz(i, 1) - 0.5)) / NH;
          huevos.push({ th, z: g.zEgg + (hz(i, 2) - 0.5) * 0.014 * alto, giro: (hz(i, 3) - 0.5) * 1.0, ab: hz(i, 4), pi: 0.15 + 0.7 * i / NH, largo: 0.85 + 0.3 * hz(i, 5) });
        }
        const PUPA = { th: 0.32 * PI, fr: 0.55 };
        const frLo = g.rec === "llanta" ? 0.3 : 0.18, frHi = g.rec === "llanta" ? 0.72 : 0.85;
        const larvas = [];
        const ptA = (th, fr) => W(th, g.zHigh, fr);
        for (let j = 0, k = 0; j < NL && k < 400; k++) {
          const th = 0.16 * PI + 0.68 * PI * hz(k, 11), fr = frLo + (frHi - frLo) * hz(k, 12), q = ptA(th, fr);
          if (Math.hypot(q[0] - ptA(PUPA.th, PUPA.fr)[0], q[1] - ptA(PUPA.th, PUPA.fr)[1]) < 0.16 * alto) continue;
          if (larvas.some((o) => Math.hypot(q[0] - ptA(o.th, o.fr)[0], q[1] - ptA(o.th, o.fr)[1]) < 0.085 * alto)) continue;
          larvas.push({ th, fr, az: hz(k, 13) * 2 * PI, ph: hz(k, 14) * 2 * PI, w: 4.5 + 2.5 * hz(k, 15), tilt: 0.25 + 0.2 * hz(k, 16), ej: 0.1 + 0.8 * (j + 0.5) / NL, uj: hz(k, 17) });
          j++;
        }
        const motas = [];
        for (let i = 0; i < 36; i++) motas.push({ th: 0.08 * PI + 0.84 * PI * hz(i, 21), fr: 0.1 + 0.85 * hz(i, 22), h: hz(i, 23), ph: hz(i, 24) * 2 * PI });

        // las mallas que cambian cada cuadro
        const matDyn = malla.material({}), matAgua = malla.material({ alfa: 0.32, desfase: 1 }), matAla = malla.material({ alfa: 0.5 }), matNivel = malla.material({ desfase: 2 }), matMotas = malla.material({ alfa: 0.6, desfase: 1 });
        const mallas = { dyn: [matDyn, 5], agua: [matAgua, 7], ala: [matAla, 8], nivel: [matNivel, 6], motas: [matMotas, 7] }, M3 = {};
        const poner = (nombre, acc) => {
          const [mat, orden] = mallas[nombre];
          if (M3[nombre]) { M3[nombre].geometry.dispose(); ctx.scene.remove(M3[nombre]); M3[nombre] = null; }
          if (acc.idx.length) M3[nombre] = malla.poner(acc, mat, orden);
        };

        // ---- el zancudo: P = centro del tórax, fwd = hacia la cabeza, dor = el lomo; modo «posado» | «vuelo»; alas 0 plegadas · 1 batiendo
        const zancudo = (acc, ala, P, fwd0, dor0, modo, alas, t, semA) => {
          const fwd = nrm(fwd0), dor = nrm(sub(dor0, mul(fwd, dot(dor0, fwd)))), lado = nrm(cross(fwd, dor));
          const B = (a, b, c) => add(P, add(mul(fwd, a * s), add(mul(lado, b * s), mul(dor, c * s))));
          elipse(acc, B(0, 0, 0), mul(fwd, 0.13 * s), mul(lado, 0.085 * s), mul(dor, 0.1 * s), cNegro, 0.35);
          // la lira clara en el tórax y las manchas plateadas de los costados
          for (const sg of [1, -1]) {
            let prev = null;
            for (let k = 0; k <= 5; k++) {
              const u = k / 5, a = 0.1 - 0.19 * u, b = sg * (0.012 + 0.04 * Math.sin(PI * u * 0.95));
              const c = 0.1 * Math.sqrt(Math.max(0, 1 - (a / 0.13) ** 2 - (b / 0.085) ** 2)) + 0.006, q = B(a, b, c);
              if (prev) tubo(acc, prev, q, 0.009 * s, 0.009 * s, 5, cClaro);
              prev = q;
            }
            elipse(acc, B(0.01, sg * 0.078, -0.015), mul(fwd, 0.035 * s), mul(lado, 0.012 * s), mul(dor, 0.03 * s), cClaro, 0.5, ico0);
          }
          // la cabeza, la probóscide (con su anillo claro) y las antenas
          elipse(acc, B(0.18, 0, -0.01), mul(fwd, 0.055 * s), mul(lado, 0.06 * s), mul(dor, 0.055 * s), cNegro, 0.35, ico0);
          tubo(acc, B(0.22, 0, -0.03), B(0.31, 0, -0.07), 0.01 * s, 0.009 * s, 5, cNegro);
          tubo(acc, B(0.31, 0, -0.07), B(0.34, 0, -0.085), 0.009 * s, 0.009 * s, 5, cClaro);
          tubo(acc, B(0.34, 0, -0.085), B(0.44, 0, -0.13), 0.009 * s, 0.005 * s, 5, cNegro);
          for (const sg of [1, -1]) tubo(acc, B(0.21, sg * 0.03, 0.02), B(0.36, sg * 0.1, 0.1), 0.006 * s, 0.003 * s, 4, cNegro);
          // el abdomen: segmentos negros con manchas blancas a los lados
          for (let k = 0; k < 7; k++) {
            const a = -0.17 - 0.068 * k, wd = 0.07 - 0.005 * k, c = -0.015 - 0.01 * k;
            elipse(acc, B(a, 0, c), mul(fwd, 0.042 * s), mul(lado, wd * s), mul(dor, wd * 0.9 * s), cNegro, 0.35, ico0);
            for (const sg of [1, -1]) elipse(acc, B(a + 0.012, sg * wd * 0.85, c - 0.01), mul(fwd, 0.018 * s), mul(lado, 0.01 * s), mul(dor, 0.016 * s), cClaro, 0.5, ico0);
          }
          // las patas: tres pares con anillos claros
          const pata = (raiz, rodilla, pie) => {
            const tobillo = add(lerp3(rodilla, pie, 0.45), mul(dor, 0.03 * s));
            tubo(acc, raiz, rodilla, 0.012 * s, 0.009 * s, 5, cNegro);
            const tramo = (A, Bq, n) => { for (let k = 0; k < n; k++) tubo(acc, lerp3(A, Bq, k / n), lerp3(A, Bq, (k + 1) / n), 0.008 * s, 0.007 * s, 4, k % 2 ? cClaro : cNegro); };
            tramo(rodilla, tobillo, 3); tramo(tobillo, pie, 5);
          };
          const paso = 0.01 * Math.sin(t * 6 + semA);
          for (const sg of [1, -1]) for (let k = 0; k < 3; k++) {
            const a = 0.06 - 0.06 * k, raiz = B(a, sg * 0.05, -0.07);
            if (modo === "vuelo") pata(raiz, B(a - 0.08, sg * 0.16, -0.14), B(a - 0.45, sg * 0.22, -0.3));
            else if (k === 2) pata(raiz, B(-0.18, sg * 0.24, 0.05), B(-0.55, sg * 0.3, 0.22));        // las de atrás, levantadas
            else pata(raiz, B(a * 2 + 0.06, sg * 0.3, 0.07), B(a * 4 + (k ? -0.15 : 0.32) + paso, sg * 0.46, -0.16));
          }
          // las alas: plegadas sobre el abdomen o batiendo
          const bate = alas > 0 ? Math.sin(t * 2 * PI * 11 + semA) : 0;
          for (const sg of [1, -1]) {
            const sig = mix(0.12, 1.15, alas), fi = alas * (0.15 + 0.75 * bate);
            const h = nrm(add(mul(fwd, -Math.cos(sig)), mul(lado, sg * Math.sin(sig)))), wv = nrm(add(mul(h, Math.cos(fi)), mul(dor, Math.sin(fi))));
            const ancho = nrm(cross(wv, dor)), base = B(-0.02, sg * 0.03, 0.09 + 0.01 * (1 - alas)), Lw = 0.52 * s, Ww = 0.075 * s;
            const pts = [];
            for (let k = 0; k < 14; k++) { const u = 2 * PI * k / 14; pts.push(add(base, add(mul(wv, Lw / 2 * (1 - Math.cos(u))), mul(ancho, Ww * Math.sin(u) * (1 - 0.3 * Math.cos(u)))))); }
            const q0 = ala.pos.length / 3, kz = 0.75 + 0.25 * luzDe(dor);
            for (const q of pts) vert(ala, q, cAla, kz);
            for (let k = 1; k + 1 < pts.length; k++) ala.idx.push(q0, q0 + k, q0 + k + 1);
            for (let k = 1; k < 4; k++) tubo(acc, base, add(base, add(mul(wv, Lw * (0.55 + 0.12 * k)), mul(ancho, (k - 2) * 0.35 * Ww))), 0.0025 * s, 0.002 * s, 3, cNegro);
          }
        };
        // la larva colgada: S = la punta del sifón en la superficie; d = hacia la cabeza
        const larva = (acc, S, o, t, esc) => {
          const zf = suelo(S[0], S[1]), hondo = Math.max(0.02, S[2] - zf - 0.02 * alto);
          let tilt = o.tilt; const Lb = LB * esc;
          if (Lb * Math.cos(tilt) > hondo) tilt = Math.min(1.35, Math.acos(Math.min(1, hondo / Lb)));
          const hor = [Math.cos(o.az), Math.sin(o.az), 0], d = nrm(add(mul(UP, -Math.cos(tilt)), mul(hor, Math.sin(tilt)))), q = nrm(cross(d, UP));
          const C = (u) => add(add(S, mul(d, Lb * u)), mul(q, Lb * 0.14 * u * Math.sin(t * o.w + o.ph - 5.5 * u)));
          tubo(acc, add(S, mul(d, -0.01 * Lb)), C(0.12), 0.03 * Lb, 0.04 * Lb, 6, cLarvaC);        // el sifón, corto, en la superficie
          for (let k = 0; k < 9; k++) {
            const a = 0.12 + 0.6 * k / 9, b = 0.12 + 0.6 * (k + 1) / 9, ra = (0.045 + 0.025 * k / 9) * Lb;
            tubo(acc, C(a), C(b), ra, ra * 1.04, 7, k % 2 ? cLarva : cLarva.clone().multiplyScalar(0.88));
            if (k % 2 === 0) for (const sg of [1, -1]) tubo(acc, C(a), add(C(a), mul(q, sg * 0.1 * Lb)), 0.006 * Lb, 0.002 * Lb, 3, cLarvaC);
          }
          elipse(acc, C(0.8), mul(d, 0.09 * Lb), mul(q, 0.11 * Lb), mul(nrm(cross(d, q)), 0.1 * Lb), cLarva, 0.35, ico1);      // el tórax
          elipse(acc, C(0.94), mul(d, 0.06 * Lb), mul(q, 0.065 * Lb), mul(nrm(cross(d, q)), 0.06 * Lb), cLarvaC, 0.35, ico0); // la cabeza
        };
        // la pupa que flota: S = en la superficie
        const pupa = (acc, S, az, t, ph, col, esc = 1) => {
          const r = RP * esc, fw = [Math.cos(az), Math.sin(az), 0], ld = nrm(cross(UP, fw)), bob = 0.004 * alto * Math.sin(t * 1.4 + ph);
          const C = add(S, [0, 0, -0.95 * r + bob]);
          elipse(acc, C, mul(fw, r), mul(ld, 0.85 * r), mul(UP, 0.9 * r), col, 0.35, ico1);
          for (const sg of [1, -1]) tubo(acc, add(C, add(mul(ld, sg * 0.35 * r), mul(UP, 0.7 * r))), add(S, add(mul(ld, sg * 0.45 * r), [0, 0, 0.006 * alto + bob])), 0.07 * r, 0.12 * r, 6, col.clone().multiplyScalar(0.8));
          let prev = add(C, add(mul(fw, -0.8 * r), mul(UP, -0.3 * r)));
          for (let k = 1; k <= 7; k++) {
            const a = PI * 0.15 + PI * 1.05 * k / 7, rr = 1.05 * r;
            const qq = add(C, add(mul(fw, -rr * Math.cos(a)), mul(UP, -0.55 * r - rr * Math.sin(a))));
            tubo(acc, prev, qq, (0.36 - 0.03 * k) * r, (0.33 - 0.03 * k) * r, 6, col); prev = qq;
          }
          for (const sg of [1, -1]) elipse(acc, add(prev, mul(ld, sg * 0.18 * r)), mul(fw, 0.22 * r), mul(ld, 0.16 * r), mul(UP, 0.03 * r), col.clone().lerp(cClaro, 0.25), 0.4, ico0);
        };

        const st = { p, g, huevos, larvas,
          fase(nombre) { return (ctx.cuadro && ctx.faseEscrita && ctx.faseEscrita(p.id, nombre)) ? clamp(ctx.fase(p.id, nombre), 0, 1) : clamp(+p[nombre] || 0, 0, 1); },
          escrita(nombre) { return !!(ctx.cuadro && ctx.faseEscrita && ctx.faseEscrita(p.id, nombre)); },
          estado(t) {
            const F = {}; for (const n of ["nivel", "poner", "eclosionar", "pupar", "emerger", "secar", "cepillar"]) F[n] = st.fase(n);
            const zLleno = mix(g.zLow, g.zHigh, F.nivel), zw = mix(zLleno, g.zDry, F.secar);
            return { F, zLleno, zw };
          },
          dibujar(t) {
            const { F, zLleno, zw } = st.estado(t);
            const dyn = nueva(), agua = nueva(), ala = nueva(), nivel = nueva(), motasA = nueva();
            const thB = 0.12 * PI + 0.76 * PI * liso(0.1, 0.9, F.cepillar);
            const tapaPone = tapa && st.escrita("poner");
            // ---- los huevos
            for (const h of huevos) {
              const puesto = tapaPone ? 0 : liso(h.pi - 0.005, h.pi + 0.02, F.poner);
              if (puesto <= 0) continue;
              let quita = 0;
              if (F.cepillar > 0 && thB > h.th) quita = liso(0, 0.05 * PI, thB - h.th);
              if (quita >= 1) continue;
              const abierto = h.z < zLleno - 0.004 * alto && F.eclosionar >= 0.08 + 0.8 * h.ab;
              const n = nIn(h.th, h.z), tg = tH(h.th), ax = nrm(add(mul(tg, Math.cos(h.giro)), mul(UP, Math.sin(h.giro)))), b3 = nrm(cross(n, ax));
              const esc = puesto * (1 - quita), C = add(W(h.th, h.z - quita * 0.06 * alto), mul(n, RH * 1.05 - quita * 0.02 * alto));
              const negro = liso(0, 0.1, F.poner - h.pi);
              const col = abierto ? cExuvia : cClaro.clone().lerp(cNegro, negro);
              elipse(dyn, C, mul(ax, LH / 2 * h.largo * esc), mul(n, RH * (abierto ? 0.6 : 1) * esc), mul(b3, RH * esc), col, abierto ? 0.4 : 0.15, ico1);
            }
            // ---- el agua: la superficie, la cara del corte y la línea de nivel en la pared
            const NUa = 36, NR = 8, onda = (l, f) => 0.0025 * alto * Math.sin(l * 9 / alto + t * 1.7) * Math.sin(f * 7 / alto - t * 1.3);
            const AW = (u, v) => { const th = PI * u, r0 = dentro(g, th, zw), r1 = pared(g, th, zw) - 0.002, rr = mix(r0, r1, v), l = rr * Math.cos(th), f = -rr * Math.sin(th); return [l, f, zw + onda(l, f) * v * (1 - v) * 4]; };
            superficie(agua, NUa, NR, AW, cAgua.clone().lerp(cClaro, 0.08), () => [0, 0, -10], 1);
            for (const sg of [1, -1]) {
              const NZ = 10;
              for (let j = 0; j < NZ; j++) {
                const za = mix(g.zF, zw, j / NZ), zb = mix(g.zF, zw, (j + 1) / NZ), wl = (z) => pared(g, 0, z) - 0.002, il = (z) => dentro(g, 0, z) + (g.rec === "llanta" ? 0.002 : 0);
                cara(agua, [[sg * il(za), 0.002, za], [sg * wl(za), 0.002, za], [sg * wl(zb), 0.002, zb], [sg * il(zb), 0.002, zb]], cAgua, [sg * il(za), -1, za], 1, 0.3);
              }
            }
            const banda = 0.006 * alto;
            superficie(nivel, NUa, 1, (u, v) => { const th = PI * u, z = zw - banda + 2 * banda * v, n = nIn(th, z); return add(W(th, z), mul(n, 0.003)); }, cNivel, (u) => [0, 0, zw], -1);
            if (g.rec === "llanta") superficie(nivel, NUa, 1, (u, v) => { const th = PI * u, z = zw - banda + 2 * banda * v, rr = dentro(g, th, z) + 0.003; return [rr * Math.cos(th), -rr * Math.sin(th), z]; }, cNivel, (u) => [g.Rm * Math.cos(PI * u), -g.Rm * Math.sin(PI * u), zw], -1);
            // motas que flotan en el agua: solo cuando hay vida en ella (eclosionar > 0) y se van con cepillar o secar en 1.
            // Claras, chatas, más chicas que un huevo y translúcidas (no escriben profundidad: la tinta no les dibuja
            // contorno): nunca se confunden con la fila de huevos negros (el agua sin eclosionar se ve limpia).
            const vMota = liso(0, 0.25, F.eclosionar) * (1 - liso(0, 1, F.cepillar)) * (1 - liso(0.5, 1, F.secar));
            if (vMota > 0.02) for (const m of motas) {
              const z = mix(suelo(...W(m.th, zw, m.fr).slice(0, 2)) + 0.03, zw - 0.02, m.h) + 0.015 * alto * Math.sin(t * 0.4 + m.ph);
              if (z > zw - 0.01) continue;
              const q = W(m.th + 0.01 * Math.sin(t * 0.3 + m.ph), z, m.fr), rm = 0.0035 * alto * vMota;
              elipse(motasA, q, [rm, 0, 0], [0, rm, 0], [0, 0, rm * 0.4], cMota, 0.8, ico0);
            }
            // ---- las larvas y las pupas
            for (const o of larvas) {
              const sale = liso(o.ej, o.ej + 0.06, F.eclosionar);
              if (sale <= 0) continue;
              const S = W(o.th, zw, o.fr), pu = liso(0.1 + 0.8 * o.uj, 0.1 + 0.8 * o.uj + 0.04, F.pupar);
              if (pu < 0.5) larva(dyn, S, o, t, sale * (1 - pu * 1.6));
              else pupa(dyn, S, o.az, t, o.ph, cPupa, (pu - 0.5) * 2);
            }
            // la pupa de la que sale el adulto
            const Sp = W(PUPA.th, zw, PUPA.fr);
            if (F.emerger > 0) pupa(dyn, Sp, 0.4, t, 1.1, F.emerger > 0.3 ? cExuvia : cPupa);
            else if (F.pupar > 0.05) pupa(dyn, Sp, 0.4, t, 1.1, cPupa, liso(0.05, 0.15, F.pupar));
            // ---- el adulto que sale, se posa y vuela
            const m = F.emerger;
            if (m > 0 && m < 1) {
              const thZ = 0.27 * PI, zZ = zw + 0.9 * s, nZ = nIn(thZ, zZ), posado = add(W(thZ, zZ), mul(nZ, 0.13 * s));
              const haciaPared = nrm([nZ[0] * -1, nZ[1] * -1, 0]), salida = add(posado, [0.25 * g.Rx, 0.6 * g.Rx, g.zT - zZ + 0.9 * s]);
              if (m <= 0.35) {
                const k = m / 0.35, P = add(Sp, [0, 0, 0.04 * s + 0.3 * s * liso(0, 0.8, k)]);
                const fw = nrm(lerp3(UP, haciaPared, liso(0.55, 1, k))), dr = lerp3([0, 1, 0], UP, liso(0.55, 1, k));
                zancudo(dyn, ala, P, fw, dr, k > 0.8 ? "posado" : "vuelo", 0, t, 1.3);
              } else if (m <= 0.55) {
                const k = liso(0.35, 0.55, m), A0 = add(Sp, [0, 0, 0.34 * s]), P = add(lerp3(A0, posado, k), [0, 0, 0.5 * s * Math.sin(PI * k)]);
                zancudo(dyn, ala, P, lerp3(haciaPared, UP, liso(0.6, 1, k)), lerp3(UP, nZ, liso(0.6, 1, k)), "vuelo", 1, t, 1.3);
              } else if (m <= 0.8) zancudo(dyn, ala, posado, UP, nZ, "posado", 0, t, 1.3);
              else {
                const k = liso(0.8, 1, m), P = add(lerp3(posado, salida, k), [0, 0, 0.2 * s * Math.sin(PI * k)]);
                zancudo(dyn, ala, P, nrm(lerp3(UP, sub(salida, posado), liso(0, 0.3, k))), lerp3(nZ, UP, liso(0, 0.3, k)), "vuelo", 1, t, 1.3);
              }
            }
            // ---- la hembra que pone
            const pv = F.poner;
            if (pv > 0 && pv < 1) {
              const fuera = [-0.75 * g.Rx, 0.5 * g.Rx, g.zT + 1.4 * s], salida = [0.8 * g.Rx, 0.6 * g.Rx, g.zT + 1.6 * s];
              let P, fw, dr, modo = "posado", alas = 0;
              if (tapaPone) {
                const sobre = [0, -0.35 * g.Rx, g.zT + 0.04 * alto + 0.14 * s];
                if (pv < 0.35) { const k = liso(0, 0.35, pv); P = add(lerp3(fuera, sobre, k), [0, 0, 0.3 * s * Math.sin(PI * k)]); fw = nrm(sub(sobre, fuera)); fw[2] *= 0.3; dr = UP; modo = k > 0.9 ? "posado" : "vuelo"; alas = k > 0.9 ? 0 : 1; }
                else if (pv < 0.7) { P = sobre; fw = [1, 0.3, 0]; dr = UP; }
                else { const k = liso(0.7, 1, pv); P = lerp3(sobre, salida, k); fw = nrm(sub(salida, sobre)); dr = UP; modo = "vuelo"; alas = 1; }
              } else {
                const kk = clamp((pv - 0.15) / 0.7, 0, 1), th = mix(huevos[0].th, huevos[NH - 1].th, kk), zP = g.zEgg + 0.55 * s, n = nIn(th, zP);
                const sobrePared = add(W(th, zP), add(mul(n, 0.13 * s), mul(tH(th), 0.004 * alto * Math.sin(t * 7))));
                if (pv < 0.15) {
                  const k = liso(0, 0.15, pv), ini = add(W(huevos[0].th, zP), mul(n, 0.13 * s));
                  P = add(lerp3(fuera, ini, k), [0, 0, 0.4 * s * Math.sin(PI * k)]); fw = nrm(lerp3(sub(ini, fuera), UP, liso(0.7, 1, k))); dr = lerp3(UP, nIn(huevos[0].th, zP), liso(0.7, 1, k));
                  modo = k > 0.92 ? "posado" : "vuelo"; alas = k > 0.92 ? 0 : 1;
                } else if (pv <= 0.85) { P = sobrePared; fw = UP; dr = n; }
                else { const k = liso(0.85, 1, pv); P = lerp3(sobrePared, salida, k); fw = nrm(lerp3(UP, sub(salida, sobrePared), liso(0, 0.3, k))); dr = lerp3(n, UP, liso(0, 0.3, k)); modo = "vuelo"; alas = 1; }
              }
              zancudo(dyn, ala, P, fw, dr, modo, alas, t, 2.7);
            }
            // ---- el cepillo que raspa la pared, de la línea del agua hacia el borde
            const cp = F.cepillar;
            if (cp > 0 && cp < 1) {
              const entra = (1 - liso(0, 0.1, cp)) + liso(0.9, 1, cp), zc = Math.min(g.zT - 0.06 * alto, zw + s * (0.45 + 0.3 * Math.sin(t * 8))) + entra * 0.9 * alto * 0.5;
              const n = nIn(thB, zc), tg = tH(thB), C = add(W(thB, zc), mul(n, 0.05 * alto));
              caja(dyn, C, mul(tg, 0.11 * alto), mul(n, 0.02 * alto), mul(UP, 0.035 * alto), cCabeza);
              for (let k = 0; k < 9; k++) for (const zz of [-0.02, 0, 0.02]) {
                const q = add(C, add(mul(tg, (k / 8 - 0.5) * 0.2 * alto), mul(UP, zz * alto)));
                tubo(dyn, add(q, mul(n, -0.015 * alto)), add(q, mul(n, -0.045 * alto)), 0.004 * alto, 0.003 * alto, 4, cCerda);
              }
              tubo(dyn, add(C, mul(n, 0.02 * alto)), add(C, add(mul(n, 0.3 * alto), [0, 0, 0.75 * alto])), 0.016 * alto, 0.014 * alto, 8, cMango);
            }
            poner("dyn", dyn); poner("agua", agua); poner("ala", ala); poner("nivel", nivel); poner("motas", motasA);
          },
        };
        MAQ.CRIADEROCORTE.piezas[p.id] = st;
        return st;
      });
    },
    en(t, lista) { for (const s of lista) s.dibujar(t); },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
