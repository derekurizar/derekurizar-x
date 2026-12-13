// Anotación «foco» (ficha: foco.json): EL FOCO DE LA EXPLICACIÓN. Mientras la voz nombra una parte, todo lo demás se apaga
// hacia el fondo del estilo y esa parte queda viva dentro de un círculo de borde suave, con un aro que late al entrar
// (la señal es dinámica: en una animación un brillo quieto no le gana al movimiento). Puede SEGUIR a algo que se mueve y
// DESLIZARSE de una parte a la siguiente (`desde`) sin volver a encender el mundo entre las dos.
// Va pegado al mundo (encima del lienzo de three.js o de la placa de Blender) y DEBAJO de toda la capa de texto: apaga el
// 3D, nunca los rótulos. Un solo velo para todos los focos del video: dos focos vivos a la vez abren dos huecos en el
// mismo velo (comparar dos partes). Capa 2D (capa.js → A); seek puro: todo sale de t.
(function (MAQ) {
  MAQ.ANOTACIONES = MAQ.ANOTACIONES || {};
  const el = (ns, tag, at, padre) => { const e = document.createElementNS(ns, tag); for (const k in at) e.setAttribute(k, at[k]); if (padre) padre.appendChild(e); return e; };
  const suave = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  MAQ.ANOTACIONES.foco = {
    armar(A, lista) {
      const W = A.Z.W, H = A.Z.H, mundo = document.getElementById("gl") || document.getElementById("placa");
      const ref = A.svg("g"), NS = ref.namespaceURI; ref.remove();
      const svg = el(NS, "svg", { class: "anot-foco-capa", width: W, height: H, viewBox: "0 0 " + W + " " + H });
      if (mundo && mundo.parentNode) mundo.insertAdjacentElement("afterend", svg);
      const defs = el(NS, "defs", {}, svg);
      const mask = el(NS, "mask", { id: "foco-mascara", maskUnits: "userSpaceOnUse", x: 0, y: 0, width: W, height: H }, defs);
      el(NS, "rect", { x: 0, y: 0, width: W, height: H, fill: "white" }, mask);
      const velo = el(NS, "rect", { class: "anot-foco-velo", x: 0, y: 0, width: W, height: H, mask: "url(#foco-mascara)" }, svg);
      const focos = lista.map((o, i) => {
        // el hueco: negro en el centro (ahí el velo no se ve) y blanco en el borde, con el paso suave del último cuarto
        const g = el(NS, "radialGradient", { id: "foco-hueco-" + i, gradientUnits: "userSpaceOnUse", cx: 0, cy: 0, r: 1 }, defs);
        el(NS, "stop", { offset: "0", "stop-color": "black" }, g); el(NS, "stop", { offset: "0.74", "stop-color": "black" }, g); el(NS, "stop", { offset: "1", "stop-color": "white" }, g);
        return { o, g, hueco: el(NS, "circle", { cx: 0, cy: 0, r: 0, fill: "url(#foco-hueco-" + i + ")" }, mask),
          aro: el(NS, "circle", { class: "anot-foco-aro", cx: 0, cy: 0, r: 0 }, svg), latido: el(NS, "circle", { class: "anot-foco-aro", cx: 0, cy: 0, r: 0 }, svg) };
      });
      return { velo, focos };
    },
    en(t, st, A) {
      let velo = 0;
      for (const s of st.focos) {
        const o = s.o, tr = t - o.t, viva = t >= o.t && t < o.hasta;
        const ent = o.desde ? 1 : suave(tr / 0.4), sal = suave((o.hasta - t) / (o.sale_s > 0 ? o.sale_s : 0.001)), k = viva ? ent * (o.sale_s > 0 ? sal : 1) : 0;
        let q = viva ? A.ancla(o.sobre, t) : null;
        if (q && o.desde) {   // se desliza desde la parte anterior en el primer medio segundo
          const d = A.ancla(o.desde, t), u = suave(tr / 0.5);
          if (d && d.px !== null && q.px !== null) q = Object.assign({}, q, { x: d.x + (q.x - d.x) * u, y: d.y + (q.y - d.y) * u, z: d.z + (q.z - d.z) * u });
          const p = A.p(q.x, q.y, q.z); q.px = p ? p[0] : null; q.py = p ? p[1] : null;
        }
        const arriba = q && q.px !== null ? A.p(q.x, q.y, q.z + A.mundo.metros(o.radio_m)) : null;
        const ok = !!(k > 0 && q && q.px !== null && arriba);
        // el radio en píxeles: lo que mide `radio_m` visto a esa distancia; nunca menos de 70 px (que la parte quepa) ni más
        // de un tercio del ancho (con la cámara encima, un foco más grande que el cuadro ya no señala nada)
        const r = ok ? Math.min(A.Z.W * 0.34, Math.max(70, Math.hypot(arriba[0] - q.px, arriba[1] - q.py))) / 0.74 : 0;
        s.hueco.setAttribute("r", r.toFixed(1)); s.g.setAttribute("r", Math.max(1, r).toFixed(1));
        if (ok) { for (const c of [s.hueco, s.g, s.aro, s.latido]) { c.setAttribute("cx", q.px.toFixed(1)); c.setAttribute("cy", q.py.toFixed(1)); } velo = Math.max(velo, k * o.fuerza); }
        // el aro: fino y quieto en el borde; el latido: un aro que se abre y se apaga al entrar (y cada `late_s`, si se pide)
        s.aro.setAttribute("r", (ok && o.aro ? r * 0.8 : 0).toFixed(1)); s.aro.style.opacity = (ok && o.aro ? 0.55 * k : 0).toFixed(3);
        const ph = ok && o.aro ? (o.late_s > 0 ? (tr % o.late_s) / 0.9 : tr / 0.9) : 2;
        s.latido.setAttribute("r", (ph < 1 ? r * (0.8 + 0.45 * suave(ph)) : 0).toFixed(1)); s.latido.style.opacity = (ph < 1 ? 0.8 * (1 - ph) * k : 0).toFixed(3);
      }
      st.velo.style.opacity = velo.toFixed(3);
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, ANOTACIONES: {}, MUNDOS: {} });
