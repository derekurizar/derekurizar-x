// Evento «entrar» (ficha: entrar.json): un actor o un flujo ENTRA CON SU PESO (kit «animar»). Lo ligero (una persona, una
// moto, un rótulo de cartón) llega rápido, se pasa de su tamaño y se asienta; lo medio apenas se pasa; lo pesado (un
// camión, una casa, una máquina) llega más despacio y sin pasarse, y se achata un instante al quedar. Escribe
// ctx.cuadro.vis[pieza] como `aparecer` (lo leen actor y flujo); antes de su primer entrar, la pieza no se ve.
(function (MAQ) {
  MAQ.EVENTOS.entrar = {
    orden: 23,
    inicio(t, st, ctx) { ctx.cuadro.vis = ctx.cuadro.vis || {}; },
    aplicar(t, e, ctx) {
      const V = ctx.cuadro.vis = ctx.cuadro.vis || {};
      if (t >= e.t) V[e.pieza] = MAQ.ANIMAR.entrar(t - e.t, { dur: e.dur, peso: e.peso, modo: "crecer" }).escala;
      else if (V[e.pieza] === undefined) V[e.pieza] = 0;
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
