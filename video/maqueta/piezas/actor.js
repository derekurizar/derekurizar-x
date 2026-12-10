// Pieza «actor» (ficha: actor.json): UN objeto del catálogo (video/maqueta/objetos/) que sigue un camino con nombre,
// orientado en la dirección de marcha. Su trayectoria (T, S) ya viene calculada por scripts/maqueta_tipos/actor.py (claves y
// eventos `mover`); aquí solo se evalúa en t, suavizada (ctx.tray: seek puro). Se registra como móvil (ctx.moviles[id]):
// la cámara lo sigue con `mira: {actor: id}` y las anotaciones se pegan a él. El protagonista va en el acento; los demás, en
// una de las variantes del objeto. Los pilotos se avivan al frenar. «aparecer» / «desaparecer» lo hacen crecer o encogerse
// (ctx.cuadro.vis[id]). `pose_desde`: la pose arranca en ese segundo; `pose_param`: sus parámetros (m404). Un evento lo
// retira con ctx.ocultar(id, zona). `junto_a` (m482): va al lado de otro actor (actor.py ya le dio el camino, T, S y h de
// ese): aquí solo se corre `lado` unidades a la izquierda de la marcha (el mismo desfase que _movimiento.Movil en Python).
(function (MAQ) {
  MAQ.PIEZAS.actor = {
    orden: 20,
    armar(ctx, piezas) {
      return piezas.map((p) => {
        const r = ctx.tray.nueva(p.T, p.S);
        const semilla = [...String(p.id)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 9973, 7);   // desfase de la pose por actor
        // m404: `pose_param` → la pose como objeto {nombre, periodo, mochila…}; un 0 en un accesorio lo apaga (false)
        const SI_NO = ["mochila", "tronco", "papel", "banco", "taza", "saco"];
        const pose = p.pose_param ? Object.assign({ nombre: p.pose || null }, ...Object.entries(p.pose_param).map(([k, v]) => ({ [k]: SI_NO.indexOf(k) >= 0 ? v !== 0 : v }))) : p.pose || null;
        const fl = ctx.flota(p.objeto, 1, { tamano: p.tamano, lev: p.lev, orden: 4, semilla, pose, pose_desde: p.pose_desde, pieza: p.id,
          color: (i, vs) => (p.protagonista ? ctx.tonos.acento : vs[p.variante % vs.length]),
          color3: p.piel === undefined || p.piel === null ? undefined : (i, vs) => vs[p.piel % vs.length] });   // un personaje: su tono de piel a pedido
        // un camino con altura por punto (m378: [x, y, s, salto, z]) o con relieve solo_caminos: el actor va a esa altura
        const movil = (t) => { const [s, v] = ctx.tray.suave(r, p.h, t), q = ctx.enCamino(p.camino, s), z = ctx.alturaEnCamino(p.camino, s);
          const lado = p.junto_a ? p.lado || 0 : 0;      // m482: el desfase lateral fijo de quien va junto a otro
          return { x: q.x - q.dy * lado, y: q.y + q.dx * lado, dx: q.dx, dy: q.dy, v, vis: true, z, s, tipo: p.objeto }; };   // tipo (m502): el objeto que es
        // m528: el rumbo del camino `m` metros atrás del actor (para lo articulado: est.rumbo_atras)
        const atras = (s) => (m, m2) => { const q = ctx.enCamino(p.camino, s - ctx.metros(m)); if (!q) return null;
          const r = m2 === undefined ? null : ctx.enCamino(p.camino, s - ctx.metros(m2));   // con m2: la cuerda entre los dos puntos
          return r && Math.hypot(q.x - r.x, q.y - r.y) > 1e-6 ? Math.atan2(q.y - r.y, q.x - r.x) : Math.atan2(q.dy, q.dx); };
        movil.n = 1;
        ctx.moviles[p.id] = movil;
        return { p, r, fl, movil, atras };
      });
    },
    en(t, lista, ctx) {
      const a3 = ctx.metros(3);
      for (const a of lista) {
        const q = a.movil(t), V = (ctx.cuadro.vis || {})[a.p.id], k = V === undefined ? 1 : V;
        const v0 = ctx.tray.suave(a.r, a.p.h, t - 0.15)[1], v1 = ctx.tray.suave(a.r, a.p.h, t + 0.15)[1];
        const zp = q.z !== null ? ctx.posarEnCamino(a.p.camino, q.s, ctx.metros(2)) : null;
        a.fl.poner(0, q.x, q.y, q.dx, q.dy, k, ctx.clamp((v0 - v1) / 0.3 / a3), Math.abs(v1 + v0) / 2 / ctx.metros(1), Object.assign({ atras: a.atras(q.s) }, zp));   // vel en m/s: la pose la usa (alguien de pie no camina)
        a.fl.listo();
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
