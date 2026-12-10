// Evento «fase» (ficha: fase.json; reglas: scripts/maqueta_tipos/fase.py; m463): el evento GENÉRICO que le dice a una
// pieza en qué fase va, con la voz. Escribe ctx.fase(pieza, nombre, v) con v interpolado de `de` a `a` durante `dur`
// (y, con `sostener`, se queda en `a` después). No dibuja nada: lo que se ve lo dibuja la pieza que lee esa fase en su
// `en` (ctx.fase(id, nombre)); una pieza que no la lee no cambia.
//
// Lo que hay que saber del canal (motor.js, m412): ctx.fase guarda el MÁXIMO que le escriben en el cuadro. Por eso:
//  - entre eventos `fase` de la misma (pieza, nombre) manda el ÚLTIMO que empezó (aquí solo ese escribe: uno posterior
//    puede bajar lo que el anterior dejó sostenido);
//  - contra OTRO tipo de evento que escriba la misma fase (lidar → «desnudar», abatir → «bajar»…) no se restan: gana el
//    mayor de los dos;
//  - para BAJAR una fase que la pieza ya sube sola (un parámetro `…_s`, su animación propia), la pieza tiene que leerla
//    con «la fase manda» (si un evento la escribió —la clave está en ctx.cuadro.fases[id]—, vale lo escrito aunque sea
//    menor que lo propio; ingeniocorte «abrir»). Una pieza que toma el mayor (selvaruinas «desnudar») solo sube.
// Seek puro: v es función de t.
(function (MAQ) {
  const clave = (e) => e.pieza + "\u0000" + e.nombre;
  MAQ.EVENTOS.fase = {
    orden: 4,
    armar(ctx, lista) {
      // por (pieza, nombre), sus eventos en orden de t (a igual t, el que va después en el maqueta.json)
      const G = {};
      lista.forEach((e, i) => { (G[clave(e)] = G[clave(e)] || []).push({ e, i }); });
      for (const k in G) G[k].sort((a, b) => a.e.t - b.e.t || a.i - b.i);
      return { G };
    },
    aplicar(t, e, ctx, st) {
      if (t < e.t) return;
      // ¿es el vigente? (el último de su fase que ya empezó)
      const g = st.G[clave(e)] || [];
      let vig = null;
      for (const x of g) { if (x.e.t <= t) vig = x.e; else break; }
      if (vig !== e) return;
      const u = ctx.clamp((t - e.t) / Math.max(0.05, e.dur));
      if (u >= 1 && e.sostener === false) return;              // sin sostener: al terminar suelta la fase (la pieza vuelve a lo suyo)
      const w = e.curva === "lineal" ? u : ctx.suave(0, 1, u);
      ctx.fase(e.pieza, e.nombre, e.de + (e.a - e.de) * w);
      // m816: además, el RELOJ de esa fase: los segundos que lleva en marcha. Una pieza que se mueve con su fase puede
      // congelarse donde iba al parar (ctx.reloj(id, nombre)); quien no lo lee, no cambia
      if (ctx.reloj) ctx.reloj(e.pieza, e.nombre, Math.min(t - e.t, Math.max(0.05, e.dur)));
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
