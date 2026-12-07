// Módulo común de las páginas de escena de /video (video/*.html), objeto global V: parámetros de la URL (?n=, ?f=45,
// ?portada=1), curvas, carga de escenas.json, DATA de una tarjeta, golpe de arriba, barra de progreso, subtítulos y el
// rótulo de acto de /historia (S.R: pintarActo, seekActo, desfase) y el chip o sello (S.chip, S.ejemplo: V.chip).
// Cada página lo carga antes de su script y usa V.*; lo propio de la escena (cifra, mapa, filas…) sigue en la página.
// Todo es función de t (seek), sin relojes: los clips salen idénticos en serie y en paralelo. Lo sirve
// scripts/video_grabar.js; la hoja común es video/comun.css.
const V = (() => {
  const q = new URLSearchParams(location.search);
  // ?f=169: el video largo de YouTube (1920×1080, scripts/youtube.py). Hereda lo compacto del 4:5 (F45, html.f45) y
  // encima van las reglas html.f169.f45 de cada página: sin subtítulos quemados (van en el .srt) ni barra de progreso
  const n = Number(q.get('n')), F169 = q.get('f') === '169', F45 = q.get('f') === '45' || F169, portada = q.get('portada') === '1';
  if (F45) document.documentElement.classList.add('f45');
  if (F169) document.documentElement.classList.add('f169');
  if (portada) document.documentElement.classList.add('portada');
  // ?limpio=1: la escena sin subtítulos ni barra de progreso, pero animada (los tableros de la mesa de archivo vertical)
  if (q.get('limpio') === '1') document.documentElement.classList.add('limpio');

  const clamp = (x) => Math.max(0, Math.min(1, x));
  // DURACIONES (s) de todo lo que entra y sale en las capas comunes, en un solo lugar (2026-11-10; guías de movimiento de
  // los sistemas de diseño: lo chico rápido, lo grande más lento, la salida más corta que la entrada). Las capas de este
  // módulo (chips, persona, pregunta, «Sígueme», cuadritos, margen) las usan; una página nueva usa V.D en vez de números.
  // Cambiar un valor cambia el dibujo: regraba con `armar --todo` / sin --solo.
  const D = { pop: 0.14, rapida: 0.25, entra: 0.3, sale: 0.25, cambio: 0.4, trazo: 0.7, foco: 2.6 };
  const eo = (x) => 1 - Math.pow(1 - clamp(x), 3);                                  // ease-out cúbica
  const prog = (t, a, b) => (t >= b ? 1 : eo((t - a) / Math.max(0.001, b - a)));    // avance de a a b, con curva
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
  // palabra comparable: minúsculas, sin tildes ni puntuación
  const normal = (w) => (w || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
  // palabras vacías: un trozo de subtítulo no termina en ellas y no cuentan al comparar con la pantalla
  const VACIAS = new Set(['a', 'al', 'con', 'de', 'del', 'e', 'el', 'en', 'es', 'la', 'las', 'lo', 'los', 'o', 'para', 'por', 'que', 'se', 'su', 'sus', 'u', 'un', 'una', 'y']);
  // subtítulos en trozos de ≤ 26 caracteres (caben en la columna segura); corta también tras puntuación fuerte, y si el
  // corte por largo deja al final una palabra vacía («el», «de», «y»), esa pasa al trozo siguiente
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

  // CHIP o sello en pantalla («Ejemplo», «Parte 2 de 4», «#3 · Economía»): chip({texto, tono, desde, pos, id})
  // · tono: «ink» (crema con borde tenue, el de «Ejemplo»), «acento» (el acento del tema) o «tenue» (apagado)
  // · pos: «arriba» (a la derecha, bajo la barra de progreso y sobre la columna de iconos: x ≤ 1023, y ≥ 272) o «abajo» (a la izquierda, sobre los
  //   subtítulos: termina antes de --fin); varios chips en la misma posición se apilan
  // · desde: segundo de la escena en que entra (fundido de 0.25 s; antes no se ve ni lo mide V13); 0 = desde el cuadro 0
  // Va en un contenedor .vchips (sin fondo) y cada chip lleva borde: V13 (medirZona) lo mide como cualquier caja. Solo
  // colores por variables. Lo pinta V.cargar desde S.chip (y S.ejemplo); las páginas no hacen nada: lo mueve
  // V.seekProgreso, que todas llaman en su seek. → el elemento.
  const CHIPS = [];
  const TONOS = ['ink', 'acento', 'tenue'];
  function chip(o = {}) {
    if (o.id && document.getElementById(o.id)) return document.getElementById(o.id);
    const pos = o.pos === 'abajo' ? 'abajo' : 'arriba';
    let caja = document.querySelector('.vchips.' + pos);
    if (!caja) { caja = document.createElement('div'); caja.className = 'vchips ' + pos; document.body.appendChild(caja); }
    const el = document.createElement('div');
    if (o.id) el.id = o.id;
    el.className = 'vchip ' + (TONOS.includes(o.tono) ? o.tono : 'ink') + (o.sello ? ' sello' : '');
    if (o.sello) {   // el sello de una parte de serie (2026-12-06, SE22): «PARTE N DE M» grande y, desde la 2, por dónde empezar
      const b = document.createElement('b'); b.textContent = String(o.texto ?? ''); el.appendChild(b);
      if (o.nota) { const s = document.createElement('span'); s.innerHTML = String(o.nota).split('·').map((x) => x.trim().replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c])).join('<br>'); el.appendChild(s); }
    } else el.textContent = String(o.texto ?? '');
    caja.appendChild(el);
    const desde = Math.max(0, Number(o.desde) || 0), hasta = Number(o.hasta) > 0 ? Number(o.hasta) : null;
    CHIPS.push({ el, desde, hasta });
    if (desde > 0) el.style.opacity = '0';
    return el;
  }
  // un chip con `hasta` se apaga ahí y deja su lugar (display: none) al que entra después en la misma pila
  const seekChips = (t) => { for (const c of CHIPS) {
    if (c.hasta !== null) { const v = t < c.hasta; c.el.style.display = v ? '' : 'none'; if (!v) continue; }
    if (c.desde > 0) c.el.style.opacity = eo((t - c.desde) / D.rapida).toFixed(3); } };

  // escenas.json → { todo, S, trozos }: la paleta como variables CSS (--bg, --ink, --resalte-bg…) y la escena ?n=N
  // (o la que elija `buscar`)
  async function cargar(buscar) {
    const todo = await (await fetch('escenas.json')).json();
    for (const [k, v] of Object.entries(todo.colores)) document.documentElement.style.setProperty('--' + k.replace('_', '-'), v);
    const S = todo.escenas.find(buscar || ((e) => e.n === n));
    // Noche: el acto 2 de /historia (el nudo) baja el fondo a fondo_acto2; la escena lo hereda entera (cuerpo y velos)
    if (S && S.acto === 2 && todo.colores.fondo_acto2) document.documentElement.style.setProperty('--bg', todo.colores.fondo_acto2);
    // /explica: una escena con números de ejemplo (ilustrativos, calculados por scripts/explica.py) lleva el chip «Ejemplo»
    // fijo arriba a la derecha, fuera de la columna del golpe y dentro de la zona segura (S.ejemplo → chip)
    if (S && S.ejemplo) chip({ texto: 'Ejemplo', tono: 'ink', id: 'ejemplo' });
    // cualquier escena: el chip o sello que pongan los scripts en escenas.json (S.chip = {texto, tono, desde, pos})
    if (S && S.chip && S.chip.texto) chip(S.chip);
    for (const c of (S && S.chips) || []) if (c && c.texto) chip(c);   // varios (la parte de una serie: el sello y luego la etiqueta)
    if (S && S.seguir && !portada) pintarSeguir(S.seguir);
    if (S && S.pregunta && S.pregunta.texto && !portada) pintarPregunta(S.pregunta);
    ACTUAL = S;
    if (S && S.margen && F169 && !portada) await pintarMargen(S.margen);
    // 16:9 sin margen o con un margen de 1–2 personas: la última foto del video, borrosa y oscura, llena el fondo
    if (S && S.fondo && F169) {
      const f = document.createElement('div'); f.className = 'vfondo'; f.setAttribute('data-fuera-de-zona', ''); f.setAttribute('data-sin-salto', '');
      const img = new Image(); img.src = S.fondo; await img.decode().catch(() => { throw new Error('no carga el fondo ' + S.fondo); });
      f.appendChild(img); document.body.insertBefore(f, document.body.firstChild);
    }
    if (S && (S.personas || []).length && !(S.margen && F169)) {
      // A3: una tarjeta de persona nombrada mientras se ve el rótulo de acto entra cuando el rótulo se va (con su misma
      // duración); antes tapaba el año (La Línea P5 E10, 2026-11-07)
      const libre = S.R ? S.R.fin : 0;
      await pintarPersonas(S.personas.map((p) => p.start >= 0 && p.start < libre ? { ...p, start: libre, fin: p.fin + (libre - p.start) } : p));
    }
    return { todo, S, trozos: trocear(S.palabras) };
  }
  // el objeto DATA de tarjeta_N.html (el tuit_N.html del hilo)
  async function tarjeta(tuit) {
    const html = await (await fetch('tarjeta_' + tuit + '.html')).text();
    const m = html.match(/const DATA = (\{[\s\S]*?\n\});/);
    if (!m) throw new Error('tarjeta_' + tuit + '.html no tiene un bloque const DATA = {…};');
    return new Function('return ' + m[1])();
  }

  // golpe de arriba (S.arriba, palabras con start): se pinta, se achica hasta que golpe + barra terminen antes de
  // `limite` (y de página) y entra deslizándose desde la izquierda, cada palabra subiendo
  // la palabra del titular que va en el acento (una sola): la primera con cifra («220», «6», «Q126»); si no hay cifra, la
  // primera palabra de cantidad («menos», «más», «casi»…); si no hay ninguna, nada. → índice o -1. Un titular solo de
  // cifras y signos («26 → 46.1») va entero en el acento (todos: true)
  const CANTIDAD = new Set(['mas', 'menos', 'mayor', 'menor', 'doble', 'triple', 'mitad', 'casi', 'solo', 'ningun', 'ninguna',
    'ninguno', 'nadie', 'todos', 'todas', 'cero', 'record', 'maximo', 'minimo', 'nunca', 'siempre']);
  const acentoDe = (palabras) => {
    const ws = palabras.map((w) => String(w));
    if (!ws.some((w) => /\p{L}/u.test(w))) return { k: -1, todos: true };
    const k = ws.findIndex((w) => /\d/.test(w));
    return { k: k >= 0 ? k : ws.findIndex((w) => CANTIDAD.has(normal(w))), todos: false };
  };
  const pintarGolpe = (S) => {
    const a = acentoDe(S.arriba.map((w) => w.text));
    document.getElementById('golpe').innerHTML = S.arriba.map((w, i) => `<span${a.todos || i === a.k ? ' class="acento"' : ''}>${esc(w.text)}</span>`).join('');
  };
  const ajustarGolpe = (S, limite) => {
    const g = document.getElementById('golpe'), arriba = document.getElementById('arriba');
    for (let fs = 96; S.arriba.length && fs > 60 && arriba.offsetTop + arriba.offsetHeight > limite - 16; fs -= 6) g.style.fontSize = fs + 'px';
  };
  const seekGolpe = (t, S) => {
    const pg = eo((t - (S.arriba.length ? S.arriba[0].start : 0) + 0.15) / 0.4);
    document.getElementById('golpe').style.transform = `translateX(${(1 - pg) * -60}px)`;
    [...document.querySelectorAll('#golpe span')].forEach((s, i) => {
      const p = eo((t - S.arriba[i].start + 0.15) / 0.3); s.style.opacity = p; s.style.transform = `translateY(${(1 - p) * 16}px)`; });
  };

  // barra de progreso: un tramo por grupo, de largo proporcional a su duración. /historia agrupa por acto (S.acto),
  // y /video va por escena. Una escena sin grupo toma el de la anterior (el cierre) o,
  // al principio, el de la siguiente (el gancho). Los grupos anteriores llenos, el actual avanza con el tiempo.
  let GRUPOS = null;
  const grupos = (todo) => {
    const es = todo.escenas, ks = es.map((e) => (e.acto != null ? 'a' + e.acto : null));
    if (!ks.some((x) => x !== null)) return es.map((e) => ({ ns: [e.n], durs: [e.dur || 1] }));
    for (let i = 0; i < ks.length; i++) if (ks[i] === null) ks[i] = i > 0 ? ks[i - 1] : ks.find((x) => x !== null);
    const out = [];
    ks.forEach((k, i) => { if (!out.length || out[out.length - 1].k !== k) out.push({ k, ns: [], durs: [] });
      out[out.length - 1].ns.push(es[i].n); out[out.length - 1].durs.push(es[i].dur || 1); });
    return out;
  };
  const pintarProgreso = (todo) => {
    GRUPOS = grupos(todo);
    document.getElementById('progreso').innerHTML = GRUPOS.map((g) => `<i style="flex:${g.durs.reduce((a, b) => a + b, 0).toFixed(2)}"><b></b></i>`).join('');
  };
  // saltos de cámara (S.saltos, video.py saltos_escena; V21): en cada salto, corte a un encuadre un poco más cerrado o
  // más abierto de todo el contenido de la escena (no la barra de arriba ni los subtítulos). Usa la propiedad `scale`
  // (aparte de `transform`) para no pisar las animaciones propias de cada página
  let ACTUAL = null;
  const ESCALAS_SALTO = [1, 0.92, 0.99, 0.915];   // cada salto cambia ≥ 7 % (dos encuadres que se alternan)   // hacia afuera: nunca sale de la zona segura (V13)
  const seekSaltos = (t) => {
    const sal = (ACTUAL && ACTUAL.saltos) || [];
    if (!sal.length) return;
    let i = 0;
    while (i < sal.length && t >= sal[i]) i++;
    const z = portada ? 1 : ESCALAS_SALTO[i % ESCALAS_SALTO.length];
    [...document.body.children].forEach((el) => {
      if (el.tagName === 'SCRIPT' || ['arriba', 'subs', 'progreso'].includes(el.id) || el.hasAttribute('data-sin-salto')) return;
      // la tarjeta (poco dibujo sobre el fondo) necesita un salto mayor para que se note el cambio de plano
      el.style.scale = String(el.id === 'ventana' ? 1 - 2.2 * (1 - z) : z);
    });
  };
  // tarjetas de persona (S.personas = [{foto, foco, nombre, cargo, start, fin, solo}]): el retrato se recorta del foco de la
  // cara (background-size/position con el tamaño real de la foto); la fila va bajo la barra de arriba
  const PERSONAS = [];
  async function pintarPersonas(P) {
    const arriba = document.getElementById('arriba');
    for (const p of P) {
      const el = document.createElement('div');
      el.className = 'persona' + (p.solo || !p.foto ? ' solo' : '') + (p.sujeto ? ' sujeto' : ''); el.setAttribute('data-sin-salto', '');
      el.innerHTML = `<div class="circulo"></div><div><div class="nom">${esc(p.nombre)}</div>${p.cargo ? `<div class="car">${esc(p.cargo)}</div>` : ''}</div>`;
      document.body.appendChild(el);
      if (p.foto && !p.solo) {
        const img = new Image(); img.src = p.foto;
        await img.decode().catch(() => { throw new Error('no carga el retrato ' + p.foto); });
        const c = el.querySelector('.circulo'), D = c.offsetWidth || 128, f = p.foco || { x: 0.35, y: 0.2, w: 0.3, h: 0.3 };
        const k = (0.62 * D) / Math.max(1, f.h * img.naturalHeight), cx = (f.x + f.w / 2) * img.naturalWidth * k, cy = (f.y + f.h / 2) * img.naturalHeight * k;
        c.style.backgroundImage = `url("${p.foto}")`;
        c.style.backgroundSize = `${(img.naturalWidth * k).toFixed(1)}px ${(img.naturalHeight * k).toFixed(1)}px`;
        c.style.backgroundPosition = `${(D / 2 - cx).toFixed(1)}px ${(D / 2 - cy + 0.06 * D).toFixed(1)}px`;
      }
      PERSONAS.push({ el, p });
    }
    const y0 = arriba ? arriba.offsetTop + arriba.offsetHeight + 36 : 380;
    PERSONAS.forEach(({ el }) => { el.style.top = (F169 ? 60 : Math.max(F45 ? 230 : 360, y0)) + 'px'; });
  }
  const seekPersonas = (t) => {
    for (const { el, p } of PERSONAS) {
      const v = portada ? 0 : Math.min(eo((t - p.start) / D.entra), 1 - eo((t - p.fin) / D.sale));
      el.style.opacity = Math.max(0, v).toFixed(3);
      el.style.transform = `translateX(${((1 - Math.max(0, Math.min(1, v))) * -40).toFixed(1)}px)`;
    }
  };
  // CUADRITOS (el tablero de investigación): cada persona en un cuadrito tipo foto de expediente (retrato recortado al
  // foco de su cara, apellido debajo), apenas girado. Sin tachas ni marcas: se ILUMINA a quien la voz nombra (p.activo =
  // [t…]) y el resto queda atenuado; quien aparece por primera vez entra a su segundo (p.start > 0). Con `hilos`
  // ([[i, j, t]], aristas de hechos verificados, las de la escena `red`) se tiende un hilo en el acento entre dos
  // cuadritos. Lo usan el margen del 16:9 (V.margen) y el rótulo de capítulo del video largo (historia.html).
  // cuadritos(caja, personas, {hilos, lado}) → pinta; seekCuadritos(t) → mueve (lo llama seekProgreso)
  const CUADROS = [];
  let HILOS = null;
  const recortarCara = async (c, p, D, alto) => {
    const img = new Image(); img.src = p.foto;
    await img.decode().catch(() => { throw new Error('no carga el retrato ' + p.foto); });
    const f = p.foco || { x: 0.35, y: 0.2, w: 0.3, h: 0.3 };
    const k = (alto * D) / Math.max(1, f.h * img.naturalHeight), cx = (f.x + f.w / 2) * img.naturalWidth * k, cy = (f.y + f.h / 2) * img.naturalHeight * k;
    c.style.backgroundImage = `url("${p.foto}")`;
    c.style.backgroundSize = `${(img.naturalWidth * k).toFixed(1)}px ${(img.naturalHeight * k).toFixed(1)}px`;
    c.style.backgroundPosition = `${(D / 2 - cx).toFixed(1)}px ${(D / 2 - cy + 0.06 * D).toFixed(1)}px`;
  };
  const iniciales = (nom) => String(nom || '').split(/\s+/).filter((w) => /^\p{Lu}/u.test(w)).slice(0, 2).map((w) => w[0]).join('');
  async function cuadritos(caja, P, o = {}) {
    caja.classList.add('vcuadros');
    await document.fonts.ready;
    const base = CUADROS.length;
    for (const [i, p] of P.entries()) {
      const el = document.createElement('div');
      el.className = 'vcuadro'; el.style.setProperty('--giro', (((i * 37) % 7) - 3) * 0.7 + 'deg');
      el.innerHTML = `<div class="ft">${p.foto ? '' : `<b>${esc(iniciales(p.nombre))}</b>`}</div><div class="nm">${esc(p.corto || p.nombre)}</div>`;
      caja.appendChild(el);
      if (p.foto) await recortarCara(el.querySelector('.ft'), p, el.querySelector('.ft').offsetWidth || 150, 0.58);
      // el apellido cabe entero en su cuadrito (V13 marca el texto recortado): se achica hasta caber
      const nm = el.querySelector('.nm'), rg = document.createRange(); rg.selectNodeContents(nm);
      const sobra = () => rg.getBoundingClientRect().width > nm.getBoundingClientRect().width - 14;   // 14 px de aire: el cuadrito va girado
      for (let fs = parseFloat(getComputedStyle(nm).fontSize); fs > 10 && sobra(); fs -= 1) nm.style.fontSize = fs + 'px';
      CUADROS.push({ el, p });
    }
    if ((o.hilos || []).length) {
      const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), b = caja.getBoundingClientRect();
      svg.setAttribute('class', 'vhilos'); svg.setAttribute('width', b.width); svg.setAttribute('height', b.height);
      svg.setAttribute('data-fuera-de-zona', '');   // su caja es la del tablero; lo que dibuja queda entre los cuadritos
      const centro = (k) => { const r = CUADROS[base + k].el.querySelector('.ft').getBoundingClientRect(); return [r.left + 14 - b.left, r.top + 12 - b.top]; };   // el alfiler, en la esquina: el hilo no cruza la cara
      HILOS = [];
      for (const [i, j, t0] of o.hilos) {
        if (!CUADROS[base + i] || !CUADROS[base + j]) continue;
        const [x1, y1] = centro(i), [x2, y2] = centro(j), ln = document.createElementNS(NS, 'path');
        // el hilo cuelga un poco (una curva), como el de un tablero de corcho
        ln.setAttribute('d', `M${x1.toFixed(1)},${y1.toFixed(1)} Q${((x1 + x2) / 2).toFixed(1)},${(Math.max(y1, y2) + 22).toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`);
        svg.appendChild(ln);
        const L = ln.getTotalLength(); ln.style.strokeDasharray = L; ln.style.strokeDashoffset = L;
        HILOS.push({ ln, L, t0: Number(t0) || 0 });
        for (const [x, y] of [[x1, y1], [x2, y2]]) { const c = document.createElementNS(NS, 'circle');
          c.setAttribute('cx', x.toFixed(1)); c.setAttribute('cy', y.toFixed(1)); c.setAttribute('r', 7); svg.appendChild(c); HILOS.push({ pin: c, t0: Number(t0) || 0 }); }
      }
      caja.appendChild(svg);
    }
  }
  let QUIEN = null, MARGEN = null;
  const seekCuadritos = (t) => {
    let dicho = null;
    for (const { el, p } of CUADROS) {
      const entra = portada || !(p.start > 0) ? 1 : eo((t - p.start) / D.cambio);
      const act = (p.activo || []).reduce((m, a) => (t >= a - 0.1 && (m === null || a > m) ? a : m), null);
      const luz = portada ? (p.nuevo || (p.activo || []).length ? 1 : 0) : Math.max(p.nuevo ? eo((t - (p.start || 0)) / D.cambio) : 0, act !== null ? 1 - 0.75 * clamp((t - act - D.foco) / 0.6) : 0);
      el.style.opacity = (entra * (0.42 + 0.58 * luz)).toFixed(3);
      el.classList.toggle('on', luz > 0.5);
      const pop = act !== null ? Math.sin(Math.PI * clamp((t - act) / 0.4)) : 0;
      el.style.transform = `rotate(var(--giro)) scale(${((0.8 + 0.2 * entra) * (1 + 0.07 * pop)).toFixed(4)})`;
      if (act !== null && t < act + 3.2 && (!dicho || act > dicho.act)) dicho = { act, p };
    }
    if (MARGEN && MARGEN.libre > 0) MARGEN.el.style.opacity = eo((t - MARGEN.libre) / D.cambio).toFixed(3);
    for (const h of HILOS || []) {
      const k = portada ? 1 : eo((t - h.t0) / D.trazo);
      // sin avance el hilo no se pinta (con la punta redonda, un trazo de largo 0 dejaba un punto suelto)
      if (h.ln) { h.ln.style.strokeDashoffset = (h.L * (1 - k)).toFixed(1); h.ln.style.opacity = k > 0.01 ? '1' : '0'; } else h.pin.style.opacity = k.toFixed(3);
    }
    if (QUIEN) { const x = dicho ? dicho.p : null;
      if (x && QUIEN.dataset.k !== x.nombre) { QUIEN.dataset.k = x.nombre; QUIEN.innerHTML = `<b>${esc(x.nombre)}</b>${x.cargo ? `<span>${esc(x.cargo)}</span>` : ''}`; }
      QUIEN.style.opacity = x ? Math.min(eo((t - dicho.act) / D.entra), 1 - clamp((t - dicho.act - D.foco - 0.3) / D.sale)).toFixed(3) : '0'; }
  };
  // MARGEN DE EXPEDIENTE (solo 16:9, S.margen; scripts/youtube.py margenes): las escenas que en horizontal dejaban
  // media pantalla vacía (cita, golpe, tarjeta, explica) corren su contenido a la izquierda (html.conmargen, reglas en
  // cada página) y a la derecha va el expediente del video: capítulo y título, los cuadritos de las personas ya
  // nombradas (se ilumina la que la voz dice, con su nombre y su cargo debajo) y la línea de capítulos. Todo lo que
  // cambia ahí cambia con la voz: la cámara sigue quieta.
  async function pintarMargen(M) {
    document.documentElement.classList.add('conmargen');
    const el = document.createElement('div'); el.className = 'vmargen'; el.setAttribute('data-sin-salto', '');
    const c = M.capitulo || {};
    el.innerHTML = `<div class="cab">${c.numero ? `<span>Capítulo ${c.numero} de ${c.total}</span>` : ''}<b>${esc(c.titulo || '')}</b></div>`
      + '<div class="grid"></div><div class="quien"></div>'
      + (c.total > 1 ? `<div class="riel"><i class="linea"></i>${Array.from({ length: c.total }, (_, i) =>
        `<i class="punto${i < c.numero - 1 ? ' ya' : i === c.numero - 1 ? ' hoy' : ''}" style="left:${(100 * i / (c.total - 1)).toFixed(2)}%"></i>`).join('')}</div>` : '');
    document.body.appendChild(el);
    QUIEN = el.querySelector('.quien');
    // A3: mientras se ve el rótulo de acto, el margen espera (entra cuando el rótulo se va)
    MARGEN = { el, libre: ACTUAL && ACTUAL.R ? ACTUAL.R.fin : 0 };
    if (MARGEN.libre > 0) el.style.opacity = '0';
    await cuadritos(el.querySelector('.grid'), M.personas || []);
  }
  // LA PREGUNTA DEL VIDEO (P6, S.pregunta = {texto, desde, dur, pagada}; video.py marcar_pregunta): la recompensa de
  // verlo, en pantalla y no en la voz. Entra cuando la voz dice la promesa, se queda unos segundos y se va; vuelve en la
  // bisagra y en la escena que la paga, ahí con su check. Va en la pila de chips de arriba a la derecha.
  let PREGUNTA = null;
  const pintarPregunta = (o) => {
    let caja = document.querySelector('.vchips.arriba');
    if (!caja) { caja = document.createElement('div'); caja.className = 'vchips arriba'; document.body.appendChild(caja); }
    const el = document.createElement('div');
    el.className = 'vpregunta' + (o.pagada ? ' pagada' : '');
    el.innerHTML = `<svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg><span>${esc(o.texto)}</span>`;
    el.style.opacity = '0';
    caja.appendChild(el);
    PREGUNTA = { el, o };
  };
  // lo que la pregunta no puede tapar: los textos visibles (hojas con texto) y las cajas con dibujo (mini-mapa, «Sígueme»)
  const OBSTACULOS = '#minimapa, .vseguir, .vpersona';
  const visible = (e) => (e.checkVisibility ? e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) : e.offsetParent !== null)
    && parseFloat(getComputedStyle(e).opacity) > 0.05;
  const esquivar = (el) => {
    const r = el.getBoundingClientRect(), caja = el.parentElement;
    const rects = [...document.querySelectorAll(OBSTACULOS)].concat([...document.body.querySelectorAll('div, span, b, p, h1, h2, h3, i, em, strong')]
      .filter((e) => !e.childElementCount && (e.textContent || '').trim()))
      .filter((e) => !caja.contains(e) && visible(e)).map((e) => e.getBoundingClientRect())
      .filter((q) => q.width >= 2 && q.height >= 2 && q.height <= 700);
    let dy = 0;
    for (let pasada = 0; pasada < 4; pasada++) {   // al bajar puede caer sobre otro: repite hasta que no choque
      const antes = dy;
      for (const q of rects)
        if (q.left < r.right && q.right > r.left && q.top < r.bottom + dy && q.bottom > r.top + dy) dy = Math.max(dy, q.bottom + 12 - r.top);
      if (dy === antes) break;
    }
    return dy;
  };
  const seekPregunta = (t) => {
    if (!PREGUNTA) return;
    const { el, o } = PREGUNTA, x = t - o.desde;
    const v = portada ? 0 : Math.min(eo(x / D.entra), 1 - eo((x - o.dur) / D.sale));
    el.style.opacity = Math.max(0, v).toFixed(3);
    const tx = `translateX(${((1 - eo(x / D.entra)) * 40).toFixed(1)}px)`;
    el.style.transform = tx;
    // no tapa nada: si choca con un texto visible de la escena (el chip y el lugar de la foto, el mini-mapa, el
    // «Sígueme»…), baja hasta quedar debajo del más bajo (terremoto P1: tapaba «…CHIMALTENANGO» y el mapa de Izabal)
    if (v > 0.01) { const dy = esquivar(el); if (dy) el.style.transform = `${tx} translateY(${dy.toFixed(0)}px)`; }
    if (o.pagada) { const k = eo((x - 0.9) / 0.35); el.classList.toggle('ya', k > 0.5);
      el.querySelector('svg').style.transform = `scale(${(k <= 0 ? 0 : 1 + 0.4 * Math.sin(Math.PI * k) * (1 - k)).toFixed(3)})`; }
  };
  // «SÍGUEME» A MITAD DEL VIDEO (S.seguir = {desde}; lo marca video.py marcar_seguir en la escena que contiene el 50 %):
  // sin cortar la escena, arriba a la derecha entra el botón «Sígueme» (sin cuenta), el cursor lo toca, pasa a
  // «Siguiendo» con su check, la campana suena con su punto, y se va (≈ 3.3 s). El mismo gesto que el cierre
  // (video/cierre.html), en chico. Lo pinta V.cargar y lo mueve V.seekProgreso: las páginas no hacen nada. Gate V25.
  let SEGUIR = null;
  const SEGUIR_T = { clic: 0.9, campana: 1.4, sale: 3.0, fin: 3.3 };
  const pintarSeguir = (o) => {
    const el = document.createElement('div');
    el.className = 'vseguir' + (window.parent !== window ? ' enmarco' : ''); el.setAttribute('data-sin-salto', '');
    el.innerHTML = '<div class="bt"><span class="lbl">Sígueme</span><span class="ya"><svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>Siguiendo</span><span class="onda"></span></div>'
      + '<div class="cam"><svg viewBox="0 0 24 24"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg><span class="punto"></span></div>'
      + '<div class="cur"><svg viewBox="0 0 24 24"><path d="M10 9.5V4a2 2 0 0 0-4 0v10l-1.6-1.6a2 2 0 0 0-2.83 2.82l3.6 3.6C6.66 20.3 8.4 22 11.2 22H14a8 8 0 0 0 8-8v-3a2 2 0 0 0-4 0v-1a2 2 0 0 0-4 0V9a2 2 0 0 0-4 0z"/></svg></div>';
    el.style.opacity = '0';
    document.body.appendChild(el);
    SEGUIR = { el, desde: Math.max(0, Number(o.desde) || 0) };
  };
  const bumpS = (x, d) => (x < 0 || x > d ? 0 : Math.sin(Math.PI * x / d));
  const seekSeguir = (t) => {
    if (!SEGUIR) return;
    const x = t - SEGUIR.desde, T = SEGUIR_T, el = SEGUIR.el, q1 = (c) => el.querySelector(c);
    const v = Math.min(eo(x / D.entra), 1 - eo((x - T.sale) / (T.fin - T.sale)));
    el.style.opacity = Math.max(0, v).toFixed(3);
    el.style.transform = `translateX(${((1 - Math.max(0, Math.min(1, eo(x / D.entra)))) * 50).toFixed(1)}px)`;
    const bt = q1('.bt'), hecho = eo((x - T.clic - 0.15) / 0.3);
    bt.style.transform = `scale(${(1 - 0.06 * bumpS(x - T.clic, 0.14)).toFixed(4)})`;
    bt.style.background = `color-mix(in srgb, var(--acento, var(--a1)) ${(100 * (1 - hecho)).toFixed(1)}%, var(--bg))`;
    q1('.lbl').style.opacity = (1 - hecho).toFixed(3); q1('.ya').style.opacity = hecho.toFixed(3);
    const o = clamp((x - T.clic) / 0.45), onda = q1('.onda');
    onda.style.opacity = (o > 0 && o < 1 ? 0.35 * (1 - o) : 0).toFixed(3); onda.style.transform = `scale(${(0.2 + 4.2 * o).toFixed(3)})`;
    const pp = clamp((x - T.campana) / 0.35), xc = x - T.campana;
    q1('.punto').style.transform = `scale(${(pp <= 0 ? 0 : pp < 1 ? 1 + 0.35 * Math.sin(Math.PI * pp) * (1 - pp) : 1).toFixed(3)})`;
    q1('.cam').style.transform = `rotate(${(xc >= 0 && xc < 0.9 ? 14 * Math.exp(-3.2 * xc) * Math.sin(2 * Math.PI * xc / 0.3) : 0).toFixed(2)}deg)`;
    // el cursor sube desde abajo, toca el botón y se va
    const cur = q1('.cur'), va = eo((x - 0.35) / (T.clic - 0.35)), sale = clamp((x - T.clic - 0.3) / 0.3);
    cur.style.opacity = (clamp((x - 0.35) / 0.15) * (1 - sale)).toFixed(3);
    cur.style.transform = `translate(${(18 * (1 - va)).toFixed(1)}px, ${(84 * (1 - va)).toFixed(1)}px) scale(${(1 - 0.12 * bumpS(x - T.clic, 0.14)).toFixed(3)})`;
  };
  const seekProgreso = (t, k, dur) => {
    seekChips(t);
    seekSeguir(t);
    seekPregunta(t);
    seekCuadritos(t);   // los chips (V.chip) entran a su segundo: todas las páginas llaman seekProgreso en su seek
    seekSaltos(t);
    seekPersonas(t);
    const gi = GRUPOS.findIndex((g) => g.ns.includes(k)), g = GRUPOS[gi] || { ns: [k], durs: [dur] };
    const j = g.ns.indexOf(k), antes = g.durs.slice(0, j).reduce((a, b) => a + b, 0), total = g.durs.reduce((a, b) => a + b, 0);
    const avance = clamp((antes + Math.max(0, Math.min(t, dur)) * (g.durs[j] || dur) / Math.max(0.001, dur)) / Math.max(0.001, total));
    [...document.querySelectorAll('#progreso b')].forEach((b, i) => { b.style.width = (i < gi ? 100 : i === gi ? 100 * avance : 0) + '%'; });
  };

  // subtítulos: el trozo que suena (se oculta tras la voz, o cuando `ocultar(trozo, t)` lo pide); la palabra que se
  // dice resaltada, las ya dichas normales, las que vienen apagadas. Con S.sigue (la escena siguiente continúa la
  // misma secuencia de voz, /historia) el último trozo se queda hasta el final del clip: subtítulos continuos
  // una sola palabra resaltada a la vez: la última que empezó (la cola de 0.08 s de la anterior no la duplica)
  const palabras = (ps, t) => {
    let k = -1; ps.forEach((p, i) => { if (t >= p.start && t < p.end + 0.08) k = i; });
    return ps.map((p, i) => `<span class="${i === k ? 'ahora' : t >= p.start ? '' : 'no'}${p.num ? ' cifra' : ''}">${esc(p.text)}</span>`).join(' ');
  };
  // sin subtítulo doble: si ≥ 60 % de las palabras con contenido del trozo ya se leen en pantalla (texto visible fuera de
  // #subs y #progreso: la cita, el golpe, el titular, la frase final), el trozo no se muestra
  const enPantalla = () => {
    const s = new Set(), w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let nd = w.nextNode(); nd; nd = w.nextNode()) {
      const el = nd.parentElement;
      if (!el || el.closest('#subs, #progreso, script, style') || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      for (const x of nd.textContent.split(/\s+/)) { const k = normal(x); if (k) s.add(k); }
    }
    return s;
  };
  const doble = (ps) => {
    const ks = ps.map((p) => normal(p.text)).filter((k) => k && !VACIAS.has(k));
    if (ks.length < 2) return false;
    const vis = enPantalla();
    return ks.filter((k) => vis.has(k)).length / ks.length >= 0.6;
  };
  const finSubs = (S) => S.fin_voz + (S.sigue ? 1e9 : 0.4);
  const subtitulos = (t, S, trozos, o = {}) => {
    const k = trozos.findIndex((c, j) => t >= c[0].start - 0.05 && t < ((trozos[j + 1] || [{ start: 1e9 }])[0].start - 0.05));
    const tr = trozos[k];
    const oculto = !tr || t > finSubs(S) || (o.ocultar && o.ocultar(tr, t)) || doble(tr);
    document.getElementById('subs').innerHTML = oculto ? '' : palabras(tr, t);
  };
  // variante del cierre: una ventana de 5 palabras alrededor de la que suena
  const subtitulosVentana = (t, S) => {
    const ini = S.palabras.findIndex((p) => t < p.end + 0.08);
    const k = ini < 0 ? S.palabras.length - 1 : ini;
    const ventana = S.palabras.slice(Math.max(0, k - 2), k + 3);
    document.getElementById('subs').innerHTML = t > finSubs(S) || doble(ventana) ? '' : palabras(ventana, t);
  };

  // RÓTULO DE ACTO (S.R, lo escribe scripts/historia.py en la primera escena de cada acto): un velo a sangre sobre la
  // escena (data-fuera-de-zona: V13 no lo mide) y una columna con el año grande (cuenta de `desde` a `hasta` entre
  // cuenta[0] y cuenta[1] si los dos son años de 4 cifras; si no, `hasta` tal cual), el título palabra a palabra en
  // sus `start`, el lugar y el riel (un punto por acto; el del acto se enciende al terminar la cuenta). El número de
  // acto NO se escribe: «Acto 2 de 3» es vocabulario del guion, no del espectador; numero/total solo mueven el riel.
  // Está desde el cuadro 0 y se desvanece 0.4 s antes de S.R.fin; los subtítulos siguen debajo (#subs va después en el
  // DOM). Las páginas lo pintan en __listo (pintarActo, tras sus propias medidas) y lo mueven en seek (seekActo);
  // desfase(S) es cuánto retrasan sus entradas fijas (chip, foto, caja) para que ocurran después del rótulo: las que
  // dependen de tiempos de la voz ya llegan desplazadas de python. Sin S.R las tres no hacen nada.
  const desfase = (S) => (S && S.R ? S.R.fin - 0.3 : 0);
  const esAnio4 = (x) => /^\d{4}$/.test(String(x ?? ''));
  async function pintarActo(S) {
    if (!S || !S.R || document.getElementById('acto')) return;
    const R = S.R, subs = document.getElementById('subs'), total = Math.max(1, R.total | 0);
    const el = document.createElement('div'); el.id = 'acto';
    el.innerHTML = '<div class="velo" data-fuera-de-zona></div><div class="col">' +
      `<div class="anio">${esc(R.hasta)}</div>` +
      `<div class="titulo">${(R.titulo || []).map((w) => `<span>${esc(w.text)}</span>`).join('')}</div>` +
      `<div class="lugar">${esc(R.lugar || '')}</div>` +
      '<div class="riel"><div class="linea"></div><div class="lleno"></div>' +
      Array.from({ length: total }, (_, k) => `<div class="punto" style="left:${total > 1 ? (100 * k / (total - 1)).toFixed(2) : 0}%"></div>`).join('') +
      '</div></div>';
    (subs ? subs.parentNode : document.body).insertBefore(el, subs);
    // las fuentes del rótulo pueden no estar cargadas aún (la página quizá no las usa): se piden antes de medir
    await Promise.all(['extra-condensed 900 230px Archivo', "600 24px 'JetBrains Mono'", '800 66px Archivo'].map((f) => document.fonts.load(f)));
    await document.fonts.ready;
    // el año grande: desde 230 px (180 en 4:5) hacia abajo hasta que quepa en la columna («Los sesenta» cabe)
    const a = el.querySelector('.anio'), col = el.querySelector('.col').clientWidth;
    for (let fs = F45 ? 180 : 230; fs > 90 && a.scrollWidth > col; fs -= 10) a.style.fontSize = fs + 'px';
  }
  const seekActo = (t, S) => {
    const el = document.getElementById('acto');
    if (!S || !S.R || !el) return;
    const R = S.R, [c0, c1] = R.cuenta || [0, 0], titulo = R.titulo || [];
    const op = eo((t + 0.1) / 0.3) * (1 - eo((t - (R.fin - 0.4)) / 0.4));
    el.style.opacity = op.toFixed(3); el.style.visibility = op > 0.001 ? '' : 'hidden';
    // el año cuenta desde el del acto anterior hasta el suyo (si los dos son años); entra creciendo y late al llegar
    const p = prog(t, c0, c1), a = el.querySelector('.anio');
    a.textContent = esAnio4(R.desde) && esAnio4(R.hasta) ? String(Math.round(+R.desde + (+R.hasta - +R.desde) * p)) : String(R.hasta);
    const ap = eo((t - c0 + 0.2) / 0.35);
    a.style.opacity = ap.toFixed(3);
    a.style.transform = `scale(${((0.92 + 0.08 * ap) * (1 + 0.04 * Math.sin(Math.PI * clamp((t - c1) / 0.5)))).toFixed(4)})`;
    [...el.querySelectorAll('.titulo span')].forEach((s, i) => {
      const w = eo((t - titulo[i].start + 0.15) / 0.3); s.style.opacity = w.toFixed(3); s.style.transform = `translateY(${((1 - w) * 26).toFixed(1)}px)`; });
    const lg = eo((t - (titulo.length ? titulo[titulo.length - 1].start : c1) - 0.2) / 0.4);
    el.querySelector('.lugar').style.opacity = (0.7 * lg).toFixed(3);
    // el riel: los actos anteriores llenos, el actual se enciende al terminar la cuenta
    const total = Math.max(1, R.total | 0), k = R.numero - 1, frac = total > 1 ? 1 / (total - 1) : 0;
    el.querySelector('.riel .lleno').style.width = (total > 1 ? 100 * frac * (Math.max(0, k - 1) + (k > 0 ? p : 0)) : 0).toFixed(2) + '%';
    [...el.querySelectorAll('.riel .punto')].forEach((d, i) => {
      d.classList.toggle('ya', i < k); d.classList.toggle('hoy', i === k && t >= c1);
      d.style.transform = i === k ? `scale(${(1 + 0.35 * Math.sin(Math.PI * clamp((t - c1) / 0.5))).toFixed(3)})` : '';
    });
  };

  // A3 (2026-11-07, La Línea P4: el riel del rótulo cruzaba el contorno del medidor): mientras el rótulo de acto se ve
  // (opacidad ≥ 0.5), nada más de la página se dibuja sobre su columna. Cuenta lo que tiene tinta (texto propio, SVG,
  // imagen, canvas, caja con fondo o borde) con opacidad efectiva ≥ 0.06 y fuera de #acto, #subs, #progreso y lo
  // marcado data-fuera-de-zona (la foto a sangre bajo el velo sí puede verse). Devuelve [{que, caja}]; lo mide
  // video_grabar.js en los cuadros de V13.
  const medirActo = () => {
    const A = document.getElementById('acto');
    if (!A || parseFloat(getComputedStyle(A).opacity) < 0.5 || getComputedStyle(A).visibility === 'hidden') return [];
    const col = A.querySelector('.col').getBoundingClientRect(), out = [];
    const opac = (el) => { let o = 1; for (let x = el; x && x.nodeType === 1; x = x.parentElement) {
      const c = getComputedStyle(x); if (c.display === 'none' || c.visibility === 'hidden') return 0; o *= parseFloat(c.opacity); }
      return o; };
    const GRAF = /^(rect|path|line|circle|ellipse|polygon|polyline|text|img|canvas|image|video)$/i;
    for (const el of document.querySelectorAll('body *')) {
      if (el.closest('#acto, #subs, #progreso, [data-fuera-de-zona], script, style, defs, clipPath, mask')) continue;
      const c = getComputedStyle(el);
      const propio = [...el.childNodes].some((x) => x.nodeType === 3 && x.textContent.trim());
      const fondo = (() => { const m = c.backgroundColor.match(/[\d.]+/g); return (m && (m.length < 4 || +m[3] > 0.05)) ||
        parseFloat(c.borderTopWidth) + parseFloat(c.borderLeftWidth) > 0; })();
      if (!propio && !GRAF.test(el.tagName) && !fondo) continue;
      if (/^(rect|path|line|circle|ellipse|polygon|polyline)$/i.test(el.tagName) && c.fill === 'none' && c.stroke === 'none') continue;
      const b = el.getBoundingClientRect();
      if (b.width * b.height < 6 || b.right <= col.left || b.left >= col.right || b.bottom <= col.top || b.top >= col.bottom) continue;
      if (opac(el) < 0.06) continue;
      out.push({ que: (el.id ? '#' + el.id : el.tagName.toLowerCase() + (el.className && el.className.baseVal === undefined && el.className ? '.' + String(el.className).split(' ')[0] : '')) +
        (propio ? ' «' + el.textContent.trim().slice(0, 30) + '»' : ''), caja: [b.left, b.top, b.right, b.bottom].map(Math.round) });
    }
    return out;
  };

  // ZONA SEGURA (variables de comun.css): x en [corte, ancho − corte]; desde iconosY, x ≤ iconosX; y en [sup, fin], con
  // fin = top de #subs − 30 si la página tiene subtítulos. Las páginas que dimensionan en JS la leen con V.zona().
  const zona = () => {
    const cs = getComputedStyle(document.documentElement), px = (k) => parseFloat(cs.getPropertyValue(k)) || 0;
    const ancho = document.body.clientWidth, alto = document.body.clientHeight, subs = F169 ? null : document.getElementById('subs');   // 16:9: sin subtítulos
    const fin = window.__zonaFin || (subs ? Math.min(alto, subs.offsetTop - 30) : px('--fin'));   // __zonaFin: prueba del gate
    return { ancho, alto, izq: px('--izq'), der: ancho - px('--der'), corte: px('--corte'), sup: px('--sup'), fin,
      iconosX: px('--iconos-x'), iconosY: px('--iconos-y') };
  };
  // gate V13: lo visible (texto, SVG, imágenes y cajas con fondo o borde; también dentro de la tarjeta del iframe,
  // con su transform) fuera de la zona. Cuenta lo que se ve al menos a media opacidad (lo que entra o sale
  // deslizándose, más tenue, es movimiento). Fuera de la medición: subtítulos, barra de progreso, lo marcado con
  // data-fuera-de-zona (fondos a sangre, el velo del rótulo de acto; su columna de texto sí se mide) y la tarjeta
  // durante un foco (#ventana[data-foco]: solo la caja enfocada;
  // «mov» = la cámara pasa de un foco a otro). También falla el texto recortado (m013): un texto HTML o un <text> SVG
  // cuya caja se sale de la del ancestro más cercano con overflow hidden/clip (o del lienzo de su <svg>) queda dentro de
  // la zona, pero cortado. Devuelve [{que, caja: [x0, y0, x1, y1], regla}].
  const medirZona = () => {
    const Z = zona(), fallas = [], TOL = 2;
    const fuera = (el) => el.closest && el.closest('#subs, #progreso, [data-fuera-de-zona]');
    const visible = (el, win) => { let op = 1; for (let x = el; x && x.nodeType === 1; x = x.parentElement) {
      const c = win.getComputedStyle(x); if (c.display === 'none' || c.visibility === 'hidden') return false; op *= parseFloat(c.opacity); }
      return op >= 0.5; };
    const recorte = (el, win, r) => { for (let x = el.parentElement; x && r; x = x.parentElement) {
      const c = win.getComputedStyle(x); if (c.overflow === 'visible' && c.overflowX === 'visible' && c.overflowY === 'visible') continue;
      const b = x.getBoundingClientRect(); r = [Math.max(r[0], b.left), Math.max(r[1], b.top), Math.min(r[2], b.right), Math.min(r[3], b.bottom)];
      if (r[0] >= r[2] || r[1] >= r[3]) return null; }
      return r; };
    // texto recortado: el ancestro más cercano que recorta (overflow distinto de visible en algún eje; el <svg> recorta su
    // lienzo por defecto) y cuánto se sale el texto de él en ese eje → la regla o null. html y body no cuentan: lo que
    // sale de la página ya lo marca la zona
    const cortado = (el, win, b) => {
      for (let x = el; x && x.nodeType === 1; x = x.parentElement) {
        const tag = x.tagName.toLowerCase();
        if (tag === 'body' || tag === 'html') return null;
        const c = win.getComputedStyle(x), cx = c.overflowX !== 'visible', cy = c.overflowY !== 'visible';
        if (!cx && !cy) continue;
        const a = x.getBoundingClientRect();
        if (a.width < 1 || a.height < 1) return null;
        const sale = Math.max(cx ? Math.max(a.left - b[0], b[2] - a.right) : 0, cy ? Math.max(a.top - b[1], b[3] - a.bottom) : 0);
        return sale > TOL + 1 ? 'texto recortado por <' + tag + (x.id ? '#' + x.id : '') + '> (overflow ' + (cx ? c.overflowX : c.overflowY)
          + '; sale ' + Math.round(sale) + ' px)' : null;
      }
      return null;
    };
    // la caja de TINTA de un texto (no la de su fuente: la cifra pegada al borde de su <svg> deja fuera el hueco del
    // descendente sin cortar nada): las cajas de línea del rango ajustadas con measureText (canvas) en la fuente, el
    // espaciado y la caja del texto; arriba la primera línea, abajo la última y a los lados solo si es una y de ancho
    // normal (el canvas no casa bien la cara condensada de Archivo: sus métricas verticales son las mismas, las de ancho
    // no, y a los lados queda la caja de avance)
    const CTX = document.createElement('canvas').getContext('2d');
    const tinta = (nodo, win, rg, b) => {
      const el = nodo.parentElement, svg = el instanceof win.SVGGraphicsElement && typeof el.getBBox === 'function';
      // un texto SVG: su caja en unidades del usuario (getBBox) llevada a la pantalla con getScreenCTM (los rectángulos de
      // un rango dentro de un SVG no son fiables en Chromium: salen corridos cuando un ancestro HTML tiene transform)
      const ls = svg ? [] : [...rg.getClientRects()].filter((q) => q.width > 0 && q.height > 0);
      if (!svg && !ls.length) return b;
      const c = win.getComputedStyle(el);
      CTX.font = [c.fontStyle, c.fontWeight, c.fontSize, c.fontFamily].join(' ');
      CTX.letterSpacing = c.letterSpacing === 'normal' ? '0px' : c.letterSpacing;
      let txt = nodo.textContent.trim();
      if (c.textTransform === 'uppercase') txt = txt.toUpperCase(); else if (c.textTransform === 'lowercase') txt = txt.toLowerCase();
      const m = CTX.measureText(txt), alto = m.fontBoundingBoxAscent + m.fontBoundingBoxDescent, lados = parseFloat(c.fontStretch) === 100;
      if (!(alto > 0)) return b;
      if (svg) {
        const bx = el.getBBox(), M = el.getScreenCTM();
        if (!M || !(bx.height > 0)) return b;
        const k = bx.height / alto;
        const u = [bx.x - m.actualBoundingBoxLeft * k, bx.y + (m.fontBoundingBoxAscent - m.actualBoundingBoxAscent) * k,
          bx.x + m.actualBoundingBoxRight * k, bx.y + (m.fontBoundingBoxAscent + m.actualBoundingBoxDescent) * k];
        if (!lados || txt.length !== el.textContent.trim().length || el.querySelector('tspan')) { u[0] = bx.x; u[2] = bx.x + bx.width; }
        const P = [[u[0], u[1]], [u[2], u[1]], [u[0], u[3]], [u[2], u[3]]].map(([x, y]) => [M.a * x + M.c * y + M.e, M.b * x + M.d * y + M.f]);
        return [Math.min(...P.map((q) => q[0])), Math.min(...P.map((q) => q[1])), Math.max(...P.map((q) => q[0])), Math.max(...P.map((q) => q[1]))];
      }
      const k = ls[0].height / alto, u = ls[ls.length - 1];
      const r = [b[0], ls[0].top + (m.fontBoundingBoxAscent - m.actualBoundingBoxAscent) * k, b[2],
        u.top + (m.fontBoundingBoxAscent + m.actualBoundingBoxDescent) * k];
      if (ls.length === 1 && lados) { r[0] = ls[0].left - m.actualBoundingBoxLeft * k; r[2] = ls[0].left + m.actualBoundingBoxRight * k; }
      return r;
    };
    const conFondo = (c) => { const m = c.backgroundColor.match(/[\d.]+/g); return (m && (m.length < 4 || +m[3] > 0.05) && c.backgroundColor !== 'transparent')
      || parseFloat(c.borderTopWidth) + parseFloat(c.borderBottomWidth) + parseFloat(c.borderLeftWidth) + parseFloat(c.borderRightWidth) > 0; };
    const revisar = (que, r) => {
      const [x0, y0, x1, y1] = r;
      if ((x1 - x0) * (y1 - y0) < 6) return;
      const reglas = [];
      if (x0 < Z.corte - TOL || x1 > Z.ancho - Z.corte + TOL) reglas.push('sale del recorte lateral (' + Z.corte + ' px por lado)');
      if (y0 < Z.sup - TOL) reglas.push('entra en la barra de arriba (y < ' + Z.sup + ')');
      if (y1 > Z.fin + TOL) reglas.push('baja de y ' + Z.fin + ' (subtítulos y texto de la app)');
      if (y1 > Z.iconosY + TOL && x1 > Z.iconosX + TOL) reglas.push('entra en la columna de iconos (x > ' + Z.iconosX + ' desde y ' + Z.iconosY + ')');
      if (reglas.length) fallas.push({ que: que.slice(0, 40), caja: r.map((v) => Math.round(v)), regla: reglas.join('; ') });
    };
    // recorre un documento; `map` lleva las cajas del iframe a coordenadas de la página (translate + escala) y `clip`
    // es el recorte del iframe en la página
    const recorrer = (doc, win, map, clip) => {
      const corta = (r) => { r = map(r); if (!clip) return r; const q = [Math.max(r[0], clip[0]), Math.max(r[1], clip[1]), Math.min(r[2], clip[2]), Math.min(r[3], clip[3])];
        return q[0] < q[2] && q[1] < q[3] ? q : null; };
      const w = doc.createTreeWalker(doc.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
      for (let nodo = w.currentNode; nodo; nodo = w.nextNode()) {
        if (nodo.nodeType === 3) {
          if (!nodo.textContent.trim() || fuera(nodo.parentElement) || !visible(nodo.parentElement, win)) continue;
          const rg = doc.createRange(); rg.selectNodeContents(nodo); const b = rg.getBoundingClientRect();
          const bb = [b.left, b.top, b.right, b.bottom];
          let r = recorte(nodo, win, bb);   // el texto se recorta desde su propio padre
          if (r && (r = corta(r))) {
            revisar(nodo.textContent.trim(), r);
            // el SVG cuenta entero (abajo), salvo su texto: un <text> que se sale del lienzo o del recorte queda cortado
            if ((b.right - b.left) * (b.bottom - b.top) >= 6 && !nodo.parentElement.closest('[data-foco]:not([data-foco=""])')) {
              const ti = tinta(nodo, win, rg, bb), corte = cortado(nodo.parentElement, win, ti);
              if (corte) fallas.push({ que: nodo.textContent.trim().slice(0, 40), caja: map(ti).map((v) => Math.round(v)), regla: corte });
            }
          }
          continue;
        }
        const el = nodo, tag = el.tagName.toLowerCase();
        if (fuera(el)) continue;
        if (el.dataset && el.dataset.foco) { if (el.dataset.foco !== 'mov') revisar('foco de la tarjeta', JSON.parse(el.dataset.foco)); continue; }
        if (el.closest && el.closest('[data-foco]:not([data-foco=""])')) continue;   // durante un foco, lo demás sale de cuadro a propósito
        if (tag === 'iframe') {
          const d = el.contentDocument; if (!d || !d.body || !visible(el, win)) continue;
          const b = el.getBoundingClientRect(), k = b.width / (el.clientWidth || 1);
          const sub = (r) => map([b.left + r[0] * k, b.top + r[1] * k, b.left + r[2] * k, b.top + r[3] * k]);
          const cl = recorte(el, win, [b.left, b.top, b.right, b.bottom]);
          if (cl) recorrer(d, el.contentWindow, sub, map(cl));
          continue;
        }
        if (['script', 'style', 'defs', 'clippath', 'lineargradient', 'mask'].includes(tag)) continue;
        if (el.parentElement && el.parentElement.closest('svg')) continue;   // el SVG cuenta entero
        const hoja = tag === 'svg' || tag === 'img' || tag === 'canvas' || (!el.firstElementChild && conFondo(win.getComputedStyle(el)));
        if (!hoja || !visible(el, win)) continue;
        const b = el.getBoundingClientRect();
        let r = recorte(el, win, [b.left, b.top, b.right, b.bottom]);
        if (r && (r = corta(r))) revisar(tag === 'svg' ? 'svg' + (el.id ? '#' + el.id : '') : '<' + tag + (el.id ? '#' + el.id : '') + '>', r);
      }
    };
    recorrer(document, window, (r) => r, null);
    return fallas;
  };

  return { medirActo, n, F45, F169, portada, clamp, eo, prog, esc, normal, trocear, D, cargar, tarjeta, chip, seekChips, cuadritos, seekCuadritos, acentoDe, pintarGolpe, ajustarGolpe, seekGolpe,
    pintarProgreso, seekProgreso, subtitulos, subtitulosVentana, desfase, pintarActo, seekActo, zona, medirZona };
})();
