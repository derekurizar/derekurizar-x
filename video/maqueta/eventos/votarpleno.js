// Evento «votarpleno» (ficha: votarpleno.json; reglas: scripts/maqueta_tipos/votarpleno.py): una votación en el pleno
// sobre una pieza `congresopleno`, por FASES que siguen la voz; lo cumplido queda:
//  · sesionar: el hemiciclo se llena de vida (la pieza lo lee con ctx.fase: más gente gira, escribe, se pone de pie) y la
//    pantalla se aviva;
//  · votar: las curules se encienden una tras otra en tres estados (a favor en el acento, en contra en el secundario
//    apagado, ausentes a oscuras) repartidas por la sala AL AZAR con la semilla (sin orden de bancadas) y, a la vez, las
//    tres barras de la pantalla crecen con lo encendido;
//  · umbral: una marca en la barra de los votos a favor señala `umbral`; si a_favor ≥ umbral la barra la cruza y destella;
//  · aprobar: quien preside baja el mazo y las curules a favor laten una vez;
//  · enviar: el cartapacio sale de la mesa de la Junta, cruza el hemiciclo, sale por la puerta y llega a la banqueta.
// Enciende EXACTAMENTE `a_favor`, `en_contra` y `ausentes` curules (las que sobran quedan neutras). Con `vacias`, las
// curules de los ausentes quedan sin su diputado desde el principio (es el estado de la sala, no una animación).
// Escribe en lo que la pieza publica (MAQ.CONGRESOPLENO.piezas[pieza], que la pieza limpia en `inicio`) y le dice su fase
// por el canal oficial ctx.fase(pieza, fase, 0–1). Seek puro: todo sale de t (las permutaciones, de la semilla).
(function (MAQ) {
  const FASES = ["sesionar", "votar", "umbral", "aprobar", "enviar"];
  const PRE = 0.3;                         // con el evento en t ≤ 0.1 (gancho): el avance que ya lleva en el cuadro cero
  const perms = new Map();                 // memo de permutaciones (fijas por semilla: no es estado entre cuadros)
  function perm(N, sem, hash) {
    const k = N + ":" + sem;
    if (perms.has(k)) return perms.get(k);
    const P = Array.from({ length: N }, (_, i) => i).map((i) => [hash(i + sem * 7907, 61), i]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    perms.set(k, P);
    return P;
  }

  MAQ.EVENTOS.votarpleno = {
    orden: 64,
    armar() { return {}; },
    aplicar(t, e, ctx) {
      const st = MAQ.CONGRESOPLENO && MAQ.CONGRESOPLENO.piezas[e.pieza];
      if (!st) return;
      const { clamp, hash } = ctx;
      const s3 = (x) => { const v = clamp(x, 0, 1); return v * v * (3 - 2 * v); };
      const N = st.N, fi = FASES.indexOf(e.fase), vel = e.vel || 1, sem = (e.semilla | 0) * 31 + 7;
      const nF = Math.min(N, e.a_favor | 0), nC = Math.min(N - nF, e.en_contra | 0), nA = Math.min(N - nF - nC, e.ausentes | 0);
      const quien = perm(N, sem, hash);                       // qué curul vota qué: al azar, sin bancadas
      const estado = (j) => j < nF ? 1 : j < nF + nC ? 2 : j < nF + nC + nA ? 3 : 0;
      // las curules de los ausentes, vacías desde el principio (el estado de la sala)
      if (e.vacias !== false && fi >= 1) for (let j = nF + nC; j < nF + nC + nA; j++) st.vacia[quien[j]] = 1;
      const gancho = (+e.t || 0) <= 0.1, dur = Math.max(0.05, +e.dur || 1);
      if (t < e.t && !gancho) return;
      let p = clamp((t - e.t) / dur, 0, 1);
      if (gancho) p = PRE + (1 - PRE) * p;
      ctx.fase(e.pieza, e.fase, p);
      if (fi === 0) return;
      // los votos: en «votar» se encienden en orden al azar dentro de `dur`; en las fases de después, ya están
      const tiene = nF + nC + nA > 0, cuenta = [0, 0, 0];
      if (tiene) {
        const orden = perm(N, sem + 101, hash), tramo = clamp(0.85 / vel, 0.2, 0.9), fade = Math.min(0.12, 0.35 / dur);
        const fadeIn = fi === 1 ? null : s3((t - e.t) / 0.4);
        for (let n = 0; n < N; n++) {
          const i = orden[n], j = quien.indexOf(i);
          const es = estado(j); if (!es) continue;
          const k = fi === 1 ? s3((p - 0.04 - tramo * n / N) / fade) : (gancho ? 1 : fadeIn);
          if (k <= 0) continue;
          if (k >= st.kv[i]) { st.voto[i] = es; st.kv[i] = k; }
          if (k >= 0.5) cuenta[es - 1]++;
        }
        for (let b = 0; b < 3; b++) st.bar[b] = Math.max(st.bar[b], cuenta[b] / N);
      }
      if (fi === 2) {                                         // umbral: la marca entra y, si se cruza, la barra destella
        st.um = Math.max(st.um, clamp((e.umbral | 0) / N, 0, 1));
        st.kum = Math.max(st.kum, s3(p / 0.25));
        if (nF >= (e.umbral | 0)) st.destello = Math.max(st.destello, p > 0.35 ? Math.max(0, Math.sin(Math.PI * clamp((p - 0.35) / 0.35, 0, 1))) * (p < 0.7 ? 1 : 0) : 0);
      } else if (fi > 2 && e.umbral !== undefined && e.umbral !== null && e.marca !== false) {
        st.um = Math.max(st.um, clamp((e.umbral | 0) / N, 0, 1)); st.kum = 1;
      }
      if (fi === 3) {                                         // aprobar: el mazo y el latido de las curules a favor
        const pm = clamp(p * vel * 1.2, 0, 1);
        st.mazo = Math.max(st.mazo, pm);
        st.latido = Math.max(st.latido, pm > 0.4 && pm < 0.85 ? Math.sin(Math.PI * (pm - 0.4) / 0.45) : 0);
      }
      if (fi === 4) st.envio = Math.max(st.envio, p);
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
