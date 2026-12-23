// Objeto «mangle» (ficha: mangle.json): una FRANJA de mangle rojo (Rhizophora mangle) bajo, de 5 a 8 m de dosel, sobre
// raíces zancudas que bajan en arco al agua, con un bosque más alto detrás (genérico: ninguna otra especie dibujada).
// En METROS (x adelante = a lo largo de la franja, y arriba, z a su derecha = el lado del AGUA); el origen en el suelo, al
// centro de la franja: póngalo a la altura del agua en la orilla (las raíces bajan HUNDE m bajo el origen y entran en ella).
// Lo dibuja `actor` (quieto en un `lugar`, mirando a `rumbo` = hacia dónde corre la orilla; el agua queda a su derecha).
//
// Parámetros en `pose_param` del actor (números; sin ellos, 40 m con 14 mangles, dosel de 6.5 m y 14 m de bosque detrás):
//   trecho  = el largo de la franja (4–200 m), pila = cuántos mangles (1–40), alto = el dosel (5–8 m, lo verificado),
//   alcance = el fondo del bosque detrás (0–40 m; 0 = sin bosque). Como un objeto no se rehace por instancia, cada mangle
//   es un GRUPO (tronco y raíces) con su COPA como grupo hijo; la pose los pone en su sitio (dx a lo largo, dz entre la fila
//   del agua y la de tierra), los escala al dosel pedido y apaga (escala 0) los que sobran. El bosque son NB copas altas
//   que la pose reparte detrás. La SEMILLA (la del actor, de su id) mueve cada árbol de su sitio y desfasa el viento.
// Con vida: las copas se mecen apenas (≈ 1°, una ola que corre a lo largo de la franja), puro de t; raíces quietas.
// Sin luces: de noche, solo la silueta (el verde aclarado en el estilo noche para que se lea sobre el fondo oscuro).
(function (MAQ) {
  const NT = 40, NB = 16, HUNDE = 1.0, DOSEL = 6.4;
  const DEF = { largo: 40, arboles: 14, alto: 6.5, bosque: 14 };
  const h01 = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };   // azar fijo de la geometría
  // un cilindro de a a b ([x, y, z], metros) con radios ra (en a) y rb (en b)
  const CYL = (T, a, b, ra, rb, seg) => {
    const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = Math.max(0.01, d.length());
    return new T.CylinderGeometry(rb, ra, l, seg || 6, 1, false)
      .applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()))
      .translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  };
  // un arco (bezier cuadrática p0 → p1 → p2) en n tramos de cilindro, del grueso r0 al r1; el último tramo, mojado
  const ARCO = (T, p0, p1, p2, r0, r1, n, col, colMoj, P) => {
    const q = (u) => [0, 1, 2].map((c) => (1 - u) * (1 - u) * p0[c] + 2 * (1 - u) * u * p1[c] + u * u * p2[c]);
    for (let m = 0; m < n; m++) {
      const a = q(m / n), b = q((m + 1) / n), r = r0 + (r1 - r0) * (m / n), rr = r0 + (r1 - r0) * ((m + 1) / n);
      P.push({ geo: CYL(T, a, b, r, rr, 6), color: b[1] < 0.45 ? colMoj : col });
    }
  };
  // UN MANGLE (k varía la forma): tronco corto sobre el haz de raíces zancudas, ramas, raíces aéreas que cuelgan; la copa aparte
  function mangle(T, k, c) {
    const tr = [], co = [], blanco = new T.Color(1, 1, 1), hoja = (f) => blanco.clone().multiplyScalar(f);
    const ax = (h01(k, 1) - 0.5) * 0.35, az = (h01(k, 2) - 0.5) * 0.35, hj = 1.35 + 0.45 * h01(k, 3);   // dónde se juntan las raíces
    tr.push({ geo: CYL(T, [0, hj - 0.25, 0], [ax, 3.85, az], 0.18, 0.13, 12), color: c.tronco });
    tr.push({ geo: new T.CylinderGeometry(0.2, 0.2, 0.22, 12).translate(0, hj - 0.2, 0), color: c.tronco });     // el nudo de donde salen
    // las raíces zancudas: 9–11 arcos que salen del tronco y caen hacia afuera, más largos del lado del agua (+z)
    const nr = 9 + Math.floor(h01(k, 4) * 3);
    for (let j = 0; j < nr; j++) {
      const a = (j / nr) * 2 * Math.PI + (h01(k, 10 + j) - 0.5) * 0.5, ca = Math.cos(a), sa = Math.sin(a);
      const h0 = hj - 0.15 + 0.9 * h01(k, 30 + j) * (j % 3 === 0 ? 1.4 : 0.6);
      const R = 1.25 + 0.9 * h01(k, 50 + j) + (sa > 0 ? 0.55 * sa : 0);
      const p0 = [0.12 * ca + ax * (h0 / 3.8), h0, 0.12 * sa + az * (h0 / 3.8)];
      const p1 = [0.5 * R * ca, h0 + 0.4 + 0.25 * h01(k, 70 + j), 0.5 * R * sa], p2 = [R * ca, -HUNDE, R * sa];
      ARCO(T, p0, p1, p2, 0.085, 0.06, 5, c.raiz, c.moja, tr);
      if (j % 2 === 0) {                                                   // una rama de la raíz que se abre a medio arco
        const m = [0.42 * R * ca, h0 * 0.62 + 0.25, 0.42 * R * sa], a2 = a + 0.45, R2 = 0.72 * R;
        ARCO(T, m, [0.6 * R2 * Math.cos(a2), h0 * 0.45 + 0.2, 0.6 * R2 * Math.sin(a2)], [R2 * Math.cos(a2), -HUNDE, R2 * Math.sin(a2)], 0.05, 0.04, 3, c.raiz, c.moja, tr);
      }
    }
    // las ramas, del tronco a la copa
    const nb = 4 + Math.floor(h01(k, 5) * 2);
    for (let j = 0; j < nb; j++) {
      const a = (j / nb) * 2 * Math.PI + h01(k, 80 + j), R = 1.2 + 0.6 * h01(k, 90 + j);
      tr.push({ geo: CYL(T, [ax * 0.8, 3.1 + 0.3 * h01(k, 95 + j), az * 0.8], [R * Math.cos(a), 4.45 + 0.3 * h01(k, 99 + j), R * Math.sin(a)], 0.08, 0.05, 6), color: c.tronco });
    }
    // las raíces aéreas que cuelgan de las ramas hasta el agua (2–3, finas)
    const na = 2 + Math.floor(h01(k, 6) * 2);
    for (let j = 0; j < na; j++) {
      const a = (j / na) * 2 * Math.PI + 0.7 + h01(k, 110 + j), R = 1.0 + 0.5 * h01(k, 120 + j);
      ARCO(T, [R * Math.cos(a), 4.2, R * Math.sin(a)], [R * 1.08 * Math.cos(a), 1.8, R * 1.08 * Math.sin(a)], [R * 1.18 * Math.cos(a), -HUNDE, R * 1.18 * Math.sin(a)], 0.032, 0.028, 3, c.raiz, c.moja, tr);
    }
    // la copa (grupo hijo, pivote en su base): densa y ancha, de hojas lustrosas; abajo, su cara en sombra
    co.push({ geo: new T.IcosahedronGeometry(1.75, 1).scale(1.4, 0.6, 1.4).translate(ax, 5.2, az), color: hoja(1.0), tinte: true });
    const nc = 5 + Math.floor(h01(k, 7) * 2);
    for (let j = 0; j < nc; j++) {
      const a = (j / nc) * 2 * Math.PI + h01(k, 130 + j) * 0.8, R = 1.75 + 0.55 * h01(k, 140 + j), r = 1.05 + 0.4 * h01(k, 150 + j);
      co.push({ geo: new T.IcosahedronGeometry(r, 1).scale(1.05, 0.66, 1.05).rotateY(h01(k, 160 + j) * 3).translate(ax + R * Math.cos(a), 4.6 + 0.55 * h01(k, 170 + j), az + R * Math.sin(a)),
        color: hoja(0.84 + 0.3 * h01(k, 180 + j)), tinte: true });
    }
    co.push({ geo: new T.IcosahedronGeometry(0.95, 1).scale(1, 0.7, 1).translate(ax + 0.3, 5.75, az - 0.2), color: hoja(1.14), tinte: true });
    co.push({ geo: new T.IcosahedronGeometry(1.9, 1).scale(1.55, 0.22, 1.55).translate(ax, 4.45, az), color: hoja(0.55), tinte: true });   // la sombra de la copa
    return { tr, co };
  }
  // UNA COPA DEL BOSQUE DE ATRÁS: genérica (tronco recto y copa alta y redonda), más alta que el mangle y de otro verde
  function bosque(T, k, c) {
    const P = [], hb = 8.0 + 2.5 * h01(k, 201);
    P.push({ geo: CYL(T, [0, -0.5, 0], [0.2, hb, 0.1], 0.32, 0.2, 10), color: c.tronco2 });
    P.push({ geo: CYL(T, [0.1, hb - 1.6, 0], [1.6, hb + 0.6, 0.5], 0.14, 0.09, 6), color: c.tronco2 });
    P.push({ geo: CYL(T, [0.1, hb - 1.2, 0], [-1.4, hb + 0.7, -0.6], 0.14, 0.09, 6), color: c.tronco2 });
    P.push({ geo: new T.IcosahedronGeometry(2.9, 1).scale(1.2, 0.85, 1.2).translate(0, hb + 0.7, 0), color: c.selva });
    for (let j = 0; j < 5; j++) {
      const a = (j / 5) * 2 * Math.PI + h01(k, 210 + j), R = 2.4 + 0.7 * h01(k, 220 + j), r = 1.8 + 0.6 * h01(k, 230 + j);
      P.push({ geo: new T.IcosahedronGeometry(r, 1).scale(1, 0.75, 1).translate(R * Math.cos(a), hb - 0.2 + 0.9 * h01(k, 240 + j), R * Math.sin(a)),
        color: c.selva.clone().multiplyScalar(0.85 + 0.3 * h01(k, 250 + j)) });
    }
    // el piso de en medio y el sotobosque: tapan los troncos y unen la copa alta con la franja del mangle
    for (let j = 0; j < 3; j++) {
      const a = (j / 3) * 2 * Math.PI + h01(k, 260 + j), R = 1.6 + 0.8 * h01(k, 270 + j);
      P.push({ geo: new T.IcosahedronGeometry(2.6 + 0.5 * h01(k, 280 + j), 1).scale(1.25, 0.95, 1.25).translate(R * Math.cos(a), hb * 0.68 + 0.8 * h01(k, 290 + j), R * Math.sin(a)),
        color: c.selva.clone().multiplyScalar(0.8 + 0.15 * h01(k, 300 + j)) });
    }
    P.push({ geo: new T.IcosahedronGeometry(2.9, 1).scale(1.5, 1.0, 1.2).translate(0.4, 2.2, 1.4), color: c.selva.clone().multiplyScalar(0.7) });
    return P;
  }
  const leer = (est) => {
    const q = est && est.pose && typeof est.pose === "object" ? est.pose : {}, c = (v, a, b, d) => (typeof v === "number" && isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
    return { L: c(q.trecho, 4, 200, DEF.largo), S: Math.round(c(q.pila, 1, NT, DEF.arboles)), A: c(q.alto, 5, 8, DEF.alto), F: c(q.alcance, 0, 40, DEF.bosque) };
  };
  const GR = {};
  for (let k = 0; k < NT; k++) { GR["m" + k] = { pivote: [0, 0, 0] }; GR["c" + k] = { pivote: [0, 4.4, 0], padre: "m" + k }; }
  for (let k = 0; k < NB; k++) GR["b" + k] = { pivote: [0, 0, 0] };
  const CERO = [0, 0, 0, 0, 0, 0, 0];
  MAQ.OBJETOS.mangle = {
    medidas: { largo_m: DEF.largo, ancho_m: 26, alto_m: 12.5 },
    // el verde del mangle: 0 lustroso pleno, 1 más oscuro, 2 algo amarillento (hojas viejas); el bosque de atrás va aparte
    variantes(ctx) {
      const { tonos, lin, COL, ES } = ctx, s = ES.modo === 1 ? 2.0 : 1;
      const v = tonos.verde.clone().multiplyScalar(s);
      return [v.clone(), v.clone().multiplyScalar(0.82), v.clone().lerp(lin(COL.tierra_media), 0.18).multiplyScalar(1.05)];
    },
    grupos: GR,
    poses: ["franja"],
    pose(t, i, ctx, est) {
      const { L, S, A, F } = leer(est), G = {}, paso = L / S, ph = 2 * Math.PI * ctx.hash(i, 931), base = A / DOSEL;
      for (let k = 0; k < NT; k++) {
        if (k >= S) { G["m" + k] = CERO; G["c" + k] = CERO; continue; }
        // a lo largo: su lugar más un empujón; a lo ancho: entre la fila del agua (+z) y la de tierra, en 6 m
        const x = S === 1 ? 0 : -L / 2 + (k + 0.5) * paso + (ctx.hash(i * 61 + k, 932) - 0.5) * 0.6 * paso;
        const u = S === 1 ? 0.5 : (k % 3 === 0 ? 0.85 : k % 3 === 1 ? 0.45 : 0.1) + (ctx.hash(i * 61 + k, 933) - 0.5) * 0.25;
        const z = S === 1 ? 0 : -2.8 + 5.8 * u;
        // los de la fila del agua, un poco más bajos y vencidos hacia ella; dentro del dosel pedido (± 8 %)
        const e = base * (0.92 + 0.16 * ctx.hash(i * 61 + k, 934)) * (u > 0.7 ? 0.9 : 1);
        const incl = u > 0.7 ? 0.05 + 0.04 * ctx.hash(i * 61 + k, 935) : 0.015 * (ctx.hash(i * 61 + k, 936) - 0.5);
        G["m" + k] = [incl, 2 * Math.PI * ctx.hash(i * 61 + k, 937), 0, x, 0, z, e];
        // la copa se mece: una ola lenta que corre a lo largo de la franja y un temblor más corto
        const w = (2 * Math.PI * t) / 4.8 - x / 18 + ph, q = (2 * Math.PI * t) / 2.9 + k * 1.7;
        G["c" + k] = [0.016 * Math.sin(w) + 0.005 * Math.sin(q), 0, 0.012 * Math.cos(w * 0.9 + 0.6) + 0.004 * Math.sin(q * 1.3), 0, 0, 0];
      }
      // el bosque: detrás de la franja (−z), en una o dos filas según el fondo, estirado para no dejar huecos
      const nb = F > 0 ? Math.max(1, Math.min(NB, Math.round(L / 7))) : 0, pb = nb ? L / nb : 0, sb = nb ? Math.min(2.2, Math.max(0.9, pb / 6.5)) : 0;
      for (let k = 0; k < NB; k++) {
        if (k >= nb) { G["b" + k] = CERO; continue; }
        const x = nb === 1 ? 0 : -L / 2 + (k + 0.5) * pb + (ctx.hash(i * 71 + k, 941) - 0.5) * 0.5 * pb;
        const z = -4.8 - (F > 12 && k % 2 ? 0.55 : 0.2) * F - ctx.hash(i * 71 + k, 942) * 0.3 * F;
        const m = 0.005 * Math.sin((2 * Math.PI * t) / 6.1 + k * 0.8 + ph);
        G["b" + k] = [m, 2 * Math.PI * ctx.hash(i * 71 + k, 943), 0, x, 0, z, sb * (0.9 + 0.2 * ctx.hash(i * 71 + k, 944))];
      }
      return G;
    },
    partes(ctx) {
      const { THREE: T, tonos, lin, COL, ES } = ctx, oscuro = ES.modo === 1, P = [];
      const raiz = tonos.linea.clone().lerp(tonos.muro, 0.55).lerp(lin(COL.tierra_media), 0.25).multiplyScalar(oscuro ? 1.35 : 0.85);
      const c = {
        tronco: raiz.clone().multiplyScalar(0.85), raiz, moja: raiz.clone().multiplyScalar(0.55),
        tronco2: tonos.linea.clone().lerp(tonos.muro, 0.6).multiplyScalar(oscuro ? 1.1 : 0.7),
        selva: tonos.verde.clone().lerp(tonos.campo2 || tonos.verde, 0.35).multiplyScalar(oscuro ? 1.5 : 0.78),
      };
      const g = (grupo, q) => q.forEach((p) => { p.grupo = grupo; P.push(p); });
      for (let k = 0; k < NT; k++) { const m = mangle(T, k, c); g("m" + k, m.tr); g("c" + k, m.co); }
      for (let k = 0; k < NB; k++) g("b" + k, bosque(T, k, c));
      return P;
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
