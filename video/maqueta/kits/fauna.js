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
  function cuadrupedo(plan) {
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
      partes(ctx) {
        const Fm = MAQ.FORMA, TL = MAQ.TELA, T = ctx.THREE, C = (n) => Fm.color(ctx, n), out = [];
        const pon = (geo, col, grupo, mas) => out.push(Fm.parte(geo, geo.attributes && geo.attributes.color ? new T.Color(1, 1, 1) : col && col.isColor ? col : C(col), grupo, mas));
        const pj = plan.pelaje(C, TL), cel = plan.celda || 0.01;
        // una malla con pelaje: la rejilla se calcula por el tamaño de la celda
        const piel = (anillos, grupo, motivo, op = {}) => {
          if (!motivo) { pon(Fm.malla(T, anillos, Object.assign({ seg: 14, sub: 3, frente: [0, 1, 0] }, op)), pj.liso, grupo); return; }
          let largo = 0, rmax = 0; for (let k = 0; k < anillos.length; k++) { const a = anillos[k]; rmax = Math.max(rmax, a.rz); if (k) largo += Math.hypot(a.c[0] - anillos[k - 1].c[0], a.c[1] - anillos[k - 1].c[1]); }
          const c2 = op.celda || cel, seg = Math.max(10, Math.min(128, Math.round(6.6 * rmax / c2))), sub = Math.max(1, Math.min(40, Math.ceil(largo / (c2 * (anillos.length - 1)))));
          pon(Fm.malla(T, anillos, Object.assign({ frente: [0, 1, 0] }, op, { seg, sub, motivo })), pj.liso, grupo);
        };
        const K = { ctx, T, Fm, TL, C, pon, piel, pj, plan };
        // el tronco: de la grupa al pecho
        piel(plan.tronco.map((a) => ({ c: [a[0], a[1], 0], rz: a[2], rx: [a[3], a[4]] })), "lomo", pj.tronco, { tapa0: true, tapa1: true });
        piel(NK.map((a) => ({ c: [a[0], a[1], 0], rz: a[2], rx: [a[3] || a[2], a[4] || a[2]] })), "cuello", pj.tronco);
        for (const q of plan.cabeza(K)) out.push(q);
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
  MAQ.FAUNA = { cuadrupedo, POSES };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
