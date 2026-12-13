// Anotación «partes» (ficha: partes.json): LAS PARTES DE UN MECANISMO CON SU NOMBRE. Hasta 5 rótulos, cada uno pegado al
// lado de su parte y unido a ella por una línea guía en ángulo que termina en un punto sobre la parte. Entran UNO A UNO,
// cada uno en su segundo (cuando la voz lo nombra), y el que acaba de entrar queda al frente mientras los anteriores
// bajan un poco: la mirada va al que se está diciendo. Los rótulos de un mismo lado se ordenan en columna y no se pisan,
// y respetan la zona segura (los iconos de la plataforma, los subtítulos). Capa 2D (capa.js → A); seek puro.
(function (MAQ) {
  MAQ.ANOTACIONES = MAQ.ANOTACIONES || {};
  const suave = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  MAQ.ANOTACIONES.partes = {
    armar(A, lista) {
      return lista.map((o) => ({ o, w: null,
        items: o.de.map((it) => ({ it, guia: A.svg("path", "anot-guia"), punto: A.svg("circle", "anot-relleno"), el: A.div("anot-parte", it.texto) })) }));
    },
    en(t, st, A) {
      const Z = A.Z, SEP = 12, CODO = 26, techo = Z.sup + 150, piso = (Z.fin_marcas || (Z.subs_y || Z.H) - 118) - 8, BORDE = 44;
      const der = (y) => (y > (Z.iconos_y || 1e9) ? (Z.iconos_x || Z.W) - 10 : Z.W - Z.corte - 3);
      for (const s of st) {
        const o = s.o, viva = t >= o.t && t < o.hasta, sal = A.clamp((o.hasta - t) / 0.3);
        if (s.w === null) s.w = s.items.map((x) => [x.el.offsetWidth, x.el.offsetHeight]);
        const filas = [];
        let ultima = -1e9;
        s.items.forEach((x, i) => {
          const t0 = x.it.t !== undefined && x.it.t !== null ? x.it.t : o.t + i * o.cada_s, q = viva && t >= t0 ? A.ancla(x.it.en, t) : null;
          // una parte que salió del cuadro ya no se rotula (un rótulo lejos de su parte no señala nada): se apaga al acercarse al borde
          const dentro = q && q.vis && q.px !== null ? A.clamp(Math.min(q.px, Z.W - q.px, q.py - Z.sup, piso + 70 - q.py) / BORDE) : 0;
          if (!(dentro > 0)) { x.el.style.opacity = "0"; x.guia.style.opacity = "0"; x.guia.setAttribute("d", ""); x.punto.setAttribute("r", "0"); return; }
          const lado = o.lado === "izq" ? -1 : o.lado === "der" ? 1 : (q.px < Z.W / 2 ? -1 : 1);
          filas.push({ x, q, t0, lado, dentro, w: s.w[i][0], h: s.w[i][1], y: q.py - s.w[i][1] / 2 });
          ultima = Math.max(ultima, t0);
        });
        for (const lado of [-1, 1]) {   // cada lado, una columna: de arriba abajo sin pisarse, y dentro de la zona segura
          const col = filas.filter((f) => f.lado === lado).sort((a, b) => a.q.py - b.q.py || a.t0 - b.t0);
          let y = techo;
          for (const f of col) { f.y = Math.max(f.y, y); y = f.y + f.h + SEP; }
          let sobra = col.length ? col[col.length - 1].y + col[col.length - 1].h - piso : 0;
          for (let k = col.length - 1; k >= 0 && sobra > 0; k--) { col[k].y -= sobra; sobra = k > 0 ? Math.max(0, col[k - 1].y + col[k - 1].h + SEP - col[k].y) : 0; }
        }
        for (const f of filas) {
          const e = A.eo((t - f.t0) / 0.35), actual = !o.atenua || f.t0 >= ultima - 1e-6, op = e * sal * f.dentro * (actual ? 1 : 0.62);
          const x = f.lado < 0 ? Z.izq - 20 : der(f.y + f.h) - f.w, borde = f.lado < 0 ? x + f.w : x, cy = f.y + f.h / 2;
          f.x.el.style.opacity = op.toFixed(3);
          f.x.el.style.transform = "translate(" + (x - f.lado * (1 - e) * 18).toFixed(1) + "px," + f.y.toFixed(1) + "px)";
          // la guía: sale del borde del rótulo, hace un codo corto y va recta a la parte; se dibuja con la entrada
          const cx = borde - f.lado * -CODO, dx = f.q.px - cx, dy = f.q.py - cy, u = suave((t - f.t0) / 0.3);
          f.x.guia.setAttribute("d", A.d([[borde, cy], [cx, cy], [cx + dx * u, cy + dy * u]]));
          f.x.guia.style.opacity = (op * 0.9).toFixed(3);
          f.x.punto.setAttribute("cx", f.q.px.toFixed(1)); f.x.punto.setAttribute("cy", f.q.py.toFixed(1));
          f.x.punto.setAttribute("r", (u >= 1 ? 7 : 0).toFixed(0)); f.x.punto.style.opacity = op.toFixed(3);
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, ANOTACIONES: {}, MUNDOS: {} });
