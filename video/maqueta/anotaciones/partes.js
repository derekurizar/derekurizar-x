// Anotación «partes» (ficha: partes.json): LAS PARTES DE UN MECANISMO CON SU NOMBRE. Hasta 5 rótulos, cada uno FIJO a su
// parte: va siempre del mismo lado y a la misma distancia de ella (`hacia`: arriba, como una marca, o en diagonal o a un
// lado para que dos partes cercanas no se pisen) y la sigue de forma rígida cuando la cámara se mueve. Nada se decide en
// cada cuadro (usuario, 2026-12-12: los rótulos que cambiaban de lado según la cámara «rebotan de un lado al otro»).
// Entran UNO A UNO, cada uno en su segundo (cuando la voz lo nombra); al entrar el siguiente, los anteriores bajan de a
// poco (nunca de golpe). Una parte que sale del cuadro deja de rotularse, apagándose al acercarse al borde. Capa 2D
// (capa.js → A); seek puro.
(function (MAQ) {
  MAQ.ANOTACIONES = MAQ.ANOTACIONES || {};
  const suave = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  // hacia dónde sale la guía desde la parte, y por dónde se agarra el rótulo ([dx, dy] de la guía; [ax, ay] = qué punto del
  // rótulo queda en la punta de la guía, en fracciones de su ancho y su alto)
  const HACIA = { arriba: [0, -1, 0.5, 1], "arriba-der": [0.62, -0.78, 0, 1], "arriba-izq": [-0.62, -0.78, 1, 1], der: [1, 0, 0, 0.5], izq: [-1, 0, 1, 0.5] };
  MAQ.ANOTACIONES.partes = {
    armar(A, lista) {
      return lista.map((o) => ({ o, w: null,
        items: o.de.map((it) => ({ it, guia: A.svg("path", "anot-guia"), punto: A.svg("circle", "anot-relleno"), el: A.div("anot-parte", it.texto) })) }));
    },
    en(t, st, A) {
      const Z = A.Z, piso = (Z.fin_marcas || (Z.subs_y || Z.H) - 118) - 8, BORDE = 44;
      // el techo de los rótulos: bajo la barra y, mientras haya un titular vivo, bajo el titular (entra y sale suave con él)
      let tit = 0; for (const x of ((A.M.capa || {}).titulares || [])) tit = Math.max(tit, suave((t - x.t + 0.3) / 0.3) * suave((x.hasta + 0.3 - t) / 0.3));
      const techo = Z.sup + 16 + tit * ((Z.tit_y || Z.sup) - Z.sup + 2.2 * (Z.tit_px || 84));
      const der = (y) => (y > (Z.iconos_y || 1e9) ? (Z.iconos_x || Z.W) - 10 : Z.W - Z.corte - 3);
      for (const s of st) {
        const o = s.o, viva = t >= o.t && t < o.hasta, sal = A.clamp((o.hasta - t) / 0.3);
        if (s.w === null) s.w = s.items.map((x) => [x.el.offsetWidth, x.el.offsetHeight]);
        const entra = s.items.map((x, i) => (x.it.t !== undefined && x.it.t !== null ? x.it.t : o.t + i * o.cada_s));
        s.items.forEach((x, i) => {
          const t0 = entra[i], q = viva && t >= t0 ? A.ancla(x.it.en, t) : null;
          // una parte que salió del cuadro ya no se rotula: se apaga al acercarse al borde (continuo: nunca parpadea)
          const dentro = q && q.vis && q.px !== null ? A.clamp(Math.min(q.px, Z.W - q.px, q.py - Z.sup, piso + 70 - q.py) / BORDE) : 0;
          if (!(dentro > 0)) { x.el.style.opacity = "0"; x.guia.style.opacity = "0"; x.guia.setAttribute("d", ""); x.punto.setAttribute("r", "0"); return; }
          const [w, h] = s.w[i], H = HACIA[x.it.hacia || o.hacia] || HACIA.arriba, L = o.largo_px;
          // el rótulo: agarrado a la punta de la guía, que sale de la parte SIEMPRE hacia el mismo lado; solo se corre lo
          // justo para no salirse de la zona segura (un corrimiento continuo, no un cambio de lado)
          const px = q.px + H[0] * L, py = q.py + H[1] * L;
          // (en vertical no se corre: si no cabe bajo el techo o sobre el piso, se apaga al acercarse, pegado a su parte)
          const y = py - H[3] * h, x0 = Math.max(Z.izq - 20, Math.min(der(y + h) - w, px - H[2] * w));
          const cabe = A.clamp((y - techo) / BORDE + 1) * A.clamp((piso - (y + h)) / BORDE + 1);
          // los que ya entraron bajan cuando entra el siguiente, en 0.45 s
          let sig = Infinity; for (const e of entra) if (e > t0 + 1e-6 && e < sig) sig = e;
          const aten = o.atenua && sig < Infinity ? 1 - 0.38 * suave((t - sig) / 0.45) : 1;
          const e = A.eo((t - t0) / 0.35), op = e * sal * dentro * cabe * aten;
          x.el.style.opacity = op.toFixed(3);
          x.el.style.transform = "translate(" + x0.toFixed(1) + "px," + (y + (1 - e) * 14).toFixed(1) + "px)";
          // la guía: de la parte al punto del rótulo más cercano a ella (su borde de abajo, o el lado que da a la parte)
          const gx = H[1] < 0 ? Math.max(x0 + 14, Math.min(x0 + w - 14, q.px + H[0] * L)) : (H[0] > 0 ? x0 : x0 + w), gy = H[1] < 0 ? y + h : y + h / 2;
          const u = suave((t - t0) / 0.3);
          x.guia.setAttribute("d", A.d([[q.px, q.py], [q.px + (gx - q.px) * u, q.py + (gy - q.py) * u]]));
          x.guia.style.opacity = (op * 0.9).toFixed(3);
          x.punto.setAttribute("cx", q.px.toFixed(1)); x.punto.setAttribute("cy", q.py.toFixed(1));
          x.punto.setAttribute("r", "7"); x.punto.style.opacity = op.toFixed(3);
        });
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, ANOTACIONES: {}, MUNDOS: {} });
