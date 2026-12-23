// Objeto «plantaflotante» (ficha: plantaflotante.json): un MANCHÓN de plantas acuáticas flotantes en la orilla del agua,
// genérico: hojas redondas que flotan planas (con su muesca, como las de ninfea) y rosetas de hoja ancha, SIN flor de
// color y sin nombrar especie. En METROS (x adelante = a lo largo del manchón, y arriba, z a su derecha; el origen en la
// línea de flotación, al centro del manchón: si el agua de la pieza queda sobre el suelo, el actor lleva `lev_m` = esa
// altura, p. ej. 0.2 en un lago de `agua`, 0.25 en su río). Lo dibuja `actor` (quieto en un `lugar` del agua, mirando a `rumbo` = hacia
// dónde se alarga el manchón: a lo largo de la orilla) con ctx.flota.
//
// Los parámetros van en `pose_param` del actor (números; sin ellos, 30 × 14 m con densidad 0.75), con las claves que el
//   actor admite: trecho = el largo (4–120 m, a lo largo de x), alcance = el ancho (3–60 m) y pila = la densidad (0.2–1:
//   cuánto del óvalo cubren las matas; con poca, queda agua entre ellas). Como un objeto no se rehace por instancia, el
//   manchón son MATAS: 64 GRUPOS (cada uno una mata de ≈ 2.5 m de radio: su estera, sus hojas redondas y sus rosetas) que
//   la pose reparte en espiral dentro del óvalo (dx, dz) y agranda con la escala del grupo para cubrirlo (hasta ≈ 2.9 en
//   el más grande; en uno chico, hasta 0.45). Las matas que sobran van a escala 0. La SEMILLA (la del actor, sacada de su
//   id) gira el reparto y mueve cada mata de su sitio: dos manchones no salen iguales.
//   El VERDOR es el color de la instancia: `variante` del actor (0 = verde fresco, 1 = verde hondo, 2 = amarillento, 3 =
//   verde de agua).
// Con vida: el oleaje fino cruza el manchón (cada mata sube y baja ≈ 2 cm y se ladea un poco, con la fase de su sitio) y
// el manchón gira apenas con la corriente; todo puro de t. Se lee de cerca (5–80 m: las hojas y las rosetas) y de lejos
// (300–720 m con `tamano` 3–6: la mancha verde de borde irregular sobre el agua). Sin luces: de noche se lee por el verde
// sobre el agua oscura. Sin colores escritos.
(function (MAQ) {
  const TAU = 2 * Math.PI, NG = 64, R0 = 2.5, DEF = { largo: 30, ancho: 14, dens: 0.75 };
  const h01 = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };   // azar fijo de la geometría
  const GA = Math.PI * (3 - Math.sqrt(5));     // el ángulo de oro: el reparto en espiral de las matas
  // UNA MATA (grupo k): la estera de hojas apretadas (polígono irregular), las hojas redondas sueltas encima y por el
  // borde, y 2–5 rosetas de hoja ancha con su corazón. Centrada en el origen, sobre la línea de flotación.
  function mata(T, k, cEstera, cEsteraO) {
    const P = [], gris = (v) => new T.Color(v, v, v);
    // la estera: un polígono de borde irregular (la mancha que se lee de lejos) y un halo más oscuro bajo él (el borde
    // húmedo, donde las hojas se hunden): da el contorno contra el agua
    const forma = (rr, y, color) => {
      const S = new T.Shape(), nP = 16;
      for (let m = 0; m <= nP; m++) {
        const a = (m % nP) / nP * TAU, r = R0 * rr * (0.78 + 0.32 * h01(k * 17 + (m % nP), 3));
        if (m === 0) S.moveTo(r * Math.cos(a), r * Math.sin(a)); else S.lineTo(r * Math.cos(a), r * Math.sin(a));
      }
      // una losa delgada (de y − 0.07 a y): al ladearse con el oleaje la mata no deja ver agua por debajo de su borde
      P.push({ geo: new T.ExtrudeGeometry(S, { depth: 0.07, bevelEnabled: false, curveSegments: 1 }).rotateX(-Math.PI / 2).translate(0, y - 0.07, 0), color });
    };
    forma(1.02, 0.012, cEsteraO);
    forma(0.86, 0.022, cEstera);
    // las hojas redondas: discos delgados con su muesca, de 0.2–0.55 m de radio, algunos fuera de la estera (el borde suelto)
    const nH = 12 + Math.floor(8 * h01(k, 5));
    for (let m = 0; m < nH; m++) {
      const rho = R0 * (m < nH - 4 ? 0.85 * Math.sqrt(h01(k * 31 + m, 6)) : 0.95 + 0.25 * h01(k + m, 7)), a = TAU * h01(m * 13 + k, 8);
      const r = 0.2 + 0.35 * h01(k * 7 + m, 9), y = 0.032 + 0.012 * h01(m, k + 10), mu = 0.3 + 0.25 * h01(m, k + 11);
      P.push({ geo: new T.CylinderGeometry(r, r, 0.022, 22, 1, false, mu / 2, TAU - mu).rotateY(TAU * h01(m, k + 12))
        .translate(rho * Math.cos(a), y, rho * Math.sin(a)), color: gris(0.78 + 0.32 * h01(k + m * 3, 13)), tinte: true });
      // la nervadura: un disco más chico y más claro encima (la cara de la hoja que brilla)
      if (r > 0.33) P.push({ geo: new T.CylinderGeometry(r * 0.55, r * 0.55, 0.006, 16).translate(rho * Math.cos(a), y + 0.014, rho * Math.sin(a)),
        color: gris(1.12 + 0.1 * h01(m, k + 14)), tinte: true });
    }
    // las rosetas: 6–9 hojas anchas que se abren hacia arriba y afuera desde un corazón; 2–5 por mata
    const nR = 2 + Math.floor(4 * h01(k, 15));
    for (let j = 0; j < nR; j++) {
      const rho = R0 * 0.7 * Math.sqrt(h01(k * 11 + j, 16)), a = TAU * h01(j * 5 + k, 17), cx = rho * Math.cos(a), cz = rho * Math.sin(a);
      const nl = 6 + Math.floor(4 * h01(k + j, 18)), ta = 0.85 + 0.45 * h01(j, k + 19), g0 = TAU * h01(j, k + 20);
      for (let l = 0; l < nl; l++) {
        const larg = ta * (0.2 + 0.08 * h01(l, j + k * 3)), alz = 0.45 + 0.35 * h01(l + j, k + 21);
        P.push({ geo: new T.SphereGeometry(1, 12, 7).scale(larg, 0.022 * ta, larg * 0.62).translate(larg * 0.92, 0, 0)
          .rotateZ(alz).rotateY(g0 + (l / nl) * TAU + 0.25 * (h01(l, j + 22) - 0.5)).translate(cx, 0.05, cz),
          color: gris(1.0 + 0.22 * h01(l * 3 + j, k + 23)), tinte: true });
      }
      P.push({ geo: new T.SphereGeometry(0.075 * ta, 12, 8).scale(1, 0.75, 1).translate(cx, 0.06, cz), color: gris(0.7), tinte: true });
    }
    return P;
  }
  const leer = (est) => {
    const q = est && est.pose && typeof est.pose === "object" ? est.pose : {}, c = (v, a, b, d) => (typeof v === "number" && isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
    return { L: c(q.trecho, 4, 120, DEF.largo), A: c(q.alcance, 3, 60, DEF.ancho), D: c(q.pila, 0.2, 1, DEF.dens) };
  };
  const GR = {};
  for (let k = 0; k < NG; k++) GR["m" + k] = { pivote: [0, 0, 0] };
  MAQ.OBJETOS.plantaflotante = {
    medidas: { largo_m: DEF.largo, ancho_m: DEF.ancho, alto_m: 0.35 },
    poses: ["manchon"],
    // el verdor de la instancia: fresco, hondo, amarillento y verde de agua (todos de los tonos del estilo)
    variantes(ctx) {
      const { tonos, lin, COL, ES } = ctx, oscuro = !!ES.noche, plano = ES.modo === 4;
      const verde = tonos.verde.clone().lerp(tonos.campo2 || tonos.verde, 0.25);
      const base = plano ? verde.clone().lerp(tonos.linea, 0.35) : verde.clone().multiplyScalar(oscuro ? 1.45 : 1.08);
      return [base, base.clone().multiplyScalar(0.8), base.clone().lerp(lin(COL.tierra_alta), 0.22),
        base.clone().lerp(tonos.agua, 0.18).multiplyScalar(0.95)];
    },
    grupos: GR,
    // la pose en t (pura): las matas en su sitio del óvalo, a su escala, con el oleaje fino que cruza el manchón
    pose(t, i, ctx, est) {
      const { L, A, D } = leer(est), G = {}, h = ctx.hash;
      // cuántas matas y a qué escala cubren el óvalo con esa densidad (las matas se traslapan un poco)
      const nec = (D * L * A) / (4 * 0.55 * R0 * R0);
      let n = Math.min(NG, Math.max(3, Math.ceil(nec))), e = 1;
      if (nec > NG) e = Math.sqrt(nec / NG); else if (nec < 3) e = Math.max(0.45, Math.sqrt(nec / 3));
      const ax = Math.max(0, L / 2 - R0 * e * 0.75), az = Math.max(0, A / 2 - R0 * e * 0.75);
      const giro0 = TAU * h(i, 401), deriva = 0.02 * Math.sin(TAU * t / 11 + TAU * h(i, 402));
      const T0 = 2.3 + 0.4 * h(i, 403), lam = 7 + 3 * h(i, 404), dirO = TAU * h(i, 405), cx = Math.cos(dirO), cz = Math.sin(dirO);
      for (let k = 0; k < NG; k++) {
        if (k >= n) { G["m" + k] = [0, 0, 0, 0, 0, 0, 0]; continue; }
        const rho = Math.min(1, Math.sqrt((k + 0.5) / n) + (h(i * 131 + k, 406) - 0.5) * 0.5 / Math.sqrt(n));
        const th = k * GA + giro0 + (h(i * 131 + k, 407) - 0.5) * 0.6;
        const x0 = rho * Math.cos(th) * ax, z0 = rho * Math.sin(th) * az;
        // la deriva: el manchón gira apenas alrededor de su centro con la corriente
        const x = x0 * Math.cos(deriva) - z0 * Math.sin(deriva), z = x0 * Math.sin(deriva) + z0 * Math.cos(deriva);
        // el oleaje: una onda corta que cruza el manchón (fase por el sitio de la mata) y otra más lenta
        const fa = TAU * (t / T0 - (x * cx + z * cz) / lam), fb = TAU * (t / (T0 * 2.7)) + k * 0.7;
        const dy = 0.018 * Math.sin(fa) + 0.008 * Math.sin(fb), lad = 0.016 / Math.max(1, e);
        const rx = lad * Math.cos(fa) * cz, rz = -lad * Math.cos(fa) * cx;
        const ry = TAU * h(i * 131 + k, 408) + deriva + 0.03 * Math.sin(fb * 0.5);
        const ek = e * (0.85 + 0.3 * h(i * 131 + k, 409));
        G["m" + k] = [rx, ry, rz, x, dy, z, ek];
      }
      return G;
    },
    partes(ctx) {
      const { THREE: T, tonos, ES } = ctx, oscuro = !!ES.noche, plano = ES.modo === 4, P = [];
      // la estera: verde hondo que se mezcla con el agua (no se tiñe: es la mancha); su halo, más oscuro y más de agua
      const vEst = tonos.verde.clone().lerp(tonos.campo2 || tonos.verde, 0.3);
      const cEstera = plano ? vEst.clone().lerp(tonos.linea, 0.22) : vEst.clone().lerp(tonos.agua, 0.22).multiplyScalar(oscuro ? 1.2 : 0.82);
      const cEsteraO = plano ? vEst.clone().lerp(tonos.agua, 0.4).lerp(tonos.linea, 0.1) : cEstera.clone().lerp(tonos.agua, 0.45).multiplyScalar(0.75);
      for (let k = 0; k < NG; k++) mata(T, k, cEstera, cEsteraO).forEach((p) => { p.grupo = "m" + k; P.push(p); });
      return P;
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
