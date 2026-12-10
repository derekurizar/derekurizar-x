// Kit «fauna» (video/maqueta/kits/): el esqueleto y el cuerpo de los ANIMALES de la biblioteca design/personajes/.
// `MAQ.OBJETOS.<tipo> = MAQ.FAUNA.cuadrupedo(plan)` devuelve un objeto con el contrato de siempre (medidas, grupos,
// partes, pose, poses). Publica MAQ.FAUNA. Guía: referencias/diseno/personajes.md. En METROS, x adelante (hacia donde
// mira), y arriba, z a su derecha; el origen en el suelo, bajo el centro del tronco.
//
// EL ESQUELETO de un cuadrúpedo: `cuerpo` (raíz) → `lomo` (el tronco: sube, baja y respira) → `cuello` → `cabeza`;
// `lomo` → cuatro patas de dos tramos: `pata_dd`/`pata_di` (delanteras, derecha e izquierda) con `mano_dd`/`mano_di`, y
// `pata_td`/`pata_ti` (traseras) con `pie_td`/`pie_ti`; `lomo` → `cola1` → `cola2` → `cola3`.
// EL CUERPO: mallas torneadas (MAQ.FORMA.malla) a lo largo del espinazo: en cada anillo, el medio ancho y el radio hacia
// el lomo y hacia el vientre. El PELAJE es un motivo de MAQ.TELA sobre esas mallas (las rosetas de un jaguar, las manchas
// de una vaca) o un color liso.
// LAS POSES (`est.pose`; sin ella, `caminar` si avanza y `quieto` si no): quieto (respira, mueve la cola, mira), caminar
// (paso de cuatro tiempos, ligado al suelo con `est.dist`), trotar (por diagonales), comer (el cuello abajo) y echado.
// Todo es función pura de t, desfasada por instancia con ctx.hash.
//
// plan: {medidas, tronco: [[x, y, medio ancho, lomo, vientre], …] de la grupa al pecho, cuello: [[x, y, r], …],
//   cabeza(K) → partes, hombro [x, y, z], codo [x, y], mano (y del suelo), cadera [x, y, z], corva [x, y],
//   pata_del {r1, r2, r3}, pata_tra {r1, r2, r3}, garra {largo, alto, ancho}, cola: [[x, y, r], …] (4 puntos: 3 tramos),
//   pelaje(C, TL) → {tronco, patas, cola, liso}, zancada (m por ciclo), extra(K)}
(function (MAQ) {
  const TAU = 2 * Math.PI, POSES = ["quieto", "caminar", "trotar", "comer", "echado"];
  const fr = (x) => x - Math.floor(x);
  // `dx` del plan: corre todo el animal a lo largo (para que su caja quede centrada en el origen)
  const mover = (p, dx) => { const f = (a) => a.map((r) => [r[0] + dx].concat(r.slice(1))), q = Object.assign({}, p, { dx: 0 });
    q.tronco = f(p.tronco); q.cuello = f(p.cuello); q.cola = f(p.cola);
    for (const k of ["hombro", "codo", "cadera", "corva"]) q[k] = [p[k][0] + dx].concat(p[k].slice(1));
    if (p.pie_x !== undefined) q.pie_x = p.pie_x + dx;
    return q; };
  function cuadrupedo(plan0) {
    const plan = plan0.dx ? mover(plan0, plan0.dx) : plan0;
    const H = plan.hombro, CD = plan.codo, CA = plan.cadera, CV = plan.corva, CL = plan.cola, NK = plan.cuello;
    const grupos = {
      cuerpo: { pivote: [0, 0, 0] },
      lomo: { pivote: [0, (H[1] + CA[1]) / 2, 0], padre: "cuerpo" },
      cuello: { pivote: [NK[0][0], NK[0][1], 0], padre: "lomo" },
      cabeza: { pivote: [NK[NK.length - 1][0], NK[NK.length - 1][1], 0], padre: "cuello" },
      pata_dd: { pivote: [H[0], H[1], H[2]], padre: "lomo" }, pata_di: { pivote: [H[0], H[1], -H[2]], padre: "lomo" },
      mano_dd: { pivote: [CD[0], CD[1], H[2]], padre: "pata_dd" }, mano_di: { pivote: [CD[0], CD[1], -H[2]], padre: "pata_di" },
      pata_td: { pivote: [CA[0], CA[1], CA[2]], padre: "lomo" }, pata_ti: { pivote: [CA[0], CA[1], -CA[2]], padre: "lomo" },
      pie_td: { pivote: [CV[0], CV[1], CA[2]], padre: "pata_td" }, pie_ti: { pivote: [CV[0], CV[1], -CA[2]], padre: "pata_ti" },
      cola1: { pivote: [CL[0][0], CL[0][1], 0], padre: "lomo" }, cola2: { pivote: [CL[1][0], CL[1][1], 0], padre: "cola1" }, cola3: { pivote: [CL[2][0], CL[2][1], 0], padre: "cola2" },
    };
    return {
      medidas: plan.medidas, poses: POSES, grupos, plan,
      // `tintes` (nombres de la paleta): el pelaje liso toma el color de la instancia (un perro, un caballo de otro color)
      variantes(ctx) { return (plan.tintes || ["blanco"]).map((n) => MAQ.FORMA.color(ctx, n)); },
      partes(ctx) {
        const Fm = MAQ.FORMA, TL = MAQ.TELA, T = ctx.THREE, C = (n) => Fm.color(ctx, n), out = [], blanco = new T.Color(1, 1, 1);
        const pon = (geo, col, grupo, mas) => { const tin = col === "tinte"; out.push(Fm.parte(geo, tin || (geo.attributes && geo.attributes.color) ? blanco : col && col.isColor ? col : C(col), grupo, tin ? Object.assign({ tinte: true }, mas) : mas)); };
        const pj = plan.pelaje(C, TL), cel = plan.celda || 0.01;
        // una malla con pelaje: la rejilla se calcula por el tamaño de la celda
        const piel = (anillos, grupo, motivo, op = {}) => {
          if (!motivo) { pon(Fm.malla(T, anillos, Object.assign({ seg: 14, sub: 3, frente: [0, 1, 0] }, op)), op.color || pj.liso, grupo, op.mas); return; }
          let largo = 0, rmax = 0; for (let k = 0; k < anillos.length; k++) { const a = anillos[k]; rmax = Math.max(rmax, a.rz); if (k) largo += Math.hypot(a.c[0] - anillos[k - 1].c[0], a.c[1] - anillos[k - 1].c[1]); }
          const c2 = op.celda || cel, seg = Math.max(10, Math.min(128, Math.round(6.6 * rmax / c2))), sub = Math.max(1, Math.min(40, Math.ceil(largo / (c2 * (anillos.length - 1)))));
          pon(Fm.malla(T, anillos, Object.assign({ frente: [0, 1, 0] }, op, { seg, sub, motivo })), pj.liso, grupo);
        };
        const K = { ctx, T, Fm, TL, C, pon, piel, pj, plan };
        // el tronco: de la grupa al pecho
        piel(plan.tronco.map((a) => ({ c: [a[0], a[1], 0], rz: a[2], rx: [a[3], a[4]] })), "lomo", pj.tronco, { tapa0: true, tapa1: true });
        piel(NK.map((a) => ({ c: [a[0], a[1], 0], rz: a[2], rx: [a[3] || a[2], a[4] || a[2]] })), "cuello", pj.tronco);
        for (const q of (typeof plan.cabeza === "function" ? plan.cabeza(K) : cabeza(plan.cabeza, K, NK[NK.length - 1]))) out.push(q);
        // las patas: brazo y antebrazo, muslo y pierna, cada una con su garra
        const g = plan.garra;
        for (const [s, sg] of [["d", 1], ["i", -1]]) {
          const zh = sg * H[2], zc = sg * CA[2], d = plan.pata_del, tr = plan.pata_tra;
          piel([{ c: [H[0], H[1] + d.r1 * 0.5, zh * 0.9], rz: d.r1 * 0.9, rx: [d.r1 * 1.25, d.r1 * 1.25] }, { c: [H[0] + 0.01, (H[1] + CD[1]) / 2 + 0.02, zh], rz: d.r1, rx: [d.r1 * 1.2, d.r1 * 1.2] },
            { c: [CD[0], CD[1] - 0.01, zh], rz: d.r2, rx: [d.r2 * 1.1, d.r2 * 1.1] }], "pata_d" + s, pj.patas, { frente: [1, 0, 0], tapa0: true, tapa1: true });
          piel([{ c: [CD[0], CD[1] + 0.02, zh], rz: d.r2, rx: [d.r2 * 1.1, d.r2 * 1.1] }, { c: [CD[0] + 0.005, (CD[1] + plan.mano) / 2, zh], rz: d.r3, rx: [d.r3, d.r3 * 1.05] }, { c: [CD[0] + 0.01, plan.mano + 0.02, zh], rz: d.r3 * 0.95, rx: [d.r3, d.r3] }],
            "mano_d" + s, pj.patas, { frente: [1, 0, 0], tapa0: true, tapa1: true });
          pon(Fm.esfera(T, [g.largo, g.alto, g.ancho], [CD[0] + 0.01 + g.largo * 0.42, g.alto * 0.62, zh], { seg: [10, 7], deforma: (q) => [q[0], Math.max(q[1], -g.alto * 0.62), q[2]] }), pj.garra || pj.liso, "mano_d" + s);
          if (g.dedos) for (let k = 0; k < 4; k++) pon(Fm.esfera(T, [g.largo * 0.3, g.alto * 0.62, g.ancho * 0.27], [CD[0] + 0.01 + g.largo * 1.2, g.alto * 0.5, zh + (k - 1.5) * g.ancho * 0.44], { seg: [6, 5] }), pj.garra || pj.liso, "mano_d" + s);
          piel([{ c: [CA[0], CA[1] + tr.r1 * 0.35, zc * 0.85], rz: tr.r1 * 0.85, rx: [tr.r1 * 1.5, tr.r1 * 1.3] }, { c: [(CA[0] + CV[0]) / 2 + 0.03, (CA[1] + CV[1]) / 2 + 0.03, zc], rz: tr.r1, rx: [tr.r1 * 1.5, tr.r1 * 1.25] },
            { c: [CV[0], CV[1] - 0.01, zc], rz: tr.r2, rx: [tr.r2 * 1.15, tr.r2 * 1.15] }], "pata_t" + s, pj.patas, { frente: [1, 0, 0], tapa0: true, tapa1: true });
          const px = plan.pie_x === undefined ? CV[0] - 0.05 : plan.pie_x;
          piel([{ c: [CV[0], CV[1] + 0.02, zc], rz: tr.r2, rx: [tr.r2 * 1.15, tr.r2 * 1.15] }, { c: [(CV[0] + px) / 2 - 0.015, (CV[1] + plan.mano) / 2, zc], rz: tr.r3, rx: [tr.r3, tr.r3 * 1.1] }, { c: [px, plan.mano + 0.02, zc], rz: tr.r3 * 0.95, rx: [tr.r3, tr.r3] }],
            "pie_t" + s, pj.patas, { frente: [1, 0, 0], tapa0: true, tapa1: true });
          pon(Fm.esfera(T, [g.largo, g.alto, g.ancho], [px + g.largo * 0.42, g.alto * 0.62, zc], { seg: [10, 7], deforma: (q) => [q[0], Math.max(q[1], -g.alto * 0.62), q[2]] }), pj.garra || pj.liso, "pie_t" + s);
          if (g.dedos) for (let k = 0; k < 4; k++) pon(Fm.esfera(T, [g.largo * 0.3, g.alto * 0.62, g.ancho * 0.27], [px + g.largo * 1.2, g.alto * 0.5, zc + (k - 1.5) * g.ancho * 0.44], { seg: [6, 5] }), pj.garra || pj.liso, "pie_t" + s);
        }
        // la cola: tres tramos
        for (let k = 0; k < 3; k++) { const a = CL[k], b = CL[k + 1], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
          piel([{ c: [a[0], a[1], 0], rz: a[2], rx: a[2] }, { c: [m[0], m[1], 0], rz: (a[2] + b[2]) / 2, rx: (a[2] + b[2]) / 2 }, { c: [b[0], b[1], 0], rz: b[2], rx: b[2] }], "cola" + (k + 1), k === 2 && pj.punta ? pj.punta : pj.cola, { tapa0: true, tapa1: true, celda: (plan.celda || 0.01) * 0.8 }); }
        if (plan.extra) plan.extra(K);
        return out;
      },
      pose(t, i, ctx, est) {
        const h = ctx.hash, E = est || {}, O = E.pose && typeof E.pose === "object" ? E.pose : { nombre: E.pose || null };
        const vel = E.vel !== null && E.vel !== undefined ? E.vel : null;
        let nom = O.nombre || O.pose || null;
        if (!nom || POSES.indexOf(nom) < 0) nom = vel === null || vel > 0.15 ? "caminar" : "quieto";
        const G = {}; for (const g of Object.keys(grupos)) G[g] = [0, 0, 0, 0, 0, 0, 1];
        const f0 = h(i, 21), resp = Math.sin(TAU * (t / 3.4 + f0));
        // la cola se mece siempre; la cabeza mira despacio a un lado y al otro
        const mece = Math.sin(TAU * (t / 2.6 + h(i, 22)));
        G.cola1[1] = 0.22 * mece; G.cola2[1] = 0.3 * Math.sin(TAU * (t / 2.6 + h(i, 22)) - 0.9); G.cola3[1] = 0.36 * Math.sin(TAU * (t / 2.6 + h(i, 22)) - 1.8);
        G.cola3[2] = 0.18 * Math.sin(TAU * (t / 3.1 + h(i, 23)));
        const mira = Math.sin(TAU * (t / 7.3 + h(i, 24)));
        if (nom === "quieto" || nom === "comer") {
          G.lomo[4] = 0.004 * resp;
          if (nom === "quieto") { G.cuello[1] = 0.22 * mira; G.cabeza[1] = 0.3 * mira; G.cabeza[2] = 0.05 * Math.sin(TAU * (t / 5.1 + f0)); }
          else { const baja = plan.comer || [-0.95, -0.35], mast = Math.sin(TAU * (t / 0.9 + f0)); G.cuello[2] = baja[0] + 0.04 * mast; G.cabeza[2] = baja[1] + 0.06 * mast; }
          return G;
        }
        if (nom === "echado") {
          const b = plan.echado || {}, dy = b.baja === undefined ? -(plan.mano + (CD[1] - plan.mano) * 0.9) : b.baja;
          G.lomo[4] = dy + 0.004 * resp;
          // las delanteras tendidas al frente y las traseras recogidas bajo la grupa
          for (const s of ["d", "i"]) { G["pata_d" + s][2] = 0.2; G["mano_d" + s][2] = 1.3; G["pata_t" + s][2] = 1.0; G["pie_t" + s][2] = -2.3; }
          G.cuello[2] = 0.12; G.cuello[1] = 0.2 * mira; G.cabeza[1] = 0.28 * mira; G.cola1[2] = 0.5; G.cola2[2] = 0.3;
          return G;
        }
        // caminar (cuatro tiempos: trasera, delantera del mismo lado, la otra trasera, la otra delantera) y trotar (diagonales)
        const trote = nom === "trotar", zan = (plan.zancada || 0.9) * (trote ? 1.5 : 1), per = trote ? 0.55 : 1.05;
        const dist = typeof E.dist === "number" ? E.dist : null, k = vel === null ? 1 : Math.max(0.25, Math.min(1.25, vel / (trote ? 2.6 : 1.1)));
        const w = dist !== null ? dist / zan + f0 : t / per + f0, A = (trote ? 0.5 : 0.36) * k;
        const fase = trote ? { ti: 0, dd: 0, td: 0.5, di: 0.5 } : { ti: 0, di: 0.25, td: 0.5, dd: 0.75 };
        for (const [p, m, f] of [["pata_dd", "mano_dd", fase.dd], ["pata_di", "mano_di", fase.di], ["pata_td", "pie_td", fase.td], ["pata_ti", "pie_ti", fase.ti]]) {
          const a = TAU * (w + f), s = Math.sin(a), c = Math.cos(a), del = p[5] === "d";
          G[p][2] = A * s;                                           // el tramo de arriba va y viene
          // el de abajo se dobla mientras la pata va al aire hacia adelante (c > 0) y se estira al apoyar
          G[m][2] = (del ? -1 : 1) * (trote ? 0.95 : 0.7) * k * Math.max(0, c) + (del ? 0 : -0.12 * A * s);
        }
        G.lomo[4] = (trote ? 0.022 : 0.01) * k * Math.sin(TAU * 2 * w); G.lomo[2] = 0.012 * k * Math.sin(TAU * 2 * w + 1);
        G.cuello[2] = -0.12 + 0.03 * Math.sin(TAU * 2 * w + 0.6); G.cabeza[2] = 0.06 - 0.02 * Math.sin(TAU * 2 * w + 0.6);
        G.cuello[1] = 0.08 * mira; G.cola1[2] = -0.05;
        return G;
      },
    };
  }
  // LA CABEZA GENÉRICA de un cuadrúpedo, desde el final del cuello: {largo, ancho, alto, hocico (su radio), cae (cuánto
  // baja la punta), orejas: {tipo: redonda | punta | caida | larga, alto, x}, cuernos: {largo, color}, nariz, ojo,
  // color (por defecto el liso del pelaje), hocico_color}
  function cabeza(c, K, cuello) {
    const { T, Fm, C, pj } = K, out = [], x0 = cuello[0] - c.largo * 0.12, y0 = cuello[1] + (c.sube || 0), L = c.largo, cae = c.cae === undefined ? L * 0.22 : c.cae, base = c.color || pj.liso;
    const blanco = new T.Color(1, 1, 1), pon = (geo, col, mas) => { const tin = col === "tinte"; out.push(Fm.parte(geo, tin || geo.attributes.color ? blanco : col && col.isColor ? col : C(col), "cabeza", tin ? Object.assign({ tinte: true }, mas) : mas)); };
    const an = (f, rz, a, b) => ({ c: [x0 + L * f, y0 - cae * f * f, 0], rz, rx: [a, b] }), w = c.ancho / 2, h = c.alto / 2, r = c.hocico;
    const anillos = [an(0, w * 0.6, h * 0.62, h * 0.6), an(0.22, w, h, h * 0.96), an(0.42, w * 0.98, h * 0.94, h), an(0.62, (w + r) / 2, (h + r) * 0.42, (h + r) * 0.5), an(0.84, r * 1.04, r * 0.82, r * 0.96), an(1, r * 0.8, r * 0.6, r * 0.74)];
    if (pj.cabeza) pon(Fm.malla(T, anillos, { seg: 48, sub: 6, frente: [0, 1, 0], tapa0: true, tapa1: true, motivo: pj.cabeza }), blanco);
    else pon(Fm.malla(T, anillos, { seg: 16, sub: 3, frente: [0, 1, 0], tapa0: true, tapa1: true }), base);
    const px = x0 + L, py = y0 - cae;
    pon(Fm.esfera(T, [r * 0.42, r * 0.4, r * 0.56], [px + r * 0.1, py + r * 0.12, 0], { seg: [8, 6] }), c.nariz || "nariz");
    if (c.hocico_color) pon(Fm.esfera(T, [r * 1.2, r * 0.95, r * 1.08], [px - r * 0.55, py - r * 0.06, 0], { seg: [10, 7] }), c.hocico_color);
    const o = c.orejas || { tipo: "redonda", alto: h * 0.7 }, ox = x0 + L * (o.x === undefined ? 0.2 : o.x), oy = y0 + h * 0.86;
    for (const sg of [1, -1]) {
      const oz = sg * w * 0.78;
      if (o.tipo === "caida") pon(Fm.esfera(T, [o.alto * 0.42, o.alto * 0.62, o.alto * 0.16], [ox, oy - o.alto * 0.5, sg * (w + o.alto * 0.08)], { seg: [8, 6] }), o.color || base, { k: 0.8 });
      else if (o.tipo === "redonda") pon(Fm.esfera(T, [o.alto * 0.4, o.alto, o.alto * 0.9], [ox, oy + o.alto * 0.3, oz], { seg: [8, 6] }), o.color || base, { k: 0.85 });
      else pon(Fm.malla(T, [{ c: [ox, oy - o.alto * 0.1, oz], rz: o.alto * (o.tipo === "larga" ? 0.2 : 0.36), rx: o.alto * 0.12 }, { c: [ox - o.alto * 0.05, oy + o.alto * 0.5, oz * 1.12], rz: o.alto * (o.tipo === "larga" ? 0.17 : 0.24), rx: o.alto * 0.1 }, { c: [ox - o.alto * 0.08, oy + o.alto, oz * 1.2], rz: o.alto * 0.04, rx: o.alto * 0.03 }],
        { seg: 8, frente: [1, 0, 0], tapa1: true }), o.color || base, { k: 0.85 });
      pon(Fm.esfera(T, [w * 0.13, w * 0.15, w * 0.15], [x0 + L * 0.46, y0 - cae * 0.2 + h * 0.5, sg * w * 0.9], { seg: [7, 5] }), c.ojo || "ojo");
      if (c.cuernos) { const q = c.cuernos, cx = ox + q.largo * 0.05, cy = oy + h * 0.1;
        pon(Fm.malla(T, [{ c: [cx, cy, sg * w * 0.55], rz: q.largo * 0.1, rx: q.largo * 0.1 }, { c: [cx, cy + q.largo * 0.25, sg * (w * 0.55 + q.largo * 0.5)], rz: q.largo * 0.085, rx: q.largo * 0.085 }, { c: [cx + q.largo * 0.12, cy + q.largo * 0.7, sg * (w * 0.55 + q.largo * 0.62)], rz: q.largo * 0.03, rx: q.largo * 0.03 }],
          { seg: 8, lado: [1, 0, 0], frente: [0, 1, 0], tapa1: true }), q.color || "hueso"); }
    }
    return out;
  }
  // ---------- LAS AVES ----------
  // `MAQ.FAUNA.ave(plan)`: `cuerpo` (raíz) → `tronco` → `cuello` → `cabeza`; `tronco` → `ala_d` / `ala_i`, `cola`,
  // `pata_d` / `pata_i` → `tarso_d` / `tarso_i`. Poses: posado (por defecto si no avanza), caminar, comer (picotea) y
  // volar (aletea con las patas recogidas; el actor la lleva a su altura con `lev_m`).
  // plan: {medidas, tronco: [[x, y, medio ancho, lomo, vientre], …] de la rabadilla al pecho, cuello: [[x, y, r], …],
  //   cabeza: {r, pico: {largo, alto, ancho, cae, color, punta}, cara, ojo, cresta, barba} | función, ala: {x, y, z,
  //   largo, cuerda}, cola: {x, y, largo, ancho, sube}, pata: {x, y, z, muslo, tarso, r, color}, plumaje(C, TL) →
  //   {liso, tronco, cuello, cabeza, ala(u, v, p), cola(u, v, p)}, zancada, aleteo (s por ciclo), extra(K)}
  const POSES_AVE = ["posado", "caminar", "comer", "volar"];
  function ave(plan) {
    const A = plan.ala, CO = plan.cola, PA = plan.pata, NK = plan.cuello, fin = NK[NK.length - 1], ym = plan.tronco.reduce((s, a) => s + a[1], 0) / plan.tronco.length;
    const grupos = {
      cuerpo: { pivote: [0, 0, 0] }, tronco: { pivote: [0, ym, 0], padre: "cuerpo" },
      cuello: { pivote: [NK[0][0], NK[0][1], 0], padre: "tronco" }, cabeza: { pivote: [fin[0], fin[1], 0], padre: "cuello" },
      ala_d: { pivote: [A.x, A.y, A.z], padre: "tronco" }, ala_i: { pivote: [A.x, A.y, -A.z], padre: "tronco" },
      cola: { pivote: [CO.x, CO.y, 0], padre: "tronco" },
      pata_d: { pivote: [PA.x, PA.y, PA.z], padre: "tronco" }, pata_i: { pivote: [PA.x, PA.y, -PA.z], padre: "tronco" },
      tarso_d: { pivote: [PA.x, PA.y - PA.muslo, PA.z], padre: "pata_d" }, tarso_i: { pivote: [PA.x, PA.y - PA.muslo, -PA.z], padre: "pata_i" },
    };
    return {
      medidas: plan.medidas, poses: POSES_AVE, grupos, plan,
      variantes(ctx) { return (plan.tintes || ["blanco"]).map((n) => MAQ.FORMA.color(ctx, n)); },
      partes(ctx) {
        const Fm = MAQ.FORMA, TL = MAQ.TELA, T = ctx.THREE, C = (n) => Fm.color(ctx, n), out = [], blanco = new T.Color(1, 1, 1);
        const pon = (geo, col, grupo, mas) => { const tin = col === "tinte"; out.push(Fm.parte(geo, tin || (geo.attributes && geo.attributes.color) ? blanco : col && col.isColor ? col : C(col), grupo, tin ? Object.assign({ tinte: true }, mas) : mas)); };
        const pj = plan.plumaje(C, TL), cel = plan.celda || 0.008;
        const piel = (anillos, grupo, motivo, op = {}) => {
          if (!motivo) { pon(Fm.malla(T, anillos, Object.assign({ seg: 12, sub: 3, frente: [0, 1, 0] }, op)), op.color || pj.liso, grupo); return; }
          let largo = 0, rmax = 0; for (let k = 0; k < anillos.length; k++) { const a = anillos[k]; rmax = Math.max(rmax, a.rz); if (k) largo += Math.hypot(a.c[0] - anillos[k - 1].c[0], a.c[1] - anillos[k - 1].c[1], a.c[2] - anillos[k - 1].c[2]); }
          const seg = Math.max(8, Math.min(96, Math.round(6.6 * rmax / cel))), sub = Math.max(1, Math.min(40, Math.ceil(largo / (cel * (anillos.length - 1)))));
          pon(Fm.malla(T, anillos, Object.assign({ frente: [0, 1, 0] }, op, { seg, sub, motivo })), pj.liso, grupo);
        };
        const K = { ctx, T, Fm, TL, C, pon, piel, pj, plan };
        piel(plan.tronco.map((a) => ({ c: [a[0], a[1], 0], rz: a[2], rx: [a[3], a[4]] })), "tronco", pj.tronco, { tapa0: true, tapa1: true });
        piel(NK.map((a) => ({ c: [a[0], a[1], 0], rz: a[2], rx: a[2] })), "cuello", pj.cuello || pj.tronco, { frente: [1, 0, 0] });
        // la cabeza: una esfera con su pico (dos mitades si trae `punta`), el ojo y, si los trae, la cara desnuda, la cresta y la barba
        if (typeof plan.cabeza === "function") for (const q of plan.cabeza(K)) out.push(q);
        else { const c = plan.cabeza, hx = fin[0] + c.r * 0.35, hy = fin[1] + c.r * 0.55, pk = c.pico;
          if (pj.cabeza) pon(Fm.malla(T, [{ c: [hx - c.r, hy, 0], rz: c.r * 0.3, rx: c.r * 0.3 }, { c: [hx - c.r * 0.5, hy, 0], rz: c.r * 0.88, rx: c.r * 0.88 }, { c: [hx, hy, 0], rz: c.r, rx: c.r }, { c: [hx + c.r * 0.55, hy, 0], rz: c.r * 0.85, rx: c.r * 0.85 }, { c: [hx + c.r, hy, 0], rz: c.r * 0.3, rx: c.r * 0.3 }],
            { seg: 28, sub: 5, frente: [0, 1, 0], tapa0: true, tapa1: true, motivo: pj.cabeza }), blanco, "cabeza");
          else pon(Fm.esfera(T, c.r, [hx, hy, 0], { seg: [12, 9] }), c.color || pj.liso, "cabeza");
          const bx = hx + c.r * 0.8, by = hy - c.r * 0.12, cae = pk.cae === undefined ? pk.largo * 0.18 : pk.cae;
          const pt = (f, k) => ({ c: [bx + pk.largo * f, by - cae * f * f, 0], rz: (pk.ancho / 2) * k, rx: [(pk.alto / 2) * k, (pk.alto / 2) * k * 0.8] });
          const pico = [pt(0, 1), pt(0.35, 0.95), pt(0.7, 0.7), pt(0.92, 0.36), pt(1, 0.08)];
          if (pj.pico) pon(Fm.malla(T, pico, { seg: 20, sub: 6, frente: [0, 1, 0], tapa1: true, motivo: pj.pico }), blanco, "cabeza");
          else pon(Fm.malla(T, pico, { seg: 10, sub: 3, frente: [0, 1, 0], tapa1: true }), pk.color || "mostaza", "cabeza");
          for (const sg of [1, -1]) { if (c.cara) pon(Fm.esfera(T, [c.r * 0.5, c.r * 0.55, c.r * 0.2], [hx + c.r * 0.38, hy + c.r * 0.02, sg * c.r * 0.82], { seg: [8, 6] }), c.cara, "cabeza");
            pon(Fm.esfera(T, c.r * 0.14, [hx + c.r * 0.42, hy + c.r * 0.18, sg * c.r * (c.cara ? 0.97 : 0.9)], { seg: [6, 5] }), c.ojo || "ojo", "cabeza"); }
          if (c.cresta) pon(Fm.esfera(T, [c.r * 0.7, c.r * 0.5, c.r * 0.16], [hx + c.r * 0.1, hy + c.r * 1.1, 0], { seg: [8, 6] }), c.cresta, "cabeza");
          if (c.barba) pon(Fm.esfera(T, [c.r * 0.3, c.r * 0.5, c.r * 0.2], [hx + c.r * 0.75, hy - c.r * 0.9, 0], { seg: [8, 6] }), c.barba, "cabeza"); }
        // las alas: una lámina a lo largo de z, del hombro a la punta (plegada, se abate contra el cuerpo)
        for (const [s, sg] of [["d", 1], ["i", -1]]) {
          const al = (f, k) => ({ c: [A.x - A.cuerda * 0.32 * (1 + f * (A.flecha || 0.5)), A.y, sg * (A.z + A.largo * f)], rz: (A.cuerda / 2) * k, rx: A.grosor || 0.012 });
          piel([al(0, 0.9), al(0.3, 1), al(0.65, 0.85), al(0.9, 0.5), al(1, 0.14)], "ala_" + s, pj.ala, { lado: [1, 0, 0], frente: [0, 1, 0], tapa0: true, tapa1: true, color: pj.ala_liso });
          const z = sg * PA.z, y1 = PA.y - PA.muslo, y2 = plan.suelo || 0.012, col = PA.color || "mostaza";
          pon(Fm.malla(T, [[PA.y + 0.01, PA.r * 2.2, PA.r * 2.4, PA.x, z], [y1, PA.r * 1.3, PA.r * 1.3, PA.x, z]], { seg: 8, lineal: true }), PA.muslo_color || pj.liso, "pata_" + s);
          pon(Fm.malla(T, [[y1 + 0.006, PA.r, PA.r, PA.x, z], [y2, PA.r * 0.9, PA.r * 0.9, PA.x + 0.004, z]], { seg: 6, lineal: true }), col, "tarso_" + s);
          for (const d of [[1, 0], [0.78, 0.55], [0.78, -0.55], [-0.6, 0]]) pon(Fm.esfera(T, [PA.dedo || PA.r * 4, PA.r * 0.9, PA.r * 1.1], [PA.x + (PA.dedo || PA.r * 4) * 0.8 * d[0], y2, z + (PA.dedo || PA.r * 4) * 0.8 * d[1]], { seg: [6, 4] }), col, "tarso_" + s);
        }
        // la cola: una lámina hacia atrás
        const sube = CO.sube || 0, cl = (f, k) => ({ c: [CO.x - CO.largo * f, CO.y + sube * CO.largo * f, 0], rz: (CO.ancho / 2) * k, rx: CO.grosor || 0.012 });
        piel([cl(0, 0.7), cl(0.3, 1), cl(0.7, CO.punta === undefined ? 0.9 : (1 + CO.punta) / 2), cl(1, CO.punta === undefined ? 0.6 : CO.punta)], "cola", pj.cola, { tapa0: true, tapa1: true, color: pj.cola_liso });
        if (plan.extra) plan.extra(K);
        return out;
      },
      pose(t, i, ctx, est) {
        const h = ctx.hash, E = est || {}, O = E.pose && typeof E.pose === "object" ? E.pose : { nombre: E.pose || null }, vel = E.vel !== null && E.vel !== undefined ? E.vel : null;
        let nom = O.nombre || O.pose || null;
        if (!nom || POSES_AVE.indexOf(nom) < 0) nom = vel === null || vel > 0.1 ? "caminar" : "posado";
        const G = {}; for (const g of Object.keys(grupos)) G[g] = [0, 0, 0, 0, 0, 0, 1];
        const f0 = h(i, 31), mira = Math.sin(TAU * (t / 4.3 + f0)), resp = Math.sin(TAU * (t / 2.2 + f0));
        const pliega = plan.pliega === undefined ? 1.38 : plan.pliega;
        if (nom === "volar") {
          const w = TAU * (t / (plan.aleteo || 0.55) + f0), fl = Math.sin(w);
          G.ala_d[0] = -(0.15 + 0.62 * fl); G.ala_i[0] = 0.15 + 0.62 * fl;
          G.tronco[4] = 0.03 * Math.cos(w); G.tronco[2] = plan.vuelo_cabeceo || 0;
          for (const s of ["d", "i"]) { G["pata_" + s][2] = -1.2; G["tarso_" + s][2] = 1.0; }
          G.cola[2] = -0.06 + 0.04 * fl;
          return G;
        }
        G.ala_d[1] = -pliega; G.ala_i[1] = pliega; G.ala_d[2] = 1.2; G.ala_i[2] = 1.2;   // plegadas: abatidas hacia atrás y de canto contra el cuerpo
        G.tronco[4] = 0.002 * resp; G.cabeza[1] = 0.5 * mira; G.cola[2] = 0.04 * Math.sin(TAU * (t / 3 + f0));
        if (nom === "comer") { const pic = Math.max(0, Math.sin(TAU * (t / 1.1 + f0))), b = plan.comer || [-1.2, -0.5]; G.cuello[2] = b[0] * pic; G.cabeza[2] = b[1] * pic; G.cabeza[1] = 0; G.tronco[2] = -0.25 * pic; }
        if (nom === "caminar") { const dist = typeof E.dist === "number" ? E.dist : null, w = TAU * (dist !== null ? dist / (plan.zancada || 0.3) + f0 : t / 0.6 + f0), s = Math.sin(w);
          G.pata_d[2] = 0.45 * s; G.pata_i[2] = -0.45 * s; G.tarso_d[2] = -0.5 * Math.max(0, Math.cos(w)); G.tarso_i[2] = -0.5 * Math.max(0, -Math.cos(w));
          G.cuello[3] = 0.012 * Math.sin(2 * w); G.cabeza[1] = 0.15 * mira; G.tronco[4] = 0.004 * Math.abs(s); }
        return G;
      },
    };
  }
  MAQ.FAUNA = { cuadrupedo, cabeza, ave, POSES, POSES_AVE };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
