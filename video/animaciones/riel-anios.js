// Animación «riel-anios»: línea de tiempo vertical A ESCALA. Cada paso es «año · qué pasó»; las filas se separan según
// los años que hay entre ellas (los eventos del mismo año se apilan bajo una sola fecha, un salto de varios años deja un
// tramo largo de riel vacío). Cuando la voz dice un paso, el cursor baja por el riel desde el evento anterior hasta el
// suyo (más lejos = recorrido más largo, ≤ 1.4 s), el riel queda lleno detrás y aparece el texto. Antes de que la voz lo
// diga, nada de ese paso está en pantalla (A2): solo el riel tenue. Entre pasos todo queda quieto (A1). Estilo Noche:
// años en Archivo condensado 900, eventos en Archivo 800; lo único en acento es el evento activo (su año, su punto y
// el cursor); lo ya dicho queda en crema atenuada. Sin cifras propias: solo los años que traen los pasos.
// Si un paso no empieza con un año, las filas se reparten parejas.
//
// Contrato (referencias/roles/video-animador.md): ANIM.registrar(id, { meta, pintar(lienzo, P, ctx), seek(t, T) })
ANIM.registrar('riel-anios', {
  meta: {
    descripcion: 'línea de tiempo a escala: el cursor baja de año en año, los eventos del mismo año se apilan y un salto largo deja un tramo vacío',
    mecanismo: 'cronologia',
    temas: ['historia', 'cronología', 'caso', 'resumen', 'años', 'proceso judicial', 'línea de tiempo'],
    pasos: [2, 6],
    ejemplo: { titulo: 'El caso', pasos: ['2009 · El crimen', '2009 · Las protestas', '2010 · La condena', '2017 · El cierre'] },
  },
  pintar(lienzo, P, ctx) {
    const { V } = ctx, n = P.pasos.length;
    this.V = V;
    const filas = P.pasos.map((txt) => {
      const m = String(txt).match(/^\s*([^·:]{1,14}?)\s*[·:]\s*(.+)$/);
      const fecha = m ? m[1] : '', texto = m ? m[2] : String(txt);
      const a = parseInt((fecha.match(/\d{4}/) || [])[0], 10);
      return { fecha, texto, anio: isNaN(a) ? null : a };
    });
    const escala = filas.every((f) => f.anio !== null);
    // separación en unidades: mismo año = 1; año siguiente = 1.5; cada año de más suma 0.4 (tope 8 años)
    const gaps = filas.slice(1).map((f, i) => {
      if (!escala) return 1.3;
      const d = Math.abs(f.anio - filas[i].anio);
      return d === 0 ? 1 : 1.5 + 0.4 * Math.min(Math.max(d - 1, 0), 8);
    });
    const total = gaps.reduce((s, g) => s + g, 0);
    const margen = ctx.F45 ? 56 : 70;
    const u = n > 1 ? (ctx.alto - 2 * margen) / total : 0;
    let acc = margen;
    this.ys = filas.map((_, i) => (n === 1 ? ctx.alto / 2 : (acc += i ? gaps[i - 1] * u : 0)));
    this.gaps = gaps;
    // primera fila de cada año: ahí va la fecha
    this.cabeza = filas.map((f, i) => i === 0 || !escala || f.fecha !== filas[i - 1].fecha);
    this.grupo = [];
    filas.forEach((_, i) => { this.grupo.push(this.cabeza[i] ? i : this.grupo[i - 1]); });

    const fsF = ctx.F45 ? 84 : 100, fs = ctx.F45 ? 46 : 52;
    const x = ctx.F45 ? 230 : 230;
    this.x = x;
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('width', ctx.ancho); svg.setAttribute('height', ctx.alto);
    svg.style.cssText = 'position:absolute;left:0;top:0;overflow:visible';
    const linea = (y1, y2, color, ancho) => {
      const l = document.createElementNS(NS, 'line');
      l.setAttribute('x1', x); l.setAttribute('x2', x); l.setAttribute('y1', y1); l.setAttribute('y2', y2);
      l.setAttribute('stroke', color); l.setAttribute('stroke-width', ancho); l.setAttribute('stroke-linecap', 'round');
      svg.appendChild(l);
      return l;
    };
    linea(this.ys[0], this.ys[n - 1], 'color-mix(in srgb, var(--ink) 22%, transparent)', 6);
    this.lleno = linea(this.ys[0], this.ys[0], 'var(--ink)', 7);
    this.puntos = this.ys.map((y) => {
      const c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', x); c.setAttribute('cy', y); c.setAttribute('r', 15);
      c.setAttribute('stroke-width', 5);
      svg.appendChild(c);
      return c;
    });
    this.cursor = document.createElementNS(NS, 'circle');
    this.cursor.setAttribute('cx', x); this.cursor.setAttribute('r', 21); this.cursor.setAttribute('fill', 'var(--acento)');
    svg.appendChild(this.cursor);
    lienzo.appendChild(svg);

    this.fechas = filas.map((f, i) => {
      if (!this.cabeza[i] || !f.fecha) return null;
      const el = document.createElement('div');
      // el shorthand font resetea font-stretch: el ancho condensado va después
      el.style.cssText = `position:absolute;right:${ctx.ancho - x + 38}px;top:${this.ys[i]}px;white-space:nowrap;` +
        `font:900 ${fsF}px/1 Archivo,sans-serif;font-stretch:62.5%;text-transform:uppercase;letter-spacing:-.01em;color:var(--ink)`;
      el.textContent = f.fecha;
      lienzo.appendChild(el);
      el.style.marginTop = -(el.offsetHeight / 2) + 'px';
      return el;
    });
    this.textos = filas.map((f, i) => {
      const el = document.createElement('div');
      el.style.cssText = `position:absolute;left:${x + 44}px;right:40px;top:${this.ys[i]}px;` +
        `font:800 ${fs}px/1.08 Archivo,sans-serif;letter-spacing:-.01em;color:var(--ink)`;
      el.textContent = f.texto;
      lienzo.appendChild(el);
      el.style.marginTop = -(el.offsetHeight / 2) + 'px';
      return el;
    });
  },
  seek(t, T) {
    const { clamp, eo } = this.V, ps = T.pasos, n = ps.length;
    let activo = -1;
    ps.forEach((p, i) => { if (t >= p.start) activo = i; });
    // duración del recorrido hacia la fila i: más años, más camino (≤ 1.4 s)
    const viaje = (i) => (i === 0 ? 0.35 : Math.min(1.4, 0.3 + 0.2 * this.gaps[i - 1]));
    const llegada = (i) => eo(clamp((t - ps[i].start) / viaje(i)));
    let y = this.ys[0];
    if (activo >= 0) {
      const desde = activo ? this.ys[activo - 1] : this.ys[0];
      y = desde + (this.ys[activo] - desde) * llegada(activo);
    }
    this.lleno.setAttribute('y2', y.toFixed(1));
    this.cursor.setAttribute('cy', y.toFixed(1));
    this.cursor.style.opacity = activo >= 0 ? 1 : 0;
    this.puntos.forEach((c, i) => {
      const on = i < activo || (i === activo && llegada(i) >= 1);
      c.style.opacity = i <= activo ? (i === activo ? clamp(llegada(i) * 1.5) : 1).toFixed(3) : 0;
      c.setAttribute('fill', on ? 'var(--ink)' : 'var(--bg)');
      c.setAttribute('stroke', 'var(--ink)');
    });
    // el texto aparece cuando el cursor llega; lo ya dicho al 50 %; el año del evento activo en acento
    this.textos.forEach((el, i) => {
      const e = i <= activo ? eo(clamp((t - ps[i].start - viaje(i) * 0.6) / 0.4)) : 0;
      el.style.opacity = (e * (i < activo ? 0.5 : 1)).toFixed(3);
      el.style.transform = `translateX(${((1 - e) * 24).toFixed(1)}px)`;
    });
    this.fechas.forEach((el, i) => {
      if (!el) return;
      const e = i <= activo ? eo(clamp((t - ps[i].start - viaje(i) * 0.6) / 0.4)) : 0;
      const delGrupo = activo >= 0 && this.grupo[activo] === i;
      el.style.opacity = (e * (delGrupo ? 1 : 0.5)).toFixed(3);
      el.style.color = delGrupo ? 'var(--acento)' : 'var(--ink)';
    });
  },
});
