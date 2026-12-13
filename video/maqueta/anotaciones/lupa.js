// Anotación «lupa» (ficha: lupa.json): UN RECUADRO REDONDO QUE AMPLÍA una parte chica mientras la voz la explica, unido a
// ella por una línea y con un aro sobre lo que amplía. No dibuja el mundo otra vez: copia del cuadro ya dibujado (el lienzo
// de three.js o la placa de Blender) el círculo de `radio_m` alrededor del ancla y lo pinta más grande. Va FIJA respecto a
// su parte (`hacia`: siempre del mismo lado), como los rótulos: nada se decide en cada cuadro. Capa 2D (capa.js → A); seek
// puro: lo que muestra es el cuadro de ese mismo instante.
(function (MAQ) {
  MAQ.ANOTACIONES = MAQ.ANOTACIONES || {};
  const HACIA = { arriba: [0, -1], "arriba-der": [0.7, -0.7], "arriba-izq": [-0.7, -0.7], der: [1, 0], izq: [-1, 0], abajo: [0, 1] };
  MAQ.ANOTACIONES.lupa = {
    armar(A, lista) {
      return lista.map((o) => {
        const caja = A.div("anot-lupa"), cv = document.createElement("canvas");
        cv.width = cv.height = Math.round(o.tam_px); caja.style.width = caja.style.height = Math.round(o.tam_px) + "px"; caja.appendChild(cv);
        return { o, caja, cv, g: cv.getContext("2d"), aro: A.svg("circle", "anot-guia"), linea: A.svg("path", "anot-guia") };
      });
    },
    en(t, st, A) {
      const Z = A.Z, mundo = document.getElementById("gl") || document.getElementById("placa");
      const piso = (Z.fin_marcas || (Z.subs_y || Z.H) - 118) - 8;
      for (const s of st) {
        const o = s.o, viva = t >= o.t && t < o.hasta, [e, f] = A.vida(t, o.t, o.hasta, 0.35, 0.3), q = viva ? A.ancla(o.sobre, t) : null;
        const arriba = q && q.px !== null ? A.p(q.x, q.y, q.z + A.mundo.metros(o.radio_m)) : null;
        if (!(q && q.vis && q.px !== null && arriba && mundo)) { s.caja.style.opacity = "0"; s.aro.style.opacity = "0"; s.linea.style.opacity = "0"; s.linea.setAttribute("d", ""); continue; }
        const r = Math.max(24, Math.min(Z.W * 0.2, Math.hypot(arriba[0] - q.px, arriba[1] - q.py))), T = o.tam_px, H = HACIA[o.hacia] || HACIA["arriba-der"];
        // el recuadro: del lado de siempre, a un paso de lo que amplía; solo se corre lo justo para no salirse de la zona segura
        const cx = Math.max(Z.izq - 20 + T / 2, Math.min(Z.W - Z.corte - 3 - T / 2, q.px + H[0] * (r + T / 2 + 46)));
        const cy = Math.max(Z.sup + 16 + T / 2, Math.min(piso - T / 2, q.py + H[1] * (r + T / 2 + 46)));
        const op = e * f;
        // lo que se ve dentro: el círculo de radio r del cuadro ya dibujado, llevado al tamaño del recuadro
        const k = (mundo.videoWidth || mundo.width || Z.W) / Z.W;
        s.g.clearRect(0, 0, s.cv.width, s.cv.height);
        try { s.g.drawImage(mundo, (q.px - r) * k, (q.py - r) * k, 2 * r * k, 2 * r * k, 0, 0, s.cv.width, s.cv.height); } catch (err) { /* la placa aún sin cuadro: el recuadro queda vacío */ }
        s.caja.style.opacity = op.toFixed(3);
        s.caja.style.transform = "translate(" + (cx - T / 2).toFixed(1) + "px," + (cy - T / 2 + (1 - e) * 14).toFixed(1) + "px)";
        s.aro.setAttribute("cx", q.px.toFixed(1)); s.aro.setAttribute("cy", q.py.toFixed(1)); s.aro.setAttribute("r", r.toFixed(1)); s.aro.style.opacity = op.toFixed(3);
        // la línea: del borde del aro al borde del recuadro
        const dx = cx - q.px, dy = cy - q.py, L = Math.hypot(dx, dy) || 1;
        s.linea.setAttribute("d", L > r + T / 2 ? A.d([[q.px + dx / L * r, q.py + dy / L * r], [cx - dx / L * T / 2, cy - dy / L * T / 2]]) : "");
        s.linea.style.opacity = op.toFixed(3);
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, ANOTACIONES: {}, MUNDOS: {} });
