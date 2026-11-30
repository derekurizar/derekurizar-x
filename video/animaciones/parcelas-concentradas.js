// Animación «parcelas-concentradas» (mecanismo proporcion): un campo de 100 parcelas iguales y, debajo, 100
// propietarios. Al decir el paso con dos porcentajes («2 % con el 70 % de la tierra») las parcelas de los pocos se
// encienden y se juntan en un bloque, y sus pocos dueños se encienden en la fila de propietarios. Si hay un paso antes
// (el censo), una barra recorre el campo una vez y lo deja contado. El paso siguiente marca una sola finca grande
// dentro del bloque con su nombre (el texto del paso) y el que sigue la llena. Entre pasos todo queda quieto (A1);
// nada antes de la voz (A2). seek puro: todo depende de t.
ANIM.registrar('parcelas-concentradas', {
  meta: {
    descripcion: 'tierra concentrada: de 100 parcelas iguales, la parte de unos pocos dueños se junta en un bloque y una finca grande se marca dentro',
    mecanismo: 'proporcion',
    temas: ['tierra', 'desigualdad', 'concentracion', 'reforma agraria', 'propiedad', 'latifundio', 'censo'],
    pasos: [3, 6],
    ejemplo: {
      titulo: '¿De quién era la tierra?',
      pasos: ['Un país desigual', 'Censo de 1950', '2 % con el 70 % de la tierra', 'United Fruit Company', 'Enormes extensiones'],
    },
  },
  pintar(lienzo, P, ctx) {
    const { V } = ctx, n = P.pasos.length, R = P.rotulos || {};
    this.V = V;
    // el paso con dos porcentajes: dueños (primero) y tierra (segundo)
    let kp = -1, pa = null, pb = null;
    P.pasos.forEach((txt, i) => {
      if (kp >= 0) return;
      const m = [...String(txt).matchAll(/(\d+(?:[.,]\d+)?)\s*%/g)];
      if (m.length >= 2) { kp = i; pa = m[0][1]; pb = m[1][1]; }
    });
    if (kp < 0) kp = Math.min(n - 1, Math.max(1, n - 3));
    const num = (s, d) => s == null ? d : parseFloat(String(s).replace(',', '.'));
    this.nb = Math.round(Math.min(99, Math.max(1, num(pb, 70))));                  // parcelas de los pocos
    this.na = Math.max(1, Math.round(Math.min(99, num(pa, 5))));      // dueños pocos
    this.kp = kp;
    this.kc = kp >= 2 ? 1 : -1;            // paso del conteo (si hay uno entre el primero y el de porcentajes)
    this.kf = kp + 1 < n ? kp + 1 : -1;    // la finca se marca
    this.kl = kp + 2 < n ? kp + 2 : -1;    // la finca se llena

    const F = ctx.F45, W = ctx.ancho, H = ctx.alto;
    const topT = 0, altoT = F ? 112 : 124, rot = 46, sep = 16;
    const altoDuenos = F ? 78 : 92;
    const G = Math.floor(Math.min(W - 140, H - altoT - rot - sep - rot - altoDuenos - 36));
    const x0 = Math.round((W - G) / 2);
    const yRotT = altoT + 6, yG = yRotT + rot + 12, yRotD = yG + G + sep, yD = yRotD + rot;
    this.geo = { G, x0, yG };

    const mk = (css, txt) => {
      const el = document.createElement('div');
      el.style.cssText = 'position:absolute;box-sizing:border-box;' + css;
      if (txt != null) el.textContent = txt;
      lienzo.appendChild(el);
      return el;
    };
    // el paso que la voz dice, arriba del campo
    this.textos = P.pasos.map(txt => mk(
      `left:30px;right:30px;top:${topT}px;height:${altoT}px;display:flex;align-items:center;justify-content:center;text-align:center;` +
      `font:800 ${F ? 44 : 50}px/1.08 Archivo,sans-serif;letter-spacing:-.01em;color:var(--ink);opacity:0`, txt));
    // rótulos
    const rotCss = `height:${rot}px;display:flex;align-items:center;font:600 36px/1 'JetBrains Mono',monospace;color:var(--ink);opacity:0;`;
    this.rotT = mk(`left:${x0}px;top:${yRotT}px;` + rotCss, R.tierra || 'La tierra');
    this.rotD = mk(`left:${x0}px;top:${yRotD}px;` + rotCss, R.duenos || 'Los dueños');
    const pctCss = `height:${rot + 4}px;display:flex;align-items:center;justify-content:flex-end;font:900 50px/1 Archivo,sans-serif;` +
      'font-stretch:62.5%;text-transform:uppercase;color:var(--acento);opacity:0;';
    this.pctT = mk(`right:${W - x0 - G}px;top:${yRotT - 4}px;` + pctCss, pb != null ? pb + ' %' : '');
    this.pctD = mk(`right:${W - x0 - G}px;top:${yRotD - 4}px;` + pctCss, pa != null ? pa + ' %' : '');

    // 100 parcelas: las de los pocos, repartidas por el campo (permutación fija), se juntan en las primeras filas
    const c = G / 10, gap = Math.max(4, Math.round(c * 0.08));
    this.c = c;
    let kPocos = 0, kResto = 0;
    this.parcelas = [];
    for (let i = 0; i < 100; i++) {
      const pocos = (i * 37) % 100 < this.nb;
      const dest = pocos ? kPocos++ : this.nb + kResto++;
      const el = mk(`left:${x0}px;top:${yG}px;width:${(c - gap).toFixed(1)}px;height:${(c - gap).toFixed(1)}px;border-radius:${Math.round(c * 0.12)}px;opacity:0;`);
      this.parcelas.push({ el, i, dest, pocos, k: pocos ? dest : -1 });
    }
    // la finca: un rectángulo dentro del bloque de los pocos (filas de arriba, a la izquierda)
    const fr = Math.max(1, Math.min(3, Math.floor(this.nb / 10))), fc = this.nb >= 10 ? 5 : Math.min(5, this.nb);
    this.esFinca = d => Math.floor(d / 10) < fr && d % 10 < fc;
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('width', W); svg.setAttribute('height', H);
    svg.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none';
    const fx = x0 - gap * 0.5 - 4, fy = yG - gap * 0.5 - 4, fw = fc * c + 8, fh = fr * c + 8;
    const rect = document.createElementNS(NS, 'rect');
    rect.setAttribute('x', fx); rect.setAttribute('y', fy); rect.setAttribute('width', fw); rect.setAttribute('height', fh);
    rect.setAttribute('rx', Math.round(c * 0.16)); rect.setAttribute('fill', 'var(--acento)'); rect.setAttribute('fill-opacity', '0');
    rect.setAttribute('stroke', 'var(--acento)'); rect.setAttribute('stroke-width', '8');
    svg.appendChild(rect);
    lienzo.appendChild(svg);
    this.rect = rect; this.rectL = 2 * (fw + fh);
    rect.style.strokeDasharray = this.rectL;
    rect.style.strokeDashoffset = this.rectL;
    rect.style.opacity = '0';
    this.finca = mk(`left:${fx}px;top:${fy}px;width:${fw}px;height:${fh}px;display:flex;align-items:center;justify-content:center;text-align:center;` +
      `padding:0 14px;font:900 ${F ? 42 : 48}px/0.98 Archivo,sans-serif;font-stretch:62.5%;text-transform:uppercase;color:var(--ink);opacity:0`,
      this.kf >= 0 ? P.pasos[this.kf] : '');
    // barra del conteo
    this.barra = mk(`left:${x0 - 14}px;top:${yG}px;width:${G + 28}px;height:8px;border-radius:4px;background:var(--acento);opacity:0;`);

    // 100 dueños en 4 filas de 25
    const sp = G / 25, r = sp * 0.32;
    this.duenos = [];
    for (let i = 0; i < 100; i++) {
      const cx = x0 + (i % 25 + 0.5) * sp, cy = yD + (Math.floor(i / 25) + 0.5) * (altoDuenos / 4);
      const el = mk(`left:${(cx - r).toFixed(1)}px;top:${(cy - r).toFixed(1)}px;width:${(2 * r).toFixed(1)}px;height:${(2 * r).toFixed(1)}px;` +
        'border-radius:50%;opacity:0;');
      this.duenos.push({ el, pocos: i < this.na });
    }
  },
  seek(t, T) {
    const { clamp, eo } = this.V, ps = T.pasos, { G, x0, yG } = this.geo, c = this.c;
    const st = k => (k >= 0 && ps[k] ? ps[k].start : Infinity);
    const s0 = st(0), sc = st(this.kc), sp = st(this.kp), sf = st(this.kf), sl = st(this.kl);
    // el paso que se dice, solo ese
    let activo = -1;
    ps.forEach((p, i) => { if (t >= p.start) activo = i; });
    this.textos.forEach((el, i) => {
      const e = i === activo ? eo((t - ps[i].start) / 0.4) : 0;
      el.style.opacity = e.toFixed(3);
      el.style.transform = `translateY(${((1 - e) * 14).toFixed(1)}px)`;
    });
    const ent = eo((t - s0) / 0.5);
    this.rotT.style.opacity = (ent * 0.75).toFixed(3);
    this.rotD.style.opacity = (ent * 0.75).toFixed(3);
    const mp = eo((t - sp) / 0.4), dimF = eo((t - sf) / 0.4), llena = eo((t - sl) / 0.5);
    const pctOp = (mp * (1 - 0.55 * dimF)).toFixed(3);
    this.pctT.style.opacity = pctOp; this.pctD.style.opacity = pctOp;
    // conteo: la barra baja una vez por el campo
    const ub = clamp((t - sc) / 1.2);
    this.barra.style.opacity = t >= sc && ub < 1 ? '1' : '0';
    this.barra.style.transform = `translateY(${(ub * G).toFixed(1)}px)`;
    const mezcla = p => `color-mix(in srgb, var(--ink) ${p.toFixed(0)}%, transparent)`;
    this.parcelas.forEach(p => {
      const fila0 = Math.floor(p.i / 10), fila1 = Math.floor(p.dest / 10);
      const ap = eo((t - s0 - fila0 * 0.05) / 0.4);
      const contado = clamp((t - sc - fila0 * 0.12) / 0.15);
      const u = eo((t - sp - 0.3 - (p.dest % 10) * 0.03) / 0.9);
      const fx = p.i % 10 + (p.dest % 10 - p.i % 10) * u, fy = fila0 + (fila1 - fila0) * u;
      p.el.style.opacity = ap.toFixed(3);
      p.el.style.transform = `translate(${(fx * c).toFixed(1)}px,${(fy * c).toFixed(1)}px)`;
      let bg;
      if (p.pocos && mp > 0) {
        const enFinca = this.esFinca(p.dest);
        if (enFinca && llena > 0.5) bg = 'var(--acento)';
        else if (dimF > 0.5) bg = 'var(--a3)';
        else bg = 'var(--acento)';
      } else bg = mezcla(30 + 18 * contado);
      p.el.style.background = bg;
    });
    // la finca
    const dib = clamp((t - sf) / 0.6);
    this.rect.style.opacity = t >= sf ? '1' : '0';
    this.rect.style.strokeDashoffset = (this.rectL * (1 - eo(dib))).toFixed(1);
    this.rect.setAttribute('fill-opacity', llena.toFixed(3));
    const lab = eo((t - sf - 0.3) / 0.4);
    this.finca.style.opacity = lab.toFixed(3);
    this.finca.style.color = llena > 0.5 ? 'var(--tinta-acento, var(--bg))' : 'var(--ink)';
    this.finca.style.textShadow = llena > 0.5 ? 'none' : '0 0 14px var(--bg), 0 0 6px var(--bg)';
    // dueños
    this.duenos.forEach((d, i) => {
      const ap = eo((t - s0 - 0.2 - Math.floor(i / 25) * 0.05) / 0.4);
      d.el.style.opacity = ap.toFixed(3);
      if (d.pocos && mp > 0) {
        d.el.style.background = dimF > 0.5 ? 'var(--a3)' : 'var(--acento)';
        d.el.style.transform = `scale(${(1 + 0.6 * mp).toFixed(3)})`;
      } else {
        d.el.style.background = mezcla(40);
        d.el.style.transform = 'scale(1)';
      }
    });
  },
});
