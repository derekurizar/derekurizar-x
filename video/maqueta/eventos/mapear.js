// Evento «mapear» (ficha: mapear.json; reglas: scripts/maqueta_tipos/mapear.py): lo que le pasa al mapa de un dato. No
// dibuja nada: la pieza «mapadato» lee sus eventos y calcula el estado de cada unidad en `t` (pintada, encendida,
// levantada…) recorriéndolos desde cero en cada cuadro. Aquí solo se aviva el mapa mientras dura (para «resaltar»).
(function (MAQ) {
  MAQ.EVENTOS.mapear = {
    orden: 26,
    aplicar(t, e, ctx) {
      if (t < e.t || t > e.t + e.dur) return;
      const B = ctx.cuadro.brillo; B[e.pieza] = Math.max(B[e.pieza] || 1, 1);
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
