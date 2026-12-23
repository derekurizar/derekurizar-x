// Objeto «milpa» (ficha: milpa.json): una parcela de milpa genérica, en METROS (x adelante = a lo largo de los surcos, y
// arriba, z a su derecha; el origen en el suelo, al centro de la parcela). Sin gente, sin frijol ni ayote, sin rancho ni
// tonel: solo los surcos de maíz sobre su lomo de tierra y el lindero (bordo, postes de cerco y unos arbustos).
// Lo dibuja `actor` (quieto en un `lugar`, mirando a `rumbo` = hacia dónde corren los surcos) con ctx.flota.
//
// Los parámetros van en `pose_param` del actor (números; sin ellos, 60 × 40 m con 16 surcos), con las claves que el actor
//   admite: trecho = el largo (20–200 m, a lo largo de los surcos), alcance = el ancho (20–200 m) y pila = los surcos (6–40). Como un objeto no se rehace por
//   instancia, cada surco es un GRUPO (40 por juego) que la pose pone en su sitio (dz = su lugar en el ancho) y estira con
//   la escala del grupo (escala = largo / largo del juego). Hay dos juegos, uno corto (40 m) y uno largo (130 m), y la pose
//   enciende el que pide menos escala: así una mata nunca pasa de ≈ 1.8 veces su alto real. Los surcos que sobran van a
//   escala 0. El lindero son cuatro lados (dos juegos también) corridos a ±largo/2 y ±ancho/2.
//   El VERDOR es el color de la instancia: `variante` del actor (0 = verde pleno … 4 = seca, color paja).
//   La SEMILLA (la del actor, sacada de su id) mueve un poco cada surco de su sitio y desfasa el viento.
// Con vida: el viento mece los surcos (un giro de ≈ 1.5° que cruza la parcela como una ola), puro de t.
// Se posa sobre el relieve: el lomo y el bordo bajan 1.2 m bajo el origen para no dejar luz en una ladera suave.
(function (MAQ) {
  const JUEGOS = [{ id: "c", L: 40, paso: 1.6 }, { id: "g", L: 130, paso: 3.25 }];
  const NS = 40, HUNDE = 1.2, DEF = { largo: 60, ancho: 40, surcos: 16 };
  const B = (T, l, h, w, x, y, z) => new T.BoxGeometry(l, h, w).translate(x, y + h / 2, z);   // caja con la base en y
  const h01 = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };   // azar fijo de la geometría
  // un surco del juego J a lo largo de x, centrado, en z = 0: lomo, banda de follaje y las matas (caña, corona, espiga)
  function surco(T, J, k, cTierra, cTierraO) {
    const P = [], L = J.L, n = Math.round(L / J.paso), blanco = new T.Color(1, 1, 1);
    P.push({ geo: B(T, L, 0.32 + HUNDE, 1.5, 0, -HUNDE, 0), color: cTierra });                       // el lomo
    P.push({ geo: B(T, L, 0.06, 0.5, 0, -0.02, 0.95), color: cTierraO });                               // la sombra del canal
    const sec = new T.Shape(); sec.moveTo(-0.5, 0); sec.lineTo(0.5, 0); sec.lineTo(0.32, 1.25); sec.lineTo(-0.32, 1.25); sec.lineTo(-0.5, 0);
    P.push({ geo: new T.ExtrudeGeometry(sec, { depth: L - 0.8, bevelEnabled: false }).translate(0, 0, -(L - 0.8) / 2).rotateY(Math.PI / 2).translate(0, 0.3, 0),
      color: blanco.clone().multiplyScalar(0.72), tinte: true });                                       // la banda de follaje
    for (let m = 0; m < n; m++) {
      const x = -L / 2 + (m + 0.5) * (L / n) + (h01(k * 7 + m, 1) - 0.5) * J.paso * 0.5, z = (h01(k, m) - 0.5) * 0.35;
      const a = 1.85 + 0.55 * h01(m, k + 3), r = 0.42 + 0.14 * h01(k + m, 4), g = h01(m, k * 3 + 5) * Math.PI;
      P.push({ geo: new T.CylinderGeometry(0.035, 0.05, a, 3, 1, true).translate(x, 0.3 + a / 2, z), color: blanco.clone().multiplyScalar(0.8), tinte: true });
      P.push({ geo: new T.CylinderGeometry(r, 0.07, a * 0.62, 5, 1, true).rotateY(g).translate(x, 0.3 + a * 0.33 + a * 0.31, z),
        color: blanco.clone().multiplyScalar(0.95 + 0.12 * h01(m, k)), tinte: true });                   // la corona de hojas
      P.push({ geo: new T.ConeGeometry(0.07, 0.42, 3, 1, true).translate(x, 0.3 + a + 0.18, z), color: blanco.clone().multiplyScalar(1.25), tinte: true });   // la espiga
    }
    return P;
  }
  // un lado del lindero de largo L a lo largo de x (en z = 0): bordo, postes del cerco, dos hilos y arbustos
  function lado(T, L, k, cBordo, cPoste, cMonte) {
    const P = [], np = Math.max(2, Math.round(L / 4));
    P.push({ geo: B(T, L + 1.0, 0.55 + HUNDE, 1.0, 0, -HUNDE, 0), color: cBordo });
    for (let m = 0; m <= np; m++) P.push({ geo: B(T, 0.12, 1.35, 0.12, -L / 2 + (m * L) / np, 0.45, 0), color: cPoste });
    P.push({ geo: B(T, L, 0.04, 0.04, 0, 1.25, 0), color: cPoste }, { geo: B(T, L, 0.04, 0.04, 0, 0.95, 0), color: cPoste });
    const na = Math.max(2, Math.round(L / 9));
    for (let m = 0; m < na; m++) {
      const x = -L / 2 + (m + 0.5) * (L / na) + (h01(k + m, 21) - 0.5) * 3, r = 0.8 + 0.6 * h01(m, k + 22);
      P.push({ geo: new T.IcosahedronGeometry(r, 0).scale(1.2, 0.85, 1).translate(x, 0.45 + r * 0.7, (h01(m, k + 23) - 0.5) * 0.6),
        color: cMonte.clone().multiplyScalar(0.85 + 0.3 * h01(m, k + 24)) });
    }
    return P;
  }
  const leer = (est) => {
    const q = est && est.pose && typeof est.pose === "object" ? est.pose : {}, c = (v, a, b, d) => (typeof v === "number" && isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
    return { L: c(q.trecho, 20, 200, DEF.largo), A: c(q.alcance, 20, 200, DEF.ancho), S: Math.round(c(q.pila, 6, NS, DEF.surcos)) };
  };
  const juego = (L) => (L <= Math.sqrt(JUEGOS[0].L * JUEGOS[1].L) ? 0 : 1);
  const GR = {};
  JUEGOS.forEach((J) => { for (let k = 0; k < NS; k++) GR[J.id + k] = { pivote: [0, 0, 0] }; ["n", "s", "e", "o"].forEach((l) => { GR["l" + J.id + l] = { pivote: [0, 0, 0] }; }); });
  MAQ.OBJETOS.milpa = {
    medidas: { largo_m: DEF.largo, ancho_m: DEF.ancho, alto_m: 2.6 },
    // el verdor: de la milpa verde (0) a la seca, color paja (4)
    variantes(ctx) {
      const { tonos, lin, COL, ES } = ctx, oscuro = !!ES.noche;
      const verde = tonos.verde.clone().lerp(tonos.campo2 || tonos.verde, 0.18).multiplyScalar(oscuro ? 1.3 : 1.0);
      const seca = lin(COL.tierra_alta).lerp(lin(COL.tierra_media), 0.35).lerp(tonos.arena, 0.25).multiplyScalar(oscuro ? 0.9 : 0.9);
      return [0, 0.22, 0.45, 0.7, 1].map((f) => verde.clone().lerp(seca, f));
    },
    grupos: GR,
    pose(t, i, ctx, est) {
      const { L, A, S } = leer(est), G = {}, sel = juego(L);
      const paso = A / S, ph = 2 * Math.PI * ctx.hash(i, 911), selA = juego(A);
      JUEGOS.forEach((J, jj) => {
        const e = jj === sel ? L / J.L : 0;
        for (let k = 0; k < NS; k++) {
          if (!e || k >= S) { G[J.id + k] = [0, 0, 0, 0, 0, 0, 0]; continue; }
          const z = -A / 2 + (k + 0.5) * paso + (ctx.hash(i * 53 + k, 912) - 0.5) * 0.25 * paso;
          const ola = 0.026 * Math.sin((2 * Math.PI * t) / 3.4 - (k / S) * 2.6 + ph) + 0.008 * Math.sin((2 * Math.PI * t) / 1.3 + k * 0.9);
          G[J.id + k] = [ola, 0, 0, 0, 0, z, e];
        }
        const eA = jj === selA ? A / J.L : 0;
        G["l" + J.id + "n"] = [0, 0, 0, 0, 0, -A / 2 - 0.9, e];
        G["l" + J.id + "s"] = [0, 0, 0, 0, 0, A / 2 + 0.9, e];
        G["l" + J.id + "e"] = [0, 0, 0, L / 2 + 0.9, 0, 0, eA];
        G["l" + J.id + "o"] = [0, 0, 0, -L / 2 - 0.9, 0, 0, eA];
      });
      return G;
    },
    partes(ctx) {
      const { THREE: T, tonos, lin, COL, ES } = ctx, oscuro = !!ES.noche, P = [];
      const cTierra = lin(COL.tierra_media).lerp(tonos.calle, 0.3).multiplyScalar(oscuro ? 0.9 : 0.66);
      const cTierraO = cTierra.clone().multiplyScalar(0.6);
      const cBordo = cTierra.clone().lerp(tonos.campo, 0.35).multiplyScalar(0.95);
      const cPoste = tonos.linea.clone().lerp(tonos.techo, 0.45).multiplyScalar(oscuro ? 1.2 : 0.8);
      const cMonte = tonos.verde.clone().lerp(lin(COL.tierra_media), 0.45).multiplyScalar(oscuro ? 1.1 : 0.72);
      const g = (grupo, q) => q.forEach((p) => { p.grupo = grupo; P.push(p); });
      JUEGOS.forEach((J, jj) => {
        for (let k = 0; k < NS; k++) g(J.id + k, surco(T, J, k + jj * 50, cTierra, cTierraO));
        g("l" + J.id + "n", lado(T, J.L, 1 + jj * 10, cBordo, cPoste, cMonte));
        g("l" + J.id + "s", lado(T, J.L, 2 + jj * 10, cBordo, cPoste, cMonte));
        // los lados de las cabeceras corren a lo ancho (z): el mismo lado girado 90°
        g("l" + J.id + "e", lado(T, J.L, 3 + jj * 10, cBordo, cPoste, cMonte).map((p) => { p.geo.rotateY(Math.PI / 2); return p; }));
        g("l" + J.id + "o", lado(T, J.L, 4 + jj * 10, cBordo, cPoste, cMonte).map((p) => { p.geo.rotateY(Math.PI / 2); return p; }));
      });
      return P;
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
