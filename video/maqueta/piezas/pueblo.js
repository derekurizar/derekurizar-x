// Pieza «pueblo» (ficha: pueblo.json; reglas: scripts/maqueta_tipos/pueblo.py): «Si Guatemala fuera un pueblo de 100»
// (/pueblo-100). `n` personas (o casas) en una cuadrícula sobre una plaza, mirando a la cámara. Lo que hacen lo dicen los
// eventos «gente» de esta pieza: el estado de cada una en `t` (dónde está, de qué color es su camisa, si está) se calcula
// recorriendo esos eventos DESDE CERO en cada cuadro (seek puro). El color va por flotas: una flota por tono, y cada
// persona se dibuja solo en la de su tono (en las demás, escala 0).
(function (MAQ) {
  const TONOS = ["acento", "crema", "gris", "tenue"];
  // con `personajes: true`: la ropa urbana genérica de la biblioteca (vecino y vecina dos veces: la mayoría adultos)
  const TIPOS_PJ = ["vecino_urbano", "vecina_urbana", "joven_urbano", "vecina_urbana", "vecino_urbano"];
  // la cubierta que el pueblo le pone a cada casa (adjuntos de la flota, en METROS y en los ejes del objeto casa: x adelante,
  // y arriba, z a su derecha; la casa es de 8 × 7 m con la teja de 7.6 × 8.6 m entre 3.0 y 5.4 m). Todo con `tinte`: el
  // color es el factor sobre el tono de la instancia (1 = el tono; menos, más oscuro).
  function cubierta(ctx) {
    const T = ctx.THREE, gris = (v) => new T.Color(v, v, v);
    const B = (l, h, w, x, y, z) => new T.BoxGeometry(l, h, w).translate(x, y + h / 2, z);
    const s = new T.Shape(); s.moveTo(-3.97, -0.05); s.lineTo(3.97, -0.05); s.lineTo(0, 2.49); s.lineTo(-3.97, -0.05);
    const techo = new T.ExtrudeGeometry(s, { depth: 8.84, bevelEnabled: false }).translate(0, 0, -4.42).rotateY(Math.PI / 2).translate(0, 3.0, 0);
    return [
      { geo: techo, color: gris(1.0), tinte: true },                                   // el techo entero, en el tono
      { geo: B(8.96, 0.2, 0.26, 0, 5.4, 0), color: gris(0.62), tinte: true },           // la cumbrera
      { geo: B(8.9, 0.14, 0.14, 0, 2.9, -3.98), color: gris(0.7), tinte: true },        // los aleros (la orilla del techo)
      { geo: B(8.9, 0.14, 0.14, 0, 2.9, 3.98), color: gris(0.7), tinte: true },
      { geo: B(8.08, 0.3, 7.08, 0, 0, 0), color: gris(0.68), tinte: true },             // el zócalo
      { geo: B(0.12, 2.0, 0.95, 4.0, 0, 0), color: gris(0.42), tinte: true },           // la puerta, al frente entre las ventanas
    ];
  }
  // b3 (2026-11-20): con casas, las que no están marcadas (gris, tenue) van en un NEUTRO: el mismo tono sin color (saturación
  // ≤ 4 %) y, si su luz queda cerca de la del acento, apartada de ella (más oscura si el acento es claro). Con el tono de antes
  // (el secundario mezclado con el suelo), en paletas como jade las casas sin marcar salían verde pálido, casi del acento, y
  // el «54 contra 46» se leía débil. Las personas siguen con sus camisas de siempre.
  function neutros(col) {
    const hA = {}, h = {};
    col.acento.getHSL(hA);
    const neutro = (c, lejos) => {
      const n = c.clone(); n.getHSL(h);
      let l = h.l;
      if (Math.abs(l - hA.l) < lejos) l = hA.l > 0.45 ? Math.max(0.05, hA.l - lejos) : Math.min(0.9, hA.l + lejos);
      n.setHSL(h.h, Math.min(h.s, 0.04), l);
      return n;
    };
    return Object.assign({}, col, { gris: neutro(col.gris, 0.24), tenue: neutro(col.tenue, 0.32) });
  }
  const metrosDe = (ctx, v) => ctx.metros(v);
  // m455: MAQ.PUEBLO = {piezas: {id: {estado(t) → [{x, y, tono, k, barrio, reparto, …}] (una entrada por casa o persona, en
  // el orden de su índice: dónde está, de qué tono es, cuánto está (k: 0 fuera, 1 en la plaza) y a qué grupo del reparto
  // vigente pertenece (`barrio`: 1…, null sin reparto; `reparto`: el número de ese reparto, 1…) en el segundo `t`), n,
  // capacidad, sep, objeto}}}. Es la MISMA cuenta con que la pieza se dibuja (seek puro: función de t): un evento que
  // corre sobre el pueblo (cocinas) la lee en vez de copiarla. Se llena al armar; el espejo en Python es
  // scripts/maqueta_tipos/pueblo.py (`_estado`, `_aplicar`, `estado_en`).
  MAQ.PUEBLO = { piezas: {} };
  MAQ.PIEZAS.pueblo = {
    orden: 40,
    armar(ctx, piezas) {
      const { malla, tonos, metros } = ctx;
      const col0 = { acento: tonos.acento, crema: tonos.secundario, gris: tonos.secundario.clone().lerp(tonos.suelo, 0.55), tenue: tonos.secundario.clone().lerp(tonos.suelo, 0.86) };
      return piezas.map((p, np) => {
        const col = p.objeto === "casa" ? neutros(col0) : col0;
        const s = p.sep, N = p.n, C = p.capacidad, ancho = (p.cols - 1) * s, fondo = (p.filas - 1) * s;
        const x0 = p.x - ancho / 2, y0 = p.y - fondo / 2;
        const base = (i) => [x0 + (i % p.cols) * s, y0 + Math.floor(i / p.cols) * s];
        // la plaza: una losa baja con juntas, del tamaño de lo que el pueblo puede ocupar (repartir y ordenar la ensanchan)
        if (p.plaza) {
          const acc = malla.nueva();
          malla.caja(acc, p.x, p.y + s * 0.6, ancho * 1.7 + 4 * s, fondo * 1.5 + 5 * s, 0, metros(0.12), 0, tonos.pavimento);
          malla.poner(acc, malla.material({ juntas: Math.max(1, s), textura: 0.5 }), 1);
        }
        const fl = {}, casas = p.objeto === "casa";
        // C3D22 (2026-12-13): con `personajes: true` (y personas) la gente es de la biblioteca design/personajes/: vecinos
        // de ropa urbana genérica (vecino_urbano, vecina_urbana, joven_urbano; rostro mínimo de la paleta), ninguno con
        // traje de pueblo ni oficio. El tipo de cada persona sale de un azar fijo por índice (el mismo en las cuatro flotas
        // de tono: cambia de camisa, no de persona); la camisa es el tinte de la instancia: en el acento y en crema, el
        // tono tal cual; en gris y tenue, el tono con un poco del color propio de esa persona (ropa variada que sigue
        // leyéndose «sin marcar»). Sin él (defecto false), los muñecos de siempre: los episodios entregados no cambian.
        const PJ = p.personajes === true && !casas && !!MAQ.GENTE;
        const MEZCLA = { gris: 0.3, tenue: 0.16 };
        const tipoPJ = (j) => TIPOS_PJ[Math.floor(ctx.hash(j, 17 + np) * TIPOS_PJ.length) % TIPOS_PJ.length];
        const colorPJ = (tn) => (j, vs) => (MEZCLA[tn] && vs && vs.length ? col[tn].clone().lerp(vs[Math.floor(ctx.hash(j, 23 + np) * vs.length) % vs.length], MEZCLA[tn]) : col[tn]);
        // con casas el tono pinta la casa entera, no solo las paredes (desde la cámara de la saga, 150–320 m, lo que se ve
        // es el techo: con la teja fija eran cien techos iguales). Se le pone encima a la casa un techo propio con `tinte`
        // (un poco más ancho y alto que su teja, así la cubre sin parpadear), su cumbrera, los aleros y la puerta, más
        // oscuros en el mismo tono para que se lea como casa y no como bloque.
        const adjuntos = casas ? cubierta(ctx) : undefined;
        // `vida` (2026-12-13): la pose de cada persona la decide el pueblo en cada cuadro (POSE[i], calculado de t en `en`)
        const VIDA = p.vida === true && !casas, POSE = VIDA ? new Array(C).fill(null) : null;
        const poseDe = VIDA ? (i) => POSE[i] : undefined;
        for (const tn of TONOS) fl[tn] = PJ ? MAQ.GENTE.flota(ctx, tipoPJ, C, { tamano: 1, orden: 6, semilla: np * 101 + 7, color: colorPJ(tn), luces: false, pose: poseDe })
          : ctx.flota(p.objeto, C, { tamano: 1, orden: 6, semilla: np * 101 + 7, color: () => col[tn], luces: false, adjuntos, pose: poseDe });
        // los montones de `filas`: diez columnas de monedas (una caja cada una) detrás de cada fila, de altura 1 escalada
        const evs = (ctx.M.eventos || []).filter((e) => e && e.tipo === "gente" && e.pieza === p.id);
        let montones = null;
        if (evs.some((e) => e.accion === "filas")) {
          montones = [];
          for (let d = 0; d < 10; d++) {
            const acc = malla.nueva(), g0 = ctx.suelo(0, 0);
            malla.caja(acc, 0, 0, s * 0.9, s * 0.9, 0, 1, 0, d === 9 ? tonos.acento : col.gris);
            const g = malla.geometria(acc); g.translate(0, -g0, 0);
            const m = new ctx.THREE.Mesh(g, malla.material({})); m.frustumCulled = false; m.renderOrder = 2; m.visible = false; ctx.scene.add(m);
            montones.push(m);
          }
        }
        // m445: el ARO de `tu` (en el suelo, alrededor de la persona señalada, en el acento): un anillo plano de 40 lados
        let aro = null;
        if (evs.some((e) => e.accion === "tu")) {
          const acc = malla.nueva(), R0 = 0.42 * s, R1 = 0.55 * s, NL = 40, c = tonos.acento;
          for (let j = 0; j <= NL; j++) { const a = j / NL * 2 * Math.PI;
            acc.pos.push(Math.cos(a) * R0, 0, -Math.sin(a) * R0, Math.cos(a) * R1, 0, -Math.sin(a) * R1);
            acc.col.push(c.r, c.g, c.b, c.r, c.g, c.b);
            if (j < NL) { const q = 2 * j; acc.idx.push(q, q + 1, q + 3, q, q + 3, q + 2); } }
          const mat = malla.material({ alfa: 0.95, desfase: 2 });
          aro = new ctx.THREE.Mesh(malla.geometria(acc), mat); aro.frustumCulled = false; aro.renderOrder = 3; aro.visible = false; ctx.scene.add(aro);
        }
        // el orden fijo en que se eligen las personas (un azar fijo por persona: las marcadas quedan regadas por el pueblo)
        const perm = Array.from({ length: N }, (_, i) => i).sort((a, b) => ctx.hash(a, 3 + np) - ctx.hash(b, 3 + np));
        const L = { p, s, N, C, x0, y0, ancho, fondo, base, fl, evs, perm, montones, casas, aro, PJ, np, VIDA, POSE };
        // m456: adjunto(i, partes, op) cuelga partes de la casa (o la persona) i con flota.adjunto: van con ella (su lugar, su
        // escala, su salto) y el núcleo les pone su sombra de contacto. Una por tono (la casa i vive en la flota de su tono).
        const adjunto = (i, partes, o) => { const hs = TONOS.map((tn) => fl[tn].adjunto(i, partes, o)); return { poner: (...a) => { for (const h of hs) h.poner(...a); } }; };
        MAQ.PUEBLO.piezas[p.id] = { estado: (t) => MAQ.PIEZAS.pueblo.estado(t, L, ctx).P, n: N, capacidad: C, sep: s, objeto: p.objeto, adjunto };
        return L;
      });
    },
    // el estado del pueblo en `t` (función pura de t): {P: [{x, y, tono, k, barrio, reparto, mov, marca, esc, hop}], alto, tu}
    estado(t, L, ctx) {
      const { clamp } = ctx, suave = (x) => ctx.suave(0, 1, x);
      {
        const { p, s, N, C, base, evs, perm } = L;
        // el estado de partida: los N en su lugar, sin marca
        const P = Array.from({ length: C }, (_, i) => { const b = i < N ? base(i) : [L.x0 - 8 * s, L.y0]; return { x: b[0], y: b[1], tono: "gris", k: i < N ? 1 : 0, mov: 0, marca: 0, esc: 1, hop: 0, barrio: null, reparto: null }; });
        let alto = null;     // los montones de filas
        let tu = 0;          // m445: cuánto se ve el aro de `tu` (0–1)
        let kRep = 0;        // m455: cuántos repartos (repartir u ordenar) van: el número del vigente
        for (const e of evs) {
          if (t < e.t) break;
          const u = clamp((t - e.t) / Math.max(0.05, e.dur));
          const presentes = P.map((q, i) => i).filter((i) => P[i].k > 0.5);
          // mueve a la persona i hacia (x, y) con su turno (j de m): llega escalonada; el tono cambia a mitad del paso
          // (m455: `barrio` = el grupo del reparto al que pasa, o null si lo pierde; cambia con el tono, a mitad del paso)
          const ir = (i, x, y, tono, j, m, k, barrio) => {
            const d = m > 1 ? 0.45 * j / (m - 1) : 0, uj = suave(clamp((u - d) / 0.55)), q = P[i];
            q.hop = 0;
            const dx = x - q.x, dy = y - q.y;
            q.mov = uj > 0 && uj < 1 && Math.hypot(dx, dy) > 0.05 ? Math.atan2(dy, dx) + 10 : 0;
            q.x += dx * uj; q.y += dy * uj;
            if (tono && uj > 0.3) q.tono = tono;
            if (barrio !== undefined && uj > 0.3) { q.barrio = barrio; q.reparto = barrio == null ? null : kRep; }
            if (k !== undefined) q.k += (k - q.k) * uj;
          };
          if (e.accion === "marcar" && p.separar) {
            // `separar` (usuario, 2026-12-13: «separemos los grupos en lugar de pintarlos de color: es difícil entender la
            // diferencia o la magnitud solo con el cambio de color»): los marcados caminan a su propio bloque a la izquierda
            // y los demás al suyo a la derecha, con una calle en medio. Los bloques tienen las mismas filas del pueblo, así
            // que el ANCHO de cada uno es su cantidad (66 contra 34 = 7 columnas contra 4). Con `dentro`, los nuevos
            // marcados forman un bloque aparte a la izquierda de los demás marcados (calle más angosta). La misma cuenta que
            // scripts/maqueta_tipos/pueblo.py (`bloques`).
            const cand = perm.filter((i) => P[i].k > 0.5 && (e.dentro ? P[i].marca === 1 : P[i].marca === 0)).slice(0, e.cuantos);
            const esCand = new Set(cand), m2 = e.dentro ? 2 : 1;
            const dest = MAQ.PIEZAS.pueblo.bloques(L, presentes, (i) => (esCand.has(i) ? m2 : P[i].marca));
            presentes.forEach((i) => { const d = dest[i], j = d.j;
              ir(i, d.x, d.y, esCand.has(i) ? e.tono : null, j % 20, 20);
              if (esCand.has(i) && !L.casas) { const dd = 0.45 * (j % 20) / 19; P[i].lleg = e.t + Math.max(0.05, e.dur) * (dd + 0.55); }
              if (u >= 1 && esCand.has(i)) P[i].marca = m2; });
          } else if (e.accion === "marcar") {
            const cand = perm.filter((i) => P[i].k > 0.5 && (e.dentro ? P[i].marca === 1 : P[i].marca === 0)).slice(0, e.cuantos);
            // el paso al frente: avanzan (media fila, o `paso`) con un salto corto, para que se lea como un paso y no como gente
            // regada entre las filas (crítica del primer video, 2026-11-20)
            // Con casas no hay paso ni salto por defecto (una casa no camina: con media separación se encimaban sobre la de
            // enfrente): solo cambia su tono, en ola. `paso_m` lo pide explícito, y 0 se respeta.
            cand.forEach((i, j) => { const paso = e.paso != null ? e.paso : (L.casas ? 0 : (e.dentro ? 0.35 * s : 0.5 * s)); ir(i, P[i].x, P[i].y - paso, e.tono, j, cand.length);
              const d = cand.length > 1 ? 0.45 * j / (cand.length - 1) : 0, uj = clamp((u - d) / 0.55);
              P[i].hop = !L.casas && uj > 0 && uj < 1 ? Math.sin(Math.PI * uj) * 0.45 : 0;
              // `lleg` (2026-12-13): el segundo en que termina su paso (lo usa `vida` para el ademán al llegar)
              if (!L.casas && paso !== 0) P[i].lleg = e.t + Math.max(0.05, e.dur) * (d + 0.55);
              if (u >= 1) P[i].marca = e.dentro ? 2 : 1; });
          } else if (e.accion === "repartir" || e.accion === "ordenar") {
            // destinos: repartir = barrios (bloques lado a lado con una calle entre ellos); ordenar = filas centradas, de
            // atrás (el primer grupo) hacia el frente (el último), como una pirámide
            const dest = [];
            kRep++;
            if (e.accion === "repartir") {
              const anchos = e.grupos.map(([n]) => Math.max(1, Math.ceil(Math.sqrt(n) * 0.85)));
              const total = anchos.reduce((a, b) => a + b, 0) + 1.2 * (anchos.length - 1);
              let cx = p.x - total * s / 2;
              e.grupos.forEach(([n, tono], g) => { const w = anchos[g], h = Math.ceil(n / w);
                for (let k = 0; k < n; k++) dest.push([cx + (k % w) * s, p.y - (h - 1) * s / 2 + Math.floor(k / w) * s, tono, g + 1]);
                cx += (w + 1.2) * s; });
            } else {
              const MAXF = 36, filas = [];
              e.grupos.forEach(([n, tono], g) => { for (let k = 0; k < n; k += MAXF) filas.push([Math.min(MAXF, n - k), tono, g + 1]); });
              filas.forEach(([n, tono, g], r) => { const y = p.y + ((filas.length - 1) / 2 - r) * s * 0.95;
                for (let k = 0; k < n; k++) dest.push([p.x + (k - (n - 1) / 2) * s * 0.62, y, tono, g]); });
            }
            const quien = presentes.slice().sort((a, b) => P[a].x - P[b].x || P[a].y - P[b].y);
            const orden = dest.map((d, k) => k).sort((a, b) => dest[a][0] - dest[b][0] || dest[a][1] - dest[b][1]);
            quien.forEach((i, j) => { const d = dest[orden[j]]; if (d) ir(i, d[0], d[1], d[2], j % 20, 20, undefined, d[3]); if (u >= 1) P[i].marca = 0; });
          } else if (e.accion === "salen") {
            const sal = perm.slice().reverse().filter((i) => P[i].k > 0.5).slice(0, Math.max(0, presentes.length - e.quedan));
            const sx = e.hacia === "oeste" ? -1 : 1, borde = p.x + sx * (L.ancho / 2 + 10 * s);
            sal.forEach((i, j) => { const yy = p.y - L.fondo / 2 - s + (j % 5) * 0.4 * s; ir(i, borde, yy, null, j, sal.length);
              const d = sal.length > 1 ? 0.45 * j / (sal.length - 1) : 0; if (clamp((u - d) / 0.55) >= 0.98) P[i].k = 0; });
          } else if (e.accion === "entran") {
            const sx = e.hacia === "oeste" ? 1 : -1;
            for (let j = 0; j < e.cuantos; j++) {
              const i = N + j, b = base(i), q = P[i];
              const d = e.cuantos > 1 ? 0.45 * j / (e.cuantos - 1) : 0;
              if (u > d && q.k === 0) { q.k = 1; q.x = p.x + sx * (L.ancho / 2 + 10 * s); q.y = b[1]; q.esc = e.escala; q.tono = e.tono; q.barrio = q.reparto = null; }
              ir(i, b[0], b[1], null, j, e.cuantos);
            }
          } else if (e.accion === "filas") {
            // diez columnas de diez (de oeste a este: del décimo que menos tiene al que más), y detrás su montón
            const quien = presentes.slice().sort((a, b) => P[a].x - P[b].x || P[a].y - P[b].y).slice(0, 100);
            quien.forEach((i, j) => { const d = Math.floor(j / 10), r = j % 10;
              ir(i, p.x + (d - 4.5) * 1.6 * s, p.y - L.fondo / 2 + r * s * 0.8, d === 9 ? "acento" : "gris", j % 20, 20); });
            alto = { u: suave(clamp((u - 0.4) / 0.6)), m: e.montones };
          } else if (e.accion === "tu") {
            // m445: la persona señalada queda en crema, crece un poco (como el paso al frente) y le sale un aro en el suelo
            const w = suave(clamp((u - 0.1) / 0.5));
            P.forEach((q, i) => { if (q.k > 0.5 && u > 0.2) q.tono = i === p.tu ? "crema" : "tenue"; if (i === p.tu) q.esc = 1 + 0.22 * w; });
            tu = w;
          } else if (e.accion === "volver") {
            tu *= 1 - suave(clamp(u / 0.4));
            P.forEach((q, i) => { if (i === p.tu && q.esc > 1) q.esc = 1 + (q.esc - 1) * (1 - suave(clamp(u / 0.4))); if (i < N) { const b = base(i); ir(i, b[0], b[1], "gris", i % 20, 20, 1, null); if (u >= 1) q.marca = 0; } else if (u >= 1) q.k = 0; });
            alto = null;
          }
        }
        return { P, alto, tu };
      }
    },
    // `separar`: el lugar de cada presente en los bloques (función pura de quién está y de su marca nueva). Grupos de
    // izquierda a derecha: los de marca 2 (`dentro`), los de marca 1, y tras la calle los sin marca. Cada bloque llena
    // columnas de `filas` de frente a fondo; dentro de su grupo cada uno va en el orden de su lugar de partida (columna,
    // luego fila), así nadie cruza el pueblo entero. → {i: {x, y, j (su turno en el bloque)}}
    bloques(L, presentes, marca) {
      const { p, s } = L, R = p.filas, CALLE = { 2: 1.0, 1: 2.5 };
      const clave = (i) => (i % p.cols) * 100000 + Math.floor(i / p.cols);
      const grupos = [2, 1, 0].map((m) => presentes.filter((i) => marca(i) === m).sort((a, b) => clave(a) - clave(b))).filter((g) => g.length);
      const ncol = grupos.map((g) => Math.ceil(g.length / R));
      const marcas = grupos.map((g) => marca(g[0]));
      let total = 0;
      grupos.forEach((g, k) => { total += (ncol[k] - 1) * s; if (k) total += (1 + (marcas[k] === 0 ? CALLE[1] : CALLE[2])) * s; });
      let x = p.x - total / 2;
      const y0 = p.y - (R - 1) * s / 2, out = {};
      grupos.forEach((g, k) => {
        if (k) x += (1 + (marcas[k] === 0 ? CALLE[1] : CALLE[2])) * s;
        g.forEach((i, j) => { out[i] = { x: x + Math.floor(j / R) * s, y: y0 + (j % R) * s, j }; });
        x += (ncol[k] - 1) * s;
      });
      return out;
    },
    // `vida` (2026-12-13): los gestos de espera de cada persona en `t` (puro de t y de su índice). Devuelve el giro extra de
    // cada una (radianes, sobre su rumbo de siempre) y deja su pose en L.POSE[i]. Un tercio de las parejas de la misma fila
    // (columnas 2c y 2c+1) se voltean una hacia la otra y una le habla (`hablar`); de las demás, unas se balancean (un vaivén
    // lento de ±7°), otras voltean a un lado un momento y vuelven, y el resto respira y mira alrededor (`de_pie`). Quien
    // acaba de dar el paso hace un ademán corto (`gesticular`, 1.1 s) al llegar. Al caminar, la pose de siempre (caminar).
    vida(t, L, P, tu, ctx) {
      const { p, s, C } = L, h = ctx.hash, cl = ctx.clamp, sv = (x) => ctx.suave(0, 1, x), TAU = 2 * Math.PI, sem = 41 + L.np;
      const giro = new Array(C).fill(0);
      for (let i = 0; i < C; i++) {
        const q = P[i];
        L.POSE[i] = null;
        if (q.k < 0.5 || q.mov !== 0 || (p.tu === i && tu > 0.01)) continue;
        // el ademán al llegar
        if (q.lleg !== undefined && t >= q.lleg && t < q.lleg + 1.1) { L.POSE[i] = "gesticular"; continue; }
        const c = i % p.cols, par = c % 2 === 0 ? i + 1 : i - 1, ip = Math.min(i, par);
        const enPar = i < L.N && par >= 0 && par < L.N && Math.floor(par / p.cols) === Math.floor(i / p.cols) && h(ip, sem) < 0.34;
        let w = 0;
        if (enPar) { const o = P[par]; w = o.k > 0.5 && o.mov === 0 ? cl((1.6 * s - Math.hypot(o.x - q.x, o.y - q.y)) / (0.6 * s)) : 0; }
        if (w > 0) {
          // se voltean uno hacia el otro (el de la izquierda hacia +x): ~38° cada uno; habla el que el azar elige
          giro[i] = (c % 2 === 0 ? 1 : -1) * 0.66 * sv(w) + 0.05 * Math.sin(TAU * (t / (4.5 + h(i, sem + 1)) + h(i, sem + 2)));
          const habla = (h(ip, sem + 3) < 0.5) === (i === ip);
          L.POSE[i] = habla && w > 0.6 ? "hablar" : "de_pie";
          continue;
        }
        const r = h(i, sem + 4), ph = h(i, sem + 5);
        if (r < 0.4) {
          // se balancea: un vaivén lento de un pie al otro, desfasado
          giro[i] = 0.12 * Math.sin(TAU * (t / (3.2 + 1.6 * h(i, sem + 6)) + ph));
        } else if (r < 0.75) {
          // voltea a un lado un momento (≈ 1.8 s cada 6–9 s) y vuelve
          const per = 6 + 3 * h(i, sem + 7), u = ((t / per + ph) % 1) * per, lado = h(i, sem + 8) < 0.5 ? -1 : 1;
          giro[i] = lado * 0.5 * sv(cl(u / 0.5)) * (1 - sv(cl((u - 1.3) / 0.5)));
        }
        L.POSE[i] = "de_pie";
      }
      return giro;
    },
    en(t, lista, ctx) {
      for (const L of lista) {
        const { p, s, C, fl, montones } = L;
        const { P, alto, tu } = MAQ.PIEZAS.pueblo.estado(t, L, ctx);
        // dibujar: cada persona en la flota de su tono (en las demás, escala 0); camina si se está moviendo
        const G = L.VIDA ? MAQ.PIEZAS.pueblo.vida(t, L, P, tu, ctx) : null;
        for (let i = 0; i < C; i++) {
          // una casa que se muda (repartir, salen) se desliza sin girar: siempre de frente a la cámara
          // con personajes, quien está quieto no mira exacto a la cámara: un giro fijo de ±14° por persona (no son muñecos en fila)
          const q = P[i], k = q.k > 0.02 ? q.k * q.esc : 0, anda = q.mov !== 0,
            a = anda && !L.casas ? q.mov - 10 : -Math.PI / 2 + (L.PJ && !(L.p.tu === i && tu > 0.01) ? (ctx.hash(i, 29 + L.np) - 0.5) * 0.5 : 0);
          const o = q.hop ? { lev: q.hop } : null;
          const ag = G && !anda ? a + G[i] : a;
          for (const tn of TONOS) fl[tn].poner(i, q.x, q.y, Math.cos(ag), Math.sin(ag), tn === q.tono ? k : 0, 0, anda ? 1.3 : 0, o);
        }
        for (const tn of TONOS) fl[tn].listo();
        if (L.aro) {
          const q = P[p.tu], ve = tu > 0.01 && q && q.k > 0.5;
          L.aro.visible = !!ve;
          if (ve) { L.aro.position.set(q.x, ctx.suelo(q.x, q.y) + metrosDe(ctx, p.plaza ? 0.15 : 0.04), -q.y); L.aro.scale.setScalar(0.6 + 0.4 * tu); L.aro.material.uniforms.uAlfa.value = 0.95 * tu; }
        }
        if (montones) montones.forEach((m, d) => {
          const h = alto ? Math.max(0.01, alto.u * alto.m[d] * 8 * s) : 0;
          m.visible = h > 0.02;
          const x = p.x + (d - 4.5) * 1.6 * s, y = p.y + L.fondo / 2 + 1.6 * s;
          m.position.set(x, ctx.suelo(x, y), -y); m.scale.set(1, h, 1);
        });
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
