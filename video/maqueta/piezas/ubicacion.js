// Pieza «ubicacion» (ficha: ubicacion.json; reglas: scripts/maqueta_tipos/ubicacion.py): dónde queda un lugar (usuario,
// 2026-12-09). El país con sus 22 departamentos en gris y su borde; el departamento del lugar se enciende en el acento
// cuando la voz lo nombra (evento «mapear» con accion encender) y los demás bajan un poco. Es el dibujo de «mapadato» (lo
// arma esa pieza: misma cara sobre el relieve, mismo borde, mismo contorno claro de lo encendido) con un solo departamento
// en el extremo del gradiente: aquí «encender» también lo PINTA (en mapadato el color lo pone «pintar»). Seek puro: los
// eventos se recorren desde cero en cada cuadro, como en mapadato.
(function (MAQ) {
  MAQ.PIEZAS.ubicacion = {
    orden: 7,
    armar(ctx, piezas) {
      const M = MAQ.PIEZAS.mapadato;
      const lista = M.armar(ctx, piezas.map((p) => Object.assign({}, p, { inicio: "neutro" })));
      for (const L of lista) {
        // encender = pintar y encender a la vez (juntos): el departamento pasa del gris al acento y los demás se apagan
        L.evs = L.evs.reduce((a, e) => a.concat(e.accion === "encender" ? [Object.assign({}, e, { accion: "pintar", orden: "juntos" }), e] : [e]), []);
        // el borde de cada departamento en la tinta de las líneas (no en el color del fondo, como en mapadato: aquí todos
        // van en gris claro y un borde del color del fondo no se veía): se lee la división del país antes de encender nada
        // oficio 5: cada frontera es un arco (L.B), una vez; las de adentro un poco más finas que el borde del país
        // aquí lo que se lee son las divisiones: el relieve va más suave (sobre el gris claro competía con las líneas)
        if (L.v5) {
          for (const b of L.B) {
            b.c.mat.uniforms.cColor.value.copy(ctx.lin(ctx.COL.linea));
            // el núcleo ajusta el ancho a la distancia desde `base` en cada cuadro: el grosor se pone ahí
            b.c.base = (ctx.CFG.frontera ? ctx.CFG.frontera.ancho : 1.5) * (b.borde ? 1.6 : 1.35);
          }
          for (const s of L.U) s.mat.uniforms.uRelK.value *= 0.5;
        }
        else for (const s of L.U) for (const c of s.cin) {
          c.mat.uniforms.cColor.value.copy(ctx.lin(ctx.COL.linea));
          c.mat.uniforms.uAncho.value = (ctx.CFG.frontera ? ctx.CFG.frontera.ancho : 1.5) * 1.1;
        }
      }
      return lista;
    },
    en(t, lista, ctx) { MAQ.PIEZAS.mapadato.en(t, lista, ctx); },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
