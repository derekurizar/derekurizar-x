// Evento «desaparecer» (ficha: desaparecer.json): un actor o un flujo se encoge hasta cero en `dur` segundos y no
// vuelve (salvo otro «aparecer» después). Escribe ctx.cuadro.vis[pieza], como «aparecer». Con oficio ≥ 4 (el estándar de lo
// 3D, 2026-12-12) sale con el kit «animar»: se prepara (crece un pelo) y se va. Con oficio < 4, como siempre.
(function (MAQ) {
  MAQ.EVENTOS.desaparecer = {
    orden: 23,
    inicio(t, st, ctx) { ctx.cuadro.vis = ctx.cuadro.vis || {}; },
    aplicar(t, e, ctx) {
      const V = ctx.cuadro.vis = ctx.cuadro.vis || {};
      if (t >= e.t && (ctx.M.oficio || 1) >= 4 && MAQ.ANIMAR) V[e.pieza] = (V[e.pieza] === undefined ? 1 : Math.min(1, V[e.pieza])) * MAQ.ANIMAR.salir(t - e.t, { dur: Math.max(1e-3, e.dur) }).escala;
      else if (t >= e.t) V[e.pieza] = Math.min(V[e.pieza] === undefined ? 1 : V[e.pieza], 1 - ctx.suave(e.t, e.t + Math.max(1e-3, e.dur), t));
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
