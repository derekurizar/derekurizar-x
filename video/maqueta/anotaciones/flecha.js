// Anotación «flecha» (ficha: flecha.json): DE AQUÍ A ALLÁ. Una flecha curva entre dos anclas (una parte que empuja a
// otra, por dónde va algo, qué causa qué), que se DIBUJA desde su origen mientras la voz lo dice y termina en su punta.
// Puede llevar un rótulo corto a media flecha. Sigue a sus dos anclas si se mueven. Capa 2D (capa.js → A); seek puro.
(function (MAQ) {
  MAQ.ANOTACIONES = MAQ.ANOTACIONES || {};
  const suave = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  MAQ.ANOTACIONES.flecha = {
    armar(A, lista) {
      return lista.map((o) => ({ o, w: null, linea: A.svg("path", "anot-guia"), punta: A.svg("path", "anot-punta"), el: o.texto ? A.div("anot-parte", o.texto) : null }));
    },
    en(t, st, A) {
      const N = 28, PUNTA = 20;
      for (const s of st) {
        const o = s.o, viva = t >= o.t && t < o.hasta, [e, f] = A.vida(t, o.t, o.hasta, 0.2, 0.3);
        const a = viva ? A.ancla(o.de, t) : null, b = viva ? A.ancla(o.a, t) : null, ok = !!(a && b && a.px !== null && b.px !== null);
        if (!ok) { s.linea.setAttribute("d", ""); s.linea.style.opacity = "0"; s.punta.style.opacity = "0"; if (s.el) s.el.style.opacity = "0"; continue; }
        const dx = b.px - a.px, dy = b.py - a.py, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
        // el punto de control: a media flecha, corrido hacia un lado `curva` veces su largo (hacia arriba si curva > 0)
        const lado = ny > 0 ? -1 : 1, cx = (a.px + b.px) / 2 + nx * lado * o.curva * L, cy = (a.py + b.py) / 2 + ny * lado * o.curva * L;
        const en = (u) => { const v = 1 - u; return [v * v * a.px + 2 * v * u * cx + u * u * b.px, v * v * a.py + 2 * v * u * cy + u * u * b.py]; };
        const u0 = Math.min(0.2, 12 / L), u1 = 1 - Math.min(0.3, (PUNTA + 6) / L), hasta = u0 + (u1 - u0) * suave((t - o.t) / o.dibuja_s);
        const pts = []; for (let i = 0; i <= N; i++) pts.push(en(u0 + (hasta - u0) * i / N));
        const op = e * f;
        s.linea.setAttribute("d", A.d(pts)); s.linea.style.opacity = op.toFixed(3);
        // la punta: un triángulo en el extremo dibujado, a lo largo de la tangente
        const p = en(hasta), p0 = en(Math.max(u0, hasta - 0.02)), tx = p[0] - p0[0], ty = p[1] - p0[1], tl = Math.hypot(tx, ty) || 1, ux = tx / tl, uy = ty / tl;
        s.punta.setAttribute("d", A.d([[p[0] + ux * PUNTA, p[1] + uy * PUNTA], [p[0] - uy * PUNTA * 0.55, p[1] + ux * PUNTA * 0.55], [p[0] + uy * PUNTA * 0.55, p[1] - ux * PUNTA * 0.55]]) + "Z");
        s.punta.style.opacity = op.toFixed(3);
        if (s.el) {
          if (s.w === null) s.w = [s.el.offsetWidth, s.el.offsetHeight];
          const m = en(0.5), tras = suave((t - o.t - o.dibuja_s * 0.5) / 0.3);
          s.el.style.opacity = (op * tras).toFixed(3);
          const fuera = Math.abs(nx) * s.w[0] / 2 + Math.abs(ny) * s.w[1] / 2 + 16;   // medio rótulo en la dirección en que se aparta, y un respiro
          s.el.style.transform = "translate(" + (m[0] + nx * lado * fuera - s.w[0] / 2).toFixed(1) + "px," + (m[1] + ny * lado * fuera - s.w[1] / 2).toFixed(1) + "px)";
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, ANOTACIONES: {}, MUNDOS: {} });
