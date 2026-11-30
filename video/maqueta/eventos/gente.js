// Evento «gente» (ficha: gente.json; reglas: scripts/maqueta_tipos/gente.py): lo que hace el pueblo de 100. No dibuja
// nada: la pieza «pueblo» lee sus eventos y calcula a cada persona en `t` recorriéndolos desde cero (seek puro). Aquí solo
// se aviva el pueblo mientras dura (para «resaltar»).
(function (MAQ) {
  MAQ.EVENTOS.gente = {
    orden: 27,
    aplicar(t, e, ctx) {
      if (t < e.t || t > e.t + e.dur) return;
      const B = ctx.cuadro.brillo; B[e.pieza] = Math.max(B[e.pieza] || 1, 1);
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
