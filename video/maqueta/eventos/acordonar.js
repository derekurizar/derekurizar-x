// Evento «acordonar» (ficha: acordonar.json; reglas: scripts/maqueta_tipos/acordonar.py): las FASES de una
// `escenaacordonada`, cada una cuando la voz la nombra. No dibuja nada: le dice a la pieza en qué fase va por el canal
// oficial ctx.fase(pieza, fase, 0–1) y la pieza dibuja (lo publica en MAQ.ESCENAACORDONADA):
//  · llegar: la patrulla y la moto entran por la calle y frenan; los agentes bajan y van a su puesto;
//  · acordonar: salen los parales, dos agentes tienden la cinta de poste a poste y los vecinos retroceden detrás de ella;
//  · procesar: los técnicos entran al cordón, se arma la mesa del puesto de mando y salen los marcadores uno a uno;
//    luego fotografían con destello, se agachan junto a cada marcador y anotan;
//  · desviar: el agente de tránsito va a la esquina, pone los conos y los carros que llegan doblan;
//  · retirar: la ambulancia se va despacio por la calle (sin sirena dibujada).
// Lo cumplido se queda (la fase se sostiene en 1 después de `dur`) y sigue vivo. Nunca aparece nada en el suelo del cordón
// salvo los marcadores. `vel` acelera o frena el avance dentro de `dur`. Seek puro: el avance es función de t.
(function (MAQ) {
  const PRE = 0.3;   // con el evento en t ≤ 0.1 (gancho): el avance que ya lleva en el cuadro cero
  MAQ.EVENTOS.acordonar = {
    orden: 5,
    aplicar(t, e, ctx) {
      const pre = e.t <= 0.1 ? PRE : 0;
      if (t < e.t && !pre) return;
      const vel = e.vel || 1, u = ctx.clamp(pre + (1 - pre) * Math.max(0, t - e.t) * vel / Math.max(0.1, e.dur), 0, 1);
      ctx.fase(e.pieza, e.fase, ctx.suave(0, 1, u));
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
