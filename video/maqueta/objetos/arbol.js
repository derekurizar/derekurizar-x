// Objeto «arbol» (ficha: arbol.json): un árbol de 7 m (tronco y copa). Low-poly con primitivas de three.js, en METROS
// (x adelante, y arriba, z a su derecha; el origen en el suelo, al centro). Lo dibujan las piezas que lo `usa`n (actor,
// flujo) con ctx.flota: las partes con `tinte` toman el color de la instancia (una de `variantes`, por semilla); `luz` = parte
// que brilla sola (faros, ventanas de noche). Sin colores escritos: todo sale de ctx.tonos y ctx.COL.
// OFICIO 2 (m601; solo con `maqueta.oficio` ≥ 2 —M.oficio—; con 1, la geometría exacta de antes): TRES SILUETAS por
// instancia, deterministas (ctx.hash de la instancia + la semilla de la flota): REDONDA (una copa de varios volúmenes con
// su luz y su sombra), EXTENDIDA (la copa ancha y plana, de sombrilla, sobre un tronco que se abre en ramas) y CONÍFERA
// (tres conos), cada una girada y de 0.9 a 1.04 de su tamaño, dentro de las medidas de siempre (4.4 × 4.4 × 7 m). La
// PALMA (tronco curvo, penacho de hojas que caen y cocos) solo sale si la pieza la pide: ctx.flota("arbol", n, {pose:
// "palma"}) — o el nombre de cualquier silueta, o una función (i, t) → nombre—: una palma no aparece al azar en una calle
// de tierra fría. Cada silueta es un grupo (`formas`) y la pose deja a escala 0 las que no son.
(function (MAQ) {
  const B = (T, l, h, w, x, y, z) => new T.BoxGeometry(l, h, w).translate(x, y + h / 2, z);   // caja con la base en y
  // m601: un palo de sección g de a a b ([x, y, z] en metros): ramas, el tronco de la palma, sus hojas
  const SEG = (T, a, b, g, g2) => {
    const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length();
    return new T.BoxGeometry(l, g, g2 || g).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(1, 0, 0), d.normalize()))
      .translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  };
  const FORMAS = ["redonda", "extendida", "conifera", "palma"], PESO = [0.5, 0.3, 0.2];   // la palma, solo pedida
  const of2 = (ctx) => ((ctx.M && ctx.M.oficio) || 1) >= 2;
  const forma = (ctx, i, pedida) => {
    const k = FORMAS.indexOf(pedida); if (k >= 0) return k;
    const u = ctx.hash(i, 601); let a = 0; for (let j = 0; j < PESO.length; j++) { a += PESO[j]; if (u < a) return j; } return 0;
  };
  function partes2(ctx) {
    const { THREE: T, tonos } = ctx, blanco = new T.Color(1, 1, 1), tronco = tonos.linea.clone().lerp(tonos.muro, 0.6);
    const hoja = (k) => blanco.clone().multiplyScalar(k);            // la copa toma el tinte de la instancia; k la aclara o la oscurece
    const P = [], g = (grupo, q) => q.forEach((p) => { p.grupo = grupo; P.push(p); });
    g("redonda", [
      { geo: new T.CylinderGeometry(0.2, 0.32, 3.0, 7).translate(0, 1.5, 0), color: tronco },
      { geo: SEG(T, [0, 2.4, 0], [0.9, 3.4, 0.3], 0.16), color: tronco },
      { geo: SEG(T, [0, 2.6, 0], [-0.8, 3.5, -0.4], 0.15), color: tronco },
      { geo: new T.IcosahedronGeometry(1.75, 1).translate(0, 4.75, 0), color: hoja(1.0), tinte: true },
      { geo: new T.IcosahedronGeometry(1.2, 1).translate(1.0, 4.0, 0.5), color: hoja(0.9), tinte: true },
      { geo: new T.IcosahedronGeometry(1.15, 1).translate(-0.95, 4.1, -0.55), color: hoja(0.86), tinte: true },
      { geo: new T.IcosahedronGeometry(1.0, 1).translate(0.3, 5.75, -0.4), color: hoja(1.12), tinte: true },
    ]);
    g("extendida", [
      { geo: new T.CylinderGeometry(0.22, 0.34, 2.6, 7).translate(0, 1.3, 0), color: tronco },
      { geo: SEG(T, [0, 2.4, 0], [1.3, 3.9, 0.4], 0.17), color: tronco },
      { geo: SEG(T, [0, 2.4, 0], [-1.2, 3.8, 0.5], 0.17), color: tronco },
      { geo: SEG(T, [0, 2.4, 0], [0.1, 4.0, -1.2], 0.15), color: tronco },
      { geo: new T.IcosahedronGeometry(2.1, 1).scale(1, 0.42, 1).translate(0, 4.4, 0), color: hoja(1.0), tinte: true },
      { geo: new T.IcosahedronGeometry(1.3, 1).scale(1, 0.55, 1).translate(0.8, 4.9, 0.4), color: hoja(1.1), tinte: true },
      { geo: new T.IcosahedronGeometry(1.2, 1).scale(1, 0.5, 1).translate(-0.9, 4.75, -0.5), color: hoja(0.9), tinte: true },
    ]);
    g("conifera", [
      { geo: new T.CylinderGeometry(0.16, 0.26, 1.6, 6).translate(0, 0.8, 0), color: tronco },
      { geo: new T.ConeGeometry(1.75, 2.7, 8).translate(0, 2.55, 0), color: hoja(0.78), tinte: true },
      { geo: new T.ConeGeometry(1.35, 2.4, 8).rotateY(0.4).translate(0, 4.05, 0), color: hoja(0.84), tinte: true },
      { geo: new T.ConeGeometry(0.9, 2.1, 8).rotateY(0.8).translate(0, 5.6, 0), color: hoja(0.92), tinte: true },
    ]);
    // la palma: tronco curvo en cuatro tramos, el penacho de ocho hojas que caen y tres cocos
    const tr = [[0, 0, 0], [0.15, 1.7, 0], [0.4, 3.4, 0], [0.7, 5.0, 0], [1.0, 6.2, 0]], pal = [];
    for (let k = 0; k + 1 < tr.length; k++) pal.push({ geo: SEG(T, tr[k], tr[k + 1], 0.3 - 0.03 * k), color: tronco });
    const co = tr[tr.length - 1];
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * 2 * Math.PI + 0.2, l = 1.5 + 0.12 * (k % 3), m = [co[0] + Math.cos(a) * l * 0.55, co[1] + 0.35, co[2] + Math.sin(a) * l * 0.55];
      const f = [co[0] + Math.cos(a) * l, co[1] - 0.6 - 0.2 * (k % 2), co[2] + Math.sin(a) * l];
      pal.push({ geo: SEG(T, co, m, 0.05, 0.5), color: hoja(1.05), tinte: true }, { geo: SEG(T, m, f, 0.05, 0.38), color: hoja(0.92), tinte: true });
    }
    for (let k = 0; k < 3; k++) pal.push({ geo: new T.IcosahedronGeometry(0.16, 0).translate(co[0] + 0.2 * Math.cos(k * 2.1), co[1] - 0.25, 0.2 * Math.sin(k * 2.1)), color: tronco.clone().lerp(tonos.arena || tronco, 0.3) });
    g("palma", pal.map((p) => { p.geo.translate(-0.5, 0, 0); return p; }));
    return P;
  }
  MAQ.OBJETOS.arbol = {
    medidas: { largo_m: 4.4, ancho_m: 4.4, alto_m: 7.0 },
    variantes(ctx) { const v = ctx.tonos.verde, s = ctx.ES.modo === 1 ? 2.2 : 1; return [v.clone().multiplyScalar(s), v.clone().multiplyScalar(s * 0.85).lerp(ctx.tonos.techo, 0.15), v.clone().multiplyScalar(s * 1.15)]; },
    // m601: las siluetas de oficio 2 (grupos sin padre, en el marco del objeto); con oficio 1 ninguna parte las usa
    formas: FORMAS,
    grupos: { redonda: { pivote: [0, 0, 0] }, extendida: { pivote: [0, 0, 0] }, conifera: { pivote: [0, 0, 0] }, palma: { pivote: [0, 0, 0] } },
    forma,
    pose(t, i, ctx, est) {
      const q = est && est.pose, k = forma(ctx, i, q && typeof q === "object" ? q.nombre : q), G = {};
      FORMAS.forEach((f, j) => { G[f] = j === k ? [0, 2 * Math.PI * ctx.hash(i, 602), 0, 0, 0, 0, 0.9 + 0.14 * ctx.hash(i, 603)] : [0, 0, 0, 0, 0, 0, 0]; });
      return G;
    },
    partes(ctx) {
      if (of2(ctx)) return partes2(ctx);
      const { THREE: T, tonos } = ctx, blanco = new T.Color(1, 1, 1), tronco = tonos.linea.clone().lerp(tonos.muro, 0.6);
      return [
        { geo: new T.CylinderGeometry(0.22, 0.3, 2.4, 6).translate(0, 1.2, 0), color: tronco },
        { geo: new T.IcosahedronGeometry(2.2, 0).translate(0, 4.4, 0), color: blanco, tinte: true },
      ];
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
