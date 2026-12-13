// Evento «sacudir» (ficha: sacudir.json): LA CÁMARA TIEMBLA un instante y se apaga (kit «animar», temblor): un golpe, una
// explosión, un derrumbe, el instante de un sismo. Gira la cámara fracciones de grado alrededor de donde ya miraba (no la
// mueve de sitio: los encuadres y las marcas siguen donde estaban) y, como todo, sale de t: el mismo temblor en cada
// render. La cámara se vuelve a poner en cada cuadro (ponerCamara), así que no queda nada acumulado.
(function (MAQ) {
  MAQ.EVENTOS.sacudir = {
    orden: 90,
    aplicar(t, e, ctx) {
      const tr = t - e.t;
      if (!(tr > 0 && tr < e.dur)) return;
      const g = Math.PI / 180, [a, b, c] = MAQ.ANIMAR.temblor(tr, { amp: e.fuerza * g, dur: e.dur, frec: e.frec, semilla: e.semilla }, ctx.hash);
      const cam = ctx.camera; cam.rotateX(a); cam.rotateY(b); cam.rotateZ(c * 0.4); cam.updateMatrixWorld(true);
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
