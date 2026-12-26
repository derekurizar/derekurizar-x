// Capa 2D de la maqueta 3D: titulares, cifras, marcas pegadas al 3D, subtítulos palabra por palabra, barra de
// progreso por actos, «Sígueme» a mitad, y el cierre con «Sígueme en». Los elementos con tiempo están escritos en el
// HTML (clips de HyperFrames, por scripts/maqueta3d.py); aquí solo se mueve lo de adentro, como función pura de t.
// La llama el motor en cada cuadro: window.__capa(t, proyectar), con proyectar(x, y, z) → [px, py] | null.
// El motor es motor.js (three.js: proyecta con su cámara) o placa.js (Blender: el mundo es una placa ya renderizada y las
// marcas llegan proyectadas por cuadro en MAQUETA.anclas).
(function () {
  const M = window.MAQUETA, Z = M.zona, C = M.capa;
  const $ = (id) => document.getElementById(id);
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const eo = (x) => 1 - Math.pow(1 - clamp(x), 3);
  const vida = (t, a, b, ent = 0.4, sal = 0.3) => [eo((t - a) / ent), clamp((b - t) / sal)];
  window.__capaFuentes = ['900 80px Archivo', '800 60px Archivo', '700 34px Archivo', '600 22px "JetBrains Mono"'];
  // OFICIO 2 (auditoría 2026-12-01, m604–m607): lo que cambia cómo se ve la capa solo rige si la maqueta lo declara
  // (MAQUETA.oficio ≥ 2; una maqueta anterior no lo trae y se dibuja como siempre). La clase en <html> enciende su CSS.
  const OF2 = (M.oficio || 1) >= 2;
  if (OF2) document.documentElement.classList.add('oficio-2');
  // un TRAMO (solo el mundo, sus marcas y anotaciones; la capa va aparte, encima) trae sus titulares y, con oficio 2, sus
  // cifras SOLO para medirlos: ahí no se dibujan (el `visibility: hidden` del clip no basta: HyperFrames lo vuelve a poner)
  // m575 · … salvo que el tramo traiga la CAPA DEL VIDEO (MAQUETA.capa_video, solo con oficio 2): entonces la dibuja él
  // mismo y ya no hay segunda pasada. Sus tiempos son los del VIDEO: el cuadro local k del tramo es el cuadro n0 + k del
  // video y `abs(t)` da su segundo, (n0 + k) / fps, el MISMO número que recibiría la pasada de la capa. Lo del tramo (sus
  // marcas, sus anotaciones, la cámara) sigue en su tiempo local. Sin capa_video nada cambia: abs(t) = t.
  const CG = (OF2 && M.capa_video) || null;
  const abs = CG ? (t) => (Math.round(t * M.fps) + CG.n0) / M.fps : (t) => t;
  // … y las marcas y las etiquetas del tramo esquivan titulares y cifras con el reloj de SU mundo (t + el segundo del video
  // en que empieza el tramo), como cuando el tramo los llevaba solo para medirlos: un tramo puede entrar un cuadro tarde
  // en la unión, y el rótulo se sigue apartando en el mismo cuadro del tramo que antes
  const delMundo = CG ? (t) => t + CG.off : (t) => t;
  const DUR = CG ? CG.dur : M.dur, VELO = CG ? CG.velo : Z.velo;
  const MEDIR = OF2 && !!M.solo_mundo && !CG;

  // subtítulos: trozos de ≤ 26 caracteres (como video/comun.js); corta tras puntuación fuerte y no deja una palabra vacía al final
  const normal = (w) => (w || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
  const VACIAS = new Set(['a', 'al', 'con', 'de', 'del', 'e', 'el', 'en', 'es', 'la', 'las', 'lo', 'los', 'o', 'para', 'por', 'que', 'se', 'su', 'sus', 'u', 'un', 'una', 'y']);
  // m470: un nombre propio de varias palabras no se parte («…la San | Carlos.» dejaba «Carlos.» solo y hubo que cambiar la
  // voz): si el corte cae entre dos palabras con mayúscula y la primera no cierra una oración, la racha con mayúscula del
  // final pasa entera al trozo siguiente (con la palabra vacía que la precede), salvo que no quepa en un renglón
  const MAYUS = (w) => /^[A-ZÁÉÍÓÚÑÜ]/.test(w || '');
  const trocear = (ps) => { const out = []; let cur = [];
    for (const p of ps) { const largo = cur.map((x) => x.text).join(' ').length + p.text.length + 1;
      if (cur.length && largo > 26) {
        let k = cur.length;
        if (MAYUS(p.text)) while (k > 1 && MAYUS(cur[k - 1].text) && !/[.,?!:;…]$/.test(cur[k - 1].text)) k--;
        if (cur.slice(k).map((x) => x.text).join(' ').length + p.text.length + 1 > 26) k = cur.length;   // el nombre no cabe en un renglón: se corta como antes
        if (k > 1 && VACIAS.has(normal(cur[k - 1].text))) k--;
        if (cur.slice(0, k).every((x) => VACIAS.has(normal(x.text)))) k = cur.length;   // no deja atrás un trozo de solo «de», «la»
        const lleva = cur.splice(k); out.push(cur); cur = lleva; }
      cur.push(p); if (/[.?:;…]$/.test(p.text)) { out.push(cur); cur = []; } }
    if (cur.length) out.push(cur); return out; };
  const subs = $('subs'), TROZOS = [];
  if (subs) for (const tr of trocear((C.palabras || []).filter((p) => p.start < C.subs_hasta))) {
    const d = document.createElement('div');
    const sp = tr.map((p) => { const s = document.createElement('span'); s.textContent = p.text; d.appendChild(s); d.appendChild(document.createTextNode(' ')); return s; });
    subs.appendChild(d); TROZOS.push({ d, sp, ps: tr, a: tr[0].start, b: tr[tr.length - 1].end });
  }
  // progreso
  const ACTOS = (C.progreso && C.progreso.actos) || [0], BARRAS = [...document.querySelectorAll('#progreso i b')];
  // titulares, cifras y marcas
  const TIT = (C.titulares || []).map((o, i) => ({ o, el: document.querySelector('#tit-' + i + ' .titulo'), sello: document.querySelector('#tit-' + i + ' .kicker.sello') }));
  // serie (2026-12-06): la etiqueta «Parte N/M» tras el sello y, en la parte 1, la lista del temario (cada parte se enciende al nombrarla)
  const ETQ = C.etiqueta ? document.querySelector('#etq') : null, TMR = C.temario ? document.querySelector('.temario') : null;
  const TMF = TMR ? [...TMR.querySelectorAll('.tm-f')] : [];
  const CIF = (C.cifras || []).map((o, i) => ({ o, el: document.querySelector('#cifra-' + i + ' .cifra') }));
  const MAR = (M.marcas || []).map((o, i) => { const el = document.querySelector('#marca-' + i + ' .pin'); return { o, el, card: el.querySelector('.card') }; });
  const seg = document.querySelector('#seguir .vseguir'), segBt = seg && seg.querySelector('.bt'), segCam = seg && seg.querySelector('.cam');
  const velo = document.querySelector('#velo .velo'), cie = $('cierre');
  // 2026-12-15: el pie de fuente se va cuando entra «Sígueme en» (el mensaje fijo del anuncio caía encima del pie de tres líneas)
  const PIES = cie ? [...document.querySelectorAll('#pie')] : [];
  const FRASE = cie ? [...cie.querySelectorAll('.frase span')] : [], sigue = cie && cie.querySelector('.sigue'), cieBt = cie && cie.querySelector('.bt');
  // ANOTACIONES (pulso, medida, etiqueta, reloj…): la capa 2D atada al 3D. Cada tipo es un módulo de
  // video/maqueta/anotaciones/<tipo>.js (MAQ.ANOTACIONES, ficha en el catálogo) que dibuja en la capa SVG (#anot svg) o en la
  // de texto (#anot .anot-txt). Se arman la primera vez que el motor pide un cuadro (los módulos cargan después de este
  // archivo) y reciben `A` (abajo): dónde cae un ancla en t, un círculo en el suelo proyectado, crear elementos. Con el
  // mundo como tercer argumento de __capa: el de motor.js, o el de placa.js (Blender: lugares fijos, cámara por cuadro).
  const ANOT = M.anotaciones || [], svgAnot = document.querySelector('#anot svg'), txtAnot = document.querySelector('#anot .anot-txt');
  let anotEst = null;
  const A = {
    M, Z, clamp, eo, vida, p: null, mundo: null,
    svg(tag, clase) { const el = document.createElementNS(svgAnot.namespaceURI, tag); if (clase) el.setAttribute('class', clase); svgAnot.appendChild(el); return el; },
    div(clase, texto) { const el = document.createElement('div'); el.className = clase; if (texto !== undefined) el.textContent = texto; txtAnot.appendChild(el); return el; },
    // un ancla resuelta → {px, py, x, y, z, dx, dy, v, vis} en t (px null si cae detrás de la cámara)
    ancla(an, t) { const q = A.mundo.ancla(an, t), z = A.mundo.altura(q.x, q.y) + (q.lev || 0) + A.mundo.metros(0.3), p = A.p(q.x, q.y, z);
      return Object.assign(q, { z, px: p ? p[0] : null, py: p ? p[1] : null }); },
    // un círculo de r METROS sobre el suelo alrededor de (x, y), proyectado: [[px, py], …] (null si una parte cae detrás)
    suelo(x, y, r, n = 48, lev = 0.3) { const ru = A.mundo.metros(r), out = [];
      for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, X = x + Math.cos(a) * ru, Y = y + Math.sin(a) * ru;
        const p = A.p(X, Y, A.mundo.altura(X, Y) + A.mundo.metros(lev)); if (!p) return null; out.push(p); }
      return out; },
    d(pts) { return pts ? 'M' + pts.map((q) => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('L') : ''; },
  };
  let medidas = null;
  // OFICIO 2 · la caja de la cifra se CIÑE a su texto: un bloque cuyo rótulo dobla renglón mide todo su ancho máximo aunque
  // sus renglones sean más cortos (y la placa de respaldo y la zona ocupada saldrían más anchas de lo que se lee). Se mide
  // una vez, con las fuentes cargadas y antes de mover nada: el borde derecho del renglón más largo, en px de la composición
  const cenir = (el) => { if (!el.getBoundingClientRect || !document.createRange) return;
    const r0 = el.getBoundingClientRect(), k = r0.width / el.offsetWidth || 1; let x = 0;
    for (const h of el.children || []) { const rg = document.createRange(); rg.selectNodeContents(h);
      for (const r of rg.getClientRects()) x = Math.max(x, (r.right - r0.left) / k); }
    if (x > 0 && x + 2 < el.offsetWidth) el.style.width = Math.ceil(x + 2) + 'px'; };
  const medir = () => { if (OF2) CIF.forEach((x) => cenir(x.el));
    medidas = { tit: TIT.map((x) => x.el.offsetTop + x.el.offsetHeight), card: MAR.map((x) => [x.card.offsetWidth, x.card.offsetHeight]),
    cif: OF2 ? CIF.map((x) => [x.el.offsetLeft, x.el.offsetTop, x.el.offsetWidth, x.el.offsetHeight]) : [] }; };

  // OFICIO 2 · m605 y m606: un rótulo (marca o etiqueta) que choca con el titular o con la cifra viva se RECOLOCA y solo si
  // no cabe se apaga, del todo. Seek puro: nada se acumula entre cuadros. Las ventanas de titulares y cifras se conocen de
  // antemano, así que su zona pesa de 0 a 1 en los AVISO s ANTES de que entren y se suelta en los AVISO s siguientes a su
  // salida (el rótulo ya se apartó cuando el texto llega: nunca un salto de un cuadro al otro); y frente a la geometría
  // (la cámara acerca el ancla a la zona) todo es continuo: el tallo se acorta píxel a píxel, la tarjeta se corre lo que
  // entra, y lo que ni así libra se apaga en RAMPA px de avance, dentro del AIRE que rodea al texto (antes de tocarlo). La
  // rampa es angosta a propósito: con la cámara quieta, un rótulo casi nunca cae justo en esa franja (antes: 40 y 60 px).
  const AVISO = 0.2, TALLO_MIN = 18, RAMPA = 6, AIRE = 28;
  const peso = (t, a, b) => clamp((t - a) / AVISO + 1) * clamp((b - t) / AVISO + 1);
  // hasta dónde baja el titular (con su margen de 14 px); sin titular, la barra de progreso
  const techo = (t) => TIT.reduce((y, { o }, i) => Math.max(y, Z.banda_sin + peso(delMundo(t), o.t, o.hasta) * (medidas.tit[i] + 14 - Z.banda_sin)), Z.banda_sin);
  // la caja [x0, y0, w, h] de un rótulo con su ancla en (px, py) frente a la cifra viva → [dx, op, sube]. Primero se CORRE a
  // la derecha de la cifra, sin soltar su tallo (el ancla queda a ≥ 18 px de su borde) ni pasar de `der`; lo que así no
  // libra SUBE: el rótulo queda encima de la cifra con el tallo más largo a su lado (solo si el ancla está a la derecha
  // de la caja: el tallo no la cruza). Se apaga lo que ni así libra y el rótulo cuyo punto queda debajo de la cifra.
  const esquivar = (t, x0, y0, w, h, px, py, der) => { let dx = 0, sube = 0, op = 1; const G = AIRE - RAMPA;
    CIF.forEach(({ o }, i) => { const k = peso(delMundo(t), o.t, o.hasta); if (k <= 0) return;
      const [cx, cy, cw, ch] = medidas.cif[i], x1 = cx + cw, y1 = cy + ch, X = x0 + dx, Y = y0 - sube;
      const oy = Math.min(Y + h, y1 + AIRE) - Math.max(Y, cy - AIRE);   // cuánto entra, en vertical, en la cifra con su aire
      let mov = 0, alza = 0, tallo = 1;
      if (oy > 0 && X < x1 + AIRE && X + w > cx - AIRE) { const g = clamp(oy / G), nec = x1 + AIRE - X;
        mov = Math.max(0, Math.min(nec, px - 18 - X, der - X - w)) * g;
        const u = clamp((nec * g - mov) / G);                    // lo que falta por librar corriéndose → cuánto sube
        alza = Math.max(0, Y + h - (cy - AIRE)) * u;
        tallo = 1 - u * (1 - clamp((px - x1 - RAMPA) / G)); }    // … y si al subir el tallo cruzaría la caja, se apaga
      const X2 = X + mov, Y2 = Y - alza;
      const pen = Math.min(Math.min(X2 + w, x1 + RAMPA) - Math.max(X2, cx - RAMPA), Math.min(Y2 + h, y1 + RAMPA) - Math.max(Y2, cy - RAMPA));
      const punto = Math.min(px - cx, x1 - px, py - cy, y1 - py);   // cuánto se mete el ancla en la caja de la cifra
      dx += mov * k; sube += alza * k; op *= 1 - k * (1 - (1 - clamp(Math.max(pen, punto) / RAMPA)) * tallo); });
    return [dx, op, sube]; };
  if (OF2) A.esquivar = (t, x0, y0, w, h, px, py) => esquivar(t, x0, y0, w, h, px, py, Z.W - Z.corte);   // para las anotaciones (etiqueta)
  // OFICIO 2 · m610 · ANCLA VISIBLE: el punto de una marca que queda detrás de un cerro, de un edificio o de otra cosa no se
  // dibuja sobre lo que lo tapa: se apaga. Los tramos de su ventana en que pasa (`tapada`: [[a, b], …], segundos del mundo)
  // los mide maqueta3d.py con el mismo rayo del gate M3D20 y se conocen de antemano: el pin se va en los AVISO s de antes
  // y vuelve en los de después (seek puro, sin saltos). Una marca sin `tapada` (todas las de una maqueta anterior) vale 1.
  const aLaVista = (o, t) => (o.tapada || []).reduce((v, w) => v * (1 - peso(t, w[0], w[1])), 1);

  // la TINTA de la capa sigue al estilo del mundo que se ve (video con tramos de estilos distintos): en cada ventana de
  // C.tinta_ventanas las variables de color de la capa son las de ese estilo; fuera, las del estilo de la capa (:root)
  // (m575: en un tramo con la capa del video, esas variables van en SU contenedor, .cg: las marcas y las anotaciones del
  // tramo siguen con las del estilo de su mundo, en :root. Ahí «fuera de ventana» es el estilo de la capa: CG.vars.)
  const TV = C.tinta_ventanas || [], TV_VARS = [...new Set(TV.flatMap((v) => Object.keys(v.vars)))];
  const cgEl = CG ? document.querySelector('.cg') : null, negro = CG ? document.querySelector('#negro .negro') : null;
  if (cgEl) for (const n in CG.vars) cgEl.style.setProperty('--' + n, String(CG.vars[n]));
  let tvAct = -2;
  const tinta = (t) => { let k = -1; for (let i = 0; i < TV.length; i++) if (t >= TV[i].desde && t < TV[i].hasta) { k = i; break; }
    if (k === tvAct) return; tvAct = k; const raiz = cgEl ? cgEl.style : document.documentElement.style;
    for (const n of TV_VARS) { if (k >= 0) raiz.setProperty('--' + n, String(TV[k].vars[n])); else if (cgEl) raiz.setProperty('--' + n, String(CG.vars[n])); else raiz.removeProperty('--' + n); } };

  // El video de un cliente no lleva subtítulos quemados ni barra: sin titular, el degradado de arriba solo oscurece el cielo de la
  // escena («plena luz del día» con una franja gris encima). Seek puro: su opacidad sale del segundo de la capa.
  const sombraTit = Z.sombra_titular ? document.querySelector('.sombra.arriba') : null;
  const SOMBRA_TIT = sombraTit ? { el: sombraTit, op: parseFloat(getComputedStyle(sombraTit).opacity) || 0 } : null;

  window.__capa = function (t, proyectar, mundo) {
    if (!medidas) medir();
    const T = abs(t);   // el segundo de la capa (titulares, cifras, subtítulos, progreso, «Sígueme», cierre); `t` es el del mundo
    if (TV.length) tinta(T);
    // m575 · el paso por negro de un `oscuro`: lo que ffmpeg hacía al unir (fadeblack), ahora bajo la capa del video. El
    // velo no tiene color: apaga lo que tiene DETRÁS (el mundo, sus marcas y sus anotaciones) a g·RGB − c, que es
    // brightness(g / k) contrast(k) con k = 1 + 2c/255 (maqueta_tramos.velo_de dice g y c de cada cuadro)
    if (negro) { const n = Math.round(t * M.fps); let g = 1, c = 0;
      for (const o of CG.oscuro) if (n >= o.k0 && n < o.k0 + o.g.length) { g = o.g[n - o.k0]; c = o.c[n - o.k0]; }
      const k = 1 + 2 * c / 255, f = g >= 1 && c <= 0 ? 'none' : 'brightness(' + (g / k).toFixed(5) + ') contrast(' + k.toFixed(5) + ')';
      if (negro.dataset.f !== f) { negro.dataset.f = f; negro.style.backdropFilter = f; negro.style.webkitBackdropFilter = f; } }
    if (ANOT.length && mundo && svgAnot) {
      A.p = proyectar; A.mundo = mundo;
      if (!anotEst) { anotEst = []; const R = window.MAQ && window.MAQ.ANOTACIONES || {};
        for (const tipo of [...new Set(ANOT.map((o) => o.tipo))]) { const def = R[tipo];
          if (!def) throw new Error('anotación sin módulo: ' + tipo + ' (video/maqueta/anotaciones/' + tipo + '.js)');
          const lista = ANOT.filter((o) => o.tipo === tipo); anotEst.push({ def, lista, st: def.armar ? def.armar(A, lista) : null }); } }
      for (const x of anotEst) x.def.en(t, x.st, A, x.lista);
    }
    // barra de progreso
    if (C.progreso && C.progreso.anuncio) {   // con pausa de anuncio: cada tramo trae su ventana; el amarillo se llena de un golpe al pasar su segundo
      BARRAS.forEach((b) => { const d = b.parentNode.dataset;
        b.style.width = d.a === undefined ? (T >= C.progreso.anuncio.t ? '100%' : '0') : (clamp((T - +d.a) / Math.max(0.01, +d.z - +d.a)) * 100).toFixed(2) + '%'; });
    } else
    BARRAS.forEach((b, i) => { const a = ACTOS[i], z = i + 1 < ACTOS.length ? ACTOS[i + 1] : DUR; b.style.width = (clamp((T - a) / Math.max(0.01, z - a)) * 100).toFixed(2) + '%'; });
    // encargo sin subtítulos (encargo3d.ZONA → sombra_titular): el degradado de arriba solo existe mientras hay un titular que proteger
    if (SOMBRA_TIT) { let k = 0; for (const { o } of TIT) { const [e, s] = vida(T, o.t, o.hasta); k = Math.max(k, (o.t <= 0.1 ? 1 : e) * s); }
      SOMBRA_TIT.el.style.opacity = (SOMBRA_TIT.op * k).toFixed(3); }
    // titulares: suben 26 px y aparecen; salen desvaneciéndose
    let bandaTit = Z.banda_sin;
    TIT.forEach(({ o, el, sello }, i) => { let [e, s] = vida(T, o.t, o.hasta); if (o.t <= 0.1) e = 1;   // el cuadro 0 es la portada: ese titular ya está completo
      el.style.opacity = MEDIR ? '0' : (e * s).toFixed(3); el.style.transform = 'translateY(' + ((1 - e) * 26).toFixed(2) + 'px)';
      if (sello && o.sello) sello.style.opacity = clamp(1 - (T - o.sello.hasta) / 0.3).toFixed(3);   // el sello se apaga; su hueco se queda
      if (T >= o.t && T < o.hasta) bandaTit = Math.max(bandaTit, medidas.tit[i] + 14); });
    if (ETQ) ETQ.style.opacity = MEDIR ? '0' : (vida(T, C.etiqueta.t, C.etiqueta.hasta, 0.3, 0.25)[0] * vida(T, C.etiqueta.t, C.etiqueta.hasta, 0.3, 0.25)[1]).toFixed(3);
    if (TMR) { const [e, s] = vida(T, C.temario.t, C.temario.hasta, 0.3, 0.3); TMR.style.opacity = MEDIR ? '0' : (e * s).toFixed(3);
      TMF.forEach((f, i) => { const p = C.temario.partes[i]; f.style.opacity = (0.45 + 0.55 * clamp((T - p.t_on) / 0.25)).toFixed(3); }); }
    // cifras: el valor crece un poco al entrar
    CIF.forEach(({ o, el }) => { const [e, s] = vida(T, o.t, o.hasta, 0.35, 0.25);
      el.style.opacity = MEDIR ? '0' : (e * s).toFixed(3); el.style.transform = 'scale(' + (0.9 + 0.1 * e).toFixed(4) + ')'; });
    // marcas: el punto sigue su ancla; la tarjeta no se sale de los márgenes y se desvanece antes de pisar el titular o el pie
    const tch = OF2 ? techo(t) : 0;
    MAR.forEach(({ o, el, card }, i) => {
      const p = t >= o.t && t < o.hasta ? proyectar(o.x, o.y, o.z, i) : null;   // i: en modo placa la posición ya viene proyectada por marca y cuadro
      if (!p || p[0] < Z.corte || p[0] > Z.W - Z.corte || p[1] < 0 || p[1] > Z.H) { el.style.opacity = '0'; return; }
      const [e, s] = vida(t, o.t, o.hasta, 0.35, 0.25), [cw, ch] = medidas.card[i], alto = o.alto;
      if (OF2) {   // m605, m606: primero el tallo se acorta (titular) y la tarjeta se corre o sube (cifra); se apaga solo lo que no cabe
        const a0 = Math.max(Math.min(TALLO_MIN, alto), Math.min(alto, p[1] - ch - tch));   // frente al titular: ni más largo que el suyo ni más corto que TALLO_MIN (o que el suyo, si ya era menor)
        // el margen derecho se angosta junto a la columna de iconos del 9:16: aquí de a poco (en los 40 px de arriba), no de golpe
        const izq = Z.izq - 25, lib = Z.W - Z.corte - 3, der = lib - clamp((p[1] - a0 - Z.iconos_y) / 40 + 1) * Math.max(0, lib - (Z.iconos_x - 10));
        let dx = 0; if (p[0] - cw / 2 < izq) dx = izq - (p[0] - cw / 2); if (p[0] + cw / 2 > der) dx = der - (p[0] + cw / 2);
        const [mx, mop, sube] = esquivar(t, p[0] - cw / 2 + dx, p[1] - a0 - ch, cw, ch, p[0], p[1], der), a = a0 + sube;
        el.style.opacity = (e * s * (1 - clamp((tch - (p[1] - a - ch)) / RAMPA)) * clamp((Z.fin_marcas - p[1]) / RAMPA + 1) * mop * aLaVista(o, t)).toFixed(3);
        el.style.transform = 'translate(' + p[0].toFixed(2) + 'px,' + p[1].toFixed(2) + 'px) scale(' + (0.6 + 0.4 * e).toFixed(4) + ')';
        el.style.setProperty('--alto', a.toFixed(2) + 'px');
        card.style.transform = 'translateX(calc(-50% + ' + (dx + mx).toFixed(2) + 'px))';
        return;
      }
      const tope = p[1] - alto - ch;
      el.style.opacity = (e * s * clamp((tope - bandaTit) / 40 + 1) * clamp((Z.fin_marcas - p[1]) / 60 + 1)).toFixed(3);
      el.style.transform = 'translate(' + p[0].toFixed(2) + 'px,' + p[1].toFixed(2) + 'px) scale(' + (0.6 + 0.4 * e).toFixed(4) + ')';
      const izq = Z.izq - 25, der = (p[1] - alto > Z.iconos_y ? Z.iconos_x - 10 : Z.W - Z.corte - 3);
      let dx = 0; if (p[0] - cw / 2 < izq) dx = izq - (p[0] - cw / 2); if (p[0] + cw / 2 > der) dx = der - (p[0] + cw / 2);
      card.style.transform = 'translateX(calc(-50% + ' + dx.toFixed(2) + 'px))';
    });
    // subtítulos: el trozo que suena (queda 0.5 s tras su última palabra)
    let act = null;
    for (const tr of TROZOS) { if (tr.a <= T + 0.02) act = tr; else break; }
    if (act && (T > act.b + 0.5 || T >= C.subs_hasta)) act = null;
    for (const tr of TROZOS) {
      const si = tr === act; if (tr.si !== si) { tr.d.className = si ? 'si' : ''; tr.si = si; }
      if (si) { let k = -1; tr.ps.forEach((p, i) => { if (p.start <= T + 0.02) k = i; });
        tr.sp.forEach((s, i) => { const c = i > k ? 'no' : i === k ? 'ahora' : ''; if (s.className !== c) s.className = c; }); }
    }
    // «Sígueme» a mitad: entra, se toca («Siguiendo») y se va
    if (seg) { const o = C.seguir, [e, s] = vida(T, o.t, o.t + o.dur, 0.3, 0.3), u = (T - o.t) / o.dur;
      seg.style.opacity = (e * s).toFixed(3); seg.style.transform = 'translateY(' + ((1 - e) * -16).toFixed(2) + 'px) scale(' + (1 + 0.05 * Math.max(0, 1 - Math.abs(u - 0.45) / 0.06)).toFixed(4) + ')';
      const hecho = u >= 0.45; if (segBt.classList.contains('hecho') !== hecho) segBt.classList.toggle('hecho', hecho);
      const cam = u > 0.5 && u < 0.8 ? Math.sin((u - 0.5) / 0.3 * Math.PI * 4) * 14 * (1 - (u - 0.5) / 0.3) : 0; segCam.style.transform = 'rotate(' + cam.toFixed(2) + 'deg)'; }
    // cierre: velo, la frase palabra a palabra y «Sígueme en»
    if (cie) { const o = C.cierre;
      velo.style.opacity = (clamp((T - o.t) / 0.6) * (o.velo != null ? o.velo : VELO)).toFixed(3);   // 2026-12-15: `cierre.velo` del guion manda sobre el del estilo
      FRASE.forEach((s, i) => { const ya = T >= o.palabras[i].start; if (s.classList.contains('ya') !== ya) s.classList.toggle('ya', ya); });
      const e = eo((T - o.t_redes) / 0.45);
      PIES.forEach(p => { p.style.opacity = (1 - e).toFixed(3); });
      sigue.style.opacity = e.toFixed(3); sigue.style.transform = 'translateY(' + ((1 - e) * 22).toFixed(2) + 'px)';
      const hecho = T >= o.t_redes + 1.0; if (cieBt && cieBt.classList.contains('hecho') !== hecho) cieBt.classList.toggle('hecho', hecho); }
  };
})();
