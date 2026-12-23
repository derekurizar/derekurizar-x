// Objeto «cercacana» (ficha: cercacana.json): un tramo de CERCA DE CAÑA que divide solares, en METROS (x adelante = a lo
// largo de la cerca, y arriba, z a su derecha; el origen en el suelo, al centro del tramo). Varas de caña verticales, una
// junto a otra con su hueco, atadas a dos travesaños horizontales con amarres de bejuco, y un horcón cada tramo de 3 m.
// Genérico: ninguna fuente dice la cerca exacta; nada de alambre ni postes aserrados (sirve para 1541 y para hoy).
// Lo dibuja `actor` (quieto en un `lugar`, con `rumbo` = hacia dónde corre la cerca) con ctx.flota.
//
// Parámetros por `pose_param` del actor (números; las claves que el actor admite): trecho = el largo (5–60 m, defecto 20)
//   y alto = la altura de las varas (1–2.5 m, defecto 1.6). Un objeto no se rehace por instancia: la cerca son PAÑOS de
//   3 m (alto base 1.8 m), cada uno un GRUPO (hasta 36) que la pose pone en su sitio y escala con alto/1.8; el último
//   paño se corre hasta el final del tramo (se monta un poco sobre el anterior). Los que sobran van a escala 0. Un horcón
//   de remate cierra el tramo.
// El COLOR es la instancia: `variante` del actor (0 caña nueva, 1 seca, 2 vieja gris, 3 mojada, 4 empapada): con lluvia,
//   variante 3 o 4 (se oscurece todo: varas, travesaños, amarres y horcones).
// Con vida: el viento mece cada paño un poco (≈ 0.5°), desfasado a lo largo del tramo; puro de t (seek puro).
// Las varas bajan 0.15 m bajo el origen para no dejar luz en una ladera suave. Sin colores escritos; sin texto.
(function (MAQ) {
  const LP = 3.0, H0 = 1.8, NP = 36, HUNDE = 0.15, DEF = { largo: 20, alto: 1.6 };
  const h01 = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };   // azar fijo de la geometría
  const leer = (est) => {
    const q = est && est.pose && typeof est.pose === "object" ? est.pose : {};
    const c = (v, a, b, d) => (typeof v === "number" && isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
    return { L: c(q.trecho, 5, 60, DEF.largo), A: c(q.alto, 1, 2.5, DEF.alto) };
  };
  // un paño de LP m (centrado en x = 0, en z = 0): las varas, dos travesaños por el lado +z, amarres y el horcón de su inicio
  function pano(T, k) {
    const P = [], blanco = new T.Color(1, 1, 1), paso = 0.105, n = Math.round(LP / paso);
    for (let m = 0; m < n; m++) {
      const x = -LP / 2 + (m + 0.5) * paso + (h01(k * 31 + m, 1) - 0.5) * 0.03;
      const h = H0 * (0.9 + 0.16 * h01(k + m * 7, 2)), r = 0.022 + 0.01 * h01(m, k + 3);
      const geo = new T.CylinderGeometry(r * 0.9, r * 1.08, h + HUNDE, 6, 1, false)
        .translate(0, (h + HUNDE) / 2 - HUNDE, 0)
        .rotateZ((h01(m, k + 4) - 0.5) * 0.05).rotateX((h01(m + 9, k) - 0.5) * 0.04)
        .translate(x, 0, (h01(m, k + 5) - 0.5) * 0.025);
      P.push({ geo, color: blanco.clone().multiplyScalar(0.86 + 0.2 * h01(m * 3, k + 6)), tinte: true });
      // un nudo de la caña: un anillo un poco más ancho, a un tercio del alto (una vara de cada dos)
      if (m % 2 === 0) {
        const yn = h * (0.28 + 0.1 * h01(m, k + 7));
        P.push({ geo: new T.CylinderGeometry(r * 1.25, r * 1.25, 0.035, 6, 1, false).translate(x, yn, 0), color: blanco.clone().multiplyScalar(0.7), tinte: true });
      }
    }
    // los travesaños (vara gruesa, por el lado +z) a 0.32 y 0.76 del alto
    for (const f of [0.32, 0.76]) {
      P.push({ geo: new T.CylinderGeometry(0.038, 0.042, LP + 0.06, 8, 1, false).rotateZ(Math.PI / 2).translate(0, H0 * f, 0.065),
        color: blanco.clone().multiplyScalar(0.62), tinte: true });
      // amarres de bejuco: una vuelta cada tres varas
      for (let m = 1; m < n; m += 3) {
        const x = -LP / 2 + (m + 0.5) * paso;
        P.push({ geo: new T.BoxGeometry(0.05, 0.1, 0.17).translate(x, H0 * f, 0.03), color: blanco.clone().multiplyScalar(0.42), tinte: true });
      }
    }
    P.push(...horcon(T, -LP / 2, k));
    return P;
  }
  // el horcón: un palo rollizo más alto que las varas, clavado, con la horqueta arriba
  function horcon(T, x, k) {
    const blanco = new T.Color(1, 1, 1), c = blanco.clone().multiplyScalar(0.5 + 0.08 * h01(k, 8)), h = H0 * 1.08;
    return [
      { geo: new T.CylinderGeometry(0.06, 0.075, h + HUNDE, 8, 1, false).translate(x, (h + HUNDE) / 2 - HUNDE, 0.02), color: c, tinte: true },
      { geo: new T.CylinderGeometry(0.03, 0.045, 0.28, 6, 1, false).translate(0, 0.14, 0).rotateZ(0.45).translate(x - 0.03, h - 0.02, 0.02), color: c, tinte: true },
      { geo: new T.CylinderGeometry(0.03, 0.045, 0.28, 6, 1, false).translate(0, 0.14, 0).rotateZ(-0.45).translate(x + 0.03, h - 0.02, 0.02), color: c, tinte: true },
    ];
  }
  const GR = { fin: { pivote: [0, 0, 0] } };
  for (let k = 0; k < NP; k++) GR["p" + k] = { pivote: [0, 0, 0] };

  MAQ.OBJETOS.cercacana = {
    medidas: { largo_m: DEF.largo, ancho_m: 0.3, alto_m: DEF.alto },
    poses: ["cerca"],
    // el color de la caña: 0 nueva (paja verdosa), 1 seca, 2 vieja (gris), 3 mojada, 4 empapada (la lluvia la oscurece)
    variantes(ctx) {
      const { tonos, lin, COL, ES } = ctx, k = ES.noche ? 1.25 : 1.0;
      const paja = tonos.muro.clone().lerp(tonos.arena, 0.35).lerp(lin(COL.tierra_media), 0.12).multiplyScalar(0.9 * k);
      const nueva = paja.clone().lerp(tonos.verde, 0.3);
      const vieja = paja.clone().lerp(tonos.muro, 0.45).multiplyScalar(0.85);
      const moja = paja.clone().lerp(lin(COL.tierra_baja), 0.45);
      return [nueva, paja, vieja, moja.clone().multiplyScalar(0.62), moja.clone().multiplyScalar(0.42)];
    },
    grupos: GR,
    pose(t, i, ctx, est) {
      const { L, A } = leer(est), e = A / H0, Pl = LP * e, n = Math.min(NP, Math.max(1, Math.ceil(L / Pl - 0.02)));
      const G = {}, ph = 2 * Math.PI * ctx.hash(i, 733);
      for (let k = 0; k < NP; k++) {
        if (k >= n) { G["p" + k] = [0, 0, 0, 0, 0, 0, 0]; continue; }
        const x = k === n - 1 ? L / 2 - Pl / 2 : -L / 2 + Pl / 2 + k * Pl;
        const sway = 0.0085 * Math.sin((2 * Math.PI * t) / 4.3 - k * 0.55 + ph) + 0.003 * Math.sin((2 * Math.PI * t) / 1.7 + k * 1.3);
        G["p" + k] = [sway, 0, 0, x, 0, 0, e];
      }
      G.fin = [0, 0, 0, L / 2 + LP * e / 2, 0, 0, e];   // el horcón del pano va en x = −LP/2: corrido, cierra en L/2
      return G;
    },
    partes(ctx) {
      const T = ctx.THREE, P = [];
      for (let k = 0; k < NP; k++) pano(T, k).forEach((p) => { p.grupo = "p" + k; P.push(p); });
      horcon(T, -LP / 2, 99).forEach((p) => { p.grupo = "fin"; P.push(p); });
      return P;
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
