// Animación «recorte-columnas» (mecanismo proporcion): lo pedido frente a lo aprobado, partida por partida. Cada
// partida es una columna llena («Pedido») que sube cuando la voz dice su nombre; cuando la voz dice el recorte (el
// primer paso con una cifra), el tramo de arriba se vacía y queda como hueco marcado con la cifra dicha: lo que sigue
// lleno es lo «Aprobado». Si el recorte trae un porcentaje, el hueco mide exactamente esa parte de la columna.
// Los pasos se agrupan solos: una partida empieza con un paso sin cifras; los pasos sin cifra antes del recorte son
// su subtítulo y los de después, notas dentro del hueco. Todo es función de t (seek puro); quieta entre pasos (A1).
ANIM.registrar('recorte-columnas', {
  meta: {
    descripcion: 'lo pedido contra lo aprobado: columnas llenas que pierden su tramo de arriba al decir el recorte, el hueco marcado con su cifra',
    mecanismo: 'proporcion',
    temas: ['presupuesto', 'recorte', 'pedido', 'aprobado', 'ministerios', 'partidas', 'asignacion'],
    pasos: [2, 6],
    ejemplo: {
      titulo: 'Lo que perdió cada uno',
      pasos: ['Salud', 'Perdió 40 %', 'Educación', 'Escuelas', '900 millones', 'El mayor'],
    },
  },
  pintar(lienzo, P, ctx) {
    const { V } = ctx;
    this.V = V;
    const digito = (s) => /\d/.test(s);
    // agrupar los pasos en partidas
    const grupos = [], cortes = Math.max(1, Math.min(3, P.pasos.filter(digito).length));
    this.roles = P.pasos.map((txt, i) => {
      let g = grupos[grupos.length - 1];
      if (!g || (g.corte != null && !digito(txt) && grupos.length < cortes)) {
        g = { nombre: i, sub: [], corte: null, notas: [] };
        grupos.push(g);
        return { g: grupos.length - 1, rol: 'nombre' };
      }
      if (g.corte == null && digito(txt)) { g.corte = i; return { g: grupos.length - 1, rol: 'corte' }; }
      if (g.corte == null) { g.sub.push(i); return { g: grupos.length - 1, rol: 'sub' }; }
      g.notas.push(i); return { g: grupos.length - 1, rol: 'nota' };
    });
    const ng = grupos.length, W = ctx.ancho, A = ctx.alto;
    const slot = (W - 40) / ng;
    const colW = Math.min(300, slot * 0.74);
    const yTop = 64, yBase = A - (ctx.F45 ? 150 : 180);
    const H = yBase - yTop;
    const fs = ctx.F45 ? 40 : 44;
    const mk = (css, html) => {
      const el = document.createElement('div');
      el.style.cssText = 'position:absolute;box-sizing:border-box;' + css;
      if (html != null) el.textContent = html;
      lienzo.appendChild(el);
      return el;
    };
    this.grupos = grupos.map((g, k) => {
      const cx = 20 + slot * (k + 0.5), x = cx - colW / 2;
      const m = (g.corte != null ? P.pasos[g.corte] : '').match(/(\d+(?:[.,]\d+)?)\s*%/);
      const f = V.clamp(m ? parseFloat(m[1].replace(',', '.')) / 100 : 0.4, 0.12, 0.88);
      const hH = H * f;
      const o = {};
      o.pedido = mk(`left:${x}px;top:${yTop - 46}px;width:${colW}px;text-align:center;font:600 30px/1 'JetBrains Mono',monospace;` +
        `color:var(--ink);opacity:0;letter-spacing:.04em`, 'PEDIDO');
      // el cuerpo que queda (abajo) y el tramo que se pierde (arriba), con el mismo color al entrar
      o.cuerpo = mk(`left:${x}px;top:${yTop + hH}px;width:${colW}px;height:${H - hH}px;background:color-mix(in srgb, var(--ink) 34%, transparent);border:6px solid var(--ink);border-top:none;` +
        `border-radius:0 0 18px 18px;transform-origin:50% 100%;opacity:0`);
      o.tramo = mk(`left:${x}px;top:${yTop}px;width:${colW}px;height:${hH + 2}px;background:color-mix(in srgb, var(--ink) 34%, transparent);border:6px solid var(--ink);border-bottom:none;border-radius:18px 18px 0 0;opacity:0`);
      o.hueco = mk(`left:${x}px;top:${yTop}px;width:${colW}px;height:${hH}px;border:6px dashed var(--acento);border-bottom:none;` +
        `border-radius:18px 18px 0 0;opacity:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:8px 14px`);
      o.corteTxt = document.createElement('div');
      o.corteTxt.style.cssText = `font:900 ${fs + 4}px/1.02 Archivo,sans-serif;font-stretch:62.5%;text-transform:uppercase;text-align:center;color:var(--acento)`;
      o.corteTxt.textContent = g.corte != null ? P.pasos[g.corte] : '';
      o.hueco.appendChild(o.corteTxt);
      o.notas = g.notas.map((i) => {
        const n = document.createElement('div');
        n.style.cssText = `font:800 ${ctx.F45 ? 34 : 36}px/1.08 Archivo,sans-serif;text-align:center;color:var(--ink);opacity:0`;
        n.textContent = P.pasos[i];
        o.hueco.appendChild(n);
        return { el: n, i };
      });
      o.aprobado = mk(`left:${x}px;top:${yBase - 52}px;width:${colW}px;text-align:center;font:600 30px/1 'JetBrains Mono',monospace;` +
        `color:var(--ink);opacity:0;letter-spacing:.04em`, 'APROBADO');
      o.nombre = mk(`left:${cx - slot / 2 + 12}px;top:${yBase + 18}px;width:${slot - 24}px;text-align:center;` +
        `font:800 ${fs}px/1.05 Archivo,sans-serif;letter-spacing:-.01em;color:var(--ink);opacity:0`, P.pasos[g.nombre]);
      o.subs = g.sub.map((i, j) => ({
        el: mk(`left:${cx - slot / 2 + 12}px;top:${yBase + 18 + (fs * 1.05) * (P.pasos[g.nombre].length > 12 ? 2 : 1) + 10 + j * 40}px;` +
          `width:${slot - 24}px;text-align:center;font:600 32px/1 'JetBrains Mono',monospace;text-transform:uppercase;color:var(--ink);opacity:0`, P.pasos[i]),
        i,
      }));
      o.g = g; o.hT = hH; o.hC = H - hH;
      return o;
    });
  },
  seek(t, T) {
    const { clamp, eo } = this.V, ps = T.pasos;
    let activo = -1;
    ps.forEach((p, i) => { if (t >= p.start) activo = i; });
    const vis = (el, v, d) => { el.style.display = v > 0 ? (d || '') : 'none'; el.style.opacity = v.toFixed(3); };
    this.grupos.forEach((o) => {
      const g = o.g, s0 = ps[g.nombre].start;
      const e = eo(clamp((t - s0) / 0.6));
      // la columna pedida sube desde la base
      [o.cuerpo, o.tramo].forEach((el) => vis(el, e > 0 ? 1 : 0));
      // revelado desde la base: el corte de arriba baja de la altura total a cero
      const hc = o.hC, ht = o.hT, oculto = (ht + hc) * (1 - e);
      o.tramo.style.clipPath = `inset(${Math.min(ht, oculto).toFixed(1)}px 0 0 0)`;
      o.cuerpo.style.clipPath = `inset(${Math.min(hc, Math.max(0, oculto - ht)).toFixed(1)}px 0 0 0)`;
      vis(o.pedido, e);
      vis(o.nombre, e);
      o.nombre.style.color = activo === g.nombre ? 'var(--acento)' : 'var(--ink)';
      o.subs.forEach((s) => {
        const v = eo(clamp((t - ps[s.i].start) / 0.45));
        vis(s.el, v);
        s.el.style.color = activo === s.i ? 'var(--acento)' : 'var(--ink)';
      });
      // el recorte: el tramo de arriba se vacía y queda el hueco con su cifra
      if (g.corte == null) { vis(o.hueco, 0); vis(o.aprobado, 0); return; }
      const c = eo(clamp((t - ps[g.corte].start) / 0.6));
      if (c > 0) o.tramo.style.opacity = (1 - c).toFixed(3);
      o.tramo.style.transform = `translateY(${(-24 * c).toFixed(1)}px)`;
      vis(o.hueco, c, 'flex');
      vis(o.aprobado, c);
      const vivo = activo === g.corte || g.notas.includes(activo);
      o.hueco.style.borderColor = activo === g.corte ? 'var(--acento)' : (vivo ? 'var(--ink)' : 'var(--a3)');
      o.corteTxt.style.color = activo === g.corte ? 'var(--acento)' : (vivo ? 'var(--ink)' : 'var(--a3)');
      o.notas.forEach((n) => {
        const v = eo(clamp((t - ps[n.i].start) / 0.45));
        n.el.style.opacity = v.toFixed(3);
        n.el.style.visibility = v > 0 ? 'visible' : 'hidden';
        n.el.style.color = activo === n.i ? 'var(--acento)' : 'var(--ink)';
      });
    });
  },
});
