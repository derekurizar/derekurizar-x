// Pieza «edificios» (ficha: edificios.json): cada edificio extruido con su altura real (m) desde el suelo, en una sola
// malla: muros y techo con la luz del estilo horneada en el color (sin luces en la escena: el cuadro es puro), un tono
// por edificio (más claro el techo cuanto más alto) y, en los estilos de línea (contorno, plano), sus aristas en línea.
// `destacado` (el edificio de `destacar`) va en el acento todo el video; «resaltar» con `elemento` enciende UNO en el
// acento mientras dura (ctx.cuadro.elementos[id] = [{i, k}]); «resaltar» la pieza entera la aclara.
// `fachadas` (por defecto): un edificio de ≥ 7 m o de ≥ 400 m² de planta lleva fachada en vez de prisma liso: una fila de
// ventanas por piso (cada 3.2 m) en cada muro de ≥ 4 m, un antepecho y un parapeto de 0.9 m alrededor del techo. De noche,
// parte de las filas se encienden (fijo por edificio y piso: hash). Ventanas y parapeto son del edificio: «resaltar» los pinta.
// `quitar` (m331, lo aplica edificios.py): zonas (lugar + radio_m o polígono) de las que se sacan los edificios.
(function (MAQ) {
  MAQ.PIEZAS.edificios = {
    orden: 8,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL } = ctx;
      const noche = !!ES.noche, cLuz = lin(COL.luces || COL.luz), cVidrio = tonos.asfalto.clone().lerp(lin(COL.mar), 0.3).multiplyScalar(0.85);
      return piezas.map((p, np) => {
        const acc = malla.nueva(), rangos = [], aristas = [], luz = [], c = new THREE.Color(), hmax = Math.max(12, ...p.edificios.map((e) => e[0]));
        p.edificios.forEach((e, i) => {
          const h = e[0], pts = [];
          for (let k = 1; k + 1 < e.length; k += 2) pts.push(new THREE.Vector2(e[k], e[k + 1]));
          if (pts.length < 3) { rangos.push([acc.pos.length / 3, 0]); return; }
          if (THREE.ShapeUtils.isClockWise(pts)) pts.reverse();          // antihorario: las normales de los muros miran afuera
          let base = Infinity; for (const q of pts) base = Math.min(base, ctx.altura(q.x, q.y));
          base -= 0.5;
          const top = base + 0.5 + h, ini = acc.pos.length / 3, var_ = 0.9 + 0.2 * hash(i, 17 + np);
          let area = 0; for (let k = 0; k < pts.length; k++) { const a = pts[k], b = pts[(k + 1) % pts.length]; area += a.x * b.y - b.x * a.y; }
          const FA = p.fachadas !== false && (h >= 7 || Math.abs(area) / 2 >= 400), PAR = FA ? 0.9 : 0;
          const muro = (i === p.destacado ? tonos.acento.clone().multiplyScalar(0.75) : tonos.muro.clone()).multiplyScalar(var_);
          const techo = i === p.destacado ? tonos.acento.clone() : tonos.techo.clone().lerp(tonos.muro, 0.35 * (1 - Math.min(1, h / hmax))).multiplyScalar(var_);
          // muros: un cuadrilátero por lado
          for (let k = 0; k < pts.length; k++) {
            const a = pts[k], b = pts[(k + 1) % pts.length], dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
            const s = sombra(dy / L, 0, dx / L);                            // normal afuera (dy, −dx) en el plano → three (x, 0, −y)
            c.copy(muro).multiplyScalar(s);
            const q = acc.pos.length / 3;
            acc.pos.push(a.x, base, -a.y, b.x, base, -b.y, b.x, top + PAR, -b.y, a.x, top + PAR, -a.y);
            for (let r = 0; r < 4; r++) { acc.col.push(c.r, c.g, c.b); luz.push(s); }
            acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
            if (FA) {
              const ux = dx / L, uy = dy / L, ox = uy * 0.08, oy = -ux * 0.08;            // 8 cm afuera del muro
              const quad = (u0, u1, z0, z1, col, sh, ex = 0, ey = 0) => { const r0 = acc.pos.length / 3;
                acc.pos.push(a.x + ux * u0 + ox + ex, z0, -(a.y + uy * u0 + oy + ey), a.x + ux * u1 + ox + ex, z0, -(a.y + uy * u1 + oy + ey),
                  a.x + ux * u1 + ox + ex, z1, -(a.y + uy * u1 + oy + ey), a.x + ux * u0 + ox + ex, z1, -(a.y + uy * u0 + oy + ey));
                for (let r = 0; r < 4; r++) { acc.col.push(col.r, col.g, col.b); luz.push(sh); }
                acc.idx.push(r0, r0 + 1, r0 + 2, r0, r0 + 2, r0 + 3); };
              // las filas de ventanas: una por piso, partida en paños de ≈ 3 m con su montante (el muro que asoma)
              if (L >= 4) {
                const pisos = Math.max(1, Math.floor((h - 0.6) / 3.2)), np2 = Math.max(1, Math.round((L - 1.2) / 3)), pw = (L - 1.2) / np2;
                for (let f = 0; f < pisos; f++) {
                  const z0 = base + 0.5 + 1.0 + f * 3.2, z1 = z0 + 1.5;
                  if (z1 > top - 0.3) break;
                  const on = noche && hash(i * 31 + f, 41 + k) > 0.45;
                  const cv = on ? cLuz.clone().multiplyScalar(0.75 + 0.25 * hash(i, 43 + f)) : cVidrio.clone().multiplyScalar(s * (0.9 + 0.15 * hash(i, 44 + f)));
                  const v0 = acc.pos.length / 3;
                  for (let w = 0; w < np2; w++) quad(0.6 + w * pw + 0.18, 0.6 + (w + 1) * pw - 0.18, z0, z1, cv, s);
                  if (on) malla.marcarLuz(acc, v0, 1);          // m526: la ventana encendida EMITE (la hora de la noche no la apaga)
                  // el antepecho: una franja más oscura bajo cada fila
                  quad(0.45, L - 0.45, z0 - 0.35, z0 - 0.12, muro.clone().multiplyScalar(s * 0.78), s);
                }
              }
              // el parapeto: su canto arriba y su cara de adentro, hacia el techo (35 cm adentro)
              const ix = -uy * 0.35, iy = ux * 0.35, ct = muro.clone().multiplyScalar(sombra(0, 1, 0) * 0.95), ci = muro.clone().multiplyScalar(s * 0.7);
              const r0 = acc.pos.length / 3;
              acc.pos.push(a.x, top + PAR, -a.y, b.x, top + PAR, -b.y, b.x + ix, top + PAR, -(b.y + iy), a.x + ix, top + PAR, -(a.y + iy),
                a.x + ix, top, -(a.y + iy), b.x + ix, top, -(b.y + iy), b.x + ix, top + PAR, -(b.y + iy), a.x + ix, top + PAR, -(a.y + iy));
              for (let r = 0; r < 4; r++) { acc.col.push(ct.r, ct.g, ct.b); luz.push(1); }
              for (let r = 0; r < 4; r++) { acc.col.push(ci.r, ci.g, ci.b); luz.push(s); }
              acc.idx.push(r0, r0 + 1, r0 + 2, r0, r0 + 2, r0 + 3, r0 + 4, r0 + 5, r0 + 6, r0 + 4, r0 + 6, r0 + 7);
            }
            if (ES.modo === 2 || ES.modo === 4) aristas.push(a.x, base, -a.y, a.x, top + PAR, -a.y, a.x, top + PAR, -a.y, b.x, top + PAR, -b.y);
          }
          // techo
          const st = sombra(0, 1, 0); c.copy(techo).multiplyScalar(st);
          const q = acc.pos.length / 3;
          for (const v of pts) { acc.pos.push(v.x, top, -v.y); acc.col.push(c.r, c.g, c.b); luz.push(st * 1.1); }
          for (const tr of THREE.ShapeUtils.triangulateShape(pts, [])) acc.idx.push(q + tr[0], q + tr[1], q + tr[2]);
          rangos.push([ini, acc.pos.length / 3 - ini]);
        });
        // de día (cfg.contraste_lejos, m265) los muros del fondo no se lavan con la bruma
        if (acc.luz) malla.marcarLuz(acc, acc.pos.length / 3, 0);  // (el atributo, completo hasta el último vértice)
        const mat = malla.material({ lejos: ctx.CFG.contraste_lejos || 0, luz: !!acc.luz }), mesh = malla.poner(acc, mat, 2);
        // las aristas: con cfg.arista_px (contorno, m352) en líneas de ancho en píxeles que se leen de lejos; sin él, de 1 px
        if (aristas.length) ctx.aristas(aristas, { color: COL.linea, px: ctx.CFG.arista_px || 0, alfa: ES.modo === 4 ? 0.85 : ctx.CFG.arista_px ? 0.9 : 0.7, orden: 3 });
        const atr = mesh.geometry.attributes.color;
        return { id: p.id, mat, atr, base: Float32Array.from(atr.array), rangos, luz, pintados: [] };
      });
    },
    en(t, lista, ctx) {
      const { tonos } = ctx;
      for (const s of lista) {
        s.mat.uniforms.uBrillo.value = ctx.cuadro.brillo[s.id] ? 1 + 0.25 * (ctx.cuadro.brillo[s.id] - 1) : 1;
        const els = ctx.cuadro.elementos[s.id] || [];
        if (!els.length && !s.pintados.length) continue;
        const A = s.atr.array;
        for (const i of s.pintados) { const [a, n] = s.rangos[i]; A.set(s.base.subarray(3 * a, 3 * (a + n)), 3 * a); }   // lo de antes vuelve a su color
        s.pintados = [];
        for (const el of els) {
          const r = s.rangos[el.i]; if (!r) continue;
          const [a, n] = r, k = Math.min(1, el.k);
          const ac = [tonos.acento.r, tonos.acento.g, tonos.acento.b];
          for (let v = a; v < a + n; v++) for (let j = 0; j < 3; j++) A[3 * v + j] = s.base[3 * v + j] + (ac[j] * s.luz[v] - s.base[3 * v + j]) * k;
          s.pintados.push(el.i);
        }
        s.atr.needsUpdate = true;
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
