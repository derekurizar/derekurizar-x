// Animación «dos-emisoras» (mecanismo balance): quién ocupa el aire cuando una de dos emisoras se apaga.
// Dos torres de radio frente a frente (P.rotulos.base, «Dos radios»), cada una con sus ondas: el aire repartido.
// Paso 1: un cable baja del borde y deja un sobre junto a la torre de la derecha. Paso 2: un sello enmarca esa torre
// con el texto del paso. Paso 3: a la torre de la izquierda le crece una antena nueva y sus ondas se atenúan.
// Paso 4: la izquierda queda apagada, sin ondas, con su rótulo (P.rotulos.limite, «Fuera del aire»). Paso 5: las ondas
// de la derecha se abren y llenan casi todo el aire. Arriba, los pasos como texto cuando la voz los dice.
// seek puro (sin azar ni reloj); quieta entre pasos.
ANIM.registrar('dos-emisoras', {
  meta: {
    descripcion: 'dos emisoras se reparten el aire; un cable sella a una, la otra se apaga por obras y las ondas de la primera lo llenan casi todo',
    mecanismo: 'balance',
    temas: ['radio', 'emisora', 'propaganda', 'aire', 'antena', 'censura', 'guerra psicológica', 'medios'],
    pasos: [5, 5],
    ejemplo: {
      titulo: 'Una sola radio al aire',
      pasos: ['5 de mayo · el cable', 'Dentro de Guatemala', 'La TGW · antena nueva', 'Fuera del aire', 'La rebelde, casi sola'],
    },
  },
  pintar(lienzo, P, ctx) {
    const { V } = ctx, n = P.pasos.length, F = ctx.F45, W = ctx.ancho, H = ctx.alto;
    const R = P.rotulos || {};
    this.V = V; this.n = n;
    const NS = 'http://www.w3.org/2000/svg';
    const mk = (tag, at) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); return e; };
    const tenue = (p) => `color-mix(in srgb, var(--ink) ${p}%, transparent)`;
    this.tenue = tenue;

    // ---- pasos como texto, arriba
    const fs = F ? 38 : 42, fila = fs + (F ? 12 : 16);
    this.textos = P.pasos.map((txt, i) => {
      const el = document.createElement('div');
      el.style.cssText = `position:absolute;left:24px;right:24px;top:${i * fila}px;height:${fila}px;display:flex;align-items:center;` +
        `font:800 ${fs}px/1.05 Archivo,sans-serif;letter-spacing:-.01em;color:var(--ink);white-space:nowrap;opacity:0;`;
      el.innerHTML = `<span style="font:600 34px/1 'JetBrains Mono',monospace;margin-right:20px;opacity:.6">${i + 1}</span>`;
      el.appendChild(document.createTextNode(txt));
      lienzo.appendChild(el);
      return el;
    });

    // ---- escena
    const top = n * fila + (F ? 20 : 34);
    const labH = F ? 64 : 76;
    const suelo = H - labH;
    const lx = W * 0.27, rx = W * 0.73;
    const th = Math.min(F ? 220 : 250, (suelo - top) * 0.5);
    const cimaY = suelo - th;
    this.p = { lx, rx, cimaY, top, suelo };

    const svg = mk('svg', { width: W, height: H });
    svg.style.cssText = 'position:absolute;left:0;top:0;overflow:visible;pointer-events:none';
    const defs = mk('defs', {});
    const clip = mk('clipPath', { id: 'dos-emisoras-aire' });
    clip.appendChild(mk('rect', { x: 20, y: top, width: W - 40, height: suelo - top }));
    defs.appendChild(clip);
    svg.appendChild(defs);

    // ondas (arcos por encima de la cima)
    const arco = (cx, cy, r, k = 1) => {
      const a0 = Math.PI * 1.08, a1 = Math.PI * 1.92, ry = r * k;
      const x0 = cx + r * Math.cos(a0), y0 = cy + ry * Math.sin(a0);
      const x1 = cx + r * Math.cos(a1), y1 = cy + ry * Math.sin(a1);
      return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${ry.toFixed(1)} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
    };
    const gOndas = mk('g', { 'clip-path': 'url(#dos-emisoras-aire)' });
    svg.appendChild(gOndas);
    const radiosIni = [48, 92];
    this.ondasL = radiosIni.map((r) => {
      const e = mk('path', { d: arco(lx, cimaY, r), fill: 'none', stroke: 'var(--ink)', 'stroke-width': 7, 'stroke-linecap': 'round' });
      gOndas.appendChild(e); return e;
    });
    this.ondasR = radiosIni.map((r) => {
      const e = mk('path', { d: arco(rx, cimaY, r), fill: 'none', stroke: 'var(--ink)', 'stroke-width': 7, 'stroke-linecap': 'round' });
      gOndas.appendChild(e); return e;
    });
    // ondas grandes de la derecha (paso 5): llegan casi al borde izquierdo
    const alcance = rx - 40;
    const nGr = 5;
    this.ondasGr = [];
    for (let k = 0; k < nGr; k++) {
      const r = 140 + (alcance - 140) * (k / (nGr - 1));
      const kk = Math.min(1, (cimaY - top - 60) / r);
      const e = mk('path', { d: arco(rx, cimaY, r, kk), fill: 'none', stroke: 'var(--acento)', 'stroke-width': 7, 'stroke-linecap': 'round' });
      e.style.display = 'none';
      gOndas.appendChild(e);
      this.ondasGr.push(e);
    }

    // suelo
    svg.appendChild(mk('line', { x1: 40, x2: W - 40, y1: suelo, y2: suelo, stroke: tenue(40), 'stroke-width': 6, 'stroke-linecap': 'round' }));

    // torres
    const torre = (cx) => {
      const g = mk('g', {});
      const b = th * 0.36;
      const st = { stroke: 'var(--ink)', 'stroke-width': 7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', fill: 'none' };
      g.appendChild(mk('path', Object.assign({ d: `M${cx - b} ${suelo} L${cx} ${cimaY + 18} L${cx + b} ${suelo}` }, st)));
      for (let k = 1; k <= 3; k++) {
        const y = cimaY + 18 + (suelo - cimaY - 18) * (k / 4);
        const w = b * (k / 4);
        g.appendChild(mk('line', Object.assign({ x1: cx - w, x2: cx + w, y1: y, y2: y }, st)));
      }
      g.appendChild(mk('circle', { cx, cy: cimaY, r: 14, fill: 'var(--ink)' }));
      return g;
    };
    this.torreL = torre(lx); svg.appendChild(this.torreL);
    this.torreR = torre(rx); svg.appendChild(this.torreR);
    this.puntoL = this.torreL.lastChild;

    // paso 3: antena nueva sobre la torre izquierda
    const altoAnt = Math.min(90, cimaY - top - 20);
    this.antena = mk('g', {});
    this.antena.appendChild(mk('line', { x1: lx, x2: lx, y1: cimaY - 14, y2: cimaY - altoAnt, stroke: 'var(--acento)', 'stroke-width': 9, 'stroke-linecap': 'round' }));
    this.antena.appendChild(mk('line', { x1: lx - 26, x2: lx + 26, y1: cimaY - altoAnt * 0.55, y2: cimaY - altoAnt * 0.55, stroke: 'var(--acento)', 'stroke-width': 7, 'stroke-linecap': 'round' }));
    this.antena.style.display = 'none';
    svg.appendChild(this.antena);
    this.antAlto = altoAnt;

    // paso 1: cable que baja con un sobre
    const cabX = Math.min(rx + th * 0.36 + 60, W - 70);
    const sobreY = cimaY + th * 0.3;
    this.cable = mk('line', { x1: cabX, x2: cabX, y1: top, y2: sobreY - 30, stroke: 'var(--acento)', 'stroke-width': 6, 'stroke-linecap': 'round' });
    this.cableL = sobreY - 30 - top;
    this.cable.style.strokeDasharray = `${this.cableL}`;
    this.cable.style.display = 'none';
    svg.appendChild(this.cable);
    const sw = 70, sh = 50;
    this.sobre = mk('g', {});
    this.sobre.appendChild(mk('rect', { x: -sw / 2, y: -sh / 2, width: sw, height: sh, rx: 5, fill: 'var(--bg)', stroke: 'var(--ink)', 'stroke-width': 6 }));
    this.sobre.appendChild(mk('path', { d: `M${-sw / 2} ${-sh / 2} L0 ${sh * 0.1} L${sw / 2} ${-sh / 2}`, fill: 'none', stroke: 'var(--ink)', 'stroke-width': 6, 'stroke-linejoin': 'round' }));
    this.sobre.style.display = 'none';
    svg.appendChild(this.sobre);
    this.sobreXY = [cabX, sobreY];

    // paso 2: sello que enmarca la torre derecha
    const mx = th * 0.36 + 26;
    const sx0 = rx - mx, sx1 = rx + mx, sy0 = cimaY - 40, sy1 = suelo + 10;
    this.sello = mk('rect', { x: sx0, y: sy0, width: sx1 - sx0, height: sy1 - sy0, rx: 18, fill: 'none', stroke: 'var(--acento)', 'stroke-width': 7 });
    this.selloL = 2 * ((sx1 - sx0) + (sy1 - sy0));
    this.sello.style.strokeDasharray = `${this.selloL}`;
    this.sello.style.display = 'none';
    svg.appendChild(this.sello);

    lienzo.appendChild(svg);

    // rótulos
    const rot = (txt, x, y, w, cond) => {
      const el = document.createElement('div');
      el.style.cssText = `position:absolute;left:${x - w / 2}px;width:${w}px;top:${y}px;text-align:center;white-space:nowrap;` +
        (cond ? `font:900 ${F ? 40 : 44}px/1 Archivo,sans-serif;color:var(--ink);`
              : `font:600 36px/1 'JetBrains Mono',monospace;color:var(--ink);`);
      if (cond) { el.style.fontStretch = '62.5%'; el.style.textTransform = 'uppercase'; }
      el.textContent = txt;
      lienzo.appendChild(el);
      return el;
    };
    const anchoRot = Math.min(W / 2 - 30, 400);
    this.rotBase = rot(R.base || 'Dos radios', W / 2, top + 4, 360, false);
    this.rotBase.style.opacity = '0.7';
    this.rotSello = rot(P.pasos[1] || '', rx, suelo + 18, anchoRot, true);
    this.rotSello.style.opacity = '0';
    this.rotLimite = rot(R.limite || P.pasos[3] || '', lx, suelo + 18, anchoRot, true);
    this.rotLimite.style.opacity = '0';
  },
  seek(t, T) {
    const { clamp, eo } = this.V, ps = T.pasos, tenue = this.tenue;
    const S = (i) => (ps[i] ? ps[i].start : Infinity);
    let activo = -1;
    ps.forEach((q, i) => { if (t >= q.start) activo = i; });
    this.textos.forEach((el, i) => {
      const e = eo(clamp((t - S(i)) / 0.4));
      el.style.opacity = (e * (i < activo ? 0.45 : 1)).toFixed(3);
      el.style.color = i === activo ? 'var(--acento)' : 'var(--ink)';
      el.style.transform = `translateY(${((1 - e) * 14).toFixed(1)}px)`;
    });

    // paso 1: cable + sobre
    const c = clamp((t - S(0)) / 0.6);
    this.cable.style.display = c > 0 ? '' : 'none';
    this.cable.style.strokeDashoffset = (this.cableL * (1 - eo(c))).toFixed(1);
    this.cable.setAttribute('stroke', activo === 0 ? 'var(--acento)' : tenue(55));
    const so = eo(clamp((t - S(0) - 0.3) / 0.6));
    this.sobre.style.display = t >= S(0) + 0.3 ? '' : 'none';
    const [sx, sy] = this.sobreXY;
    const y0 = this.p.top + 20;
    this.sobre.setAttribute('transform', `translate(${sx} ${(y0 + (sy - y0) * so).toFixed(1)})`);
    this.sobre.style.opacity = so.toFixed(3);

    // paso 2: sello
    const s = clamp((t - S(1)) / 0.7);
    this.sello.style.display = s > 0 ? '' : 'none';
    this.sello.style.strokeDashoffset = (this.selloL * (1 - eo(s))).toFixed(1);
    this.sello.setAttribute('stroke', activo === 1 ? 'var(--acento)' : 'var(--ink)');
    const rs = eo(clamp((t - S(1) - 0.3) / 0.4));
    this.rotSello.style.opacity = rs.toFixed(3);
    this.rotSello.style.color = activo === 1 ? 'var(--acento)' : 'var(--ink)';

    // paso 3: antena nueva, las ondas de la izquierda se atenúan
    const a = eo(clamp((t - S(2)) / 0.6));
    this.antena.style.display = a > 0 ? '' : 'none';
    this.antena.setAttribute('transform', `translate(0 ${((1 - a) * this.antAlto * 0.8).toFixed(1)})`);
    this.antena.style.opacity = a.toFixed(3);
    const colAnt = activo === 2 ? 'var(--acento)' : tenue(55);
    Array.from(this.antena.childNodes).forEach((l) => l.setAttribute('stroke', colAnt));

    // paso 4: fuera del aire
    const f = eo(clamp((t - S(3)) / 0.6));
    const atenua = 1 - 0.55 * a;
    this.ondasL.forEach((e) => { e.style.opacity = (atenua * (1 - f)).toFixed(3); });
    this.torreL.style.opacity = (1 - 0.6 * f).toFixed(3);
    const rl = eo(clamp((t - S(3) - 0.2) / 0.4));
    this.rotLimite.style.opacity = rl.toFixed(3);
    this.rotLimite.style.color = activo === 3 ? 'var(--acento)' : 'var(--ink)';

    // paso 5: las ondas de la derecha llenan el aire
    const g = clamp((t - S(4)) / 1.4);
    this.ondasGr.forEach((e, k) => {
      const ek = eo(clamp(g * this.ondasGr.length - k * 0.8));
      e.style.display = ek > 0 ? '' : 'none';
      e.style.opacity = ek.toFixed(3);
    });
    this.ondasR.forEach((e) => { e.setAttribute('stroke', t >= S(4) ? 'var(--acento)' : 'var(--ink)'); });
    this.rotBase.style.opacity = (0.7 * (1 - eo(clamp((t - S(4)) / 0.4)))).toFixed(3);
  },
});
