// Kit «gente» (video/maqueta/kits/): la GENTE DE UNA PIEZA con personajes de la biblioteca (design/personajes/,
// referencias/diseno/personajes.md) en vez de `persona`. Lo pide una ficha con `"kits": ["gente"]` y lleva en `usa` los
// tipos que reparte (el motor los carga). Publica MAQ.GENTE. Puro: nada de azar ni reloj; sin colores.
//
// MAQ.GENTE.flota(ctx, reparto, n, op) → lo mismo que ctx.flota (n, poner, listo, brillo, tinte, adjunto) para n personas
// de TIPOS MEZCLADOS: `reparto` es (j) → el tipo de la persona j (o una lista que se recorre). Arma una ctx.flota por tipo y
// traduce el índice: quien la usa pone a la persona j como siempre. Un tipo que la maqueta no cargó cae en `persona` (como
// hacían las piezas con `MAQ.OBJETOS.migrante ? … : "persona"`). En `op`, color(j, vs), color2, color3 y pose(j, t, tipo)
// reciben el índice de la pieza (j) y el tipo; `adjuntos` puede ser (tipo) → partes | null (la mochila suelta de `persona`
// que un personaje ya trae puesta).
// MAQ.GENTE.tipo(nombre) → el nombre si su módulo está cargado; si no, "persona".
// MAQ.GENTE.pose(est) → {nom, O}: la pose que pidió quien la puso (el nombre resuelto como lo hace `persona`).
(function (MAQ) {
  const tipo = (t) => (t && MAQ.OBJETOS[t] ? t : "persona");
  function flota(ctx, reparto, n, op = {}) {
    const N = Math.max(0, n | 0), deQue = (j) => tipo(typeof reparto === "function" ? reparto(j) : reparto[j % reparto.length]);
    const T = [], loc = [], glob = {};
    for (let j = 0; j < N; j++) { const t = deQue(j); T.push(t); (glob[t] = glob[t] || []).push(j); loc.push(glob[t].length - 1); }
    const fl = {};
    Object.keys(glob).forEach((t, kt) => {
      const G = glob[t], o = Object.assign({}, op);
      if (op.color) o.color = (k, vs) => op.color(G[k], vs, t);
      if (op.color2) o.color2 = (k, vs) => op.color2(G[k], vs, t);
      if (op.color3) o.color3 = (k, vs) => op.color3(G[k], vs, t);
      if (typeof op.pose === "function") o.pose = (k, tc) => op.pose(G[k], tc, t);
      if (typeof op.adjuntos === "function") o.adjuntos = op.adjuntos(t) || undefined;
      o.semilla = ((op.semilla || 0) + 37 * kt) % 991;
      fl[t] = ctx.flota(t, G.length, o);
    });
    const tipos = Object.keys(fl);
    return {
      n: N, tipos: T,
      tipo: (j) => T[j],
      poner(j, ...a) { const f = fl[T[j]]; if (f) f.poner(loc[j], ...a); },
      listo() { for (const t of tipos) fl[t].listo(); },
      brillo(b) { for (const t of tipos) fl[t].brillo(b); },
      tinte(j, c, k) { const f = fl[T[j]]; if (f) f.tinte(loc[j], c, k); },
      adjunto(j, partes, o) { return fl[T[j]].adjunto(loc[j], partes, o); },
    };
  }
  function pose(est) {
    const E = est || {}, O = E.pose && typeof E.pose === "object" ? E.pose : { nombre: E.pose || null };
    const vel = E.vel !== null && E.vel !== undefined ? E.vel : null;
    let nom = O.nombre || O.pose || null;
    const P = MAQ.OBJETOS.persona && MAQ.OBJETOS.persona.poses;
    if (!nom || (P && P.indexOf(nom) < 0)) nom = vel === null || vel > 0.3 ? "caminar" : "de_pie";
    return { nom, O };
  }
  MAQ.GENTE = { flota, tipo, pose };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
