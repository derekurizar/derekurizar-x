// Pieza «calles» (ficha: calles.json): la red de calles por clase, en metros (de un set de ciudad o de la receta de un
// esquema; las resuelve scripts/maqueta_tipos/calles.py): bandas de su ancho real posadas sobre el suelo, las mayores más
// claras. «resaltar» la sube entera (por su id) o, con `elemento`, enciende UNA calle en el acento (ctx.cuadro.elementos).
// RECORTES (m379): donde otra pieza publica su huella (`_recorte`: ctx.recortes) no se dibuja calle (la pieza trae las
// suyas: un nudo vial, una plaza). De día (estilo con cfg.textura) el asfalto lleva manchas y grano (m265).
(function (MAQ) {
  const MAYORES = { autopista: 1, primaria: 0.75, secundaria: 0.45, terciaria: 0.25 };
  MAQ.PIEZAS.calles = {
    orden: 6,
    armar(ctx, piezas) {
      const { malla, tonos } = ctx;
      return piezas.map((p) => {
        const acc = malla.nueva(), tono = p.clases.map((cl) => tonos.calle.clone().lerp(tonos.calle_mayor, MAYORES[cl] || 0));
        const R = (ctx.recortes || []).filter((z) => z.pieza !== p.id);
        // los tramos de la calle que quedan FUERA de los recortes (densificada a ≤ 4 m para cortar en el borde)
        const pares = (q) => { const o = []; for (let i = 1; i + 1 < q.length; i += 2) o.push([q[i], q[i + 1]]);
          if (!R.length) return [o];
          const d = [];
          for (let i = 0; i < o.length - 1; i++) { const a = o[i], b = o[i + 1], k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / ctx.metros(4)));
            for (let j = 0; j < k; j++) d.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]); }
          if (o.length) d.push(o[o.length - 1]);
          const runs = []; let cur = [];
          for (const q2 of d) { if (ctx.enZona(R, q2[0], q2[1])) { if (cur.length > 1) runs.push(cur); cur = []; } else cur.push(q2); }
          if (cur.length > 1) runs.push(cur);
          return runs; };
        for (const q of p.calles) for (const run of pares(q)) malla.banda(acc, run, p.anchos[q[0]], 0.3 + 0.02 * (p.clases.length - q[0]), 24, tono[q[0]]);
        const mat = malla.material({ desfase: 1, textura: ctx.CFG.textura || 0 }), mesh = malla.poner(acc, mat, 1);
        // las calles que un «resaltar» con `elemento` enciende: una banda propia en el acento, apagada hasta su evento
        const extra = {};
        for (const e of ctx.M.eventos) if (e.pieza === p.id && e.indice !== undefined && !extra[e.indice]) {
          const a = malla.nueva(), q = p.calles[e.indice];
          for (const run of pares(q)) malla.banda(a, run, p.anchos[q[0]] * 1.7, 0.9, 12, tonos.acento);
          const m = malla.material({ alfa: 0, desfase: 2 }); extra[e.indice] = { mat: m, mesh: malla.poner(a, m, 3) };
        }
        return { id: p.id, mat, extra };
      });
    },
    en(t, lista, ctx) {
      for (const s of lista) {
        s.mat.uniforms.uBrillo.value = ctx.cuadro.brillo[s.id] ? 1 + 0.35 * (ctx.cuadro.brillo[s.id] - 1) : 1;
        for (const i in s.extra) s.extra[i].mat.uniforms.uAlfa.value = 0;
        for (const el of ctx.cuadro.elementos[s.id] || []) if (s.extra[el.i]) s.extra[el.i].mat.uniforms.uAlfa.value = Math.min(1, el.k);
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
