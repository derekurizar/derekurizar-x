// Evento «rafaga» (ficha: rafaga.json): UNA RÁFAGA DE PARTÍCULAS sale de un lugar y se apaga (kit «particulas»): el polvo
// de algo que cae o se derrumba, el humo de algo que arranca o se quema, las chispas de un golpe o un corto, la salpicadura
// de algo que cae al agua. Es la acción secundaria de un impacto: va con el evento que lo causa (y, si es fuerte, con
// `sacudir`). Una nube por tipo; seek puro: cada partícula sale de cuánto lleva su ráfaga.
(function (MAQ) {
  MAQ.EVENTOS.rafaga = {
    orden: 46,
    armar(ctx, lista) {
      const por = {};
      for (const e of lista) por[e.de] = (por[e.de] || 0) + e.cuantas;
      const nubes = {};
      for (const t in por) nubes[t] = MAQ.PARTICULAS.nube(ctx, por[t], t);
      return { nubes };
    },
    inicio(t, st) { for (const k in st.nubes) st.nubes[k].limpiar(); },
    aplicar(t, e, ctx, st) {
      st.nubes[e.de].rafaga(t - e.t, { x: e.lugar[0], y: e.lugar[1], lev: e.alto_base_m, radio_m: e.radio_m, alto_m: e.alto_m, dur: e.dur, cuantas: e.cuantas, semilla: e.semilla });
    },
    en(t, st) { for (const k in st.nubes) st.nubes[k].listo(); },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
