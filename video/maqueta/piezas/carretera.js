// Pieza «carretera» (ficha: carretera.json): una vía de N carriles sobre su eje (el de la receta de un esquema o una
// arteria de un set de ciudad; la resuelve scripts/maqueta_tipos/carretera.py): la banda de asfalto con sus acotamientos,
// la línea central doble (o la mediana), las orillas y las rayas entre carriles, en líneas de ancho en píxeles que se ven a
// cualquier distancia. Para que se lea como calle: bordillo y acera clara a cada lado (`bordillo`), flechas de sentido
// pintadas en cada carril (`flechas`) y un carril exclusivo teñido con sus separadores (`carril_exclusivo`). Donde otra
// pieza cruza a nivel (las rampas de un trébol), `libre` deja la vía lisa (salvo el exclusivo, con `exclusivo_en_libre`). Sus caminos («<id>», «<id>.carril-k»,
// «<id>.exclusivo-1/2») ya vienen en ctx.caminos. «resaltar» la pieza aviva sus líneas; con `elemento`, la vía entera se
// enciende en el acento.
// PUENTES (m503): donde su arteria pasa por un puente tendido del set (`p.puentes`: los planos que resuelve
// scripts/maqueta_tipos/_tablero.py), la vía entera —asfalto, acera, rayas, flechas, separadores— va por el TABLERO y no por
// el fondo del barranco, con su losa, sus vigas, sus pilas y su barandal (MAQ.TABLERO, en calles.js: la pieza lo declara en
// `usa`). Sin puentes, todo queda como antes.
(function (MAQ) {
  function correr(pts, d) {            // la polilínea corrida d unidades a su izquierda (como desplazar() en esquema.py)
    return pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [p[0] - (b[1] - a[1]) / L * d, p[1] + (b[0] - a[0]) / L * d]; });
  }
  function densa(pts, paso) {          // la polilínea con un punto cada ≤ paso
    const d = [];
    for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / paso));
      for (let j = 0; j < k; j++) d.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]); }
    d.push(pts[pts.length - 1]);
    return d;
  }
  // los tramos de una polilínea que quedan fuera de los círculos libres [[x, y, r], …]
  function fuera(pts, libre, paso) {
    if (!libre.length) return [pts];
    const out = []; let cur = [];
    for (const q of densa(pts, paso)) {
      if (libre.some((c) => Math.hypot(q[0] - c[0], q[1] - c[1]) < c[2])) { if (cur.length > 1) out.push(cur); cur = []; }
      else cur.push(q);
    }
    if (cur.length > 1) out.push(cur);
    return out;
  }
  // puntos cada `cada` a lo largo de pts, con su dirección: [x, y, dx, dy]
  function muestras(pts, cada, desde) {
    const out = []; let s = 0, sig = desde;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (!L) continue;
      while (sig <= s + L) { const u = (sig - s) / L; out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, (b[0] - a[0]) / L, (b[1] - a[1]) / L]); sig += cada; }
      s += L;
    }
    return out;
  }
  MAQ.PIEZAS.carretera = {
    orden: 7,
    armar(ctx, piezas) {
      const { malla, tonos, COL, CFG, ES, sombra } = ctx;
      const raya = ES.modo === 4 ? COL.linea : COL.costa, central = ES.modo === 4 ? COL.linea : COL.luces;
      // alturas sobre el suelo, en unidades de la escena. En un esquema la unidad es el metro y la cámara baja hasta la
      // vía: el asfalto va casi a ras (apenas sobre los suelos de la receta, que llegan a ≈ 0.05; más alto se traga las
      // ruedas) y las rayas, pegadas a él (si no, flotan y se dibujan por delante de lo que circula). En ciudad la unidad
      // es mayor y esa holgura evita que parpadeen de lejos.
      const cerca = ctx.escala === "esquema", hVia = cerca ? 0.12 : 0.6, hMed = cerca ? 0.2 : 0.75, hRaya = cerca ? 0.16 : 1.1, hEnc = cerca ? 0.14 : 1.3;
      const hTinte = hVia + (cerca ? 0.01 : 0.05), hPint = hVia + (cerca ? 0.02 : 0.1), hAcera = hVia + 0.18;
      // un vértice con su color, posado sobre el suelo del mundo + lev
      // m503: `piso` es el de la pieza que se arma: null (el suelo del mundo) o, si pasa por un puente, su tablero
      const T = MAQ.TABLERO; let piso = null;
      const V = (acc, x, y, lev, c) => { acc.pos.push(x, (piso || ctx.suelo)(x, y) + lev, -y); acc.col.push(c.r, c.g, c.b); return acc.pos.length / 3 - 1; };
      const banda = (acc, pts, ancho, lev, paso, color) => { if (piso) T.banda(ctx, acc, pts, ancho, lev, paso, color, piso); else malla.banda(acc, pts, ancho, lev, paso, color); };
      const poli = (acc, flat, lev, color) => {       // como malla.poligono, sobre el piso de la pieza
        if (!piso) return malla.poligono(acc, flat, lev, color);
        const pts = []; for (let i = 0; i + 1 < flat.length; i += 2) pts.push(new ctx.THREE.Vector2(flat[i], flat[i + 1]));
        if (pts.length < 3) return;
        if (ctx.THREE.ShapeUtils.isClockWise(pts)) pts.reverse();
        const base = acc.pos.length / 3;
        for (const q of pts) { acc.pos.push(q.x, piso(q.x, q.y) + lev, -q.y); acc.col.push(color.r, color.g, color.b); }
        for (const t of ctx.THREE.ShapeUtils.triangulateShape(pts, [])) acc.idx.push(base + t[0], base + t[1], base + t[2]);
      };
      // una línea que va por el tablero lleva su altura por punto (el quinto valor de pegar, m372), sobre el suelo del mundo
      const subir = (pts) => !piso ? pts : T.densa(pts, 8, piso.zona).map((q) => [q[0], q[1], undefined, 0, piso(q[0], q[1]) - ctx.suelo(q[0], q[1]) + ctx.relieve(q[0], q[1])]);
      // una pared vertical a lo largo de pts, de lev0 a lev1, sombreada por su normal (a la izquierda de la marcha si s > 0)
      function pared(acc, pts, lev0, lev1, color, s) {
        const d = densa(pts, 12);
        for (let i = 0; i < d.length - 1; i++) {
          const a = d[i], b = d[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L * s, ny = (b[0] - a[0]) / L * s;
          const c = color.clone().multiplyScalar(sombra(nx, 0, -ny));
          const i0 = V(acc, a[0], a[1], lev0, c), i1 = V(acc, b[0], b[1], lev0, c), i2 = V(acc, b[0], b[1], lev1, c), i3 = V(acc, a[0], a[1], lev1, c);
          acc.idx.push(i0, i1, i2, i0, i2, i3);
        }
      }
      // una caja (sin fondo) de largo × ancho × alto centrada en (x, y), con el largo según (dx, dy)
      function caja(acc, x, y, dx, dy, largo, ancho, alto, lev, color) {
        const ux = dx * largo / 2, uy = dy * largo / 2, vx = -dy * ancho / 2, vy = dx * ancho / 2;
        const P = [[x - ux - vx, y - uy - vy], [x + ux - vx, y + uy - vy], [x + ux + vx, y + uy + vy], [x - ux + vx, y - uy + vy]];
        const ct = color.clone().multiplyScalar(sombra(0, 1, 0)), t = P.map((q) => V(acc, q[0], q[1], lev + alto, ct));
        acc.idx.push(t[0], t[1], t[2], t[0], t[2], t[3]);
        for (let k = 0; k < 4; k++) {
          const a = P[k], b = P[(k + 1) % 4], ex = b[0] - a[0], ey = b[1] - a[1], L = Math.hypot(ex, ey) || 1;
          const c = color.clone().multiplyScalar(sombra(ey / L, 0, ex / L));
          const i0 = V(acc, a[0], a[1], lev, c), i1 = V(acc, b[0], b[1], lev, c), i2 = V(acc, b[0], b[1], lev + alto, c), i3 = V(acc, a[0], a[1], lev + alto, c);
          acc.idx.push(i0, i1, i2, i0, i2, i3);
        }
      }
      // una flecha de sentido plana (asta + punta) de largo L, con la punta hacia (dx, dy)
      function flecha(acc, x, y, dx, dy, L, lev, color) {
        const P = (u, v) => [x + dx * u - dy * v, y + dy * u + dx * v];
        const a = 0.075 * L, h = 0.36 * L, w = 0.2 * L, u0 = -L / 2, u1 = L / 2 - h, u2 = L / 2;
        const pts = [P(u0, -a), P(u1, -a), P(u1, -w), P(u2, 0), P(u1, w), P(u1, a), P(u0, a)];
        poli(acc, pts.flat(), lev, color);
      }
      return piezas.map((p, ip) => {
        const n2 = p.carriles / 2, w = p.ancho_carril, med = p.mediana, ancho = p.carriles * w + med + 2.4;
        const libre = p.libre || [], exc = p.exclusivo || [];
        // `exclusivo_en_libre`: el carril exclusivo (su tinte y sus separadores) sigue pintado dentro de los lugares libres,
        // donde el bus que corre por él cruza el nudo (sin acera ni flechas: eso sigue liso)
        const libreExc = p.exclusivo_en_libre ? [] : libre;
        const PU = T && p.puentes && p.puentes.length ? p.puentes.map(T.plano) : [];
        piso = PU.length ? T.piso(ctx, PU) : null;
        const acc = malla.nueva();
        banda(acc, p.eje, ancho, hVia, 15, tonos.asfalto);
        if (med > 1.2) banda(acc, p.eje, med - 0.6, hMed, 15, tonos.verde.clone().lerp(tonos.asfalto, 0.4));
        // el centro del carril k (1…N) y su sentido: los 1…N/2 a la derecha del eje, en su sentido; los demás, al revés
        const centroK = (k) => k <= n2 ? -(med / 2 + (k - 0.5) * w) : med / 2 + (k - n2 - 0.5) * w;
        // la acera y el bordillo, a cada lado (fuera de los lugares libres)
        if (p.bordillo) {
          const anchoAc = cerca ? 2.5 : 3.2, acera = tonos.asfalto.clone().lerp(tonos.borde, ES.noche ? 0.32 : 0.5), canto = tonos.borde.clone().lerp(tonos.asfalto, ES.noche ? 0.35 : 0.1);
          for (const s of [1, -1]) {
            const borde = correr(p.eje, s * ancho / 2), afuera = correr(p.eje, s * (ancho / 2 + anchoAc));
            for (const tr of fuera(borde, libre, 6)) {
              pared(acc, tr, hVia - 0.05, hAcera, canto, -s);                     // la cara del bordillo hacia la calzada
              banda(acc, correr(tr, s * 0.15), 0.3, hAcera + 0.005, 6, canto);  // su canto, más claro
            }
            for (const tr of fuera(correr(p.eje, s * (ancho / 2 + anchoAc / 2)), libre, 6)) banda(acc, tr, anchoAc - 0.3, hAcera, 8, acera);
            for (const tr of fuera(afuera, libre, 6)) pared(acc, tr, -0.2, hAcera, acera.clone().multiplyScalar(0.85), s);   // la cara de afuera, al suelo
          }
        }
        const mat = malla.material({ desfase: 2 });
        malla.poner(acc, mat, 2);
        // la obra de sus puentes: losa, vigas, pilas, estribos, barandal y terraplenes (lo que las calles ya pusieron no se repite)
        let matObra = null;
        if (piso) { const ob = malla.nueva();
          PU.forEach((P, k) => { const tr = T.enZona(p.eje, P); if (tr.length > 1) T.obra(ctx, ob, tr, T.medioCarretera(p), P, p.id + ":" + k, p.bordillo ? hAcera : hVia); });
          if (ob.pos.length) { matObra = malla.material({}); malla.poner(ob, matObra, 2); } }
        // lo pintado y lo que va encima de la calzada: el tinte del exclusivo, sus separadores y las flechas
        const pin = malla.nueva(), sep = malla.nueva();
        const tono = (tonos[p.tono_exclusivo] || tonos.secundario).clone();
        if (exc.length) {
          const tinte = tonos.asfalto.clone().lerp(tono, ES.noche ? 0.42 : 0.55), bloque = tonos.borde.clone().lerp(tono, 0.4);
          for (const k of exc) {
            const c = centroK(k);
            for (const tr of fuera(correr(p.eje, c), libreExc, 6)) banda(pin, tr, w - 0.2, hTinte, 8, tinte);
            // separadores en los bordes del carril que dan a otro carril (no a la orilla ni a una mediana alzada)
            for (const lado of [-1, 1]) {
              const b = c + lado * w / 2, orilla = Math.abs(Math.abs(b) - (med / 2 + n2 * w)) < 0.01, junto = Math.abs(Math.abs(b) - med / 2) < 0.01;
              if (orilla || (junto && med > 1.2)) continue;
              for (const tr of fuera(correr(p.eje, b - lado * 0.25), libreExc, 6))
                for (const [x, y, dx, dy] of muestras(tr, 3.6, 1.8)) caja(sep, x, y, dx, dy, 1.6, 0.4, 0.28, hVia, bloque);
            }
          }
        }
        if (p.flechas) {
          const L = p.flechas_m, cada = p.flechas_cada_m, blanco = tonos.raya.clone().lerp(tonos.asfalto, ES.noche ? 0.2 : 0.08);
          for (let k = 1; k <= p.carriles; k++) {
            const lado = correr(p.eje, centroK(k)), pts = k <= n2 ? lado : lado.slice().reverse();
            const desfase = cada * (0.3 + 0.4 * ctx.hash(ip * 17 + 3, k));
            for (const tr of fuera(pts, libre, 6))
              for (const [x, y, dx, dy] of muestras(tr, cada, desfase)) flecha(pin, x, y, dx, dy, L, hPint, blanco);
          }
        }
        let matPin = null, matSep = null;
        if (pin.pos.length) { matPin = malla.material({ desfase: 3 }); malla.poner(pin, matPin, 3); }
        if (sep.pos.length) { matSep = malla.material({ desfase: 1 }); malla.poner(sep, matSep, 3); }
        const A = CFG.ruta.ancho, L = [];
        const linea = (pts, color, ancho_px, alfa, extra) => { const c = ctx.cinta(ctx.pegar(subir(pts), 8, hRaya), color, ancho_px, alfa, 6, extra); L.push(c); return c; };
        // la central: doble si no hay mediana; si la hay, sus dos orillas
        for (const s of [1, -1]) linea(correr(p.eje, s * Math.max(0.25, med / 2)), central, A * 0.75, 0.95);
        for (const s of [1, -1]) {
          linea(correr(p.eje, s * (med / 2 + n2 * w)), raya, A * 0.7, 0.85);                         // las orillas
          for (let k = 1; k < n2; k++) linea(correr(p.eje, s * (med / 2 + k * w)), raya, A * 0.55, 0.7, { raya: 12 });   // entre carriles
        }
        ctx.linea(p.id, L[0]);
        let enc = null;
        if (ctx.M.eventos.some((e) => e.pieza === p.id && e.indice !== undefined)) {
          const a = malla.nueva(); banda(a, p.eje, ancho + 2, hEnc, 15, tonos.acento);
          enc = malla.material({ alfa: 0, desfase: 3 }); malla.poner(a, enc, 5);
        }
        return { id: p.id, mats: [mat, matPin, matSep, matObra].filter(Boolean), enc };
      });
    },
    en(t, lista, ctx) {
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id];
        for (const m of s.mats) m.uniforms.uBrillo.value = b ? 1 + 0.3 * (b - 1) : 1;
        if (s.enc) s.enc.uniforms.uAlfa.value = Math.min(0.85, ((ctx.cuadro.elementos[s.id] || [])[0] || { k: 0 }).k * 0.85);
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
