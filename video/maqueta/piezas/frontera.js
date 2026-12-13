// Pieza «frontera» (ficha: frontera.json): el contorno del país, los anillos del set, como cinta pegada al relieve.
// La protagonista va en el acento y más gruesa; «resaltar» la sube por su id (ctx.linea).
(function (MAQ) {
  MAQ.PIEZAS.frontera = {
    orden: 10,
    armar(ctx, piezas) {
      const { CFG, COL, pegar, cinta } = ctx;
      // oficio 5 (2026-12-13): con un mapa de divisiones (mapadato o ubicacion) el contorno del país lo dibuja ese mapa,
      // con sus mismos límites (geoBoundaries); el de Natural Earth no coincide y salían dos orillas desfasadas. De los
      // vecinos se quita lo que corre a menos de CERCA km de ese contorno (la misma frontera, dibujada otra vez)
      const of5 = ((ctx.M && ctx.M.oficio) || 1) >= 5;
      const mapas = of5 ? (ctx.M.piezas || []).filter((q) => (q.tipo === "mapadato" || q.tipo === "ubicacion") && q.arcos) : [];
      const CERCA = 4, celda = new Map(), k = (x, y) => Math.floor(x / CERCA) + "," + Math.floor(y / CERCA);
      for (const q of mapas) for (const a of q.arcos) if (a.lados.length < 2) for (let i = 0; i + 1 < a.pts.length; i += 2) {
        const x = a.pts[i], y = a.pts[i + 1], key = k(x, y); if (!celda.has(key)) celda.set(key, []); celda.get(key).push([x, y]); }
      const cerca = (x, y) => { const cx = Math.floor(x / CERCA), cy = Math.floor(y / CERCA);
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [a, b] of celda.get((cx + i) + "," + (cy + j)) || []) if (Math.hypot(a - x, b - y) < CERCA) return true;
        return false; };
      const partir = (ln) => { const out = []; let cur = []; for (const q of ln) { if (cerca(q[0], q[1])) { if (cur.length > 1) out.push(cur); cur = []; } else cur.push(q); }
        if (cur.length > 1) out.push(cur); return out; };
      for (const p of piezas) {
        if (mapas.length) {
          for (const ln of p.vecinos || []) for (const tr of partir(ln)) cinta(pegar(tr.map(([x, y]) => [x, y]), 1.5, 0.35), COL.frontera, CFG.frontera.ancho * 0.8, CFG.frontera.alfa * 0.55, 2);
          continue;
        }
        for (const an of p.anillos) { const cad = an.map(([x, y]) => [x, y]); cad.push(cad[0]);
          if (CFG.frontera.borde) cinta(pegar(cad, 1.5, 0.35), COL.linea, CFG.frontera.ancho + CFG.frontera.borde, 1, 2);
          ctx.linea(p.id, p.protagonista ? cinta(pegar(cad, 1.5, 0.35), COL.acento, CFG.frontera.ancho * 1.7, 1, 3)
            : cinta(pegar(cad, 1.5, 0.35), COL.frontera, CFG.frontera.ancho, CFG.frontera.alfa, 3)); }
        // los vecinos: sus bordes y su costa, tenues y sin cerrar (son tramos recortados a la caja del set)
        for (const ln of p.vecinos || []) cinta(pegar(ln.map(([x, y]) => [x, y]), 1.5, 0.35), COL.frontera, CFG.frontera.ancho * 0.8, CFG.frontera.alfa * 0.55, 2);
      }
      return null;
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
