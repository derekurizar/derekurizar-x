// Evento «cortedisperso» (ficha: cortedisperso.json): sobre una pieza `luces`, una fracción de sus luces se apaga en
// `etapas` tandas visibles, repartidas por todo el territorio con la mayor dispersión posible (muestreo del punto más
// lejano desde una semilla, y cada tanda toma una de cada `etapas` en ese orden: ninguna tanda se amontona). Antes de
// caer, cada tanda parpadea y da un destello (licencia gráfica); el resto queda encendido. Ilustrativo: no elige
// lugares ni departamentos; todo es función de t.
(function (MAQ) {
  // El orden de dispersión: desde una luz fijada por la semilla, cada paso toma la más lejana de las ya elegidas.
  function orden(L, n, semilla, hash) {
    const N = L.length, d = new Float64Array(N).fill(Infinity), sal = [];
    if (!N || n <= 0) return sal;
    let k = Math.min(N - 1, Math.floor(hash(semilla, 17) * N));
    const usada = new Uint8Array(N);
    while (sal.length < Math.min(n, N)) {
      sal.push(k); usada[k] = 1;
      let mejor = -1, md = -1;
      for (let i = 0; i < N; i++) {
        if (usada[i]) continue;
        const q = Math.hypot(L[i].x - L[k].x, L[i].y - L[k].y);
        if (q < d[i]) d[i] = q;
        // desempate fijo para que dos luces a igual distancia no dependan del orden de la lista
        const s = d[i] * (1 + 1e-6 * hash(i, semilla + 3));
        if (s > md) { md = s; mejor = i; }
      }
      if (mejor < 0) break;
      k = mejor;
    }
    return sal;
  }

  MAQ.EVENTOS.cortedisperso = {
    orden: 73,
    armar(ctx, lista) {
      const est = new Map();
      (lista || []).forEach((e) => {
        const L = [], idx = [];
        (ctx.luces || []).forEach((l, i) => { if (l.pieza_id === e.pieza) { L.push(l); idx.push(i); } });
        const etapas = Math.max(1, Math.min(8, Math.round(e.etapas || 1)));
        const n = Math.round(Math.max(0, Math.min(1, e.fraccion)) * L.length);
        const sem = (e.semilla == null ? 1 : e.semilla) | 0;
        const etapa = new Int16Array((ctx.luces || []).length).fill(-1);
        orden(L, n, sem, ctx.hash).forEach((j, r) => { etapa[idx[j]] = r % etapas; });
        est.set(e, { etapa, etapas });
      });
      return est;
    },
    aplicar(t, e, ctx, est) {
      const s = est && est.get(e);
      if (!s || t < e.t) return;
      const { suave, hash } = ctx, paso = e.dur / s.etapas, queda = e.queda !== false;
      const vuelta = queda ? 0 : suave(e.t + e.dur, e.t + e.dur + Math.min(0.8, paso), t);
      ctx.luces.forEach((l, i) => {
        const k = s.etapa[i];
        if (k < 0) return;
        const t0 = e.t + k * paso, u = (t - t0) / paso;
        if (u < 0) return;
        let f;
        if (u < 0.45) {                                    // parpadeo antes de la tanda
          const env = Math.sin(Math.PI * Math.min(1, u / 0.45));
          f = 1 - env + env * (hash(i, Math.floor(t * 16) + 7) < 0.5 ? 0.15 : 1.5);
        } else if (u < 0.55) {                             // destello del corte
          f = 1 + 1.3 * Math.sin(Math.PI * (u - 0.45) / 0.1);
        } else {                                           // se apaga
          f = 1 - suave(0.55, 0.8, u);
        }
        if (vuelta > 0 && t > e.t + e.dur) f = Math.max(f, vuelta);
        l.v = l.v * f;
      });
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
