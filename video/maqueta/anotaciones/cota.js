// Anotación «cota» (ficha: cota.json): CUÁNTO MIDE. Una línea de medida entre dos anclas, o hacia arriba desde una
// (`alto_m`: la altura de algo), con sus dos topes y el rótulo de la medida a su lado. La línea crece desde su origen y el
// rótulo entra cuando llega. El número del rótulo pasa por el respaldo de las cifras. Capa 2D (capa.js → A); seek puro.
(function (MAQ) {
  MAQ.ANOTACIONES = MAQ.ANOTACIONES || {};
  const suave = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  MAQ.ANOTACIONES.cota = {
    armar(A, lista) {
      return lista.map((o) => ({ o, w: null, linea: A.svg("path", "anot-guia"), tope0: A.svg("path", "anot-guia"), tope1: A.svg("path", "anot-guia"), el: A.div("anot-parte", o.rotulo) }));
    },
    en(t, st, A) {
      const TOPE = 13;
      for (const s of st) {
        const o = s.o, viva = t >= o.t && t < o.hasta, [e, f] = A.vida(t, o.t, o.hasta, 0.2, 0.3);
        const a = viva ? A.ancla(o.de, t) : null;
        let b = null;
        if (a && a.px !== null) {
          if (o.a) { const q = A.ancla(o.a, t); b = q && q.px !== null ? [q.px, q.py] : null; }
          else b = A.p(a.x, a.y, a.z + A.mundo.metros(o.alto_m));
        }
        if (!(a && a.px !== null && b)) { for (const x of [s.linea, s.tope0, s.tope1]) { x.setAttribute("d", ""); x.style.opacity = "0"; } s.el.style.opacity = "0"; continue; }
        const u = suave((t - o.t) / 0.5), dx = b[0] - a.px, dy = b[1] - a.py, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
        const fin = [a.px + dx * u, a.py + dy * u], op = e * f;
        const tope = (p) => A.d([[p[0] - nx * TOPE, p[1] - ny * TOPE], [p[0] + nx * TOPE, p[1] + ny * TOPE]]);
        s.linea.setAttribute("d", A.d([[a.px, a.py], fin])); s.tope0.setAttribute("d", tope([a.px, a.py])); s.tope1.setAttribute("d", tope(fin));
        for (const x of [s.linea, s.tope0, s.tope1]) x.style.opacity = op.toFixed(3);
        if (s.w === null) s.w = [s.el.offsetWidth, s.el.offsetHeight];
        // el rótulo: a media cota, del lado con más sitio (hacia el centro del cuadro)
        const mx = a.px + dx / 2, my = a.py + dy / 2, lado = (mx + nx * 10 < A.Z.W / 2) === (nx > 0) ? 1 : -1;
        const cx = mx + nx * lado * (Math.abs(nx) * s.w[0] / 2 + Math.abs(ny) * s.w[1] / 2 + 18), cy = my + ny * lado * (Math.abs(nx) * s.w[0] / 2 + Math.abs(ny) * s.w[1] / 2 + 18);
        s.el.style.opacity = (op * suave((t - o.t - 0.35) / 0.3)).toFixed(3);
        s.el.style.transform = "translate(" + (cx - s.w[0] / 2).toFixed(1) + "px," + (cy - s.w[1] / 2).toFixed(1) + "px)";
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, ANOTACIONES: {}, MUNDOS: {} });
